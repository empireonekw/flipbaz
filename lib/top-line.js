/**
 * Loading feedback for the whole site (browser only; started by
 * instrumentation-client.js). When a click, form or search has to wait for the
 * server:
 *   - a thin line moves across the top of the page (#top-line in app/layout.js)
 *     until the data is on screen, i.e. the new page is in place and none of
 *     its grey loading blocks are left;
 *   - the button or link that was clicked gets `data-busy`: it looks pressed
 *     in (see globals.css) and can't be clicked again until then.
 *
 * Covers Next links and router.push (onRouterTransitionStart), Server Actions
 * (their fetch carries a `next-action` header) and plain GET forms. Nothing to
 * add to individual buttons. Downloads and links to other sites don't start it.
 *
 * The same fetch wrapper also tries pages and the login form again when the
 * connection drops for a moment (common on mobile networks).
 */

import { isConnectionError } from "./error-kind.js";

const CHECK_MS = 80; // how often to look whether the data has arrived
const MIN_MS = 350; // keep the line up at least this long, so it doesn't flicker
const SETTLE_MS = 200; // data must look finished this long (pages stream in parts)
const MAX_MS = 25_000; // give up if something never finishes
const NAV_CLICK_MS = 1500; // a page change this soon after a click belongs to it
const ACTION_CLICK_MS = 15_000; // actions can start later (photos are shrunk first)

/** Waits before trying again when the connection drops for a moment. */
const RETRY_MS = [400, 1200];
/**
 * Pages whose form may be sent again by itself. A dropped answer doesn't mean the
 * server didn't get the request, so only forms where a repeat changes nothing.
 * Never orders, payments, sign-up or messages.
 */
const SAFE_TO_RESEND = new Set(["/login"]);

/** The grey blocks shown while a section loads (not the small pulsing status dots). */
const SKELETONS = '.animate-pulse[class*="bg-surface-2"], .animate-pulse[class*="bg-ink/"]';

/** @type {{ el: Element, at: number } | null} */
let pressed = null;
/** @type {{ startedAt: number, from: string|null, unloading: boolean, quietSince: number, busy: Element|null } | null} */
let run = null;
let requests = 0; // server actions and page data on their way
let timer = 0;
let hideTimer = 0;
let anim = null;

const line = () => document.getElementById("top-line");
const skeletonShowing = () => [...document.querySelectorAll(SKELETONS)].some((el) => el.getClientRects().length > 0);

function release(el) {
  el?.removeAttribute("data-busy");
  el?.removeAttribute("aria-busy");
}

/**
 * Show the line and press in the clicked button.
 * @param {{ from?: string|null, clickWindow?: number, unloading?: boolean }} opts
 *   from: address before a page change (null when no change is expected)
 */
function start({ from = null, clickWindow = NAV_CLICK_MS, unloading = false } = {}) {
  const now = performance.now();
  const el = pressed && now - pressed.at < clickWindow && pressed.el.isConnected ? pressed.el : null;
  if (run && run.busy !== el && el) release(run.busy);
  const busy = el ?? run?.busy ?? null;
  busy?.setAttribute("data-busy", "");
  busy?.setAttribute("aria-busy", "true");

  const already = Boolean(run);
  run = { startedAt: now, from, unloading, quietSince: 0, busy };
  if (!already) {
    const bar = line();
    if (bar) {
      window.clearTimeout(hideTimer);
      anim?.cancel();
      bar.hidden = false;
      // Quick at first, then slower and slower: it never reaches the end by itself.
      anim = bar.animate(
        [
          { transform: "scaleX(0.02)", easing: "ease-out" },
          { transform: "scaleX(0.5)", offset: 0.03, easing: "ease-out" },
          { transform: "scaleX(0.8)", offset: 0.2, easing: "ease-out" },
          { transform: "scaleX(0.97)" },
        ],
        { duration: MAX_MS, fill: "forwards" }
      );
    }
    timer = window.setInterval(check, CHECK_MS);
  }
}

