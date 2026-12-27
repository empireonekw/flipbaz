import "server-only";
import { unzipSync } from "fflate";
import { isIP } from "node:net";
import { connectDB } from "@/lib/db";
import { DropProduct } from "@/lib/models";
import { serialize } from "@/lib/serialize";
import { parseCsv } from "@/lib/csv";
import { MAX_UPLOAD_BYTES, UploadError, deleteStoredFile, saveImage } from "@/lib/storage";
import { AdminError, assertId, escapeRegex, pageNum } from "./common";
import { newPhotosSaved, usableNewPhotos } from "./new-photos";
import { syncDropToInventory, unpublishDeleted } from "./dropship-publish";

/**
 * Admin → Instagram Dropshipping products: list, add/edit, delete, bulk
 * import from a Google Sheet or CSV, and downloading imported photo links.
 * Nothing here is shown to buyers.
 */

export const DROP_PAGE_SIZE = 30;
export const MAX_DROP_IMAGES = 8;
/** Most rows one import may hold. */
export const MAX_IMPORT_ROWS = 5000;

/**
 * @param {{ q?: string, status?: string, page?: string|number }} opts
 *   status: "live" | "hidden" | "nophotos" | "failed"
 */
/** Mongo filter for the list's tab + search (shared with bulk actions). */
function listFilter({ q, status } = {}) {
  const where = {};
  if (status === "live") where.live = true;
  if (status === "hidden") where.live = false;
  if (status === "nophotos") where["images.0"] = { $exists: false };
  if (status === "failed") where["failedImages.0"] = { $exists: true };
  const search = String(q ?? "").trim().slice(0, 60);
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    where.$or = [{ title: rx }, { code: rx }, { brand: rx }];
  }
  return where;
}

export async function listDropProducts({ q, status, page } = {}) {
  await connectDB();
  const where = listFilter({ q, status });
  const p = pageNum(page);
  const [items, total, counts] = await Promise.all([
    DropProduct.find(where)
      .sort({ createdAt: -1, code: 1 })
      .skip((p - 1) * DROP_PAGE_SIZE)
      .limit(DROP_PAGE_SIZE)
      .select("code title brand price comparePrice currency images pendingImages failedImages live product publishError")
      .lean(),
    DropProduct.countDocuments(where),
    dropCounts(),
  ]);
  return { items: serialize(items), total, page: p, pages: Math.max(1, Math.ceil(total / DROP_PAGE_SIZE)), counts };
}

/** Totals for the tabs and the photo queue. */
export async function dropCounts() {
  await connectDB();
  const [all, live, noPhotos, pending, failed, inInventory] = await Promise.all([
    DropProduct.estimatedDocumentCount(),
    DropProduct.countDocuments({ live: true }),
    DropProduct.countDocuments({ "images.0": { $exists: false } }),
    DropProduct.countDocuments({ "pendingImages.0": { $exists: true } }),
    DropProduct.countDocuments({ "failedImages.0": { $exists: true } }),
    DropProduct.countDocuments({ live: true, product: { $exists: true }, publishError: { $in: [null, ""] } }),
  ]);
  return { all, live, hidden: all - live, noPhotos, pending, failed, inInventory };
}

/** @param {string} id */
export async function getDropProduct(id) {
  assertId(id, "Product");
  await connectDB();
  const p = await DropProduct.findById(id).lean();
  return p ? serialize(p) : null;
}

/**
 * Create or update one product with its photos.
 * @param {{ id?: string, data: Object, keepImages?: string[], newFiles?: File[] }} input
 * @returns {Promise<string>} id
 */
