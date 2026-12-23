import * as THREE from 'three';
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const mesh = new THREE.Mesh(tri); mesh.frustumCulled = false;
const scene = new THREE.Scene(); scene.add(mesh); scene.matrixAutoUpdate = false; (scene as any).matrixWorldAutoUpdate = false;
export const VS = `precision highp float; in vec3 position; out vec2 uv; void main(){ uv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
export const HEAD = `precision highp float; precision highp sampler2D; precision highp int; in vec2 uv;`;
export type U = Record<string, any>;
export class Pass {
  mat: THREE.RawShaderMaterial; u: Record<string, THREE.IUniform>;
  constructor(frag: string, u: U = {}, opts: Partial<THREE.ShaderMaterialParameters> = {}) {
    this.u = {}; for (const k in u) this.u[k] = { value: u[k] };
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: HEAD + frag, uniforms: this.u, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...opts });
  }
  set(u: U) { for (const k in u) { const e = this.u[k]; if (e) e.value = u[k]; else this.u[k] = { value: u[k] }; } return this; }
  render(r: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) { mesh.material = this.mat; r.setRenderTarget(target); r.render(scene, cam); }
}
export function rt(w: number, h: number, o: Partial<THREE.RenderTargetOptions> & { ch?: 1 | 2 | 4; linear?: boolean; f32?: boolean } = {}) {
  const { ch = 4, linear = true, f32 = false, ...rest } = o;
  const format = ch === 4 ? THREE.RGBAFormat : ch === 2 ? THREE.RGFormat : THREE.RedFormat;
  const t = new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: f32 ? THREE.FloatType : THREE.HalfFloatType, format, minFilter: linear ? THREE.LinearFilter : THREE.NearestFilter, magFilter: linear ? THREE.LinearFilter : THREE.NearestFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false, generateMipmaps: false, colorSpace: THREE.NoColorSpace, ...rest });
  return t;
}
export class Swap {
  a: THREE.WebGLRenderTarget; b: THREE.WebGLRenderTarget;
  constructor(w: number, h: number, o: any = {}) { this.a = rt(w, h, o); this.b = rt(w, h, o); }
  flip() { const t = this.a; this.a = this.b; this.b = t; }
  dispose() { this.a.dispose(); this.b.dispose(); }
}
export const NOISE = `
float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.5+vn(p*2.03+17.)*.27+vn(p*4.1+41.)*.15+vn(p*8.3+5.)*.08; }
`;
