/* The books, made to be held. Used by the library.
   Bundle with esbuild into assets/ (see README). Uses three.js (MIT). */
import {WebGLRenderer,Scene,PerspectiveCamera,Group,Mesh,PlaneGeometry,BoxGeometry,BufferGeometry,BufferAttribute,MeshPhysicalMaterial,MeshStandardMaterial,MeshBasicMaterial,CanvasTexture,SRGBColorSpace,NeutralToneMapping,PMREMGenerator,Color,DirectionalLight,AmbientLight,BackSide,DoubleSide,FrontSide} from "three";
export const W=6,H=9,calm=matchMedia("(prefers-reduced-motion:reduce)").matches;
const CREAM="#fbefdc",GOLD="#e2b56c";
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);
const cv=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return[c,c.getContext("2d",{willReadFrequently:true})]};
const T=(c,srgb=true)=>{const t=new CanvasTexture(c);if(srgb)t.colorSpace=SRGBColorSpace;t.anisotropy=8;return t};
const image=url=>new Promise((ok,no)=>{const i=new Image();i.crossOrigin="anonymous";i.onload=()=>ok(i);i.onerror=no;i.src=url});
export const fonts=Promise.all(['400 40px Marcellus','400 40px "EB Garamond"','italic 400 40px "EB Garamond"'].map(f=>document.fonts.load(f))).catch(()=>{});
/* cloth: the ground for every face this file draws itself */
function cloth(w,h,col){const[c,x]=cv(w,h);x.fillStyle=col;x.fillRect(0,0,w,h);
  for(let i=0;i<w;i+=3){x.fillStyle=`rgba(255,255,255,${.012+Math.random()*.022})`;x.fillRect(i,0,1,h)}for(let i=0;i<h;i+=3){x.fillStyle=`rgba(0,0,0,${.03+Math.random()*.05})`;x.fillRect(0,i,w,1)}
  const g=x.createRadialGradient(w/2,h*.42,h*.1,w/2,h/2,h*.72);g.addColorStop(0,"rgba(255,235,200,.10)");g.addColorStop(1,"rgba(0,0,0,.42)");x.fillStyle=g;x.fillRect(0,0,w,h);return[c,x]}
function lines(x,text,max){const out=[];let l="";for(const w of String(text).split(/\s+/)){const t=l?l+" "+w:w;if(x.measureText(t).width>max&&l){out.push(l);l=w}else l=t}if(l)out.push(l);return out}
function fit(x,text,font,size,max,rows){let L;for(;;){x.font=font.replace("$",size+"px");L=lines(x,text,max);if((L.length<=rows&&L.every(l=>x.measureText(l).width<=max))||size<24)return[L,size];size-=3}}
function spaced(x,t,cx,y,ls){const w=[...t].reduce((a,c)=>a+x.measureText(c).width+ls,-ls);let p=cx-w/2;x.textAlign="left";for(const c of t){x.fillText(c,p,y);p+=x.measureText(c).width+ls}x.textAlign="center"}
function front(b){const w=800,h=1200,[c,x]=cloth(w,h,b.cloth);x.textAlign="center";x.strokeStyle=GOLD;x.lineWidth=3;x.strokeRect(48,48,w-96,h-96);x.lineWidth=1;x.strokeRect(60,60,w-120,h-120);
  x.fillStyle=CREAM;const[L,s]=fit(x,b.title,"400 $ Marcellus",96,w-190,5);let y=h*.36-(L.length-1)*s*.56;for(const l of L){x.fillText(l,w/2,y);y+=s*1.12}
  x.fillStyle=GOLD;x.fillRect(w/2-60,y-s*.35,120,3);if(b.subtitle){x.font='italic 400 36px "EB Garamond"';let yy=y+40;for(const l of lines(x,b.subtitle,w-220)){x.fillText(l,w/2,yy);yy+=44}}
  x.fillStyle=CREAM;const[A,z]=fit(x,b.by||"",'400 $ "EB Garamond"',44,w-190,2);A.forEach((l,i)=>x.fillText(l,w/2,h*.86+i*z*1.1));return c}
