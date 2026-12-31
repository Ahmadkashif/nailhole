// Lines up a move-in and a move-out photo of the same spot and marks what looks different.
// Plain arithmetic, no model and no network. It only points; a person decides what a mark is.
export type Picture = { width: number; height: number; /** RGBA, as a canvas gives it. */ data: Uint8ClampedArray | Uint8Array };
export type Box = { x: number; y: number; w: number; h: number; score: number };
export type Comparison = {
  /** False when the two photos don't seem to show the same spot. Then there are no marks. */
  lined: boolean;
  /** Points the two photos share. */
  shared: number;
  /** Marks on the move-out photo, strongest first, in parts of its width and height. */
  boxes: Box[];
  /** From move-out to move-in pixels, both at the working size. Row by row. */
  matrix: number[] | null;
  /** Working sizes. */
  size: { after: [number, number]; before: [number, number] };
};
type Gray = { w: number; h: number; d: Float32Array };
const SIZE = 640;

function gray(p: Picture): Gray {
  const k = Math.min(1, SIZE / Math.max(p.width, p.height)), w = Math.max(1, Math.round(p.width * k)), h = Math.max(1, Math.round(p.height * k)), d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // The mean of the pixels under this one, so shrinking doesn't sparkle.
    const x0 = Math.floor((x * p.width) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * p.width) / w)), y0 = Math.floor((y * p.height) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * p.height) / h));
    let s = 0;
    for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const i = (v * p.width + u) * 4; s += 0.299 * p.data[i]! + 0.587 * p.data[i + 1]! + 0.114 * p.data[i + 2]!; }
    d[y * w + x] = s / ((x1 - x0) * (y1 - y0));
  }
  return { w, h, d };
}
function shrink(g: Gray, k: number): Gray {
  const w = Math.round(g.w * k), h = Math.round(g.h * k), d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = at(g, (x + 0.5) / k - 0.5, (y + 0.5) / k - 0.5);
  return { w, h, d };
}
function at(g: Gray, x: number, y: number): number {
  x = Math.min(g.w - 1.001, Math.max(0, x)); y = Math.min(g.h - 1.001, Math.max(0, y));
  const u = x | 0, v = y | 0, a = x - u, b = y - v, i = v * g.w + u;
  return (g.d[i]! * (1 - a) + g.d[i + 1]! * a) * (1 - b) + (g.d[i + g.w]! * (1 - a) + g.d[i + g.w + 1]! * a) * b;
}
/** Box mean of radius r, by running sums. */
function blur(g: Gray, r: number): Gray {
  const { w, h } = g, t = new Float32Array(w * h), d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = -r; x < w; x++) { if (x + r < w) { s += g.d[y * w + x + r]!; n++; } if (x - r > 0) { s -= g.d[y * w + x - r - 1]!; n--; } if (x >= 0) t[y * w + x] = s / n; } }
  for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = -r; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]!; n++; } if (y - r > 0) { s -= t[(y - r - 1) * w + x]!; n--; } if (y >= 0) d[y * w + x] = s / n; } }
  return { w, h, d };
}

type Point = { x: number; y: number; s: number; bits: Uint32Array };
const rng = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const PAIRS = (() => { const r = rng(7), g = () => Math.max(-14, Math.min(14, Math.round((r() + r() + r() - 1.5) * 13))); return Array.from({ length: 256 }, () => [g(), g(), g(), g()] as const); })();

