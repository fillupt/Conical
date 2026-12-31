import { AxisDial } from "@/components/axis-dial";
import { RxSep, RxText, Stepper } from "@/components/stepper";
import { Button } from "@/components/ui/button";
import {
  CYL_MAX,
  CYL_MIN,
  SPHERE_MAX,
  SPHERE_MIN,
  formatD,
  padAxis,
  plusMeridian,
} from "@/lib/optics";
import { useControls } from "@/lib/controls";
import { compensation } from "@/lib/store";
import { cn } from "@/lib/utils";

type Which = "patient" | "correction";

export function RxPanel({ which }: { which: Which }) {
  const s = useControls();
  const rx = s[which];
  const { setSphere, setCylinder, setAxis, zeroCorrection, jccMode, jccFlip, anchor, compensate } =
    s;
  const cylUnused = Math.abs(rx.cylinder) < 0.01;
  const isCorrection = which === "correction";
  function canChangeCylinder(delta: number) {
    const next = rx.cylinder + delta;
    const sphere = rx.sphere + (isCorrection && compensate ? compensation(next - anchor) : 0);
    return next >= CYL_MIN && next <= CYL_MAX && sphere >= SPHERE_MIN && sphere <= SPHERE_MAX;
  }
  const jccOverlay =
    isCorrection && jccMode !== "off" ? { plus: plusMeridian(rx.axis, jccMode, jccFlip) } : null;

  return (
    <section className="rounded-xl bg-surface p-4 shadow-[var(--shadow-border)]">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-serif text-lg tracking-tight">
          {which === "patient" ? "Patient refractive error" : "Current lenses"}
        </h2>
        {isCorrection ? (
          <div className="flex gap-1">
            <Button size="sm" variant="ghost" onClick={zeroCorrection}>
              Plano
            </Button>
          </div>
        ) : null}
      </header>

      <div className="flex items-stretch gap-1 sm:gap-2">
        <Stepper
          label="Sphere"
          value={formatD(rx.sphere)}
          unit="DS"
          negative={rx.sphere < -0.001}
          onStep={(d) => setSphere(which, rx.sphere + d * 0.25)}
          canDec={rx.sphere > SPHERE_MIN}
          canInc={rx.sphere < SPHERE_MAX}
        />
        <RxSep>/</RxSep>
        <Stepper
          label="Cylinder"
          value={formatD(rx.cylinder)}
          unit="DC"
          negative={rx.cylinder < -0.001}
          onStep={(d) => setCylinder(which, rx.cylinder + d * 0.25)}
          canDec={canChangeCylinder(-0.25)}
          canInc={canChangeCylinder(0.25)}
        />
        <RxSep>×</RxSep>
        <Stepper
          label="Axis"
          value={padAxis(rx.axis)}
          unit="°"
          onStep={(d) => setAxis(which, rx.axis + d)}
        />
      </div>
      <p className="mt-2 text-center text-xs text-muted">
        <RxText {...rx} />
      </p>

      <div className={cn("mt-3", cylUnused && "opacity-70")}>
        <AxisDial
          axis={rx.axis}
          onChange={(a) => setAxis(which, a)}
          disabled={false}
          jcc={jccOverlay}
        />
      </div>
      {s.practice && (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-1">
          {[-15, -10, -5, -1, 1, 5, 10, 15].map((delta) => (
            <Button
              key={delta}
              size="sm"
              className="px-2"
              aria-label={"Axis " + delta + " degrees"}
              onClick={() => setAxis(which, rx.axis + delta)}
            >
              {delta > 0 ? "+" : ""}
              {delta}°
            </Button>
          ))}
        </div>
      )}
      {jccOverlay ? (
        <p className="mt-2 flex flex-wrap items-center justify-center gap-3 text-xs text-subtle">
          <span className="flex items-center gap-1">
            <span className="inline-block size-2 rounded-full bg-plus" />
            Red · −cyl axis {padAxis(jccOverlay.plus)}°
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block size-2 rounded-full border border-border bg-[var(--color-minus-mark)]" />
            White · +cyl axis {padAxis(jccOverlay.plus + 90)}°
          </span>
        </p>
      ) : null}
    </section>
  );
}
