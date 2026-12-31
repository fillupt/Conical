import { it, expect, beforeEach, describe } from "vitest";
import { type Rx, transposeRx } from "./optics";
import { useWorkbench } from "./store";
import { presentations } from "./simulation";
import { kernel, shape } from "./psf";
import { render } from "./retinal-renderer";
const s = useWorkbench.getState;
const active = () => presentations(s()).active;
const lens = (sphere: number, cylinder = 0, axis = 180) => ({ sphere, cylinder, axis });
function image(rx: Rx) {
  const ink = new Float32Array(65 * 65);
  ink.fill(1, 65 * 30 + 12, 65 * 32);
  return render({ key: "", shape: shape(rx, 4, 3), source: { ink, width: 65, height: 65 } }).pixels;
}
function moments(rx: Rx) {
  let sum = 0,
    x2 = 0,
    y2 = 0,
    xy = 0;
  for (const { x, end, y, weight: w } of kernel(shape(rx, 4, 5))) {
    for (let i = x; i <= end; i++) {
      sum += w;
      x2 += i * i * w;
      y2 += y * y * w;
      xy += i * y * w;
    }
  }
  expect(sum).toBeCloseTo(1, 7);
  return { x2, y2, xy };
}
describe("geometric PSF", () => {
  it("renders plano ink on white", () => {
    const bytes = image(lens(0));
    expect(bytes[0]).toBe(255);
    expect(bytes[4 * 65 * 31]).toBe(0);
    expect(bytes[4 * 65 * 32]).toBe(255);
  });
  it("conserves energy and rotates defocus into canvas coordinates", () => {
    expect(moments(lens(0, -1)).x2).toBeCloseTo(0);
    expect(moments(lens(0, -1, 90)).y2).toBeCloseTo(0);
    expect(moments(lens(0, -1, 45)).xy).toBeGreaterThan(0);
    expect(moments(lens(0, -1, 135)).xy).toBeLessThan(0);
    for (const axis of [0, 45, 90, 135]) moments(lens(-0.25, -0.75, axis));
  });
  it("scales diameter with pupil in arcminutes", () => {
    expect(shape(lens(-1), 4, 1).a * 2).toBeCloseTo(13.751, 2);
    expect(shape(lens(-1), 2, 1).a * 2).toBe(shape(lens(-1), 4, 1).a);
  });
  it("preserves circular symmetry for COLC and equal absolute defocus", () => {
    const { x2, y2 } = moments(lens(0.5, -1, 67));
    expect(x2 / y2).toBeCloseTo(1, 2);
    expect(image(lens(0.5, -1, 67))).toEqual(image(lens(0.5)));
    expect(image(lens(0.5))).toEqual(image(lens(-0.5)));
  });
  it("renders equivalent prescriptions identically", () => {
    const a = lens(0.25, -1.25, 30);
    expect(image(a)).toEqual(image(transposeRx(a)));
  });
});
describe("patient presentations", () => {
  beforeEach(() => s().applyPreset("fog"));
  it("keeps saved lenses independent and compensates over-minus", () => {
    s().save();
    s().setSphere("correction", -3.5);
    const extra = active();
    expect(extra.response).toBe(0.5);
    s().present(0);
    expect(active().response).toBe(0);
    expect(active().presented.rx).toEqual(extra.presented.rx);
    s().setAxis("correction", 90);
    expect(s().preview).toBe(false);
    expect(s().reference).toEqual(lens(-3));
  });
  it("preserves eye-specific checkpoints, references and lenses", () => {
    s().confirm();
    s().setSphere("correction", -2);
    s().save();
    s().selectEye("L");
    expect(s().step).toBe(0);
    expect(s().reference).toBeNull();
    s().setSphere("correction", -3.25);
    expect(active().response).toBe(0.25);
    s().setJccMode("axis");
    s().selectEye("R");
    expect(s().step).toBe(2);
    expect(s().jccMode).toBe("off");
    expect(s().reference).toEqual(lens(-2));
    expect(active().response).toBe(0);
  });
  it("uses only the viewing eye for the shared amplitude", () => {
    s().applyPreset("unknown-b");
    expect(active().response).toBe(0.5);
    expect(active().accommodated.sphere).toBe(1.25);
    s().selectEye("L");
    expect(active().response).toBe(0);
  });
  it("reuses reference after JCC with equal endpoint images", () => {
    s().save();
    s().setJccMode("power");
    s().present(1);
    expect(image(active().presented.rx)).toEqual(image(active().alternate!));
    s().setJccMode("off");
    s().present(0);
    expect(s().preview).toBe(true);
  });
});

it("preserves a uniform interior with adaptive sampling and white edges", () => {
  const width = 240,
    height = 240;
  const source = { width, height, ink: new Float32Array(width * height).fill(1) };
  for (const radius of [8, 20, 40]) {
    const { pixels } = render({ source, key: "", shape: { a: radius, b: radius, angle: 0 } });
    expect(pixels[4 * (120 * width + 120)]).toBe(0);
    expect(pixels[0]).toBeGreaterThan(200);
  }
});
it("keeps independent cylinder compensation across eye changes", () => {
  s().applyPreset("fog");
  s().toggleCompensation();
  s().setCylinder("correction", -0.25);
  s().selectEye("L");
  expect(s().compensate).toBe(false);
  s().selectEye("R");
  s().setCylinder("correction", -0.5);
  expect(s().correction.sphere).toBe(-2.75);
});
