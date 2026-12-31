/* My Father’s Library. Reading and searching use the editions already on this site. */
(() => {
  "use strict";
  const $ = (q, root = document) => root.querySelector(q);
  const all = (q, root = document) => Array.from(root.querySelectorAll(q));
  const data = id => JSON.parse($(id).textContent);
  const books = data("#shelfdata"), path = data("#readings");
  const local = new Map(data("#local-editions").map(b => [b.slug, b]));
  const shelf = $("#volumes"), cards = all("li", shelf), details = $("#volume");
  const get = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };
  function put(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  }
  const memoryOnly = "Storage is unavailable. Changes last until you leave this page.";
  // Jump straight to the distinctive interactive feature in each edition.
  const inside = new Map([
    ["the-living-canon",["Explore the Reel","reel"]],
    ["the-book-of-being",["Try the Wheel","wheel"]],
    ["your-name-is-freedom",["Write your own book","mybook"]]
  ]);
  const saved = new Set(get("mtlib:saved", []));
  const clips = new Map(get("mtlib:clips", []));
  const notes = get("mtlib:notes", {});
  const drafts = {...notes};
  const pageUrl = window.libraryPassageUrl;
  const deskUrl = p => "?" + new URLSearchParams({read:p.slug, section:p.id, p:String(p.n)}) + "#desk";
  const ref = p => p.slug + "/" + p.id + "-p" + p.n;
  const source = p => local.get(p.slug).title + " · " + p.label + " · Paragraph " + p.n;
  const clean = s => s.replace(/ +([.,!?])/g, "$1");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const make = (tag, label, style) => {
    const el = document.createElement(tag);
    if (label) el.textContent = label;
    if (style) el.className = style;
    return el;
  };
  function link(label, href, style = "under") {
    const a = make("a", label, style);
    a.href = href;
    return a;
  }
  function button(label, fn, style = "under") {
    const b = make("button", label, style);
    b.type = "button";
    b.onclick = fn;
    return b;
  }
  function jump(id, focus) {
    $(id).scrollIntoView();
    $(focus || id).focus({preventScroll:true});
  }
  function hear(steps) {
    if ($("#listen").textContent === "Stop") $("#listen").click();
    window.closeEyes({steps});
  }
  function spokenPassage(p) {
    return [
      {t:source(p), s:"head"},
      {t:clean(p.text), s:"page", to:new URL(pageUrl(p), location.href).href, go:"Open the passage in the book"},
      ...(p.question ? [{t:p.question, s:"still"}] : [])
    ];
  }

  // Keep the shared listening, contrast and voice tools, with a local table of contents.
  $(".site .name").insertAdjacentHTML("afterbegin", '<svg aria-hidden="true"><use href="#folio"/></svg>');
  $(".site .links").replaceChildren(...[
    ["Begin","../experience/"], ["The shelf","#list"], ["Reading desk","#desk"], ["Journey","#journey"], ["Ask the Library","#ask"]
  ].map(([t,h]) => link(t,h,"")));
  window.eyesIntro = "There are twelve books here. The thirteenth place is yours. You can explore the shelf, read one paragraph at a time at the reading desk, follow five passages, or ask a question across three books.";
  const inRoom = new URLSearchParams(location.search).has("room") ||
    books.some(b => "#" + b.slug === location.hash) || location.hash === "#yours";
  if (inRoom) {
    $("#welcome").hidden = true;
    $("#room").hidden = false;
    document.body.classList.add("room-mode");
    window.eyesIntro = "You are standing in a round stone room. Books stand on a ledge all the way around you. As each one is named, it sounds from where it stands.";
    const roomScript = document.createElement("script");
    roomScript.type = "module";
    roomScript.src = $("script", $("#scene").content).src;
    function fallback() {
      document.body.classList.remove("room-mode");
      $("#room").hidden = true;
      $("#welcome").hidden = false;
      $("#welcome .secondary").replaceWith(make("span","3D is unavailable. Choose a book on the shelf."));
      $("#return-room").hidden = true;
      window.eyesIntro = "The room is available as a shelf of books on this page.";
      const index = books.findIndex(b => "#" + b.slug === location.hash);
      if (index >= 0) inspect(index);
      else if (location.hash === "#yours") editMine();
      else jump("#list","#words");
    }
    roomScript.onload = () => { if (!window.__lib) fallback(); };
    roomScript.onerror = fallback;
    $("#hall").addEventListener("webglcontextlost", fallback, {once:true});
    document.head.append(roomScript);
  }

  // The shelf can be swiped, paged, tabbed through, or opened out into a full grid.
  let filter = "all";
  const expand = $("#expand");
  function limits() {
    const max = shelf.scrollWidth - shelf.clientWidth;
    $("#earlier").disabled = shelf.scrollLeft < 2;
    $("#later").disabled = shelf.scrollLeft >= max - 2;
    const fit = cards.filter(c => !c.hidden).length <= Number(getComputedStyle(shelf).getPropertyValue("--size"));
    expand.hidden = fit;
    $(".shelf-arrows").hidden = fit || shelf.classList.contains("expanded");
  }
  function filterCards(next) {
    filter = next;
    all("[data-filter]").forEach(b => b.setAttribute("aria-pressed", b.dataset.filter === next));
    let count = 0;
    for (const card of cards) {
      const {kind,book} = card.dataset;
      card.hidden = !(next === "all" || kind === next || (next === "saved" && saved.has(book)));
      if (!card.hidden) count++;
    }
    shelf.hidden = !count;
    shelf.scrollLeft = 0;
    $("#kept").hidden = next !== "saved";
    if (next === "saved") showSaved();
    $("#shelf-state").textContent = count + (count === 1 ? " book" : " books") + " on this shelf.";
    limits();
  }
  all("[data-filter]").forEach(b => b.onclick = () => filterCards(b.dataset.filter));
  function page(delta) {
    const shown = cards.filter(c => !c.hidden);
    if (shown.length < 2) return;
    shelf.scrollBy({left:delta * (shown[1].offsetLeft - shown[0].offsetLeft) *
      Number(getComputedStyle(shelf).getPropertyValue("--size")), behavior:reduce.matches ? "instant" : "smooth"});
  }
  $("#earlier").onclick = () => page(-1);
  $("#later").onclick = () => page(1);
  shelf.addEventListener("scroll", limits, {passive:true});
  window.addEventListener("resize", limits);
  expand.onclick = () => {
    const open = shelf.classList.toggle("expanded");
    expand.setAttribute("aria-expanded", open);
    expand.textContent = open ? "Collapse shelf" : "Show all books";
    limits();
    if (!open) jump("#list","#words");
  };
  // A hidden lazy image has no layout box. Observe its visible binding instead.
  function jacket(img) {
    img.loading = "eager";
    img.onload = () => { img.hidden = false; };
    img.onerror = () => { img.hidden = true; };
    img.src = img.dataset.src;
  }
  const covers = window.IntersectionObserver && new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      covers.unobserve(entry.target);
      jacket($(".jacket",entry.target));
    }
  }, {rootMargin:"180px"});
  for (const img of all(".jacket")) {
    if (covers) covers.observe(img.closest(".binding"));
    else jacket(img);
  }
  // The full catalogue copy already speaks the author and edition together.
  for (const credit of all(".credit-line")) credit.setAttribute("aria-hidden","true");
  cards.forEach((card,i) => {
    all(".inspect",card).forEach(a => {
      a.setAttribute("aria-haspopup","dialog");
      a.onclick = ev => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        inspect(i);
      };
    });
  });
  function resume(meta) {
    let last = -1, percent;
    meta.order.forEach(([id],i) => {
      const n = Number(get(meta.key + id,0));
      if (n > .02) { last = i; percent = n; }
    });
    return last < 0 ? null : meta.order[Math.min(last + (percent > .9 ? 1 : 0),meta.order.length - 1)];
  }
  function inspect(i) {
    const b = books[i], meta = local.get(b.slug);
    const actions = $("#read-book"), tools = $("#tools-book"), formats = $("#editions");
    $("#jacket").dataset.kind = b.kind;
    $("#jacket").replaceChildren($(".binding",cards[i]).cloneNode(true));
    $("#jacket").setAttribute("aria-hidden","true");
    const cover = $("#jacket .jacket");
    if (cover) jacket(cover);
    $("#edition").textContent = b.vol ? "Volume " + b.vol + " · " + b.status : b.status || "The first book";
    $("#book-title").textContent = b.title;
    $("#subtitle").textContent = b.subtitle || "";
    $("#author").textContent = b.by;
    $("#about").textContent = b.about;
    $("#book-message").textContent = "";
    actions.replaceChildren();
    formats.replaceChildren();
    if (meta) {
      const at = resume(meta);
      actions.append(link(at ? "Continue at " + at[1] : "Start reading",b.read + "#" + (at ? at[0] : meta.start),"primary"));
      actions.append(button("Ask this book",() => {
        details.close();
        $("#scope").value = b.slug;
        q.value = "";
        cancelSearch();
        jump("#ask","#q");
      }));
      actions.append(link("Take to the reading desk","?read=" + encodeURIComponent(b.slug) + "#desk"));
      const feature = inside.get(b.slug);
      if (feature) actions.append(link(feature[0],b.read + "#" + feature[1]));
      formats.append(make("p",meta.note));
      for (const [type,name] of [["EPUB",meta.epub],["PDF",meta.pdf],["Braille (BRF)",b.slug + ".brf"]]) {
        const a = link(type,b.read+name);
        if (name.endsWith(".brf")) a.download = "";
        formats.append(a);
      }
      formats.append(link("Book overview",b.read));
    } else {
      actions.append(link(b.readText || "Visit the Press",b.read || b.press,"primary"));
      if (b.sample) actions.append(link("Read the introduction",b.sample));
      if (b.vol) formats.append(link("See all eight volumes at the Press","https://stanfordpress.org/series/naturalistic-jurisprudence"));
    }
    const savedLabel = () => saved.has(b.slug) ? "Remove from saved" : "Save book";
    const save = button(savedLabel(),() => {
      if (saved.has(b.slug)) saved.delete(b.slug); else saved.add(b.slug);
      save.textContent = savedLabel();
      const ok = put("mtlib:saved",[...saved]);
      $("#book-message").textContent = ok ? (saved.has(b.slug) ? "Book saved in this browser." : "Book removed.") : memoryOnly;
      if (filter === "saved") filterCards(filter);
    });
    tools.replaceChildren(save,button("Hear about it",() => {
      details.close();
      hear([{t:[b.title,b.subtitle,b.by,b.status,b.look,b.about].filter(Boolean).join(". "),s:"shelf",i}]);
    }));
    if (!document.documentElement.classList.contains("plain")) {
      if (window.__lib) tools.append(button("Hold in 3D",() => {
        details.close();
        $("#room").scrollIntoView();
        window.__lib.take(i);
      }));
      else tools.append(link("Hold in 3D","?room#" + b.slug));
    }
    details.showModal();
    details.scrollTop = 0;
  }
  $("#shut").onclick = () => details.close();
  details.onclick = ev => {
    if (ev.target === details) {
      const r = details.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) details.close();
    }
  };
  details.addEventListener("close", () => {
    if (filter === "saved" && !document.activeElement.closest("#list") && document.activeElement === document.body)
      $('[data-filter="saved"]').focus({preventScroll:true});
  });

  // A clipping includes its exact source address. The notebook never leaves this browser.
  function clipLabel(p) { return clips.has(ref(p)) ? "Remove passage" : "Save passage"; }
  function toggleClip(p, target) {
    const key = ref(p);
    if (clips.has(key)) clips.delete(key); else clips.set(key,p);
    const ok = put("mtlib:clips",[...clips]);
    for (const b of all("[data-clip]")) if (b.dataset.clip === key) b.textContent = clipLabel(p);
    target.textContent = !ok ? memoryOnly : clips.has(key) ? "Passage saved in this browser." : "Passage removed.";
    if (filter === "saved") showSaved();
  }
  function hit(p, archive) {
    const row = make("article",null,"hit");
    const tools = make("div",null,"actions");
    const status = make("div",null,"feedback");
    status.setAttribute("role","status");
    row.append(link(source(p),pageUrl(p),""),make("p",clean(p.text)));
    const save = button(clipLabel(p),() => {
      toggleClip(p,status);
      if (archive) {
        $("#save-help").focus({preventScroll:true});
        $("#shelf-state").textContent = status.textContent;
      }
    });
    save.dataset.clip = ref(p);
    tools.append(link("Read at the desk",deskUrl(p)),button("Listen",() => hear(spokenPassage(p))));
    if (!archive || clips.has(ref(p))) tools.append(save);
    if (archive && notes[ref(p)]) {
      row.append(make("p","My note — " + notes[ref(p)]));
      tools.append(button("Edit note",() => {
        showStep(path.findIndex(x => ref(x) === ref(p)));
        setJournal(true);
        jump("#journal","#note");
      }));
    }
    row.append(tools,status);
    return row;
  }
  function collected() {
    const rows = new Map(clips);
    for (const p of path) if (notes[ref(p)]) rows.set(ref(p),p);
    return [...rows.values()].filter(p => local.has(p.slug));
  }
  function showSaved() {
    const rows = collected();
    $("#save-help").tabIndex = -1;
    $("#save-help").textContent = rows.length || saved.size ? "Your books, passages and notes stay in this browser." :
      "Open a book to save it, or keep a passage from the journey or a search.";
    $("#saved-lines").replaceChildren(...rows.map(p => hit(p,true)));
    $("#export").hidden = !rows.length;
  }
  $("#export").onclick = () => {
    const text = collected().map(p => [source(p),new URL(pageUrl(p),location.href).href,clean(p.text),
      notes[ref(p)] ? "My note — " + notes[ref(p)] : ""].join("\n")).join("\n\n");
    const url = URL.createObjectURL(new Blob(["My Father’s Library\n\n",text],{type:"text/plain;charset=utf-8"}));
    const a = link("Download",url);
    a.download = "My-reading-notes.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url),30000);
  };

  // Five movements, one quotation and one question at a time.
  let step = 0;
  const message = $("#path-message");
  const stops = path.map((p,i) => {
    const b = button(p.movement,() => showStep(i),"");
    b.prepend(make("span","0" + (i+1)));
    b.setAttribute("aria-controls","reading");
    return b;
  });
  $("#stops").append(...stops);
  function setJournal(open) {
    $("#journal").hidden = !open;
    $("#write").setAttribute("aria-expanded",open);
    $("#write").textContent = open ? "Close note" : notes[ref(path[step])] ? "Read my note" : "Write a note";
  }
  function showStep(i) {
    step = i;
    const p = path[i];
    stops.forEach((b,n) => b.setAttribute("aria-pressed",n === i));
    $("#passage-name").textContent = p.title;
    $("#movement").textContent = (i+1) + " of " + path.length + " · " + p.movement;
    $("#passage").textContent = p.text;
    $("#citation").textContent = source(p) + " · " + local.get(p.slug).edition;
    $("#citation").href = pageUrl(p);
    $("#desk-stop").href = deskUrl(p);
    $("#prompt").textContent = p.question;
    $("#save-stop").dataset.clip = ref(p);
    $("#save-stop").textContent = clipLabel(p);
    $("#forward").textContent = i === path.length-1 ? "Your book" : "Next passage";
    $("#note").value = drafts[ref(p)] || "";
    $("#remove-note").hidden = !notes[ref(p)];
    setJournal(false);
    message.textContent = "";
    $("#passage-name").setAttribute("aria-live","polite");
  }
  $("#forward").onclick = () => {
    if (step === path.length-1) return jump("#thirteenth","#place");
    showStep(step+1);
    jump("#reading","#passage-name");
  };
  $("#write").onclick = () => {
    setJournal($("#journal").hidden);
    if (!$("#journal").hidden) $("#note").focus();
  };
  $("#note").oninput = e => { drafts[ref(path[step])] = e.target.value; };
  function updateNote(text) {
    const key = ref(path[step]);
    if (text) notes[key] = text;
    else delete notes[key];
    drafts[key] = text;
    $("#note").value = text;
    $("#remove-note").hidden = !text;
    setJournal(false);
    $("#write").focus();
    message.textContent = !put("mtlib:notes",notes) ? memoryOnly : text ? "Note saved with this passage under Saved." : "Note deleted.";
    if (filter === "saved") showSaved();
  }
  $("#keep-note").onclick = () => {
    const v = $("#note").value.trim();
    if (!v) { message.textContent = "Write a note before saving it."; $("#note").focus(); }
    else updateNote(v);
  };
  $("#remove-note").onclick = () => updateNote("");
  $("#save-stop").onclick = () => toggleClip(path[step],message);
  $("#hear-stop").onclick = () => hear(spokenPassage(path[step]));
  $("#hear-all").onclick = () => hear(path.flatMap((p,i) => [
    {t:(i+1) + ". " + p.movement + ". " + p.title + ".", s:p.movement.toLowerCase()},
    ...spokenPassage(p)
  ]).concat({t:"Now it’s your turn. Which book first moved you?",s:"still",go:"Place your book",
    act:() => { window.MTEyes.close(); editMine(); }}));
  $("#copy-stop").onclick = async () => {
    const href = new URL(pageUrl(path[step]),location.href).href;
    try { await navigator.clipboard.writeText(href); message.textContent = "Link to the paragraph copied."; }
    catch { message.textContent = href; }
  };
  showStep(0);

  // #q, #found and #out match the site's voice-search interface.
  const q = $("#q"), scope = $("#scope"), found = $("#found"), out = $("#out");
  for (const [slug,b] of local) scope.add(new Option(b.title,slug));
  let request = 0;
  function cancelSearch() {
    request++;
    out.removeAttribute("aria-busy");
    $("#looking").hidden = true;
    found.textContent = "";
    out.replaceChildren();
  }
  scope.onchange = () => {
    cancelSearch();
    if (q.value.trim()) $("#question").requestSubmit();
  };
  q.oninput = cancelSearch;
  $("#question").onsubmit = async ev => {
    ev.preventDefault();
    const serial = ++request, query = q.value.trim();
    out.replaceChildren();
    found.textContent = "";
    if (!query) { found.textContent = "Enter a word or question."; return; }
    out.setAttribute("aria-busy","true");
    $("#looking").hidden = false;
    try {
      const hits = await window.searchShelf(query,scope.value ? [scope.value] : [...local.keys()]);
      if (serial !== request) return;
      found.textContent = hits.length ? hits.length + (hits.length === 1 ? " matching passage." : " matching passages.") :
        "No matching passage. Try fewer words or choose another book.";
      out.replaceChildren(...hits.map(p => hit(p,false)));
    } catch {
      if (serial === request) found.textContent = "The text could not load. Check your connection and ask again.";
    } finally {
      if (serial === request) $("#looking").hidden = true;
      if (serial === request) out.removeAttribute("aria-busy");
    }
  };
  all("#ideas button").forEach(b => b.onclick = () => {
    scope.value = "";
    q.value = b.textContent;
    $("#question").requestSubmit();
    q.focus({preventScroll:true});
  });

  // Share the thirteenth book with the original room, including its private storage key.
  const form = $("#yform"), yours = $("#yours");
  let mine = get("mtlib:mine",null);
  function showMine() {
    $("#mine").hidden = !mine;
    $("#place").textContent = mine ? "Edit your book" : "Place your book";
    $("#mine strong").textContent = mine ? [mine.title,mine.by].filter(Boolean).join(" · ") : "";
    $("#mine div").textContent = mine ? mine.moved : "";
    $("#my-book-link").textContent = mine ? "Your book · " + mine.title : "The thirteenth place";
  }
  function editMine() {
    const f = form.elements;
    f.namedItem("title").value = mine?.title || "";
    f.by.value = mine?.by || "";
    f.who.value = mine?.name || "";
    f.moved.value = mine?.moved || "";
    $("#yout").hidden = !mine;
    yours.showModal();
  }
  function changeMine(value) {
    mine = value;
    const ok = put("mtlib:mine",mine);
    if (mine) {
      const done = get("mtlib:done",[0,0,0,0,0]);
      done[4] = 1;
      put("mtlib:done",done);
    }
    $("#personal-state").textContent = !ok ? memoryOnly : mine ? "Your book is on the shelf." : "Your book was removed.";
    yours.close();
    showMine();
  }
  $("#place").onclick = editMine;
  // Don't let scene shortcuts turn the room while a reader is in a dialog.
  window.addEventListener("keydown", e => {
    if (window.__lib && !$("#mteyes") && !$("#agentfree") &&
        (details.open || e.target.closest?.("select,#journey,#ask,#list"))) e.stopPropagation();
  }, true);
  form.addEventListener("submit",e => {
    e.preventDefault();
    const f = new FormData(form);
    const title = f.get("title").trim(), moved = f.get("moved").trim();
    if (!title || !moved) {
      e.stopImmediatePropagation();
      const el = form.elements.namedItem(title ? "moved" : "title");
      el.setCustomValidity("Enter more than spaces."); el.reportValidity();
      el.oninput = () => el.setCustomValidity("");
      return;
    }
    if (!window.__lib) changeMine({title,moved,by:f.get("by").trim(),name:f.get("who").trim()});
  });
  $("#yshut").addEventListener("click",() => yours.close());
  $("#yout").addEventListener("click",() => { if (!window.__lib) changeMine(null); });
  yours.onclose = () => {
    if (window.__lib) { mine = get("mtlib:mine",null); showMine(); }
    for (const el of form.elements) el.setCustomValidity("");
  };
  showMine();
  document.body.classList.add("ready");
  filterCards("all");
})();

// A curator’s walk can be bookmarked, shared or revisited with the Back button.
function openLinkedWalk() {
  const walk = document.getElementById(location.hash.slice(1));
  if (walk?.matches(".walk-folios details")) walk.open = true;
}
addEventListener("hashchange", openLinkedWalk);
openLinkedWalk();
