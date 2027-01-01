import { accuracy } from "@/lib/clinical";
import { eyes, viewNumber, vision, type Event, type Patient } from "@/lib/instrument";
import { formatD, formatRx, residualRx, sphericalEquivalent } from "@/lib/optics";
import { label } from "@/lib/targets";
import { blur } from "@/lib/preference";

export function Review({
  events,
  person,
  fatigue,
}: {
  events: Event[];
  person: Patient;
  fatigue: number;
}) {
  const s = events.at(-1)!.state,
    trial = s.rows[s.active];
  const limit = person.sustainable * person.amplitude;
  const peak = Math.max(...events.map((e) => vision(e.state, person, e.fatigue).accommodation));
  const near = vision({ ...s, near: true }, person, fatigue);
  const prism = events.some((e) => vision(e.state, person).prism && e.reply);
  return (
    <section className="review">
      <article>
        <h3>
          Distance accuracy ·{" "}
          {Math.round(
            eyes.reduce((total, e) => total + accuracy(person.truth[e], trial[e]), 0) / 2,
          )}
          /100
        </h3>
        <p>
          View {viewNumber(s.active)} · Mean of both eye scores. Each 0.50 D of residual RMS power
          costs 25 points per eye. Formative only.
        </p>
        <p>
          Technique summary · {events.filter((t) => t.compare === "row").length} view switches ·{" "}
          {events.filter((t) => t.compare === "flip").length} JCC flips ·{" "}
          {events.filter((t) => t.reply).length} replies ·{" "}
          {events.filter((t) => t.reading?.record).length} VA records. These counts do not affect
          accuracy.
        </p>
      </article>
      {events.some((t) => t.reading?.record) && (
        <article>
          <h3>Distance acuity · your records</h3>
          {events.map(
            ({ reading: r, state }, i) =>
              r?.record && (
                <p key={i}>
                  <b>
                    {r.eye} · {r.record}
                  </b>{" "}
                  · View {viewNumber(state.active)} ·{" "}
                  {eyes
                    .filter((e) => state[e].aux !== 1)
                    .map((e) => e + " " + formatRx(state.rows[state.active][e]))
                    .join(" / ")}
                  <br />
                  {r.correct ? (
                    <>
                      Presented {label(r.level)} · {r.expected} · {r.correct}/5 correct
                    </>
                  ) : (
                    <>Unable to read the largest line shown ({label(r.level)})</>
                  )}
                  <br />“{r.reply}”
                </p>
              ),
          )}
          <p>
            These are simulated responses. Check the size and errors against your record. A clear
            bottom line may warrant smaller letters.
          </p>
        </article>
      )}
      <div className="grid grid-cols-2 gap-4">
        {eyes.map((e) => {
          const rx = trial[e],
            truth = person.truth[e];
          const residual = residualRx(truth, rx, null);
          const mse = sphericalEquivalent(residual);
          const changed = events.some(({ label }) => label === e + " cylinder");
          return (
            <article key={e}>
              <h3>
                {e} · Final {formatRx(rx)} · {accuracy(truth, rx)}/100
              </h3>
              <p>True {formatRx(truth)}</p>
              <p>Residual MSE {formatD(mse)} D</p>
              {mse >= 0.125 && (
                <p>
                  {rx.sphere < 0 ? "Check for over-minus." : "Check for insufficient plus."}{" "}
                  Accommodation can hide up to {formatD(Math.min(person.amplitude, mse))} D of this
                  distance error. Try more plus and recheck clarity.
                </p>
              )}
              {mse <= -0.125 && (
                <p>Myopic defocus remains. Reduce plus or add minus in 0.25 D steps.</p>
              )}
              {Math.abs(residual.cylinder) >= 0.125 && (
                <p>{formatD(residual.cylinder)} D residual cylinder. Recheck axis before power.</p>
              )}
              {changed && (
                <p>To maintain MSE, pair each −0.50 D cylinder change with +0.25 D sphere.</p>
              )}
              {(s[e].arm.in || s[e].aux !== 0) && (
                <p>Remove the auxiliary lens or JCC before confirming the final prescription.</p>
              )}
            </article>
          );
        })}
      </div>
      <p>
        Peak recorded accommodation {formatD(peak)} D · Sustainable {formatD(limit)} D · Maximum{" "}
        {formatD(person.amplitude)} D
      </p>
      <p>
        {peak > limit
          ? "Effort exceeded the sustainable level. Allow recovery and recheck with plus."
          : "Recorded effort stayed within the sustainable range."}{" "}
        Temporary reserve used {Math.round(fatigue * 100)}%.
      </p>
      <p>
        Binocular balance · {prism ? "Prism comparison recorded." : "No prism comparison recorded."}{" "}
        {Math.abs(blur(near.views.R, person.pupil) - blur(near.views.L, person.pupil)) > 0.1
          ? "Near clarity differs between eyes."
          : ""}
      </p>
      <p>
        Near add {formatD(trial.add)} D ·{" "}
        {near.demand > limit
          ? "The 40 cm demand exceeds sustainable accommodation. Recheck distance correction and add."
          : "Check horizontal and vertical clarity at 40 cm."}
      </p>
    </section>
  );
}