/** Corners spread over the picture, each with a 256-bit description of what is around it. */
function points(full: Gray, most: number): Point[] {
  const out: Point[] = [];
  for (const k of [1, 0.75, 0.56, 0.42]) {
    const g = blur(k === 1 ? full : shrink(full, k), 1), soft = blur(g, 2), { w, h, d } = g;
    const xx = new Float32Array(w * h), yy = new Float32Array(w * h), xy = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, a = d[i + 1]! - d[i - 1]!, b = d[i + w]! - d[i - w]!; xx[i] = a * a; yy[i] = b * b; xy[i] = a * b; }
    const A = blur({ w, h, d: xx }, 2).d, B = blur({ w, h, d: yy }, 2).d, C = blur({ w, h, d: xy }, 2).d, R = new Float32Array(w * h);
    for (let i = 0; i < R.length; i++) R[i] = (A[i]! + B[i]!) / 2 - Math.sqrt(((A[i]! - B[i]!) / 2) ** 2 + C[i]! ** 2);
    const cell = 24, each = Math.max(2, Math.ceil((most * k * k) / 2.1 / ((w / cell) * (h / cell))));
    for (let cy = 16; cy < h - 16; cy += cell) for (let cx = 16; cx < w - 16; cx += cell) {
      const best: [number, number, number][] = [];
      for (let y = cy; y < Math.min(cy + cell, h - 16); y++) for (let x = cx; x < Math.min(cx + cell, w - 16); x++) {
        const v = R[y * w + x]!; if (v < 6) continue;
        let top = true; for (let j = -2; j <= 2 && top; j++) for (let i = -2; i <= 2; i++) if (R[(y + j) * w + x + i]! > v) { top = false; break; }
        if (top) best.push([v, x, y]);
      }
      for (const [s, x, y] of best.sort((a, b) => b[0] - a[0]).slice(0, each)) {
        const bits = new Uint32Array(8);
        PAIRS.forEach(([a, b, c, e], i) => { if (soft.d[(y + b) * w + x + a]! < soft.d[(y + e) * w + x + c]!) bits[i >> 5]! |= 1 << (i & 31); });
        out.push({ x: (x + 0.5) / k - 0.5, y: (y + 0.5) / k - 0.5, s, bits });
      }
    }
  }
  return out;
}
const ones = (v: number) => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };
type Pair = [number, number, number, number];
function match(a: Point[], b: Point[]): Pair[] {
  const near = (p: Point, q: Point[]) => {
    let one = 999, two = 999, i1 = -1;
    for (let i = 0; i < q.length; i++) {
      let n = 0; for (let j = 0; j < 8 && n < two; j++) n += ones(p.bits[j]! ^ q[i]!.bits[j]!);
      if (n < one) { if (i1 < 0 || Math.hypot(q[i]!.x - q[i1]!.x, q[i]!.y - q[i1]!.y) > 4) two = one; one = n; i1 = i; } else if (n < two && Math.hypot(q[i]!.x - q[i1]!.x, q[i]!.y - q[i1]!.y) > 4) two = n;
    }
    return { i: i1, one, two };
  };
  const back = b.map((p) => near(p, a)), out: Pair[] = [];
  a.forEach((p, i) => { const n = near(p, b); if (n.i >= 0 && n.one < 70 && n.one < n.two * 0.85) { const q = a[back[n.i]!.i]; if (back[n.i]!.i === i || (q && Math.hypot(q.x - p.x, q.y - p.y) < 3)) out.push([p.x, p.y, b[n.i]!.x, b[n.i]!.y]); } });
  return out;
}

