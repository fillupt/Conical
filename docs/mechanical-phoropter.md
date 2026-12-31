# Conoid • Mechanical phoropter

## Product and release

One instrument-centred workspace. Retire Explore, Practice, authored cases, coaching, assisted compensation and scores from the interface. Keep essential labels on the instrument, a minimal patient bar above, two rows of prescriptions, an A/B switch, Ask patient and a short reply below. Patient view, Optics, History and Review refraction start collapsed. Patient settings live behind a gear. Keep the true Rx and accommodation hidden during ordinary use.

Build on feature/mechanical-phoropter. Use layered SVG, React, TypeScript, client-side state and the existing vector optics, Canvas/worker PSF and target pipeline. Keep static, relative-path GitHub Pages compatibility. Run tests, typecheck, lint and the Pages build and commit dist for each release. Keep the current public app on main until the redesign is approved.

## Landscape only

Optimise for landscape iPad and desktop browsers. Keep both halves side by side, patient right on examiner left, at every landscape width. Fit the primary instrument, power rows and comparison controls together at standard tablet and desktop sizes. Allow vertical scrolling to supporting panels. Test 1024×768, 1180×820, 1366×1024 and 1440×900, including touch and keyboard.

When the viewport is portrait, including on first load, show only a blocking dialogue with a rotation icon and “Rotate to landscape”. Do not show a rearranged portrait instrument. Block interaction, focus and page scrolling underneath. Handle resize, rotation and split view without reload. Finish a pending adjustment once, pause animations and fatigue, and restore the same patient, lenses, active row, comparisons, history, panel state and focus on return. Test portrait → landscape → portrait and rotation during an adjustment.

## 4A • Instrument

Realistic front-facing graphite housings, bevels, metallic highlights, knurled wheels, engraved ticks, recessed numerical windows, real aperture changes and articulated JCC arms. Mirror the physical positions while keeping text upright. Use red for minus, white for plus. Support touch and pointer rotation with mechanical detents, deliberate wheel input, direct auxiliary selection, keyboard stepping and accessible labels. Respect reduced motion.

## 4B • Prescription controls and memory

- Fine sphere ±12.00 DS in 0.25 D steps, wrapping across both endpoints. Coarse sphere advances 12 fine positions. Cylinder only plano through −6.00 DC in 0.25 D steps, wrapping in either direction. Never compensate sphere automatically.
- Axis 1–180°, wrapping by one degree even at plano. Fixed pointer, moving scale with 1°, 5° and 10° graduations and numerical window.
- A and B each hold complete R/L distance prescriptions and a linked +0.00 to +4.00 D add in 0.25 D steps. Both start plano, axes 180°, A active. Changing active A keeps A active and copies the previous complete A to B, and conversely. One drag or wheel burst (250 ms idle) is one adjustment. No change means no overwrite. Row selection and A/B switch recall both eyes without overwriting. Identify active row and highlight changed power.
- Ret/habitual loading each count as one change. Auxiliary lenses, target, JCC, questions and disclosures never overwrite A/B. Undo restores the previous committed instrument state including comparison memory.

## 4C • Patients

Next patient resets instrument, history, add, fatigue, both auxiliary selectors to clear and both JCCs to parked. Display patient ID and age. Seed all generation from a reproducible ID. Generate age, true R/L Rx, pupil diameter, amplitude, endurance, recovery, ret and optional habitual Rx. Use correlated eyes and mostly common prescriptions and ages, with occasional high powers and marked asymmetry. Initial teaching weights 75% common, 20% moderate, 5% unusual, not population estimates.

Settings combine random or forced emmetropia, myopia, hyperopia, simple/compound myopic or hyperopic astigmatism, or mixed astigmatism with age/range, presbyopia, anisometropia and habitual availability. Allow exact R/L entry. Validate classification, minus notation and ranges. Presbyopia can coexist with any refractive category.

Set from ret loads fixed per-eye estimates. Uniformly sample valid quarter-dioptre sphere/cylinder pairs within ±1 D of truth excluding the exact pair. Axis differs by 1–20° in either direction with wrapping, arbitrary if no true cylinder. Use **net** estimates in the windows. Over about 1.5 seconds park JCCs, engage both RET lenses and stagger wheel/axis movements through intermediate readings. Leave RET in. Habitual Rx, when available, loads a separately generated earlier prescription with clear apertures and parked JCCs.

## 4D • Auxiliary optics

One indexed selector per eye. O clear, OC occluded, R +1.50 DS for 67 cm, 6Δ base up right/base down left, fixed ±0.50 cross cylinder (+0.50/−1.00 × 90). Auxiliary effects alter patient optics only. With a −2 DS patient and −2 DS sphere window, R leaves −1.50 DS residual at distance. Removing it restores focus.

Each independent swing-in JCC has axis and power orientation, a physical flip handle exchanging red and white marks, and strengths ±0.25 (default), ±0.50, ±0.75 and ±1 D. Follow trial axis, offset principal powers 45° for axis testing. A/B always recalls prescriptions, never flips the JCC.

## 4E • Accommodation

Interpolate illustrative maximum amplitude at ages 10/20/30/35/40/45/50/55/60/70+ from 15.5/12.5/9.5/8/6.5/4/2/1/0.5/0.25 D with individual variation. Sustainable fraction uniform 70–80%. Temporary reserve declines smoothly above sustainable demand over 5–15 s at maximum effort, slower for smaller excess. Recover over 5–20 s at lower demand. Clamp to available amplitude. These educational parameters need clinical calibration.

Per open eye demand is max(0, relaxed residual MSE including auxiliary lenses + target demand − applicable add). Distance 0 D, near 2.50 D. Use the lower open-eye demand and one shared response. Exclude occluded eyes. With both occluded relax toward zero. Fatigue affects images and replies even when panels are closed. Freeze elapsed time while hidden, in portrait or reviewing.

## 4F • Vision and questions

Both eyes occluded gives black, one open shows that eye, two clear show the sharper effective retinal image. With both open and vertical prism show two independently blurred targets, right image lower, left higher, with 6Δ or 12Δ relative separation fitted to the panel. Reuse letters, Landolt C, dots and fan with enlargement.

Only answer after Ask patient. Compare actual experienced presentations after both have been shown. Latest completed A/B or JCC pair determines the question. Invalidate stale comparisons on target or optical changes. Use short preferences or equality, including fatigue when appropriate. Simultaneous prism and near grid comparisons need no flip. For prism answer top/bottom/same. Both occluded gives no view.

## 4G • Near

Separate binocular ADD in both prescription rows. Apply at 40 cm only. Equal horizontal and vertical grid groups through the same PSF, with fixed cross cylinders independent of the refining JCC. Base horizontal/vertical/equal/both-blurred replies on line contrast including accommodation and fatigue.

## 4H • History and review

Record starting state, edits, lens loading, auxiliary and JCC states, targets, A/B, questions and responses, effective optics, timing and fatigue for replay. Optional review compares active distance Rx to truth, explains over-minus, insufficient plus, myopic defocus, residual cylinder/axis, compensation, accommodation, endurance, binocular balance, near add and forgotten auxiliary lenses. No grade or score. Allow replay, return to patient or Next patient.

## 4I • Validation

Exercise both eyes and full ranges, gesture grouping, undo and memory isolation. Verify generation constraints statistically and with fixed seeds. Test ret animation, occlusion, shared demand, prism direction, near grid, fatigue/recovery and question gating. Confirm clear over-minus is flagged in review. Verify the orientation matrix above, actual iPad touch interaction, desktop browser compatibility and clinical behaviour before public deployment.