function spine(b,t){const h=1200,w=Math.max(60,Math.round(h*t/H)),[c,x]=cloth(w,h,b.cloth);x.save();x.translate(w/2,0);x.rotate(Math.PI/2);x.textBaseline="middle";x.fillStyle=CREAM;
  const[,s]=fit(x,b.title,b.kind==="home"?'italic 400 $ "EB Garamond"':"400 $ Marcellus",Math.min(62,w*.5),700,1);x.textAlign="left";x.fillText(b.title,b.vol?150:90,0);x.fillStyle=GOLD;x.textAlign="right";x.font=`400 ${Math.min(34,w*.28)}px "EB Garamond"`;x.fillText(b.short||"",h-80,0);x.restore();
  x.fillStyle=GOLD;for(const y of[46,54,h-50,h-42])x.fillRect(0,y,w,2);if(b.vol){x.textAlign="center";x.font=`400 ${w*.3}px Marcellus`;x.fillText(b.vol,w/2,110)}return c}
function back(b){const w=800,h=1200,[c,x]=cloth(w,h,b.cloth);x.textAlign="left";let y=130;x.fillStyle=GOLD;x.font="400 22px Marcellus";if(b.kicker){x.fillText(b.kicker.toUpperCase(),84,y);y+=66}
  x.fillStyle=CREAM;const[L,s]=fit(x,b.backTitle||b.title,"400 $ Marcellus",54,w-168,3);for(const l of L){x.fillText(l,84,y);y+=s*1.16}y+=18;let z=33,A;for(;;){x.font=`400 ${z}px "EB Garamond"`;A=lines(x,b.about,w-168);if(A.length*z*1.4<h-y-190||z<19)break;z--}for(const l of A){x.fillText(l,84,y);y+=z*1.4}
  x.fillStyle=GOLD;x.fillRect(84,h-150,w-168,2);x.font='400 28px "EB Garamond"';x.fillText(b.foot||"",84,h-100);return c}
/* gilt: read the light lettering on a face and give it a little metal */
function gilt(src,type,bands){const w=400,h=600,[c,x]=cv(w,h);x.drawImage(type||src,0,0,w,h);let d;try{d=x.getImageData(0,0,w,h)}catch(e){return null}const p=d.data;
  for(let i=0;i<p.length;i+=4){const yy=(i/4/w|0)/h,on=!bands||bands.some(b=>yy>=b[0]&&yy<=b[1]),m=on?clamp((p[i]*.6+p[i+1]*.4-(type?40:135))/70,0,1):0;p[i]=255;p[i+1]=158-m*92;p[i+2]=m*(type?120:105);p[i+3]=255}x.putImageData(d,0,0);return T(c,false)}
const face=(map,g)=>new MeshPhysicalMaterial({map,roughness:g?1:.62,metalness:g?1:0,roughnessMap:g||null,metalnessMap:g||null,clearcoat:.2,clearcoatRoughness:.4});
function edge(vertical){const[c,x]=cv(vertical?64:512,vertical?512:64);x.fillStyle="#d9a759";x.fillRect(0,0,c.width,c.height);for(let i=0;i<(vertical?64:64);i++){x.fillStyle=`rgba(${Math.random()<.5?"70,38,8":"255,232,180"},${.08+Math.random()*.3})`;vertical?x.fillRect(i,0,1,512):x.fillRect(0,i,512,1)}return T(c)}
let shared;const share=()=>shared||(shared=(()=>{const g=t=>new MeshStandardMaterial({map:t,metalness:.72,roughness:.38});const[p,x]=cv(256,384);x.fillStyle="#260b29";x.fillRect(0,0,256,384);x.strokeStyle="#6f3f63";x.lineWidth=2;for(let r=0;r<16;r++)for(let i=0;i<9;i++){const X=i*32-8,Y=r*24;x.beginPath();x.moveTo(X,Y+20);x.lineTo(X+16,Y+5);x.lineTo(X+32,Y+20);x.stroke()}
  return{side:g(edge(true)),ends:g(edge(false)),end:new MeshStandardMaterial({map:T(p),roughness:.8}),blank:new MeshStandardMaterial({color:"#fbf6ea",roughness:.95}),
  ribbon:new MeshStandardMaterial({color:"#7a1f52",roughness:.5,side:DoubleSide})}})());
