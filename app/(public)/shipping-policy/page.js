import { Suspense } from "react";
import { connection } from "next/server";
import LegalPage from "@/components/marketing/LegalPage";
import { SHIPPING_ZONES } from "@/lib/shipping";
import { formatPKR } from "@/lib/format";
import { getShippingFees } from "@/lib/settings";

export const metadata = {
  title: "Shipping & Delivery Policy",
  description: "Where Flip Baz ships, how long orders take to prepare and deliver, shipping charges in Pakistan and abroad, tracking and customs.",
};

/** Typical courier time per zone after dispatch (working days). */
const TRANSIT = {
  PK: "2 to 4 working days",
  GULF: "5 to 8 working days",
  EUROPE: "7 to 12 working days",
  NORTH_AMERICA: "7 to 12 working days",
  OCEANIA: "8 to 14 working days",
  ASIA: "6 to 12 working days",
  REST: "10 to 18 working days",
};

/** Reads the prices at request time: admins change them in Admin → Shipping. */
async function Policy() {
  await connection();
  const fees = await getShippingFees();
  const rows = Object.entries(SHIPPING_ZONES).map(([key, z]) => [
    key === "PK" ? "Pakistan (all cities)" : z.label,
    key === "PK" ? "All cities" : z.countries.filter((c) => c !== "Other country").join(", ") + (z.countries.includes("Other country") ? " and other countries" : ""),
    formatPKR(fees[key]),
    TRANSIT[key] ?? "On request",
  ]);

  const sections = [
    {
      heading: "Where we ship",
      body: [
        "We ship from Bahawalpur, Pakistan, to every city in Pakistan and to customers abroad. Orders are delivered directly to the end customer whose details the member enters when placing the order.",
        "Some products are sent from another country, have their own shipping price, or ship only to certain countries. When that is the case, the product page says so and the order form shows the exact charge before you pay.",
      ],
    },
    {
      heading: "Preparation time",
      body: [
        "Most products are made or prepared to order. Each product page shows its preparation time (usually 2 to 7 working days). Preparation starts once payment for the order is confirmed and includes a quality check before the parcel is handed to the courier.",
      ],
    },
    {
      heading: "Shipping charges and delivery times",
      body: [
        "Shipping is charged per order and shown before you pay. Delivery times below are typical courier times after dispatch.",
        { table: { head: ["Destination", "Countries", "Shipping per order", "Delivery after dispatch"], rows } },
        "Delivery times are estimates and can be longer during holidays, bad weather, strikes or customs checks.",
      ],
    },
    {
      heading: "Couriers and tracking",
      body: [
        "We use trusted domestic and international couriers. As soon as an order is shipped we add the courier name and tracking number to the order in your dashboard so you can share it with your customer.",
      ],
    },
    {
      heading: "Customs, duties and taxes abroad",
      body: [
        "International parcels may be charged import duties, taxes or handling fees by the destination country. These are not included in our prices or shipping charges and are paid by the recipient. Please let your customers know. We declare every parcel accurately and cannot mark items as gifts or under-declare their value.",
      ],
    },
    {
      heading: "Delivery address and failed deliveries",
      body: [
        { list: [
          "Please double-check the customer's name, phone number and full address (including postcode abroad) before placing the order.",
          "We can change the address free of charge until the order is shipped.",
          "If a parcel is returned because the address was wrong or the customer refused or could not be reached, we will contact you. Re-delivery costs are charged again.",
        ] },
      ],
    },
    {
      heading: "Lost or damaged parcels",
      body: [
        "If tracking shows no movement for 10 working days (domestic) or 20 working days (international), or a parcel arrives damaged, contact us with the order number. We will open a claim with the courier and, where the loss or damage is confirmed, re-send the item or refund you in line with our Refund & Return Policy.",
      ],
    },
  ];
  return <LegalPage path="/shipping-policy" title="Shipping & Delivery Policy" updated="1 December 2026" intro="How and when orders reach your customers, in Pakistan and abroad." sections={sections} />;
}

export default function ShippingPolicyPage() {
  return (
    <Suspense fallback={<div className="mx-auto min-h-screen max-w-3xl px-4 py-12 sm:px-6"><div className="h-96 animate-pulse rounded-2xl bg-surface-2" /></div>}>
      <Policy />
    </Suspense>
  );
}
