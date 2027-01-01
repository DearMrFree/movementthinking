/* A silent, self-paced gallery and research guide. No sound, microphone,
   autoplay, timed prompts or required gesture. Data comes from this edition. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const root = $("visual-library");
  if (!root) return;
  const el = (tag,text,cls) => {const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const button = (label,fn,cls) => {const b=el("button",label,cls);b.type="button";b.onclick=fn;return b;};
  const link = (label,href) => {const a=el("a",label,"vg-link");a.href=href;return a;};
  const dialog=el("dialog",null,"visual-guide");dialog.id="visual-guide";
  dialog.setAttribute("aria-labelledby","vg-title");
  const shell=el("div",null,"vg-shell"), head=el("header",null,"vg-head"), brand=el("div");
  const label=el("p",null,"vg-label"), progressText=el("p",null,"vg-progress"), progress=el("progress");
  progress.setAttribute("aria-label","Visual guide progress");progressText.setAttribute("role","status");
  brand.append(label,progressText,progress);
  const close=button("Close",dismiss,"vg-close");head.append(brand,close);
  const main=el("div",null,"vg-main");main.setAttribute("tabindex","-1");
  const footer=el("footer",null,"vg-footer"), prev=button("Previous",()=>go(at-1)), next=button("Next",()=>at===steps.length-1?dismiss():go(at+1),"vg-next");
  footer.append(prev,next);shell.append(head,main,footer);dialog.append(shell);document.body.append(dialog);
  let steps=[],at=0,returnTo=null;
  function picture(item){
    const figure=el("figure",null,"vg-image");const img=el("img");img.src=item.src;img.alt=item.alt||"";figure.append(img);
    if(item.caption)figure.append(el("figcaption",item.caption));return figure;
  }
  function card(c) {
    const article=el("article",null,"vg-source-card");
    if(c.label)article.append(el("p",c.label,"vg-label"));
    article.append(el("h3",c.title));
    if(c.credit)article.append(el("p",c.credit,"vg-small"));
    if(c.text)article.append(el("p",c.text));
    if(c.limit){const limit=el("div",null,"vg-limit");limit.append(el("strong","Evidence and limits"),el("p",c.limit));article.append(limit);}
    if(c.href)article.append(link(c.linkLabel||"Open original publication",c.href));
    return article;
  }
  function act(a){
    if(a.href){
      const n=link(a.label,a.href);
      if(a.detail)n.append(el("small",a.detail));
      n.addEventListener("click",dismiss);
      return n;
    }
    const b=button(a.label,()=>a.run(),"vg-action");
    if(a.detail)b.append(el("small",a.detail));return b;
  }
  function go(i){
    if(i<0||i>=steps.length)return;
    at=i;const s=steps[at];main.replaceChildren();
    progress.max=steps.length;progress.value=at+1;
    progressText.textContent="Step "+(at+1)+" of "+steps.length+(s.stage?" · "+s.stage:"");
    const title=el("h2",s.title);title.id="vg-title";title.tabIndex=-1;
    const content=el("div",null,"vg-content");content.append(title);
    if(s.text)content.append(el("p",s.text,"vg-lead"));
    if(s.quote)content.append(el("blockquote",s.quote));
    if(s.prompt){const prompt=el("div",null,"vg-prompt");prompt.append(el("strong","Reflect"),el("p",s.prompt));content.append(prompt);}
    if(s.cards?.length){const group=el("div",null,"vg-cards");s.cards.forEach(c=>group.append(card(c)));content.append(group);}
    if(s.actions?.length){const group=el("div",null,"vg-actions");s.actions.forEach(a=>group.append(act(a)));content.append(group);}
    if(s.source)content.append(link(s.source.label,s.source.href));
    if(s.image){const layout=el("div",null,"vg-layout");layout.append(picture(s.image),content);main.append(layout);}else main.append(content);
    prev.disabled=at===0;next.disabled=!!s.requireChoice;next.textContent=at===steps.length-1?"Finish":"Next";
    main.scrollTop=0;
    if(dialog.open)title.focus({preventScroll:true});
  }
  function open(o) {
    if(!Array.isArray(o.steps)||!o.steps.length)return;
    if(!dialog.open){returnTo=o.invoker||document.activeElement;window.MTEyes?.close();document.querySelector("#listen")?.textContent==="Stop"&&$("listen").click();
      if(dialog.showModal)dialog.showModal();else return;}
    label.textContent=o.title||"Visual guide";steps=o.steps;go(o.start||0);
  }
  function dismiss(){
    const target=returnTo;returnTo=null;
    if(dialog.open)dialog.close();
    if(target?.isConnected)target.focus({preventScroll:true});
  }
  dialog.addEventListener("cancel",e=>{e.preventDefault();dismiss();});
  dialog.addEventListener("close",()=>{if(!dialog.open&&returnTo){const target=returnTo;returnTo=null;target.focus({preventScroll:true});}});
  dialog.addEventListener("keydown",e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!["ArrowLeft","ArrowRight"].includes(e.key))return;
    e.preventDefault();if(e.key==="ArrowLeft")go(at-1);else if(!steps[at].requireChoice)go(at+1);
  });
  window.MTVisual={open,go,close:dismiss};
  const gallery=[...document.querySelectorAll("#mandela figure")];
  const artwork=(f)=>{const img=f.querySelector("img");return {src:img.getAttribute("src"),alt:img.alt,caption:f.querySelector("figcaption").textContent+" · after Nelson Mandela"};};
  function openGallery(start=0,invoker){
    open({title:"The Struggle Series",start,invoker,steps:gallery.map((f,i)=>({
      title:f.querySelector("figcaption").textContent,stage:"Gallery",image:artwork(f),
      text:f.querySelector("p").textContent,
      prompt:["Notice the shape and tension of the raised hand.","Notice the space between the hands and the chain.","Notice what has changed in the hands and the broken links.","Notice how two hands reach toward one another.","Notice how the larger hand supports the smaller one."][i],
      source:{label:"Open this part of Your Name Is Freedom",href:f.querySelector("a").getAttribute("href")},
      actions:[{label:"Leave a page open for someone",href:"open/"}]
    }))});
  }
  function openJourney(invoker){
    const data=JSON.parse($("readings").textContent);
    const art=[{src:"../assets/first-shelf.webp",alt:"A child reaching toward a book on his father’s shelf.",caption:"The first shelf"},
      {src:"../assets/reading-court.webp",alt:"An imagined reading court with a ramp and a gathering of readers.",caption:"The reading court"},
      {src:"../assets/listening-at-the-table.webp",alt:"Two people facing each other at a reading table.",caption:"The listening table"},
      {src:"../books/the-living-canon/cover-shelf.jpg",alt:"Cover of Movement Thinking.",caption:"Movement Thinking"},
      artwork(gallery[4])];
    const steps=data.map((p,i)=>({title:p.title,stage:p.movement,image:art[i],quote:p.text.replace(/ +([.,!?])/g,"$1"),prompt:p.question,
      source:{label:"Read the original passage",href:window.libraryPassageUrl(p)},
      actions:[{label:"Leave this passage open for someone",href:"open/?"+new URLSearchParams({book:p.slug,section:p.id,p:p.n})}]}));
    steps.push({title:"What will you put within reach?",stage:"Your move",text:"Choose one action. You can continue in your own time.",image:art[4],
      actions:[{label:"Place your own book",href:"#thirteenth"},{label:"Make an individual movement",href:"../experience/"},{label:"Leave a family invitation",href:"open/"}]});
    open({title:"Five movements · visual walk",steps,invoker});
  }
  const guideButtons=[["visual-gallery",b=>openGallery(0,b)],["visual-journey",openJourney],["visual-research",()=>window.MTResearchVisual?.start()]];
  for(const [id,fn] of guideButtons){const b=$(id);b.addEventListener("click",e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();fn(b);});}
  const journey=$("view-all");journey.hidden=false;journey.addEventListener("click",()=>openJourney(journey));
  gallery.forEach((f,i)=>{
    const b=button("View artwork",()=>openGallery(i,b),"vg-art-open");
    b.setAttribute("aria-label","View "+f.querySelector("figcaption").textContent+" artwork");
    f.append(b);
  });
  // The reading desk already exposes its complete paragraph and preferences.
  // The visual focus view enlarges the current passage without speech.
  const desk=$("desk-view");desk.hidden=false;desk.addEventListener("click",()=>{
    open({title:"Reading desk · visual focus",invoker:desk,steps:[{
      title:$("desk-book-title").textContent,stage:$("desk-section").textContent,
      quote:$("desk-text").textContent,prompt:$("desk-position").textContent,
      source:{label:"Open this passage in the book",href:$("desk-source").href},
      actions:[{label:"Leave this page open",href:$("desk-invite").href}]
    }]});
  });
})();
