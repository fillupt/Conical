import { useState, useRef, type ReactNode, type RefObject } from "react";
import { label, type Target } from "@/lib/targets";
import type { Reading } from "@/lib/acuity";
import { PatientView } from "./patient-view";

const sharp = { sphere: 0, cylinder: 0, axis: 180 };
export function Acuity({
  preview,
  attempt,
  dialog,
  target,
  reading,
  eye,
  present,
  record,
}: {
  preview: ReactNode;
  attempt: number;
  dialog: RefObject<HTMLDialogElement | null>;
  target: Target;
  reading?: Reading;
  eye: string;
  present: (t: Target) => void;
  record: (value: string) => void;
}) {
  const [entry, setEntry] = useState("");
  const [line, setLine] = useState("");
  function clear() {
    setEntry("");
    setLine("");
  }
  const input = useRef<HTMLInputElement>(null);
  const max = target.single ? 10 : 6;
  return (
    <dialog ref={dialog} onClose={clear} className="acuity" aria-labelledby="va-title">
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
          {reading && (
            <figure className="va-inset">
              {preview}
              <figcaption>Simulated patient view</figcaption>
            </figure>
          )}
          <div className="va-controls">
            <label>
              {target.single ? "Line" : "Chart bottom"}{" "}
              <select
                aria-label="Line size"
                value={target.level}
                onChange={(e) => {
                  clear();
                  present({ ...target, level: Number(e.target.value) });
                }}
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
              onClick={() => {
                clear();
                present({
                  ...target,
                  single: !target.single,
                  level: target.single
                    ? Math.min(target.level, 6)
                    : (reading?.level ?? target.level),
                });
              }}
            >
              {target.single ? "Full chart" : "Single line"}
            </button>
            <button
              onClick={() => {
                clear();
                present({ ...target, seed: target.seed + 1 });
              }}
            >
              Shuffle
            </button>
          </div>
          <p>Changing the chart asks the patient to read again.</p>
          <form
            key={attempt}
            onSubmit={(e) => {
              e.preventDefault();
              const value = input.current?.value.trim();
              if (value && line === String(reading?.level)) {
                record(value);
                dialog.current?.close();
              }
            }}
          >
            <label>
              {reading?.correct ? "Line attempted" : "Largest line shown"}
              <select required value={line} onChange={(e) => setLine(e.target.value)}>
                <option value="">Select a line</option>
                {Array.from({ length: target.single ? 1 : 5 }, (_, i) => {
                  const level = target.level + (target.single ? 0 : 4 - i);
                  return (
                    <option key={level} value={level}>
                      {label(level)}
                    </option>
                  );
                })}
              </select>
            </label>
            {line && line !== String(reading?.level) && (
              <span role="status">Check the line against the patient’s reply.</span>
            )}
            <label>
              Your acuity record · {eye}
              <input
                ref={input}
                value={entry}
                onChange={(e) => setEntry(e.target.value)}
                autoComplete="off"
                placeholder="logMAR or 6/… with any missed letters"
                maxLength={48}
                required
                pattern=".*\S.*"
              />
            </label>
            <button disabled={!entry.trim() || line !== String(reading?.level)} className="primary">
              Save to history
            </button>
          </form>
        </div>
      </div>
    </dialog>
  );
}
