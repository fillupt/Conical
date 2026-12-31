import { create } from "zustand";
import { cases, type ClinicalCase } from "./cases";
import { type JccMode, type Rx, SPHERE_MIN, SPHERE_MAX, formatD } from "./optics";
import { automatic } from "./accommodation";
import { presentations } from "./simulation";
import { preference, type PatientResponse } from "./preference";
import { type Eye, boundRx, compensation } from "./store";
import { initialTarget, type Target } from "./targets";

type Lens = { correction: Rx; anchor: number; compensate: boolean };
type EyeState = Lens & {
  saved: Lens | null;
  reference: Rx | null;
  finished: boolean;
  undo: Lens[];
};
type Snapshot = {
  eye: Eye;
  correction: Rx;
  reference: Rx | null;
  preview: boolean;
  target: Target;
  jccMode: JccMode;
  jccPower: number;
  jccFlip: 0 | 1;
  compensate: boolean;
};
export type RefractionEvent = Snapshot & {
  action: string;
  answer?: PatientResponse;
  committed: boolean;
};
export type Session = {
  record: ClinicalCase;
  eyes: Record<Eye, EyeState>;
  history: RefractionEvent[];
  view: "examiner" | "patient";
  seen: number;
  answer?: PatientResponse;
  submitted: boolean;
} & Pick<Snapshot, "eye" | "target" | "jccMode" | "jccPower" | "jccFlip" | "preview">;
export type Action =
  | { type: "eye"; eye: Eye }
  | { type: "target"; target: Target }
  | { type: "view"; view: Session["view"] }
  | { type: "edit"; field: keyof Rx; value: number }
  | { type: "mode"; mode: JccMode }
  | { type: "strength"; power: number }
  | { type: "present" | "keep"; face: 0 | 1 }
  | { type: "quick"; delta: number }
  | { type: "save" | "ask" | "repeat" | "undo" | "finish" | "submit" | "toggle" | "plano" };

