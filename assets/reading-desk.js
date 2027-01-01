/* The desk reads the same numbered passages as the published editions and catalogue search. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const desk = $("desk"), leaf = desk.querySelector(".desk-leaf");
  const controls = desk.querySelector(".desk-controls"), selector = $("desk-chapter");
  const bookLinks = Array.from($("desk-books").querySelectorAll("a"));
  const editions = new Map(JSON.parse($("local-editions").textContent).map(b => [b.slug, b]));
  const first = JSON.parse($("readings").textContent)[0];
  const msg = $("desk-message"), retry = $("desk-retry"), para = $("desk-text");
  function read(key) {
    try { return JSON.parse(localStorage.getItem("mtlib:desk:" + key)); }
    catch { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem("mtlib:desk:" + key, JSON.stringify(value)); return true; }
    catch { return false; }
  }

  for (const name of ["face", "size", "spacing"]) {
    const control = $("desk-" + name), saved = read(name);
    if (Array.from(control.options).some(o => o.value === saved)) control.value = saved;
    leaf.dataset[name] = control.value;
    control.onchange = () => {
      leaf.dataset[name] = control.value;
      if (!write(name, control.value)) msg.textContent = "This preference lasts for this visit.";
    };
  }
  $("desk-settings").hidden = false;

  let book, sections = [], section = 0, paragraph = 0, request = 0, wanted, pendingTarget;
  const places = new Map();
  function show(focus, save) {
    const [id, label, rows] = sections[section], [n, words] = rows[paragraph];
    const source = "../books/" + book.slug + "/";
    selector.value = String(section);
    $("desk-book-title").textContent = book.title;
    $("desk-section").textContent = label;
    $("desk-position").textContent = "Paragraph " + n + (n === paragraph + 1 ? " of " + rows.length : " · passage " + (paragraph + 1) + " of " + rows.length);
    para.textContent = words.replace(/ +([.,!?])/g, "$1");
    $("desk-source").href = window.libraryPassageUrl({slug:book.slug, id, n});
    $("desk-atlas").href = "../atlas/?" + new URLSearchParams({book:book.slug, section:id, p:String(n)}) + "#reader";
    $("desk-invite").href = "open/?" + new URLSearchParams({book:book.slug, section:id, p:String(n)});
    $("desk-braille").href = source + book.slug + ".brf";
    $("desk-prev").disabled = section === 0 && paragraph === 0;
    $("desk-next").disabled = section === sections.length - 1 && paragraph === rows.length - 1;
    for (const a of bookLinks) {
      if (a.dataset.slug === book.slug) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    }
    if (save) {
      const place = {id, n};
      places.set(book.slug, place);
      if (!write("place:" + book.slug, place) || !write("last", book.slug))
        msg.textContent = "Your place lasts for this visit. Browser storage is unavailable.";
    }
    if (focus && document.activeElement === para) {
      $("desk-spoken").textContent = $("desk-position").textContent + ". " + para.textContent;
    } else if (focus) para.focus();
  }

  async function openBook(slug, focus, target) {
    wanted = slug;
    pendingTarget = target;
    const current = ++request, nextBook = editions.get(slug);
    leaf.setAttribute("aria-busy", "true");
    controls.hidden = true;
    $("desk-chapters").hidden = true;
    retry.hidden = true;
    msg.textContent = "Opening " + nextBook.title + "…";
    try {
      const raw = await window.librarySections(slug);
      if (current !== request) return;
      const readable = raw.filter(([id,,rows]) => rows.length && !nextBook.withheld.includes(id));
      if (!readable.length) throw new Error("Empty edition");
      const place = target || places.get(slug) || read("place:" + slug) || (slug === first.slug ? first : null);
      let start = readable.findIndex(([id]) => id === place?.id);
      if (start < 0) start = Math.max(0, readable.findIndex(([id]) => id === nextBook.start));
      book = nextBook;
      sections = readable;
      section = start;
      paragraph = Math.max(0, sections[start][2].findIndex(([n]) => n === place?.n));
      selector.replaceChildren(...sections.map(([,label], i) => new Option(label, String(i))));
      controls.hidden = false;
      $("desk-chapters").hidden = false;
      msg.textContent = "";
      show(focus, focus || Boolean(target));
    } catch {
      if (current !== request) return;
      msg.textContent = "The desk could not load " + nextBook.title + ". Try again or open the edition below.";
      const a = document.createElement("a");
      a.href = bookLinks.find(link => link.dataset.slug === slug).href;
      a.textContent = "Open " + nextBook.title;
      msg.append(" ", a);
      retry.hidden = false;
      controls.hidden = !book;
      $("desk-chapters").hidden = !book;
    } finally {
      if (current === request) leaf.removeAttribute("aria-busy");
    }
  }
  for (const a of bookLinks) {
    a.onclick = e => {
      if (e.metaKey || e.shiftKey || e.ctrlKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      openBook(a.dataset.slug, true);
    };
  }
  retry.onclick = () => openBook(wanted, true, pendingTarget);
  selector.onchange = () => {
    section = Number(selector.value);
    paragraph = 0;
    show(false, true);
    $("desk-spoken").textContent = sections[section][1] + ". " + $("desk-position").textContent + ".";
  };
  function turn(direction) {
    if (!book || $("desk-" + (direction > 0 ? "next" : "prev")).disabled) return;
    paragraph += direction;
    if (paragraph === sections[section][2].length) { section++; paragraph = 0; }
    if (paragraph < 0) { section--; paragraph = sections[section][2].length - 1; }
    show(true, true);
  }
  $("desk-prev").onclick = () => turn(-1);
  $("desk-next").onclick = () => turn(1);
  para.onkeydown = e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !["ArrowRight", "ArrowLeft"].includes(e.key)) return;
    e.preventDefault();
    turn(e.key === "ArrowRight" ? 1 : -1);
  };
  $("desk-hear").onclick = () => {
    if ($("listen")?.textContent === "Stop") $("listen").click();
    window.closeEyes({steps: [
      {t: book.title + ". " + sections[section][1] + ". Paragraph " + sections[section][2][paragraph][0] + ".", s: "head"},
      {t: para.textContent, s: "page", to: $("desk-source").href, go: "Open this paragraph in the book"}
    ]});
  };
  function begin() {
    if (request) return;
    const query = new URLSearchParams(location.search);
    if (editions.has(query.get("read"))) {
      const target = query.has("section") ? {id:query.get("section"), n:Number(query.get("p"))} : null;
      openBook(query.get("read"), false, target);
      return;
    }
    const last = read("last");
    openBook(editions.has(last) ? last : first.slug, false);
  }
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); begin(); }
    });
    observer.observe(desk);
  } else begin();
})();
