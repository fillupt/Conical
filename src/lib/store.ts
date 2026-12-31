import { automatic, type Accommodation } from "./accommodation";
import { simulate } from "./simulation";
import { create } from "zustand";
import {
  type JccMode,
  type Rx,
  CYL_MAX,
  CYL_MIN,
  SPHERE_MAX,
  SPHERE_MIN,
  clamp,
  snapAxis,
  snapQuarter,
} from "@/lib/optics";

export type Preset = {
  id: string;
  name: string;
  hint: string;
  available?: number;
  left?: Rx;
  patient: Rx;
  correction: Rx;
};

const ds = (sphere: number, cylinder = 0, axis = 180) => ({ sphere, cylinder, axis });
export const PRESETS: Preset[] = [
  {
    id: "unknown",
    name: "Unknown A",
    hint: "Compare the eyes independently.",
    patient: ds(-1.5, -0.75, 170),
    left: ds(1.25, -0.5, 35),
    correction: ds(0),
  },
  {
    id: "unknown-b",
    name: "Unknown B",
    hint: "Compare maximum plus between eyes.",
    patient: ds(1.75),
    left: ds(-0.75, -1, 90),
    correction: ds(0),
    available: 0.5,
  },
  {
    id: "fog",
    name: "Fog and defog",
    hint: "Find maximum plus for best focus, then test an extra minus step.",
    patient: ds(-3),
    correction: ds(-3),
  },
  {
    id: "over",
    name: "Over-minused myope",
    hint: "Add plus until clear focus no longer requires accommodation.",
    patient: ds(-2),
    correction: ds(-3),
  },
  {
    id: "latent",
    name: "Accommodating hyperope",
    hint: "Uncover the hyperopia masked by accommodation. Try adding plus.",
    patient: ds(2),
    correction: ds(0),
  },
  {
    id: "limited",
    name: "Reduced accommodation",
    hint: "Explore what happens when the demand exceeds 0.75 D.",
    available: 0.75,
    patient: ds(2),
    correction: ds(0),
  },
  {
    id: "refine",
    name: "Astigmatic refinement",
    hint: "Refine cylinder power while keeping the circle of least confusion on the retina.",
    patient: { ...ds(-1), cylinder: -2 },
    correction: { ...ds(-1.5), cylinder: -1 },
  },
  {
    id: "emmetrope",
    name: "Emmetrope",
    hint: "No error — point focus on the retina",
    patient: { sphere: 0, cylinder: 0, axis: 180 },
    correction: { sphere: 0, cylinder: 0, axis: 180 },
  },
  {
    id: "myope",
    name: "Myope",
    hint: "Spherical myope, −2.00 DS",
    patient: { sphere: -2, cylinder: 0, axis: 180 },
    correction: { sphere: 0, cylinder: 0, axis: 180 },
  },
  {
    id: "sma",
    name: "Simple myopic",
    hint: "WTR astigmatism, one line on the retina",
    patient: { sphere: 0, cylinder: -1.5, axis: 180 },
    correction: { sphere: 0, cylinder: 0, axis: 180 },
  },
  {
    id: "cma",
    name: "Compound myopic",
    hint: "Both lines in front of the retina",
    patient: { sphere: -1.5, cylinder: -1, axis: 180 },
    correction: { sphere: -1.5, cylinder: 0, axis: 180 },
  },
  {
    id: "mixed",
    name: "Mixed",
    hint: "One line either side — COLC on the retina if SE is plano",
    patient: { sphere: 0.75, cylinder: -2, axis: 45 },
    correction: { sphere: 0, cylinder: 0, axis: 45 },
  },
  {
    id: "cha",
    name: "Compound hyperopic",
    hint: "Both lines behind the retina",
    patient: { sphere: 1.5, cylinder: -1, axis: 90 },
    correction: { sphere: 0, cylinder: 0, axis: 90 },
  },
  {
    id: "axis-off",
    name: "Axis error",
    hint: "Power is right, axis is 20° off — try JCC axis",
    patient: { sphere: -1, cylinder: -2, axis: 180 },
    correction: { sphere: -1, cylinder: -2, axis: 160 },
  },
  {
    id: "power-off",
    name: "Power error",
    hint: "Axis is right, cylinder is 0.75 D short — try JCC power",
    patient: { sphere: -1, cylinder: -1.5, axis: 90 },
    correction: { sphere: -1, cylinder: -0.75, axis: 90 },
  },
];

type Fields = "patient" | "correction";

export type Eye = "R" | "L";
type EyeState = {
  patient: Rx;
  correction: Rx;
  reference: Rx | null;
  anchor: number;
  step: number;
  compensate: boolean;
};

export type WorkbenchState = EyeState & {
  eye: Eye;
  other: EyeState;
  pupil: number;
  preview: boolean;
  selectEye: (eye: Eye) => void;
  setPupil: (mm: number) => void;
  save: (clear?: boolean) => void;
  present: (face: 0 | 1) => void;
  compare: () => void;

  jccMode: JccMode;
  jccPower: number;
  jccFlip: 0 | 1;
  showGuide: boolean;
  activePreset: string;
  accommodation: Accommodation;
  configure: (patch: Partial<Accommodation>) => void;

  toggleCompensation: () => void;
  confirm: () => void;
  setSphere: (which: Fields, next: number) => void;
  setCylinder: (which: Fields, next: number) => void;
  setAxis: (which: Fields, next: number) => void;
  setJccMode: (mode: JccMode) => void;
  setJccPower: (p: number) => void;
  flipJcc: () => void;
  setJccFlip: (f: 0 | 1) => void;
  setShowGuide: (v: boolean) => void;
  applyPreset: (id: string) => void;
  matchPatient: () => void;
  zeroCorrection: () => void;
};

