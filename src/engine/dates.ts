const DAY = 86_400_000;
export function parse(d: string): number {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d), t = m ? Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!) : NaN;
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== d) throw new Error(`Not a date: ${d}`);
  return t;
}
const show = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => show(parse(d) + n * DAY);
export const daysBetween = (a: string, b: string) => Math.round((parse(b) - parse(a)) / DAY);
/** Counts Monday to Friday. It doesn't skip holidays, so the answer is never too late. */
export function addWeekdays(d: string, n: number): string {
  let t = parse(d);
  while (n > 0) { t += DAY; const w = new Date(t).getUTCDay(); if (w && w < 6) n--; }
  return show(t);
}
/** The same day of the month, n months on, or that month's last day. */
export function addMonths(d: string, n: number): string { const t = new Date(parse(d)), day = t.getUTCDate(); t.setUTCDate(1); t.setUTCMonth(t.getUTCMonth() + n); t.setUTCDate(Math.min(day, new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate())); return show(t.getTime()); }
const nth = (y: number, m: number, w: number, n: number) => { const first = new Date(Date.UTC(y, m, 1)).getUTCDay(); return Date.UTC(y, m, 1 + ((w - first + 7) % 7) + (n - 1) * 7); };
/** Why the post office is closed that day: "a Sunday" or "a federal holiday". Null on other days. */
export function closed(d: string): string | null {
  const t = parse(d), x = new Date(t), y = x.getUTCFullYear(), md = d.slice(5);
  if (x.getUTCDay() === 0) return "a Sunday";
  const monday = x.getUTCDay() === 1 ? show(t - DAY).slice(5) : "", fixed = ["01-01", "06-19", "07-04", "11-11", "12-25"];
  const lastMay = nth(y, 4, 1, 5) < Date.UTC(y, 5, 1) ? nth(y, 4, 1, 5) : nth(y, 4, 1, 4);
  return fixed.includes(md) || fixed.includes(monday) || [nth(y, 0, 1, 3), nth(y, 1, 1, 3), lastMay, nth(y, 8, 1, 1), nth(y, 9, 1, 2), nth(y, 10, 4, 4)].includes(t) ? "a federal holiday" : null;
}
export const later = (...d: string[]) => d.reduce((a, b) => (a > b ? a : b));
export const earlier = (...d: string[]) => d.reduce((a, b) => (a < b ? a : b));
/** Whole months from a to b. */
export function months(a: string, b: string): number {
  const x = new Date(parse(a)), y = new Date(parse(b));
  let n = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth();
  if (y.getUTCDate() < x.getUTCDate()) n--;
  return Math.max(0, n);
}
