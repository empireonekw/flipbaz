import LegalPage from "@/components/marketing/LegalPage";
import { siteConfig } from "@/lib/config";

export const metadata = {
  title: "Privacy Policy",
  description: "What personal information Flip Baz collects, why, who it is shared with, how payment details are protected, and your choices.",
};

export default function PrivacyPage() {
  const { legalName } = siteConfig.business;
  const sections = [
    {
      heading: "Who is responsible",
      body: [
        `${legalName} ("Flip Baz", "we") is responsible for the personal information collected through this website. This policy explains what we collect, how we use it and the choices you have.`,
      ],
    },
    {
      heading: "Information we collect",
      body: [
        { list: [
          "Account details: your name, email, phone and WhatsApp number, city, store name and the marketplaces you sell on.",
          "Your customers' delivery details that you enter when placing an order: name, phone, address, city, postcode and country.",
          "Payment records: amount, method, transaction ID and, for manual payments, the receipt screenshot you upload.",
          "Seller accounts only: the number and photos of your ID document (CNIC or driving licence front and back, or your passport photo page) and a live selfie, used to verify your identity before you can list products.",
          "If you use \u201cContinue with Google\u201d: your name, email address and Google account ID from Google. We don't get your Google password, contacts or anything else in your Google account.",
          "Messages you send us through the contact form, support chat or custom-request and service forms, including any photos you attach.",
          "Technical data needed to run and protect the website, such as your IP address, browser type and the pages requested.",
        ] },
      ],
    },
    {
      heading: "Seller identity verification",
      body: [
        "Before a seller account can list products, we check that the seller is a real person and the owner of the ID document they give us. The ID photos and selfie are stored privately: only you and authorised Flip Baz staff can view them, they are never shown to buyers or other users, and they are used only for verification, fraud prevention and legal obligations.",
        "If you close your seller account, we delete the ID photos and selfie once we no longer need them for those purposes, unless the law requires us to keep them longer.",
      ],
    },
    {
      heading: "Card and bank details",
      body: [
        "Online payments are processed by PayFast, a licensed payment service provider in Pakistan. When you pay by card, bank account or wallet, you enter those details on PayFast's secure page. Flip Baz never sees or stores your full card number, CVV, PIN or online-banking password. We only receive the result of the payment (successful or not), the amount and a reference number.",
      ],
    },
    {
      heading: "How we use your information",
      body: [
        { list: [
          "To create and manage your account and membership.",
          "To verify the identity of sellers (ID document and live selfie) and prevent fraud.",
          "To process and deliver orders to your customers and keep you updated on their status.",
          "To verify payments, issue refunds and keep financial records.",
          "To answer your questions and provide support.",
          "To keep the website secure, including rate limits and blocking misuse.",
          "To meet legal, tax and accounting obligations.",
        ] },
        "We do not sell your personal information and we do not send marketing messages without your consent.",
      ],
    },
    {
      heading: "Who we share it with",
      body: [
        "We share information only when needed to provide the service:",
        { list: [
          "Courier and logistics partners receive the end customer's name, phone and address to deliver the parcel.",
          "PayFast and banks or wallet providers receive what they need to process a payment or refund.",
          "Hosting and database providers store data on our behalf under confidentiality obligations.",
          "Our email provider, to deliver emails we send you, such as a password reset link.",
          "Google, only if you choose \u201cContinue with Google\u201d: it confirms who you are to us. We don't send Google your Flip Baz data.",
          "Authorities, when required by law or to protect our rights and users against fraud.",
        ] },
      ],
    },
    {
      heading: "Cookies",
      body: [
        "We use one essential cookie to keep you signed in (plus two short-lived ones while you sign in with Google), and store your light or dark theme choice in your browser. We do not use advertising or tracking cookies.",
      ],
    },
    {
      heading: "How long we keep it",
      body: [
        "We keep account and order records while your account is active and for as long as needed for accounting, tax and dispute purposes (normally up to 6 years). Payment receipt screenshots are kept for the same period. You can ask us to delete your account; we will remove what we are not legally required to keep.",
      ],
    },
    {
      heading: "Security",
      body: [
        "Passwords are stored as one-way hashes, sessions use secure signed cookies, payment receipts are visible only to you and our admins, and the site is protected against automated abuse. No system is perfectly secure, so please use a strong password and keep it private.",
      ],
    },
    {
      heading: "Your choices and rights",
      body: [
        "You can view and update your details in your dashboard at any time. You may ask us for a copy of the personal information we hold about you, ask us to correct it, or ask us to delete your account, by contacting us using the details below.",
      ],
    },
    {
      heading: "Children",
      body: ["Flip Baz is for adults running a business. We do not knowingly collect information from anyone under 18."],
    },
    {
      heading: "Changes to this policy",
      body: ["We may update this policy. The date at the top shows the latest version."],
    },
  ];
  return <LegalPage path="/privacy" title="Privacy Policy" updated="1 December 2026" intro="Your privacy matters to us. This policy explains how we handle your information and your customers' information." sections={sections} />;
}
