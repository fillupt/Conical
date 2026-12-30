import { Guide } from "./guide";
import { JccPanel } from "./jcc-panel";
import { PatientView } from "./patient-view";
import { PowerWave } from "./power-wave";
import { RxPanel } from "./rx-panel";
import { SturmDiagram } from "./sturm-diagram";
import { FocusPanel } from "./focus-panel";
import { Button } from "./ui/button";
import { simulate } from "@/lib/simulation";
import { formatRx } from "@/lib/optics";
import { PRESETS, useWorkbench } from "@/lib/store";

export function Workbench() {
  const s = useWorkbench();
  const o = simulate(s);
  const p = PRESETS.find((p) => p.id === s.activePreset)!;
  return (
    <main className="mx-auto max-w-7xl space-y-4 px-3 pb-10 sm:px-6">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-bg/95 py-3">
        <div>
          <p className="text-xs tracking-widest text-accent uppercase">Distance refraction</p>
          <h1 className="font-serif text-3xl">Conoid</h1>
        </div>
        <div className="text-right text-sm">
          <p className="font-mono">{formatRx(o.presented.rx)}</p>
          <p className="text-xs text-muted">
            {s.jccMode === "off" ? "Residual" : "Through JCC " + (s.jccFlip + 1)} · Accommodation{" "}
            {o.response.toFixed(2)} D
          </p>
        </div>
      </header>
      <section className="panel flex flex-wrap items-center gap-3">
        <label className="flex min-w-0 items-center gap-3 text-sm">
          Case
          <select
            className="min-w-0 rounded-lg bg-surface-2 p-2 text-fg"
            value={p.id}
            onChange={(e) => s.applyPreset(e.target.value)}
          >
            {PRESETS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <Button size="sm" onClick={() => s.applyPreset(p.id)}>
          Reset case
        </Button>
        <p className="min-w-48 flex-1 text-sm text-muted">{p.hint}</p>
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <FocusPanel optics={o} />
        <div className="grid min-w-0 gap-4">
          <RxPanel which="correction" />
          <JccPanel />
        </div>
      </div>
      <details className="panel">
        <summary>
          Patient Rx · relaxed eye{" "}
          <span className="ml-2 font-mono text-sm text-accent">{formatRx(s.patient)}</span>
        </summary>
        <RxPanel which="patient" />
      </details>
      <details className="panel">
        <summary>Show technical optics</summary>
        <dl className="mb-4 grid gap-3 text-sm sm:grid-cols-3">
          {Object.entries({
            "Relaxed residual": o.relaxed,
            "Accommodated residual": o.accommodated,
            "Presented residual": o.presented.rx,
          }).map(([k, v]) => (
            <div key={k}>
              <dt className="text-muted">{k}</dt>
              <dd className="font-mono">{formatRx(v)}</dd>
            </div>
          ))}
        </dl>
        <p className="mb-4 text-sm text-muted">
          Stimulus {o.stimulus.toFixed(2)} D · response {o.response.toFixed(2)} D · diagrams include
          the active JCC
        </p>
        <div className="grid gap-4 xl:grid-cols-2">
          <SturmDiagram {...o.presented} />
          <PowerWave residual={o.presented.rx} alt={o.alternate} trialAxis={s.correction.axis} />
        </div>
        <PatientView residual={o.presented.rx} />
      </details>
      <Guide />
    </main>
  );
}
