import LegalPage from "@/components/marketing/LegalPage";

export const metadata = {
  title: "Cancellation Policy",
  description: "How to cancel a Flip Baz membership or order, and what happens to your payment.",
};

const sections = [
  {
    heading: "Memberships",
    body: [
      { list: [
        "Memberships are paid once for the plan length you choose and never renew automatically, so there is no subscription to cancel and no future charge.",
        "If you no longer want to use Flip Baz, simply do not renew. Your access ends on the end date shown in your dashboard.",
        "To cancel within 3 days of activation for a full refund (if you haven't placed an order or downloaded a listing pack), contact us. See our Refund & Return Policy.",
        "A membership payment that is still waiting for review can be cancelled at any time before we approve it; contact us and we will refund it in full.",
      ] },
    ],
  },
  {
    heading: "Orders",
    body: [
      { list: [
        "Waiting for payment or payment under review: cancel free of charge from the order page in your dashboard.",
        "Confirmed, before production starts: contact us as soon as possible; we cancel and refund in full, including shipping.",
        "In production, quality check or shipped: made-to-order items cannot be cancelled because the work has begun. If the item arrives faulty or wrong, our Refund & Return Policy applies.",
      ] },
    ],
  },
  {
    heading: "Changes to an order",
    body: [
      "You can ask us to change the delivery address or contact number until the order is shipped. Changes to size, colour or quantity are possible only before production starts. Contact us with the order number.",
    ],
  },
  {
    heading: "Cancellations by Flip Baz",
    body: [
      "We may cancel an order if the product becomes unavailable, a price was shown in error, the delivery address cannot be served, or we suspect fraud. In every such case you receive a full refund to your original payment method.",
    ],
  },
  {
    heading: "Refund timing",
    body: [
      "Refunds for cancelled memberships and orders are processed within 2 working days of the cancellation and reach you within the times listed in our Refund & Return Policy, depending on how you paid.",
    ],
  },
];

export default function CancellationPolicyPage() {
  return <LegalPage path="/cancellation-policy" title="Cancellation Policy" updated="1 December 2026" intro="When and how memberships and orders can be cancelled." sections={sections} />;
}
