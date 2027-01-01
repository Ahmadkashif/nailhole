// Which saved photos can go in the PDF. The statement and the warning before it is sent both ask here, so they always agree.
import { statSync } from "node:fs";
import { PDFDocument, type PDFImage } from "pdf-lib";
import { db } from "../server/db.ts";
import { getFile } from "../server/files.ts";
import { photo, type Whole } from "./moveouts.ts";

/** The photo, ready for the PDF, or its file name when the file is gone or damaged. */
export async function picture(pdf: PDFDocument, ws: { id: string }, id: string): Promise<PDFImage | { file: string }> {
  try {
    const f = photo(ws, id);
    if (f.data.length !== f.bytes) throw new Error("Part of the file is missing.");
    // A copy, because Node keeps small files in shared memory, and embedJpg reads that memory from its start.
    const own = new Uint8Array(f.data);
    return f.type === "image/png" ? await pdf.embedPng(own) : await pdf.embedJpg(own);
  } catch {
    try { return { file: getFile(ws.id, id).name }; } catch { return { file: "" }; }
  }
}
export const cannotShow = (file: string) => `This photo could not be shown${file ? `: ${file}` : ""}`;

/** Whether the photo can go in the PDF. Opening a big PNG takes a third of a second, so the answer is kept until the file changes. */
export async function check(ws: { id: string }, id: string): Promise<{ ok: boolean; file: string }> {
  let name = "", seen = "", old: string | null = null;
  try { const f = getFile(ws.id, id); name = f.name; old = (f as { pdf_check?: string | null }).pdf_check ?? null; const s = statSync(f.path); seen = `${s.size} ${s.mtimeMs}`; } catch { return { ok: false, file: name }; }
  if (old?.slice(2) === seen) return { ok: old[0] === "1", file: name };
  const ok = !("file" in (await picture(await PDFDocument.create(), ws, id)));
  db().prepare("update file set pdf_check = ? where id = ? and workspace_id = ?").run(`${Number(ok)} ${seen}`, id, ws.id);
  return { ok, file: name };
}

export type Unshown = { charge: string; what: string; spot: string; side: "move-in" | "move-out"; file: string };
/** Photos behind a charge that the statement can't show. */
export async function unshown(ws: { id: string }, w: Whole): Promise<Unshown[]> {
  const out: Unshown[] = [];
  for (const c of w.charges) {
    const s = w.spots.find((x) => x.id === c.spot_id);
    for (const [side, id] of [["move-in", s?.before_file], ["move-out", s?.after_file]] as const) {
      if (!s || !id) continue;
      const { ok, file } = await check(ws, id);
      if (!ok) out.push({ charge: c.id, what: c.what, spot: s.id, side, file });
    }
  }
  return out;
}
