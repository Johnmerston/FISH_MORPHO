/**
 * Morphometrics Lab — class records + visitor counter.
 *
 * SETUP
 * 1. Create a Google Sheet.
 * 2. Extensions → Apps Script, paste this file, save.
 * 3. Run setup() once (authorise it).
 * 4. Deploy → New deployment → Web app:
 *      Execute as: Me
 *      Who has access: Anyone
 *    Copy the /exec URL.
 * 5. Paste the /exec URL into assets/js/analytics-config.js.
 *    If you set TOKEN below, put the same token in analytics-config.js.
 *
 * The Sheet stays private. The web app only appends rows and returns
 * aggregate counts; it never returns names.
 */

const TOKEN = "";           // optional shared token (not secret — basic filter)
const SPREADSHEET_ID = "";  // optional; paste the Sheet ID if the bound script can't find it

const VISITS_SHEET = "Visits";
const REPORTS_SHEET = "Reports";
const SUMMARY_SHEET = "Summary";

/* ---------- setup ---------- */

function setup() {
  const ss = spreadsheet_();
  const visits = ss.getSheetByName(VISITS_SHEET) || ss.insertSheet(VISITS_SHEET);
  const reports = ss.getSheetByName(REPORTS_SHEET) || ss.insertSheet(REPORTS_SHEET);
  const summary = ss.getSheetByName(SUMMARY_SHEET) || ss.insertSheet(SUMMARY_SHEET);

  setHeaders_(visits, ["Timestamp", "Session ID", "Student ID", "Name", "Page"]);
  setHeaders_(reports, ["Timestamp", "Report ID", "Session ID", "Student ID", "Name", "Fish ID", "Fish Name", "Score", "Tolerance", "Passed", "Total", "Measurements"]);
  setHeaders_(summary, ["Metric", "Value"]);

  summary.getRange("A2").setValue("visits");
  summary.getRange("A3").setValue("students");
  summary.getRange("A4").setValue("reports");
  summary.getRange("A5").setValue("avgScore");
  summary.getRange("B2").setFormula("=COUNTA(Visits!A2:A)");
  summary.getRange("B3").setFormula("=COUNTUNIQUE(Visits!C2:C)");
  summary.getRange("B4").setFormula("=COUNTA(Reports!A2:A)");
  summary.getRange("B5").setFormula("=IFERROR(ROUND(AVERAGE(Reports!H2:H),1),0)");
  summary.getRange("A1:B1").setFontWeight("bold");
  summary.setColumnWidth(1, 160);
  summary.setColumnWidth(2, 140);

  visits.getRange("A2:A").setNumberFormat("yyyy-mm-dd hh:mm:ss");
  reports.getRange("A2:A").setNumberFormat("yyyy-mm-dd hh:mm:ss");
  visits.setColumnWidth(1, 150);
  reports.setColumnWidth(1, 150);
}

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("Morphometrics Lab")
      .addItem("Set up sheets", "setup")
      .addToUi();
  } catch (e) {}
}

function spreadsheet_() {
  if (SPREADSHEET_ID) return SpreadsheetApp.openById(SPREADSHEET_ID);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error("Open this script from the Sheet (Extensions → Apps Script) or set SPREADSHEET_ID.");
  return ss;
}

function sheet_(name) {
  ensureSetup_();
  const sh = spreadsheet_().getSheetByName(name);
  if (!sh) throw new Error("Missing sheet: " + name);
  return sh;
}

function ensureSetup_() {
  const ss = spreadsheet_();
  if (!ss.getSheetByName(VISITS_SHEET) || !ss.getSheetByName(REPORTS_SHEET) || !ss.getSheetByName(SUMMARY_SHEET)) {
    setup();
  }
}

function setHeaders_(sh, headers) {
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
  sh.setFrozenRows(1);
}

/* ---------- write endpoints ---------- */

