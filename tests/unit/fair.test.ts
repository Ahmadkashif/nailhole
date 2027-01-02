import { describe, expect, test } from "vitest";
import { states } from "@/engine/data/states";
import { closed } from "@/engine/dates";
import { advice, dateKey, due, interest, statement, wrongWay } from "@/engine/statement";
import type { Charge, Spot, StateId, Tenancy } from "@/engine/types";
import { saysSwap, saysWear, saysWork } from "@/engine/wording";

const now = "2027-01-01";
const t = (state: StateId, day: string, x: Partial<Tenancy> = {}): Tenancy => ({ state, ended: day, left: day, address: day, asked: day, depositCents: 200_000, paid: "2026-01-05", ...x });
const c = (x: Partial<Charge> = {}): Charge => ({ id: "1", kind: "damage", where: "Hall", what: "Hole in the wall", verdict: "damage", costCents: 15_000, work: "repair", lifeMonths: null, ageMonths: null, setCents: null, reason: "", before: 1, after: 1, receipts: 1, noticeGiven: false, beyond: true, approved: true, ...x });
const go = (ten: Tenancy, cs: Charge[] = [], spots: Spot[] = [], on = now) => statement(ten, cs, on, on, spots);
const stops = (s: ReturnType<typeof go>) => s.problems.filter((p) => p.stops).map((p) => p.say).join(" ");

describe("Maryland's interest", () => {
  const md = (x: Partial<Tenancy> = {}) => interest(t("MD", "2026-12-22", { paid: "2023-12-20", ...x }), now);
  test("each month earns the rate of the year it began in", () => {
    // 1 month at 4.72, 12 at 4.80, 12 at 4.17 and 11 at 3.47 percent a year of 2,000 dollars: 7.867 + 96 + 83.4 + 63.617 = 250.883.
    expect(md()).toMatchObject({ cents: 25_089, months: 36, need: null });
    expect(md().how).toBe("36 months: 4.72% for 1 in 2023, 4.80% for 12 in 2024, 4.17% for 12 in 2025, 3.47% for 11 in 2026");
  });
  test("a year that isn't in the table is asked for, and not taken as 1.5%", () => {
    const x = { ended: "2027-05-20", left: "2027-05-20" };
    expect(md(x)).toMatchObject({ cents: 0, ask: [2027] }); expect(md(x).need).toMatch(/2027/);
    expect(md({ ...x, rates: { 2027: 3 } })).toMatchObject({ need: null, ask: [2027] });
    expect(md({ ...x, rates: { 2027: 0.5 } }).cents).toBe(md({ ...x, rates: { 2027: 1.5 } }).cents);
  });
  test("a lease from before 2015 isn't worked out here", () => {
    expect(md({ paid: "2014-12-31" })).toMatchObject({ cents: 0, ask: "amount" }); expect(md({ paid: "2015-01-01" }).need).toBeNull();
    expect(md({ paid: "2014-12-31", interestCents: 70_000 })).toMatchObject({ cents: 70_000, need: null });
  });
  test("just under six months, and at six", () => { expect(md({ paid: "2026-06-23" }).cents).toBe(0); expect(md({ paid: "2026-06-22" }).cents).toBe(3470); });
});

describe("interest that we can't know", () => {
  test("Pennsylvania: after the second anniversary, above 100 dollars", () => {
    const pa = (paid: string, x: Partial<Tenancy> = {}) => go(t("PA", "2026-12-20", { paid, ...x }));
    expect(stops(pa("2021-12-20"))).toMatch(/more than two years/); expect(pa("2025-01-01").ready).toBe(true); expect(stops(pa("2024-12-31"))).toMatch(/two years/);
    expect(pa("2021-12-20", { depositCents: 10_000 }).ready).toBe(true); expect(pa("2021-12-20", { depositCents: 10_001 }).ready).toBe(false);
    expect(pa("2021-12-20", { interestCents: 0 })).toMatchObject({ ready: true, refundCents: 200_000 }); expect(pa("2021-12-20", { interestCents: 4321 }).refundCents).toBe(204_321);
    expect(go(t("PA", "2026-12-20", { paid: null })).ready).toBe(false);
  });
  test("Iowa: after five years", () => { expect(stops(go(t("IA", "2026-12-20", { paid: "2021-12-20" })))).toMatch(/five years/); expect(go(t("IA", "2026-12-20", { paid: "2022-01-01" })).ready).toBe(true); });
});

