"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ShellIcon from "@/components/dashboard/shell/icons";
import { AREAS, MONITOR_DATA_PATH, SERVICES } from "@/lib/monitor/topology";

/**
 * Admin → System health. Polls the report every 5 s and draws:
 * stat cards, a zoomable live map (moving dots = live requests), a details
 * panel for the clicked box, a "needs attention" list and the server error log.
 */

const POLL_MS = 5000;

/** Status colours (fixed hues so they read the same in light and dark mode). */
const COLOR = { ok: "#16a34a", warn: "#d97706", error: "#dc2626", idle: "#a8a29e" };
const STATUS_TEXT = { ok: "Healthy", warn: "Needs a look", error: "Failing", idle: "No traffic" };

/* ---------- Map layout (in map units; the map is scaled to fit) ---------- */
const NODE_W = 172;
const NODE_H = 46;
const MAP_W = 1040;
const COL = { visitors: 16, server: 226, gateway: 436, areas: 650, services: 868 };
const AREA_STEP = 64;
const AREA_TOP = 56;
const MAP_H = AREA_TOP + (AREAS.length - 1) * AREA_STEP + NODE_H + 40;
const MID_Y = AREA_TOP + ((AREAS.length - 1) * AREA_STEP) / 2;
const SERVICE_Y = { sockets: AREA_TOP, mongodb: AREA_TOP + AREA_STEP * 2, storage: AREA_TOP + AREA_STEP * 4, payments: AREA_TOP + AREA_STEP * 6 };

/** Every box with its position. */
const NODES = [
  { id: "visitors", label: "Visitors", icon: "users", x: COL.visitors, y: MID_Y, about: "Everyone opening the site: guests, sellers and admins." },
  { id: "server", label: "Node server", icon: "trend", x: COL.server, y: MID_Y, about: "server.js: runs Next.js and Socket.IO on one port." },
  { id: "gateway", label: "proxy.js", icon: "filter", x: COL.gateway, y: MID_Y, about: "Checks every request: blocked IPs, rate limits, who may open /admin and /dashboard." },
  ...AREAS.map((a, i) => ({ id: a.id, label: a.label, icon: a.icon, x: COL.areas, y: AREA_TOP + i * AREA_STEP, about: a.about, area: true })),
  ...SERVICES.map((s) => ({ id: s.id, label: s.label, icon: s.icon, x: COL.services, y: SERVICE_Y[s.id], about: s.about, service: true })),
];
const NODE_BY_ID = Object.fromEntries(NODES.map((n) => [n.id, n]));

/** Connections between boxes; `via` is the box whose traffic animates the line. */
const EDGES = [
  { from: "visitors", to: "server", via: "visitors" },
  { from: "server", to: "gateway", via: "visitors" },
  { from: "server", to: "sockets", via: "sockets", over: true },
  ...AREAS.map((a) => ({ from: "gateway", to: a.id, via: a.id })),
  ...AREAS.flatMap((a) => a.uses.map((s) => ({ from: a.id, to: s, via: a.id }))),
];

/** Elbow path from the right side of one box to the left side of another. */
function edgePath(e) {
  const a = NODE_BY_ID[e.from];
  const b = NODE_BY_ID[e.to];
  if (e.over) {
    // Socket.IO connects straight to the server: route over the top of the map.
    const x1 = a.x + NODE_W / 2;
    const top = 18;
    return `M ${x1} ${a.y} V ${top} H ${b.x - 24} V ${b.y + NODE_H / 2} H ${b.x}`;
  }
  const x1 = a.x + NODE_W;
  const y1 = a.y + NODE_H / 2;
  const x2 = b.x;
  const y2 = b.y + NODE_H / 2;
  const mid = x1 + (x2 - x1) / 2;
  return `M ${x1} ${y1} H ${mid} V ${y2} H ${x2}`;
}

/* ---------- Helpers ---------- */
const fmtMs = (n) => `${Math.round(n)} ms`;
function fmtUptime(sec) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
}
const timeOf = (t) => new Date(t).toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit", second: "2-digit" });

