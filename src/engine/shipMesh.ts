import * as THREE from 'three';
import type { ComputedShipStats, EnemyArchetype, PippinHatId, WeaponKind } from '../types';
import { getProceduralTextures } from './textures';

export interface PlayerShipVisual {
  group: THREE.Group;
  thrusterFlames: THREE.Mesh[];
  thrusterMats: THREE.ShaderMaterial[];
  radiatorMats: THREE.MeshStandardMaterial[];
  shieldMesh: THREE.Mesh;
  shieldMat: THREE.ShaderMaterial;
  spinRing?: THREE.Mesh;
  chassisTier: 1 | 2 | 3;
  weaponKind: WeaponKind;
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
        // Whisper-thin crisp rim when idling, brilliant hexagonal flash on impact!
        float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 3.2);
        float hex = 0.5 + 0.5 * sin(vUv.x * 56.0 + uTime * 4.0) * sin(vUv.y * 56.0 - uTime * 3.0);
        float alpha = (fresnel * 0.72 + hex * uHitPulse * 0.45 + uHitPulse * 0.55) * uOpacity;
        vec3 col = uColor * (1.1 + uHitPulse * 2.6);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
      }
    `,
  });
}

function createPlasmaPlumeMaterial(coreHex: number, outerHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uCore: { value: new THREE.Color(coreHex) },
      uOuter: { value: new THREE.Color(outerHex) },
      uTime: { value: 0.0 },
      uBoost: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uCore;
      uniform vec3 uOuter;
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        // Cone UV: vUv.y = 1 at nozzle base, 0 at tail tip
        float along = clamp(vUv.y, 0.0, 1.0);
        float flicker = 0.84 + 0.16 * sin(uTime * 36.0 + along * 14.0);
        float alpha = pow(along, 1.45) * flicker * (0.85 + uBoost * 0.35);
        vec3 col = mix(uOuter, uCore, pow(along, 2.2));
        gl_FragColor = vec4(col * (1.4 + uBoost * 0.8), clamp(alpha, 0.0, 0.95));
      }
    `,
  });
}

function makeExtrudedHull(points: Array<[number, number]>, depth: number, bevel = 0.09): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 2,
  });
  // Extrude builds in XY extruded along +Z; rotate so shape lies flat in XZ plane centered on Y=0
  geo.rotateX(Math.PI / 2);
  geo.translate(0, depth * 0.5, 0);
  return geo;
}

function addWeaponHardpoint(
  group: THREE.Group,
  weapon: WeaponKind,
  side: number,
  x: number,
  z: number,
  radMat: THREE.Material,
  trimMat: THREE.Material
): void {
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x222834, metalness: 0.85, roughness: 0.3 });

  if (weapon === 'rail_lance' || weapon === 'solaris_beam') {
    const col = weapon === 'solaris_beam' ? 0xffd166 : 0x3be8ff;
    const glow = new THREE.MeshBasicMaterial({ color: col });
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.11), darkMetal);
    railTop.position.set(x + 0.4, 0.12, z);
    const railBot = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.11), darkMetal);
    railBot.position.set(x + 0.4, -0.02, z);
    const core = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.05), glow);
    core.position.set(x + 0.45, 0.05, z);
    group.add(railTop, railBot, core);
  } else if (weapon === 'arc_flak') {
    const glow = new THREE.MeshBasicMaterial({ color: 0xa478ff });
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.0, 8), darkMetal);
    housing.rotation.z = Math.PI / 2;
    housing.position.set(x, 0.06, z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 6, 12), glow);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(x + 0.45, 0.06, z);
    group.add(housing, ring);
  } else if (weapon === 'plasma_repeater') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.25, 8), radMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(x + 0.15, 0.06, z);
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.45, 8), trimMat);
    coil.rotation.z = Math.PI / 2;
    coil.position.set(x - 0.1, 0.06, z);
    group.add(barrel, coil);
  } else {
    // Ballistic rotary / rust autocannon
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.2, 8), darkMetal);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(x + 0.15, 0.06, z);
    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.55, 8), radMat);
    jacket.rotation.z = Math.PI / 2;
    jacket.position.set(x - 0.15, 0.06, z);
    group.add(barrel, jacket);
  }
}

