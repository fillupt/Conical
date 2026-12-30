import { clamp, CLINICAL_EPS as eps, sphericalEquivalent, sturmOf, type Rx } from "./optics";

export type Accommodation = {
  mode: "off" | "automatic" | "manual";
  available: number;
  manual: number;
};
export const automatic: Accommodation = { mode: "automatic", available: 4, manual: 0 };

// Ideal distance eye. Accommodation adds power to the eye, reducing the Rx still needed.
export function accommodate(relaxed: Rx, settings: Accommodation) {
  const stimulus = Math.max(0, sphericalEquivalent(relaxed));
  const { mode, available, manual } = settings;
  const response = clamp(mode === "off" ? 0 : mode === "manual" ? manual : stimulus, 0, available);
  const accommodated = { ...relaxed, sphere: relaxed.sphere - response };
  const { se, spherical, posterior } = sturmOf(accommodated);
  let feedback: string;
  if (se >= eps)
    feedback =
      response >= available - eps
        ? "Insufficient accommodation. Positive defocus remains."
        : "Positive defocus remains at this response.";
  else if (se <= -eps)
    feedback =
      response >= eps
        ? "Accommodation has moved the mean focus in front of the retina."
        : spherical
          ? "Fogged. Focus is in front of the retina."
          : posterior.power <= -eps
            ? "Fogged. Both lines are in front of the retina."
            : "Fogged at the circle of least confusion. Astigmatism remains.";
  else if (!spherical)
    feedback =
      (response >= eps ? "Accommodation holds the" : "The") +
      " circle of least confusion on the retina. Astigmatism remains.";
  else
    feedback =
      response >= eps
        ? "Clear through accommodation. Try more plus to relax the eye."
        : "Clear focus with accommodation relaxed.";
  return { stimulus, response, remaining: available - response, accommodated, feedback };
}
