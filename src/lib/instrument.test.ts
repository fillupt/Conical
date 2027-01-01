import { sphericalEquivalent } from "./optics";
import { describe, it, expect } from "vitest";
import {
  adjust,
  advanceFatigue,
  retFrame,
  classify,
  defaults,
  categories,
  eyes,
  initial,
  copyView,
  loadPair,
  patient,
  turn,
  swing,
  start,
  vision,
  gridReply,
} from "./instrument";
describe("mechanical controls", () => {
  for (const e of eyes) {
    it(e + " wraps all detents and leaves compensation manual", () => {
      const a = turn(initial, e, "sphere", 48);
      expect(turn(a, e, "sphere", 1).rows.A[e].sphere).toBe(-12);
      expect(turn(initial, e, "sphere", -49).rows.A[e].sphere).toBe(12);
      expect(turn(initial, e, "coarse", -1).rows.A[e].sphere).toBe(-3);
      const b = turn(a, e, "cylinder", -1);
      expect(b.rows.A[e]).toEqual({ sphere: 12, cylinder: -6, axis: 180 });
      expect(turn(b, e, "cylinder", 1).rows.A[e].cylinder === 0).toBe(true);
      expect(turn(a, e, "axis", 181).rows.A[e].axis).toBe(1);
    });
  }
  it("keeps the complete starting pair during a gesture, including a reversal", () => {
    const s = turn(turn(initial, "L", "sphere", 4), "R", "add", 3);
    const log = [{ ...start, state: { ...s, active: "B" as const } }];
    const event = { label: "R axis", group: 1 };
    const a = adjust(log, event, (x) => turn(x, "R", "axis", 4));
    const b = adjust(a, event, (x) => turn(x, "R", "axis", 10));
    expect(b).toHaveLength(2);
    expect(b[1].state.rows.A).toEqual(s.rows.A);
    expect(b[1].state.rows.B.R.axis).toBe(10);
    expect(adjust(b, event, (x) => turn(x, "R", "axis", 0))).toEqual(log);
    expect(swing(turn(s, "L", "aux", 2), "R", { in: true }).rows).toBe(s.rows);
  });
  it("keeps RET out of the windows", () => {
    const p = patient(1514);
    p.truth.R.sphere = -2;
    p.truth.R.cylinder = 0;
    const s = loadPair(initial, p.truth, true);
    expect(s.rows.A.R.sphere).toBe(-2);
    expect(vision(s, p).views.R.sphere).toBeCloseTo(-1.5);
    expect(vision(turn(s, "R", "aux", -2), p).views.R.sphere).toBeCloseTo(0);
  });
  it("excludes occluded eyes from accommodation and caps demand by age", () => {
    const p = patient(1500, "Emmetropia", 50);
    p.truth = { ...p.truth, R: { ...p.truth.R, sphere: 3 } };
    expect(vision(initial, p).accommodation).toBe(0);
    const s = turn(initial, "L", "aux", 1);
    expect(vision(s, p).accommodation).toBe(p.amplitude);
    expect(vision(s, p).image?.sphere).toBeCloseTo(3 - p.amplitude);
    expect(vision(turn(s, "R", "aux", 1), p).image).toBeNull();
  });
  it("applies linked add only at near and compares grid contrast", () => {
    const p = patient(134, "Emmetropia", 70);
    const s = turn(initial, "R", "add", 10);
    expect(vision(s, p).accommodation).toBe(0);
    expect(vision({ ...s, near: true }, p).views.L.sphere).toBeCloseTo(0);
    expect(gridReply({ sphere: 0, cylinder: -1, axis: 90 }, 4)).toBe("Horizontal clearer.");
    expect(gridReply({ sphere: 0, cylinder: -1, axis: 180 }, 4)).toBe("Vertical clearer.");
  });
  it("generates repeatable, bounded net estimates", () => {
    for (let i = 1; i <= 300; i++) {
      const p = patient(i * 123);
      expect(patient(i * 123)).toEqual(p);
      for (const e of eyes) {
        const a = p.truth[e],
          b = p.ret[e],
          angle = Math.abs(a.axis - b.axis);
        expect(Math.min(angle, 180 - angle)).toBeGreaterThan(0);
        expect(Math.min(angle, 180 - angle)).toBeLessThanOrEqual(20);
        expect(
          Math.max(Math.abs(a.sphere - b.sphere), Math.abs(a.cylinder - b.cylinder)),
        ).toBeGreaterThan(0);
        expect(
          Math.max(Math.abs(a.sphere - b.sphere), Math.abs(a.cylinder - b.cylinder)),
        ).toBeLessThanOrEqual(1);
        expect(b.cylinder).toBeLessThanOrEqual(0);
      }
    }
  });
});

