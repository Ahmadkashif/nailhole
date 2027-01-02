import { states } from "./data/states.ts";
import { yearRates } from "./data/treasury.ts";
import { addDays, addMonths, addWeekdays, closed, daysBetween, earlier, later, months, parse } from "./dates.ts";
import type { Charge, Spot, StateId, Tenancy } from "./types.ts";
import { same, saysSwap, saysWear, saysWork } from "./wording.ts";

/** The dates that decide the deadline, as one text. Confirming them counts for these dates only. */
export const dateKey = (t: Pick<Tenancy, "ended" | "left" | "address" | "asked">) => [t.ended, t.left, t.address ?? "", t.asked ?? ""].join(" ");
const FAR = 28;
/** Dates so far apart that a wrong year or month is likely. Each is a question for a person. */
export function doubts(t: Tenancy): string[] {
  if (t.sure === dateKey(t)) return [];
  const gap = daysBetween(t.ended, t.left), last = later(t.ended, t.left), wait = states[t.state].needs, on = wait ? t[wait] : null, late = on ? daysBetween(last, on) : 0;
  return [
    ...(gap >= FAR ? [`The keys came back ${gap} days after the lease ended.`] : gap <= -FAR ? [`The lease ended ${-gap} days after the keys came back.`] : []),
    ...(late >= FAR ? [wait === "asked" ? `The tenant asked for the deposit ${late} days after leaving.` : `The tenant gave an address ${late} days after leaving.`] : []),
  ];
}

export type Due = { date: string; started: string; days: number; /** Set when the law's clock waits for something. */ waiting: "address" | "asked" | null; /** A later day that may be the right one, and when. Until a person knows, the earlier day counts. */ other: { date: string; when: string } | null };
/**
 * The day the statement and refund are due. Where two days are possible, the earlier one. When the clock is still waiting for the tenant, it counts from move-out, which is safe.
 * `keeps`: whether anything is kept. Undefined while nobody has decided.
 */
export function due(t: Tenancy, keeps?: boolean): Due {
  const r = states[t.state], first = earlier(t.ended, t.left), wait = r.needs ? t[r.needs] : null, unsure = doubts(t).length > 0, count = (from: string, days: number) => (r.weekdays ? addWeekdays(from, days) : addDays(from, days));
  const law = r.starts === "earlier" ? first : r.starts === "later" ? later(t.ended, t.left) : t[r.starts], from = (d: string) => (wait ? later(d, wait) : d);
  // "The tenancy ended" can mean the day the keys came back, when that was earlier. We can't tell, so the earlier day counts.
  const started = unsure ? first : from(r.starts === "ended" ? first : law), days = r.nothingKept && !keeps ? r.nothingKept : r.days, date = count(started, days);
  const late = count(from(law), r.days), when = unsure ? "if these dates are right" : days !== r.days ? "if you keep something for damage, cleaning or rent" : `if the tenancy only ended on ${t.ended}, after you got the keys back`;
  return { date, started, days, waiting: r.needs && !wait ? r.needs : null, other: late > date && (unsure || keeps === undefined || days === r.days) ? { date: late, when } : null };
}

