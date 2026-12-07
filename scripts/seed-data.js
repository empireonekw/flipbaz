/**
 * Static demo data for `npm run seed`. All copy here is original to Flip Baz.
 * Prices are in PKR.
 */

/** Membership plans (launch offer: regularPrice is shown crossed out). */
export const plans = [
  {
    name: "Starter",
    months: 1,
    pricePerMonth: 999,
    totalPrice: 999,
    regularPrice: 2499, // shown crossed out (launch offer): Rs 2,499 a month
    isRecommended: false,
    features: ["Full catalog with prices", "Listing images & text", "Order fulfilment"],
  },
  {
    name: "Quarterly",
    months: 3,
    pricePerMonth: 899,
    totalPrice: 2697,
    regularPrice: 7497,
    isRecommended: true,
    features: [
      "Everything in Starter",
      "Rs 899 a month instead of Rs 999",
      "Priority WhatsApp support",
    ],
  },
  {
    name: "Half-Year",
    months: 6,
    pricePerMonth: 899,
    totalPrice: 5394,
    regularPrice: 14994,
    isRecommended: false,
    features: ["Everything in Quarterly", "Rs 899 a month for 6 months", "Early access to new products"],
  },
  {
    name: "Annual",
    months: 12,
    pricePerMonth: 899,
    totalPrice: 10788,
    regularPrice: 29988,
    isRecommended: false,
    features: ["Everything in Half-Year", "Rs 899 a month for a full year", "Custom branding requests"],
  },
];

/** Categories with their placeholder look. */
export const categories = [
  {
    name: "Leather Goods",
    slug: "leather-goods",
    description: "Full-grain jackets, wallets, bags and belts cut and stitched by hand.",
    glyph: "bag",
    colors: ["#7C3A1D", "#C2692F"],
    sortOrder: 1,
  },
  {
    name: "Sportswear",
    slug: "sportswear",
    description: "Team kits, training wear and gym basics in breathable fabrics.",
    glyph: "tshirt",
    colors: ["#0F766E", "#22A28E"],
    sortOrder: 2,
  },
  {
    name: "Boxing Gear",
    slug: "boxing-gear",
    description: "Gloves, mitts, headgear and wraps built for real training.",
    glyph: "glove",
    colors: ["#9F1239", "#E2445C"],
    sortOrder: 3,
  },
  {
    name: "Gloves",
    slug: "gloves",
    description: "Driving, riding, cycling and goalkeeper gloves for every season.",
    glyph: "hand",
    colors: ["#1E3A5F", "#3F6FA6"],
    sortOrder: 4,
  },
  {
    name: "Hats & Headwear",
    slug: "hats-headwear",
    description: "Leather and felt top hats, western hats and costume headwear, shaped and finished by hand.",
    glyph: "bag",
    colors: ["#3B2A1E", "#8A5A38"],
    sortOrder: 5,
  },
];

/**
 * Products created by `npm run seed` (photos: /public/seed/photos/<slug>-N.jpg,
 * Unsplash demo pictures, see CREDITS.md there). Add more in Admin → Products.
 */
export const products = [
  {
    title: "Classic Biker Leather Jacket",
    category: "leather-goods",
    sku: "FB-LG-001",
    glyph: "jacket",
    costPrice: 9800,
    suggestedRetailPrice: 16999,
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: ["Black", "Dark Brown"],
    processingDays: 7,
    material: "Sheepskin leather, quilted satin lining",
    weightKg: 1.8,
    description:
      "An asymmetric-zip biker jacket in soft sheepskin, lined with quilted satin. Heavy brass zips, two zip pockets and adjustable waist tabs. Each piece is cut and stitched to order in our partner workshop, then checked seam by seam before it ships.",
  },
  {
    title: "Leather Laptop Messenger Bag",
    category: "leather-goods",
    sku: "FB-LG-003",
    glyph: "bag",
    costPrice: 5200,
    suggestedRetailPrice: 8999,
    sizes: ["14\"", "15.6\""],
    colors: ["Brown", "Black"],
    processingDays: 6,
    material: "Buffalo leather, antique-finish hardware",
    dimensions: "40 × 30 × 10 cm",
    weightKg: 1.4,
    description:
      "A structured messenger with a padded laptop sleeve, two inner organiser pockets and a removable shoulder strap. Buffalo leather that darkens nicely over time, with antique-finish hardware.",
  },
  {
    title: "Bifold Cowhide Wallet",
    category: "leather-goods",
    sku: "FB-LG-002",
    glyph: "wallet",
    costPrice: 1150,
    suggestedRetailPrice: 2499,
    sizes: [],
    colors: ["Black", "Tan", "Brown"],
    processingDays: 3,
    material: "Full-grain cowhide",
    dimensions: "11 × 9 cm folded",
    weightKg: 0.1,
    description:
      "A slim bifold with six card slots, a full-length note pocket and a hidden slip for receipts. Edges are burnished and hand-painted so they stay smooth with daily use. Fits easily in a front pocket.",
  },
  {
    title: "Hand-Stitched Leather Belt",
    category: "leather-goods",
    sku: "FB-LG-004",
    glyph: "belt",
    costPrice: 950,
    suggestedRetailPrice: 1999,
    sizes: ["32", "34", "36", "38", "40"],
    colors: ["Black", "Brown"],
    processingDays: 3,
    material: "Full-grain leather, zinc-alloy buckle",
    dimensions: "35 mm wide",
    weightKg: 0.3,
    description:
      "A 35 mm single-piece belt with saddle stitching along both edges and a solid zinc-alloy buckle. Works with jeans or office trousers.",
  },
  {
    title: "Leather Driving Gloves",
    category: "gloves",
    sku: "FB-GL-001",
    glyph: "glove",
    costPrice: 1250,
    suggestedRetailPrice: 2699,
    sizes: ["S", "M", "L", "XL"],
    colors: ["Tan", "Black", "Cognac"],
    processingDays: 4,
    material: "Unlined lambskin",
    weightKg: 0.1,
    description:
      "Unlined lambskin gloves with knuckle cut-outs and a snap closure at the wrist. Thin enough to feel the steering wheel, smart enough to wear every day.",
  },
];
