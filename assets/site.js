/* Shared by every library page: light or dark, and Listen. */
(function () {
  var root = document.documentElement, KEY = "mtsite:theme";
  try { var t = localStorage.getItem(KEY); if (t) root.dataset.theme = t; } catch (e) {}
  addEventListener("DOMContentLoaded", function () {
    var th = document.getElementById("theme"), li = document.getElementById("listen"), S = window.speechSynthesis;
    function dark() { return root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches; }
    function label() { th.setAttribute("aria-label", dark() ? "Use light colors" : "Use dark colors"); }
    if (th) { label(); th.addEventListener("click", function () { root.dataset.theme = dark() ? "light" : "dark"; try { localStorage.setItem(KEY, root.dataset.theme); } catch (e) {} label(); }); }
    if (!li) return;
    if (!S || !window.SpeechSynthesisUtterance) { li.hidden = true; return; }
    var run = 0, on = false;
    function stop() { run++; on = false; S.cancel(); li.textContent = "Listen"; var c = document.querySelector(".saying"); if (c) c.classList.remove("saying"); }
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
