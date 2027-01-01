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
export type Instrument = {
  duo?: boolean;
  chart?: import("./targets").TargetType;
  chartSettings?: Pick<import("./targets").Target, "seed" | "level" | "single">;
  near: boolean;
  rows: Record<Row, Pair>;
  active: Row;
} & Record<Eye, Hardware>;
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
export const viewNumber = (row: Row) => (row === "A" ? 1 : 2);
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
  if (d === "aux") {
    const aux = wrap(s[e].aux + n, 5);
    const fellow = e === "R" ? "L" : "R";
    // One dissociating prism. Moving it leaves the previous eye open.
    return {
      ...s,
      [e]: { ...s[e], aux },
      [fellow]: aux === 3 && s[fellow].aux === 3 ? { ...s[fellow], aux: 0 } : s[fellow],
    };
  }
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
  fatigue?: number;
  elapsed?: number;
  group?: number;
  reply?: string;
  reading?: import("./acuity").Reading;
  presentation?: number;
  compare?: "row" | "flip" | "lens";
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
  if (JSON.stringify(state) === JSON.stringify(prev)) return base;
  // Each dial gesture starts a new pair, even when refining View 1 after a switch.
  const next: Instrument =
    event.compare === "lens"
      ? { ...state, active: "B", rows: { A: prev.rows[prev.active], B: state.rows[state.active] } }
      : state;
  // Clearing RET or occluding the fellow eye keeps a pending pair available.
  const keepPair =
    base.at(-1)?.compare === "lens" &&
    eyes.some((e) => prev[e].aux !== state[e].aux) &&
    prev.rows === state.rows;
  return [...base, { ...event, compare: keepPair ? "lens" : event.compare, state: next }];
}

export const categories = [
  "Random",
  "Myopia",
  "Hyperopia",
  "Simple myopic astigmatism",
  "Compound myopic astigmatism",
  "Simple hyperopic astigmatism",
  "Compound hyperopic astigmatism",
  "Mixed astigmatism",
  "Emmetropia",
  "Exact Rx",
] as const;
export type Options = {
  category: string;
  min: number;
  max: number;
  presbyopia: boolean;
  gap: number;
  habitual: string;
  exact: Pair;
};
export const defaults: Options = {
  category: "Random",
  min: 10,
  max: 90,
  presbyopia: false,
  gap: 0,
  habitual: "Random",
  exact: plano,
};

export function classify(rx: Rx) {
  const high = rx.sphere,
    low = high + rx.cylinder;
  if (!rx.cylinder) return high === 0 ? "Emmetropia" : high < 0 ? "Myopia" : "Hyperopia";
  if (!high) return "Simple myopic astigmatism";
  if (!low) return "Simple hyperopic astigmatism";
  if (high < 0) return "Compound myopic astigmatism";
  if (low > 0) return "Compound hyperopic astigmatism";
  return "Mixed astigmatism";
}
// Enumerate valid powers once so constraints never rely on unbounded retries.
const powers: Rx[] = [];
for (let i = -48; i <= 48; i++)
  for (let j = 0; j <= 24; j++) powers.push({ sphere: i / 4, cylinder: -j / 4, axis: 180 });