export function boundRx(rx: Rx): Rx {
  return {
    sphere: clamp(snapQuarter(rx.sphere), SPHERE_MIN, SPHERE_MAX),
    cylinder: clamp(snapQuarter(rx.cylinder), CYL_MIN, CYL_MAX),
    axis: snapAxis(rx.axis),
  };
}

// A wrong step leaves the last checkpoint available for recovery.
export const sequence = [-3, -2, -2.25, -2.5, -2.75, -3, -3.25, -3];
function caseState(id: string) {
  const p = PRESETS.find((p) => p.id === id) ?? PRESETS[0];
  const jccMode: JccMode =
    p.id === "axis-off" ? "axis" : p.id === "power-off" || p.id === "refine" ? "power" : "off";
  return {
    eye: "R" as Eye,
    other: {
      patient: boundRx(p.left ?? p.patient),
      correction: boundRx(p.correction),
      reference: null,
      anchor: p.correction.cylinder,
      step: 0,
      compensate: false,
    },
    reference: null,
    preview: false,
    pupil: 4,
    patient: boundRx(p.patient),
    correction: boundRx(p.correction),
    activePreset: p.id,
    accommodation: { ...automatic, available: p.available ?? 4 },
    jccMode,
    jccPower: 0.25,
    jccFlip: 0 as const,
    anchor: p.correction.cylinder,
    compensate: false,
    step: 0,
  };
}
export function compensation(delta: number) {
  return -Math.trunc(delta / 0.5) * 0.25;
}

export const useWorkbench = create<WorkbenchState>((set, get) => ({
  ...caseState("fog"),
  showGuide: false,
  selectEye: (eye) => {
    const { eye: current, patient, correction, reference, anchor, step, compensate, other } = get();
    if (current !== eye)
      set({
        ...other,
        eye,
        other: { patient, correction, reference, anchor, step, compensate },
        preview: false,
        jccMode: "off",
        jccFlip: 0,
      });
  },
  setPupil: (mm) => set({ pupil: clamp(Math.round(mm * 2) / 2, 2, 7) }),
  save: (clear) => set({ reference: clear ? null : { ...get().correction }, preview: false }),
  present: (face) =>
    get().jccMode === "off"
      ? set({ preview: !!get().reference && face === 0 })
      : set({ jccFlip: face }),
  compare: () => {
    const s = get();
    s.present(s.jccMode === "off" ? (s.preview ? 1 : 0) : s.jccFlip ? 0 : 1);
  },
  configure: (patch) => {
    const a = { ...get().accommodation, ...patch };
    a.available = clamp(snapQuarter(a.available), 0, 12);
    a.manual = clamp(snapQuarter(a.manual), 0, a.available);
    if (a.available !== get().accommodation.available)
      set({ accommodation: a, step: 0, other: { ...get().other, step: 0 } });
    else set({ accommodation: a });
  },
  confirm: () => {
    const s = get();
    const result = simulate(s);
    if (
      s.activePreset === "fog" &&
      s.step === 0 &&
      s.patient.sphere === -3 &&
      !s.patient.cylinder &&
      !s.correction.cylinder &&
      s.jccMode === "off" &&
      s.accommodation.mode === "automatic" &&
      s.accommodation.available >= 0.25 &&
      !result.response &&
      !result.accommodated.sphere
    )
      set({ step: 1 });
  },
  setSphere: (which, next) => {
    const s = get();
    const rx = boundRx({ ...s[which], sphere: next });
    if (which === "patient") return set({ patient: rx, step: 0 });
    const result = simulate({ ...s, correction: rx });
    const i = s.step;
    const expectedResponse = i === 6 ? 0.25 : 0;
    const reached =
      s.accommodation.mode === "automatic" &&
      i > 0 &&
      rx.sphere === sequence[i] &&
      s.correction.sphere === sequence[i - 1] &&
      result.response === expectedResponse;
    set({
      preview: false,
      correction: rx,
      anchor: rx.cylinder,
      step: reached ? i + 1 : i === sequence.length ? 0 : i,
    });
  },
  toggleCompensation: () =>
    set((s) => ({ compensate: !s.compensate, anchor: s.correction.cylinder })),
  setCylinder: (which, next) => {
    const s = get();
    const rx = boundRx({ ...s[which], cylinder: next });
    if (which === "patient") return set({ patient: rx, step: 0 });
    const change = rx.cylinder - s.anchor;
    const adjust = s.compensate ? compensation(change) : 0;
    if (rx.sphere + adjust > SPHERE_MAX || rx.sphere + adjust < SPHERE_MIN) return;
    rx.sphere += adjust;
    set({ preview: false, correction: rx, step: 0, anchor: s.anchor - 2 * adjust });
  },
  setAxis: (which, axis) => set({ preview: false, [which]: boundRx({ ...get()[which], axis }) }),
  setJccMode: (jccMode) => set({ preview: false, jccMode, jccFlip: 0, step: 0 }),
  setJccPower: (jccPower) => set({ jccPower }),
  flipJcc: () => set({ jccFlip: get().jccFlip === 0 ? 1 : 0 }),
  setJccFlip: (jccFlip) => set({ jccFlip }),
  setShowGuide: (showGuide) => set({ showGuide }),
  applyPreset: (id) => set(caseState(id)),
  matchPatient: () =>
    set({
      preview: false,
      correction: { ...get().patient },
      anchor: get().patient.cylinder,
      step: 0,
    }),
  zeroCorrection: () => set({ preview: false, correction: ds(0), anchor: 0, step: 0 }),
}));
