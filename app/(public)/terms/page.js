import LegalPage from "@/components/marketing/LegalPage";
import { siteConfig } from "@/lib/config";

export const metadata = {
  title: "Terms & Conditions",
  description: "The terms for using Flip Baz: accounts, membership plans, orders, payments, delivery, refunds and your responsibilities as a seller.",
};

export default function TermsPage() {
  const { legalName, address } = siteConfig.business;
  const site = siteConfig.url.replace(/^https?:\/\//, "");
  const sections = [
    {
      heading: "Who we are",
      body: [
        `${site} is operated by ${legalName} ("Flip Baz", "we", "us"), ${address}. Flip Baz is a sourcing and fulfilment service: members list our products on their own online stores, and when they make a sale we prepare, quality-check and ship the item to their customer.`,
        "These Terms & Conditions apply to everyone who visits the website, creates an account, buys a membership or places an order. By using the website you agree to them. If you do not agree, please do not use Flip Baz.",
      ],
    },
    {
      heading: "Eligibility and your account",
      body: [
        { list: [
          "You must be at least 18 years old and able to enter into a binding contract under the laws of Pakistan.",
          "The details you give us (name, phone, email, city, store details) must be true and kept up to date.",
          "Keep your password private. You are responsible for everything done through your account. Tell us at once if you think someone else has used it.",
          "One person or business may not use several accounts to get around limits, prices or a suspension.",
        ] },
      ],
    },
    {
      heading: "Membership plans",
      body: [
        "A membership gives you access to the full inventory with prices, product photos and listing text, and lets you place orders that we fulfil for your customers. Plans and their prices are shown on the Pricing page in Pakistani Rupees (PKR).",
        { list: [
          "A membership starts when your payment is confirmed and runs for the length of the plan you chose (1, 3, 6 or 12 months). The end date is shown in your dashboard.",
          "Memberships do not renew automatically and we never charge you again without your action. To continue, renew from your dashboard before or after the end date.",
          "When a membership ends, prices and ordering are locked again. Your account, order history and saved products stay available.",
          "Promotional prices (for example a crossed-out regular price) apply only while shown and only to the plan you buy at that time.",
        ] },
      ],
    },
    {
      heading: "Prices and payment",
      body: [
        "All prices are in Pakistani Rupees (PKR). The amount you pay is shown before you confirm a payment. We may change prices for future purchases; a price change never affects a membership or order you have already paid for.",
        "You can pay by:",
        { list: [
          "Debit or credit card, bank account or mobile wallet through PayFast, our online payment partner. Card and account details are entered on PayFast's secure payment page and are never stored by Flip Baz.",
          "JazzCash, EasyPaisa or bank transfer to the accounts shown at checkout, followed by uploading your transaction ID and receipt for our team to verify.",
        ] },
        "A membership or order is activated only once the payment is received and confirmed. Payments that fail, are reversed or turn out to be fraudulent may lead to the related membership or order being cancelled. Your bank or wallet provider may charge its own fees, which are outside our control.",
      ],
    },
    {
      heading: "Placing orders",
      body: [
        "Members place an order with us after their own customer has bought from them. Each order lists the products, sizes, colours and quantities, the delivery details of the end customer and the total (product cost plus shipping).",
        { list: [
          "Most products are made or prepared to order. Each product page shows its preparation time; delivery estimates are given in good faith but are not guaranteed.",
          "We start work only after payment for the order is confirmed.",
          "You are responsible for giving a complete and correct delivery address and phone number. Extra costs caused by a wrong address are charged to you.",
          "We may refuse or cancel an order (with a full refund) if a product is unavailable, a price was shown in error, or we suspect fraud.",
        ] },
      ],
    },
    {
      heading: "Shipping, cancellations and refunds",
      body: [
        "Delivery, cancellations, returns and refunds are explained in our Shipping & Delivery Policy, Cancellation Policy and Refund & Return Policy, which form part of these Terms.",
      ],
    },
    {
      heading: "Your responsibilities as a buyer reselling our products",
      body: [
        { list: [
          "You set your own selling price and are the seller to your customer. You are responsible for your store, your customer service and for following the rules of any marketplace you sell on (Daraz, Shopify, Etsy, eBay, Amazon, social media and others).",
          "Describe products honestly, including where they ship from and their delivery times.",
          "Comply with the laws that apply to you, including tax and consumer-protection laws.",
          "Do not use Flip Baz for unlawful, fraudulent or abusive purposes, and do not try to copy, scrape or resell our inventory data or interfere with the website's security.",
        ] },
      ],
    },
    {
      heading: "Seller accounts (listing your own products)",
      body: [
        { list: [
          "A seller account lets you list your own products on Flip Baz for our buyers. Listing is free for now; we will give you notice before any fee is introduced.",
          "Before you can list, you must verify your identity with your own valid CNIC, driving licence or passport (photos of the front and back, or the passport photo page) and a live selfie. We may approve or decline a verification and ask for new photos. Using someone else's ID is not allowed.",
          "You are responsible for your products: they must be genuine, legal to sell, described honestly and match their photos. You ship each paid order to the customer within the dispatch time you set and add the courier and tracking number.",
          "Flip Baz may hide products or suspend a seller account that breaks these terms, receives repeated complaints or fails to ship paid orders.",
        ] },
      ],
    },
    {
      heading: "Photos, text and other content",
      body: [
        "Product photos, descriptions, the Flip Baz name and logo and the website itself belong to Flip Baz or its licensors. While your membership is active you may use the photos and listing text only to list and sell the Flip Baz products they describe. You may not use them for other products or after your membership ends for new listings.",
      ],
    },
    {
      heading: "Suspension and closing accounts",
      body: [
        "We may suspend or close an account that breaks these Terms, misuses the service, files false payment proof, or puts other users at risk. If we close an account for reasons that are not the member's fault, we refund the unused part of a paid membership. You may close your account at any time by contacting us.",
      ],
    },
    {
      heading: "Liability",
      body: [
        "We prepare products with care and inspect them before dispatch. To the extent permitted by law, our total liability for any order is limited to the amount you paid us for that order, and for a membership to the amount you paid for it. We are not liable for indirect losses such as lost profits, lost sales or marketplace penalties, or for delays caused by couriers, customs or events outside our reasonable control. Nothing in these Terms limits rights you have under applicable law that cannot be excluded.",
      ],
    },
    {
      heading: "Changes to these terms",
      body: [
        "We may update these Terms from time to time. The date at the top shows the latest version. Changes apply to purchases made after they are published.",
      ],
    },
    {
      heading: "Governing law",
      body: [
        "These Terms are governed by the laws of the Islamic Republic of Pakistan. Any dispute that cannot be settled by talking to us first will be subject to the courts at Bahawalpur, Pakistan.",
      ],
    },
  ];
  return (
    <LegalPage path="/terms"
      title="Terms & Conditions"
      updated="1 December 2026"
      intro="Please read these terms carefully. They explain how Flip Baz works, what you can expect from us, and what we expect from you."
      sections={sections}
    />
  );
}
