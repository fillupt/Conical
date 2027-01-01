import { type Rx, residualRx, sphericalEquivalent, toPowerVector } from "./optics";

// Equal weight per eye. Half a dioptre RMS across principal powers costs 25 points.
export function accuracy(truth: Rx, trial: Rx) {
  const { M, J0, J45 } = toPowerVector(residualRx(truth, trial, null));
  return Math.max(0, Math.round(100 - 50 * Math.hypot(M, J0, J45)));
}
export function duochrome(rx: Rx) {
  const error = sphericalEquivalent(rx);
  return Math.abs(error) <= 0.125
    ? "Both sides look equally clear."
    : error < 0
      ? "The letters on red look clearer."
      : "The letters on green look clearer.";
}
