import { useEffect, useRef, useState } from "react";
import { Eye, Maximize2, Minimize2, Shuffle } from "lucide-react";
import { useControls } from "@/lib/controls";
import { formatRx } from "@/lib/optics";
import { presentations } from "@/lib/simulation";
import { label, chartScale, type Target, type TargetType } from "@/lib/targets";
import { PatientView } from "./patient-view";
import { Button } from "./ui/button";

const names: Record<TargetType, string> = {
  letters: "Letters",
  dots: "Dots",
  fan: "Fan",
  landolt: "Landolt C",
};
export function ChartControls({
  target: t,
  change,
  examiner = false,
  interaction,
}: {
  target: Target;
  examiner?: boolean;
  interaction?: React.ReactNode;
  change: (t: Target) => void;
}) {
  const s = useControls();
  const { active, other } = presentations(s);
  const jcc = s.jccMode !== "off",
    enabled = jcc || !!s.reference;
  const face = jcc ? s.jccFlip : s.preview ? 0 : 1;
  const [large, expand] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (large) dialog.current?.showModal();
    else dialog.current?.close();
  }, [large]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
      const el = e.target as HTMLElement;
      if (el.isContentEditable || el.closest("input,textarea,select,[role=slider]")) return;
      const st = s;
      switch (e.key.toLowerCase()) {
        case "1":
          st.present(0);
          break;
        case "2":
          st.present(1);
          break;
        case " ":
          if (el.closest("button,summary,a") || (!st.reference && st.jccMode === "off")) return;
          e.preventDefault();
          st.compare();
          break;
        case "l":
          st.selectEye("L");
          break;
        case "r":
          st.selectEye("R");
          break;
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [s]);
  const set = (patch: Partial<Target>) => change({ ...t, ...patch });
  const multi = t.type === "letters" && !t.single;
  const max = multi ? 6 : 10;
  const image = (
    <PatientView
      target={t}
      rx={examiner ? { sphere: 0, cylinder: 0, axis: 180 } : active.presented.rx}
      pupil={s.pupil}
      other={examiner ? null : other}
    />
  );
  const comparison = (
    <div className="flex flex-wrap items-center justify-center gap-2 py-2">
      {([0, 1] as const).map((n) => (
        <Button
          key={n}
          className={n ? "order-3" : "order-1"}
          disabled={!enabled}
          size="sm"
          variant={enabled && n === face ? "primary" : "subtle"}
          aria-pressed={enabled && face === n}
          onClick={() => s.present(n)}
        >
          {n + 1}
        </Button>
      ))}
      <Button className="order-2" size="sm" disabled={!enabled} onClick={s.compare}>
        {jcc ? "Flip JCC" : "Compare"}
      </Button>
    </div>
  );
  const title = (
    <div className="flex items-center justify-between gap-1 p-2">
      <span className="flex items-center gap-2 text-xs font-semibold tracking-wider text-accent uppercase">
        <Eye size={16} />
        {s.eye === "R" ? "Right" : "Left"} eye
      </span>
      <span className="text-xs text-muted">
        {jcc ? "JCC " + (face + 1) : s.preview ? "Reference" : "Trial lenses"}
      </span>
      <Button
        size="iconSm"
        variant="ghost"
        aria-label={large ? "Close enlarged view" : "Enlarge chart"}
        onClick={() => expand(!large)}
      >
        {large ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
      </Button>
    </div>
  );
  return (
    <>
      <section className="view min-w-0 rounded-xl bg-surface">
        {s.accommodation.mode !== "automatic" && (
          <p className="px-3 pt-2 text-sm text-accent">
            Review override active · close technical review to resume practice
          </p>
        )}
        {title}
        <div className="stage">{image}</div>
        {comparison}
      </section>
      {interaction}
      <div className="panel space-y-3">
        <div className="flex flex-wrap items-center gap-1">
          {(Object.keys(names) as TargetType[]).map((type) => (
            <Button
              key={type}
              className="px-2"
              size="sm"
              aria-pressed={type === t.type}
              variant={type === t.type ? "primary" : "ghost"}
              onClick={() =>
                set({
                  type,
                  level: type === "letters" && !t.single ? Math.min(6, t.level) : t.level,
                })
              }
            >
              {names[type]}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {t.type === "dots" ? (
            <label>
              Dot size{" "}
              <select value={t.dot} onChange={(e) => set({ dot: +e.target.value })}>
                {["Small", "Medium", "Large"].map((name, i) => (
                  <option key={name} value={i}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <>
              {t.type !== "fan" && (
                <>
                  <div className="flex items-center gap-2">
                    <Button
                      size="iconSm"
                      aria-label="Smaller target"
                      disabled={t.level <= -2}
                      onClick={() => set({ level: t.level - 1 })}
                    >
                      −
                    </Button>
                    <span className="text-xs">
                      {multi ? "Last row" : "Size"} {label(t.level)}
                    </span>
                    <Button
                      size="iconSm"
                      aria-label="Larger target"
                      disabled={t.level >= max}
                      onClick={() => set({ level: t.level + 1 })}
                    >
                      +
                    </Button>
                  </div>
                  <Button
                    size="iconSm"
                    aria-label="Randomise targets"
                    onClick={() => set({ seed: t.seed + 7919 })}
                  >
                    <Shuffle size={15} />
                  </Button>
                  <label>
                    <input
                      type="checkbox"
                      checked={t.single}
                      onChange={() =>
                        set({
                          single: !t.single,
                          level: t.single && t.type === "letters" ? Math.min(6, t.level) : t.level,
                        })
                      }
                    />{" "}
                    {t.type === "letters" ? "Single row" : "One C"}
                  </label>
                </>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={t.labels}
                  onChange={() => set({ labels: !t.labels })}
                />{" "}
                Labels
              </label>
            </>
          )}
        </div>
        {!jcc && !s.practice && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Button size="sm" onClick={() => s.save()}>
              {s.reference ? "Replace reference" : "Save reference"}
            </Button>
            {s.reference && (
              <>
                <span className="font-mono text-xs">{formatRx(s.reference)}</span>
                <Button variant="ghost" size="sm" onClick={() => s.save(true)}>
                  Clear
                </Button>
              </>
            )}
          </div>
        )}
        <p className="text-xs text-muted">
          Teaching simulation ·{" "}
          {t.type === "letters" || t.type === "landolt"
            ? "LogMAR · metric equivalent · " + (chartScale(t) / 4).toFixed(2) + "× display scale."
            : ""}{" "}
          Use 1, 2 or Space to compare.
        </p>
      </div>
      <dialog
        ref={dialog}
        onCancel={() => expand(false)}
        className="m-auto w-full bg-bg text-fg backdrop:bg-bg"
      >
        {large && (
          <>
            {title}
            <div className="stage">{image}</div>
            {comparison}
          </>
        )}
      </dialog>
    </>
  );
}
