// Dates are 'YYYY-MM-DD' strings. Display formatting builds a *local* Date from
// the parts, so a date never shifts by a day due to UTC parsing.

const pad = (n: number) => String(n).padStart(2, '0');

/** Today's calendar date in the browser's local time zone. */
export function localToday(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function toLocalDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatLongDate(date: string): string {
  return toLocalDate(date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatShortDate(date: string): string {
  return toLocalDate(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function formatMonth(date: string): string {
  return toLocalDate(date).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function formatRange(start: string, end: string): string {
  if (start === end) return formatLongDate(start);
  const s = toLocalDate(start);
  const e = toLocalDate(end);
  const sameYear = s.getFullYear() === e.getFullYear();
  const startText = s.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
  const endText = e.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${startText} – ${endText}`;
}

export function monthBounds(date: string): { from: string; to: string } {
  const [y, m] = date.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(last)}` };
}
