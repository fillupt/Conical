import { useWorkbench, sequence, compensation } from "@/lib/store";
import { formatD, SPHERE_MIN, SPHERE_MAX } from "@/lib/optics";
import type { OpticalState } from "@/lib/simulation";
import { Button } from "./ui/button";

import { useControls } from "@/lib/controls";
const prompts = [
  "Inspect the starting chart and confirm focus.",
  "Fog with +1.00 D. Observe the smallest row.",
  "Reduce the fog by 0.25 D. Compare letter edges.",
  "Remove another 0.25 D of fog.",
  "Try −0.25 D again. Can you read more letters?",
  "Take one more −0.25 D step.",
  "Compare the next −0.25 D. Is the chart clearer?",
  "Return +0.25 D and compare again.",
  "Complete. Open technical review for the explanation.",
];
export function Fogging() {
  const s = useControls();
  const a = s.accommodation;
  const due = compensation(s.correction.cylinder - s.anchor);
  const ready =
    s.patient.sphere === -3 &&
    !s.patient.cylinder &&
    !s.correction.cylinder &&
    a.mode === "automatic" &&
    a.available >= 0.25 &&
    s.jccMode === "off";
  const checkpoint = sequence[Math.max(0, (s.practice ? 0 : s.step) - 1)];
  const recovery = s.preview
    ? "Choose 2 to continue the exercise."
    : !ready
      ? "Restore the starting settings or restart the exercise."
      : s.correction.sphere !== checkpoint
        ? "Return to " + formatD(checkpoint) + " DS to continue."
        : null;
  return (
    <section className="panel space-y-3 text-sm">
      <div>
        <h3 className="mb-2 text-sm">Fog and defog · sphere</h3>
        <div className="grid grid-cols-4 gap-2">
          {[1, 0.5, 0.25, -0.25].map((d) => {
            const next = s.correction.sphere + d;
            return (
              <Button
                className="px-1 font-mono"
                disabled={next > SPHERE_MAX || next < SPHERE_MIN}
                key={d}
                onClick={() => s.setSphere("correction", next)}
              >
                {formatD(d)}
              </Button>
            );
          })}
        </div>
      </div>
      {!s.practice && s.activePreset === "fog" && s.jccMode === "off" && (
        <div className="space-y-2 border-l-2 border-accent pl-3 text-sm">
          <p className="text-xs text-accent">Maximum plus · {Math.min(s.step + 1, 8)} / 8</p>
          <p>{recovery ?? prompts[s.step]}</p>
          {s.step === 0 && !recovery && (
            <Button size="sm" variant="primary" onClick={s.confirm}>
              Confirm clear focus
            </Button>
          )}
          {(recovery || s.step === 8) && (
            <Button size="sm" onClick={() => s.applyPreset("fog")}>
              Restart exercise
            </Button>
          )}
        </div>
      )}
      <label className="flex gap-2 text-sm">
        <input
          className="accent-accent"
          type="checkbox"
          checked={s.compensate}
          onChange={s.toggleCompensation}
        />
        Maintain spherical equivalent
      </label>
      {!s.practice && (
        <p className="text-xs text-muted">
          {due && !s.compensate
            ? "Suggested sphere change " + formatD(due) + " D to compensate."
            : "Compensate every 0.50 D of cylinder with 0.25 D of opposite sphere."}
        </p>
      )}
    </section>
  );
}

export function FocusPanel({ optics: o }: { optics: OpticalState }) {
  const s = useWorkbench();
  const a = s.accommodation;
  return (
    <section className="panel space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>Accommodation</h2>
        <div className="flex gap-1">
          {(["off", "automatic", "manual"] as const).map((mode) => (
            <Button
              key={mode}
              size="sm"
              className="capitalize"
              aria-pressed={a.mode === mode}
              variant={a.mode === mode ? "primary" : "ghost"}
              onClick={() => s.configure({ mode })}
            >
              {mode}
            </Button>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted">
        Automatic response targets the mean focus instantly. Close review to restore automatic mode.
      </p>
      {(["available", "manual"] as const).map((key) =>
        key === "manual" && a.mode !== "manual" ? null : (
          <label key={key} className="flex items-center gap-3 text-sm">
            <span className="w-20">{key === "available" ? "Available" : "Response"}</span>
            <input
              className="min-w-0 flex-1 accent-accent"
              type="range"
              min="0"
              max={key === "available" ? 12 : a.available}
              step=".25"
              value={a[key]}
              onChange={(e) => s.configure({ [key]: Number(e.target.value) })}
            />
            <span className="font-mono">{a[key].toFixed(2)} D</span>
          </label>
        ),
      )}
      <dl className="grid grid-cols-3 gap-2">
        {[
          ["Stimulus", o.stimulus],
          ["Response", o.response],
          ["Remaining", o.remaining],
        ].map(([name, n]) => (
          <div key={name} className="rounded-lg bg-bg p-2">
            <dt className="text-xs text-muted">{name}</dt>
            <dd className="font-mono text-base sm:text-xl">{Number(n).toFixed(2)} D</dd>
          </div>
        ))}
      </dl>
      <div className="rounded-lg bg-surface-2 p-3 text-sm" role="status">
        <p className="text-xs text-muted">Trial lenses alone · JCC excluded</p>
        <p className="mt-1 text-accent">{o.feedback}</p>
      </div>
    </section>
  );
}
