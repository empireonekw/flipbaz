/**
 * Admin sidebar navigation, grouped. `badge` names a live count from
 * getAdminBadges() shown next to the item. An item with `children` (and no
 * href) is a fold-out entry, e.g. Users → Buyers / Sellers.
 * @typedef {{ href: string, label: string, icon: string, exact?: boolean, badge?: string }} AdminNavLink
 * @type {{ title: string, items: (AdminNavLink | { label: string, icon: string, children: AdminNavLink[] })[] }[]}
 */
export const ADMIN_NAV = [
  {
    title: "Business",
    items: [
      { href: "/admin", label: "Overview", icon: "grid", exact: true },
      { href: "/admin/orders", label: "Orders", icon: "orders" },
      { href: "/admin/payments", label: "Payments", icon: "cash", badge: "payments" },
      {
        label: "Users",
        icon: "users",
        children: [
          { href: "/admin/members", label: "Buyers", icon: "user" },
          { href: "/admin/sellers", label: "Sellers", icon: "box", badge: "sellers" },
        ],
      },
      { href: "/admin/payouts", label: "Seller payouts", icon: "wallet", badge: "payouts" },
      { href: "/admin/plans", label: "Plans", icon: "membership" },
    ],
  },
  {
    title: "Inventory",
    items: [
      { href: "/admin/products", label: "Products", icon: "bag" },
      { href: "/admin/reviews", label: "Product reviews", icon: "review", badge: "reviews" },
      { href: "/admin/categories", label: "Categories", icon: "catalog" },
      { href: "/admin/requests", label: "Custom requests", icon: "request", badge: "requests" },
    ],
  },
  {
    title: "Buyers",
    items: [
      { href: "/admin/chats", label: "Chats", icon: "chat", badge: "chats" },
      { href: "/admin/services", label: "Store management", icon: "services", badge: "services" },
      { href: "/admin/sessions", label: "Live sessions", icon: "video" },
      { href: "/admin/messages", label: "Messages", icon: "mail", badge: "messages" },
    ],
  },
  {
    title: "System",
    items: [
      { href: "/admin/system", label: "System health", icon: "analytics" },
      { href: "/admin/security", label: "Security", icon: "shield" },
    ],
  },
];
