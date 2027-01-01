/* A passage is an identity, not a mode. Fetch only the selected quiet section.
   No speech, recording, tracking, account, or storage is required. */
(() => {
  "use strict";
  const $ = id => document.getElementById("atlas-" + id);
  const loadStatus = $("load"), app = $("app"), key = "mtlib:atlas:place:v1";
  const speech = window.speechSynthesis;
  let index, book, section, n, current, req = 0, lastChapter, voice = null;
  let remembering = false, saved = null;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  const url = (b,s,p) => "../atlas/?" + new URLSearchParams({book:b.slug,section:s.id,p:String(p)}) + "#reader";
  const quiet = (b,s,p) => "../access/read/" + b.slug + "/" + s.id + ".html#" + s.id + "-p" + p;
  const original = (b,s,p) => "../books/" + b.slug + "/#" + s.id + (b.slug === "your-name-is-freedom" && /^part[1-5]$/.test(s.id) ? "" : "-p" + p);
  const absolute = path => new URL(path,location.href).href;
  const message = (t,quietly=false) => { loadStatus.classList.toggle("sr",quietly); loadStatus.textContent = t; };
  const storage = t => { $("storage").textContent = t; };
  const opts = (el, rows) => el.replaceChildren(...rows.map(([title,id]) => new Option(title,id)));
  const esc = s => String(s).replace(/[&<>"']/g, k => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[k]));
  function locationRecord() {
    if (!current) return null;
    return {schema:"movement-thinking-place/1", book:book.slug,section:section.id,p:n,
      edition:book.edition,section_sha256:section.sha256,source:absolute(quiet(book,section,n)),reader:absolute(url(book,section,n))};
  }
  function storePlace() {
    if (!remembering || !current) return;
    try {
      localStorage.setItem(key,JSON.stringify(locationRecord()));
      storage("Your exact place is remembered on this device.");
    } catch { storage("Browser storage is unavailable. Export your place instead."); }
  }
  function stop(messageText="") {
    if (voice) {
      voice = null;
      speech?.cancel();
    }
    $("stop").disabled=true;
    $("hear").disabled=!current || !speech || !window.SpeechSynthesisUtterance;
    $("speech").textContent=messageText;
  }
  function resolve(value) {
    const b=index.books.find(x=>x.slug===value?.book), s=b?.sections.find(x=>x.id===value?.section);
    const q=String(value?.p??"");
    if (!b || !s || !/^[1-9]\d*$/.test(q) || Number(q)>s.count) return null;
    return [b,s,Number(q)];
  }
  function setControls() {
    $("book").value=book.slug;
    opts($("section"),book.sections.map(s=>[s.title,s.id])); $("section").value=section.id;
    opts($("number"),Array.from({length:section.count},(_,i)=>["Passage "+(i+1),String(i+1)])); $("number").value=String(n);
  }
  function links() {
    const base="../books/"+book.slug+"/";
    $("quiet").href=quiet(book,section,n);
    $("original").href=original(book,section,n);
    $("share").href=url(book,section,n);
    $("family").href="../library/open/?"+new URLSearchParams({book:book.slug,section:section.id,p:String(n)});
    $("brf").href=base+book.slug+".brf"; $("epub").href=base+book.epub;
    const excerpt=section.excerpts[String(n)];
    $("sign").href=excerpt ? "../sign/#"+excerpt : section.signed ? "../sign/#"+section.signed : book.slug==="the-living-canon" ? "../sign/#book-"+section.id : "../sign/";
    $("sign-status").textContent=excerpt ? "A reviewed human ASL interpretation of this excerpt is available."
      : section.signed ? "A reviewed ASL interpretation of this full section is available; choose its labelled clip in the signed room."
      : book.slug==="the-living-canon" ? "No reviewed interpretation is available for this passage yet. The section is in the recording plan."
      : "This edition does not yet have a reviewed ASL interpretation. Explore genuine signed literature in the signed reading room.";
    const related=index.movements.find(m=>m.slug===book.slug&&m.id===section.id&&m.n===n);
    $("question").textContent=related ? related.question : "What would you ask someone you love about this passage?";
    // The question trail remains visibly editorial, never a generated claim.
    $("provenance").textContent=book.title+" · "+book.edition+" · "+book.status+". "+(book.approved ? "Approved edition." : "Existing unapproved reading edition; approval status has not changed.");
    $("hash").textContent=section.sha256;
    $("edition").textContent=book.title+" · "+book.edition+(book.approved?"":" · Approval pending");
    $("heading").textContent=section.title;
    $("position").textContent="Passage "+n+" of "+section.count;
    $("meter").max=section.count;
    $("meter").value=n;
    $("meter").setAttribute("aria-valuetext","Passage "+n+" of "+section.count);
    $("cover").src=base+"cover-shelf.jpg";
    $("copy-status").textContent="";
  }
  function ready(enabled) {
    for (const id of ["prev","next","download","export","focus","type","copy","hear"]) $(id).disabled=!enabled;
    if(enabled) {
      $("prev").disabled=n===1&&book.sections[0]===section;
      $("next").disabled=n===section.count&&book.sections.at(-1)===section;
      $("hear").disabled=!speech||!window.SpeechSynthesisUtterance;
    }
  }
  async function open(b,s,p,{focus=false,notice="",history=true}={}) {
    const request=++req;
    current=null;stop();book=b;section=s;n=p;setControls();links();ready(false);
    $("leaf").setAttribute("aria-busy","true");
    $("passage").textContent="Opening the source passage…";
    message(notice || "Opening "+book.title+"…");
    if(history) window.history.replaceState(null,"",url(book,section,n));
    const page=quiet(b,s,p).split("#")[0];
    try {
      let doc;
      if(lastChapter?.page===page) doc=lastChapter.doc;
      else {
        const response=await fetch(page,{cache:"no-cache"});
        if(!response.ok) throw Error("Source unavailable");
        doc=new DOMParser().parseFromString(await response.text(),"text/html");
      }
      if(request!==req) return;
      const node=doc.getElementById(s.id+"-p"+p);
      if(!node||!node.closest(".body-copy")||node.dataset.p!==String(p)) throw Error("Passage missing");
      lastChapter={page,doc};
      // DOM text is drawn from the same accessible edition. No arbitrary HTML is injected.
      current=node.textContent.trim();
      if(!current) throw Error("Empty passage");
      $("passage").textContent=current;ready(true);
      message((notice ? notice+" " : "")+book.title+" · "+section.title+" · passage "+n+" is ready.",!notice);
      if(!speech || !window.SpeechSynthesisUtterance) $("speech").textContent="Device speech is unavailable here. Use your screen reader or the quiet source.";
      storePlace();
      if(focus) $("passage").focus();
    } catch {
      if(request!==req)return;
      $("passage").textContent="This passage could not load. The source links remain available; change the passage or open its quiet edition.";
      message("Unable to load the selected passage.");
      const retry=document.createElement("button");retry.type="button";retry.textContent="Retry";retry.onclick=()=>open(b,s,p,{focus:true});loadStatus.append(" ",retry);retry.focus();
    } finally {
      if(request===req)$("leaf").removeAttribute("aria-busy");
    }
  }
  function step(delta) {
    if(!current)return;
    let i=book.sections.indexOf(section), j=n+delta;
    if(j<1){i--;if(i<0)return;j=book.sections[i].count;}
    if(j>section.count&&delta>0){i++;if(i>=book.sections.length)return;j=1;}
    open(book,book.sections[i],j,{focus:true});
  }
  function download(name,mime,value) {
    const href=URL.createObjectURL(new Blob([value],{type:mime})),a=document.createElement("a");
    a.href=href;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
  }
  $("book").onchange=()=>{const b=index.books.find(b=>b.slug===$("book").value);open(b,b.sections.find(s=>s.id===b.start)||b.sections[0],1);};
  $("section").onchange=()=>open(book,book.sections.find(s=>s.id===$("section").value),1);
  $("number").onchange=()=>open(book,section,Number($("number").value));
  $("prev").onclick=()=>step(-1); $("next").onclick=()=>step(1);
  $("focus").onclick=()=>{const active=$("leaf").classList.toggle("large");$("focus").setAttribute("aria-pressed",String(active));$("focus").textContent=active?"Standard text":"Large text";};
  $("type").onclick=()=>{
    const active=$("leaf").classList.toggle("sans");
    $("type").setAttribute("aria-pressed",String(active));
    $("type").textContent=active?"Serif text":"Sans-serif text";
  };
  $("copy").onclick=async()=>{
    const rec=locationRecord();if(!rec)return;
    try {
      if (!navigator.clipboard?.writeText) throw Error("Clipboard unavailable");
      await navigator.clipboard.writeText(rec.reader);
      $("copy-status").textContent="Passage link copied.";
    } catch {
      $("copy-status").textContent="Clipboard unavailable. Copy the address from your browser, or use the passage link.";
    }
  };
  $("hear").onclick=()=>{
    if(!current||!speech||!window.SpeechSynthesisUtterance)return;
    stop();
    const utterance=new SpeechSynthesisUtterance(current);voice=utterance;utterance.lang="en";
    $("stop").disabled=false;$("speech").textContent="Requesting device speech…";
    utterance.onstart=()=>{if(voice===utterance)$("speech").textContent="Listening to the selected passage."};
    utterance.onend=()=>{if(voice===utterance){voice=null;stop("Finished listening.");}};
    utterance.onerror=()=>{if(voice===utterance){voice=null;stop("Device speech did not start or stopped. Try again, or use your screen reader.");}};
    try{speech.speak(utterance);}catch{stop("Device speech unavailable. Use your screen reader.");}
  };
  $("stop").onclick=()=>stop("Listening stopped.");
  window.addEventListener("pagehide",()=>stop());
  $("remember").onchange=()=>{
    remembering=$("remember").checked;
    if(remembering)storePlace();
    else {
      try{localStorage.removeItem(key);storage("Your saved place was removed. This visit is not remembered.");}
      catch{storage("Storage is unavailable; use your browser’s site-data controls to clear this site.");}
    }
  };
  $("forget").onclick=()=>{$("remember").checked=false;$("remember").onchange();};
  $("export").onclick=()=>{const rec=locationRecord();if(rec)download("movement-thinking-place.json","application/json",JSON.stringify(rec,null,2)+"\n");};
  $("download").onclick=()=>{
    const rec=locationRecord();if(!rec)return;
    const title=book.title+" · "+section.title+" · Passage "+n;
    const content='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>'+esc(title)+'</title><style>html{color-scheme:light dark}body{max-width:70ch;margin:2rem auto;padding:0 1rem;font:1.25rem/1.6 Georgia,serif}h1{line-height:1.2}code{overflow-wrap:anywhere}a{overflow-wrap:anywhere}blockquote{margin:1.5rem 0;white-space:pre-wrap}</style></head><body><main><h1>'+esc(title)+'</h1><p>'+esc(book.author+" · "+book.edition+" · "+book.status)+'</p><blockquote>'+esc(current)+'</blockquote><h2>Source and edition</h2><p><a href="'+esc(rec.source)+'">Exact quiet source passage</a> · <a href="'+esc(rec.reader)+'">Return to the Universal Reader</a></p><p>Original section HTML SHA-256: <code>'+esc(rec.section_sha256)+'</code></p><p>One passage for offline reading; context and references remain in the linked complete section. This file has no scripts or remote assets.</p></main></body></html>';
    download(book.slug+"-"+section.id+"-p"+n+".html","text/html;charset=utf-8",content);
  };
  async function start(){
    try {
      const r=await fetch("../assets/atlas-index.json",{cache:"no-cache"});if(!r.ok)throw Error();
      index=await r.json();
      opts($("book"),index.books.map(b=>[b.title,b.slug]));
      const q=new URLSearchParams(location.search),has=q.has("book")||q.has("section")||q.has("p");
      const chosen=resolve(Object.fromEntries(q)),resume=resolve(saved);
      remembering=!!resume;$("remember").checked=remembering;
      const m=index.movements[0],first=resolve({book:m.slug,section:m.id,p:m.n});
      const target=chosen||(!has&&resume)||first;
      if (matchMedia("(max-width: 540px)").matches) $("picker").open=false;
      app.hidden=false;
      // With script unavailable these links still reach exact quiet source passages.
      for(const a of document.querySelectorAll("[data-atlas]"))a.href=a.dataset.atlas;
      await open(...target,{notice:has&&!chosen?"That passage is unavailable; opening the first public passage instead.":""});
    }catch{message("The interactive reader is unavailable. Open a quiet edition below instead.");}
  }
  start();
})();
