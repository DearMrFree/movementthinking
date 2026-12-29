/* Blind First, for every book. A book draws itself again on each move, so this follows it and puts right what a screen reader or keyboard would trip on.
   It adds to the page from outside: no words of any book are changed. */
(function () {
  var app, nav, title = document.title, last = null, busy = false, AC;
  function $$(q, r) { return [].slice.call((r || document).querySelectorAll(q)); }
  function put(n, k, v) { if (n && n.getAttribute(k) !== v) n.setAttribute(k, v); }
  function txt(n) { return n ? n.textContent.replace(/\s+/g, " ").trim() : ""; }
  function walking() { return !!document.getElementById("mteyes"); }

  /* ---- hearing what was only drawn ---- */
  function tone(points, secs, pan) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); } catch (e) { return; }
    var t = AC.currentTime + .05, o = AC.createOscillator(), g = AC.createGain(), p = AC.createStereoPanner ? AC.createStereoPanner() : AC.createGain(); o.type = "triangle"; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .03); g.gain.setValueAtTime(.22, t + secs - .05); g.gain.linearRampToValueAtTime(0, t + secs);
    points.forEach(function (v, i) { o.frequency.linearRampToValueAtTime(293.66 * Math.pow(2, v), t + secs * i / Math.max(1, points.length - 1)); }); o.frequency.setValueAtTime(293.66 * Math.pow(2, points[0]), t);
    if (p.pan) { p.pan.setValueAtTime(pan ? pan[0] : 0, t); if (pan) p.pan.linearRampToValueAtTime(pan[1], t + secs); } o.connect(g); g.connect(p); p.connect(AC.destination); o.start(t); o.stop(t + secs + .05); }
  function click(at, pan) { if (!AC) return; var t = AC.currentTime + .05 + at, o = AC.createOscillator(), g = AC.createGain(); o.type = "square"; o.frequency.value = 1200; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.0001, t + .06); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .08); }
  function curve(f, n) { var a = []; for (var i = 0; i <= n; i++) a.push(f(i / n)); return a; }
  function hearer(after, label, note, fn) { if (after.dataset.heard) return; after.dataset.heard = 1; var b = document.createElement("button"), p = document.createElement("p"); b.type = "button"; b.className = "btn ghost mthear"; b.textContent = label; b.onclick = fn; p.className = "small"; p.textContent = note; after.after(b, p); }
  var homeo = function (t) { return t < .45 ? 0 : -.9 * Math.exp(-(t - .45) * 9) * Math.cos((t - .45) * 26); }, allo = function (t) { return t < .3 ? 0 : t < .45 ? .66 * ((t - .3) / .15) : .66 - .2 * Math.exp(-(t - .45) * 10) * Math.sin((t - .45) * 22); };
  var dose = function (t) { return 1.6 * t * Math.exp(-t * 4.2) * 4.2 - Math.max(0, t - .55) * 1.6; };
  function tools() {
    var a = document.getElementById("cvA"), d = document.getElementById("cvD"), w = document.getElementById("wCv");
    if (a) { put(a, "role", "img"); put(a, "aria-label", "Two lines over time. Homeostasis holds level until the demand arrives, is knocked off, then swings back to where it was. Allostasis rises before the demand arrives and settles at a new, higher level.");
      hearer(a, "Hear the two lines", "Homeostasis plays first, then allostasis. Pitch is the level, and the click is the moment the demand arrives.", function () { tone(curve(homeo, 90), 3, [-.8, .8]); click(1.35); setTimeout(function () { tone(curve(allo, 90), 3, [-.8, .8]); click(1.35); }, 3700); }); }
    if (d) { var r = document.getElementById("dose"), t = document.getElementById("doseT"); put(d, "role", "img"); put(d, "aria-label", "A curve. As the dose grows the benefit rises quickly, peaks at a small dose, falls back to where it began, and then drops below it.");
      put(r, "aria-valuetext", r.value + " percent. " + txt(t)); if (!r.dataset.b) { r.dataset.b = 1; r.addEventListener("input", function () { put(r, "aria-valuetext", r.value + " percent. " + txt(t)); tone([dose(r.value / 100), dose(r.value / 100)], .22, [r.value / 50 - 1, r.value / 50 - 1]); }); }
      hearer(d, "Hear the curve", "Pitch is the benefit. It moves from left to right as the dose grows. Move the slider to hear one dose at a time.", function () { tone(curve(dose, 90), 3.4, [-.9, .9]); }); }
    if (w) { var list = document.getElementById("wList"), S = $$(".res", list).map(function (x) { var on = x.querySelector("[data-s].on"); return [txt(x.querySelector("span")), on ? on.dataset.s : ""]; }); put(w, "role", "img");
      put(w, "aria-label", S.length ? "A wheel with " + S.length + (S.length === 1 ? " spoke. " : " spokes. ") + S.map(function (s) { return s[0] + ": " + s[1]; }).join(". ") + "." : "A wheel with no spokes yet."); put(document.getElementById("wScore"), "role", "status");
      $$(".res", list).forEach(function (x, i) { put(x, "role", "group"); put(x, "aria-label", S[i][0]); put(x.querySelector("[data-x]"), "aria-label", "Remove " + S[i][0]); });
      hearer(w, "Hear the wheel", "It turns once. A spoke kept whole rings clear, an honored one steps down and comes back, and a broken one falls.", function () { var s = $$("#wList .res [data-s].on"); s.forEach(function (b, i) { setTimeout(function () { var p = s.length > 1 ? i / (s.length - 1) * 1.6 - .8 : 0; tone(b.dataset.s === "whole" ? [.58, .58] : b.dataset.s === "honored" ? [.58, .2, .2, .58] : [.2, -1.6], .5, [p, p]); }, i * 620); }); }); }
    $$(".rung[data-r]").forEach(function (n) { put(n, "role", "button"); put(n, "tabindex", "0"); put(n, "aria-pressed", String(n.classList.contains("on"))); if (!n.dataset.k) { n.dataset.k = 1; n.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); n.click(); } }); } });
    put(document.getElementById("rungT"), "role", "status");
  }

  /* the drawings of hands, in words */
  var HANDS = { struggle: "One raised fist on a bare forearm, seen from the palm side, the thumb folded across the fingers", imprisonment: "Two hands hanging down, shackled at the wrists, with a short chain between them", freedom: "Two raised fists, apart, each still wearing a shackle. The chain that joined them has snapped", unity: "Two hands clasped upright, palm to palm, one arm coming from each side", future: "A large hand closing around a small one, the small fingers resting in its palm" };
  /* ---- names, groups, headings ---- */
  function mend() {
    if (busy || !app) return; busy = true; eye.disconnect();
    $$("img.ink").forEach(function (g) { var k = (g.getAttribute("src").match(/art\/(\w+)\.svg/) || [])[1]; if (HANDS[k]) put(g, "alt", k[0].toUpperCase() + k.slice(1) + ". " + HANDS[k] + ". Redrawn after Nelson Mandela"); });
    $$("canvas[aria-label]:not([role])").forEach(function (c) { put(c, "role", "img"); });
    $$('svg[role="img"]').forEach(function (s) { if (s.querySelector("a,[tabindex],[role=button]")) put(s, "role", "group"); });
    $$("input:not([type=hidden]),textarea,select", app).forEach(function (f) { if (f.getAttribute("aria-label") || f.getAttribute("aria-labelledby") || (f.labels && f.labels.length)) return; var p = f.previousElementSibling, n = p && p.tagName === "LABEL" ? txt(p) : f.placeholder || f.title; if (n) put(f, "aria-label", n); });
    $$("button.chip", app).forEach(function (b) { if ($$("button.chip.on", b.parentElement).length || b.hasAttribute("aria-pressed")) put(b, "aria-pressed", String(b.classList.contains("on"))); });
    $$(".rail", app).forEach(function (r) { put(r, "role", "region"); put(r, "aria-label", "Chapters"); });
    $$("#nav a,.rail a").forEach(function (a) { a.classList.contains("on") ? put(a, "aria-current", "page") : a.removeAttribute("aria-current"); });
    var prev = 0; $$("h1,h2,h3,h4,h5", app).forEach(function (h) { var l = +h.tagName[1]; if (prev && l > prev + 1) { l = prev + 1; put(h, "role", "heading"); put(h, "aria-level", String(l)); } prev = l; });
    $$("th", app).forEach(function (h) { if (!h.scope) h.scope = h.closest("thead") ? "col" : "row"; if (!txt(h) && !h.getAttribute("aria-label")) { var td = document.createElement("td"); td.innerHTML = h.innerHTML; h.replaceWith(td); } });
    $$("#fsDown,#fsUp").forEach(function (b) { put(b, "aria-label", txt(b) + (b.id === "fsDown" ? ", smaller text" : ", larger text")); });
    $$("a.nd,g[role=button]", app).forEach(function (n) { if (n.dataset.named) return; n.dataset.named = 1; var seen = $$("text", n).map(txt).join(" "), was = n.getAttribute("aria-label") || ""; if (n.matches("a")) n.removeAttribute("aria-label"); else put(n, "aria-label", seen + ", " + was); });
    put(document.getElementById("dipNext"), "aria-label", "Next pair, from the next chapter");
    $$(".draftbar").forEach(function (b) { put(b, "role", "region"); put(b, "aria-label", "About this edition"); });
    tools();
    /* a tool that redraws itself must not throw the reader back to the top of the page */
    if (last && document.activeElement === document.body && !walking()) { var L = $$(last.tag, app).filter(function (n) { return n.id === last.id && last.data === JSON.stringify(n.dataset); }), n = L[0] || (last.id && document.getElementById(last.id)); if (n) n.focus({ preventScroll: true }); }
    eye.observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] }); busy = false;
  }
  var due = 0, eye = new MutationObserver(function () { cancelAnimationFrame(due); due = requestAnimationFrame(mend); });

  /* ---- arriving somewhere says where you are ---- */
  function arrive(loud) {
    var h = app.querySelector("h1"), name = txt(h); document.title = name && name !== title ? name + " | " + title : title; if (!loud || walking()) return;
    var p = /-p\d+$/.test(location.hash) && document.getElementById(location.hash.slice(1)), at = document.activeElement; if (at && app.contains(at) && !p) return;
    var n = p || h; if (!n) return; if (!n.hasAttribute("tabindex")) { n.setAttribute("tabindex", "-1"); n.style.outline = "none"; } n.focus({ preventScroll: true });
  }
  document.addEventListener("focusin", function (e) { var t = e.target; if (app && app.contains(t) && /^(BUTTON|INPUT|A)$/.test(t.tagName)) last = { tag: t.tagName, id: t.id, data: JSON.stringify(t.dataset) }; });
  document.addEventListener("click", function (e) { if (app && e.target.isConnected && !app.contains(e.target)) last = null; });
  addEventListener("hashchange", function () { last = null; setTimeout(function () { mend(); arrive(true); }, 260); });
  function begin() { app = document.getElementById("app"); if (!app) return; app.id && put(app, "aria-label", title); mend(); arrive(false); }
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", function () { setTimeout(begin, 120); }) : setTimeout(begin, 120);
})();
