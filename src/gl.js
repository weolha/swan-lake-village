// 반 3D 도트 그리기. 화면은 도트 하나가 한 칸인 작은 판에 번호로 그리고, 마지막에 먹선과 색을 입힌다.
//
// 투영: 땅은 늘 점 대 점(1:1)이라 걸어도 지글거리지 않는다. 높이가 있는 것만 화면 가운데에서 바깥으로 기운다(cam.kp).
//   화면 = 돌린 바닥(yaw) × [ux, ux·gz] − 높이 × ux·hy + 높이 × (가운데에서 떨어진 만큼) × kp,  그리고 멀리로 갈수록 ÷(1 + per·거리)
//   gz=.8333 hy=.6667 마을 / gz=1 hy=0 바로 위 / yaw=45° gz=.5 쿼터뷰 / per>0 이면 지평선이 생긴다
const VS = `#version 300 es
precision highp float; layout(location=0) in vec4 p; layout(location=1) in vec4 a; layout(location=2) in float part;
uniform vec4 C, V, S; uniform vec2 H; uniform vec4 sc; out vec2 uv; flat out float id; out float nr;
vec2 rot(vec2 d){ float c=cos(C.z), s=sin(C.z); return vec2(d.x*c - d.y*s, d.x*s + d.y*c); }
void main(){ vec2 A=rot(a.xy-C.xy), Q=rot(p.xz-C.xy); float h=p.w, w=1.+V.w*max(0.,-A.y-.5);
  vec2 s=vec2(Q.x + h*V.z*A.x, Q.y*V.x - (p.y+h)*V.y + h*V.z*S.w*A.y)*C.w/w; s += S.xy;
  nr = Q.y*max(V.y,.05) + (p.y+h)*max(V.x,.35); uv=a.zw; id=part; gl_Position=vec4(s.x/H.x*2.-1., 1.-s.y/H.y*2., -nr/80., 1.); }`;
