// Everything a member can do with a move-out. Routes and the sample both go through here.
import { addDays } from "../engine/dates.ts";
import { states } from "../engine/data/states.ts";
import { dateKey, statement, type Statement } from "../engine/statement.ts";
import type { Charge, Spot, Tenancy } from "../engine/types.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile, fileInUse, listFiles, readFile, saveFile } from "../server/files.ts";
import { assertRoom } from "../server/plans.ts";
import type { Scoped } from "../server/scoped.ts";
import { dayOf, today } from "../server/zone.ts";
import { assertCanDelete, type Finished } from "./finished.ts";
import { countFrom } from "./state-day.ts";
import type { ChargeRow, How, Mark, MoveoutRow, NewCharge, NewMoveout, Sent, SpotRow, VersionRow } from "./types.ts";

export type Place = { id: string; name: string; userId: string | null; userName: string; role: "owner" | "member"; data: Scoped; record: (action: string, subject?: string | null, before?: unknown, after?: unknown) => void };

export const tenancyOf = (m: MoveoutRow): Tenancy => ({ state: m.state, ended: m.ended, left: m.left_on, address: m.address_on, asked: m.asked_on, depositCents: m.deposit_cents, paid: m.paid_on, rates: m.rates ? (JSON.parse(m.rates) as Record<string, number>) : null, interestCents: m.interest_cents, sure: m.dates_ok, hasAddress: !!m.mail_to });
/** What the files of a spot say: whether both photos are the same picture, and the day the move-out photo came in. */
type Facts = Map<string, { samePhoto: boolean; photoOn: string | null }>;
function facts(ws: Pick<Place, "id">, spots: SpotRow[]): Facts {
  const files = new Map(listFiles(ws.id).map((f) => [f.id, f]));
  return new Map(spots.map((s) => { const a = files.get(s.before_file ?? ""), b = files.get(s.after_file ?? ""); return [s.id, { samePhoto: !!a && !!b && a.sha256 === b.sha256, photoOn: b ? dayOf(ws, b.created_at) : null }]; }));
}
export const chargeOf = (c: ChargeRow, s?: SpotRow, f?: Facts): Charge => ({
  id: c.id, kind: c.kind, where: c.room, what: c.what, verdict: c.kind === "damage" ? c.verdict : null, costCents: c.cost_cents, work: c.kind === "damage" ? c.work : "repair", lifeMonths: c.life_months, ageMonths: c.age_months,
  setCents: c.set_cents, reason: c.reason, before: Number(!!s?.before_file), after: Number(!!s?.after_file), receipts: Number(!!c.receipt_file), noticeGiven: !!c.notice_given, beyond: !!c.beyond, spot: c.spot_id, ...f?.get(c.spot_id ?? ""), approved: !!c.approved_at,
});
export const marksOf = (s: SpotRow) => (s.marks ? (JSON.parse(s.marks) as Mark[]) : null);
export const fitOf = (s: SpotRow) => (s.fit ? (JSON.parse(s.fit) as number[]) : null);
export const sentOf = (m: Pick<MoveoutRow, "sent">) => (m.sent ? (JSON.parse(m.sent) as Sent) : null);

const NAME = "That move-out";
export const getMoveout = (ws: Pick<Place, "data">, id: string) => ws.data.get<MoveoutRow>("moveout", id, NAME);
function open(ws: Place, id: string): MoveoutRow {
  const m = getMoveout(ws, id);
  if (m.sent_on) throw new Oops(409, "This statement has gone out, so it is locked. Reopen it to make a correction.", "sent");
  return m;
}

/** Whether this was in a statement that went out. While it is out nothing can be added, so anything older than the last sending was in it. */
export const wasSent = (m: MoveoutRow, made = m.created_at) => !!m.last_sent_at && made <= m.last_sent_at;
/** The mark that says who can delete it: see finished.ts. */
export const mark = (m: MoveoutRow, made?: string): Finished => ({ finished_at: wasSent(m, made) ? m.last_sent_at : null });

export type Whole = { moveout: MoveoutRow; spots: SpotRow[]; charges: ChargeRow[]; statement: Statement };
export function whole(ws: Pick<Place, "id" | "data">, id: string): Whole {
  const moveout = getMoveout(ws, id), where = { moveout_id: id };
  const spots = ws.data.list<SpotRow>("spot", { where }), charges = ws.data.list<ChargeRow>("charge", { where });
  return { moveout, spots, charges, statement: sentOf(moveout)?.statement ?? work(ws, moveout, spots, charges, today(ws), countFrom(ws, moveout.state)) };
}
const seen = (s: SpotRow): Spot => { const k = marksOf(s); return { id: s.id, name: `${s.room}: ${s.name}`, open: k ? k.filter((x) => !x.said).length : null, charged: !!k?.some((x) => x.said === "charged") }; };
const work = (ws: Pick<Place, "id">, m: MoveoutRow, spots: SpotRow[], charges: ChargeRow[], on: string, now = on) => { const f = facts(ws, spots); return statement(tenancyOf(m), charges.map((c) => chargeOf(c, spots.find((s) => s.id === c.spot_id), f)), on, now, spots.map(seen)); };

