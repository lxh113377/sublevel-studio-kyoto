(function(){const $={point:.68,band:260,density:2,size:1.25,spread:220,gravity:.35,drift:.7,swirl:60,stagger:.55,fade:.85,settle:.7,hold:1.15,smoothing:.26,tintA:[1,.3,0],tintB:[1,.82,.2]},oe=`
float hash (vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}`,ge=`#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main () {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,pe=`#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uContent;
uniform sampler2D uRowTex;
uniform vec2 uRes;
uniform float uDensity;
uniform float uRowCount;
uniform float uStagger;
uniform float uMaxX;
uniform float uCover;
uniform float uScroll;
uniform float uWinStart;
uniform vec3 uBg;
${oe}
void main () {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uRes;
  vec2 cell = floor(vec2(px.x, px.y + uScroll) / uDensity);
  float h1 = hash(cell);
  float d = h1 * uStagger;
  int row = int(clamp(cell.y - uWinStart, 0.0, uRowCount - 1.0));
  float p = texelFetch(uRowTex, ivec2(row, 0), 0).r;
  float t = clamp((p - d) / max(1.0 - d, 1e-3), 0.0, 1.0);
  float vis = step(0.9995, t) * step(px.x, uMaxX * uRes.x);
  vec4 tex = texture(uContent, vec2(vUv.x, 1.0 - vUv.y));
  outColor = vec4(mix(uBg, tex.rgb, vis * tex.a), max(uCover, vis * tex.a));
}`,ve=`#version 300 es
precision highp float;
uniform sampler2D uRowTex;
uniform vec2 uRes;
uniform vec2 uGrid;
uniform float uDensity;
uniform float uStagger;
uniform float uSpread;
uniform float uGravity;
uniform float uDrift;
uniform float uSwirl;
uniform float uTime;
uniform float uFade;
uniform float uSize;
uniform float uDpr;
uniform float uMaxX;
uniform float uLag;
uniform float uScroll;
uniform float uWinStart;
out vec2 vCenter;
out float vSize;
out float vAlpha;
out float vLod;
out float vMerge;
out float vHeat;
out float vHash;
${oe}
void main () {
  float fid = float(gl_VertexID);
  vec2 local = vec2(mod(fid, uGrid.x), floor(fid / uGrid.x));
  vec2 cell = vec2(local.x, local.y + uWinStart);
  float h1 = hash(cell);
  float h2 = hash(cell + vec2(1.7, 9.1));
  float h3 = hash(cell + vec2(5.5, 2.9));
  float h4 = hash(cell + vec2(8.4, 4.2));
  float d = h1 * uStagger;
  vec2 home = vec2(
    (cell.x + 0.5) * uDensity,
    (cell.y + 0.5) * uDensity - uScroll
  );
  int row = int(clamp(local.y, 0.0, uGrid.y - 1.0));
  float p = texelFetch(uRowTex, ivec2(row, 0), 0).r;
  float t = clamp((p - d) / max(1.0 - d, 1e-3), 0.0, 1.0);
  float e = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);   // smootherstep: velocity ramps up (acceleration) then snaps home
  float vis = (1.0 - step(0.9995, t))
    * step(home.x, uMaxX * uRes.x)
    * step(home.y, uRes.y)
    * step(-uDensity, home.y);
  if (vis < 0.5) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vCenter = vec2(0.0);
    vSize = 0.0;
    vAlpha = 0.0;
    vLod = 0.0;
    vMerge = 0.0;
    vHeat = 0.0;
    vHash = 0.0;
    return;
  }
  vec2 dir = normalize(vec2(h2 - 0.5, h3 - 0.5) + vec2(1e-4, 0.0));
  float reach = 0.08 + 0.92 * pow(h4, 2.4);
  vec2 off = dir * uSpread * reach;
  off.y += uGravity * uSpread * (0.25 + 0.75 * h4);
  vec2 scat = home + off;
  vec2 pos = mix(scat, home, e);
  vec2 perp = vec2(-dir.y, dir.x);
  pos += perp * (h2 - 0.5) * 2.0 * uSwirl * sin(e * 3.14159);
  float tt = uTime * uDrift;
  float amp = (1.0 - e) * (uSpread * 0.05 + 2.5);
  pos += vec2(
    sin(tt * (4.0 + 5.0 * h2) + h3 * 40.0),
    cos(tt * (3.5 + 5.5 * h3) + h2 * 40.0)
  ) * amp;
  pos.y += uLag * (1.0 - e) * (0.5 + 0.5 * h4);
  pos += vec2(h4 - 0.5, h1 - 0.5) * uDensity * 3.0
    * (1.0 - smoothstep(0.5, 0.85, t));
  float grow = smoothstep(0.55, 1.0, e);
  float sizeCss = mix(uSize, uDensity * 1.3, grow);
  vCenter = home;
  vSize = sizeCss;
  vAlpha = mix(uFade, 1.0, e);
  vLod = (1.0 - e) * 1.5;
  vMerge = smoothstep(0.75, 0.97, t);
  vHeat = 1.0 - e;
  vHash = h3;
  gl_Position = vec4(
    pos.x / uRes.x * 2.0 - 1.0,
    1.0 - pos.y / uRes.y * 2.0,
    0.0,
    1.0
  );
  gl_PointSize = max(sizeCss * uDpr, 1.0);
}`,Te=`#version 300 es
precision highp float;
uniform sampler2D uContent;
uniform vec2 uRes;
uniform vec3 uTintA;
uniform vec3 uTintB;
in vec2 vCenter;
in float vSize;
in float vAlpha;
in float vLod;
in float vMerge;
in float vHeat;
in float vHash;
out vec4 outColor;
void main () {
  vec2 o = gl_PointCoord - 0.5;
  vec2 uv = clamp((vCenter + o * vSize) / uRes, 0.0, 1.0);
  vec4 tex = textureLod(uContent, uv, vLod);
  float circle = 1.0 - smoothstep(0.25, 0.5, length(o));
  float mask = mix(circle, 1.0, vMerge);
  float a = vAlpha * mask * tex.a;
  if (a < 0.01) discard;
  vec3 tint = mix(uTintA, uTintB, vHash);
  float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
  vec3 rgb = mix(tex.rgb, tint * (0.8 + 0.6 * lum), smoothstep(0.0, 0.9, vHeat));
  outColor = vec4(rgb, a);
}`;function ne(_,d={}){const i={...$,...d},{source:h,content:p,output:l,paint:S,onRows:u,scrollTarget:c}=_,e=l.getContext("webgl2",{alpha:!0,depth:!1,stencil:!1,antialias:!1,premultipliedAlpha:!1});if(!e||e.isContextLost())return null;const m=h.getContext("2d");let E=!1,f=()=>{};const T=()=>{try{S(h,m),E=!0,f()}catch(n){console.warn(n)}};function R(n,o){const t=e.createShader(n);return e.shaderSource(t,o),e.compileShader(t),e.getShaderParameter(t,e.COMPILE_STATUS)||console.error("ParticleScroll shader error:",e.getShaderInfoLog(t)),t}function A(n,o){const t=R(e.VERTEX_SHADER,n),g=R(e.FRAGMENT_SHADER,o),r=e.createProgram();e.attachShader(r,t),e.attachShader(r,g),e.linkProgram(r);const w={},y=e.getProgramParameter(r,e.ACTIVE_UNIFORMS);for(let F=0;F<y;F++){const b=e.getActiveUniform(r,F);w[b.name]=e.getUniformLocation(r,b.name)}return{program:r,vert:t,frag:g,uniforms:w}}const a=A(ge,pe),s=A(ve,Te),D=e.createVertexArray();e.bindVertexArray(D);const C=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,C),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0);const I=e.createVertexArray(),H=e.createTexture();e.bindTexture(e.TEXTURE_2D,H),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array([0,0,0,0])),e.generateMipmap(e.TEXTURE_2D);let L=1;const k=e.createTexture();e.bindTexture(e.TEXTURE_2D,k),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE);let P=new Float32Array(0),G=new Float32Array(0),O=!1,Y=!1,j=[],Q=[0,0,0];function J(){const n=Math.min(window.devicePixelRatio||1,2),o=Math.max(1,Math.round(l.clientWidth*n)),t=Math.max(1,Math.round(l.clientHeight*n));(l.width!==o||l.height!==t)&&(l.width=o,l.height=t),L=Math.min(1,Math.max(.05,p.clientWidth/Math.max(l.clientWidth,1)));const g=Math.max(1,Math.round(l.clientWidth)),r=Math.max(1,Math.round(l.clientHeight));(h.width!==g*n||h.height!==r*n)&&(h.width=g*n,h.height=r*n),T()}const q=window.matchMedia("(prefers-reduced-motion: reduce)");let W=q.matches,re=0,z=!1,ie=0,ae=!1,N=p.scrollTop;J();function Me(){E&&(E=!1,ae=!0,e.bindTexture(e.TEXTURE_2D,H),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,h),e.generateMipmap(e.TEXTURE_2D))}function Se(n){if(W||!z)return 1;const o=Math.max(l.clientHeight,1),t=Math.max(i.band,1),g=p.scrollHeight-p.clientHeight;let r=Math.min(Math.max(i.point,0),1)*o;if(g<=1)r=o+t;else{const y=Math.min(Math.max((N-(g-o*.5))/(o*.5),0),1);r+=(o+t-r)*y*y}const w=n-N;return Math.min(Math.max((r+t-w)/t,0),1)}function Ae(n){for(let o=0;o<j.length;o++){const t=j[o];if(n>=t.from&&n<=t.to)return t}return null}function se(n,o){const t=Ae(n);return Se(t?t.anchor:(n+.5)*o)}function we(n,o,t,g){const r=Math.max(1,Math.ceil(p.scrollHeight/o));if(P.length!==r){const M=new Float32Array(r);for(let x=0;x<r;x++)M[x]=se(x,o);P=M}G.length!==g&&(G=new Float32Array(g)),O=!1;let w=1;const y=Math.max(i.settle,.05),F=Math.max(i.hold||y,y);for(let M=0;M<r;M++){const x=se(M,o);let v=P[M];const he=M>=t-4&&M<t+g+4;if(W||!he)v!==x&&(P[M]=x,v=x);else{const de=n/y;if(x>=.4){const B=Math.min(1,Math.max(Math.min(x,v+de),v+n/F));B>v&&(v=B,O=!0,P[M]=v)}else if(v<x){const B=Math.min(v+de,x);B>v&&(v=B,O=!0,P[M]=v)}else if(v>x){const B=Math.max(v-n/(y*.6),x);B<v&&(v=B,O=!0,P[M]=v)}}he&&v<w&&(w=v)}Y=w>=.9995,G.fill(1);const b=Math.min(Math.max(t,0),r),V=Math.min(t+g,r);V>b&&G.set(P.subarray(b,V),b-t),e.bindTexture(e.TEXTURE_2D,k),e.texImage2D(e.TEXTURE_2D,0,e.R32F,g,1,0,e.RED,e.FLOAT,G),u&&u(P,o,t,g)}function ye(n){Me();const o=Math.max(l.clientWidth,1),t=Math.max(l.clientHeight,1),g=l.width/o,r=Math.max(Math.max(i.density,1),Math.sqrt(o*t/8e5)),w=p.scrollTop,y=Math.ceil(o/r),F=Math.floor(w/r),b=Math.ceil(t/r)+2,V=Math.min(Math.max(i.stagger,0),.95);if(we(n,r,F,b),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,l.width,l.height),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,k),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,H),e.enable(e.BLEND),e.blendFuncSeparate(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA),e.useProgram(a.program),e.bindVertexArray(D),e.uniform1i(a.uniforms.uContent,0),e.uniform1i(a.uniforms.uRowTex,1),e.uniform2f(a.uniforms.uRes,o,t),e.uniform1f(a.uniforms.uDensity,r),e.uniform1f(a.uniforms.uRowCount,b),e.uniform1f(a.uniforms.uStagger,V),e.uniform1f(a.uniforms.uMaxX,L),e.uniform1f(a.uniforms.uCover,0),e.uniform1f(a.uniforms.uScroll,w),e.uniform1f(a.uniforms.uWinStart,F),e.uniform3f(a.uniforms.uBg,Q[0],Q[1],Q[2]),e.drawArrays(e.TRIANGLE_STRIP,0,4),Y){e.disable(e.BLEND);return}e.useProgram(s.program),e.bindVertexArray(I),e.uniform1i(s.uniforms.uRowTex,1),e.uniform2f(s.uniforms.uRes,o,t),e.uniform2f(s.uniforms.uGrid,y,b),e.uniform1f(s.uniforms.uDensity,r),e.uniform1f(s.uniforms.uStagger,V),e.uniform1f(s.uniforms.uSpread,Math.max(i.spread,0)),e.uniform1f(s.uniforms.uGravity,Math.min(Math.max(i.gravity,-1),1)),e.uniform1f(s.uniforms.uDrift,Math.max(i.drift,0)),e.uniform1f(s.uniforms.uSwirl,Math.max(i.swirl,0)),e.uniform1f(s.uniforms.uTime,re),e.uniform1f(s.uniforms.uFade,Math.min(Math.max(i.fade,0),1)),e.uniform1f(s.uniforms.uSize,Math.max(i.size,.5)),e.uniform1f(s.uniforms.uDpr,g),e.uniform1f(s.uniforms.uMaxX,L),e.uniform1i(s.uniforms.uContent,0),e.uniform1f(s.uniforms.uLag,X),e.uniform1f(s.uniforms.uScroll,w),e.uniform1f(s.uniforms.uWinStart,F),e.uniform3f(s.uniforms.uTintA,...i.tintA),e.uniform3f(s.uniforms.uTintB,...i.tintB),e.drawArrays(e.POINTS,0,y*b),e.bindVertexArray(D),e.disable(e.BLEND)}let K=0,Z=performance.now(),ee=!1,te=!1,X=0,le=p.scrollTop;function ue(n){if(ee)return;const o=Math.min((n-Z)/1e3,1/30);Z=n,re+=o;const t=p.scrollTop;X+=t-le,le=t,X*=Math.exp(-o/.22),X=Math.min(Math.max(X,-400),400),(W||Math.abs(X)<.1)&&(X=0),z||(W?z=!0:ae&&(ie+=o,ie>=1&&(z=!0)));const g=i.smoothing,r=W||g<=0?1:1-Math.exp(-o/Math.max(g,1e-4));if(N+=(t-N)*r,Math.abs(t-N)<.5&&(N=t),ye(o),!E&&N===t&&!O&&Y&&z&&X===0){te=!1;return}K=requestAnimationFrame(ue)}function U(){ee||te||(te=!0,Z=performance.now(),K=requestAnimationFrame(ue))}f=U,U();function ce(){T(),U()}(c||p).addEventListener("scroll",ce,{passive:!0});function fe(){W=q.matches,U()}q.addEventListener("change",fe);const me=new ResizeObserver(()=>{J(),U()});return me.observe(l),{setOptions(n){Object.entries(n).some(([o,t])=>i[o]!==t)&&(Object.assign(i,n),U())},resize(){J(),U()},setUnits(n){j=n||[],U()},repaint(){T(),U()},destroy(){ee=!0,cancelAnimationFrame(K),(c||p).removeEventListener("scroll",ce),me.disconnect(),q.removeEventListener("change",fe),e.deleteTexture(H),e.deleteTexture(k),e.deleteProgram(a.program),e.deleteProgram(s.program),e.deleteShader(a.vert),e.deleteShader(a.frag),e.deleteShader(s.vert),e.deleteShader(s.frag),e.deleteBuffer(C),e.deleteVertexArray(D),e.deleteVertexArray(I)}}}function xe(_,d,i){const h=d.width/Math.max(1,d.clientWidth||window.innerWidth);i.setTransform(1,0,0,1,0,0),i.clearRect(0,0,d.width,d.height),i.setTransform(h,0,0,h,0,0);const p=window.innerHeight,l=600;for(const S of _){if(S.assembled)continue;const u=S.el.getBoundingClientRect();u.bottom<-l||u.top>p+l||(S.el.classList.add("ps-hidden"),Ee(S.el,i))}}function Ee(_,d){const i=document.createTreeWalker(_,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);let h=_;const p=u=>{const e=getComputedStyle(u).backgroundColor;if(e&&e!=="rgba(0, 0, 0, 0)"&&e!=="transparent"){const m=u.getBoundingClientRect();d.fillStyle=e,d.fillRect(m.left,m.top,m.width,m.height)}},l=u=>{if(!u.complete||!u.naturalWidth)return;const c=u.getBoundingClientRect();if(getComputedStyle(u).objectFit==="cover"){const m=Math.max(c.width/u.naturalWidth,c.height/u.naturalHeight),E=c.width/m,f=c.height/m;d.drawImage(u,(u.naturalWidth-E)/2,(u.naturalHeight-f)/2,E,f,c.left,c.top,c.width,c.height)}else d.drawImage(u,c.left,c.top,c.width,c.height)},S=u=>{const c=u.nodeValue;if(!c.trim())return;const e=u.parentElement,m=getComputedStyle(e);d.font=`${m.fontStyle} ${m.fontWeight} ${m.fontSize} ${m.fontFamily}`,d.fillStyle=m.color,d.textBaseline="alphabetic";try{d.letterSpacing=m.letterSpacing==="normal"?"0px":m.letterSpacing}catch{}const E=/\S+/g;let f;const T=document.createRange(),R=parseFloat(m.fontSize),A=d.measureText("Hg"),a=A.fontBoundingBoxAscent||R*.8,s=A.fontBoundingBoxDescent||R*.2;for(;f=E.exec(c);){T.setStart(u,f.index),T.setEnd(u,f.index+f[0].length);const D=T.getClientRects();if(!D.length)continue;const C=D[0];C.width!==0&&d.fillText(f[0],C.left,C.top+(C.height-(a+s))/2+a)}};if(_.tagName==="IMG"){l(_);return}for(p(_);h=i.nextNode();)h.nodeType===3?S(h):h.tagName==="IMG"?l(h):h.tagName!=="SVG"&&h.tagName!=="svg"&&p(h)}function Re(_,d={}){const i=document.createElement("canvas");i.id="ps-output",i.setAttribute("aria-hidden","true"),document.body.appendChild(i);const h=document.createElement("canvas"),p=[...document.querySelectorAll(_)].map(f=>({el:f,assembled:!1})),l=document.scrollingElement||document.documentElement;let S=null;const c=ne({source:h,content:{get scrollTop(){return l.scrollTop},get scrollHeight(){return l.scrollHeight},get clientHeight(){return window.innerHeight},get clientWidth(){return window.innerWidth}},output:i,scrollTarget:window,paint:(f,T)=>xe(p,f,T),onRows(f,T){const R=l.scrollTop;let A=!1;for(const a of p){const s=a.el.getBoundingClientRect(),D=Math.max(0,Math.floor((s.top+R)/T)),C=Math.min(f.length-1,Math.ceil((s.bottom+R)/T));let I=1;for(let L=D;L<=C;L++)f[L]<I&&(I=f[L]);const H=I>=.9995;H&&!a.assembled?(a.assembled=!0,a.el.classList.remove("ps-hidden"),a.el.classList.add("ps-in"),A=!0):!H&&a.assembled&&I<.6&&(a.assembled=!1,a.el.classList.remove("ps-in"),A=!0)}A&&S&&S.repaint()}},d);if(S=c,!c)return i.remove(),null;const e=Math.max(1,d.density||$.density),m=()=>{const f=l.scrollTop;c.setUnits(p.map(T=>{const R=T.el.getBoundingClientRect(),A=Math.max(0,Math.floor((R.top+f)/e)-1),a=Math.max(A,Math.ceil((R.bottom+f)/e)+1);return{from:A,to:a,anchor:R.top+f+R.height*.62}}))};m();const E=()=>{m(),c.repaint()};return window.addEventListener("resize",E),document.fonts?.ready.then(E),document.querySelectorAll("img").forEach(f=>f.addEventListener("load",E)),new ResizeObserver(m).observe(document.body),c}window.ParticleScroll={createParticleScroll:ne,mountParticleScroll:Re,DEFAULTS:$}})();
