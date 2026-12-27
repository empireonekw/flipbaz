/**
 * Admin sidebar navigation, grouped. `badge` names a live count from
 * getAdminBadges() shown next to the item. `also` lists other paths that
 * count as this item (Users also covers the Buyers and Sellers pages).
 * @type {{ title: string, items: { href: string, label: string, icon: string, exact?: boolean, badge?: string, also?: string[] }[] }[]}
 */
export const ADMIN_NAV = [
  {
    title: "Business",
    items: [
      { href: "/admin", label: "Overview", icon: "grid", exact: true },
      { href: "/admin/orders", label: "Orders", icon: "orders" },
      { href: "/admin/payments", label: "Payments", icon: "cash", badge: "payments" },
      { href: "/admin/earnings", label: "Earnings", icon: "analytics" },
      { href: "/admin/users", label: "Users", icon: "users", also: ["/admin/members", "/admin/sellers"], badge: "sellers" },
      { href: "/admin/payouts", label: "Seller payouts", icon: "wallet", badge: "payouts" },
      { href: "/admin/plans", label: "Plans", icon: "membership" },
      { href: "/admin/dropshipping", label: "Instagram Dropshipping", icon: "truck" },
    ],
  },
  {
    title: "Inventory",
    items: [
      { href: "/admin/products", label: "Products", icon: "bag" },
      { href: "/admin/reviews", label: "Product reviews", icon: "review", badge: "reviews" },
      { href: "/admin/categories", label: "Categories", icon: "catalog" },
      { href: "/admin/shipping", label: "Shipping", icon: "box" },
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
