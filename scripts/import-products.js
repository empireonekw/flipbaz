/**
 * Import Flip Baz products from the product sheet + Google Drive listing packs.
 *
 *   npm run import:products -- --sheet <google-sheet-id> --limit 10
 *   npm run import:products -- --csv path/to/sheet.csv --offset 10 --limit 100
 *
 * The sheet (first tab) has the columns:
 *   #, Product Name, Listing SKU, Category, Price (Rs), Listing Pack
 * "Listing Pack" is a Google Drive link to a zip with `<name>-listing.json`
 * (description, material, weight, handling time, options) and `images/*.jpg` (also .jfif/.png/.webp).
 * The sheet and the packs must be shared as "Anyone with the link can view".
 *
 * For each row it:
 * - creates the category if it doesn't exist yet (photo = its first product's);
 * - turns the sheet SKU (NB-00851) into a Flip Baz SKU (FB-00851);
 * - downloads the pack, saves up to MAX_PHOTOS photos through lib/storage.js
 *   and turns the description's markdown into plain text;
 * - upserts the product by SKU, so running it again updates rather than
 *   duplicates. Products that already have photos keep them (no re-download)
 *   unless you pass --refresh-photos.
 *
 * Rows whose pack isn't on Drive yet are skipped (--include-no-pack imports
 * them without photos).
 *
 * Flags: --sheet <id> | --csv <file>, --offset N (start after N rows),
 * --limit N (stop after N products), --include-no-pack,
 * --markup 1.6 (suggested retail = cost × markup, rounded to …99),
 * --refresh-photos, --dry-run (read + report, write nothing).
 *
 * Products are Flip Baz's own (seller: null), approved and active. Only the
 * Category and Product collections are written; nothing is deleted.
 *
 * Photos are saved with the app's own upload helper (lib/storage.js). It
 * starts with `import "server-only"`, a marker Next.js provides at build time;
 * outside Next it is mapped to an empty module below.
 */
import { registerHooks } from "node:module";
import { unzipSync } from "fflate";
import { readFile } from "node:fs/promises";
import { connectDB, disconnectDB, DB_NAME } from "../lib/db.js";
import { Category, Product } from "../lib/models/index.js";
import { slugify } from "../lib/format.js";

registerHooks({
  resolve: (specifier, context, next) =>
    specifier === "server-only" ? { url: "data:text/javascript,", shortCircuit: true } : next(specifier, context),
});
const { saveImage, deleteStoredFile } = await import("../lib/storage.js");
// sharp ships with Next.js (its image optimiser); used to shrink camera-size photos.
const sharp = (await import("sharp")).default;

const MAX_PHOTOS = 8;
/** Longest side of a stored photo, in pixels (packs carry 5–6 MB camera files). */
const PHOTO_SIZE = 1600;

/* ---------- arguments ---------- */

function parseArgs(argv) {
  const args = { offset: 0, limit: Infinity, markup: 1.6, refreshPhotos: false, dryRun: false, includeNoPack: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === "--sheet") args.sheet = next();
    else if (a === "--csv") args.csv = next();
    else if (a === "--offset") args.offset = Number(next());
    else if (a === "--limit") args.limit = Number(next());
    else if (a === "--markup") args.markup = Number(next());
    else if (a === "--refresh-photos") args.refreshPhotos = true;
    else if (a === "--dry-run") args.dryRun = true;
    else if (a === "--include-no-pack") args.includeNoPack = true;
    else throw new Error(`Unknown option: ${a}`);
  }
  if (!args.sheet && !args.csv) throw new Error("Pass --sheet <google-sheet-id> or --csv <file>");
  if (!(args.markup >= 1)) throw new Error("--markup must be 1 or more");
  return args;
}

/* ---------- sheet ---------- */

/**
 * Minimal RFC 4180 CSV parser (quoted fields, doubled quotes, newlines in quotes).
 * @param {string} text
 * @returns {string[][]}
 */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push(field), (field = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field), rows.push(row), (row = []), (field = "");
    } else field += c;
  }
  if (field || row.length) row.push(field), rows.push(row);
  return rows.filter((r) => r.some((f) => f.trim()));
}

async function loadSheet({ sheet, csv }) {
  let text;
  if (csv) text = await readFile(csv, "utf8");
  else {
    if (!/^[\w-]{20,}$/.test(sheet)) throw new Error("That doesn't look like a Google Sheet id");
    const res = await fetch(`https://docs.google.com/spreadsheets/d/${sheet}/export?format=csv&gid=0`);
    if (!res.ok || !/csv/.test(res.headers.get("content-type") ?? "")) {
      throw new Error(`Couldn't read the sheet (HTTP ${res.status}). Is it shared as "Anyone with the link"?`);
    }
    text = await res.text();
  }
  const [header, ...rows] = parseCsv(text);
  const col = (name) => {
    const i = header.findIndex((h) => h.trim().toLowerCase().startsWith(name));
    if (i < 0) throw new Error(`Sheet has no "${name}" column`);
    return i;
  };
  const c = { title: col("product name"), sku: col("listing sku"), category: col("category"), price: col("price"), pack: col("listing pack") };
  return rows.map((r) => ({
    title: r[c.title]?.trim() ?? "",
    sku: r[c.sku]?.trim() ?? "",
    category: r[c.category]?.trim() ?? "",
    price: Number(String(r[c.price] ?? "").replace(/[^\d.]/g, "")),
    pack: r[c.pack]?.trim() ?? "",
  }));
}

