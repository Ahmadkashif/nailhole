// Which saved photos can go in the PDF. The statement and the warning before it is sent both ask here, so they always agree.
import { PDFDocument, type PDFImage } from "pdf-lib";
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

export type Unshown = { charge: string; what: string; spot: string; side: "move-in" | "move-out"; file: string };
/** Photos behind a charge that the statement can't show. */
export async function unshown(ws: { id: string }, w: Whole): Promise<Unshown[]> {
  const pdf = await PDFDocument.create(), files = new Map<string, string | null>(), out: Unshown[] = [];
  for (const c of w.charges) {
    const s = w.spots.find((x) => x.id === c.spot_id);
    for (const [side, id] of [["move-in", s?.before_file], ["move-out", s?.after_file]] as const) {
      if (!s || !id) continue;
      if (!files.has(id)) { const p = await picture(pdf, ws, id); files.set(id, "file" in p ? p.file : null); }
      const file = files.get(id)!;
      if (file !== null) out.push({ charge: c.id, what: c.what, spot: s.id, side, file });
    }
  }
  return out;
}
