// Owner decision 30 Nov 2026: USD 200 per month for all AI together, a warning at USD 150 and an
// emergency brake of USD 5 per rolling hour (only a repeating round reaches it). No other AI limit.
// Plain constants without imports, so screens can show the same figures the server enforces.
export const MONTHLY_AI_CAP_MICRO_USD = 200_000_000;
export const MONTHLY_AI_WARNING_MICRO_USD = 150_000_000;
export const HOURLY_AI_BRAKE_MICRO_USD = 5_000_000;
