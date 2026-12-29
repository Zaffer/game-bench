import * as THREE from 'three/webgpu';
import {
  abs,
  color,
  float,
  length,
  mix,
  pass,
  positionWorld,
  sin,
  smoothstep,
  texture,
  time,
  uniform,
  uv,
  vec2,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import type { GraphicsQuality } from '../storage/saveManager';

export type RenderBackend = 'webgpu' | 'webgl2';

async function canUseHardwareWebGPU(): Promise<boolean> {
  const nav = navigator as Navigator & {
    gpu?: {
      requestAdapter?: (opts?: { powerPreference?: string }) => Promise<{
        info?: { architecture?: string; vendor?: string; description?: string };
        isFallbackAdapter?: boolean;
      } | null>;
    };
  };
  if (!nav.gpu?.requestAdapter) return false;
  try {
    // Brief cold-start beat so Dawn Vulkan wakes on the very first call (zero double console warning on WebGL2!)
    if (performance.now() < 350) {
      await new Promise((r) => setTimeout(r, 95));
    }
    const adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) return false;
    const ad = adapter as {
      isFallbackAdapter?: boolean;
      info?: { architecture?: string; vendor?: string; description?: string };
    };
    if (ad.isFallbackAdapter) return false;
    const arch = (ad.info?.architecture ?? '').toLowerCase();
    const desc = (ad.info?.description ?? '').toLowerCase();
    if (arch.includes('swiftshader') || desc.includes('swiftshader') || arch.includes('llvmpipe')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    const lower = rendererStr.toLowerCase();
    return lower.includes('swiftshader') || lower.includes('llvmpipe') || lower.includes('software');
  } catch {
    return false;
  }
}

export class TacticalRenderer {
  public renderer!: THREE.WebGPURenderer;
  public readonly scene: THREE.Scene;
  public backend: RenderBackend = 'webgpu';
  public isSoftwareGpu = false;
  public lastDrawCalls = 0;
  public lastTriangles = 0;
  public bloomEnabled = false;
  private quality: GraphicsQuality = 'high';
  private host: HTMLElement;
  private renderPipeline: THREE.RenderPipeline | null = null;
  private pipelineCamera: THREE.Camera | null = null;

  constructor(host: HTMLElement, quality: GraphicsQuality) {
    this.host = host;
    this.quality = quality;
    this.scene = new THREE.Scene();
  }

  private createRenderer(forceWebGL: boolean): THREE.WebGPURenderer {
    const r = new THREE.WebGPURenderer({
      // Real GPUs run full hardware MSAA; CPU SwiftShader avoids 4x software MSAA stall
      antialias: this.quality !== 'low' && !this.isSoftwareGpu,
      powerPreference: 'high-performance',
      forceWebGL,
    });
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.18;
    r.shadowMap.enabled = true;
    // Always use PCFShadowMap so directional shadows are crisp & smooth — ZERO sawtooth staircases!
    r.shadowMap.type = THREE.PCFShadowMap;
    r.info.autoReset = false;
    return r;
  }

  public async init(): Promise<RenderBackend> {
    const useWebGPU = await canUseHardwareWebGPU();
    if (!useWebGPU) {
      this.isSoftwareGpu = detectSoftwareWebGL();
    }

    try {
      this.renderer = this.createRenderer(!useWebGPU);
      this.host.appendChild(this.renderer.domElement);
      await this.renderer.init();
    } catch (err) {
      console.warn('[Renderer] WebGPU init failed, falling back to WebGL2:', err);
      if (this.renderer?.domElement?.parentElement === this.host) {
        this.host.removeChild(this.renderer.domElement);
      }
      this.renderer?.dispose?.();
      this.isSoftwareGpu = detectSoftwareWebGL();
      this.renderer = this.createRenderer(true);
      this.host.appendChild(this.renderer.domElement);
      await this.renderer.init();
    }

    const backendObj = (this.renderer as unknown as { backend?: { isWebGPUBackend?: boolean } }).backend;
    this.backend = backendObj?.isWebGPUBackend ? 'webgpu' : 'webgl2';
    this.applyQuality(this.quality);
    this.resize(this.host.clientWidth || window.innerWidth, this.host.clientHeight || window.innerHeight);
    return this.backend;
  }

  public getShadowMapSize(): number {
    if (this.quality === 'low') return 768;
    if (this.isSoftwareGpu) return 768;
    if (this.quality === 'medium' || this.backend === 'webgl2') return 1024;
    return 2048;
  }

  public applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    if (!this.renderer) return;
    // Real GPUs run up to 2.0 DPR + hardware MSAA + TSL HDR Bloom; software CPU SwiftShader runs crisp 0.85 DPR!
    const maxDpr = this.isSoftwareGpu
      ? 0.85
      : quality === 'high'
        ? 2
        : quality === 'medium'
          ? 1.5
          : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = quality !== 'low' || this.isSoftwareGpu;
    this.bloomEnabled = quality === 'high' && !this.isSoftwareGpu;
    if (!this.bloomEnabled && this.renderPipeline) {
      this.renderPipeline.dispose();
      this.renderPipeline = null;
      this.pipelineCamera = null;
    }
  }

  private ensureRenderPipeline(camera: THREE.Camera): THREE.RenderPipeline | null {
    if (!this.bloomEnabled || !this.renderer) return null;
    if (this.renderPipeline && this.pipelineCamera === camera) return this.renderPipeline;
    try {
      if (this.renderPipeline) this.renderPipeline.dispose();
      const rp = new THREE.RenderPipeline(this.renderer);
      const scenePass = pass(this.scene, camera);
      const sceneColor = scenePass.getTextureNode('output');
      // Subtle selective HDR bloom — makes lava, muzzle flashes, tracers, explosions & orbital beams glow without washing out daytime sand/snow!
      const bloomPass = bloom(sceneColor, 0.26, 0.36, 0.86);
      rp.outputNode = sceneColor.add(bloomPass);
      this.renderPipeline = rp;
      this.pipelineCamera = camera;
      return rp;
    } catch {
      this.bloomEnabled = false;
      this.renderPipeline = null;
      this.pipelineCamera = null;
      return null;
    }
  }

  public resize(width: number, height: number): void {
    if (!this.renderer) return;
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
  }

  public async compileAsync(camera: THREE.Camera): Promise<void> {
    if (!this.renderer) return;
    try {
      const r = this.renderer as unknown as {
        compileAsync?: (scene: THREE.Scene, camera: THREE.Camera) => Promise<void>;
      };
      if (typeof r.compileAsync === 'function') {
        await r.compileAsync(this.scene, camera);
      }
    } catch {
      // Fallback: synchronous warmup render handles shader compilation
    }
  }

  public render(camera: THREE.Camera): void {
    if (!this.renderer) return;
    this.renderer.info.reset();
    const rp = this.ensureRenderPipeline(camera);
    if (rp) {
      rp.render();
    } else {
      this.renderer.render(this.scene, camera);
    }
    const info = this.renderer.info.render;
    const calls = info.drawCalls || info.frameCalls || info.calls || 0;
    const tris = info.triangles || 0;
    // Ignore isolated 1-quad post-process blit counters if RenderPipeline reset mid-frame
    if (calls > 2) this.lastDrawCalls = calls;
    if (tris > 10) this.lastTriangles = tris;
  }

  public dispose(): void {
    if (this.renderPipeline) {
      this.renderPipeline.dispose();
      this.renderPipeline = null;
      this.pipelineCamera = null;
    }
    if (!this.renderer) return;
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.host) {
      this.host.removeChild(this.renderer.domElement);
    }
  }
}

