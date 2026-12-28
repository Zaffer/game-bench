import * as THREE from 'three/webgpu';

export class TacticalCamera {
  public readonly camera: THREE.PerspectiveCamera;
  private targetPos = new THREE.Vector3(0, 0, 0);
  private currentLook = new THREE.Vector3(0, 0, 0);
  private shakeTrauma = 0;
  private kickX = 0;
  private kickZ = 0;
  public shakeScale = 0.8;

  private baseHeight = 25;
  private baseBack = 16.5;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.5, 220);
    this.updateViewport(aspect);
    this.camera.position.set(0, this.baseHeight, this.baseBack);
    this.camera.lookAt(0, 0, 0);
  }

  /**
   * Adapts tactical camera framing cleanly across Desktop (16:9), Ultrawide (21:9 / 32:9),
   * Large Screen TV, Mobile Landscape, and Mobile Portrait so the operator always has strong visibility.
   */
  public updateViewport(aspect: number): void {
    const safeAspect = Math.max(0.45, Math.min(4.0, aspect));
    this.camera.aspect = safeAspect;

    if (safeAspect < 0.85) {
      // Mobile Portrait: pull camera up & slightly wider FOV so player sees surrounding lanes
      this.camera.fov = 52;
      this.baseHeight = 31;
      this.baseBack = 18;
    } else if (safeAspect > 2.15) {
      // Ultrawide 21:9 / 32:9: crisp panoramic framing without distorting HUD or shrinking units
      this.camera.fov = 38;
      this.baseHeight = 24.5;
      this.baseBack = 16.5;
    } else {
      // Standard 16:9 / 16:10 / TV
      this.camera.fov = 42;
      this.baseHeight = 25.5;
      this.baseBack = 16.8;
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
    this.targetPos.set(x, 0, z);
    this.camera.position.set(x, this.baseHeight, z + this.baseBack);
    this.camera.lookAt(x, 0, z);
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    aimDirX: number,
    aimDirZ: number,
    arenaHalfW: number,
    arenaHalfD: number,
    menuOrbitTime?: number
  ): void {
    if (menuOrbitTime !== undefined) {
      // Cinematic slow orbital overview over the live 3D battlefield during main menu
      const radius = 24;
      const cx = Math.cos(menuOrbitTime * 0.14) * radius;
      const cz = Math.sin(menuOrbitTime * 0.14) * radius;
      this.camera.position.set(cx, 19.5, cz);
      this.camera.lookAt(0, 1.2, 0);
      return;
    }

    const leadDist = 4.4;
    const desiredX = clamp(playerX + aimDirX * leadDist, -arenaHalfW + 6, arenaHalfW - 6);
    const desiredZ = clamp(playerZ + aimDirZ * leadDist, -arenaHalfD + 5, arenaHalfD - 5);

    const smooth = 1 - Math.exp(-8.5 * dt);
    this.currentLook.x += (desiredX - this.currentLook.x) * smooth;
    this.currentLook.z += (desiredZ - this.currentLook.z) * smooth;

    // Decay recoil kick and trauma shake
    const kickDecay = Math.exp(-16 * dt);
    this.kickX *= kickDecay;
    this.kickZ *= kickDecay;
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.1);

    const shake = this.shakeTrauma * this.shakeTrauma;
    const sx = (Math.random() - 0.5) * 1.9 * shake;
    const sy = (Math.random() - 0.5) * 1.1 * shake;
    const sz = (Math.random() - 0.5) * 1.9 * shake;

    this.camera.position.set(
      this.currentLook.x + this.kickX + sx,
      this.baseHeight + sy,
      this.currentLook.z + this.baseBack + this.kickZ + sz
    );
    this.camera.lookAt(this.currentLook.x + sx * 0.35, 0.5, this.currentLook.z + sz * 0.35);
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
