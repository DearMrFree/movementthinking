/* The library bar: sits above every book, lists every book, and links a chapter to the same movement in the others. */
(function () {
  var me = document.currentScript, slug = me.dataset.book, base = new URL("../", me.src).href;
  var MV = ["Soul", "Brain", "Heart", "Muscles", "Nerves"];
  var st = document.createElement("style");
  st.textContent = ".mtbar{background:#260b29;color:#fff;font:500 14px/1.3 Inter,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;display:flex;align-items:center;gap:4px 18px;flex-wrap:wrap;padding:0 max(3vw,14px);position:relative;z-index:40}" +
    ".mtbar a,.mtbar summary{color:#fff;text-decoration:none;display:inline-flex;align-items:center;min-height:44px;cursor:pointer}.mtbar a:hover,.mtbar summary:hover{text-decoration:underline;text-underline-offset:3px}" +
    ".mtbar :focus-visible{outline:2px solid #fff!important;outline-offset:-2px}.mtbar details{position:relative}.mtbar summary{list-style:none}.mtbar summary::-webkit-details-marker{display:none}.mtbar summary::after{content:'';width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg);margin:-3px 0 0 8px}" +
    ".mtbar .mtl{position:absolute;left:-12px;top:100%;background:#fff;box-shadow:0 12px 32px rgb(10 14 40/.28);border-radius:8px;padding:6px;width:min(320px,86vw);max-height:70vh;overflow:auto}" +
    ".mtbar .mtl a{display:block;color:#240d27;padding:10px 12px;border-radius:6px}.mtbar .mtl a:hover{background:#f3e9f4;text-decoration:none}.mtbar .mtl a[aria-current]{background:#f3e9f4}.mtbar .mtl small{display:block;color:#6b5570;font-weight:400}.mtbar .mts{margin-left:auto}@media(max-width:620px){.mtbar .mts{margin-left:0;flex-basis:100%;border-top:1px solid rgb(255 255 255/.22)}}@media print{.mtbar{display:none}}";
  document.head.appendChild(st);
  var bar = document.createElement("nav"); bar.className = "mtbar"; bar.setAttribute("aria-label", "Movement Thinking library");
  function link(href, text) { var a = document.createElement("a"); a.href = href; a.textContent = text; return a; }
  bar.appendChild(link(base, "Movement Thinking"));
  var dt = document.createElement("details"), sm = document.createElement("summary"), ls = document.createElement("div");
  sm.textContent = "Books"; ls.className = "mtl"; dt.append(sm, ls); bar.appendChild(dt);
  var same = link(base, ""); same.className = "mts"; same.hidden = true; same.style.display = "none"; bar.appendChild(same);
  me.after(bar);
  document.addEventListener("click", function (e) { if (dt.open && !dt.contains(e.target)) dt.open = false; });
  dt.addEventListener("keydown", function (e) { if (e.key === "Escape") { dt.open = false; sm.focus(); } });
  fetch(base + "assets/books.json").then(function (r) { return r.json(); }).then(function (L) {
    var mine = null;
    L.forEach(function (b) {
      var a = link(base + "books/" + b.slug + "/", b.title), s = document.createElement("small");
      s.textContent = b.edition; a.appendChild(s);
      if (b.slug === slug) { a.setAttribute("aria-current", "page"); mine = b; }
      ls.appendChild(a);
    });
    function paint() {
      var id = location.hash.slice(1).replace(/-p\d+$/, ""), m = mine && mine.mv[id];
      same.style.display = m == null || L.length < 2 ? "none" : ""; same.hidden = m == null;
      if (m != null) { same.href = base + "#" + MV[m].toLowerCase(); same.textContent = "This chapter is " + MV[m] + ". See it in every book"; }
    }
    addEventListener("hashchange", paint); paint();
  }).catch(function () {});
})();
