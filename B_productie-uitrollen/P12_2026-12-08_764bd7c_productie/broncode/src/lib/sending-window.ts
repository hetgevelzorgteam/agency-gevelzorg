// Masterprompt punt 24 (30 nov 2026): één bron van waarheid voor het B2B-verzendvenster.
// Plain constants without imports, so screens show exactly what b2bSendingWindow (communications.ts) enforces.
export const B2B_WINDOW_START_MINUTE = 8 * 60 + 30;
export const B2B_WINDOW_END_MINUTE = 17 * 60 + 30;
export const B2B_WINDOW_TIMEZONE = "Europe/Brussels";
const hhmm = (m: number) => String(Math.floor(m / 60)).padStart(2, "0") + "." + String(m % 60).padStart(2, "0");
export const B2B_WINDOW_LABEL = `maandag tot vrijdag ${hhmm(B2B_WINDOW_START_MINUTE)} tot ${hhmm(B2B_WINDOW_END_MINUTE)} (Belgische tijd)`;
