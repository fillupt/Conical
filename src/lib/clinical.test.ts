import { describe, it, expect } from "vitest";
import { accuracy, duochrome } from "./clinical";
import { initial, patient, vision, swing, loadPair, turn } from "./instrument";
import { powerAtMeridian, jccRx, plusMeridian, type Rx } from "./optics";
import { preference } from "./preference";

const ds = { sphere: -2.75, cylinder: 0, axis: 180 };
function compare(truth: Rx, trial: Rx, mode: "axis" | "power") {
  const p = patient(360531);
  p.truth.R = truth;
  p.pupil = 4;
  const base = turn(loadPair(initial, { R: trial, L: ds, add: 0 }, false), "L", "aux", 1);
  const view = (flip: 0 | 1) => vision(swing(base, "R", { in: true, mode, flip }), p).image!;
  return preference(view(0), view(1), p.pupil).preference;
}
describe("minus cylinder convention", () => {
  it("red dots lie on the plus power meridian for both modes and flips", () => {
    for (const mode of ["power", "axis"] as const)
      for (const flip of [0, 1] as const) {
        const axis = plusMeridian(92, mode, flip);
        const lens = jccRx(92, mode, 0.25, flip)!;
        expect(powerAtMeridian(lens, axis)).toBeCloseTo(0.25);
        expect(powerAtMeridian(lens, axis + 90)).toBeCloseTo(-0.25);
      }
  });
  it("turns toward red then adds minus at 090 until equal", () => {
    const truth = { sphere: -2, cylinder: -1, axis: 90 };
    expect(compare(truth, { ...truth, axis: 75 }, "axis")).toBe("first");
    expect(compare(truth, { ...truth, axis: 105 }, "axis")).toBe("second");
    expect(compare(truth, truth, "axis")).toBe("equal");
    expect(compare(truth, { ...truth, sphere: -2.25, cylinder: -0.5 }, "power")).toBe("first");
    expect(compare(truth, truth, "power")).toBe("equal");
  });
  it("favours reducing unwanted minus cylinder on either meridian", () => {
    for (const axis of [2, 92]) {
      for (const cylinder of [-0.75, -0.5, -0.25]) {
        expect(compare(ds, { sphere: ds.sphere - cylinder / 2, cylinder, axis }, "power")).toBe(
          "second",
        );
      }
      expect(compare(ds, { ...ds, axis }, "power")).toBe("equal");
    }
  });
  it("scores equivalent lenses equally and checks duochrome signs", () => {
    expect(accuracy(ds, { ...ds, axis: 92 })).toBe(100);
    expect(accuracy(ds, { ...ds, sphere: -2.25 })).toBe(75);
    expect(duochrome(ds)).toContain("red");
    expect(duochrome({ ...ds, sphere: 1 })).toContain("green");
  });
});
