import "server-only";
import nodemailer from "nodemailer";
import { siteConfig } from "@/lib/config";

/**
 * The ONE place that sends email. Works with any SMTP account: the Flip Baz
 * Gmail now (with a Google "app password"), or noreply@flipbaz.com through a
 * mail service later, by changing only the env vars:
 *   EMAIL_USER, EMAIL_PASSWORD          the account that sends
 *   EMAIL_HOST, EMAIL_PORT              default smtp.gmail.com, 465
 *   EMAIL_FROM                          default "Flip Baz <EMAIL_USER>"
 */

/** Whether an email account is set up. */
export const emailEnabled = () => Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASSWORD);

let transport;
function getTransport() {
  if (transport) return transport;
  const host = process.env.EMAIL_HOST || "smtp.gmail.com";
  const port = Number(process.env.EMAIL_PORT) || 465;
  const local = host === "localhost" || host === "127.0.0.1";
  transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    // Other ports start unencrypted: insist on switching to TLS before the password is sent.
    requireTLS: port !== 465 && !local,
    // Google shows app passwords in groups of four; the spaces aren't part of it.
    auth: { user: process.env.EMAIL_USER, pass: host.endsWith("gmail.com") ? process.env.EMAIL_PASSWORD.replace(/\s/g, "") : process.env.EMAIL_PASSWORD },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });
  return transport;
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * Send one email in the Flip Baz style: a heading, short paragraphs and an
 * optional button (plus a plain-text version for simple mail apps).
 * @param {{ to: string, subject: string, heading: string, paragraphs: string[], button?: { label: string, url: string }, footer?: string }} mail
 *   Plain text only: everything is escaped here.
 * @returns {Promise<void>}
 * @throws when it can't be sent (the message never holds the password or the address)
 */
export async function sendEmail({ to, subject, heading, paragraphs, button, footer }) {
  if (!emailEnabled()) throw new Error("Email isn't set up (EMAIL_USER / EMAIL_PASSWORD).");
  const p = (t, style = "") => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;${style}">${escapeHtml(t)}</p>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#fbf6ec;color:#14213d;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fffdf8;border:1px solid #e7ddc9;border-radius:16px"><tr><td style="padding:32px 28px">
<p style="margin:0 0 24px;font-size:20px;font-weight:bold">Flip<span style="color:#d99600">Baz</span></p>
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25">${escapeHtml(heading)}</h1>
${paragraphs.map((t) => p(t)).join("\n")}
${
  button
    ? `<p style="margin:24px 0"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#14213d;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:14px 28px;border-radius:999px">${escapeHtml(button.label)}</a></p>
<p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#59627a">If the button doesn't work, copy this link into your browser:<br><a href="${escapeHtml(button.url)}" style="color:#7d5400;word-break:break-all">${escapeHtml(button.url)}</a></p>`
    : ""
}
${footer ? p(footer, "margin:24px 0 0;padding-top:16px;border-top:1px solid #e7ddc9;font-size:13px;color:#59627a") : ""}
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;color:#59627a">Flip Baz · ${escapeHtml(siteConfig.city)}</p>
</td></tr></table></body></html>`;
  const text = [heading, ...paragraphs, button ? `${button.label}: ${button.url}` : "", footer ?? "", "Flip Baz"].filter(Boolean).join("\n\n");

  try {
    await getTransport().sendMail({ from: process.env.EMAIL_FROM || { name: "Flip Baz", address: process.env.EMAIL_USER }, to, subject, text, html });
  } catch (err) {
    // Mail servers quote addresses in their replies: keep only the codes for the log.
    const safe = new Error(`Email not sent (${err?.command ?? "connect"}, reply ${err?.responseCode ?? "none"})`);
    safe.code = err?.code;
    throw safe;
  }
}
