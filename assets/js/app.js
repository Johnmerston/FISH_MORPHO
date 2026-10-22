(() => {
  "use strict";

  const TOL = {
    strict: { lm: 0.02, min: 8, len: 2 },
    normal: { lm: 0.05, min: 15, len: 4 },
    lenient: { lm: 0.10, min: 30, len: 8 }
  };
  const PIN_DEFAULT = "1234";
  const LOUPE = 104;
  const ZOOM = 3;
  const ACC = "#0e7490";
  const OKC = "#15803d";
  const BADC = "#b91c1c";
  const KEYC = "#8a8a8a";

  const LS = {
    pin: "ml.pin",
    tol: "ml.tol",
    reveal: "ml.reveal",
    key: id => "ml.key." + id,
    prog: id => "ml.progress." + id
  };

  const $ = id => document.getElementById(id);
  const els = {
    fishSelect: $("fishSelect"),
    scoreBox: $("scoreBox"),
    refBtn: $("refBtn"),
    modeBtn: $("modeBtn"),
    armedLabel: $("armedLabel"),
    measBody: $("measBody"),
    tolSel: $("tolSel"),
    revealChk: $("revealChk"),
    clearBtn: $("clearBtn"),
    resetBtn: $("resetBtn"),
    teacherBox: $("teacherBox"),
    teacherStatus: $("teacherStatus"),
    copyKeyBtn: $("copyKeyBtn"),
    dlKeyBtn: $("dlKeyBtn"),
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
  let tolerance = lsGet(LS.tol, "normal");
  let reveal = lsGet(LS.reveal, true);

  function lsGet(k, d) {
    try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }
    catch (e) { return d; }
  }

  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  function lsDel(k) {
    try { localStorage.removeItem(k); } catch (e) {}
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function fnum(n) { return Math.round(n).toLocaleString("en-US"); }
  function meas(id) { return data.measurements.find(m => m.id === id); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  let toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2600);
  }

  function tols(trueLen) {
    const t = TOL[tolerance];
    return { lm: Math.max(t.min, trueLen * t.lm), len: t.len };
  }

  function loadFish(id) {
    const src = data.fish.find(f => f.id === id) || data.fish[0];
    fish = src;
    key = clone(src.answerKey || {});
    const local = lsGet(LS.key(src.id), null);
    if (local && typeof local === "object") Object.assign(key, local);
    prog = lsGet(LS.prog(src.id), null) || {};
    active = null;
    pts = [];
    hover = null;
    result = null;
    kDraft = [];
    ready = false;
    hideLoupe();
    els.promptBar.textContent = "LOADING " + src.name.toUpperCase();
    els.readout.textContent = "loading image " + src.image + " ...";
    els.fishImg.onload = () => {
      ready = true;
      els.board.setAttribute("viewBox", "0 0 " + els.fishImg.naturalWidth + " " + els.fishImg.naturalHeight);
      render();
    };
    els.fishImg.onerror = () => {
      ready = false;
      els.promptBar.textContent = "ERROR - image not found";
      els.readout.textContent = "cannot load image: " + src.image + "\ncheck the path in data/fish.json";
      renderTable();
    };
    els.fishImg.src = src.image;
    render();
  }

  function arm(id) {
    if (!ready) return;
    if (!teacher && !key[id]) {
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

  function grade() {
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
    prog[active] = {
      pass: pass || !!prev.pass,
      score: Math.max(prev.score || 0, score),
      attempts: (prev.attempts || 0) + 1
    };
    lsSet(LS.prog(fish.id), prog);
    return { pass, d, lm: t.lm, lenTol: t.len, lenErr, trueLen, measLen, rev: useRev, score, flat };
  }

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
        lsSet(LS.key(fish.id), key);
        kDraft = [];
        toast("key set for " + active + " - copy JSON to publish");
      }
    } else {
      if (result || pts.length >= 2) { pts = []; result = null; }
      pts.push(p);
      if (pts.length === 2) result = grade();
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
    l.style.backgroundImage = 'url("' + fish.image + '")';
    l.style.backgroundSize = (W * ZOOM) + "px " + (H * ZOOM) + "px";
    l.style.backgroundPosition = (-(hover.x * ZOOM - LOUPE / 2)) + "px " + (-(hover.y * ZOOM - LOUPE / 2)) + "px";
    l.style.left = left + "px";
    l.style.top = top + "px";
    l.style.display = "block";
  }

  function hideLoupe() {
    els.loupe.style.display = "none";
  }

  function renderTable() {
    els.measBody.innerHTML = "";
    data.measurements.forEach(m => {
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

  function renderOverlay() {
    if (!ready || !fish) { els.board.innerHTML = ""; return; }
    let s = "";
    const m = active ? meas(active) : null;
    const flat = !!(m && m.horizontal);
    const showKey = !!(m && key[m.id] && (teacher || (result && reveal)));
    if (showKey) {
      const k = key[m.id];
      const ky = flat ? k[0].y : k[1].y;
      s += '<line x1="' + k[0].x + '" y1="' + k[0].y + '" x2="' + k[1].x + '" y2="' + ky +
        '" stroke="' + KEYC + '" stroke-width="3" stroke-dasharray="12 8"/>';
      if (flat) {
        s += '<line x1="' + k[1].x + '" y1="' + ky + '" x2="' + k[1].x + '" y2="' + k[1].y +
          '" stroke="' + KEYC + '" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.6"/>';
      }
      s += '<circle cx="' + k[0].x + '" cy="' + k[0].y + '" r="9" fill="none" stroke="' + KEYC + '" stroke-width="2.5"/>';
      s += '<circle cx="' + k[1].x + '" cy="' + k[1].y + '" r="9" fill="none" stroke="' + KEYC + '" stroke-width="2.5"/>';
    }
    if (m) {
      const shown = teacher ? kDraft : pts;
      const previewFrom = shown.length === 1 ? shown[0] : null;
      if (previewFrom && hover) {
        s += '<line x1="' + previewFrom.x + '" y1="' + previewFrom.y + '" x2="' + hover.x + '" y2="' + (flat ? previewFrom.y : hover.y) +
          '" stroke="' + ACC + '" stroke-width="2.5" stroke-dasharray="7 6" opacity="0.85"/>';
      }
      if (shown.length >= 2) {
        const lineCol = teacher ? ACC : (result ? (result.pass ? OKC : BADC) : ACC);
        const y2 = flat ? shown[0].y : shown[1].y;
        s += '<line x1="' + shown[0].x + '" y1="' + shown[0].y + '" x2="' + shown[1].x + '" y2="' + y2 +
          '" stroke="' + lineCol + '" stroke-width="3.5"/>';
        if (flat) {
          s += '<line x1="' + shown[1].x + '" y1="' + y2 + '" x2="' + shown[1].x + '" y2="' + shown[1].y +
            '" stroke="' + lineCol + '" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.6"/>';
        }
      }
      shown.forEach((p, i) => {
        let col = ACC;
        if (!teacher && result) col = result.d[i] <= result.lm ? OKC : BADC;
        s += '<circle cx="' + p.x + '" cy="' + p.y + '" r="9" fill="#fff" stroke="' + col + '" stroke-width="3"/>';
        s += '<text x="' + p.x + '" y="' + (p.y + 5) + '" text-anchor="middle" font-size="15" font-weight="700" fill="' + col +
          '" font-family="ui-monospace,monospace">' + (i + 1) + "</text>";
      });
      if (shown.length >= 2) {
        const mx = (shown[0].x + shown[1].x) / 2;
        const my = (flat ? shown[0].y : (shown[0].y + shown[1].y) / 2);
        const col = teacher ? ACC : (result ? (result.pass ? OKC : BADC) : ACC);
        s += '<text x="' + mx + '" y="' + (my - 16) + '" text-anchor="middle" font-size="24" font-weight="700" fill="' + col +
          '" font-family="ui-monospace,monospace" stroke="#fff" stroke-width="6" paint-order="stroke">' + esc(m.id) + "</text>";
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
    const keyed = data.measurements.filter(m => key[m.id]).length;

    if (!active) {
      lines.push('<span class="k">READY  </span><span class="v">' + esc(fish.name) + "</span>");
      lines.push('<span class="k">image  </span><span class="v">' + els.fishImg.naturalWidth + " x " + els.fishImg.naturalHeight + " px</span>");
      lines.push('<span class="k">key    </span><span class="v">' + keyed + "/" + data.measurements.length + " measurements keyed</span>");
      const total = keyed ? data.measurements.reduce((s, m) => s + ((key[m.id] && prog[m.id] && prog[m.id].score) || 0), 0) : 0;
      lines.push('<span class="k">grade  </span><span class="v">' + (keyed ? Math.round(100 * total / (10 * keyed)) + "/100" : "--") + "</span>");
      if (fish.note) lines.push('<span class="k">note   </span><span class="v dim">' + esc(fish.note) + "</span>");
      if (!teacher && keyed === 0) lines.push("");
      if (!teacher && keyed === 0) lines.push('<span class="bad">no answer key for this specimen - teacher must set landmarks first</span>');
      els.readout.innerHTML = lines.join("\n");
      return;
    }

    const m = meas(active);

    if (teacher) {
      lines.push('<span class="k">KEY EDIT</span><span class="v hi"> ' + esc(m.id) + " - " + esc(m.name) + "</span>");
      lines.push('<span class="k">def    </span><span class="v">' + esc(m.def) + "</span>");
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
      lines.push('<span class="k">def    </span><span class="v">' + esc(m.def) + "</span>");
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
      '<span class="k">   best </span><span class="v">' + (prog[active].score || 0).toFixed(1) + " / 10</span>");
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
    const keyedM = data.measurements.filter(m => key[m.id]);
    if (!keyedM.length) { els.scoreBox.textContent = "--/100"; return; }
    const total = keyedM.reduce((s, m) => s + ((prog[m.id] && prog[m.id].score) || 0), 0);
    els.scoreBox.textContent = Math.round(100 * total / (10 * keyedM.length)) + "/100";
  }

  function renderArmedLabel() {
    els.armedLabel.textContent = active
      ? (teacher ? "SET KEY " + active : "ARMED " + active)
      : (teacher ? "TEACHER" : "IDLE");
  }

  function renderTeacherStatus() {
    if (!teacher) return;
    const set = data.measurements.filter(m => key[m.id]).map(m => m.id);
    const local = lsGet(LS.key(fish.id), null);
    els.teacherStatus.innerHTML =
      esc(fish.name) + "<br>keyed: " + (set.length ? set.join(" ") : "none") + " (" + set.length + "/" + data.measurements.length + ")" +
      (local ? '<br><span class="bad">local edits present (not yet in fish.json)</span>' : "");
  }

  function render() {
    if (!data) return;
    renderTable();
    renderOverlay();
    renderPrompt();
    renderReadout();
    renderScore();
    renderArmedLabel();
    renderTeacherStatus();
  }

  function toggleTeacher() {
    if (teacher) {
      teacher = false;
      els.modeBtn.textContent = "TEACHER";
      els.modeBtn.classList.remove("active");
      els.teacherBox.hidden = true;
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
    els.teacherBox.hidden = false;
    clearAttempt();
  }

  function copyKeyJson() {
    const txt = JSON.stringify(key, null, 2);
    const done = () => toast("key JSON copied - paste into data/fish.json");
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

  function downloadFishJson() {
    const out = clone(data);
    const target = out.fish.find(f => f.id === fish.id);
    if (target) target.answerKey = clone(key);
    const blob = new Blob([JSON.stringify(out, null, 2) + "\n"], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "fish.json";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("fish.json downloaded - commit it to publish");
  }

  function discardLocalEdits() {
    if (!confirm("Discard local answer-key edits for " + fish.name + "?\nThe published key from fish.json will be restored.")) return;
    lsDel(LS.key(fish.id));
    key = clone(fish.answerKey || {});
    active = null;
    pts = [];
    kDraft = [];
    result = null;
    render();
    toast("local edits discarded");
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

  function bind() {
    els.board.addEventListener("click", onSvgClick);
    els.board.addEventListener("mousemove", onSvgMove);
    els.board.addEventListener("mouseleave", () => { hover = null; hideLoupe(); renderOverlay(); });

    els.fishSelect.addEventListener("change", () => loadFish(els.fishSelect.value));

    els.tolSel.addEventListener("change", () => {
      tolerance = els.tolSel.value;
      lsSet(LS.tol, tolerance);
      if (result) result = grade();
      render();
    });

    els.revealChk.addEventListener("change", () => {
      reveal = els.revealChk.checked;
      lsSet(LS.reveal, reveal);
      renderOverlay();
    });

    els.clearBtn.addEventListener("click", clearAttempt);
    els.resetBtn.addEventListener("click", resetProgress);
    els.modeBtn.addEventListener("click", toggleTeacher);
    els.copyKeyBtn.addEventListener("click", copyKeyJson);
    els.dlKeyBtn.addEventListener("click", downloadFishJson);
    els.pinBtn.addEventListener("click", changePin);
    els.discardKeyBtn.addEventListener("click", discardLocalEdits);

    els.refBtn.addEventListener("click", () => { els.refModal.hidden = false; });
    els.refClose.addEventListener("click", () => { els.refModal.hidden = true; });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        if (!els.refModal.hidden) { els.refModal.hidden = true; return; }
        clearAttempt();
        return;
      }
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (/^[1-8]$/.test(e.key)) {
        const m = data.measurements[Number(e.key) - 1];
        if (m) arm(m.id);
      }
    });
  }

  async function init() {
    bind();
    els.tolSel.value = tolerance;
    els.revealChk.checked = reveal;
    let res;
    try {
      res = await fetch("data/fish.json");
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
    data.fish.forEach(f => {
      const o = document.createElement("option");
      o.value = f.id;
      o.textContent = f.name.toUpperCase();
      els.fishSelect.appendChild(o);
    });
    loadFish(data.fish[0].id);
  }

  init();
})();