/** The eight numbers of a perspective move, by least squares. */
function solve(pairs: Pair[]): number[] | null {
  const S = SIZE / 2, M = Array.from({ length: 8 }, () => new Float64Array(9));
  for (const [x0, y0, u0, v0] of pairs) {
    const x = x0 / S - 1, y = y0 / S - 1, u = u0 / S - 1, v = v0 / S - 1;
    for (const [r, t] of [[[x, y, 1, 0, 0, 0, -u * x, -u * y], u], [[0, 0, 0, x, y, 1, -v * x, -v * y], v]] as [number[], number][])
      for (let i = 0; i < 8; i++) { for (let j = 0; j < 8; j++) M[i]![j]! += r[i]! * r[j]!; M[i]![8]! += r[i]! * t; }
  }
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r;
    if (Math.abs(M[p]![c]!) < 1e-10) return null;
    [M[c], M[p]] = [M[p]!, M[c]!];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = M[r]![c]! / M[c]![c]!; for (let j = c; j < 9; j++) M[r]![j]! -= f * M[c]![j]!; }
  }
  const h = M.map((r, i) => r[8]! / r[i]!);
  // Undo the scaling: T^-1 * H * T with T = [1/S 0 -1; 0 1/S -1; 0 0 1].
  const H = [...h, 1], T = [1 / S, 0, -1, 0, 1 / S, -1, 0, 0, 1], I = [S, 0, S, 0, S, S, 0, 0, 1];
  const mul = (a: number[], b: number[]) => Array.from({ length: 9 }, (_, i) => a[((i / 3) | 0) * 3]! * b[i % 3]! + a[((i / 3) | 0) * 3 + 1]! * b[(i % 3) + 3]! + a[((i / 3) | 0) * 3 + 2]! * b[(i % 3) + 6]!);
  return mul(I, mul(H, T));
}
export function move(m: number[], x: number, y: number): [number, number] { const z = m[6]! * x + m[7]! * y + m[8]!; return [(m[0]! * x + m[1]! * y + m[2]!) / z, (m[3]! * x + m[4]! * y + m[5]!) / z]; }
/** A move a person holding a phone could make: no mirror, no wild stretch. */
function sane(m: number[], g: Gray): boolean {
  const c = [move(m, 0, 0), move(m, g.w, 0), move(m, g.w, g.h), move(m, 0, g.h)];
  for (let i = 0; i < 4; i++) { const [a, b, d] = [c[i]!, c[(i + 1) % 4]!, c[(i + 2) % 4]!]; if ((b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]) < 0.08 * g.w * g.h) return false; }
  return c.every(([x, y]) => Math.abs(x) < 4 * SIZE && Math.abs(y) < 4 * SIZE);
}
function agree(pairs: Pair[], g: Gray): { m: number[]; n: number } | null {
  if (pairs.length < 8) return null;
  const r = rng(11), miss = 6; let best: Pair[] = [];
  const good = (m: number[]) => pairs.filter(([x, y, u, v]) => { const [a, b] = move(m, x, y); return Math.hypot(a - u, b - v) < miss; });
  for (let i = 0; i < 1500; i++) {
    const m = solve([0, 0, 0, 0].map(() => pairs[(r() * pairs.length) | 0]!)); if (!m || !sane(m, g)) continue;
    const k = good(m); if (k.length > best.length) best = k;
  }
  let m: number[] | null = null;
  for (let i = 0; i < 4 && best.length >= 8; i++) { const n = solve(best); if (!n || !sane(n, g)) break; m = n; best = good(n); }
  return m && best.length >= 8 ? { m, n: best.length } : null;
}

