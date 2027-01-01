/* Keep the independent reading fallback aligned to the current chapter, if
   recognized. No personal data, no network request beyond this file. */
(() => {
  const a=document.getElementById("plain-edition");
  if(!a)return;
  const base=a.href, sections=(a.dataset.sections||"").split(" ").sort((x,y)=>y.length-x.length);
  function update(){
    const h=location.hash.slice(1);
    const id=sections.find(s=>s && (h===s || new RegExp("^"+s+"-p[0-9]+$").test(h)));
    a.href=id?base+id+".html"+(h!==id?"#"+h:""):base;
  }
  update();addEventListener("hashchange",update);
})();
