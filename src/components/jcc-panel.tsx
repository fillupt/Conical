import { Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { JCC_POWERS, type JccMode } from "@/lib/optics";
import { useControls } from "@/lib/controls";
import { cn } from "@/lib/utils";

const MODES: { id: JccMode; label: string }[] = [
  { id: "off", label: "Off" },
  { id: "axis", label: "Axis" },
  { id: "power", label: "Power" },
];

export function JccPanel() {
  const s = useControls();
  const plus = s.correction.cylinder > 0;
  const { jccMode, jccPower, setJccMode, setJccPower, flipJcc } = s;
  return (
    <section className="rounded-xl bg-surface p-4 shadow-[var(--shadow-border)]">
      <header className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg tracking-tight">Cross cylinder</h2>
          <p className="mt-1 text-xs text-muted">
            {s.practice
              ? "Compare both faces before asking."
              : jccMode === "off"
                ? "JCC is out of the trial frame"
                : jccMode === "axis"
                  ? plus
                    ? "Rotate toward preferred white marks (+cyl)"
                    : "Rotate toward preferred red marks (−cyl)"
                  : plus
                    ? "White on axis adds plus cylinder, red reduces it"
                    : "Red on axis adds minus cylinder, white reduces it"}
          </p>
        </div>
        <Button variant="primary" onClick={flipJcc} disabled={jccMode === "off"}>
          <Repeat className="size-4" strokeWidth={2} />
          Flip
        </Button>
      </header>

      <div
        className="mb-3 grid grid-cols-3 gap-1 rounded-lg bg-bg p-1"
        role="tablist"
        aria-label="JCC mode"
      >
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={jccMode === m.id}
            className={cn(
              "h-10 rounded-md text-sm font-medium transition-[background-color,color] duration-150 ease-out",
              jccMode === m.id ? "bg-surface-2 text-fg" : "text-muted hover:text-fg",
            )}
            onClick={() => setJccMode(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {JCC_POWERS.map((p) => (
          <Button
            key={p}
            size="sm"
            variant={jccPower === p ? "primary" : "ghost"}
            className="font-mono tabular-nums"
            onClick={() => setJccPower(p)}
            disabled={jccMode === "off"}
          >
            ±{p.toFixed(2)}
          </Button>
        ))}
      </div>
    </section>
  );
}
