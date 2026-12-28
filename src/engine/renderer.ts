import * as THREE from 'three/webgpu';
import {
  color,
  float,
  length,
  mix,
  positionWorld,
  sin,
  smoothstep,
  texture,
  time,
  uniform,
  uv,
  vec2,
} from 'three/tsl';
import type { GraphicsQuality } from '../storage/saveManager';

export type RenderBackend = 'webgpu' | 'webgl2';

async function canUseHardwareWebGPU(): Promise<boolean> {
  const nav = navigator as Navigator & {
    gpu?: {
      requestAdapter?: (opts?: { powerPreference?: string }) => Promise<{
        info?: { architecture?: string; vendor?: string; description?: string };
        isFallbackAdapter?: boolean;
        requestDevice?: () => Promise<{ destroy?: () => void }>;
      } | null>;
    };
  };
  if (!nav.gpu?.requestAdapter) return false;
  try {
    const adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) return false;
    const ad = adapter as {
      isFallbackAdapter?: boolean;
      info?: { architecture?: string; vendor?: string; description?: string };
      requestDevice?: () => Promise<{ destroy?: () => void }>;
    };
    if (ad.isFallbackAdapter) return false;
    const arch = (ad.info?.architecture ?? '').toLowerCase();
    const desc = (ad.info?.description ?? '').toLowerCase();
    if (arch.includes('swiftshader') || desc.includes('swiftshader') || arch.includes('llvmpipe')) {
      return false;
    }
    if (ad.requestDevice) {
      const testDevice = await ad.requestDevice();
      testDevice?.destroy?.();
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
  private quality: GraphicsQuality = 'high';
  private host: HTMLElement;

  constructor(host: HTMLElement, quality: GraphicsQuality) {
    this.host = host;
    this.quality = quality;
    this.scene = new THREE.Scene();
  }

  private createRenderer(forceWebGL: boolean): THREE.WebGPURenderer {
    const r = new THREE.WebGPURenderer({
      antialias: this.quality !== 'low' && !this.isSoftwareGpu,
      powerPreference: 'high-performance',
      forceWebGL,
    });
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.18;
    r.shadowMap.enabled = this.quality !== 'low';
    r.shadowMap.type = THREE.PCFShadowMap;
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
    } catch {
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
    if (this.isSoftwareGpu) return 512;
    if (this.quality === 'low') return 512;
    if (this.quality === 'medium' || this.backend === 'webgl2') return 1024;
    return 2048;
  }

  public applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    if (!this.renderer) return;
    const maxDpr = this.isSoftwareGpu
      ? 0.85
      : quality === 'high'
        ? 2
        : quality === 'medium'
          ? 1.5
          : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = quality !== 'low';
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

  public render(camera: THREE.Camera): void {
    if (!this.renderer) return;
    this.renderer.render(this.scene, camera);
  }

  public dispose(): void {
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
 * Compiles natively to WGSL (WebGPU) or GLSL (WebGL2).
 */
export function createTerrainNodeMaterial(params: {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  tintDarkHex: number;
  tintLightHex: number;
  baseRoughness: number;
  metalness: number;
}): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    roughnessMap: params.roughnessMap,
    bumpMap: params.bumpMap,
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
 * TSL animated molten magma (with dark basalt crust veins) or shimmering ocean wave surface shader.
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
  const w1 = sin(wx.mul(0.55).add(time.mul(speed))).mul(0.5).add(0.5);
  const w2 = sin(wz.mul(0.62).sub(time.mul(speed * 0.78)).add(wx.mul(0.22))).mul(0.5).add(0.5);
  const combined = w1.mul(0.55).add(w2.mul(0.45));

  if (mode === 'lava') {
    // Cooled dark slag veins floating over incandescent magma!
    const crustMask = smoothstep(float(0.32), float(0.68), combined);
    const hotCore = mix(color(colorAHex), color(colorBHex), smoothstep(float(0.55), float(0.95), combined));
    mat.colorNode = mix(color(0x28130a), hotCore, crustMask);
  } else {
    // Shimmering dark naval water with crisp wave crest highlights
    const crest = smoothstep(float(0.76), float(0.96), combined).mul(0.32);
    mat.colorNode = mix(color(colorAHex), color(colorBHex), combined).add(color(0x6ec8ff).mul(crest));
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
 * TSL procedural shader material for expanding shockwave / EMP rings with uniform opacity fade.
 */
export function createShockwaveMaterial(hexColor: number): {
  material: THREE.MeshBasicNodeMaterial;
  uOpacity: { value: number };
} {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const uOpacity = uniform(1.0);
  const centered = uv().sub(vec2(0.5, 0.5));
  const dist = length(centered).mul(2.0);
  const ring = smoothstep(float(0.62), float(0.86), dist).mul(
    float(1.0).sub(smoothstep(float(0.9), float(1.0), dist))
  );
  mat.colorNode = color(hexColor).mul(float(1.85));
  mat.opacityNode = ring.mul(uOpacity);
  return { material: mat, uOpacity };
}
