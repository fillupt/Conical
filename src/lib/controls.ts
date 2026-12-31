import { createContext, useContext } from "react";
import { useWorkbench, type WorkbenchState } from "./store";
import { opticalInput, snapshot, type Action, type Session } from "./practice";

type Controls = Pick<
  WorkbenchState,
  | "eye"
  | "selectEye"
  | "patient"
  | "correction"
  | "reference"
  | "preview"
  | "pupil"
  | "accommodation"
  | "compensate"
  | "anchor"
  | "toggleCompensation"
  | "setAxis"
  | "setCylinder"
  | "setSphere"
  | "zeroCorrection"
  | "jccMode"
  | "jccPower"
  | "jccFlip"
  | "setJccMode"
  | "setJccPower"
  | "flipJcc"
  | "present"
  | "compare"
  | "save"
>;
export function practiceControls(s: Session, send: (action: Action) => void): Controls {
  const f = snapshot(s);
  const flip = () =>
    send({ type: "present", face: f.reference ? (f.preview ? 1 : 0) : f.jccFlip ? 0 : 1 });
  return {
    ...opticalInput(s.record, f),
    anchor: s.eyes[s.eye].anchor,
    selectEye: (eye) => send({ type: "eye", eye }),
    toggleCompensation: () => send({ type: "toggle" }),
    setAxis: (_, value) => send({ type: "edit", field: "axis", value }),
    setCylinder: (_, value) => send({ type: "edit", field: "cylinder", value }),
    setSphere: (_, value) => send({ type: "edit", field: "sphere", value }),
    zeroCorrection: () => send({ type: "plano" }),
    setJccMode: (mode) => send({ type: "mode", mode }),
    setJccPower: (power) => send({ type: "strength", power }),
    flipJcc: flip,
    present: (face) => send({ type: "present", face }),
    compare: flip,
    save: () => send({ type: "save" }),
  };
}
export const PracticeContext = createContext<Controls | null>(null);
export function useControls() {
  const explore = useWorkbench();
  const practice = useContext(PracticeContext);
  return practice
    ? { ...practice, practice: true as const }
    : { ...explore, practice: false as const };
}
