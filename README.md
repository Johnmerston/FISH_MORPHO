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

1. The first visit of a session opens a full-page welcome. Enter your name, role and optional institution, or choose **Continue anonymously**. The name is printed on reports; role/institution are saved privately for class records.
2. Pick a specimen from **SPECIMEN**. The name can still be edited in **STUDENT**.
3. Click a measurement row (or press keys `1`–`8`), then click its two landmarks.
4. **REPORT ↓** downloads a PNG report: your name, the fish photo with every graded marking (student lines plus the correct key when reveal is on), and a measurement/score table.
5. **CONTACT** (top bar or welcome page) opens a message form; messages go to the private Contact sheet.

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

## Welcome page, class records & contact (optional)

The first visit of a session shows a full-page welcome. It collects **Name**, **Role**, optional **Institution**, and offers **Continue anonymously**. The name appears on reports; role/institution are saved privately for class records. A **CONTACT** button is in the top bar and on the welcome page.

The site can append visits, report downloads and contact messages to a private Google Sheet and show aggregate counts in a bottom-left chip. It is **disabled** while `assets/js/analytics-config.js` has an empty `url`.

1. Create a Google Sheet.
2. **Extensions → Apps Script**, paste `google-apps-script/Code.gs`, save.
3. Run `setup()` once and authorise it (creates `Visits`, `Reports`, `Contact`, `Summary`). When prompted, authorise the new `MailApp` scope so contact notifications can be sent. If updating from the earlier version, run `setup()` again — the Sheet is empty, so the headers update safely. If the web app cannot find the Sheet, paste its ID into `SPREADSHEET_ID`.
4. **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Copy the `/exec` URL into `assets/js/analytics-config.js`. The token is optional; leave both blank if you are not using one.
6. Commit/push.
7. Later edits to `Code.gs`: use **Manage deployments → Edit → New version** to keep the same URL, and rerun `setup()` when the sheet columns change.

What is recorded:

- `Visits`: timestamp, session ID, browser ID, name, role, institution, page — one row per session.
- `Reports`: timestamp, name, fish, score, tolerance, passed/total, per-measurement JSON — one row per report download. Join to `Visits` by session/student ID for role/institution.
- `Contact`: timestamp, name, email, message, status `New` — one row per contact form.
- `Summary`: visits, unique browser IDs, reports, average score, messages.

**Contact email:** `NOTIFY_EMAIL` at the top of `Code.gs` is set to `johnmerston@psgcas.ac.in`. Each message saves a row and emails you; the email’s reply-to is the sender. Free consumer quota is about **100 emails/day**; set `NOTIFY_EMAIL = ""` to disable. The row is saved even if the email fails. A honeypot and one-per-minute limit reduce spam, but the endpoint is public.

**Welcome/contact behaviour:**

- The welcome appears once per **session**; a refresh keeps the profile, a new tab/visit asks again.
- **Continue anonymously** skips name/role/institution.
- Contact is available from the welcome and the top-bar **CONTACT** button.
- The client only enables contact after the backend reports **version 2** (the new `Code.gs`). If you see “Contact is being updated”, the Apps Script deployment is still the old version — paste the new `Code.gs`, run `setup()`, and deploy a new version.
- The thank-you is optimistic (`no-cors`); the Sheet row and email are the real confirmation. Names/emails never come back to the public site.

**Privacy:** keep the Sheet private, log no IPs, and follow your school's consent/retention rules for student names and contact emails (especially minors). The web app URL is public, so treat the records as class statistics rather than an official gradebook.

**CORS:** writes use `sendBeacon`/`no-cors` POST; stats use JSONP. If a mobile browser refuses the write, put a tiny Cloudflare Worker proxy in front of the Apps Script URL — still free.

## Deploy to GitHub Pages

```
cd morphometrics-lab
git add .
git commit -m "Morphometrics lab"
git push
```

The repo is configured to publish `main` at the repository root. The site appears at `https://<you>.github.io/<repo>/`.
