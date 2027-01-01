import { describe, expect, it } from "vitest";
import { readChart } from "./acuity";
import { initialTarget, letterRows } from "./targets";

const patient = 100008;
const chart = { ...initialTarget, seed: patient };
const read = (sphere: number, t = chart) =>
  readChart(t, { sphere, cylinder: 0, axis: 180 }, 4, patient, "R");

describe("distance chart reading", () => {
  it("uses the presented row and counts actual substitutions", () => {
    for (const sphere of [0, 0.1, 0.25, 0.5, 0.8, 1]) {
      const r = read(sphere);
      const row = letterRows(chart).find((x) => x.level === r.level)!;
      expect(r.expected).toBe(row.letters.join(" "));
      const said = r.reply.match(/\b[A-Z]\b/g)?.filter((c) => c !== "I") ?? [];
      expect(row.letters.filter((letter, i) => letter === said[i])).toHaveLength(r.correct);
      expect(read(sphere)).toEqual(r);
    }
  });
  it("responds to optical blur and admits an unreadable chart", () => {
    expect(read(0).level).toBe(0);
    expect(read(0.5).level).toBeGreaterThan(0);
    expect(read(4).correct).toBe(0);
    expect(read(4, { ...chart, single: true, level: 10 }).correct).toBeGreaterThan(2);
  });
  it("keeps the same threshold when letters are shuffled", () => {
    const fresh = read(0, { ...chart, seed: patient + 1 });
    expect(fresh.expected).not.toBe(read(0).expected);
    expect(fresh.correct).toBe(read(0).correct);
  });
});
