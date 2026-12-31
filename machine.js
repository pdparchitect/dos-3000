"use strict";
// The computer you see: a model's pictures (models/models.js says what they are), lit by the live picture and the lamps.
// The live picture goes through a small tube model and lights the case from inside.
const Machine = (() => {
// from a point in the drawing to 0..1 across the pictures, from their top left
const at = (m, x, y, z) => { const t = m.eye[1] / (m.eye[1] - z); return [(x * t - m.lo[0]) / (m.hi[0] - m.lo[0]), 1 - (m.eye[0] + (y - m.eye[0]) * t - m.lo[1]) / (m.hi[1] - m.lo[1])]; };
const aspect = (m) => (m.hi[0] - m.lo[0]) / (m.hi[1] - m.lo[1]);
const glass = (m) => { const [x, y, w, h, z] = m.glass, a = at(m, x - w, y + h, z), b = at(m, x + w, y - h, z); return { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] }; };
const VS = "#version 300 es\nin vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}", HEAD = "#version 300 es\nprecision highp float;in vec2 v;out vec4 o;\n";
const KEEP = HEAD + "uniform sampler2D s,q;uniform float k,amber;void main(){vec3 n=texture(s,vec2(v.x,1.-v.y)).rgb;float g=pow(dot(pow(n,vec3(2.2)),vec3(.30,.55,.15)),1./2.2);n=mix(n,mix(vec3(1.,.60,.10),vec3(1.,.80,.42),g*g*.55)*pow(g,.85)*1.08,amber);o=vec4(max(n,texture(q,v).rgb*k-.004),1);}";
const BLUR = HEAD + "uniform sampler2D s;uniform vec2 d;void main(){vec3 c=vec3(0);float w=0.;for(int i=-6;i<=6;i++){float f=exp(-float(i*i)/14.);vec3 x=texture(s,v+d*float(i)).rgb;c+=x*x*f;w+=f;}o=vec4(sqrt(c/w),1);}";
const AVG = HEAD + "uniform sampler2D s;void main(){vec2 q=step(.5,v)*.5;vec3 c=vec3(0);for(int y=0;y<6;y++)for(int x=0;x<6;x++){vec3 t=texture(s,q+(vec2(x,y)+.5)/12.).rgb;c+=t*t;}o=vec4(sqrt(c/36.),1);}";
const MAIN = HEAD + `uniform sampler2D pic,soft,wide,avg,base,clear,light,ink;uniform vec2 size,src,shape;uniform vec4 glass,box;uniform vec3 beam;uniform float level,bare,heat,time,ratio;uniform vec2 lamp;uniform vec4 lampAt;uniform float glow,shine;
vec3 tm(vec3 c){c*=1.15;return pow(clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.),vec3(1./2.2));}
vec3 lin(vec3 c){return c*c;}
float lit(vec2 p,int i){vec2 c=clamp(p,vec2(.004),vec2(.996));vec2 t=vec2(float(i-(i/4)*4),float(1-i/4));float x=texture(light,vec2((t.x+c.x)/4.,(t.y+c.y)/2.)).r;return x*x*(i<4?.5:1.);}
vec2 bend(vec2 c,float k){return c*(1.+k*vec2(.026,.034)*c.yx*c.yx+k*vec2(.012,.012)*c*c);}
void main(){
 vec2 px=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);vec2 p=(px-box.xy)/box.zw;                       // across the art, from the top left
 vec2 g=(px-glass.xy)/glass.zw*2.-1.;float ppx=2./glass.z;
 vec3 L=vec3(0);vec4 Q0=texelFetch(avg,ivec2(0,1),0),Q1=texelFetch(avg,ivec2(1,1),0),Q2=texelFetch(avg,ivec2(0,0),0),Q3=texelFetch(avg,ivec2(1,0),0);
 vec4 art=vec4(0);vec2 e=abs(g)-1.;float out_=length(max(e*vec2(1.,.75),0.));
 if(bare<.5){
  if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1)))){o=vec4(0);return;}
  vec3 c=pow(texture(base,p).rgb,vec3(2.4))*4.;float al=texture(clear,p).r;al=clamp((al-.01)/.965,0.,1.);float plastic=1.-smoothstep(.9,.99,al)*.72;
  float G=beam.z;L=lin(Q0.rgb)*lit(p,0)+lin(Q1.rgb)*lit(p,1)+lin(Q2.rgb)*lit(p,2)+lin(Q3.rgb)*lit(p,3);L*=4.2*G*glow;
  vec2 near=clamp(g,-.96,.96)*.5+.5;vec3 W=lin(texture(wide,vec2(near.x,1.-near.y)).rgb);
  if(out_>0.)L+=W*G*glow*(.30*exp(-out_*7.)+.045*exp(-out_*1.9))*plastic;
  c+=L;c+=lit(p,4)*lamp.x*vec3(.28,1.,.42)*1.6+lit(p,5)*lamp.y*vec3(1.,.55,.12)*1.6+lit(p,6)*heat*vec3(1.,.40,.10)*2.4;
  c+=lamp.x*vec3(.2,1.,.35)*.018*exp(-length((p-lampAt.xy)*vec2(ratio,1.))*42.)+lamp.y*vec3(1.,.5,.1)*.05*exp(-length((p-lampAt.zw)*vec2(ratio,1.))*46.);
  vec4 k=texture(ink,p);c=mix(c,k.rgb*k.rgb*(.50+dot(L,vec3(1.2))),k.a);
  art=vec4(tm(c),max(al,k.a));
 }else{float r=length(max(abs(g)-vec2(.0),0.));art=vec4(vec3(.012),1.);}
 // the lit rim of the bare tube reads as a stray line, so on and just around the glass the room's light is kept low
 if(bare<.5){vec2 a=abs(g);float rim=(1.-smoothstep(1.028,1.052,a.x))*(1.-smoothstep(1.030,1.060,a.y));float l=max(art.r,max(art.g,art.b));art.rgb=mix(art.rgb,art.rgb*min(1.,(.052+.10*max(0.,l-.052)*.3)/max(l,.001)),rim*step(.9,art.a));}
 // ---- the tube ----
 float k=level;vec2 c=bend(g,k);float corner=.05*k+.008;vec2 q=abs(c)*vec2(4./3.,1.)-vec2(4./3.,1.)+corner;float edge=length(max(q,0.))+min(max(q.x,q.y),0.)-corner;float aa=ppx*1.6;
 float inside=smoothstep(aa,-aa,edge);vec2 z=c/max(beam.xy,vec2(.0005));vec3 s=vec3(0);
 if(max(abs(z.x),abs(z.y))<1.02){
  vec2 u=z*.5+.5;vec2 T=u*src,f=fwidth(T);vec2 i=floor(T),w=clamp((fract(T)-.5)/max(f,vec2(.0001))+.5,0.,1.);                // crisp letters: only the seam between two dots is smoothed
  vec2 w2=clamp(f,0.,1.);vec2 uu=(i+.5+clamp((fract(T)-.5)/w2,-.5,.5))/src;uu=f.x>1.||f.y>1.?u:uu;
  s=lin(texture(pic,vec2(uu.x,1.-uu.y)).rgb);
  if(f.x>1.||f.y>1.){vec3 m=vec3(0);for(int y=0;y<3;y++)for(int x=0;x<3;x++)m+=lin(texture(pic,vec2(u.x+(float(x)-1.)*f.x/src.x*.33,1.-u.y-(float(y)-1.)*f.y/src.y*.33)).rgb);s=m/9.;}
  float seen=step(abs(z.x),1.)*step(abs(z.y),1.);s*=seen;
  if(k>0.){
   vec3 b1=lin(texture(soft,vec2(u.x,1.-u.y)).rgb),b2=lin(texture(wide,vec2(u.x,1.-u.y)).rgb);
   float col=mod(px.x,3.);vec3 m=vec3(smoothstep(1.2,.0,abs(col-.5)),smoothstep(1.2,.0,abs(col-1.5)),smoothstep(1.2,.0,abs(col-2.5)));float amt=.16*k;s*=1.+amt*(m*2.-.95);
   float lines=1./max(f.y,.001);float sl=smoothstep(2.2,4.,lines)*.26*k;s*=1.-sl*(.5+.5*cos(6.28318*(T.y)));
   s=s*(1.+.10*k)+b1*.10*k+b2*.075*k;s*=1.-.20*k*dot(g*g,vec2(.45,.55));
  }}
 s*=beam.z;
 vec3 pictureLight=sqrt(max(s,0.));
 float glassLift=bare<.5?shine:1.;vec3 under=mix(art.rgb,art.rgb*glassLift,inside);
 float sheen=k*.018*smoothstep(1.2,-.9,g.y+g.x*.35)*inside;
 vec3 col=under+(pictureLight+sheen)*inside*(1.-under*.6);
 float alpha=max(art.a,inside);
 // glass-side halo on the gasket right next to a bright picture
 if(bare<.5&&k>0.)col+=sqrt(lin(texture(wide,clamp(vec2(g.x*.5+.5,.5+g.y*.5),.02,.98)*vec2(1.,-1.)+vec2(0.,1.)).rgb))*beam.z*.10*k*exp(-out_*26.)*(1.-inside);
 o=vec4(col*alpha,alpha);
}`;
function make(cv) {
  const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" }); if (!gl) return null;
  const prog = (f) => { const P = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, f]]) { const k = gl.createShader(t); gl.shaderSource(k, s); gl.compileShader(k); if (!gl.getShaderParameter(k, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(k)); gl.attachShader(P, k); } gl.bindAttribLocation(P, 0, "p"); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(P)); const U = {}; for (let i = gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(P, i).name; U[n] = gl.getUniformLocation(P, n); } return { P, U }; };
  const keep = prog(KEEP), blur = prog(BLUR), avg = prog(AVG), main = prog(MAIN);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h, data, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const target = (w, h) => { const t = tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h }; };
  const none = tex(1, 1, null); let raw = tex(4, 4), sw = 4, sh = 4, hold = [target(4, 4), target(4, 4)], turn = 0; const s1 = target(320, 240), s2 = target(320, 240), w1 = target(64, 48), w2 = target(64, 48), four = target(2, 2), art = { base: none, clear: none, light: none, ink: none }; let ready = false;
  const bind = (P, n, t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.U[n], i); }, onto = (d) => { gl.bindFramebuffer(gl.FRAMEBUFFER, d ? d.f : null); gl.viewport(0, 0, d ? d.w : cv.width, d ? d.h : cv.height); }, tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const pass = (from, to, x, y) => { gl.useProgram(blur.P); onto(to); bind(blur, "s", from, 0); gl.uniform2f(blur.U.d, x, y); tri(); };
  return {
    gl, lost: () => gl.isContextLost(),
    async art(folder) { const im = await Promise.all(["case", "clear", "light"].map(async (k) => { const r = await fetch(`${folder}/${k}.jpg`); if (!r.ok) throw Error(k); const u = URL.createObjectURL(await r.blob()), i = new Image(); i.src = u; await i.decode(); URL.revokeObjectURL(u); return i;   /* fetched: a web page may only draw what it holds itself, and has these already */ })); return () => { gl.activeTexture(gl.TEXTURE0); ["base", "clear", "light"].forEach((k, i) => { if (art[k] !== none) gl.deleteTexture(art[k]); art[k] = tex(0, 0, im[i], k !== "light"); }); ready = true; }; },
    ink(c) { gl.activeTexture(gl.TEXTURE0); if (art.ink !== none) gl.deleteTexture(art.ink); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); art.ink = tex(0, 0, c, true); },
    shape(w, h) { if (w === sw && h === sh) return; sw = w; sh = h; for (const x of hold) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } hold = [target(w, h), target(w, h)]; gl.activeTexture(gl.TEXTURE0); gl.deleteTexture(raw); raw = tex(w, h); },
    picture(d) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, raw); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, sw, sh, gl.RGBA, gl.UNSIGNED_BYTE, d); },
    draw(o) {
      gl.disable(gl.BLEND); gl.useProgram(keep.P); const to = hold[turn ^ 1]; onto(to); bind(keep, "s", raw, 0); bind(keep, "q", hold[turn].t, 1); gl.uniform1f(keep.U.k, o.level ? o.fade : 0); gl.uniform1f(keep.U.amber, o.amber ? 1 : 0); tri(); turn ^= 1;
      if (o.level || !o.bare) { pass(to.t, s1, 1 / 320, 0); pass(s1.t, s2, 0, 1 / 240); pass(s2.t, w1, 1 / 64, 0); pass(w1.t, w2, 0, 1 / 48); gl.useProgram(avg.P); onto(four); bind(avg, "s", w2.t, 0); tri(); }
      gl.useProgram(main.P); onto(null); const U = main.U; [["pic", to.t], ["soft", s2.t], ["wide", w2.t], ["avg", four.t], ["base", art.base], ["clear", art.clear], ["light", art.light], ["ink", art.ink]].forEach(([n, t], i) => U[n] !== undefined && bind(main, n, t, i));
      gl.uniform2f(U.size, cv.width, cv.height); gl.uniform2f(U.src, sw, sh); gl.uniform4f(U.glass, ...o.glass); gl.uniform4f(U.box, ...o.box); gl.uniform3f(U.beam, ...o.beam); gl.uniform1f(U.level, o.level); gl.uniform1f(U.bare, o.bare || !ready ? 1 : 0); gl.uniform1f(U.heat, o.heat); gl.uniform2f(U.lamp, o.power, o.disk); gl.uniform1f(U.ratio, aspect(o.model)); gl.uniform4f(U.lampAt, ...at(o.model, ...o.model.lamps[0]), ...at(o.model, ...o.model.lamps[1])); gl.uniform1f(U.glow, o.model.glow); gl.uniform1f(U.shine, o.model.shine); tri();
    },
  };
}
// where a point on the glass falls in the picture, the same bend as in the shader
const bend = (x, y, k) => [x * (1 + k * 0.026 * y * y + k * 0.012 * x * x), y * (1 + k * 0.034 * x * x + k * 0.012 * y * y)];
return { make, at, aspect, glass, bend };
})();
