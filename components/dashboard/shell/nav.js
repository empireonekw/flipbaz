/**
 * Buyer sidebar navigation. `soon: true` items are planned pages shown as
 * disabled until they're built. `not` lists sub-paths that shouldn't light
 * up the item. `parent` marks a sub-item, shown indented and only while the
 * parent section is open.
 * @type {{ href: string, label: string, icon: string, exact?: boolean, soon?: boolean, not?: string[], parent?: string }[]}
 */
export const BUYER_NAV = [
  { href: "/dashboard", label: "Home", icon: "home", exact: true },
  { href: "/dashboard/orders", label: "Orders", icon: "orders", not: ["/dashboard/orders/new"] },
  { href: "/dashboard/orders/new", label: "New order", icon: "plus", exact: true },
  { href: "/dashboard/catalog", label: "Inventory", icon: "catalog", not: ["/dashboard/catalog/listings", "/dashboard/catalog/requests"] },
  { href: "/dashboard/catalog/listings", label: "My listings", icon: "bookmark", parent: "/dashboard/catalog" },
  { href: "/dashboard/catalog/requests", label: "Custom requests", icon: "request", parent: "/dashboard/catalog" },
  { href: "/dashboard/membership", label: "Membership", icon: "membership" },
  { href: "/dashboard/services", label: "Store management", icon: "services" },
  { href: "/dashboard/finances", label: "Finances", icon: "finances" },
  { href: "/dashboard/analytics", label: "Analytics", icon: "analytics" },
  { href: "/dashboard/guidance", label: "Guidance", icon: "guidance" },
];

export const BUYER_NAV_BOTTOM = [{ href: "/dashboard/profile", label: "Settings", icon: "settings" }];

/** SELLER sidebar (accounts that list their own products), same item format. */
export const SELLER_NAV = [
  { href: "/seller", label: "Home", icon: "home", exact: true },
  { href: "/seller/orders", label: "Orders", icon: "orders" },
  { href: "/seller/earnings", label: "Earnings", icon: "wallet" },
  { href: "/seller/products", label: "My products", icon: "box", not: ["/seller/products/new"] },
  { href: "/seller/products/new", label: "Add product", icon: "plus", exact: true },
  { href: "/seller/shipping", label: "Shipping", icon: "truck" },
];

export const SELLER_NAV_BOTTOM = [{ href: "/seller/profile", label: "Settings", icon: "settings" }];

/** Nav lists per area, for SidebarNav / MobileShell. */
export const NAVS = {
  buyer: { main: BUYER_NAV, bottom: BUYER_NAV_BOTTOM, label: "Buyer", home: "/dashboard" },
  seller: { main: SELLER_NAV, bottom: SELLER_NAV_BOTTOM, label: "Seller", home: "/seller" },
};