export function buildPlayerShipMesh(
  stats: ComputedShipStats,
  accentOverride?: number
): PlayerShipVisual {
  const tex = getProceduralTextures();
  const group = new THREE.Group();
  const thrusterFlames: THREE.Mesh[] = [];
  const thrusterMats: THREE.ShaderMaterial[] = [];
  const radiatorMats: THREE.MeshStandardMaterial[] = [];

  const tier = stats.chassisTier;
  const hullMap = tier === 1 ? tex.hullRust : tier === 2 ? tex.hullInterceptor : tex.hullSovereign;
  const hullMat = new THREE.MeshStandardMaterial({
    map: hullMap,
    bumpMap: tex.hullBump,
    bumpScale: 0.09,
    metalness: tier === 1 ? 0.58 : tier === 2 ? 0.74 : 0.86,
    roughness: tier === 1 ? 0.62 : tier === 2 ? 0.32 : 0.2,
  });

  const darkFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1c2330,
    metalness: 0.85,
    roughness: 0.36,
  });

  const trimColor = accentOverride ?? (tier === 1 ? 0xe87b35 : tier === 2 ? 0x3be8ff : 0xffbe4f);
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    metalness: 0.65,
    roughness: 0.28,
    emissive: new THREE.Color(trimColor),
    emissiveIntensity: tier === 3 ? 0.42 : 0.18,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: tier === 1 ? 0x162433 : 0x0b1f33,
    emissive: new THREE.Color(tier === 1 ? 0xd47a28 : 0x1fb8d9),
    emissiveIntensity: 0.16,
    roughness: 0.16,
    metalness: 0.88,
  });

  const radMat = new THREE.MeshStandardMaterial({
    color: 0x3a4352,
    emissive: new THREE.Color(0xff4d1a),
    emissiveIntensity: 0.1,
    metalness: 0.82,
    roughness: 0.28,
  });
  radiatorMats.push(radMat);

  const addPlume = (x: number, y: number, z: number, radius: number, length: number, coreHex: number, outerHex: number) => {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.82, radius * 1.15, 0.36, 12), darkFrameMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.set(x + 0.18, y, z);
    group.add(nozzle);

    const pMat = createPlasmaPlumeMaterial(coreHex, outerHex);
    const geo = new THREE.ConeGeometry(radius, length, 12, 1, true);
    // Cone tip points +Y, base at -Y; rotate so base is at +X (nozzle) and tip points -X!
    geo.rotateZ(Math.PI / 2);
    geo.translate(-length * 0.5, 0, 0);
    const flame = new THREE.Mesh(geo, pMat);
    flame.position.set(x, y, z);
    group.add(flame);
    thrusterFlames.push(flame);
    thrusterMats.push(pMat);
  };

  // Port (red) & Starboard (green) navigation strobes for instant simulationist realism!
  const addNavLights = (x: number, zDist: number) => {
    const port = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3b5c }));
    port.position.set(x, 0.2, -zDist);
    const stbd = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0x34f5a4 }));
    stbd.position.set(x, 0.2, zDist);
    group.add(port, stbd);
  };

  let spinRing: THREE.Mesh | undefined;

  if (tier === 1) {
    // TIER 1: "CINDER-0" — Detailed beveled industrial salvage tug with roll-cage, spotlight & welded cargo pod!
    const hullGeo = makeExtrudedHull(
      [
        [1.65, -0.52],
        [1.9, -0.25],
        [1.9, 0.25],
        [1.65, 0.52],
        [0.45, 0.82],
        [-1.15, 0.78],
        [-1.38, 0.44],
        [-1.38, -0.44],
        [-1.15, -0.78],
        [0.45, -0.82],
      ],
      0.56,
      0.08
    );
    const mainHull = new THREE.Mesh(hullGeo, hullMat);
    group.add(mainHull);

    // Armored nose push-bumper (industrial tug vibe!)
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 1.38), trimMat);
    bumper.position.set(1.92, -0.02, 0);
    group.add(bumper);

    // Sloped glass cockpit with dark metal roll-cage ribs (no flat cheese slab!)
    const canopyGeo = makeExtrudedHull(
      [
        [1.22, -0.3],
        [1.22, 0.3],
        [0.18, 0.4],
        [0.18, -0.4],
      ],
      0.24,
      0.06
    );
    const canopy = new THREE.Mesh(canopyGeo, glassMat);
    canopy.position.set(0.05, 0.34, 0.06);
    group.add(canopy);
    for (const rx of [0.35, 0.82]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.84), darkFrameMat);
      rib.position.set(rx, 0.38, 0.06);
      group.add(rib);
    }

    // Exposed dorsal reactor grille & heat fins
    for (let i = 0; i < 3; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.1), radMat);
      fin.position.set(-0.62, 0.38, -0.3 + i * 0.3);
      group.add(fin);
    }

    // Asymmetrical welded salvage fuel drum on port side
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.95, 6, 12), trimMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(-0.22, 0.02, -0.96);
    group.add(tank);

    // Dynamic weapon hardpoint on starboard
    addWeaponHardpoint(group, stats.primaryWeapon, 1, 0.95, 0.85, radMat, trimMat);
    if (stats.hasTwinBarrel) {
      addWeaponHardpoint(group, stats.primaryWeapon, -1, 0.95, -0.85, radMat, trimMat);
    }

    addNavLights(0.4, 0.95);
    addPlume(-1.42, 0, -0.28, 0.24, 1.35, 0xfff0c8, 0xff7b29);
    addPlume(-1.42, 0, 0.28, 0.24, 1.35, 0xfff0c8, 0xff7b29);
  } else if (tier === 2) {
    // TIER 2: "CINDER-II" — Razor-sharp swept-wing twin-hull strike interceptor!
    const hullGeo = makeExtrudedHull(
      [
        [2.35, 0.0],
        [1.2, 0.56],
        [0.15, 0.74],
        [-0.3, 1.95],
        [-1.25, 2.25],
        [-1.45, 1.55],
        [-1.15, 0.72],
        [-1.6, 0.45],
        [-1.6, -0.45],
        [-1.15, -0.72],
        [-1.45, -1.55],
        [-1.25, -2.25],
        [-0.3, -1.95],
        [0.15, -0.74],
        [1.2, -0.56],
      ],
      0.42,
      0.07
    );
    group.add(new THREE.Mesh(hullGeo, hullMat));

    // Sleek faceted fighter canopy
    const canopyGeo = makeExtrudedHull(
      [
        [1.55, 0.0],
        [0.55, 0.36],
        [-0.35, 0.28],
        [-0.35, -0.28],
        [0.55, -0.36],
      ],
      0.26,
      0.05
    );
    const canopy = new THREE.Mesh(canopyGeo, glassMat);
    canopy.position.set(0.1, 0.3, 0);
    group.add(canopy);

    // Wing trim blades & glowing radiator strips
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.16), trimMat);
      strip.position.set(-0.55, 0.26, s * 1.45);
      strip.rotation.y = s * 0.48;
      group.add(strip);

      const rad = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.28), radMat);
      rad.position.set(-0.95, 0.28, s * 0.65);
      group.add(rad);

      addWeaponHardpoint(group, stats.primaryWeapon, s, 0.85, s * 1.05, radMat, trimMat);
      addPlume(-1.62, 0, s * 0.62, 0.26, 1.85, 0xffffff, 0x3be8ff);
    }
    addNavLights(-0.8, 2.2);
  } else {
    // TIER 3: "SOLARIS SOVEREIGN" — God-Level Winged Orbital Dreadnought-Slayer!
    const hullGeo = makeExtrudedHull(
      [
        [2.95, 0.0],
        [1.75, 0.65],
        [0.85, 0.95],
        [1.25, 1.75],
        [0.2, 2.55],
        [-1.35, 2.95],
        [-1.75, 2.1],
        [-1.2, 1.15],
        [-1.95, 0.72],
        [-1.95, -0.72],
        [-1.2, -1.15],
        [-1.75, -2.1],
        [-1.35, -2.95],
        [0.2, -2.55],
        [1.25, -1.75],
        [0.85, -0.95],
        [1.75, -0.65],
      ],
      0.48,
      0.08
    );
    group.add(new THREE.Mesh(hullGeo, hullMat));

    // Spinning dorsal golden Star-Core Halo!
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: new THREE.Color(0xff9e3d),
      emissiveIntensity: 2.0,
      metalness: 0.92,
      roughness: 0.14,
    });
    spinRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.09, 10, 28), ringMat);
    spinRing.rotation.x = Math.PI / 2;
    spinRing.position.set(-0.35, 0.52, 0);
    group.add(spinRing);

    const coreOrb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), new THREE.MeshBasicMaterial({ color: 0xfff2c6 }));
    coreOrb.position.set(-0.35, 0.52, 0);
    group.add(coreOrb);

    // Sculpted diamond canopy
    const canopyGeo = makeExtrudedHull(
      [
        [1.95, 0.0],
        [0.85, 0.42],
        [0.2, 0.34],
        [0.2, -0.34],
        [0.85, -0.42],
      ],
      0.28,
      0.06
    );
    const canopy = new THREE.Mesh(canopyGeo, glassMat);
    canopy.position.set(0.25, 0.32, 0);
    group.add(canopy);

    for (const s of [-1, 1]) {
      const conduit = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.2), trimMat);
      conduit.position.set(0.15, 0.3, s * 1.45);
      conduit.rotation.y = -s * 0.22;
      group.add(conduit);

      const rad = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.36), radMat);
      rad.position.set(-1.1, 0.3, s * 1.85);
      rad.rotation.y = s * 0.35;
      group.add(rad);

      addWeaponHardpoint(group, stats.primaryWeapon, s, 1.25, s * 1.38, radMat, trimMat);
      addPlume(-1.95, 0, s * 1.0, 0.28, 2.25, 0xffffff, 0x3be8ff);
    }
    addPlume(-2.05, 0, 0, 0.42, 2.85, 0xffffff, 0xffb84d);
    addNavLights(-1.1, 2.9);
  }

  // Visible dorsal Pippin Cradle or Wing Pods from Engineering Grid!
  if (stats.hasPippinMod) {
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 8, 16), trimMat);
    cradle.rotation.x = Math.PI / 2;
    cradle.position.set(-0.78, 0.42, 0);
    group.add(cradle);
  }
  if (stats.hasWingPods && tier < 3) {
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.15, 8), trimMat);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(0.25, -0.02, side * (tier === 1 ? 1.18 : 1.75));
      group.add(pod);
    }
  }

  // Fresnel energy shield sphere (subtle rim when idle, vivid hex-flare when hit!)
  const shieldMat = createFresnelShieldMaterial(accentOverride ?? 0x39b8ff);
  const shieldRadius = tier === 1 ? 2.15 : tier === 2 ? 2.65 : 3.35;
  const shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(shieldRadius, 24, 16), shieldMat);
  shieldMesh.scale.set(1.12, 0.65, 1.04);
  group.add(shieldMesh);

  return {
    group,
    thrusterFlames,
    thrusterMats,
    radiatorMats,
    shieldMesh,
    shieldMat,
    spinRing,
    chassisTier: tier,
    weaponKind: stats.primaryWeapon,
  };
}

