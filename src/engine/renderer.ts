import * as THREE from 'three/webgpu';
import {
  abs,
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
      } | null>;
    };
  };
  if (!nav.gpu?.requestAdapter) return false;
  try {
    let adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' });
    // Retry once if Chromium's Dawn Vulkan GPU process is still finishing cold startup
    if (!adapter) {
      await new Promise((r) => setTimeout(r, 120));
      adapter = await nav.gpu.requestAdapter({ powerPreference: 'high-performance' });
    }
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
  private quality: GraphicsQuality = 'high';
  private host: HTMLElement;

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
    // Real GPUs run up to 2.0 DPR + hardware MSAA; software CPU SwiftShader runs crisp 0.85 DPR for 2x smoother frame pacing!
    const maxDpr = this.isSoftwareGpu
      ? 0.85
      : quality === 'high'
        ? 2
        : quality === 'medium'
          ? 1.5
          : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = quality !== 'low' || this.isSoftwareGpu;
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
    this.renderer.info.reset();
    this.renderer.render(this.scene, camera);
    const info = this.renderer.info.render;
    this.lastDrawCalls = info.drawCalls || info.frameCalls || info.calls || 0;
    this.lastTriangles = info.triangles || 0;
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
    // Flowing horizontal molten magma streams along trench with jagged cooled basalt crust & glowing white-gold fissures!
    const flowX = wx.mul(0.85).sub(time.mul(speed * 0.55));
    const warpZ = wz.add(sin(flowX.mul(1.1)).mul(0.65)).add(sin(flowX.mul(2.4).sub(wz.mul(1.3))).mul(0.28));
    const stream1 = float(1.0).sub(abs(sin(warpZ.mul(1.45).add(sin(flowX.mul(0.65)).mul(0.8)))));
    const stream2 = float(1.0).sub(abs(sin(flowX.mul(0.55).sub(warpZ.mul(1.85)))));
    const crack = stream1.mul(0.62).add(stream2.mul(0.45));
    const magmaMask = smoothstep(float(0.46), float(0.76), crack);
    const hotCore = smoothstep(float(0.74), float(0.98), crack);
    const whiteHot = smoothstep(float(0.88), float(1.04), crack);
    const crust = color(0x1b110d);
    const magma = mix(color(colorAHex), color(colorBHex), hotCore).add(color(0xfff4c2).mul(whiteHot.mul(0.55)));
    mat.colorNode = mix(crust, magma, magmaMask);
  } else {
    // Sweeping horizontal parallel stormy naval swells rolling toward the pier (ZERO egg-carton polka dots!)
    const sway1 = sin(wx.mul(0.24).add(time.mul(speed * 0.35))).mul(1.45);
    const sway2 = sin(wx.mul(-0.42).add(time.mul(speed * 0.5))).mul(0.85);
    const swell1 = sin(wz.mul(1.75).add(sway1).add(time.mul(speed * 1.25))).mul(0.5).add(0.5);
    const swell2 = sin(wz.mul(3.6).add(sway2).add(wx.mul(0.18)).add(time.mul(speed * 1.75))).mul(0.5).add(0.5);
    const ripple = sin(wz.mul(8.2).sub(wx.mul(0.35)).add(time.mul(speed * 2.6))).mul(0.5).add(0.5);
    const wave = swell1.mul(0.56).add(swell2.mul(0.3)).add(ripple.mul(0.14));
    // Thin crisp linear specular wave crest ribbons (not round dots!)
    const crestLine = smoothstep(float(0.78), float(0.96), swell1.mul(0.72).add(swell2.mul(0.28)));
    // Animated frothy breaking surf right along the quay seawall
    const edgeSurf = float(1.0).sub(smoothstep(float(0.0), float(0.1), uv().y));
    const foamBreak = edgeSurf.mul(swell2.mul(0.55).add(0.45));
    const deepWater = mix(color(colorAHex), color(colorBHex), wave.mul(0.52));
    mat.colorNode = deepWater.add(color(0x8cd6ff).mul(crestLine.mul(0.38))).add(color(0xe4f5ff).mul(foamBreak.mul(0.58)));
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