const ENC = `vec4 enc(float n, float f){ float v=clamp((n+80.)/160.,0.,1.)*65535.; return vec4(floor(v/256.)/255., mod(floor(v),256.)/255., f/255., 1.); }`;
const FS = `#version 300 es
precision highp float; precision highp usampler2D; uniform usampler2D T; in vec2 uv; flat in float id; in float nr; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${ENC}
void main(){ uint i=texelFetch(T, ivec2(floor(uv)), 0).r; if(i==0u) discard; o0=vec4(float(i)/255., 0., floor(id/256.)/255., mod(id,256.)/255.); o1=enc(nr,1.); }`;
// 세우는 그림: 점 자리에 맞춰 놓는다. e = (가까움, 높이당 가까움, 번호표, 표시) 표시 0이면 먹선 없음
const SV = `#version 300 es
precision highp float; layout(location=0) in vec4 p; layout(location=1) in vec4 e; layout(location=2) in float part; uniform vec2 H; out vec2 uv; flat out vec4 k; flat out float id; out float nr;
void main(){ uv=p.zw; k=e; id=part; nr=e.x; gl_Position=vec4(p.x/H.x*2.-1., 1.-p.y/H.y*2., -e.x/80., 1.); }`;
const SF = `#version 300 es
precision highp float; precision highp usampler2D; uniform usampler2D T; in vec2 uv; flat in vec4 k; flat in float id; in float nr; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; ${ENC}
void main(){ if(k.w>2.5&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)<1.) discard; uint i=texelFetch(T, ivec2(floor(uv)), 0).r; if(i==0u) discard; o0=vec4(float(i)/255., k.z/255., floor(id/256.)/255., mod(id,256.)/255.); o1=enc(nr,k.w); }`;
const FULL = `#version 300 es
void main(){ vec2 p=vec2(gl_VertexID&1, gl_VertexID>>1)*4.-1.; gl_Position=vec4(p,0.,1.); }`;
/** 땅: 화면 점마다 거꾸로 바닥 자리를 찾는다. 그림자와 예고 자리도 여기서 바닥 좌표로 칠한다 */
const GF = `#version 300 es
precision highp float; precision highp usampler2D; uniform usampler2D G, K; uniform vec4 C, V, S; uniform vec2 H; uniform float t; uniform vec4 M; uniform vec2 KS;
uniform int nS, nT, nL; uniform vec4 sh[40]; uniform vec4 ta[24]; uniform vec4 tb[24]; uniform vec4 lt[24]; uniform vec4 PT; uniform vec4 CK; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float hs(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*53.7); }
void put(float i, float l){ o0=vec4(i/255., l/255., 0., 0.); o1=vec4(0.); }
void main(){ vec2 f=vec2(gl_FragCoord.x, H.y-gl_FragCoord.y), s=f-S.xy; float G0=C.w*V.x, z=s.y/G0, w=1.;
  if(V.w>0. && s.y<0.){ float Y=-s.y, k=.5; if(Y>k*G0){ float den=G0 - Y*V.w; if(den<=.004*G0){ // 하늘
      float hz=S.y - G0/V.w; ivec2 q=ivec2(mod(floor(f.x-H.x*.5+KS.x*.5 + S.z),KS.x), int(floor(KS.y - (hz - f.y)))); if(q.y<0) q.y=0; put(float(texelFetch(K,q,0).r),0.); return; } float r=(Y - Y*V.w*k)/den; w=1.+V.w*(r-k); z=-r; } }
  float x=s.x*w/C.w, c=cos(C.z), n=sin(C.z); vec2 P=C.xy+vec2(x*c+z*n, -x*n+z*c), g=floor(P*CK.zw); float i=100.+2., l=0.;
  if(P.x>=0.&&P.y>=0.&&P.x<M.x&&P.y<M.y) i=float(texelFetch(G,ivec2(g),0).r); else if(M.z>0.) i=M.z; else if(P.y>M.y-1.) i=M.w;
  if(CK.x>.5 && PT.z<=0. && (P.x<0.||P.y<0.||P.x>=M.x||P.y>=M.y)){ put(2.,0.); return; } if(CK.x>.5 && i==102.) i=2.;
  if(i>=100.&&i<110.){ float d=mod(i-100.,3.), sd=step(103.,i), T4=floor(t*3.); // 물결: 납작한 줄이 자리를 옮긴다
    float big=w<1.6?1.:w<3.?2.:w<6.?4.:8.; vec2 q=floor(g/big), cell=vec2(floor((q.x+floor(q.y/5.)*13.)/19.), floor(q.y/5.)); float h=hs(cell+floor((T4+floor(hs(cell+7.)*8.))/8.)*3.), u=mod(q.x+floor(q.y/5.)*13.,19.), v=mod(q.y,5.), ln=3.+floor(hs(cell+3.)*9.), st=floor(hs(cell+5.)*7.);
    i=d<.5?W3:d<1.5?(mod(q.x+floor(q.y/2.),2.)<1.&&mod(q.y,2.)<1.?W3:W2):W2; if(v==2.&&u>=st&&u<st+ln&&h>.45) i=h>.86?W4:W3; if(v==3.&&u>=st+1.&&u<st+ln-1.&&h>.45) i=W1;
    if(V.w>0.&&w>1.15){ float mx=abs(s.x-S.w), wd=10.+ (s.y+G0/V.w)*.42; if(mx<wd && hs(vec2(floor(f.x/ (2.+floor(3./w*2.))), floor(f.y)+T4*3.))>.45+mx/wd*.5+.6*smoothstep(1.9,1.15,w)) i=hs(vec2(f.x,f.y+T4))>.5?WM:W5; else if(w>4.) i=mod(floor(f.y),3.)<1.?W3:W2; } if(sd>.5&&i!=W1) i=i==W2?W1:W2; }
  if(PT.z>0.){ vec2 e=P-PT.xy; float r=length(e); if(r<PT.z){ float an=atan(e.y,e.x), sp=an/6.2832*5. - r/PT.z*(2.9+max(0.,PT.z-1.33)*.32) + t*(.7+PT.w*2.4), b=fract(sp), k=r/PT.z; i=k<.2?PC:b<.1?P5:b<.32?P4:b<.6?P3:P2; if(k>.93) i=P5; float nt=fract(an/6.2832*7.+t*.12); if(abs(k-.66-.1*sin(floor(an/6.2832*7.+t*.12)*2.4))<.045&&nt>.4&&nt<.56) i=PN; } }
  for(int j=0;j<nL;j++){ vec2 e=(P-lt[j].xy)*vec2(1.,1.15); float r=length(e); if(r<lt[j].z && (r<lt[j].z*.72 || mod(g.x+g.y,2.)<1.)) { l=2.; } }
  for(int j=0;j<nS;j++){ vec2 e=(P-sh[j].xy)/sh[j].zw; if(dot(e,e)<1.){ l=1.; break; } }
  for(int j=0;j<nT;j++){ vec4 a=ta[j], b=tb[j]; float e, k; vec2 d=P-a.xy; if(b.z<.5){ float m=max(abs(d.x),abs(d.y)); e=a.w-m; k=m/a.w; } else if(b.z<1.5){ float cs=sin(a.z), sn=cos(a.z), u=d.x*cs+d.y*sn, v=d.x*sn-d.y*cs; e=min(min(u,a.w-u), b.x*.5-abs(v)); k=u/a.w; } else { float m=length(d); e=min(a.w-m, m-b.x); k=(m-b.x)/(a.w-b.x); }
    if(e>=0.){ float od=mod(floor(P.x)+floor(P.y),2.); i=e<.055?(b.y>.8?R5:R4):k<=b.y?(od<.5?R2:R3):(od<.5?R0:R1); l=0.; } }
  put(i,l); }`;
