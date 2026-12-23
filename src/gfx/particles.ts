import * as THREE from 'three';
// kinds: 0 glow, 1 streak, 2 smoke, 3 ring, 4 shard/ember, 5 glyph-disc
export interface PSpec { x: number; y: number; z?: number; vx?: number; vy?: number; life: number; size: number; size1?: number; r: number; g: number; b: number; a?: number; kind?: number; drag?: number; rot?: number; spin?: number; gi?: number }
const S = 16;
export class Particles {
  max: number; n = 0; x: Float32Array; y: Float32Array; z: Float32Array; vx: Float32Array; vy: Float32Array; t: Float32Array; life: Float32Array; s0: Float32Array; s1: Float32Array; c: Float32Array; kind: Uint8Array; drag: Float32Array; rot: Float32Array; spin: Float32Array; gi: Float32Array;
  geo: THREE.InstancedBufferGeometry; buf: THREE.InstancedInterleavedBuffer; data: Float32Array; mesh: THREE.Mesh; scene = new THREE.Scene(); mat: THREE.RawShaderMaterial; matGI: THREE.RawShaderMaterial; budget = 1; extra = 0; qd = new Float32Array(1400 * S);
  constructor(max: number) {
    this.max = max; const f = () => new Float32Array(max); this.x = f(); this.y = f(); this.z = f(); this.vx = f(); this.vy = f(); this.t = f(); this.life = f(); this.s0 = f(); this.s1 = f(); this.c = new Float32Array(max * 4); this.kind = new Uint8Array(max); this.drag = f(); this.rot = f(); this.spin = f(); this.gi = f();
    this.geo = new THREE.InstancedBufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    const cap = max + 1400; this.data = new Float32Array(cap * S); this.buf = new THREE.InstancedInterleavedBuffer(this.data, S, 1); this.buf.setUsage(THREE.DynamicDrawUsage); ['a', 'b', 'd', 'e'].forEach((k, i) => this.geo.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    const vs = (gi: boolean) => `precision highp float; in vec3 position; in vec4 a,b,d,e; uniform mat4 viewProj; uniform float minW; out vec2 q; out vec4 col; flat out vec4 inf; out vec3 wp; void main(){ q=position.xy; vec2 h=vec2(b.x,b.y); ${gi ? 'if(d.w*e.y<=0.001){ gl_Position=vec4(9.); return; } vec2 h0=h; h=max(h*.75,vec2(minW)); col=vec4(d.rgb*d.w*e.y*min(1.,(h0.x*h0.y*.56)/(h.x*h.y)),1.);' : 'col=d;'} float cs=cos(b.z),sn=sin(b.z); vec2 p=q*h; p=vec2(cs*p.x-sn*p.y,sn*p.x+cs*p.y); inf=vec4(a.w,e.x,h.x/h.y,e.z); wp=vec3(a.xy+p,a.z); gl_Position=viewProj*vec4(wp,1.); }`;
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs(false), fragmentShader: `precision highp float; in vec2 q; in vec4 col; flat in vec4 inf; in vec3 wp; out vec4 o; uniform sampler2D tL; uniform vec2 gc,gs; uniform float expo;
      float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
      void main(){ float k=inf.x; float r=length(q); vec3 c=col.rgb; float a=col.a; float add=1.;
        if(k<.5){ float g=exp(-r*r*5.)-.0067; c*=max(0.,g)*a; }
        else if(k<1.5){ float asp=inf.z; vec2 p=vec2(max(0.,abs(q.x)*asp-(asp-1.)),q.y); float g=max(0.,1.-length(p)); float tail=.35+.65*smoothstep(-1.,.8,q.x); c*=(pow(g,1.6)+smoothstep(.55,.9,g)*1.2)*tail*a; }
        else if(k<2.5){ float n=vn(q*1.7+inf.y*31.)*.6+vn(q*3.9+inf.y*17.)*.4; float g=smoothstep(1.,.15,r+(n-.5)*.9); a*=g; vec3 L=texture(tL,(wp.xy-gc)/gs+.5).rgb; o=vec4(c*(L+.04)*a*expo,a); return; }
        else if(k<3.5){ float w=inf.w; float g=smoothstep(w,0.,abs(r-(1.-w))); c*=g*g*a; }
        else if(k>5.5){ float w=inf.w; float hs=(wp.y>-1e9)?1.:1.; float core=smoothstep(.27,.19,r); float ring=smoothstep(.62,.55,r)*(1.-core); float halo=smoothstep(1.,.74,r); vec3 cc=mix(c*ring*1.0,vec3(2.4,2.2,2.1),core)*expo*hs; float al=max(halo*.94,max(core,ring)); o=vec4(cc,al*a); return; }
        else if(k<4.5){ float g=step(max(abs(q.x),abs(q.y)),.8); c*=g*a; }
        else { float g=smoothstep(1.,.93,r); c*=g*a; }
        o=vec4(c*expo,0.); }`,
      uniforms: { viewProj: { value: new THREE.Matrix4() }, tL: { value: null }, gc: { value: new THREE.Vector2() }, gs: { value: new THREE.Vector2(1, 1) }, expo: { value: 1 }, minW: { value: 0.1 } }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, depthTest: false, depthWrite: false });
    this.matGI = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs(true), fragmentShader: `precision highp float; in vec2 q; in vec4 col; flat in vec4 inf; in vec3 wp; out vec4 o; void main(){ float g=smoothstep(1.,.3,length(q)); float x=1.2*g; o=vec4(col.rgb*x,x*.25); }`, uniforms: { viewProj: { value: new THREE.Matrix4() }, minW: { value: 0.2 } }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, depthTest: false, depthWrite: false });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.scene.matrixWorldAutoUpdate = false;
  }
  spawn(p: PSpec) {
    if (this.budget < 1 && !p.gi && Math.random() > this.budget) return; let i = this.n; if (i >= this.max) i = (Math.random() * this.max) | 0; else this.n++;
    this.x[i] = p.x; this.y[i] = p.y; this.z[i] = p.z ?? 0.5; this.vx[i] = p.vx ?? 0; this.vy[i] = p.vy ?? 0; this.t[i] = 0; this.life[i] = p.life; this.s0[i] = p.size; this.s1[i] = p.size1 ?? 0; this.c[i * 4] = p.r; this.c[i * 4 + 1] = p.g; this.c[i * 4 + 2] = p.b; this.c[i * 4 + 3] = p.a ?? 1; this.kind[i] = p.kind ?? 0; this.drag[i] = p.drag ?? 1; this.rot[i] = p.rot ?? Math.random() * 6.28; this.spin[i] = p.spin ?? 0; this.gi[i] = p.gi ?? 0;
  }
  private mv(i: number, j: number) { for (const a of [this.x, this.y, this.z, this.vx, this.vy, this.t, this.life, this.s0, this.s1, this.drag, this.rot, this.spin, this.gi]) a[i] = a[j]!; this.kind[i] = this.kind[j]!; this.c.copyWithin(i * 4, j * 4, j * 4 + 4); }
  update(dt: number) { for (let i = this.n - 1; i >= 0; i--) { this.t[i]! += dt; if (this.t[i]! >= this.life[i]!) { this.n--; if (i !== this.n) this.mv(i, this.n); continue; } const k = Math.exp(-this.drag[i]! * dt); this.vx[i]! *= k; this.vy[i]! *= k; this.x[i]! += this.vx[i]! * dt; this.y[i]! += this.vy[i]! * dt; this.rot[i]! += this.spin[i]! * dt; } }
  begin() { this.extra = 0; }
  /** immediate-mode sprite for this frame only */
  quad(kind: number, x: number, y: number, z: number, hx: number, hy: number, rot: number, r: number, g: number, b: number, a = 1, gi = 0, seed = 0, w = 0.1) { if (this.extra >= 1390) return; const o = this.extra++ * S; const d = this.qd; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = kind; d[o + 4] = hx; d[o + 5] = hy; d[o + 6] = rot; d[o + 7] = 0; d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = a; d[o + 12] = seed; d[o + 13] = gi; d[o + 14] = w; d[o + 15] = 0; }
  end() {
    const d = this.data, m = this.n;
    for (let i = 0; i < m; i++) { const o = i * S; const f = this.t[i]! / this.life[i]!; const s = this.s0[i]! + (this.s1[i]! - this.s0[i]!) * f; const k = this.kind[i]!; let hx = s, hy = s, rot = this.rot[i]!; if (k === 1) { const v = Math.hypot(this.vx[i]!, this.vy[i]!); hx = s + v * 0.022; rot = Math.atan2(this.vy[i]!, this.vx[i]!); }
      const fa = k === 2 ? Math.min(1, f * 6) * (1 - f) : 1 - f * f; d[o] = this.x[i]!; d[o + 1] = this.y[i]!; d[o + 2] = this.z[i]!; d[o + 3] = k; d[o + 4] = Math.max(0.001, hx); d[o + 5] = Math.max(0.001, hy); d[o + 6] = rot; d[o + 8] = this.c[i * 4]!; d[o + 9] = this.c[i * 4 + 1]!; d[o + 10] = this.c[i * 4 + 2]!; d[o + 11] = this.c[i * 4 + 3]! * fa; d[o + 12] = (i * 0.137) % 1; d[o + 13] = this.gi[i]!; d[o + 14] = 0.12; }
    this.data.set(this.qd.subarray(0, this.extra * S), m * S); const n = m + this.extra; this.geo.instanceCount = n; this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, n * S); this.buf.needsUpdate = true;
  }
}
/** dynamic ribbons for cables, beams, arcs, telegraphs */
export class Ribbons {
  cap = 6000; pos = new Float32Array(this.cap * 3); col = new Float32Array(this.cap * 4); uvw = new Float32Array(this.cap * 3); idx = new Uint16Array(this.cap * 6); v = 0; i = 0; geo = new THREE.BufferGeometry(); mesh: THREE.Mesh; scene = new THREE.Scene(); mat: THREE.RawShaderMaterial; matGI: THREE.RawShaderMaterial;
  constructor() {
    for (const [k, a, n] of [['position', this.pos, 3], ['col', this.col, 4], ['uvw', this.uvw, 3]] as const) { const b = new THREE.BufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(k, b); }
    const ib = new THREE.BufferAttribute(this.idx, 1); ib.setUsage(THREE.DynamicDrawUsage); this.geo.setIndex(ib);
    const vs = `precision highp float; in vec3 position,uvw; in vec4 col; uniform mat4 viewProj; out vec3 u; out vec4 c; void main(){ u=uvw; c=col; gl_Position=viewProj*vec4(position,1.); }`;
    const blend = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendEquation: THREE.AddEquation, depthTest: false, depthWrite: false, side: THREE.DoubleSide } as const;
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: `precision highp float; in vec3 u; in vec4 c; out vec4 o; uniform sampler2D tL; uniform vec2 gc,gs; uniform float expo; void main(){ float e=abs(u.x); if(u.z<.5){ float g=max(0.,exp(-e*e*4.)-.0183*e*e); g*=smoothstep(1.,.8,e); o=vec4(c.rgb*(g+smoothstep(.35,.1,e)*1.6)*c.a*expo,0.); } else if(u.z<1.5){ float b=.55+.45*sin(u.y*9.+e*1.5); float s=sqrt(max(0.,1.-e*e)); o=vec4(c.rgb*b*s*expo,1.)*smoothstep(1.,.8,e); } else if(u.z<2.5){ float d=step(.45,fract(u.y*.5)); o=vec4(c.rgb*c.a*d*smoothstep(1.,.5,e)*expo,0.); } else { float s=smoothstep(1.,.72,e); o=vec4(c.rgb*c.a*expo,c.a)*s; } }`, uniforms: { viewProj: { value: new THREE.Matrix4() }, tL: { value: null }, gc: { value: new THREE.Vector2() }, gs: { value: new THREE.Vector2() }, expo: { value: 1 } }, ...blend, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.matGI = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: `precision highp float; in vec3 u; in vec4 c; out vec4 o; void main(){ if(u.z>.5) discard; float g=smoothstep(1.,.2,abs(u.x)); float m=max(c.r,max(c.g,c.b)); o=vec4(c.rgb*c.a*g*.8/(1.+m*.13),g*.1); }`, uniforms: { viewProj: { value: new THREE.Matrix4() } }, ...blend, blendDst: THREE.OneFactor });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.scene.matrixWorldAutoUpdate = false;
  }
  begin() { this.v = this.i = 0; }
  /** pts: flat xy list. mode 0 additive glow, 1 solid rope, 2 dashed, 3 flat paint with alpha */
  line(pts: ArrayLike<number>, w: number, r: number, g: number, b: number, a = 1, mode = 0, z = 0.4, scroll = 0, taper = false) {
    const n = pts.length >> 1; if (n < 2 || this.v + n * 2 > this.cap) return; let L = scroll; const v0 = this.v;
    for (let k = 0; k < n; k++) { const x = pts[k * 2]!, y = pts[k * 2 + 1]!; const a0 = Math.max(0, k - 1) * 2, a1 = Math.min(n - 1, k + 1) * 2; let tx = pts[a1]! - pts[a0]!, ty = pts[a1 + 1]! - pts[a0 + 1]!; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; if (k) L += Math.hypot(x - pts[k * 2 - 2]!, y - pts[k * 2 - 1]!); const ww = taper ? w * (1 - k / (n - 1)) : w;
      for (const s of [-1, 1]) { const v = this.v++; this.pos[v * 3] = x - ty * s * ww; this.pos[v * 3 + 1] = y + tx * s * ww; this.pos[v * 3 + 2] = z; this.col[v * 4] = r; this.col[v * 4 + 1] = g; this.col[v * 4 + 2] = b; this.col[v * 4 + 3] = a; this.uvw[v * 3] = s; this.uvw[v * 3 + 1] = L; this.uvw[v * 3 + 2] = mode; } }
    for (let k = 0; k < n - 1; k++) { const o = v0 + k * 2; const j = this.i; this.idx[j] = o; this.idx[j + 1] = o + 1; this.idx[j + 2] = o + 2; this.idx[j + 3] = o + 1; this.idx[j + 4] = o + 3; this.idx[j + 5] = o + 2; this.i += 6; }
  }
  end() { this.geo.setDrawRange(0, this.i); for (const k of ['position', 'col', 'uvw']) { const a = this.geo.getAttribute(k) as THREE.BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.v * a.itemSize); a.needsUpdate = true; } const ix = this.geo.index!; ix.clearUpdateRanges(); ix.addUpdateRange(0, this.i); ix.needsUpdate = true; this.mesh.visible = this.i > 0; }
}
