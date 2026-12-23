// Scrolling world-anchored fluid. dye: r=dust density, g=fire heat, b=soot, a=frost vapour
import * as THREE from 'three';
import { Pass, rt, Swap, NOISE } from './pass';
export interface Splat { x: number; y: number; r: number; vx: number; vy: number; push: number; dust: number; heat: number; soot: number; frost: number }
const MAX = 192;
export class Fluid {
  vw = 0; vh = 0; dw = 0; dh = 0; vel: Swap; dye: Swap; prs: Swap; div: THREE.WebGLRenderTarget; crl: THREE.WebGLRenderTarget;
  splats: Splat[] = []; private n = 0;
  private advV: Pass; private advD: Pass; private pDiv: Pass; private pJac: Pass; private pGrad: Pass; private pCurl: Pass;
  private sScene = new THREE.Scene(); private sMesh: THREE.Mesh; private sGeo: THREE.InstancedBufferGeometry; private sA: THREE.InstancedBufferAttribute; private sB: THREE.InstancedBufferAttribute; private sC: THREE.InstancedBufferAttribute;
  private mV: THREE.RawShaderMaterial; private mD: THREE.RawShaderMaterial; private cam = new THREE.Camera();
  fresh = true;
  constructor() {
    const W = { tV: null, c0: new THREE.Vector2(), c1: new THREE.Vector2(), size: new THREE.Vector2(), size0: new THREE.Vector2(), dt: 0 };
    const back = `vec2 w=c1+(uv-.5)*size; vec2 q0=(w-c0)/size0+.5; vec2 v=texture(tV,q0).xy; vec2 q=(w-v*dt-c0)/size0+.5;`;
    this.advV = new Pass(`uniform sampler2D tV,tC,tD; uniform vec2 c0,c1,size,size0,px; uniform float dt,diss,vort,time; out vec4 o; void main(){ ${back} vec2 r=texture(tV,q).xy;
      float cl=texture(tC,uv-vec2(px.x,0)).x,cr=texture(tC,uv+vec2(px.x,0)).x,cb=texture(tC,uv-vec2(0,px.y)).x,ct=texture(tC,uv+vec2(0,px.y)).x,cc=texture(tC,uv).x;
      vec2 f=vec2(abs(ct)-abs(cb),abs(cl)-abs(cr)); f/=length(f)+1e-3; r+=f*cc*vort*dt;
      r/=1.+diss*dt; r=clamp(r,vec2(-70.),vec2(70.)); if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) r=vec2(0.); o=vec4(r,0.,1.);} `, { ...W, tC: null, tD: null, diss: 0.9, vort: 6, px: new THREE.Vector2(), time: 0 });
    this.advD = new Pass(`uniform sampler2D tV,tD; uniform vec2 c0,c1,size,size0; uniform float dt,seed,fresh; uniform vec3 dp; uniform float relax; ${NOISE} out vec4 o; void main(){ vec2 w=c1+(uv-.5)*size; vec2 v=texture(tV,uv).xy; vec2 q=(w-v*dt-c0)/size0+.5;
      float tgt=smoothstep(dp.y,dp.y+.28,fbm(w*dp.x+vec2(seed,-seed)))*dp.z; vec4 d=texture(tD,q); if(fresh>.5||q.x<0.||q.y<0.||q.x>1.||q.y>1.) d=vec4(tgt,0.,0.,0.);
      vec2 eb=min(uv,1.-uv); float ed=smoothstep(0.,.07,min(eb.x,eb.y)); d.r=mix(d.r,tgt,1.-exp(-relax*dt)); d.g*=exp(-(2.5+9.*(1.-ed)+max(0.,d.g-2.2)*1.15)*dt); d.b*=exp(-6.*(1.-ed)*dt); d.g=max(0.,d.g-dt*.16); d.b*=exp(-.55*dt); d.a*=exp(-.9*dt); o=clamp(d,vec4(0.),vec4(6.,9.,4.,4.)); }`, { ...W, tD: null, seed: 0, dp: new THREE.Vector3(0.02, 0.4, 1), relax: 0.12, fresh: 1 });
    this.pCurl = new Pass(`uniform sampler2D tV; uniform vec2 px; out vec4 o; void main(){ float l=texture(tV,uv-vec2(px.x,0)).y,r=texture(tV,uv+vec2(px.x,0)).y,b=texture(tV,uv-vec2(0,px.y)).x,t=texture(tV,uv+vec2(0,px.y)).x; o=vec4((r-l-t+b)*.5,0,0,1);} `, { tV: null, px: new THREE.Vector2() });
    this.pDiv = new Pass(`uniform sampler2D tV; uniform vec2 px; out vec4 o; void main(){ float l=texture(tV,uv-vec2(px.x,0)).x,r=texture(tV,uv+vec2(px.x,0)).x,b=texture(tV,uv-vec2(0,px.y)).y,t=texture(tV,uv+vec2(0,px.y)).y; o=vec4((r-l+t-b)*.5,0,0,1);} `, { tV: null, px: new THREE.Vector2() });
    this.pJac = new Pass(`uniform sampler2D tP,tDiv; uniform vec2 px; out vec4 o; void main(){ float l=texture(tP,uv-vec2(px.x,0)).x,r=texture(tP,uv+vec2(px.x,0)).x,b=texture(tP,uv-vec2(0,px.y)).x,t=texture(tP,uv+vec2(0,px.y)).x; o=vec4((l+r+b+t-texture(tDiv,uv).x)*.25,0,0,1);} `, { tP: null, tDiv: null, px: new THREE.Vector2() });
    this.pGrad = new Pass(`uniform sampler2D tP,tV; uniform vec2 px; out vec4 o; void main(){ float l=texture(tP,uv-vec2(px.x,0)).x,r=texture(tP,uv+vec2(px.x,0)).x,b=texture(tP,uv-vec2(0,px.y)).x,t=texture(tP,uv+vec2(0,px.y)).x; o=vec4(texture(tV,uv).xy-vec2(r-l,t-b)*.5,0,1);} `, { tP: null, tV: null, px: new THREE.Vector2() });
    this.sGeo = new THREE.InstancedBufferGeometry(); this.sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.sGeo.setIndex([0, 1, 2, 0, 2, 3]);
    this.sA = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.sB = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.sC = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    for (const a of [this.sA, this.sB, this.sC]) a.setUsage(THREE.DynamicDrawUsage);
    this.sGeo.setAttribute('a', this.sA); this.sGeo.setAttribute('b', this.sB); this.sGeo.setAttribute('d', this.sC);
    const vs = `precision highp float; in vec3 position; in vec4 a,b,d; uniform vec2 c1,size; out vec2 q; out vec4 vb,vd; void main(){ q=position.xy; vb=b; vd=d; gl_Position=vec4((a.xy+q*a.z*2.2-c1)/size*2.,0.,1.); }`;
    const mk = (fs: string) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: `precision highp float; in vec2 q; in vec4 vb,vd; out vec4 o; void main(){ float g=exp(-dot(q,q)*4.8); ${fs} }`, uniforms: { c1: { value: new THREE.Vector2() }, size: { value: new THREE.Vector2() } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, depthTest: false, depthWrite: false });
    this.mV = mk(`o=vec4((vb.xy+q*vb.z*2.)*g,0.,0.);`); this.mD = mk(`o=vd*g;`);
    this.sMesh = new THREE.Mesh(this.sGeo, this.mV); this.sMesh.frustumCulled = false; this.sScene.add(this.sMesh);
  }
  resize(vw: number, vh: number, dw: number, dh: number) {
    if (vw === this.vw && vh === this.vh && dw === this.dw && dh === this.dh) return; for (const s of [this.vel, this.dye, this.prs]) s?.dispose(); this.div?.dispose(); this.crl?.dispose();
    this.vw = vw; this.vh = vh; this.dw = dw; this.dh = dh; this.vel = new Swap(vw, vh, { ch: 2 }); this.prs = new Swap(vw, vh, { ch: 1 }); this.div = rt(vw, vh, { ch: 1 }); this.crl = rt(vw, vh, { ch: 1 }); this.dye = new Swap(dw, dh, {}); this.fresh = true;
  }
  /** a frame passed that nobody drew: what was queued has mostly blown away */
  age() { for (const s of this.splats) { s.heat *= 0.86; s.dust *= 0.94; s.soot *= 0.94; s.frost *= 0.94; s.vx *= 0.9; s.vy *= 0.9; s.push *= 0.9; } this.splats = this.splats.filter(s => Math.abs(s.heat) + Math.abs(s.dust) + Math.abs(s.soot) + Math.abs(s.frost) + Math.abs(s.push) * 0.1 > 0.02); }
  add(s: Partial<Splat> & { x: number; y: number; r: number }) { if (this.splats.length < MAX) this.splats.push({ vx: 0, vy: 0, push: 0, dust: 0, heat: 0, soot: 0, frost: 0, ...s }); }
  run(r: THREE.WebGLRenderer, dt: number, c0: THREE.Vector2, s0: THREE.Vector2, c1: THREE.Vector2, s1: THREE.Vector2, dust: { x: number; y: number; z: number }, seed: number, relax: number, iters: number) {
    const cellx = s1.x / this.vw; const px = new THREE.Vector2(1 / this.vw, 1 / this.vh);
    const W = (p: Pass) => { p.u.c0!.value.copy(c0); p.u.c1!.value.copy(c1); p.u.size!.value.copy(s1); p.u.size0!.value.copy(s0); p.u.dt!.value = dt; };
    this.pCurl.set({ tV: this.vel.a.texture }).u.px!.value.copy(px); this.pCurl.render(r, this.crl);
    W(this.advV); this.advV.set({ tV: this.vel.a.texture, tC: this.crl.texture, vort: 9 }).u.px!.value.copy(px); this.advV.render(r, this.vel.b); this.vel.flip();
    const n = this.splats.length;
    for (let i = 0; i < n; i++) { const s = this.splats[i]!; this.sA.setXYZW(i, s.x, s.y, s.r, 0); this.sB.setXYZW(i, s.vx, s.vy, s.push, 0); this.sC.setXYZW(i, s.dust, s.heat, s.soot, s.frost); }
    this.sGeo.instanceCount = n; const ac = r.autoClear; r.autoClear = false;
    if (n) { this.sA.needsUpdate = this.sB.needsUpdate = this.sC.needsUpdate = true; this.sMesh.material = this.mV; this.mV.uniforms.c1!.value.copy(c1); this.mV.uniforms.size!.value.copy(s1); r.setRenderTarget(this.vel.a); r.render(this.sScene, this.cam); }
    // projection
    this.pDiv.set({ tV: this.vel.a.texture }).u.px!.value.copy(px); this.pDiv.render(r, this.div);
    r.setRenderTarget(this.prs.a); r.setClearColor(0, 0); r.clear(true, false, false);
    for (let i = 0; i < iters; i++) { this.pJac.set({ tP: this.prs.a.texture, tDiv: this.div.texture }).u.px!.value.copy(px); this.pJac.render(r, this.prs.b); this.prs.flip(); }
    this.pGrad.set({ tP: this.prs.a.texture, tV: this.vel.a.texture }).u.px!.value.copy(px); this.pGrad.render(r, this.vel.b); this.vel.flip();
    // dye (velocity now lives in the new rect, so read old dye through c0 but velocity through c1)
    W(this.advD); this.advD.set({ tV: this.vel.a.texture, tD: this.dye.a.texture, seed, relax, fresh: this.fresh ? 1 : 0 }); this.advD.u.dp!.value.set(dust.x, dust.y, dust.z); this.advD.render(r, this.dye.b); this.dye.flip(); this.fresh = false;
    if (n) { this.sMesh.material = this.mD; this.mD.uniforms.c1!.value.copy(c1); this.mD.uniforms.size!.value.copy(s1); r.setRenderTarget(this.dye.a); r.render(this.sScene, this.cam); }
    r.autoClear = ac; this.splats.length = 0; void cellx;
  }
}