export type Settings = { cell: number; reach: number; cut: number };
export const settings: Settings = { cell: 8, reach: 14, cut: 1 };
/** How much each small square of `a` differs from the best nearby match in `b`. */
function differences(a: Gray, b: Gray, m: number[], s: Settings): { cols: number; rows: number; d: Float32Array } {
  const { w, h } = a, warp = new Float32Array(w * h), seen = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [u, v] = move(m, x, y); if (u > 2 && v > 2 && u < b.w - 3 && v < b.h - 3) { warp[y * w + x] = at(b, u, v); seen[y * w + x] = 1; } }
  // Take out slow changes of light, so a brighter day isn't damage.
  const flat = (d: Float32Array): Float32Array => { const g = blur({ w, h, d }, 1).d, slow = blur({ w, h, d }, 24).d, o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) o[i] = ((g[i]! - slow[i]!) * 100) / (slow[i]! + 20); return o; };
  for (let i = 0; i < warp.length; i++) if (!seen[i]) warp[i] = a.d[i]!;
  const A = flat(a.d), B = flat(warp), c = s.cell, half = 7, cols = Math.floor(w / c), rows = Math.floor(h / c), out = new Float32Array(cols * rows);
  const cost = (x: number, y: number, dx: number, dy: number, stop: number) => { let n = 0; for (let j = -half; j <= half; j += 2) for (let i = -half; i <= half; i += 2) { const p = (y + j) * w + x + i, q = (y + dy + j) * w + x + dx + i; n += Math.min(40, Math.abs(A[p]! - B[q]!)); if (n > stop) return n; } return n; };
  const N = 64;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const x = k * c + (c >> 1), y = r * c + (c >> 1);
    if (x < half + 2 || y < half + 2 || x >= w - half - 2 || y >= h - half - 2) continue;
    const need = [[-half, -half], [half, -half], [-half, half], [half, half]]; if (!need.every(([i, j]) => seen[(y + j!) * w + x + i!])) continue;
    let best = cost(x, y, 0, 0, Infinity);
    for (let ring = 2; ring <= s.reach && best > N; ring += 2) for (let i = -ring; i <= ring; i += 2) for (const [dx, dy] of [[i, -ring], [i, ring], [-ring, i], [ring, i]] as const) {
      if (x + dx < half || y + dy < half || x + dx >= w - half || y + dy >= h - half || !seen[(y + dy) * w + x + dx]) continue;
      const n = cost(x, y, dx, dy, best); if (n < best) best = n;
    }
    // Busy squares differ more by chance, so they need more to count.
    let busy = 0; for (let j = -half; j < half; j += 2) for (let i = -half; i < half; i += 2) { const q = (y + j) * w + x + i; busy += Math.abs(B[q + 2]! - B[q]!) + Math.abs(B[q + 2 * w]! - B[q]!); }
    out[r * cols + k] = best / N / (3 + (busy / 49) * 0.7);
  }
  return { cols, rows, d: out };
}
function boxes(g: { cols: number; rows: number; d: Float32Array }, cut: number): Box[] {
  const { cols, rows, d } = g, done = new Uint8Array(d.length), out: Box[] = [];
  for (let i = 0; i < d.length; i++) {
    if (done[i] || d[i]! < cut) continue;
    const todo = [i]; done[i] = 1; let x0 = cols, x1 = 0, y0 = rows, y1 = 0, sum = 0, top = 0;
    while (todo.length) {
      const p = todo.pop()!, x = p % cols, y = (p / cols) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sum += d[p]! - cut; top = Math.max(top, d[p]!);
      for (let v = Math.max(0, y - 1); v <= Math.min(rows - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(cols - 1, x + 1); u++) { const q = v * cols + u; if (!done[q] && d[q]! >= cut) { done[q] = 1; todo.push(q); } }
    }
    out.push({ x: x0 / cols, y: y0 / rows, w: (x1 - x0 + 1) / cols, h: (y1 - y0 + 1) / rows, score: top + Math.min(1, sum / 10) });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function compare(before: Picture, after: Picture, s: Settings = settings): Comparison {
  const a = gray(after), b = gray(before), size = { after: [a.w, a.h], before: [b.w, b.h] } as Comparison["size"];
  const found = agree(match(points(a, 900), points(b, 900)), a);
  if (!found || found.n < 12) return { lined: false, shared: found?.n ?? 0, boxes: [], matrix: null, size };
  return { lined: true, shared: found.n, boxes: boxes(differences(a, b, found.m, s), s.cut).slice(0, 12), matrix: found.m, size };
}
/** The simple way, for measuring against: lay one photo on the other and look for different pixels. */
export function overlay(before: Picture, after: Picture, s: Settings = settings): Box[] {
  const a = gray(after), b = gray(before), g = { ...a, d: new Float32Array(a.w * a.h) }, cols = Math.floor(a.w / s.cell), rows = Math.floor(a.h / s.cell), d = new Float32Array(cols * rows);
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) g.d[y * a.w + x] = Math.abs(a.d[y * a.w + x]! - at(b, (x * b.w) / a.w, (y * b.h) / a.h));
  const soft = blur(g, 7); for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) d[r * cols + k] = soft.d[(r * s.cell + 4) * a.w + k * s.cell + 4]! / 20;
  return boxes({ cols, rows, d }, s.cut).slice(0, 12);
}
