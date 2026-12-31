import { useLayoutEffect, useRef, useState } from "react";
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
  categories,
  eyes,
  loadPair,
  other,
  patient,
  start,
  vision,
  type Event,
  type Instrument,
  type Pair,
  type Row,
} from "@/lib/instrument";
import { formatD, formatRx, padAxis, sturmOf } from "@/lib/optics";
import { preference } from "@/lib/preference";
import { initialTarget } from "@/lib/targets";
import { PatientView } from "./patient-view";
import { SturmDiagram } from "./sturm-diagram";
import { Mechanics } from "./mechanics";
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
              {d === "axis" ? padAxis(pair[e][d]) + "°" : formatD(pair[e][d])}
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
  const [category, setCategory] = useState("Random"),
    [age, setAge] = useState("");
  const [person, next] = useState(() => patient(newId()));
  const settings = useRef<HTMLDialogElement>(null);
  const [log, save] = useState<Event[]>([start]);
  const current = log.at(-1)!,
    s = current.state,
    { active, rows } = s;
  const v = vision(s, person);
  const target = { ...initialTarget, near: s.near };
  function edit(
    label: string,
    apply: (s: Instrument) => Instrument,
    group?: number,
    compare?: Event["compare"],
  ) {
    save((events) => adjust(events, { label, group, compare }, apply));
  }
  function recall(row: Row) {
    if (row !== active) edit("Switch to " + row, (b) => ({ ...b, active: row }), undefined, "row");
  }
  function reset() {
    next(patient(newId(), category, age ? Number(age) : undefined));
    save([start]);
    settings.current?.close();
  }
  function answer() {
    if (!v.image) return "I can’t see anything.";
    if (v.prism) {
      const choice = preference(v.views.L, v.views.R, person.pupil).preference;
      return choice === "first"
        ? "Top clearer."
        : choice === "second"
          ? "Bottom clearer."
          : "Same.";
    }
    if (s.near) return gridReply(v.image, person.pupil);
    if (!current.compare) return "";
    const before = vision(log.at(-2)!.state, person);
    if (!before.image) return "";
    return preference(before.image, v.image, person.pupil).message;
  }
  const response = current.reply ? "" : answer();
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
          <div className="flex-1" />
          <button
            aria-pressed={s.near}
            onClick={() => edit(s.near ? "Distance" : "40 cm", (b) => ({ ...b, near: !b.near }))}
          >
            {s.near ? "40 cm" : "Distance"}
          </button>
          <button onClick={() => edit("Set from ret", (b) => loadPair(b, person.ret, true))}>
            Set from ret
          </button>
          {person.habitual && (
            <button
              onClick={() => edit("Habitual Rx", (b) => loadPair(b, person.habitual!, false))}
            >
              Habitual Rx
            </button>
          )}
          <button className="primary" onClick={reset}>
            <UserRoundPlus size={17} />
            Next patient
          </button>
        </header>
        <dialog ref={settings} aria-label="Patient settings">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reset();
            }}
          >
            <h2>Next patient</h2>
            <label>
              Refraction
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Age
              <input
                type="number"
                placeholder="Random"
                min={10}
                max={90}
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </label>
            <footer>
              <button type="button" onClick={() => settings.current?.close()}>
                Close
              </button>
              <button className="primary">Next patient</button>
            </footer>
          </form>
        </dialog>
        <Mechanics state={s} edit={edit} />
        <section className="console">
          <div>
            {(["A", "B"] as const).map((row) => (
              <button
                className="reading"
                key={row}
                aria-pressed={active === row}
                onClick={() => recall(row)}
              >
                <strong>{row}</strong>
                <Readout pair={rows[row]} prev={active === row ? rows[other(row)] : undefined} />
              </button>
            ))}
          </div>
          <button onClick={() => recall(other(active))} title="Switch prescriptions">
            <ArrowLeftRight size={18} /> A/B
          </button>
          <button
            title="Undo"
            aria-label="Undo"
            disabled={log.length === 1}
            onClick={() => save(log.slice(0, -1))}
          >
            <Undo2 size={18} />
          </button>
          <button
            className="primary"
            disabled={!response || !!current.reply}
            onClick={() => save([...log, { state: s, label: "Ask patient", reply: response }])}
          >
            <MessageCircle size={18} />
            Ask patient
          </button>
        </section>
        <output aria-live="polite">{current.reply}</output>
        <details>
          <summary>Patient view</summary>
          <div className="view">
            {!v.image ? (
              <div className="aspect-[3/2] bg-black" />
            ) : v.prism ? (
              <div className="mx-auto w-1/2">
                <PatientView target={target} rx={v.views.L} pupil={person.pupil} />
                <PatientView target={target} rx={v.views.R} pupil={person.pupil} />
              </div>
            ) : (
              <PatientView target={target} rx={v.image} pupil={person.pupil} />
            )}
          </div>
        </details>
        <details>
          <summary>Optics</summary>
          <p>Shared accommodation {formatD(v.accommodation)} D</p>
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
        <details>
          <summary>History</summary>
          {log.map(({ label, reply, state }, i) => (
            <p key={i}>
              {i + 1} · {label} ·{" "}
              {reply ??
                eyes.map((e) => e + " " + formatRx(state.rows[state.active][e])).join(" / ")}
            </p>
          ))}
        </details>
        <details>
          <summary>Review refraction</summary>
          {eyes.map((e) => (
            <p key={e}>
              {e} · Final {formatRx(rows[active][e])} · True {formatRx(person.truth[e])}
            </p>
          ))}
        </details>
      </main>
    </>
  );
}