describe("two deadlines: the earlier one first", () => {
  test("Montana counts ten days until something is decided and kept", () => {
    const mt = t("MT", "2026-12-20"), ten = { date: "2026-12-30", other: { date: "2027-01-19" } };
    expect(go(mt).due).toMatchObject(ten); expect(go(mt, [c({ verdict: "unsure", approved: false })]).due).toMatchObject(ten); expect(go(mt, [c({ approved: false })]).due).toMatchObject(ten);
    expect(go(mt, [c({ verdict: "wear" })]).due).toMatchObject({ date: "2026-12-30", other: null }); expect(go(mt, [c()]).due).toMatchObject({ date: "2027-01-19", other: null });
    expect(go(mt).problems.map((p) => p.say).join()).toMatch(/may have been 2026-12-30/);
  });
  test("keys back before the lease ends", () => {
    const keys = { left: "2026-12-07", address: "2026-12-07", asked: "2026-12-07" };
    const day = { DE: "2026-12-27", IA: "2027-01-06", MD: "2027-01-21", MN: "2026-12-28" } as const, end = { DE: "2027-03-02", IA: "2027-03-12", MD: "2027-03-27", MN: "2027-03-03" } as const;
    for (const s of ["DE", "IA", "MD", "MN"] as const) {
      const x = t(s, "2027-02-10", keys); expect([s, go(x).due.date, go(x).due.other?.date]).toEqual([s, day[s], end[s]]); expect(stops(go(x))).toMatch(/Is a year or a month wrong/);
      // Confirmed: no longer a question, but the earlier day still counts.
      const sure = { ...x, sure: dateKey(x) }; expect(stops(go(sure))).not.toMatch(/wrong/); expect(go(sure).due).toMatchObject({ date: day[s], other: { date: end[s] } });
    }
  });
});

test("a wrong year is questioned, and doesn't push the deadline away", () => {
  const good = "2026-12-07", next = "2027-12-07", ask = (x: Tenancy, date: string) => { expect(go(x).due.date).toBe(date); expect(stops(go(x))).toMatch(/Is a year or a month wrong/); };
  ask(t("IA", good, { ended: next }), "2027-01-06"); ask(t("VA", "2026-11-18", { left: "2027-11-18" }), "2027-01-02");
  ask(t("IA", "2026-11-27", { address: "2027-11-27" }), "2026-12-27"); ask(t("AZ", "2026-11-20", { asked: "2027-11-20" }), "2026-12-10");
  // Under four weeks apart is ordinary, and a confirmed pair counts as it stands until a date changes.
  expect(stops(go(t("PA", "2026-12-01", { left: "2026-12-28" })))).toBe(""); expect(stops(go(t("PA", "2026-12-01", { left: "2026-12-29" })))).toMatch(/28 days/);
  const sure = t("IA", "2026-11-01", { address: "2026-12-20" }); sure.sure = dateKey(sure);
  expect(go(sure).due.date).toBe("2027-01-19"); expect(stops(go({ ...sure, address: "2027-12-20" }))).toMatch(/wrong/);
});

