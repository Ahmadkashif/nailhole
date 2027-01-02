import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { expect, test, vi } from "vitest";
import { product } from "@config";
import { states } from "@/engine/data/states";
import type { StateId } from "@/engine/types";
import { whole } from "@/product/moveouts";
import { unshown } from "@/product/pictures";
import { HOW, KIND, VERDICT } from "@/product/types";
import { db } from "@/server/db";
import { getFile } from "@/server/files";
import { scoped } from "@/server/scoped";
import { Browser, join, pdf, type Person, signUp, upload } from "./helpers";
import { addCharge, addMoveout, addSpot, charge, jpg, moveout, sent, share } from "./made";

const send = (p: Person, m: string, how = "first", on = "2026-12-05") => p.post(`/api/moveouts/${m}/send`, { on, how, sure: true });
const pages = async (p: Person, m: string) => { const r = await p.get(`/api/moveouts/${m}/statement`); expect(r.headers.get("content-type")).toBe("application/pdf"); return (await PDFDocument.load(await r.arrayBuffer())).getPageCount(); };

test.each(Object.keys(states) as StateId[])("%s: from photos to a sent statement", async (state) => {
  const p = await signUp(), m = await addMoveout(p, { state }), s = await addSpot(p, m);
  const c = await addCharge(p, m, { spotId: s }, state !== "MD");
  if (state === "MD") { await p.ok("POST", `/api/charges/${c}/receipt`, upload("r.pdf", pdf)); await p.ok("PUT", `/api/charges/${c}`, { approved: true }); }
  expect(await pages(p, m)).toBeGreaterThan(0);
  expect((await send(p, m)).status).toBe(200);
  const w = await p.ok("GET", `/api/moveouts/${m}`);
  expect(w.statement.keptCents).toBe(8500);
  expect(w.statement.refundCents).toBe(150_000 + w.statement.interestCents - 8500);
  expect(await pages(p, m)).toBeGreaterThan(0);
});

test.each(Object.keys(KIND))("a %s charge can be added, approved and sent", async (kind) => {
  const p = await signUp(), m = await addMoveout(p), s = await addSpot(p, m);
  await addCharge(p, m, { kind, spotId: s });
  expect((await send(p, m)).status).toBe(200);
  expect(await pages(p, m)).toBeGreaterThan(0);
});
test.each(Object.keys(VERDICT))("%s as the decision on a mark", async (verdict) => {
  const p = await signUp(), m = await addMoveout(p), s = await addSpot(p, m), c = await addCharge(p, m, { spotId: s, verdict }, false);
  const ok = await p.call("PUT", `/api/charges/${c}`, { approved: true });
  expect(ok.status).toBe(verdict === "unsure" ? 409 : 200);
  expect((await p.ok("GET", `/api/moveouts/${m}`)).statement.lines[0].cents).toBe(verdict === "damage" || verdict === "unsure" ? 8500 : 0);
});
test.each(Object.keys(HOW))("sent by %s", async (how) => { const p = await signUp(), m = await addMoveout(p); expect((await send(p, m, how)).status).toBe(200); expect(await pages(p, m)).toBe(1); });
test("repair and replace", async () => {
  const p = await signUp(), m = await addMoveout(p), s = await addSpot(p, m);
  await addCharge(p, m, { spotId: s, work: "replace", costCents: 60_000, lifeMonths: 60, ageMonths: 45 });
  expect((await p.ok("GET", `/api/moveouts/${m}`)).statement.keptCents).toBe(15_000);
});
test.each(product.uploads.types)("a receipt as %s", async (type) => {
  const p = await signUp(), m = await addMoveout(p), c = await addCharge(p, m, { kind: "other" }), png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const { charge: row } = await p.ok("POST", `/api/charges/${c}/receipt`, upload("r", type.endsWith("pdf") ? pdf : type.endsWith("png") ? png : jpg()));
  expect((await p.get(`/api/photos/${row.receipt_file}`)).headers.get("content-type")).toBe(type);
});

