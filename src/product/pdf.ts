// The itemised statement as a PDF, with each charge's photos side by side.
import { PDFDocument, type PDFFont, type PDFImage, rgb, StandardFonts } from "pdf-lib";
import { states } from "../engine/data/states.ts";
import { months } from "../engine/dates.ts";
import { interest } from "../engine/statement.ts";
import { ruleOf } from "./moveouts.ts";
import { cannotShow, picture } from "./pictures.ts";
import { HOW, KIND, type Sent } from "./types.ts";
import { money, niceDate } from "./words.ts";

const ink = rgb(0.06, 0.2, 0.18), soft = rgb(0.3, 0.38, 0.37), line = rgb(0.78, 0.82, 0.81), W = 612, H = 792, M = 54;
/** The PDF's built-in letters cover Western Europe. Accents outside that are dropped, and other scripts show as "?". */
export function plain(font: PDFFont, text: string): string {
  return [...text.normalize("NFC").replace(/\s+/g, " ")].map((c) => {
    for (const t of [c, c.normalize("NFD").replace(/\p{M}/gu, "")]) { try { font.encodeText(t); if (t) return t; } catch { /* next */ } }
    return "?";
  }).join("");
}

/** How the interest was put in statements sent before it was kept with them: one rate for all months. */
const oldHow = ({ tenancy: t, on }: Pick<Sent, "tenancy"> & { on?: string }) => (t.state === "MN" ? interest(t, on ?? t.left).how : `${Math.max(1.5, (t as { ratePercent?: number | null }).ratePercent ?? 0)}% a year for ${t.paid ? months(t.paid, t.ended) : 0} months`);

