/* My Father's Library: a round stone room that turns. Twelve books, and a thirteenth place for the visitor's own. */
import {SRGBColorSpace,Scene,PerspectiveCamera,Mesh,CylinderGeometry,RingGeometry,PlaneGeometry,CircleGeometry,ShaderMaterial,MeshBasicMaterial,MeshStandardMaterial,CanvasTexture,Raycaster,Vector2,Vector3,Color,DirectionalLight,AmbientLight,PointLight,BackSide,AdditiveBlending,Points,BufferGeometry,BufferAttribute,PointsMaterial,FrontSide} from "three";
import {Book,studio,renderer,clamp,mix,ease,calm,fonts} from "./books3d.js";
const $=(q,r)=>(r||document).querySelector(q),all=(q,r)=>[...(r||document).querySelectorAll(q)],TAU=Math.PI*2;
const data=JSON.parse($("#shelfdata").textContent),N=data.length+1,KEY="mtlib:",MV=["Soul","Brain","Heart","Muscles","Nerves"];
const get=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(KEY+k));return v==null?d:v}catch(e){return d}},put=(k,v)=>{try{localStorage.setItem(KEY+k,JSON.stringify(v))}catch(e){}};
let done=get("done",[0,0,0,0,0]),mine=get("mine",null),guess=get("guess",{});
const yours=()=>mine?{slug:"yours",kind:"yours",title:mine.title,by:mine.by||"",short:"",cloth:"#5a1f4e",pages:300,kicker:"The thirteenth book",about:mine.moved,backTitle:"What it set in motion",foot:mine.name||"",subtitle:""}:null;
const R=30,WR=34,SX=TAU*WR/(220*.0142),STONE=`
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.13+7.3;a*=.5;}return s;}
const float RH=.0232,C0=.2885,C1=.3465;
float jit(float i,float r){return (h2(vec2(i,r)+3.7)-.5)*.55;}
vec4 stone(vec2 q){
  if(q.y>C0&&q.y<C1){float mid=(C0+C1)*.5,up=step(mid,q.y),y=up>.5?q.y-mid:q.y-C0,hh=mid-C0;float t=(q.x+(up>.5?-y:y))/.0142,i=floor(t),f=t-i;
    return vec4(min(min(f,1.-f)*.0142*.71,min(y,hh-y)+.0008),i+up*91.,up+400.,1.);}
  float v=q.y>C1?q.y-C1:q.y-C0,r=floor(v/RH),f=v/RH-r;float w=.044+.034*h1(r+11.),t=q.x/w+h1(r)*9.,i=floor(t),a=i+jit(i,r),b=i+1.+jit(i+1.,r);
  if(t<a){b=a;i-=1.;a=i+jit(i,r);}else if(t>=b){a=b;i+=1.;b=i+1.+jit(i+1.,r);}
  return vec4(min(min(t-a,b-t)*w,min(f,1.-f)*RH),i,r+(q.y>C1?50.:0.),0.);}
float ht(vec2 q){vec2 wob=(vec2(ns(q*52.),ns(q*52.+9.))-.5)*.0034;vec4 s=stone(q+wob);float e=smoothstep(0.,s.w>.5?.0026:.0036,s.x);float g=fb(q*70.+s.yz*3.1)*.0036+ns(q*330.)*.0006;
  float tilt=(h2(s.yz)-.5)*.006+(q.x*(h2(s.yz+1.7)-.5)+q.y*(h2(s.yz+4.1)-.5))*.045;return e*(.0048+g+tilt*.35);}
`;
const wallMat=(oy,door)=>new ShaderMaterial({side:door?BackSide:FrontSide,uniforms:{L:{value:new Vector2()},T:{value:0},rise:{value:0},dawn:{value:0},dim:{value:1},oy:{value:oy},door:{value:door?1:0},lit:{value:0}},
  vertexShader:`varying vec2 q;uniform float oy;void main(){float a=atan(position.x,-position.z);q=vec2(a*${WR.toFixed(1)}/${SX.toFixed(4)},(position.y+oy)/${SX.toFixed(4)});gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`.replace("float a=atan(position.x,-position.z);","float a=(uv.x-.5)*6.2831853;"),
  fragmentShader:`precision highp float;varying vec2 q;uniform vec2 L;uniform float T,rise,dawn,dim,door,lit;`+STONE+`
void main(){float e=.0011,h=ht(q);vec3 n=normalize(vec3(h-ht(q+vec2(e,0)),h-ht(q+vec2(0,e)),e*1.15));vec4 s=stone(q);
  float tone=h2(s.yz+.3),gr=fb(q*70.+s.yz);vec3 alb=mix(vec3(.27,.215,.30),vec3(.66,.585,.64),tone*.62+gr*.38);alb*=mix(.16,1.,smoothstep(0.,.0026,s.x));if(s.w>.5)alb*=1.12;
  const float P=3.124;float lx=mod(q.x-L.x+P*.5,P)-P*.5;vec3 l=vec3(-lx,L.y-q.y,.13);float d2=dot(l,l);vec3 ld=l/sqrt(d2);float dif=max(dot(n,ld),0.),fall=1./(1.+d2*17.);
  vec3 warm=vec3(1.,.70,.40);vec3 c=alb*vec3(.085,.034,.112)*(.8+.5*n.y);c+=alb*warm*dif*fall*2.5*rise;c+=alb*vec3(.20,.13,.36)*max(dot(n,normalize(vec3(-.5,.75,.45))),0.)*.28;
  c+=alb*warm*(.22+.5*max(dot(n,normalize(vec3(.2,.7,.5))),0.))*dawn*.55;
  if(s.w>.5){float wave=.5+.5*sin(q.x*5.-T*.55),seam=exp(-s.x*900.);c+=vec3(1.,.66,.30)*seam*(.30+.8*wave*wave*wave+dawn*1.9)*rise;}
  vec3 sunC=vec3(0.);float insd=0.;if(door>.5){float dx=P*.5-abs(q.x),wd=mix(.040,.060,lit),top=.262;float jag=(ns(vec2(floor((q.y-C0)/RH)*3.1,2.))-.5)*.006;vec2 k=vec2(dx-wd-jag,q.y-top);
    float o=length(max(k,0.))+min(max(k.x,k.y),0.);float face=.35+.65*max(dot(n,normalize(vec3(sign(q.x)*.9*smoothstep(0.,.07,dx),-.35,.35))),0.);
    if(o>0.){c+=alb*vec3(1.,.62,.30)*exp(-o*15.)*2.2*face*rise;c+=vec3(1.,.70,.38)*(exp(-o*70.)*.5+exp(-o*14.)*.16+exp(-o*5.)*.07)*rise;}
    float ins=smoothstep(.0014,-.0014,o),gy=clamp((q.y-.05)/.2,0.,1.);sunC=mix(vec3(1.,.985,.94),vec3(1.,.80,.50),pow(gy,1.1))*mix(1.,.93,smoothstep(.3,1.,abs(dx/wd)));insd=ins*rise;}
  c*=dim;c=max(c,vec3(.0001));c=c/(1.+c*.32);c=pow(c,vec3(.80));c=mix(c,sunC,insd);c+=(h2(gl_FragCoord.xy+fract(T))-.5)*.012;gl_FragColor=vec4(c,1.);}`});
