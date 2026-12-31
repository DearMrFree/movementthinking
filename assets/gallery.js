// The edition's vector redrawings supply the same five artworks to each room.
(() => {
  const works = [...document.querySelectorAll("#mandela figure")];
  let frames;
  window.libraryGalleryFrames = () => frames ||= Promise.all(works.map(async figure => {
    const title = figure.querySelector("figcaption").textContent;
    const img = new Image();
    img.src = figure.querySelector("img").src;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 720; c.height = 640;
    const ctx = c.getContext("2d");
    const gold = ctx.createLinearGradient(0,0,720,640);
    ["#613d1c","#f8dea2","#9d6d32","#edd197","#624421"].forEach((color,i)=>gold.addColorStop(i/4,color));
    ctx.fillStyle = gold; ctx.fillRect(0,0,720,640);
    ctx.fillStyle = "#30251e"; ctx.fillRect(9,9,702,622);
    ctx.fillStyle = gold; ctx.fillRect(13,13,694,614);
    ctx.fillStyle = "#f6efde"; ctx.fillRect(22,22,676,596);
    const ratio = Number(figure.dataset.ratio);
    const w = Math.min(550,400*ratio), h = w/ratio;
    ctx.drawImage(img,(720-w)/2,250-h/2,w,h);
    ctx.fillStyle = "#6c512b"; ctx.fillRect(310,487,100,2);
    ctx.fillStyle = "#2d2620";ctx.textAlign="center";ctx.font="44px Georgia, serif";ctx.fillText(title,360,557);
    return c;
  })).catch(error => { frames = undefined; throw error; });
})();