/** Finish once the new page (or the action's answer) is in and nothing is still loading. */
function check() {
  const now = performance.now();
  const age = now - run.startedAt;
  if (age > MAX_MS) return finish();
  if (run.unloading || requests > 0) return;
  // Waiting for a page change: the address changes when the new page is put in
  // place. With nothing on its way, we were sent back to the same page.
  if (run.from !== null && location.href === run.from && age < 1000) return;
  if (age < MIN_MS || skeletonShowing()) {
    run.quietSince = 0;
    return;
  }
  run.quietSince ||= now;
  if (now - run.quietSince >= SETTLE_MS) finish();
}

/** Run the line to the end, fade it, and let the button be clicked again. */
function finish() {
  window.clearInterval(timer);
  release(run?.busy);
  run = null;
  pressed = null;
  const bar = line();
  if (!bar) return;
  const at = getComputedStyle(bar).transform;
  anim?.cancel();
  anim = bar.animate(
    [
      { transform: at, opacity: 1 },
      { transform: "scaleX(1)", opacity: 1, offset: 0.5 },
      { transform: "scaleX(1)", opacity: 0 },
    ],
    { duration: 400, easing: "ease-out" }
  );
  // A timer, not onfinish: animations can pause when the page isn't being drawn.
  hideTimer = window.setTimeout(() => {
    bar.hidden = true;
  }, 400);
}

/**
 * Called by Next when a page change starts.
 * @param {string} url
 * @param {"push"|"replace"|"traverse"} type
 */
export function onPageChange(url, type) {
  const to = new URL(url, location.href);
  const samePage = to.pathname === location.pathname && to.search === location.search;
  if (samePage && to.hash) return; // jump within the page
  // Going back/forward, the address has already changed.
  start({ from: type === "traverse" || samePage ? null : location.href });
}

/** Attach the listeners (once, before React starts). */
export function installTopLine() {
  // Remember what was clicked, and ignore clicks on a button that's still working.
  window.addEventListener(
    "click",
    (e) => {
      const el = e.target instanceof Element ? e.target.closest("a[href], button, summary, [role='button']") : null;
      if (!el) return;
      if (el.hasAttribute("data-busy")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      pressed = { el, at: performance.now() };
    },
    true
  );
  // Forms can also be sent with the Enter key.
  window.addEventListener(
    "submit",
    (e) => {
      const el = e.submitter ?? e.target.querySelector("button[type='submit'], button:not([type])");
      if (el?.hasAttribute("data-busy")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (el) pressed = { el, at: performance.now() };
    },
    true
  );
  // Plain GET forms (search boxes) load a whole new page: React didn't take them over.
  window.addEventListener("submit", (e) => {
    if (!e.defaultPrevented && e.target.target !== "_blank") start({ unloading: true });
  });
  // Coming back with the browser's Back button can restore the page as we left it.
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && run) finish();
  });

  const realFetch = window.fetch;
  window.fetch = async function fetch(input, init) {
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    const action = headers.has("next-action");
    const page = headers.has("rsc") && !headers.has("next-router-prefetch");
    if (!action && !page) return realFetch.call(this, input, init);
    requests += 1;
    if (action) start({ clickWindow: ACTION_CLICK_MS });
    const waits = page || SAFE_TO_RESEND.has(location.pathname) ? RETRY_MS : [];
    try {
      for (let i = 0; ; i++) {
        try {
          return await realFetch.call(this, input, init);
        } catch (err) {
          if (!isConnectionError(err) || init?.signal?.aborted || i >= waits.length) {
            if (action && isConnectionError(err)) window.__flipbazSendFailed = Date.now(); // for app/error.js
            throw err;
          }
          await new Promise((r) => setTimeout(r, waits[i]));
        }
      }
    } finally {
      requests -= 1;
    }
  };

  // First visit: the line also runs while the page's own data loads.
  const first = () => {
    if (!run && skeletonShowing()) start();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", first, { once: true });
  else first();
}
