import { readFileSync } from "node:fs";
import { join } from "node:path";
import { addDays } from "../engine/dates.ts";
import { record } from "../server/audit.ts";
import { db } from "../server/db.ts";
import type { Scoped } from "../server/scoped.ts";
import { addCharge, addMoveout, addSpot, approve, changeSpot, markSent, type Place, setPhoto, setReceipt } from "./moveouts.ts";
import { today } from "../server/zone.ts";
import { NewCharge, NewMoveout, type Answers, type Mark } from "./types.ts";

// Rooms from ICL-NUIM (CC BY 3.0), with the damage drawn in by us. See DATA_LICENSES.md.
const picture = (name: string) => ({ name: `${name}.jpg`, bytes: new Uint8Array(readFileSync(join(/* turbopackIgnore: true */ process.cwd(), "src/product/sample", `${name}.jpg`))) });
const receipt = (say: string) => { const s = `BT /F1 12 Tf 50 120 Td (SAMPLE. ${say}) Tj ET`; return { name: "sample-receipt.pdf", bytes: new TextEncoder().encode(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 420 200]/Contents 4 0 R/Resources<</Font<</F1<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>>>endobj\n4 0 obj<</Length ${s.length}>>stream\n${s}\nendstream endobj\ntrailer<</Root 1 0 R>>\n%%EOF`) }; };

/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. Every name and address is made up. */
export async function seedSample({ id, data }: { id: string; data: Scoped }) {
  const ws: Place = { id, name: "Sample Rentals", userId: null, userName: "Sample Owner", role: "owner", data, record: (...a) => record({ workspaceId: id, userId: null, userName: "Sample Owner" }, ...a) };
  const now = today(ws), ago = (n: number) => addDays(now, -n);
  const home = (g: Partial<NewMoveout>) => addMoveout(ws, NewMoveout.parse({ home: "", tenant: "", state: "PA", depositCents: 0, ...g }));
  const spot = async (m: string, room: string, name: string, file: string, marks: Mark[] | null, before = true) => {
    const s = addSpot(ws, m, room, name);
    if (before) await setPhoto(ws, s.id, "before", picture(`${file}-in`));
    await setPhoto(ws, s.id, "after", picture(`${file}-out`));
    if (marks) changeSpot(ws, s.id, { marks });
    return s.id;
  };
  const charge = (m: string, g: Partial<NewCharge>) => addCharge(ws, m, NewCharge.parse({ kind: "damage", ...g })).id;

  // 1. In the middle: one charge approved, one waiting, one spot still to compare.
  const maple = home({ home: "12 Example Maple Street, Sampleton", tenant: "Jordan Sample", mailTo: "88 Example Road, Sampleton, PA", ended: ago(18), left: ago(17), addressOn: ago(17), depositCents: 145_000, paidOn: ago(18 + 580) }).id;
  const corner = await spot(maple, "Living room", "Wall by the lamp", "corner", [{ x: 0.638, y: 0.183, w: 0.113, h: 0.167, said: "charged" }, { x: 0.775, y: 0.533, w: 0.1, h: 0.05, said: "same" }]);
  const floor = await spot(maple, "Living room", "Floor by the window", "floor", null);
  const wall = await spot(maple, "Living room", "Wall over the chair", "sofa", null);
  const hole = charge(maple, { spotId: corner, room: "Living room", what: "Hole in the wall, about 3 inches. Patched and painted.", verdict: "damage", costCents: 8_500 });
  await setReceipt(ws, hole, receipt("Wall patch and paint, $85.00")); approve(ws, hole, true);
  charge(maple, { spotId: floor, room: "Living room", what: "Long scratch across four floor boards", verdict: "unsure", costCents: 22_000 });
  approve(ws, charge(maple, { spotId: wall, room: "Living room", what: "Three small nail holes from a picture", verdict: "wear", costCents: 0 }), true);

  // 2. Sent, and the tenant has answered.
  const birch = home({ home: "40 Example Birch Court, unit 2, Sampleton", tenant: "Riley Example", mailTo: "5 Example Lane, Sampleton, VA", state: "VA", ended: ago(40), left: ago(41), addressOn: ago(41), depositCents: 120_000, paidOn: ago(41 + 400) }).id;
  const study = await spot(birch, "Study", "Back wall", "desk", [{ x: 0.3, y: 0.33, w: 0.12, h: 0.13, said: "charged" }]);
  const patch = charge(birch, { spotId: study, room: "Study", what: "Hole in the back wall. Patched and painted.", verdict: "damage", costCents: 7_500 });
  await setReceipt(ws, patch, receipt("Wall patch, $75.00")); approve(ws, patch, true);
  const cleaned = charge(birch, { kind: "cleaning", room: "Study", what: "Carpet cleaned by a contractor", costCents: 5_400, beyond: true });
  approve(ws, cleaned, true);
  approve(ws, charge(birch, { kind: "utility", what: "Water bill to the last day", costCents: 4_120 }), true);
  markSent(ws, birch, ago(12), "certified", true, ago(12));
  const answers: Answers = { [patch]: { say: "agree", note: "" }, [cleaned]: { say: "dispute", note: "I cleaned the carpet myself the day before I left. I have photos." } };
  data.update("moveout", birch, { answers: JSON.stringify(answers), answered_at: `${ago(9)}T15:00:00.000Z` });

  // 3. Minnesota: interest, a replacement reduced by age, ready to send.
  const cedar = home({ home: "9 Example Cedar Way, Sampleton", tenant: "Casey Placeholder", mailTo: "31 Example Street, Sampleton, MN", state: "MN", ended: ago(15), left: ago(15), addressOn: ago(14), depositCents: 160_000, paidOn: ago(15 + 900) }).id;
  const carpet = await spot(cedar, "Living room", "Floor by the window", "floor", null);
  const boards = charge(cedar, { spotId: carpet, room: "Living room", what: "Floor boards scratched through. Section replaced.", verdict: "damage", costCents: 48_000, work: "replace", lifeMonths: 120, ageMonths: 78 });
  await setReceipt(ws, boards, receipt("New floor section, $480.00")); approve(ws, boards, true);
  approve(ws, charge(cedar, { kind: "rent", what: "Rent for the last 5 days", costCents: 21_500 }), true);

  // 4. Montana: nothing kept, so it is due in ten days.
  const elm = home({ home: "7 Example Elm Avenue, Sampleton", tenant: "Morgan Specimen", mailTo: "2 Example Drive, Sampleton, MT", state: "MT", ended: ago(4), left: ago(4), addressOn: ago(4), depositCents: 95_000, paidOn: ago(4 + 365) }).id;
  await spot(elm, "Living room", "Window wall", "window", [{ x: 0.125, y: 0.3, w: 0.125, h: 0.05, said: "same" }]);

  // 5. Last quarter, finished.
  const oak = home({ home: "3 Example Oak Place, Sampleton", tenant: "Avery Testcase", mailTo: "17 Example Court, Sampleton, PA", ended: ago(110), left: ago(110), addressOn: ago(110), depositCents: 110_000, paidOn: ago(110 + 700) }).id;
  approve(ws, charge(oak, { kind: "cleaning", what: "Oven and refrigerator cleaned by a contractor", costCents: 12_000, beyond: true }), true);
  markSent(ws, oak, ago(96), "first", true, ago(96));
  db().prepare("update moveout set created_at = ? where id = ?").run(`${ago(110)}T12:00:00.000Z`, oak);
}
