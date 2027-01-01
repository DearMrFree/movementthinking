/* Progressive enhancement of the public Research Table. No remote requests or reader tracking. */
(() => {
  "use strict";
  const root = document.getElementById("research-table");
  if (!root || !Array.isArray(window.MTResearchWalks)) return;
  const walks = new Map(window.MTResearchWalks.map(w => [w.id,w]));
  const panels = new Map([...root.querySelectorAll("[data-research-panel]")].map(p => [p.dataset.researchPanel,p]));
  const tabs = [...root.querySelectorAll("[data-research-choice]")];
  const remember = root.querySelector("#research-remember"), status = root.querySelector("#research-status");
  const key = "mtlib:research-walk:v1";
  let active, settings;
  try { settings = JSON.parse(localStorage.getItem(key)); } catch {}
  const selection = new Map();
  if (settings && walks.has(settings.walk) && Number.isInteger(settings.choice) && walks.get(settings.walk).choices[settings.choice]) {
    remember.checked = true;
    selection.set(settings.walk, settings.choice);
  }
  const persist = () => {
    try {
      if (remember.checked) localStorage.setItem(key,JSON.stringify({walk:active,choice:selection.get(active) || 0}));
      else localStorage.removeItem(key);
      return true;
    } catch { return false; }
  };
  const inviteURL = (walk, n) => "open/?" + new URLSearchParams({...walk.passage,walk:walk.id,choice:n});
  const select = (id,n,save=true) => {
    const w = walks.get(id), p = panels.get(id);
    if (!w?.choices[n] || !p) return;
    selection.set(id,n);
    const input = p.querySelector('input[value="' + n + '"]');
    if (input) input.checked = true;
    p.querySelector("[data-next-action]").textContent = w.choices[n].action;
    p.querySelector("[data-research-invite]").href = inviteURL(w,n);
    if (save && remember.checked && !persist()) status.textContent = "Your selection remains for this visit. Device storage is unavailable.";
  };
  function show(id,focus=false,save=true) {
    if (!walks.has(id)) return;
    active=id;
    for (const [k,p] of panels) p.hidden=k!==id;
    for (const tab of tabs) {
      if (tab.dataset.researchChoice===id) tab.setAttribute("aria-current","true");
      else tab.removeAttribute("aria-current");
    }
    select(id,selection.get(id)||0,save);
    if (focus) document.getElementById("rt-title-"+id).focus();
  }
  const listen = steps => {
    if (document.getElementById("listen")?.textContent==="Stop") document.getElementById("listen").click();
    if (typeof window.closeEyes==="function") window.closeEyes({steps});
  };
  const sourceSteps = src => [
    {t:src.kind+". "+src.title+". "+src.credit.split(" · DOI")[0]+".",s:"head"},
    {t:"Editorial summary. "+src.focus,s:"page"},
    {t:"Evidence boundary. "+src.limit,s:"page",go:"Open original source",to:src.url}
  ];
  function hearWalk(w) {
    const choices=w.choices.map((c,n)=>({
      go:c.question,
      act:()=>{
        window.MTEyes?.close();
        show(w.id);select(w.id,n);
        panels.get(w.id).querySelector('input[value="'+n+'"]').focus();
        listen([{t:"Your question is: "+c.question+" Your next move: "+c.action+". You can review the invitation before sharing it.",s:"page",
          go:"Carry this question to the family shelf",to:inviteURL(w,n)}]);
      }
    }));
    listen([
      {t:w.title+". "+w.intro+" These are editorial summaries. The original publications remain available.",s:"head"},
      ...sourceSteps(w.sources[0]),...sourceSteps(w.sources[1]),
      {t:"Bring the sources together. "+w.compare,s:"page"},
      {t:"Choose a question to carry. "+w.choices.map((c,i)=>"Option "+(i+1)+". "+c.question+" Your possible action: "+c.action).join(" "),s:"still",acts:choices,once:true},
      {t:"You may also choose the first question and review your invitation. Nothing is sent until you choose to share it.",s:"page",
       go:"Carry the selected question to the family shelf",to:inviteURL(w,selection.get(w.id)||0)}
    ]);
  }
  const startListening = root.querySelector("#research-listen");
  startListening.hidden = false;
  startListening.addEventListener("click",()=>listen([{
    t:"Welcome to the Research Table. Choose a question. You will hear two source summaries and their evidence limits, then be invited to choose an action and a question for someone you love.",
    s:"head",once:true,
    acts:[...walks.values()].map(w=>({
      go:w.title,
      act:()=>{window.MTEyes?.close();show(w.id,true);hearWalk(w);}
    }))
  }]));
  for(const [id,p] of panels) {
    const w=walks.get(id);
    p.querySelectorAll("input[type=radio]").forEach(input=>{input.disabled=false;input.addEventListener("change",()=>select(id,Number(input.value)));});
    const play=p.querySelector("[data-hear-walk]");play.hidden=false;play.addEventListener("click",()=>hearWalk(w));
    p.querySelectorAll("[data-hear-source]").forEach(b=>{b.hidden=false;b.addEventListener("click",()=>listen(sourceSteps(w.sources[Number(b.dataset.hearSource)])));});
    const compare=p.querySelector("[data-hear-compare]");compare.hidden=false;compare.addEventListener("click",()=>listen([{t:"Bring the sources together. "+w.compare,s:"page"}]));
  }
  for (const tab of tabs) tab.addEventListener("click",e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();show(tab.dataset.researchChoice,true);
    history.replaceState(null,"",tab.hash);
  });
  const fromHash=()=>location.hash.startsWith("#research-")?location.hash.slice(10):"";
  window.addEventListener("hashchange",()=>{if(walks.has(fromHash()))show(fromHash(),true);});
  root.querySelector(".rt-privacy").hidden=false;
  remember.addEventListener("change",()=>{
    status.textContent=persist() ? (remember.checked?"Your selected walk and question will be remembered here.":"Saved walk cleared. Your family copies are unchanged.") : "Device storage is unavailable.";
  });
  root.querySelector("#research-forget").addEventListener("click",()=>{
    remember.checked=false;selection.clear();select(active,0,false);
    status.textContent=persist()?"Saved walk cleared. Your family copies are unchanged.":"Could not clear local storage.";
  });
  show(walks.has(fromHash())?fromHash():remember.checked?settings.walk:walks.keys().next().value,false,false);
})();