/** 마지막: 다른 덩어리와 맞닿은 먼 쪽 점에 먹선, 번호 → 색 */
const PF = `#version 300 es
precision highp float; uniform sampler2D A, B, L; uniform vec2 H; uniform vec4 F; uniform float t; out vec4 o;
float dec(vec4 q){ return (floor(q.r*255.+.5)*256.+floor(q.g*255.+.5))/65535.*160.-80.; }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), sz=ivec2(H); vec4 a=texelFetch(A,p,0), b=texelFetch(B,p,0); float n=dec(b), me=floor(a.b*255.+.5)*256.+floor(a.a*255.+.5), fl=floor(b.b*255.+.5); bool ink=false; if(fl<.5&&b.a<.5) n=-99.;
  for(int k=0;k<4;k++){ ivec2 q=p+(k==0?ivec2(1,0):k==1?ivec2(-1,0):k==2?ivec2(0,1):ivec2(0,-1)); if(q.x<0||q.y<0||q.x>=sz.x||q.y>=sz.y) continue; vec4 c=texelFetch(B,q,0); float cf=floor(c.b*255.+.5); if(cf<.5||cf>1.5) continue; vec4 d=texelFetch(A,q,0); float o2=floor(d.b*255.+.5)*256.+floor(d.a*255.+.5); if(o2==me&&n>-90.) continue; float m=dec(c); if(m>n+.12||(abs(m-n)<=.12&&o2>me)) ink=true; }
  float i=ink?INK:floor(a.r*255.+.5), l=ink?0.:floor(a.g*255.+.5); vec4 c=texelFetch(L,ivec2(int(i),int(l)),0);
  if(F.x>0.){ int r=int(3.+floor(F.x*4.99)); float dth=fract(F.x*4.99); vec2 g=mod(gl_FragCoord.xy,2.); float th=(g.x+g.y*2.==0.?.2:g.x+g.y*2.==3.?.4:g.x>.5?.6:.8); if(dth>th) r++; r=min(r,7); if(r>3){ // 색 번호를 되찾아 장막 줄에서 읽는다
      c=texelFetch(L,ivec2(int(i),r),0); } }
  o=vec4(c.rgb,1.); }`;