test("a sent statement is locked and keeps its numbers, and can be reopened", async () => {
  const p = await signUp(), { m, s, c } = await sent(p);
  for (const [method, url, body] of [["PATCH", `/api/moveouts/${m}`, moveout()], ["POST", `/api/moveouts/${m}/charges`, charge()], ["PATCH", `/api/charges/${c}`, charge()], ["DELETE", `/api/charges/${c}`, undefined], ["DELETE", `/api/spots/${s}`, undefined], ["PATCH", `/api/spots/${s}`, { name: "x" }], ["POST", `/api/moveouts/${m}/send`, { on: "2026-12-05", how: "first", sure: true }]] as const)
    expect([url, (await p.call(method, url, body)).status]).toEqual([url, 409]);
  await p.ok("DELETE", `/api/moveouts/${m}/send`);
  await p.ok("PATCH", `/api/charges/${c}`, charge({ spotId: s, costCents: 5000 }));
  expect((await send(p, m)).status).toBe(409); // the change needs a fresh approval
  await p.ok("PUT", `/api/charges/${c}`, { approved: true });
  expect((await send(p, m)).status).toBe(200);
  expect((db().prepare("select count(*) n from audit where workspace_id = ? and action = 'statement.reopened'").get(p.ws) as { n: number }).n).toBe(1);
});

test("a new photo takes back the approval that leaned on the old one", async () => {
  const p = await signUp(), m = await addMoveout(p), s = await addSpot(p, m), c = await addCharge(p, m, { spotId: s });
  await p.ok("PATCH", `/api/spots/${s}`, { marks: [{ x: 0.1, y: 0.1, w: 0.1, h: 0.1 }] });
  const f = upload("b.jpg", jpg("desk-out")); f.set("side", "after");
  expect((await p.ok("POST", `/api/spots/${s}/photo`, f)).spot.marks).toBeNull();
  expect((await p.ok("GET", `/api/moveouts/${m}`)).charges.find((x: { id: string }) => x.id === c).approved_at).toBeNull();
  expect((db().prepare("select count(*) n from file where workspace_id = ?").get(p.ws) as { n: number }).n).toBe(2);
});

test("what is refused, in words", async () => {
  const p = await signUp(), m = await addMoveout(p), other = await addMoveout(p), s = await addSpot(p, other);
  const say = async (r: Response) => [r.status, (await r.json()).error];
  expect(await say(await p.post("/api/moveouts", moveout({ state: "CA" })))).toEqual([400, "state: Choose one of the states we cover"]);
  expect(await say(await p.post("/api/moveouts", moveout({ ended: "2026-02-30" })))).toEqual([400, "ended: That day doesn't exist"]);
  expect(await say(await p.post("/api/moveouts", moveout({ paidOn: "2026-12-30" })))).toEqual([400, "paidOn: The deposit can't be paid after the tenant left"]);
  expect((await p.post(`/api/moveouts/${m}/charges`, charge({ spotId: s }))).status).toBe(400);
  expect((await p.post(`/api/moveouts/${m}/charges`, charge({ costCents: -1 }))).status).toBe(400);
  const f = upload("a.txt", "not a picture"); f.set("side", "after");
  expect((await p.post(`/api/spots/${s}/photo`, f)).status).toBe(415);
  const g = upload("a.jpg", jpg()); g.set("side", "middle");
  expect((await p.post(`/api/spots/${s}/photo`, g)).status).toBe(400);
  expect(await say(await send(p, m, "first", "2099-01-01"))).toEqual([400, "The day you sent it can't be in the future."]);
  expect(await say(await send(p, m, "first", "2026-11-01"))).toEqual([400, "The day you sent it can't be before the tenant left."]);
});

test("deleting a move-out deletes its photos", async () => {
  const p = await signUp(), { m } = await sent(p);
  await p.ok("DELETE", `/api/moveouts/${m}/send`);
  await p.ok("DELETE", `/api/moveouts/${m}`);
  for (const t of ["moveout", "spot", "charge", "file"]) expect([t, (db().prepare(`select count(*) n from ${t} where workspace_id = ?`).get(p.ws) as { n: number }).n]).toEqual([t, 0]);
});

test("a sent move-out can't be deleted, by an owner or a member, and nothing of it is lost", async () => {
  const o = await signUp(), member = await join(o), { m } = await sent(o), token = await share(o, m), say = async (r: Response) => [r.status, (await r.json()).error];
  const count = () => ["moveout", "spot", "charge", "file"].map((t) => (db().prepare(`select count(*) n from ${t} where workspace_id = ?`).get(o.ws) as { n: number }).n), before = count();
  for (const p of [member, o]) expect(await say(await p.call("DELETE", `/api/moveouts/${m}`))).toEqual([409, "This statement has gone out, so the move-out can't be deleted. Reopen it first."]);
  expect(count()).toEqual(before);
  expect(await pages(o, m)).toBeGreaterThan(0);
  expect((await new Browser().get(`/api/shared/${token}/statement`)).status).toBe(200);
});

