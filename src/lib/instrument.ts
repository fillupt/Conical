import {
  addRx,
  clamp,
  jccRx,
  normalizeAxis,
  residualRx,
  sphericalEquivalent,
  type Rx,
} from "./optics";
import { kernel, shape } from "./psf";
import { blur } from "./preference";

export const eyes = ["R", "L"] as const;
export type Eye = (typeof eyes)[number];
export type Row = "A" | "B";
export type Pair = Record<Eye, Rx> & { add: number };
export const auxiliary = ["O", "OC", "RET", "6Δ", "±.50"] as const;
type Arm = { in: boolean; mode: "axis" | "power"; power: number; flip: 0 | 1 };
type Hardware = { aux: number; arm: Arm };
export type Instrument = { near: boolean; rows: Record<Row, Pair>; active: Row } & Record<
  Eye,
  Hardware
>;
export type Dial = "sphere" | "coarse" | "cylinder" | "axis" | "add" | "aux";
const zero = { sphere: 0, cylinder: 0, axis: 180 };
const plano = { R: zero, L: zero, add: 0 };
const clear: Hardware = { aux: 0, arm: { in: false, mode: "axis", power: 0.25, flip: 0 } };
export const initial: Instrument = {
  near: false,
  rows: { A: plano, B: plano },
  active: "A",
  R: clear,
  L: clear,
};
export const other = (row: Row) => (row === "A" ? "B" : "A");
const wrap = (n: number, count: number) => ((n % count) + count) % count;

export function setPair(s: Instrument, p: Pair): Instrument {
  const old = s.rows[s.active];
  if (
    p.add === old.add &&
    eyes.every(
      (e) =>
        p[e].sphere === old[e].sphere &&
        p[e].cylinder === old[e].cylinder &&
        p[e].axis === old[e].axis,
    )
  )
    return s;
  return { ...s, rows: { ...s.rows, [s.active]: p, [other(s.active)]: old } };
}
export function turn(s: Instrument, e: Eye, d: Dial, n: number): Instrument {
  const p = s.rows[s.active],
    rx = p[e];
  if (d === "aux") return { ...s, [e]: { ...s[e], aux: wrap(s[e].aux + n, 5) } };
  if (d === "add") return setPair(s, { ...p, add: clamp(p.add + n / 4, 0, 4) });
  const change =
    d === "axis"
      ? { axis: normalizeAxis(rx.axis + n) }
      : d === "cylinder"
        ? { cylinder: -wrap(-rx.cylinder * 4 + n, 25) / 4 }
        : { sphere: wrap(rx.sphere * 4 + 48 + n * (d === "coarse" ? 12 : 1), 97) / 4 - 12 };
  return setPair(s, { ...p, [e]: { ...rx, ...change } });
}
export function swing(s: Instrument, e: Eye, patch: Partial<Arm>): Instrument {
  return { ...s, [e]: { ...s[e], arm: { ...s[e].arm, ...patch } } };
}
export function loadPair(s: Instrument, p: Pair, ret: boolean): Instrument {
  const hardware = { ...clear, aux: ret ? 2 : 0 };
  return { ...setPair(s, p), R: hardware, L: hardware };
}

export type Event = {
  state: Instrument;
  label: string;
  group?: number;
  reply?: string;
  compare?: "row" | "flip";
};
export const start: Event = { state: initial, label: "Plano" };
// Deltas in one gesture are measured from its starting position, including reversals.
export function adjust(
  log: Event[],
  event: Omit<Event, "state">,
  apply: (s: Instrument) => Instrument,
) {
  const base =
    event.group !== undefined && log.at(-1)?.group === event.group ? log.slice(0, -1) : log;
  const prev = base.at(-1)!.state,
    state = apply(prev);
  return JSON.stringify(state) === JSON.stringify(prev) ? base : [...base, { ...event, state }];
}