export async function saveDropProduct({ id, data, keepImages = [], newFiles = [] }) {
  if (id) assertId(id, "Product");
  await connectDB();
  const existing = id ? await DropProduct.findById(id) : null;
  if (id && !existing) throw new AdminError("Product not found.");
  const clash = await DropProduct.exists({ code: data.code, _id: { $ne: existing?._id } });
  if (clash) throw new AdminError(`Another product already uses the code ${data.code}.`);

  const current = existing?.images ?? [];
  const added = await usableNewPhotos(keepImages.filter((u) => !current.includes(u)), "dropship");
  const kept = keepImages.filter((u) => current.includes(u) || added.includes(u));
  const files = newFiles.filter((f) => f && typeof f.arrayBuffer === "function" && f.size > 0);
  if (kept.length + files.length > MAX_DROP_IMAGES) throw new AdminError(`A product can have up to ${MAX_DROP_IMAGES} photos.`);

  const uploaded = [];
  try {
    for (const f of files) uploaded.push(await saveImage(f, { folder: "dropship" }));
  } catch (err) {
    await Promise.all(uploaded.map(deleteStoredFile));
    throw err;
  }

  const doc = existing ?? new DropProduct();
  doc.set({ ...data, images: [...kept, ...uploaded] });
  try {
    await doc.save();
  } catch (err) {
    await Promise.all(uploaded.map(deleteStoredFile));
    if (err?.code === 11000) throw new AdminError("That code is already in use.");
    throw err;
  }
  newPhotosSaved(added);
  await Promise.all(current.filter((u) => !kept.includes(u)).map(deleteStoredFile));
  await syncDropToInventory([doc._id]);
  return String(doc._id);
}

/** Switch a product between live and hidden. */
export async function toggleDropLive(id) {
  assertId(id, "Product");
  await connectDB();
  const p = await DropProduct.findById(id).select("live");
  if (!p) throw new AdminError("Product not found.");
  p.live = !p.live;
  await p.save();
  await syncDropToInventory([p._id]);
  return p.live;
}

/**
 * Make live, hide or delete many products at once: either the chosen `ids`,
 * or (with `all`) every product matching the list's current tab + search.
 * @param {{ op: "live"|"hide"|"delete", ids?: string[], all?: boolean, q?: string, status?: string }} input
 * @returns {Promise<number>} how many products changed
 */
export async function bulkDropAction({ op, ids = [], all = false, q, status }) {
  if (!["live", "hide", "delete"].includes(op)) throw new AdminError("Unknown action.");
  await connectDB();
  let where;
  if (all) where = listFilter({ q, status });
  else {
    const valid = [...new Set(ids.map(String))].filter((id) => /^[a-f0-9]{24}$/i.test(id)).slice(0, 2000);
    if (!valid.length) throw new AdminError("Select at least one product.");
    where = { _id: { $in: valid } };
  }
  if (op !== "delete") {
    const targets = (await DropProduct.find(where).select("_id").lean()).map((d) => d._id);
    const r = await DropProduct.updateMany({ _id: { $in: targets } }, { $set: { live: op === "live" } });
    await syncDropToInventory(targets);
    return r.modifiedCount;
  }
  const docs = await DropProduct.find(where).select("images product").lean();
  await unpublishDeleted(docs);
  await DropProduct.deleteMany({ _id: { $in: docs.map((d) => d._id) } });
  await Promise.all(docs.flatMap((d) => d.images ?? []).map(deleteStoredFile));
  return docs.length;
}

const CODE_RX = /^[A-Za-z0-9._\-/ ]+$/;
const round = (n, currency) => (currency === "PKR" ? Math.round(n) : Math.round(n * 100) / 100);

/** New price from a bulk-edit rule: { mode: "set"|"percent"|"add", value }. */
function applyPrice(old, rule, currency) {
  if (!rule) return old;
  if (rule.mode === "set") return round(rule.value, currency);
  if (old == null) return old;
  const next = rule.mode === "percent" ? old * (1 + rule.value / 100) : old + rule.value;
  return round(Math.max(0, next), currency);
}

/**
 * Edit many products at once (the chosen `ids`, or with `all` every product
 * in the list's tab + search). Every part of `edits` is optional:
 *   code / title: { find, replace }  (plain text, every occurrence)
 *   brand: { mode: "set"|"clear", value }
 *   currency: "PKR" | "USD"
 *   price: { mode: "set"|"percent"|"add", value }
 *   comparePrice: { mode: "set"|"percent"|"add"|"clear", value }
 * Codes stay unique: if any new code would clash, nothing is saved.
 * @returns {Promise<{ changed: number, matched: number, example?: string }>}
 */