/**
 * TSL World-Space Terrain Material:
 * Blends the procedural PBR tile map with world-space macro tonal variation & battle-wear darkening.
 */
export function createTerrainNodeMaterial(params: {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  tintDarkHex: number;
  tintLightHex: number;
  baseRoughness: number;
  metalness: number;
  useBump?: boolean;
}): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    roughnessMap: params.roughnessMap,
    bumpMap: params.useBump === false ? null : params.bumpMap,
    bumpScale: 0.16,
    roughness: params.baseRoughness,
    metalness: params.metalness,
  });

  const wx = positionWorld.x;
  const wz = positionWorld.z;
  const macro1 = sin(wx.mul(0.09).add(sin(wz.mul(0.075)))).mul(0.5).add(0.5);
  const macro2 = sin(wz.mul(0.12).sub(wx.mul(0.065))).mul(0.5).add(0.5);
  const patch = macro1.mul(0.6).add(macro2.mul(0.4));

  const radial = length(vec2(wx.mul(0.022), wz.mul(0.026)));
  const edgeDarken = float(1.0).sub(smoothstep(float(0.68), float(1.18), radial).mul(0.18));

  const baseTex = texture(params.map);
  const macroTint = mix(color(params.tintDarkHex), color(params.tintLightHex), patch);
  mat.colorNode = baseTex.rgb.mul(macroTint).mul(edgeDarken);
  return mat;
}

/**
 * TSL animated molten magma (sharp jagged glowing cracks between dark cooled basalt crust plates)
 * OR crisp multi-octave directional ocean waves (NO blurry polka-dots!).
 */