describe("patient settings and effort", () => {
  it("honours every requested category and habitual setting", () => {
    for (const category of categories.slice(1, -1))
      for (let i = 1; i <= 16; i++) {
        const p = patient(i * 13, category, undefined, {
          ...defaults,
          presbyopia: true,
          habitual: "No",
        });
        expect(p.age).toBeGreaterThanOrEqual(50);
        expect(p.habitual).toBeNull();
        for (const e of eyes) expect(classify(p.truth[e])).toBe(category);
      }
  });
  it("honours a minimum MSE gap for random and specified categories", () => {
    for (const gap of [1, 3, 6, 12])
      for (let i = 0; i < 12; i++) {
        const { truth } = patient(i * 13, "Random", undefined, { ...defaults, gap });
        expect(
          Math.abs(sphericalEquivalent(truth.L) - sphericalEquivalent(truth.R)),
        ).toBeGreaterThanOrEqual(gap);
      }
    expect(() => patient(1, "Emmetropia", undefined, { ...defaults, gap: 1 })).toThrow();
    expect(() =>
      patient(1, "Random", undefined, { ...defaults, presbyopia: true, max: 30 }),
    ).toThrow();
  });
  it("retains exact values at the physical limits and rejects plus cylinder", () => {
    const exact = {
      R: { sphere: 12, cylinder: -6, axis: 1 },
      L: { sphere: -12, cylinder: 0, axis: 180 },
      add: 0,
    };
    const config = { ...defaults, exact, habitual: "Yes", min: 40, max: 40 };
    const p = patient(5, "Exact Rx", undefined, config);
    expect(p.age).toBe(40);
    expect(p.truth).toEqual(exact);
    expect(p.habitual).toBeTruthy();
    expect(p.ret.R.sphere).toBeLessThanOrEqual(12);
    expect(p.ret.L.sphere).toBeGreaterThanOrEqual(-12);
    expect(() =>
      patient(5, "Exact Rx", undefined, {
        ...config,
        exact: { ...exact, L: { ...exact.L, cylinder: 1 } },
      }),
    ).toThrow();
  });
  it("uses reserve then recovers at low demand", () => {
    const p = patient(254, "Emmetropia", 45);
    const limit = p.amplitude * p.sustainable;
    expect(p.sustainable).toBeGreaterThanOrEqual(0.7);
    expect(p.sustainable).toBeLessThanOrEqual(0.8);
    expect(advanceFatigue(p, limit, 0, 100)).toBe(0);
    expect(advanceFatigue(p, p.amplitude, 0, p.endurance)).toBeCloseTo(1);
    expect(advanceFatigue(p, (limit + p.amplitude) / 2, 0, p.endurance)).toBeCloseTo(0.5);
    expect(advanceFatigue(p, 0, 1, p.recovery)).toBeCloseTo(0);
    const s = turn(turn(initial, "R", "sphere", -20), "L", "aux", 1);
    expect(vision(s, p, 1).accommodation).toBeCloseTo(limit);
    expect(vision(s, p, 1).views.R.sphere).toBeGreaterThan(vision(s, p, 0).views.R.sphere);
  });
  it("allows a young patient to see clearly with excess minus", () => {
    const p = patient(141, "Emmetropia", 20);
    const v = vision(turn(turn(initial, "R", "sphere", -4), "L", "aux", 1), p);
    expect(v.image?.sphere).toBeCloseTo(0);
    expect(v.accommodation).toBe(1);
    expect(v.raw.R.sphere).toBe(1);
  });
  it("animates both net lenses and leaves the other row untouched", () => {
    const s = turn(initial, "L", "cylinder", 1);
    const end = loadPair(s, patient(84, "Myopia").ret, true);
    for (const t of [0, 0.3, 0.6, 1]) {
      const frame = retFrame(s, end, t);
      expect(frame.rows.B).toEqual(end.rows.B);
      for (const e of eyes) {
        expect(frame[e].aux).toBe(2);
        expect(Number.isInteger(frame.rows.A[e].sphere * 4)).toBe(true);
      }
    }
    expect(retFrame(s, end, 0).rows.A).toEqual(s.rows.A);
    expect(retFrame(s, end, 1)).toEqual(end);
  });
});

