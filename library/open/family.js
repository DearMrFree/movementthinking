(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const say = (message) => ($("status").textContent = message);
  const books = window.familyEditions;
  const kinds = [
    "Invitation",
    "Answer",
    "What happened afterward",
    "Invitation for the next reader",
  ];
  const maxFile = 4 * 1024 * 1024;
  const base = location.origin + location.pathname;
  const el = (tag, text) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (label, fn) => {
    const b = el("button", label);
    b.type = "button";
    b.onclick = fn;
    return b;
  };
  const link = (label, href) => {
    const a = el("a", label);
    a.href = href;
    return a;
  };
  const stamp = () => new Date().toISOString();
  const uid = () => crypto.randomUUID();
  const validString = (v, max) => typeof v === "string" && v.length <= max;
  const validId = (v) => typeof v === "string" && /^[a-z0-9-]{1,90}$/i.test(v);
  function validPass(p) {
    return (
      p &&
      Object.hasOwn(books, p.book) &&
      validId(p.section) &&
      Number.isSafeInteger(p.n) &&
      p.n > 0 &&
      (!p.title || validString(p.title, 300)) &&
      (!p.version || validString(p.version, 64)) &&
      validString(p.text, 50000) &&
      !!p.text.trim() &&
      validString(p.label, 500) &&
      validString(p.edition, 200)
    );
  }
  const source = (p) =>
    "../../books/" +
    p.book +
    "/#" +
    p.section +
    (p.book === "your-name-is-freedom" && /^part[1-5]$/.test(p.section) ? "" : "-p" + p.n);
  const citation = (p) =>
    [p.title || books[p.book].title, p.edition, p.label, "paragraph " + p.n].join(" · ");
  const validMedia = (value, type) =>
    !value ||
    (validString(value, Math.ceil((maxFile * 4) / 3) + 120) &&
      (type === "audio"
        ? /^data:audio\/(?:mpeg|mp3|mp4|aac|wav|x-wav|ogg|webm)(?:;codecs=[\w.,-]+)?;base64,[a-zA-Z0-9+/=]+$/i
        : type === "video"
          ? /^data:video\/(?:mp4|webm)(?:;codecs=[\w.,-]+)?;base64,[a-zA-Z0-9+/=]+$/i
          : /^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/i
      ).test(value));
  // An optional timed text track is stored as text, never executable markup or a URL.
  const validCaptions = value => typeof value === "string" && value.length <= 64000 &&
    /^\uFEFF?WEBVTT(?:[ \t][^\r\n]*)?\r?\n/.test(value) &&
    /\d{2}:\d{2}\.\d{3}\s+-->\s+(?:\d{2}:)?\d{2}:\d{2}\.\d{3}/.test(value) &&
    !/(?:^|\n)\s*(?:STYLE|REGION)\s*(?:\r?\n|$)/.test(value);
  function check(d) {
    if (
      d?.format !== "family-page-1" ||
      !validId(d.id) ||
      !validPass(d.page) ||
      !Array.isArray(d.items) ||
      !d.items.length ||
      d.items.length > 100
    )
      throw Error("Unrecognized family copy.");
    for (const [i, e] of d.items.entries()) {
      if (
        !e ||
        !validId(e.id) ||
        !kinds.includes(e.kind) ||
        (i === 0 && e.kind !== "Invitation") ||
        !validString(e.name, 80) ||
        !e.name.trim() ||
        !validString(e.to, 80) ||
        !validString(e.words, 5000) ||
        !e.words.trim() ||
        !validString(e.date, 30) ||
        !Number.isFinite(Date.parse(e.date)) ||
        (e.page && !validPass(e.page)) ||
        !validString(e.alt, 400) ||
        !validMedia(e.audio, "audio") ||
        !validMedia(e.photo, "photo") ||
        !validMedia(e.video, "video") ||
        (e.captions != null && (!e.video || !validCaptions(e.captions))) ||
        (e.photo && !e.alt.trim())
      )
        throw Error("This family copy contains an invalid entry.");
    }
    if (JSON.stringify(d).length > 17_000_000)
      throw Error("This exchange is too large. Start another invitation.");
    return d;
  }

  let dbPromise;
  function db() {
    if (!dbPromise)
      dbPromise = new Promise((resolve, reject) => {
        const r = indexedDB.open("mt-family-pages", 1);
        r.onupgradeneeded = () => {
          r.result.createObjectStore("copies", { keyPath: "id" });
          r.result.createObjectStore("mine");
        };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    return dbPromise;
  }
  async function store(action, id, doc, mine) {
    const database = await db();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(
        ["copies", "mine"],
        ["put", "delete"].includes(action) ? "readwrite" : "readonly",
      );
      const copies = tx.objectStore("copies");
      let r;
      if (action === "put") {
        r = copies.put(doc);
        if (mine) tx.objectStore("mine").put(true, mine);
      } else if (action === "owned") r = tx.objectStore("mine").get(id);
      else if (action === "list") r = copies.getAll();
      else r = copies[action](id);
      tx.oncomplete = () => resolve(r.result);
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  }
  async function list() {
    const box = $("saved");
    box.replaceChildren();
    try {
      const copies = await store("list");
      if (!copies.length) box.append(el("p", "Your saved exchanges will appear here."));
      for (const item of copies.reverse()) {
        const row = el("div"),
          last = item.items.at(-1);
        row.append(
          button(
            item.items[0].words.slice(0, 65) + " · " + last.name + " · " + last.date.slice(0, 10),
            () => location.assign(base + "#local=" + item.id),
          ),
          button("Remove saved copy", async () => {
            if (
              !confirm(
                "Remove this copy from this device? Copies already shared remain with their readers.",
              )
            )
              return;
            await store("delete", item.id);
            if (doc?.id === item.id) {
              location.replace(base);
              return;
            }
            await list();
            say("Removed from this device.");
          }),
        );
        box.append(row);
      }
    } catch {
      box.append(el("p", "Device storage is unavailable. Download a family copy to keep it."));
    }
  }
  let doc = null,
    page,
    extra = null,
    sections = [],
    bookSlug,
    loadNumber = 0,
    rec = null,
    recorded = null,
    stream = null,
    saving = false;
  const memo = new Map();
  async function choose(slug, sec, n) {
    const run = ++loadNumber;
    $("use").disabled = true;
    $("book").value = slug;
    if (!memo.has(slug))
      memo.set(
        slug,
        fetch("../../assets/search/" + slug + ".json?v=" + books[slug].version)
          .then((r) => {
            if (!r.ok) throw Error("Edition unavailable.");
            return r.json();
          })
          .catch((e) => {
            memo.delete(slug);
            throw e;
          }),
      );
    const rows = await memo.get(slug);
    if (run !== loadNumber) return;
    sections = rows.filter(([id, , paras]) => paras.length && !books[slug].withheld.includes(id));
    bookSlug = slug;
    $("section").replaceChildren(...sections.map(([id, label]) => new Option(label, id)));
    const target =
      sections.find((s) => s[0] === sec) ||
      sections.find((s) => s[0] === books[slug].start) ||
      sections[0];
    $("section").value = target[0];
    fillParas(n);
    $("use").disabled = false;
  }
  function fillParas(n) {
    const rows = sections.find((s) => s[0] === $("section").value)[2];
    $("number").replaceChildren(
      ...rows.map(([i, txt]) => new Option(i + " · " + txt.slice(0, 72), String(i))),
    );
    if (rows.some(([i]) => i === n)) $("number").value = String(n);
  }
  function selection() {
    const [section, label, rows] = sections.find((s) => s[0] === $("section").value);
    const [n, text] = rows.find(([i]) => i === Number($("number").value));
    return {
      book: bookSlug,
      title: books[bookSlug].title,
      version: books[bookSlug].version,
      edition: books[bookSlug].edition,
      section,
      label,
      n,
      text: text.replace(/ +([.,!?])/g, "$1"),
    };
  }
  function display(p) {
    $("ref").textContent = citation(p);
    $("quote").textContent = p.text;
    $("source").href = source(p);
    $("brf").href = "../../books/" + p.book + "/" + p.book + ".brf";
  }
  $("book").replaceChildren(...Object.keys(books).map((k) => new Option(books[k].title, k)));
  $("book").onchange = () =>
    choose($("book").value).catch(() => say("Could not load that edition. Try another book."));
  $("section").onchange = () => fillParas(0);
  $("use").onclick = () => {
    const pick = selection();
    if (doc) {
      extra = pick;
      $("attached").replaceChildren(
        el("p", citation(pick)),
        el("blockquote", pick.text),
        button("Remove attached passage", () => {
          extra = null;
          $("attached").replaceChildren();
        }),
      );
      say("Passage attached to your next entry.");
    } else {
      page = pick;
      display(page);
    }
    $("picker").open = false;
  };
  $("large").onclick = () => {
    const on = document.body.classList.toggle("large");
    $("large").setAttribute("aria-pressed", String(on));
  };
  $("kind").onchange = () =>
    ($("words-label").textContent =
      $("kind").value === "Answer"
        ? "Your answer"
        : $("kind").value === "What happened afterward"
          ? "What happened afterward?"
          : "Your question for the next reader");
  function addEntry(parent, e, offline = false) {
    const box = el("article");
    box.className = "entry";
    box.append(
      el("h3", e.kind + " · " + e.name),
      el("p", (e.to ? "For " + e.to + " · " : "") + e.date.slice(0, 10)),
      el("p", e.words),
    );
    // Render only the known public research URLs as usable links. The words
    // remain editable plain text and older family copies keep the same format.
    const references = (window.MTResearchWalks || []).flatMap(w => w.sources)
      .filter(s => e.words.split(/\r?\n/).includes(s.url));
    if (references.length) {
      const list = el("ul");
      for (const s of references) {
        const item = el("li");
        item.append(link(s.title, s.url));
        list.append(item);
      }
      const details = el("details");
      details.append(el("summary", "Public research sources"), list);
      box.append(details);
    }
    if (e.page)
      box.append(
        el("blockquote", e.page.text),
        link(citation(e.page), new URL(source(e.page), base).href),
      );
    if (e.video) {
      const v = el("video");
      v.controls = true;
      v.preload = "metadata";
      v.muted = true;
      v.defaultMuted = true;
      v.setAttribute("playsinline", "");
      v.setAttribute("aria-label", "Signed or visual message from " + e.name);
      v.src = e.video;
      if (e.captions) {
        const track = el("track");
        track.kind = "captions";
        track.label = "Captions";
        track.default = true;
        track.src = "data:text/vtt;charset=utf-8," + encodeURIComponent(e.captions);
        v.append(track);
      }
      box.append(el("h4", "Signed or visual message"), v);
      if (e.captions) {
        const transcript = el("details");
        transcript.append(el("summary", "Read timed captions as text"), el("pre", e.captions));
        box.append(transcript);
      }
    }
    if (e.audio) {
      const a = el("audio");
      a.controls = true;
      a.preload = "none";
      a.src = e.audio;
      box.append(a);
    }
    if (!e.photo && e.alt) box.append(el("p", "Photograph description: " + e.alt));
    if (e.photo) {
      const img = el("img");
      img.src = e.photo;
      img.alt = e.alt;
      box.append(img, el("p", e.alt));
    }
    if (!offline)
      store("owned", e.id)
        .then((owned) => {
          if (!owned) return;
          if (doc.items[0].id !== e.id)
            box.append(
              button("Make a copy without my entry", async () => {
                if (
                  !confirm("Create a new version without this entry? Earlier copies are separate.")
                )
                  return;
                doc = { ...doc, id: uid(), items: doc.items.filter((item) => item.id !== e.id) };
                const ok = await saved();
                render();
                say(
                  ok
                    ? "New version saved without your entry."
                    : "Download the new version to keep it.",
                );
              }),
            );
          box.append(
            button("Offer my words to the wall", () => {
              if (
                !confirm(
                  "Open an email with only your words, your name and the passage citation for editorial review?",
                )
              )
                return;
              const body = [
                "Contribution " + e.id,
                e.name,
                e.date,
                citation(e.page || doc.page),
                new URL(source(e.page || doc.page), base).href,
                e.words,
                "I offer my words above for publication on the library wall.",
              ].join("\n\n");
              location.href =
                "mailto:freedom@thevrschool.org?subject=Family%20shelf%20submission&body=" +
                encodeURIComponent(body);
            }),
            link(
              "Request removal from the public wall",
              "mailto:freedom@thevrschool.org?subject=" +
                encodeURIComponent("Please remove my family shelf contribution " + e.id),
            ),
          );
        })
        .catch(() => {});
    parent.append(box);
  }
  function render() {
    display(doc.page);
    $("thread").hidden = false;
    $("entries").replaceChildren();
    doc.items.forEach((e) => addEntry($("entries"), e));
    $("replypicker").append($("picker"));
    $("picker").querySelector("summary").textContent = "Leave a different passage with your reply";
    $("sharing").hidden = true;
    $("url").value = "";
    $("card").replaceChildren();
    $("formtitle").textContent = "Add to this exchange";
    $("kindbox").hidden = false;
    $("kind").onchange();
    $("submit").textContent = "Save my entry";
    makeCard();
  }
  function download(content, type, name) {
    const a = el("a"),
      url = URL.createObjectURL(new Blob([content], { type }));
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  const readable = (e) =>
    [
      e.kind + " · " + e.name,
      e.date,
      e.to ? "For " + e.to : "",
      e.words,
      e.page ? citation(e.page) + "\n" + e.page.text : "",
      e.alt ? "Photograph: " + e.alt : "",
      e.video ? "Visual message attached in the family copy." : "",
      e.captions ? "Timed captions:\n" + e.captions : "",
    ]
      .filter(Boolean)
      .join("\n");
  const plain = () => [citation(doc.page), doc.page.text, ...doc.items.map(readable)].join("\n\n");
  $("plain").onclick = () => download(plain(), "text/plain;charset=utf-8", "Family-page.txt");
  $("export").onclick = () => {
    const main = el("main");
    main.append(
      el("h1", "A page left open"),
      el("p", citation(doc.page)),
      el("blockquote", doc.page.text),
    );
    doc.items.forEach((e) => addEntry(main, e, true));
    main.append(
      el("p", "To reply, open the family shelf and import this file."),
      link("Open the family shelf", base),
    );
    const json = JSON.stringify(doc).replace(/</g, "\\u003c");
    download(
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>A page left open</title><style>body{max-width:48rem;margin:2rem auto;padding:1rem;font:1.25rem/1.55 Georgia,serif;color:#292219;background:#faf5eb}p,blockquote{white-space:pre-wrap;overflow-wrap:anywhere}img,audio,video{max-width:100%}pre{white-space:pre-wrap;overflow-wrap:anywhere}article{border-top:1px solid;padding:1rem 0}</style>' +
        main.outerHTML +
        '<script type="application/json" id="family-data">' +
        json +
        "</script></html>",
      "text/html",
      "Family-page-" + doc.id + ".html",
    );
  };
  $("import").onchange = async () => {
    try {
      const f = $("import").files[0];
      if (!f) return;
      if (f.size > 38_000_000) throw Error();
      const m = (await f.text()).match(
        /<script type="application\/json" id="family-data">([^<]+)<\/script>/,
      );
      if (!m) throw Error();
      const imported = check(JSON.parse(m[1]));
      imported.id = uid();
      doc = imported;
      resetForm();
      render();
      $("submit").disabled = false;
      say("Family copy opened. Keep it on this device or add your reply.");
    } catch {
      say("This file could not be opened as a family copy.");
    }
    $("import").value = "";
  };
  async function saved(mine) {
    try {
      await store("put", null, doc, mine);
      history.replaceState(null, "", "#local=" + doc.id);
      await list();
      return true;
    } catch {
      return false;
    }
  }
  $("keep").onclick = async () =>
    say(
      (await saved())
        ? "Saved on this device."
        : "Device storage is unavailable. Download your family copy.",
    );
  async function makeLink() {
    const snapshot = { ...doc, items: doc.items.map(({ audio, photo, video, captions, ...entry }) => entry) };
    const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
    const compress = typeof CompressionStream !== "undefined";
    const packed = compress
      ? new Uint8Array(
          await new Response(
            new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip")),
          ).arrayBuffer(),
        )
      : bytes;
    if (packed.length > 20000)
      throw Error("This exchange is too long for a text link. Download the family copy.");
    return (
      base +
      "#" +
      (compress ? "z" : "t") +
      "=" +
      btoa(String.fromCharCode(...packed))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "")
    );
  }
  async function decodeHash(hash) {
    if (hash.length > 28000) throw Error();
    const data = Uint8Array.from(atob(hash.slice(2).replace(/-/g, "+").replace(/_/g, "/")), (c) =>
      c.charCodeAt(0),
    );
    let stream = new Blob([data]).stream();
    if (hash.startsWith("z=")) stream = stream.pipeThrough(new DecompressionStream("gzip"));
    const reader = stream.getReader(),
      chunks = [];
    let len = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      len += value.length;
      if (len > 700000) {
        await reader.cancel();
        throw Error();
      }
      chunks.push(value);
    }
    return check(JSON.parse(await new Blob(chunks).text()));
  }
  $("copy").onclick = async () => {
    try {
      $("url").value = await makeLink();
      $("sharing").hidden = false;
      $("url").focus();
      $("url").select();
    } catch (e) {
      say(e.message);
    }
  };
  $("clipboard").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("url").value);
      say("Text link copied.");
    } catch {
      $("url").focus();
      $("url").select();
      say("Use your device’s Copy command.");
    }
  };
  function makeCard() {
    const card = $("card"),
      e = doc.items.at(-1);
    card.replaceChildren(
      el("h1", "A page left open"),
      el("p", citation(doc.page)),
      el("blockquote", doc.page.text),
      el("p", readable(e)),
      el("p", "My Father’s Library · " + base),
    );
  }
  $("print").onclick = async () => {
    makeCard();
    try {
      const url = await makeLink();
      if (!window.drawInvitationCode) {
        await new Promise((ok, fail) => {
          const s = el("script");
          s.onload = ok;
          s.onerror = fail;
          s.src = "qr.js";
          document.head.append(s);
        });
      }
      const c = el("canvas");
      await window.drawInvitationCode(c, url);
      const img = el("img");
      img.alt = "Scan to open and answer this invitation";
      img.src = c.toDataURL();
      await img.decode();
      $("card").append(
        img,
        el("p", "Scan to open this text exchange. Anyone with this card can read it."),
      );
    } catch {
      $("card").append(el("p", "Ask the sender for the family copy to add your reply."));
    }
    window.print();
  };
  function fileData(file) {
    return new Promise((ok, fail) => {
      const reader = new FileReader();
      reader.onload = () => ok(reader.result);
      reader.onerror = fail;
      reader.readAsDataURL(file);
    });
  }
  function release() {
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  function resetForm() {
    $("form").reset();
    if (bookSlug) {
      $("book").value = bookSlug;
      fillParas(0);
    }
    extra = null;
    $("attached").replaceChildren();
    recorded = null;
    clearVideo();
    $("preview").removeAttribute("src");
    $("preview").hidden = true;
    $("media").open = false;
    $("alt").required = false;
    $("kind").onchange();
  }
  let videoRecord = null, videoStream = null, videoFile = null, videoURL = null;
  let videoPending = false, videoTimer = null, videoGeneration = 0;
  const videoStatus = text => $("video-status").textContent = text;
  const videoPreview = $("video-preview");
  const videoCapable = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  $("video-record").hidden = !videoCapable;
  function stopCamera() {
    videoStream?.getTracks().forEach(t=>t.stop());
    videoStream = null;
    clearInterval(videoTimer);
    videoTimer = null;
  }
  function clearVideo() {
    videoGeneration++;
    if(videoRecord?.state==="recording")videoRecord.stop();
    videoRecord=null;videoPending=false;stopCamera();
    videoPreview.pause();videoPreview.srcObject=null;
    videoPreview.removeAttribute("src");videoPreview.load();videoPreview.hidden=true;
    if(videoURL)URL.revokeObjectURL(videoURL);
    videoURL=null;videoFile=null;
    $("video-file").value="";$("video-captions").value="";
    $("video-record").disabled=false;$("video-stop").hidden=true;$("video-clear").hidden=true;
    videoStatus("");
  }
  function setVideo(file) {
    if (!file || !/^video\/(mp4|webm)(?:;|$)/i.test(file.type) || file.size>maxFile) {
      clearVideo();videoStatus("Choose a short MP4 or WebM video of at most 4 MB.");return;
    }
    if(videoURL)URL.revokeObjectURL(videoURL);
    videoFile=file;videoURL=URL.createObjectURL(file);
    videoPreview.srcObject=null;videoPreview.src=videoURL;videoPreview.controls=true;
    videoPreview.hidden=false;$("video-clear").hidden=false;
    videoStatus("Video ready. It starts muted. Review your message and add its text description before saving.");
  }
  $("video-clear").onclick=clearVideo;
  $("video-file").onchange=()=>{
    const file=$("video-file").files[0];if(!file)return;
    if(videoPending||videoRecord){ $("video-file").value="";videoStatus("Finish or stop recording first.");return; }
    $("video-captions").value="";
    setVideo(file);
  };
  $("video-record").onclick=async()=>{
    if(videoPending||videoRecord||$("record").disabled)return;
    clearVideo();const gen=videoGeneration;
    videoPending=true;$("video-record").disabled=true;$("video-stop").hidden=false;
    $("video-stop").textContent="Cancel camera request";
    videoStatus("Waiting for camera permission. No microphone request.");
    try {
      const camera=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480}},audio:false});
      if(gen!==videoGeneration){camera.getTracks().forEach(t=>t.stop());return;}
      videoStream=camera;videoPending=false;
      videoPreview.srcObject=camera;videoPreview.controls=false;videoPreview.hidden=false;
      videoPreview.play().catch(()=>{});
      const chunks=[];let bytes=0,over=false;
      const recorder=new MediaRecorder(camera,{videoBitsPerSecond:700000});
      videoRecord=recorder;
      recorder.ondataavailable=e=>{
        bytes+=e.data.size;
        if(bytes>maxFile){over=true;if(recorder.state==="recording")recorder.stop();}
        else chunks.push(e.data);
      };
      recorder.onstop=()=>{
        if(gen!==videoGeneration)return;
        stopCamera();videoRecord=null;videoPreview.srcObject=null;videoPreview.controls=true;
        $("video-record").disabled=false;$("video-stop").hidden=true;
        if(over){clearVideo();videoStatus("Recording exceeded 4 MB. Try a shorter message.");return;}
        const type=recorder.mimeType.split(";")[0];
        setVideo(new Blob(chunks,{type}));
      };
      recorder.onerror=()=>{if(gen===videoGeneration){clearVideo();videoStatus("Recording unavailable. Choose a video file instead.");}};
      recorder.start(250);
      $("video-stop").textContent="Stop video recording";
      const started=Date.now();
      videoStatus("Recording · 0 seconds · camera only");
      videoTimer=setInterval(()=>{
        const seconds=Math.floor((Date.now()-started)/1000);
        videoStatus("Recording · "+seconds+" seconds · camera only");
        if(seconds>=30&&recorder.state==="recording")recorder.stop();
      },500);
    }catch {
      if(gen!==videoGeneration)return;
      clearVideo();videoStatus("Camera unavailable. You can choose a video file or write instead.");
    }
  };
  $("video-stop").onclick=()=>{
    if(videoPending){clearVideo();videoStatus("Camera request canceled.");return;}
    if(videoRecord?.state==="recording"){videoRecord.stop();videoStatus("Finishing your video…");}
  };
  addEventListener("pagehide",()=>{clearVideo();});
  const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  $("record").hidden = !canRecord;
  $("record").onclick = async () => {
    if(videoPending||videoRecord){videoStatus("Finish the video recording first.");return;}
    $("record").disabled = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      let bytes = 0,
        over = false;
      rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => {
        bytes += e.data.size;
        if (bytes > maxFile) {
          over = true;
          if (rec.state === "recording") rec.stop();
        } else chunks.push(e.data);
      };
      rec.onstop = async () => {
        const type = rec.mimeType.split(";")[0];
        release();
        $("stop").hidden = true;
        $("record").disabled = false;
        if (over) {
          recorded = null;
          say("The recording exceeded 4 MB. Please record a shorter message.");
        } else {
          recorded = new Blob(chunks, { type });
          $("audio").value = "";
          $("preview").src = await fileData(recorded);
          $("preview").hidden = false;
          say("Recording ready. Review it and enter or correct its transcript.");
        }
        $("submit").disabled = false;
      };
      rec.start(1000);
      $("stop").hidden = false;
      $("submit").disabled = true;
      say("Recording. Select Stop recording when finished.");
    } catch {
      release();
      $("record").disabled = false;
      say("Microphone unavailable. You can attach audio or use text.");
    }
  };
  $("stop").onclick = () => {
    if (rec?.state === "recording") rec.stop();
  };
  addEventListener("pagehide", release);
  $("audio").onchange = () => {
    recorded = null;
    $("preview").hidden = true;
  };
  $("photo").onchange = () => ($("alt").required = !!$("photo").files.length);
  $("form").onsubmit = async (ev) => {
    ev.preventDefault();
    if (saving || rec?.state === "recording") return;
    if(videoPending||videoRecord){videoStatus("Finish the video recording before saving.");return;}
    saving = true;
    $("submit").disabled = true;
    try {
      const audio = recorded || $("audio").files[0],
        photo = $("photo").files[0];
      if ([audio, photo, videoFile].some((f) => f && f.size > maxFile))
        throw Error("Each attachment must be at most 4 MB.");
      const e = {
        id: uid(),
        kind: doc ? $("kind").value : "Invitation",
        name: $("name").value.trim(),
        to: $("recipient").value.trim(),
        words: $("words").value.trim(),
        date: stamp(),
        alt: $("alt").value.trim(),
      };
      if (extra) e.page = extra;
      if (audio) e.audio = await fileData(audio);
      if (photo) e.photo = await fileData(photo);
      if (videoFile) e.video = await fileData(videoFile);
      const captions=$("video-captions").files[0];
      if(captions){
        if(!videoFile)throw Error("Attach a video before adding timed captions.");
        if(captions.size>64000)throw Error("Timed captions must be at most 64 KB.");
        e.captions=await captions.text();
        if(!validCaptions(e.captions))throw Error("Choose a WebVTT caption file with timed cues, without STYLE or REGION blocks.");
      }
      const next = check({
        format: "family-page-1",
        id: uid(),
        page: doc ? doc.page : page,
        items: [...(doc?.items || []), e],
      });
      doc = next;
      const ok = await saved(e.id);
      resetForm();
      render();
      say(
        ok
          ? "Saved on this device. Make a text link or download the family copy to share it."
          : "Your exchange is open. Download a family copy now because device storage is unavailable.",
      );
      $("thread").scrollIntoView();
      $("copy").focus({ preventScroll: true });
    } catch (e) {
      say(e.message || "Could not save this entry.");
    } finally {
      saving = false;
      $("submit").disabled = false;
    }
  };
  async function start() {
    $("app").hidden = false;
    const q = new URLSearchParams(location.search);
    const slug = Object.hasOwn(books, q.get("book")) ? q.get("book") : "your-name-is-freedom";
    const hash = location.hash.slice(1);
    $("submit").disabled = true;
    try {
      if (hash.startsWith("local=")) doc = check(await store("get", hash.slice(6)));
      else if (/^[zt]=/.test(hash)) doc = { ...(await decodeHash(hash)), id: uid() };
      if (doc) {
        render();
        $("submit").disabled = false;
      }
    } catch {
      say("This exchange could not be opened here. Ask the sender for the family copy.");
    }
    try {
      await choose(
        slug,
        q.get("section") || (slug === "your-name-is-freedom" ? "ch12" : books[slug].start),
        Number(q.get("p") || 4),
      );
      if (!doc) {
        page = selection();
        display(page);
        // A known public walk can prefill a draft, but never send or save it.
        // Only curated IDs and in-range choices are accepted; no query text is trusted.
        const walk = window.MTResearchWalks?.find(w => w.id === q.get("walk"));
        const n = q.get("choice");
        const answer = walk && /^[0-2]$/.test(n || "") && walk.choices[Number(n)];
        if (answer && page.book === walk.passage.book && page.section === walk.passage.section && page.n === walk.passage.p) {
          $("research-context").hidden = false;
          $("research-context-label").textContent = walk.title;
          $("research-context-sources").replaceChildren(...walk.sources.map(s => {
            const row = el("li");
            row.append(link(s.title, s.url), el("p", s.credit));
            return row;
          }));
          $("research-return").href = "../#research-" + walk.id;
          // Include links in the editable invitation itself so downloaded/offline
          // family copies retain the public source trail without a format change.
          if (!$("words").value) $("words").value = [
            answer.question,
            "A possible action: " + answer.action,
            "From the Research Table: " + walk.title,
            ...walk.sources.map(s => s.title + "\n" + s.url)
          ].join("\n\n");
        }
      }
      $("submit").disabled = false;
    } catch {
      say("The passage could not load. You can still import a family copy.");
    }
    await list();
    if (hash === "shelf") {
      $("shelf").open = true;
      $("shelf").scrollIntoView();
    }
  }
  window.addEventListener("hashchange", () => location.reload());
  start();
})();
