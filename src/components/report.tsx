import { useState } from "react";
import { report } from "@/lib/assessment";
import { usePractice, comparison, opticalInput, type RefractionEvent } from "@/lib/practice";
import { blur } from "@/lib/preference";
import { presentations } from "@/lib/simulation";
import { formatD, formatRx, sphericalEquivalent } from "@/lib/optics";
import { Button } from "./ui/button";
import { PatientView, PointSpread } from "./patient-view";
import { SturmDiagram } from "./sturm-diagram";
import { PowerWave } from "./power-wave";

function Replay({ event: e }: { event: RefractionEvent }) {
  const record = usePractice((s) => s.session.record);
  const { active: o } = presentations(opticalInput(record, e));
  const pair = e.reference || e.jccMode !== "off" ? comparison(record, e) : null;
  return (
    <div className="space-y-4">
      <h2>
        {e.eye} · {e.action} · {formatRx(o.correction)}
      </h2>
      <p className="text-sm text-muted">
        Relaxed MSE {formatD(sphericalEquivalent(o.relaxed))} D · Stimulus {o.stimulus.toFixed(2)} D
        · Response {o.response.toFixed(2)} D · Effective residual {formatRx(o.presented.rx)}
      </p>
      <p className="text-sm">
        {o.feedback} {e.jccMode !== "off" ? "This feedback excludes the JCC." : ""}
      </p>
      {pair && (
        <div className="grid gap-3 sm:grid-cols-2">
          {pair.map((face, i) => (
            <div key={i}>
              <p className="mb-1 text-sm">
                {i + 1} · {formatRx(face.correction)} · Blur{" "}
                {blur(face.presented.rx, record.pupil).toFixed(2)} · Accommodation{" "}
                {face.response.toFixed(2)} D
              </p>
              <PatientView target={e.target} rx={face.presented.rx} pupil={record.pupil} />
            </div>
          ))}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          {!pair && <PatientView target={e.target} rx={o.presented.rx} pupil={record.pupil} />}
          <PointSpread target={e.target} rx={o.presented.rx} pupil={record.pupil} />
        </div>
        <SturmDiagram {...o.presented} />
      </div>
      <PowerWave residual={o.presented.rx} alt={o.alternate} trialAxis={o.correction.axis} />
    </div>
  );
}

export function History() {
  const { session: s } = usePractice();
  const latest: Partial<Record<RefractionEvent["eye"], RefractionEvent>> = {};
  const [selected, select] = useState(s.history.length - 1);
  return (
    <details className="panel" open={s.submitted}>
      <summary>Refraction history · {s.history.length} steps</summary>
      <div className="max-h-72 overflow-auto">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="sticky top-0 bg-surface-2">
            <tr>
              {[
                "Step",
                "Eye",
                "Action",
                "Trial lenses",
                "Target",
                "Response",
                ...(s.submitted
                  ? [
                      "Relaxed MSE",
                      "Demand / used",
                      "Residual",
                      "Sturm interval",
                      "Δ sphere / Δ cyl",
                    ]
                  : []),
              ].map((k) => (
                <th className="p-2" key={k}>
                  {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.history.map((e, i) => {
              const o = s.submitted ? presentations(opticalInput(s.record, e)).active : null;
              const previous = latest[e.eye];
              latest[e.eye] = e;
              const rx = e.preview && e.reference ? e.reference : e.correction;
              return (
                <tr
                  key={i}
                  className={
                    o && i === selected ? "bg-surface-2 text-accent" : "border-b border-border"
                  }
                >
                  <td className="p-2">
                    {o ? (
                      <Button size="sm" onClick={() => select(i)}>
                        View {i + 1}
                      </Button>
                    ) : (
                      i + 1
                    )}
                  </td>
                  <td>{e.eye}</td>
                  <td className="whitespace-nowrap px-2">
                    {e.action}
                    {e.reference && <span> · showing {e.preview ? 1 : 2}</span>}
                    {e.jccMode !== "off"
                      ? " · " + e.jccMode + " ±" + e.jccPower + " / " + (e.jccFlip + 1)
                      : ""}
                    {e.compensate ? " · auto SE" : ""}
                  </td>
                  <td className="whitespace-nowrap p-2 font-mono">
                    {e.reference
                      ? "1 " + formatRx(e.reference) + " · 2 " + formatRx(e.correction)
                      : formatRx(rx)}
                  </td>
                  <td>{e.target.type}</td>
                  <td className="min-w-36 px-2">{e.answer?.message ?? "—"}</td>
                  {o && (
                    <>
                      <td>{formatD(sphericalEquivalent(o.relaxed))}</td>
                      <td>
                        {o.stimulus.toFixed(2)} / {o.response.toFixed(2)}
                      </td>
                      <td className="whitespace-nowrap px-2">{formatRx(o.presented.rx)}</td>
                      <td>{o.presented.sturm.interval.toFixed(2)}</td>
                      <td className="whitespace-nowrap px-2">
                        {previous
                          ? formatD(e.correction.sphere - previous.correction.sphere) +
                            " / " +
                            formatD(e.correction.cylinder - previous.correction.cylinder)
                          : "—"}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {s.submitted && (
        <div className="mt-5">
          <Replay event={s.history[selected]} />
        </div>
      )}
    </details>
  );
}
export function Report() {
  const { session: s, start, close } = usePractice();
  const result = report(s);
  return (
    <>
      <section className="panel flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-accent">
            Case {s.record.id} · Refraction complete
          </p>
          <h2 className="mt-2">
            {result.classification} · {result.score} / 100
          </h2>
          <p className="text-sm text-muted">
            {s.record.goal} Pupil {s.record.pupil} mm · Amplitude {s.record.available.toFixed(2)} D
          </p>
        </div>
        <Button onClick={() => start(s.record)}>Repeat case</Button>
        <Button onClick={close}>Choose case</Button>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        {(["R", "L"] as const).map((eye) => {
          const r = result[eye];
          return (
            <section key={eye} className="panel space-y-4">
              <h2>
                {eye === "R" ? "Right" : "Left"} eye · {r.total} / 100
              </h2>
              <dl className="grid grid-cols-[auto_1fr] gap-2 rounded-lg bg-bg p-3 text-sm">
                <dt>Submitted</dt>
                <dd>{formatRx(s.eyes[eye].correction)}</dd>
                <dt>Patient</dt>
                <dd>{formatRx(s.record.eyes[eye].patient)}</dd>
                <dt>Residual</dt>
                <dd>{formatRx(r.residual)}</dd>
                <dt>Relaxed MSE</dt>
                <dd>{formatD(r.mean)} D</dd>
                <dt>Accommodation</dt>
                <dd>{r.accommodationUsed.toFixed(2)} D</dd>
              </dl>
              {r.mean > 0.001 ? (
                <div className="rounded-lg border border-amber-400/50 p-3 text-sm text-amber-100">
                  <strong>
                    {r.warning ? "Endpoint requires review" : "Check maximum plus"} · excess minus
                    or insufficient plus
                  </strong>
                  <p>
                    The eye supplied {r.accommodationUsed.toFixed(2)} D of the {r.mean.toFixed(2)} D
                    demand. Fog again and find the most plus that preserves clarity.
                  </p>
                </div>
              ) : r.mean < -0.001 ? (
                <p>Residual myopic defocus. Recheck the final sphere in 0.25 D steps.</p>
              ) : (
                <p>Mean focus is on the retina with accommodation relaxed.</p>
              )}
              {Math.abs(r.residual.cylinder) > 0.25001 && (
                <p>Recheck cylinder axis and power, then refine sphere.</p>
              )}
              <p>
                Prescription {r.prescriptionScore} / 60 · Technique {r.techniqueScore} / 40
              </p>
              <p className="text-xs text-muted">
                MSE {r.sphere} / 30 · Cylinder {r.cylinder} / 30 ·{" "}
                {r.assisted ? "Auto compensation" : "Manual compensation"}
              </p>
              <ul className="space-y-1 text-sm">
                {r.criteria
                  .filter((c) => !c.skip)
                  .map((c) => (
                    <li className={c.met ? "text-accent" : "text-amber-100"} key={c.label}>
                      {c.met ? "✓" : "Missed"} · {c.label} ({c.weight})
                    </li>
                  ))}
              </ul>
            </section>
          );
        })}
      </div>
      <details className="panel">
        <summary>Scoring</summary>
        <p className="text-sm text-muted">
          The case score averages both eyes. Applicable technique points scale to 40. A relaxed MSE
          of +0.50 D or more flags the endpoint for review.
        </p>
      </details>
      <History />
    </>
  );
}
