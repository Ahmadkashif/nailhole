import { afterEach, expect, test, vi } from "vitest";
import { addDays } from "@/engine/dates";
import { countFromAll } from "@/product/state-day";
import { db } from "@/server/db";
import { signUp } from "./helpers";
import { addCharge, addMoveout, addSpot, sent, share } from "./made";

afterEach(() => { vi.useRealTimers(); });
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });

// In the first two the day in UTC is one ahead, and in the last one it is one behind.
test.each([["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14"], ["America/Los_Angeles", "2027-01-15T01:00:00Z", "2027-01-14"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15"]])("%s: the countdown and the day of sending go by the day there", async (zone, now, day) => {
  at(now);
  const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone });
  const gone = (n: number) => addMoveout(p, { ended: addDays(day, -n), left: addDays(day, -n), addressOn: addDays(day, -n) }), left = async (m: string) => (await p.ok("GET", `/api/moveouts/${m}`)).statement.daysLeft;
  const m = await gone(5);
  expect([await left(m), await left(await gone(30)), await left(await gone(31))]).toEqual([25, 0, -1]);

  await addCharge(p, m, { spotId: await addSpot(p, m) });
  const send = (on: string) => p.post(`/api/moveouts/${m}/send`, { on, how: "first" });
  const no = await send(addDays(day, 1)); expect([no.status, (await no.json()).error]).toEqual([400, "The day you sent it can't be in the future."]);
  expect((await send(day)).status).toBe(200);
  expect((await p.ok("POST", "/api/shares", { kind: "moveout", id: m, do: "make" })).link.ends).toBe(addDays(day, 90));
  expect((await p.get("/api/workspace/export")).headers.get("content-disposition")).toContain(`export-${day}.zip`);
});

test("a new zone doesn't move a day that is already saved, or a statement that was sent", async () => {
  const p = await signUp(), { m } = await sent(p), again = await sent(p); await share(p, m); await p.ok("DELETE", `/api/moveouts/${again.m}/send`);
  const saved = () => ["moveout", "charge", "spot", "sent_version", "share"].map((t) => db().prepare(`select * from "${t}" where workspace_id = ?`).all(p.ws)), before = saved(), shown = (await p.ok("GET", `/api/moveouts/${m}`)).statement;
  for (const zone of ["Pacific/Honolulu", "Pacific/Auckland"]) { await p.ok("PUT", "/api/workspace/zone", { zone }); expect(saved()).toEqual(before); expect((await p.ok("GET", `/api/moveouts/${m}`)).statement).toEqual(shown); }
});

test("a landlord in California never sees a day too many for a home in Pennsylvania", async () => {
  at("2027-01-15T04:59:00Z"); // 8:59 pm there, and 11:59 pm at the home, on the last day
  const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone: "America/Los_Angeles" });
  const m = await addMoveout(p, { ended: "2026-12-15", left: "2026-12-15", addressOn: "2026-12-15" }), get = async () => (await p.ok("GET", `/api/moveouts/${m}`)).statement;
  const late = (s: { problems: { say: string }[] }) => s.problems.some((x) => x.say.startsWith("The deadline was 2027-01-14."));
  let s = await get(); expect([s.due.date, s.daysLeft, late(s)]).toEqual(["2027-01-14", 0, false]);
  for (const now of ["2027-01-15T05:00:00Z", "2027-01-15T07:59:00Z"]) { // 9:00 pm and 11:59 pm in California
    at(now); s = await get(); expect([s.due.date, s.daysLeft, late(s)]).toEqual(["2027-01-14", -1, true]);
    expect(countFromAll({ id: p.ws })).toMatchObject({ PA: "2027-01-15", AZ: now < "2027-01-15T07" ? "2027-01-14" : "2027-01-15" });
  }
  // The day it was sent is still the landlord's own day.
  await addCharge(p, m, { spotId: await addSpot(p, m) }); const send = (on: string) => p.post(`/api/moveouts/${m}/send`, { on, how: "first" });
  expect((await send("2027-01-15")).status).toBe(400); expect((await send("2027-01-14")).status).toBe(200);
  expect((await get()).daysLeft).toBe(0);
});

test("a landlord whose day is ahead of the home's counts from their own day", async () => {
  at("2027-01-14T20:00:00Z");
  const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone: "Asia/Tokyo" });
  expect(new Set(Object.values(countFromAll({ id: p.ws })))).toEqual(new Set(["2027-01-15"]));
});
