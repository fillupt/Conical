# Conoid

A browser-based refraction simulator. Open it in landscape. Each session starts with a generated patient and plano lenses. Use **Quick guide** for a walkthrough or the settings icon to customise the patient.

## First comparison

1. Start manually or load **Set from ret** or **Habitual Rx** if available. Return RET to O to remove the working-distance lenses. Starting shortcuts disappear after loading a prescription or the first comparison. You can measure unaided acuity before choosing a starting prescription.
2. Set the fellow eye to OC and the testing eye to O. Adjust sphere one step. The other row holds the previous prescription.
3. Press **A/B** to present the other row, then **Compare views**. View 1 is the row you left and View 2 is the row you switched to. Switching B to A makes A View 2.
4. Select the preferred row, refine and compare again. For JCC, swing in the cross cylinder and flip it on the open eye. View 1 is before the flip and View 2 is after it.

**Patient view** shows the simulated chart with logMAR and metric acuity labels. Prism comparisons use top and bottom. At 40 cm the patient describes the grid. Open **Optics** to explore the model, **History** to replay a comparison and **Review refraction** to discuss the result. **Next patient** resets the instrument and history.

## Distance acuity

Choose **Read chart** at distance with at least one eye open and without prism separation. The examiner sees a sharp copy of the letter chart. The patient attempts the smallest line they can read. Compare their spoken letters with the displayed row and enter your own logMAR or metric result, including errors. **Save to history** keeps the record for this patient. **Review refraction** shows your entry alongside the presented letters and correct count. Undo, a new patient or a reload can remove records.

Use **Single line** to test a particular size, **Full chart** for five rows, or **Shuffle** to change the letters. Each change prompts another reading. Use a smaller line if the bottom row is clear. With both eyes open the model uses the clearer eye.

## Teaching model

Chart reading uses an illustrative threshold based on residual blur after accommodation, pupil size and a small patient-specific variation. The patient attempts the smallest row with at least three identifiable letters, or the largest available row if none qualify. Similar shapes can be confused near threshold. Repeating the same optical conditions and letters gives the same response.

Replies compare the RMS of the two effective principal defocus values, scaled by pupil diameter relative to 4 mm. Differences under 0.10 produce equality, differences from 0.10 to below 0.25 produce a slight preference and larger differences produce a definite preference. Equal presentations above 2.00 on both sides get a severe-blur reply. This model is deterministic and independent of letter identity and orientation.

The chart is an uncalibrated teaching display. Its labels describe simulated optotype size. They do not predict measured acuity.

## Development

Run `npm ci` and `npm run dev`. Check changes with `npm run typecheck`, `npm run lint` and `npm test`. Run `npm run build:pages` and commit the generated `dist/` with the source. GitHub Pages publishes that directory from main.
