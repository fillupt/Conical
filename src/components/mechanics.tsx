import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
  auxiliary,
  eyes,
  type Eye,
  type Event,
  type Dial,
  type Instrument,
  turn,
  swing,
} from "@/lib/instrument";
import { formatD, padAxis, plusMeridian } from "@/lib/optics";

type Edit = (
  label: string,
  apply: (s: Instrument) => Instrument,
  group?: number,
  compare?: Event["compare"],
) => void;
let serial = 0;
function Action({
  label,
  run,
  children,
  pressed,
}: {
  pressed?: boolean;
  label: string;
  run: () => void;
  children: ReactNode;
}) {
  return (
    <g
      className="mechanism"
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={pressed}
      onClick={run}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          run();
        }
      }}
    >
      <title>{label}</title>
      {children}
    </g>
  );
}
function DialControl({
  x,
  y,
  label,
  value,
  step,
  children,
  angle = 15,
}: {
  x: number;
  y: number;
  label: string;
  value: string;
  step: (n: number, group?: number) => void;
  children: ReactNode;
  angle?: number;
}) {
  const drag = useRef<{
    id: number;
    start: number;
    last: number;
    total: number;
    linear: boolean;
    group: number;
    moved: boolean;
  } | null>(null);
  const wheel = useRef({ time: -Infinity, total: 0, group: 0 });
  function local(el: SVGGElement, x: number, y: number) {
    return new DOMPoint(x, y).matrixTransform(el.getScreenCTM()!.inverse());
  }
  return (
    <g
      transform={`translate(${x} ${y})`}
      className="mechanism"
      role="button"
      aria-label={label + " " + value}
      tabIndex={0}
      onKeyDown={(e) => {
        const n = ["ArrowUp", "ArrowRight", " ", "Enter"].includes(e.key)
          ? 1
          : ["ArrowDown", "ArrowLeft"].includes(e.key)
            ? -1
            : 0;
        if (n) {
          e.preventDefault();
          step(n);
        }
      }}
      onWheel={(e) => {
        if (document.activeElement !== e.currentTarget || !e.deltaY || e.ctrlKey) return;
        const w = wheel.current;
        if (e.timeStamp - w.time > 250) {
          w.group = ++serial;
          w.total = 0;
        }
        w.time = e.timeStamp;
        w.total -= Math.sign(e.deltaY);
        step(w.total, w.group);
      }}
      onPointerDown={(e) => {
        if (e.button || !e.isPrimary) return;
        const el = e.currentTarget,
          p = local(el, e.clientX, e.clientY);
        el.focus({ preventScroll: true });
        el.setPointerCapture(e.pointerId);
        drag.current = {
          id: e.pointerId,
          start: p.x,
          last: Math.atan2(p.y, p.x),
          total: -p.y,
          linear: Math.hypot(p.x, p.y) < 22,
          group: ++serial,
          moved: false,
        };
        if (!drag.current.linear) drag.current.total = 0;
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const p = local(e.currentTarget, e.clientX, e.clientY),
          a = Math.atan2(p.y, p.x);
        if (!d.linear)
          d.total += (Math.atan2(Math.sin(a - d.last), Math.cos(a - d.last)) * 180) / Math.PI;
        d.last = a;
        const n = Math.trunc(d.linear ? (-p.y - d.total) / 9 : d.total / angle);
        if (n || d.moved) {
          d.moved = true;
          step(n, d.group);
        }
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        if (d?.id === e.pointerId && !d.moved) step(d.start < 0 ? -1 : 1);
        drag.current = null;
      }}
      onLostPointerCapture={() => (drag.current = null)}
      onBlur={() => {
        drag.current = null;
        wheel.current.time = -Infinity;
      }}
    >
      <title>
        {label} ·{" "}
        {label.endsWith("cylinder")
          ? "Tap left for less minus, right for more minus"
          : "Tap left to decrease, right to increase"}{" "}
        or rotate
      </title>
      {children}
    </g>
  );
}
function Finish() {
  return (
    <defs>
      {Object.entries({
        body: ["#808990", "#444d55", "#303840", "#171d23"],
        edge: ["#e0e1dd", "#30373b", "#161a1e", "#87929a"],
        steel: ["#3e4449", "#f5f4ef", "#858e91", "#343b40"],
        rim: ["#121518", "#606970", "#171a1d", "#070809"],
      }).map(([id, colors]) => (
        <linearGradient key={id} id={id} x2="0" y2="1">
          {colors.map((c, i) => (
            <stop key={i} offset={i / 3} stopColor={c} />
          ))}
        </linearGradient>
      ))}
      <radialGradient id="rubber" cx=".36" cy=".2" r=".85">
        <stop stopColor="#555c63" />
        <stop offset=".6" stopColor="#30353a" />
        <stop offset="1" stopColor="#111418" />
      </radialGradient>
      <radialGradient id="glass" cx=".65" cy=".8" r=".92">
        <stop stopColor="#457080" />
        <stop offset=".42" stopColor="#142834" />
        <stop offset=".8" stopColor="#091118" />
        <stop offset="1" stopColor="#638994" />
      </radialGradient>
      <g id="screw">
        <circle r="9" fill="#121518" stroke="#747b7e" />
        <circle r="6" fill="url(#steel)" />
        <path stroke="#14171b" strokeWidth="2" d="M-4 3L4 -3" />
      </g>
      <g id="housing">
        <path
          d="M22 159 Q22 119 67 116 L91 62 Q100 39 138 39 H230 Q254 8 320 8 Q399 8 416 76 L430 101 Q541 126 541 244 Q541 363 443 422 Q425 433 386 433 H119 Q72 432 67 391 L19 261Z"
          stroke="#101417"
          strokeWidth="13"
          fill="none"
        />
        <path
          d="M22 159 Q22 119 67 116 L91 62 Q100 39 138 39 H230 Q254 8 320 8 Q399 8 416 76 L430 101 Q541 126 541 244 Q541 363 443 422 Q425 433 386 433 H119 Q72 432 67 391 L19 261Z"
          stroke="url(#edge)"
          strokeWidth="5"
          fill="url(#body)"
        />
        <use href="#screw" x="207" y="67" />
        <use href="#screw" x="88" y="406" />
        <use href="#screw" x="458" y="143" />
      </g>
    </defs>
  );
}
function Knob({
  r,
  rotation,
  children,
  signs,
}: {
  signs?: "sphere" | "cylinder";
  r: number;
  rotation: number;
  children?: ReactNode;
}) {
  return (
    <g>
      <circle cy="5" r={r + 4} fill="#060809" stroke="#616970" />
      <circle r={r} fill="url(#edge)" />
      <g transform={`rotate(${rotation})`}>
        <circle r={r - 4} strokeWidth="8" stroke="#11151a" fill="none" strokeDasharray="2.2 2.4" />
        <circle r={r - 8} fill="url(#rubber)" stroke="url(#edge)" strokeWidth="2" />
        <circle r={r - 13} fill="none" stroke="#0d1115" />
        <path d={`M0 ${12 - r}v9`} stroke="ivory" strokeWidth="3" />
      </g>
      {signs &&
        [-1, 1].map((side) => {
          const plus = signs === "cylinder" ? side < 0 : side > 0;
          const radius = r - 9;
          return (
            <g key={side} className="dial-half">
              <path
                d={`M0 ${-radius} A${radius} ${radius} 0 0 ${side > 0 ? 1 : 0} 0 ${radius}Z`}
                fill="transparent"
              />
              <g
                transform={`translate(${side * (r - 18)} ${r < 45 ? 13 : 0})`}
                pointerEvents="none"
              >
                <circle r="10" fill="#10181e" />
                <path
                  d={plus ? "M-6 0H6 M0 -6V6" : "M-6 0H6"}
                  stroke={plus ? "#abf4df" : "#ff958c"}
                  strokeWidth="3"
                />
              </g>
            </g>
          );
        })}
      {children}
    </g>
  );
}
function Window({ x, y, value, w = 90 }: { x: number; y: number; value: string; w?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        x={-w / 2}
        y="-19"
        rx="7"
        width={w}
        height="38"
        fill="#090c0f"
        stroke="url(#rim)"
        strokeWidth="5"
      />
      <text
        y="7"
        fontSize="21"
        fontFamily="monospace"
        fill={value.startsWith("-") ? "#ff776f" : "ivory"}
      >
        {value}
      </text>
    </g>
  );
}
function Scale() {
  return (
    <g>
      <circle r="122" stroke="url(#edge)" strokeWidth="6" fill="url(#rubber)" />
      <g className="axis-scale">
        {Array.from({ length: 360 }, (_, i) => (
          <g key={i} transform={`rotate(${90 - i})`}>
            <path
              d={`M0 -117 v${i % 15 === 0 ? 14 : i % 5 === 0 ? 10 : 5}`}
              stroke="#e1e3dc"
              strokeWidth={i % 5 ? 0.8 : 1.7}
            />
            {i % 15 === 0 && (
              <text
                transform={`translate(0 -94) rotate(${i - 90})`}
                y="4"
                fontSize="13"
                fill="white"
              >
                {i % 180 || 180}
              </text>
            )}
          </g>
        ))}
      </g>
      <circle r="81" stroke="url(#steel)" strokeWidth="5" fill="#11161b" />
      <circle r="72" fill="url(#glass)" stroke="url(#rim)" strokeWidth="7" />
      <path d="M-58 12Q-63 -54 -6 -60Q-49 -40 -58 12" fill="#e0fcff" opacity=".32" />
    </g>
  );
}
function Half({ eye: e, state: s, edit }: { eye: Eye; state: Instrument; edit: Edit }) {
  const x = (v: number) => (e === "R" ? v : 1120 - v);
  const rx = s.rows[s.active][e],
    { aux, arm } = s[e];
  const dialMarks = useRef<SVGGElement>(null);
  const previousAux = useRef(aux);
  useLayoutEffect(() => {
    const wheel = dialMarks.current;
    // Move through the fewest detents, including across the O / ±.50 boundary.
    const steps = ((aux - previousAux.current + 7) % 5) - 2;
    previousAux.current = aux;
    if (!wheel || !steps || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const options = { duration: aux === 2 ? 420 : 240, easing: "ease-out" };
    const move = (node: Element, degrees: number) =>
      node.animate(
        [{ transform: "rotate(" + degrees + "deg)" }, { transform: "rotate(0deg)" }],
        options,
      );
    const motions = [
      move(wheel, steps * 72),
      ...Array.from(wheel.querySelectorAll("text"), (node) => move(node, -steps * 72)),
    ];
    return () => motions.forEach((motion) => motion.cancel());
  }, [aux]);
  function dial(
    d: Dial,
    cx: number,
    cy: number,
    value: string,
    children: ReactNode,
    angle?: number,
  ) {
    const label = e + " " + d;
    return (
      <DialControl
        x={x(cx)}
        y={cy}
        label={label}
        value={value}
        step={(n, id) => edit(label, (b) => turn(b, e, d, n), id, d === "aux" ? undefined : "lens")}
        angle={angle}
      >
        {children}
      </DialControl>
    );
  }
  const lensX = x(397),
    lensY = 251;
  const change = (patch: Partial<typeof arm>, label: string) => () =>
    edit(
      e + " " + label,
      (b) => swing(b, e, patch),
      undefined,
      label === "flip" && s[e].aux !== 1 ? "flip" : undefined,
    );
  return (
    <g>
      <use href="#housing" transform={e === "L" ? "translate(1120 0) scale(-1 1)" : undefined} />
      <text x={x(218)} y="112" fontSize="28" fill="#e5e5dc">
        {e}
      </text>
      {dial(
        "coarse",
        144,
        86,
        formatD(rx.sphere),
        <Knob signs="sphere" r={42} rotation={rx.sphere * 5}>
          <text y="0">3.00</text>
        </Knob>,
      )}
      {dial(
        "sphere",
        65,
        205,
        formatD(rx.sphere),
        <Knob signs="sphere" r={57} rotation={rx.sphere * 60}>
          <text y="-1">SPH</text>
          <text y="16" fontSize="12">
            0.25
          </text>
        </Knob>,
      )}
      <Window x={x(181)} y={169} value={formatD(rx.sphere)} />
      {dial(
        "cylinder",
        117,
        316,
        formatD(rx.cylinder),
        <Knob signs="cylinder" r={51} rotation={-rx.cylinder * 60}>
          <text y="-1">CYL</text>
          <text y="16" fontSize="12">
            0.25
          </text>
        </Knob>,
      )}
      <Window x={x(150)} y={397} value={formatD(rx.cylinder)} />
      {dial(
        "axis",
        397,
        251,
        rx.cylinder ? padAxis(rx.axis) : "—",
        <g opacity={rx.cylinder ? 1 : 0.55}>
          <Scale />
        </g>,
        -1,
      )}
      <g transform={`translate(${lensX} ${lensY})`} pointerEvents="none">
        <clipPath id={e + "-aperture"}>
          <circle r="70" />
        </clipPath>
        <g clipPath={`url(#${e}-aperture)`}>
          {aux > 1 && (
            <circle
              className="aux-ring"
              r="67"
              stroke="#9ad6e1"
              strokeWidth="3"
              fill="#62bddf"
              fillOpacity=".14"
            />
          )}
          <text y="6" fontSize="19" fill="#ceeef2">
            {["", "", "RET", "6Δ BU", "±0.50"][aux]}
          </text>
          <circle
            className="occluder"
            r="71"
            fill="#030405"
            style={{ transform: `translateY(${aux === 1 ? 0 : -144}px)` }}
          />
        </g>
      </g>
      <Window x={lensX} y={401} value={rx.cylinder ? padAxis(rx.axis) + "°" : "—"} w={77} />
      {dial(
        "aux",
        305,
        82,
        auxiliary[aux],
        <Knob r={65} rotation={0}>
          <text y="5" fill="#a5e4d7" fontSize="16">
            {auxiliary[aux]}
          </text>
        </Knob>,
        45,
      )}
      <g transform={`translate(${x(305)} 82)`}>
        <g ref={dialMarks}>
          {auxiliary.map((a, i) => {
            const angle = ((i - aux) * Math.PI * 2) / 5;
            return (
              <Action
                key={a}
                label={e + " " + ["clear", "occlude", "retinoscopy", "prism", "cross cylinder"][i]}
                run={() => edit(e + " " + a, (b) => turn(b, e, "aux", i - aux))}
              >
                <g transform={`translate(${40 * Math.sin(angle)} ${-40 * Math.cos(angle)})`}>
                  <circle r="20" fill="transparent" />
                  <text y="5" fill={i === aux ? "#a5e4d7" : "#f2efe7"} fontSize="13">
                    {a}
                  </text>
                </g>
              </Action>
            );
          })}
        </g>
      </g>
      <path d={`M${x(305) - 7} 11h14l-7 10Z`} fill="#b5f5dc" />
      <g
        style={{
          transform: `translate(${x(arm.in ? 397 : 221)}px, ${arm.in ? 251 : 247}px)`,
          transition: "transform .22s",
        }}
      >
        <Action
          label={e + (arm.in ? " flip JCC" : " swing in JCC")}
          run={arm.in ? change({ flip: arm.flip ? 0 : 1 }, "flip") : change({ in: true }, "JCC in")}
        >
          <rect x="-10" y="40" width="20" height="47" rx="8" fill="url(#steel)" stroke="#111" />
          <rect x="-13" y="57" width="26" height="33" rx="5" fill="url(#rubber)" stroke="#0c0e10" />
          <circle r="48" fill="#071a24" fillOpacity=".58" stroke="#111" strokeWidth="10" />
          <circle r="48" fill="none" stroke="url(#steel)" strokeWidth="6" />
          {/* Animate only the 45° mode offset, independent of axis wrap and flips. */}
          <g transform={`rotate(${-plusMeridian(rx.axis, "power", arm.flip)})`}>
            <g
              className="jcc-rotor"
              style={{ transform: arm.mode === "axis" ? "rotate(-45deg)" : "rotate(0deg)" }}
            >
              {[0, 90, 180, 270].map((a) => (
                <circle
                  key={a}
                  transform={`rotate(${a})`}
                  cx="40"
                  r="5"
                  fill={a % 180 ? "#fff" : "#f64e49"}
                />
              ))}
            </g>
          </g>
          <text y="5">{arm.in ? "FLIP" : "JCC"}</text>
        </Action>
      </g>
      <Action label={e + " toggle JCC"} run={change({ in: !arm.in }, "JCC")}>
        <path d={`M${x(304)} 170L${x(arm.in ? 361 : 257)} 215`} stroke="#0c0d0f" strokeWidth="24" />
        <path
          d={`M${x(304)} 170L${x(arm.in ? 361 : 257)} 215`}
          stroke="url(#steel)"
          strokeWidth="18"
        />
        <circle cx={x(304)} cy="170" r="21" fill="url(#rim)" stroke="#101215" />
        <use href="#screw" x={x(304)} y="170" />
      </Action>
      <g transform={`translate(${x(251)} 356)`} role="group" aria-label={e + " JCC mode"}>
        <rect
          x="-56"
          y="-23"
          width="112"
          height="46"
          rx="10"
          fill="url(#rubber)"
          stroke="url(#edge)"
        />
        <rect x="-40" y="3" width="80" height="13" rx="6.5" fill="#070b10" stroke="#535d64" />
        {(["axis", "power"] as const).map((mode, i) => (
          <Action
            key={mode}
            label={e + " JCC " + mode}
            pressed={arm.mode === mode}
            run={change({ mode }, "JCC " + mode)}
          >
            <rect x={i ? 0 : -56} y="-23" width="56" height="46" fill="transparent" />
            <text
              x={i ? 27 : -27}
              y="-4"
              fill={arm.mode === mode ? "#a5fadd" : "#bdc4c9"}
              fontWeight={arm.mode === mode ? 800 : 500}
            >
              {i ? "PWR" : "AXIS"}
            </text>
          </Action>
        ))}
        <g
          className="jcc-slider"
          style={{ transform: `translateX(${arm.mode === "axis" ? -27 : 27}px)` }}
          aria-hidden="true"
          onClick={change(
            { mode: arm.mode === "axis" ? "power" : "axis" },
            "JCC " + (arm.mode === "axis" ? "power" : "axis"),
          )}
        >
          <circle cy="9" r="11" fill="url(#steel)" stroke="#080d11" strokeWidth="2" />
          <circle cy="9" r="7" fill="#16463e" />
          <circle cy="9" r="5" fill="#a5fadd" />
        </g>
      </g>
      {["JCC", "±" + arm.power.toFixed(2)].map((t, i) => (
        <Action
          key={i}
          label={e + " JCC " + (i ? "strength" : "engage")}
          run={
            i
              ? change({ power: (arm.power % 1) + 0.25 }, "strength")
              : change({ in: !arm.in }, "JCC")
          }
        >
          <g transform={`translate(${x(i ? 311 : 242)} 401)`}>
            <rect
              x="-32"
              y="-18"
              width="64"
              height="36"
              rx="8"
              fill="url(#rubber)"
              stroke="url(#edge)"
            />
            <text y="5" fill={arm.in ? "#a5e4d7" : "#ddd"}>
              {t}
            </text>
          </g>
        </Action>
      ))}
      {/* Optical axes increase counterclockwise from horizontal. */}
      <g
        className="axis-marks"
        transform={`translate(${lensX} ${lensY}) rotate(${-rx.axis})`}
        pointerEvents="none"
        opacity={rx.cylinder ? 1 : 0.45}
        strokeLinecap="round"
      >
        <path d="M-81 0H-56 M56 0H81" stroke="#101719" strokeWidth="9" />
        <path d="M-81 0H-56 M56 0H81" stroke="#ffd470" strokeWidth="5" />
      </g>
    </g>
  );
}
export function Mechanics({ state, edit }: { state: Instrument; edit: Edit }) {
  const add = state.rows[state.active].add;
  return (
    <svg
      className="device"
      viewBox="0 0 1120 448"
      textAnchor="middle"
      fill="#f5f2e9"
      fontSize="14"
      fontWeight="600"
      aria-label="Phoropter"
    >
      <Finish />
      <rect
        x="370"
        y="41"
        width="380"
        height="47"
        rx="12"
        fill="url(#steel)"
        stroke="#111"
        strokeWidth="5"
      />
      <rect x="376" y="55" width="368" height="16" fill="url(#rim)" />
      <rect
        x="493"
        y="17"
        width="134"
        height="145"
        rx="23"
        fill="url(#body)"
        stroke="url(#edge)"
        strokeWidth="3"
      />
      <Window x={560} y={48} value={formatD(add)} />
      <DialControl
        x={560}
        y={111}
        label="Linked add"
        value={formatD(add)}
        step={(n, id) => edit("ADD", (b) => turn(b, "R", "add", n), id, "lens")}
      >
        <Knob signs="sphere" r={37} rotation={add * 60}>
          <text y="0">ADD</text>
        </Knob>
      </DialControl>
      {eyes.map((eye) => (
        <Half key={eye} eye={eye} state={state} edit={edit} />
      ))}
    </svg>
  );
}
