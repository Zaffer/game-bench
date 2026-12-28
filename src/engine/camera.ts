import * as THREE from 'three/webgpu';

export class TacticalCamera {
  public readonly camera: THREE.PerspectiveCamera;
  private currentLook = new THREE.Vector3(0, 0, 0);
  private shakeTrauma = 0;
  private kickX = 0;
  private kickZ = 0;
  public shakeScale = 0.8;

  private baseHeight = 20.5;
  private baseBack = 18.2;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.5, 240);
    this.updateViewport(aspect);
    this.camera.position.set(0, this.baseHeight, this.baseBack);
    this.camera.lookAt(0, 0.6, 0);
  }

  /**
   * Heroic 3/4 isometric tactical framing adapted seamlessly for Desktop, Ultrawide (21:9/32:9),
   * Large Screen TV, Mobile Landscape, and Mobile Portrait.
   */
  public updateViewport(aspect: number): void {
    const safeAspect = Math.max(0.42, Math.min(4.0, aspect));
    this.camera.aspect = safeAspect;

    if (safeAspect < 0.85) {
      // Mobile Portrait: elevated & wide 58° FoV so 9:19 phones have true horizontal flank awareness (no tunnel vision!)
      this.camera.fov = 58;
      this.baseHeight = 31.5;
      this.baseBack = 22.8;
    } else if (safeAspect > 2.15) {
      // Ultrawide 21:9 / 32:9: cinematic panoramic warzone framing
      this.camera.fov = 37;
      this.baseHeight = 19.8;
      this.baseBack = 18.4;
    } else {
      // Standard 16:9 / 16:10 / TV
      this.camera.fov = 40;
      this.baseHeight = 20.5;
      this.baseBack = 18.2;
    }

    this.camera.updateProjectionMatrix();
  }

  public addShake(amount: number): void {
    this.shakeTrauma = Math.min(1.0, this.shakeTrauma + amount * this.shakeScale);
  }

  public addRecoilKick(dirX: number, dirZ: number, amount: number): void {
    this.kickX -= dirX * amount * this.shakeScale;
    this.kickZ -= dirZ * amount * this.shakeScale;
  }

  public snapTo(x: number, z: number): void {
    this.currentLook.set(x, 0, z);
    this.camera.position.set(x, this.baseHeight, z + this.baseBack);
    this.camera.lookAt(x, 0.6, z);
  }

  private currentExtraHeight = 0;

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    aimDirX: number,
    aimDirZ: number,
    arenaHalfW: number,
    arenaHalfD: number,
    menuOrbitTime?: number,
    bossPos?: { x: number; z: number } | null
  ): void {
    if (menuOrbitTime !== undefined) {
      const radius = 19.5;
      const cx = Math.cos(menuOrbitTime * 0.16) * radius;
      const cz = Math.sin(menuOrbitTime * 0.16) * radius;
      this.camera.position.set(cx, 12.8 + Math.sin(menuOrbitTime * 0.28) * 1.4, cz);
      this.camera.lookAt(0, 1.4, 0);
      return;
    }

    const leadDist = bossPos ? 2.4 : 4.2;
    let rawX = playerX + aimDirX * leadDist;
    let rawZ = playerZ + aimDirZ * leadDist;
    // Dynamic Boss-Framing: blend camera midpoint toward Boss + pull height up so Boss clears bottom HUD cleanly!
    if (bossPos) {
      rawX = rawX * 0.58 + bossPos.x * 0.42;
      rawZ = rawZ * 0.58 + bossPos.z * 0.42 + (bossPos.z > playerZ ? 2.2 : 0);
    }

    const desiredX = clamp(rawX, -arenaHalfW + 5.5, arenaHalfW - 5.5);
    const desiredZ = clamp(rawZ, -arenaHalfD + 4.5, arenaHalfD - 4.5);

    const smooth = 1 - Math.exp(-8.5 * dt);
    this.currentLook.x += (desiredX - this.currentLook.x) * smooth;
    this.currentLook.z += (desiredZ - this.currentLook.z) * smooth;

    const targetExtraH = bossPos ? 6.4 : 0;
    this.currentExtraHeight += (targetExtraH - this.currentExtraHeight) * (1 - Math.exp(-4.0 * dt));

    const kickDecay = Math.exp(-16 * dt);
    this.kickX *= kickDecay;
    this.kickZ *= kickDecay;
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.2);

    const shake = this.shakeTrauma * this.shakeTrauma;
    const sx = (Math.random() - 0.5) * 1.8 * shake;
    const sy = (Math.random() - 0.5) * 1.0 * shake;
    const sz = (Math.random() - 0.5) * 1.8 * shake;

    this.camera.position.set(
      this.currentLook.x + this.kickX + sx,
      this.baseHeight + this.currentExtraHeight + sy,
      this.currentLook.z + this.baseBack + this.currentExtraHeight * 0.62 + this.kickZ + sz
    );
    this.camera.lookAt(this.currentLook.x + sx * 0.3, 0.75, this.currentLook.z + sz * 0.3);
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
