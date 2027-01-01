export type TargetType = "letters" | "dots" | "fan" | "landolt";
export type Target = {
  type: TargetType;
  crossGrid?: boolean;
  level: number;
  single: boolean;
  seed: number;
  dot: number;
  labels: boolean;
};
export const initialTarget: Target = {
  type: "letters",
  level: 0,
  single: false,
  seed: 17,
  dot: 1,
  labels: false,
};
export const width = 720,
  height = 480;
const metrics = ["3.8", "4.8", "6", "7.5", "9.5", "12", "15", "19", "24", "30", "38", "48", "60"];
export function label(level: number) {
  return (level / 10).toFixed(1) + " · 6/" + metrics[level + 2];
}
// Five-unit optotypes, one-unit stroke. No system fonts in the test image.
const paths: Record<string, string> = {
  H: "M.5 0V5 M4.5 0V5 M.5 2.5H4.5",
  K: "M.5 0V5 M.5 2.7L4.5 .35 M2.1 1.8L4.5 4.7",
  D: "M.5 .5V4.5H2.5A2 2 0 0 0 2.5 .5Z",
  Z: "M0 .5H4L1 4.5H5",
  V: "M.5 .15L2.5 4.5L4.5 .15",
  N: "M.5 5V.5L4.5 4.5V0",
  R: "M.5 5V.5H3.5A1 1 0 0 1 3.5 2.5H.5 M2.5 2.5L4.6 4.7",
  S: "M4.45 1.55C4.45 .1 .55 .1 .55 1.55S4.45 2 4.45 3.45S.55 4.9 .55 3.45",
};
function glyph(
  ctx: CanvasRenderingContext2D,
  letter: string,
  x: number,
  y: number,
  size: number,
  rotation = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(size / 5, size / 5);
  ctx.translate(-2.5, -2.5);
  ctx.lineJoin = "bevel";
  if (letter === "O" || letter === "C") {
    ctx.beginPath();
    ctx.arc(2.5, 2.5, 2, 0, Math.PI * 2);
    ctx.stroke();
    if (letter === "C") {
      ctx.fillStyle = "white";
      ctx.fillRect(2.5, 2, 3, 1);
    }
  } else ctx.stroke(new Path2D(paths[letter]));
  ctx.restore();
}
export function chartScale(t: Target) {
  if (t.type === "dots" || t.type === "fan") return 5;
  const top = t.level + (t.type === "letters" && !t.single ? 4 : 0);
  // Fit the full range by progressively widening the field above 0.4.
  return 4 * 10 ** (-0.086 * Math.max(0, top - 4));
}
// Keep the examiner, simulated retina and spoken responses on the same chart.
function generator(initial: number) {
  let seed = initial;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function letterRows(t: Target) {
  const random = generator(t.seed);
  const count = t.single ? 1 : 5;
  return Array.from({ length: count }, (_, i) => {
    const pool = [..."CDHKNORSVZ"];
    const letters = Array.from(
      { length: 5 },
      () => pool.splice(Math.floor(random() * pool.length), 1)[0],
    );
    return { level: t.level + count - 1 - i, letters };
  });
}
export function targetSource(t: Target) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "black";
  const random = generator(t.seed);
  const rows = t.type === "letters" ? letterRows(t) : [];
  const labels: { text: string; x: number; y: number }[] = [];
  const ppm = chartScale(t);
  if (t.crossGrid) {
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(180, 240 + 20 * i - 3, 360, 6);
      ctx.fillRect(360 + 20 * i - 3, 60, 6, 360);
    }
  } else if (t.type === "fan") {
    for (let i = 0; i < 12; i++) {
      const theta = (-Math.PI * i) / 12;
      ctx.save();
      ctx.translate(360, 342);
      ctx.rotate(theta);
      for (const y of [-5, 0, 5]) ctx.fillRect(30, y - 1, 244, 2);
      ctx.restore();
      if (t.labels)
        labels.push({
          text: String(i * 15 || 180),
          x: 360 + 301 * Math.cos(theta),
          y: 342 + 301 * Math.sin(theta),
        });
    }
    // Complete the horizontal spoke on the left.
    for (const y of [-5, 0, 5]) ctx.fillRect(86, 342 + y - 1, 244, 2);
  } else if (t.type === "dots") {
    for (let i = 0; i < 7; i++) {
      const r = i === 6 ? 0 : 128;
      ctx.beginPath();
      ctx.arc(
        360 + r * Math.sin((i * Math.PI) / 3),
        240 + r * Math.cos((i * Math.PI) / 3),
        [6, 11, 18][t.dot],
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  } else {
    const count = t.type === "letters" && !t.single ? 5 : 1;
    const top = t.level + count - 1;
    const sizes = Array.from({ length: count }, (_, i) => 5 * ppm * 10 ** ((top - i) / 10));
    let y = (height - sizes.reduce((sum, n, i) => sum + n * (i ? 2 : 1), 0)) / 2;
    for (const [i, size] of sizes.entries()) {
      if (i) y += size;

      const n = t.type === "landolt" && t.single ? 1 : 5;
      for (let j = 0; j < n; j++) {
        const landolt = t.type === "landolt";
        glyph(
          ctx,
          landolt ? "C" : rows[i].letters[j],
          360 + (j - (n - 1) / 2) * 2 * size,
          y + size / 2,
          size,
          landolt ? (Math.floor(random() * 8) * Math.PI) / 4 : 0,
        );
      }
      if (t.labels) labels.push({ x: 48, y: y + size / 2, text: label(top - i) });
      y += size;
    }
  }
  const bytes = ctx.getImageData(0, 0, width, height).data;
  const ink = new Float32Array(width * height);
  // Black-on-white canvas antialias values represent area coverage.
  for (let i = 0; i < ink.length; i++) ink[i] = 1 - bytes[4 * i] / 255;
  return { source: { width, height, ink }, ppm, labels };
}
