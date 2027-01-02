import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { PDFDocument, PDFRawStream } from "pdf-lib";
import sharp from "sharp";
import { expect, test, vi } from "vitest";
import { versionsOf, whole } from "@/product/moveouts";
import * as pictures from "@/product/pictures";
import { db } from "@/server/db";
import { getFile, listFiles } from "@/server/files";
import { usage } from "@/server/plans";
import { scoped } from "@/server/scoped";
import { Browser, join, pdf, type Person, signUp, upload } from "./helpers";
import { addCharge, addMoveout, addSpot, charge, jpg, sent, share } from "./made";

/** Everything that is drawn in a PDF: the words, the lines and the pictures. */
const drawn = async (p: Person, url: string) => {
  const r = await p.get(url); expect([url, r.status]).toEqual([url, 200]);
  return (await PDFDocument.load(await r.arrayBuffer())).context.enumerateIndirectObjects().map(([, o]) => o).filter((o) => o instanceof PDFRawStream).map((o) => Buffer.from((o as PDFRawStream).contents).toString("base64"));
};
const old = (p: Person, m: string) => versionsOf({ data: scoped(p.ws) }, m);
const send = (p: Person, m: string, on: string) => p.ok("POST", `/api/moveouts/${m}/send`, { on, how: "certified", sure: true });
const reopen = (p: Person, m: string) => p.ok("DELETE", `/api/moveouts/${m}/send`);
const replace = async (p: Person, s: string, name: string) => { const f = upload(`${name}.jpg`, jpg(name)); f.set("side", "after"); await p.ok("POST", `/api/spots/${s}/photo`, f); };
const receipt = async (p: Person, c: string, name: string) => (await p.ok("POST", `/api/charges/${c}/receipt`, upload(name, `${pdf}\n%${name}`))).charge.receipt_file as string;
const has = (p: Person, id: string) => listFiles(p.ws).some((f) => f.id === id);

/** Sent, reopened, corrected with another photo, receipt and price, sent again and reopened again. */
async function twice() {
  const o = await signUp(), member = await join(o), m = await addMoveout(o), s = await addSpot(o, m), c = await addCharge(o, m, { spotId: s }, false);
  const first = await receipt(o, c, "first.pdf"); await o.ok("PUT", `/api/charges/${c}`, { approved: true });
  await send(o, m, "2026-12-05");
  const paper = [await drawn(o, `/api/moveouts/${m}/statement`)], photos = [(whole({ id: o.ws, data: scoped(o.ws) }, m)).spots[0]!.after_file!];
  await new Browser().ok("POST", `/api/shared/${await share(o, m)}`, { charge: c, say: "dispute", note: "It was there before." });
  await reopen(member, m);
  await replace(member, s, "desk-out"); const second = await receipt(member, c, "second.pdf");
  await member.ok("PATCH", `/api/charges/${c}`, charge({ spotId: s, costCents: 5000 })); await member.ok("PUT", `/api/charges/${c}`, { approved: true });
  await send(member, m, "2026-12-06");
  paper.push(await drawn(o, `/api/moveouts/${m}/statement`)); photos.push((whole({ id: o.ws, data: scoped(o.ws) }, m)).spots[0]!.after_file!);
  await reopen(member, m);
  await replace(member, s, "sofa-out"); await receipt(member, c, "third.pdf");
  return { o, member, m, s, c, paper, photos, receipts: [first, second] };
}

test("each sent version keeps its photos and receipts, and prints again exactly as it was sent", async () => {
  const { o, member, m, paper, photos, receipts } = await twice(), [b, a] = old(o, m);
  expect([a!.sent_on, a!.charges_cents, a!.refund_cents, b!.sent_on, b!.charges_cents, b!.refund_cents]).toEqual(["2026-12-05", 8500, 141_500, "2026-12-06", 5000, 145_000]);
  expect(Object.values(JSON.parse(a!.answers!))).toEqual([{ say: "dispute", note: "It was there before." }]); expect(b!.answers).toBeNull();
  for (const p of [o, member]) { expect(await drawn(p, `/api/versions/${a!.id}`)).toEqual(paper[0]); expect(await drawn(p, `/api/versions/${b!.id}`)).toEqual(paper[1]); }
  expect(paper[0]).not.toEqual(paper[1]);
  for (const id of [...photos, ...receipts]) { expect((await member.get(`/api/photos/${id}`)).status).toBe(200); expect((await member.call("DELETE", `/api/files/${id}`)).status).toBe(409); }
  // Kept files count: two photos before, three after, three receipts.
  expect(listFiles(o.ws)).toHaveLength(7);
  expect(usage(o.ws).find((u) => u.name === "storageMb")!.used).toBeCloseTo(listFiles(o.ws).reduce((n, f) => n + f.bytes, 0) / 1e6, 6);
});

