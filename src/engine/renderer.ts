import * as THREE from 'three/webgpu';
import { color, float, length, sin, smoothstep, time, uniform, uv, vec2 } from 'three/tsl';
import type { GraphicsQuality } from '../storage/saveManager';

export type RenderBackend = 'webgpu' | 'webgl2';

export class TacticalRenderer {
  public readonly renderer: THREE.WebGPURenderer;
  public readonly scene: THREE.Scene;
  public backend: RenderBackend = 'webgpu';
  private quality: GraphicsQuality = 'high';
  private host: HTMLElement;

  constructor(host: HTMLElement, quality: GraphicsQuality) {
    this.host = host;
    this.quality = quality;
    this.scene = new THREE.Scene();

    this.renderer = new THREE.WebGPURenderer({
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.host.appendChild(this.renderer.domElement);
  }

  public async init(): Promise<RenderBackend> {
    await this.renderer.init();
    const backendObj = (this.renderer as unknown as { backend?: { isWebGPUBackend?: boolean } }).backend;
    this.backend = backendObj?.isWebGPUBackend ? 'webgpu' : 'webgl2';
    this.applyQuality(this.quality);
    this.resize(this.host.clientWidth || window.innerWidth, this.host.clientHeight || window.innerHeight);
    return this.backend;
  }

  public applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const maxDpr = quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = quality !== 'low';
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
  }

  public render(camera: THREE.Camera): void {
    this.renderer.render(this.scene, camera);
  }

  public dispose(): void {
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.host) {
      this.host.removeChild(this.renderer.domElement);
    }
  }
}

/**
 * TSL procedural shader material for pulsing military ground target / hazard / blast warning rings.
 * Compiles natively to WGSL under WebGPU and GLSL under WebGL2 fallback.
 */
export function createTacticalRingMaterial(hexColor: number, speed = 4.0): THREE.MeshBasicNodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const centered = uv().sub(vec2(0.5, 0.5));
  const dist = length(centered).mul(2.0); // 0 at center, 1 at rim
  const outerRing = smoothstep(float(0.84), float(0.92), dist).mul(
    float(1.0).sub(smoothstep(float(0.95), float(1.0), dist))
  );
  const pulse = sin(dist.mul(14.0).sub(time.mul(speed))).mul(0.5).add(0.5);
  const innerFill = float(1.0).sub(smoothstep(float(0.0), float(0.92), dist)).mul(pulse.mul(0.28).add(0.14));

  const alpha = outerRing.mul(0.95).add(innerFill).mul(float(1.0).sub(smoothstep(float(0.97), float(1.0), dist)));
  mat.colorNode = color(hexColor).mul(float(1.35));
  mat.opacityNode = alpha;
  return mat;
}

/**
 * TSL procedural shader material for glowing shockwave / EMP expansion spheres or discs.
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
  mat.colorNode = color(hexColor).mul(float(1.8));
  mat.opacityNode = ring.mul(uOpacity);
  return { material: mat, uOpacity };
}