export async function statementPdf(ws: { id: string }, s: Omit<Sent, "on" | "how"> & Partial<Pick<Sent, "on" | "how">>): Promise<Uint8Array<ArrayBuffer>> {
  const pdf = await PDFDocument.create(), normal = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold), r = states[s.tenancy.state], st = s.statement;
  pdf.setTitle(`Security deposit statement, ${s.home}`); pdf.setLanguage("en-US");
  let page = pdf.addPage([W, H]), y = H - M;
  const room = (h: number) => { if (y - h < M + 14) { page = pdf.addPage([W, H]); y = H - M; } };
  const wrap = (t: string, font: PDFFont, size: number, width: number) => {
    const rows: string[] = []; let row = "";
    for (let word of plain(font, t).split(" ")) {
      while (font.widthOfTextAtSize(word, size) > width) { let n = word.length; while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > width) n--; if (row) rows.push(row); rows.push(word.slice(0, n)); word = word.slice(n); row = ""; }
      const next = row ? `${row} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > width) { rows.push(row); row = word; } else row = next;
    }
    if (row) rows.push(row);
    return rows;
  };
  const text = (t: string, { size = 10.5, font = normal, c = ink, x = M, gap = 4, width = W - M - x }: { size?: number; font?: PDFFont; c?: ReturnType<typeof rgb>; x?: number; gap?: number; width?: number } = {}) => { for (const l of wrap(t, font, size, width)) { room(size * 1.4); y -= size * 1.05; page.drawText(l, { x, y, size, font, color: c }); y -= size * 0.35; } y -= gap; };
  const rule = () => { y -= 4; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.7, color: line }); y -= 10; };
  const sum = (label: string, cents: number, font = normal, size = 10.5) => { room(20); y -= size * 1.1; page.drawText(plain(font, label), { x: M, y, size, font, color: ink }); const v = money(cents); page.drawText(v, { x: W - M - font.widthOfTextAtSize(v, size), y, size, font, color: ink }); y -= 7; };

  text("Security deposit statement", { size: 21, font: bold, gap: 8 });
  text(s.on ? `Sent ${niceDate(s.on)}. ${HOW[s.how!]}.` : "Draft. Not approved or sent yet.", { font: bold, c: soft, gap: 10 });
  for (const [a, b] of [["From", s.from], ["To", [s.tenant, s.mailTo].filter(Boolean).join(", ")], ["Home", `${s.home}, ${r.name}`], ["Tenancy ended", niceDate(s.tenancy.ended)], ["Home given back", niceDate(s.tenancy.left)]] as const) { room(20); page.drawText(a, { x: M, y: y - 11, size: 10.5, font: bold, color: soft }); text(b, { x: M + 110 }); }
  rule();
  sum("Deposit held", st.depositCents);
  if (st.interestCents) { const how = st.interestHow ?? oldHow(s); sum(how.length < 50 ? `Interest, ${how}` : "Interest", st.interestCents); if (how.length >= 50) text(how, { size: 9.5, c: soft }); }
  sum("Charges below", 0 - st.lines.reduce((n, l) => n + l.cents, 0));
  y -= 2; sum(st.owedCents ? "Still owed by tenant" : "Refund to tenant", st.owedCents || st.refundCents, bold, 14);
  rule();
  text("Charges", { size: 14, font: bold, gap: 6 });
  if (!st.lines.length) text("Nothing was charged. The whole deposit is returned.");
  for (const l of st.lines) {
    const c = l.charge, p = s.photos[c.id]; room(p?.after || p?.before ? 230 : 60);
    const top = y; text(`${KIND[c.kind]}${c.where ? `, ${c.where}` : ""}`, { font: bold, gap: 1, width: 380 });
    const v = money(l.cents); page.drawText(v, { x: W - M - bold.widthOfTextAtSize(v, 11), y: top - 11, size: 11, font: bold, color: ink });
    text(c.what, { gap: 1 }); text(`Work cost ${money(c.costCents)}. ${l.how}.${c.receipts ? (s.tenancy.state === "MD" ? " Receipt or estimate enclosed." : " Receipt or quote on file.") : ""}`, { size: 9.5, c: soft });
    const wide = (W - 2 * M - 12) / 2, pics: ({ name: string; im: PDFImage } | { name: string; rows: string[] })[] = [];
    // "No photo" is only true when none was saved. One that can't be read is named, so the landlord can open the original.
    if (p?.before || p?.after) for (const [name, none, id] of [["Move-in", "No move-in photo", p.before], ["Move-out", "No move-out photo", p.after]] as const) {
      const q = id ? await picture(pdf, ws, id) : null;
      pics.push(!q ? { name: "", rows: [none] } : "file" in q ? { name, rows: wrap(cannotShow(q.file), normal, 9, wide) } : { name, im: q });
    }
    if (pics.length) {
      const sized = pics.map((q) => { if ("rows" in q) return { ...q, h: q.rows.length * 12 }; const k = Math.min(wide / q.im.width, 170 / q.im.height); return { ...q, w: q.im.width * k, h: q.im.height * k }; }), h = Math.max(...sized.map((q) => q.h));
      room(h + 24);
      const photosTop = y;
      sized.forEach((q, n): void => { const x: number = M + n * (wide + 12); if (q.name) page.drawText(q.name, { x, y: photosTop - 10, size: 9, font: bold, color: soft }); if ("rows" in q) { q.rows.forEach((t, i) => page.drawText(t, { x, y: photosTop - (q.name ? 22 : 11) - i * 12, size: 9, font: normal, color: soft })); return; } page.drawImage(q.im, { x, y: photosTop - 15 - q.h, width: q.w, height: q.h }); });
      y -= h + 24;
    }
    rule();
  }
  room(80); text("The rule", { size: 12, font: bold });
  text(s.rule ?? ruleOf(s.tenancy.state), { size: 9, c: soft });
  text("If you disagree with a charge, reply in writing and say which one and why.", { size: 9.5 });
  const pages = pdf.getPages(); pages.forEach((p, n) => p.drawText(plain(normal, `${s.on ? "" : "DRAFT. "}${s.home.slice(0, 60)}. Page ${n + 1} of ${pages.length}`), { x: M, y: 30, size: 8, font: normal, color: soft }));
  return new Uint8Array(await pdf.save());
}