export function patient(
  id: number,
  category: string = "Random",
  years?: number,
  options: Options = defaults,
) {
  if (
    category === "Exact Rx" &&
    eyes.some((e) => {
      const { sphere, cylinder, axis } = options.exact[e];
      return (
        !Number.isInteger(axis) ||
        axis < 1 ||
        axis > 180 ||
        !Number.isInteger(4 * sphere) ||
        Math.abs(sphere) > 12 ||
        !Number.isInteger(4 * cylinder) ||
        cylinder > 0 ||
        cylinder < -6
      );
    })
  )
    throw Error("Use quarter-dioptre powers, minus cylinder and axes between 1 and 180.");
  let seed = id;
  const pick = (count: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * count);
  };
  const choose = <T>(list: T[]) => list[pick(list.length)];
  const min = Math.max(options.min, options.presbyopia ? 50 : 10),
    max = options.max;
  if (min > max)
    throw Error(
      "Choose a compatible age range. Presbyopia requires age 50 or above in this model.",
    );
  const middle = pick(10) < 8 && min <= 65 && max >= 18;
  const lo = middle ? Math.max(18, min) : min,
    hi = middle ? Math.min(65, max) : max;
  const age = years ?? lo + pick(hi - lo + 1);
  const tier = pick(100);
  const limit = tier < 75 ? 3 : tier < 95 ? 6 : 12;
  const gap = options.gap || (tier >= 95 && category === "Random" ? 2 : 0);
  function generate(): Pair {
    if (category === "Exact Rx") return options.exact;
    const se = sphericalEquivalent;
    // Select only categories able to meet a requested interocular difference.
    const candidates =
      category === "Random"
        ? [
            "Myopia",
            "Myopia",
            "Hyperopia",
            "Compound myopic astigmatism",
            "Compound myopic astigmatism",
            "Compound hyperopic astigmatism",
            "Mixed astigmatism",
            "Simple myopic astigmatism",
          ]
        : [category];
    const possible = candidates
      .map((kind) => powers.filter((r) => classify(r) === kind))
      .filter((pool) => Math.max(...pool.map(se)) - Math.min(...pool.map(se)) >= gap);
    if (!possible.length)
      throw Error("Reduce the minimum difference or change the refractive category.");
    const pool = choose(possible);
    const low = Math.min(...pool.map(se)),
      high = Math.max(...pool.map(se));
    const feasible = pool.filter((r) => Math.max(se(r) - low, high - se(r)) >= gap);

    const typical = feasible.filter((r) => Math.abs(r.sphere) <= limit && -r.cylinder <= limit / 2);
    const R = { ...choose(typical.length ? typical : feasible), axis: 1 + pick(180) };
    const valid = pool.filter((r) => Math.abs(se(r) - se(R)) >= gap);
    const close = valid.filter(
      (r) => Math.abs(se(r) - se(R)) <= gap + 0.75 && Math.abs(r.cylinder - R.cylinder) <= 1,
    );
    const L = {
      ...choose(close.length ? close : valid),
      axis: normalizeAxis(R.axis + pick(41) - 20),
    };
    return pick(2) ? { R, L, add: 0 } : { R: L, L: R, add: 0 };
  }
  const truth = generate();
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
  // Habitual prescriptions can include a common sphere shift and small axis changes.
  const shift = (pick(7) - 3) / 4;
  function previous(rx: Rx) {
    const cylinder = clamp(rx.cylinder + (pick(3) - 1) / 4, -6, 0);
    return {
      sphere: clamp(rx.sphere + shift + (pick(3) - 1) / 4, -12, 12),
      cylinder,
      axis: normalizeAxis(rx.axis + pick(21) - 10),
    };
  }
  const habitual = { R: previous(truth.R), L: previous(truth.L), add: 0 };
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
    amplitude: amplitude * (0.9 + pick(21) / 100),
    sustainable: 0.7 + pick(101) / 1000,
    endurance: 5 + pick(11),
    recovery: 5 + pick(16),
    ret: estimatePair(),
    habitual:
      options.habitual === "Yes" || (options.habitual === "Random" && pick(3)) ? habitual : null,
    pupil: 3 + pick(9) / 4,
  };
}
export type Patient = ReturnType<typeof patient>;
export function advanceFatigue(p: Patient, demand: number, fatigue: number, seconds: number) {
  const limit = p.amplitude * p.sustainable;
  const effort = clamp((demand - limit) / (p.amplitude - limit), 0, 1);
  const rate = effort > 0 ? effort / p.endurance : demand < limit ? -1 / p.recovery : 0;
  return clamp(fatigue + seconds * rate, 0, 1);
}
export function vision(s: Instrument, p: Patient, fatigue = 0) {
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
  // Base-up prism displaces the perceived chart downwards.
  const bottom: Eye = s.R.aux === 3 ? "R" : "L";
  const top: Eye = bottom === "R" ? "L" : "R";
  const prism = open.length === 2 && s[bottom].aux === 3;
  const raw = { R: relaxed("R"), L: relaxed("L") };
  const demand = open.length
    ? clamp(Math.min(...open.map((e) => sphericalEquivalent(raw[e]))), 0, Infinity)
    : 0;
  const available = p.amplitude * (1 - fatigue * (1 - p.sustainable));
  const accommodation = Math.min(available, demand);
  const effective = (e: Eye) => ({ ...raw[e], sphere: raw[e].sphere - accommodation });
  const views = { R: effective("R"), L: effective("L") };
  const best = open.sort((a, b) => blur(views[a], p.pupil) - blur(views[b], p.pupil))[0];
  return {
    raw,
    views,
    demand,
    available,
    accommodation,
    best,
    image: best ? views[best] : null,
    prism,
    top,
    bottom,
    crossGrid: s.near && !prism && open.some((e) => s[e].aux === 4),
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

export function retFrame(start: Instrument, end: Instrument, t: number): Instrument {
  if (t >= 1) return end;
  const a = start.rows[start.active],
    b = end.rows[end.active];
  function frame(e: Eye) {
    function move(key: keyof Rx, offset: number) {
      const fraction = clamp((t - offset - (e === "L" ? 0.15 : 0)) / 0.5, 0, 1);
      const steps = key === "axis" ? 1 : 4;
      const delta = b[e][key] - a[e][key];
      const distance = key === "axis" ? wrap(delta + 90, 180) - 90 : delta;
      return a[e][key] + Math.round(distance * fraction * steps) / steps;
    }
    return {
      sphere: move("sphere", 0.05),
      cylinder: move("cylinder", 0.18),
      axis: normalizeAxis(move("axis", 0.35)),
    };
  }
  return {
    ...end,
    rows: { ...end.rows, [end.active]: { R: frame("R"), L: frame("L"), add: b.add } },
  };
}
