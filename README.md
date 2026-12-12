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
  assets/js/analytics-config.js   Sheet/Apps Script URL (empty = disabled)
  assets/img/              fish photographs + reference diagram
  google-apps-script/Code.gs      optional class-records backend
  tools/marker.html        offline grid-marker reference tool
```

## Student workflow

1. Pick a specimen from **SPECIMEN**.
2. On the first visit of a session, enter your name in the prompt (or choose **ANONYMOUS**). It is printed on downloaded reports and can still be edited in **STUDENT**.
3. Click a measurement row (or press keys `1`–`8`), then click its two landmarks.
4. **REPORT ↓** downloads a PNG report: your name, the fish photo with every graded marking (student lines plus the correct key when reveal is on), and a measurement/score table.

Only measurements enabled for the selected specimen are listed; the grade denominator uses the enabled measurements that have a key.

## Grading

- Every keyed measurement is worth **10 points**; the overall grade is `100 × Σ best / (10 × keyed)` shown as e.g. `86/100`.
- Per attempt: `score = 10 × (0.6 × lmTerm + 0.4 × lenTerm)` where `lmTerm` fades with landmark error and `lenTerm` fades with length error; both reach 0 at twice the tolerance. The best attempt per measurement sticks.
- TL / SL / FL are graded as **horizontal projections** (`|x₂−x₁|`) with the line drawn flat at 180°, matching the reference diagram; all other measurements use straight-line distance.
- Click order is irrelevant (either endpoint may be clicked first).
- Tolerance presets: strict / normal / lenient (editable in TEACHER mode) set the error scale.

## Teacher mode

Click the **TEACHER** button in the top bar and enter the PIN. **Default PIN: `Forget@GIT123`**.

The password is stored in the browser (`ml.pin2`). If a PIN is lost, clear `ml.pin2` in DevTools → Application → Local Storage and the default is used again.

Teacher mode adds four tabs:

### MEASUREMENTS
The graded table. Selecting a row arms it; clicking two points sets that measurement's key for the current specimen. `COPY KEY JSON` copies the current key.

### TRAITS
Global measurement definitions — add, edit, delete, reorder. Order sets the `1`–`8` shortcuts.

- `id` is a short uppercase code (1–8 letters/digits/underscore).
- Renaming an ID migrates existing keys and progress for every specimen.
- Deleting a measurement removes its keys from every specimen after confirmation.
- `HORIZ` marks a measurement as a horizontal projection (TL/SL/FL style).
- Adding a measurement makes it visible on all specimens; it stays unkeyed until you set it.

### SPECIMENS
- **UPLOAD IMAGE…** (or drag an image onto the stage) adds a specimen. The image is stored as-is, its pixel dimensions are read automatically, and `image` is set to `assets/img/<slug>.<ext>`.
- Edit the display name and note; the ID is fixed.
- Tick **VISIBLE MEASUREMENTS** to hide traits that do not apply to this specimen (e.g. `FL` on a rounded-tail fish). Hidden keys are kept in the file.
- **DELETE SPECIMEN** removes it from the exported JSON; an image already published stays in the repo and can be deleted separately.

### EXPORT
- **DOWNLOAD ZIP** — one file containing `data/fish.json` plus every newly uploaded image under `assets/img/`. This is the hand-off file.
- **DOWNLOAD fish.json** — JSON only.
- **RESET DRAFT** — discards unpublished edits and uploaded images, then reloads the published data.

Workflow: author in TEACHER mode → `DOWNLOAD ZIP` → save it into `J:\BOREDOM\MORPHOMETRIC PROJECT\` → the agent unpacks it, validates, commits and pushes. After the commit is live, use **RESET DRAFT** so the browser stops overriding the published file.

Drafts (measurement list, per-fish traits, keys, names) are autosaved to `localStorage`; uploaded image bytes are kept in IndexedDB, so a refresh does not lose the session.

## `data/fish.json`

`measurements` is the global ordered list. Each specimen carries:

- `id`, `name`, `image`, `w`, `h`
- `answerKey`: `{ "TL": [{x,y},{x,y}], ... }` in native image pixels
- `traits` (optional): enabled measurement IDs; omitted means all are visible
- `note` (optional)

`_new` is an internal draft marker for uploaded specimens and is stripped on export.

## Grid marker tool (offline reference)

Double-click `tools/marker.html` — no server or install needed (works from `file://`).

- **LOAD IMAGE** (or drop a file) → coordinate grid overlay with labeled major lines
- **Click** = place a numbered marker; X/Y readings appear live in the status bar and table; add labels (e.g. `snout tip`)
- **WHEEL** = zoom at cursor, **DRAG** = pan
- **PAIR MODE** + two marker clicks = define a measurement (e.g. `TL`) with a dashed connector
- **EXPORT PNG** — full-resolution image with grid, numbered markers and pair lines
- **COPY FOR AI** — text report of all marker coordinates and pairs
- **COPY JSON** — machine-readable coordinates
- **OPEN EXISTING SPECIMEN** — quick-loads the repo's fish images

## Class records & visitor count (optional)

The site can append visits and report downloads to your private Google Sheet and show aggregate counts in a bottom-left chip. It is **disabled** while `assets/js/analytics-config.js` has an empty `url`; the site works normally without it.

1. Create a Google Sheet.
2. **Extensions → Apps Script**, paste `google-apps-script/Code.gs`, save.
3. Run `setup()` once and authorise it (creates `Visits`, `Reports`, `Summary`). If the script cannot find the Sheet in the web app, paste the Sheet ID into `SPREADSHEET_ID` at the top of `Code.gs`.
4. **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Copy the `/exec` URL into `assets/js/analytics-config.js` (and the same `token` if you set one in `Code.gs`).
6. Commit/push.

What is recorded:

- `Visits`: timestamp, session ID, browser ID, name, page — one row per session.
- `Reports`: timestamp, name, fish, score, tolerance, passed/total, per-measurement JSON — one row per report download.
- `Summary`: visits, unique browser IDs, reports, average score.

Names stay in the private Sheet. The site only receives counts; the chip shows `VISITS · REPORTS` and never a name. The name prompt appears once per **session**; a refresh keeps the name, a new tab/visit asks again. **ANONYMOUS** is allowed.

**Privacy:** keep the Sheet private, log no IPs, and follow your school's consent/retention rules for student names (especially minors). The web app URL is public, so treat the records as class statistics rather than an official gradebook.

**CORS:** writes use `sendBeacon`/`no-cors` POST; stats use JSONP. If a mobile browser refuses the write, put a tiny Cloudflare Worker proxy in front of the Apps Script URL — still free.

## Deploy to GitHub Pages

```
cd morphometrics-lab
git add .
git commit -m "Morphometrics lab"
git push
```

The repo is configured to publish `main` at the repository root. The site appears at `https://<you>.github.io/<repo>/`.