export async function bulkEditDrop({ ids = [], all = false, q, status, edits }) {
  await connectDB();
  let where;
  if (all) where = listFilter({ q, status });
  else {
    const valid = [...new Set(ids.map(String))].filter((id) => /^[a-f0-9]{24}$/i.test(id)).slice(0, 2000);
    if (!valid.length) throw new AdminError("Select at least one product.");
    where = { _id: { $in: valid } };
  }
  const docs = await DropProduct.find(where).select("code title brand currency price comparePrice").limit(20000).lean();
  if (!docs.length) throw new AdminError("No products to edit.");

  const replaceAll = (text, r) => (r && r.find ? String(text).split(r.find).join(r.replace) : text);
  const ops = [];
  const newCodes = new Map(); // id → new code
  let example;
  for (const d of docs) {
    const set = {};
    const unset = {};
    const code = replaceAll(d.code, edits.code).trim();
    if (code !== d.code) {
      if (!code || code.length > 40 || !CODE_RX.test(code)) throw new AdminError(`"${d.code}" would become "${code}", which isn't a valid code.`);
      set.code = code;
      newCodes.set(String(d._id), code);
    }
    const title = replaceAll(d.title, edits.title).trim();
    if (title !== d.title) {
      if (title.length < 2 || title.length > 200) throw new AdminError(`"${d.title}" would get an empty or too long name.`);
      set.title = title;
    }
    if (edits.brand?.mode === "set" && d.brand !== edits.brand.value) set.brand = edits.brand.value;
    if (edits.brand?.mode === "clear" && d.brand) set.brand = "";
    const currency = edits.currency ?? d.currency;
    if (currency !== d.currency) set.currency = currency;
    const price = applyPrice(d.price, edits.price, currency);
    if (price !== d.price) set.price = price;
    if (edits.comparePrice?.mode === "clear") {
      if (d.comparePrice != null) unset.comparePrice = "";
    } else {
      const cp = applyPrice(d.comparePrice, edits.comparePrice, currency);
      if (cp !== d.comparePrice && cp != null) set.comparePrice = cp;
    }
    if (Object.keys(set).length || Object.keys(unset).length) {
      if (!example) example = set.code ? `${d.code} → ${set.code}` : set.title ? `${d.title} → ${set.title}` : d.code;
      ops.push({ updateOne: { filter: { _id: d._id }, update: { ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) } } });
    }
  }

  // Codes must stay unique, among the edited ones and against all the others.
  if (newCodes.size) {
    const finalCodes = new Map(docs.map((d) => [String(d._id), newCodes.get(String(d._id)) ?? d.code]));
    const seen = new Set();
    for (const c of finalCodes.values()) {
      if (seen.has(c)) throw new AdminError(`Two products would both get the code ${c}. Nothing was changed.`);
      seen.add(c);
    }
    const clash = await DropProduct.findOne({ code: { $in: [...newCodes.values()] }, _id: { $nin: docs.map((d) => d._id) } }).select("code").lean();
    if (clash) throw new AdminError(`Code ${clash.code} is already used by another product. Nothing was changed.`);
  }
  if (!ops.length) return { changed: 0, matched: docs.length };

  // Two passes for code changes, so swaps (A→B while B→A) can't hit the unique index mid-way.
  if (newCodes.size) {
    await DropProduct.bulkWrite(
      [...newCodes.keys()].map((id) => ({ updateOne: { filter: { _id: id }, update: { $set: { code: `__tmp_${id}` } } } })),
      { ordered: true }
    );
  }
  for (let i = 0; i < ops.length; i += 500) await DropProduct.bulkWrite(ops.slice(i, i + 500), { ordered: true });
  await syncDropToInventory(ops.map((o) => o.updateOne.filter._id));
  return { changed: ops.length, matched: docs.length, example };
}

/** Delete a product and its stored photos. */
export async function deleteDropProduct(id) {
  assertId(id, "Product");
  await connectDB();
  const p = await DropProduct.findById(id).select("images product").lean();
  if (!p) throw new AdminError("Product not found.");
  await unpublishDeleted([p]);
  await DropProduct.deleteOne({ _id: p._id });
  await Promise.all((p.images ?? []).map(deleteStoredFile));
}

/* ------------------------------------------------------------------ import */