/* ---------- shaping ---------- */

/** NB-00851 → FB-00851 (any other SKU: FB- + its cleaned text). */
function flipBazSku(sku) {
  const m = sku.match(/(\d+)\s*$/);
  return m ? `FB-${m[1].padStart(5, "0")}` : `FB-${sku.replace(/[^A-Z0-9]+/gi, "-").toUpperCase()}`;
}

/** Fit a long marketplace title into 120 characters, cutting at a comma or word. */
function shortTitle(title) {
  const t = title.replace(/\s+/g, " ").trim();
  if (t.length <= 120) return t;
  const parts = t.split(/,\s*/);
  let out = parts[0];
  for (const p of parts.slice(1)) {
    if (`${out}, ${p}`.length > 120) break;
    out = `${out}, ${p}`;
  }
  return out.length <= 120 ? out : out.slice(0, 117).replace(/\s+\S*$/, "") + "…";
}

/** Title-case a sheet title written in capitals ("LEATHER JACKET" → "Leather Jacket"). */
function tidyTitle(title) {
  return title === title.toUpperCase() ? title.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()) : title;
}

/**
 * Markdown description → plain text (the site shows it with line breaks kept).
 * Drops any line that names the pack tool's brand.
 */
function plainDescription(md) {
  return String(md ?? "")
    .split("\n")
    .filter((l) => !/nova\s*bazaar/i.test(l))
    .map((l) =>
      l
        .replace(/^#{1,6}\s*/, "")
        .replace(/\*\*(.+?)\*\*/g, "$1")
        .replace(/__(.+?)__/g, "$1")
        .replace(/^\s*[-*]\s+/, "• ")
        .trimEnd()
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 4000);
}

/** Suggested retail price: cost × markup, rounded up to the next …99. */
function retailFor(cost, markup) {
  return Math.ceil((cost * markup + 1) / 100) * 100 - 1;
}

/** Upper number of a range like "5–7 business days" (fallback 7). */
function upperDays(text) {
  const nums = String(text ?? "").match(/\d+/g);
  return nums ? Math.min(60, Number(nums.at(-1))) : 7;
}

/** Sizes / colours from the pack's options list, whatever shape each entry has. */
function optionValues(options, re) {
  const out = [];
  for (const o of Array.isArray(options) ? options : []) {
    const name = String(o?.name ?? o?.label ?? o?.type ?? "");
    if (!re.test(name)) continue;
    const vals = o.values ?? o.options ?? o.choices ?? [];
    for (const v of vals) {
      const s = String(typeof v === "object" ? (v.value ?? v.label ?? v.name ?? "") : v).trim();
      if (s && !out.includes(s)) out.push(s.slice(0, 40));
    }
  }
  return out.slice(0, 30);
}

/* ---------- Drive pack ---------- */

function driveId(link) {
  return link.match(/\/d\/([\w-]{20,})/)?.[1] ?? link.match(/[?&]id=([\w-]{20,})/)?.[1] ?? null;
}

/**
 * Download a pack and pull out its listing.json and photos.
 * @returns {Promise<{ listing: any, photos: { name: string, bytes: Uint8Array }[] }>}
 */
async function readPack(id) {
  const res = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`);
  if (!res.ok) throw new Error(`download failed (HTTP ${res.status})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error('not a zip: is the file shared as "Anyone with the link"?');

  const files = unzipSync(bytes, {
    filter: (f) => /-listing\.json$/i.test(f.name) || /(^|\/)images\/[^/]+\.(jpe?g|jfif|png|webp)$/i.test(f.name),
  });
  const jsonName = Object.keys(files).find((n) => /-listing\.json$/i.test(n) && !n.includes("/"))
    ?? Object.keys(files).find((n) => /-listing\.json$/i.test(n));
  const listing = jsonName ? JSON.parse(new TextDecoder().decode(files[jsonName]))?.product ?? {} : {};
  const photos = Object.entries(files)
    .filter(([n]) => /images\//i.test(n))
    .map(([name, b]) => ({ name, bytes: b, n: Number(name.match(/-(\d+)\.\w+$/)?.[1] ?? 999) }))
    .sort((a, b) => a.n - b.n);
  return { listing, photos };
}

/**
 * Shrink each photo to PHOTO_SIZE px WebP and save it through lib/storage.js.
 * A photo that can't be read is skipped.
 */
async function savePhotos(photos) {
  const urls = [];
  for (const p of photos) {
    if (urls.length >= MAX_PHOTOS) break;
    try {
      const webp = await sharp(p.bytes)
        .rotate()
        .resize(PHOTO_SIZE, PHOTO_SIZE, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
      urls.push(await saveImage(new File([webp], "photo.webp", { type: "image/webp" }), { folder: "products" }));
    } catch (err) {
      console.log(`    (skipped a photo: ${err.message})`);
    }
  }
  return urls;
}

/* ---------- main ---------- */

async function ensureCategory(name, cache) {
  const slug = slugify(name);
  if (cache.has(slug)) return cache.get(slug);
  let cat = await Category.findOne({ slug });
  if (!cat) {
    const sortOrder = (await Category.countDocuments()) + 1;
    cat = await Category.create({ name: name.slice(0, 60), slug, sortOrder });
    console.log(`  + category "${name}"`);
  }
  cache.set(slug, cat);
  return cat;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const all = await loadSheet(args);
  const rows = all.slice(args.offset);
  const limitText = Number.isFinite(args.limit) ? `up to ${args.limit} products` : "all products";
  console.log(`Sheet: ${all.length} rows. Importing ${limitText} from row ${args.offset + 1}${args.dryRun ? " (dry run)" : ""}.`);

  await connectDB();
  console.log(`Database: ${DB_NAME}`);
  const cats = new Map();
  const tally = { created: 0, updated: 0, failed: 0, noPhotos: 0, skipped: 0 };
  let done = 0;

  for (const [i, row] of rows.entries()) {
    if (done >= args.limit) break;
    const n = args.offset + i + 1;
    const label = `#${n} ${row.sku}`;
    if (!driveId(row.pack) && !args.includeNoPack) {
      tally.skipped++;
      console.log(`  – ${label}: no Drive pack yet, skipped`);
      continue;
    }
    done++;
    try {
      if (!row.title || !row.sku || !row.category || !(row.price > 0)) throw new Error("missing title, SKU, category or price");
      const sku = flipBazSku(row.sku);
      const existing = await Product.findOne({ sku }).select("images slug").lean();
      const id = driveId(row.pack);
      const wantPhotos = id && (args.refreshPhotos || !existing?.images?.length);

      const pack = wantPhotos ? await readPack(id) : { listing: {}, photos: [] };
      const l = pack.listing;
      const title = shortTitle(tidyTitle(row.title));
      const description =
        plainDescription(l.description) || `${title}.\n\nMade to order and quality-checked before it ships.`;

      const doc = {
        title,
        description,
        sku,
        costPrice: row.price,
        suggestedRetailPrice: retailFor(row.price, args.markup),
        processingDays: upperDays(l.handlingTime),
        ...(l.material ? { material: String(l.material).slice(0, 120) } : {}),
        ...(l.weightGrams > 0 ? { weightKg: Math.min(200, Math.round(l.weightGrams) / 1000) } : {}),
        sizes: optionValues(l.options, /size/i),
        colors: optionValues(l.options, /colou?r/i),
        seller: null,
        active: true,
        reviewStatus: "APPROVED",
      };

      if (args.dryRun) {
        console.log(`  ${label} → ${sku} "${title}" Rs ${row.price} · ${pack.photos.length} photos in pack`);
        continue;
      }

      const category = await ensureCategory(row.category, cats);
      doc.category = category._id;
      if (wantPhotos) {
        const urls = await savePhotos(pack.photos);
        if (urls.length) {
          doc.images = urls;
          // Replacing photos (--refresh-photos): remove the old files from disk.
          for (const old of existing?.images ?? []) await deleteStoredFile(old).catch(() => {});
        }
      }
      if (!existing) doc.slug = `${slugify(title).slice(0, 70).replace(/-+$/, "")}-${sku.toLowerCase().replace(/^fb-/, "")}`;

      await Product.updateOne({ sku }, { $set: doc }, { upsert: true, runValidators: true });
      const photoCount = doc.images?.length ?? existing?.images?.length ?? 0;
      if (!photoCount) tally.noPhotos++;
      if (!category.image && doc.images?.[0]) {
        await Category.updateOne({ _id: category._id }, { $set: { image: doc.images[0] } });
        category.image = doc.images[0];
      }
      existing ? tally.updated++ : tally.created++;
      console.log(`  ✓ ${label} → ${sku} (${photoCount} photos)`);
    } catch (err) {
      tally.failed++;
      console.log(`  ✗ ${label}: ${err.message}`);
    }
  }

  console.log(
    `Done. Created ${tally.created}, updated ${tally.updated}, failed ${tally.failed}, ` +
      `without photos ${tally.noPhotos}, skipped (no pack) ${tally.skipped}.`
  );
}

main()
  .catch((err) => {
    console.error(`Import stopped: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
