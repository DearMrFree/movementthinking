/* Some of the bricks open. The page never says so. */
window.layBricks = function (W, calm) {
  var $ = function (q) { return document.getElementById(q); }, data = JSON.parse($("brickdata").textContent), box = $("bricks"), door = $("door"), KEY = "mtsite:bricks";
  var RH = .0232, C0 = .2885, found = [], over = -1, tab = 0, now = null, els = [];
  try { found = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) {}
  if (!W) box.classList.add("plain");
  function has(b) { return found.indexOf(b.id) >= 0; }
  function lay() {
    var w = box.clientWidth, h = box.clientHeight, small = w / h < 1.32, hw = small ? .043 : .052, a = [];
    data.forEach(function (b, i) {
      var pos = small ? b.narrow : b.wide, qx = pos[0], qy = C0 + (pos[1] + 1) * RH, px = Math.sin(qx * .62) / .62, py = qy / (1 + .17 * px * px), e = els[i];
      a.push(qx, qy, hw, i === over ? 2 : has(b) ? 1 : 0);
      e.style.left = w / 2 + px * h + "px"; e.style.top = h / 2 - py * h + "px"; e.style.width = hw * 2 * h + "px"; e.style.height = RH * 2 * h + "px";
      e.classList.toggle("found", has(b)); e.setAttribute("aria-label", "Brick " + (i + 1) + " of " + data.length + (has(b) ? ", " + b.name : ", not opened yet")); e.tabIndex = i === tab ? 0 : -1;
    });
    while (a.length < 68) a.push(9, 9, 0, 0);
    if (W) W.bricks(a);
  }
  function link(t, u) { var a = document.createElement("a"); a.href = u; a.textContent = t; return a; }
  function open(b) {
    now = b; $("doorname").textContent = b.name; $("doorline").textContent = b.line;
    var into = $("doorin"), go = $("doorgo"); into.textContent = ""; go.hidden = !b.to; if (b.to) { go.href = b.to; go.textContent = b.go; }
    if (b.list) {
      var ul = document.createElement("ul"), rows = {};
      b.list.forEach(function (r) {
        var li = rows[r[0]]; if (!li) { li = rows[r[0]] = document.createElement("li"); if (r[2]) { var s = document.createElement("span"); s.textContent = r[0]; li.appendChild(s); } ul.appendChild(li); }
        var a = link(r[2] || r[0], r[1]); if (r[2]) a.setAttribute("aria-label", r[0] + ", " + r[2]); li.appendChild(a);
      });
      if (!b.list[0][2] && b.list.length > 6) ul.className = "two";
      into.appendChild(ul);
    }
    if (!has(b)) { found.push(b.id); try { localStorage.setItem(KEY, JSON.stringify(found)); } catch (e) {} }
    var n = data.filter(has).length, t = $("tally"); t.textContent = "";
    if (n < data.length) t.textContent = n === 1 ? "You found one. It will stay lit for you." : "You have found " + n + " of " + data.length + ".";
    else t.append("You have found all " + data.length + ". The next brick is yours to lay. ", link("Make a move", "move/"));
    door.classList.toggle("broad", !!into.querySelector(".two")); lay(); $("doorlink").textContent = "Copy this brick’s link";
    if (!door.open) { if (door.showModal) door.showModal(); else door.setAttribute("open", ""); } door.scrollTop = 0; $("doorname").focus();
  }
  function shut() { if (door.close) door.close(); else door.removeAttribute("open"); }
  data.forEach(function (b, i) {
    var e = document.createElement("button"), s = document.createElement("span"); e.type = "button"; e.className = "bk"; s.textContent = b.name; s.setAttribute("aria-hidden", "true"); e.appendChild(s);
    function hot(v) { return function () { over = v; lay(); }; }
    e.addEventListener("pointerenter", hot(i)); e.addEventListener("pointerleave", hot(-1)); e.addEventListener("focus", hot(i)); e.addEventListener("blur", hot(-1));
    e.addEventListener("focus", function () { if (W && e.matches(":focus-visible")) { var r = e.getBoundingClientRect(); W.light(r.left + r.width / 2, r.top + r.height / 2); } });
    e.addEventListener("click", function () { open(b); }); box.appendChild(e); els.push(e);
  });
  box.addEventListener("keydown", function (e) { var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); tab = (els.indexOf(document.activeElement) + d + els.length) % els.length; lay(); els[tab].focus(); });
  $("doorshut").addEventListener("click", shut);
  door.addEventListener("click", function (e) { if (e.target === door) shut(); });
  door.addEventListener("close", function () { if (/^#brick-/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search); if (now) els[data.indexOf(now)].focus({ preventScroll: true }); });
  $("doorlink").addEventListener("click", function () {
    var t = this, u = location.origin + location.pathname + "#brick-" + now.id, p = navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject();
    p.then(function () { t.textContent = "Link copied"; }, function () { t.textContent = u; });
  });
  function fromHash() { var m = location.hash.match(/^#brick-([\w-]+)$/), b = m && data.filter(function (x) { return x.id === m[1]; })[0]; if (b) open(b); }
  addEventListener("resize", lay); lay(); fromHash(); addEventListener("hashchange", fromHash);
};
