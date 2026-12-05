/**
 * dates.js
 *
 * Date helpers that use the browser's local time zone.
 * Date.toISOString() is UTC, so in Cayman (UTC-5) it reports tomorrow's date after 7 pm.
 */

/** Returns a YYYY-MM-DD string for the given date (default: now) in local time. */
export function toLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
