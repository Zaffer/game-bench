// Immediate-mode instanced mesh renderer. add() every frame; one draw call per mesh type.
import * as THREE from 'three';
export interface MeshInfo { name: string; geo: THREE.BufferGeometry; anchors: Record<string, [number, number, number]>; radius: number; half: [number, number, number]; center: [number, number, number] }
const STRIDE = 20;
class Lot { buf: THREE.InstancedInterleavedBuffer; data: Float32Array; n = 0; cap = 0; geo: THREE.InstancedBufferGeometry; mesh: THREE.Mesh;
  constructor(public info: MeshInfo, mat: THREE.Material) { this.geo = new THREE.InstancedBufferGeometry(); this.geo.index = info.geo.index; for (const k of ['position', 'normal', 'c0', 'c1']) this.geo.setAttribute(k, info.geo.getAttribute(k)); this.grow(8); this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; }
  /** three remembers how many instances the first buffer held and never draws more, so a bigger buffer has to make it forget */
  grow(n: number) { delete (this.geo as any)._maxInstanceCount; const d = new Float32Array(n * STRIDE); if (this.data) d.set(this.data); this.data = d; this.cap = n; this.buf = new THREE.InstancedInterleavedBuffer(d, STRIDE, 1); this.buf.setUsage(THREE.DynamicDrawUsage); ['i0', 'i1', 'i2', 'i3', 'i4'].forEach((k, i) => this.geo.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); }
}
export interface Look { tint?: number[]; flash?: number; heat?: number; glow?: number; fade?: number; frost?: number; gi?: number }
const WHITE = [1, 1, 1];
export class Batch {
  lots = new Map<string, Lot>(); scene = new THREE.Scene(); draws = 0;
  constructor(public meshes: Map<string, MeshInfo>, public mat: THREE.RawShaderMaterial) { this.scene.matrixWorldAutoUpdate = false; }
  begin() { for (const l of this.lots.values()) l.n = 0; }
  /** yaw about Z, then pitch about local Y, then roll about local X */
  add(name: string, x: number, y: number, z: number, yaw: number, s = 1, look: Look = {}, roll = 0, pitch = 0, sy = s, sz = s) {
    let l = this.lots.get(name); if (!l) { const m = this.meshes.get(name); if (!m) return; l = new Lot(m, this.mat); this.lots.set(name, l); this.scene.add(l.mesh); }
    if (l.n >= l.cap) l.grow(l.cap * 2);
    const d = l.data, o = l.n++ * STRIDE; const cy = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    d[o] = cy * cp * s; d[o + 1] = (cy * sp * sr - syw * cr) * sy; d[o + 2] = (cy * sp * cr + syw * sr) * sz; d[o + 3] = x;
    d[o + 4] = syw * cp * s; d[o + 5] = (syw * sp * sr + cy * cr) * sy; d[o + 6] = (syw * sp * cr - cy * sr) * sz; d[o + 7] = y;
    d[o + 8] = -sp * s; d[o + 9] = cp * sr * sy; d[o + 10] = cp * cr * sz; d[o + 11] = z;
    const t = look.tint ?? WHITE; d[o + 12] = t[0]!; d[o + 13] = t[1]!; d[o + 14] = t[2]!; d[o + 15] = look.flash ?? 0;
    d[o + 16] = look.heat ?? 0; d[o + 17] = look.glow ?? 1; d[o + 18] = look.fade ?? 1; d[o + 19] = look.frost ?? 0;
  }
  anchor(name: string, a: string): [number, number, number] | undefined { return this.meshes.get(name)?.anchors[a]; }
  has(name: string) { return this.meshes.has(name); }
  end() { this.draws = 0; for (const l of this.lots.values()) { l.geo.instanceCount = l.n; l.mesh.visible = l.n > 0; if (l.n) { this.draws++; l.buf.clearUpdateRanges(); l.buf.addUpdateRange(0, l.n * STRIDE); l.buf.needsUpdate = true; } } }
}
const VS_COMMON = `precision highp float; precision highp int; in vec3 position,normal; in vec4 c0,c1,i0,i1,i2,i3,i4; uniform mat4 viewProj;`;
const VS_BODY = `vec4 lp=vec4(position,1.); vec3 wp=vec3(dot(i0,lp),dot(i1,lp),dot(i2,lp));`;
export function meshMaterial() {
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `${VS_COMMON} centroid out vec3 vP,vN; centroid out vec4 vA,vB; out vec4 vT,vX; void main(){ ${VS_BODY} vP=wp; vec3 n=normal; vN=vec3(dot(i0.xyz,n),dot(i1.xyz,n),dot(i2.xyz,n)); vN/=max(1e-4,length(vN)); vA=c0; vB=c1; vT=i3; vX=i4; gl_Position=viewProj*vec4(wp,1.); }`,
    fragmentShader: `precision highp float; centroid in vec3 vP,vN; centroid in vec4 vA,vB; in vec4 vT,vX; layout(location=0) out vec4 o; uniform sampler2D tL,tD,tDye; uniform vec2 gc,gs; uniform vec3 sunCol,amb,eye,fogCol; uniform vec2 sunDir; uniform float time,expo,depthFog,rk;
    float hh(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    void main(){ if(vX.z<.999 && hh(floor(vP*9.))>vX.z) discard;
      float nl0=dot(vN,vN); vec3 N=nl0>1e-4?vN/sqrt(nl0):vec3(0.,0.,1.); if(!(nl0>=0.)) N=vec3(0.,0.,1.); vec3 alb=vA.rgb*vA.rgb; alb=mix(alb,alb*vT.rgb*1.35,vB.a); float ao=vB.r; float metal=vB.g, rough=max(.18,vB.b);
      vec2 q=(vP.xy-gc)/gs+.5; float r=1.1; vec3 F=texture(tL,q+N.xy*r/gs).rgb; vec3 Fc=texture(tL,q).rgb; F=max(F,Fc*.55); vec2 dd=texture(tD,q+N.xy*r*.7/gs).xy; float dl=length(dd);
      vec3 Ld=normalize(vec3(dd/(dl+1e-4)*min(1.,dl*3.+.2),.75)); float nl=max(0.,dot(N,Ld));
      vec3 V=normalize(eye-vP); vec3 diff=F*(.38+.85*nl);
      vec3 S=normalize(vec3(sunDir*1.,.55)); float sv=clamp(dot(texture(tL,q+sunDir*1.5/gs).rgb,vec3(.6)),0.,1.); vec3 key=sunCol*max(0.,dot(N,S))*(.12+.5*sv)*.32;
      vec3 H=normalize(Ld+V); float sp=pow(max(0.,dot(N,H)),mix(90.,8.,rough))*(1.-rough*.7); vec3 HS=normalize(S+V); float sp2=pow(max(0.,dot(N,HS)),mix(120.,10.,rough))*(1.-rough*.7);
      vec3 sc=mix(vec3(.06),alb*1.4+.05,metal);
      vec3 col=alb*(1.-metal*.45)*(diff+key+amb*(.55+.45*N.z)+vec3(.30,.31,.34)*rk*max(0.,dot(N,vec3(-.35,.45,.82))))*ao + sc*(min(F,vec3(4.))*sp*2.+sunCol*sp2*(.15+sv)*1.2)*ao;
      float fr=pow(max(0.,1.-max(0.,dot(N,V))),3.); col+=F*fr*.35*ao;
      vec3 em=mix(vA.rgb*vA.rgb,vA.rgb*vA.rgb*vT.rgb,vB.a)*vA.a*2.6*vX.y; col+=em;
      float rim=max(0.,vX.z-1.); if(rim>0.){ float rm=pow(clamp(1.-N.z,0.,1.),1.4); col+=(alb*(.38+rm*.5)+mix(vec3(1.),vT.rgb,.6)*rm*.28)*rim*ao; }
      float ht=vX.x; col+=vec3(1.5,.30,.04)*ht*ht*(.10+.9*fr+.9*(1.-ao)+metal*.35)*.9;
      col=mix(col,vec3(.55,.85,1.1)*(.35+F+fr),vX.w*(.35+.35*hh(floor(vP*5.))));
      col=mix(col,vec3(1.5,1.35,1.2)+alb,vT.a);
      float dz=max(0.,-vP.z-3.)*depthFog; float fg=1.-exp(-dz*.05); vec4 dy=texture(tDye,q); col=mix(col,fogCol*(.35+.65*Fc)+dy.r*Fc*.03,fg);
      o=vec4(clamp(col*expo,vec3(0.),vec3(30.)),1.); }`,
    uniforms: { viewProj: { value: new THREE.Matrix4() }, tL: { value: null }, tD: { value: null }, tDye: { value: null }, gc: { value: new THREE.Vector2() }, gs: { value: new THREE.Vector2(1, 1) }, sunCol: { value: new THREE.Color() }, amb: { value: new THREE.Color() }, eye: { value: new THREE.Vector3() }, fogCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector2() }, time: { value: 0 }, expo: { value: 1 }, depthFog: { value: 1 }, rk: { value: 1 } }, side: THREE.DoubleSide });
}
/** writes emission/extinction for GI. Solids: moderate extinction so light rims objects. */
export function giMaterial() {
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `${VS_COMMON} out vec4 vA,vX; out vec3 vT; out float vz; void main(){ ${VS_BODY} vA=c0; vX=i4; vT=mix(vec3(1.),i3.rgb,c1.a); vz=wp.z; gl_Position=viewProj*vec4(wp,1.); if(i4.z<.5) gl_Position=vec4(9.); }`,
    fragmentShader: `precision highp float; in vec4 vA,vX; in vec3 vT; in float vz; out vec4 o; uniform float ext,gain; void main(){ if(vz<-3.5||vz>5.) discard; vec3 e=vA.rgb*vA.rgb*vA.a*vX.y*gain+vec3(1.2,.22,.03)*vX.x*vX.x*.7; float em=dot(e,vec3(.4)); float x=ext+min(em,1.)*2.; o=vec4(e*x,x); }`,
    uniforms: { viewProj: { value: new THREE.Matrix4() }, ext: { value: 1.6 }, gain: { value: 1.6 } }, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
}
