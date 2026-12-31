import type { Rx } from "./optics";

export type PatientResponse = {
  preference: "first" | "second" | "equal" | "both-blurred";
  strength: "none" | "slight" | "definite";
  message: string;
};
export const thresholds = { difference: 0.1, definite: 0.25, severe: 2 };
export function blur(rx: Rx, pupil: number) {
  return ((pupil / 4) * Math.hypot(rx.sphere, rx.sphere + rx.cylinder)) / Math.SQRT2;
}
export function preference(a: Rx, b: Rx, pupil: number): PatientResponse {
  const first = blur(a, pupil),
    second = blur(b, pupil);
  const delta = Math.abs(first - second) + 1e-9;
  if (delta < thresholds.difference) {
    if (Math.min(first, second) > thresholds.severe)
      return {
        preference: "both-blurred",
        strength: "none",
        message: "They’re both very blurred. I can’t tell.",
      };
    return { preference: "equal", strength: "none", message: "They look about the same." };
  }
  const choice = first < second ? "first" : "second";
  const view = choice === "first" ? 1 : 2;
  return delta < thresholds.definite
    ? {
        preference: choice,
        strength: "slight",
        message: `I think view ${view} is a little clearer.`,
      }
    : { preference: choice, strength: "definite", message: `Definitely view ${view}.` };
}