const columns = (g: NewMoveout) => ({ home: g.home, tenant: g.tenant, mail_to: g.mailTo, state: g.state, ended: g.ended, left_on: g.left, address_on: g.addressOn, asked_on: states[g.state].needs === "asked" ? g.askedOn : null, deposit_cents: g.depositCents, paid_on: g.paidOn, rates: g.state === "MD" && g.rates && Object.keys(g.rates).length ? JSON.stringify(g.rates) : null, interest_cents: ["IA", "MD", "PA"].includes(g.state) ? g.interestCents : null,
  dates_ok: g.datesRight ? dateKey({ ended: g.ended, left: g.left, address: g.addressOn, asked: states[g.state].needs === "asked" ? g.askedOn : null }) : null });
export function addMoveout(ws: Place, given: NewMoveout): MoveoutRow {
  assertRoom(ws.id, "move-outs");
  const m = ws.data.insert<MoveoutRow>("moveout", columns(given));
  ws.record("moveout.added", m.home, undefined, given);
  return m;
}
export function changeMoveout(ws: Place, id: string, given: NewMoveout): MoveoutRow {
  const old = open(ws, id), m = ws.data.update<MoveoutRow>("moveout", id, columns(given));
  ws.record("moveout.changed", m.home, tenancyOf(old), tenancyOf(m));
  return m;
}
/** Deletes a file that no record holds any more. A photo in a statement that was sent stays with that statement. */
const drop = (ws: Place, id: string | null) => { if (id && !fileInUse(ws.id, id)) try { deleteFile(ws.id, id); } catch { /* already gone */ } };
const filesOf = (s: Sent | null) => Object.values(s?.photos ?? {}).flatMap((p) => Object.values(p));
export function removeMoveout(ws: Place, id: string) {
  const { moveout, spots, charges } = whole(ws, id);
  if (moveout.sent_on) throw new Oops(409, "This statement has gone out, so the move-out can't be deleted. Reopen it first.", "sent");
  assertCanDelete(ws, mark(moveout), "The statement for this move-out was sent once.");
  const copies = versionsOf(ws, id).flatMap((v) => filesOf(sentOf(v)));
  ws.data.remove("moveout", id);
  for (const f of [...copies, ...spots.flatMap((s) => [s.before_file, s.after_file]), ...charges.map((c) => c.receipt_file)]) drop(ws, f);
  ws.record("moveout.deleted", moveout.home);
}

export const PHOTOS = ["image/jpeg", "image/png"];
export type Side = "before" | "after";
const isSide = (s: unknown): s is Side => s === "before" || s === "after";
export function sideOf(s: unknown): Side { if (!isSide(s)) throw new Oops(400, "Say if this is the move-in or the move-out photo."); return s; }
export function addSpot(ws: Place, moveoutId: string, room: string, name: string): SpotRow {
  const m = open(ws, moveoutId);
  if (!room.trim() || !name.trim()) throw new Oops(400, "Give the room and the spot, such as Living room, wall by the window.");
  if (ws.data.list("spot", { where: { moveout_id: m.id } }).length >= 200) throw new Oops(409, "A move-out can hold 200 spots.");
  const s = ws.data.insert<SpotRow>("spot", { moveout_id: m.id, room: room.trim().slice(0, 80), name: name.trim().slice(0, 120) });
  ws.record("spot.added", `${m.home}: ${s.room}, ${s.name}`);
  return s;
}
const spotOf = (ws: Place, id: string) => { const s = ws.data.get<SpotRow>("spot", id, "That spot"); return { s, m: open(ws, s.moveout_id) }; };
export async function setPhoto(ws: Place, id: string, side: Side, file: File | { name: string; bytes: Uint8Array }): Promise<SpotRow> {
  const { s } = spotOf(ws, id), saved = await saveFile(ws.id, ws.userId, file, PHOTOS), now = spotOf(ws, id);
  // A new photo means the old marks no longer fit, and approved charges that lean on it need another look.
  const next = ws.data.update<SpotRow>("spot", id, { [`${side}_file`]: saved.id, marks: null, fit: null });
  unapprove(ws, now.m.id, id);
  drop(ws, now.s[`${side}_file`]);
  ws.record(`photo.${side}`, `${now.m.home}: ${s.room}, ${s.name}`);
  return next;
}
export function changeSpot(ws: Place, id: string, change: { room?: string; name?: string; marks?: Mark[] | null; fit?: number[] | null }): SpotRow {
  const { s, m } = spotOf(ws, id), next = ws.data.update<SpotRow>("spot", id, change);
  if (change.room || change.name) ws.record("spot.changed", `${m.home}: ${next.room}, ${next.name}`, { room: s.room, name: s.name }, { room: next.room, name: next.name });
  return next;
}
export function removeSpot(ws: Place, id: string) {
  const { s, m } = spotOf(ws, id);
  assertCanDelete(ws, mark(m, s.created_at), "This spot was there when the statement was sent.");
  unapprove(ws, m.id, id);
  ws.data.remove("spot", id); drop(ws, s.before_file); drop(ws, s.after_file);
  ws.record("spot.deleted", `${m.home}: ${s.room}, ${s.name}`);
}
function unapprove(ws: Place, moveoutId: string, spotId: string) {
  for (const c of ws.data.list<ChargeRow>("charge", { where: { moveout_id: moveoutId, spot_id: spotId } })) if (c.approved_at) ws.data.update("charge", c.id, { approved_at: null, approved_by: null });
}