let r;const host=$("#room");
try{r=renderer({alpha:false,canvas:$("#hall")})}catch(e){}
if(r)start();else document.documentElement.classList.add("plain");
function start(){
document.documentElement.classList.add("live");
const sc=new Scene(),cam=new PerspectiveCamera(36,1,.5,200),oy=11;r.setClearColor("#140616",1);r.autoClear=false;sc.environment=studio(r);sc.environmentIntensity=.5;
/* seam and doorway sit at the thirteenth place: uv.x 0/1 */
const wm=wallMat(oy,true),wall=new Mesh(new CylinderGeometry(WR,WR,56,180,1,true),wm);wall.position.y=6;wm.uniforms.oy.value=6+oy;sc.add(wall);
const lm=wallMat(oy,false),ledge=new Mesh(new CylinderGeometry(25.4,25.4,16,160,1,true),lm);lm.uniforms.oy.value=-13+oy;ledge.position.y=-13;lm.side=BackSide;sc.add(ledge);
const topm=new MeshStandardMaterial({color:"#4b3947",roughness:.55,metalness:.05}),top=new Mesh(new RingGeometry(25.4,34.2,160,1),topm);top.rotation.x=-Math.PI/2;top.position.y=-5;sc.add(top);
const lip=new Mesh(new CylinderGeometry(25.42,25.42,.42,160,1,true),new MeshStandardMaterial({color:"#b98848",roughness:.4,metalness:.55,side:BackSide}));lip.position.y=-5.2;sc.add(lip);
const amb=new AmbientLight("#cbb4ff",.22),key=new DirectionalLight("#fff3e2",1.6),torch=new PointLight("#ffd3a0",170,0,1.9),sun=new PointLight("#ffc98a",330,0,2);for(const l of[amb,key,torch,sun])l.layers.enable(1);sc.add(amb,key,key.target,torch,sun);
/* CylinderGeometry: u=0 at +z, growing toward +x. The door is at u=0, and the shelf runs to the right from it, so the thirteenth place is the door itself. */
const ang=k=>-((k+1)%N)/N*TAU,dir=a=>new Vector3(Math.sin(a),0,Math.cos(a));sun.position.copy(dir(ang(N-1)).multiplyScalar(31)).setY(1);
const blob=(()=>{const c=document.createElement("canvas");c.width=c.height=128;const x=c.getContext("2d"),g=x.createRadialGradient(64,64,4,64,64,62);g.addColorStop(0,"rgba(0,0,0,.85)");g.addColorStop(1,"rgba(0,0,0,0)");x.fillStyle=g;x.fillRect(0,0,128,128);return new CanvasTexture(c)})();
// Hang the five drawings above successive books, facing the room's centre.
window.libraryGalleryFrames().then(frames => frames.forEach((canvas, k) => {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const panel = new Mesh(new PlaneGeometry(7.8, 6.93), new MeshBasicMaterial({map:texture, toneMapped:false}));
  panel.position.copy(dir(ang(k + .5)).multiplyScalar(33.4)).setY(4.5);
  panel.lookAt(0, panel.position.y, 0);
  sc.add(panel);
})).catch(() => {});
const slots=[];function place(d,k){const b=new Book(d),a=ang(k),s={b,d,k,a,h:0,lift:0,home:dir(a).multiplyScalar(R)};s.sh=new Mesh(new PlaneGeometry(9,5),new MeshBasicMaterial({map:blob,transparent:true,depthWrite:false}));s.sh.rotation.set(-Math.PI/2,0,a);s.sh.position.copy(s.home).setY(-4.98);sc.add(b.root,s.sh);slots[k]=s;b.load();return s}
data.forEach(place);if(mine)place(yours(),N-1);
/* the room falls back when a book is in the visitor's hands */
const veil=new Mesh(new PlaneGeometry(160,90),new MeshBasicMaterial({color:"#12040f",transparent:true,opacity:0,depthWrite:false,depthTest:false}));veil.renderOrder=5;cam.add(veil);veil.position.z=-20;sc.add(cam);
/* dust in the light */
const PN=calm?0:260,pg=new BufferGeometry(),pp=new Float32Array(PN*3),ps=[];for(let i=0;i<PN;i++){const a=Math.random()*TAU,d=14+Math.random()*15;pp.set([Math.sin(a)*d,Math.random()*22-7,Math.cos(a)*d],i*3);ps.push([.15+Math.random()*.5,Math.random()*9])}pg.setAttribute("position",new BufferAttribute(pp,3));
const dot=(()=>{const c=document.createElement("canvas");c.width=c.height=32;const x=c.getContext("2d"),g=x.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,"rgba(255,225,170,1)");g.addColorStop(1,"rgba(255,200,120,0)");x.fillStyle=g;x.fillRect(0,0,32,32);return new CanvasTexture(c)})();
const dust=new Points(pg,new PointsMaterial({map:dot,size:.17,transparent:true,depthWrite:false,blending:AdditiveBlending,opacity:.7}));sc.add(dust);
/* the room turns: view is the angle looked at */
const near=(a,b)=>b+Math.round((a-b)/TAU)*TAU;let view=ang(0)+.5,vv=0,goal=ang(0),held=null,D=8,dimT=1,dim=1,dawn=done.every(Boolean)?1:0,ptr=new Vector2(0,.1),aim=new Vector2(0,.1),seen=true,wideUI=true,active=-1,spun=0;
const cap=$("#cap"),panel=$("#panel"),say=$("#saylive");
function size(){const w=host.clientWidth,h=host.clientHeight;r.setPixelRatio(Math.min(devicePixelRatio||1,quality));r.setSize(w,h,false);cam.aspect=w/h;wideUI=w>=900;const need=wideUI?0:12.5,t=Math.tan(cam.fov*Math.PI/360);D=clamp(need/2/(t*cam.aspect)-R,9,23);cam.updateProjectionMatrix()}
let quality=matchMedia("(pointer:coarse)").matches?1.6:1.75;size();addEventListener("resize",size);
/* hands */
const ray=new Raycaster();ray.layers.enableAll();function hit(e){const q=host.getBoundingClientRect();ray.setFromCamera(new Vector2((e.clientX-q.left)/q.width*2-1,-(e.clientY-q.top)/q.height*2+1),cam);const L=ray.intersectObjects(slots.filter(Boolean).map(s=>s.b.root),true);if(L[0])return slots.find(s=>s&&s.b===L[0].object.userData.book);
  const w=ray.intersectObject(wall)[0];if(w&&!mine){const a=Math.atan2(w.point.x,w.point.z);if(Math.abs(a-near(a,0)-0)<.14&&w.point.y>-6&&w.point.y<9)return"door"}return null}
