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
export const later = (...d: string[]) => d.reduce((a, b) => (a > b ? a : b));
export const earlier = (...d: string[]) => d.reduce((a, b) => (a < b ? a : b));
/** Whole months from a to b. */
export function months(a: string, b: string): number {
  const x = new Date(parse(a)), y = new Date(parse(b));
  let n = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth();
  if (y.getUTCDate() < x.getUTCDate()) n--;
  return Math.max(0, n);
}
