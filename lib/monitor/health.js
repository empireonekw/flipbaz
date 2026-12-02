import "server-only";
import { access, constants, stat } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Payment } from "@/lib/models";
import { getPaymentAccounts } from "@/lib/payments/accounts";
import { listBlocks } from "@/lib/security/limiter";
import { metricsSnapshot } from "./metrics";
import { AREAS, SERVICES, SLOW_P95_MS } from "./topology";

/**
 * Builds the System health report for the admin map: live traffic per area
 * (from metrics.js), a quick check of every service, a status per box and a
 * plain-language "needs attention" list. Admin only (see the data route).
 *
 * Statuses: "ok" (green), "warn" (amber: slow, rate-limited or needs a look),
 * "error" (red: failing), "idle" (grey: no traffic in the last 5 minutes).
 */

/** @typedef {"ok"|"warn"|"error"|"idle"} Status */

/**
 * In development every page is compiled on its first visit, which takes
 * seconds and would flag everything as "slow". Speed warnings are therefore
 * production-only; the numbers are still shown.
 */
const DEV = process.env.NODE_ENV !== "production";

const RANK = { idle: 0, ok: 1, warn: 2, error: 3 };
/** @param {Status[]} list */
const worst = (list) => list.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), "ok");

const ms = (n) => `${Math.round(n)} ms`;
const ago = (t) => {
  const h = (Date.now() - t) / 3_600_000;
  return h >= 24 ? `${Math.floor(h / 24)} d` : h >= 1 ? `${Math.floor(h)} h` : `${Math.max(1, Math.round(h * 60))} min`;
};

async function checkMongo() {
  try {
    const t = performance.now();
    await connectDB();
    await mongoose.connection.db.admin().ping();
    const took = performance.now() - t;
    return took > 1000
      ? { status: "warn", detail: `Slow · ping ${ms(took)}`, problems: [`The database answered slowly (${ms(took)}). Check MongoDB Atlas or the server's network.`] }
      : { status: "ok", detail: `Connected · ping ${ms(took)}`, problems: [] };
  } catch (err) {
    return { status: "error", detail: "Not reachable", problems: [`Can't reach the database (${err?.name ?? "error"}). Pages that load data will fail. Check MONGODB_URI and Atlas Network Access.`] };
  }
}

function checkSockets() {
  const io = globalThis.__flipBazIO;
  if (!io) {
    return { status: "error", detail: "Not running", problems: ["Live chat and live Updates are off: the app was started without the custom server. Use npm run dev / npm start."] };
  }
  const n = io.engine?.clientsCount ?? 0;
  return { status: "ok", detail: `${n} live connection${n === 1 ? "" : "s"}`, problems: [] };
}

async function checkStorage() {
  const dir = path.join(process.cwd(), "storage", "uploads");
  try {
    await stat(dir);
  } catch {
    return { status: "ok", detail: "Empty (created on first upload)", problems: [] };
  }
  try {
    await access(dir, constants.W_OK);
    return { status: "ok", detail: "Server disk (writable)", problems: [] };
  } catch {
    return { status: "error", detail: "Not writable", problems: ["The uploads folder can't be written to, so image and payment-proof uploads will fail. Fix the folder permissions on the server."] };
  }
}

async function checkPayments() {
  const accounts = getPaymentAccounts();
  const problems = [];
  let status = /** @type {Status} */ ("ok");
  if (!accounts.length) {
    status = "error";
    problems.push("No payment account is set up, so sellers can't pay. Add PAYMENT_JAZZCASH_NUMBER (or EasyPaisa / bank) to the environment.");
  }
  let queue = "";
  try {
    await connectDB();
    const [count, oldest] = await Promise.all([
      Payment.countDocuments({ status: "PENDING" }),
      Payment.findOne({ status: "PENDING" }).sort({ createdAt: 1 }).select("createdAt").lean(),
    ]);
    if (count) {
      queue = ` · ${count} to review (oldest ${ago(oldest.createdAt)})`;
      if (Date.now() - new Date(oldest.createdAt).getTime() > 24 * 3_600_000) {
        status = worst([status, "warn"]);
        problems.push(`${count} payment${count === 1 ? "" : "s"} waiting, the oldest for over a day. Sellers are waiting to be activated: open Payments.`);
      }
    }
  } catch {
    // The MongoDB box already reports database trouble.
  }
  return { status, detail: `Manual · ${accounts.length} method${accounts.length === 1 ? "" : "s"}${queue}`, problems };
}