export async function bytes(u) { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
export class GL {
  constructor(canvas, pal) { const g = this.g = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); if (!g) throw Error('WebGL2가 없는 브라우저'); this.c = canvas; const D = Object.entries(pal).map(([k, v]) => `#define ${k} ${v}.0`).join('\n'), prog = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const o = g.createShader(t), S = s.replace('\n', '\n' + D + '\n'); g.shaderSource(o, S); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(o)); g.attachShader(p, o); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); } return { p, u }; };
    this.geo = prog(VS, FS); this.spr = prog(SV, SF); this.gnd = prog(FULL, GF); this.post = prog(FULL, PF); this.empty = g.createVertexArray(); this.sb = g.createBuffer(); this.sv = this.layout(this.sb); this.sd = new Float32Array(9 * 6 * 6000); this.n = 0; g.bindBuffer(g.ARRAY_BUFFER, this.sb); g.bufferData(g.ARRAY_BUFFER, this.sd.byteLength, g.DYNAMIC_DRAW); }
  layout(buf) { const g = this.g, v = g.createVertexArray(); g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, buf); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 36, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.FLOAT, false, 36, 16); g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 1, g.FLOAT, false, 36, 32); return v; }
  idx(d, w, h) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8UI, w, h, 0, g.RED_INTEGER, g.UNSIGNED_BYTE, d); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.NEAREST], [g.TEXTURE_MAG_FILTER, g.NEAREST], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }
  rgba(d, w, h) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, d); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.NEAREST], [g.TEXTURE_MAG_FILTER, g.NEAREST], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }
  mesh(d) { const g = this.g, b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); return { v: this.layout(b), n: d.length / 9 }; }
  size(W, H) { if (this.W === W && this.H === H) return; const g = this.g; this.W = W; this.H = H; this.c.width = W; this.c.height = H; for (const o of [this.A, this.B]) if (o) g.deleteTexture(o); if (this.D) g.deleteRenderbuffer(this.D); this.fb ??= g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); this.A = this.rgba(null, W, H); this.B = this.rgba(null, W, H); this.D = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, this.D); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, W, H); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.A, 0); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT1, g.TEXTURE_2D, this.B, 0); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, this.D); g.drawBuffers([g.COLOR_ATTACHMENT0, g.COLOR_ATTACHMENT1]); }
  /** 네모 한 장: 화면 자리 x,y(정수) · 그림판 자리 · 가까움 */ quad(x, y, w, h, u, v, near, lut, part, flip, ink = 1) { if (this.n >= 6000 || x >= this.W || y >= this.H || x + w <= 0 || y + h <= 0) return; const u0 = flip ? u + w : u, u1 = flip ? u : u + w, d = this.sd; let o = this.n++ * 54; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { d[o] = x + a * w; d[o + 1] = y + b * h; d[o + 2] = a ? u1 : u0; d[o + 3] = v + b * h; d[o + 4] = near; d[o + 5] = 0; d[o + 6] = lut; d[o + 7] = ink; d[o + 8] = part; o += 9; } }
  frame(R) { const g = this.g, { W, H } = this, c = R.cam, set = (p) => { g.useProgram(p.p); const u = p.u; if (u.C) g.uniform4f(u.C, c.x, c.z, c.yaw, c.ux); if (u.V) g.uniform4f(u.V, c.gz, c.hy, c.kp, c.per); if (u.S) g.uniform4f(u.S, c.cx, c.cy, p === this.geo ? 0 : R.skyX || 0, p === this.geo ? c.kv : R.moonX || 0); if (u.H) g.uniform2f(u.H, W, H); if (u.t) g.uniform1f(u.t, R.t); }, tex = (i, t, u) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(u, i); };
    g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.viewport(0, 0, W, H); g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.depthMask(true); g.clearDepth(1); g.clear(g.DEPTH_BUFFER_BIT);
    { const u = this.gnd.u, S = R.scene; set(this.gnd); tex(0, S.ground, u.G); tex(1, R.sky || S.ground, u.K); g.uniform2f(u.KS, ...(R.skySize || [1, 1])); g.uniform4f(u.M, S.nx, S.nz, S.out || 0, S.south || 0); g.uniform4f(u.CK, S.room ? 1 : 0, 0, S.tx || 48, S.tz || 40); g.uniform4f(u.PT, ...(R.portal || [0, 0, 0, 0])); const arr = (k, n, a) => { const m = Math.min(a.length, k === 'sh' ? 40 : 24); g.uniform1i(u[n], m); if (m) return a.slice(0, m); }; let a = arr('sh', 'nS', R.shadows); if (a) g.uniform4fv(u.sh, a.flat()); a = arr('ta', 'nT', R.teles); if (a) { g.uniform4fv(u.ta, a.map(q => q[0]).flat()); g.uniform4fv(u.tb, a.map(q => q[1]).flat()); } a = arr('lt', 'nL', R.glow); if (a) g.uniform4fv(u.lt, a.map(q => [q[0], q[1], q[2], 0]).flat()); g.bindVertexArray(this.empty); g.drawArrays(g.TRIANGLES, 0, 3); }
    g.enable(g.DEPTH_TEST); g.depthFunc(g.LESS); if (R.scene.mesh) { set(this.geo); tex(0, R.scene.atlas, this.geo.u.T); g.bindVertexArray(R.scene.mesh.v); g.drawArrays(g.TRIANGLES, 0, R.scene.mesh.n); }
    if (this.n) { set(this.spr); tex(0, R.sprites, this.spr.u.T); g.bindVertexArray(this.sv); g.bindBuffer(g.ARRAY_BUFFER, this.sb); g.bufferSubData(g.ARRAY_BUFFER, 0, this.sd, 0, this.n * 54); g.drawArrays(g.TRIANGLES, 0, this.n * 6); }
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.disable(g.DEPTH_TEST); set(this.post); tex(0, this.A, this.post.u.A); tex(1, this.B, this.post.u.B); tex(2, R.lut, this.post.u.L); g.uniform4f(this.post.u.F, R.fade || 0, 0, 0, 0); g.bindVertexArray(this.empty); g.drawArrays(g.TRIANGLES, 0, 3); this.quads = this.n; this.n = 0; }
}
/** 셈으로 하는 같은 투영: 바닥 자리(+높이) → 화면 점 */
export const project = (c, x, z, y0 = 0, h = 0, ax = x, az = z) => { const co = Math.cos(c.yaw), s = Math.sin(c.yaw), r = (X, Z) => [(X - c.x) * co - (Z - c.z) * s, (X - c.x) * s + (Z - c.z) * co], A = r(ax, az), Q = r(x, z), w = 1 + c.per * Math.max(0, -A[1] - .5); return [(Q[0] + h * c.kp * A[0]) * c.ux / w + c.cx, (Q[1] * c.gz - (y0 + h) * c.hy + h * c.kp * c.kv * A[1]) * c.ux / w + c.cy, Q[1] * Math.max(c.hy, .05) + (y0 + h) * Math.max(c.gz, .35), w]; };
/** 화면 방향 → 바닥 방향 */ export const toWorld = (c, x, y) => { const co = Math.cos(c.yaw), s = Math.sin(c.yaw); return [x * co + y * s, -x * s + y * co]; };
/** 화면 점 → 바닥 자리(먼 원근 앞쪽만) */ export const floorAt = (c, X, Y) => { const G = c.ux * c.gz; let z = (Y - c.cy) / G, w = 1; if (c.per > 0 && z < -.5) { const y = c.cy - Y, d = G - y * c.per; if (d <= .02 * G) return null; const r = (y - y * c.per * .5) / d; w = 1 + c.per * (r - .5); z = -r; } const x = (X - c.cx) * w / c.ux, [a, b] = toWorld(c, x, z); return [c.x + a, c.z + b]; };
