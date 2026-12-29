import type RAPIER_NS from '@dimforge/rapier3d-simd-compat';
import { COLLISION_GROUPS, makeCollisionGroups, PHYSICS_DT } from '../config/constants';

type RapierModule = typeof RAPIER_NS;

export interface PhysicsDebrisHandle {
  body: RAPIER_NS.RigidBody;
  collider: RAPIER_NS.Collider;
  halfExtents: [number, number, number];
}

export interface PhysicsGrenadeHandle {
  body: RAPIER_NS.RigidBody;
  collider: RAPIER_NS.Collider;
}

export class PhysicsWorld {
  private RAPIER!: RapierModule;
  public world!: RAPIER_NS.World;
  public initialized = false;
  public mode: 'rapier3d-simd' = 'rapier3d-simd';

  private groundBody: RAPIER_NS.RigidBody | null = null;
  private trackedBodies = new Set<RAPIER_NS.RigidBody>();

  public async init(): Promise<void> {
    if (!this.initialized) {
      const mod = await import('@dimforge/rapier3d-simd-compat');
      this.RAPIER = mod.default;
      await this.RAPIER.init();
      this.initialized = true;
    }
    this.resetWorld();
  }

  public resetWorld(): void {
    this.groundBody = null;
    this.trackedBodies.clear();
    if (this.world) {
      this.world.free();
    }
    const RAPIER = this.RAPIER;
    this.world = new RAPIER.World({ x: 0, y: -22, z: 0 });
    this.world.integrationParameters.dt = PHYSICS_DT;

    // Ground plane cuboid
    const groundDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0);
    this.groundBody = this.world.createRigidBody(groundDesc);
    const groundCol = RAPIER.ColliderDesc.cuboid(120, 0.5, 120)
      .setFriction(0.85)
      .setRestitution(0.25)
      .setCollisionGroups(
        makeCollisionGroups(
          COLLISION_GROUPS.GROUND,
          COLLISION_GROUPS.PLAYER |
            COLLISION_GROUPS.ENEMY |
            COLLISION_GROUPS.DEBRIS |
            COLLISION_GROUPS.GRENADE
        )
      );
    this.world.createCollider(groundCol, this.groundBody);
  }

  public step(): void {
    if (!this.world) return;
    this.world.step();
  }

  public createStaticBox(
    x: number,
    y: number,
    z: number,
    hx: number,
    hy: number,
    hz: number,
    group: number = COLLISION_GROUPS.WALL
  ): RAPIER_NS.RigidBody {
    const RAPIER = this.RAPIER;
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
    const col = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setFriction(0.35)
      .setRestitution(0.35)
      .setCollisionGroups(
        makeCollisionGroups(
          group,
          COLLISION_GROUPS.PLAYER |
            COLLISION_GROUPS.ENEMY |
            COLLISION_GROUPS.DEBRIS |
            COLLISION_GROUPS.GRENADE
        )
      );
    this.world.createCollider(col, body);
    this.trackedBodies.add(body);
    return body;
  }

  public createCharacterBody(
    x: number,
    z: number,
    radius: number,
    halfHeight: number,
    isPlayer: boolean,
    mass = 1.0
  ): RAPIER_NS.RigidBody {
    const RAPIER = this.RAPIER;
    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, halfHeight + radius + 0.02, z)
      .lockRotations()
      .setLinearDamping(8.0)
      .setCcdEnabled(isPlayer);
    const body = this.world.createRigidBody(desc);
    const myGroup = isPlayer ? COLLISION_GROUPS.PLAYER : COLLISION_GROUPS.ENEMY;
    const filter = isPlayer
      ? COLLISION_GROUPS.GROUND |
        COLLISION_GROUPS.WALL |
        COLLISION_GROUPS.COVER |
        COLLISION_GROUPS.ENEMY |
        COLLISION_GROUPS.BARREL
      : COLLISION_GROUPS.GROUND |
        COLLISION_GROUPS.WALL |
        COLLISION_GROUPS.COVER |
        COLLISION_GROUPS.PLAYER |
        COLLISION_GROUPS.ENEMY |
        COLLISION_GROUPS.BARREL;

    const col = RAPIER.ColliderDesc.cylinder(halfHeight, radius)
      .setDensity(mass)
      .setFriction(0.05)
      .setRestitution(0.0)
      .setCollisionGroups(makeCollisionGroups(myGroup, filter));
    this.world.createCollider(col, body);
    this.trackedBodies.add(body);
    return body;
  }

  public createDebrisBox(
    x: number,
    y: number,
    z: number,
    hx: number,
    hy: number,
    hz: number,
    vx: number,
    vy: number,
    vz: number
  ): PhysicsDebrisHandle {
    const RAPIER = this.RAPIER;
    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setLinvel(vx, vy, vz)
      .setAngvel({
        x: (Math.random() - 0.5) * 14,
        y: (Math.random() - 0.5) * 14,
        z: (Math.random() - 0.5) * 14,
      })
      .setLinearDamping(0.45)
      .setAngularDamping(0.6);
    const body = this.world.createRigidBody(desc);
    const col = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setFriction(0.7)
      .setRestitution(0.42)
      .setCollisionGroups(
        makeCollisionGroups(
          COLLISION_GROUPS.DEBRIS,
          COLLISION_GROUPS.GROUND | COLLISION_GROUPS.WALL | COLLISION_GROUPS.COVER
        )
      );
    const collider = this.world.createCollider(col, body);
    this.trackedBodies.add(body);
    return { body, collider, halfExtents: [hx, hy, hz] };
  }

  public createGrenadeBody(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number
  ): PhysicsGrenadeHandle {
    const RAPIER = this.RAPIER;
    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setLinvel(vx, vy, vz)
      .setAngvel({ x: 8, y: 12, z: -6 })
      .setLinearDamping(0.35)
      .setCcdEnabled(true);
    const body = this.world.createRigidBody(desc);
    const col = RAPIER.ColliderDesc.ball(0.22)
      .setFriction(0.6)
      .setRestitution(0.55)
      .setCollisionGroups(
        makeCollisionGroups(
          COLLISION_GROUPS.GRENADE,
          COLLISION_GROUPS.GROUND | COLLISION_GROUPS.WALL | COLLISION_GROUPS.COVER
        )
      );
    const collider = this.world.createCollider(col, body);
    this.trackedBodies.add(body);
    return { body, collider };
  }

  public removeBody(body: RAPIER_NS.RigidBody | null | undefined): void {
    if (!body || !this.world) return;
    if (this.trackedBodies.has(body)) {
      this.trackedBodies.delete(body);
      try {
        this.world.removeRigidBody(body);
      } catch {
        // already freed
      }
    }
  }

  public dispose(): void {
    if (this.world) {
      this.world.free();
    }
    this.trackedBodies.clear();
  }
}
