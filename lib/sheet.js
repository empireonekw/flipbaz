import { Unzip, UnzipInflate, strFromU8, unzipSync } from "fflate";
import { parseCsv } from "./csv.js";

/**
 * Read the first worksheet of a spreadsheet into rows of text cells.
 * Supports .xlsx (Excel, read with the zip library already in the project:
 * shared strings + inline strings + numbers) and .csv.
 */

const MAX_ROWS = 10000;

const decode = (s) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");

/** All text runs inside one <si> / <is> element. */
const textOf = (xml) => decode([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));

/** "AB" → 27 (0-based column index). */
function colIndex(ref) {
  const letters = ref.match(/^[A-Z]+/)?.[0] ?? "A";
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/**
 * @param {Uint8Array} bytes  .xlsx file
 * @returns {string[][]}
 */
export function readXlsx(bytes) {
  let files;
  try {
    files = unzipSync(bytes, { filter: (f) => f.name === "xl/sharedStrings.xml" || f.name === "xl/workbook.xml" || f.name === "xl/_rels/workbook.xml.rels" });
  } catch {
    throw new Error("That file isn't a valid Excel (.xlsx) file.");
  }
  const shared = files["xl/sharedStrings.xml"] ? [...strFromU8(files["xl/sharedStrings.xml"]).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1])) : [];

  // First sheet in workbook order.
  let sheetPath = "xl/worksheets/sheet1.xml";
  const wb = files["xl/workbook.xml"] && strFromU8(files["xl/workbook.xml"]);
  const rels = files["xl/_rels/workbook.xml.rels"] && strFromU8(files["xl/_rels/workbook.xml.rels"]);
  const firstRid = wb?.match(/<sheet\b[^>]*r:id="([^"]+)"/)?.[1];
  const target = firstRid && rels?.match(new RegExp(`<Relationship\\b[^>]*Id="${firstRid}"[^>]*Target="([^"]+)"`))?.[1];
  if (target) sheetPath = `xl/${target.replace(/^\/?xl\//, "")}`;

  const rows = [];
  const parsed = streamSheet(bytes, sheetPath, (row) => {
    const filled = Array.from(row, (v) => (v == null ? "" : String(v)));
    if (!filled.some((v) => v.trim())) return false;
    rows.push(filled);
    if (rows.length > MAX_ROWS) throw new Error(`The sheet has more than ${MAX_ROWS} rows. Split it up.`);
    return true;
  }, shared);
  if (!parsed) throw new Error("No worksheet found in that file.");
  return rows;
}

/**
 * Inflate one worksheet in chunks and hand each parsed row to `onRow`, keeping
 * only the unparsed tail in memory. Stops parsing after 500 rows in a row
 * without values (sheets often carry a million formatted, empty rows).
 * @returns {boolean} whether the sheet was found
 */
function streamSheet(bytes, sheetPath, onRow, shared) {
  let found = false;
  let done = false;
  let buf = "";
  let emptyRun = 0;
  const decoder = new TextDecoder("utf-8");

  const take = () => {
    let pos = 0;
    while (!done) {
      const start = buf.indexOf("<row", pos);
      if (start < 0) {
        pos = buf.length;
        break;
      }
      const openEnd = buf.indexOf(">", start);
      if (openEnd < 0) {
        pos = start;
        break;
      }
      let body = "";
      if (buf[openEnd - 1] === "/") pos = openEnd + 1;
      else {
        const end = buf.indexOf("</row>", openEnd);
        if (end < 0) {
          pos = start;
          break;
        }
        body = buf.slice(openEnd + 1, end);
        pos = end + 6;
      }
      const hasValue = (body.includes("<v>") || body.includes("<is>")) && onRow(parseRow(body, shared));
      emptyRun = hasValue ? 0 : emptyRun + 1;
      if (emptyRun >= 500) done = true;
    }
    buf = buf.slice(pos);
  };

  const unzip = new Unzip((file) => {
    if (file.name !== sheetPath && !(sheetPath === "xl/worksheets/sheet1.xml" && !found && /^xl\/worksheets\/sheet\d+\.xml$/.test(file.name))) return;
    if (found) return;
    found = true;
    file.ondata = (err, chunk, final) => {
      if (err) throw err;
      if (done) return;
      buf += decoder.decode(chunk, { stream: !final });
      take();
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  // Feed small slices so the sheet arrives in small pieces, and stop early.
  const STEP = 64 * 1024;
  for (let i = 0; i < bytes.length && !done; i += STEP) unzip.push(bytes.subarray(i, i + STEP), i + STEP >= bytes.length);
  return found;
}

/** One <row> body → sparse array of cell text. */
function parseRow(body, shared) {
  const row = [];
  for (const cm of body.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const attrs = cm[1];
    const cell = cm[2] ?? "";
    const ref = attrs.match(/\br="([A-Z]+)\d+"/)?.[1];
    const type = attrs.match(/\bt="([^"]+)"/)?.[1];
    let value = "";
    if (type === "s") value = shared[Number(cell.match(/<v>([\s\S]*?)<\/v>/)?.[1])] ?? "";
    else if (type === "inlineStr") value = textOf(cell);
    else value = decode(cell.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "");
    row[ref ? colIndex(ref) : row.length] = value;
  }
  return row;
}

/**
 * Rows from an uploaded file: .xlsx or .csv (decided by the bytes).
 * @param {File} file
 * @returns {Promise<string[][]>}
 */
export async function readSheetFile(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (isZip) return readXlsx(bytes);
  return parseCsv(new TextDecoder("utf-8").decode(bytes));
}