const pts=new Map();let mv=0,tm=0,pinch=0,zoom=1,hov=null;const cvs=$("#hall");
cvs.addEventListener("pointerdown",e=>{pts.set(e.pointerId,[e.clientX,e.clientY]);cvs.setPointerCapture(e.pointerId);mv=0;tm=e.timeStamp;vv=0;goal=null;if(held)held.b.vy=held.b.vp=0;if(pts.size===2){const[a,b]=[...pts.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1])/zoom}});
cvs.addEventListener("pointermove",e=>{const q=host.getBoundingClientRect();aim.set((e.clientX-q.left)/q.width*2-1,-(e.clientY-q.top)/q.height*2+1);const p=pts.get(e.pointerId);if(!p){if(e.pointerType==="mouse"){const h=held?null:hit(e);hov=h&&h!=="door"?h:null;cvs.style.cursor=held?"grab":h?"pointer":"grab"}return}
  const dx=e.clientX-p[0],dy=e.clientY-p[1],dt=Math.max(8,e.timeStamp-tm);p[0]=e.clientX;p[1]=e.clientY;tm=e.timeStamp;mv+=Math.abs(dx)+Math.abs(dy);cvs.style.cursor="grabbing";
  if(pts.size===2){const[a,b]=[...pts.values()];zoom=clamp(Math.hypot(a[0]-b[0],a[1]-b[1])/pinch,.8,2.2);return}
  if(held){const b=held.b;b.yaw+=dx*.0095;spun+=dx*.0095;b.pitch=clamp(b.pitch+dy*.006,-1.1,1.1);b.vy=mix(b.vy,dx*9.5/dt,.5);b.vp=mix(b.vp,dy*6/dt,.5)}else{const k=1.25/host.clientHeight*(wideUI?1:1.15);view+=dx*k;vv=mix(vv,dx*k/dt*1000,.5)}});
