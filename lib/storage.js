import "server-only";
import { copyFile, mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import crypto from "node:crypto";

/**
 * File storage helper. Everything that saves, reads or deletes uploaded files
 * goes through here, so switching to Cloudinary or S3 later means changing
 * only this module (keep the same function signatures and return URLs).
 *
 * Current driver: local disk under <project>/storage/uploads, served through
 * the /uploads/[...path] route handler. (We don't write into /public because
 * `next start` only serves files that existed in /public at build time.)
 *
 * NOTE: serverless hosts such as Vercel don't keep files written at runtime,
 * so swap this driver for S3/Cloudinary before relying on uploads there.
 */

/** Upload problem whose message is safe to show the user. */
export class UploadError extends Error {}

/**
 * Upload folders. `payments`, `requests`, `kyc` (seller ID + selfie) and `qc`
 * (quality-check videos) are private (owner / order parties + admins only).
 */
export const UPLOAD_FOLDERS = Object.freeze(["products", "categories", "payments", "requests", "kyc", "qc", "chat", "dropship"]);
export const PRIVATE_FOLDERS = Object.freeze(["payments", "requests", "kyc", "qc", "chat"]);

/** Max upload size in bytes (5 MB). */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Allowed image types, detected from file bytes (not the client's claim). */
const SIGNATURES = [
  { ext: "jpg", mime: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: "png", mime: "image/png", test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { ext: "webp", mime: "image/webp", test: (b) => b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP" },
  { ext: "gif", mime: "image/gif", test: (b) => b.toString("ascii", 0, 3) === "GIF" },
];

/** Max quality-check video size in bytes (50 MB). */
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

/** Allowed video types, detected from the first bytes. MP4/MOV have "ftyp" at byte 4. */
const VIDEO_SIGNATURES = [
  { ext: "mov", mime: "video/quicktime", test: (b) => b.toString("ascii", 4, 8) === "ftyp" && b.toString("ascii", 8, 12) === "qt  " },
  { ext: "mp4", mime: "video/mp4", test: (b) => b.toString("ascii", 4, 8) === "ftyp" },
  { ext: "webm", mime: "video/webm", test: (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 },
];

const MIME_BY_EXT = Object.fromEntries([...SIGNATURES, ...VIDEO_SIGNATURES].map((s) => [s.ext, s.mime]));
const SAFE_NAME = /^[a-z0-9-]+\.(jpg|png|webp|gif|mp4|mov|webm)$/;
const VIDEO_EXT = /\.(mp4|mov|webm)$/;

/** Is this stored file a video (served with byte ranges)? */
export const isVideoName = (name) => VIDEO_EXT.test(name);

/** Absolute disk path for folder/name (statically scoped to storage/uploads). */
function diskPath(folder, name) {
  return path.join(process.cwd(), "storage", "uploads", folder, name);
}

/**
 * Split an /uploads/<folder>/<name> URL, validating both parts.
 * @param {string} url
 * @returns {{ folder: string, name: string } | null}
 */
export function parseUploadUrl(url) {
  if (typeof url !== "string") return null;
  const m = url.match(/^\/uploads\/([a-z]+)\/([^/]+)$/);
  if (!m || !UPLOAD_FOLDERS.includes(m[1]) || !SAFE_NAME.test(m[2])) return null;
  return { folder: m[1], name: m[2] };
}

/**
 * Save an uploaded image.
 * @param {File} file          from FormData
 * @param {Object} opts
 * @param {"products"|"categories"|"payments"|"requests"|"kyc"} opts.folder
 * @returns {Promise<string>}  URL, e.g. "/uploads/payments/mf3k2-ab12….jpg"
 * @throws {UploadError} with a user-friendly message for bad files
 */
export async function saveImage(file, { folder }) {
  if (!UPLOAD_FOLDERS.includes(folder)) throw new Error("Invalid upload folder");
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    throw new UploadError("Please choose an image to upload.");
  }
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("Images must be 5 MB or smaller.");

  const bytes = Buffer.from(await file.arrayBuffer());
  const type = SIGNATURES.find((s) => s.test(bytes));
  if (!type) throw new UploadError("Only JPG, PNG, WebP or GIF images are allowed.");

  const name = `${Date.now().toString(36)}-${crypto.randomBytes(8).toString("hex")}.${type.ext}`;
  await mkdir(path.dirname(diskPath(folder, name)), { recursive: true });
  await writeFile(diskPath(folder, name), bytes);
  return `/uploads/${folder}/${name}`;
}

/**
 * Save an uploaded video by streaming the request body straight to disk, so a
 * 50 MB file never sits in memory. Stops (and deletes the part written) as
 * soon as it goes over `MAX_VIDEO_BYTES`; the type is checked from the bytes.
 * @param {ReadableStream<Uint8Array>} body   web stream, e.g. request.body
 * @param {Object} opts
 * @param {"qc"} opts.folder
 * @returns {Promise<string>}  URL, e.g. "/uploads/qc/mf3k2-ab12….mp4"
 * @throws {UploadError}
 */
export async function saveVideoStream(body, { folder }) {
  if (!UPLOAD_FOLDERS.includes(folder)) throw new Error("Invalid upload folder");
  if (!body) throw new UploadError("Please choose a video to upload.");
  const base = `${Date.now().toString(36)}-${crypto.randomBytes(8).toString("hex")}`;
  const tmp = diskPath(folder, `${base}.part`);
  await mkdir(path.dirname(tmp), { recursive: true });

  let size = 0;
  let head = Buffer.alloc(0);
  const meter = new Transform({
    transform(chunk, _enc, done) {
      size += chunk.length;
      if (size > MAX_VIDEO_BYTES) return done(new UploadError("Videos must be 50 MB or smaller. Record a shorter clip."));
      if (head.length < 16) head = Buffer.concat([head, chunk.subarray(0, 16 - head.length)]);
      done(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(body), meter, createWriteStream(tmp));
    if (size === 0) throw new UploadError("Please choose a video to upload.");
    const type = VIDEO_SIGNATURES.find((s) => s.test(head));
    if (!type) throw new UploadError("Only MP4, MOV or WebM videos are allowed.");
    const name = `${base}.${type.ext}`;
    await rename(tmp, diskPath(folder, name));
    return `/uploads/${folder}/${name}`;
  } catch (err) {
    await unlink(tmp).catch(() => {});
    if (err instanceof UploadError) throw err;
    throw new UploadError("The upload didn't finish. Check your connection and try again.");
  }
}

/**
 * Open an uploaded video for streaming, optionally a byte range (phones need
 * ranges to play and seek video).
 * @param {string} folder
 * @param {string} name
 * @param {string|null} rangeHeader  e.g. "bytes=0-"
 * @returns {Promise<{ stream: ReadableStream, size: number, start: number, end: number, partial: boolean, contentType: string } | { invalidRange: true, size: number } | null>}
 */
export async function openUploadStream(folder, name, rangeHeader) {
  if (!UPLOAD_FOLDERS.includes(folder) || !SAFE_NAME.test(name)) return null;
  const file = diskPath(folder, name);
  let size;
  try {
    size = (await stat(file)).size;
  } catch {
    return null;
  }
  let start = 0;
  let end = size - 1;
  let partial = false;
  const m = rangeHeader?.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    partial = true;
    if (m[1]) {
      start = Number(m[1]);
      end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    } else {
      start = Math.max(0, size - Number(m[2]));
    }
    if (start > end || start >= size) return { invalidRange: true, size };
  }
  const stream = Readable.toWeb(createReadStream(file, { start, end }));
  return { stream, size, start, end, partial, contentType: MIME_BY_EXT[name.split(".").pop()] ?? "application/octet-stream" };
}

/**
 * Read an uploaded file for serving.
 * @param {string} folder
 * @param {string} name
 * @returns {Promise<{ bytes: Buffer, contentType: string } | null>}
 */
export async function readUpload(folder, name) {
  if (!UPLOAD_FOLDERS.includes(folder) || !SAFE_NAME.test(name)) return null;
  try {
    const bytes = await readFile(diskPath(folder, name));
    return { bytes, contentType: MIME_BY_EXT[name.split(".").pop()] ?? "application/octet-stream" };
  } catch {
    return null;
  }
}

/**
 * Copy a stored file into another upload folder under a new name.
 * @param {string} url      "/uploads/<folder>/<name>"
 * @param {string} folder   target folder
 * @returns {Promise<string|null>} new URL, or null if the source is missing
 */
export async function copyStoredFile(url, folder) {
  const src = parseUploadUrl(url);
  if (!src || !UPLOAD_FOLDERS.includes(folder)) return null;
  const ext = src.name.split(".").pop();
  const name = `${Date.now().toString(36)}-${crypto.randomBytes(8).toString("hex")}.${ext}`;
  try {
    await mkdir(path.dirname(diskPath(folder, name)), { recursive: true });
    await copyFile(diskPath(src.folder, src.name), diskPath(folder, name));
    return `/uploads/${folder}/${name}`;
  } catch {
    return null;
  }
}

/**
 * Delete an uploaded file. Anything that isn't an /uploads/ URL (e.g. seeded
 * /seed/ images) is ignored.
 * @param {string} url
 * @returns {Promise<void>}
 */
export async function deleteStoredFile(url) {
  const parsed = parseUploadUrl(url);
  if (parsed) await unlink(diskPath(parsed.folder, parsed.name)).catch(() => {});
}
