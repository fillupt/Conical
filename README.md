# Conoid

Conoid is a browser-based distance refraction teaching tool. Start with **Fog and defog**. Confirm clear focus, add +1.00 D, then reduce the fog in 0.25 D steps. Compare the first clear focus with one extra minus step and return to the relaxed endpoint.

## Practice

Choose **Practice**, select one of eight cases and begin with the displayed objective refraction. The patient’s prescription and optical feedback are hidden during practice. Switch between a sharp examiner chart and the simulated retinal image without changing the comparison.

1. Fog the viewing eye and refine sphere. A quick sphere comparison starts on 1. Show 2, ask the patient, then keep either lens. Use **Save 1 & edit 2** for a custom pair.
2. For JCC, select axis or power. Explicitly present both faces with 1 and 2 after each adjustment, then ask again. Flip, adjust and repeat until equality or reversal. The optional compensation control starts off.
3. Recheck sphere and confirm whether an extra +0.25 D reduces clarity. Finish each eye and submit both. Changing the lenses reopens an endpoint.
4. Select a step in the report to replay the target and optics. Practice is held in memory. Refreshing clears progress. Switching to Explore preserves the session.

### Teaching model

Replies compare the RMS of the two effective principal defocus values, scaled by pupil diameter relative to 4 mm. Differences under 0.10 produce equality, differences from 0.10 to below 0.25 produce a slight preference and larger differences produce a definite preference. Equal presentations above 2.00 on both sides get a severe-blur reply. This model is deterministic and independent of letter identity and orientation. It does not simulate reading letters.

Each eye earns up to 60 points for relaxed prescription accuracy and 40 for technique. Technique checks cover fogging, sphere comparisons, JCC equality or reversal, compensation and endpoint confirmation. Spherical cases omit cylinder tasks and rescale applicable points. The mean of the eye scores determines the case result. A relaxed residual MSE of +0.50 D or more in either eye flags the endpoint for review even with good clarity. See `src/lib/assessment.ts` for scoring and `src/lib/preference.ts` for thresholds.

These thresholds and authored cases are illustrative and require educator validation. All case data is client-side. This is a learning tool for informal practice.

## Patient view

Use **R** and **L** to refract one eye at a time. The fellow eye is occluded. Each eye keeps its trial lenses, saved reference, compensation and progress. Unknown A and B have different prescriptions in each eye. Reset case restores both eyes.

- Choose letters, dots, a fan or Landolt C. Shuffle letters or gaps, isolate a row and toggle size labels. The chart stays fixed when switching lenses.
- **Save reference** stores the current trial Rx as 1. Adjust the lenses to create 2. Press 1 or 2 to preview either, or use Space outside interactive controls. The controls always edit 2.
- In JCC mode the same controls switch JCC faces. Turn JCC off to return to the saved comparison.
- Open **Patient configuration** for pupil diameter, amplitude and the selected eye’s underlying prescription. Keep both disclosure panels closed for practice.

The chart uses illustrative five-unit letter shapes and relative angular sizes. A 0.0 LogMAR letter spans five simulated arcminutes. The display scale decreases above a largest row of 0.4 to fit the field. The chart and optical blur always share the same scale. This is an uncalibrated teaching display.

## Optical model

The patient Rx represents the relaxed eye at infinity. Automatic accommodation responds instantly to positive residual spherical equivalent up to the available amplitude. Manual mode lets you demonstrate excess response. Off holds accommodation at zero. The response is subtracted from residual sphere and held constant across both JCC faces.

Open **Technical review** to compare relaxed, accommodated and presented refractions. Dashed relaxed focal positions include the same JCC as the current presentation. The retinal image illustrates geometric defocus. It does not predict measured acuity or individual perception.

Closing review restores automatic accommodation. Geometric blur diameter in radians is pupil diameter in metres multiplied by absolute principal defocus in dioptres. The renderer integrates a uniform pupil, using line and point limits, and convolves linear ink coverage against a white background. Broad kernels use a reduced sampling grid. Diffraction, higher-order aberrations and individual perception are outside the model.

**Maintain spherical equivalent** applies opposite sphere in 0.25 D steps for each accumulated 0.50 D change in trial cylinder. A single 0.25 D cylinder step can leave 0.125 D uncompensated. Manual sphere changes reset the reference.

Run `npm test` for optical and exercise tests.

## Tech stack

- React 19
- Vite
- TanStack Router
- Tailwind CSS
- Zustand
- static deployment target: GitHub Pages

## Local development

Use Node.js 22.12 or newer. This repository contains only the static simulator and its build tooling.

```bash
npm install
npm run dev
```

Then open the local Vite app in the browser.

## Type-check and build

```bash
npm run typecheck
npm run lint
npm run build:pages
```

This creates a Pages-ready static bundle in `dist/` and writes a `.nojekyll` file so GitHub Pages will serve the generated assets correctly.

## GitHub Pages deployment

The project is configured as a static SPA. It uses relative asset paths and hash-based routing so it works correctly from a repository subpath on GitHub Pages.

The GitHub Actions workflow deploys the committed `dist/` output without installing npm dependencies or building on GitHub. Keep Settings > Pages > Source set to GitHub Actions.

Before each release, build and preview locally:

```bash
npm install
npm run build:pages
npm run preview
```

After verifying the preview, commit the source changes, updated lockfile, and the entire `dist/` folder, including `dist/assets/`. Push to `main` to deploy. Rebuild and commit `dist/` whenever the app changes.

The contents of `dist/` are published at `/Conical/`; do not redirect visitors to `/dist/`.

## Project notes

- No backend is required for the published site.
- No auth, database, or server functions are part of the GitHub Pages deployment path.
- The app intentionally stays browser-only; if you need server-backed persistence, that should be a separate app or backend service.

## Key files

- `src/components/workbench.tsx` — main JCC simulation shell
- `src/lib/store.ts` — UI state and preset logic
- `src/lib/optics.ts` — optical calculations and Rx logic
- `vite.config.ts` — static Vite configuration
- `src/router.tsx` — router configuration for GitHub Pages compatibility
- `dist/` — generated static site output
