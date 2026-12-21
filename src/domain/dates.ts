import type { MonthDay } from './types';

const DAY_MS = 86_400_000;

/** Parses YYYY-MM-DD as a calendar date at UTC midnight, so math ignores time zones. */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Today's date in the given IANA time zone, as YYYY-MM-DD. */
export function todayIn(timezone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function addDays(iso: string, days: number): string {
  return toISODate(new Date(parseISODate(iso).getTime() + days * DAY_MS));
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((parseISODate(toIso).getTime() - parseISODate(fromIso).getTime()) / DAY_MS);
}

/** The date in `year` for a month-day. Feb 29 falls back to Feb 28 in non-leap years. */
export function onYear(md: MonthDay, year: number): string {
  const [m, d] = md.split('-').map(Number);
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return toISODate(new Date(Date.UTC(year, m - 1, Math.min(d, last))));
}

/** The last day of the half-month column that starts on `md` (the 1st or the 15th). */
export function halfMonthEnd(md: MonthDay, year: number): string {
  const [m, d] = md.split('-').map(Number);
  if (d < 15) return onYear(`${String(m).padStart(2, '0')}-14`, year);
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return onYear(`${String(m).padStart(2, '0')}-${last}`, year);
}

/** Hot season (May to September) drives summer care intervals. */
export function isHotSeason(iso: string): boolean {
  const month = parseISODate(iso).getUTCMonth() + 1;
  return month >= 5 && month <= 9;
}

export function formatDate(iso: string): string {
  return parseISODate(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
