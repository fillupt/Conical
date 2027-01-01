import { useMemo, useLayoutEffect, useRef, useState } from "react";
import {
  RotateCw,
  Settings2,
  Undo2,
  ArrowLeftRight,
  MessageCircle,
  UserRoundPlus,
} from "lucide-react";
import {
  adjust,
  gridReply,
  defaults,
  type Options,
  eyes,
  loadPair,
  other,
  viewNumber,
  patient,
  start,
  vision,
  type Event,
  type Instrument,
  type Pair,
  type Row,
} from "@/lib/instrument";
import { plusMeridian, formatD, formatRx, padAxis, sturmOf } from "@/lib/optics";
import { preference } from "@/lib/preference";
import { Routine } from "./routine";
import { duochrome } from "@/lib/clinical";
import { Acuity } from "./acuity";
import { readChart } from "@/lib/acuity";
import { initialTarget, type Target } from "@/lib/targets";
import { PatientView } from "./patient-view";
import { SturmDiagram } from "./sturm-diagram";
import { Mechanics } from "./mechanics";
import { PatientOptions } from "./patient-options";
import { useEffort, useRetMotion } from "./use-effort";
import { Review } from "./review";
import "./phoropter.css";

function RotationGuard() {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!,
      query = matchMedia("(orientation: portrait)");
    const sync = () => {
      if (query.matches) {
        if (!dialog.open) dialog.showModal();
      } else dialog.close();
    };
    sync();
    query.addEventListener("change", sync);
    return () => {
      query.removeEventListener("change", sync);
      dialog.close();
    };
  }, []);
  return (
    <dialog
      className="rotate"
      ref={ref}
      aria-label="Rotate to landscape"
      onCancel={(e) => e.preventDefault()}
    >
      <RotateCw size={44} />
      Rotate to landscape
    </dialog>
  );
}
function Readout({ pair, prev }: { pair: Pair; prev?: Pair }) {
  return (
    <>
      {eyes.map((e) => (
        <span key={e}>
          <b>{e}</b>
          {(["sphere", "cylinder", "axis"] as const).map((d) => (
            <span key={d} className={prev && pair[e][d] !== prev[e][d] ? "change" : ""}>
              {d === "axis"
                ? pair[e].cylinder
                  ? padAxis(pair[e][d]) + "°"
                  : "—"
                : formatD(pair[e][d])}
            </span>
          ))}
        </span>
      ))}
      <span>
        <b>ADD</b>
        <span className={prev && pair.add !== prev.add ? "change" : ""}>{formatD(pair.add)}</span>
      </span>
    </>
  );
}
function newId() {
  return (crypto.getRandomValues(new Uint32Array(1))[0] % 900000) + 100000;
}
export function Phoropter() {
  const [options, configure] = useState(defaults);
  const [person, next] = useState(() => patient(newId()));
  const acuity = useRef<HTMLDialogElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  const [starting, setStarting] = useState(true);
  const settings = useRef<HTMLDialogElement>(null);
  const [log, save] = useState<Event[]>([start]);
  const [replay, seek] = useState<number | null>(null);
  const [review, freeze] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [large, enlarge] = useState(false);
  const motion = useRetMotion();
  const locked = motion.running || replay !== null || review;
  const [notice, notify] = useState("");
  const report = useRef<HTMLDivElement>(null);

  const step = replay ?? log.length - 1;
  const past = log.slice(0, step + 1).reverse();
  const lastReply = past.find((t) => t.reply || t.reading);
  const lastVA = past.find((t) => t.reading?.record)?.reading;
  function finish() {
    if (
      locked ||
      !window.confirm(
        "Lock View " +
          viewNumber(s.active) +
          " as your final prescription and reveal the results? You can replay this attempt but cannot edit it.",
      )
    )
      return;
    freeze(true);
    requestAnimationFrame(() => report.current?.scrollIntoView());
  }
  const current = log[replay ?? log.length - 1];
  const s = current.state;
  const { active, rows } = s;
  const { fatigue, elapsed, resetEffort } = useEffort(
    person,
    vision(s, person).demand,
    locked || review,
  );
  const effort = replay === null ? fatigue : (current.fatigue ?? 0);
  const v = vision(s, person, effort);
  const type = s.near || v.prism ? "letters" : (s.chart ?? initialTarget.type);
  const target = useMemo<Target>(
    () => ({
      ...initialTarget,
      seed: person.id,
      ...(type === "letters" ? s.chartSettings : undefined),
      labels: !v.crossGrid && (type === "letters" || type === "landolt"),
      type,
      crossGrid: v.crossGrid,
    }),
    [type, s.chartSettings, person.id, v.crossGrid],
  );
  const detailView = useRef<HTMLDetailsElement>(null);
  function stamp() {
    return { elapsed: elapsed.current, fatigue };
  }
  const eye = s.R.aux === 1 ? "L" : s.L.aux === 1 ? "R" : "Both";
  const unavailable = s.near
    ? "Select Distance to read letters."
    : !v.image
      ? "Open an eye to read the chart."
      : v.prism
        ? "Remove the prism to read one chart."
        : "";
  const bothRet = s.R.aux === 2 && s.L.aux === 2;
  const warnings = eyes.flatMap((e) => {
    const { aux, arm } = s[e];
    if (aux === 1)
      return arm.in
        ? [e + " is occluded with JCC still in. Swing it out before switching eyes."]
        : [];
    const msgs = [];
    if (aux === 2 && (!bothRet || e === "R"))
      msgs.push(
        (bothRet ? "Both eyes" : e) + " · RET +1.50 D. Clear to O before subjective testing.",
      );
    if (aux === 3) msgs.push(e + " prism in. Clear to O for acuity.");
    if (aux === 4 && !s.near) msgs.push(e + " fixed cross cylinder in. Clear to O for acuity.");
    if (arm.in)
      msgs.push(
        e +
          " JCC in · red = minus-cylinder axis " +
          padAxis(plusMeridian(rows[active][e].axis, arm.mode, arm.flip)) +
          "°." +
          (rows[active][e].cylinder === 0
            ? " No cylinder. Introduce trial cylinder at a chosen axis or swing out the JCC."
            : ""),
      );
    return msgs;
  });
  function present(t: Target) {
    if (locked || unavailable || !v.image) return;
    const { seed, level, single } = t;
    const reading = readChart(t, v.image, person.pupil, person.id, eye);
    notify("");
    const state: Instrument = {
      ...s,
      duo: false,
      chart: "letters",
      chartSettings: { seed, level, single },
    };
    save([...log, { state, reading, label: "Read chart · " + eye, ...stamp() }]);
  }
  function loadRet() {
    setStarting(false);
    const end = loadPair(s, person.ret, true);
    if (JSON.stringify(end) === JSON.stringify(s)) return;
    edit("Set from ret", () => end);
    motion.animate();
  }
  function edit(
    label: string,
    apply: (s: Instrument) => Instrument,
    group?: number,
    compare?: Event["compare"],
  ) {
    if (locked) return;
    const event = { label, group, compare, ...stamp() };
    notify("");
    save((events) => adjust(events, event, apply));
  }
  function recall(row: Row) {
    if (row !== active)
      edit("Select View " + viewNumber(row), (b) => ({ ...b, active: row }), undefined, "row");
  }
  function reset(o: Options = options) {
    if (
      !review &&
      log.length > 1 &&
      !window.confirm("Discard this attempt and start a new patient?")
    )
      return;
    notify("");

    next(patient(newId(), o.category, undefined, o));
    configure(o);
    setStarting(true);
    save([start]);
    seek(null);
    resetEffort();
    settings.current?.close();
    document
      .querySelectorAll<HTMLDetailsElement>(".scope-desk details")
      .forEach((d) => (d.open = false));
    freeze(false);
    enlarge(false);
  }
  const presentation = current.presentation ?? step;
  const compared = log[presentation];
  const duo = s.duo && !s.near && !v.prism;
  const preview = (
    <>
      {" "}
      {!v.image ? (
        <div className="aspect-[3/2] bg-black" />
      ) : duo ? (
        <div className="duo" aria-label="Duochrome">
          <span>
            O H K<br />N C D
          </span>
          <span>
            O H K<br />N C D
          </span>
        </div>
      ) : v.prism ? (
        <div className="mx-auto w-1/2 grid" style={{ gap: "0.5em" }}>
          <PatientView target={target} rx={v.views[v.top]} pupil={person.pupil} />
          <PatientView target={target} rx={v.views[v.bottom]} pupil={person.pupil} />
        </div>
      ) : (
        <PatientView target={target} rx={v.image} pupil={person.pupil} />
      )}
    </>
  );
  const special = v.crossGrid || v.prism || duo;
  const bothOpen = eye === "Both";
  function answer() {
    if (!v.image) return "";
    if (v.prism) {
      const choice = preference(v.views[v.top], v.views[v.bottom], person.pupil).preference;
      return choice === "first"
        ? "Top clearer."
        : choice === "second"
          ? "Bottom clearer."
          : "Same.";
    }
    if (v.crossGrid) return gridReply(v.image, person.pupil);
    if (bothOpen) return "";
    if (duo) return duochrome(v.image);
    if (!compared.compare) return "";
    if (compared.compare !== "flip") {
      // Keep the reply tied to the numbered lenses regardless of which is visible.
      const first = vision({ ...s, active: "A" }, person, effort);
      const second = vision({ ...s, active: "B" }, person, effort);
      return preference(first.views[v.best], second.views[v.best], person.pupil).message;
    }
    const before = vision(log[presentation - 1].state, person, effort);
    if (!before.image) return "";
    return preference(before.image, v.image, person.pupil).message;
  }
  const response = locked || bothRet ? "" : answer();
  const views =
    !special && v.image && compared?.compare
      ? compared.compare !== "flip"
        ? `View 1 · ${formatRx(rows.A[v.best])} / View 2 · ${formatRx(rows.B[v.best])}`
        : eyes
            .filter((e) => s[e].arm.in && s[e].aux !== 1)
            .map((e) => {
              const arm = s[e].arm;
              const red = (f: 0 | 1) =>
                padAxis(plusMeridian(rows[active][e].axis, arm.mode, f)) + "°";
              return "JCC red · View 1 = " + red(arm.flip ? 0 : 1) + " · View 2 = " + red(arm.flip);
            })
            .join(" ")
      : "";
  const prompt = motion.running
    ? "Setting retinoscopy · occlusion removed · both eyes open · fitting RET +1.50 D."
    : !v.image
      ? "Both eyes are occluded. Turn one auxiliary dial to O."
      : v.prism
        ? `Which is clearer, top (${v.top}) or bottom (${v.bottom})?`
        : v.crossGrid
          ? "Which lines are clearer, horizontal or vertical?"
          : s.near && !response
            ? "Select ±.50 for the crossed lines. Turn Near target off for distance acuity."
            : bothOpen
              ? "Occlude the fellow eye (OC) for monocular comparison."
              : duo
                ? "Are the letters clearer on red or green?"
                : response
                  ? compared.compare === "lens"
                    ? "View 1 · Previous prescription. View 2 · Adjusted prescription. Ready to compare."
                    : views || "Ready to ask the patient."
                  : "Adjust the sphere or flip the JCC to compare views.";
  useLayoutEffect(() => {
    function stop(e: WheelEvent) {
      if (
        e.target instanceof Element &&
        e.target.closest(".mechanism") === document.activeElement &&
        !e.ctrlKey
      )
        e.preventDefault();
    }
    document.addEventListener("wheel", stop, { passive: false });
    return () => document.removeEventListener("wheel", stop);
  }, []);
  return (
    <>
      <RotationGuard />
      <main className="scope-desk">
        {replay !== null && (
          <aside className="playback">
            <button disabled={!replay} onClick={() => seek(replay - 1)}>
              Previous
            </button>
            <span>
              {replay + 1} / {log.length} · {current.label}
            </span>
            <button disabled={replay === log.length - 1} onClick={() => seek(replay + 1)}>
              Next
            </button>
            <button onClick={() => seek(null)}>Return to patient</button>
          </aside>
        )}
        <div inert={locked} aria-busy={motion.running}>
          <header>
            <h1>Conoid</h1>
            <span>
              #{person.id} · Age {person.age}
            </span>
            <button
              title="Patient settings"
              aria-label="Patient settings"
              onClick={() => settings.current?.showModal()}
            >
              <Settings2 size={19} />
            </button>
            <button onClick={() => help.current?.showModal()}>Quick guide</button>
            <div className="flex-1" />
            <button
              role="switch"
              aria-label="Near target"
              aria-checked={s.near}
              className="near-toggle"
              onClick={() =>
                edit(s.near ? "Distance" : "40 cm", (b) => ({
                  ...b,
                  chart: "letters",
                  duo: false,
                  near: !b.near,
                }))
              }
            >
              Near target <span aria-hidden="true" /> {s.near ? "On · 40 cm" : "Off"}
            </button>
            {starting && <button onClick={loadRet}>Set from ret</button>}
            {starting && person.habitual && (
              <button
                onClick={() => {
                  setStarting(false);
                  edit("Habitual Rx", (b) => loadPair(b, person.habitual!, false));
                }}
              >
                Habitual Rx
              </button>
            )}
            {!review && (
              <button className="primary" onClick={() => reset()}>
                <UserRoundPlus size={17} />
                Next patient
              </button>
            )}
          </header>
          <dialog ref={help} className="quick-guide" aria-labelledby="guide-title">
            <Routine />
            <button className="primary" onClick={() => help.current?.close()}>
              Got it
            </button>
          </dialog>
          <PatientOptions dialog={settings} options={options} apply={reset} />
          <Mechanics state={s} edit={edit} />
          {motion.running && (
            <strong role="status">
              Setting retinoscopy · occlusion removed · both eyes open · fitting RET +1.50 D
            </strong>
          )}
          <section className="console">
            <button
              className="patient-inset"
              aria-label="Expand patient view"
              onClick={() => {
                if (detailView.current) {
                  detailView.current.open = true;
                  detailView.current.scrollIntoView({ block: "start" });
                }
              }}
            >
              {preview}
              <small>
                {!v.image
                  ? "Occluded"
                  : v.prism
                    ? "6Δ BU · " + v.bottom
                    : v.crossGrid
                      ? "40 cm · Cross"
                      : s.near
                        ? "40 cm · Letters"
                        : duo
                          ? "Duochrome"
                          : "Patient view"}
              </small>
            </button>
            <div>
              {(["A", "B"] as const).map((row) => (
                <button
                  className="reading"
                  key={row}
                  aria-label={`View ${viewNumber(row)} · R ${formatRx(rows[row].R)} · L ${formatRx(rows[row].L)} · Add ${formatD(rows[row].add)}`}
                  aria-pressed={active === row}
                  onClick={() => recall(row)}
                >
                  <strong>{viewNumber(row)}</strong>
                  {motion.running ? (
                    "Setting…"
                  ) : (
                    <Readout
                      pair={rows[row]}
                      prev={active === row ? rows[other(row)] : undefined}
                    />
                  )}
                </button>
              ))}
            </div>
            <button onClick={() => recall(other(active))} title="Switch views">
              <ArrowLeftRight size={18} /> 1/2
            </button>
            <button
              title={"Undo " + current.label}
              aria-label="Undo"
              disabled={log.length === 1}
              onClick={() => {
                notify("Undid " + current.label + ".");
                save(log.slice(0, -1));
              }}
            >
              <Undo2 size={18} />
            </button>
            <button
              className="primary"
              aria-describedby="comparison-status"
              disabled={!response}
              onClick={() => {
                setStarting(false);
                notify("");
                save([
                  ...log,
                  {
                    state: s,
                    presentation,
                    label:
                      (current.reply ? "Repeat · " : "") +
                      (v.prism
                        ? `Balance · top ${v.top} / bottom ${v.bottom}`
                        : v.crossGrid
                          ? "Near grid"
                          : duo
                            ? "Duochrome"
                            : views),
                    reply: response,
                    ...stamp(),
                  },
                ]);
              }}
            >
              <MessageCircle size={18} />
              {current.reply ? "Ask again" : special ? "Ask patient" : "Compare views"}
            </button>
            <button
              disabled={!!unavailable}
              aria-describedby="comparison-status"
              onClick={() => {
                if (
                  warnings.length &&
                  !window.confirm(warnings.join(" ") + " Read the chart with these settings?")
                )
                  return;
                present({
                  ...target,
                  ...s.chartSettings,
                  type: "letters",
                  labels: true,
                });
                acuity.current?.showModal();
              }}
            >
              Read chart
            </button>
          </section>
          <Acuity
            preview={preview}
            attempt={log.length}
            dialog={acuity}
            eye={eye}
            target={target}
            reading={current.reading}
            present={present}
            record={(value) => {
              if (current.reading)
                save([
                  ...log.slice(0, -1),
                  { ...current, reading: { ...current.reading, record: value } },
                ]);
            }}
          />
        </div>
        <output id="comparison-status" aria-live="polite">
          {!motion.running && current.label === "Set from ret" && (
            <b>Occlusion removed · both eyes open. </b>
          )}
          {notice && !locked && <span>{notice} </span>}
          {!motion.running && warnings.length > 0 && <strong>{warnings.join(" ")} </strong>}
          {!locked && !bothRet && !current.reply && <span>{prompt} </span>}
          {lastReply && (
            <>
              Last response · {lastReply.label} · {lastReply.reply ?? lastReply.reading?.reply}{" "}
            </>
          )}
          {lastVA && (
            <b>
              Recorded VA · {lastVA.eye} {lastVA.record}
            </b>
          )}
        </output>
        <div className="chart-bar">
          {!review && (
            <button
              disabled={locked}
              onClick={() =>
                edit("Clear auxiliaries", (b) => ({
                  ...b,
                  R: { ...b.R, aux: 0 },
                  L: { ...b.L, aux: 0 },
                }))
              }
            >
              Clear both to O
            </button>
          )}
          {review ? (
            <>
              <b>Final View {viewNumber(log.at(-1)!.state.active)} locked</b>
              <button onClick={() => reset()}>Next patient</button>
            </>
          ) : (
            <button disabled={locked} className="primary" onClick={finish}>
              Finish &amp; review
            </button>
          )}
        </div>
        <details ref={detailView} onToggle={(event) => setExpanded(event.currentTarget.open)}>
          <summary>Patient view</summary>
          <div className="chart-bar">
            {!s.near &&
              !v.prism &&
              (["letters", "landolt", "dots", "Duochrome"] as const).map((t) => (
                <button
                  key={t}
                  disabled={locked}
                  aria-pressed={t === "Duochrome" ? !!duo : !duo && target.type === t}
                  onClick={() =>
                    edit(t, (b) =>
                      t === "Duochrome" ? { ...b, duo: true } : { ...b, duo: false, chart: t },
                    )
                  }
                >
                  {t === "landolt" ? "Landolt C" : t}
                </button>
              ))}
            <button onClick={() => enlarge(!large)}>{large ? "Reduce" : "Enlarge"}</button>
          </div>
          <div className="view" style={{ maxWidth: large ? "100%" : undefined }}>
            {expanded && preview}
          </div>
        </details>
        {review && (
          <details>
            <summary>Optics</summary>
            <p>
              Shared accommodation {formatD(v.accommodation)} D · Demand {formatD(v.demand)} D ·
              Available {formatD(v.available)} D · Sustainable{" "}
              {formatD(person.amplitude * person.sustainable)} D
            </p>
            <div className="grid grid-cols-2 gap-4">
              {eyes.map((e) => (
                <div key={e}>
                  {e} · {s[e].aux === 1 ? "Occluded" : formatRx(v.views[e])}
                  <SturmDiagram
                    rx={v.views[e]}
                    sturm={sturmOf(v.views[e])}
                    ghost={sturmOf(v.raw[e])}
                  />
                </div>
              ))}
            </div>
          </details>
        )}
        <details>
          <summary>History</summary>
          {log.map(({ label, state, elapsed, reply, reading }, i) => (
            <button
              className="history-row"
              key={i}
              disabled={motion.running}
              onClick={() => {
                seek(i);
                window.scrollTo(0, 0);
              }}
            >
              <span>
                {Math.floor(elapsed ?? 0)}s · {label}
              </span>
              <span>
                {reading
                  ? reading.reply + (reading.record ? " · Recorded " + reading.record : "")
                  : (reply ??
                    eyes.map((e) => e + " " + formatRx(state.rows[state.active][e])).join(" / "))}
              </span>
              Replay
            </button>
          ))}
        </details>
        {review && (
          <div ref={report}>
            <h2>Review refraction</h2>
            <Review events={log} person={person} fatigue={fatigue} />
          </div>
        )}
      </main>
    </>
  );
}