test("who can delete what: never sent, sent, and reopened", async () => {
  const try3 = async (p: Person, i: { m: string; s: string; c: string }) => { const out: number[] = []; for (const url of [`charges/${i.c}`, `spots/${i.s}`, `moveouts/${i.m}`]) out.push((await p.call("DELETE", `/api/${url}`)).status); return out; };
  const never = async (p: Person) => { const m = await addMoveout(p), s = await addSpot(p, m); return { m, s, c: await addCharge(p, m, { spotId: s }) }; };
  const o = await signUp(), member = await join(o);
  expect(await try3(member, await never(o))).toEqual([200, 200, 200]);
  expect(await try3(o, await never(o))).toEqual([200, 200, 200]);
  const i = await sent(o);
  expect(await try3(member, i)).toEqual([409, 409, 409]);
  expect(await try3(o, i)).toEqual([409, 409, 409]);
  await member.ok("DELETE", `/api/moveouts/${i.m}/send`);
  expect(await try3(member, i)).toEqual([403, 403, 403]);
  expect((await (await member.call("DELETE", `/api/charges/${i.c}`)).json()).error).toBe(`This charge was in a statement that was sent. Only an owner can delete it. Ask ${o.email.split("@")[0]}.`);
  // Corrections still work, and what a member adds after the reopening is theirs to delete.
  await new Promise((r) => setTimeout(r, 5));
  await member.ok("PATCH", `/api/charges/${i.c}`, charge({ spotId: i.s, costCents: 5000 }));
  const s = await addSpot(member, i.m), c = await addCharge(member, i.m, { spotId: s });
  expect([(await member.call("DELETE", `/api/charges/${c}`)).status, (await member.call("DELETE", `/api/spots/${s}`)).status]).toEqual([200, 200]);
  // Sent a second time with a new charge: that one was sent too.
  const later = await addCharge(member, i.m, { kind: "other" }); await member.ok("PUT", `/api/charges/${i.c}`, { approved: true });
  expect((await send(member, i.m)).status).toBe(200);
  await member.ok("DELETE", `/api/moveouts/${i.m}/send`);
  expect((await member.call("DELETE", `/api/charges/${later}`)).status).toBe(403);
  expect(await try3(o, i)).toEqual([200, 200, 200]);
});

test("statements sent or reopened before this rule are protected too", async () => {
  const o = await signUp(), member = await join(o), now = await sent(o), back = await sent(o, { home: "A" }), bare = await sent(o, { home: "B" }), never = await addMoveout(o, { home: "C" }), twin = await addMoveout(o, { home: "A" });
  for (const i of [back, bare]) await o.ok("DELETE", `/api/moveouts/${i.m}/send`);
  await o.ok("DELETE", `/api/charges/${bare.c}`);
  // The table as it was, then the change to it.
  db().exec("drop trigger moveout_sent"); db().exec("alter table moveout drop column last_sent_at"); db().exec(readFileSync("migrations/0101_sent_before.sql", "utf8"));
  const at = (id: string) => (db().prepare("select last_sent_at v from moveout where id = ?").get(id) as { v: string | null }).v;
  expect([now.m, back.m, bare.m, never, twin].map((m) => !!at(m))).toEqual([true, true, true, false, false]);
  expect((await member.call("DELETE", `/api/charges/${back.c}`)).status).toBe(403);
  expect((await member.call("DELETE", `/api/moveouts/${bare.m}`)).status).toBe(403);
  expect((await member.call("DELETE", `/api/moveouts/${never}`)).status).toBe(200);
});

test("the sample fills every state of the job", async () => {
  const b = new Browser(); await b.ok("POST", "/api/sample");
  const { moveouts } = await b.ok("GET", "/api/moveouts");
  expect(moveouts).toHaveLength(5);
  const all = await Promise.all(moveouts.map((m: { id: string }) => b.ok("GET", `/api/moveouts/${m.id}`)));
  expect(all.filter((w) => w.moveout.sent_on)).toHaveLength(2);
  expect(all.filter((w) => !w.moveout.sent_on && w.statement.ready).map((w) => w.moveout.state).sort()).toEqual(["MN", "MT"]);
  expect(all.find((w) => w.moveout.state === "MT").statement.daysLeft).toBe(6);
  for (const m of moveouts) expect((await b.get(`/api/moveouts/${m.id}/statement`)).status).toBe(200);
});

