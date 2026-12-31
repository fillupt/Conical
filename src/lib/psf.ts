import { blurAxes, type Rx } from "./optics";

// Horizontal, constant-weight runs of the sampled point spread function.
export type Run = { x: number; end: number; y: number; weight: number };
export type Shape = { a: number; b: number; angle: number };
export function shape(rx: Rx, pupil: number, pixelsPerMinute: number): Shape {
  const { along, across, angle } = blurAxes(rx);
  const scale = (pupil / 2000) * ((180 * 60) / Math.PI) * pixelsPerMinute;
  const a = along * scale,
    b = across * scale;
  return { a, b, angle: Math.abs(a - b) < 1e-7 ? 0 : angle };
}
export function kernel({ a, b, angle }: Shape) {
  const t = (-angle * Math.PI) / 180,
    c = Math.cos(t),
    s = Math.sin(t);
  const runs: Run[] = [];
  let mass = 0;
  function add(x: number, end: number, y: number, weight: number) {
    if (weight <= 0 || end < x) return;
    runs.push({ x, end, y, weight });
    mass += (end - x + 1) * weight;
  }
  if (Math.max(a, b) < 1e-6) return [{ x: 0, end: 0, y: 0, weight: 1 }];
  if (Math.min(a, b) < 0.35) {
    // Projection of a uniform circular pupil onto its remaining meridian.
    const dx = a > b ? a * c : -b * s,
      dy = a > b ? a * s : b * c;
    const n = Math.max(16, Math.ceil(Math.max(a, b) * 4));
    const samples = new Map<number, number>();
    for (let i = -n; i <= n; i++) {
      const u = i / n,
        x = u * dx,
        y = u * dy;
      for (const X of [Math.floor(x), Math.floor(x) + 1])
        for (const Y of [Math.floor(y), Math.floor(y) + 1]) {
          const key = Y * 65536 + X;
          samples.set(
            key,
            (samples.get(key) ?? 0) +
              Math.sqrt(1 - u * u) * (1 - Math.abs(x - X)) * (1 - Math.abs(y - Y)),
          );
        }
    }
    for (const [key, w] of samples) {
      const y = Math.round(key / 65536),
        x = key - y * 65536;
      add(x, x, y, w);
    }
  } else {
    // Slice a rotated ellipse into horizontal chords. Integrate each pixel
    // row with subpixel samples and fractional coverage at both ends.
    const h = Math.hypot(a * s, b * c),
      slope = ((a * a - b * b) * s * c) / (h * h);
    const N = Math.ceil(h + 0.5);
    for (let y = -N; y <= N; y++) {
      const edges = new Map<number, number>();
      function edge(x: number, v: number) {
        edges.set(x, (edges.get(x) ?? 0) + v);
      }
      const count = Math.min(64, Math.max(4, Math.ceil(Math.abs(slope) * 2)));
      for (let j = 0; j < count; j++) {
        const v = y + (j + 0.5) / count - 0.5;
        if (Math.abs(v) >= h) continue;
        const r = ((a * b) / h) * Math.sqrt(1 - (v / h) ** 2);
        for (const [pos, sign] of [
          [slope * v - r + 0.5, 1],
          [slope * v + r + 0.5, -1],
        ]) {
          const x = Math.floor(pos),
            f = pos - x;
          edge(x, sign * (1 - f));
          edge(x + 1, sign * f);
        }
      }
      let start = 0,
        w = 0;
      for (const [x, d] of [...edges].sort((l, r) => l[0] - r[0])) {
        if (w > 1e-9) add(start, x - 1, y, w);
        start = x;
        w += d;
      }
    }
  }
  for (const run of runs) run.weight /= mass;
  return runs;
}
