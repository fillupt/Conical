import { describe, it, expect, beforeEach } from "vitest";
import { automatic, accommodate } from "./accommodation";
import { simulate } from "./simulation";
import { useWorkbench, PRESETS } from "./store";
import {
  blurAxes,
  sturmOf,
  transposeRx,
  normalizeAxis,
  plotRange,
  residualRx,
  toPowerVector,
  fromPowerVector,
} from "./optics";

const read = useWorkbench.getState;
const ds = (sphere: number, cylinder = 0, axis = 180) => ({ sphere, cylinder, axis });
const current = () => simulate(read());
const load = (id: string) => read().applyPreset(id);
beforeEach(() => load("fog"));
describe("distance optics", () => {
  it.each([0, 45, 90, 159, 180, 225])("preserves equivalent prescriptions at %i", (angle) => {
    const rx = ds(2, -3, normalizeAxis(angle));
    expect(residualRx(rx, transposeRx(rx), null)).toEqual(ds(0));
    expect(fromPowerVector(toPowerVector(rx)).axis).toBeCloseTo(rx.axis);
  });
  it.each([
    ["over", 1, 0],
    ["latent", 2, 0],
    ["limited", 0.75, 1.25],
    ["myope", 0, -2],
    ["fog", 0, 0],
  ] as const)("handles %s", (id, response, sphere) => {
    load(id);
    expect(current().response).toBe(response);
    expect(current().accommodated).toEqual(ds(sphere));
  });
  it("moves both lines equally and limits manual response", () => {
    const r = ds(2, -1, 45);
    const a = accommodate(r, { mode: "manual", manual: 3, available: 1 });
    const before = sturmOf(r),
      after = sturmOf(a.accommodated);
    expect(after.interval).toBe(before.interval);
    for (const key of ["anterior", "posterior"] as const)
      expect(before[key].power - after[key].power).toBe(1);
    expect(accommodate(r, { ...automatic, mode: "off" }).response).toBe(0);
  });
  it("keeps oblique, close and extreme foci in range", () => {
    expect(plotRange(sturmOf(ds(0.25, -0.25, 45)))).toBe(3);
    expect(plotRange(sturmOf(ds(-32, -6, 45)))).toBe(39);
    expect(sturmOf(ds(0, -0.25, 45)).anterior.line).toBe(45);
  });
  it.each([180, 90, 45])("aligns a line perpendicular to cylinder axis %i", (axis) => {
    const rx = ds(0, -1, axis);
    expect(blurAxes(rx)).toEqual({ along: 0, across: 1, angle: axis });
    expect(sturmOf(rx).posterior.line).toBe(normalizeAxis(axis + 90));
  });
  it("gives circular blur at the COLC", () => {
    const b = blurAxes(ds(0.5, -1));
    expect(b.along).toBe(b.across);
  });
  it.each(["axis", "power"] as const)("holds response during JCC %s", (mode) => {
    load("over");
    read().setJccMode(mode);
    const o = current();
    read().flipJcc();
    expect(current().response).toBe(1);
    expect(current().presented.rx).toEqual(o.alternate);
    for (const face of o.faces) {
      expect(face.sturm.se).toBeCloseTo(0);
      expect(face.sturm.interval).toBeCloseTo(0.5);
    }
    read().setJccMode("off");
    expect(current().presented.rx).toEqual(ds(0));
  });
});
describe("clinical controls", () => {
  it("compensates cumulative changes and reversals", () => {
    read().toggleCompensation();
    for (const c of [-0.25, -0.5, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0]) {
      read().setCylinder("correction", c);
      expect(Math.abs(current().presented.sturm.se)).toBeLessThanOrEqual(0.125);
    }
    expect(read().correction).toEqual(ds(-3));
  });
  it("resets compensation on a sphere change", () => {
    read().toggleCompensation();
    read().setCylinder("correction", -0.25);
    read().setSphere("correction", -2);
    read().setCylinder("correction", -0.5);
    expect(read().correction.sphere).toBe(-2);
  });
  it("requires fogging, gradual defogging and a challenge", () => {
    read().confirm();
    read().setSphere("correction", -3.25);
    expect(read().step).toBe(1);
    read().setSphere("correction", -3);
    read().setSphere("correction", -2);
    expect(current().accommodated.sphere).toBe(-1);
    expect(current().response).toBe(0);
    for (const n of [-2.25, -2.5, -2.75, -3, -3.25, -3]) {
      read().setSphere("correction", n);
      expect(current().response).toBe(n === -3.25 ? 0.25 : 0);
    }
    expect(read().step).toBe(8);
    expect(current().presented.rx).toEqual(ds(0));
  });
  it.each(PRESETS)("resets $name", (p) => {
    read().flipJcc();
    read().configure({ mode: "manual" });
    load(p.id);
    expect(read().jccFlip).toBe(0);
    expect(read().accommodation.mode).toBe("automatic");
    expect(read().correction).toEqual(p.correction);
    expect(read().step).toBe(0);
  });
});