describe("ready means that everything is decided and backed", () => {
  const vt = t("VT", "2026-12-28"), spot = (x: Partial<Spot> = {}): Spot => ({ id: "s", name: "Hall: wall", open: 0, charged: false, ...x });
  test("marks nobody decided, photos nobody compared, and a charge that is gone", () => {
    expect(go(vt, [], [spot()]).ready).toBe(true);
    for (const s of [spot({ open: 1 }), spot({ open: null }), spot({ charged: true })]) { expect(go(vt, [], [s]).ready).toBe(false); expect(go(vt, [], [s]).problems.find((p) => p.stops)!.spot).toBe("s"); }
    // Looked at by eye, with a charge written down.
    expect(go(vt, [c({ spot: "s" })], [spot({ open: null })]).ready).toBe(true); expect(go(vt, [c({ spot: "s" })], [spot({ open: 2, charged: true })]).ready).toBe(false);
  });
  test("wear or a repair under another name", () => {
    for (const [kind, what] of [["other", "Repaint all walls, faded by sunlight, normal wear"], ["cleaning", "Replace scratched floor and repair hole in wall"], ["cleaning", "Carpet cleaned, worn by the door"], ["other", "New carpet"]] as const) expect(stops(go(vt, [c({ kind, what })])), what).toMatch(/This reads like/);
    for (const [kind, what] of [["other", "Two keys not given back"], ["cleaning", "Oven and refrigerator cleaned by a contractor"], ["cleaning", "Carpet cleaned, pet stains beyond normal wear and tear"], ["cleaning", "Paint spilled on the balcony, washed off"]] as const) { expect(go(vt, [c({ kind, what })]).ready, what).toBe(true); expect(go(vt, [c({ kind, what, beyond: false })]).ready).toBe(false); }
    expect(go(vt, [c({ kind: "rent", what: "Rent for 5 days" })]).problems).toEqual([]);
  });
  test("the same charge twice", () => {
    expect(stops(go(vt, [c(), c({ id: "2", what: "hole in the  Wall." })]))).toMatch(/same as another/);
    expect(go(vt, [c(), c({ id: "2", where: "Kitchen" })]).ready).toBe(true); expect(go(vt, [c(), c({ id: "2", costCents: 9000 })]).ready).toBe(true); expect(go(vt, [c({ spot: "s" }), c({ id: "2", what: "Patch", spot: "s" })]).problems.map((p) => p.say).join()).toMatch(/there twice/);
  });
  test("one picture for both photos, a late photo, an age that doesn't fit, and a new item called a repair", () => {
    expect(stops(go(vt, [c({ samePhoto: true })]))).toMatch(/same picture/);
    const say = (x: Partial<Charge>, y: Partial<Tenancy> = {}) => go({ ...vt, ...y }, [c(x)]).problems.map((p) => p.say).join();
    expect(say({ photoOn: "2027-01-28" })).toMatch(/after the deadline/); expect(say({ photoOn: "2027-01-05" })).toBe("");
    expect(say({ work: "replace", lifeMonths: 60, ageMonths: 1 }, { paid: "2022-01-28" })).toMatch(/1 months old, and the tenant was there for about 59 months/); expect(say({ work: "replace", lifeMonths: 60, ageMonths: 59 }, { paid: "2022-01-28" })).toBe("");
    expect(say({ what: "Carpet replaced" })).toMatch(/Replace with new/);
  });
  test("Maryland wants a paper with each charge", () => { expect(stops(go(t("MD", "2026-12-22"), [c({ receipts: 0 })]))).toMatch(/Maryland wants a paper/); expect(go(t("MD", "2026-12-22"), [c()]).ready).toBe(true); expect(go(vt, [c({ receipts: 0 })]).ready).toBe(true); });
  test("before the home is back it can't go out", () => { expect(stops(go(t("VT", "2027-03-02")))).toMatch(/comes back on 2027-03-02/); });
});

test("words that say wear, work or a new item", () => {
  for (const x of ["faded curtains", "worn stair tread", "fair wear and tear", "sun-bleached rug", "not just cleaning: normal wear"]) expect([x, saysWear(x)]).toEqual([x, true]);
  for (const x of ["more than normal wear", "not normal wear and tear", "beyond wear", "underwear left behind, thrown out", "swearing sign removed"]) expect([x, saysWear(x)]).toEqual([x, false]);
  for (const x of ["repainting the hall", "holes filled", "broken blind", "patched"]) expect([x, saysWork(x)]).toEqual([x, true]);
  for (const x of ["Trash taken away", "Whole house cleaned", "Oven scrubbed"]) expect([x, saysWork(x)]).toEqual([x, false]);
  expect(saysSwap("Replaced with the same kind")).toBe(true); expect(saysSwap("Patched and painted")).toBe(false);
});

test("when the post office is closed, and ways of sending the law doesn't name", () => {
  expect([closed("2027-01-01"), closed("2027-01-03"), closed("2026-12-25"), closed("2027-07-05"), closed("2026-11-26"), closed("2026-05-25"), closed("2027-05-31"), closed("2027-01-02")]).toEqual(["a federal holiday", "a Sunday", "a federal holiday", "a federal holiday", "a federal holiday", "a federal holiday", "a federal holiday", null]);
  const vt = t("VT", "2026-12-20"); expect(advice(vt, due(vt, true), now).join()).toMatch(/2027-01-03 is a Sunday/);
  const de = t("DE", "2026-12-12"); expect(advice(de, due(de, true), now).join()).toMatch(/hand it over/);
  expect((Object.keys(states) as StateId[]).filter((s) => wrongWay(s, "email"))).toEqual(["AZ", "MD"]); expect(wrongWay("AZ", "first")).toBeNull();
});
