import { states } from "./data/states.ts";
import { addDays, addWeekdays, daysBetween, earlier, later, months, parse } from "./dates.ts";
import type { Charge, Tenancy } from "./types.ts";

export type Due = { date: string; started: string; days: number; /** Set when the law's clock waits for something. */ waiting: "address" | "asked" | null };
/** The day the statement and refund are due. When the clock is still waiting for the tenant, it counts from move-out, which is safe. */
export function due(t: Tenancy, nothingKept = false): Due {
  const r = states[t.state], days = nothingKept && r.nothingKept ? r.nothingKept : r.days;
  let started = r.starts === "earlier" ? earlier(t.ended, t.left) : r.starts === "later" ? later(t.ended, t.left) : t[r.starts];
  const wait = r.needs ? t[r.needs] : null;
  if (wait) started = later(started, wait);
  return { date: r.weekdays ? addWeekdays(started, days) : addDays(started, days), started, days, waiting: r.needs && !wait ? r.needs : null };
}

/** Interest the state's law adds to the deposit. Null when a date is missing. */
export function interest(t: Tenancy, sent: string): { cents: number; percent: number; months: number } | null {
  if (t.state !== "MN" && t.state !== "MD") return { cents: 0, percent: 0, months: 0 };
  if (!t.paid) return null;
  if (t.state === "MN") {
    // From the first day of the month after payment to the last day of the month the landlord complies.
    const a = new Date(parse(t.paid)), b = new Date(parse(sent));
    const n = Math.max(0, (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth());
    const cents = Math.round((t.depositCents * n) / 1200);
    return { cents: cents < 100 ? 0 : cents, percent: 1, months: n };
  }
  const n = months(t.paid, t.ended), percent = Math.max(1.5, t.ratePercent ?? 0);
  return { cents: t.depositCents < 5000 || n < 6 ? 0 : Math.ceil((t.depositCents * percent * n) / 1200), percent, months: n };
}

export type Line = { charge: Charge; cents: number; how: string };
/** What one charge comes to, and how. Rounds down, in the tenant's favour. */
export function line(c: Charge): Line {
  let cents = c.costCents, how = "Full cost";
  if (c.kind === "damage" && (c.verdict === "wear" || c.verdict === "before")) return { charge: c, cents: 0, how: c.verdict === "wear" ? "Normal wear, no charge" : "Already there at move-in, no charge" };
  if (c.kind === "damage" && c.work === "replace" && c.lifeMonths && c.ageMonths !== null) {
    const left = Math.max(0, c.lifeMonths - c.ageMonths);
    cents = Math.floor((c.costCents * left) / c.lifeMonths);
    how = left ? `${left} of ${c.lifeMonths} months of use were left` : `Past its usual life of ${c.lifeMonths} months, no charge`;
  }
  if (c.setCents !== null && c.setCents < cents) { cents = c.setCents; how = c.reason || "Lowered by you"; }
  return { charge: c, cents, how };
}

export type Problem = { charge: string | null; stops: boolean; say: string };
/** What is missing before a statement can go out. `stops` means it can't be sent yet. */
export function problems(t: Tenancy, charges: Charge[], now: string): Problem[] {
  const out: Problem[] = [], r = states[t.state], add = (charge: string | null, stops: boolean, say: string) => out.push({ charge, stops, say });
  for (const c of charges) {
    if (c.costCents < 0 || !Number.isInteger(c.costCents) || (c.setCents !== null && c.setCents < 0)) add(c.id, true, "The amount can't be below zero.");
    if (!c.what.trim()) add(c.id, true, "Say what the charge is for.");
    if (!c.approved) add(c.id, true, "Read it and approve it.");
    if (c.setCents !== null && !c.reason.trim()) add(c.id, true, "Give the reason for the lower amount.");
    if (c.kind === "damage") {
      if (!c.verdict || c.verdict === "unsure") add(c.id, true, "Decide: damage, normal wear, or there before.");
      if (c.verdict !== "damage") continue;
      if (!c.after) add(c.id, true, "Add a move-out photo.");
      if (!c.before) add(c.id, false, "No move-in photo. The tenant can say it was there before.");
      if (c.work === "replace" && (!c.lifeMonths || c.ageMonths === null)) add(c.id, true, "Give the item's age and usual life, so the charge can be reduced for use.");
      if (!c.receipts) add(c.id, false, t.state === "MD" ? "Maryland asks for what the repair cost you. Add the receipt." : "No receipt or quote yet.");
    }
    if (c.kind === "cleaning" && t.state === "MT" && !c.noticeGiven) add(c.id, true, "Montana: give a written cleaning notice and 24 hours first.");
  }
  if (t.state === "MN" || t.state === "MD") if (!t.paid) add(null, true, "Add the day the deposit was paid, to work out the interest.");
  const d = due(t, !charges.some((c) => line(c).cents));
  if (d.waiting === "address") add(null, false, "The tenant hasn't given a mailing address. Ask for one in writing.");
  if (now > d.date) add(null, false, `The deadline was ${d.date}. ${r.missed} Speak to a lawyer before keeping anything.`);
  return out;
}

export type Statement = { depositCents: number; interestCents: number; lines: Line[]; keptCents: number; refundCents: number; owedCents: number; due: Due; daysLeft: number; problems: Problem[]; ready: boolean };
/** `now` is the day to count the days left from, when that isn't the day it is sent. */
export function statement(t: Tenancy, charges: Charge[], sent: string, now = sent): Statement {
  const lines = charges.map(line), total = lines.reduce((n, l) => n + l.cents, 0), interestCents = interest(t, sent)?.cents ?? 0, held = t.depositCents + interestCents;
  const p = problems(t, charges, now), d = due(t, total === 0);
  return { depositCents: t.depositCents, interestCents, lines, keptCents: Math.min(total, held), refundCents: Math.max(0, held - total), owedCents: Math.max(0, total - held), due: d, daysLeft: daysBetween(now, d.date), problems: p, ready: !p.some((x) => x.stops) };
}
