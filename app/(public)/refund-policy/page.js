import LegalPage from "@/components/marketing/LegalPage";

export const metadata = {
  title: "Refund & Return Policy",
  description: "When Flip Baz memberships and orders can be refunded, how to report a faulty or wrong item, and how long refunds take.",
};

const sections = [
  {
    heading: "Membership refunds",
    body: [
      { list: [
        "Changed your mind? You can get a full refund if you ask within 3 days of your membership being activated, as long as you have not placed an order or downloaded a listing pack in that time.",
        "After that, membership fees are not refundable for the time already started, because the inventory, photos and listing tools have been made available to you.",
        "If you were charged twice for the same membership, or charged but your membership was never activated, we refund the extra or unused amount in full.",
        "Memberships never renew automatically, so you will not be charged for a period you did not choose.",
      ] },
    ],
  },
  {
    heading: "Order refunds",
    body: [
      { list: [
        "Before production starts: cancel the order from your dashboard (or ask us) and the full amount is refunded.",
        "After production has started: made-to-order items cannot be cancelled or refunded unless they arrive faulty or wrong.",
        "If we cannot fulfil an order (for example a product becomes unavailable), we refund you in full.",
      ] },
    ],
  },
  {
    heading: "Faulty, damaged or wrong items",
    body: [
      "Every item is inspected before dispatch, but if something goes wrong we will put it right.",
      { list: [
        "Tell us within 3 days of delivery through WhatsApp, email or your dashboard, with your order number and clear photos of the problem and the parcel.",
        "If the fault is ours (manufacturing defect, damage in transit, wrong item, size or colour), we will replace or repair the item at no cost to you, or refund it if a replacement isn't possible.",
        "Please keep the item and its packaging until we confirm the next step. We may ask for it to be returned; we cover the return shipping for faults that are ours.",
      ] },
    ],
  },
  {
    heading: "What we can't accept for return",
    body: [
      { list: [
        "Items made to order in the size and colour that was ordered, when there is no fault.",
        "Items that have been used, washed, altered or damaged after delivery.",
        "Problems reported more than 3 days after delivery.",
        "Orders returned because the end customer gave a wrong address or refused the parcel. In that case shipping costs are not refundable; we can re-send the item once the cost of the new delivery is paid.",
      ] },
    ],
  },
  {
    heading: "How and when you get your money back",
    body: [
      "Refunds go back to the method you paid with:",
      {
        table: {
          head: ["Paid by", "Refunded to", "Usually takes"],
          rows: [
            ["Card through PayFast", "The same card", "7 to 14 working days, depending on your bank"],
            ["Bank account or wallet through PayFast", "The same account or wallet", "3 to 7 working days"],
            ["JazzCash or EasyPaisa (manual)", "The number you paid from", "2 to 5 working days"],
            ["Bank transfer (manual)", "Your bank account", "3 to 7 working days"],
          ],
        },
      },
      "We confirm every approved refund by message. With your agreement we can instead add the amount to your Flip Baz balance, which you can use on future orders straight away.",
    ],
  },
  {
    heading: "Shipping costs",
    body: [
      "Shipping charges are refunded when the whole order is cancelled before production, cannot be fulfilled by us, or arrives faulty or wrong because of us. In other cases shipping is not refundable.",
    ],
  },
  {
    heading: "How to request a refund",
    body: [
      "Contact us with your order number (or membership details), the reason and any photos. We reply within 2 working days and tell you the outcome and the next steps.",
    ],
  },
];

export default function RefundPolicyPage() {
  return <LegalPage path="/refund-policy" title="Refund & Return Policy" updated="1 December 2026" intro="We want you and your customers to be happy with every order. Here is exactly when and how refunds and returns work." sections={sections} />;
}