/** Header aliases (lower-case, letters/numbers only) → field. */
const HEADERS = {
  code: ["code", "sku", "productcode", "itemcode", "id"],
  title: ["productname", "name", "title", "product", "itemname"],
  brand: ["brand", "maker"],
  price: ["price", "cost", "costprice", "ourprice", "saleprice"],
  comparePrice: ["compareprice", "compareatprice", "retailprice", "suggestedprice", "mrp", "originalprice", "oldprice"],
  size: ["size", "sizes", "dimensions", "measurements"],
  description: ["description", "details", "desc"],
  images: ["image", "images", "imageurl", "imagelink", "photo", "photos", "picture", "pictures", "imageurls"],
};
const norm = (h) => String(h).toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");

/** "$1,299.50" / "Rs 1,500" → 1299.5; null when not a number. */
function money(v) {
  const s = String(v ?? "").replace(/[^0-9.]/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

/** Image cells may hold several links (comma, space, | or line separated). */
const links = (v) =>
  String(v ?? "")
    .split(/[\s,|]+/)
    .map((x) => x.trim())
    .filter((x) => /^https?:\/\//i.test(x))
    .slice(0, MAX_DROP_IMAGES);

/**
 * Turn CSV text into product rows. Columns are found by their header names
 * (Code, Product Name, Brand, Price, Compare Price, Size, Description,
 * Image…), in any order; other columns are ignored.
 * @param {string} csvText
 * @returns {{ rows: Object[], problems: string[], columns: string[] }}
 */
export function readProductCsv(csvText) {
  const table = parseCsv(csvText);
  if (table.length < 2) throw new AdminError("The sheet has no product rows. The first row must hold the column names.");
  const head = table[0].map(norm);
  const col = {};
  for (const [field, names] of Object.entries(HEADERS)) {
    const i = head.findIndex((h) => names.includes(h));
    if (i >= 0) col[field] = i;
  }
  if (col.title == null) throw new AdminError('No "Product Name" (or "Title") column found in the first row.');
  if (col.price == null) throw new AdminError('No "Price" column found in the first row.');
  if (table.length - 1 > MAX_IMPORT_ROWS) throw new AdminError(`Import up to ${MAX_IMPORT_ROWS} rows at a time.`);

  const rows = [];
  const problems = [];
  const seen = new Set();
  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const get = (f) => (col[f] == null ? "" : String(cells[col[f]] ?? "").trim());
    const title = get("title").slice(0, 200);
    const price = money(get("price"));
    if (!title) return problems.push(`Row ${line}: no product name, skipped.`);
    if (price == null) return problems.push(`Row ${line} (${title}): no valid price, skipped.`);
    const code = (get("code") || `DP-${line}`).slice(0, 40);
    if (seen.has(code)) return problems.push(`Row ${line}: code ${code} appears twice, second one skipped.`);
    seen.add(code);
    const compare = money(get("comparePrice"));
    rows.push({
      code,
      title,
      brand: get("brand").slice(0, 60),
      size: get("size").slice(0, 120),
      description: get("description").slice(0, 4000),
      price,
      comparePrice: compare ?? undefined,
      images: links(get("images")),
    });
  });
  return { rows, problems, columns: Object.keys(col) };
}

/**
 * The CSV export URL for a Google Sheets link (keeps the tab's gid).
 * @param {string} link
 * @returns {string|null}
 */
export function sheetCsvUrl(link) {
  let u;
  try {
    u = new URL(String(link).trim());
  } catch {
    return null;
  }
  if (u.hostname !== "docs.google.com") return null;
  const m = u.pathname.match(/^\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/);
  if (!m) return null;
  const gid = (u.hash.match(/gid=(\d+)/) ?? u.search.match(/gid=(\d+)/))?.[1];
  return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${gid ? `&gid=${gid}` : ""}`;
}

/** Download a Google Sheet as CSV text. */
export async function fetchSheetCsv(link) {
  const url = sheetCsvUrl(link);
  if (!url) throw new AdminError("Paste a Google Sheets link (docs.google.com/spreadsheets/…).");
  let res;
  try {
    res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new AdminError("Couldn't reach Google Sheets. Try again, or download the sheet as CSV and upload it.");
  }
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.includes("text/csv")) {
    throw new AdminError('Couldn\'t read the sheet. In Google Sheets, set Share → "Anyone with the link" (Viewer), or upload a CSV instead.');
  }
  const text = await res.text();
  if (text.length > 20 * 1024 * 1024) throw new AdminError("That sheet is too big. Split it into smaller sheets.");
  return text;
}

/**
 * Add new products and update existing ones (matched by code). Imported
 * products start hidden unless `live` is set; a product's `live` switch is
 * never changed by a re-import. Photo links are queued for "Fetch photos";
 * when a row's links change, the old photos are replaced.
 * @param {Object[]} rows   from readProductCsv
 * @param {{ currency: "PKR"|"USD", live?: boolean }} opts
 * @returns {Promise<{ added: number, updated: number, photosQueued: number }>}
 */
export async function importDropProducts(rows, { currency, live = false }) {
  await connectDB();
  const existing = new Map(
    (await DropProduct.find({ code: { $in: rows.map((r) => r.code) } }).select("code images sourceImages").lean()).map((p) => [p.code, p])
  );
  const ops = [];
  const toDelete = [];
  let added = 0;
  let updated = 0;
  let photosQueued = 0;
  for (const r of rows) {
    const old = existing.get(r.code);
    const fields = {
      title: r.title,
      brand: r.brand,
      size: r.size,
      description: r.description,
      price: r.price,
      currency,
    };
    const unset = {};
    if (r.comparePrice != null) fields.comparePrice = r.comparePrice;
    else unset.comparePrice = "";
    const linksChanged = !old || r.images.join(" ") !== (old.sourceImages ?? []).join(" ");
    if (linksChanged && r.images.length) {
      Object.assign(fields, { sourceImages: r.images, pendingImages: r.images, failedImages: [], images: [] });
      unset.imageError = "";
      photosQueued += 1;
      if (old) toDelete.push(...(old.images ?? []));
    }
    if (old) {
      updated += 1;
      ops.push({ updateOne: { filter: { _id: old._id }, update: { $set: fields, ...(Object.keys(unset).length ? { $unset: unset } : {}) } } });
    } else {
      added += 1;
      ops.push({ insertOne: { document: { code: r.code, live, images: [], pendingImages: [], failedImages: [], sourceImages: [], ...fields } } });
    }
  }
  for (let i = 0; i < ops.length; i += 500) await DropProduct.bulkWrite(ops.slice(i, i + 500), { ordered: false });
  await Promise.all(toDelete.map(deleteStoredFile));
  const touched = (await DropProduct.find({ code: { $in: rows.map((r) => r.code) }, $or: [{ live: true }, { product: { $exists: true } }] }).select("_id").lean()).map((d) => d._id);
  if (touched.length) await syncDropToInventory(touched);
  return { added, updated, photosQueued };
}

/* ------------------------------------------------------------ photo links */

/** Google Drive share link → direct download link; others unchanged. */
export function directImageUrl(link) {
  let u;
  try {
    u = new URL(link);
  } catch {
    return null;
  }
  if (u.hostname === "drive.google.com") {
    const id = u.pathname.match(/\/file\/d\/([A-Za-z0-9_-]+)/)?.[1] ?? u.searchParams.get("id");
    return id ? `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}` : null;
  }
  // Dropbox share links (…?dl=0) show a web page; dl=1 sends the file itself.
  if (u.hostname === "www.dropbox.com" || u.hostname === "dropbox.com" || u.hostname === "dl.dropboxusercontent.com") {
    u.searchParams.delete("dl");
    u.searchParams.set(u.hostname === "dl.dropboxusercontent.com" ? "raw" : "dl", "1");
  }
  return u.href;
}

/** Only public https hosts (no IP addresses, no local names). */
function safeHost(u) {
  const h = u.hostname.replace(/^\[|\]$/g, "");
  return u.protocol === "https:" && !isIP(h) && h.includes(".") && !/(^|\.)(localhost|local|internal|lan)$/i.test(h);
}

/** Largest photo we download before shrinking it (suppliers' camera originals). */
const MAX_REMOTE_BYTES = 100 * 1024 * 1024;

/**
 * Shrink a big photo to at most 2000 px on its longest side (JPEG, quality
 * 85, EXIF rotation applied), so camera originals fit the 5 MB upload limit
 * and load fast. Uses sharp (installed with Next.js); returns the bytes
 * unchanged if sharp isn't available or the file isn't an image it reads.
 * @param {Buffer} bytes
 * @returns {Promise<Buffer>}
 */
async function shrinkPhoto(bytes) {
  try {
    const { default: sharp } = await import("sharp");
    return await sharp(bytes, { failOn: "none", limitInputPixels: 120_000_000 })
      .rotate()
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer();
  } catch {
    return bytes;
  }
}

/**
 * Fetch a link (checking every redirect hop) and return its bytes.
 * @param {string} link
 * @param {{ page?: boolean }} [opts]  page: open the address as it is, instead of turning a share link into a file download
 */
async function fetchBytes(link, { page = false } = {}) {
  const url = page ? link : directImageUrl(link);
  if (!url || !safeHost(new URL(url))) throw new UploadError("Not a valid https image link.");
  let res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(90_000) });
  for (let hops = 0; res.status >= 300 && res.status < 400 && hops < 5; hops++) {
    const next = new URL(res.headers.get("location") ?? "", url);
    if (!safeHost(next)) throw new UploadError("The link redirects somewhere not allowed.");
    res = await fetch(next, { redirect: "manual", signal: AbortSignal.timeout(90_000) });
  }
  if (res.status === 429) throw new UploadError("The photo site is limiting downloads. Wait a minute, then retry.");
  if (!res.ok || !res.body) throw new UploadError(`Download failed (HTTP ${res.status}).`);
  if (Number(res.headers.get("content-length")) > MAX_REMOTE_BYTES) throw new UploadError("The file is over 100 MB.");
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > MAX_REMOTE_BYTES) throw new UploadError("The file is over 100 MB.");
    chunks.push(chunk);
  }
  return { bytes: Buffer.concat(chunks), html: (res.headers.get("content-type") ?? "").includes("text/html") };
}

/** Shrink if needed, then store one photo. */
async function storePhoto(bytes, folder, html = false) {
  if (bytes.length > 1.5 * 1024 * 1024) bytes = await shrinkPhoto(bytes);
  if (bytes.length > MAX_UPLOAD_BYTES) throw new UploadError("Photo is too big even after shrinking. Upload a smaller copy by hand.");
  try {
    return await saveImage(new File([bytes], "image"), { folder });
  } catch (err) {
    if (err instanceof UploadError && html) {
      throw new UploadError('Got a web page, not a photo. Make sure the file is shared publicly ("Anyone with the link").');
    }
    throw err;
  }
}

const byName = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/**
 * The folder id in a Google Drive folder link, or null for any other link.
 * @param {string} link
 * @returns {string|null}
 */
export function driveFolderId(link) {
  let u;
  try {
    u = new URL(link);
  } catch {
    return null;
  }
  if (u.hostname !== "drive.google.com") return null;
  return u.pathname.match(/\/folders\/([A-Za-z0-9_-]{10,})/)?.[1] ?? null;
}

/**
 * Store the photos of a public Google Drive folder, in name order. Drive has no
 * "download the folder" link, so this reads the folder's public file list and
 * downloads each photo. Files that aren't photos are left out. If a download
 * fails, nothing is kept, so "Retry" gets the whole set instead of half of it.
 * @param {string} id
 * @param {string} folder
 * @param {number} max
 * @returns {Promise<string[]>}
 */
async function downloadDriveFolder(id, folder, max) {
  const { bytes } = await fetchBytes(`https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(id)}`, { page: true });
  const files = bytes
    .toString("utf8")
    .split('class="flip-entry"')
    .slice(1)
    .map((part) => ({ id: part.match(/\/file\/d\/([A-Za-z0-9_-]+)/)?.[1], name: part.match(/flip-entry-title">([^<]*)</)?.[1] ?? "" }))
    .filter((f) => f.id && /\.(jpe?g|png|webp|gif)$/i.test(f.name.trim()))
    .sort((a, b) => byName(a.name, b.name));
  if (!files.length) throw new UploadError('The Google Drive folder has no photos in it, or isn\'t shared publicly ("Anyone with the link").');

  const saved = [];
  let unreadable = null;
  try {
    for (const f of files) {
      if (saved.length >= Math.max(1, max)) break;
      const file = await fetchBytes(`https://drive.google.com/file/d/${f.id}/view`);
      if (file.html) throw new UploadError("Google Drive is limiting downloads right now. Wait a few minutes, then retry.");
      try {
        saved.push(await storePhoto(file.bytes, folder));
      } catch (err) {
        if (!(err instanceof UploadError)) throw err;
        unreadable = err; // a broken photo: carry on with the others
      }
    }
  } catch (err) {
    await Promise.all(saved.map(deleteStoredFile));
    throw err;
  }
  if (!saved.length) throw unreadable;
  return saved;
}

