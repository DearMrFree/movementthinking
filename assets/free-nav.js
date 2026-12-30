/* Agent Free, moving: go anywhere on the site by voice, without the conversation breaking.
   A new page would cut off the voice and the microphone, so the page is changed underneath and Agent Free stays.
   When it closes, the visitor is left on the page, and at the place, they had reached. */
window.FreeNav = function (A) {
  "use strict";
  var W = window, frame = null, J = [], at = 0, cur = 0, walk = false, moved = false, trail = [], offer = null, SITE = [], NEWS = [], told = 0, trip = 0, link = null, asked = false;
  Promise.all(["places.json", "new.json"].map(function (f) { return fetch(A.base + "assets/" + f, { cache: "no-cache" }).then(function (r) { return r.json(); }).catch(function () { return []; }); })).then(function (d) { SITE = d[0]; NEWS = d[1]; });
  function stop(t) { return /[.!?:”"’…]$/.test(t) ? t : t + "."; }
  function clean(t) { return (t || "").replace(/\s+/g, " ").trim(); }
  function isH(j) { return j.el && /^H[1-3]$/.test(j.el.tagName); }
  function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function fresh() { try { J = W.MTEyes.read().filter(function (j) { return j.t && j.t.trim(); }); } catch (e) { J = []; } return J; }
  /* a page is ready once it has words in it; the books write themselves after they load */
  function ready(n) { if (!W.MTEyes && !W.document.getElementById("af-eyes") && W.document.head) { var s = W.document.createElement("script"); s.id = "af-eyes"; s.src = A.base + "assets/eyes.js"; W.document.head.appendChild(s); } if (W.MTEyes && fresh().length > 2 || n > 40) return Promise.resolve(); return wait(150).then(function () { return ready(n + 1); }); }
  function find(id) { var e = id && W.document.getElementById(id), i; if (!e) return 0; i = J.findIndex(function (j) { return j.el && (j.el === e || j.el.contains(e) || e.contains(j.el)); }); if (i < 0) i = J.findIndex(function (j) { return j.el && e.compareDocumentPosition(j.el) & 4; }); return Math.max(0, i); }
  function travel(to, back) {
    var u = new URL(to, A.base), c = new URL(W.location.href), me = ++trip, go; if (!back) trail.push(here()); moved = true; offer = null; link = null; shown = [];
    if (u.pathname === c.pathname) { if (u.hash !== c.hash) W.location.replace(u.href); go = wait(450); }
    else { try { sessionStorage.removeItem("mtsite:eyes"); } catch (e) {} go = new Promise(function (ok, no) {
      var f = document.createElement("iframe"); f.title = "The page Agent Free is reading"; f.inert = true; f.tabIndex = -1; f.setAttribute("aria-hidden", "true"); f.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147482999;background:#fff"; f.src = u.href;
      var t = setTimeout(function () { no(new Error("slow")); }, 15000); f.onload = function () { clearTimeout(t); try { if (/not found/i.test(f.contentDocument.title)) return no(new Error("missing")); } catch (e) { return no(e); } var old = frame; frame = f; W = f.contentWindow; if (old) old.remove(); ok(); }; f.onerror = no; document.body.append(f); }); }
    return go.then(function () { return ready(0); }).then(function () { if (me !== trip) return Promise.reject(new Error("moved on")); at = cur = find(u.hash.slice(1)); if (document.activeElement === frame) A.focus(); });
  }
  function sayAt(p) { var slow = setTimeout(function () { A.speak("One moment."); }, 1100); return p.then(function () { clearTimeout(slow); read(); }, function (e) { clearTimeout(slow); if (e && e.message === "moved on") return; tell("I could not open that page just now. We are still on " + title() + "."); }); }
  function title() { if (W.location.pathname === new URL(A.base).pathname) return "the home page"; var h = W.document.querySelector("#app h1,main h1,h1"); return clean(h && h.textContent) || clean(W.document.title.split("|")[0]) || "this page"; }
  function here() { var u = W.location.href.replace(/#.*$/, ""), h = W.location.hash, e = J[cur] && J[cur].el; if (cur > 0) for (var x = e; x && x !== W.document.body; x = x.parentElement) if (x.id && x.id !== "app" && x.id !== "words") { if (!document.getElementById("app") && !W.document.getElementById("app") || /-p\d+$/.test(x.id)) h = "#" + x.id; break; } return u + h; }
  function heads() { return J.map(function (j, i) { return [j, i]; }).filter(function (p) { return isH(p[0]); }); }
  function tell(t, then) { A.line(t); A.speak(t, then || A.listen); return true; }
  /* reading aloud, with a moment to speak after each part */
  function read() {
    if (!J.length) fresh(); walk = moved = true; asked = false; if (at >= J.length) { walk = false; at = Math.max(0, J.length - 1); return tell("That is the end of this page. Where shall we go next?"); }
    cur = at; var i = at, n = 0, T = [], L = null, nx = null;
    while (i < J.length) { var j = J[i], f = j.el && /^(INPUT|TEXTAREA|SELECT)$/.test(j.el.tagName); if (T.length && isH(j) && n > 60 && !isH(J[i - 1])) break; if (T.length && n + j.t.length > 750) break;
      T.push(j.act && j.el && j.el.tagName === "BUTTON" ? "A button: " + j.t : f ? j.t + " To fill this in by voice, say, walk with my eyes closed." : j.soft && !j.next ? "A link: " + j.t : j.t); n += j.t.length; if (j.to || j.act) L = j; i++; if (j.next) { nx = j; break; } }
    link = L; var t = T.join(" "), tip = ""; if (!A.quiet() && !told) { told = 1; tip = A.ears() ? "I will read, and after each part I will listen for a moment. Say next, back, stop, or ask me anything. If you say nothing, I go on. " : "I will read on. Press Space to stop me, then type. "; }
    var e = J[at].el; if (e && e.scrollIntoView) e.scrollIntoView({ block: "center" }); A.line(tip + t);
    if (A.quiet()) { walk = false; at = Math.min(i, J.length - 1); return true; }
    A.speak(tip + t, function () { at = i; if (nx) return sayAt(travel(nx.to)); if (A.ears()) A.listen({ ms: 3200, silent: read }); else read(); }); return true;
  }
  function jump(d) { var H = heads(), k = -1, n; H.forEach(function (h, i) { if (h[1] <= (d > 0 ? Math.max(cur, at - 1) : cur)) k = i; }); n = H[k + d]; if (!n && d < 0) n = cur > 0 ? [0, 0] : null; if (!n) return tell(d > 0 ? "That was the last part of this page. Say next chapter, or tell me where to go." : "This is the first part of the page."); at = n[1]; return read(); }
  function chapter(d) {
    var b = (W.location.pathname.match(/books\/([^/]+)/) || [])[1]; if (!b) return tell("There are chapters only in the books. Say the name of a book, and I will open it."); var L = (A.books()[b] || []), id = W.location.hash.slice(1).replace(/-p\d+$/, ""), i = L.findIndex(function (s) { return s[0] === id; }), n = L[i < 0 ? 0 : i + d];
    if (!n) return tell(d > 0 ? "That is the last part of this book." : "This is the first part of this book."); return sayAt(travel("books/" + b + "/#" + n[0]));
  }
  function where() { fresh(); var H = heads(), k = -1; H.forEach(function (h, i) { if (h[1] <= cur) k = i; }); var p = J.length ? Math.round(100 * cur / J.length) : 0; var bk = (W.location.pathname.match(/books\/([^/]+)/) || [])[1]; return "You are on " + stop(title() + (bk ? ", in " + A.name(bk) : "")) + (H.length > 1 && k > 0 ? " In part " + (k + 1) + " of " + H.length + ", called " + stop(clean(H[k][0].t).replace(/[.]$/, "")) : "") + (p > 4 ? " That is about " + p + " percent of the way through." : " That is the beginning.") + (trail.length ? " Say go back to return to where you were." : ""); }
  function parts(from) { fresh(); var H = heads().slice(1), n = H.slice(from, from + 6); if (!H.length) return "This page has no separate parts. Say read, and I will read it."; offer = from + 6 < H.length ? function () { return tell(parts(from + 6)); } : null; return (from ? "" : title() + " has " + H.length + (H.length > 1 ? " parts. " : " part. ")) + n.map(function (h, i) { return from + i + 1 + ", " + stop(clean(h[0].t)); }).join(" ") + (offer ? " Say more for the rest, or go to one by its name." : " Say go to, and the name or the number."); }
  /* links and buttons, the ones near where you are first */
  function name(e) { return clean(e.getAttribute("aria-label") || e.textContent || (e.querySelector("img") || {}).alt).slice(0, 110); }
  function controls(all) {
    var root = W.document.querySelector("#app,main") || W.document.body, H = heads(), a = null, z = null; H.forEach(function (h) { if (h[1] <= cur) a = h[0].el; else if (!z) z = h[0].el; });
    var L = [].filter.call((all === 2 ? W.document : root).querySelectorAll("a[href],button"), function (e) { return !e.disabled && name(e) && !e.closest("[hidden],[aria-hidden=true],#mteyes,#agentfree") && (!e.checkVisibility || e.checkVisibility()); }), N = all ? L : L.filter(function (e) { return (!a || a.compareDocumentPosition(e) & 4 || a.contains(e)) && (!z || z.compareDocumentPosition(e) & 2); }); return N.length ? N : L;
  }
  function kind(e) { return e.tagName === "A" ? (new URL(e.href).origin !== location.origin && /^http/.test(e.href) ? ", a link to another website" : "") : ", a button"; }
  var shown = [];
  function list(from) { if (!from) { fresh(); shown = controls(0); } if (!shown.length) return "There is nothing to press in this part of the page."; offer = from + 5 < shown.length ? function () { return tell(list(from + 5)); } : null; return (from ? "" : "Here you can press: ") + shown.slice(from, from + 5).map(function (e, i) { return "Number " + (from + i + 1) + ", " + name(e).replace(/[.]$/, "") + kind(e) + "."; }).join(" ") + (offer ? " Say more for the rest, or press and a number." : " Say press, and the number."); }
  function press(e) {
    var n = name(e).replace(/[.]$/, ""); if (e.matches(".talkfree,#free,#free1,.mtf")) return tell("You are already speaking with me."); if (e.matches("#listen,#eyes,#eyes1,.mte")) return read();
    if (e.tagName === "A") { var u = new URL(e.href); if (/^mailto|^tel/.test(u.protocol)) return ask("That opens a letter in your mail app: " + n + ".", function () { location.href = u.href; }); if (u.origin !== location.origin) return ask("That goes to another website, " + u.hostname.replace(/^www\./, "") + ". I cannot come with you there.", function () { A.leave(u.href); }); if (e.hasAttribute("download") || /\.(pdf|epub|brf|zip)$/i.test(u.pathname)) return ask("That downloads a file: " + n + ".", function () { var d = document.createElement("a"); d.href = u.href; d.download = ""; d.click(); tell("The download has begun."); }); return sayAt(travel(u.href)); }
    if (e.type === "submit" || e.form || /\b(send|submit|sign|clear|delete|erase|remove|publish)\b/i.test(n)) return ask("That button is called " + n + ". It may send, save or remove something.", function () { hit(e, n); }); return hit(e, n);
  }
  function news() { return [].map.call(W.document.querySelectorAll("[aria-live],[role=status],[role=alert]"), function (x) { return clean(x.textContent); }); }
  function hit(e, n) { var was = J.length, N = news(); e.click(); return wait(500).then(function () { fresh(); var i = J.findIndex(function (j) { return j.el === e; }); if (i >= 0) at = i + 1; var said = news().filter(function (x) { return x && N.indexOf(x) < 0; })[0]; tell("I pressed " + n + ". " + (said ? stop(said.slice(0, 300)) + " " : "") + (J.length > was ? "There is something new here. Say read to hear it." : "Say read to hear the page from here.")); }); }
  function ask(t, yes) { A.confirm(yes); return tell(t + " Say yes to go ahead, or no to stay."); }
  /* the best match for a spoken name */
  function match(q, L, get) { var T = A.terms(q), best = null, bs = 0; if (!T.length) return null; L.forEach(function (x) { var H = A.terms(get(x)), n = T.filter(function (w) { return H.indexOf(w) >= 0; }).length, s = n / T.length + n / Math.max(H.length, 1) * .3; if (n / T.length >= .66 && s > bs) { bs = s; best = x; } }); return best; }
  function onPage(q) { fresh(); var h = match(q, heads(), function (p) { return p[0].t; }); return h ? h[1] : -1; }
  function inWords(q) { fresh(); var T = A.terms(q), i; if (!T.length) return -1; var ok = function (j) { var H = A.terms(j.t); return T.every(function (w) { return H.indexOf(w) >= 0; }); }; i = J.findIndex(function (j, k) { return k > at && ok(j); }); return i >= 0 ? i : J.findIndex(ok); }
  function elsewhere(q) {
    var L = []; SITE.forEach(function (p) { L.push([p.to, p.name]); (p.heads || []).forEach(function (h) { L.push([p.to + (h[1] ? "#" + h[1] : ""), h[0], h[0]]); }); }); var B = A.books(); Object.keys(B).forEach(function (b) { B[b].forEach(function (s) { L.push(["books/" + b + "/#" + s[0], s[1].replace(/^(Chapter|Appendix) \w+: /, "")]); }); }); return match(q, L, function (x) { return x[1]; });
  }
  function goto(q, here) {
    var i, p; if (/^(the )?(top|beginning|start)( of (the|this) page)?$/.test(q)) { fresh(); at = 0; return read(); } if (/^(the )?(end|bottom)( of (the|this) page)?$/.test(q)) { fresh(); at = Math.max(0, J.length - 2); return read(); }
    var n = q.match(/^(?:part|section|heading|number) (\d+)$/); if (n) { fresh(); var H = heads().slice(1)[n[1] - 1]; if (!H) return tell("There is no part " + n[1] + " on this page."); at = H[1]; return read(); }
    if (here && (i = onPage(q)) >= 0) { at = i; return read(); }
    p = here ? null : A.place(q); if (p) return p.miss ? tell(p.miss) : sayAt(travel(p.to));
    if ((i = onPage(q)) >= 0) { at = i; return read(); } if ((p = elsewhere(q))) return sayAt(travel(p[0]).then(function () { if (p[2] && at < 1) { var k = onPage(p[2]); if (k >= 0) at = k; } }));
    if ((i = inWords(q)) >= 0) { at = i; return read(); } return false;
  }
  var HELP = "You can say: read this page. Next. Back. Stop. Where am I. What is on this page. Go to, and the name of any page, chapter or part. Next chapter. What can I press here. Press, and a number. Go back. What is new. Slower, or faster. Or ask me any question.";
  /* returns true when the words were about moving, and false to let Agent Free answer */
  function hearIt(x) {
    var m; x = x.replace(/^(ok |okay |please |now |agent free |hey |can you |could you |would you |i want to |i would like to |i'd like to |let's |let us )+/, "").replace(/ (please|now|for me)$/, "").replace(/\b(\w+)\b/g, function (w) { var i = A.num.indexOf(w); return i > 0 && w !== "one" || w === "one" && /\b(number|part|section|press|chapter) one\b/.test(x) ? i : w; });
    if (/^(more|go on|the rest)$/.test(x) && offer) return offer(); if (!/^(more|press|click|choose|go to|open)\b/.test(x)) offer = null;
    if (/^(help|what can i (say|do|ask)|what do i say|commands|how do i (move|get) around|how does this work)$/.test(x)) return tell(HELP);
    if (/^(where am i|where are we|what page (is this|am i on)|which page (is this|am i on)|what is this page|what chapter (is this|am i in))$/.test(x)) return tell(where());
    if (/^(what is|what's|what are|tell me what is|list) (on|here|the parts|the headings|in|the parts of)( on| of| in)?( this| the)?( page| chapter)?$|^(list |read )?(the )?(parts|headings|sections)$/.test(x)) return tell(parts(0));
    if (/^(what can i (press|click|open)|what (links|buttons) are (here|there|on this page)|(list |read )?(the )?(links|buttons)|what is there to press)( here)?$/.test(x)) return tell(list(0));
    if ((m = x.match(/^(?:press|click|choose|tap|push|select|open|follow)(?: the)?(?: link| button)?(?: number)? (\d+)$/)) && (shown.length || (list(0), offer = null, shown.length))) return shown[m[1] - 1] ? press(shown[m[1] - 1]) : tell("There is no number " + m[1] + " here.");
    if ((m = x.match(/^(?:press|click|tap|push|select|follow)(?: on)?(?: the)? (.+?)(?: link| button)?$/))) { fresh(); var e = match(m[1], controls(1), name) || match(m[1], controls(2), name); return e ? press(e) : tell("I cannot find anything here called " + m[1] + ". Say, what can I press."); }
    if (/^(stop|pause|stop reading|be quiet|quiet|wait|hold on)$/.test(x) && walk) { walk = false; return tell("I have stopped. Say go on, or ask me something."); }
    if (/^(stop|pause)( reading)$/.test(x)) return tell("I am not reading just now.");
    if (/^(read|start reading|read (this|the|me this|me the)( whole)? (page|part|chapter|section)( to me| aloud)?|read (from )?here|read on|keep reading|continue reading|go on reading|resume( reading)?|read (to me|aloud))$/.test(x) || moved && /^(go on|continue|carry on|keep going|yes|yes go on)$/.test(x) && !(asked && A.hasMore())) { if (!J.length) fresh(); if (/page|chapter/.test(x)) { fresh(); at = 0; } return read(); }
    if (walk && /^(again|repeat|repeat that|say that again|read that again|what did you say)$/.test(x)) { at = cur; return read(); }
    if (/^(go to |open |read )?(the )?next chapter$/.test(x)) return chapter(1); if (/^(go to |open |read )?(the )?(previous|last) chapter$|^(go )?back (a|one) chapter$/.test(x)) return chapter(-1);
    if (/^(skip|skip this|skip ahead|(go to |read )?(the )?next (part|section|heading|one)|move on)$/.test(x) || x === "next" && (moved || !A.hasMore())) { if (!J.length) fresh(); return jump(1); }
    if (/^((go to |read )?(the )?(previous|last) (part|section|heading|one)|(go )?back (a|one) (part|section|heading))$/.test(x) || x === "back" && moved || x === "previous") { if (!J.length) fresh(); return jump(-1); }
    if (/^((go|take me) back( to where i was)?|previous page|last page|return)$/.test(x)) { var b = trail.pop(); if (!b) return tell("There is nowhere to go back to yet. This is where we began."); return sayAt(travel(b, true)); }
    if (/^(walk( this page)? with my eyes closed|close my eyes|(with my )?eyes closed)$/.test(x)) return tell("I will hand you to the walk. Press F there to speak with me again.", function () { A.walk(here(), W !== window); });
    if (/^(what is|what's|is there anything|anything|tell me what is) new( here| on (this|the) (site|website))?$|^what (has )?changed( today| lately| on this site)?$|^when (was|did) (this|the) (site|website) (last )?(updated?|change|changed)$/.test(x)) { if (!NEWS.length) return tell("I cannot see the list of changes just now."); offer = NEWS.length > 3 ? function () { offer = null; return tell(NEWS.slice(3, 9).map(nice).join(" ")); } : null; return tell("The latest changes. " + NEWS.slice(0, 3).map(nice).join(" ") + (offer ? " Say more for earlier ones." : "")); }
    if (/^open it$/.test(x) && walk && link) return link.to ? press2(link) : press(link.el);
    if (A.guard(x)) return false;
    if ((m = x.match(/^(?:go to|take me to|bring me to|jump to|skip to|move to|find|open|show me|read me|read)(?: me)? (?:the )?(?:part|section|heading|bit|place)(?: that is)? (?:about|on|called|named|where he talks about) (.+)$/))) return goto(m[1], true) || tell("I could not find a part about that on this page. Ask me about it, and I will look in the books.");
    if ((m = x.match(/^(?:find|look for|search for) (.+?) (?:on|in) (?:this|the) (?:page|chapter)$/))) { var i = inWords(m[1]); if (i < 0) return tell("I do not find " + m[1] + " on this page."); at = i; return read(); }
    if ((m = x.match(/^(?:go to|take me to|bring me to|jump to|skip to|move to|open|show me|read me|read|go) (.+)$/))) { if (/^(it|that|this|there|on|ahead)\b/.test(m[1])) return false; return goto(m[1].replace(/^(home)$/, "home page")) || (m[1].split(" ").length < 7 ? tell("I could not find that place. Say, what is on this page, or say the name of a book, a chapter, or a page such as his story or my father’s library.") : false); }
    if ((m = x.match(/^(?:find|where is) (?:me )?(.+)$/)) && m[1].split(" ").length < 8 && (m = elsewhere(m[1]))) return sayAt(travel(m[0]).then(function () { if (m[2] && at < 1) { var k = onPage(m[2]); if (k >= 0) at = k; } }));
    return false;
  }
  function press2(j) { var a = document.createElement("a"); a.href = j.to; a.textContent = j.go || j.t; return press(a); }
  function nice(n) { return new Date(n.on + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" }) + ". " + stop(n.what); }
  return { hear: hearIt, travel: function (to) { return sayAt(travel(to)); }, visit: function (to) { return travel(to).then(function () { return where() + " " + J.slice(at, at + 4).map(function (j) { return j.t; }).join(" ").slice(0, 900); }); }, walking: function () { return walk; }, pause: function () { walk = false; asked = true; }, hint: function () { return !moved ? "" : asked ? "Say read on, and I will go back to the page. " : "Say go on, and I will read on. "; },
    /* leaves the visitor where they had got to */
    end: function (stay) { trip++; var f = frame, u = here(), e = J[cur] && J[cur].el; frame = null; W = window; walk = false; if (f) f.remove(); if (stay) return null; if (f) return u; return moved && e && e.isConnected ? e : null; } };
};
