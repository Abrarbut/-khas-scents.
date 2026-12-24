/**
 * The shop works in Pakistan time (UTC+05:00, no daylight saving). Date
 * filters (YYYY-MM-DD) mean whole business days there, not UTC days.
 */
export const BUSINESS_UTC_OFFSET = '+05:00';
const OFFSET_MS = 5 * 3_600_000;

/** Start of the business day `day` (YYYY-MM-DD) as an instant. */
export const startOfBusinessDay = (day: string) =>
  new Date(`${day}T00:00:00${BUSINESS_UTC_OFFSET}`);

/** Start of the business day after `day` (exclusive upper bound). */
export const endOfBusinessDay = (day: string) =>
  new Date(startOfBusinessDay(day).getTime() + 86_400_000);

/** Today's business date (YYYY-MM-DD). */
export const businessToday = (now = new Date()) =>
  new Date(now.getTime() + OFFSET_MS).toISOString().slice(0, 10);
