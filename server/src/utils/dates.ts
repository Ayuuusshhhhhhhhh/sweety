/**
 * Date-only helpers. Dates are always 'YYYY-MM-DD' strings and all arithmetic
 * is done on integer year/month/day parts, so no value ever passes through a
 * local-time Date object that could shift it across a UTC boundary.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface DateRange {
  start: string;
  end: string;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** month is 1-12 */
export function daysInMonth(year: number, month: number): number {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

/** Parses a strict, real calendar date (rejects 2026-02-30, 2026-13-01, etc.). */
export function parseDate(value: string): { year: number; month: number; day: number } | null {
  const m = ISO_DATE.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function isValidDate(value: string): boolean {
  return parseDate(value) !== null;
}

/**
 * "Today" is defined as the current calendar date in the configured IANA
 * time zone (APP_TIMEZONE), independent of the server's OS time zone.
 */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Lexicographic comparison is correct for zero-padded ISO dates. */
export function isAfter(a: string, b: string): boolean {
  return a > b;
}

export function reportRanges(date: string): { daily: DateRange; monthToDate: DateRange; monthly: DateRange } {
  const parsed = parseDate(date);
  if (!parsed) throw new Error(`Invalid date: ${date}`);
  const { year, month } = parsed;

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;

  return {
    daily: { start: date, end: date },
    monthToDate: { start: formatDate(year, month, 1), end: date },
    monthly: {
      start: formatDate(prevYear, prevMonth, 1),
      end: formatDate(prevYear, prevMonth, daysInMonth(prevYear, prevMonth)),
    },
  };
}
