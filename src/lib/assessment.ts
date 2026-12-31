import { residualRx, sphericalEquivalent as mse, type Rx } from "./optics";
import type { Eye } from "./store";
import type { RefractionEvent, Session } from "./practice";
import { accommodate, automatic } from "./accommodation";

const epsilon = 1e-7;
const same = (a: Rx, b: Rx) => {
  const r = residualRx(a, b, null);
  return Math.abs(r.sphere) < epsilon && Math.abs(r.cylinder) < epsilon;
};
const sameCylinder = (a: Rx, b: Rx) => Math.abs(residualRx(a, b, null).cylinder) < epsilon;
export const rubric = {
  sphere: [0.125, 0.25, 0.5, 0.75],
  cylinder: [0.25, 0.5, 0.75, 1],
  scores: [30, 24, 15, 6, 0],
  warning: 0.5,
};
function points(value: number, limits: number[]) {
  const band = limits.findIndex((limit) => Math.abs(value) <= limit + epsilon);
  return rubric.scores[band < 0 ? limits.length : band];
}
export function accuracy(patient: Rx, trial: Rx) {
  const residual = residualRx(patient, trial, null);
  const mean = mse(residual);
  const sphere = points(mean, rubric.sphere),
    cylinder = points(residual.cylinder, rubric.cylinder);
  return {
    residual,
    mean,
    sphere,
    cylinder,
    prescriptionScore: sphere + cylinder,
    warning: mean >= rubric.warning - epsilon,
  };
}

function jccEndpoint(events: RefractionEvent[], mode: "axis" | "power") {
  const checks = events.filter(
    (e) => e.jccMode === mode && e.answer && Math.abs(e.correction.cylinder) > epsilon,
  );
  return checks.some((e, i) => {
    const p = e.answer!.preference;
    if (p === "equal") return true;
    const previous = checks[i - 1];
    if (!previous || previous.jccPower !== e.jccPower) return false;
    const q = previous.answer!.preference;
    const a = e.correction,
      b = previous.correction;
    const distance = Math.abs(a.axis - b.axis);
    const changed =
      mode === "axis"
        ? a.cylinder === b.cylinder && distance > 0 && Math.min(distance, 180 - distance) <= 30
        : a.axis === b.axis && a.cylinder !== b.cylinder;
    return changed && ((p === "first" && q === "second") || (p === "second" && q === "first"));
  });
}
export function assess(s: Session, eye: Eye) {
  const patient = s.record.eyes[eye].patient;
  const trial = s.eyes[eye].correction;
  const result = accuracy(patient, trial);
  const accommodationUsed = accommodate(result.residual, {
    ...automatic,
    available: s.record.available,
  }).response;
  const events = s.history.filter((e) => e.eye === eye);
  const astig = Math.abs(patient.cylinder) > epsilon;
  let fog = -1,
    fine = false,
    lastCylinder = -1,
    lastJcc = -1,
    maximum = false;
  let prior = events[0].correction;
  let baseline: number | undefined;
  let stable = true;
  // Assess staged cylinder compensation at the next comparison or endpoint,
  // allowing a manual sphere step between cylinder adjustment and retest.
  for (const [i, e] of events.entries()) {
    const lens = e.correction;
    if (e.jccMode !== "off" && e.answer) lastJcc = i;
    if (e.committed) {
      if (!sameCylinder(lens, prior)) lastCylinder = i;
      if (lens.cylinder !== prior.cylinder) baseline ??= mse(prior);
      prior = lens;
      if (fog < 0 && mse(patient) - mse(lens) <= -0.5 + epsilon) fog = i;
    }
    if (baseline !== undefined && (e.answer || e.action === "Finish eye")) {
      if (Math.abs(mse(prior) - baseline) > 0.125 + epsilon) stable = false;
      if (e.jccMode === "off") baseline = undefined;
    }
    if (!e.answer || !e.reference || e.jccMode !== "off") continue;
    const ref = e.reference;
    if (!sameCylinder(ref, lens)) continue;
    const delta = mse(lens) - mse(ref);
    if (Math.abs(Math.abs(delta) - 0.25) > epsilon) continue;
    if (
      fog >= 0 &&
      i > fog &&
      Math.min(Math.abs(mse(patient) - mse(lens)), Math.abs(mse(patient) - mse(ref))) <=
        0.25 + epsilon
    )
      fine = true;
    const lower = delta > 0 ? ref : lens;
    if (same(lower, trial) && e.answer.preference === (delta > 0 ? "first" : "second"))
      maximum = true;
  }
  const recheck =
    (lastCylinder >= 0 || lastJcc >= 0) &&
    events.some(
      (e, i) =>
        i > (lastCylinder >= 0 ? lastCylinder : lastJcc) &&
        !!e.answer &&
        !!e.reference &&
        sameCylinder(e.reference, e.correction) &&
        !same(e.reference, e.correction),
    );
  const criteria = [
    { label: "Establish fog", weight: 8, met: fog >= 0 },
    { label: "Compare 0.25 D steps near focus after fogging", weight: 6, met: fine },
    {
      label: "Find JCC axis equality or reversal",
      weight: 5,
      met: jccEndpoint(events, "axis"),
      skip: !astig,
    },
    {
      label: "Find JCC power equality or reversal",
      weight: 5,
      met: jccEndpoint(events, "power"),
      skip: !astig,
    },
    {
      label: "Maintain spherical equivalent",
      weight: 4,
      met: stable && events.some((e) => e.answer && e.jccMode === "power"),
      skip: !astig,
    },
    { label: "Recheck sphere after cylinder refinement", weight: 4, met: recheck, skip: !astig },
    { label: "Confirm that +0.25 D worsens clarity at the endpoint", weight: 8, met: maximum },
  ];
  const applied = criteria.filter((c) => !c.skip);
  const techniqueScore = Math.round(
    (40 * applied.reduce((v, c) => v + (c.met ? c.weight : 0), 0)) /
      applied.reduce((v, c) => v + c.weight, 0),
  );
  return {
    ...result,
    techniqueScore,
    criteria,
    accommodationUsed,
    assisted: events.some((e) => e.compensate),
    total: result.prescriptionScore + techniqueScore,
  };
}
export function report(s: Session) {
  const R = assess(s, "R"),
    L = assess(s, "L");
  const score = (R.total + L.total) / 2;
  const classification =
    R.warning || L.warning
      ? "Endpoint requires review"
      : score >= 85
        ? "Proficient"
        : score >= 70
          ? "Developing"
          : "Requiring further practice";
  return { R, L, score, classification };
}
