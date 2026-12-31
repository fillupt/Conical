import { kernel, type Shape, type Run } from "./psf";
export type Source = { width: number; height: number; ink: Float32Array };
export type Job = { key: string; shape: Shape; source: Source };
export type Frame = { key: string; pixels: Uint8ClampedArray };
const kernels = new Map<string, Run[]>();
// Broad blur suppresses fine detail. Integrate blocks in linear light and
// reduce the kernel by the same factor. Keep thin line foci at full resolution.
export function sampling(shape: Shape, w: number, h: number) {
  const ratio =
    [8, 6, 4, 3, 2].find(
      (n) => Math.min(shape.a, shape.b) >= 3 * n && w % n === 0 && h % n === 0,
    ) ?? 1;
  return { ratio, scaled: { a: shape.a / ratio, b: shape.b / ratio, angle: shape.angle } };
}
function convolve(shape: Shape, w: number, h: number, ink: Float32Array) {
  const id = JSON.stringify(shape);
  let runs = kernels.get(id);
  if (!runs) {
    runs = kernel(shape);
    if (kernels.size >= 8) kernels.delete(kernels.keys().next().value!);
    kernels.set(id, runs);
  }
  const result = new Float32Array(w * h);
  const stride = w + 1,
    prefix = new Float32Array(stride * h);
  const rows: { row: number; lo: number; hi: number }[] = [];
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = 0; x < w; x++) prefix[y * stride + x + 1] = sum += ink[y * w + x];
    if (sum) {
      let lo = 0,
        hi = w;
      while (!ink[y * w + lo]) lo++;
      while (!ink[y * w + hi - 1]) hi--;
      rows.push({ row: y, lo, hi });
    }
  }
  // Scatter ink over white. Prefix sums make work independent of chord length.
  for (const { x, end, y, weight } of runs) {
    const lo = Math.max(0, x),
      hi = Math.min(w, w + end);
    if (lo >= hi) continue;
    for (const rowInfo of rows) {
      const row = rowInfo.row;
      const dest = row + y;
      if (dest < 0 || dest >= h) continue;
      const out = dest * w,
        src = row * stride;
      const start = Math.max(lo, rowInfo.lo + x),
        stop = Math.min(hi, rowInfo.hi + end);
      if (x === end) {
        const offset = row * w - x;
        for (let i = start; i < stop; i++) result[out + i] += ink[offset + i] * weight;
      } else {
        for (let i = start; i < stop; i++)
          result[out + i] +=
            (prefix[src + Math.min(w, i - x + 1)] - prefix[src + Math.max(0, i - end)]) * weight;
      }
    }
  }
  return result;
}
const gamma = Uint8ClampedArray.from({ length: 4097 }, (_, i) => {
  const v = i / 4096;
  return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
});
export function render({ key, shape, source: { width: w, height: h, ink } }: Job): Frame {
  const { ratio: n, scaled } = sampling(shape, w, h);
  const W = w / n,
    H = h / n;
  const source = n === 1 ? ink : new Float32Array(W * H);
  if (n > 1)
    for (let y = 0; y < h; y++) {
      const base = Math.floor(y / n) * W;
      for (let x = 0; x < w; x++) source[base + Math.floor(x / n)] += ink[y * w + x] / (n * n);
    }
  const result = convolve(scaled, W, H, source);
  const pixels = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const fy = Math.max(0, (y + 0.5) / n - 0.5),
      y0 = Math.floor(fy),
      y1 = Math.min(H - 1, y0 + 1),
      ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let density = result[i];
      if (n > 1) {
        const fx = Math.max(0, (x + 0.5) / n - 0.5),
          x0 = Math.floor(fx),
          x1 = Math.min(W - 1, x0 + 1),
          tx = fx - x0;
        density =
          (1 - ty) * ((1 - tx) * result[y0 * W + x0] + tx * result[y0 * W + x1]) +
          ty * ((1 - tx) * result[y1 * W + x0] + tx * result[y1 * W + x1]);
      }
      const grey = gamma[Math.max(0, Math.min(4096, Math.round((1 - density) * 4096)))];
      pixels[i * 4] = pixels[i * 4 + 1] = pixels[i * 4 + 2] = grey;
      pixels[i * 4 + 3] = 255;
    }
  }
  return { key, pixels };
}