export function buildPippinMesh(hat: PippinHatId): THREE.Group {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf0be6e,
    metalness: 0.42,
    roughness: 0.28,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xfff4df,
    metalness: 0.12,
    roughness: 0.45,
  });
  const eyeSocketMat = new THREE.MeshBasicMaterial({ color: 0x111a28 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x3be8ff });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xff8a7a });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.54, 18, 16), bodyMat);
  body.scale.set(1.12, 0.92, 0.98);
  g.add(body);

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.43, 16, 14), bellyMat);
  visor.position.set(0.22, -0.03, 0);
  g.add(visor);

  for (const side of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 10), eyeSocketMat);
    socket.position.set(0.55, 0.08, side * 0.18);
    g.add(socket);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), eyeMat);
    eye.position.set(0.59, 0.08, side * 0.185);
    g.add(eye);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), glintMat);
    glint.position.set(0.65, 0.12, side * 0.16);
    g.add(glint);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), cheekMat);
    cheek.position.set(0.51, -0.07, side * 0.28);
    g.add(cheek);

    const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.14, 4, 8), bodyMat);
    paw.position.set(0.18, -0.36, side * 0.36);
    paw.rotation.z = 0.5;
    g.add(paw);
  }

  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.25, 6), bodyMat);
  ant.position.set(-0.18, 0.55, 0);
  g.add(ant);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
  bulb.position.set(-0.18, 0.69, 0);
  g.add(bulb);

  if (hat === 'hardhat') {
    const capMat = new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.25, metalness: 0.2 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.43, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
    dome.position.set(0.02, 0.33, 0);
    g.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.05, 16), capMat);
    brim.position.set(0.08, 0.34, 0);
    g.add(brim);
  } else if (hat === 'goggles') {
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x8f5b28, metalness: 0.8, roughness: 0.3 });
    const lensMat = new THREE.MeshBasicMaterial({ color: 0x62ffda });
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 14), rimMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(0.54, 0.26, s * 0.18);
      g.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), lensMat);
      lens.rotation.y = Math.PI / 2;
      lens.position.set(0.56, 0.26, s * 0.18);
      g.add(lens);
    }
  } else if (hat === 'scarf') {
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.82 });
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.1, 8, 18), scarfMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.set(0, -0.22, 0);
    g.add(wrap);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.19), scarfMat);
    tail.position.set(-0.52, -0.26, 0.22);
    tail.rotation.y = 0.4;
    g.add(tail);
  } else if (hat === 'catears') {
    const earMat = new THREE.MeshStandardMaterial({
      color: 0x3be8ff,
      emissive: new THREE.Color(0x3be8ff),
      emissiveIntensity: 1.4,
    });
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.34, 4), earMat);
      ear.position.set(0.05, 0.56, s * 0.27);
      ear.rotation.x = s * 0.32;
      g.add(ear);
    }
  } else if (hat === 'crown') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: new THREE.Color(0xff9e3d),
      emissiveIntensity: 0.85,
      metalness: 0.92,
      roughness: 0.16,
    });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.27, 0.22, 8, 1, true), goldMat);
    band.position.set(0, 0.54, 0);
    g.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.18, 4), goldMat);
      spike.position.set(Math.cos(a) * 0.27, 0.7, Math.sin(a) * 0.27);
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
    bumpScale: 0.08,
    metalness: 0.75,
    roughness: 0.3,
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
    emissiveIntensity: 1.7,
    roughness: 0.18,
    metalness: 0.5,
  });

  let frontShieldMesh: THREE.Mesh | undefined;
  let spinPart: THREE.Object3D | undefined;

  if (type === 'skiff') {
    const geo = makeExtrudedHull(
      [
        [1.45, 0],
        [-0.25, 1.12],
        [-1.12, 0.72],
        [-0.75, 0],
        [-1.12, -0.72],
        [-0.25, -1.12],
      ],
      0.36,
      0.06
    );
    group.add(new THREE.Mesh(geo, hullMat));
    const wingTrim = new THREE.MeshStandardMaterial({
      color: 0xff5a36,
      emissive: new THREE.Color(0xff4222),
      emissiveIntensity: 0.9,
    });
    for (const s of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.14), wingTrim);
      blade.position.set(-0.35, 0.22, s * 0.78);
      blade.rotation.y = s * 0.52;
      group.add(blade);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 10), coreMat);
    core.position.set(0.1, 0.22, 0);
    group.add(core);
  } else if (type === 'phalanx') {
    const geo = makeExtrudedHull(
      [
        [1.2, 1.45],
        [1.45, 0.7],
        [1.45, -0.7],
        [1.2, -1.45],
        [-1.2, -1.1],
        [-1.4, 0],
        [-1.2, 1.1],
      ],
      0.78,
      0.08
    );
    group.add(new THREE.Mesh(geo, hullMat));
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 12), coreMat);
    core.position.set(-0.95, 0.35, 0); // Glowing weakpoint at rear!
    group.add(core);

    const shMat = new THREE.MeshBasicMaterial({
      color: 0x39b8ff,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    frontShieldMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 2.3, 1.45, 18, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
      shMat
    );
    frontShieldMesh.rotation.y = Math.PI / 2;
    frontShieldMesh.position.set(0.35, 0, 0);
    group.add(frontShieldMesh);
  } else if (type === 'stalker') {
    const geo = makeExtrudedHull(
      [
        [2.3, 0],
        [0.4, 0.42],
        [-0.95, 1.25],
        [-1.55, 0.85],
        [-1.1, 0],
        [-1.55, -0.85],
        [-0.95, -1.25],
        [0.4, -0.42],
      ],
      0.34,
      0.05
    );
    group.add(new THREE.Mesh(geo, hullMat));
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), coreMat);
    eye.position.set(0.75, 0.25, 0);
    group.add(eye);
  } else if (type === 'weaver') {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), hullMat);
    group.add(orb);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.14, 8, 20), coreMat);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    spinPart = ring;
  } else if (type === 'mend_drone') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.45, 14), hullMat);
    group.add(disc);
    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.3), coreMat);
    cross1.position.y = 0.28;
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 1.15), coreMat);
    cross2.position.y = 0.28;
    const holder = new THREE.Group();
    holder.add(cross1, cross2);
    group.add(holder);
    spinPart = holder;
  } else if (type === 'mortar') {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.72, 1.05, 8), hullMat);
    group.add(drum);
    const maw = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.58, 0.72, 12), coreMat);
    maw.position.y = 0.58;
    group.add(maw);
  } else if (type === 'boss_hearth') {
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.1, 2.2, 8), hullMat);
    group.add(hull);

    const furnaceCore = new THREE.Mesh(new THREE.SphereGeometry(2.1, 20, 14), coreMat);
    furnaceCore.position.y = 1.05;
    group.add(furnaceCore);

    const spinner = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.8, 1.35), hullMat);
      arm.position.set(Math.cos(a) * 4.6, 0.2, Math.sin(a) * 4.6);
      arm.rotation.y = -a;
      spinner.add(arm);

      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, 1.05, 10), coreMat);
      vent.position.set(Math.cos(a) * 5.8, 0.55, Math.sin(a) * 5.8);
      spinner.add(vent);
    }
    group.add(spinner);
    spinPart = spinner;
  } else if (type === 'boss_archon') {
    const goldHull = new THREE.MeshStandardMaterial({
      color: 0xe3be72,
      metalness: 0.9,
      roughness: 0.18,
    });
    const innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), coreMat);
    innerCore.position.y = 0.85;
    group.add(innerCore);

    const haloOuter = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.68, 12, 36), goldHull);
    haloOuter.rotation.x = Math.PI / 2;
    group.add(haloOuter);

    const petals = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9, 1.45), hullMat);
      petal.position.set(Math.cos(a) * 6.4, 0.3, Math.sin(a) * 6.4);
      petal.rotation.y = -a;
      petals.add(petal);

      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.66, 0), coreMat);
      gem.position.set(Math.cos(a) * 7.8, 0.65, Math.sin(a) * 7.8);
      petals.add(gem);
    }
    group.add(petals);
    spinPart = petals;
  }

  return { group, coreMat, frontShieldMesh, spinPart };
}
