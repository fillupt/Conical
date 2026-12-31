# Conoid

A browser-based refraction simulator. Open it in landscape. Each session starts with a generated patient and plano lenses. Use **Quick guide** for a walkthrough or the settings icon to customise the patient.

## First comparison

1. Start manually or load **Set from ret** or **Habitual Rx** if available. Return RET to O to remove the working-distance lenses. Starting shortcuts disappear after loading a prescription or asking the patient for the first time.
2. Set the fellow eye to OC and the testing eye to O. Adjust sphere one step. The other row holds the previous prescription.
3. Press **A/B** to present the other row, then **Ask patient**. View 1 is the row you left and View 2 is the row you switched to. Switching B to A makes A View 2.
4. Select the preferred row, refine and compare again. For JCC, swing in the cross cylinder and flip it on the open eye. View 1 is before the flip and View 2 is after it.

**Patient view** shows the simulated chart with logMAR and metric acuity labels. Prism comparisons use top and bottom. At 40 cm the patient describes the grid. Open **Optics** to explore the model, **History** to replay a comparison and **Review refraction** to discuss the result. **Next patient** resets the instrument and history.

## Teaching model

Replies compare the RMS of the two effective principal defocus values, scaled by pupil diameter relative to 4 mm. Differences under 0.10 produce equality, differences from 0.10 to below 0.25 produce a slight preference and larger differences produce a definite preference. Equal presentations above 2.00 on both sides get a severe-blur reply. This model is deterministic and independent of letter identity and orientation. It does not simulate reading letters.

The chart is an uncalibrated teaching display. Its labels describe simulated optotype size. They do not predict measured acuity.

## Development

Run `npm ci` and `npm run dev`. Check changes with `npm run typecheck`, `npm run lint` and `npm test`. Run `npm run build:pages` and commit the generated `dist/` with the source. GitHub Pages publishes that directory from main.
