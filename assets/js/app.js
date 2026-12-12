(() => {
  "use strict";

  const TOL = {
    strict: { lm: 0.02, min: 8, len: 2 },
    normal: { lm: 0.05, min: 15, len: 4 },
    lenient: { lm: 0.10, min: 30, len: 8 }
  };
  const PIN_DEFAULT = "Forget@GIT123";
  const LOUPE = 104;
  const ZOOM = 3;
  const ACC = "#0e7490";
  const OKC = "#15803d";
  const BADC = "#b91c1c";
  const KEYC = "#8a8a8a";

  const LS = {
    pin: "ml.pin2",
    oldPin: "ml.pin",
    tol: "ml.tol",
    reveal: "ml.reveal",
    draft: "ml.draft2",
    key: id => "ml.key." + id,
    prog: id => "ml.progress." + id
  };

  const SS = {
    student: "ml.student",
    role: "ml.role",
    institution: "ml.institution",
    profile: "ml.profileV2",
    visit: "ml.visitLogged",
    session: "ml.sessionId",
    stats: "ml.stats",
    statsAt: "ml.statsAt",
    contactAt: "ml.contactAt"
  };

  const ANALYTICS = window.ML_ANALYTICS || {};
  const ANALYTICS_URL = String(ANALYTICS.url || "").trim();
  const ANALYTICS_TOKEN = String(ANALYTICS.token || "").trim();

  const $ = id => document.getElementById(id);
  const els = {
    fishSelect: $("fishSelect"),
    studentInput: $("studentName"),
    reportBtn: $("reportBtn"),
    welcomeScreen: $("welcomeScreen"),
    welcomeMain: $("welcomeMain"),
    welcomeForm: $("welcomeForm"),
    welcomeName: $("welcomeName"),
    welcomeRole: $("welcomeRole"),
    welcomeInstitution: $("welcomeInstitution"),
    welcomeError: $("welcomeError"),
    welcomeAnonBtn: $("welcomeAnonBtn"),
    welcomeContactBtn: $("welcomeContactBtn"),
    contactBtn: $("contactBtn"),
    contactView: $("contactView"),
    contactForm: $("contactForm"),
    contactName: $("contactName"),
    contactEmail: $("contactEmail"),
    contactMessage: $("contactMessage"),
    contactWebsite: $("contactWebsite"),
    contactError: $("contactError"),
    contactSendBtn: $("contactSendBtn"),
    contactThanks: $("contactThanks"),
    contactBackBtn: $("contactBackBtn"),
    contactDoneBtn: $("contactDoneBtn"),
    visitChip: $("visitChip"),
    visitStats: $("visitStats"),
    scoreBox: $("scoreBox"),
    refBtn: $("refBtn"),
    modeBtn: $("modeBtn"),
    armedLabel: $("armedLabel"),
    measBody: $("measBody"),
    tolSel: $("tolSel"),
    revealChk: $("revealChk"),
    clearBtn: $("clearBtn"),
    resetBtn: $("resetBtn"),
    teacherTabs: $("teacherTabs"),
    tabMeas: $("tab-meas"),
    tabTraits: $("tab-traits"),
    tabSpecimens: $("tab-specimens"),
    tabExport: $("tab-export"),
    traitRows: $("traitRows"),
    traitErrors: $("traitErrors"),
    addTraitBtn: $("addTraitBtn"),
    fishIdInput: $("fishIdInput"),
    fishNameInput: $("fishNameInput"),
    fishNoteInput: $("fishNoteInput"),
    fishMeta: $("fishMeta"),
    fishUpload: $("fishUpload"),
    pickFishBtn: $("pickFishBtn"),
    fishTraitToggles: $("fishTraitToggles"),
    deleteFishBtn: $("deleteFishBtn"),
    teacherStatus: $("teacherStatus"),
    copyKeyBtn: $("copyKeyBtn"),
    dlKeyBtn: $("dlKeyBtn"),
    zipBtn: $("zipBtn"),
    pinBtn: $("pinBtn"),
    discardKeyBtn: $("discardKeyBtn"),
    promptBar: $("promptBar"),
    stage: $("stage"),
    fishImg: $("fishImg"),
    board: $("board"),
    loupe: $("loupe"),
    readout: $("readout"),
    refModal: $("refModal"),
    refClose: $("refClose"),
    toast: $("toast")
  };

  let data = null;
  let fish = null;
  let key = {};
  let prog = {};
  let active = null;
  let pts = [];
  let hover = null;
  let result = null;
  let teacher = false;
  let kDraft = [];
  let ready = false;
  let overlayUnit = 1;
  let stageObserver = null;
  let tab = "meas";
  let draftMode = false;
  let discarding = false;
  let saveTimer = null;
  let uploads = new Map(); // fish id -> { name, type, bytes, url }
  let student = ssGet(SS.student, "");
  let role = ssGet(SS.role, "");
  let institution = ssGet(SS.institution, "");
  let sessionId = ssGet(SS.session, "");
  let studentId = lsGet("ml.studentId", "");
  let backendVersion = 0;
  let contactReturn = "app";
  let tolerance = lsGet(LS.tol, "normal");
  let reveal = lsGet(LS.reveal, true);

  /* ---------- small helpers ---------- */

  function lsGet(k, d) {
    try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }
    catch (e) { return d; }
  }

  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { return false; }
  }

  function lsDel(k) {
    try { localStorage.removeItem(k); } catch (e) {}
  }

  function ssGet(k, d) {
    try { const v = sessionStorage.getItem(k); return v === null ? d : JSON.parse(v); }
    catch (e) { return d; }
  }

  function ssSet(k, v) {
    try { sessionStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { return false; }
  }

  function ssDel(k) {
    try { sessionStorage.removeItem(k); } catch (e) {}
  }

  function makeId() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      const v = c === "x" ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function fnum(n) { return Math.round(n).toLocaleString("en-US"); }
  function meas(id) { return data.measurements.find(m => m.id === id); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  function safeName(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "report";
  }
  function stamp() {
    const d = new Date();
    const p = n => String(n).padStart(2, "0");
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes());
  }

  let toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, 3200);
  }

  /* ---------- analytics / class records ---------- */

  let statsScript = null;

  function analyticsOn() { return !!ANALYTICS_URL; }

  function ensureIds() {
    if (!studentId) { studentId = makeId(); lsSet("ml.studentId", studentId); }
    if (!sessionId) { sessionId = makeId(); ssSet(SS.session, sessionId); }
  }

  function analyticsParams(obj) {
    const p = new URLSearchParams();
    Object.keys(obj).forEach(k => {
      const v = obj[k];
      if (v !== undefined && v !== null) p.set(k, String(v));
    });
    if (ANALYTICS_TOKEN) p.set("token", ANALYTICS_TOKEN);
    return p;
  }

  function sendAnalytics(obj) {
    if (!analyticsOn()) return;
    ensureIds();
    const body = analyticsParams(obj);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ANALYTICS_URL, body)) return;
    } catch (e) {}
    try {
      fetch(ANALYTICS_URL, { method: "POST", mode: "no-cors", body }).catch(() => {});
    } catch (e) {}
  }

  function logVisit(name) {
    if (!analyticsOn() || ssGet(SS.visit, false)) return;
    ssSet(SS.visit, true);
    sendAnalytics({
      action: "visit",
      sessionId,
      studentId,
      name,
      role,
      institution,
      page: location.pathname
    });
  }

  function logReport(name) {
    if (!analyticsOn() || teacher || !ready || !fish) return;
    const sc = currentScore();
    const rows = traitsOf(fish);
    const measurements = rows.map(m => {
      const p = prog[m.id];
      return {
        id: m.id,
        name: m.name,
        pass: !!(p && p.pass),
        score: p && p.score != null ? p.score : 0,
        attempts: p ? (p.attempts || 0) : 0
      };
    });
    sendAnalytics({
      action: "report",
      reportId: makeId(),
      sessionId,
      studentId,
      name: name || student || "Anonymous",
      fishId: fish.id,
      fishName: fish.name,
      score: sc.value,
      tolerance,
      passed: measurements.filter(x => x.pass).length,
      total: rows.length,
      measurements: JSON.stringify(measurements)
    });
  }

  function renderVisitChip(data) {
    if (!els.visitChip || !els.visitStats) return;
    if (!data || !student) { els.visitChip.hidden = true; return; }
    const v = Math.max(0, Number(data.visits) || 0);
    const r = Math.max(0, Number(data.reports) || 0);
    els.visitStats.textContent = "VISITS " + v.toLocaleString("en-US") + " \u00b7 REPORTS " + r.toLocaleString("en-US");
    els.visitChip.hidden = false;
  }

  function loadAnalyticsStats(force) {
    if (!analyticsOn()) { if (els.visitChip) els.visitChip.hidden = true; return; }
    const cached = ssGet(SS.stats, null);
    const at = ssGet(SS.statsAt, 0);
    if (cached && !force && Date.now() - at < 60 * 1000) {
      backendVersion = Number(cached.version) || 0;
      renderVisitChip(cached);
      return;
    }
    if (statsScript) { try { statsScript.remove(); } catch (e) {} statsScript = null; }
    let done = false;
    const cleanup = () => {
      if (done) return;
      done = true;
      if (statsScript) { try { statsScript.remove(); } catch (e) {} statsScript = null; }
    };
    window.__mlStats = data => {
      if (data && typeof data === "object") {
        backendVersion = Number(data.version) || 0;
        ssSet(SS.stats, data);
        ssSet(SS.statsAt, Date.now());
        renderVisitChip(data);
      }
      cleanup();
    };
    statsScript = document.createElement("script");
    const sep = ANALYTICS_URL.indexOf("?") >= 0 ? "&" : "?";
    statsScript.src = ANALYTICS_URL + sep + "action=stats&callback=__mlStats" +
      (ANALYTICS_TOKEN ? "&token=" + encodeURIComponent(ANALYTICS_TOKEN) : "");
    statsScript.onerror = cleanup;
    document.body.appendChild(statsScript);
    setTimeout(cleanup, 8000);
  }

  function clearWelcomeError() {
    if (els.welcomeError) els.welcomeError.textContent = "";
  }

  function setAppInert(on) {
    const top = document.querySelector(".topbar");
    const main = document.querySelector(".layout");
    if (top) top.inert = !!on;
    if (main) main.inert = !!on;
  }

  function showWelcome() {
    if (!els.welcomeScreen) return;
    els.welcomeScreen.hidden = false;
    document.body.classList.add("welcome-open");
    setAppInert(true);
    els.welcomeMain.hidden = false;
    els.contactView.hidden = true;
    els.welcomeName.value = student && student !== "Anonymous" ? student : "";
    els.welcomeRole.value = role || "";
    els.welcomeInstitution.value = institution || "";
    clearWelcomeError();
    els.welcomeScreen.scrollTop = 0;
    setTimeout(() => { try { els.welcomeName.focus(); } catch (e) {} }, 40);
  }

  function hideWelcome() {
    if (!els.welcomeScreen) return;
    els.welcomeScreen.hidden = true;
    document.body.classList.remove("welcome-open");
    setAppInert(false);
  }

  function showContact(from) {
    if (!els.welcomeScreen) return;
    contactReturn = from || "app";
    els.welcomeScreen.hidden = false;
    document.body.classList.add("welcome-open");
    setAppInert(true);
    els.welcomeMain.hidden = true;
    els.contactView.hidden = false;
    els.contactForm.hidden = false;
    els.contactThanks.hidden = true;
    els.contactName.value = student && student !== "Anonymous" ? student : "";
    els.contactEmail.value = "";
    els.contactMessage.value = "";
    els.contactWebsite.value = "";
    els.contactError.textContent = "";
    els.contactSendBtn.disabled = false;
    els.contactBackBtn.textContent = contactReturn === "welcome" ? "BACK" : "BACK TO WEBSITE";
    els.contactDoneBtn.textContent = contactReturn === "welcome" ? "BACK TO WELCOME" : "BACK TO WEBSITE";
    els.welcomeScreen.scrollTop = 0;
    setTimeout(() => { try { els.contactEmail.focus(); } catch (e) {} }, 40);
    loadAnalyticsStats(true);
  }

  function backFromContact() {
    if (contactReturn === "welcome") showWelcome();
    else hideWelcome();
  }

  function applyProfile(name, roleVal, institutionVal) {
    const n = String(name || "").trim().slice(0, 60);
    if (!n) return false;
    student = n;
    role = String(roleVal || "").trim().slice(0, 40);
    institution = String(institutionVal || "").trim().slice(0, 120);
    ssSet(SS.student, student);
    ssSet(SS.role, role);
    ssSet(SS.institution, institution);
    ssSet(SS.profile, 2);
    if (els.studentInput) els.studentInput.value = student;
    hideWelcome();
    logVisit(student);
    loadAnalyticsStats(false);
    return true;
  }

  function submitWelcome(e) {
    e.preventDefault();
    if (!els.welcomeForm) return;
    clearWelcomeError();
    const name = String(els.welcomeName.value || "").trim();
    const roleVal = String(els.welcomeRole.value || "");
    if (!name) {
      els.welcomeError.textContent = "Please enter your name, or continue anonymously.";
      els.welcomeName.focus();
      return;
    }
    if (!roleVal) {
      els.welcomeError.textContent = "Please select who you are.";
      els.welcomeRole.focus();
      return;
    }
    applyProfile(name, roleVal, els.welcomeInstitution.value);
  }

  function submitAnonymous() {
    applyProfile("Anonymous", "", "");
  }

  function submitContact(e) {
    e.preventDefault();
    if (!els.contactForm) return;
    els.contactError.textContent = "";
    const name = String(els.contactName.value || "").trim();
    const email = String(els.contactEmail.value || "").trim();
    const message = String(els.contactMessage.value || "").trim();

    // Honeypot: pretend success, send nothing.
    if (String(els.contactWebsite.value || "").trim()) {
      els.contactForm.hidden = true;
      els.contactThanks.hidden = false;
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      els.contactError.textContent = "Please enter a valid email address.";
      els.contactEmail.focus();
      return;
    }
    if (message.length < 5) {
      els.contactError.textContent = "Please write a message.";
      els.contactMessage.focus();
      return;
    }
    if (!analyticsOn()) {
      els.contactError.textContent = "Contact is not available yet. Please try again later.";
      return;
    }
    if (backendVersion < 2) {
      els.contactError.textContent = "Contact is being updated. Please try again in a minute.";
      loadAnalyticsStats(true);
      return;
    }
    const last = Number(ssGet(SS.contactAt, 0)) || 0;
    if (Date.now() - last < 60000) {
      els.contactError.textContent = "Please wait a moment before sending another message.";
      return;
    }
    ssSet(SS.contactAt, Date.now());

    sendAnalytics({
      action: "contact",
      sessionId,
      studentId,
      name: name || (student !== "Anonymous" ? student : ""),
      email,
      message,
      role,
      institution,
      page: location.pathname
    });

    els.contactForm.hidden = true;
    els.contactThanks.hidden = false;
    try { els.contactThanks.scrollIntoView({ block: "nearest" }); } catch (e) {}
  }

  function tols(trueLen) {
    const t = TOL[tolerance];
    return { lm: Math.max(t.min, trueLen * t.lm), len: t.len };
  }

  /* ---------- model helpers ---------- */

  function traitsOf(f) {
    if (!f || !Array.isArray(f.traits)) return data.measurements;
    const ids = new Set(f.traits);
    return data.measurements.filter(m => ids.has(m.id));
  }

  function visibleMeas() { return traitsOf(fish); }

  function imgSrc(f) {
    const up = f && uploads.get(f.id);
    return up && up.url ? up.url : (f ? f.image : "");
  }

  function currentScore() {
    const rows = fish ? traitsOf(fish) : [];
    const keyed = rows.filter(m => key[m.id]);
    if (!keyed.length) return { text: "--/100", n: 0, value: 0 };
    const total = keyed.reduce((s, m) => s + ((prog[m.id] && prog[m.id].score) || 0), 0);
    const value = Math.round(100 * total / (10 * keyed.length));
    return { text: value + "/100", n: keyed.length, value };
  }

  /* ---------- draft + image storage ---------- */

  function saveDraft() {
    if (!data || discarding) return;
    draftMode = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (!lsSet(LS.draft, data)) toast("autosave failed - export soon");
      renderTeacherStatus();
    }, 250);
  }

  function idbOpen() {
    return new Promise((res, rej) => {
      if (!("indexedDB" in window)) { rej(new Error("no indexeddb")); return; }
      let req;
      try { req = indexedDB.open("ml-drafts", 1); } catch (e) { rej(e); return; }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("images")) db.createObjectStore("images");
      };
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
  }

  async function idbAll() {
    const db = await idbOpen();
    return new Promise((res, rej) => {
      const tx = db.transaction("images", "readonly");
      const out = [];
      const req = tx.objectStore("images").openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (c) { out.push([c.key, c.value]); c.continue(); } else res(out);
      };
      req.onerror = () => rej(req.error);
    });
  }

  async function idbPut(id, rec) {
    try {
      const db = await idbOpen();
      await new Promise((res, rej) => {
        const tx = db.transaction("images", "readwrite");
        tx.objectStore("images").put(rec, id);
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
    } catch (e) {}
  }

  async function idbDel(id) {
    try {
      const db = await idbOpen();
      await new Promise((res, rej) => {
        const tx = db.transaction("images", "readwrite");
        tx.objectStore("images").delete(id);
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
    } catch (e) {}
  }

  async function idbClear() {
    try {
      const db = await idbOpen();
      await new Promise((res, rej) => {
        const tx = db.transaction("images", "readwrite");
        tx.objectStore("images").clear();
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
    } catch (e) {}
  }

  /* ---------- specimen loading ---------- */

  function loadFish(id) {
    const src = data.fish.find(f => f.id === id) || data.fish[0];
    fish = src;
    if (!fish.answerKey || typeof fish.answerKey !== "object") fish.answerKey = {};
    key = fish.answerKey;
    prog = lsGet(LS.prog(src.id), null) || {};
    active = null;
    pts = [];
    hover = null;
    result = null;
    kDraft = [];
    ready = false;
    hideLoupe();
    els.fishSelect.value = src.id;
    els.promptBar.textContent = "LOADING " + src.name.toUpperCase();
    els.readout.textContent = "loading image " + (src.image || "(no image)") + " ...";
    els.fishImg.onload = () => {
      ready = true;
      els.board.setAttribute("viewBox", "0 0 " + els.fishImg.naturalWidth + " " + els.fishImg.naturalHeight);
      updateOverlayUnit();
      render();
    };
    els.fishImg.onerror = () => {
      ready = false;
      els.promptBar.textContent = "ERROR - image not found";
      els.readout.textContent = "cannot load image: " + (src.image || "(none)") + "\ncheck the path in data/fish.json";
      renderTable();
    };
    els.fishImg.src = imgSrc(src);
    render();
  }

  function rebuildFishSelect() {
    els.fishSelect.innerHTML = "";
    data.fish.forEach(f => {
      const o = document.createElement("option");
      o.value = f.id;
      o.textContent = f.name.toUpperCase();
      els.fishSelect.appendChild(o);
    });
    if (fish) els.fishSelect.value = fish.id;
  }

  /* ---------- tabs ---------- */

  function setTab(name) {
    if (!teacher) name = "meas";
    tab = name;
    const panels = { meas: els.tabMeas, traits: els.tabTraits, specimens: els.tabSpecimens, export: els.tabExport };
    Object.keys(panels).forEach(k => { panels[k].hidden = k !== name; });
    Array.prototype.forEach.call(els.teacherTabs.querySelectorAll(".tab"), b => {
      b.classList.toggle("on", b.dataset.tab === name);
    });
    render();
  }

  /* ---------- rendering ---------- */

  function renderTable() {
    els.measBody.innerHTML = "";
    visibleMeas().forEach(m => {
      const tr = document.createElement("tr");
      const has = !!key[m.id];
      const p = prog[m.id];
      if (active === m.id) tr.classList.add("armed");
      if (p && p.pass) tr.classList.add("done-pass");
      else if (p) tr.classList.add("done-fail");
      if (!teacher && !has) {
        tr.setAttribute("aria-disabled", "true");
        tr.title = "answer key not set for this measurement";
      }
      const st = teacher
        ? (has ? "SET" : "--")
        : (p ? (p.pass ? "OK" : "XX") : "--");
      let sc = "";
      if (!teacher && p) sc = p.score != null ? p.score.toFixed(1) : (p.pass ? "10.0" : "");
      tr.innerHTML =
        '<td class="m-id">' + esc(m.id) + "</td>" +
        '<td class="m-name">' + esc(m.name) + "</td>" +
        '<td class="m-sc">' + sc + "</td>" +
        '<td class="m-st st">' + st + "</td>";
      tr.addEventListener("click", () => arm(m.id));
      els.measBody.appendChild(tr);
    });
  }

  function updateOverlayUnit() {
    const W = els.fishImg.naturalWidth || 1;
    const H = els.fishImg.naturalHeight || 1;
    const r = els.board.getBoundingClientRect();
    const dw = r.width > 0 ? r.width : W;
    const dh = r.height > 0 ? r.height : H;
    overlayUnit = Math.max(W / dw, H / dh) || 1;
  }

  function renderOverlay() {
    if (!ready || !fish) { els.board.innerHTML = ""; return; }
    const u = overlayUnit || 1;
    const W = els.fishImg.naturalWidth;
    const H = els.fishImg.naturalHeight;
    const badgeR = 10 * u;
    const badgeRing = 3.5 * u;
    const badgeGap = 2 * u;
    const badgeHair = 1 * u;
    const badgeOuter = badgeR + badgeRing / 2 + badgeGap;
    const numFont = 11.5 * u;
    const lineW = 5 * u;
    const haloW = lineW + 4 * u;
    const dropW = 1.5 * u;
    const dropDash = (4 * u) + " " + (4 * u);
    const keyW = 2.5 * u;
    const keyHaloW = keyW + 2.5 * u;
    const keyDash = (10 * u) + " " + (7 * u);
    const keyR = 7 * u;
    const keyRing = 2 * u;
    const previewW = 3.5 * u;
    const previewHaloW = previewW + 3 * u;
    const previewDash = (7 * u) + " " + (5 * u);
    const idFont = 18 * u;
    const idOutline = 4 * u;
    let s = "";
    const m = active ? meas(active) : null;
    const flat = !!(m && m.horizontal);
    const showKey = !!(m && key[m.id] && (teacher || (result && reveal)));
    if (showKey) {
      const k = key[m.id];
      const ky = flat ? k[0].y : k[1].y;
      s += '<line x1="' + k[0].x + '" y1="' + k[0].y + '" x2="' + k[1].x + '" y2="' + ky +
        '" stroke="#fff" stroke-width="' + keyHaloW + '" stroke-dasharray="' + keyDash + '" stroke-linecap="round" opacity="0.7"/>';
      s += '<line x1="' + k[0].x + '" y1="' + k[0].y + '" x2="' + k[1].x + '" y2="' + ky +
        '" stroke="' + KEYC + '" stroke-width="' + keyW + '" stroke-dasharray="' + keyDash + '" stroke-linecap="round"/>';
      if (flat) {
        s += '<line x1="' + k[1].x + '" y1="' + ky + '" x2="' + k[1].x + '" y2="' + k[1].y +
          '" stroke="' + KEYC + '" stroke-width="' + dropW + '" stroke-dasharray="' + dropDash + '" opacity="0.55"/>';
      }
      s += '<circle cx="' + k[0].x + '" cy="' + k[0].y + '" r="' + keyR + '" fill="#fff" fill-opacity="0.85" stroke="' + KEYC + '" stroke-width="' + keyRing + '"/>';
      s += '<circle cx="' + k[1].x + '" cy="' + k[1].y + '" r="' + keyR + '" fill="#fff" fill-opacity="0.85" stroke="' + KEYC + '" stroke-width="' + keyRing + '"/>';
    }
    if (m) {
      const shown = teacher ? kDraft : pts;
      const previewFrom = shown.length === 1 ? shown[0] : null;
      if (previewFrom && hover) {
        s += '<line x1="' + previewFrom.x + '" y1="' + previewFrom.y + '" x2="' + hover.x + '" y2="' + (flat ? previewFrom.y : hover.y) +
          '" stroke="#fff" stroke-width="' + previewHaloW + '" stroke-dasharray="' + previewDash + '" stroke-linecap="round" opacity="0.75"/>';
        s += '<line x1="' + previewFrom.x + '" y1="' + previewFrom.y + '" x2="' + hover.x + '" y2="' + (flat ? previewFrom.y : hover.y) +
          '" stroke="' + ACC + '" stroke-width="' + previewW + '" stroke-dasharray="' + previewDash + '" stroke-linecap="round" opacity="0.95"/>';
      }
      if (shown.length >= 2) {
        const lineCol = teacher ? ACC : (result ? (result.pass ? OKC : BADC) : ACC);
        const y2 = flat ? shown[0].y : shown[1].y;
        s += '<line x1="' + shown[0].x + '" y1="' + shown[0].y + '" x2="' + shown[1].x + '" y2="' + y2 +
          '" stroke="#fff" stroke-width="' + haloW + '" stroke-linecap="round" opacity="0.9"/>';
        s += '<line x1="' + shown[0].x + '" y1="' + shown[0].y + '" x2="' + shown[1].x + '" y2="' + y2 +
          '" stroke="' + lineCol + '" stroke-width="' + lineW + '" stroke-linecap="round"/>';
        if (flat) {
          s += '<line x1="' + shown[1].x + '" y1="' + y2 + '" x2="' + shown[1].x + '" y2="' + shown[1].y +
            '" stroke="#fff" stroke-width="' + (dropW + 2 * u) + '" stroke-dasharray="' + dropDash + '" opacity="0.55"/>';
          s += '<line x1="' + shown[1].x + '" y1="' + y2 + '" x2="' + shown[1].x + '" y2="' + shown[1].y +
            '" stroke="' + lineCol + '" stroke-width="' + dropW + '" stroke-dasharray="' + dropDash + '" opacity="0.7"/>';
        }
      }
      shown.forEach((p, i) => {
        let col = ACC;
        if (!teacher && result) col = result.d[i] <= result.lm ? OKC : BADC;
        s += '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + badgeOuter + '" fill="#fff" stroke="#111" stroke-opacity="0.35" stroke-width="' + badgeHair + '"/>';
        s += '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + badgeR + '" fill="#fff" stroke="' + col + '" stroke-width="' + badgeRing + '"/>';
        s += '<text x="' + p.x + '" y="' + (p.y + numFont * 0.36) + '" text-anchor="middle" font-size="' + numFont + '" font-weight="700" fill="' + col +
          '" font-family="ui-monospace,monospace">' + (i + 1) + "</text>";
      });
      if (shown.length >= 2) {
        const mx = (shown[0].x + shown[1].x) / 2;
        const my = (flat ? shown[0].y : (shown[0].y + shown[1].y) / 2);
        const col = teacher ? ACC : (result ? (result.pass ? OKC : BADC) : ACC);
        const lx = Math.min(Math.max(mx, idFont), Math.max(W - idFont, idFont));
        const ly = Math.max(my - 20 * u, idFont + 2 * u);
        s += '<text x="' + lx + '" y="' + ly + '" text-anchor="middle" font-size="' + idFont + '" font-weight="700" fill="' + col +
          '" font-family="ui-monospace,monospace" stroke="#fff" stroke-width="' + idOutline + '" paint-order="stroke">' + esc(m.id) + "</text>";
      }
    }
    els.board.innerHTML = s;
  }

  function renderPrompt() {
    if (!ready) return;
    if (!active) {
      els.promptBar.innerHTML = teacher
        ? "TEACHER MODE &mdash; select a measurement row, then click its two correct landmark points"
        : "select a measurement row to begin &middot; keys 1-8 are shortcuts";
      return;
    }
    const m = meas(active);
    if (teacher) {
      const n = kDraft.length;
      const pn = n === 0 ? m.pnames[0] : m.pnames[1];
      els.promptBar.innerHTML = "SET KEY &middot; <b>" + esc(m.id) + "</b> &mdash; click " + (n + 1) + "/2: <b>" + esc(pn) + "</b>";
    } else if (result) {
      els.promptBar.innerHTML = "GRADED &middot; <b>" + esc(m.id) + "</b> &mdash; click the image to retry, or select another row &middot; <span class='dim'>ESC clears</span>";
    } else if (pts.length === 0) {
      els.promptBar.innerHTML = "MEASURE &middot; <b>" + esc(m.id) + "</b> &mdash; click point 1/2: <b>" + esc(m.pnames[0]) + "</b>";
    } else {
      els.promptBar.innerHTML = "MEASURE &middot; <b>" + esc(m.id) + "</b> &mdash; click point 2/2: <b>" + esc(m.pnames[1]) + "</b>";
    }
  }

  function renderReadout() {
    if (!ready || !fish) return;
    const lines = [];
    const rows = visibleMeas();
    const keyed = rows.filter(m => key[m.id]).length;

    if (!active) {
      lines.push('<span class="k">READY  </span><span class="v">' + esc(fish.name) + "</span>");
      lines.push('<span class="k">image  </span><span class="v">' + els.fishImg.naturalWidth + " x " + els.fishImg.naturalHeight + " px</span>");
      lines.push('<span class="k">key    </span><span class="v">' + keyed + "/" + rows.length + " measurements keyed</span>");
      const sc = currentScore();
      lines.push('<span class="k">grade  </span><span class="v">' + sc.text + "</span>");
      if (fish.note) lines.push('<span class="k">note   </span><span class="v dim">' + esc(fish.note) + "</span>");
      if (!teacher && keyed === 0) lines.push("");
      if (!teacher && keyed === 0) lines.push('<span class="bad">no answer key for this specimen - teacher must set landmarks first</span>');
      els.readout.innerHTML = lines.join("\n");
      return;
    }

    const m = meas(active);

    if (teacher) {
      lines.push('<span class="k">KEY EDIT</span><span class="v hi"> ' + esc(m.id) + " - " + esc(m.name) + "</span>");
      lines.push('<span class="k">def    </span><span class="v">' + esc(m.def || "") + "</span>");
      lines.push("");
      if (key[m.id]) {
        const tl = dist(key[m.id][0], key[m.id][1]);
        lines.push('<span class="k">current key</span><span class="v"> (' + fnum(key[m.id][0].x) + ", " + fnum(key[m.id][0].y) + ") -> (" +
          fnum(key[m.id][1].x) + ", " + fnum(key[m.id][1].y) + ")</span>");
        lines.push('<span class="k">length  </span><span class="v">' + fnum(tl) + " px</span>");
        lines.push("");
        lines.push("click two points on the image to overwrite this key");
      } else {
        lines.push('<span class="bad">no key set for this measurement</span>');
        lines.push("");
        lines.push("click two points on the image: <b>" + esc(m.pnames[0]) + "</b> then <b>" + esc(m.pnames[1]) + "</b>");
      }
      els.readout.innerHTML = lines.join("\n");
      return;
    }

    if (!result) {
      lines.push('<span class="k">ARMED  </span><span class="v hi">' + esc(m.id) + " - " + esc(m.name) + "</span>");
      lines.push('<span class="k">def    </span><span class="v">' + esc(m.def || "") + "</span>");
      lines.push("");
      if (pts.length === 0) {
        lines.push("click point 1/2: <b>" + esc(m.pnames[0]) + "</b>");
      } else {
        lines.push('<span class="k">placed  </span><span class="v">' + esc(m.pnames[0]) + "</span>");
        lines.push("click point 2/2: <b>" + esc(m.pnames[1]) + "</b>");
      }
      lines.push("");
      const tt = TOL[tolerance];
      lines.push('<span class="k">tolerance </span><span class="v">' + tolerance.toUpperCase() +
        " &mdash; landmarks &plusmn;" + (tt.lm * 100) + "% (min " + tt.min + " px), length &plusmn;" + tt.len + "%</span>");
      els.readout.innerHTML = lines.join("\n");
      return;
    }

    const r = result;
    const names = r.rev ? [m.pnames[1], m.pnames[0]] : m.pnames;
    const verdict = r.pass
      ? '<span class="ok">RESULT PASS</span>'
      : '<span class="bad">RESULT FAIL</span>';
    lines.push(verdict + '<span class="k">  </span><span class="v">' + esc(m.id) + " - " + esc(m.name) + "</span>");
    lines.push('<span class="k">score   </span><span class="v hi">' + r.score.toFixed(1) + " / 10</span>" +
      '<span class="k">   best </span><span class="v">' + (prog[active] ? (prog[active].score || 0).toFixed(1) : "0.0") + " / 10</span>");
    r.d.forEach((d, i) => {
      lines.push('<span class="k">landmark ' + (i + 1) + '</span><span class="v"> ' +
        (d <= r.lm ? '<span class="ok">OK  </span>' : '<span class="bad">FAIL</span>') + "  " + esc(names[i]) + "</span>");
    });
    lines.push('<span class="k">length   </span><span class="v">' +
      (r.lenErr <= r.lenTol ? '<span class="ok">OK  </span>' : '<span class="bad">FAIL</span>') +
      "  within tolerance</span>");
    if (!r.pass) lines.push("");
    if (!r.pass) lines.push('<span class="k">dashed gray line = correct measurement</span>');
    els.readout.innerHTML = lines.join("\n");
  }

  function renderScore() {
    els.scoreBox.textContent = fish ? currentScore().text : "--/100";
  }

  function renderArmedLabel() {
    els.armedLabel.textContent = active
      ? (teacher ? "SET KEY " + active : "ARMED " + active)
      : (teacher ? "TEACHER" : "IDLE");
  }

  function renderTraitEditor() {
    if (!teacher) return;
    els.traitRows.innerHTML = "";
    data.measurements.forEach((m, i) => {
      const row = document.createElement("div");
      row.className = "trait-row";
      row.innerHTML =
        '<div class="trait-line">' +
          '<input class="t-id mono" value="' + esc(m.id) + '" aria-label="measurement id" title="short id (1-8 chars)">' +
          '<input class="t-name" value="' + esc(m.name) + '" aria-label="measurement name">' +
          '<span class="t-actions">' +
            '<button type="button" class="icon-btn" data-act="up" title="move up">&#8593;</button>' +
            '<button type="button" class="icon-btn" data-act="down" title="move down">&#8595;</button>' +
            '<button type="button" class="icon-btn danger" data-act="del" title="delete">&times;</button>' +
          '</span>' +
        '</div>' +
        '<input class="t-def" value="' + esc(m.def || "") + '" aria-label="definition" placeholder="definition shown to students">' +
        '<div class="trait-line">' +
          '<label class="mini">P1 <input class="t-p1" value="' + esc((m.pnames || [])[0] || "") + '"></label>' +
          '<label class="mini">P2 <input class="t-p2" value="' + esc((m.pnames || [])[1] || "") + '"></label>' +
          '<label class="chk"><input type="checkbox" class="t-horiz"' + (m.horizontal ? " checked" : "") + '> HORIZ</label>' +
        '</div>';
      const q = sel => row.querySelector(sel);
      q(".t-id").addEventListener("change", e => renameTrait(m, e.target.value));
      q(".t-name").addEventListener("change", e => { m.name = e.target.value.trim(); saveDraft(); renderTraitEditor(); });
      q(".t-def").addEventListener("change", e => { m.def = e.target.value.trim(); saveDraft(); });
      q(".t-p1").addEventListener("change", e => {
        m.pnames = m.pnames || ["", ""];
        m.pnames[0] = e.target.value.trim();
        saveDraft();
      });
      q(".t-p2").addEventListener("change", e => {
        m.pnames = m.pnames || ["", ""];
        m.pnames[1] = e.target.value.trim();
        saveDraft();
      });
      q(".t-horiz").addEventListener("change", e => { m.horizontal = e.target.checked; saveDraft(); renderTable(); });
      row.querySelector('[data-act="up"]').addEventListener("click", () => moveTrait(i, -1));
      row.querySelector('[data-act="down"]').addEventListener("click", () => moveTrait(i, 1));
      row.querySelector('[data-act="del"]').addEventListener("click", () => deleteTrait(m));
      els.traitRows.appendChild(row);
    });
    const errs = validateExport().filter(e => /measurement|point names|at least one/i.test(e));
    els.traitErrors.textContent = errs.join(" · ");
  }

  function renderSpecimenEditor() {
    if (!teacher || !fish) return;
    els.fishIdInput.value = fish.id;
    els.fishNameInput.value = fish.name || "";
    els.fishNoteInput.value = fish.note || "";
    els.fishMeta.textContent = (fish.image || "(no image)") + " · " + (fish.w || "?") + " x " + (fish.h || "?") + " px" +
      (fish._new ? " · new upload" : "");
    const enabled = new Set(Array.isArray(fish.traits) ? fish.traits : data.measurements.map(m => m.id));
    els.fishTraitToggles.innerHTML = "";
    data.measurements.forEach(m => {
      const lab = document.createElement("label");
      lab.className = "chk";
      lab.innerHTML = '<input type="checkbox"' + (enabled.has(m.id) ? " checked" : "") + '> <span>' + esc(m.id) + "</span>";
      lab.querySelector("input").addEventListener("change", e => {
        let arr = Array.isArray(fish.traits) ? fish.traits.slice() : data.measurements.map(x => x.id);
        if (e.target.checked) {
          if (!arr.includes(m.id)) arr.push(m.id);
        } else {
          arr = arr.filter(t => t !== m.id);
          if (active === m.id) { active = null; pts = []; result = null; }
        }
        fish.traits = arr;
        saveDraft();
        render();
      });
      els.fishTraitToggles.appendChild(lab);
    });
  }

  function renderTeacherStatus() {
    if (!teacher || !data) return;
    const errs = validateExport();
    const rows = traitsOf(fish);
    const keyed = rows.filter(m => key[m.id]).length;
    const newCount = data.fish.filter(f => f._new).length;
    const parts = [];
    parts.push('draft: ' + (draftMode ? '<span class="bad">unpublished</span>' : "none"));
    parts.push("measurements: " + data.measurements.length + " · specimens: " + data.fish.length + (newCount ? " (" + newCount + " new)" : ""));
    parts.push("current key: " + keyed + "/" + rows.length);
    if (errs.length) {
      parts.push('<span class="bad">' + errs.length + " issue" + (errs.length > 1 ? "s" : "") + " - see EXPORT</span>");
    } else {
      parts.push('<span class="ok">ready to export</span>');
    }
    els.teacherStatus.innerHTML = parts.join("<br>");
  }

  function render() {
    if (!data) return;
    if (ready) updateOverlayUnit();
    renderTable();
    renderOverlay();
    renderPrompt();
    renderReadout();
    renderScore();
    renderArmedLabel();
    if (teacher) {
      if (tab === "traits") renderTraitEditor();
      if (tab === "specimens") renderSpecimenEditor();
      renderTeacherStatus();
    }
  }

  /* ---------- trait editing ---------- */

  function moveTrait(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= data.measurements.length) return;
    const arr = data.measurements;
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
    saveDraft();
    renderTraitEditor();
    renderTable();
    renderScore();
  }

  function renameTrait(m, raw) {
    const oldId = m.id;
    const newId = String(raw || "").trim().toUpperCase();
    if (!/^[A-Z0-9_]{1,8}$/.test(newId)) {
      toast("measurement id must be 1-8 letters, digits or _");
      renderTraitEditor();
      return;
    }
    if (newId === oldId) { renderTraitEditor(); return; }
    if (data.measurements.some(x => x !== m && x.id === newId)) {
      toast("measurement id " + newId + " already exists");
      renderTraitEditor();
      return;
    }
    if (key[oldId]) {
      key[newId] = key[oldId];
      delete key[oldId];
    }
    data.fish.forEach(f => {
      if (f.answerKey && f.answerKey[oldId]) {
        f.answerKey[newId] = f.answerKey[oldId];
        delete f.answerKey[oldId];
      }
      if (Array.isArray(f.traits)) f.traits = f.traits.map(t => t === oldId ? newId : t);
    });
    data.fish.forEach(f => {
      const p = f.id === fish.id ? prog : lsGet(LS.prog(f.id), null);
      if (p && Object.prototype.hasOwnProperty.call(p, oldId)) {
        p[newId] = p[oldId];
        delete p[oldId];
        if (f.id !== fish.id) lsSet(LS.prog(f.id), p);
      }
    });
    if (fish) lsSet(LS.prog(fish.id), prog);
    m.id = newId;
    if (active === oldId) active = newId;
    saveDraft();
    render();
    renderTraitEditor();
    toast("trait renamed - keys migrated");
  }

  function deleteTrait(m) {
    if (!confirm("Delete measurement " + m.id + " (" + m.name + ") for every specimen?\nIts saved keys will be removed.")) return;
    data.measurements = data.measurements.filter(x => x !== m);
    data.fish.forEach(f => {
      if (f.answerKey) delete f.answerKey[m.id];
      if (Array.isArray(f.traits)) f.traits = f.traits.filter(t => t !== m.id);
      const p = f.id === fish.id ? prog : lsGet(LS.prog(f.id), null);
      if (p && p[m.id]) {
        delete p[m.id];
        if (f.id !== fish.id) lsSet(LS.prog(f.id), p);
      }
    });
    if (fish) lsSet(LS.prog(fish.id), prog);
    if (active === m.id) { active = null; pts = []; result = null; }
    saveDraft();
    render();
    renderTraitEditor();
  }

  function addTrait() {
    let n = 1;
    while (data.measurements.some(m => m.id === "NEW" + n)) n++;
    const m = {
      id: "NEW" + n,
      name: "New measurement",
      def: "",
      pnames: ["point 1", "point 2"],
      horizontal: false
    };
    data.measurements.push(m);
    data.fish.forEach(f => {
      if (Array.isArray(f.traits) && !f.traits.includes(m.id)) f.traits.push(m.id);
    });
    if (!teacher) return;
    saveDraft();
    renderTraitEditor();
    renderTable();
    toast("measurement added - edit its fields");
  }

  /* ---------- specimen editing ---------- */

  function imageSize(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => rej(new Error("bad image"));
      im.src = src;
    });
  }

  async function addSpecimenFile(file) {
    if (!file || !/^image\//.test(file.type)) { toast("choose an image file"); return; }
    let bytes;
    try { bytes = await file.arrayBuffer(); } catch (e) { toast("cannot read that file"); return; }
    const ext = ((file.name.match(/\.[a-z0-9]+$/i) || [".png"])[0]).toLowerCase();
    const base = (file.name.replace(/\.[^.]+$/, "") || "fish")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "fish";
    let id = base;
    let n = 2;
    const pathUsed = cand => data.fish.some(f => {
      if (f.id === cand) return true;
      return f.image && f.image.toLowerCase() === ("assets/img/" + cand + ext).toLowerCase();
    });
    while (pathUsed(id)) id = base + "-" + (n++);
    const url = URL.createObjectURL(file);
    let dims;
    try { dims = await imageSize(url); }
    catch (e) { URL.revokeObjectURL(url); toast("cannot read image dimensions"); return; }

    const label = base.replace(/-/g, " ").replace(/\b[a-z]/g, c => c.toUpperCase());
    const f = {
      id,
      name: label,
      image: "assets/img/" + id + ext,
      w: dims.w,
      h: dims.h,
      traits: data.measurements.map(m => m.id),
      answerKey: {},
      _new: true
    };
    uploads.set(id, { name: id + ext, type: file.type, bytes, url });
    idbPut(id, { name: id + ext, type: file.type, bytes });
    data.fish.push(f);
    rebuildFishSelect();
    saveDraft();
    loadFish(id);
    setTab("specimens");
    toast("image added - key its measurements, then export");
  }

  async function deleteSpecimen() {
    if (!fish) return;
    if (data.fish.length <= 1) { toast("keep at least one specimen"); return; }
    if (!confirm("Remove specimen " + fish.name + " from the exported data?\nAny image already published stays in the repo.")) return;
    const id = fish.id;
    data.fish = data.fish.filter(f => f.id !== id);
    const up = uploads.get(id);
    if (up && up.url) URL.revokeObjectURL(up.url);
    uploads.delete(id);
    idbDel(id);
    lsDel(LS.prog(id));
    lsDel(LS.key(id));
    saveDraft();
    rebuildFishSelect();
    loadFish(data.fish[0].id);
    setTab("specimens");
    toast("specimen removed from draft");
  }

  /* ---------- grading ---------- */

  function arm(id) {
    if (!ready) return;
    if (!key[id] && !teacher) {
      toast("no answer key for " + id + " - set it in TEACHER mode");
      return;
    }
    active = id;
    pts = [];
    kDraft = [];
    hover = null;
    result = null;
    hideLoupe();
    render();
  }

  function clearAttempt() {
    pts = [];
    kDraft = [];
    hover = null;
    result = null;
    hideLoupe();
    render();
  }

  function grade(persist) {
    const m = meas(active);
    const k = key[active];
    const flat = !!m.horizontal;
    const adist = (a, b) => flat ? Math.abs(a.x - b.x) : dist(a, b);
    const direct = [adist(pts[0], k[0]), adist(pts[1], k[1])];
    const rev = [adist(pts[0], k[1]), adist(pts[1], k[0])];
    const useRev = rev[0] + rev[1] < direct[0] + direct[1];
    const d = useRev ? rev : direct;
    const trueLen = adist(k[0], k[1]);
    const measLen = adist(pts[0], pts[1]);
    const lenErr = trueLen > 0 ? Math.abs(measLen - trueLen) / trueLen * 100 : 0;
    const t = tols(trueLen);
    const pass = d[0] <= t.lm && d[1] <= t.lm && lenErr <= t.len;
    const lmTerm = Math.max(0, 1 - (d[0] + d[1]) / (4 * t.lm));
    const lenTerm = Math.max(0, 1 - lenErr / (2 * t.len));
    const score = Math.round(10 * (0.6 * lmTerm + 0.4 * lenTerm) * 10) / 10;
    const prev = prog[active] || {};
    const record = {
      pass: pass || !!prev.pass,
      score: Math.max(prev.score || 0, score),
      attempts: persist === false ? (prev.attempts || 1) : (prev.attempts || 0) + 1,
      pts: pts.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })),
      passNow: pass,
      ts: Date.now()
    };
    if (persist !== false) record.attempts = (prev.attempts || 0) + 1;
    prog[active] = record;
    lsSet(LS.prog(fish.id), prog);
    return { pass, d, lm: t.lm, lenTol: t.len, lenErr, trueLen, measLen, rev: useRev, score, flat };
  }

  /* ---------- pointer handling ---------- */

  function toImg(e) {
    const r = els.board.getBoundingClientRect();
    const W = els.fishImg.naturalWidth;
    const H = els.fishImg.naturalHeight;
    return {
      x: (e.clientX - r.left) / r.width * W,
      y: (e.clientY - r.top) / r.height * H
    };
  }

  function onSvgClick(e) {
    if (!ready || !active) {
      if (!active) toast("select a measurement row first");
      return;
    }
    const p = toImg(e);
    if (teacher) {
      if (kDraft.length >= 2) kDraft = [];
      kDraft.push(p);
      if (kDraft.length === 2) {
        key[active] = kDraft.map(q => ({ x: Math.round(q.x), y: Math.round(q.y) }));
        saveDraft();
        kDraft = [];
        toast("key set for " + active + " - export when done");
      }
    } else {
      if (result || pts.length >= 2) { pts = []; result = null; }
      pts.push(p);
      if (pts.length === 2) result = grade(true);
    }
    render();
  }

  function onSvgMove(e) {
    if (!ready || !active) { hideLoupe(); return; }
    const r = els.fishImg.getBoundingClientRect();
    const lx = e.clientX - r.left;
    const ly = e.clientY - r.top;
    if (lx < 0 || ly < 0 || lx > r.width || ly > r.height) {
      hover = null;
      hideLoupe();
      renderOverlay();
      return;
    }
    const W = els.fishImg.naturalWidth;
    const H = els.fishImg.naturalHeight;
    hover = { x: lx / r.width * W, y: ly / r.height * H };
    showLoupe(e);
    renderOverlay();
  }

  function showLoupe(e) {
    const sr = els.stage.getBoundingClientRect();
    const cx = e.clientX - sr.left;
    const cy = e.clientY - sr.top;
    let left = cx + 30;
    let top = cy - LOUPE - 30;
    if (left + LOUPE > sr.width) left = cx - LOUPE - 30;
    if (left < 0) left = Math.min(Math.max(cx + 30, 0), Math.max(sr.width - LOUPE, 0));
    if (top < 0) top = cy + 30;
    if (top + LOUPE > sr.height) top = Math.max(sr.height - LOUPE, 0);
    const W = els.fishImg.naturalWidth;
    const H = els.fishImg.naturalHeight;
    const l = els.loupe;
    l.style.backgroundImage = 'url("' + imgSrc(fish) + '")';
    l.style.backgroundSize = (W * ZOOM) + "px " + (H * ZOOM) + "px";
    l.style.backgroundPosition = (-(hover.x * ZOOM - LOUPE / 2)) + "px " + (-(hover.y * ZOOM - LOUPE / 2)) + "px";
    l.style.left = left + "px";
    l.style.top = top + "px";
    l.style.display = "block";
  }

  function hideLoupe() {
    els.loupe.style.display = "none";
  }

  /* ---------- validation + export ---------- */

  function validateExport() {
    const errs = [];
    const mids = new Set();
    data.measurements.forEach(m => {
      if (!m.id || !/^[A-Z0-9_]{1,8}$/.test(m.id)) errs.push("measurement id invalid: " + (m.id || "(empty)"));
      if (mids.has(m.id)) errs.push("duplicate measurement id: " + m.id);
      mids.add(m.id);
      if (!m.name) errs.push(m.id + ": name required");
      if (!m.pnames || m.pnames.length < 2 || !m.pnames[0] || !m.pnames[1]) errs.push(m.id + ": both point names required");
    });
    if (!data.measurements.length) errs.push("at least one measurement required");

    const fids = new Set();
    const images = new Set();
    data.fish.forEach(f => {
      if (!f.id || !/^[a-z0-9][a-z0-9-]*$/.test(f.id)) errs.push("specimen id invalid: " + (f.id || "(empty)"));
      if (fids.has(f.id)) errs.push("duplicate specimen id: " + f.id);
      fids.add(f.id);
      if (!f.name) errs.push(f.id + ": name required");
      if (!f.image) errs.push(f.id + ": image path required");
      if (f.image) {
        const key = f.image.toLowerCase();
        if (images.has(key)) errs.push(f.id + ": duplicate image path " + f.image);
        images.add(key);
      }
      if (!(f.w > 0 && f.h > 0)) errs.push(f.id + ": image dimensions missing");
      const k = f.answerKey || {};
      Object.keys(k).forEach(t => {
        if (!mids.has(t)) errs.push(f.id + ": key for unknown measurement " + t);
        const p = k[t];
        if (!Array.isArray(p) || p.length !== 2) {
          errs.push(f.id + "/" + t + ": needs exactly 2 points");
          return;
        }
        p.forEach((q, i) => {
          if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) {
            errs.push(f.id + "/" + t + " point " + (i + 1) + ": invalid");
          } else if (q.x < 0 || q.y < 0 || q.x > f.w || q.y > f.h) {
            errs.push(f.id + "/" + t + " point " + (i + 1) + ": outside image");
          }
        });
        if (p.every(q => q && Number.isFinite(q.x) && Number.isFinite(q.y))) {
          const len = Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y);
          const minLen = Math.max(10, f.w * 0.01);
          if (len < minLen) errs.push(f.id + "/" + t + ": key implausibly short (" + Math.round(len) + " px)");
        }
      });
      if (f._new && !(uploads.get(f.id) && uploads.get(f.id).bytes)) {
        errs.push(f.id + ": uploaded image bytes missing - re-add the image");
      }
    });
    return errs;
  }

  function exportReadyData() {
    const out = clone(data);
    const ids = out.measurements.map(m => m.id);
    out.fish.forEach(f => {
      delete f._new;
      if (Array.isArray(f.traits)) {
        f.traits = f.traits.filter(t => ids.includes(t));
        if (f.traits.length === ids.length) delete f.traits;
      }
    });
    return out;
  }

  function crcTable() {
    if (crcTable.t) return crcTable.t;
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    crcTable.t = t;
    return t;
  }

  function crc32(bytes) {
    const t = crcTable();
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function zipStore(files) {
    const enc = new TextEncoder();
    const chunks = [];
    const central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

    files.forEach(f => {
      const name = enc.encode(f.name);
      const data = f.data;
      const crc = crc32(data);
      const lh = new Uint8Array(30 + name.length);
      const dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true);
      dv.setUint16(10, dosTime, true);
      dv.setUint16(12, dosDate, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, data.length, true);
      dv.setUint32(22, data.length, true);
      dv.setUint16(26, name.length, true);
      dv.setUint16(28, 0, true);
      lh.set(name, 30);
      chunks.push(lh, data);

      const ch = new Uint8Array(46 + name.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(name, 46);
      central.push(ch);
      offset += lh.length + data.length;
    });

    const centralSize = central.reduce((s, c) => s + c.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);
    return new Blob([...chunks, ...central, eocd], { type: "application/zip" });
  }

  function downloadBlob(blob, name) {
    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function downloadZip() {
    const errs = validateExport();
    if (errs.length) {
      setTab("export");
      alert("Fix these before exporting:\n\n" + errs.slice(0, 12).join("\n") + (errs.length > 12 ? "\n..." : ""));
      return;
    }
    const out = exportReadyData();
    const enc = new TextEncoder();
    const files = [{ name: "data/fish.json", data: enc.encode(JSON.stringify(out, null, 2) + "\n") }];
    out.fish.forEach(f => {
      if (!f._new && !uploads.has(f.id)) return;
      const up = uploads.get(f.id);
      if (!up || !up.bytes) return;
      files.push({ name: f.image, data: new Uint8Array(up.bytes) });
    });
    downloadBlob(zipStore(files), "morphometrics-export-" + stamp() + ".zip");
    toast("ZIP downloaded - drop it in the project folder");
  }

  function downloadFishJson() {
    const out = exportReadyData();
    const blob = new Blob([JSON.stringify(out, null, 2) + "\n"], { type: "application/json" });
    downloadBlob(blob, "fish.json");
    toast("fish.json downloaded - commit it to publish");
  }

  function copyKeyJson() {
    const txt = JSON.stringify(key, null, 2);
    const done = () => toast("key JSON copied");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, () => fallbackCopy(txt, done));
    } else {
      fallbackCopy(txt, done);
    }
  }

  function fallbackCopy(txt, done) {
    const ta = document.createElement("textarea");
    ta.value = txt;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); }
    catch (e) { toast("copy failed - use DOWNLOAD fish.json"); }
    document.body.removeChild(ta);
  }

  function resetDraft() {
    if (!confirm("Discard the unpublished draft and reload the published data?\nLocal key edits and uploaded images in the draft will be lost.")) return;
    discarding = true;
    draftMode = false;
    clearTimeout(saveTimer);
    lsDel(LS.draft);
    idbClear();
    uploads.forEach(u => { if (u.url) URL.revokeObjectURL(u.url); });
    uploads.clear();
    location.reload();
  }

  function changePin() {
    const v = prompt("Enter new teacher PIN (3+ characters):");
    if (v === null) return;
    if (v.trim().length < 3) { alert("PIN must be at least 3 characters"); return; }
    lsSet(LS.pin, v.trim());
    toast("PIN updated");
  }

  function resetProgress() {
    if (!confirm("Reset all progress for " + fish.name + "?")) return;
    prog = {};
    lsSet(LS.prog(fish.id), prog);
    clearAttempt();
    toast("progress reset");
  }

  /* ---------- student report ---------- */

  function loadImg(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error("cannot load image"));
      im.src = src;
    });
  }

  function measureStatus(m) {
    const p = prog[m.id];
    if (!p) return { status: "-", score: "", color: "#8a8a8a" };
    return {
      status: p.pass ? "PASS" : "FAIL",
      score: p.score != null ? p.score.toFixed(1) : "",
      color: p.pass ? OKC : BADC
    };
  }

  async function downloadReport() {
    if (!ready || !fish) { toast("image not ready"); return; }
    let name = String(student || "").trim();
    if (!name) {
      name = (prompt("Name to print on the report:") || "").trim();
      if (!name) return;
      student = name;
      els.studentInput.value = name;
      ssSet(SS.student, name);
    }
    let img;
    try { img = await loadImg(imgSrc(fish)); }
    catch (e) { toast("cannot load fish image for the report"); return; }

    const M = 48;
    const W = 1800;
    const iw = W - 2 * M;
    const scale = iw / img.naturalWidth;
    const ih = Math.round(img.naturalHeight * scale);
    const rows = traitsOf(fish);
    const cols = rows.length > 8 ? 2 : 1;
    const tableRows = Math.ceil(rows.length / cols);
    const rowH = 30;
    const headerH = 172;
    const tableH = 64 + tableRows * rowH;
    const H = headerH + ih + 40 + tableH + 56;

    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");
    if (!ctx) { toast("canvas unavailable"); return; }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    const mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const sans = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

    ctx.fillStyle = "#8a8a8a";
    ctx.font = "600 13px " + mono;
    ctx.fillText("MORPHOMETRICS LAB", M, 38);

    ctx.fillStyle = "#111111";
    ctx.font = "700 42px " + sans;
    ctx.fillText(name, M, 88);

    ctx.fillStyle = "#333333";
    ctx.font = "600 18px " + sans;
    ctx.fillText(fish.name, M, 122);

    ctx.textAlign = "right";
    ctx.fillStyle = ACC;
    ctx.font = "700 30px " + mono;
    ctx.fillText(currentScore().text, W - M, 84);
    ctx.fillStyle = "#8a8a8a";
    ctx.font = "400 13px " + mono;
    ctx.fillText("STUDENT REPORT", W - M, 112);
    ctx.fillText(new Date().toLocaleString(), W - M, 132);
    ctx.textAlign = "left";

    ctx.strokeStyle = "#e5e5e5";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(M, headerH - 18);
    ctx.lineTo(W - M, headerH - 18);
    ctx.stroke();

    const ix = M;
    const iy = headerH;
    ctx.drawImage(img, ix, iy, iw, ih);
    ctx.strokeStyle = "#d4d4d4";
    ctx.strokeRect(ix + 0.5, iy + 0.5, iw, ih);

    const sx = iw / img.naturalWidth;
    const sy = ih / img.naturalHeight;
    const px = p => ix + p.x * sx;
    const py = p => iy + p.y * sy;

    function dashedKey(m) {
      const k = fish.answerKey && fish.answerKey[m.id];
      if (!k || k.length !== 2) return;
      const flat = !!m.horizontal;
      const y2 = flat ? k[0].y : k[1].y;
      ctx.save();
      ctx.strokeStyle = "#9a9a9a";
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.moveTo(px(k[0]), py(k[0]));
      ctx.lineTo(px(k[1]), py({ x: k[1].x, y: y2 }));
      ctx.stroke();
      ctx.restore();
    }

    function studentMark(m) {
      const p = prog[m.id];
      if (!p || !Array.isArray(p.pts) || p.pts.length !== 2) return;
      const [a, b] = p.pts;
      const ok = p.passNow !== undefined ? p.passNow : p.pass;
      const col = ok ? OKC : BADC;
      const flat = !!m.horizontal;
      const y2 = flat ? a.y : b.y;

      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px(a), py(a));
      ctx.lineTo(px(b), py({ x: b.x, y: y2 }));
      ctx.stroke();
      if (flat) {
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(px(b), py({ x: b.x, y: y2 }));
        ctx.lineTo(px(b), py(b));
        ctx.stroke();
      }
      ctx.restore();

      [a, b].forEach((q, i) => {
        ctx.beginPath();
        ctx.arc(px(q), py(q), 7, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.font = "700 10px " + mono;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(i + 1), px(q), py(q) + 0.5);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      });

      const mx = (a.x + b.x) / 2;
      const my = flat ? a.y : (a.y + b.y) / 2;
      ctx.font = "700 16px " + mono;
      ctx.textAlign = "center";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#ffffff";
      ctx.strokeText(m.id, px({ x: mx }), py({ x: 0, y: my }) - 12);
      ctx.fillStyle = col;
      ctx.fillText(m.id, px({ x: mx }), py({ x: 0, y: my }) - 12);
      ctx.textAlign = "left";
    }

    if (reveal) rows.forEach(dashedKey);
    rows.slice().reverse().forEach(studentMark);

    const tableY = iy + ih + 40;
    ctx.fillStyle = "#111111";
    ctx.font = "700 16px " + mono;
    ctx.fillText("MEASUREMENTS", M, tableY);
    ctx.textAlign = "right";
    ctx.fillStyle = "#8a8a8a";
    ctx.font = "400 12px " + mono;
    ctx.fillText("attempts are graded against the answer key", W - M, tableY);
    ctx.textAlign = "left";

    const colW = (W - 2 * M) / cols;
    rows.forEach((m, i) => {
      const col = Math.floor(i / tableRows);
      const row = i % tableRows;
      const x = M + col * colW;
      const y = tableY + 28 + row * rowH;
      const st = measureStatus(m);
      ctx.fillStyle = "#111111";
      ctx.font = "700 14px " + mono;
      ctx.fillText(m.id, x, y);
      ctx.font = "400 14px " + sans;
      ctx.fillStyle = "#333333";
      ctx.fillText(m.name, x + 56, y);
      ctx.textAlign = "right";
      ctx.fillStyle = st.color;
      ctx.font = "700 13px " + mono;
      ctx.fillText(st.status, x + colW - 90, y);
      ctx.fillStyle = "#555555";
      ctx.font = "400 13px " + mono;
      ctx.fillText(st.score ? st.score + " / 10" : "-", x + colW - 12, y);
      ctx.textAlign = "left";
      if (i < rows.length - 1) {
        ctx.strokeStyle = "#f0f0f0";
        ctx.beginPath();
        ctx.moveTo(x, y + 10);
        ctx.lineTo(x + colW - 20, y + 10);
        ctx.stroke();
      }
    });

    const footY = H - 26;
    ctx.fillStyle = "#8a8a8a";
    ctx.font = "400 12px " + mono;
    ctx.fillText("morphometrics lab · " + fish.id + " · generated " + new Date().toISOString().slice(0, 10), M, footY);
    if (reveal && rows.some(m => fish.answerKey && fish.answerKey[m.id])) {
      ctx.textAlign = "right";
      ctx.fillText("dashed grey = correct key", W - M, footY);
      ctx.textAlign = "left";
    }

    c.toBlob(b => {
      if (!b) { toast("report export failed"); return; }
      downloadBlob(b, safeName(name) + "-" + safeName(fish.id) + "-report.png");
      logReport(name);
      toast("report downloaded");
    }, "image/png");
  }

  /* ---------- teacher toggle ---------- */

  function toggleTeacher() {
    if (teacher) {
      teacher = false;
      els.modeBtn.textContent = "TEACHER";
      els.modeBtn.classList.remove("active");
      els.teacherTabs.hidden = true;
      setTab("meas");
      clearAttempt();
      return;
    }
    const pin = lsGet(LS.pin, PIN_DEFAULT);
    const v = prompt("TEACHER PIN:");
    if (v === null) return;
    if (v !== pin) { alert("wrong PIN"); return; }
    teacher = true;
    els.modeBtn.textContent = "EXIT TEACHER";
    els.modeBtn.classList.add("active");
    els.teacherTabs.hidden = false;
    setTab("meas");
    clearAttempt();
  }

  /* ---------- wiring ---------- */

  function bind() {
    els.board.addEventListener("click", onSvgClick);
    els.board.addEventListener("mousemove", onSvgMove);
    els.board.addEventListener("mouseleave", () => { hover = null; hideLoupe(); renderOverlay(); });

    els.fishSelect.addEventListener("change", () => loadFish(els.fishSelect.value));

    els.studentInput.addEventListener("input", e => {
      student = e.target.value;
      ssSet(SS.student, student);
      if (!student.trim() && els.visitChip) els.visitChip.hidden = true;
    });

    els.studentInput.addEventListener("change", () => {
      if (student.trim()) loadAnalyticsStats(false);
    });

    if (els.welcomeForm) els.welcomeForm.addEventListener("submit", submitWelcome);
    if (els.welcomeAnonBtn) els.welcomeAnonBtn.addEventListener("click", submitAnonymous);
    if (els.welcomeContactBtn) els.welcomeContactBtn.addEventListener("click", () => showContact("welcome"));
    if (els.contactBtn) els.contactBtn.addEventListener("click", () => showContact("app"));
    if (els.contactForm) els.contactForm.addEventListener("submit", submitContact);
    if (els.contactBackBtn) els.contactBackBtn.addEventListener("click", backFromContact);
    if (els.contactDoneBtn) els.contactDoneBtn.addEventListener("click", backFromContact);

    els.tolSel.addEventListener("change", () => {
      tolerance = els.tolSel.value;
      lsSet(LS.tol, tolerance);
      if (result) { result = grade(false); render(); }
    });

    els.revealChk.addEventListener("change", () => {
      reveal = els.revealChk.checked;
      lsSet(LS.reveal, reveal);
      renderOverlay();
    });

    els.clearBtn.addEventListener("click", clearAttempt);
    els.resetBtn.addEventListener("click", resetProgress);
    els.modeBtn.addEventListener("click", toggleTeacher);
    els.reportBtn.addEventListener("click", downloadReport);

    els.copyKeyBtn.addEventListener("click", copyKeyJson);
    els.dlKeyBtn.addEventListener("click", downloadFishJson);
    els.zipBtn.addEventListener("click", downloadZip);
    els.pinBtn.addEventListener("click", changePin);
    els.discardKeyBtn.addEventListener("click", resetDraft);

    els.teacherTabs.addEventListener("click", e => {
      const b = e.target.closest(".tab");
      if (b) setTab(b.dataset.tab);
    });

    els.addTraitBtn.addEventListener("click", addTrait);

    els.fishNameInput.addEventListener("change", e => {
      fish.name = e.target.value.trim() || fish.id;
      saveDraft();
      rebuildFishSelect();
      render();
      renderSpecimenEditor();
    });

    els.fishNoteInput.addEventListener("change", e => {
      fish.note = e.target.value.trim();
      saveDraft();
      render();
    });

    els.pickFishBtn.addEventListener("click", () => els.fishUpload.click());
    els.fishUpload.addEventListener("change", e => {
      const file = e.target.files && e.target.files[0];
      if (file) addSpecimenFile(file);
      e.target.value = "";
    });
    els.deleteFishBtn.addEventListener("click", deleteSpecimen);

    els.stage.addEventListener("dragover", e => {
      e.preventDefault();
      els.stage.classList.toggle("dragover", teacher);
    });
    els.stage.addEventListener("dragleave", () => els.stage.classList.remove("dragover"));
    els.stage.addEventListener("drop", e => {
      e.preventDefault();
      els.stage.classList.remove("dragover");
      if (!teacher) { toast("enter TEACHER mode to add a specimen"); return; }
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) addSpecimenFile(file);
    });

    els.refBtn.addEventListener("click", () => { els.refModal.hidden = false; });
    els.refClose.addEventListener("click", () => { els.refModal.hidden = true; });

    const refreshOverlay = () => {
      updateOverlayUnit();
      if (ready) renderOverlay();
    };
    if ("ResizeObserver" in window) {
      stageObserver = new ResizeObserver(refreshOverlay);
      stageObserver.observe(els.stage);
    }
    let resizeRaf = 0;
    window.addEventListener("resize", () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        refreshOverlay();
      });
    });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        if (els.welcomeScreen && !els.welcomeScreen.hidden) return;
        if (!els.refModal.hidden) { els.refModal.hidden = true; return; }
        if (e.target.closest && e.target.closest("input, textarea, select")) return;
        clearAttempt();
        return;
      }
      if (e.target.closest && e.target.closest("input, textarea, select")) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (/^[1-8]$/.test(e.key)) {
        const m = visibleMeas()[Number(e.key) - 1];
        if (m) arm(m.id);
      }
    });

    window.addEventListener("beforeunload", () => {
      if (!discarding && data && draftMode) lsSet(LS.draft, data);
    });
  }

  /* ---------- init ---------- */

  async function init() {
    bind();
    ensureIds();
    lsDel("ml.student");
    const profileV = Number(ssGet(SS.profile, 0)) || 0;
    student = ssGet(SS.student, "");
    role = ssGet(SS.role, "");
    institution = ssGet(SS.institution, "");
    els.tolSel.value = tolerance;
    els.revealChk.checked = reveal;
    els.studentInput.value = student;
    setTab("meas");
    loadAnalyticsStats(false);
    if (student && profileV === 2) {
      hideWelcome();
    } else {
      if (student) ssDel(SS.visit);
      showWelcome();
    }

    let res;
    try {
      res = await fetch("data/fish.json", { cache: "no-store" });
      if (!res.ok) throw new Error("http " + res.status);
      data = await res.json();
    } catch (e) {
      els.promptBar.textContent = "ERROR - cannot load data/fish.json";
      els.readout.textContent =
        "this page must be served over http (browsers block fetch on file://)\n\n" +
        "  npx serve .\n\n" +
        "or any static server, e.g. python -m http.server";
      return;
    }

    if (!data.measurements) data.measurements = [];
    if (!data.fish) data.fish = [];
    data.fish.forEach(f => { if (!f.answerKey || typeof f.answerKey !== "object") f.answerKey = {}; });

    // restore uploaded images
    try {
      const recs = await idbAll();
      recs.forEach(([id, rec]) => {
        if (!rec || !rec.bytes) return;
        let url = "";
        try {
          const blob = rec.bytes instanceof Blob ? rec.bytes : new Blob([rec.bytes], { type: rec.type || "application/octet-stream" });
          url = URL.createObjectURL(blob);
        } catch (e) {}
        uploads.set(id, { name: rec.name, type: rec.type, bytes: rec.bytes, url });
      });
    } catch (e) {}

    // restore draft
    const d = lsGet(LS.draft, null);
    if (d && Array.isArray(d.measurements) && Array.isArray(d.fish) && d.fish.length) {
      data = d;
      draftMode = true;
    }

    // migrate any pre-draft local key edits into the active data model
    let migrated = false;
    data.fish.forEach(f => {
      if (!f.answerKey || typeof f.answerKey !== "object") f.answerKey = {};
      const old = lsGet(LS.key(f.id), null);
      if (old && typeof old === "object") {
        Object.assign(f.answerKey, old);
        lsDel(LS.key(f.id));
        migrated = true;
      }
    });
    lsDel(LS.oldPin);
    if (migrated) {
      draftMode = true;
      if (!lsSet(LS.draft, data)) toast("could not save recovered local keys - export now");
    }

    rebuildFishSelect();
    loadFish(data.fish[0].id);
    setTab("meas");
    if (draftMode) setTimeout(() => toast("unpublished draft restored - see TEACHER → EXPORT"), 500);
  }

  init();
})();