/** `how` says it in words for the statement. `need` says what is missing when it can't be worked out. */
export type Interest = { cents: number; percent: number; months: number; how: string; need: string | null; /** What a person has to type: the rate of these years, or the amount. */ ask: number[] | "amount" | "paid" | null };
const none = { cents: 0, percent: 0, months: 0, how: "", need: null, ask: null } satisfies Interest;
/** Interest the state's law adds to the deposit, up to the day it is sent. */
export function interest(t: Tenancy, sent: string): Interest {
  const typed = t.interestCents ?? null, ask = (need: string): Interest => (typed === null ? { ...none, need, ask: "amount" } : { ...none, cents: typed, how: "Worked out by the landlord", ask: "amount" }), ended = later(t.ended, t.left);
  if (t.state === "PA" || t.state === "IA") {
    const years = t.state === "PA" ? 2 : 5;
    if (!t.paid) return t.state === "PA" ? { ...none, need: "Add the day the deposit was paid. After two years the tenant may be owed interest.", ask: "paid" } : none;
    if (later(ended, sent) <= addMonths(t.paid, years * 12) || (t.state === "PA" && t.depositCents <= 10_000)) return none;
    return ask(t.state === "PA" ? "You held this deposit for more than two years, so the tenant may be owed interest. Type what the account paid after the second year, less 1% a year for your costs. Type 0 if it paid nothing." : "You held this deposit for more than five years. What it earned after the fifth year isn't yours. Type that amount, or 0 if it earned nothing.");
  }
  if (t.state !== "MN" && t.state !== "MD") return none;
  if (!t.paid) return { ...none, need: "Add the day the deposit was paid, to work out the interest.", ask: "paid" };
  if (t.state === "MN") {
    // From the first day of the month after payment to the last day of the month the landlord complies.
    const a = new Date(parse(t.paid)), b = new Date(parse(sent));
    const n = Math.max(0, (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth());
    const cents = Math.round((t.depositCents * n) / 1200);
    return { ...none, cents: cents < 100 ? 0 : cents, percent: 1, months: n, how: `1% a year for ${n} months` };
  }
  const n = months(t.paid, t.ended);
  if (t.depositCents < 5000 || n < 6) return { ...none, months: n };
  if (t.paid < "2015-01-01") return ask("Maryland leases from before January 1, 2015 earn 3% a year, by an older rule. We don't work that out. Type the interest you owe.");
  // Each full month earns the rate of the year it began in, or 1.5% when that is higher. Hundredths of a percent, so the sum is exact.
  const by = new Map<number, number>(); for (let i = 0; i < n; i++) { const y = Number(addMonths(t.paid, i).slice(0, 4)); by.set(y, (by.get(y) ?? 0) + 1); }
  const rate = (y: number) => yearRates[y] ?? t.rates?.[y], missing = [...by.keys()].filter((y) => rate(y) === undefined), typedFor = [...by.keys()].filter((y) => yearRates[y] === undefined);
  if (missing.length) return { ...none, months: n, need: `Add the 1-year Treasury rate of the first business day of ${missing.join(" and ")}. Maryland's interest needs it, and it isn't in our table.`, ask: typedFor };
  const rates = [...by].map(([y, k]) => ({ y, k, points: Math.max(150, Math.round(rate(y)! * 100)) })), sum = rates.reduce((a, x) => a + x.points * x.k, 0);
  return { ...none, cents: Math.ceil((t.depositCents * sum) / 120_000), percent: Math.round(sum / n) / 100, months: n, how: `${n} months: ${rates.map((x) => `${(x.points / 100).toFixed(2)}% for ${x.k} in ${x.y}`).join(", ")}`, ask: typedFor.length ? typedFor : null };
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

const decided = (c: Charge) => c.kind !== "damage" || (!!c.verdict && c.verdict !== "unsure");
/** Whether anything is kept: yes once a charge above zero is decided and approved, no once all is decided at zero, unknown until then. */
export function keeps(charges: Charge[], spots: Spot[] = []): boolean | undefined {
  if (charges.some((c) => c.approved && decided(c) && line(c).cents > 0)) return true;
  return (charges.length || spots.length) && charges.every((c) => c.approved && decided(c)) && !spots.some((s) => waits(s, charges)) ? false : undefined;
}

/** What a person still has to do at a spot, if anything. */
function waits(s: Spot, charges: Charge[]): string | null {
  const has = charges.some((c) => c.spot === s.id);
  if (s.open === null) return has ? null : "Nobody has decided on this spot. Compare its photos, or look yourself and say that nothing is new.";
  if (s.open) return `${s.open} ${s.open === 1 ? "mark is" : "marks are"} not decided yet.`;
  return s.charged && !has ? "You called a mark here a charge, but the charge is gone. Add it again, or look at the photos once more." : null;
}

export type Problem = { charge: string | null; spot?: string; stops: boolean; say: string };
/** What is missing before a statement can go out. `stops` means it can't be sent yet. */
export function problems(t: Tenancy, charges: Charge[], now: string, spots: Spot[] = []): Problem[] {
  const out: Problem[] = [], r = states[t.state], add = (charge: string | null, stops: boolean, say: string) => out.push({ charge, stops, say }), stayed = t.paid ? months(t.paid, later(t.ended, t.left)) : null, d = due(t, keeps(charges, spots));
  for (const [i, c] of charges.entries()) {
    const costs = line(c).cents > 0;
    if (c.costCents < 0 || !Number.isInteger(c.costCents) || (c.setCents !== null && c.setCents < 0)) add(c.id, true, "The amount can't be below zero.");
    if (!c.what.trim()) add(c.id, true, "Say what the charge is for.");
    if (!c.approved) add(c.id, true, "Read it and approve it.");
    if (c.setCents !== null && !c.reason.trim()) add(c.id, true, "Give the reason for the lower amount.");
    const twins = costs ? charges.slice(0, i).filter((x) => line(x).cents > 0 && x.costCents === c.costCents) : [];
    if (twins.some((x) => x.kind === c.kind && same(x.what) === same(c.what) && same(x.where) === same(c.where))) add(c.id, true, "This is the same as another charge here. Delete one, or write what is different.");
    else if (c.spot && twins.some((x) => x.spot === c.spot)) add(c.id, false, "Another charge for this spot has the same cost. Check that it isn't there twice.");
    if (c.kind === "damage") {
      if (!decided(c)) add(c.id, true, "Decide: damage, normal wear, or there before.");
      if (c.verdict !== "damage") continue;
      if (!c.after) add(c.id, true, "Add a move-out photo.");
      if (c.samePhoto) add(c.id, true, "The move-in and the move-out photo are the same picture. Change one of them.");
      if (!c.before) add(c.id, false, "No move-in photo. The tenant can say it was there before.");
      if (c.work === "replace" && (!c.lifeMonths || c.ageMonths === null)) add(c.id, true, "Give the item's age and usual life, so the charge can be reduced for use.");
      if (c.work === "replace" && c.ageMonths !== null && stayed !== null && c.ageMonths < stayed) add(c.id, false, `You say it was ${c.ageMonths} months old, and the tenant was there for about ${stayed} months. Check the age, unless it was put in while they lived there.`);
      if (c.work === "repair" && saysSwap(c.what)) add(c.id, false, "This reads like a new item. If so, choose Replace with new, so its age lowers the charge.");
      if (c.photoOn && c.photoOn > d.date && c.photoOn > t.left) add(c.id, false, `The move-out photo was added here on ${c.photoOn}, after the deadline. Be ready to show when it was taken.`);
    } else {
      const hard = c.kind === "cleaning" || c.kind === "other";
      if (costs && saysWear(c.what)) add(c.id, hard, "This reads like normal wear, which can't be charged. If it is more than that, choose Damage and decide with the photos.");
      else if (costs && saysWork(c.what)) add(c.id, hard, "This reads like damage or a repair. Choose Damage, so the photos, the receipt and the age count.");
      if (costs && hard && !c.beyond) add(c.id, true, "Say that it is more than normal wear, and no repair.");
    }
    if (costs && c.kind !== "rent" && !c.receipts) { const must = t.state === "MD" && c.kind !== "utility"; add(c.id, must, must ? "Maryland wants a paper with this charge. Add the receipt, or an estimate if the work isn't done." : "No receipt or quote yet."); }
    if (c.kind === "cleaning" && t.state === "MT" && !c.noticeGiven) add(c.id, true, "Montana: give a written cleaning notice and 24 hours first.");
  }
  for (const s of spots) { const say = waits(s, charges); if (say) out.push({ charge: null, spot: s.id, stops: true, say }); }
  for (const say of doubts(t)) add(null, true, `${say} Is a year or a month wrong? Change the details, or tick there that the dates are right.`);
  if (addDays(now, 1) < t.left) add(null, true, `The home comes back on ${t.left}. The statement can go out from then.`);
  const need = interest(t, now).need; if (need) add(null, true, need);
  if (d.waiting === "address") add(null, false, t.hasAddress ? "You wrote an address, but not the day the tenant gave it. Add the day, because the deadline can count from it." : "The tenant hasn't given a mailing address. Ask for one in writing.");
  if (now > d.date) add(null, false, d.other && now <= d.other.date ? `The deadline may have been ${d.date}. It is ${d.other.date} only ${d.other.when}. ${r.missed} Speak to a lawyer if you aren't sure.` : `The deadline was ${d.date}. ${r.missed} Speak to a lawyer before keeping anything.`);
  else if (d.other) add(null, false, `Two deadlines are possible. We count to the earlier one, ${d.date}. It is ${d.other.date} only ${d.other.when}.`);
  return out;
}

/** What to know when sending. It never stops anything. */
export function advice(t: Tenancy, d: Due, now: string): string[] {
  const shut = closed(d.date), left = daysBetween(now, d.date);
  return [...(shut && left >= 0 ? [`${d.date} is ${shut}, when the post office is closed. Send it before then.`] : []), ...(t.state === "DE" && left >= 0 && left < 4 ? ["Delaware says to provide it within 20 days. A letter may not arrive in time, so hand it over if you can."] : []), ...(t.state === "IA" && !t.paid ? ["If you held the deposit for more than five years, what it earned after that isn't yours."] : [])];
}
/** What the law says against a way of sending, or null. A person can still choose it after reading this. */
export function wrongWay(state: StateId, how: string): string | null {
  if (how === "first" || how === "certified") return null;
  return state === "AZ" ? "Arizona wants first class mail, unless the tenant agreed to something else in writing." : state === "MD" ? "Maryland wants first class mail. Mail it as well, and keep proof of the day." : null;
}

export type Statement = { depositCents: number; interestCents: number; /** In words. Not there in statements sent before January 2, 2027. */ interestHow?: string; lines: Line[]; keptCents: number; refundCents: number; owedCents: number; due: Due; daysLeft: number; problems: Problem[]; ready: boolean };
/** `now` is the day to count the days left from, when that isn't the day it is sent. */
export function statement(t: Tenancy, charges: Charge[], sent: string, now = sent, spots: Spot[] = []): Statement {
  const lines = charges.map(line), total = lines.reduce((n, l) => n + l.cents, 0), i = interest(t, sent), held = t.depositCents + i.cents;
  const p = problems(t, charges, now, spots), d = due(t, keeps(charges, spots));
  return { depositCents: t.depositCents, interestCents: i.cents, interestHow: i.cents ? i.how : "", lines, keptCents: Math.min(total, held), refundCents: Math.max(0, held - total), owedCents: Math.max(0, total - held), due: d, daysLeft: daysBetween(now, d.date), problems: p, ready: !p.some((x) => x.stops) };
}
