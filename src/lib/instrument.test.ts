import { describe, it, expect } from "vitest";
import {
  adjust,
  eyes,
  initial,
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
    expect(b[1].state.rows.A).toEqual(s.rows.B);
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
    expect(vision(s, p).accommodation).toBe(2);
    expect(vision(s, p).image?.sphere).toBe(1);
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
