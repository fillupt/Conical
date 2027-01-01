# [Conoid](https://fillupt.github.io/Conical/)

A browser-based refraction simulator. Open it in landscape. Each session starts with a generated patient and plano lenses. Use **Quick guide** for a walkthrough or the settings icon to customise the patient.

## First comparison

1. Start manually or load **Set from ret** or **Habitual Rx** if available. Loading retinoscopy opens both eyes and inserts +1.50 D working-distance lenses. Select O on each auxiliary dial, then restore monocular occlusion. Starting shortcuts disappear after loading a prescription or adjusting a power or axis dial. You can measure unaided acuity before choosing a starting prescription.
2. Set the fellow eye to OC and the testing eye to O. RET and habitual load both views equally. For manual setup, set View 1 and use **Copy 1→2** to replace View 2 and select it.
3. Tap + or − to adjust sphere one step and press **Compare views**. Select either numbered row to inspect or edit it independently.
4. Select the preferred view, copy it to the other, refine and compare again. For JCC, swing in the cross cylinder and flip it on the open eye. View 1 is before the flip and View 2 is after it.

**Patient view** shows the simulated chart with logMAR and metric acuity labels. Prism comparisons use top and bottom. The inset shows the simulated image. Select it for a larger view. During chart reading, compare the inset with the sharp examiner chart. Open **History** to replay a presentation. **Ask again** repeats the same comparison. Confirm **Finish & review** to lock the active view and reveal the score, advice and **Optics**. **Next patient** resets the instrument and history.

## Distance acuity

Choose **Read chart** at distance with at least one eye open and without prism separation. The examiner sees a sharp copy of the letter chart. The patient attempts the smallest line they can read. Select the attempted line, compare the spoken letters with the chart and enter your own logMAR or metric result, including errors. **Save to history** keeps the record for this patient. **Review refraction** shows your entry alongside the presented letters and correct count. Undo, a new patient or a reload can remove records.

Use **Single line** to test a particular size, **Full chart** for five rows, or **Shuffle** to change the letters. Each change prompts another reading. Use a smaller line if the bottom row is clear. With both eyes open the model uses the clearer eye.

## Clinical sequence

Fog with plus, refine sphere and then assess JCC axis and power. Red marks the minus-cylinder axis (the JCC’s positive-power meridian). Turn the axis towards preferred red. In power mode, if red at the trial axis is preferred, increase minus cylinder. Compensate each −0.50 D cylinder change with +0.25 D sphere. At zero cylinder the trial axis has no optical effect.

Recheck sphere and use **Duochrome** in Patient view. The illustrative response uses the sign of accommodated residual spherical equivalent with a ±0.125 D equality band. Red suggests trying more minus and green more plus. Check acuity again. Set one auxiliary dial to **6Δ BU** with both eyes open. The prism eye sees the lower image. Selecting the prism on the other eye transfers it. Clear the prism before near testing.

Switch **Near target** on for 40 cm. The letters retain the distance chart’s angular sizing. Selecting ±.50 in either eye displays crossed lines. Use ±.50 in both eyes for binocular testing, then clear both to restore letters. Switch Near target off to return to distance. See Quick guide for details.

Distance accuracy starts at 100 per eye. Deduct 50 points per dioptre of RMS residual principal power, round to the nearest point and floor at zero. The overall result averages both eyes. Technique counts and near add are separate teaching feedback. This is an unvalidated practice score.

## Accommodation

The model takes the lowest residual spherical equivalent across open eyes, floored at zero. At 40 cm the extra demand is 2.50 D minus the add. Both eyes share one instantaneous response capped by available amplitude. Maximum amplitude is interpolated by age (10–70, clamped beyond that range) with ±10% patient variation. Sustainable amplitude is 70–80% of maximum.

Above the sustainable limit, the temporary reserve depletes in proportion to excess demand. At maximum demand it lasts 5–15 seconds. Below the limit it recovers linearly over 5–20 seconds from empty. At the limit it holds steady. The clock pauses in dialogs, portrait orientation, hidden tabs, replay, retinoscopy animation and final review. The timings are illustrative.

## Teaching model

Chart reading uses an illustrative threshold based on residual blur after accommodation, pupil size and a small patient-specific variation. The patient attempts the smallest row with at least three identifiable letters, or the largest available row if none qualify. Similar shapes can be confused near threshold. Repeating the same optical conditions and letters gives the same response.

Replies compare the RMS of the two effective principal defocus values, scaled by pupil diameter relative to 4 mm. Differences under 0.10 produce equality, differences from 0.10 to below 0.25 produce a slight preference and larger differences produce a definite preference. Equal presentations above 2.00 on both sides get a severe-blur reply. This model is deterministic and independent of letter identity and orientation.

The chart is an uncalibrated teaching display. Its labels describe simulated optotype size. They do not predict measured acuity.

## Development

Run `npm ci` and `npm run dev`. Check changes with `npm run typecheck`, `npm run lint` and `npm test`. Run `npm run build:pages` and commit the generated `dist/` with the source. GitHub Pages publishes that directory from main.
