import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { CONTACT } from "@/lib/contact";

export interface Email {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  /** Where a reply goes. Defaults to Medistan's own inbox. */
  replyTo?: string;
}

/**
 * The sending address is not a mailbox anybody reads, so every message names
 * one that is: EMAIL_REPLY_TO, or the public contact address.
 */
function defaultReplyTo(): string {
  return process.env.EMAIL_REPLY_TO?.trim() || CONTACT.email;
}

let warnedAboutMissingKey = false;

/**
 * Sends one email through Resend. Email is best effort everywhere it is used
 * — an order must not fail because a message could not be sent — so this
 * never throws; failures are logged.
 *
 * Without RESEND_API_KEY and EMAIL_FROM nothing is sent. In development the
 * message is written to ./.outbox instead, so the flows can be exercised
 * without a provider; in production it is skipped with one warning.
 */
export async function sendEmail(email: Email): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const to = Array.isArray(email.to) ? email.to : [email.to];
  if (to.length === 0) return;

  try {
    if (apiKey && from) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to,
          reply_to: email.replyTo ?? defaultReplyTo(),
          subject: email.subject,
          html: email.html,
          text: email.text,
        }),
      });
      if (!response.ok) {
        console.error(`Email "${email.subject}" was not accepted: ${response.status} ${await response.text()}`);
      }
      return;
    }

    if (process.env.NODE_ENV !== "production") {
      const dir = path.join(process.cwd(), ".outbox");
      await mkdir(dir, { recursive: true });
      const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`;
      await writeFile(path.join(process.cwd(), ".outbox", name), JSON.stringify({ ...email, to, replyTo: email.replyTo ?? defaultReplyTo() }, null, 2));
      return;
    }

    if (!warnedAboutMissingKey) {
      warnedAboutMissingKey = true;
      console.warn("RESEND_API_KEY / EMAIL_FROM are not set — emails are not being sent.");
    }
  } catch (error) {
    console.error(`Email "${email.subject}" failed:`, error);
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export interface EmailContent {
  /** "rtl" for Arabic. */
  dir: "ltr" | "rtl";
  greeting?: string;
  paragraphs: string[];
  /** Label/value rows, e.g. order lines and totals. */
  rows?: [string, string][];
  /**
   * A boxed block under the rows, line breaks kept — e.g. how to pay.
   * `verbatim` is text Medistan wrote itself, in English, so it stays
   * left-to-right in an Arabic message; `body` is in the reader's language.
   */
  note?: { title: string; verbatim?: string; body?: string };
  button?: { label: string; url: string };
  footer: string;
}

/** One plain layout for every message, with a text alternative. */
export function renderEmail(content: EmailContent): { html: string; text: string } {
  const align = content.dir === "rtl" ? "right" : "left";
  const opposite = content.dir === "rtl" ? "left" : "right";
  const p = (text: string) =>
    `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155">${escapeHtml(text)}</p>`;

  const rows = content.rows?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;border-top:1px solid #e2e8f0">${content.rows
        .map(
          ([label, value]) =>
            `<tr><td style="padding:10px 0;border-bottom:1px solid #e2e8f0;font-size:14px;color:#475569;text-align:${align}">${escapeHtml(label)}</td><td style="padding:10px 0;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;font-weight:600;text-align:${opposite};white-space:nowrap">${escapeHtml(value)}</td></tr>`
        )
        .join("")}</table>`
    : "";

  const note = content.note
    ? `<div style="margin:0 0 24px;padding:16px 18px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;text-align:${align}"><div style="font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#64748b;margin-bottom:8px">${escapeHtml(content.note.title)}</div>${content.note.verbatim ? `<div dir="ltr" style="font-size:14px;line-height:1.6;color:#0f172a;white-space:pre-line;text-align:left;margin-bottom:10px">${escapeHtml(content.note.verbatim)}</div>` : ""}${content.note.body ? `<div style="font-size:${content.note.verbatim ? "13px" : "14px"};line-height:1.6;color:${content.note.verbatim ? "#475569" : "#0f172a"};white-space:pre-line">${escapeHtml(content.note.body)}</div>` : ""}</div>`
    : "";

  const button = content.button
    ? `<p style="margin:8px 0 24px"><a href="${escapeHtml(content.button.url)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:999px">${escapeHtml(content.button.label)}</a></p>`
    : "";

  const html = `<!doctype html><html dir="${content.dir}"><body style="margin:0;background:#f8fafc;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px"><tr><td style="padding:32px;text-align:${align}"><div style="font-size:16px;font-weight:700;color:#0f172a;margin-bottom:24px">Medistan</div>${content.greeting ? p(content.greeting) : ""}${content.paragraphs.map(p).join("")}${rows}${note}${button}<p style="margin:24px 0 0;font-size:12px;color:#94a3b8">${escapeHtml(content.footer)}</p></td></tr></table></td></tr></table></body></html>`;

  const text = [
    content.greeting,
    ...content.paragraphs,
    ...(content.rows ?? []).map(([label, value]) => `${label}: ${value}`),
    ...(content.note
      ? [
          "",
          `${content.note.title}:`,
          ...(content.note.verbatim ? [content.note.verbatim, ""] : []),
          ...(content.note.body ? [content.note.body, ""] : []),
        ]
      : []),
    content.button ? `${content.button.label}: ${content.button.url}` : undefined,
    "",
    content.footer,
  ]
    .filter((line) => line !== undefined)
    .join("\n");

  return { html, text };
}

/** Public origin of the site, for links in emails. */
export { siteOrigin } from "@/lib/hosts";
