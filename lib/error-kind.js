/**
 * What went wrong when the browser shows the error page. Plain module (no
 * imports), shared by app/error.js and lib/top-line.js.
 */

/**
 * The internet connection broke during a request. Browsers word it differently:
 * Chrome "Failed to fetch", Firefox "NetworkError…", Safari "Load failed".
 * "Connection closed" is Next's own, when an answer stops halfway.
 * @param {unknown} err
 */
export function isConnectionError(err) {
  const e = /** @type {any} */ (err);
  if (!e || e.digest || e.name === "AbortError") return false; // a digest means the server answered
  const m = String(e.message ?? "");
  if (/^connection closed/i.test(m)) return true;
  return e.name === "TypeError" && /failed to fetch|networkerror|load failed|network connection was lost|internet connection appears to be offline|network error/i.test(m);
}

/**
 * The page is from before a deploy and asks for a code file that no longer exists.
 * @param {unknown} err
 */
export function isOldPageError(err) {
  const e = /** @type {any} */ (err);
  return e?.name === "ChunkLoadError" || /loading (css )?chunk|failed to load chunk|dynamically imported module|importing a module script failed/i.test(String(e?.message ?? ""));
}