function doPost(e) {
  try {
    const p = params_(e);
    if (TOKEN && String(p.token || "") !== TOKEN) return json_({ ok: false, error: "token" });
    ensureSetup_();

    const action = String(p.action || "");
    if (action === "visit") {
      appendVisit_(p);
      return json_({ ok: true });
    }
    if (action === "report") {
      appendReport_(p);
      return json_({ ok: true });
    }
    return json_({ ok: false, error: "action" });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function appendVisit_(p) {
  const sh = sheet_(VISITS_SHEET);
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    sh.appendRow([
      new Date(),
      clean_(p.sessionId, 80),
      clean_(p.studentId, 80),
      clean_(p.name, 60),
      clean_(p.page, 300)
    ]);
  } finally {
    lock.releaseLock();
  }
}

function appendReport_(p) {
  const sh = sheet_(REPORTS_SHEET);
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    sh.appendRow([
      new Date(),
      clean_(p.reportId, 80),
      clean_(p.sessionId, 80),
      clean_(p.studentId, 80),
      clean_(p.name, 60),
      clean_(p.fishId, 80),
      clean_(p.fishName, 120),
      num_(p.score),
      clean_(p.tolerance, 20),
      num_(p.passed),
      num_(p.total),
      clean_(p.measurements, 5000)
    ]);
  } finally {
    lock.releaseLock();
  }
}

/* ---------- read endpoint ---------- */

function doGet(e) {
  try {
    const p = params_(e);
    if (TOKEN && String(p.token || "") !== TOKEN) return json_({ ok: false, error: "token" });

    if (String(p.action || "") === "stats") {
      const data = stats_();
      const cb = String(p.callback || "");
      if (/^[A-Za-z_$][\w$]*$/.test(cb)) {
        return ContentService.createTextOutput(cb + "(" + JSON.stringify(data) + ")")
          .setMimeType(ContentService.MimeType.JAVASCRIPT);
      }
      return json_(data);
    }

    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function stats_() {
  ensureSetup_();
  const cache = CacheService.getScriptCache();
  const hit = cache.get("ml_stats");
  if (hit) {
    try { return JSON.parse(hit); } catch (e) {}
  }

  const ss = spreadsheet_();
  const visits = ss.getSheetByName(VISITS_SHEET);
  const reports = ss.getSheetByName(REPORTS_SHEET);
  const vRows = Math.max(0, visits.getLastRow() - 1);
  const rRows = Math.max(0, reports.getLastRow() - 1);

  let students = 0;
  if (vRows > 0) {
    const ids = visits.getRange(2, 3, vRows, 1).getValues().flat().filter(Boolean);
    students = new Set(ids.map(String)).size;
  }

  let avg = 0;
  if (rRows > 0) {
    const scores = reports.getRange(2, 8, rRows, 1).getValues().flat()
      .map(Number).filter(n => isFinite(n));
    if (scores.length) avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 10) / 10;
  }

  const data = { visits: vRows, students, reports: rRows, avgScore: avg };
  cache.put("ml_stats", JSON.stringify(data), 60);
  return data;
}

/* ---------- helpers ---------- */

function params_(e) {
  const out = {};
  if (e && e.parameter) {
    Object.keys(e.parameter).forEach(k => { out[k] = e.parameter[k]; });
  }
  const raw = e && e.postData && e.postData.contents;
  if (raw) {
    const t = String(raw).trim();
    if (t.charAt(0) === "{") {
      try {
        const j = JSON.parse(t);
        Object.keys(j).forEach(k => { out[k] = j[k]; });
      } catch (err) {}
    } else {
      t.split("&").forEach(pair => {
        const i = pair.indexOf("=");
        if (i < 0) return;
        const k = decodeURIComponent(pair.slice(0, i).replace(/\+/g, " "));
        const v = decodeURIComponent(pair.slice(i + 1).replace(/\+/g, " "));
        if (out[k] === undefined) out[k] = v;
      });
    }
  }
  return out;
}

function clean_(v, max) {
  let s = (v === undefined || v === null) ? "" : String(v);
  s = s.slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function num_(v) {
  const n = Number(v);
  return isFinite(n) ? n : 0;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
