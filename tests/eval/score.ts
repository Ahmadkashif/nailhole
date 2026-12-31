import { readFileSync } from "node:fs";
import { compare, overlay, settings } from "../../src/engine/compare.ts";
// Scores the photo check against laying one photo over the other. See the README for how to make the pairs.
const [, , dir, cuts] = process.argv; if (!dir) throw new Error("usage: node tests/eval/score.ts <folder of pairs> [cut,cut]");
const meta = JSON.parse(readFileSync(dir + "/meta.json", "utf8"));
type Box = { x: number; y: number; w: number; h: number };
const hit = (b: Box, t: number[]) => { const x = Math.min(b.x + b.w, t[0]! + t[2]!) - Math.max(b.x, t[0]!), y = Math.min(b.y + b.h, t[1]! + t[3]!) - Math.max(b.y, t[1]!); return x > 0 && y > 0 && b.w * b.h < Math.max(0.06, 8 * t[2]! * t[3]!); };
for (const cut of (cuts ?? "1").split(",").map(Number)) for (const way of ["ours", "simple"]) {
  let lined = 0, top1 = 0, top3 = 0, any = 0, bad = 0, clean = 0, falseOn = 0, falseN = 0, ms = 0; const kinds: Record<string, [number, number]> = {}, miss: string[] = [];
  for (const m of meta) {
    const p = (s: string) => ({ width: m.w, height: m.h, data: new Uint8Array(readFileSync(`${dir}/${String(m.k).padStart(3, "0")}${s}.raw`)) });
    const t0 = performance.now(), r = way === "ours" ? compare(p("a"), p("b"), { ...settings, cut }) : { lined: true, boxes: overlay(p("a"), p("b"), { ...settings, cut }) }; ms += performance.now() - t0;
    if (r.lined) lined++;
    if (!m.box) { clean++; if (r.boxes.length) falseOn++; falseN += r.boxes.length; continue; }
    bad++; const at = r.boxes.findIndex((b: Box) => hit(b, m.box)); const k = (kinds[m.kind] ??= [0, 0]); k[1]++;
    if (at === 0) top1++; if (at >= 0 && at < 3) { top3++; k[0]++; } else miss.push(m.k + (r.lined ? "" : "x")); if (at >= 0) any++;
  }
  console.log(way, "cut", cut, "lined", lined + "/" + meta.length, "damage first", top1 + "/" + bad, "in first 3", top3 + "/" + bad, "at all", any, "| clean with marks", falseOn + "/" + clean, "marks", falseN, "ms", Math.round(ms / meta.length), JSON.stringify(kinds), way === "ours" ? miss.join(" ") : "");
}