test("only an owner can delete a kept version, and the other one stays whole", async () => {
  const { o, member, m, s, paper, photos, receipts } = await twice(), [b, a] = old(o, m), before = whole({ id: o.ws, data: scoped(o.ws) }, m).spots[0]!.before_file!;
  const no = await member.call("DELETE", `/api/versions/${a!.id}`);
  expect([no.status, (await no.json()).error]).toEqual([403, `This is the proof of what was sent. Only an owner can delete it. Ask ${o.email.split("@")[0]}.`]);
  await o.ok("DELETE", `/api/versions/${a!.id}`);
  expect([has(o, photos[0]!), has(o, receipts[0]!), has(o, photos[1]!), has(o, receipts[1]!), has(o, before)]).toEqual([false, false, true, true, true]);
  expect((await o.get(`/api/versions/${a!.id}`)).status).toBe(404); expect((await o.call("DELETE", `/api/versions/${a!.id}`)).status).toBe(409);
  expect(await drawn(o, `/api/versions/${b!.id}`)).toEqual(paper[1]);
  expect(old(o, m)[1]).toMatchObject({ sent: null, answers: null, sent_on: "2026-12-05", removed_by: o.email.split("@")[0] });
  // Deleting the spot leaves the kept photo, and deleting the move-out takes everything.
  await o.ok("DELETE", `/api/spots/${s}`); expect([has(o, photos[1]!), has(o, before)]).toEqual([true, true]);
  const paths = listFiles(o.ws).map((f) => getFile(o.ws, f.id).path);
  await o.ok("DELETE", `/api/moveouts/${m}`);
  expect(listFiles(o.ws)).toEqual([]); expect(paths.some((x) => existsSync(x))).toBe(false); expect(old(o, m)).toEqual([]);
});

test("a replaced photo goes at once when no statement was sent with it", async () => {
  const o = await signUp(), m = await addMoveout(o), s = await addSpot(o, m);
  await replace(o, s, "desk-out"); expect(listFiles(o.ws)).toHaveLength(2);
});

test("the export holds the kept versions with their photos and receipts", async () => {
  const { o, m, photos, receipts } = await twice(), zip = unzipSync(new Uint8Array(await (await o.get("/api/workspace/export")).arrayBuffer()));
  const rows = JSON.parse(strFromU8(zip["sent_version.json"]!)) as { id: string; sent: string }[];
  expect(rows.map((r) => r.id).sort()).toEqual(old(o, m).map((v) => v.id).sort());
  for (const id of [...photos, ...receipts]) { expect(rows.some((r) => r.sent.includes(id))).toBe(true); expect(Object.keys(zip).some((n) => n.startsWith(`files/${id}-`))).toBe(true); }
});

test("a statement reopened before copies were kept is listed without a copy", async () => {
  const o = await signUp(), a = await sent(o, { home: "A" }), now = await sent(o, { home: "B" }), never = await addMoveout(o, { home: "C" });
  await new Browser().ok("POST", `/api/shared/${await share(o, a.m)}`, { charge: a.c, say: "agree", note: "" });
  await reopen(o, a.m);
  // The tables as they were, then the change to them.
  db().exec("drop table sent_version; alter table file drop column pdf_check"); db().exec(readFileSync("migrations/0102_sent_versions.sql", "utf8"));
  expect(old(o, a.m)).toMatchObject([{ sent_on: "2026-12-05", sent_how: "first", charges_cents: 8500, refund_cents: 141_500, sent: null, removed_at: null }]);
  expect(JSON.parse(old(o, a.m)[0]!.answers!)).toEqual({ [a.c]: { say: "agree", note: "" } });
  expect([old(o, now.m), old(o, never)]).toEqual([[], []]);
  expect((await o.get(`/api/versions/${old(o, a.m)[0]!.id}`)).status).toBe(404);
  // One that was out during the change gets a full copy when it is reopened.
  const paper = await drawn(o, `/api/moveouts/${now.m}/statement`); await reopen(o, now.m);
  expect(await drawn(o, `/api/versions/${old(o, now.m)[0]!.id}`)).toEqual(paper);
});

test("a photo is checked when it is added, and again only when its file changes", async () => {
  const o = await signUp(), m = await addMoveout(o), s = await addSpot(o, m); await addCharge(o, m, { spotId: s });
  const ws = { id: o.ws }, look = async () => (await pictures.unshown(ws, whole({ id: o.ws, data: scoped(o.ws) }, m))).length, open = vi.spyOn(PDFDocument, "create");
  expect(await look()).toBe(0); expect(open).toHaveBeenCalledTimes(0);
  expect(await look()).toBe(0); expect(open).toHaveBeenCalledTimes(0);
  const f = getFile(o.ws, whole({ id: o.ws, data: scoped(o.ws) }, m).spots[0]!.after_file!), good = readFileSync(f.path);
  writeFileSync(f.path, good.subarray(0, 5000)); expect(await look()).toBe(1); expect(await look()).toBe(1); expect(open).toHaveBeenCalledTimes(1);
  writeFileSync(f.path, good); expect(await look()).toBe(0);
  rmSync(f.path); expect(await look()).toBe(1); open.mockRestore();
});

test("a PNG is kept as a JPEG that the PDF can take as it is, and one that is too big or broken is refused", async () => {
  const o = await signUp(), m = await addMoveout(o), s = await addSpot(o, m, false);
  const make = (width: number, height: number) => sharp({ create: { width, height, channels: 4, background: { r: 200, g: 10, b: 10, alpha: 0.5 } } }).png().toBuffer();
  const add = async (data: Uint8Array<ArrayBuffer>) => { const f = upload("hall.v2.png", data); f.set("side", "after"); return o.post(`/api/spots/${s}/photo`, f); };
  expect((await add(new Uint8Array(await make(4000, 3000)))).status).toBe(200);
  const [f] = listFiles(o.ws), size = await sharp(getFile(o.ws, f!.id).path).metadata();
  expect([f!.name, f!.type, size.format, size.width, size.height]).toEqual(["hall.v2.jpg", "image/jpeg", "jpeg", 1600, 1200]);
  const big = await add(new Uint8Array(await make(10_000, 10_000)));
  expect([big.status, (await big.json()).error]).toEqual([413, "That photo has over 50 million pixels. Make it smaller and try again."]);
  expect((await add(new Uint8Array(await make(400, 300)).slice(0, 60))).status).toBe(415);
  expect(listFiles(o.ws)).toHaveLength(1);
});
