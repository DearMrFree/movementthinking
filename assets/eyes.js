/* With your eyes closed. Turns any page of the site, or any chapter of a book, into a walk in sound. Loaded only when someone asks for it.
   MTEyes.open()          the page they are on, from where they are
   MTEyes.open({steps})   a walk already written, such as /listen/
   Every sound is made here, in the browser. A step may name an "audio" file; until it does, the browser's own voice reads it. */
window.MTEyes = (function () {
  var home = new URL("..", document.currentScript.src).href, S = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
  var ac, bus, host, ui, J = [], at = 0, part = 0, run = 0, playing = false, live = false, timers = [], clip = null, reading = false, before = null, waiting = null, turning = false;
  var MV = ["soul", "brain", "heart", "muscles", "nerves"], RATES = [.75, .9, 1.05, 1.25, 1.5], rate = 1;
  function get(k) { try { return localStorage.getItem("mtsite:" + k); } catch (e) { return null; } } function put(k, v) { try { localStorage.setItem("mtsite:" + k, v); } catch (e) {} }
  function flag(v) { try { v ? sessionStorage.setItem("mtsite:eyes", "1") : sessionStorage.removeItem("mtsite:eyes"); } catch (e) {} }
  if (RATES[+get("pace")] && get("pace") !== null) rate = +get("pace");
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  var N = [0, 2, 4, 7, 9]; function hz(k) { return 146.83 * Math.pow(2, (N[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5)) / 12); }
  function light(x, v) { if (!ui) return; ui.glow.style.setProperty("--x", 50 + x * 42 + "%"); ui.glow.style.setProperty("--v", v); }
  function later(f, ms) { timers.push(setTimeout(f, ms)); }
  function sound() {
    var A = window.AudioContext || window.webkitAudioContext; if (ac) { ac.resume(); return; } if (!A) return;
    ac = new A(); bus = ac.createGain(); bus.gain.value = .5; var c = ac.createDynamicsCompressor(); bus.connect(c); c.connect(ac.destination);
    /* a stone room: a short tail of its own noise */
    var n = ac.sampleRate * 2.6, ir = ac.createBuffer(2, n, ac.sampleRate); for (var h = 0; h < 2; h++) { var d = ir.getChannelData(h); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
    var rv = ac.createConvolver(), rg = ac.createGain(); rv.buffer = ir; rg.gain.value = .32; bus.connect(rv); rv.connect(rg); rg.connect(c);
    noise(0, 1e6, 190, 0, 0).g.gain.setTargetAtTime(reading ? .018 : .05, ac.currentTime, 2.5);
  }
  function pan(x) { var p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (p.pan) p.pan.value = x; p.connect(bus); return p; }
  function noise(when, dur, f, v, x) { var b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0), l = 0; for (var i = 0; i < d.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .03; d[i] = l * 8; }
    var s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(), p = pan(x), t = ac.currentTime + when; s.buffer = b; s.loop = true; q.type = "lowpass"; q.frequency.value = f; g.gain.value = 0; s.connect(q); q.connect(g); g.connect(p); s.start(t); if (dur < 1e5) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * .25); g.gain.linearRampToValueAtTime(0, t + dur); s.stop(t + dur + .1); } return { g: g, p: p, q: q, t: t }; }
  function key(when, k, x, v) { var t = ac.currentTime + when + .01, out = ac.createGain(); out.gain.value = v || .3; out.connect(pan(x || 0)); [[1, 1, 2.6], [2.01, .22, 1.2], [5.42, .14, .3]].forEach(function (p) { var o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = hz(k) * p[0]; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(p[1], t + .005); a.gain.exponentialRampToValueAtTime(.0001, t + p[2]); o.connect(a); a.connect(out); o.start(t); o.stop(t + p[2] + .1); }); later(function () { light(x || 0, 1); later(function () { light(x || 0, .35); }, 260); }, when * 1000); }
  function thud(when, x, v) { var t = ac.currentTime + when + .01, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(44, t + .16); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .42); o.connect(g); g.connect(pan(x)); o.start(t); o.stop(t + .5); later(function () { light(x, 1); later(function () { light(x, .3); }, 200); }, when * 1000); }
  /* each place and each movement has a sound of its own; each returns how long to wait before the words */
  var P = {
    still: function () { key(0, 0, 0, .22); return 1.6; },
    torch: function () { noise(0, 5, 900, .05, -.6); key(.3, -5, -.5, .3); key(1.5, -3, .5, .22); return 2.6; },
    open: function () { for (var i = 0; i < 2; i++) { var n = noise(0, 5.5, 240, .55, 0), s = i ? 1 : -1; if (n.p.pan) { n.p.pan.setValueAtTime(0, n.t); n.p.pan.linearRampToValueAtTime(s * .95, n.t + 5); } } [0, 2, 4, 5, 7].forEach(function (k, i) { key(2.6 + i * .42, k, 0, .2); }); return 4.6; },
    name: function () { [2, 4, 5].forEach(function (k, i) { key(i * .7, k, -.2 + i * .2, .3); }); return 2.8; },
    room: function () { for (var i = 0; i < 9; i++) key(i * .26, [0, 2, 3, 5, 7, 5, 3, 2, 0][i], Math.sin(i / 9 * 6.283), .22); return 3.2; },
    page: function () { noise(0, .5, 3800, .16, -.5); noise(.22, .45, 3000, .14, .5); key(.7, 3, 0, .22); return 1.7; },
    stone: function () { thud(0, -.6, .8); thud(1, .1, .8); thud(2, .6, .9); return 3; },
    soul: function () { key(0, 0, 0, .36); key(1.1, 3, 0, .3); return 2.6; },
    brain: function () { [5, 7, 6, 9].forEach(function (k, i) { key(i * .4, k, .7 - i * .1, .24); }); return 2.7; },
    heart: function () { for (var i = 0; i < 3; i++) { thud(i * .95, -.05, .85); thud(i * .95 + .26, .05, .55); } return 3.2; },
    muscles: function () { for (var i = 0; i < 6; i++) { key(i * .32, [0, 2][i % 2], i % 2 ? .8 : -.8, .34); thud(i * .32, i % 2 ? .8 : -.8, .35); } return 2.7; },
    nerves: function () { for (var i = 0; i < 10; i++) key(i * .1, i, -.9 + i * .2, .2); key(1.5, 0, -.9, .3); return 2.9; },
    all: function () { [0, 3, 5, 7, 10].forEach(function (k, i) { key(i * .3, k, [-.8, -.4, 0, .4, .8][i], .26); }); thud(1.5, 0, .7); return 3; }
  };
  P.head = function () { noise(0, .45, 3400, .1, -.4); key(.25, 3, 0, .18); key(.6, 5, 0, .14); return 1.3; };
  P.none = function () { return .12; };

  /* ---- reading a page ---- */
  function tidy(n) { var c = n.cloneNode(true); [].forEach.call(c.querySelectorAll("sup.cite,script,style,.sr,[aria-hidden=true],button,select,textarea,input"), function (x) { x.remove(); });
    [].forEach.call(c.querySelectorAll("br,small,p,h3,h4,td,th,.toc span,.l,.t,.w,.btn"), function (x) { x.after(" "); });
    return c.textContent.replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, "").replace(/https?:\/\/\S+/g, "a web address").replace(/\s+/g, " ").trim(); }
  function seen(n) { return n.checkVisibility ? n.checkVisibility({ checkOpacity: false, visibilityProperty: true }) : !!n.offsetParent; }
  /* a list item that holds whole parts of its own is read part by part */
  function loose(n) { return n.tagName === "LI" && !!n.querySelector("summary,h3"); }
  function stop(t) { return /[.!?:”"’…]$/.test(t) ? t : t + "."; }
  function read() {
    var out = [], app = document.getElementById("app"), prose = app && app.querySelector(".reader .prose"), root = prose ? prose.closest("article,.reader>div,.reader>section") || app : app || document.body, ended = false, m = null;
    var id = location.hash.slice(1).replace(/-p\d+$/, ""), same = document.querySelector(".mtbar .mts"); if (same && !same.hidden) MV.forEach(function (n) { if (same.hash === "#" + n) m = n; });
    var take = "h1,h2,h3,h4,p,li,blockquote,figcaption,tr,summary,img[alt],a.way,.toc a,.st,textarea,select,input[type=search],input[type=date],input[type=text],input:not([type]),.stone .in>p";
    var skip = "nav,footer,.mtbar,.mtchg,.rail,.skip,.go,.chs,.act,.resume,.pager,[hidden],[aria-hidden=true],dialog,#out,#room>:not(#open1),.ans,#hands,.steps,script,template,.tools,.crumb,.due";
    [].forEach.call(root.querySelectorAll(take), function (n) {
      if (ended || n.closest(skip)) return; var stone = n.matches(".stone .in>p"); if (!stone && !seen(n)) return;
      if (n.matches("textarea,select,input")) { var lb = n.labels && n.labels[0] ? tidy(n.labels[0]) : (document.getElementById(n.getAttribute("aria-labelledby")) || {}).textContent || n.getAttribute("aria-label") || ""; if (!n.matches("#movements *")) out.push({ t: stop(lb || "There is a place to write here"), el: n, go: "Write your answer", act: function () { shut(); n.focus(); } }); return; }
      if (prose && /^H2$/.test(n.tagName) && /^(Notes|Sources|References)$/i.test(n.textContent.trim())) { ended = true; return; }
      if (loose(n)) return; for (var up = n.parentElement; up && up !== root; up = up.parentElement) if (up.matches("li,blockquote,a.way,.toc a,summary,.st,tr") && !loose(up)) return;
      if (n.tagName === "IMG") { var alt = n.alt.trim(); if (alt) out.push({ t: "A picture. " + stop(alt), el: n }); return; }
      var t = tidy(n); if (!t || !/[\p{L}\p{N}]/u.test(t)) return; var j = { t: stop(t), el: n };
      if (n.matches(".st")) { if (window.eyesFor) j.t = window.eyesFor(n); }
      if (n.tagName === "TR") j.t = stop([].map.call(n.children, tidy).filter(Boolean).join(". "));
      if (n.tagName === "SUMMARY") { var tm = n.closest("li") && n.closest("li").querySelector("time"), an = n.parentElement.querySelector(".ans"); if (tm) j.t = tm.textContent + ". " + j.t; if (an) { j.go = "Hear what it rests on"; j.more = [].map.call(an.querySelectorAll("p"), function (p) { var b = p.querySelector("b"); return stop((b ? b.textContent + ": " : "") + tidy(p).replace(b ? b.textContent : "", "").trim()); }).join(" "); } }
      if (/^H[1-3]$/.test(n.tagName)) j.s = "head";
      if (!prose) { var a = n.matches("a") ? n : n.querySelector("a[href]"); if (a && !/^mailto|\.(pdf|epub)$/.test(a.getAttribute("href"))) { j.to = a.href; j.go = tidy(a).slice(0, 90); j.soft = n.matches("a"); }
        var card = n.tagName === "H3" && n.closest("li,article"), g = card && [].filter.call(card.querySelectorAll(".go a[href]"), function (x) { return !x.dataset.take && !/\.(pdf|epub)$/.test(x.getAttribute("href")); })[0]; if (g) { j.to = g.href; j.go = g.textContent.trim() === "Read" ? "Read " + tidy(n) : g.textContent.trim(); } }
      out.push(j);
    });
    if (out[0]) out[0].s = m || (prose ? "head" : "still");
    var nx = prose && [].filter.call(app.querySelectorAll('a[href^="#"]'), function (a) { var s = a.querySelector("small"); return s && s.textContent.trim() === "Next"; })[0];
    if (nx) { var nm = tidy(nx).replace(/^Next\s*/, ""); out.push({ t: "That is the end of " + (tidy(app.querySelector("h1")) || "this part").replace(/[:.].*$/, "") + ". Next comes " + stop(nm) + " It will begin by itself.", s: "all", to: nx.href, go: "Go on to " + nm.replace(/:.*$/, ""), next: true, soft: true }); }
    else if (out.length) out.push({ t: "That is the end of this page.", s: "all" });
    return out;
  }
  function whereabouts() { if (scrollY < 120 && !/-p\d+$/.test(location.hash)) return 0; var i = J.findIndex(function (j) { return j.el && j.el.getBoundingClientRect().bottom > 110; }); return Math.max(0, i); }

  /* ---- the walk ---- */
  function split(t) { var L = window.Intl && Intl.Segmenter ? Array.from(new Intl.Segmenter("en", { granularity: "sentence" }).segment(t), function (s) { return s.segment; }) : t.match(/[^.!?]+[.!?”]+\s*|[^.!?]+$/g) || [t], o = [];
    L.forEach(function (x) { var p = o[o.length - 1]; if (p && (/(^|[\s(“])(Dr|Mr|Mrs|Ms|Prof|St|Jr|Sr|vs|v|No|Vol|Ch|Ed|[A-Z])\.\s*$/.test(p) || x.trim().length < 3)) o[o.length - 1] += x; else o.push(x); }); return o; }
  function voice() { var V = S.getVoices().filter(function (v) { return /^en/i.test(v.lang); }), want = [/Tessa/, /en.ZA/i, /Natural|Premium|Enhanced/i, /Google UK English Male/, /Daniel|Samantha/]; for (var i = 0; i < want.length; i++) { var h = V.filter(function (v) { return want[i].test(v.name + " " + v.lang); })[0]; if (h) return h; } return V[0]; }
  function speak(x, then) { var me = run, ok = false; function nx() { if (ok || me !== run) return; ok = true; then(); } var slow = (900 + x.length * 62) / RATES[rate]; if (!S) return later(nx, slow);
    var u = new SpeechSynthesisUtterance(x.trim()); u.voice = voice() || null; u.lang = u.voice ? u.voice.lang : "en-US"; u.rate = RATES[rate]; u.onend = nx; u.onerror = function (e) { if (e.error !== "canceled" && e.error !== "interrupted") later(nx, slow); }; S.speak(u); later(nx, 9000 + x.length * 190); }
  function hush() { run++; timers.forEach(clearTimeout); timers = []; if (S) S.cancel(); if (clip) { clip.pause(); clip = null; } }
  function step(n, from) {
    hush(); if (n < 0) n = 0; if (n >= J.length) { playing = false; paint(); light(0, 1); return; }
    at = n; part = from || 0; playing = true; mark1(); var j = J[n], me = run, L = j.parts || (j.parts = split(j.t)); paint();
    if (j.el && j.el.isConnected && reading) { var ds = document.documentElement.style, was = ds.scrollBehavior; ds.scrollBehavior = "auto"; j.el.scrollIntoView({ block: "center" }); ds.scrollBehavior = was; }
    var wait = from || !ac ? .1 : (P[j.s || "none"] || P.none)();
    function done() { if (me !== run) return; later(function () { if (j.next) return through(j); if (j.hush && ac) key(0, 5, 0, .22); step(n + 1); }, (j.hush || (j.next ? 2.5 : j.go && !j.soft ? 2.4 : j.s ? .7 : .3)) * 1000); }
    function say() { if (me !== run) return; if (part >= L.length) return door(); mark(); speak(L[part], function () { part++; say(); }); }
    function door() { if (!j.go || j.soft) return done(); if (ac) key(0, 7, .3, .16); later(function () { speak("There is a door here. " + stop(j.go), done); }, 450); }
    if (j.audio) { clip = new Audio(j.audio); clip.onended = door; clip.onerror = function () { clip = null; say(); }; later(function () { if (clip) clip.play().catch(function () { clip = null; say(); }); }, wait * 1000); }
    else later(say, wait * 1000);
  }
  function through(j) {
    if (turning || !j || !j.go) return; hush(); if (j.more) { J.splice(at + 1, 0, { t: j.more, el: j.el, s: "page" }); j.more = null; j.go = null; return step(at + 1); }
    if (j.act) return j.act();
    var u = new URL(j.to, location.href), here = u.origin === location.origin && u.pathname === location.pathname;
    if (here && document.getElementById("app")) { var was = (document.querySelector("#app h1") || {}).textContent, n = 0; turning = true; location.hash = u.hash; ui.words.textContent = "…"; ui.door.textContent = "";
      (function look() { var h = document.querySelector("#app h1"); if (n++ < 40 && (!h || h.textContent === was)) return later(look, 80); later(function () { turning = false; reading = true; J = read(); step(whereabouts()); }, 350); })(); return; }
    if (here) { shut(); location.hash = u.hash; return; }
    flag(u.origin === location.origin); location.href = u.href;
  }
  function mark() { var w = ui.words; J[at].parts = J[at].parts || split(J[at].t); w.textContent = ""; w.classList.toggle("long", J[at].t.length > 190); J[at].parts.forEach(function (x, i) { var s = el("span", i === part ? "now" : "", x); w.append(s); if (i === part) later(function () { s.scrollIntoView({ block: "nearest" }); }, 0); }); }
  function paint() { var j = J[at]; mark(); ui.door.textContent = ""; if (j.go) { var b = el("button", "", j.go); b.type = "button"; b.onclick = function () { through(j); }; ui.door.append(b); } ui.hold.textContent = playing ? "Pause" : at >= J.length - 1 ? "Begin again" : "Carry on"; }
  function toggle() { if (turning) return; if (waiting) return waiting(); if (playing) { playing = false; hush(); paint(); if (ac) ac.suspend(); } else { if (ac) ac.resume(); at >= J.length - 1 && part ? step(0) : step(at, part); } }
  function move(d) { if (turning) return; if (waiting) return waiting(); if (ac) ac.resume(); if (d > 0 && J[at].next) return through(J[at]); step(at + d); }
  function leap(d) { if (turning) return; if (waiting) return waiting(); if (ac) ac.resume(); var i = at + d; while (i > 0 && i < J.length && J[i].s !== "head") i += d; step(Math.max(0, Math.min(i, J.length - 1))); }
  function mark1() { var p = reading && document.getElementById("app") && location.hash.replace(/-p\d+$/, ""); if (p && J[at] && J[at].t) put("ear:" + location.pathname + p, at > 3 && at < J.length - 2 ? J[at].t.slice(0, 80) : ""); }
  function pace(d) { rate = d ? Math.min(RATES.length - 1, Math.max(0, rate + d)) : (rate + 1) % RATES.length; put("pace", rate); label(); if (playing && !turning) step(at, part); }
  function label() { ui.pace.textContent = "Pace: " + ["slow", "easy", "natural", "brisk", "fast"][rate]; }
  function keys(e) {
    if (!live || e.metaKey || e.ctrlKey || e.altKey) return; var b = host.shadowRoot.activeElement, mine = !b || b.parentElement === ui.hands; if (e.key === "Tab") { var B = [].slice.call(host.shadowRoot.querySelectorAll("button")), i = B.indexOf(b); e.preventDefault(); B[(i + (e.shiftKey ? -1 : 1) + B.length) % B.length].focus(); e.stopPropagation(); return; }
    var k = { ArrowRight: 1, ArrowLeft: 1, ArrowUp: 1, ArrowDown: 1, PageDown: 1, PageUp: 1, Escape: 1 }[e.key] || ((e.key === " " || e.key === "Enter") && mine); if (waiting && !/^(Escape|Shift)$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); waiting(); return; }
    if (!k) return; e.preventDefault(); e.stopPropagation(); if (e.key === "ArrowRight") move(1); else if (e.key === "ArrowLeft") move(-1); else if (e.key === "PageDown") leap(1); else if (e.key === "PageUp") leap(-1); else if (e.key === "ArrowUp") pace(1); else if (e.key === "ArrowDown") pace(-1); else if (e.key === "Escape") shut(); else if (e.key === " ") toggle(); else if (J[at].go) through(J[at]); }
  function build() {
    host = el("div"); host.id = "mteyes"; var r = host.attachShadow({ mode: "open" }), css = el("link"); css.rel = "stylesheet"; css.href = home + "assets/walk.css";
    var w = el("div", "walk"); w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.setAttribute("aria-label", "With your eyes closed"); w.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:#0c030e;color:#fff4e4";
    ui = { glow: el("div", "glow"), words: el("p", "words"), door: el("div", "door"), hands: el("div", "hands"), pace: el("button"), next: el("button", "", "Next heading"), out: el("button", "", "Open my eyes"), back: el("button", "", "Back"), hold: el("button", "", "Pause"), on: el("button", "", "Go on") };
    var bar = el("div", "bar"), mid = el("div", "mid"); [ui.pace, ui.next, ui.out, ui.back, ui.hold, ui.on].forEach(function (b) { b.type = "button"; }); bar.append(ui.pace, ui.next, ui.out); mid.append(ui.words, ui.door); ui.hands.append(ui.back, ui.hold, ui.on); w.append(ui.glow, bar, mid, ui.hands); r.append(css, w); label();
    ui.pace.onclick = function () { pace(0); }; ui.next.onclick = function () { leap(1); }; ui.out.onclick = shut; ui.back.onclick = function () { move(-1); }; ui.hold.onclick = toggle; ui.on.onclick = function () { move(1); }; w.onclick = function (e) { if (!e.target.closest("button")) toggle(); };
  }
  function shut() { hush(); turning = false; live = false; playing = false; waiting = null; flag(false); if (ac) ac.suspend(); document.documentElement.style.overflow = ""; if (host) host.remove(); removeEventListener("keydown", keys, true); if (before && before.isConnected) before.focus({ preventScroll: true }); }
  function open(o) {
    o = o || {}; if (live) return; reading = !o.steps; J = o.steps || read(); if (!J.length) return; before = document.activeElement; if (!host) build(); at = 0; part = 0; live = true;
    if (S) S.cancel(); document.body.append(host); document.documentElement.style.overflow = "hidden"; addEventListener("keydown", keys, true); ui.hold.focus({ preventScroll: true });
    var n = reading ? whereabouts() : 0; if (reading && !get("eyes-told")) { put("eyes-told", 1); J.splice(n, 0, { t: "Close your eyes. Space pauses. The right and left arrows go on and back. Page Down goes to the next heading, and Page Up to the last one. The up and down arrows change the pace. When you hear of a door, Enter goes through it, and on a new page any key carries on. Escape opens your eyes. On a phone, tap anywhere to pause.", s: "still" }); }
    var kept = reading && !n && document.getElementById("app") && get("ear:" + location.pathname + location.hash), k = kept ? J.findIndex(function (j) { return j.t.slice(0, 80) === kept; }) : -1;
    if (k > 3) { var tell = J[0].t.indexOf("Close your eyes") === 0 ? 1 : 0; J.splice(tell, 0, { t: "You have been here before.", s: "still", go: "Carry on from where you stopped", act: function () { step(k + 1); } }); }
    function begin() { waiting = null; flag(false); try { sound(); } catch (e) { ac = null; } step(n); }
    if (o.auto && navigator.userActivation && !navigator.userActivation.hasBeenActive) { at = n; paint(); ui.words.textContent = "Tap anywhere, or press any key, to carry on."; ui.words.classList.remove("long"); ui.door.textContent = ""; ui.hold.textContent = "Carry on"; waiting = begin; }
    else begin();
  }
  addEventListener("pagehide", hush); if (S) S.getVoices(); return { open: open, close: shut, read: read };
})();
