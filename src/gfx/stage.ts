import * as THREE from 'three';
import { Pass, rt, NOISE } from './pass';
import { GI } from './gi';
import { Fluid } from './fluid';
import { Batch, MeshInfo, meshMaterial, giMaterial } from './batch';
import { Particles, Ribbons } from './particles';
import { clamp } from '../core/math';

export interface Tier { name: string; scale: number; dpr: number; gi: number; dye: number; vel: number; jac: number; steps: number; parts: number; samples: number; bloom: number }
export const TIERS: Tier[] = [
  { name: 'Potato', scale: 0.5, dpr: 1, gi: 64, dye: 96, vel: 48, jac: 6, steps: 4, parts: 0.25, samples: 0, bloom: 4 },
  { name: 'Phone', scale: 0.8, dpr: 1.5, gi: 96, dye: 208, vel: 72, jac: 10, steps: 4, parts: 0.5, samples: 0, bloom: 5 },
  { name: 'Medium', scale: 1, dpr: 1.25, gi: 160, dye: 320, vel: 104, jac: 14, steps: 5, parts: 0.8, samples: 2, bloom: 6 },
  { name: 'High', scale: 1, dpr: 1.5, gi: 224, dye: 480, vel: 144, jac: 18, steps: 6, parts: 1, samples: 4, bloom: 6 },
  { name: 'Ultra', scale: 1, dpr: 2, gi: 448, dye: 1080, vel: 288, jac: 28, steps: 8, parts: 1.4, samples: 4, bloom: 7 },
];
export interface Env {
  sun: [number, number, number]; /** a world behind it all: x, y, radius, ring out to so many radii */ body?: [number, number, number, number]; bodyC?: [number, number, number]; bodyT?: number; sunDir: number; sunW: number; sky: [number, number, number]; amb: [number, number, number];
  dust: [number, number, number]; dustCol: [number, number, number]; bg0: [number, number, number]; bg1: [number, number, number]; bg2: [number, number, number]; seed: number; star: number; expo: number; relax: number; depthFog: number; /** the fill light that keeps hulls readable */ rk?: number;
}
export const ENVS: Record<string, Env> = {
  shallows: { sun: [3.6, 2.2, 1.05], sunDir: 2.55, sunW: 0.012, sky: [0.05, 0.035, 0.045], amb: [0.05, 0.045, 0.07], dust: [0.021, 0.41, 1.0], dustCol: [0.62, 0.62, 0.70], bg0: [0.010, 0.010, 0.022], bg1: [0.085, 0.050, 0.042], bg2: [0.018, 0.055, 0.085], seed: 11.3, star: 1, expo: 1, relax: 0.10, depthFog: 1, body: [0.60, -0.12, 0.38, 1.75], bodyC: [0.36, 0.27, 0.23], bodyT: 0.42 },
  graveyard: { sun: [2.0, 3.7, 3.9], sunDir: 0.6, sunW: 0.012, sky: [0.02, 0.045, 0.06], amb: [0.03, 0.05, 0.07], dust: [0.026, 0.38, 1.1], dustCol: [0.45, 0.9, 0.95], bg0: [0.004, 0.012, 0.016], bg1: [0.02, 0.10, 0.11], bg2: [0.09, 0.035, 0.02], seed: 47.7, star: 0.8, expo: 1.05, relax: 0.08, depthFog: 1, body: [-0.55, 0.16, 0.17, 0], bodyC: [0.30, 0.44, 0.46], bodyT: 0.2 },
  shelf: { sun: [3.1, 3.0, 1.75], sunDir: 0.9, sunW: 0.011, sky: [0.035, 0.05, 0.035], amb: [0.04, 0.055, 0.055], dust: [0.0145, 0.36, 1.15], dustCol: [0.60, 0.72, 0.52], bg0: [0.006, 0.013, 0.013], bg1: [0.036, 0.078, 0.040], bg2: [0.13, 0.06, 0.02], seed: 23.9, star: 1.2, expo: 1, relax: 0.09, depthFog: 1, body: [-0.50, -0.18, 0.24, 0], bodyC: [0.52, 0.55, 0.56], bodyT: 0.3 },
  north: { sun: [1.7, 2.3, 4.2], sunDir: -0.9, sunW: 0.012, sky: [0.022, 0.028, 0.07], amb: [0.035, 0.04, 0.08], dust: [0.024, 0.36, 1.2], dustCol: [0.55, 0.68, 1.0], bg0: [0.004, 0.006, 0.018], bg1: [0.03, 0.05, 0.17], bg2: [0.11, 0.03, 0.08], seed: 163.2, star: 1.3, expo: 1.08, relax: 0.08, depthFog: 1.1, body: [0.52, 0.10, 0.26, 2.1], bodyC: [0.36, 0.46, 0.72], bodyT: 0.5 },
  convoy: { sun: [3.6, 1.5, 1.15], sunDir: -2.4, sunW: 0.012, sky: [0.05, 0.02, 0.05], amb: [0.05, 0.035, 0.07], dust: [0.018, 0.40, 1.1], dustCol: [0.78, 0.44, 0.46], bg0: [0.010, 0.005, 0.015], bg1: [0.088, 0.024, 0.042], bg2: [0.018, 0.026, 0.085], seed: 83.1, star: 1.1, expo: 1, relax: 0.08, depthFog: 1, body: [0.30, 0.155, 0.185, 2.2], bodyC: [0.36, 0.20, 0.23], bodyT: -0.5 },
  storm: { sun: [0.09, 0.08, 0.17], sunDir: 1.9, sunW: 0.02, sky: [0.004, 0.0035, 0.009], amb: [0.007, 0.0065, 0.014], dust: [0.024, 0.28, 1.5], dustCol: [0.62, 0.56, 0.82], bg0: [0.0012, 0.001, 0.003], bg1: [0.0045, 0.0022, 0.010], bg2: [0.0014, 0.0035, 0.006], seed: 131.9, star: 0.05, rk: 0.16, expo: 1.2, relax: 0.12, depthFog: 1.4, body: [0.55, -0.30, 0.44, 0], bodyC: [0.3, 0.25, 0.52], bodyT: 0.3 },
  depot: { sun: [3.6, 3.5, 3.8], sunDir: -0.7, sunW: 0.010, sky: [0.035, 0.03, 0.035], amb: [0.045, 0.045, 0.055], dust: [0.017, 0.46, 0.9], dustCol: [0.95, 0.85, 0.85], bg0: [0.006, 0.006, 0.009], bg1: [0.10, 0.02, 0.02], bg2: [0.05, 0.055, 0.07], seed: 201.4, star: 1.4, expo: 1, relax: 0.08, depthFog: 0.8, body: [-0.58, 0.20, 0.27, 1.9], bodyC: [0.30, 0.27, 0.30], bodyT: -0.3 },
  deepsill: { sun: [2.4, 1.2, 3.4], sunDir: 2.9, sunW: 0.013, sky: [0.03, 0.015, 0.05], amb: [0.035, 0.025, 0.06], dust: [0.023, 0.34, 1.3], dustCol: [0.75, 0.55, 1.0], bg0: [0.006, 0.003, 0.014], bg1: [0.10, 0.02, 0.11], bg2: [0.01, 0.07, 0.08], seed: 311.4, star: 0.7, expo: 1.05, relax: 0.09, depthFog: 1.1, body: [0.50, -0.12, 0.42, 2.0], bodyC: [0.40, 0.27, 0.60], bodyT: 0.75 },
  base: { sun: [0, 0, 0], sunDir: 1, sunW: 0.01, sky: [0.012, 0.012, 0.02], amb: [0.085, 0.07, 0.085], dust: [0.08, 0.2, 0.16], dustCol: [1, 0.8, 0.6], bg0: [0.004, 0.004, 0.008], bg1: [0.05, 0.03, 0.02], bg2: [0.01, 0.02, 0.03], seed: 5, star: 0.4, expo: 1.15, relax: 0.2, depthFog: 0 },
};
export interface Ripple { x: number; y: number; r: number; w: number; s: number }
export interface View { x: number; y: number; h: number; tilt: number; roll: number; sx: number; sy: number }

