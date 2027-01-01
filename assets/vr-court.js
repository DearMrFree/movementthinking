/* Seated WebXR reading court. Load the panorama only when someone enters. */
(() => {
  "use strict";
  const buttons = [...document.querySelectorAll("[data-vr]")];
  const status = message => document.querySelectorAll("[data-vr-status]").forEach(el => el.textContent = message);
  const xr = navigator.xr;
  if (!xr || !window.isSecureContext) return;
  async function detect() {
    try {
      const supported = await xr.isSessionSupported("immersive-vr");
      buttons.forEach(b => b.hidden = !supported);
      document.querySelector(".vr-room").hidden = !supported;
    } catch { /* The ordinary room stays available. */ }
  }
  detect();
  xr.addEventListener("devicechange", detect);
  const vertex = 'attribute vec2 xy; varying vec2 screen; void main(){screen=xy;gl_Position=vec4(xy,0.,1.);}';
  const fragment = `precision highp float;
    varying vec2 screen;
    uniform mat4 pose, projection;
    uniform sampler2D court, page;
    void main(){
      vec3 ray=normalize(mat3(pose)*vec3((screen.x+projection[2][0])/projection[0][0],
          (screen.y+projection[2][1])/projection[1][1],-1.));
      vec2 uv=vec2(.5+atan(ray.x,-ray.z)/6.2831853,.5-asin(clamp(ray.y,-1.,1.))/3.14159265);
      vec4 color=texture2D(court,uv);
      if(ray.z<-.001){
        float distance=(-1.6-pose[3].z)/ray.z;
        vec2 hit=pose[3].xy+distance*ray.xy;
        vec2 sheet=vec2(.5+hit.x/1.28,.5-(hit.y+.12)/.80);
        if(distance>0. && all(greaterThanEqual(sheet,vec2(0.))) && all(lessThanEqual(sheet,vec2(1.))))
          color=texture2D(page,sheet);
      }
      gl_FragColor=color;
    }`;
  function makeRenderer(gl, image, stops) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,source); gl.compileShader(shader); gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error("Shader unavailable");
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const pos=gl.getAttribLocation(program,"xy");
    gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
    function texture(unit,name,source) {
      gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      for (const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
      for (const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(program,name),unit);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    }
    texture(0,"court",image);
    const sheet=document.createElement("canvas"); sheet.width=1280; sheet.height=800;
    const ctx=sheet.getContext("2d"), pages=[];
    ctx.font="46px Georgia, serif";
    for (const stop of stops) {
      let line="",lines=[];
      for (const word of stop.text.split(/\s+/)) {
        const next=line ? line+" "+word : word;
        if (line && ctx.measureText(next).width>1152) {lines.push(line);line=word;} else line=next;
      }
      lines.push(line);
      for(let i=0;i<lines.length;i+=8) pages.push({stop,lines:lines.slice(i,i+8)});
    }
    let at=0;
    function paint() {
      const {stop,lines}=pages[at];
      ctx.fillStyle="#111c2a";ctx.fillRect(0,0,1280,800);
      ctx.strokeStyle="#d6b574";ctx.strokeRect(14,14,1252,772);
      ctx.fillStyle="#f0ca86";ctx.font="34px sans-serif";ctx.fillText(stop.movement+"   ·   "+stop.title,64,84);
      ctx.fillStyle="#fff6e4";ctx.font="46px Georgia, serif";lines.forEach((line,i)=>ctx.fillText(line,64,180+i*65));
      ctx.font="29px sans-serif";ctx.fillStyle="#e8d9bd";
      ctx.fillText("Page "+(at+1)+" of "+pages.length+"   ·   "+(at===pages.length-1?"Select to return to the library":"Select for next page"),64,716);
      ctx.font="25px sans-serif";ctx.fillText("Grip, if supported: previous page   ·   Headset menu: exit",64,754);
    }
    paint();texture(1,"page",sheet);
    const pose=gl.getUniformLocation(program,"pose"), projection=gl.getUniformLocation(program,"projection");
    return {
      next(){if(at===pages.length-1)return false;at++;paint();gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,sheet);return true;},
      previous(){if(at===0)return;at--;paint();gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,sheet);},
      draw(view,viewport){gl.viewport(viewport.x,viewport.y,viewport.width,viewport.height);
        gl.uniformMatrix4fv(pose,false,view.transform.matrix);gl.uniformMatrix4fv(projection,false,view.projectionMatrix);
        gl.drawArrays(gl.TRIANGLES,0,3);}
    };
  }
  let busy=false;
  async function enter() {
    if(busy)return;
    busy=true;buttons.forEach(b=>b.disabled=true);
    let session,gl,ended=false;
    function finish(){ended=true;busy=false;buttons.forEach(b=>b.disabled=false);gl?.getExtension("WEBGL_lose_context")?.loseContext();}
    try {
      session=await xr.requestSession("immersive-vr");
      session.addEventListener("end",finish,{once:true});
      const image=new Image();image.src="../assets/vr-court.webp";
      const canvas=document.createElement("canvas");
      gl=canvas.getContext("webgl",{xrCompatible:true,alpha:false,antialias:false,depth:false});
      if(!gl)throw Error("No graphics context");
      await gl.makeXRCompatible();
      const space=await session.requestReferenceSpace("local");
      await image.decode();
      if(ended)return;
      // Place the exhibits along the outer curve; leave the reading table in view.
      const backdrop=document.createElement("canvas");
      backdrop.width=image.naturalWidth; backdrop.height=image.naturalHeight;
      const ctx=backdrop.getContext("2d");
      ctx.drawImage(image,0,0);
      const frames=await window.libraryGalleryFrames().catch(()=>[]);
      if(ended)return;
      frames.forEach((panel,i)=>{
        const w=backdrop.width*.078,h=w*panel.height/panel.width;
        const x=[.085,.245,.395,.745,.905][i]*backdrop.width;
        ctx.drawImage(panel,x-w/2,backdrop.height*.515-h/2,w,h);
      });
      const renderer=makeRenderer(gl,backdrop,JSON.parse(document.getElementById("readings").textContent));
      const layer=new XRWebGLLayer(session,gl,{alpha:false,antialias:false,depth:false});
      session.updateRenderState({baseLayer:layer});status("");
      session.addEventListener("select",()=>{if(!renderer.next())session.end().catch(()=>{});});
      session.addEventListener("squeeze",()=>renderer.previous());
      function frameLoop(time,frame){
        session.requestAnimationFrame(frameLoop);
        const pose=frame.getViewerPose(space);
        if(!pose)return;
        gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);
        for(const view of pose.views)renderer.draw(view,layer.getViewport(view));
      }
      session.requestAnimationFrame(frameLoop);
    } catch {
      if(session && !ended)await session.end().catch(()=>{});
      if(!ended)finish();
      status("VR did not open. Try Enter VR again or use the reading desk.");
    }
  }
  buttons.forEach(b=>b.onclick=enter);
})();
