/* The site with your eyes closed. Every sound is made here, in the browser. A step may name an "audio" file; until it does, the browser's own voice reads it. */
(function () {
  var J = JSON.parse(document.getElementById("journey").textContent), $ = function (i) { return document.getElementById(i); }, S = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
  var ac, bus, wind, at = -1, part = 0, run = 0, playing = false, timers = [], clip = null, glow = $("glow"), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  J.forEach(function (j) { var li = document.createElement("li"), p = document.createElement("p"); p.textContent = j.t; li.append(p); if (j.to) { var a = document.createElement("a"); a.href = j.to; a.textContent = j.go; li.append(a); } $("script").append(li); });
  $("novoice").hidden = !!S;
  var N = [0, 2, 4, 7, 9]; function hz(k) { return 146.83 * Math.pow(2, (N[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5)) / 12); }
  function light(x, v) { glow.style.setProperty("--x", 50 + x * 42 + "%"); glow.style.setProperty("--v", v); }
  function start() {
    var A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); bus = ac.createGain(); bus.gain.value = .5; var c = ac.createDynamicsCompressor(); bus.connect(c); c.connect(ac.destination);
    /* a stone room: a short tail of its own noise */
    var n = ac.sampleRate * 2.6, ir = ac.createBuffer(2, n, ac.sampleRate); for (var h = 0; h < 2; h++) { var d = ir.getChannelData(h); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
    var rv = ac.createConvolver(), rg = ac.createGain(); rv.buffer = ir; rg.gain.value = .32; bus.connect(rv); rv.connect(rg); rg.connect(c);
    /* low wind, always there, under everything */
    wind = noise(0, 1e6, 190, .0, 0); wind.g.gain.setTargetAtTime(.05, ac.currentTime, 2.5);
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
  function later(f, ms) { timers.push(setTimeout(f, ms)); }
  function quiet() { run++; timers.forEach(clearTimeout); timers = []; if (S) S.cancel(); if (clip) { clip.pause(); clip = null; } }
  function voice() { var V = S.getVoices().filter(function (v) { return /^en/i.test(v.lang); }), want = [/Tessa/, /en.ZA/i, /Natural|Premium|Enhanced/i, /Google UK English Male/, /Daniel|Samantha/]; for (var i = 0; i < want.length; i++) { var h = V.filter(function (v) { return want[i].test(v.name + " " + v.lang); })[0]; if (h) return h; } return V[0]; }
  function step(n, from) {
    quiet(); if (n < 0) n = 0; if (n >= J.length) { playing = false; paint(); light(0, 1); return; }
    at = n; part = from || 0; playing = true; paint(); var j = J[n], me = run, L = j.t.match(/[^.!?]+[.!?”]+\s*/g) || [j.t];
    var wait = from || !ac ? .15 : P[j.s || "still"]();
    function done() { if (me !== run) return; later(function () { if (j.hush && ac) key(0, 5, 0, .22); step(n + 1); }, (j.hush || (j.to ? 2.6 : 1.1)) * 1000); }
    function say() { if (me !== run) return; if (part >= L.length) return door(); var x = L[part].trim(), ok = false; mark(L);
      function nx() { if (ok || me !== run) return; ok = true; part++; say(); }
      if (!S) return later(nx, 900 + x.length * 62);
      var u = new SpeechSynthesisUtterance(x); u.voice = voice() || null; u.lang = u.voice ? u.voice.lang : "en-US"; u.rate = .9; u.onend = nx; u.onerror = function (e) { if (e.error !== "canceled" && e.error !== "interrupted") later(nx, 900 + x.length * 62); }; S.speak(u); later(nx, 9000 + x.length * 130); }
    function door() { if (!j.to || !S) return done(); var u = new SpeechSynthesisUtterance("There is a door here. " + j.go + "."), ok = false; function nx() { if (!ok) { ok = true; done(); } } u.voice = voice() || null; u.rate = .9; u.onend = nx; u.onerror = nx; if (ac) key(0, 7, .3, .16); later(function () { S.speak(u); }, 500); later(nx, 11000); }
    if (j.audio) { clip = new Audio(j.audio); clip.onended = door; clip.onerror = function () { clip = null; say(); }; later(function () { if (clip) clip.play().catch(function () { clip = null; say(); }); }, wait * 1000); }
    else later(say, wait * 1000);
  }
  function mark(L) { var w = $("words"); w.textContent = ""; L.forEach(function (x, i) { var s = document.createElement("span"); s.textContent = x; if (i === part) s.className = "now"; w.append(s); }); }
  function paint() { var j = J[Math.max(at, 0)], d = $("doorway"); $("words").textContent = j.t; d.textContent = ""; if (j.to) { var a = document.createElement("a"); a.className = "btn"; a.href = j.to; a.textContent = j.go; d.append(a); } $("hold").textContent = playing ? "Pause" : at >= J.length - 1 ? "Begin again" : "Carry on"; [].forEach.call($("script").children, function (l, i) { i === at ? l.setAttribute("aria-current", "step") : l.removeAttribute("aria-current"); }); }
  function toggle() { if (at < 0) return begin(); if (playing) { playing = false; quiet(); paint(); if (ac) ac.suspend(); } else { if (ac) ac.resume(); at >= J.length - 1 && part ? step(0) : step(at, part); } }
  function go(d) { if (at < 0) return; if (ac) ac.resume(); step(at + d); }
  function begin() { if (at >= 0) return; try { start(); } catch (e) { ac = null; } $("start").hidden = true; $("walk").hidden = $("hands").hidden = false; document.body.classList.add("walking"); $("hold").focus({ preventScroll: true }); step(0); }
  $("begin").addEventListener("click", begin); $("hold").addEventListener("click", toggle); $("back").addEventListener("click", function () { go(-1); }); $("on").addEventListener("click", function () { go(1); });
  $("dark").addEventListener("click", function (e) { if (at >= 0 && !e.target.closest("a,button,nav")) toggle(); });
  addEventListener("keydown", function (e) { if (at < 0 || e.metaKey || e.ctrlKey || e.altKey) return; var b = e.target.closest && e.target.closest("a,button"), own = b && b.closest("#hands"); if (e.key === "ArrowRight") { e.preventDefault(); go(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); } else if (e.key === " " && (!b || own)) { e.preventDefault(); toggle(); } else if (e.key === "Enter" && (!b || own) && J[at].to) { e.preventDefault(); quiet(); location.href = J[at].to; } });
  addEventListener("keyup", function (e) { if (e.key === " " && at >= 0 && e.target.closest && e.target.closest("#hands")) e.preventDefault(); });
  addEventListener("pagehide", quiet); if (S) S.getVoices(); light(0, .5);
  document.addEventListener("visibilitychange", function () { /* keeps playing with the screen away */ });
})();
