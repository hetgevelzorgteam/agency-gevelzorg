// PunchSite customer mails in the shared house style (owner 30 Nov 2026: "mooi, vriendelijk, menselijk, met de juiste
// informatie; nu is dat te AI en computerachtig"). Same style as the website's own mails (Zorg-merken 68d739e,
// online-merken/server/bestel-kern.js huisstijlMail): tables, max 600 px, background #faf8ff, header bar #12102b with
// the word logo in text (Punch white, Site #ff4f6d), white card with 16 px corners, text 16 px #1c1a33, a box with
// lines #e3def3, numbered steps as pink dots, button #ff4f6d with text #12102b, and always a plain-text version.
// Tone: "Hallo {voornaam}," and "u", short warm sentences, no dashes as bullets, no street address, signed by the team.
// Pure: no database, no images, no tracking; every text is escaped.

// Owner 30 Nov 2026: as few phone numbers as possible, contact by mail. The mails show only the mail address.
export const PUNCHSITE_CONTACT = { name: "PunchSite", email: "info@punchsite.be" } as const;

export type MailBlock =
  | { kind: "text"; text: string }
  | { kind: "facts"; rows: [string, string][] }
  | { kind: "button"; label: string; url: string }
  | { kind: "steps"; title: string; items: string[] }
  | { kind: "note"; text: string };
export type MailContent = { preheader: string; title: string; greeting?: string; blocks: MailBlock[] };

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const safeUrl = (u: string) => (/^https:\/\/[^\s"'<>]+$/.test(u) ? u : "");
const CLOSING = ["Tot snel,", "Het team van PunchSite"];
const FOOTER = "Deze mail is verstuurd door PunchSite. U kunt er gewoon op antwoorden.";

/** Plain text: what a mail program without HTML shows. Numbered steps instead of dashes. */
export function mailText(m: MailContent): string {
  const parts = [m.greeting || "Hallo,"];
  for (const b of m.blocks) {
    if (b.kind === "text" || b.kind === "note") parts.push(b.text);
    else if (b.kind === "facts") parts.push(b.rows.map(([k, v]) => k + ": " + v).join("\n"));
    else if (b.kind === "button") { const url = safeUrl(b.url); if (url) parts.push(b.label + ": " + url); }
    else parts.push(b.title + "\n" + b.items.map((item, i) => (i + 1) + ". " + item).join("\n"));
  }
  parts.push(CLOSING.join("\n") + "\n" + PUNCHSITE_CONTACT.email, FOOTER);
  return parts.join("\n\n");
}

const P = "margin:0 0 16px;font-size:16px;line-height:1.6;color:#1c1a33";
/** HTML with inline styles and tables only, so it shows the same in Gmail, Outlook and on a phone. */
export function mailHtml(m: MailContent): string {
  const body = m.blocks.map(b => {
    if (b.kind === "text") return `<p style="${P}">${esc(b.text).replace(/\n/g, "<br>")}</p>`;
    if (b.kind === "note") return `<p style="margin:0 0 16px;font-size:14px;line-height:1.55;color:#5d5a75">${esc(b.text).replace(/\n/g, "<br>")}</p>`;
    if (b.kind === "facts") return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 22px;border:1px solid #e3def3;border-radius:12px;border-collapse:separate">${b.rows.map(([k, v], i) =>
      `<tr><td style="padding:11px 16px;font-size:14px;color:#5d5a75;${i ? "border-top:1px solid #e3def3;" : ""}width:42%">${esc(k)}</td><td style="padding:11px 16px;font-size:15px;color:#1c1a33;font-weight:700;${i ? "border-top:1px solid #e3def3;" : ""}">${esc(v)}</td></tr>`).join("")}</table>`;
    if (b.kind === "button") { const url = safeUrl(b.url); return url ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 24px"><tr><td style="background:#ff4f6d;border-radius:999px"><a href="${esc(url)}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:700;color:#12102b;text-decoration:none">${esc(b.label)}</a></td></tr></table>` : ""; }
    return `<p style="margin:0 0 10px;font-size:16px;font-weight:700;color:#12102b">${esc(b.title)}</p><table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px">${b.items.map((item, i) =>
      `<tr><td valign="top" style="padding:0 12px 10px 0"><span style="display:inline-block;width:26px;height:26px;line-height:26px;border-radius:13px;background:#ff4f6d;color:#12102b;font-size:13px;font-weight:700;text-align:center">${i + 1}</span></td><td valign="top" style="padding:2px 0 10px;font-size:16px;line-height:1.55;color:#1c1a33">${esc(item)}</td></tr>`).join("")}</table>`;
  }).join("");
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.title)}</title></head>
<body style="margin:0;padding:0;background:#faf8ff;font-family:Helvetica,Arial,sans-serif">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(m.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf8ff"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td style="background:#12102b;padding:20px 28px;border-radius:16px 16px 0 0"><span style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-.5px">Punch<span style="color:#ff4f6d">Site</span></span></td></tr>
<tr><td style="background:#ffffff;padding:30px 28px 10px;border-radius:0 0 16px 16px"><h1 style="margin:0 0 18px;font-size:23px;line-height:1.3;color:#12102b">${esc(m.title)}</h1>
<p style="${P}">${esc(m.greeting || "Hallo,")}</p>${body}
<p style="${P}">${CLOSING[0]}<br><strong style="color:#12102b">${CLOSING[1]}</strong><br><a href="mailto:${PUNCHSITE_CONTACT.email}" style="color:#12102b">${PUNCHSITE_CONTACT.email}</a></p></td></tr>
<tr><td style="padding:16px 28px;font-size:12px;line-height:1.5;color:#8a86a3;text-align:center">${FOOTER}</td></tr>
</table></td></tr></table></body></html>`;
}

export const renderMail = (m: MailContent) => ({ text: mailText(m), html: mailHtml(m) });
/** "Hallo {voornaam}," with the customer's first name when the order has one, else a friendly "Hallo,". */
export const greeting = (name?: string | null) => {
  const first = (name || "").replace(/[\u0000-\u001f<>]/g, "").trim().split(/\s+/)[0]?.slice(0, 40) || "";
  return first ? "Hallo " + first + "," : "Hallo,";
};
