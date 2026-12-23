import * as THREE from 'three';
import type { ComputedShipStats, EnemyArchetype, PippinHatId } from '../types';
import { getProceduralTextures } from './textures';

export interface PlayerShipVisual {
  group: THREE.Group;
  thrusterFlames: THREE.Mesh[];
  radiatorMats: THREE.MeshStandardMaterial[];
  shieldMesh: THREE.Mesh;
  shieldMat: THREE.ShaderMaterial;
  spinRing?: THREE.Mesh;
  chassisTier: 1 | 2 | 3;
}

export function createFresnelShieldMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.0 },
      uHitPulse: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uHitPulse;
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 2.2);
        float hex = 0.5 + 0.5 * sin(vUv.x * 48.0 + uTime * 3.0) * sin(vUv.y * 48.0 - uTime * 2.0);
        float alpha = (fresnel * 0.85 + hex * 0.18 + uHitPulse * 0.65) * uOpacity;
        vec3 col = uColor * (1.2 + uHitPulse * 2.2);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
}

export function buildPlayerShipMesh(
  stats: ComputedShipStats,
  accentOverride?: number
): PlayerShipVisual {
  const tex = getProceduralTextures();
  const group = new THREE.Group();
  const thrusterFlames: THREE.Mesh[] = [];
  const radiatorMats: THREE.MeshStandardMaterial[] = [];

  const tier = stats.chassisTier;
  const hullMap = tier === 1 ? tex.hullRust : tier === 2 ? tex.hullInterceptor : tex.hullSovereign;
  const hullMat = new THREE.MeshStandardMaterial({
    map: hullMap,
    bumpMap: tex.hullBump,
    bumpScale: 0.08,
    metalness: tier === 1 ? 0.55 : tier === 2 ? 0.72 : 0.82,
    roughness: tier === 1 ? 0.68 : tier === 2 ? 0.34 : 0.22,
  });

  const trimColor = accentOverride ?? (tier === 1 ? 0xe87b35 : tier === 2 ? 0x3be8ff : 0xffbe4f);
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    metalness: 0.65,
    roughness: 0.28,
    emissive: new THREE.Color(trimColor),
    emissiveIntensity: tier === 3 ? 0.32 : 0.14,
  });

  const canopyMat = new THREE.MeshStandardMaterial({
    color: tier === 1 ? 0xffb347 : 0x5beeff,
    emissive: new THREE.Color(tier === 1 ? 0xff8c2b : 0x2bd9ff),
    emissiveIntensity: 1.15,
    roughness: 0.1,
    metalness: 0.9,
  });

  const radMat = new THREE.MeshStandardMaterial({
    color: 0x3b4454,
    emissive: new THREE.Color(0xff4d1a),
    emissiveIntensity: 0.08,
    metalness: 0.8,
    roughness: 0.3,
  });
  radiatorMats.push(radMat);

  const flameMat = new THREE.MeshBasicMaterial({
    color: tier === 1 ? 0xff9238 : tier === 2 ? 0x3be8ff : 0xfff0a8,
    transparent: true,
    opacity: 0.9,
  });

  // Ship faces +X in world XZ plane (so nose points along +X, wings along +/-Z)
  let spinRing: THREE.Mesh | undefined;

  if (tier === 1) {
    // TIER 1: "CINDER-0" — Adorably scrappy, asymmetrical, riveted industrial salvage tug!
    const core = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.75, 1.35), hullMat);
    group.add(core);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.95), hullMat);
    nose.position.set(1.25, -0.05, 0);
    group.add(nose);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 1.55), trimMat);
    bumper.position.set(1.68, -0.1, 0);
    group.add(bumper);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.64), canopyMat);
    canopy.position.set(0.55, 0.42, 0.12);
    group.add(canopy);

    // Asymmetrical welded salvage cargo tank on port side
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.4, 10), trimMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(-0.1, 0.02, -0.88);
    group.add(tank);

    // Single rusted autocannon on starboard
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.4, 8), radMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(1.15, 0.04, 0.65);
    group.add(barrel);

    // Rear thruster bell & flame
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.5, 10), hullMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.set(-1.15, 0, 0);
    group.add(nozzle);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.4, 8), flameMat);
    flame.rotation.z = Math.PI / 2;
    flame.position.set(-1.95, 0, 0);
    group.add(flame);
    thrusterFlames.push(flame);
  } else if (tier === 2) {
    // TIER 2: "CINDER-II" — Sleek Twin-Boom Strike Interceptor!
    const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.72, 3.3, 6), hullMat);
    fuselage.rotation.z = -Math.PI / 2;
    fuselage.position.set(0.35, 0, 0);
    group.add(fuselage);

    const midBody = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.62, 1.5), hullMat);
    midBody.position.set(-0.25, 0, 0);
    group.add(midBody);

    // Swept wings
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 1.35), hullMat);
      wing.position.set(-0.35, 0, side * 1.35);
      wing.rotation.y = side * 0.34;
      group.add(wing);

      const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.18), trimMat);
      wingEdge.position.set(-0.25, 0.05, side * 1.98);
      wingEdge.rotation.y = side * 0.34;
      group.add(wingEdge);

      // Twin mounted cannons
      const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.75, 8), radMat);
      gun.rotation.z = Math.PI / 2;
      gun.position.set(1.0, 0.05, side * 0.92);
      group.add(gun);

      // Dual engine flames
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.7, 8), flameMat);
      flame.rotation.z = Math.PI / 2;
      flame.position.set(-1.85, 0, side * 0.56);
      group.add(flame);
      thrusterFlames.push(flame);
    }

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.32, 0.58), canopyMat);
    canopy.position.set(0.45, 0.36, 0);
    group.add(canopy);
  } else {
    // TIER 3: "SOLARIS SOVEREIGN" — God-Level Winged Apex Warship!
    const spear = new THREE.Mesh(new THREE.ConeGeometry(0.84, 4.1, 8), hullMat);
    spear.rotation.z = -Math.PI / 2;
    spear.position.set(0.65, 0, 0);
    group.add(spear);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 1.9), hullMat);
    chassis.position.set(-0.35, 0, 0);
    group.add(chassis);

    // Spinning dorsal Star-Core Resonant Ring!
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: new THREE.Color(0xff9e3d),
      emissiveIntensity: 1.9,
      metalness: 0.9,
      roughness: 0.15,
    });
    spinRing = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.09, 8, 24), ringMat);
    spinRing.rotation.x = Math.PI / 2;
    spinRing.position.set(-0.25, 0.52, 0);
    group.add(spinRing);

    // Articulated double-delta wings + plasma lance pods
    for (const side of [-1, 1]) {
      const mainWing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 1.85), hullMat);
      mainWing.position.set(-0.35, 0, side * 1.75);
      mainWing.rotation.y = side * 0.38;
      group.add(mainWing);

      const forwardBlade = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.42), trimMat);
      forwardBlade.position.set(0.65, 0.06, side * 1.48);
      forwardBlade.rotation.y = -side * 0.18;
      group.add(forwardBlade);

      const radiatorFin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.55), radMat);
      radiatorFin.position.set(-1.1, 0.18, side * 2.25);
      radiatorFin.rotation.y = side * 0.5;
      group.add(radiatorFin);

      // Wing slipstream thruster flames
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.2, 8), flameMat);
      flame.rotation.z = Math.PI / 2;
      flame.position.set(-2.25, 0, side * 0.95);
      group.add(flame);
      thrusterFlames.push(flame);
    }

    // Center apex flame
    const centerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.7, 10), flameMat);
    centerFlame.rotation.z = Math.PI / 2;
    centerFlame.position.set(-2.5, 0, 0);
    group.add(centerFlame);
    thrusterFlames.push(centerFlame);

    const canopy = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 1), canopyMat);
    canopy.scale.set(1.8, 0.58, 0.85);
    canopy.position.set(0.75, 0.36, 0);
    group.add(canopy);
  }

  // Optional wing weapon pods if engineered with twin/wing modules!
  if (stats.hasWingPods && tier < 3) {
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.15, 8), trimMat);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(0.35, -0.05, side * 1.55);
      group.add(pod);
    }
  }

  // Fresnel energy shield sphere
  const shieldMat = createFresnelShieldMaterial(accentOverride ?? 0x39b8ff);
  const shieldRadius = tier === 1 ? 1.85 : tier === 2 ? 2.35 : 2.95;
  const shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(shieldRadius, 20, 14), shieldMat);
  shieldMesh.scale.set(1.15, 0.72, 1.05);
  group.add(shieldMesh);

  return {
    group,
    thrusterFlames,
    radiatorMats,
    shieldMesh,
    shieldMat,
    spinRing,
    chassisTier: tier,
  };
}