/** Status + one-line detail for any box, from the report. */
function nodeInfo(report, id) {
  const n = report?.nodes;
  if (!n) return { status: "idle", detail: "Loading…" };
  if (n.areas[id]) {
    const a = n.areas[id];
    return { status: a.status, detail: a.total5m ? `${a.perMin}/min · p95 ${fmtMs(a.p95)}` : "No traffic", metrics: a, problems: a.problems };
  }
  if (n.services[id]) return n.services[id];
  return n[id] ?? { status: "idle", detail: "" };
}

/** Requests per minute driving a line's moving dots. */
function edgeRate(report, e) {
  if (!report) return 0;
  if (e.via === "visitors") return report.stats.perMin;
  if (e.via === "sockets") return report.nodes.services.sockets.status === "ok" && !/^0 /.test(report.nodes.services.sockets.detail) ? 6 : 0;
  return report.nodes.areas[e.via]?.perMin ?? 0;
}

function edgeStatus(report, e) {
  const from = nodeInfo(report, e.from).status;
  const to = nodeInfo(report, e.to).status;
  if (to === "error" || from === "error") return "error";
  if (edgeRate(report, e) === 0 && nodeInfo(report, e.via).status === "idle") return "idle";
  return to === "warn" || from === "warn" ? "warn" : "ok";
}

/* ---------- Pieces ---------- */
function StatCard({ label, icon, value, sub, tone }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2 text-sm text-muted">
        {label}
        <ShellIcon name={icon} className="h-[18px] w-[18px] shrink-0" />
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums" style={tone ? { color: COLOR[tone] } : undefined}>
        {value}
      </p>
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
    </div>
  );
}

function Legend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      {["ok", "warn", "error", "idle"].map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLOR[s] }} aria-hidden="true" />
          {s === "ok" ? "Healthy" : s === "warn" ? "Warning (slow / rate-limited)" : s === "error" ? "Error (failing)" : "Idle (no traffic)"}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <svg width="26" height="8" aria-hidden="true">
          <line x1="0" y1="4" x2="26" y2="4" stroke={COLOR.ok} strokeWidth="1.5" />
          <circle cx="13" cy="4" r="2.5" fill={COLOR.ok} />
        </svg>
        Moving dots = live requests
      </li>
    </ul>
  );
}