/**
 * Download a link and store its photos. A normal link gives one photo; a
 * shared FOLDER link (Google Drive, or Dropbox, which sends a zip) gives the
 * folder's photos in name order (1.jpg, 2.jpg … 10.jpg), up to `max`.
 * @param {string} link
 * @param {"dropship"|"products"} [folder]
 * @param {number} [max]
 * @returns {Promise<string[]>} stored URLs
 */
export async function downloadImages(link, folder = "dropship", max = 1) {
  const driveId = driveFolderId(link);
  if (driveId) return downloadDriveFolder(driveId, folder, max);
  const { bytes, html } = await fetchBytes(link);
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  if (!isZip) return [await storePhoto(bytes, folder, html)];

  let entries;
  try {
    let total = 0;
    entries = unzipSync(new Uint8Array(bytes), {
      filter: (f) => {
        if (!/\.(jpe?g|png|webp|gif)$/i.test(f.name) || /(^|\/)(__MACOSX|\.)/.test(f.name)) return false;
        total += f.originalSize;
        return f.originalSize > 0 && f.originalSize <= MAX_REMOTE_BYTES && total <= 400 * 1024 * 1024;
      },
    });
  } catch {
    throw new UploadError("The link is a folder, but its zip couldn't be opened.");
  }
  const names = Object.keys(entries).sort(byName);
  if (!names.length) throw new UploadError("The link is a folder with no photos in it.");
  const saved = [];
  for (const name of names.slice(0, Math.max(1, max))) saved.push(await storePhoto(Buffer.from(entries[name]), folder));
  return saved;
}

