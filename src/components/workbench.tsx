import { useState } from "react";
import { Practice } from "./practice";
import { Guide } from "./guide";
import { JccPanel } from "./jcc-panel";
import { PatientView, PointSpread } from "./patient-view";
import { PowerWave } from "./power-wave";
import { RxPanel } from "./rx-panel";
import { SturmDiagram } from "./sturm-diagram";
import { FocusPanel, Fogging } from "./focus-panel";
import { ChartControls } from "./chart-controls";
import { Button } from "./ui/button";
import { presentations } from "@/lib/simulation";
import { initialTarget, type Target } from "@/lib/targets";
import { formatRx } from "@/lib/optics";
import { PRESETS, useWorkbench } from "@/lib/store";

const profiles = [
  "No accommodation",
  "Established presbyopic example",
  "Early presbyopic example",
  "Reduced",
  "Moderate",
  "High",
];
const amplitudes = [0, 0.5, 1, 2, 4, 8];
function Configuration() {
  const s = useWorkbench();
  const available = s.accommodation.available;
  return (
    <details className="panel">
      <summary>Patient configuration</summary>
      <label className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        Load teaching case
        <select
          className="max-w-full"
          value={s.activePreset}
          onChange={(e) => s.applyPreset(e.target.value)}
        >
          {PRESETS.map((p, i) => (
            <option value={p.id} key={p.id}>
              {i < 3 ? p.name : (i - 2).toString().padStart(2, "0") + " · " + p.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-5 md:grid-cols-2">
        <RxPanel which="patient" />
        <div className="min-w-0 space-y-5">
          <h2>Shared patient settings</h2>
          <label className="block">
            Pupil diameter · {s.pupil.toFixed(1)} mm
            <input
              className="block w-full"
              type="range"
              min="2"
              max="7"
              step=".5"
              value={s.pupil}
              onChange={(e) => s.setPupil(+e.target.value)}
            />
          </label>
          <label className="block">
            Accommodation profile
            <select
              className="block max-w-full"
              value={amplitudes.includes(available) ? available : "custom"}
              onChange={(e) =>
                s.configure({ available: e.target.value === "custom" ? 3 : +e.target.value })
              }
            >
              {profiles.map((p, i) => (
                <option key={p} value={amplitudes[i]}>
                  {p} · {amplitudes[i]} D
                </option>
              ))}
              <option value="custom">Custom</option>
            </select>
          </label>
          <label className="block">
            Available amplitude · {available.toFixed(2)} D
            <input
              className="block w-full"
              type="range"
              min="0"
              max="12"
              step=".25"
              value={available}
              onChange={(e) => s.configure({ available: +e.target.value })}
            />
          </label>
          <p className="text-sm text-muted">
            Edit the selected eye only. The other eye is occluded. Profiles are illustrative.
          </p>
          <Button onClick={s.matchPatient}>Match trial to patient</Button>
        </div>
      </div>
    </details>
  );
}

function Review({ target }: { target: Target }) {
  const s = useWorkbench();
  const { active: o } = presentations(s);
  const selected = PRESETS.find((p) => p.id === s.activePreset)!;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        {selected.name} · {selected.hint}
      </p>
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        {Object.entries({
          "Patient Rx": s.patient,
          "Presented trial lenses": o.correction,
          "Relaxed residual": o.relaxed,
          "Accommodated residual": o.accommodated,
          "Through active presentation": o.presented.rx,
        }).map(([k, v]) => (
          <div key={k}>
            <dt className="text-muted">{k}</dt>
            <dd className="font-mono">{formatRx(v)}</dd>
          </div>
        ))}
      </dl>
      {s.step === 8 && (
        <p className="text-accent">
          At −3.25 DS the eye supplied 0.25 D of accommodation. Returning to −3.00 DS gave the same
          clarity with the eye relaxed.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <FocusPanel optics={o} />
        <div className="space-y-4">
          <SturmDiagram {...o.presented} />
          <PointSpread target={target} pupil={s.pupil} rx={o.presented.rx} />
        </div>
      </div>
      <details>
        <summary>Compare relaxed and current images</summary>
        <div className="grid gap-4 sm:grid-cols-2">
          {[o.presented.withoutResponse, o.presented.rx].map((rx, i) => (
            <div key={i}>
              <p>{i ? "Current" : "Relaxed"}</p>
              <PatientView target={target} rx={rx} pupil={s.pupil} />
            </div>
          ))}
        </div>
      </details>
      <PowerWave residual={o.presented.rx} alt={o.alternate} trialAxis={o.correction.axis} />
    </div>
  );
}

export function Workbench() {
  const s = useWorkbench();
  const [practice, mode] = useState(false);
  const [target, change] = useState(initialTarget);
  const [review, show] = useState(false);
  return (
    <main className="mx-auto max-w-[1440px] space-y-4 px-3 pb-10 sm:px-6">
      <header className="flex flex-wrap items-center gap-3 border-b border-border py-3">
        <h1 className="mr-auto font-serif text-3xl">Conoid</h1>
        <nav className="flex gap-1" aria-label="Mode">
          <Button
            size="sm"
            variant={!practice ? "primary" : "subtle"}
            aria-pressed={!practice}
            onClick={() => mode(false)}
          >
            Explore
          </Button>
          <Button
            size="sm"
            variant={practice ? "primary" : "subtle"}
            aria-pressed={practice}
            onClick={() => {
              mode(true);
              show(false);
              s.configure({ mode: "automatic" });
            }}
          >
            Practice
          </Button>
        </nav>
        {!practice && (
          <>
            <div className="flex items-center gap-1">
              {(["R", "L"] as const).map((eye) => (
                <Button
                  key={eye}
                  size="sm"
                  variant={eye === s.eye ? "primary" : "subtle"}
                  aria-pressed={eye === s.eye}
                  onClick={() => s.selectEye(eye)}
                >
                  {eye}
                </Button>
              ))}
            </div>
            <label className="flex min-w-0 items-center gap-2 text-sm">
              Case
              <select
                className="min-w-0 max-w-[48vw]"
                value={s.activePreset}
                onChange={(e) => s.applyPreset(e.target.value)}
              >
                {PRESETS.map((p, i) => (
                  <option value={p.id} key={p.id}>
                    {i < 3 ? p.name : "Case " + (i - 2).toString().padStart(2, "0")}
                  </option>
                ))}
              </select>
            </label>
            <Button size="sm" onClick={() => s.applyPreset(s.activePreset)}>
              Reset case
            </Button>
          </>
        )}
      </header>
      {practice ? (
        <Practice />
      ) : (
        <>
          <div className="bench">
            <div className="chart-column">
              <ChartControls target={target} change={change} />
            </div>
            <aside className="grid min-w-0 gap-3">
              <RxPanel which="correction" />
              {s.activePreset === "fog" && <Fogging />}
              <JccPanel />
              {s.activePreset !== "fog" && <Fogging />}
            </aside>
          </div>
          <details
            className="panel"
            onToggle={(e) => {
              const open = e.currentTarget.open;
              show(open);
              if (!open) s.configure({ mode: "automatic" });
            }}
          >
            <summary>Technical review</summary>
            {review && <Review target={target} />}
          </details>
          <Configuration />
          <Guide />
        </>
      )}
    </main>
  );
}
