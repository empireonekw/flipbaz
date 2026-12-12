import "server-only";

/**
 * Where buyers send money for manual (local) payments. Flip Baz's real
 * accounts are the defaults below; an env var overrides one only when it is
 * set to something other than the .env.example placeholder, so an untouched
 * .env never shows "Account Title" to buyers.
 *
 * Not secret (buyers see them), but kept server-side so they're only shown to
 * signed-in buyers at checkout.
 *
 * @typedef {Object} PaymentAccount
 * @property {"JAZZCASH"|"EASYPAISA"|"BANK_TRANSFER"} method
 * @property {string} label           "Bank transfer"
 * @property {string} subtitle        one line under the label on the method card
 * @property {string} payee           who receives the money (shown in "how to pay")
 * @property {{ label: string, value: string, copy?: boolean, big?: boolean }[]} lines
 * @property {string} [qr]            public path of a QR code to scan
 * @property {string} [dial]          USSD code for paying without the app
 * @property {string[]} steps         how-to-pay steps; "{amount}" is filled in by the UI
 */

/** .env.example placeholders: treated as "not set". */
const PLACEHOLDERS = new Set([
  "0300-0000000", "0345-0000000", "Account Title", "Bank Name", "0000000000000", "PK00XXXX0000000000000000",
]);

/** The env value when it's really set, else Flip Baz's own default. */
function pick(name, fallback) {
  const v = process.env[name]?.trim();
  return v && !PLACEHOLDERS.has(v) ? v : fallback;
}

/** @returns {PaymentAccount[]} methods in the order buyers see them */
export function getPaymentAccounts() {
  const bankTitle = pick("PAYMENT_BANK_TITLE", "Letrank Marketing");
  const bankName = pick("PAYMENT_BANK_NAME", "Allied Bank");
  const jazzName = pick("PAYMENT_JAZZCASH_TITLE", "ZAFAR Shop");
  const till = pick("PAYMENT_JAZZCASH_TILL_ID", "984605348");
  const dial = pick("PAYMENT_JAZZCASH_DIAL", "*786*10#");

  const accounts = [
    {
      method: "BANK_TRANSFER",
      label: "Bank transfer",
      subtitle: `${bankName}, any bank app or branch`,
      payee: bankTitle,
      lines: [
        { label: "Bank", value: bankName },
        { label: "Account title", value: bankTitle, copy: true },
        { label: "Account number", value: pick("PAYMENT_BANK_ACCOUNT", "00400010135230250014"), copy: true },
        { label: "IBAN", value: pick("PAYMENT_BANK_IBAN", "PK17ABPA0010135230250014"), copy: true },
      ],
      steps: [
        "Open your banking app (or visit any bank branch) and send to the account shown here.",
        "Pay exactly {amount}.",
        "Take a screenshot of the successful payment (it shows the amount and transaction ID).",
        "Attach it below and press Submit. We check it, usually within a few working hours.",
      ],
    },
    {
      method: "JAZZCASH",
      label: "JazzCash",
      subtitle: "Scan the QR or pay with the Till ID",
      payee: jazzName,
      qr: pick("PAYMENT_JAZZCASH_QR", "/payments/jazzcash-qr.png"),
      dial,
      lines: [
        { label: "Account name", value: jazzName, copy: true },
        { label: "Till ID", value: till, copy: true, big: true },
      ],
      steps: [
        `Open the JazzCash app and scan the QR code, or dial ${dial} and enter the Till ID.`,
        `Pay exactly {amount} to ${jazzName}.`,
        "Take a screenshot of the successful payment (it shows the amount and transaction ID).",
        "Attach it below and press Submit. We check it, usually within a few working hours.",
      ],
    },
  ];
  return accounts.map((a) => ({ ...a, lines: a.lines.filter((l) => l.value) }));
}
