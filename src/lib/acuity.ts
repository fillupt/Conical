import { blur } from "./preference";
import { letterRows, type Target } from "./targets";
import type { Rx } from "./optics";

export type Reading = {
  eye: string;
  reply: string;
  level: number;
  correct: number;
  expected: string;
  record?: string;
};
const similar: Record<string, string> = {
  C: "O",
  O: "C",
  D: "O",
  H: "N",
  N: "H",
  K: "R",
  R: "K",
  S: "Z",
  Z: "S",
  V: "K",
};

// Illustrative threshold, not a clinical prediction. Use the accommodated
// residual of the better open eye. Identical presentations are repeatable.
export function readChart(target: Target, rx: Rx, pupil: number, id: number, eye: string): Reading {
  const threshold = Math.log10(1 + 1.8 * blur(rx, pupil)) - 0.08 + (id % 9) * 0.01;
  const rows = letterRows(target);
  for (let i = rows.length - 1; i >= 0; i--) {
    const { letters, level } = rows[i];
    const margin = level / 10 - threshold;
    const correct = Math.min(5, Math.max(0, Math.round(3 + margin * 25)));
    if (correct < 3 && i > 0) continue;
    const offset = (id + target.seed + level + 5) % 5;
    const spoken = letters.map((letter, j) =>
      (j * 3 + offset) % 5 < correct ? letter : similar[letter],
    );
    const line = target.single ? "" : "Line " + (i + 1) + " from the top. ";
    const reply =
      correct === 0
        ? "I can’t make out any of those letters."
        : line + (correct < 5 ? "I think it’s " : "") + spoken.join(", ") + ".";
    return { eye, reply, level, correct, expected: letters.join(" ") };
  }
  throw new Error("Empty letter chart");
}
