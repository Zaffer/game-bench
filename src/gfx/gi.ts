// 2D global illumination: volumetric radiance cascades over an emission/extinction field in world space.
import * as THREE from 'three';
import { Pass, rt, Swap } from './pass';
export class GI {
  W = 0; H = 0; N = 6; field: THREE.WebGLRenderTarget; private cas: Swap; out: THREE.WebGLRenderTarget; private prev: THREE.WebGLRenderTarget;
  private cascade: Pass; private gather: Pass;
  constructor() {
    this.cascade = new Pass(`
      uniform sampler2D tField, tUp; uniform vec2 res; uniform int c, top; uniform float texel; uniform vec3 sunCol, skyCol; uniform vec2 sunDir; uniform float sunW; uniform int steps;
      out vec4 o;
      const float PI=3.14159265;
      void main(){
        float sp=float(1<<c); float dn=float(2<<c); // probe spacing, dir tiles per side
        vec2 probes=res/sp; vec2 px=gl_FragCoord.xy-.5;
        vec2 tile=floor(px/probes); vec2 pr=px-tile*probes; float di=tile.x+tile.y*dn; float nd=dn*dn;
        float ang=(di+.5)/nd*2.*PI; vec2 d=vec2(cos(ang),sin(ang));
        vec2 p0=(pr+.5)*sp; // texel space
        float f4=float(1<<(2*c)); float t0=(f4-1.)/3., t1=(f4*4.-1.)/3.; if(c==0) t0=0.;
        float len=t1-t0; float ds=len/float(steps); float lod=max(0.,log2(ds)-.35);
        vec3 L=vec3(0.); float T=1.; float t=t0+ds*.5; float dw=ds*texel;
        for(int i=0;i<steps;i++){
          vec2 q=(p0+d*t)/res; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) break;
          vec4 s=textureLod(tField,q,lod); float od=s.a*dw; float tr=exp(-od);
          L+=T*s.rgb*(s.a>1e-3?(1.-tr)/s.a:dw); T*=tr; t+=ds;
        }
        if(T>.004){
          if(c==top){ float cs=dot(d,sunDir); L+=T*(skyCol+sunCol*smoothstep(1.-sunW,1.-sunW*.25,cs)); }
          else {
            vec2 up=probes*.5; float dn2=dn*2.; vec3 acc=vec3(0.);
            vec2 pp=clamp((pr+.5)*.5,vec2(.5),up-.5);
            for(int k=0;k<4;k++){ float d2=di*4.+float(k); vec2 t2=vec2(mod(d2,dn2),floor(d2/dn2)); acc+=textureLod(tUp,(t2*up+pp)/(res*2.),0.).rgb; }
            L+=T*acc*.25;
          }
        }
        o=vec4(L,1.);
      }`, { tField: null, tUp: null, res: new THREE.Vector2(), c: 0, top: 5, texel: 1, sunCol: new THREE.Color(), skyCol: new THREE.Color(), sunDir: new THREE.Vector2(1, 0), sunW: 0.02, steps: 6 });
    // rgb = fluence, a unused; second half packs direction: we store dominant direction in a separate channel set via 2 texels? -> use MRT
    this.gather = new Pass(`
      uniform sampler2D tC, tPrev; uniform vec2 res, shift; uniform float blend; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
      uniform sampler2D tPrevD;
      void main(){ vec2 p=gl_FragCoord.xy; vec3 s=vec3(0.); vec2 dir=vec2(0.);
        for(int k=0;k<4;k++){ vec2 t=vec2(float(k&1),float(k>>1)); vec3 c=texelFetch(tC,ivec2(t*res+p-.5),0).rgb; s+=c; float a=(float(k)+.5)*1.5707963; dir+=vec2(cos(a),sin(a))*dot(c,vec3(.3,.55,.15)); }
        vec4 n0=vec4(s*.25,1.); vec4 n1=vec4(dir*.25,0.,1.);
        vec2 q=(p+shift)/res; float b=(q.x<0.||q.y<0.||q.x>1.||q.y>1.)?1.:blend;
        o0=mix(texture(tPrev,q),n0,b); o1=mix(texture(tPrevD,q),n1,b);
      }`, { tC: null, tPrev: null, tPrevD: null, res: new THREE.Vector2(), shift: new THREE.Vector2(), blend: 1 });
  }
  resize(w: number, h: number) {
    if (w === this.W && h === this.H) return; this.field?.dispose(); this.cas?.dispose(); this.out?.dispose(); this.prev?.dispose();
    this.W = w; this.H = h; this.N = 6;
    this.field = rt(w, h, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
    this.cas = new Swap(w * 2, h * 2, {}); this.out = rt(w, h, { count: 2 } as any); this.prev = rt(w, h, { count: 2 } as any);
  }
  /** field must have been rendered (with mips) already */
  run(r: THREE.WebGLRenderer, texel: number, env: { sunCol: THREE.Color; skyCol: THREE.Color; sunDir: THREE.Vector2; sunW: number }, steps: number, shift: THREE.Vector2, blend: number) {
    const u = this.cascade; u.set({ tField: this.field.texture, texel, steps, top: this.N - 1, sunCol: env.sunCol, skyCol: env.skyCol, sunDir: env.sunDir, sunW: env.sunW });
    u.u.res.value.set(this.W, this.H);
    for (let c = this.N - 1; c >= 0; c--) { u.set({ c, tUp: this.cas.b.texture }); u.render(r, this.cas.a); this.cas.flip(); }
    const t = this.out; this.out = this.prev; this.prev = t;
    this.gather.set({ tC: this.cas.b.texture, tPrev: this.prev.textures[0], tPrevD: this.prev.textures[1], blend }); this.gather.u.res.value.set(this.W, this.H); this.gather.u.shift.value.copy(shift);
    this.gather.render(r, this.out);
  }
  get light() { return this.out.textures[0]!; } get dir() { return this.out.textures[1]!; }
}
