/* The wall: dry stone in the manner of Great Zimbabwe, with its chevron course, lit by whoever visits.
   Scrolling opens a passage through it into the page. Draws nothing where WebGL is missing; the stylesheet has a still ground. */
window.wall = function (canvas, opt) {
  opt = opt || {};
  var gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  var FS = `precision highp float;
uniform vec2 R;uniform float T,open;uniform vec2 L;uniform vec3 dawn;uniform float rise,still;uniform vec4 B[17];
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.13+7.3;a*=.5;}return s;}
const float RH=.0232,C0=.2885,C1=.3465;
float jit(float i,float r){return (h2(vec2(i,r)+3.7)-.5)*.55;}
// returns distance to the joint, stone id, and the tilt of its face
vec4 stone(vec2 q){
  for(int i=0;i<17;i++){vec2 a=abs(q-B[i].xy);if(B[i].z>0.&&a.x<B[i].z&&a.y<RH)return vec4(min(B[i].z-a.x,RH-a.y),700.+float(i)*3.7,900.,2.);}
  if(q.y>C0&&q.y<C1){
    float mid=(C0+C1)*.5,up=step(mid,q.y),y=up>.5?q.y-mid:q.y-C0,hh=mid-C0;
    float t=(q.x+(up>.5?-y:y)*1.0)/.0142,i=floor(t),f=t-i;
    float d=min(min(f,1.-f)*.0142*.71,min(y,hh-y)+.0008);
    return vec4(d,i+up*91.,up+400.,1.);
  }
  float v=q.y>C1?q.y-C1:q.y-C0,r=floor(v/RH),f=v/RH-r;
  float w=.044+.034*h1(r+11.),t=q.x/w+h1(r)*9.,i=floor(t),a=i+jit(i,r),b=i+1.+jit(i+1.,r);
  if(t<a){b=a;i-=1.;a=i+jit(i,r);}else if(t>=b){a=b;i+=1.;b=i+1.+jit(i+1.,r);}
  return vec4(min(min(t-a,b-t)*w,min(f,1.-f)*RH),i,r+(q.y>C1?50.:0.),0.);
}
float ht(vec2 q){
  vec2 wob=(vec2(ns(q*52.),ns(q*52.+9.))-.5)*.0034;vec4 s=stone(q+wob);
  float e=smoothstep(0.,s.w>.5&&s.w<1.5?.0026:.0036,s.x);
  float g=fb(q*70.+s.yz*3.1)*.0036+ns(q*330.)*.0006;
  float tilt=(h2(s.yz)-.5)*.006+(q.x*(h2(s.yz+1.7)-.5)+q.y*(h2(s.yz+4.1)-.5))*.045;
  return e*(.0048+g+tilt*.35);
}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y;float asp=R.x/R.y;
  vec2 q=vec2(asin(clamp(p.x*.62,-.98,.98))/.62,p.y*(1.+.17*p.x*p.x));
  float e=1.3/R.y,h=ht(q);
  vec3 n=normalize(vec3(h-ht(q+vec2(e,0)),h-ht(q+vec2(0,e)),e*1.15));
  vec4 s=stone(q);
  float tone=h2(s.yz+.3),gr=fb(q*70.+s.yz);
  vec3 alb=mix(vec3(.27,.215,.30),vec3(.66,.585,.64),tone*.62+gr*.38);
  alb*=mix(.16,1.,smoothstep(0.,.0026,s.x));
  if(s.w>.5&&s.w<1.5)alb*=1.12;
  // the visitor's light
  vec3 l=vec3(L-p,.20);float d2=dot(l,l);vec3 ld=l/sqrt(d2);
  float dif=max(dot(n,ld),0.),fall=1./(1.+d2*13.);
  vec3 warm=vec3(1.,.70,.40);
  vec3 c=alb*vec3(.085,.034,.112)*(.65+.5*n.y);
  c+=alb*warm*dif*fall*2.9*rise;
  c+=alb*vec3(.20,.13,.36)*max(dot(n,normalize(vec3(-.5,.75,.45))),0.)*.24;
  // light living in the joints of the chevron course
  if(s.w>.5&&s.w<1.5){float wave=.5+.5*sin(q.x*5.-T*.55);float seam=exp(-s.x*900.);
    c+=vec3(1.,.66,.30)*seam*(.34+.85*wave*wave*wave)*rise;}
  // live bricks: a little warmer when the light finds them, lit from behind once their door has been opened
  if(s.w>1.5)for(int i=0;i<17;i++){vec2 a=abs(q-B[i].xy);if(a.x<B[i].z&&a.y<RH){
    float st=B[i].w,m=length(p-L),near=exp(-m*m*16.),seam=exp(-s.x*420.),f2=alb.r*(.6+.4*n.y);
    c+=vec3(1.,.64,.27)*f2*(near*.62+step(.5,st)*.16+step(1.5,st)*.55)*rise;
    c+=vec3(1.,.70,.36)*seam*(near*.20+step(.5,st)*.62+step(1.5,st)*.5)*rise;}}
  // the passage
  float k=open*open*(3.-2.*open);
  float wd=mix(.0085,.62*asp+.12,pow(max(k,.0001),1.35))*rise,tp=mix(-.27,.72,pow(max(k,.0001),.8));
  float jag=(ns(vec2(floor((q.y-C0)/RH)*3.1,2.))-.5)*.006*(1.-k);
  float dx=abs(p.x)-wd-jag,dy=p.y-tp;
  float out_=length(max(vec2(dx,dy),0.))+min(max(dx,dy),0.);
  vec3 sun=mix(vec3(1.,.80,.52),dawn,smoothstep(.25,.95,open));
  float gy=clamp((p.y+.5)/max(tp+.5,.01),0.,1.);
  vec3 day=mix(vec3(1.,.955,.90),vec3(1.,.74,.44),pow(max(gy,.0001),1.25));day=mix(day,vec3(.93,.60,.55),smoothstep(.72,1.15,gy)*.5);
  day=mix(day,vec3(1.,.985,.95),exp(-length((p-vec2(0.,-.32))*vec2(1.1,1.5))*3.4)*.9);
  sun=mix(mix(vec3(1.,.86,.62),day,smoothstep(.04,.2,open)),dawn,smoothstep(.45,.95,open));
  float face=.35+.65*max(dot(n,normalize(vec3(-sign(p.x)*.9,-.35,.35))),0.);
  float ed=clamp(out_,0.,4.);
  if(out_>0.){c+=alb*vec3(1.,.62,.30)*exp(-ed*9.)*1.9*face*rise*(.6+k);c+=vec3(1.,.70,.38)*(exp(-ed*48.)*.5+exp(-ed*11.)*.10)*rise;}
  float ins=smoothstep(.0018,-.0018,out_);
  c*=1.-.42*smoothstep(.35,1.05,length(p*vec2(.62/max(asp,.75)*1.4,1.)));
  if(ins>=1.)c=vec3(0.);
  c=max(c,vec3(0.0001));c=c/(1.+c*.32);c=pow(c,vec3(.80));
  c=mix(c,sun,ins);c=mix(c,dawn,smoothstep(.86,1.,open));
  c+=(h2(gl_FragCoord.xy+fract(T))-.5)*.012*(1.-ins);
  gl_FragColor=vec4(c,1.);
}`;
  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); return null; } return o; }
  var v = sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"), f = sh(gl.FRAGMENT_SHADER, FS);
  if (!v || !f) return null;
  var P = gl.createProgram(); gl.attachShader(P, v); gl.attachShader(P, f); gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return null;
  gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var a = gl.getAttribLocation(P, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  var U = {}; ["R", "T", "open", "L", "dawn", "rise", "B"].forEach(function (n) { U[n] = gl.getUniformLocation(P, n); });
  var still = matchMedia("(prefers-reduced-motion:reduce)").matches, q = Math.min(devicePixelRatio || 1, 1.5), seen = true, t0 = performance.now(), last = 0, slow = 0, lost = false;
  var stones = new Float32Array(68), L = [-.95, .16], to = null, open = 0, dawn = [.98, .965, .98];
  function size() { var w = Math.round(canvas.clientWidth * q), h = Math.round(canvas.clientHeight * q); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); } }
  function ground() { var m = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g); if (m) dawn = m.slice(0, 3).map(function (x) { return x / 255; }); }
  function paint(now) {
    if (lost) return; size();
    var s = (now - t0) / 1000, r = still ? 1 : 1 - Math.pow(1 - Math.min(s / 3.2, 1), 3);
    var asp = canvas.width / canvas.height, aim = to || [Math.sin(s * .16) * .30 * asp, .13 + Math.sin(s * .23) * .06];
    if (still) L = [0, .12]; else { var k = s < 3.2 && !to ? .022 : .055; L[0] += (aim[0] - L[0]) * k; L[1] += (aim[1] - L[1]) * k; }
    gl.uniform2f(U.R, canvas.width, canvas.height); gl.uniform1f(U.T, still ? 3 : s); gl.uniform1f(U.open, open); gl.uniform2f(U.L, L[0], L[1]);
    gl.uniform4fv(U.B, stones); gl.uniform3fv(U.dawn, dawn); gl.uniform1f(U.rise, r); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    if (seen && !document.hidden) {
      var dt = now - last;
      if (dt > 30 || !last) { paint(now); if (last && dt < 400) { slow = slow * .9 + (dt > 48 ? 1 : 0) * .1; if (slow > .8 && q > .55) { q *= .78; slow = 0; } } last = now; }
    } else last = 0;
    requestAnimationFrame(loop);
  }
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lost = true; canvas.style.visibility = "hidden"; });
  ground(); new MutationObserver(function () { ground(); if (still) paint(performance.now()); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme:dark)").addEventListener("change", ground);
  addEventListener("load", ground);
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[0].isIntersecting; }).observe(canvas);
  if (still) { paint(performance.now()); addEventListener("resize", function () { paint(performance.now()); }); addEventListener("load", function () { paint(performance.now()); }); }
  else requestAnimationFrame(loop);
  return {
    bricks: function (a) { stones.set(a); if (still) paint(performance.now()); },
    light: function (x, y) { var r = canvas.getBoundingClientRect(); to = x == null ? null : [(x - r.left - r.width / 2) / r.height, -(y - r.top - r.height / 2) / r.height]; },
    open: function (o) { open = o; if (still) paint(performance.now()); }
  };
};