export function snapshot(s: Session): Snapshot {
  const { eye, preview, target, jccMode, jccPower, jccFlip } = s;
  const { correction, reference, compensate } = s.eyes[eye];
  return { eye, preview, target, jccMode, jccPower, jccFlip, correction, reference, compensate };
}
export function opticalInput(record: ClinicalCase, f: Snapshot) {
  return {
    ...f,
    patient: record.eyes[f.eye].patient,
    pupil: record.pupil,
    accommodation: { ...automatic, available: record.available },
  };
}
export function comparison(record: ClinicalCase, f: Snapshot) {
  const input = opticalInput(record, f);
  return ([0, 1] as const).map(
    (face) => presentations({ ...input, jccFlip: face, preview: face === 0 }).active,
  );
}
function log(s: Session, action: string, committed = false, answer?: PatientResponse) {
  const event = { ...snapshot(s), action, committed, answer };
  return { ...s, history: [...s.history, event] };
}
export function begin(record: ClinicalCase): Session {
  function eyeState(eye: Eye): EyeState {
    const correction = record.eyes[eye].objective;
    return {
      correction,
      saved: null,
      reference: null,
      anchor: correction.cylinder,
      compensate: false,
      finished: false,
      undo: [],
    };
  }
  const s: Session = {
    record,
    eyes: { R: eyeState("R"), L: eyeState("L") },
    eye: "R",
    history: [],
    view: "examiner",
    submitted: false,
    target: initialTarget,
    seen: 0,
    preview: false,
    jccMode: "off",
    jccPower: 0.25,
    jccFlip: 0,
  };
  const right = log(s, "Objective", true);
  return { ...log({ ...right, eye: "L" }, "Objective", true), eye: "R" };
}
export function advance(s: Session, a: Action): Session {
  if (s.submitted) return s;
  const e = s.eyes[s.eye];
  const paired = s.jccMode !== "off" || !!e.reference;
  const clean = { ...s, answer: undefined, seen: 0 };
  function update(
    patch: Partial<EyeState>,
    action: string,
    committed = false,
    extra: Partial<Session> = {},
  ) {
    return log(
      { ...clean, preview: false, ...extra, eyes: { ...s.eyes, [s.eye]: { ...e, ...patch } } },
      action,
      committed,
    );
  }
  function commit(rx: Rx, action: string, anchor = rx.cylinder) {
    const prev = { correction: e.correction, anchor: e.anchor, compensate: e.compensate };
    const changed = (Object.keys(rx) as (keyof Rx)[]).some((k) => rx[k] !== e.correction[k]);
    if (!changed) return s;
    return update(
      {
        correction: rx,
        anchor,
        finished: false,

        undo: !e.reference ? [...e.undo, prev] : e.undo,
      },
      action,
      !e.reference,
    );
  }
  switch (a.type) {
    case "view":
      return { ...s, view: a.view };
    case "target":
      return log({ ...clean, target: a.target }, "Target");
    case "eye":
      return a.eye === s.eye
        ? s
        : log({ ...clean, eye: a.eye, jccMode: "off", jccFlip: 0, preview: false }, "Select eye");
    case "toggle":
      return update(
        { compensate: !e.compensate, anchor: e.correction.cylinder },
        e.compensate ? "Manual compensation" : "Auto compensation",
      );
    case "edit": {
      const rx = boundRx({ ...e.correction, [a.field]: a.value });
      let anchor = a.field === "sphere" ? rx.cylinder : e.anchor;
      if (a.field === "cylinder" && e.compensate) {
        const adjust = compensation(rx.cylinder - anchor);
        rx.sphere += adjust;
        anchor -= 2 * adjust;
        if (rx.sphere > SPHERE_MAX || rx.sphere < SPHERE_MIN) return s;
      }
      return commit(
        rx,
        a.field === "axis" ? "Axis" : a.field === "sphere" ? "Sphere" : "Cylinder",
        anchor,
      );
    }
    case "plano":
      return commit({ sphere: 0, cylinder: 0, axis: 180 }, "Plano");
    case "mode":
      return e.reference ? s : log({ ...clean, jccMode: a.mode, jccFlip: 0 }, "JCC " + a.mode);
    case "strength":
      return log({ ...clean, jccPower: a.power }, "JCC ±" + a.power);
    case "save":
    case "quick": {
      if (paired) return s;
      const reference = e.correction;
      const correction =
        a.type === "quick" ? { ...reference, sphere: reference.sphere + a.delta } : reference;
      if (correction.sphere > SPHERE_MAX || correction.sphere < SPHERE_MIN) return s;
      return update(
        {
          saved: { correction: reference, anchor: e.anchor, compensate: e.compensate },
          anchor: a.type === "quick" ? correction.cylinder : e.anchor,
          reference,
          correction,
          finished: false,
        },
        a.type === "quick" ? "Compare " + formatD(a.delta) : "Save 1",
        false,
        { preview: true, seen: 1 },
      );
    }
    case "present": {
      if (!paired) return s;
      return log(
        {
          ...s,
          seen: s.seen | (1 << a.face),
          ...(e.reference ? { preview: a.face === 0 } : { jccFlip: a.face }),
        },
        "Show " + (a.face + 1),
      );
    }
    case "ask": {
      if (!paired || s.seen !== 3 || s.answer) return s;
      const [first, second] = comparison(s.record, snapshot(s));
      const answer = preference(first.presented.rx, second.presented.rx, s.record.pupil);
      return log({ ...s, answer }, "Ask patient", false, answer);
    }
    case "repeat":
      return paired ? log(clean, "Repeat") : s;
    case "keep": {
      if (!e.saved) return s;
      const changed = (Object.keys(e.correction) as (keyof Rx)[]).some(
        (k) => e.correction[k] !== e.saved!.correction[k],
      );
      const keepSecond = a.face === 1 && changed;
      const undo = keepSecond ? [...e.undo, e.saved] : e.undo;
      const retained = keepSecond
        ? { correction: e.correction, anchor: e.anchor, compensate: e.compensate }
        : e.saved;
      return update(
        { ...retained, reference: null, saved: null, undo, finished: false },
        "Keep " + (a.face + 1),
        true,
      );
    }
    case "undo": {
      const prev = e.undo.at(-1);
      return !prev || e.reference
        ? s
        : update({ ...prev, undo: e.undo.slice(0, -1), finished: false }, "Undo", true);
    }
    case "finish":
      return e.reference
        ? s
        : update({ finished: true }, "Finish eye", true, { jccMode: "off", jccFlip: 0 });
    case "submit":
      return s.eyes.R.finished && s.eyes.L.finished
        ? { ...s, submitted: true, jccMode: "off", answer: undefined }
        : s;
  }
}
type PracticeStore = {
  running: boolean;
  close: () => void;
  session: Session;
  start: (record: ClinicalCase) => void;
  dispatch: (a: Action) => void;
};
export const usePractice = create<PracticeStore>((set) => ({
  running: false,
  close: () => set({ running: false }),
  session: begin(cases[0]),
  start: (record) => set({ running: true, session: begin(record) }),
  dispatch: (a) => set(({ session }) => ({ session: advance(session, a) })),
}));
