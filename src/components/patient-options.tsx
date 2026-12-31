import { useState, type RefObject } from "react";
import { categories, eyes, type Options } from "@/lib/instrument";

export function PatientOptions({
  dialog,
  options,
  apply,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  options: Options;
  apply: (o: Options) => void;
}) {
  const [draft, set] = useState(options);
  const [error, report] = useState("");
  const exact = draft.category === "Exact Rx";
  return (
    <dialog
      ref={dialog}
      aria-label="Patient settings"
      onClose={() => {
        set(options);
        report("");
        dialog.current?.querySelector("form")?.reset();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            apply(draft);
          } catch (err) {
            report(String((err as Error).message));
          }
        }}
      >
        <h2>Next patient</h2>
        <div className="grid grid-cols-2 gap-3">
          <label>
            Refraction
            <select
              value={draft.category}
              onChange={(e) => set({ ...draft, category: e.target.value })}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Habitual Rx
            <select
              value={draft.habitual}
              onChange={(e) => set({ ...draft, habitual: e.target.value })}
            >
              {["Random", "Yes", "No"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Minimum age
            <input
              key={options.min + "min"}
              name="min"
              required
              type="number"
              min={10}
              max={90}
              defaultValue={options.min}
              onChange={(e) => set({ ...draft, min: Number(e.target.value) })}
            />
          </label>
          <label>
            Maximum age
            <input
              key={options.max + "max"}
              name="max"
              required
              type="number"
              min={10}
              max={90}
              defaultValue={options.max}
              onChange={(e) => set({ ...draft, max: Number(e.target.value) })}
            />
          </label>
          <label>
            Presbyopia
            <select
              value={draft.presbyopia ? "yes" : "any"}
              onChange={(e) => set({ ...draft, presbyopia: e.target.value === "yes" })}
            >
              <option value="any">Any</option>
              <option value="yes">Presbyopic (50+)</option>
            </select>
          </label>
          {!exact && (
            <label>
              Minimum MSE difference (D)
              <input
                type="number"
                required
                min={0}
                max={12}
                step={0.25}
                defaultValue={draft.gap}
                onChange={(e) => set({ ...draft, gap: Number(e.target.value) })}
              />
            </label>
          )}
        </div>
        {exact && (
          <fieldset>
            <span />
            <span>Sphere</span>
            <span>Cylinder</span>
            <span>Axis</span>
            {eyes.map((e) => (
              <div className="contents" key={e}>
                <b>{e}</b>
                {(["sphere", "cylinder", "axis"] as const).map((k) => (
                  <input
                    aria-label={e + " " + k}
                    key={k}
                    type="number"
                    required
                    step={k === "axis" ? 1 : 0.25}
                    min={k === "axis" ? 1 : k === "sphere" ? -12 : -6}
                    max={k === "axis" ? 180 : k === "sphere" ? 12 : 0}
                    defaultValue={draft.exact[e][k]}
                    onChange={(ev) =>
                      set({
                        ...draft,
                        exact: {
                          ...draft.exact,
                          [e]: { ...draft.exact[e], [k]: Number(ev.target.value) },
                        },
                      })
                    }
                  />
                ))}
              </div>
            ))}
          </fieldset>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button className="primary">Next patient</button>
        </footer>
      </form>
    </dialog>
  );
}
