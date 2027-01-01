import { afterEach, expect, test, vi } from "vitest";
import { type Person, signUp } from "./helpers";
import { addCharge, addMoveout, addSpot } from "./made";

afterEach(() => { vi.useRealTimers(); });
// It is already January 15 in Tokyo, and still January 14 in Chicago. A workspace that moves there keeps the days it saved.
const SAVED = "2027-01-15", TODAY = "2027-01-14", BEFORE = "2027-01-13";
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const move = (p: Person, zone: string) => p.ok("PUT", "/api/workspace/zone", { zone });
const answer = async (r: Response) => [r.status, r.ok ? "" : (await r.json()).error];

const EARLY = [400, "The day you sent it can't be before the tenant left."], AHEAD = [400, "The day you sent it can't be in the future."], FINE = [200, ""];
async function start(left: string, x: object = {}) {
  at("2027-01-14T20:00:00Z");
  const p = await signUp(); await move(p, "Asia/Tokyo");
  const m = await addMoveout(p, { ended: left, left, addressOn: left, ...x }); await addCharge(p, m, { spotId: await addSpot(p, m) });
  return { p, send: async (on: string) => answer(await p.post(`/api/moveouts/${m}/send`, { on, how: "first" })), read: async () => (await p.ok("GET", `/api/moveouts/${m}`)) };
}

test("after a move west, a statement can be sent today", async () => {
  const { p, send, read } = await start(SAVED), before = (await read()).statement;
  await move(p, "America/Chicago");
  // The deadline stays where it was. There is one day more until then.
  const after = (await read()).statement;
  expect([before.due.date, before.daysLeft, after.due.date, after.daysLeft]).toEqual(["2027-02-14", 30, "2027-02-14", 31]);
  expect([await send(BEFORE), await send(SAVED), await send(TODAY)]).toEqual([EARLY, AHEAD, FINE]);
  expect((await read()).moveout).toMatchObject({ left_on: SAVED, sent_on: TODAY });
  expect((await read()).statement.due.date).toBe("2027-02-14");
});

test("after a move west, a deposit paid on the saved day brings no interest below zero", async () => {
  const { p, send, read } = await start(SAVED, { state: "MN", paidOn: SAVED }); await move(p, "America/Chicago");
  expect(await send(TODAY)).toEqual(FINE);
  expect((await read()).statement.interestCents).toBe(0);
});

test("a statement can't be sent today when the tenant leaves in two days, with no move at all", async () => {
  const { send } = await start("2027-01-17");
  expect(await send(SAVED)).toEqual(EARLY);
});