test("small photos are in the statement too", async () => {
  // Node keeps small files side by side in one block of memory, and the PDF library reads a JPEG from the start of its block.
  // It then finds no photo there, or the size of another photo. So each one must be given a block of its own.
  const small = Buffer.from("/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAoADwDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AIwAAAAAAAAAAAAAAAAAAAAAAAH/2Q==", "base64");
  const p = await signUp(), m = await addMoveout(p), s = await addSpot(p, m, false);
  for (const side of ["before", "after"]) { const f = upload(`${side}.jpg`, small); f.set("side", side); await p.ok("POST", `/api/spots/${s}/photo`, f); }
  await addCharge(p, m, { spotId: s });
  const embed = vi.spyOn(PDFDocument.prototype, "embedJpg");
  const pdf = await PDFDocument.load(await (await p.get(`/api/moveouts/${m}/statement`)).arrayBuffer());
  const blocks = embed.mock.calls.map(([x]) => (x as Uint8Array).buffer.byteLength); embed.mockRestore();
  expect(blocks).toEqual([small.length, small.length]);
  const pictures = pdf.context.enumerateIndirectObjects().map(([, o]) => o).filter((o) => o instanceof PDFRawStream && o.dict.get(PDFName.of("Subtype")) === PDFName.of("Image")) as PDFRawStream[];
  expect(pictures.map((x) => Buffer.from(x.contents).equals(small))).toEqual([true, true]);
});

/** The words in a statement. The built-in letters are written as hex. */
async function words(p: Person, m: string) {
  const pdf = await PDFDocument.load(await (await p.get(`/api/moveouts/${m}/statement`)).arrayBuffer());
  return pdf.context.enumerateIndirectObjects().map(([, o]) => { try { return [...inflateSync((o as PDFRawStream).contents).toString("latin1").matchAll(/<([0-9A-Fa-f]+)> Tj/g)].map((x) => Buffer.from(x[1]!, "hex").toString("latin1")).join(" "); } catch { return ""; } }).join(" ");
}
test.each(["gone", "damaged", "cut short"])("a saved photo that is %s is named in the statement, never called missing", async (how) => {
  const p = await signUp(), m = await addMoveout(p), s = await addSpot(p, m, false);
  for (const [side, name] of [["before", "hall in.jpg"], ["after", "hall out.jpg"]] as const) { const f = upload(name, jpg(side === "before" ? "corner-in" : "corner-out")); f.set("side", side); await p.ok("POST", `/api/spots/${s}/photo`, f); }
  await addCharge(p, m, { spotId: s });
  const lost = async () => (await unshown({ id: p.ws }, whole({ id: p.ws, data: scoped(p.ws) }, m))).map((x) => [x.side, x.file]), hurt = (id: string) => { const f = getFile(p.ws, id); if (how === "gone") rmSync(f.path); else writeFileSync(f.path, how === "damaged" ? Buffer.alloc(f.bytes, 7) : jpg().subarray(0, 5000)); };
  expect(await lost()).toEqual([]);
  expect(await words(p, m)).not.toContain("could not be shown");
  const row = scoped(p.ws).get<{ before_file: string; after_file: string }>("spot", s);
  hurt(row.before_file);
  expect(await lost()).toEqual([["move-in", "hall in.jpg"]]);
  let said = await words(p, m);
  expect(said).toContain("This photo could not be shown: hall in.jpg"); expect(said).not.toMatch(/No move-(in|out) photo/);
  // Both: the statement still speaks of them.
  hurt(row.after_file); said = await words(p, m);
  expect(said).toContain("This photo could not be shown: hall in.jpg"); expect(said).toContain("This photo could not be shown: hall out.jpg");
  // The landlord can still send it, and the locked copy says the same.
  expect((await send(p, m)).status).toBe(200); expect(await words(p, m)).toContain("hall out.jpg");
});
test("a photo that was never added is still called that", async () => {
  const p = await signUp(), m = await addMoveout(p), s = await addSpot(p, m, false), f = upload("out.jpg", jpg());
  f.set("side", "after"); await p.ok("POST", `/api/spots/${s}/photo`, f); await addCharge(p, m, { spotId: s });
  const said = await words(p, m); expect(said).toContain("No move-in photo"); expect(said).not.toContain("could not be shown");
});
