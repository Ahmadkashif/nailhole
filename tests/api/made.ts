import { readFileSync } from "node:fs";
import { type Person, upload } from "./helpers";
export const jpg = (name = "corner-out") => readFileSync(`src/product/sample/${name}.jpg`);
export const moveout = (x: object = {}) => ({ home: "12 Example Street", tenant: "Jordan Sample", mailTo: "88 Example Road", state: "PA", ended: "2026-11-30", left: "2026-11-28", addressOn: "2026-11-28", askedOn: "2026-11-28", depositCents: 150_000, paidOn: "2025-02-01", ...x });
const WHAT: Record<string, string> = { cleaning: "Oven cleaned", rent: "Rent for 3 days", utility: "Water bill", other: "Two keys not given back" };
export const charge = (x: Record<string, unknown> = {}) => ({ kind: "damage", spotId: null, room: "Living room", what: WHAT[String(x.kind)] ?? "Hole in the wall", verdict: "damage", costCents: 8500, work: "repair", beyond: true, ...x });
export const addMoveout = async (p: Person, x: object = {}) => (await p.ok("POST", "/api/moveouts", moveout(x))).moveout.id as string;
export const addSpot = async (p: Person, m: string, photos = true) => {
  const id = (await p.ok("POST", `/api/moveouts/${m}/spots`, { room: "Living room", name: "Wall by the lamp" })).spot.id as string;
  if (photos) for (const side of ["before", "after"]) { const f = upload("a.jpg", jpg(side === "before" ? "corner-in" : "corner-out")); f.set("side", side); await p.ok("POST", `/api/spots/${id}/photo`, f); }
  return id;
};
export const addCharge = async (p: Person, m: string, x: Record<string, unknown> = {}, yes = true) => { const id = (await p.ok("POST", `/api/moveouts/${m}/charges`, charge(x))).charge.id as string; if (yes) await p.ok("PUT", `/api/charges/${id}`, { approved: true }); return id; };
/** A statement that has gone out, with one damage charge. */
export const sent = async (p: Person, x: object = {}) => { const m = await addMoveout(p, x), s = await addSpot(p, m), c = await addCharge(p, m, { spotId: s }); await p.ok("POST", `/api/moveouts/${m}/send`, { on: "2026-12-05", how: "first", sure: true }); return { m, s, c }; };
export const share = async (p: Person, id: string) => ((await p.ok("POST", "/api/shares", { kind: "moveout", id, do: "make" })).link.url as string).split("/").at(-1)!;