export function createAnimatedSurfaceMaterial(
  colorAHex: number,
  colorBHex: number,
  speed = 1.4,
  mode: 'water' | 'lava' = 'water'
): THREE.MeshBasicNodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: false,
  });
  const wx = positionWorld.x;
  const wz = positionWorld.z;

  if (mode === 'lava') {
    // Multi-octave organic cellular volcanic crust plates floating in blazing crimson-orange-gold magma with molten veins
    const t = time.mul(speed * 0.26);
    const qx = wx.mul(0.58).sub(t).add(sin(wz.mul(0.78).add(t.mul(1.3))).mul(0.88));
    const qz = wz.mul(0.68).add(sin(wx.mul(0.64).sub(t.mul(0.9))).mul(0.76));
    const c1 = sin(qx.mul(1.7).add(qz.mul(1.1))).mul(sin(qz.mul(1.5).sub(qx.mul(0.9))));
    const c2 = sin(qx.mul(3.3).sub(qz.mul(2.5)).add(t.mul(1.7))).mul(0.5);
    const c3 = sin(wx.mul(5.4).add(wz.mul(4.1)).sub(t.mul(2.2))).mul(0.28);
    const fissure = float(1.0).sub(abs(c1.add(c2.mul(0.45)))).add(c3.mul(0.25));
    const magmaMask = smoothstep(float(0.46), float(0.76), fissure);
    const hotCore = smoothstep(float(0.74), float(0.95), fissure);
    const whiteHot = smoothstep(float(0.88), float(1.04), fissure);
    const crust = color(0x160e0b);
    const magma = mix(color(colorAHex), color(colorBHex), hotCore).add(color(0xfff4c2).mul(whiteHot.mul(0.82)));
    mat.colorNode = mix(crust, magma, magmaMask);
  } else {
    // Crisp high-frequency wind-driven ocean wavelets + sharp specular moonlight ridges + ragged quay surf (NO blurry ovals!)
    const t = time.mul(speed);
    const w1 = sin(wx.mul(0.28).add(wz.mul(2.1)).add(t.mul(1.25)));
    const w2 = sin(wx.mul(-0.42).add(wz.mul(3.45)).add(t.mul(1.65)));
    const w3 = sin(wx.mul(1.85).add(wz.mul(2.9)).sub(t.mul(1.9)));
    const w4 = sin(wx.mul(-2.75).add(wz.mul(5.8)).add(t.mul(2.35)));
    const w5 = sin(wx.mul(4.1).sub(wz.mul(7.4)).add(t.mul(2.85)));
    const w6 = sin(wx.mul(-5.6).add(wz.mul(9.2)).sub(t.mul(3.2)));
    const chop = w1
      .mul(0.24)
      .add(w2.mul(0.22))
      .add(w3.mul(0.18))
      .add(w4.mul(0.15))
      .add(w5.mul(0.12))
      .add(w6.mul(0.09))
      .mul(0.5)
      .add(0.5);
    const swell = sin(wx.mul(0.12).add(wz.mul(0.22)).add(t.mul(0.22))).mul(0.5).add(0.5);
    const ridge = smoothstep(float(0.68), float(0.88), chop);
    const glint = smoothstep(float(0.84), float(0.95), chop);
    const edgeSurf = float(1.0).sub(smoothstep(float(0.0), float(0.11), uv().y.add(w3.mul(0.022)).add(w4.mul(0.01))));
    const foam = edgeSurf.mul(chop.mul(0.62).add(0.38));
    const deepWater = mix(color(colorAHex), color(colorBHex), chop.mul(0.42).add(swell.mul(0.24)));
    mat.colorNode = deepWater
      .add(color(0x52a8dc).mul(ridge.mul(0.28)))
      .add(color(0xdff5ff).mul(glint.mul(0.52)))
      .add(color(0xdff2ff).mul(foam.mul(0.68)));
  }
  return mat;
}

/**
 * TSL procedural shader material for pulsing military ground target / hazard / blast warning rings.
 */
export function createTacticalRingMaterial(hexColor: number, speed = 4.0): THREE.MeshBasicNodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const centered = uv().sub(vec2(0.5, 0.5));
  const dist = length(centered).mul(2.0);
  const outerRing = smoothstep(float(0.84), float(0.92), dist).mul(
    float(1.0).sub(smoothstep(float(0.95), float(1.0), dist))
  );
  const pulse = sin(dist.mul(14.0).sub(time.mul(speed))).mul(0.5).add(0.5);
  const innerFill = float(1.0)
    .sub(smoothstep(float(0.0), float(0.92), dist))
    .mul(pulse.mul(0.28).add(0.14));

  const alpha = outerRing
    .mul(0.95)
    .add(innerFill)
    .mul(float(1.0).sub(smoothstep(float(0.97), float(1.0), dist)));
  mat.colorNode = color(hexColor).mul(float(1.4));
  mat.opacityNode = alpha;
  return mat;
}

/**
 * TSL procedural shader material for expanding shockwave / EMP rings with uniform color & opacity fade
 * (pooled at boot — ZERO mid-frame shader compilations!).
 */
export function createShockwaveMaterial(hexColor: number): {
  material: THREE.MeshBasicNodeMaterial;
  uOpacity: { value: number };
  uColor: { value: THREE.Color };
} {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const uOpacity = uniform(1.0);
  const uColor = uniform(new THREE.Color(hexColor));
  const centered = uv().sub(vec2(0.5, 0.5));
  const dist = length(centered).mul(2.0);
  const ring = smoothstep(float(0.62), float(0.86), dist).mul(
    float(1.0).sub(smoothstep(float(0.9), float(1.0), dist))
  );
  mat.colorNode = uColor.mul(float(1.85));
  mat.opacityNode = ring.mul(uOpacity);
  return { material: mat, uOpacity, uColor };
}
