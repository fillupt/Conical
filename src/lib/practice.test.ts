import { describe, it, expect } from "vitest";
import {
  advance,
  begin,
  comparison,
  opticalInput,
  snapshot,
  type Action,
  type Session,
} from "./practice";
import { cases } from "./cases";
import { preference } from "./preference";
import { accuracy, report } from "./assessment";
import { transposeRx, sphericalEquivalent as mse } from "./optics";
import { presentations } from "./simulation";

const rx = (sphere: number, cylinder = 0, axis = 180) => ({ sphere, cylinder, axis });
function run(s: Session, ...actions: Action[]) {
  return actions.reduce(advance, s);
}
function ask(s: Session) {
  return run(s, { type: "present", face: 0 }, { type: "present", face: 1 }, { type: "ask" });
}
function sphere(s: Session, delta: number, face: 0 | 1) {
  return advance(ask(advance(s, { type: "quick", delta })), { type: "keep", face });
}
describe("deterministic patient", () => {
  it("names the preferred view in presentation order", () => {
    expect(preference(rx(0), rx(0.5), 4).message).toContain("view 1");
    expect(preference(rx(0.2), rx(0), 4).message).toContain("view 2");
  });
  it("detects small and severe differences", () => {
    expect(preference(rx(0), rx(0.09), 4).preference).toBe("equal");
    expect(preference(rx(0.1), rx(0), 4).strength).toBe("slight");
    expect(preference(rx(0.25), rx(0), 4).strength).toBe("definite");
    expect(preference(rx(-3), rx(3.01), 4).preference).toBe("both-blurred");
    expect(preference(rx(0.25, -1.25, 45), transposeRx(rx(0.25, -1.25, 45)), 4).preference).toBe(
      "equal",
    );
  });
  it.each([0, 1, 2])("uses available accommodation in case %i", (i) => {
    const s = ask(advance(begin(cases[i]), { type: "quick", delta: 0.25 }));
    expect(s.answer?.preference).toBe(i === 2 ? "second" : "equal");
    const [a, b] = comparison(s.record, snapshot(s));
    expect(a.response - b.response).toBeCloseTo(i === 2 ? 0 : 0.25);
  });
  it("responds symmetrically to reversal", () => {
    expect(preference(rx(0.2), rx(0), 4).preference).toBe("second");
    expect(preference(rx(0), rx(0.2), 4).preference).toBe("first");
  });
  it.each(["axis", "power"] as const)("reverses the JCC %s preference", (mode) => {
    const s = begin(cases[3]);
    const f = (value: number) =>
      ask(
        run(
          s,
          { type: "edit", field: "axis", value: 180 },
          { type: "edit", field: mode === "axis" ? "axis" : "cylinder", value },
          { type: "mode", mode },
        ),
      ).answer!.preference;
    const endpoint = mode === "axis" ? 180 : -2;
    const d = mode === "axis" ? 10 : 0.5;
    expect(f(endpoint)).toBe("equal");
    expect([f(endpoint - d), f(endpoint + d)].sort()).toEqual(["first", "second"]);
  });
});
describe("practice state", () => {
  it("guards questions and invalidates changed comparisons", () => {
    const one = advance(begin(cases[0]), { type: "quick", delta: 0.25 });
    expect(advance(one, { type: "ask" }).answer).toBeUndefined();
    const both = ask(one);
    expect(advance(both, { type: "ask" })).toBe(both);
    expect(advance(both, { type: "view", view: "patient" }).answer).toEqual(both.answer);
    for (const change of [
      { type: "target", target: { ...both.target, seed: 25 } },
      { type: "edit", field: "axis", value: 90 },
      { type: "eye", eye: "L" },
      { type: "repeat" },
    ] as Action[]) {
      const invalid = advance(both, change);
      expect(invalid.answer).toBeUndefined();
      expect(invalid.seen).toBe(0);
    }
    expect(ask(advance(both, { type: "repeat" })).answer).toEqual(both.answer);
    const jcc = ask(advance(begin(cases[3]), { type: "mode", mode: "power" }));
    expect(advance(jcc, { type: "strength", power: 0.5 }).answer).toBeUndefined();
  });
  it("requires resolved comparisons and both endpoints and protects submissions", () => {
    const s = advance(begin(cases[0]), { type: "save" });
    expect(advance(s, { type: "finish" }).eyes.R.finished).toBe(false);
    const r = run(s, { type: "keep", face: 0 }, { type: "mode", mode: "axis" }, { type: "finish" });
    expect(r.jccMode).toBe("off");
    expect(advance(r, { type: "submit" }).submitted).toBe(false);
    const both = run(r, { type: "eye", eye: "L" }, { type: "finish" });
    const changed = advance(both, { type: "edit", field: "sphere", value: -1 });
    expect(changed.eyes.L.finished).toBe(false);
    const final = advance(both, { type: "submit" });
    expect(advance(final, { type: "plano" })).toBe(final);
  });
  it("supports undo, independent eyes and replay", () => {
    const original = begin(cases[0]);
    const session = sphere(original, 0.5, 1);
    const next = run(
      session,
      { type: "eye", eye: "L" },
      { type: "plano" },
      { type: "eye", eye: "R" },
      { type: "undo" },
    );
    expect(next.eyes.R.correction).toEqual(original.eyes.R.correction);
    expect(next.eyes.L.correction.sphere).toBe(0);
    expect(next.history.at(-1)?.action).toBe("Undo");
    const question = next.history.find((e) => e.answer)!;
    expect(presentations(opticalInput(next.record, question)).active.correction.sphere).toBe(-2);
  });
});
describe("assessment", () => {
  it("distinguishes residual power and accounts for cylinder magnitude", () => {
    const a = rx(-2, -3, 90);
    expect(accuracy(a, transposeRx(a)).prescriptionScore).toBe(60);
    expect(accuracy(a, rx(-2, -3, 95)).cylinder).toBeLessThan(
      accuracy(rx(-2, -0.5, 90), rx(-2, -0.5, 95)).cylinder,
    );
    expect(accuracy(rx(-2), rx(-2.75)).sphere).toBe(6);
  });
  it("flags a clear over-minused eye and does not reward repeated questions", () => {
    const s = begin(cases[0]);
    const complete = run(
      s,
      { type: "finish" },
      { type: "eye", eye: "L" },
      { type: "finish" },
      { type: "submit" },
    );
    expect(report(complete).classification).toBe("Endpoint requires review");
    expect(report(complete).R.accommodationUsed).toBe(0.5);
    const one = ask(advance(s, { type: "quick", delta: 0.25 }));
    expect(report(ask(advance(one, { type: "repeat" })))).toEqual(report(one));
  });
  it.each(cases)("finishes case $id with both endpoints and full technique credit", (record) => {
    let s = begin(record);
    for (const eye of ["R", "L"] as const) {
      s = advance(s, { type: "eye", eye });
      const { patient, objective } = record.eyes[eye];
      // Fog by an additional 0.75 D beyond the relaxed mean, then defog.
      const endpoint = mse(patient) - objective.cylinder / 2;
      s = advance(s, { type: "edit", field: "sphere", value: endpoint + 0.75 });
      for (let step = 0; step < 3; step++) s = sphere(s, -0.25, 1);
      if (patient.cylinder) {
        s = ask(advance(s, { type: "mode", mode: "axis" }));
        s = ask(advance(s, { type: "edit", field: "axis", value: patient.axis }));
        expect(s.answer?.preference).toBe("equal");
        s = ask(advance(s, { type: "mode", mode: "power" }));
        s = ask(
          run(s, { type: "toggle" }, { type: "edit", field: "cylinder", value: patient.cylinder }),
        );
        expect(s.answer?.preference).toBe("equal");
        s = advance(s, { type: "mode", mode: "off" });
      }
      const check = ask(advance(s, { type: "quick", delta: 0.25 }));
      expect(check.answer?.preference).toBe("first");
      s = run(check, { type: "keep", face: 0 }, { type: "finish" });
    }
    s = advance(s, { type: "submit" });
    expect(s.submitted).toBe(true);
    expect(report(s).score).toBe(100);
  });
});
it("credits staged manual compensation but detects an uncompensated retest", () => {
  const start = run(
    begin(cases[4]),
    { type: "mode", mode: "power" },
    { type: "edit", field: "cylinder", value: -1.5 },
  );
  const balanced = ask(advance(start, { type: "edit", field: "sphere", value: -1 }));
  expect(report(balanced).R.criteria[4].met).toBe(true);
  expect(report(ask(start)).R.criteria[4].met).toBe(false);
});
it("preserves half-step cylinder compensation after keeping a reference or undoing a change", () => {
  const s = run(
    begin(cases[4]),
    { type: "toggle" },
    { type: "edit", field: "cylinder", value: -1.25 },
  );
  const proposed = ask(advance(s, { type: "quick", delta: 0.25 }));
  const keep = advance(proposed, { type: "keep", face: 0 });
  const undo = run(proposed, { type: "keep", face: 1 }, { type: "undo" });
  for (const x of [keep, undo]) {
    const final = advance(x, { type: "edit", field: "cylinder", value: -1.5 });
    expect(final.eyes.R.correction).toEqual(cases[4].eyes.R.patient);
  }
});
it("recognises a bracketed axis reversal and a sphere recheck after the last change", () => {
  const s = ask(advance(begin(cases[3]), { type: "mode", mode: "axis" }));
  const reversed = ask(advance(s, { type: "edit", field: "axis", value: 5 }));
  expect(report(reversed).R.criteria[2].met).toBe(true);
  expect(report(reversed).R.criteria[5].met).toBe(false);
  const checked = sphere(advance(reversed, { type: "mode", mode: "off" }), 0.25, 0);
  expect(report(checked).R.criteria[5].met).toBe(true);
});
