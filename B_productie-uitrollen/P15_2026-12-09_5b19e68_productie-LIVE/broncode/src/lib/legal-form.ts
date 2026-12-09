// Legal-form detection shared by GevelZorg, the brands and PunchSite outreach (moved out of auto-outreach.ts on
// 30 Nov 2026 so the PunchSite rules can use it without a circular import through communications.ts).

/** Legal-form markers as published on Belgian and Dutch company websites (footer, contact page, terms).
 *  Abbreviations only count directly after a capitalised name ("Peeters BV"), so "stuur uw CV" or "bv." in prose do not. */
const NAME = String.raw`[A-Z0-9][\w&'.-]*\s`;
const LEGAL_FORMS: [RegExp, string][] = [
  [new RegExp(NAME + String.raw`(?:B\.?V\.?|BVBA)(?![\w])`), "BV"], [/\bbesloten vennootschap\b/i, "BV"],
  [new RegExp(NAME + String.raw`N\.?V\.?(?![\w])`), "NV"], [/\bnaamloze vennootschap\b/i, "NV"],
  [new RegExp(NAME + String.raw`(?:C\.?V\.?|CVBA)(?![\w])`), "CV"], [/\bco[öo]peratieve vennootschap\b/i, "CV"],
  [new RegExp(NAME + String.raw`Comm\.?\s?V\.?(?![\w])`), "CommV"], [/\bcommanditaire vennootschap\b/i, "CommV"],
  [new RegExp(NAME + String.raw`(?:VOF|V\.O\.F\.)(?![\w])`), "VOF"], [/\bvennootschap onder firma\b/i, "VOF"],
  [new RegExp(NAME + String.raw`I?VZW(?![\w])`), "VZW"],
  [new RegExp(NAME + String.raw`(?:SRL|SPRL|S\.A\.|SA|ASBL)(?![\w])`), "SRL/SA"],
  [/\b(?:VME|ACP)\b|\bvereniging van mede-eigenaars\b/i, "VME"],
  [/\beenmanszaak\b/i, "eenmanszaak"],
];

/** First legal form named in the text, or "" when none is published. Case-sensitive on purpose: "nv" in prose is not a legal form. */
export function detectLegalForm(text: string): string {
  for (const [pattern, form] of LEGAL_FORMS) if (pattern.test(text)) return form;
  return "";
}

/** Whether a detected form is a legal person that may be mailed at its generic company address without prior consent (Belgium). */
export function legalPersonForm(form: string): boolean {
  // Owner decision 23 Nov 2026 (delegated, strictest reading): legal persons with limited liability,
  // associations and co-ownership associations count. VOF is excluded on purpose: its partners are often
  // natural persons with personal liability. Eenmanszaak and "no evidence" never count.
  return ["BV", "NV", "CV", "CommV", "VZW", "SRL/SA", "VME"].includes(form);
}
