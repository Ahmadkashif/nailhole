import { PDFDocument } from "pdf-lib";
import { expect, test } from "vitest";
import { db } from "@/server/db";
import { openShare } from "@/server/share";
import { Browser, type Person, signUp } from "./helpers";
import { moveout, sent } from "./made";

const tokenIn = (url: string) => url.split("/s/")[1];
const charges = new Map<string, string>();
async function shared() {
  const p = await signUp();
  const { m, c } = await sent(p, { home: "12 Example Street" });
  const ask = (what: string, extra = {}) => p.ok("POST", "/api/shares", { kind: "moveout", id: m, do: what, ...extra });
  const token = tokenIn((await ask("make")).link.url);
  charges.set(token, c);
  return { p, m, c, ask, token };
}
const answer = (token: string, charge = charges.get(token) ?? [...charges.values()].at(-1)!, say = "agree", note = "", b = new Browser()) => b.post(`/api/shared/${token}`, { charge, say, note });
const title = (token: string) => openShare<{ home: string }>(token, "moveout", "10.9.9.9").row.home;

test("the tenant sees one statement by link and answers each charge", async () => {
  const { p, m, c, token } = await shared();
  const other = await sent(p, { home: "Private" }), b = new Browser();
  expect(token).toMatch(/^[\w-]{22}$/);
  expect(title(token)).toBe("12 Example Street");
  expect((await answer(token, other.c)).status).toBe(409);
  expect(await (await answer(token, c, "dispute")).json()).toMatchObject({ error: "Say why you disagree." });
  expect((await answer(token, c, "dispute", "It was there when I moved in.")).status).toBe(200);
  const { moveout: row, spots } = await p.ok("GET", `/api/moveouts/${m}`);
  expect(JSON.parse(row.answers)).toEqual({ [c]: { say: "dispute", note: "It was there when I moved in." } });
  expect(db().prepare("select user_name from audit where workspace_id = ? and action = 'tenant.disputed'").get(p.ws)).toEqual({ user_name: "Jordan Sample (by link)" });
  expect((await answer(token, c)).status).toBe(200);
  // Only the photos behind the charges that were sent.
  expect((await b.get(`/api/shared/${token}/photos/${spots[0].before_file}`)).headers.get("content-type")).toBe("image/jpeg");
  const theirs = (await p.ok("GET", `/api/moveouts/${other.m}`)).spots[0].before_file;
  expect((await b.get(`/api/shared/${token}/photos/${theirs}`)).status).toBe(404);
  const pdf = await PDFDocument.load(await (await b.get(`/api/shared/${token}/statement`)).arrayBuffer(), { updateMetadata: false });
  // Its properties name the landlord's document and the PDF library, not us.
  expect([pdf.getTitle(), pdf.getCreator(), pdf.getProducer()].join(" ")).toMatch(/^Security deposit statement, 12 Example Street pdf-lib/); expect([pdf.getTitle(), pdf.getCreator(), pdf.getProducer(), pdf.getAuthor()].join(" ")).not.toMatch(/nailhole/i);
  await p.ok("DELETE", `/api/moveouts/${m}/send`);
  expect([(await answer(token, c)).status, (await b.get(`/api/shared/${token}/statement`)).status, (await b.get(`/api/shared/${token}/photos/${spots[0].before_file}`)).status]).toEqual([409, 404, 404]);
});

test("a member can see the same link again, though the database can't show it", async () => {
  const { ask, token } = await shared();
  expect(tokenIn((await ask("make")).link.url)).toBe(token);
  for (const t of ["share", "audit", "outbox"]) expect(JSON.stringify(db().prepare(`select * from ${t}`).all())).not.toContain(token);
});

test("switching off, renewing and ending all kill the old address", async () => {
  const { ask, token } = await shared();
  const second = tokenIn((await ask("renew")).link.url);
  expect(second).not.toBe(token);
  expect([(await answer(token)).status, (await answer(second)).status]).toEqual([404, 200]);
  expect((await ask("stop")).link).toBeNull();
  expect((await answer(second)).status).toBe(404);
  const third = tokenIn((await ask("make")).link.url);
  expect([token, second]).not.toContain(third);
  db().prepare("update share set expires_at = '2020-01-01'").run();
  expect((await answer(third)).status).toBe(404);
  expect(() => title(third)).toThrow("does not work any more");
});

test("extending keeps the address", async () => {
  const { ask, token } = await shared();
  const { link } = await ask("extend", { days: 400 });
  expect(tokenIn(link.url)).toBe(token);
  expect(new Date(link.expiresAt).getTime()).toBeGreaterThan(Date.now() + 399 * 86400_000);
});

test("a link stops when its record or workspace is deleted", async () => {
  const { p, m, token } = await shared();
  await p.ok("DELETE", `/api/moveouts/${m}/send`); await p.ok("DELETE", `/api/moveouts/${m}`);
  expect((await answer(token)).status).toBe(404);
  const other = await shared();
  await other.p.ok("POST", "/api/auth/organization/delete", { organizationId: other.p.ws });
  expect((await answer(other.token)).status).toBe(404);
});

test("nobody can make, stop or see a link to another workspace's record", async () => {
  const { m, token } = await shared();
  const b: Person = await signUp();
  for (const what of ["make", "renew", "extend", "stop"]) expect([what, (await b.post("/api/shares", { kind: "moveout", id: m, do: what })).status]).toEqual([what, 404]);
  expect((await answer(token)).status).toBe(200);
});

test("only listed tables can be shared, and a link opens only its own kind", async () => {
  const { p, token } = await shared();
  for (const kind of ["file", "user", "audit"]) expect((await p.post("/api/shares", { kind, id: "x", do: "make" })).status).toBe(400);
  expect(() => openShare(token, "file", "10.9.9.8")).toThrow("does not work any more");
});

test("after the secret changes, old links work until a member asks for the link again", async () => {
  const { ask, token } = await shared();
  process.env.AUTH_SECRET = "another secret that is long enough to use";
  try {
    expect(title(token)).toBe("12 Example Street");
    const now = tokenIn((await ask("make")).link.url);
    expect(now).not.toBe(token);
    expect(title(now)).toBe("12 Example Street");
    expect(() => title(token)).toThrow();
  } finally { delete process.env.AUTH_SECRET; }
});

test("answers are limited by link, guesses by address, and other sites can't answer", async () => {
  const { token } = await shared();
  const evil = new Browser();
  evil.origin = "https://evil.example.com";
  expect((await answer(token, undefined, "agree", "", evil)).status).toBe(403);
  const byLink: number[] = [];
  for (let i = 0; i < 31; i++) byLink.push((await answer(token)).status);
  expect([byLink[0], byLink.at(-1)]).toEqual([200, 429]);
  const one = new Browser();
  const guesses: number[] = [];
  for (let i = 0; i < 121; i++) guesses.push((await answer("A".repeat(22), undefined, "agree", "", one)).status);
  expect([guesses[0], guesses.at(-1)]).toEqual([404, 429]);
});