export class Stage {
  r: THREE.WebGLRenderer; tier = 3; T = TIERS[3]!; gi = new GI(); fluid = new Fluid(); parts: Particles; rib = new Ribbons(); under: Batch; main: Batch; matM = meshMaterial(); matG = giMaterial();
  cam = new THREE.PerspectiveCamera(30, 1, 1, 900); vp = new THREE.Matrix4(); ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 200); ovp = new THREE.Matrix4(); dummy = new THREE.Camera();
  hdr: THREE.WebGLRenderTarget; blooms: THREE.WebGLRenderTarget[] = []; w = 1; h = 1; pw = 1; ph = 1; dyn = 1; time = 0; gc = new THREE.Vector2(); gs = new THREE.Vector2(1, 1); gc0 = new THREE.Vector2(); gs0 = new THREE.Vector2(1, 1); first = true;
  env: Env = ENVS.shallows!; ripples: Ripple[] = []; hurt = 0; desat = 0; fadeV = 0; ca = 0; tint = [1, 1, 1]; flash = 0; fpx = 0; fpy = 0; holes: [number, number, number][] = [];
  private pBg: Pass; private pField: Pass; private pDown: Pass; private pUp: Pass; private pFinal: Pass; private dustM: THREE.RawShaderMaterial; private dustS = new THREE.Scene(); private pre: Pass; private noFluid = 0; frameMs = 8; bright = 1;
  viewW = 80; viewH = 45; aspect = 1.77; /** xy, strength, radius: the haze thins around these */ clear = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 1));
  constructor(public canvas: HTMLCanvasElement, meshes: Map<string, MeshInfo>) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.r.autoClear = false; this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.toneMapping = THREE.NoToneMapping; this.r.info.autoReset = false;
    this.under = new Batch(meshes, this.matM); this.main = new Batch(meshes, this.matM); this.parts = new Particles(5200);
    this.pBg = new Pass(`uniform vec3 b0,b1,b2,sun,bodyC; uniform vec4 body; uniform vec2 cam,asp,sunP; uniform float seed,star,time,expo,bodyT; ${NOISE} out vec4 o;
      vec3 stars(vec2 p,float d,float t){ vec2 i=floor(p),f=fract(p)-.5; float h=h12(i+seed); vec2 of=(vec2(h12(i+3.1),h12(i+7.7))-.5)*.8; float r=length(f-of); float m=step(1.-d,h); float b=pow(h12(i+13.),6.)*3.+.25; vec3 c=mix(vec3(1.,.75,.55),vec3(.65,.8,1.),h12(i+21.)); return c*m*b*smoothstep(.07,.0,r)*(1.+.3*sin(t*2.+h*80.)); }
      void main(){ vec2 p=(uv-.5)*asp; vec3 c=b0; vec2 w=p*2.2+cam*.0035;
        float n1=fbm(w*.9+seed), n2=fbm(w*1.7+vec2(n1*1.6,-n1)+seed*2.), n3=fbm(w*3.6+n2*2.-seed);
        float shelf=smoothstep(.42,.78,n2*.75+n1*.35); c+=b1*shelf*(.35+1.6*n3*n3)*1.25; c+=b2*smoothstep(.45,.85,fbm(w*1.1-seed*.7+n3*.5))*.9;
        float dk=smoothstep(.5,.7,fbm(w*2.6+31.+n1)); c*=1.-.65*dk;
        vec3 st=stars(p*26.+cam*.02,.10,time)+stars(p*52.+cam*.012,.12,time)*.5+stars(p*95.+cam*.006,.16,time)*.28; c+=st*(1.-shelf*.7)*(1.-dk*.6)*.9;
        if(body.z>0.){ vec2 q=p-body.xy; float ct=cos(bodyT),si=sin(bodyT); vec2 t=vec2(q.x*ct+q.y*si,q.y*ct-q.x*si)/body.z; float R=length(q)/body.z; vec3 L=normalize(vec3(sunP-body.xy,.22)); float aa=.004/body.z; vec3 lit=sun*min(star,1.)*.23;
          float on=smoothstep(1.+aa,1.-aa,R); float rim=dot(q/max(length(q),1e-4),L.xy);
          vec4 rg=vec4(0.); if(body.w>0.){ vec2 e=vec2(t.x,t.y*3.6); float rr=length(e); float s=smoothstep(1.28,1.33,rr)*smoothstep(body.w,body.w-.06,rr); float g=vn(vec2(rr*26.,3.))*.6+vn(vec2(rr*71.,9.))*.4; s*=smoothstep(.22,.62,g)*.8+.08; s*=1.-.85*smoothstep(.015,.0,abs(rr-1.62)); vec2 bk=q/body.z; float sh=smoothstep(.96,1.04,abs(bk.x*L.y-bk.y*L.x)); if(dot(bk,L.xy)>0.) sh=1.; rg=vec4(mix(bodyC,vec3(dot(bodyC,vec3(.33))),.3)*lit*(.05+sh)*1.1,s); }
          if(t.y>0.) c=mix(c,rg.rgb,rg.a*(1.-on));
          if(on>0.){ vec2 n2d=q/body.z; vec3 N=vec3(n2d,sqrt(max(0.,1.-R*R))); float la=t.y+.06*sin(t.x*3.); float wob=vn(vec2(t.x*3.,la*9.)+seed)*.5+vn(vec2(t.x*8.+4.,la*22.))*.25; float bd=body.w>0.?vn(vec2(la*9.+wob*1.2,seed))*.6+vn(vec2(la*23.+wob*1.6,seed+5.))*.4:fbm(vec2(t.x,t.y)*(3.2+1.2*R*R)+seed); vec3 al=bodyC*mix(.45,1.35,bd)*mix(vec3(1.),vec3(1.15,.95,.8),wob);
            if(body.w<=0.){ vec2 m=t*(1.+.45*R*R*R*R); al=bodyC*(.62+.75*smoothstep(.3,.7,fbm(m*2.3+seed))+.25*vn(m*31.)); float sc=3.2; for(int i=0;i<3;i++){ vec2 g=m*sc+seed; vec2 id=floor(g); float h=h12(id+float(i)*17.); vec2 cp=id+.5+(vec2(h12(id+3.),h12(id+9.))-.5)*.44; vec2 k=g-cp; float rr=.02+.27*h*h; float cd=length(k)/rr; if(h>.56){ float side=dot(k/max(length(k),1e-4),L.xy); al*=1.-.34*smoothstep(1.,.8,cd); al*=1.+side*-.5*smoothstep(.55,.92,cd)*smoothstep(1.06,.95,cd)+side*.6*smoothstep(.95,1.04,cd)*smoothstep(1.5,1.04,cd); } sc*=2.1; } }
            float df=dot(N,L); float dd=smoothstep(-.12,.95,df); vec3 pc=al*lit*dd*1.25+al*.012; pc+=lit*bodyC*pow(1.-N.z,3.)*smoothstep(-.25,.5,df)*.9;
            if(body.w>0.){ float yy=t.y*3.6; float rs=length(vec2(t.x,yy-1.1)); pc*=1.-.45*smoothstep(1.3,1.4,rs)*smoothstep(2.,1.8,rs)*step(0.,t.y); }
            c=mix(c,pc+c*.08,on*(1.-shelf*.35)); }
          if(t.y<=0.) c=mix(c,rg.rgb,rg.a);
          c+=lit*bodyC*exp(-max(R-1.,0.)*14.)*(1.-on)*smoothstep(-.35,.9,rim)*.55; }
        vec2 sp=p-sunP; float d=length(sp); vec2 sd=sp/max(d,1e-4); vec3 S=sun*star; float fil=vn(sd*3.6+time*.03)*.6+vn(sd*9.-time*.05+d*5.)*.4; float e=max(d-.017,0.);
        vec3 warm=mix(vec3(1.),normalize(b1+b2+.02)*1.7,smoothstep(.02,.32,d));
        c+=S*smoothstep(.0205,.0165,d)*2.6; c+=S*exp(-e*62.)*.55; c+=S*warm*exp(-e*13.)*(.05+.17*fil*fil)*1.35; c+=S*warm*exp(-d*2.6)*.030; c+=S*exp(-abs(sp.y)*420.)*exp(-abs(sp.x)*5.5)*.10;
        o=vec4(c*expo,1.); }`, { b0: null, b1: null, b2: null, sun: null, cam: new THREE.Vector2(), asp: new THREE.Vector2(), sunP: new THREE.Vector2(), seed: 0, star: 1, time: 0, expo: 1, body: new THREE.Vector4(), bodyC: new THREE.Vector3(), bodyT: 0 });
    this.pField = new Pass(`uniform sampler2D tDye; uniform float ext; out vec4 o; void main(){ vec4 d=texture(tDye,uv); float h=d.g/(1.+d.g*.42); vec3 e=vec3(1.,.36,.09)*min(h,3.)*.8+vec3(.9,.8,.6)*max(0.,h-1.5)*.4; float x=ext*(d.r*.030+d.b*.10+d.a*.02)+min(h,2.)*.05; o=vec4(e*(.10+.05*min(h,3.)),x); }`, { tDye: null, ext: 1 });
    this.dustM = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `precision highp float; in vec3 position; uniform mat4 viewProj; uniform vec2 gc,gs; uniform float z; out vec2 w; void main(){ w=position.xy*gs+gc; gl_Position=viewProj*vec4(w,z,1.); }`, fragmentShader: `precision highp float; in vec2 w; out vec4 o; uniform sampler2D tDye,tL,tV; uniform vec2 gc,gs; uniform vec3 dc; uniform float k,fireK,expo,time; uniform vec4 pl[4]; ${NOISE}
      void main(){ vec2 q=(w-gc)/gs+.5; vec4 d=texture(tDye,q); vec3 L=texture(tL,q).rgb; vec2 v=texture(tV,q).xy;
        float dt=vn(w*.55+v*.02)*.6+vn(w*1.4+9.-v*.03)*.4; float dn=d.r*(.62+.76*dt);
        float cr=.5; if(d.g+d.a>.03){ vec2 u=w*.8-v*.035; vec2 wp=vec2(vn(u*1.3+time*.5),vn(u*1.3+17.-time*.4))-.5; cr=vn(u*1.2+wp*1.8)*.5+vn(u*2.9+wp*2.6-time*.7)*.32+vn(u*6.7+wp*3.+time*1.3)*.18; cr=smoothstep(.25,.72,cr); } d.a*=.3+1.*cr; float od=(dn*.42+d.b*1.5+d.a*.4)*k; float a=1.-exp(-od);
        vec3 c=dc*min(L,vec3(6.))*dn*.27+vec3(.35,.33,.32)*L*d.b*.5+vec3(.6,.9,1.15)*(L+.05)*d.a*.6;
         float h=max(0.,d.g*(.5+.8*dt)*(.3+1.15*cr)-.05); h=h/(1.+h*.26); float sh=1.; for(int i=0;i<4;i++){ vec2 e=w-pl[i].xy; sh*=1.-pl[i].z*exp(-dot(e,e)/(pl[i].w*pl[i].w)); } vec3 f=vec3(1.7,.42,.07)*smoothstep(0.,1.,h)*h+vec3(1.5,.95,.4)*smoothstep(.8,2.6,h)*1.6+vec3(1.2,1.1,1.)*smoothstep(2.4,3.6,h)*.8; f/=1.+dot(f,vec3(.3,.5,.2))*.75; f*=mix(1.,.42+.8*cr,smoothstep(.6,3.,d.g)); f*=vec3(1.05,.86,.72);
        o=vec4((c*k*(.35+.65*sh)+f*fireK*sh)*expo,a*(1.-min(.8,h*.2))*(.5+.5*sh)); }`, uniforms: { viewProj: { value: this.vp }, gc: { value: this.gc }, gs: { value: this.gs }, z: { value: -1.5 }, tDye: { value: null }, tL: { value: null }, tV: { value: null }, dc: { value: new THREE.Color() }, k: { value: 1 }, fireK: { value: 1 }, expo: { value: 1 }, time: { value: 0 }, pl: { value: this.clear } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation });
    const qg = new THREE.BufferGeometry(); qg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); qg.setIndex([0, 1, 2, 0, 2, 3]); const qm = new THREE.Mesh(qg, this.dustM); qm.frustumCulled = false; this.dustS.add(qm);
    this.pre = new Pass(`uniform sampler2D t; uniform vec2 px; out vec4 o; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 q=vec2(float(i&1),float(i>>1))-.5; vec3 s=min(texture(t,uv+q*px*2.).rgb,vec3(40.)); float l=max(s.r,max(s.g,s.b)); s*=1./(1.+l*.25); c+=s; } c*=.25; float l=max(c.r,max(c.g,c.b)); c/=max(.25,1.-l*.25); l=max(c.r,max(c.g,c.b)); o=vec4(c*smoothstep(.55,1.6,l)+c*.02,1.); }`, { t: null, px: new THREE.Vector2() });
    this.pDown = new Pass(`uniform sampler2D t; uniform vec2 px; out vec4 o; void main(){ vec3 c=texture(t,uv).rgb*4.; c+=texture(t,uv+px).rgb+texture(t,uv-px).rgb+texture(t,uv+vec2(px.x,-px.y)).rgb+texture(t,uv+vec2(-px.x,px.y)).rgb; o=vec4(c/8.,1.); }`, { t: null, px: new THREE.Vector2() });
    this.pUp = new Pass(`uniform sampler2D t; uniform vec2 px; uniform float k; out vec4 o; void main(){ vec3 c=vec3(0.); c+=texture(t,uv+vec2(-px.x*2.,0)).rgb+texture(t,uv+vec2(px.x*2.,0)).rgb+texture(t,uv+vec2(0,px.y*2.)).rgb+texture(t,uv+vec2(0,-px.y*2.)).rgb; c+=2.*(texture(t,uv+px).rgb+texture(t,uv-px).rgb+texture(t,uv+vec2(px.x,-px.y)).rgb+texture(t,uv+vec2(-px.x,px.y)).rgb); o=vec4(c/12.*k,1.); }`, { t: null, px: new THREE.Vector2(), k: 1 }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.pFinal = new Pass(`uniform sampler2D t,tB,tDye; uniform vec4 rip[8]; uniform float ripS[8]; uniform int nr; uniform float asp,time,hurt,desat,fade,ca,flash,haze,bright; uniform vec2 fp; uniform vec4 vr; uniform vec3 tint; out vec4 o;
      float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
      vec3 tm(vec3 x){ x*=.82; vec3 a=x*(2.51*x+.03),b=x*(2.43*x+.59)+.14; return clamp(a/b,0.,1.); }
      void main(){ vec2 q=uv; for(int i=0;i<nr;i++){ vec2 d=(uv-rip[i].xy)*vec2(asp,1.); float l=length(d)+1e-4; float x=(l-rip[i].z)/rip[i].w; q-=d/l/vec2(asp,1.)*exp(-x*x)*ripS[i]; }
        if(haze>0.){ vec2 dq=vr.xy+uv*vr.zw; float h=min(texture(tDye,dq).g,2.); q+=vec2(sin(uv.y*160.+time*19.),cos(uv.x*170.-time*23.))*h*.0011*haze; }
        vec2 c=uv-.5; float e=dot(c,c); vec2 sh=c*(e*.010+ca*.012*smoothstep(.06,.4,e)); vec3 col; col.r=texture(t,q+sh).r; col.g=texture(t,q).g; col.b=texture(t,q-sh).b;
        vec3 b=texture(tB,q).rgb; col+=b*.62; col*=tint; col*=1.-e*.75; { vec2 g=min(uv,1.-uv)*vec2(asp,1.); float ed=min(g.x,g.y); col+=vec3(1.,.12,.05)*hurt*exp(-ed*30.)*.42; } if(flash>0.){ vec2 g=(uv-fp)*vec2(asp,1.); col+=vec3(2.4,2.,1.5)*flash*exp(-dot(g,g)*11.); }
        col=tm(col*mix(.45,1.55,bright*.5)); float l=dot(col,vec3(.25,.6,.15)); col=mix(vec3(l),col,1.10-desat); col=pow(col,vec3(1./2.2)); col+=(h12(gl_FragCoord.xy+fract(time)*61.)-.5)*.020; o=vec4(col*(1.-fade),1.); }`,
      { t: null, tB: null, tDye: null, rip: Array.from({ length: 8 }, () => new THREE.Vector4()), ripS: new Array(8).fill(0), nr: 0, asp: 1, time: 0, hurt: 0, desat: 0, fade: 0, ca: 0, flash: 0, fp: new THREE.Vector2(.5, .5), haze: 1, bright: 1, vr: new THREE.Vector4(), tint: new THREE.Vector3(1, 1, 1) });
  }
  setTier(t: number) { this.tier = clamp(t, 0, 4) | 0; this.T = TIERS[this.tier]!; this.dyn = 1; this.w = 0; this.first = true; }
  resize() {
    const cw = Math.max(320, innerWidth), ch = Math.max(240, innerHeight); const dpr = Math.max(Math.min(devicePixelRatio || 1, this.T.dpr) * this.T.scale * this.dyn * (this.tier >= 4 && (devicePixelRatio || 1) < 1.4 ? 1.35 : 1), /* a small screen is cheap: never go blocky on one */ Math.min(1, 420 / Math.min(cw, ch))); let w = Math.round(cw * dpr), h = Math.round(ch * dpr);
    const cap = this.tier >= 4 ? 9.4e6 : this.tier === 3 ? 4.2e6 : this.tier === 2 ? 2.4e6 : this.tier === 1 ? 1.2e6 : 0.42e6; const px = w * h; if (px > cap) { const k = Math.sqrt(cap / px); w = Math.round(w * k); h = Math.round(h * k); }
    this.aspect = cw / ch; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.hdr?.dispose(); this.blooms.forEach(b => b.dispose());
    this.hdr = rt(w, h, { depthBuffer: true, samples: this.T.samples }); this.blooms = []; let bw = w, bh = h; for (let i = 0; i < this.T.bloom; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); this.blooms.push(rt(bw, bh)); }
  }
  /** visible half extents on the play plane for a desired view height at 16:9 (equal area on any aspect) */
  extents(h: number) { const area = h * h * 1.7778; const a = this.aspect; let H = Math.sqrt(area / a); H = clamp(H, h * 0.74, h * 1.75); return { H, W: H * a }; }
  begin() { this.under.begin(); this.main.begin(); this.parts.begin(); this.rib.begin(); }
  project(x: number, y: number, z = 0) { const v = new THREE.Vector4(x, y, z, 1).applyMatrix4(this.vp); return { x: (v.x / v.w * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y / v.w * 0.5) * innerHeight, w: v.w }; }
  unproject(sx: number, sy: number, z = 0) { const nx = sx / innerWidth * 2 - 1, ny = 1 - sy / innerHeight * 2; const inv = this.vp.clone().invert(); const a = new THREE.Vector4(nx, ny, -1, 1).applyMatrix4(inv), b = new THREE.Vector4(nx, ny, 1, 1).applyMatrix4(inv); a.divideScalar(a.w); b.divideScalar(b.w); const t = (z - a.z) / (b.z - a.z); return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; }
  setCam(v: View) {
    const { H, W } = this.extents(v.h); this.viewH = H; this.viewW = W; const c = this.cam; c.aspect = this.aspect; const dist = H / 2 / Math.tan((c.fov / 2) * Math.PI / 180); const st = Math.sin(v.tilt), ct = Math.cos(v.tilt);
    c.near = Math.max(1, dist * 0.2); c.far = dist + 320; c.position.set(v.x + v.sx, v.y + v.sy - st * dist, ct * dist); c.up.set(Math.sin(v.roll), Math.cos(v.roll), 0); if (v.tilt > 0.01) c.up.set(Math.sin(v.roll), 0.3, 1); c.lookAt(v.x + v.sx, v.y + v.sy, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  }
  render(dt: number, v: View) {
    const r = this.r, T = this.T, E = this.env; this.time += dt; this.resize(); this.setCam(v); r.info.reset();
    const tilt = v.tilt > 0.01; const m = tilt ? 1.55 : 1.34; const gh = T.gi; let gw = Math.max(64, Math.round(gh * this.aspect * (tilt ? 0.92 : 1) / 32) * 32); gw = Math.min(gw, gh * 4); this.gi.resize(gw, gh);
    const sz = Math.ceil(this.viewH * m / 2) * 2; this.gs0.copy(this.gs); this.gc0.copy(this.gc); this.gs.set(sz * gw / gh, sz); const tex = sz / gh; const sn = tex * 8; this.gc.set(Math.round(v.x / sn) * sn, Math.round((v.y + (tilt ? this.viewH * 0.12 : 0)) / sn) * sn);
    if (this.first || Math.abs(this.gc.x - this.gc0.x) > sz * 0.7 || Math.abs(this.gc.y - this.gc0.y) > sz * 0.7) { this.gc0.copy(this.gc); this.gs0.copy(this.gs); this.fluid.fresh = true; }
    const da = gw / gh; this.fluid.resize(Math.round(T.vel * da), T.vel, Math.round(T.dye * da), T.dye);
    if (dt > 0) this.fluid.run(r, Math.min(dt, 1 / 30), this.gc0, this.gs0, this.gc, this.gs, { x: E.dust[0], y: E.dust[1], z: E.dust[2] }, E.seed, E.relax, T.jac); else { this.fluid.splats.length = 0; if (this.fluid.fresh) this.fluid.run(r, 0.001, this.gc0, this.gs0, this.gc, this.gs, { x: E.dust[0], y: E.dust[1], z: E.dust[2] }, E.seed, E.relax, 1); }
    this.under.end(); this.main.end(); this.parts.budget = T.parts; this.parts.end(); this.rib.end();
    // GI field
    const o = this.ortho; o.left = -this.gs.x / 2; o.right = this.gs.x / 2; o.top = sz / 2; o.bottom = -sz / 2; o.position.set(this.gc.x, this.gc.y, 0); o.updateProjectionMatrix(); o.updateMatrixWorld(); this.ovp.multiplyMatrices(o.projectionMatrix, o.matrixWorldInverse);
    const F = this.gi.field; F.texture.generateMipmaps = false; this.pField.set({ tDye: this.fluid.dye.a.texture }).render(r, F);
    this.matG.uniforms.viewProj!.value = this.ovp; this.main.scene.overrideMaterial = null; for (const l of this.main.lots.values()) l.mesh.material = this.matG; r.render(this.main.scene, this.dummy); for (const l of this.main.lots.values()) l.mesh.material = this.matM;
    const P = this.parts; P.matGI.uniforms.viewProj!.value = this.ovp; P.matGI.uniforms.minW!.value = tex * 1.1; P.mesh.material = P.matGI; r.render(P.scene, this.dummy); P.mesh.material = P.mat;
    F.texture.generateMipmaps = true; const R = this.rib; R.matGI.uniforms.viewProj!.value = this.ovp; R.mesh.material = R.matGI; const vis = R.mesh.visible; R.mesh.visible = true; r.render(R.scene, this.dummy); R.mesh.visible = vis; R.mesh.material = R.mat;
    const sd = new THREE.Vector2(Math.cos(E.sunDir), Math.sin(E.sunDir)); const sunC = new THREE.Color(...E.sun).multiplyScalar(6);
    const shift = new THREE.Vector2((this.gc.x - this.gc0.x) / tex, (this.gc.y - this.gc0.y) / tex); this.gi.run(r, tex, { sunCol: sunC, skyCol: new THREE.Color(...E.sky), sunDir: sd, sunW: E.sunW }, T.steps, shift, this.first ? 1 : 0.62);
    // main HDR
    const cc = [E.bg0, E.bg1, E.bg2].map(c => new THREE.Vector3(...c)); this.pBg.set({ b0: cc[0], b1: cc[1], b2: cc[2], sun: new THREE.Vector3(...E.sun), seed: E.seed, star: E.star, time: this.time, expo: E.expo, bodyT: E.bodyT ?? 0 }); { const b = E.body, k = Math.min(1.2, this.aspect / 1.77); if (b) this.pBg.u.body!.value.set(b[0] * k - v.x * 0.0011, b[1] - v.y * 0.0011, b[2] * Math.max(0.5, Math.min(1, this.aspect / 1.4)), b[3]); else this.pBg.u.body!.value.set(0, 0, 0, 0); if (E.bodyC) this.pBg.u.bodyC!.value.set(...E.bodyC); } this.pBg.u.cam!.value.set(v.x, v.y); this.pBg.u.asp!.value.set(this.aspect, 1); this.pBg.u.sunP!.value.set(sd.x * Math.max(0.52 * this.aspect, 0.42) - v.x * 0.0004, sd.y * 0.4 - v.y * 0.0004);
    r.setRenderTarget(this.hdr); r.clear(true, true, false); this.pBg.render(r, this.hdr);
    const mu = this.matM.uniforms; mu.viewProj!.value = this.vp; mu.tL!.value = this.gi.light; mu.tD!.value = this.gi.dir; mu.tDye!.value = this.fluid.dye.a.texture; mu.gc!.value.copy(this.gc); mu.gs!.value.copy(this.gs); mu.sunCol!.value.setRGB(...E.sun); mu.amb!.value.setRGB(...E.amb); mu.eye!.value.copy(this.cam.position); mu.sunDir!.value.copy(sd); mu.expo!.value = E.expo; mu.depthFog!.value = E.depthFog; mu.fogCol!.value.setRGB(E.bg0[0] + E.bg1[0] * 0.35, E.bg0[1] + E.bg1[1] * 0.35, E.bg0[2] + E.bg1[2] * 0.35);
    mu.rk!.value = 0; r.render(this.under.scene, this.dummy); mu.rk!.value = tilt ? 0.25 : E.rk ?? 1;
    const du = this.dustM.uniforms; du.tDye!.value = this.fluid.dye.a.texture; du.tL!.value = this.gi.light; du.tV!.value = this.fluid.vel.a.texture; du.dc!.value.setRGB(...E.dustCol); du.expo!.value = E.expo; du.k!.value = tilt ? 0.35 : 1; du.fireK!.value = tilt ? 0.62 : 0.3; du.z!.value = tilt ? 0.6 : -1.5; if (!tilt) r.render(this.dustS, this.dummy);
    r.render(this.main.scene, this.dummy);
    for (const mt of [P.mat, R.mat]) { const u = mt.uniforms; u.viewProj!.value = this.vp; u.tL!.value = this.gi.light; u.gc!.value.copy(this.gc); u.gs!.value.copy(this.gs); u.expo!.value = E.expo; }
    r.render(R.scene, this.dummy); r.render(P.scene, this.dummy); du.k!.value = tilt ? 0.35 : 0.30; du.fireK!.value = tilt ? 0.55 : 0.13; du.z!.value = 1.2; r.render(this.dustS, this.dummy);
    // bloom
    const B = this.blooms; this.pre.set({ t: this.hdr.texture }).u.px!.value.set(1 / this.w, 1 / this.h); this.pre.render(r, B[0]!);
    for (let i = 1; i < B.length; i++) { const s = B[i - 1]!; this.pDown.set({ t: s.texture }).u.px!.value.set(1 / s.width, 1 / s.height); this.pDown.render(r, B[i]!); }
    for (let i = B.length - 1; i > 0; i--) { const s = B[i]!; this.pUp.set({ t: s.texture, k: 0.82 }).u.px!.value.set(0.5 / s.width, 0.5 / s.height); this.pUp.render(r, B[i - 1]!); }
    const f = this.pFinal.u; let nr = 0; for (const p of this.ripples) { if (nr >= 8) break; const a = this.project(p.x, p.y); f.rip!.value[nr].set(a.x / innerWidth, 1 - a.y / innerHeight, p.r / this.viewH, Math.max(0.004, p.w / this.viewH)); f.ripS!.value[nr] = p.s; nr++; }
    f.vr!.value.set((v.x + v.sx - this.viewW / 2 - this.gc.x) / this.gs.x + 0.5, (v.y + v.sy - this.viewH / 2 - this.gc.y) / this.gs.y + 0.5, this.viewW / this.gs.x, this.viewH / this.gs.y);
    { const q = this.project(this.fpx, this.fpy); f.fp!.value.set(q.x / innerWidth, 1 - q.y / innerHeight); } this.pFinal.set({ t: this.hdr.texture, tB: B[0]!.texture, tDye: this.fluid.dye.a.texture, nr, asp: this.aspect, time: this.time % 100, hurt: this.hurt, desat: this.desat, fade: this.fadeV, bright: this.bright, ca: this.ca, flash: this.flash, haze: tilt ? 0 : 1 }); f.tint!.value.set(...(this.tint as [number, number, number])); this.pFinal.u.tB!.value = B[0]!.texture; this.pFinal.render(r, null); this.first = false;
  }
}