const up=e=>{if(!pts.delete(e.pointerId))return;cvs.style.cursor="grab";if(e.type==="pointerup"&&mv<8&&!pts.size){const h=hit(e);if(held){if(h===held&&held.b.open>.5)turn(1)}else if(h==="door")ask();else if(h)take(h.k)}if(!held&&!pts.size){if(calm)vv=0;settle()}};
cvs.addEventListener("pointerup",up);cvs.addEventListener("pointercancel",up);
cvs.addEventListener("wheel",e=>{if(held){e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.8,2.2)}else if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){e.preventDefault();view-=e.deltaX*.0011;goal=null;clearTimeout(up.t);up.t=setTimeout(settle,160)}},{passive:false});
const slotAt=v=>{let k=Math.round(-v/TAU*N)-1;return((k%N)+N)%N};
function settle(){const land=view+vv*.55,k=slotAt(land);goal=near(land,ang(k))}
function go(d){if(held)return;const k=(slotAt(goal==null?view:goal)+d+N)%N;goal=near(view,ang(k));vv=0}
function label(k){if(k===active)return;active=k;const s=slots[k],d=s&&s.d;$("b",cap).textContent=d?d.title:"The thirteenth place";$("span",cap).textContent=d?(k===0?"The first book, at six":d.by):"This one is yours";$("#take").textContent=d?"Take it down":"Place your book"}
/* taking a book down */
function take(k){if(held&&held.k===k)return;if(held)back(false);const s=slots[k];if(!s)return ask();held=s;spun=0;zoom=1;s.b.yaw=calm?0:-Math.PI*2*.999;s.spin=calm?0:1;s.b.pitch=0;s.b.vy=0;goal=near(view,s.a);dimT=0;did(0);fill(s);host.classList.add("holding");panel.hidden=false;$("h2",panel).focus({preventScroll:true});history.replaceState(null,"","#"+s.d.slug)}
function back(foc=true){if(!held)return;speechSynthesis&&speechSynthesis.cancel();held.b.openTo=0;held.b.leaf(-9);held=null;dimT=1;zoom=1;host.classList.remove("holding");panel.hidden=true;history.replaceState(null,"",location.pathname);if(foc)$("#take").focus({preventScroll:true})}
function turn(d){const b=held.b,n=b.leaf(d);$("#open").textContent=n>=5?"Close the book":"Turn the page";say.textContent=n>=5?"The last page shown here. Read on in the book itself.":"Page turned."}
const A=(t,h,c)=>{const a=document.createElement("a");a.href=h;a.textContent=t;if(c)a.className=c;return a},Bt=(t,f,c)=>{const b=document.createElement("button");b.type="button";b.textContent=t;b.onclick=f;if(c)b.className=c;return b};
function fill(s){const d=s.d;$("h2",panel).textContent=d.title;$("#psub").textContent=d.subtitle||"";$("#psub").hidden=!d.subtitle;$("#pby").textContent=[d.by,d.status].filter(Boolean).map(x=>x.replace(/\.$/,"")).join(". ");$("#pabout").textContent=d.about;
  const w=$("#pways");w.textContent="";if(d.leaf){const o=Bt("Open it",()=>{const b=s.b;if(b.openTo&&b.at>=5){b.openTo=0;b.leaf(-9);o.textContent="Open it";return}if(!b.openTo){b.yaw=near(b.yaw,0);b.home0=true;b.paper();b.openTo=1;b.vy=0;o.textContent="Turn the page";did(3)}else turn(1)},"btn");o.id="open";w.append(o)}
  if(d.read)w.append(A(d.readText||"Read it here",d.read,d.leaf?"":"btn"));if(d.press)w.append(A("See it at stanfordpress.org",d.press,"btn"));if(d.sample)w.append(A("Read a sample",d.sample));
  w.append(Bt("Hear it",()=>hear(d)));if(d.kind==="yours")w.append(Bt("Change your book",()=>{back(false);ask()}));
  $("#pguess").hidden=d.kind==="yours";const g=guess[d.slug];$("#gform").hidden=!!g;$("#gsaid").hidden=!g;$("#gsaid").textContent=g?"You went first: “"+g+"”":""}
