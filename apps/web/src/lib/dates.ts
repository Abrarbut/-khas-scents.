/** YYYY-MM-DD in the browser's own time zone (not UTC, unlike toISOString). */
export function localDay(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The local date `n` days before today. */
export const localDaysAgo = (n: number, now: Date = new Date()) =>
  localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