export function buildPippinMesh(hat: PippinHatId): THREE.Group {
  const g = new THREE.Group();

  // Chubby brass & cream ceramic tardigrade orb!
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf4c87a,
    metalness: 0.45,
    roughness: 0.3,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xfff3dc,
    metalness: 0.2,
    roughness: 0.5,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x3be8ff });
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xff8a7a });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 14), bodyMat);
  body.scale.set(1.15, 0.92, 0.98);
  g.add(body);

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 12), bellyMat);
  visor.position.set(0.22, -0.02, 0);
  g.add(visor);

  // Expressive oversized glowing eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), eyeMat);
    eye.position.set(0.58, 0.08, side * 0.19);
    g.add(eye);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), cheekMat);
    cheek.position.set(0.52, -0.07, side * 0.27);
    g.add(cheek);

    // Cute stubby articulated grabber paws!
    const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.14, 4, 8), bodyMat);
    paw.position.set(0.2, -0.38, side * 0.38);
    paw.rotation.z = 0.5;
    g.add(paw);
  }

  // Tiny antenna nub
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.26, 6), bodyMat);
  ant.position.set(-0.15, 0.58, 0);
  g.add(ant);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffb84d }));
  bulb.position.set(-0.15, 0.72, 0);
  g.add(bulb);

  // Hats!
  if (hat === 'hardhat') {
    const capMat = new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.25, metalness: 0.2 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
    dome.position.set(0.02, 0.34, 0);
    g.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 14), capMat);
    brim.position.set(0.08, 0.35, 0);
    g.add(brim);
  } else if (hat === 'goggles') {
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x8f5b28, metalness: 0.8, roughness: 0.3 });
    const lensMat = new THREE.MeshBasicMaterial({ color: 0x62ffda });
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 14), rimMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(0.55, 0.26, s * 0.19);
      g.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), lensMat);
      lens.rotation.y = Math.PI / 2;
      lens.position.set(0.57, 0.26, s * 0.19);
      g.add(lens);
    }
  } else if (hat === 'scarf') {
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.85 });
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.11, 8, 18), scarfMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.set(0, -0.22, 0);
    g.add(wrap);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.2), scarfMat);
    tail.position.set(-0.55, -0.26, 0.22);
    tail.rotation.y = 0.4;
    g.add(tail);
  } else if (hat === 'catears') {
    const earMat = new THREE.MeshStandardMaterial({
      color: 0x3be8ff,
      emissive: new THREE.Color(0x3be8ff),
      emissiveIntensity: 1.4,
    });
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 4), earMat);
      ear.position.set(0.05, 0.56, s * 0.28);
      ear.rotation.x = s * 0.32;
      g.add(ear);
    }
  } else if (hat === 'crown') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: new THREE.Color(0xff9e3d),
      emissiveIntensity: 0.7,
      metalness: 0.9,
      roughness: 0.18,
    });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.22, 8, 1, true), goldMat);
    band.position.set(0, 0.54, 0);
    g.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 4), goldMat);
      spike.position.set(Math.cos(a) * 0.28, 0.7, Math.sin(a) * 0.28);
      g.add(spike);
    }
  }

  return g;
}

