# Morphometrics Lab

Browser-based morphometrics measurement trainer. Select a measurement, click the two landmark points on a fish photograph, get graded against a published answer key. Static site — no build step, no dependencies; deployable to GitHub Pages by pushing to a branch.

## Run locally

`fetch` of `fish.json` requires HTTP (opening `index.html` via `file://` will fail):

```
npx serve .
```

Open the printed URL.

## Files

```
morphometrics-lab/
  index.html
  data/fish.json           measurements + per-fish answer keys (source of truth)
  assets/css/main.css
  assets/js/app.js
  assets/img/              fish photographs + reference diagram
```

## Grading

- Every keyed measurement is worth **10 points**; the overall grade is `100 × Σ best / (10 × keyed)` shown as e.g. `86/100`.
- Per attempt: `score = 10 × (0.6 × lmTerm + 0.4 × lenTerm)` where `lmTerm` fades with landmark error and `lenTerm` fades with length error; both reach 0 at twice the tolerance. The best attempt per measurement sticks.
- TL / SL / FL are graded as **horizontal projections** (`|x₂−x₁|`) with the line drawn flat at 180°, matching the reference diagram; all other measurements use straight-line distance.
- Click order is irrelevant (either endpoint may be clicked first).
- Tolerance presets: strict / normal / lenient (editable in TEACHER mode) set the error scale.

## Teacher mode

Click the TEACHER button in the top bar and enter the PIN (default `1234` — change it).

- Click two points on the image to set the key for the currently selected measurement.
- Edits are stored in the browser's localStorage and override the published `fish.json`.
- `COPY KEY JSON` — copies the current fish's answer key for pasting into `fish.json`.
- `DOWNLOAD fish.json` — downloads a full updated `fish.json` to commit back to the repo.
- `DISCARD LOCAL EDITS` — reverts to the published file.
- `CHANGE PIN` — sets a new PIN (3+ characters, stored in localStorage).

To calibrate a fish with an empty key (e.g. the tilapia): open TEACHER mode, select the fish, click through all 8 measurements, then `DOWNLOAD fish.json` and commit it.

## Deploy to GitHub Pages

```
cd morphometrics-lab
git init
git add .
git commit -m "Morphometrics lab"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

On GitHub: Settings → Pages → Source: `Deploy from a branch`, Branch: `main` / root. Wait for the deployment; the site appears at `https://<you>.github.io/<repo>/`.
