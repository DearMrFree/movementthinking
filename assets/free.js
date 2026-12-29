/* Agent Free: speak to the site, and it speaks back.
   It answers only from what is published here, and says where each answer comes from. It never makes one up.
   The live conversation (assets/free-live.js) is used when it is switched on, and this one takes over whenever that cannot be reached. */
(function () {
  "use strict"; if (window.AgentFree) return;
  var base = document.currentScript.src.replace(/assets\/free\.js.*$/, ""), S = window.speechSynthesis, Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  var F, PUB = { items: [] }, BOOKS = {}, IDX = null, ui, host, from, run = 0, rate = .9, state = "", R = null, last = null, wait = null, quiet = false, live = null, ac = null;
  var NAME = { "the-living-canon": "Movement Thinking", "the-book-of-being": "The Book of Being", "your-name-is-freedom": "the living draft of Your Name Is Freedom" };
  function get(k) { try { return localStorage.getItem("mtsite:" + k); } catch (e) { return null; } } function put(k, v) { try { localStorage.setItem("mtsite:" + k, v); } catch (e) {} }
  function load(src) { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = base + "assets/" + src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function pubs() { return PUB.checked ? Promise.resolve() : fetch(base + "assets/public.json").then(function (r) { return r.json(); }).then(function (d) { PUB = d; }).catch(function () {}); }
  function plain(x) { return x.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim(); }
  var STOP = {}; "a an and are as at be been but by can could did do does for from had has have he her him his how i if in into is it its me my of on or our say says she so tell than that the their them then there these they this to was we were what when where which who why will with would you your about please book books chapter dr cheteni think thinks thought mean means meaning know want explain".split(" ").forEach(function (w) { STOP[w] = 1; });
  function stem(w) { return w.replace(/'s$|'/g, "").replace(/(ingly|edly|ing|ies|ied|ed|es|ly|s)$/, function (m) { return w.length - m.length > 3 ? (m[0] === "i" && m !== "ing" && m !== "ingly" ? "y" : "") : m; }).replace(/e$/, ""); }
  function terms(x) { return plain(x).split(" ").filter(function (w) { return w.length > 1 && !STOP[w]; }).map(stem); }
  function index() {
    if (IDX) return Promise.resolve(IDX);
    return Promise.all(Object.keys(NAME).map(function (b) { return fetch(base + "assets/search/" + b + ".json").then(function (r) { return r.json(); }).then(function (d) { BOOKS[b] = d; }); })).then(function () {
      var D = [], df = {}, n = 0; Object.keys(NAME).forEach(function (b) { BOOKS[b].forEach(function (s) { if (/^(app-[abchi]|corpus|crosswalk)$/.test(s[0])) return; s[2].forEach(function (p) { if (/https?:|www\.|\baccessed\b|\bdoi\b|author page|ISBN/i.test(p[1]) || p[1].split(" ").length < 14 || /^(Discuss|Write each|Circle|Activity|In pairs|Read:|Watch:)/.test(p[1])) return; var t = terms(p[1]), tf = {}; if (t.length < 6) return; t.forEach(function (w) { tf[w] = (tf[w] || 0) + 1; }); for (var w in tf) df[w] = (df[w] || 0) + 1; n += t.length; D.push({ b: b, id: s[0], h: s[1], p: p[0], t: p[1], tf: tf, n: t.length, ht: terms(s[1]) }); }); }); });
      return IDX = { D: D, df: df, avg: n / D.length }; });
  }
  /* the closest passages, and whether they are close enough to be called an answer */
  function search(q) {
    var T = terms(q).filter(function (w, i, a) { return a.indexOf(w) === i; }), I = IDX, N = I.D.length; if (!T.length) return [];
    var W = T.map(function (w) { return I.df[w] ? Math.log(1 + (N - I.df[w] + .5) / (I.df[w] + .5)) : Math.log(1 + N); }), all = W.reduce(function (a, b) { return a + b; }, 0);
    return I.D.map(function (d) { var s = 0, got = 0; T.forEach(function (w, i) { var f = d.tf[w]; if (f) { got += W[i]; s += W[i] * f * 2.2 / (f + 1.2 * (.25 + .75 * d.n / I.avg)); } if (d.ht.indexOf(w) >= 0) s += W[i] * .6; }); if (T.join(" ") === terms(d.t.slice(0, 90)).slice(0, T.length).join(" ")) s *= 2.2; return { d: d, s: s * (.4 + .6 * got / all), c: got / all }; })
      .filter(function (x) { return x.c >= (T.length < 3 ? .99 : T.length < 5 ? .7 : .6); }).sort(function (a, b) { return b.s - a.s; }).slice(0, 6);
  }
  function cut(t) { return t.replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, "").replace(/\s*\((?:Ch|App)\.[^)]*\)/g, "").replace(/\b(Dr|Mr|Mrs|Ms|Ch|No|Vol|St|vs|v|App|[A-Z])\. (?=\S)/g, "$1.\u00a0").replace(/ ([.,;:])/g, "$1").match(/(?:[^.!?]|[.!?](?![\s”"’)]|$)|\.(?=\u00a0))+[.!?]*[”"’)]*\s*/g) || [t]; }
  function best(d, q) { var L = cut(d.t), T = terms(q), b = 0, bs = -1; L.forEach(function (s, i) { var x = terms(s).filter(function (w) { return T.indexOf(w) >= 0; }).length; if (x > bs) { bs = x; b = i; } }); var a = Math.max(0, Math.min(b, L.length - 3)); return { say: L.slice(a, a + 3).join("").trim(), rest: L.slice(a + 3) }; }
  var NUM = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" "); NUM[30] = "thirty"; NUM[40] = "forty"; NUM[50] = "fifty"; NUM[60] = "sixty"; NUM[70] = "seventy"; NUM[80] = "eighty"; NUM[90] = "ninety";
  function place(x) {
    x = plain(x).replace(/\b(\w+)\b/g, function (w) { var i = NUM.indexOf(w); return i > 0 ? i : w; });
    var b = /being/.test(x) ? "the-book-of-being" : /name is freedom|your name/.test(x) ? "your-name-is-freedom" : /canon|movement thinking/.test(x) ? "the-living-canon" : (location.pathname.match(/books\/([^/]+)/) || [])[1] || "", c = x.match(/chapter (\d+)/);
    if (c) { b = b || "the-living-canon"; var id = b === "your-name-is-freedom" ? "ch" + ("0" + c[1]).slice(-2) : "ch" + c[1], s = (BOOKS[b] || []).filter(function (s) { return s[0] === id; })[0]; return s ? { to: "books/" + b + "/#" + id, name: "Chapter " + c[1] + " of " + NAME[b] + ", " + s[1].replace(/^Chapter \d+:\s*/, "") } : { miss: "There is no chapter " + c[1] + " in " + NAME[b] + "." }; }
    var P = [[/library/, "library/", "My Father’s Library"], [/story|biography/, "story/", "his story"], [/make a move|my move/, "move/", "Make a move"], [/wall/, "wall/", "the wall that readers build"], [/blind first/, "blind-first/", "the Blind First page"], [/walk/, "listen/", "the walk with your eyes closed"], [/home/, "", "the home page"]];
    for (var i = 0; i < P.length; i++) if (P[i][0].test(x)) return { to: P[i][1], name: P[i][2] };
    if (/being|your name|canon|movement thinking/.test(x)) return { to: "books/" + b + "/#" + (b === "your-name-is-freedom" ? "voices" : "preface"), name: NAME[b] }; return null;
  }
  /* a whole answer: {say, to, name, more, from} */
  function answer(q) {
    var x = plain(q), has = function (L) { return L.some(function (k) { return (" " + x + " ").indexOf(" " + k + " ") >= 0; }); }, a;
    if (has(F.harm)) return { say: F.harmSay }; if (has(F.danger)) return { say: F.dangerSay };
    if (/^(goodbye|bye|close|stop|i am done|i'm done|that is all|that's all)\b/.test(x)) return { say: "Goodbye. Come back whenever you like.", bye: 1 };
    if (/\bslower\b|slow down/.test(x)) { rate = Math.max(.6, rate - .15); put("free-rate", rate); return { say: "I will speak like this." }; } if (/\bfaster\b|speed up/.test(x)) { rate = Math.min(2.6, rate + .25); put("free-rate", rate); return { say: "I will speak like this." }; }
    if (/^(repeat|again|say that again|what did you say|pardon)/.test(x)) return last || { say: "I have not said anything yet." };
    if (/^(more|go on|continue|carry on|keep going|next)\b/.test(x)) { if (last && last.more && last.more.length) { var c = last.one ? 1 : 3, m = last.more.slice(0, c); return { say: m.join("").trim(), more: last.more.slice(c).length ? last.more.slice(c) : null, one: last.one, src: last.src, others: last.others, to: last.to, name: last.name }; } if (last && last.others && last.others.length) return quote(last.others[0], last.q, last.others.slice(1)); return { meta: 1, say: !last ? "Ask me something first." : "That is all I have on it here." + (last.to ? " Say open it, and I will take you to the page." : "") }; }
    if (/^(what is |what's )?(the |your )?source|where (does|did) (that|this|it) come from|how do you know|who (says|said) (so|that)$/.test(x)) return !last ? { say: "Ask me something first." } : last.src ? { meta: 1, say: "It comes from " + last.src.map(function (s) { return s[0]; }).join(". And from ") + ". I last checked on " + PUB.checked + ".", src: last.src, to: last.to, name: last.name } : { meta: 1, say: last.from ? "It comes from " + last.from + "." : "That was from me, about how I work on this site." };
    if (/^(open|open it|take me there|go there|yes open it|yes take me there|read it|read it to me)$/.test(x) && last && last.to != null) return { say: "Opening " + (last.name || "it") + ".", go: last.to };
    if (/\b(leave|send|write|give) (him |dr cheteni |a |you )?(a )?(message|note|letter)|contact (him|dr)|talk to (him|the real)|speak to (him|a person|a human)|write to (him|dr)/.test(x)) { wait = "message"; return { say: "I will help you write to him. Say your message now. I will read it back before anything happens." }; }
    if (/^(please )?(open|take me to|go to|read me|read|bring me to|play)\b/.test(x)) { a = place(x); if (a) return a.miss ? { say: a.miss } : { say: "Opening " + a.name + ".", go: a.to }; if (x.split(" ").length < 7) return { say: "I could not find that place. You can say the name of a book, a chapter number, his story, or my father’s library." }; }
    var i = pub(x), told = TOLD.test(x) && !ASKS.test(x); if (i) { a = record(i); if (told && i.id !== "google") a.say = "Let me check that against what I hold. " + a.say; return a; }
    if (told && /\b(google|internet|online|website|article|wikipedia|facebook|chatgpt)\b/.test(x) && terms(x.replace(/\b(google|internet|online|website|article|wikipedia|facebook|chatgpt|says?|said|something|bad|things?|him)\b/g, " ")).length < 2) return { say: PUB.heard };
    if (told && /\b(he|his|him|cheteni|freedom)\b/.test(x) && !/\b(son|sons|daughter|child|children|kids|wife|married|sick|ill|illness|health|money|salary)\b/.test(x)) return { say: PUB.object };
    if (/\b(promise|guarantee)\b.*\b(me|us|you)\b|\b(will|would|does|can|could) (he|you|dr cheteni) (promise|agree|pay|hire|approve|sign|give me|meet|come|call|email|write back|speak at)\b/.test(x)) return { say: F.promiseSay };
    if (/\b(his|cheteni's|freedom's|he|him)\b/.test(x) && !/mandela|doty|taylor|freire/.test(x) && /\b(son|sons|daughter|child|children|kids|wife|husband|partner|married|divorced|dating|mother|brother|sister|how old|age|birthday|born|live|lives|salary|money|sick|ill|illness|health|immigration|passport|gay|straight|sexuality|sexual|religion|vote|voted)\b/.test(x)) return { say: F.privateSay };
    if (has(F.private)) return { say: F.privateSay };
    var hit = null, len = 0; F.answers.forEach(function (y) { y.k.forEach(function (k) { if (k.length > len && (" " + x + " ").indexOf(" " + k + " ") >= 0 && (k.length > 12 || k.length / x.length > .38)) { hit = y; len = k.length; } }); });
    if (hit) return { say: hit.a, to: hit.to, name: hit.to ? "that page" : null, from: hit.from, q: q, others: hit.to ? search(q) : null };
    var H = search(q); if (!H.length || H[0].s < 5) return { say: F.unknown }; return quote(H[0], q, H.slice(1));
  }
  /* what the public record says about him, and what to do with "Google said" */
  var TOLD = /\b(google|internet|online|website|web site|article|wikipedia|facebook|chatgpt|someone|somebody|people|they|friend|brother|sister|mother|father|neighbor|teacher|he|she)\b.{0,24}\b(say|says|said|saying|told|tells|claims?|claimed|shows?|wrote|reads?)\b|\bis it true\b|\bi (heard|read|was told)\b/;
  var ASKS = /\b(what|where|why|how|when) (does|did|do|has) (he|freedom|dr cheteni|the books?|his books?) (say|said|think|write|written|teach|believe|mean)\b/;
  function pub(x) {
    if (ASKS.test(x)) return null; var about = /\b(he|his|him|cheteni|freedom|vr school|california|mandela|school)\b/.test(x), best = null, n = 0;
    PUB.items.forEach(function (i) { i.k.forEach(function (k) { if (k.length > n && (" " + x + " ").indexOf(" " + k + " ") >= 0 && (about || (k.indexOf(" ") > 0 && k.length > 7))) { best = i; n = k.length; } }); }); return best;
  }
  function record(i) { return { say: i.a, more: i.more ? i.more.slice() : null, one: 1, src: i.src, to: i.to, name: i.place, q: i.title, from: i.src[0][0] }; }
  function quote(h, q, others) { var d = h.d, b = best(d, q), ch = d.h.replace(/^(Chapter \d+):\s*/, "$1, "); return { say: "The closest I found is in " + NAME[d.b] + ", " + ch.replace(/: .*$/, "") + ". It says: " + b.say, more: b.rest, others: others, q: q, to: "books/" + d.b + "/#" + d.id + "-p" + d.p, name: "that passage", from: NAME[d.b] + ", " + ch + ", paragraph " + d.p }; }
  /* ---- voice ---- */
  function tone(up) { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); [0, .14].forEach(function (t, i) { var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = (up ? [392, 587] : [587, 392])[i]; g.gain.setValueAtTime(0, ac.currentTime + t); g.gain.linearRampToValueAtTime(.13, ac.currentTime + t + .02); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + t + .35); o.connect(g).connect(ac.destination); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + .4); }); } catch (e) {} }
  function hush() { run++; if (S) S.cancel(); if (R) { var r = R; R = null; r.onend = r.onresult = r.onerror = null; try { r.abort(); } catch (e) {} } }
  function speak(x, then) {
    hush(); var me = run, L = cut(window.MTEyes ? MTEyes.spoken(x) : x), i = 0; set("speaking"); if (quiet || !S || !window.SpeechSynthesisUtterance) { set("ready"); return then && then(); }
    (function next() { if (me !== run) return; if (i >= L.length) { set("ready"); return then && then(); } var s = L[i++], u = new SpeechSynthesisUtterance(s.trim()), ok = 0, V = window.MTEyes && MTEyes.voice ? MTEyes.voice() : null; if (!s.trim()) return next(); function on() { if (ok++) return; next(); } u.voice = V || null; u.lang = V ? V.lang : "en-US"; u.rate = rate; u.onend = on; u.onerror = function (e) { if (e.error !== "canceled" && e.error !== "interrupted") on(); }; S.speak(u); setTimeout(function () { if (me === run) on(); }, 9000 + s.length * 190); })();
  }
  function hear() {
    hush(); if (!Rec) { set("ready"); ui.box.focus(); return; } var me = run, got = ""; R = new Rec(); R.lang = "en-US"; R.interimResults = true; R.continuous = false; set("listening"); tone(true);
    R.onresult = function (e) { got = [].map.call(e.results, function (r) { return r[0].transcript; }).join(" "); ui.now.textContent = got; };
    R.onerror = function (e) { if (e.error === "not-allowed" || e.error === "service-not-allowed") { R = null; Rec = null; me = -1; line("free", "This browser would not let me use the microphone. You can type instead."); speak("This browser would not let me use the microphone. You can type to me instead.", function () { ui.box.focus(); }); } };
    R.onend = function () { if (me !== run) return; R = null; tone(false); if (got.trim()) take(got.trim()); else { set("ready"); speak("I did not hear anything. Press Space when you are ready to speak."); } };
    setTimeout(function () { if (me === run && R) try { R.start(); } catch (e) { set("ready"); } }, 420);
  }
  function take(q) {
    line("you", q); ui.now.textContent = ""; var r, x = plain(q);
    if (wait === "message") { if (/^(cancel|never mind|nevermind|stop)/.test(x)) { wait = null; r = { say: "Nothing was sent." }; } else { wait = { m: q }; r = { say: "You said: " + q.replace(/([^.!?])$/, "$1.") + " Say yes to keep it, or say no to start again." }; } }
    else if (wait && wait.m) { if (/^(yes|yeah|yep|keep|send|ok|okay|sure|correct)/.test(x)) { var m = wait.m; wait = null; r = { say: "I will open a letter to Dr. Cheteni in your mail app, with your words in it. Nothing goes until you send it yourself. If no letter opens, his address is freedom at the V R school dot org.", mail: m }; } else { wait = "message"; r = { say: "Say it again, then. Or say cancel." }; } }
    if (r) return reply(r); set("thinking"); index().then(function () { reply(answer(q)); }, function () { reply({ say: "I could not reach the books just now. Please try again in a moment." }); });
  }
  function reply(r) {
    if (r !== last && !r.meta && !/^I will speak/.test(r.say)) last = r; line("free", r.say, r);
    speak(r.say + (r.from && !r.one && !/^The closest/.test(r.say) ? " That comes from " + r.from + "." : "") + (r.one ? (r.more ? " Say more to hear the rest, or ask me for the source." : " Ask me for the source if you want it.") : r.to != null && !r.go && !get("free-told") ? " Say more, or say open it." : ""), function () { if (r.to != null) put("free-told", 1); if (r.go != null) return go(r.go); if (r.mail) { location.href = "mailto:freedom@thevrschool.org?subject=" + encodeURIComponent("[Agent Free] A message from the website") + "&body=" + encodeURIComponent(r.mail + "\n\nDictated to Agent Free on movementthinking.org"); return set("ready"); } if (r.bye) return close(); if (!quiet && Rec) hear(); });
  }
  function go(to) { try { sessionStorage.setItem("mtsite:eyes", "1"); } catch (e) {} close(true); var u = new URL(base + to), same = u.pathname === location.pathname; location.href = u.href; if (same) setTimeout(function () { location.reload(); }, 60); }
  /* ---- what is on the screen ---- */
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; }
  function set(s) { state = s; if (!ui) return; host.dataset.state = s; var W = { listening: ["Listening", "I have finished"], thinking: ["Looking in the books", "Wait"], speaking: ["Speaking", "Let me speak"], ready: [Rec ? "Ready when you are" : "Type to Agent Free", Rec ? "Speak to Agent Free" : "Type to Agent Free"], live: ["Go ahead, just talk", "End the conversation"] }[s]; if (W) { ui.state.textContent = W[0]; ui.talk.textContent = W[1]; } }
  function line(who, x, r) { var p = el("div", "ln " + who), b = el("b", "", who === "you" ? "You" : "Agent Free"); p.append(b, el("p", "", x)); if (r && r.to != null && !r.go) { var a = el("a", "", "Open " + (r.one ? r.name : r.from || r.name)); a.href = base + r.to; a.onclick = function () { close(true); }; p.append(a); } if (r && r.src) r.src.forEach(function (s) { if (!s[1]) return; var a = el("a", "", "Source: " + s[0]); a.href = s[1]; a.target = "_blank"; a.rel = "noopener"; p.append(a); }); ui.log.append(p); ui.log.scrollTop = ui.log.scrollHeight; }
  function press() { if (state === "live") return endLive(); if (state === "listening") { if (R) try { R.stop(); } catch (e) {} return; } if (state === "thinking") return; hear(); }
  function build() {
    host = el("div"); host.id = "agentfree"; host.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:#1c0820"; host.setAttribute("role", "dialog"); host.setAttribute("aria-modal", "true"); host.setAttribute("aria-label", "Agent Free"); var w = host.attachShadow({ mode: "open" }), l = el("link"); l.rel = "stylesheet"; l.href = base + "assets/free.css"; w.append(l);
    ui = { state: el("p", "state"), talk: el("button", "talk"), log: el("div", "log"), now: el("p", "now"), box: el("input", "box"), send: el("button", "send", "Ask"), out: el("button", "", "Close"), mode: el("button", ""), form: el("form", "form") };
    [ui.talk, ui.out, ui.mode].forEach(function (b) { b.type = "button"; }); ui.box.setAttribute("aria-label", "Type a question to Agent Free"); ui.box.placeholder = "Or type your question"; ui.box.autocomplete = "off"; ui.log.setAttribute("role", "log"); ui.log.tabIndex = 0; ui.log.setAttribute("aria-label", "The conversation");
    var top = el("div", "top"), h = el("h2", "", "Agent Free"), mid = el("div", "mid"), bot = el("div", "bot"); top.append(h, ui.mode, ui.out); mid.append(el("div", "ring"), ui.state, ui.now, ui.talk); ui.form.append(ui.box, ui.send); bot.append(ui.log, ui.form); w.append(top, mid, bot);
    function lab() { ui.mode.textContent = quiet ? "Use its voice" : "Use my screen reader"; ui.log.setAttribute("aria-live", quiet ? "polite" : "off"); } lab();
    ui.mode.onclick = function () { quiet = !quiet; put("free-quiet", quiet ? 1 : 0); hush(); lab(); set("ready"); }; ui.out.onclick = function () { close(); }; ui.talk.onclick = press;
    ui.form.onsubmit = function (e) { e.preventDefault(); var q = ui.box.value.trim(); if (!q) return; ui.box.value = ""; hush(); if (live) { line("you", q); return live.sendUserMessage(q); } take(q); };
    host.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); return close(); } var f = w.activeElement; if (e.key === "Tab") { var L = [].slice.call(w.querySelectorAll("button,input,a,.log")), i = L.indexOf(f); if (e.shiftKey ? i <= 0 : i === L.length - 1) { e.preventDefault(); L[e.shiftKey ? L.length - 1 : 0].focus(); } } });
    document.body.append(host);
  }
  function open() {
    if (host) return; from = document.activeElement; if (window.MTEyes) MTEyes.close(); quiet = get("free-quiet") === "1"; rate = +get("free-rate") || .9; last = wait = null; build(); document.documentElement.style.overflow = "hidden"; set("thinking"); ui.talk.focus();
    [].forEach.call(document.body.children, function (c) { if (c !== host && !c.inert) { c.inert = true; c.dataset.af = 1; } });
    Promise.all([F || fetch(base + "assets/free.json").then(function (r) { return r.json(); }), window.MTEyes || load("eyes.js").catch(function () {}), pubs()]).then(function (x) { F = x[0]; index(); if (F.live && F.live.on && !quiet) { if (get("live-told")) return startLive(); put("live-told", 1); var n = "Before we begin: in this conversation your voice goes to a company called ElevenLabs, which turns it into words and answers with a computer voice. Please tell me nothing secret. Press Escape if you would rather not."; line("free", n); return speak(n, startLive); } greet(); }, function () { line("free", "I could not start. Please check your connection."); set("ready"); });
  }
  function greet(pre) { var first = !get("free-met"); put("free-met", 1); var t = (pre || "") + (first ? "Hello. I am Agent Free, the voice of this website. I am a machine, not a person, and I answer from Dr. Cheteni’s books and from the public record about him. " + (Rec ? "After the two rising notes, speak. Press Space to interrupt me, and Escape to close. Your browser may send your voice to its maker to turn it into words, so tell me nothing secret. " : "This browser cannot listen, so type to me and press Enter. ") + "What would you like to know?" : "Hello again. What would you like to know?"); line("free", t); speak(t, function () { if (Rec && !quiet) hear(); else ui.box.focus(); }); }
  function close(keep) { hush(); endLive(true); if (!host) return; host.remove(); host = ui = null; document.documentElement.style.overflow = ""; [].forEach.call(document.querySelectorAll("[data-af]"), function (c) { c.inert = false; delete c.dataset.af; }); if (!keep && from && from.focus) from.focus(); }
  /* ---- the live conversation ---- */
  var tools = {
    search_books: function (p) { return index().then(function () { var i = pub(plain(p.query || "") + " he"), H = search(p.query || ""), pre = i ? "PUBLIC RECORD, checked " + PUB.checked + ": " + [i.a].concat(i.more || []).join(" ") + " Sources: " + i.src.map(function (s) { return s[0]; }).join("; ") + "\n\n" : ""; if (pre) return pre; return H.length ? H.slice(0, 5).map(function (h) { return NAME[h.d.b] + ", " + h.d.h + ", paragraph " + h.d.p + " [place: books/" + h.d.b + "/#" + h.d.id + "-p" + h.d.p + "]: " + h.d.t.slice(0, 900); }).join("\n\n") : "NOTHING FOUND. Say so. Do not guess."; }); },
    open_place: function (p) { return index().then(function () { var x = String(p.place || ""), a = /^books\/[a-z-]+\/#[\w-]+$/.test(x) ? { to: x, name: "that passage" } : place(x); if (!a || a.miss) return a ? a.miss : "There is no such place here."; setTimeout(function () { go(a.to); }, 1800); return "Opening " + a.name + ". Say one short sentence, because this conversation now ends and the page will be read aloud."; }); },
    leave_message: function (p) { var m = String(p.message || "").slice(0, 1500); if (!m) return "There is no message yet."; line("free", "A letter is ready: " + m); setTimeout(function () { location.href = "mailto:freedom@thevrschool.org?subject=" + encodeURIComponent("[Agent Free] A message from the website") + "&body=" + encodeURIComponent(m + "\n\nDictated to Agent Free on movementthinking.org"); }, 1200); return "A letter is opening in the visitor's own mail app. Nothing is sent until they send it. If no letter opens, the address is freedom@thevrschool.org."; }
  };
  function startLive() {
    set("thinking"); ui.state.textContent = "Connecting"; var t0 = Date.now(), fell = false; function fall() { if (fell || !host) return; fell = true; live = null; greet("The live voice is resting, so I will answer straight from the books. "); }
    var late = setTimeout(fall, 14000);
    load("free-live.js").then(function () { return FreeLive.startSession({ agentId: F.live.agent, connectionType: "websocket", clientTools: tools,
      onConnect: function () { clearTimeout(late); set("live"); }, onMessage: function (m) { if (host) line(m.source === "user" ? "you" : "free", m.message); }, onModeChange: function (m) { if (host && live) ui.state.textContent = m.mode === "speaking" ? "Speaking" : "Go ahead, just talk"; },
      onDisconnect: function () { var was = live; live = null; if (!host) return; if (Date.now() - t0 < 6000 || !was) return fall(); set("ready"); }, onError: function () { clearTimeout(late); if (!live) fall(); } }); }).then(function (c) { if (fell || !host) return c.endSession(); live = c; }).catch(function () { clearTimeout(late); fall(); });
  }
  function endLive(silent) { if (!live) return; var c = live; live = null; try { c.endSession(); } catch (e) {} if (!silent && host) { set("ready"); speak("The conversation has ended. Press Space to talk again."); } }
  window.AgentFree = { open: open, close: close, ask: function (q) { return Promise.all([F ? F : fetch(base + "assets/free.json").then(function (r) { return r.json(); }), index(), pubs()]).then(function (x) { F = x[0]; var r = answer(q); if (!r.meta) last = r; return r; }); } };
})();
