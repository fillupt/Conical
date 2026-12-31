import type { Rx } from "./optics";
import type { Eye } from "./store";

export type ClinicalCase = {
  id: string;
  age: number;
  complaint: string;
  goal: string;
  available: number;
  pupil: number;
  eyes: Record<Eye, { patient: Rx; objective: Rx }>;
};
const rx = (sphere: number, cylinder = 0, axis = 180): Rx => ({ sphere, cylinder, axis });
function patient(
  id: string,
  age: number,
  complaint: string,
  goal: string,
  available: number,
  pupil: number,
  right: Rx,
  startR: Rx,
  left: Rx,
  startL: Rx,
): ClinicalCase {
  return {
    id,
    age,
    complaint,
    goal,
    available,
    pupil,
    eyes: { R: { patient: right, objective: startR }, L: { patient: left, objective: startL } },
  };
}
export const cases = [
  patient(
    "01",
    22,
    "Road signs look a little soft.",
    "Avoid excess minus in a young myope.",
    7,
    4,
    rx(-2),
    rx(-2.5),
    rx(-1.5),
    rx(-1.75),
  ),
  patient(
    "02",
    19,
    "My eyes feel tired after studying.",
    "Uncover hyperopia hidden by accommodation.",
    8,
    4.5,
    rx(2),
    rx(1.25),
    rx(1.5),
    rx(0.75),
  ),
  patient(
    "03",
    54,
    "I struggle to read signs in the distance.",
    "Recognise the limits of reduced accommodation.",
    0.5,
    3.5,
    rx(2.25),
    rx(1.5),
    rx(1.75),
    rx(1),
  ),
  patient(
    "04",
    26,
    "Some letters have a faint shadow.",
    "Refine the axis of with-the-rule astigmatism.",
    5,
    4,
    rx(-1, -2, 180),
    rx(-1, -2, 165),
    rx(-0.5, -1.5, 5),
    rx(-0.5, -1.5, 15),
  ),
  patient(
    "05",
    45,
    "My distance glasses do not seem quite right.",
    "Refine against-the-rule cylinder power and compensate sphere.",
    2,
    4,
    rx(-1, -1.5, 90),
    rx(-1.25, -1, 90),
    rx(-0.75, -1, 85),
    rx(-0.5, -1.5, 85),
  ),
  patient(
    "06",
    31,
    "Street names look smeared.",
    "Bracket an oblique axis reversal.",
    4,
    4.5,
    rx(-1.25, -2, 45),
    rx(-1.25, -2, 60),
    rx(-1, -1.5, 135),
    rx(-1, -1.5, 120),
  ),
  patient(
    "07",
    29,
    "Small details never look completely sharp.",
    "Maintain mean sphere during mixed astigmatism refinement.",
    5,
    4,
    rx(0.75, -2, 175),
    rx(0.5, -1.5, 165),
    rx(1, -1.5, 30),
    rx(0.75, -1, 40),
  ),
  patient(
    "08",
    36,
    "My eyes seem different when I cover one.",
    "Establish independent endpoints for asymmetric eyes.",
    3,
    4,
    rx(-2, -1, 160),
    rx(-2.25, -0.5, 150),
    rx(1.25),
    rx(0.5),
  ),
];
