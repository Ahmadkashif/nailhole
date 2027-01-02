import { inflateSync } from "node:zlib";
import { PDFDocument, PDFRawStream } from "pdf-lib";
import { afterEach, expect, test, vi } from "vitest";
import { db } from "@/server/db";
import { pdf, type Person, signUp, upload } from "./helpers";
import { addCharge, addMoveout, addSpot, jpg, moveout, sent } from "./made";

const at = (day: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${day}T18:00:00Z`) });
afterEach(() => { vi.useRealTimers(); });
const see = (p: Person, m: string) => p.ok("GET", `/api/moveouts/${m}`);
const mail = async (p: Person, m: string, x: object = {}) => { const r = await p.post(`/api/moveouts/${m}/send`, { on: "2027-01-01", how: "first", ...x }); return [r.status, (await r.json()).error]; };
const day = (d: string) => ({ ended: d, left: d, addressOn: d, askedOn: null, paidOn: "2026-01-05" });
const words = async (p: Person, m: string) => (await PDFDocument.load(await (await p.get(`/api/moveouts/${m}/statement`)).arrayBuffer())).context.enumerateIndirectObjects().map(([, o]) => { try { return [...inflateSync((o as PDFRawStream).contents).toString("latin1").matchAll(/<([0-9A-Fa-f]+)> Tj/g)].map((x) => Buffer.from(x[1]!, "hex").toString("latin1")).join(" "); } catch { return ""; } }).join(" ");

test("an undecided mark or a pair nobody compared keeps a statement back", async () => {
  at("2027-01-01"); const p = await signUp(), m = await addMoveout(p, { state: "VT", ...day("2026-12-28"), depositCents: 120_000 }), s = await addSpot(p, m), box = { x: 0.1, y: 0.1, w: 0.1, h: 0.1 };
  expect(await mail(p, m)).toEqual([409, expect.stringMatching(/Nobody has decided on this spot/)]);
  await p.ok("PATCH", `/api/spots/${s}`, { marks: [box] }); expect(await mail(p, m)).toEqual([409, expect.stringMatching(/1 mark is not decided/)]);
  await p.ok("PATCH", `/api/spots/${s}`, { marks: [{ ...box, said: "same" }] }); expect((await mail(p, m))[0]).toBe(200);
});

test("Maryland: interest by year, the papers, and a year that has to be typed", async () => {
  at("2027-01-01"); const p = await signUp(), m = await addMoveout(p, { state: "MD", ...day("2026-12-22"), depositCents: 200_000, paidOn: "2023-12-20" }), s = await addSpot(p, m), c = await addCharge(p, m, { spotId: s }, false);
  expect((await see(p, m)).statement.interestCents).toBe(25_089); expect((await p.call("PUT", `/api/charges/${c}`, { approved: true })).status).toBe(409);
  await p.ok("POST", `/api/charges/${c}/receipt`, upload("r.pdf", pdf)); await p.ok("PUT", `/api/charges/${c}`, { approved: true });
  const said = await words(p, m); expect(said).toContain("3.47% for 11 in 2026"); expect(said).toContain("Receipt or estimate enclosed"); expect((await mail(p, m))[0]).toBe(200);
  at("2027-06-01"); const q = await signUp(), next = { state: "MD", ...day("2027-05-20"), paidOn: "2026-01-20" }, n = await addMoveout(q, next); expect((await see(q, n)).statement.ready).toBe(false);
  await q.ok("PATCH", `/api/moveouts/${n}`, moveout({ ...next, rates: { 2027: 3.2 } })); expect((await see(q, n)).statement).toMatchObject({ ready: true }); expect((await see(q, n)).statement.interestHow).toContain("3.20% for 4 in 2027");
});

test("a statement sent late stays marked late, and a day before the deadline needs a yes", async () => {
  at("2027-01-01"); const p = await signUp(), late = { state: "IA", ...day("2026-11-22") }, m = await addMoveout(p, late);
  expect((await mail(p, m))[0]).toBe(200); expect((await see(p, m)).statement.daysLeft).toBe(-10);
  const n = await addMoveout(p, late); expect(await mail(p, n, { on: "2026-12-17" })).toEqual([409, expect.stringMatching(/tick the box/)]);
  expect((await mail(p, n, { on: "2026-12-17", sure: true }))[0]).toBe(200); expect(JSON.parse((await see(p, n)).moveout.sent).marked).toBe("2027-01-01");
});

test("dates that don't fit are asked about, until somebody confirms them or changes one", async () => {
  at("2027-01-01"); const p = await signUp(), g = { state: "IA", ...day("2026-12-07"), ended: "2027-12-07" }, m = await addMoveout(p, g);
  expect((await see(p, m)).statement).toMatchObject({ ready: false, daysLeft: 5, due: { date: "2027-01-06" } });
  await p.ok("PATCH", `/api/moveouts/${m}`, moveout({ ...g, datesRight: true })); expect((await see(p, m)).statement).toMatchObject({ ready: true, due: { date: "2027-01-06" } });
  await p.ok("PATCH", `/api/moveouts/${m}`, moveout({ ...g, ended: "2027-12-08" })); expect((await see(p, m)).statement.ready).toBe(false);
});

test("the same picture twice, and interest in Pennsylvania", async () => {
  at("2027-01-01"); const p = await signUp(), m = await addMoveout(p, { ...day("2026-12-20"), paidOn: "2021-12-20" }), s = await addSpot(p, m, false);
  for (const side of ["before", "after"]) { const f = upload("a.jpg", jpg()); f.set("side", side); await p.ok("POST", `/api/spots/${s}/photo`, f); }
  await addCharge(p, m, { spotId: s }); const say = () => see(p, m).then((w) => w.statement.problems.filter((x: { stops: boolean }) => x.stops).map((x: { say: string }) => x.say).join());
  expect(await say()).toMatch(/same picture/); expect(await say()).toMatch(/more than two years/);
  await p.ok("PATCH", `/api/moveouts/${m}`, moveout({ ...day("2026-12-20"), paidOn: "2021-12-20", interestCents: 1234 })); expect(await say()).not.toMatch(/two years/); expect((await see(p, m)).statement.interestCents).toBe(1234);
});

test("a statement sent by the old version still opens, with its interest in words", async () => {
  const p = await signUp(), { m } = await sent(p, { state: "MN" }), row = JSON.parse((await see(p, m)).moveout.sent); delete row.statement.interestHow; delete row.marked; row.tenancy.ratePercent = null;
  db().prepare("update moveout set sent = ? where id = ?").run(JSON.stringify(row), m); expect(await words(p, m)).toContain("Interest, 1% a year for 22 months");
});