function fields(ws: Place, moveoutId: string, g: NewCharge) {
  if (g.spotId && ws.data.get<SpotRow>("spot", g.spotId, "That spot").moveout_id !== moveoutId) throw new Oops(400, "That spot belongs to another move-out.");
  const damage = g.kind === "damage", replace = damage && g.work === "replace";
  // Any change needs a fresh approval: the person approves what they last read.
  return { kind: g.kind, spot_id: g.spotId, room: g.room, what: g.what, verdict: damage ? g.verdict : null, cost_cents: g.costCents, work: replace ? "replace" : "repair", life_months: replace ? g.lifeMonths : null, age_months: replace ? g.ageMonths : null, set_cents: g.setCents, reason: g.reason, notice_given: g.kind === "cleaning" && g.noticeGiven, beyond: (g.kind === "cleaning" || g.kind === "other") && g.beyond, approved_by: null, approved_at: null };
}
export function addCharge(ws: Place, moveoutId: string, given: NewCharge): ChargeRow {
  const m = open(ws, moveoutId);
  if (ws.data.list("charge", { where: { moveout_id: m.id } }).length >= 200) throw new Oops(409, "A move-out can hold 200 charges.");
  const c = ws.data.insert<ChargeRow>("charge", { ...fields(ws, m.id, given), moveout_id: m.id });
  ws.record("charge.added", `${m.home}: ${c.what}`, undefined, given);
  return c;
}
const chargeRow = (ws: Place, id: string) => { const c = ws.data.get<ChargeRow>("charge", id, "That charge"); return { c, m: open(ws, c.moveout_id) }; };
export function changeCharge(ws: Place, id: string, given: NewCharge): ChargeRow {
  const { c, m } = chargeRow(ws, id), next = ws.data.update<ChargeRow>("charge", id, fields(ws, m.id, given));
  ws.record("charge.changed", `${m.home}: ${next.what}`, { what: c.what, verdict: c.verdict, cost: c.cost_cents, set: c.set_cents }, { what: next.what, verdict: next.verdict, cost: next.cost_cents, set: next.set_cents });
  return next;
}
export function approve(ws: Place, id: string, yes: boolean): ChargeRow {
  const { c, m } = chargeRow(ws, id);
  if (yes) {
    const s = c.spot_id ? ws.data.find<SpotRow>("spot", c.spot_id) : undefined;
    const stop = statement(tenancyOf(m), [{ ...chargeOf(c, s), approved: true }], today(ws)).problems.find((p) => p.stops && p.charge);
    if (stop) throw new Oops(409, stop.say, "not_ready");
  }
  const next = ws.data.update<ChargeRow>("charge", id, yes ? { approved_by: ws.userName, approved_at: new Date().toISOString() } : { approved_by: null, approved_at: null });
  ws.record(yes ? "charge.approved" : "charge.unapproved", `${m.home}: ${c.what}`);
  return next;
}
export function removeCharge(ws: Place, id: string) { const { c, m } = chargeRow(ws, id); assertCanDelete(ws, mark(m, c.created_at), "This charge was in a statement that was sent."); ws.data.remove("charge", id); drop(ws, c.receipt_file); ws.record("charge.deleted", `${m.home}: ${c.what}`, { what: c.what, cost: c.cost_cents }); }
export async function setReceipt(ws: Place, id: string, file: File | { name: string; bytes: Uint8Array }): Promise<ChargeRow> {
  chargeRow(ws, id);
  const saved = await saveFile(ws.id, ws.userId, file, ["application/pdf", ...PHOTOS]), { c, m } = chargeRow(ws, id), next = ws.data.update<ChargeRow>("charge", id, { receipt_file: saved.id });
  drop(ws, c.receipt_file); ws.record("receipt.added", `${m.home}: ${c.what}`);
  return next;
}

