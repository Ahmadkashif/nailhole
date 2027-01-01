import type { Source } from "../engine/types.ts";
export const money = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
export const niceDate = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
export const daysLeft = (n: number) => (n < 0 ? `${-n} ${n === -1 ? "day" : "days"} late` : n === 0 ? "Due today" : `${n} ${n === 1 ? "day" : "days"} left`);
export const cite = (s: Source) => `${s.title}, read ${niceDate(s.read)}`;
/** When something happened, on the clock of this zone. */
export const stamp = (at: string, zone: string) => new Date(at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: zone });