export const categories = [
  "Random",
  "Myopia",
  "Hyperopia",
  "Mixed astigmatism",
  "Emmetropia",
] as const;
export function patient(id: number, category: string = "Random", years?: number) {
  let seed = id;
  const pick = (count: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * count);
  };
  const age = years ?? 12 + pick(59);
  const kind =
    category === "Random"
      ? ["Myopia", "Myopia", "Hyperopia", "Mixed astigmatism"][pick(4)]
      : category;
  const base = 1 + pick(pick(20) ? 12 : 36);
  function eye(offset: number): Rx {
    const power = clamp(base + offset, 1, 36),
      axis = 1 + pick(180);
    if (kind === "Emmetropia") return zero;
    if (kind === "Mixed astigmatism") {
      const sphere = (1 + pick(8)) / 4;
      return { sphere, cylinder: -sphere - (1 + pick(8)) / 4, axis };
    }
    const cylinder = -pick(8) / 4;
    return { sphere: kind === "Myopia" ? -power / 4 : power / 4 - cylinder, cylinder, axis };
  }
  const truth = { R: eye(0), L: eye(pick(20) ? pick(7) - 3 : 12), add: 0 };
  function estimate(rx: Rx): Rx {
    const pairs: Rx[] = [];
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++) {
        const sphere = rx.sphere + i / 4,
          cylinder = rx.cylinder + j / 4;
        if ((i || j) && Math.abs(sphere) <= 12 && cylinder >= -6 && cylinder <= 0)
          pairs.push({ sphere, cylinder, axis: rx.axis });
      }
    return {
      ...pairs[pick(pairs.length)],
      axis: normalizeAxis(rx.axis + (pick(2) ? 1 : -1) * (1 + pick(20))),
    };
  }
  const estimatePair = () => ({ R: estimate(truth.R), L: estimate(truth.L), add: 0 });
  const ages = [10, 20, 30, 35, 40, 45, 50, 55, 60, 70],
    amps = [15.5, 12.5, 9.5, 8, 6.5, 4, 2, 1, 0.5, 0.25];
  const i = Math.max(
    1,
    ages.findIndex((a) => a >= Math.min(age, 70)),
  );
  const amplitude =
    amps[i - 1] +
    ((amps[i] - amps[i - 1]) * (clamp(age, 10, 70) - ages[i - 1])) / (ages[i] - ages[i - 1]);
  return {
    id,
    age,
    truth,
    amplitude,
    ret: estimatePair(),
    habitual: pick(3) ? estimatePair() : null,
    pupil: 4,
  };
}
export type Patient = ReturnType<typeof patient>;
export function vision(s: Instrument, p: Patient) {
  const trial = s.rows[s.active];
  function relaxed(e: Eye) {
    const { aux, arm } = s[e],
      rx = trial[e];
    const correction =
      aux === 2
        ? { ...rx, sphere: rx.sphere + 1.5 }
        : aux === 4
          ? addRx(rx, { sphere: 0.5, cylinder: -1, axis: 90 })
          : rx;
    return residualRx(
      p.truth[e],
      { ...correction, sphere: correction.sphere + (s.near ? trial.add - 2.5 : 0) },
      arm.in ? jccRx(rx.axis, arm.mode, arm.power, arm.flip) : null,
    );
  }
  const open = eyes.filter((e) => s[e].aux !== 1);
  const raw = { R: relaxed("R"), L: relaxed("L") };
  const accommodation = open.length
    ? clamp(Math.min(...open.map((e) => sphericalEquivalent(raw[e]))), 0, p.amplitude)
    : 0;
  const effective = (e: Eye) => ({ ...raw[e], sphere: raw[e].sphere - accommodation });
  const views = { R: effective("R"), L: effective("L") };
  const best = open.sort((a, b) => blur(views[a], p.pupil) - blur(views[b], p.pupil))[0];
  return {
    raw,
    views,
    accommodation,
    best,
    image: best ? views[best] : null,
    prism: open.length === 2 && open.some((e) => s[e].aux === 3),
  };
}

// Modulation at the grid's fundamental frequency, using the chart PSF.
export function gridReply(rx: Rx, pupil: number) {
  let h = 0,
    v = 0;
  const k = Math.PI / 10;
  for (const { x, end, y, weight } of kernel(shape(rx, pupil, 4))) {
    h += Math.cos(k * y) * weight * (end - x + 1);
    v += ((Math.sin(k * (end + 0.5)) - Math.sin(k * (x - 0.5))) * weight) / (2 * Math.sin(k / 2));
  }
  h = Math.abs(h);
  v = Math.abs(v);
  if (Math.max(h, v) < 0.08) return "Both blurred.";
  if (Math.abs(h - v) < 0.08) return "Same.";
  return h > v ? "Horizontal clearer." : "Vertical clearer.";
}
