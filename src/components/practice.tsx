import { useState } from "react";
import { cases } from "@/lib/cases";
import { type Eye } from "@/lib/store";
import { PracticeContext, practiceControls } from "@/lib/controls";
import { usePractice } from "@/lib/practice";
import { formatRx, formatD, SPHERE_MIN, SPHERE_MAX } from "@/lib/optics";
import { Button } from "./ui/button";
import { ChartControls } from "./chart-controls";
import { RxPanel } from "./rx-panel";
import { Fogging } from "./focus-panel";
import { JccPanel } from "./jcc-panel";
import { History, Report } from "./report";

const eyes: Eye[] = ["R", "L"];
function Interview() {
  const { session: s, dispatch: send } = usePractice();
  const e = s.eyes[s.eye];
  const comparing = e.reference || s.jccMode !== "off";
  return (
    <section className="panel space-y-3">
      {comparing && (
        <div className="flex flex-wrap items-center justify-between gap-2" aria-live="polite">
          {s.answer ? (
            <>
              <p className="min-w-36 flex-1 font-serif text-lg">“{s.answer.message}”</p>
              <Button size="sm" onClick={() => send({ type: "repeat" })}>
                Repeat
              </Button>
            </>
          ) : (
            <>
              {s.seen !== 3 && (
                <span className="text-sm text-muted">
                  {s.seen === 0 ? "Show 1 and 2" : s.seen === 1 ? "Show 2" : "Show 1"}
                </span>
              )}
              <Button
                className="flex-1"
                variant="primary"
                disabled={s.seen !== 3}
                onClick={() => send({ type: "ask" })}
              >
                Ask patient
              </Button>
            </>
          )}
        </div>
      )}
      {e.reference ? (
        <div className="grid grid-cols-2 gap-2">
          {([0, 1] as const).map((face) => (
            <Button
              key={face}
              className="h-auto flex-col gap-1 px-1 py-2"
              onClick={() => send({ type: "keep", face })}
            >
              Keep {face + 1}
              <span className="whitespace-normal font-mono text-xs">
                {formatRx(face ? e.correction : e.reference!)}
              </span>
            </Button>
          ))}
        </div>
      ) : !comparing ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Compare sphere</span>
          {[0.5, 0.25, -0.25, -0.5].map((delta) => (
            <Button
              size="sm"
              className="px-2"
              key={delta}
              aria-label={"Compare " + formatD(delta)}
              disabled={
                e.correction.sphere + delta < SPHERE_MIN || e.correction.sphere + delta > SPHERE_MAX
              }
              onClick={() => send({ type: "quick", delta })}
            >
              {formatD(delta)}
            </Button>
          ))}
          <Button size="sm" variant="subtle" onClick={() => send({ type: "save" })}>
            Save 1 &amp; edit 2
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function RecordCard() {
  const [index, select] = useState(0);
  const record = cases[index];
  const start = usePractice((s) => s.start);
  return (
    <section className="panel mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Subjective refraction</h2>
        <select aria-label="Practice case" value={index} onChange={(e) => select(+e.target.value)}>
          {cases.map((c, i) => (
            <option key={c.id} value={i}>
              Case {c.id}
            </option>
          ))}
        </select>
      </div>
      <div>
        <p className="text-xs uppercase tracking-widest text-accent">
          Age {record.age} · Distance vision
        </p>
        <p className="mt-2 font-serif text-2xl">“{record.complaint}”</p>
      </div>
      <div className="rounded-lg bg-bg p-4">
        <p className="mb-3 text-sm text-muted">Objective refraction</p>
        {eyes.map((eye) => (
          <p key={eye} className="font-mono">
            {eye} · {formatRx(record.eyes[eye].objective)}
          </p>
        ))}
      </div>
      <Button variant="primary" onClick={() => start(record)}>
        Begin refraction
      </Button>
    </section>
  );
}
function Checklist({ eye }: { eye: Eye }) {
  const [done, set] = useState<Record<string, boolean>>({});
  return (
    <details className="panel">
      <summary>Checklist · {eye}</summary>
      {[
        "Review objective refraction",
        "Check starting lenses",
        "Fog the eye",
        "Refine sphere",
        "Check JCC axis if indicated",
        "Check cylinder power if indicated",
        "Recheck sphere",
        "Confirm maximum plus",
        "Record this eye",
        "Repeat for fellow eye",
        "Submit both endpoints",
      ].map((label) => (
        <label key={label} className="block py-1 text-sm">
          <input
            type="checkbox"
            checked={!!done[eye + label]}
            onChange={(e) => set({ ...done, [eye + label]: e.target.checked })}
          />{" "}
          {label}
        </label>
      ))}
    </details>
  );
}

export function Practice() {
  const { session: s, dispatch: send, running, close } = usePractice();
  if (!running) return <RecordCard />;
  if (s.submitted) return <Report />;
  const eye = s.eyes[s.eye];
  const other = s.eye === "R" ? "L" : "R";
  return (
    <PracticeContext.Provider value={practiceControls(s, send)}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto text-sm text-muted">
          Case {s.record.id} · Age {s.record.age}
        </div>
        {eyes.map((e) => (
          <Button
            size="sm"
            key={e}
            aria-label={e}
            aria-pressed={e === s.eye}
            variant={e === s.eye ? "primary" : "subtle"}
            onClick={() => send({ type: "eye", eye: e })}
          >
            {e}
            {s.eyes[e].finished ? " ✓" : ""}
          </Button>
        ))}
        {(["examiner", "patient"] as const).map((view) => (
          <Button
            size="sm"
            className="capitalize"
            aria-label={view + " view"}
            key={view}
            variant={s.view === view ? "primary" : "subtle"}
            aria-pressed={s.view === view}
            onClick={() => send({ type: "view", view })}
          >
            {view}
          </Button>
        ))}
      </div>
      <div className="bench practice">
        <div className="chart-column">
          <ChartControls
            target={s.target}
            change={(target) => send({ type: "target", target })}
            examiner={s.view === "examiner"}
            interaction={<Interview />}
          />
        </div>
        <aside className="grid min-w-0 gap-3">
          <div className="flex items-center justify-between gap-2 text-xs text-muted">
            <span>
              {s.eye} objective · {formatRx(s.record.eyes[s.eye].objective)}
            </span>
            <Button
              size="sm"
              disabled={!eye.undo.length || !!eye.reference}
              onClick={() => send({ type: "undo" })}
            >
              Undo
            </Button>
          </div>
          <RxPanel which="correction" />
          {!eye.reference && <JccPanel />}
          <Fogging />
        </aside>
      </div>
      <section className="panel flex flex-wrap items-center gap-3">
        <div className="mr-auto space-y-1">
          {eyes.map((e) => (
            <p className="font-mono text-sm" key={e}>
              {e} · {s.eyes[e].finished ? formatRx(s.eyes[e].correction) : "In progress"}
            </p>
          ))}
        </div>
        <Button
          disabled={!!eye.reference || (eye.finished && s.jccMode === "off")}
          onClick={() => send({ type: "finish" })}
        >
          Finish eye
        </Button>
        {eye.finished && !s.eyes[other].finished && (
          <Button onClick={() => send({ type: "eye", eye: other })}>Continue to {other}</Button>
        )}
        <Button
          variant="primary"
          disabled={!s.eyes.R.finished || !s.eyes.L.finished || s.jccMode !== "off"}
          onClick={() => {
            send({ type: "submit" });
            window.scrollTo(0, 0);
          }}
        >
          Submit refraction
        </Button>
      </section>
      <Checklist eye={s.eye} />
      <History />
      <Button
        variant="ghost"
        onClick={() => {
          if (window.confirm("Discard this practice session and return to case selection?"))
            close();
        }}
      >
        Change case
      </Button>
    </PracticeContext.Provider>
  );
}
