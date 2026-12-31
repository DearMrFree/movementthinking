/* The library bar: sits above every book, lists every book, and links a chapter to the same movement in the others. */
(function () {
  var me = document.currentScript, slug = me.dataset.book, base = new URL("../", me.src).href;
  var MV = ["Soul", "Brain", "Heart", "Muscles", "Nerves"];
  var st = document.createElement("style");
  st.textContent = "@font-face{font-family:Marcellus;src:url(" + base + "assets/fonts/marcellus-latin-400-normal.woff2) format(\"woff2\");font-display:swap}.mtbar{background:#260b29;color:#fff4e4;font:400 16px/1.3 Marcellus,Palatino,serif;display:flex;align-items:center;gap:0 26px;flex-wrap:wrap;padding:4px max(3vw,14px);position:relative;z-index:40}.mtbar a,.mtbar summary{color:inherit;text-decoration:none;display:inline-flex;align-items:center;min-height:44px;cursor:pointer}.mtbar>a:first-child{font-size:20px}.mtbar a:hover,.mtbar summary:hover{text-decoration:underline;text-decoration-color:#e9b872;text-underline-offset:6px}.mtbar :focus-visible{outline:2px solid #ffd9a0!important;outline-offset:2px}.mtbar details{position:relative}.mtbar summary{list-style:none}.mtbar summary::-webkit-details-marker{display:none}.mtbar summary::after,.mtmore>summary::after{content:\"\"!important;width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg);margin:-3px 0 0 9px;display:inline-block}.mtbar .mtl{position:absolute;left:-16px;top:100%;background:#fff6ea;color:#260b29;box-shadow:0 24px 60px rgb(20 4 22/.42);padding:10px;width:min(400px,calc(100vw - 28px));max-height:76vh;overflow:auto}.mtbar .mtl a{display:grid;grid-template-columns:52px 1fr;gap:0 18px;align-items:center;padding:10px;font-size:20px}.mtbar .mtl a:hover,.mtbar .mtl a[aria-current]{background:#fbe6c8;text-decoration:none}.mtbar .mtl img{width:52px;height:78px;object-fit:cover;display:block;box-shadow:0 4px 12px rgb(38 11 41/.35)}.mtbar .mtl small{display:block;color:#6b5570;font:400 16px/1.35 \"EB Garamond\",Garamond,Georgia,serif;margin-top:3px}.mte{background:none;border:0;color:inherit;font:inherit;cursor:pointer;min-height:44px;min-width:44px;display:inline-flex;align-items:center;gap:9px;padding:0;margin-left:auto}.mts+.mte{margin-left:auto}.mtbar .mts:not([hidden])+.mte{margin-left:0}.mte svg{width:25px;height:25px}.mte:hover span{text-decoration:underline;text-decoration-color:#e9b872;text-underline-offset:6px}@media(max-width:760px){.mte span{display:none}.mte{order:1;justify-content:center;margin-left:auto!important}.mtbar details{order:2}.mtbar .mts{order:3}.mtbar{gap:0 14px!important}}.mtshorts{height:0}.mtshorts>*{position:absolute;left:-9999px}.mtshorts>:focus{left:12px;top:12px;z-index:99;background:#fff4e4;color:#260b29;padding:14px 20px;border:0;font:400 20px Marcellus,Palatino,serif;outline:3px solid #a4522f}.mvk{color:light-dark(#8a4708,#ffbe82)!important}.loop6 div.sg i{color:light-dark(#8a4708,#ffbe82)}.dip .dk,.dip .hinge b,.mvrow .lt,.vow .vk .lt{color:color-mix(in oklab,var(--mv) 52%,var(--ink))!important}nav.main a.on,.rail a.on,.mtmore>summary.on{color:color-mix(in srgb,var(--accent) 72%,var(--ink))!important}.mthear{margin-top:12px}.bench{grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))!important}.inst{min-width:0}.rung>*{min-width:0;overflow-wrap:anywhere}.rung:focus-visible{outline:3px solid var(--accent)}.mtchg{margin:0;padding:10px 20px;text-align:center;background:#ffd9a0;color:#260b29;font:400 17px/1.4 Marcellus,Palatino,serif}.mtchg a{color:inherit}.mtbar .mtl .mtw{display:none;padding:6px 10px}.mtbar .mts{margin-left:auto}@media(max-width:760px){.mtbar .mtw{display:none}.mtbar .mtl .mtw{display:flex}.mtbar .mtl .mtw{font-size:18px}.mtbar{justify-content:space-between}.mtbar .mtl{left:auto;right:0}.mtbar .mts{margin-left:0;flex-basis:100%;border-top:1px solid rgb(255 217 160/.28)}}@media print{.mtbar{display:none}}body>header.top{background:var(--bg);backdrop-filter:none}body>header.top .in{min-height:64px;padding-block:8px}body>header.top .brand small{display:block;margin:5px 0 0;letter-spacing:0;font-size:12px}.mtmore{position:relative}.mtmore>summary{list-style:none;cursor:pointer;font-size:14px;padding:8px 9px;border-radius:8px;color:var(--ink)}.mtmore>summary::-webkit-details-marker{display:none}.mtmore>summary.on{background:var(--accent-soft);color:var(--accent)}.mtmore>div{position:absolute;right:0;top:calc(100% + 10px);background:var(--paper);border:1px solid var(--line);padding:12px;width:460px;display:grid;grid-template-columns:1fr 1fr;box-shadow:0 24px 60px rgb(0 0 0/.18);z-index:30}.mtmore>div a{display:block;padding:9px 10px!important}.mtmore>div a:hover{text-decoration:underline;text-underline-offset:5px}nav.main.open{display:grid!important;grid-template-columns:1fr 1fr;max-height:calc(100vh - 70px);overflow:auto;align-items:stretch!important}nav.main.open details,nav.main.open .mm{display:contents!important}nav.main.open details.more>summary{display:none}nav.main.open a{min-height:44px;display:flex;align-items:center}@media(min-width:1000px){.strip5{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));overflow:visible}.strip5>*{width:auto!important;min-width:0!important}}.prose a,.prose cite,.prose li,.prose p{overflow-wrap:anywhere}@media(max-width:980px){.reader{grid-template-columns:minmax(0,1fr)!important}}nav.main.open details::details-content{display:contents;content-visibility:visible}.mvitem .mvk{display:block;margin-bottom:8px}@media(max-width:820px){.five>:last-child:nth-child(odd){grid-column:1/-1}}.toc a .t{min-width:0;flex:1}@media(max-width:600px){.toc a{gap:10px}.toc a .l{width:78px}}.ways:has(>:nth-child(6):last-child),.ways:has(>:nth-child(3):last-child){grid-template-columns:repeat(3,minmax(0,1fr))}.ways:has(>:nth-child(5):last-child){grid-template-columns:repeat(5,minmax(0,1fr))}@media(max-width:1000px){.ways:has(>:nth-child(5):last-child){grid-template-columns:minmax(0,1fr)}}@media(max-width:899px){.ways:has(>:nth-child(6):last-child){grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:700px){.ways.ways.ways:has(>:last-child){grid-template-columns:minmax(0,1fr)}}";
  document.head.appendChild(st);
  var bar = document.createElement("nav"); bar.className = "mtbar"; bar.setAttribute("aria-label", "Movement Thinking library");
  function link(href, text) { var a = document.createElement("a"); a.href = href; a.textContent = text; return a; }
  bar.appendChild(link(base, "Movement Thinking"));
  var living = "Begin a movement";
  try { var saved = JSON.parse(sessionStorage.getItem("mtsite:experience:v1") || localStorage.getItem("mtsite:experience:v1") || "null"); if(saved && saved.step>0 && saved.step<=4) living="Continue your movement"; } catch(e) {}
  bar.appendChild(link(base + "experience/", living));
  var dt = document.createElement("details"), sm = document.createElement("summary"), ls = document.createElement("div");
  sm.textContent = "Books"; ls.className = "mtl"; dt.append(sm, ls); bar.appendChild(dt);
  var same = link(base, ""); same.className = "mts"; same.hidden = true; same.style.display = "none"; bar.appendChild(same);
  [["library/", "My Father’s Library"], ["move/", "Make a move"], ["wall/", "The wall"], ["story/", "Story"], ["blind-first/", "Blind First"]].forEach(function (w) { var a = link(base + w[0], w[1]); a.className = "mtw"; bar.insertBefore(a, same); });
  /* every chapter can be heard with the eyes closed */
  var ey = document.createElement("button"); ey.type = "button"; ey.className = "mte"; ey.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.5c2.6 3.7 5.600 5.5 9 5.500s6.400-1.800 9-5.500M5.200 12.300 3.300 15M9.300 14.700l-.8 3.200M14.700 14.700l.8 3.200M18.800 12.300l1.900 2.700" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/></svg>' + "<span>Eyes closed</span>"; ey.setAttribute("aria-label", "Hear this page with your eyes closed");
  function closeEyes(o) { if (window.MTEyes) return MTEyes.open(o); var s = document.createElement("script"); s.src = base + "assets/eyes.js"; s.onload = function () { MTEyes.open(o); }; document.head.appendChild(s); }
  ey.addEventListener("click", function () { closeEyes(); }); bar.appendChild(ey);
  var fr = document.createElement("button"); fr.type = "button"; fr.className = "mte mtf"; fr.innerHTML = "<span>Talk</span>"; fr.setAttribute("aria-label", "Talk with Agent Free"); fr.addEventListener("click", function () { if (window.AgentFree) return AgentFree.open(); var s = document.createElement("script"); s.src = base + "assets/free.js"; s.onload = function () { AgentFree.open(); }; document.head.appendChild(s); }); bar.appendChild(fr);
  addEventListener("load", function () { var go = 0; try { go = sessionStorage.getItem("mtsite:eyes"); } catch (e) {} if (go) setTimeout(function () { closeEyes({ auto: true }); }, 900); });
  var sh = document.createElement("nav"), s1 = document.createElement("button"), s2 = document.createElement("a"); sh.className = "mtshorts"; sh.setAttribute("aria-label", "Shortcuts"); s1.type = "button"; s1.textContent = "Hear this page with your eyes closed"; s1.onclick = function () { closeEyes(); }; s2.href = "#"; s2.textContent = "Skip to the words";
  s2.onclick = function (e) { e.preventDefault(); var h = document.querySelector("#app h1") || document.getElementById("app"); h.setAttribute("tabindex", "-1"); h.style.outline = "none"; h.focus(); h.scrollIntoView({ block: "center" }); }; sh.append(s1, s2);
  var bl = document.createElement("script"); bl.src = base + "assets/blind.js"; document.head.appendChild(bl);
  me.after(sh, bar);
  document.addEventListener("click", function (e) { if (dt.open && !dt.contains(e.target)) dt.open = false; });
  dt.addEventListener("keydown", function (e) { if (e.key === "Escape") { dt.open = false; sm.focus(); } });
  fetch(base + "assets/books.json").then(function (r) { return r.json(); }).then(function (L) {
    var mine = null;
    L.forEach(function (b) {
      var a = link(base + "books/" + b.slug + "/", ""), s = document.createElement("small"), t = document.createElement("span"), p = document.createElement("img");
      p.alt = ""; p.loading = "lazy"; p.src = base + "books/" + b.slug + "/cover-shelf.jpg"; t.textContent = b.title; s.textContent = b.edition; t.appendChild(s); a.append(p, t);
      if (b.slug === slug) { a.setAttribute("aria-current", "page"); mine = b; }
      ls.appendChild(a);
    });
    [].forEach.call(bar.querySelectorAll(".mtw"), function (w) { ls.appendChild(w.cloneNode(true)); });
    /* a chapter that a reader's move has changed says so */
    var CH = [], note = document.createElement("p"); note.className = "mtchg"; note.hidden = true; bar.after(note);
    fetch(base + "assets/moves.json").then(function (r) { return r.json(); }).then(function (L) { CH = L; paint(); }).catch(function () {});
    function paint() {
      var id = location.hash.slice(1).replace(/-p\d+$/, ""), m = mine && mine.mv[id];
      same.style.display = m == null || L.length < 2 ? "none" : ""; same.hidden = m == null;
      var c = CH.filter(function (x) { return x.chapter === slug + "/" + id; }).pop(); note.hidden = !c; note.textContent = "";
      if (c) { note.append("A reader’s move changed this chapter. ", link(base + "wall/#" + c.id, c.name + " made it")); }
      if (m != null) { same.href = base + "#" + MV[m].toLowerCase(); same.textContent = "This chapter is " + MV[m] + ". See it in every book"; }
    }
    addEventListener("hashchange", paint); paint();
  }).catch(function () {});

  /* Each book's own menu, made calm: five ways in, and everything else under More. The book rebuilds its menu as the reader moves, so this follows it. */
  var KEEP = ["home", "prologue", "foreword", "ask", "join", "search"];
  document.addEventListener("DOMContentLoaded", function () {
    var nav = document.getElementById("nav"), app = document.getElementById("app"), btn = document.getElementById("menuBtn");
    if (!nav) return;
    function roomy() { return !btn || getComputedStyle(btn).display === "none"; }
    var eye = new MutationObserver(tidy);
    function tidy() {
      eye.disconnect();
      var A = [].slice.call(nav.querySelectorAll("a"));
      A.forEach(function (a) { if (a.hash === "#home") a.textContent = "Cover"; });
      if (roomy() && A.length && !nav.querySelector(".mtmore")) {
        var d = document.createElement("details"), s = document.createElement("summary"), box = document.createElement("div");
        d.className = "mtmore"; s.textContent = "More"; d.append(s, box);
        A.forEach(function (a) { if (KEEP.indexOf(a.hash.slice(1)) < 0) { box.appendChild(a); if (a.classList.contains("on")) s.className = "on"; } else nav.appendChild(a); });
        [].forEach.call(nav.querySelectorAll("details.more"), function (o) { o.remove(); });
        nav.appendChild(d);
      } else if (!roomy() && nav.querySelector(".mtmore")) { A.forEach(function (a) { nav.appendChild(a); }); nav.querySelector(".mtmore").remove(); }
      var own = nav.querySelector("details.more"); if (own) own.open = !roomy();
      eye.observe(nav, { childList: true });
    }
    function shut() { var d = nav.querySelector(".mtmore"); if (d) d.open = false; if (nav.classList.contains("open")) { nav.classList.remove("open"); btn && btn.setAttribute("aria-expanded", "false"); } }
    document.addEventListener("click", function (e) { var d = nav.querySelector(".mtmore"); if (d && d.open && !d.contains(e.target)) d.open = false; });
    addEventListener("hashchange", shut);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") shut(); });
    addEventListener("resize", tidy); if (btn) btn.addEventListener("click", tidy); tidy();
  });
})();