$("#gform").addEventListener("submit",e=>{e.preventDefault();const v=$("#ginput").value.trim();if(!v||!held)return;guess[held.d.slug]=v;put("guess",guess);$("#ginput").value="";fill(held);did(1)});
function hear(d){did(2);if(!window.speechSynthesis)return;if(speechSynthesis.speaking){speechSynthesis.cancel();return}const u=new SpeechSynthesisUtterance([d.title,d.subtitle,d.by&&"By "+d.by,d.look,d.about].filter(Boolean).join(". "));u.rate=.94;speechSynthesis.speak(u)}
function faceTo(y){if(!held)return;const b=held.b;b.vy=0;held.spin=0;b.to=near(b.yaw,y);b.pitchTo=0}
all("[data-face]").forEach(b=>b.onclick=()=>{if(held&&held.b.openTo){held.b.openTo=0;held.b.leaf(-9);const o=$("#open");if(o)o.textContent="Open it"}faceTo({front:0,spine:Math.PI/2,back:Math.PI}[b.dataset.face]);say.textContent={front:"Front cover. "+(held.d.look||held.d.title),spine:"Spine.",back:"Back cover. "+held.d.about}[b.dataset.face]});
$("#spin").onclick=()=>{if(held){delete held.b.to;held.b.vy=calm?0:7.5;if(calm)faceTo(held.b.yaw+Math.PI/2);spun+=calm?1.6:0}};$("#putback").onclick=()=>back();$("#prev").onclick=()=>go(-1);$("#next").onclick=()=>go(1);$("#take").onclick=()=>take(slotAt(goal==null?view:goal));
addEventListener("keydown",e=>{if(/INPUT|TEXTAREA/.test(e.target.tagName)||$("#yours").open||scrollY>innerHeight*.6)return;if(e.key==="Escape"&&held)back();else if(e.key==="ArrowRight"){e.preventDefault();held?(delete held.b.to,held.b.vy=calm?0:held.b.vy+1.6,held.b.yaw+=calm?.4:0):go(1)}else if(e.key==="ArrowLeft"){e.preventDefault();held?(delete held.b.to,held.b.vy=calm?0:held.b.vy-1.6,held.b.yaw-=calm?.4:0):go(-1)}});
/* five movements, each made by the visitor */
const LINE=["Something here draws you. Take that book down.","Go first. Before you open it, say what you expect.","Let it speak before you answer. Hear a book, or read its back.","Move it. Open a book, or spin it all the way round.","Answer. The thirteenth place is for the book that moved you."];
function trail(){all("#trail li").forEach((l,i)=>{l.classList.toggle("on",!!done[i]);$("em",l).textContent=done[i]?", made":""});const n=done.findIndex(x=>!x);$("#line").textContent=n<0?"Soul, brain, heart, muscles, nerves. You moved, and the library answered.":LINE[n];$("#after").hidden=n>=0;host.classList.toggle("whole",n<0)}
function did(i){if(done[i])return;done[i]=1;put("done",done);trail();const l=all("#trail li")[i];l.classList.add("new");setTimeout(()=>l.classList.remove("new"),1800);say.textContent=MV[i]+". Movement made."}
trail();$("#again").onclick=()=>{done=[0,0,0,0,0];put("done",done);trail()};
/* the thirteenth book */
const dlg=$("#yours"),F=$("#yform");function ask(){if(mine){F.title.value=mine.title;F.by.value=mine.by||"";F.moved.value=mine.moved;F.who.value=mine.name||""}$("#yout").hidden=!mine;dlg.showModal()}
F.addEventListener("submit",e=>{e.preventDefault();const t=F.title.value.trim(),m=F.moved.value.trim();if(!t||!m)return;mine={title:t.slice(0,90),by:F.by.value.trim().slice(0,60),moved:m.slice(0,320),name:F.who.value.trim().slice(0,60)};put("mine",mine);dlg.close();const o=slots[N-1];if(o)sc.remove(o.b.root,o.sh);const s=place(yours(),N-1);s.drop=calm?0:1;goal=near(view,ang(N-1));active=-1;did(4)});
$("#yshut").onclick=()=>dlg.close();$("#yout").onclick=()=>{mine=null;put("mine",null);const o=slots[N-1];if(o){sc.remove(o.b.root,o.sh);slots[N-1]=null}active=-1;F.reset();dlg.close()};
all("[data-take]").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();host.scrollIntoView();const k=data.findIndex(d=>d.slug===a.dataset.take);goal=near(view,ang(k));take(k)}));
/* time */
let last=0,t0=performance.now(),slow=0;const P0=new Vector3(),P1=new Vector3(),X=new Vector3(),look=new Vector3();
new IntersectionObserver(e=>{seen=e[0].isIntersecting;last=0}).observe(host);cvs.addEventListener("webglcontextlost",e=>{e.preventDefault();document.documentElement.classList.remove("live");document.documentElement.classList.add("plain")});
function frame(now){requestAnimationFrame(frame);if(!seen||document.hidden)return;const raw=last?now-last:16,dt=Math.min(.05,raw/1000);if(last&&raw<400){slow=slow*.94+(raw>40?1:0)*.06;if(slow>.75&&quality>.8){quality*=.8;slow=0;size()}}last=now;const T=(now-t0)/1000,k3=1-Math.exp(-dt*3.2);
  if(!pts.size){if(goal!=null){view+=(goal-view)*(1-Math.exp(-dt*(held?4.4:3.1)));vv=0}else{view+=vv*dt;vv*=Math.exp(-dt*1.8)}}
  const pl=X.set(Math.cos(view),0,-Math.sin(view)).clone();look.copy(dir(view));cam.position.copy(look).multiplyScalar(-D).setY(1.1);cam.lookAt(look.x*R,wideUI?-1.7:-1.2,look.z*R);cam.updateMatrixWorld();
  dim=mix(dim,dimT,k3);const dg=done.every(Boolean)?1:0;dawn+=(dg-dawn)*(1-Math.exp(-dt*.6));ptr.lerp(aim,1-Math.exp(-dt*5));if(calm)ptr.copy(aim);
  const half=Math.tan(cam.fov*Math.PI/360)*(D+WR),lx=ptr.x*half*cam.aspect,lyy=ptr.y*half+1;const la=view-Math.asin(clamp(lx/WR,-.95,.95)),rise=calm?1:1-Math.pow(1-clamp(T/2.8,0,1),3);
  veil.material.opacity=(1-dim)*.8;veil.visible=dim<.995;
  for(const m of[wm,lm]){const u=m.uniforms,uu=((la/TAU)%1+1)%1;u.L.value.set((uu-.5)*TAU*WR/SX,(lyy+oy)/SX);u.T.value=calm?3:T;u.rise.value=rise;u.dawn.value=dawn;u.lit.value=mine?.25:.6+.4*Math.sin(T*1.1)}
  torch.position.copy(look).multiplyScalar(R-13).addScaledVector(pl,-lx*.62).setY(clamp(lyy,-4,11));torch.intensity=170*rise*mix(.25,1,dim);key.position.copy(cam.position).addScaledVector(pl,9).setY(13);key.target.position.copy(look).multiplyScalar(R);key.intensity=(1.25+dawn*.6)*rise*mix(1.5,1,dim);amb.intensity=.3+dawn*.3;sc.environmentIntensity=(.42+dawn*.2)*rise;
  if(!held)label(slotAt(view));
  const HD=wideUI?22.5:27,hh=Math.tan(cam.fov*Math.PI/360)*HD;
  for(const s of slots){if(!s)continue;const b=s.b,h=s===held;s.h+=((h?1:0)-s.h)*(1-Math.exp(-dt*(h?3.6:4.2)));if(!h&&s.h<.0006)s.h=0;s.lift+=((hov===s&&!held?1:0)-s.lift)*(1-Math.exp(-dt*8));
    if(s.drop){s.drop=Math.max(0,s.drop-dt/1.7)}
    if(h&&!pts.size){if(b.to!=null){b.yaw+=(b.to-b.yaw)*(1-Math.exp(-dt*5));b.pitch*=Math.exp(-dt*5);if(Math.abs(b.to-b.yaw)<.002)delete b.to}else{if(s.spin){const g=-.42;b.yaw+=(g-b.yaw)*(1-Math.exp(-dt*2.1));if(Math.abs(g-b.yaw)<.01)s.spin=0}const v=b.vy*dt;b.yaw+=v;spun+=v;b.vy*=Math.exp(-dt*1.05);b.pitch+=b.vp*dt;b.vp*=Math.exp(-dt*3);b.pitch=clamp(b.pitch,-1.1,1.1);if(!b.vy||Math.abs(b.vy)<.3)b.pitch*=Math.exp(-dt*.9)}
      if(b.openTo){const g=near(b.yaw,0);b.yaw+=(g-b.yaw)*(1-Math.exp(-dt*3));b.pitch+=(.30-b.pitch)*(1-Math.exp(-dt*2.4))}
      const f=Math.abs(near(b.yaw,Math.PI)-b.yaw);s.bk=f<.7&&Math.abs(b.vy)<1?(s.bk||0)+dt:0;if(s.bk>2.4)did(2);if(Math.abs(spun)>TAU)did(3)}
    else if(h){delete b.to;s.spin=0}
    if(!h&&s.h===0&&!s.drop&&!s.lift&&!s._m&&b.ready===s._r&&Math.abs(near(view,s.a)-view)>1.6){b.root.visible=false;continue}b.root.visible=Math.abs(near(view,s.a)-view)<1.75||s.h>0;if(!b.root.visible)continue;
    s._m=b.step(dt);const e=ease(clamp(s.h,0,1)),o=ease(clamp(b.open,0,1));P0.copy(s.home).multiplyScalar(1-s.lift*.045);P0.y=-.5+s.lift*.35+(s.drop?ease(s.drop)*15:0);
    const zz=HD/zoom,sx=wideUI?-hh*cam.aspect*mix(.33,.40,o):0,sy=wideUI?-.1:hh*.31,sc1=wideUI?mix(1,Math.min(.92,hh*cam.aspect*1.02/12.6),o):mix(.66,Math.min(.62,hh*cam.aspect*2*.94/12.4),o);
    P1.copy(cam.position).addScaledVector(look,zz).addScaledVector(pl,-sx);P1.y+=sy-.4+(calm?0:Math.sin(T*.9)*.10);b.root.position.lerpVectors(P0,P1,e);b.root.position.y+=Math.sin(Math.PI*e)*1.1;
    const face=s.a+Math.PI,to=view+Math.PI;b.root.rotation.order="YXZ";b.root.rotation.y=mix(face-.36+s.lift*.3+(s.drop?ease(s.drop)*TAU*1.5:0),near(face,to)+(h||s.h>.02?b.yaw:0),e);b.root.rotation.x=mix(0,b.pitch+.04,e);b.root.renderOrder=0;b.root.scale.setScalar(mix(1,sc1,e));s.sh.material.opacity=(1-e)*.9*(1-(s.drop||0));}
  if(PN){const a=pg.attributes.position;for(let i=0;i<PN;i++){let y=pp[i*3+1]+ps[i][0]*dt;if(y>16)y=-7;pp[i*3+1]=y;pp[i*3]+=Math.sin(T*.4+ps[i][1])*dt*.12}a.needsUpdate=true;dust.material.opacity=(.35+dawn*.5)*rise}
  /* the room first, then whatever is in the visitor's hands, always in front of it */
  const out=slots.filter(s=>s&&s.h>.015&&s.b.root.visible);out.forEach(s=>s.b.root.traverse(o=>o.layers.set(1)));r.clear();cam.layers.set(0);r.render(sc,cam);if(out.length){r.clearDepth();cam.layers.set(1);r.render(sc,cam);out.forEach(s=>s.b.root.traverse(o=>o.layers.set(0)))}cam.layers.enableAll()}
requestAnimationFrame(frame);
const h0=location.hash.slice(1),k0=data.findIndex(d=>d.slug===h0);if(k0>=0){view=ang(k0)+.3;setTimeout(()=>take(k0),700)}else if(h0==="yours")setTimeout(ask,600);
window.__lib={take,back,go,turn,get held(){return held},slots,view:()=>view,set:v=>{view=v;goal=v}};
}
