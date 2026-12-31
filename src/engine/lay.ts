/** The CSS transform that lays the move-in photo over the move-out photo at a display scale. `m` goes from move-out to move-in pixels. */
export function lay(m: number[], scale: number): string {
  const [a, b, c, d, e, f, g, h, i] = m as [number, number, number, number, number, number, number, number, number];
  const inv = [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d], k = 1 / inv[8]!;
  const [A, B, C, D, E, F, G, H] = inv.map((x) => x * k) as [number, number, number, number, number, number, number, number, number], s = scale;
  return `matrix3d(${[A, D, 0, G / s, B, E, 0, H / s, 0, 0, 1, 0, C * s, F * s, 0, 1].map((x) => +x.toFixed(9)).join(",")})`;
}
