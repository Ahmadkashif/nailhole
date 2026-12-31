import { expect, test } from "vitest";
import { compare, type Picture } from "@/engine/compare";

/** A made-up wall with furniture-like shapes, seen from a slightly different place each time. */
function room(shift: number, bright = 1, hole = false): Picture {
  const width = 480, height = 360, data = new Uint8Array(width * height * 4);
  const noise = (x: number, y: number) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = (x + shift) * (1 + shift / 2000), v = y + shift / 3;
    const cell = noise(Math.floor(u / 37), Math.floor(v / 29)), tile = v > 200 ? cell * 90 : cell > 0.6 ? 50 : 0;
    let g = 110 + tile + 8 * noise(Math.floor(u / 3), Math.floor(v / 3));
    if (hole && Math.hypot(u - 240, v - 120) < 11) g = 25;
    const i = (y * width + x) * 4; data[i] = data[i + 1] = data[i + 2] = Math.min(255, g * bright); data[i + 3] = 255;
  }
  return { width, height, data };
}
test("finds a hole from another standing point in other light", () => {
  const r = compare(room(0), room(12, 1.15, true)), b = r.boxes[0]!;
  expect(r.lined).toBe(true);
  // The hole sits near x = 226, y = 116 in the second photo.
  expect(b.x * 480).toBeLessThan(226); expect((b.x + b.w) * 480).toBeGreaterThan(226);
  expect(b.y * 360).toBeLessThan(116); expect((b.y + b.h) * 360).toBeGreaterThan(116);
});
test("the same wall twice has no marks", () => expect(compare(room(0), room(12, 1.15))).toMatchObject({ lined: true, boxes: [] }));
test("a blank photo or another room is not forced to fit", () => {
  const blank = { width: 300, height: 200, data: new Uint8Array(300 * 200 * 4).fill(200) };
  expect(compare(room(0), blank)).toMatchObject({ lined: false, boxes: [], matrix: null });
  expect(compare(room(0), room(4000)).lined).toBe(false);
});
