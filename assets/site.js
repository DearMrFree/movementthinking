/* Shared by every library page: light or dark, and Listen. */
(function () {
  var base = document.currentScript.src.replace(/site\.js.*$/, "");
  /* any page can be heard with the eyes closed; the player loads the first time it is asked for */
  window.closeEyes = function (o) { if (window.MTEyes) return MTEyes.open(o); var s = document.createElement("script"); s.src = base + "eyes.js"; s.onload = function () { MTEyes.open(o); }; document.head.appendChild(s); };
  window.talkFree = function () { if (window.AgentFree) return AgentFree.open(); var s = document.createElement("script"); s.src = base + "free.js"; s.onload = function () { AgentFree.open(); }; document.head.appendChild(s); };
  addEventListener("load", function () { var go = 0; try { go = sessionStorage.getItem("mtsite:eyes"); } catch (e) {} if (go) setTimeout(function () { window.startWalk ? startWalk(true) : closeEyes({ auto: true }); }, 500); });
  var root = document.documentElement, KEY = "mtsite:theme";
  try { var t = localStorage.getItem(KEY); if (t) root.dataset.theme = t; } catch (e) {}
  addEventListener("DOMContentLoaded", function () {
    /* Surface the continuation without exposing anyone's choices in shared navigation. */
    try {
      var journey = JSON.parse(sessionStorage.getItem("mtsite:experience:v1") || localStorage.getItem("mtsite:experience:v1") || "null");
      if (journey && journey.step > 0 && journey.step <= 4) {
        [].forEach.call(document.querySelectorAll('a[href="experience/"],a[href="../experience/"]'), function(a) {
          if(a.textContent === "Begin") a.textContent="Resume";
          else if(a.textContent === "Begin a movement") a.textContent="Continue your movement";
        });
      }
    } catch(e) {}
    var stopReading = null, th = document.getElementById("theme"), li = document.getElementById("listen"), S = window.speechSynthesis;
    function dark() { return root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches; }
    function label() { th.setAttribute("aria-label", dark() ? "Use light colors" : "Use dark colors"); }
    if (th) { label(); th.addEventListener("click", function () { root.dataset.theme = dark() ? "light" : "dark"; try { localStorage.setItem(KEY, root.dataset.theme); } catch (e) {} label(); }); }
    [].forEach.call(document.querySelectorAll("#free,#free1,.talkfree"), function (b) { b.addEventListener("click", function () { if (stopReading) stopReading(); talkFree(); }); });
    var ey = document.getElementById("eyes"); [ey, document.getElementById("eyes1")].forEach(function (b) { if (b) b.addEventListener("click", hear); });
    function hear() { if (stopReading) stopReading(); window.startWalk ? startWalk() : closeEyes(); }
    if (!li) return;
    if (!S || !window.SpeechSynthesisUtterance) { li.hidden = true; return; }
    var run = 0, on = false;
    function stop() { run++; on = false; S.cancel(); li.textContent = "Listen"; var c = document.querySelector(".saying"); if (c) c.classList.remove("saying"); }
    stopReading = stop;
    function say() {
      var me = ++run; on = true; li.textContent = "Stop";
      var L = [].slice.call(document.querySelectorAll("h1,h2,h3,h4,header p,main p,main li,.test,.steps")).filter(function (n) {
        return n.offsetParent && !n.closest("nav,form,.go,.act,.resume,[aria-hidden=true]") && n.innerText.trim() && !n.querySelector("p,li,h3,h4");
      });
      var i = Math.max(0, L.findIndex(function (n) { return n.getBoundingClientRect().bottom > 0; }));
      (function next() {
        if (me !== run) return; if (i >= L.length) return stop();
        var n = L[i++], u = new SpeechSynthesisUtterance(n.innerText.replace(/\s*\n\s*/g, ". ")), c = document.querySelector(".saying");
        if (c) c.classList.remove("saying"); n.classList.add("saying");
        var r = n.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 40) n.scrollIntoView({ block: "center" });
        u.lang = "en-US"; u.rate = .95; u.onend = next; u.onerror = function (e) { if (me === run) { e.error === "not-allowed" ? stop() : next(); } }; S.speak(u);
      })();
    }
    li.addEventListener("click", function () { on ? stop() : say(); });
    addEventListener("pagehide", function () { S.cancel(); });
  });
})();