describe("near targets and monocular base-up prism", () => {
  const p = patient(360531);
  it("shows crossed lines only for near with a fixed cross cylinder", () => {
    const near = { ...initial, near: true };
    const right = turn(near, "R", "aux", 4);
    const both = turn(right, "L", "aux", 4);
    expect(vision(near, p).crossGrid).toBe(false);
    expect(vision(right, p).crossGrid).toBe(true);
    expect(vision(both, p).crossGrid).toBe(true);
    expect(vision({ ...both, near: false }, p).crossGrid).toBe(false);
    expect(vision(turn(right, "R", "aux", 1), p).crossGrid).toBe(false);
  });
  it("places the prism eye below and transfers the prism between eyes", () => {
    const right = turn(initial, "R", "aux", 3);
    expect(vision(right, p)).toMatchObject({ prism: true, top: "L", bottom: "R" });
    const left = turn(right, "L", "aux", 3);
    expect(left.R.aux).toBe(0);
    expect(vision(left, p)).toMatchObject({ prism: true, top: "R", bottom: "L" });
    expect(vision(turn(left, "R", "aux", 1), p).prism).toBe(false);
  });
});

describe("numbered lens comparisons", () => {
  it("makes a sphere adjustment immediately comparable and preserves it through RET removal", () => {
    const ret = loadPair(initial, patient(360531).ret, true);
    let log = adjust([{ state: ret, label: "Ret" }], { label: "R sphere", compare: "lens" }, (s) =>
      turn(s, "R", "sphere", 1),
    );
    log = adjust(log, { label: "R clear" }, (s) => turn(s, "R", "aux", -2));
    log = adjust(log, { label: "L occlude" }, (s) => turn(s, "L", "aux", -1));
    const last = log.at(-1)!;
    expect(last.compare).toBe("lens");
    expect(last.state.active).toBe("A");
    expect(last.state.rows.B).toEqual(ret.rows.A);
    expect(last.state.rows.A.R.sphere).toBe(ret.rows.A.R.sphere + 0.25);
  });
  it("edits only the selected view and groups a dial drag", () => {
    const a = adjust([start], { label: "R sphere", compare: "lens" }, (s) =>
      turn(s, "R", "sphere", 1),
    );
    for (const active of ["A", "B"] as const) {
      const b = adjust(a, { label: "select", compare: "row" }, (s) => ({ ...s, active }));
      const event = { label: "R sphere", compare: "lens" as const, group: 8 };
      const c = adjust(b, event, (s) => turn(s, "R", "sphere", 1));
      const d = adjust(c, event, (s) => turn(s, "R", "sphere", 3));
      const old = b.at(-1)!.state.rows[active];
      const other = active === "A" ? "B" : "A";
      expect(d.at(-1)!.state.rows[other]).toEqual(b.at(-1)!.state.rows[other]);
      expect(d.at(-1)!.state.active).toBe(active);
      expect(d.at(-1)!.state.rows[active].R.sphere).toBe(old.R.sphere + 0.75);
      expect(d).toHaveLength(b.length + 1);
    }
  });

  it("copies both eyes and add without linking subsequent changes", () => {
    const s = turn(turn(turn(initial, "L", "sphere", 3), "R", "cylinder", 2), "R", "add", 4);
    const copied = copyView(s);
    expect(copied.active).toBe("B");
    expect(copied.rows.B).toEqual(s.rows.A);
    const changed = turn(turn(copied, "R", "axis", 5), "L", "sphere", -1);
    expect(changed.rows.A).toEqual(s.rows.A);
    expect(changed.rows.B.L.sphere).toBe(0.5);
  });
});
