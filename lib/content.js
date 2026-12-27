/**
 * Marketing copy shared by the landing page, /how-it-works, /pricing and /help.
 * All wording is original to Flip Baz.
 */

/** Places sellers already sell on (shown as a strip under the hero). */
export const marketplaces = ["Daraz", "Shopify", "Amazon", "eBay", "Etsy", "Instagram", "Facebook", "TikTok Shop", "WhatsApp"];

export const audiences = [
  {
    icon: "store",
    title: "Online store owners",
    body: "Running Shopify, WooCommerce or your own site? Fill new collections in an afternoon with products that come with photos and descriptions.",
    link: { href: "/how-it-works", label: "See how ordering works" },
  },
  {
    icon: "market",
    title: "Marketplace sellers",
    body: "Sell on Daraz, Amazon, eBay or Etsy without a warehouse. You own the listing and the buyer; we make sure the parcel arrives.",
    link: { href: "/help", label: "Read seller questions" },
  },
  {
    icon: "social",
    title: "Social sellers",
    body: "Post on Instagram, Facebook or TikTok, close the sale in your DMs, then send the order to us. No boxes piling up at home.",
    link: { href: "/pricing", label: "Compare plans" },
  },
  {
    icon: "shop",
    title: "Shops and resellers",
    body: "Gyms, boutiques and sports shops can offer a much wider range and order one piece at a time, only when a customer asks.",
    link: { href: "/contact", label: "Talk to our team" },
  },
];

export const steps = [
  {
    icon: "tag",
    title: "Join",
    body: "Create an account, choose a plan and pay by JazzCash, EasyPaisa or bank transfer. Once we approve it, the whole inventory opens up.",
  },
  {
    icon: "image",
    title: "List",
    body: "Pick products, download their photos, copy the ready description and publish them on your store at whatever price you choose.",
  },
  {
    icon: "market",
    title: "Get an order",
    body: "A buyer orders from you. Place the same order in your Flip Baz dashboard with their address and pay us the item cost plus shipping.",
  },
  {
    icon: "truck",
    title: "We deliver",
    body: "We prepare the item, inspect it and ship it to your buyer, at home or abroad. You get the tracking number to pass on.",
  },
];

export const benefits = [
  { title: "Listing kits ready to post", body: "Clean product photos and a written description for every item. No photo shoot needed." },
  { title: "An inventory that keeps growing", body: "New products from trusted makers around the world are added regularly, so your store stays fresh." },
  { title: "Know your margin first", body: "Each product shows your cost, a suggested selling price and the profit you can expect." },
  { title: "Checked before it ships", body: "We inspect every item for finish, size and faults before it leaves us. Ask for photos any time." },
  { title: "Tracked delivery", body: "Local and international shipping with tracking you can share with your buyer." },
  { title: "Try a sample first", body: "Want to feel the quality before you sell it? Order a single piece for yourself." },
  { title: "Can't find it? Ask us", body: "Send a photo of what your buyers want and we'll try to source or make it for you." },
  { title: "Help when you need it", body: "WhatsApp, in-app chat, live sessions and step-by-step guides for every marketplace." },
];

/** Rows for the "doing it yourself vs. with Flip Baz" table. */
export const comparison = [
  { label: "Money up front", diy: "Buy stock in bulk before a single sale", flipbaz: "Nothing. Pay after your buyer pays you" },
  { label: "Finding suppliers", diy: "Weeks of searching, samples and risk", flipbaz: "Vetted makers, already in the inventory" },
  { label: "Photos and listings", diy: "Shoot and write everything yourself", flipbaz: "Included with every product" },
  { label: "Storage", diy: "Rent space or fill your home", flipbaz: "Not needed" },
  { label: "Quality", diy: "Hope each piece turns out right", flipbaz: "Inspected by our team before dispatch" },
  { label: "Packing and shipping", diy: "Your evenings, your courier runs", flipbaz: "Done for you, with tracking" },
  { label: "Selling abroad", diy: "Customs, couriers and paperwork", flipbaz: "We handle international shipping" },
  { label: "Unsold stock", diy: "Your money stays stuck", flipbaz: "Never happens" },
];

export const faqs = [
  {
    q: "What do I get with a membership?",
    a: "The full inventory with product details, wholesale prices, suggested selling prices and profit estimates, downloadable listing photos, ready-to-paste descriptions, and the ability to place orders that we prepare and deliver to your buyers.",
  },
  {
    q: "Can I see the products before I join?",
    a: "You can see a preview of some products on our home page. The full inventory, product details and prices open as soon as your membership is active.",
  },
  {
    q: "Do I need to buy any stock?",
    a: "No. You only pay for a product after your own customer has ordered it. There's no minimum order.",
  },
  {
    q: "Where do the products come from?",
    a: "From trusted makers and suppliers we work with in Pakistan and around the world. Every item passes through our quality check before it ships.",
  },
  {
    q: "Where can I sell them?",
    a: "Anywhere: Daraz, Shopify, Amazon, eBay, Etsy, Instagram, Facebook, TikTok or WhatsApp. You set your own price and keep the difference.",
  },
  {
    q: "Do you ship internationally?",
    a: "Yes. We deliver across Pakistan and to buyers abroad. Some products ship only to certain countries, and each product page says so. You see the shipping price for your customer's country before you pay.",
  },
  {
    q: "How do I pay for my plan and my orders?",
    a: "By JazzCash, EasyPaisa or bank transfer. Send the amount, then enter the transaction ID and upload a screenshot in your dashboard. We usually confirm within a few working hours.",
  },
  {
    q: "How long does an order take?",
    a: "Each product shows its preparation time, usually 2 to 7 days, plus courier time. Within Pakistan that's typically 2 to 4 days; international delivery takes longer.",
  },
  {
    q: "Does my buyer see Flip Baz on the parcel?",
    a: "No prices from us go in the parcel. Custom labels and branded packaging are available on longer plans; ask us on WhatsApp.",
  },
  {
    q: "What if an item arrives faulty?",
    a: "Tell us within 3 days of delivery with photos. If the fault is ours, we replace or repair it at no cost to you. See the refund policy for the details.",
  },
  {
    q: "What happens when my membership ends?",
    a: "Your account and order history stay. The inventory, prices and new orders lock again until you renew, which you can do any time from your dashboard.",
  },
];
