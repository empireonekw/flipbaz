import { monitorEventLoopDelay } from "node:perf_hooks";
import { AREAS, areaFor } from "./topology.js";

/**
 * In-memory traffic recorder for the admin System health map.
 *
 * server.js calls `recordRequest()` for every finished HTTP request and
 * `installLogCapture()` once at start. The admin data route reads it with
 * `metricsSnapshot()`. State lives on globalThis so the copy of this module
 * bundled into the Next app and the one server.js imports share it.
 *
 * Nothing is persisted: it covers the last 5 minutes and resets on restart.
 * Only the path (no query string, no headers, no IP) is kept for failures.
 */

const WINDOW_MS = 5 * 60 * 1000;
const MAX_EVENTS = 5000; // per area, enough for ~16 req/s over 5 min
const MAX_LOG = 50;
const MAX_FAILURES = 10;

/**
 * @typedef {{ t: number, ms: number, status: number }} ReqEvent
 * @typedef {{ t: number, level: "error"|"warn", text: string }} LogEntry
 */

function state() {
  if (!globalThis.__flipBazMonitor) {
    const loop = monitorEventLoopDelay({ resolution: 20 });
    loop.enable();
    globalThis.__flipBazMonitor = {
      startedAt: Date.now(),
      /** @type {Record<string, ReqEvent[]>} */
      events: Object.fromEntries(AREAS.map((a) => [a.id, []])),
      /** @type {Record<string, { t: number, path: string, status: number }[]>} */
      failures: Object.fromEntries(AREAS.map((a) => [a.id, []])),
      /** @type {{ t: number }[]} every tracked request, for the Visitors / gateway boxes */
      all: [],
      /** @type {LogEntry[]} */
      log: [],
      loop,
      logInstalled: false,
    };
  }
  return globalThis.__flipBazMonitor;
}

/** Drop events older than the window from the front of a time-ordered array. */
function prune(arr, now) {
  let i = 0;
  while (i < arr.length && now - arr[i].t > WINDOW_MS) i++;
  if (i) arr.splice(0, i);
  if (arr.length > MAX_EVENTS) arr.splice(0, arr.length - MAX_EVENTS);
}

/**
 * Record one finished request.
 * @param {{ path: string, isAction: boolean, status: number, ms: number }} req
 */
export function recordRequest({ path, isAction, status, ms }) {
  const area = areaFor(path, isAction);
  if (!area) return;
  const s = state();
  const now = Date.now();
  s.events[area].push({ t: now, ms, status });
  s.all.push({ t: now });
  prune(s.events[area], now);
  prune(s.all, now);
  if (status >= 500) {
    const f = s.failures[area];
    f.push({ t: now, path: path.slice(0, 120), status });
    if (f.length > MAX_FAILURES) f.shift();
  }
}

/**
 * Express-style wrapper for a Node request: times it and records it when the
 * response finishes. Call before handing the request to Next.
 * @param {import("node:http").IncomingMessage} req
 * @param {import("node:http").ServerResponse} res
 */
export function trackRequest(req, res) {
  const start = performance.now();
  const path = String(req.url ?? "/").split("?")[0];
  const isAction = Boolean(req.headers["next-action"]);
  res.once("finish", () => {
    recordRequest({ path, isAction, status: res.statusCode, ms: performance.now() - start });
  });
}

/**
 * One line of log text, trimmed and without colour codes. Handles both ANSI
 * escapes and browser-style `%c` styling (Next's dev logger passes the CSS as
 * extra arguments, which are dropped here).
 */
function toText(args) {
  const list = [...args];
  if (typeof list[0] === "string" && list[0].includes("%c")) {
    const styles = (list[0].match(/%c/g) ?? []).length;
    list[0] = list[0].replace(/%c/g, "");
    list.splice(1, styles);
  }
  return list
    .map((a) => (a instanceof Error ? `${a.name}: ${a.message}` : typeof a === "string" ? a : (() => { try { return JSON.stringify(a); } catch { return String(a); } })()))
    .join(" ")
    .replace(/\u001b\[[0-9;]*m/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 600);
}

/**
 * Log lines that aren't server problems: browser console messages Next
 * forwards in development, and cancelled requests (a visitor navigated away
 * mid-load), including the stack lines Next prints for them.
 */
const NOISE = [/^\[browser\]/, /AbortError|This operation was aborted/, /^at new DOMException/, /AbortController\.abort/];

/**
 * Keep the last server errors and warnings (console.error / console.warn and
 * Node process warnings) for the error log on the health page. The original
 * console output is unchanged.
 */
export function installLogCapture() {
  const s = state();
  if (s.logInstalled) return;
  s.logInstalled = true;
  const push = (level, args) => {
    const text = toText(args);
    if (!text || NOISE.some((re) => re.test(text))) return;
    s.log.push({ t: Date.now(), level, text });
    if (s.log.length > MAX_LOG) s.log.shift();
  };
  for (const level of /** @type {const} */ (["error", "warn"])) {
    const original = console[level].bind(console);
    console[level] = (...args) => {
      push(level, args);
      original(...args);
    };
  }
  process.on("warning", (w) => push("warn", [`(node:${process.pid}) ${w.name}: ${w.message}`]));
}

/** 95th percentile of a list of numbers (0 when empty). */
function p95(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
}

/**
 * Current numbers per area plus process stats and the error log.
 * @returns {{ areas: Record<string, { perMin: number, total5m: number, p95: number, errors5m: number, limited5m: number, lastFailures: { t: number, path: string, status: number }[] }>, visitorsPerMin: number, process: { rssMb: number, heapMb: number, uptimeSec: number, loopMs: number, startedAt: number }, log: LogEntry[], recording: boolean }}
 */
export function metricsSnapshot() {
  const s = state();
  const now = Date.now();
  const areas = {};
  for (const a of AREAS) {
    const ev = s.events[a.id];
    prune(ev, now);
    areas[a.id] = {
      perMin: ev.filter((e) => now - e.t <= 60_000).length,
      total5m: ev.length,
      p95: Math.round(p95(ev.map((e) => e.ms))),
      errors5m: ev.filter((e) => e.status >= 500).length,
      limited5m: ev.filter((e) => e.status === 429).length,
      lastFailures: s.failures[a.id].filter((f) => now - f.t <= WINDOW_MS).slice().reverse(),
    };
  }
  prune(s.all, now);
  const mem = process.memoryUsage();
  return {
    areas,
    visitorsPerMin: s.all.filter((e) => now - e.t <= 60_000).length,
    process: {
      rssMb: Math.round(mem.rss / 1048576),
      heapMb: Math.round(mem.heapUsed / 1048576),
      uptimeSec: Math.round(process.uptime()),
      loopMs: Math.round(s.loop.mean / 1e6),
      startedAt: s.startedAt,
    },
    log: s.log.slice().reverse(),
    // false when the app runs under plain `next dev` (no custom server recording traffic)
    recording: Boolean(s.logInstalled),
  };
}