function round(t){const n=16,P=[],U=[],I=[];for(let i=0;i<=n;i++){const u=i/n,a=(u-.5)*Math.PI*.92;for(const y of[-H/2,H/2]){P.push(-W/2-.17*Math.cos(a)+.02,y,t/2*Math.sin(a)/Math.sin(Math.PI*.46));U.push(u,y>0?1:0)}if(i<n){const k=i*2;I.push(k,k+2,k+1,k+1,k+2,k+3)}}
  const g=new BufferGeometry();g.setAttribute("position",new BufferAttribute(new Float32Array(P),3));g.setAttribute("uv",new BufferAttribute(new Float32Array(U),2));g.setIndex(I);g.computeVertexNormals();return g}
const SEG=22,LW=W-.18,LH=H-.24;
export class Book{
  constructor(b){this.b=b;const t=this.t=clamp((b.pages||430)*.00228,.62,1.25),S=share(),B=.085,g=this.root=new Group();this.body=new Group();g.add(this.body);
    this.cov=new MeshPhysicalMaterial({color:b.cloth,roughness:.65,clearcoat:.16});this.spn=new MeshPhysicalMaterial({color:b.cloth,roughness:.6,clearcoat:.25});this.bak=new MeshPhysicalMaterial({color:b.cloth,roughness:.65,clearcoat:.2});
    const rim=new MeshStandardMaterial({color:new Color(b.cloth).multiplyScalar(.8),roughness:.7}),box=new BoxGeometry(W,H,B);
    this.backB=new Mesh(box,[rim,rim,rim,rim,S.end,this.bak]);this.backB.position.z=-t/2+B/2;
    this.lid=new Group();this.lid.position.set(-W/2,0,t/2-B);this.frontB=new Mesh(box,[rim,rim,rim,rim,this.cov,S.end]);this.frontB.position.set(W/2,0,B/2);this.lid.add(this.frontB);
    this.spine=new Mesh(round(t),this.spn);const inn=new Mesh(this.spine.geometry,rim.clone());inn.material.side=BackSide;
    this.top=S.blank;const bt=t-B*2-.01;this.block=new Mesh(new BoxGeometry(LW,LH,bt),[S.side,S.blank,S.ends,S.ends,S.blank,S.blank]);this.block.position.set(-.06,0,0);
    const rb=new PlaneGeometry(.17,1.5,1,8),p=rb.attributes.position;for(let i=0;i<p.count;i++){const k=(.75-p.getY(i))/1.5;p.setZ(i,Math.sin(k*3)*.10)}rb.computeVertexNormals();this.ribbon=new Mesh(rb,S.ribbon);this.ribbon.position.set(-W/2+1,-H/2-.45,0);
    this.body.add(this.backB,this.lid,this.spine,inn,this.block,this.ribbon);this.yaw=0;this.pitch=0;this.vy=0;this.vp=0;this.open=0;this.openTo=0;this.leaves=[];this.at=0;g.traverse(o=>{o.userData.book=this})}
  async load(){await fonts;const b=this.b,put=(m,map,g)=>{m.color.set("#fff");m.map=map;m.emissiveMap=map;m.emissive.set("#fff");m.emissiveIntensity=.36;if(g){m.roughnessMap=m.metalnessMap=g;m.roughness=m.metalness=1}m.needsUpdate=true};
    const d=b.faces;const draw=()=>{const s=spine(b,this.t);put(this.spn,T(s),gilt(s));if(b.kind!=="press"||!b.back){const k=back(b);put(this.bak,T(k),gilt(k))}};
    if(d){const f=async(m,n)=>{const[i,t]=await Promise.all([image(d+n+".webp"),image(d+n+"-type.webp")]);const x=new CanvasTexture(i);x.colorSpace=SRGBColorSpace;x.anisotropy=8;put(m,x,gilt(i,t))};await Promise.all([f(this.cov,"front"),f(this.spn,"spine"),f(this.bak,"back")]).catch(()=>{const c=front(b);put(this.cov,T(c),gilt(c));draw()})}
    else{draw();let i=null;if(b.cover)try{i=await image(b.cover)}catch(e){}if(i){const x=new CanvasTexture(i);x.colorSpace=SRGBColorSpace;x.anisotropy=8;put(this.cov,x,gilt(i,null,b.bands))}else{const c=front(b);put(this.cov,T(c),gilt(c))}
      if(b.back)try{const k=await image(b.back),x=new CanvasTexture(k);x.colorSpace=SRGBColorSpace;put(this.bak,x,gilt(k))}catch(e){const k=back(b);put(this.bak,T(k),gilt(k))}}
    this.ready=true;return this}
  async paper(){if(this.leaves.length||!this.b.leaf)return;const pg=n=>new MeshStandardMaterial({color:"#fbf6ea",roughness:.92}),set=(m,n)=>image(this.b.leaf+n+".webp").then(i=>{const x=new CanvasTexture(i);x.colorSpace=SRGBColorSpace;x.anisotropy=8;m.map=x;m.emissiveMap=x;m.emissive.set("#fff3df");m.emissiveIntensity=.16;m.color.set("#fffaf0");m.needsUpdate=true}).catch(()=>{});
    const jobs=[];for(let i=0;i<5;i++){const g=new PlaneGeometry(LW,LH,SEG,1),a=pg(),z=pg();z.side=BackSide;const gb=g.clone(),u=gb.attributes.uv;for(let k=0;k<u.count;k++)u.setX(k,1-u.getX(k));gb.setAttribute("position",g.attributes.position);gb.setAttribute("normal",g.attributes.normal);const l=new Group();l.add(new Mesh(g,a),new Mesh(gb,z));l.traverse(o=>{o.userData.book=this;o.frustumCulled=false});this.body.add(l);this.leaves.push({g,l,t:0,to:0,i});this.bend(this.leaves[i]);jobs.push(set(a,3+i*2),set(z,4+i*2))}
    const m=pg();this.block.material=this.block.material.slice();this.block.material[4]=m;jobs.push(set(m,13));await Promise.all(jobs.slice(0,2))}
  bend(L){const p=L.g.attributes.position,t=L.t,n=SEG+1,z0=this.t/2-.088+mix((5-L.i)*.004,.012+L.i*.004,t),th=Math.PI*.955*t,k=Math.sin(Math.PI*t)*1.15,ds=LW/SEG;let x=-W/2+.03,z=z0;for(let i=0;i<n;i++){if(i){const s=(i-.5)/SEG,a=Math.max(0,th-k*s*(1.2-t*.6));x+=Math.cos(a)*ds;z+=Math.sin(a)*ds}for(let r=0;r<2;r++)p.setXYZ(i+r*n,x,r?-LH/2:LH/2,z)}p.needsUpdate=true;L.g.computeVertexNormals();L.l.visible=this.open>.02||t>0}
  leaf(d){const n=clamp(this.at+d,0,this.leaves.length);this.at=n;this.leaves.forEach((l,i)=>l.to=i<n?1:0);return n}
  step(dt){const e=1-Math.exp(-dt*3.4);this.open+=(this.openTo-this.open)*e;if(Math.abs(this.openTo-this.open)<.0008)this.open=this.openTo;const o=ease(clamp(this.open,0,1));this.lid.rotation.y=-Math.PI*.963*o;this.body.position.x=W/2*.94*o;
    for(const l of this.leaves){const w=l.t;l.t+=clamp(l.to-l.t,-dt*.95,dt*.95);if(l.t!==w||(this.open!==this._o))this.bend({...l,t:ease(l.t)})}this._o=this.open;this.ribbon.rotation.z=clamp(-this.vy*.05,-.5,.5);
    return this.open!==this.openTo||this.leaves.some(l=>l.t!==l.to)}
}
/* a dark studio with a few soft windows, for the gilt to catch */
export function studio(r){const s=new Scene(),add=(x,y,z,w,h,c,k)=>{const m=new Mesh(new PlaneGeometry(w,h),new MeshBasicMaterial({color:new Color(c).multiplyScalar(k),side:DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};s.background=new Color("#0c0710");
  add(-6,5,5,5,3,"#ffe2b4",7);add(7,2,4,1.6,7,"#ffd9a0",6);add(0,8,0,8,5,"#fff1dc",3.2);add(-7,-1,-3,3,6,"#c9b8ff",1);add(6,-4,-6,5,4,"#ffb070",2.4);add(0,0,9,3,3,"#fff4e4",1.1);const p=new PMREMGenerator(r),e=p.fromScene(s,.035).texture;p.dispose();return e}
export function renderer(o){const r=new WebGLRenderer({antialias:true,alpha:true,powerPreference:"high-performance",...o});r.toneMapping=NeutralToneMapping;r.toneMappingExposure=1;return r}