export interface EnemyMeshBundle {
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  frontShieldMesh?: THREE.Mesh;
  spinPart?: THREE.Object3D;
}

export function buildEnemyMesh(type: EnemyArchetype): EnemyMeshBundle {
  const tex = getProceduralTextures();
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    map: tex.enemyHull,
    bumpMap: tex.hullBump,
    bumpScale: 0.06,
    metalness: 0.72,
    roughness: 0.32,
  });

  const coreColors: Record<EnemyArchetype, number> = {
    skiff: 0xff5a36,
    phalanx: 0x39b8ff,
    stalker: 0xff245b,
    weaver: 0xc25bff,
    mend_drone: 0x34f5a4,
    mortar: 0xff9e2c,
    boss_hearth: 0xff4d1a,
    boss_archon: 0xffd166,
  };

  const coreMat = new THREE.MeshStandardMaterial({
    color: coreColors[type],
    emissive: new THREE.Color(coreColors[type]),
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.5,
  });

  let frontShieldMesh: THREE.Mesh | undefined;
  let spinPart: THREE.Object3D | undefined;

  if (type === 'skiff') {
    const dart = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.0, 4), hullMat);
    dart.rotation.z = -Math.PI / 2;
    group.add(dart);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 1.35), coreMat);
    core.position.set(-0.3, 0, 0);
    group.add(core);
  } else if (type === 'phalanx') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.95, 2.5), hullMat);
    group.add(hull);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), coreMat);
    core.position.set(-0.7, 0.45, 0); // Glowing weakpoint at rear!
    group.add(core);

    // Physical curved front hex-shield!
    const shMat = new THREE.MeshBasicMaterial({
      color: 0x39b8ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    frontShieldMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.15, 1.45, 16, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
      shMat
    );
    frontShieldMesh.rotation.y = Math.PI / 2;
    frontShieldMesh.position.set(0.35, 0, 0);
    group.add(frontShieldMesh);
  } else if (type === 'stalker') {
    const needle = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.6, 5), hullMat);
    needle.rotation.z = -Math.PI / 2;
    group.add(needle);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.9), hullMat);
      fin.position.set(-0.5, 0, s * 0.8);
      fin.rotation.y = s * 0.35;
      group.add(fin);
    }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 10), coreMat);
    eye.position.set(0.85, 0.24, 0);
    group.add(eye);
  } else if (type === 'weaver') {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), hullMat);
    group.add(orb);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.13, 8, 18), coreMat);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    spinPart = ring;
  } else if (type === 'mend_drone') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.45, 12), hullMat);
    group.add(disc);
    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 0.32), coreMat);
    cross1.position.y = 0.26;
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.25, 1.1), coreMat);
    cross2.position.y = 0.26;
    const holder = new THREE.Group();
    holder.add(cross1, cross2);
    group.add(holder);
    spinPart = holder;
  } else if (type === 'mortar') {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 1.1, 8), hullMat);
    group.add(drum);
    const maw = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.6, 0.7, 12), coreMat);
    maw.position.y = 0.6;
    group.add(maw);
  } else if (type === 'boss_hearth') {
    // BOSS 1: HEARTH-09 — Colossal Industrial Incinerator Barge!
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.9, 2.2, 8), hullMat);
    group.add(hull);

    const furnaceCore = new THREE.Mesh(new THREE.SphereGeometry(2.0, 18, 14), coreMat);
    furnaceCore.position.y = 1.05;
    group.add(furnaceCore);

    const spinner = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.75, 1.25), hullMat);
      arm.position.set(Math.cos(a) * 4.5, 0.2, Math.sin(a) * 4.5);
      arm.rotation.y = -a;
      spinner.add(arm);

      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.0, 8), coreMat);
      vent.position.set(Math.cos(a) * 5.6, 0.55, Math.sin(a) * 5.6);
      spinner.add(vent);
    }
    group.add(spinner);
    spinPart = spinner;
  } else if (type === 'boss_archon') {
    // FINAL BOSS: ARCHON-IX — Gilded Solar Sovereign Dreadnought!
    const goldHull = new THREE.MeshStandardMaterial({
      color: 0xd9b36c,
      metalness: 0.88,
      roughness: 0.2,
    });
    const innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(2.5, 1), coreMat);
    innerCore.position.y = 0.8;
    group.add(innerCore);

    const haloOuter = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.65, 10, 32), goldHull);
    haloOuter.rotation.x = Math.PI / 2;
    group.add(haloOuter);

    const petals = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 1.4), hullMat);
      petal.position.set(Math.cos(a) * 6.2, 0.3, Math.sin(a) * 6.2);
      petal.rotation.y = -a;
      petals.add(petal);

      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), coreMat);
      gem.position.set(Math.cos(a) * 7.6, 0.6, Math.sin(a) * 7.6);
      petals.add(gem);
    }
    group.add(petals);
    spinPart = petals;
  }

  return { group, coreMat, frontShieldMesh, spinPart };
}