/* ---------- Map ---------- */
function HealthMap({ report, selected, onSelect }) {
  const wrapRef = useRef(null);
  const [view, setView] = useState({ z: 1, x: 0, y: 0 });
  const [hover, setHover] = useState(null);
  const [reduced, setReduced] = useState(false);
  const drag = useRef(null);

  const fit = useCallback(() => {
    const el = wrapRef.current;
    if (!el) return;
    const z = Math.min(1.4, Math.max(0.35, Math.min((el.clientWidth - 24) / MAP_W, (el.clientHeight - 24) / MAP_H)));
    setView({ z, x: (el.clientWidth - MAP_W * z) / 2, y: (el.clientHeight - MAP_H * z) / 2 });
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    fit();
    window.addEventListener("resize", fit);
    document.addEventListener("fullscreenchange", fit);
    return () => {
      mq.removeEventListener("change", sync);
      window.removeEventListener("resize", fit);
      document.removeEventListener("fullscreenchange", fit);
    };
  }, [fit]);

  // Ctrl/⌘ + wheel zooms around the cursor (needs a non-passive listener).
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      setView((v) => {
        const z = Math.min(2.5, Math.max(0.3, v.z * (e.deltaY < 0 ? 1.1 : 0.9)));
        return { z, x: px - ((px - v.x) * z) / v.z, y: py - ((py - v.y) * z) / v.z };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const zoomBy = (f) =>
    setView((v) => {
      const el = wrapRef.current;
      const cx = el ? el.clientWidth / 2 : 0;
      const cy = el ? el.clientHeight / 2 : 0;
      const z = Math.min(2.5, Math.max(0.3, v.z * f));
      return { z, x: cx - ((cx - v.x) * z) / v.z, y: cy - ((cy - v.y) * z) / v.z };
    });

  const onPointerDown = (e) => {
    if (e.target.closest("button")) return;
    drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const d = drag.current;
    setView((v) => ({ ...v, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y }));
  };
  const endDrag = () => {
    drag.current = null;
  };

  const focus = hover ?? selected;
  const linked = (e) => !focus || e.from === focus || e.to === focus;

  return (
    <section aria-label="Live site map" className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
      <div
        ref={wrapRef}
        className="relative h-[30rem] cursor-grab touch-none select-none active:cursor-grabbing sm:h-[34rem]"
        style={{ backgroundImage: "radial-gradient(circle, var(--color-line) 1px, transparent 1px)", backgroundSize: "16px 16px" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="absolute left-0 top-0 origin-top-left" style={{ width: MAP_W, height: MAP_H, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
          {/* Column headings */}
          {[
            ["Visitors", COL.visitors],
            ["Server", COL.server],
            ["Gateway", COL.gateway],
            ["Pages & actions", COL.areas],
            ["Services", COL.services],
          ].map(([t, x]) => (
            <p key={t} className="absolute top-0 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-muted" style={{ left: x, width: NODE_W, top: 30 }}>
              {t}
            </p>
          ))}

          <svg className="pointer-events-none absolute inset-0" width={MAP_W} height={MAP_H} aria-hidden="true">
            {EDGES.map((e) => {
              const d = edgePath(e);
              const st = edgeStatus(report, e);
              const rate = edgeRate(report, e);
              const on = linked(e);
              const dots = !reduced && rate > 0 ? Math.min(3, 1 + Math.floor(rate / 20)) : 0;
              const dur = Math.max(1.2, 3.2 - Math.log10(rate + 1));
              return (
                <g key={`${e.from}-${e.to}`} opacity={on ? 1 : 0.18} style={{ transition: "opacity .2s" }}>
                  <path d={d} fill="none" stroke={COLOR[st]} strokeOpacity={st === "idle" ? 0.55 : 0.75} strokeWidth={focus && on ? 2 : 1.3} strokeDasharray={st === "idle" ? "4 4" : undefined} />
                  {Array.from({ length: dots }, (_, i) => (
                    <circle key={i} r="3" fill={COLOR[st]}>
                      <animateMotion dur={`${dur}s`} begin={`${(i * dur) / dots}s`} repeatCount="indefinite" path={d} />
                    </circle>
                  ))}
                </g>
              );
            })}
          </svg>

          {NODES.map((n) => {
            const info = nodeInfo(report, n.id);
            const dim = focus && focus !== n.id && !EDGES.some((e) => (e.from === focus && e.to === n.id) || (e.to === focus && e.from === n.id));
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelect(n.id === selected ? null : n.id)}
                onMouseEnter={() => setHover(n.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(n.id)}
                onBlur={() => setHover(null)}
                aria-pressed={selected === n.id}
                aria-label={`${n.label}: ${STATUS_TEXT[info.status]}. ${info.detail}`}
                className={`absolute flex items-center gap-2.5 rounded-xl border bg-surface px-2.5 text-left shadow-xs transition-[opacity,box-shadow] hover:shadow-md ${
                  selected === n.id ? "border-brand-500 ring-2 ring-brand-500/25" : "border-line"
                }`}
                style={{ left: n.x, top: n.y, width: NODE_W, height: NODE_H, opacity: dim ? 0.35 : 1 }}
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                  style={{ background: `${COLOR[info.status]}1f`, color: COLOR[info.status] }}
                >
                  <ShellIcon name={n.icon} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-semibold leading-tight text-ink">{n.label}</span>
                  <span className="block truncate text-[10.5px] leading-tight text-muted">{info.detail}</span>
                </span>
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full" style={{ background: COLOR[info.status] }} aria-hidden="true" />
              </button>
            );
          })}
        </div>

        {/* Controls */}
        <div className="absolute bottom-3 left-3 flex items-center gap-3" onPointerDown={(e) => e.stopPropagation()}>
          <div className="flex items-center overflow-hidden rounded-xl border border-line bg-surface shadow-xs">
            <button type="button" onClick={() => zoomBy(0.85)} aria-label="Zoom out" className="flex h-9 w-9 items-center justify-center hover:bg-surface-2">
              <span aria-hidden="true" className="text-lg leading-none">−</span>
            </button>
            <span className="w-14 border-x border-line text-center text-xs tabular-nums" aria-live="polite">
              {Math.round(view.z * 100)}%
            </span>
            <button type="button" onClick={() => zoomBy(1.18)} aria-label="Zoom in" className="flex h-9 w-9 items-center justify-center hover:bg-surface-2">
              <span aria-hidden="true" className="text-lg leading-none">+</span>
            </button>
            <button type="button" onClick={fit} aria-label="Fit map to screen" className="flex h-9 items-center border-l border-line px-3 text-xs font-medium hover:bg-surface-2">
              Fit
            </button>
            <button
              type="button"
              onClick={() => (document.fullscreenElement ? document.exitFullscreen() : wrapRef.current?.requestFullscreen?.())}
              aria-label="Full screen"
              className="flex h-9 items-center border-l border-line px-3 text-xs font-medium hover:bg-surface-2"
            >
              Full screen
            </button>
          </div>
          <p className="hidden text-xs text-muted md:block">Hover a box to see its connections · Drag to move · Ctrl + scroll to zoom</p>
        </div>
      </div>
    </section>
  );
}

/* ---------- Details panel ---------- */
function Details({ report, id, onClose }) {
  const node = NODE_BY_ID[id];
  const info = nodeInfo(report, id);
  const m = info.metrics;
  const links = EDGES.filter((e) => e.from === id || e.to === id).map((e) => NODE_BY_ID[e.from === id ? e.to : e.from].label);
  return (
    <section aria-labelledby="node-details" className="mt-4 rounded-2xl border border-line bg-surface p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="node-details" className="flex items-center gap-2 text-base font-semibold">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLOR[info.status] }} aria-hidden="true" />
            {node.label}
            <span className="text-sm font-normal text-muted">· {STATUS_TEXT[info.status]}</span>
          </h2>
          <p className="mt-1 text-sm text-muted">{node.about}</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-sm text-muted hover:bg-surface-2 hover:text-ink">
          Close
        </button>
      </div>
      {m ? (
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
          {[
            ["Requests / min", m.perMin],
            ["Last 5 min", m.total5m],
            ["p95 speed", m.total5m ? fmtMs(m.p95) : "—"],
            ["Server errors", m.errors5m],
            ["Rate-limited", m.limited5m],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-surface-2/60 p-3">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-3 text-sm">{info.detail}</p>
      )}
      <div className="mt-4 grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
        <div>
          <h3 className="font-medium">What&apos;s wrong</h3>
          {info.problems?.length ? (
            <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">
              {info.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted">Nothing. {info.status === "idle" ? "It just hasn't had traffic in the last 5 minutes." : "It's working normally."}</p>
          )}
          {m?.lastFailures?.length > 0 && (
            <ul className="mt-2 space-y-1 font-mono text-xs">
              {m.lastFailures.map((f) => (
                <li key={f.t + f.path}>
                  {timeOf(f.t)} · {f.status} · {f.path}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="font-medium">Connected to</h3>
          <p className="mt-1 text-muted">{links.join(", ")}</p>
        </div>
      </div>
    </section>
  );
}

/* ---------- Page body ---------- */
export default function SystemHealth() {
  const [report, setReport] = useState(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [selected, setSelected] = useState(null);
  const [showAllLog, setShowAllLog] = useState(false);
  const [openLog, setOpenLog] = useState(null);

  useEffect(() => {
    let alive = true;
    let timer;
    const load = async () => {
      try {
        const res = await fetch(MONITOR_DATA_PATH, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (alive) {
          setReport(data);
          setFailed(false);
        }
      } catch {
        if (alive) setFailed(true);
      }
      if (alive) timer = setTimeout(tick, POLL_MS);
    };
    // Don't poll while the tab is hidden; catch up as soon as it's visible.
    const tick = () => (document.hidden ? (timer = setTimeout(tick, 1000)) : load());
    load();
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      alive = false;
      clearTimeout(timer);
      clearInterval(clock);
    };
  }, []);

  const s = report?.stats;
  const updated = report ? Math.max(0, Math.round((now - report.at) / 1000)) : null;
  const log = useMemo(() => report?.log ?? [], [report]);
  const visibleLog = showAllLog ? log : log.slice(0, 5);

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="flex items-center gap-2 text-sm" aria-live="polite">
          <span className={`h-2.5 w-2.5 rounded-full ${failed ? "bg-red-500" : "bg-emerald-500 motion-safe:animate-pulse"}`} aria-hidden="true" />
          {failed ? "Can't reach the server, retrying…" : report ? `Live · updated ${updated}s ago` : "Loading…"}
        </p>
        <Legend />
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Overall" icon="analytics" value={report ? STATUS_TEXT[report.overall] : "…"} tone={report?.overall} />
        <StatCard label="Requests / min" icon="trend" value={s ? s.perMin : "…"} />
        <StatCard label="Server errors (5 min)" icon="close" value={s ? s.errors5m : "…"} tone={s?.errors5m ? "error" : undefined} />
        <StatCard label="Rate-limited (5 min)" icon="shield" value={s ? s.limited5m : "…"} tone={s?.limited5m ? "warn" : undefined} />
        <StatCard label="Slowest p95" icon="calendar" value={s ? (s.slowestP95 ? fmtMs(s.slowestP95) : "—") : "…"} />
        <StatCard
          label="Server"
          icon="settings"
          value={s ? `${s.process.rssMb} MB` : "…"}
          sub={s ? `up ${fmtUptime(s.process.uptimeSec)} · loop ${fmtMs(s.process.loopMs)}` : undefined}
        />
      </div>

      <HealthMap report={report} selected={selected} onSelect={setSelected} />
      <p className="mt-2 text-xs text-muted">Click any box to see its traffic, errors and what&apos;s wrong.</p>
      {selected && <Details report={report} id={selected} onClose={() => setSelected(null)} />}

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section aria-labelledby="attention-heading" className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <h2 id="attention-heading" className="text-base font-semibold">
            Needs attention
          </h2>
          {!report ? (
            <p className="mt-2 text-sm text-muted">Checking…</p>
          ) : report.attention.length === 0 ? (
            <p className="mt-2 text-sm font-medium" style={{ color: COLOR.ok }}>
              Everything is running normally.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {report.attention.map((a, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setSelected(a.id in NODE_BY_ID ? a.id : null)}
                    className="flex w-full gap-3 rounded-xl border border-line p-3 text-left text-sm hover:bg-surface-2/60"
                  >
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: COLOR[a.status] }} aria-hidden="true" />
                    <span>
                      <span className="font-semibold">{a.label}</span>
                      <span className="text-muted"> · {a.text}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="log-heading" className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
          <h2 id="log-heading" className="text-base font-semibold">
            Server error log <span className="font-normal text-muted">({log.length})</span>
          </h2>
          <p className="mt-0.5 text-sm text-muted">Errors and warnings the server logged since it started (newest first, last 20). Cleared on restart.</p>
          {log.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nothing logged.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {visibleLog.map((l, i) => (
                <li key={l.t + ":" + i}>
                  <button
                    type="button"
                    onClick={() => setOpenLog(openLog === i ? null : i)}
                    aria-expanded={openLog === i}
                    className="w-full rounded-xl bg-surface-2/60 p-3 text-left font-mono text-xs leading-relaxed hover:bg-surface-2"
                  >
                    <span className="text-muted">{timeOf(l.t)} · </span>
                    <span style={{ color: l.level === "error" ? COLOR.error : COLOR.warn }}>{l.level === "error" ? "ERROR" : "WARN"}</span>{" "}
                    <span className={openLog === i ? "whitespace-pre-wrap break-words" : "line-clamp-2 break-all"}>{l.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {log.length > 5 && (
            <button type="button" onClick={() => setShowAllLog((v) => !v)} className="mt-3 text-sm font-medium text-muted hover:text-ink">
              {showAllLog ? "Show less" : `Show ${log.length - 5} more`}
            </button>
          )}
        </section>
      </div>
    </>
  );
}
