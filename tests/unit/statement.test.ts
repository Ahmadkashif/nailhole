import { describe, expect, test } from "vitest";
import { states } from "@/engine/data/states";
import { addWeekdays, months } from "@/engine/dates";
import { due, interest, line, statement } from "@/engine/statement";
import type { Charge, StateId, Tenancy } from "@/engine/types";

const t = (state: StateId, x: Partial<Tenancy> = {}): Tenancy => ({ state, ended: "2026-11-30", left: "2026-11-28", address: "2026-11-28", asked: "2026-11-28", depositCents: 150_000, paid: "2025-01-01", ...x });
const c = (x: Partial<Charge> = {}): Charge => ({ id: "1", kind: "damage", where: "Living room", what: "Hole in the wall", verdict: "damage", costCents: 8500, work: "repair", lifeMonths: null, ageMonths: null, setCents: null, reason: "", before: 1, after: 1, receipts: 1, noticeGiven: false, beyond: true, approved: true, ...x });

describe("the ordinary case in every state we offer", () => {
  // Worked out by hand from each statute: ended Monday November 30, left Saturday November 28. Where only the end counts, the keys can have ended it, so we take the earlier day.
  const want: Record<StateId, string> = { AZ: "2026-12-18", DE: "2026-12-18", IA: "2026-12-28", MD: "2027-01-12", MN: "2026-12-19", MT: "2026-12-28", PA: "2026-12-28", VA: "2027-01-14", VT: "2026-12-12" };
  for (const s of Object.keys(states) as StateId[]) test(states[s].name, () => {
    const x = statement(t(s), [c()], "2026-12-05");
    expect(x.due.date).toBe(want[s]);
    expect(x.ready).toBe(true);
    expect(x.refundCents).toBe(150_000 + x.interestCents - 8500);
    expect(states[s].source.url).toMatch(/^https:\/\//);
  });
});

describe("clocks", () => {
  test("a late address moves the date in Iowa and Minnesota only", () => {
    const a = { address: "2026-12-10" };
    expect(due(t("IA", a)).date).toBe("2027-01-09");
    expect(due(t("MN", a)).date).toBe("2026-12-31");
    for (const s of ["DE", "MD", "MT", "PA", "VA", "VT", "AZ"] as const) expect(due(t(s, a)).date).toBe(due(t(s)).date);
  });
  test("no address or no request counts from move-out, and says so", () => {
    expect(due(t("IA", { address: null }))).toMatchObject({ date: "2026-12-28", waiting: "address" });
    expect(due(t("AZ", { asked: null }))).toMatchObject({ date: "2026-12-18", waiting: "asked" });
  });
  test("left after the lease ended", () => {
    const x = { left: "2026-12-05" };
    expect([due(t("PA", x)).date, due(t("VA", x)).date, due(t("VT", x)).date, due(t("DE", x)).date]).toEqual(["2026-12-30", "2027-01-19", "2026-12-19", "2026-12-20"]);
  });
  test("Montana gives ten days when nothing is kept", () => {
    expect(statement(t("MT"), [], "2026-12-01").due.date).toBe("2026-12-08");
    expect(statement(t("MT"), [c({ verdict: "wear" })], "2026-12-01").due.date).toBe("2026-12-08");
  });
  test("weekdays, leap days and month ends", () => {
    expect(addWeekdays("2026-12-04", 1)).toBe("2026-12-07");
    expect(due(t("VT", { ended: "2028-02-20", left: "2028-02-20" })).date).toBe("2028-03-05");
    expect(months("2026-01-31", "2026-02-28")).toBe(0);
    expect(() => due(t("PA", { ended: "2026-02-30" }))).toThrow(/Not a date/);
  });
  test("a missed deadline is said plainly", () => expect(statement(t("VT"), [c()], "2026-12-20").problems.map((p) => p.say).join()).toMatch(/lose the right/));
});

describe("money", () => {
  test("Minnesota interest: 1% simple, whole months, under a dollar is nothing", () => {
    expect(interest(t("MN", { paid: "2024-12-01" }), "2026-12-15")).toMatchObject({ cents: 3000, percent: 1, months: 24 });
    expect(interest(t("MN", { depositCents: 10_000, paid: "2026-08-02" }), "2026-12-15")!.cents).toBe(0);
  });
  test("Maryland interest: each year's rate, at least 1.5%, after six months, on 50 dollars or more", () => {
    // 2016 to 2017: the Treasury paid less than 1.5% in both years.
    expect(interest(t("MD", { paid: "2016-01-15", ended: "2018-01-15", left: "2018-01-15" }), "2018-02-01").cents).toBe(4500);
    expect(interest(t("MD", { paid: "2026-07-01" }), "2026-12-15")!.cents).toBe(0);
    expect(interest(t("MD", { depositCents: 4999 }), "2026-12-15")!.cents).toBe(0);
  });
  test("a replacement is reduced by age, a repair isn't", () => {
    expect(line(c({ work: "replace", costCents: 90_000, lifeMonths: 60, ageMonths: 36 }))).toMatchObject({ cents: 36_000 });
    expect(line(c({ work: "replace", costCents: 90_000, lifeMonths: 60, ageMonths: 61 })).cents).toBe(0);
    expect(line(c({ work: "replace", costCents: 1000, lifeMonths: 36, ageMonths: 1 })).cents).toBe(972);
    expect(line(c({ costCents: 8500, ageMonths: 100, lifeMonths: 60 })).cents).toBe(8500);
  });
  test("wear and old damage cost nothing, and a person can only lower a charge", () => {
    expect(line(c({ verdict: "wear" })).cents).toBe(0);
    expect(line(c({ verdict: "before", setCents: 5000, reason: "x" })).cents).toBe(0);
    expect(line(c({ setCents: 5000, reason: "Shared cost" }))).toMatchObject({ cents: 5000, how: "Shared cost" });
    expect(line(c({ setCents: 99_999, reason: "x" })).cents).toBe(8500);
  });
  test("charges above the deposit never make a negative refund", () => expect(statement(t("PA"), [c({ costCents: 200_000 })], "2026-12-05")).toMatchObject({ keptCents: 150_000, refundCents: 0, owedCents: 50_000 }));
});

describe("what stops a statement", () => {
  const stops = (s: StateId, x: Partial<Charge>, y: Partial<Tenancy> = {}) => statement(t(s, y), [c({ ...(x.kind === "cleaning" && { what: "Oven cleaned" }), ...x })], "2026-12-05").problems.filter((p) => p.stops).length;
  test("undecided, unapproved, no photo, no age", () => {
    for (const x of [{ approved: false }, { verdict: "unsure" }, { verdict: null }, { after: 0 }, { work: "replace" }, { what: " " }, { setCents: 1 }, { costCents: -1 }] as Partial<Charge>[]) expect(stops("PA", x), JSON.stringify(x)).toBeGreaterThan(0);
  });
  test("cleaning in Montana needs the notice", () => {
    expect(stops("MT", { kind: "cleaning" })).toBe(1);
    expect(stops("MT", { kind: "cleaning", noticeGiven: true })).toBe(0);
    expect(stops("PA", { kind: "cleaning" })).toBe(0);
  });
  test("interest needs the day the deposit was paid", () => { for (const s of ["MN", "MD"] as const) expect(stops(s, {}, { paid: null })).toBe(1); });
  test("a missing move-in photo is a warning, not a stop", () => expect(statement(t("PA"), [c({ before: 0 })], "2026-12-05")).toMatchObject({ ready: true, problems: [{ stops: false }] }));
});