/** Locks the statement as it stands and keeps a copy. Nothing is mailed: the landlord sends it. */
export function markSent(ws: Place, id: string, on: string, how: How, sure = false, marked = today(ws)): MoveoutRow {
  const m = open(ws, id), { spots, charges } = whole(ws, id), s = work(ws, m, spots, charges, on);
  if (on > today(ws)) throw new Oops(400, "The day you sent it can't be in the future.");
  // After a move to a zone further west, the day the tenant left can be tomorrow here. Today is then taken. Further ahead it was typed in, and the order holds.
  if (on < m.left_on && !(on === today(ws) && m.left_on <= addDays(on, 1))) throw new Oops(400, "The day you sent it can't be before the tenant left.");
  if (!s.ready) throw new Oops(409, `Not ready to send. ${s.problems.find((p) => p.stops)!.say}`, "not_ready");
  if (!sure && on <= s.due.date && today(ws) > s.due.date) throw new Oops(409, "The deadline has passed, and the day you typed is before it. If it really went out that day, tick the box. Keep the proof.", "sure");
  const sent: Sent = { ...draft(ws, { moveout: m, spots, charges, statement: s }), on, how, marked };
  const next = ws.data.update<MoveoutRow>("moveout", id, { sent_on: on, sent_how: how, sent, answers: null, answered_at: null });
  ws.record("statement.sent", m.home, undefined, { on, how, kept: s.keptCents, refund: s.refundCents });
  return next;
}
export const ruleOf = (state: MoveoutRow["state"]) => { const r = states[state]; return `${r.cite}. ${r.days} ${r.weekdays ? "weekdays" : "days"} from the day ${r.startWords}. ${r.source.url}`; };
export function draft(ws: Pick<Place, "name">, w: Whole): Omit<Sent, "on" | "how"> {
  const spot = new Map(w.spots.map((s) => [s.id, s]));
  return { tenancy: tenancyOf(w.moveout), statement: w.statement, charges: w.charges.map((c) => chargeOf(c, spot.get(c.spot_id ?? ""))), home: w.moveout.home, tenant: w.moveout.tenant, mailTo: w.moveout.mail_to, from: ws.name, rule: ruleOf(w.moveout.state),
    photos: Object.fromEntries(w.charges.map((c) => { const s = spot.get(c.spot_id ?? ""); return [c.id, { before: s?.before_file ?? null, after: s?.after_file ?? null, receipt: c.receipt_file }]; })) };
}
export function reopen(ws: Place, id: string): MoveoutRow {
  const m = getMoveout(ws, id);
  if (!m.sent_on) return m;
  const sent = sentOf(m);
  ws.data.insert("sent_version", { moveout_id: id, sent_on: m.sent_on, sent_how: m.sent_how, charges_cents: sent?.statement.lines.reduce((n, l) => n + l.cents, 0), refund_cents: sent?.statement.refundCents, sent: m.sent, answers: m.answers, answered_at: m.answered_at });
  ws.record("statement.reopened", m.home, { on: m.sent_on, how: m.sent_how, sent: sent?.statement, answers: m.answers });
  return ws.data.update<MoveoutRow>("moveout", id, { sent_on: null, sent_how: null, sent: null, answers: null, answered_at: null });
}

/** What was sent before, newest first. The statement that is out now is on the move-out itself. */
export const versionsOf = (ws: Pick<Place, "data">, id: string) => ws.data.list<VersionRow>("sent_version", { where: { moveout_id: id }, desc: true });
export const getVersion = (ws: Pick<Place, "data">, id: string) => ws.data.get<VersionRow>("sent_version", id, "That copy");
/** Deletes a kept copy with the photos and receipts that nothing else uses. The line about it stays. */
export function removeVersion(ws: Place, id: string) {
  const v = getVersion(ws, id), { home } = getMoveout(ws, v.moveout_id);
  assertCanDelete(ws, { finished_at: v.created_at }, "This is the proof of what was sent.");
  if (!v.sent) throw new Oops(409, "There is no copy to delete.");
  ws.data.update("sent_version", id, { sent: null, answers: null, answered_at: null, removed_by: ws.userName, removed_at: new Date().toISOString() });
  for (const f of new Set(filesOf(sentOf(v)))) drop(ws, f);
  ws.record("version.deleted", `${home}, sent ${v.sent_on}`);
}

/** A photo or receipt that belongs to a move-out of this workspace. */
export const photo = (ws: Pick<Place, "id">, id: string) => readFile(ws.id, id);
/** The files a tenant with a link may open: those behind the charges that were sent, and no others. */
export const shownFiles = (s: Sent) => new Set(s.statement.lines.flatMap((l) => Object.values(s.photos[l.charge.id] ?? {})).filter((x): x is string => !!x));
