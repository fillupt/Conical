import { accommodate, type Accommodation } from "./accommodation";
import { residualRx, jccRx, sturmOf, type Rx, type JccMode } from "./optics";

type Input = {
  patient: Rx;
  correction: Rx;
  accommodation: Accommodation;
  jccMode: JccMode;
  jccPower: number;
  jccFlip: 0 | 1;
};

export function simulate({
  patient,
  correction,
  accommodation,
  jccMode,
  jccPower,
  jccFlip,
}: Input) {
  const relaxed = residualRx(patient, correction, null);
  const focus = accommodate(relaxed, accommodation);
  // Hold accommodation constant across both zero-SE presentations.
  function present(face: 0 | 1) {
    const lens = jccRx(correction.axis, jccMode, jccPower, face);
    const withoutResponse = residualRx(patient, correction, lens);
    const rx = { ...withoutResponse, sphere: withoutResponse.sphere - focus.response };
    return { rx, withoutResponse, sturm: sturmOf(rx), ghost: sturmOf(withoutResponse) };
  }
  const faces = [present(0), present(1)];
  return {
    patient,
    correction,
    relaxed,
    ...focus,
    faces,
    presented: faces[jccFlip],
    alternate: jccMode === "off" ? null : faces[1 - jccFlip].rx,
  };
}
export type OpticalState = ReturnType<typeof simulate>;

export function presentations(s: Input & { reference: Rx | null; preview: boolean }) {
  const live = simulate(s);
  if (s.jccMode !== "off") return { active: live, other: live.alternate };
  if (!s.reference) return { active: live, other: null };
  const saved = simulate({ ...s, correction: s.reference });
  return s.preview
    ? { active: saved, other: live.presented.rx }
    : { active: live, other: saved.presented.rx };
}
