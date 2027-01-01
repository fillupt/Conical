import { useRef, type RefObject } from "react";
import { label, type Target } from "@/lib/targets";
import type { Reading } from "@/lib/acuity";
import { PatientView } from "./patient-view";

const sharp = { sphere: 0, cylinder: 0, axis: 180 };
export function Acuity({
  dialog,
  target,
  reading,
  eye,
  present,
  record,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  target: Target;
  reading?: Reading;
  eye: string;
  present: (t: Target) => void;
  record: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const max = target.single ? 10 : 6;
  return (
    <dialog ref={dialog} className="acuity" aria-labelledby="va-title">
      <div className="va-head">
        <h2 id="va-title">Distance acuity · {eye}</h2>
        <button onClick={() => dialog.current?.close()}>Close</button>
      </div>
      <div className="va-layout">
        <div>
          <p>Examiner chart · logMAR and metric equivalent</p>
          {reading && <PatientView target={target} rx={sharp} pupil={4} />}
        </div>
        <div>
          <p>“What’s the smallest line you can read?”</p>
          <blockquote aria-live="polite">{reading?.reply}</blockquote>
          <div className="va-controls">
            <label>
              {target.single ? "Line" : "Smallest line"}{" "}
              <select
                aria-label="Line size"
                value={target.level}
                onChange={(e) => present({ ...target, level: Number(e.target.value) })}
              >
                {Array.from({ length: max + 3 }, (_, i) => (
                  <option key={i} value={i - 2}>
                    {label(i - 2)}
                  </option>
                ))}
              </select>
            </label>
            <button
              aria-pressed={target.single}
              onClick={() =>
                present({ ...target, single: !target.single, level: Math.min(target.level, 6) })
              }
            >
              {target.single ? "Full chart" : "Single line"}
            </button>
            <button onClick={() => present({ ...target, seed: target.seed + 1 })}>Shuffle</button>
          </div>
          <p>Changing the chart asks the patient to read again.</p>
          <form
            key={JSON.stringify(target)}
            onSubmit={(e) => {
              e.preventDefault();
              const value = input.current?.value.trim();
              if (value) {
                record(value);
                dialog.current?.close();
              }
            }}
          >
            <label>
              Your acuity record · {eye}
              <input
                ref={input}
                defaultValue={reading?.record}
                autoComplete="off"
                placeholder="logMAR or 6/… with any missed letters"
                maxLength={48}
                required
                pattern=".*\S.*"
              />
            </label>
            <button className="primary">Save to history</button>
          </form>
        </div>
      </div>
    </dialog>
  );
}
