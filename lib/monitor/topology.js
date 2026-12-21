/**
 * The System health map: which areas of the site exist, how requests are
 * sorted into them, and which services each area depends on.
 *
 * Plain data with no server imports, so server.js (which records traffic),
 * the admin data route and the browser map all share one definition.
 */

/**
 * Site areas, one box each in the "Pages & actions" column. `match` decides
 * which area a request belongs to (first match wins; Server Actions are
 * sorted by their `next-action` header before this list is consulted).
 * @type {{ id: string, label: string, icon: string, about: string, uses: string[], match?: (path: string) => boolean }[]}
 */
export const AREAS = [
  {
    id: "pages",
    label: "Public pages",
    icon: "home",
    about: "Landing, inventory, pricing, help, contact and legal pages.",
    uses: ["mongodb"],
  },
  {
    id: "auth",
    label: "Login & signup",
    icon: "users",
    about: "Log in, sign up, forgot password and session reset.",
    uses: ["mongodb"],
    match: (p) => /^\/(login|signup|forgot-password|reset-password|auth)(\/|$)/.test(p),
  },
  {
    id: "seller",
    label: "Seller app",
    icon: "catalog",
    about: "Everything under /dashboard: inventory, orders, membership, finances.",
    uses: ["mongodb", "storage"],
    match: (p) => p === "/dashboard" || p.startsWith("/dashboard/"),
  },
  {
    id: "admin",
    label: "Admin panel",
    icon: "shield",
    about: "Everything under /admin.",
    uses: ["mongodb", "storage"],
    match: (p) => p === "/admin" || p.startsWith("/admin/"),
  },
  {
    id: "actions",
    label: "Form actions",
    icon: "send",
    about: "Server Actions: every form submit (orders, payments, signup, admin edits).",
    uses: ["mongodb", "storage", "payments"],
  },
  {
    id: "downloads",
    label: "/api/listing-images",
    icon: "download",
    about: "Members downloading product photos as a zip.",
    uses: ["mongodb", "storage"],
    match: (p) => p.startsWith("/api/"),
  },
  {
    id: "files",
    label: "/uploads",
    icon: "image",
    about: "Uploaded images: products, categories, payment proofs, request photos.",
    uses: ["storage"],
    match: (p) => p.startsWith("/uploads/"),
  },
];

/** Shared services in the right-hand column. */
export const SERVICES = [
  { id: "sockets", label: "Socket.IO", icon: "chat", about: "Live support chat and live Updates." },
  { id: "mongodb", label: "MongoDB", icon: "box", about: "The Flip Baz database." },
  { id: "payments", label: "Payments", icon: "cash", about: "Manual JazzCash / bank transfer, reviewed by admins." },
  { id: "storage", label: "File storage", icon: "image", about: "storage/uploads on the server disk." },
];

/** Request paths that are not counted: build assets, and the health map's own polling. */
export const MONITOR_DATA_PATH = "/admin/system/data";
const IGNORED = /^\/(_next\/|favicon\.ico|seed\/|icon\.png|apple-icon|robots\.txt|sitemap\.xml)/;

/**
 * Which area a request belongs to, or null when it isn't tracked.
 * @param {string} path  URL path without the query string
 * @param {boolean} isAction  request carries a `next-action` header
 * @returns {string|null}
 */
export function areaFor(path, isAction) {
  if (IGNORED.test(path) || path === MONITOR_DATA_PATH) return null;
  if (isAction) return "actions";
  for (const a of AREAS) if (a.match?.(path)) return a.id;
  return "pages";
}

/** Thresholds that turn a box amber. */
export const SLOW_P95_MS = 1500;