/**
 * The full report shown on Admin → System health.
 */
export async function buildHealthReport() {
  const snap = metricsSnapshot();
  const [mongodb, storage, payments] = await Promise.all([checkMongo(), checkStorage(), checkPayments()]);
  const services = { mongodb, sockets: checkSockets(), storage, payments };

  /** Areas: traffic numbers plus a status and reasons. */
  const areas = {};
  for (const a of AREAS) {
    const m = snap.areas[a.id];
    const problems = [];
    let status = /** @type {Status} */ (m.total5m ? "ok" : "idle");
    if (m.errors5m) {
      status = "error";
      problems.push(`${m.errors5m} request${m.errors5m === 1 ? "" : "s"} failed with a server error in the last 5 minutes${m.lastFailures[0] ? ` (latest: ${m.lastFailures[0].status} on ${m.lastFailures[0].path})` : ""}. Check the error log below.`);
    }
    if (m.limited5m) {
      status = worst([status, "warn"]);
      problems.push(`${m.limited5m} request${m.limited5m === 1 ? " was" : "s were"} rate-limited (someone is sending too many requests).`);
    }
    if (!DEV && m.total5m && m.p95 > SLOW_P95_MS) {
      status = worst([status, "warn"]);
      problems.push(`Slow: 95% of requests finish within ${ms(m.p95)} (aim for under ${ms(SLOW_P95_MS)}).`);
    }
    areas[a.id] = { ...m, status, problems };
  }

  const limited = Object.values(snap.areas).reduce((n, a) => n + a.limited5m, 0);
  const blocks = listBlocks().length;
  const tracked = Object.values(snap.areas).reduce((n, a) => n + a.total5m, 0);

  const gateway = {
    status: /** @type {Status} */ (limited ? "warn" : tracked ? "ok" : "idle"),
    detail: `${snap.visitorsPerMin}/min passing${blocks ? ` · ${blocks} IP${blocks === 1 ? "" : "s"} blocked` : ""}`,
    problems: limited ? [`${limited} request${limited === 1 ? "" : "s"} rate-limited in 5 minutes. Normal for bots; if real sellers complain, see Admin → Security.`] : [],
  };
  const loopWarn = !DEV && snap.process.loopMs > 100;
  const server = {
    status: /** @type {Status} */ (loopWarn ? "warn" : "ok"),
    detail: `${DEV ? "Dev mode · " : ""}${snap.process.rssMb} MB · loop ${ms(snap.process.loopMs)}`,
    problems: loopWarn ? [`The server is busy (event loop delay ${ms(snap.process.loopMs)}). Pages may feel slow.`] : [],
  };
  if (!snap.recording) {
    server.status = "warn";
    server.problems.push("Traffic isn't being recorded: the app was started with plain `next dev`. Start it with npm run dev to see live numbers.");
  }

  const statuses = [...Object.values(areas).map((a) => a.status), ...Object.values(services).map((s) => s.status), gateway.status, server.status];
  const overall = worst(statuses.map((s) => (s === "idle" ? "ok" : s)));

  const attention = [];
  const label = Object.fromEntries([...AREAS, ...SERVICES].map((x) => [x.id, x.label]));
  for (const [id, s] of Object.entries(services)) for (const p of s.problems) attention.push({ id, label: label[id], status: s.status, text: p });
  for (const [id, a] of Object.entries(areas)) for (const p of a.problems) attention.push({ id, label: label[id], status: a.status, text: p });
  for (const p of gateway.problems) attention.push({ id: "gateway", label: "proxy.js", status: gateway.status, text: p });
  for (const p of server.problems) attention.push({ id: "server", label: "Node server", status: server.status, text: p });
  attention.sort((x, y) => RANK[y.status] - RANK[x.status]);

  const all = Object.values(areas);
  return {
    at: Date.now(),
    overall,
    stats: {
      perMin: snap.visitorsPerMin,
      errors5m: all.reduce((n, a) => n + a.errors5m, 0),
      limited5m: limited,
      slowestP95: Math.max(0, ...all.map((a) => a.p95)),
      process: snap.process,
    },
    nodes: { visitors: { status: tracked ? "ok" : "idle", detail: `${snap.visitorsPerMin} requests/min` }, server, gateway, areas, services },
    attention,
    log: snap.log.slice(0, 20),
  };
}