/**
 * Download one image link and store it (first photo if the link is a folder).
 * @param {string} link
 * @param {"dropship"|"products"} [folder]
 */
export async function downloadImage(link, folder = "dropship") {
  return (await downloadImages(link, folder, 1))[0];
}

/**
 * Download queued photo links for the next few products. Call repeatedly
 * until `remaining` is 0 (the admin page does this with a progress bar).
 * @param {number} [batch]  products per call
 * @returns {Promise<{ processed: number, saved: number, failed: number, remaining: number }>}
 */
export async function fetchQueuedPhotos(batch = 6) {
  await connectDB();
  const products = await DropProduct.find({ "pendingImages.0": { $exists: true } })
    .sort({ createdAt: 1, code: 1 })
    .limit(Math.min(20, Math.max(1, batch)))
    .select("images pendingImages failedImages")
    .lean();

  let saved = 0;
  let failed = 0;
  await Promise.all(
    products.map(async (p) => {
      const images = [...(p.images ?? [])];
      const failedImages = [...(p.failedImages ?? [])];
      let lastError = "";
      for (const link of p.pendingImages) {
        if (images.length >= MAX_DROP_IMAGES) break;
        try {
          images.push(await downloadImage(link));
          saved += 1;
        } catch (err) {
          failedImages.push(link);
          lastError = err instanceof UploadError ? err.message : "Couldn't download this photo.";
          failed += 1;
        }
      }
      const update = { $set: { images, failedImages, pendingImages: [] } };
      if (lastError) update.$set.imageError = lastError.slice(0, 200);
      else update.$unset = { imageError: "" };
      await DropProduct.updateOne({ _id: p._id }, update);
    })
  );
  if (products.length) await syncDropToInventory(products.map((p) => p._id));
  const remaining = await DropProduct.countDocuments({ "pendingImages.0": { $exists: true } });
  return { processed: products.length, saved, failed, remaining };
}

/** Put every failed photo link back in the queue. */
export async function retryFailedPhotos() {
  await connectDB();
  const r = await DropProduct.updateMany({ "failedImages.0": { $exists: true } }, [
    { $set: { pendingImages: { $concatArrays: ["$pendingImages", "$failedImages"] }, failedImages: [] } },
    { $unset: "imageError" },
  ], { updatePipeline: true });
  return r.modifiedCount;
}
