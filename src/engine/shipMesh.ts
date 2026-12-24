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
        float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 3.2);
        float hex = 0.5 + 0.5 * sin(vUv.x * 56.0 + uTime * 4.0) * sin(vUv.y * 56.0 - uTime * 3.0);
        float alpha = (fresnel * 0.72 + hex * uHitPulse * 0.45 + uHitPulse * 0.55) * uOpacity;
        vec3 col = uColor * (1.1 + uHitPulse * 2.5);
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
  geo.rotateX(Math.PI / 2);
  geo.translate(0, depth * 0.5, 0);

  // Normalize UVs cleanly into world-unit box space so 1024px panel textures NEVER stretch!
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.32 + 0.5, pos.getZ(i) * 0.32 + 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

function addWeaponHardpoint(
  group: THREE.Group,
  weapon: WeaponKind,
  x: number,
  z: number,
  radMat: THREE.Material,
  trimMat: THREE.Material
): void {
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x202633, metalness: 0.88, roughness: 0.28 });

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
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.25, 8), darkMetal);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(x + 0.18, 0.06, z);
    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.58, 8), radMat);
    jacket.rotation.z = Math.PI / 2;
    jacket.position.set(x - 0.14, 0.06, z);
    group.add(barrel, jacket);
  }
}

export function buildPlayerShipMesh(stats: ComputedShipStats, accentOverride?: number): PlayerShipVisual {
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
    bumpScale: 0.08,
    roughnessMap: tex.hullRoughness,
    metalness: tier === 1 ? 0.56 : tier === 2 ? 0.68 : 0.72,
    roughness: tier === 1 ? 0.66 : tier === 2 ? 0.42 : 0.42,
  });

  const darkFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1b212d,
    metalness: 0.84,
    roughness: 0.38,
  });

  const trimColor = accentOverride ?? (tier === 1 ? 0xd9732e : tier === 2 ? 0x3be8ff : 0xffbe4f);
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    metalness: 0.65,
    roughness: 0.32,
    emissive: new THREE.Color(trimColor),
    emissiveIntensity: tier === 3 ? 0.38 : 0.15,
  });

  // Recessed tinted dark armored glass (zero blinding glare rectangle!)
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1624,
    emissive: new THREE.Color(tier === 1 ? 0xd98026 : 0x26b6e0),
    emissiveIntensity: 0.18,
    roughness: 0.36,
    metalness: 0.54,
  });

  const radMat = new THREE.MeshStandardMaterial({
    color: 0x3a4352,
    emissive: new THREE.Color(0xff4d1a),
    emissiveIntensity: 0.1,
    metalness: 0.8,
    roughness: 0.3,
  });
  radiatorMats.push(radMat);

  const addPlume = (x: number, y: number, z: number, radius: number, length: number, coreHex: number, outerHex: number) => {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.85, radius * 1.18, 0.38, 12), darkFrameMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.set(x + 0.18, y, z);
    group.add(nozzle);

    const pMat = createPlasmaPlumeMaterial(coreHex, outerHex);
    const geo = new THREE.ConeGeometry(radius, length, 12, 1, true);
    geo.rotateZ(Math.PI / 2);
    geo.translate(-length * 0.5, 0, 0);
    const flame = new THREE.Mesh(geo, pMat);
    flame.position.set(x, y, z);
    group.add(flame);
    thrusterFlames.push(flame);
    thrusterMats.push(pMat);
  };

  const addNavLights = (x: number, zDist: number) => {
    const bezelGeo = new THREE.BoxGeometry(0.16, 0.08, 0.14);
    const ledGeo = new THREE.BoxGeometry(0.08, 0.045, 0.08);
    const portBezel = new THREE.Mesh(bezelGeo, darkFrameMat);
    portBezel.position.set(x, 0.14, -zDist + 0.06);
    const port = new THREE.Mesh(ledGeo, new THREE.MeshBasicMaterial({ color: 0xff3b5c }));
    port.position.set(x + 0.02, 0.16, -zDist + 0.04);

    const stbdBezel = new THREE.Mesh(bezelGeo, darkFrameMat);
    stbdBezel.position.set(x, 0.14, zDist - 0.06);
    const stbd = new THREE.Mesh(ledGeo, new THREE.MeshBasicMaterial({ color: 0x34f5a4 }));
    stbd.position.set(x + 0.02, 0.16, zDist - 0.04);
    group.add(portBezel, port, stbdBezel, stbd);
  };

  let spinRing: THREE.Mesh | undefined;

  if (tier === 1) {
    // TIER 1: "CINDER-0" — Sculpted industrial salvage tug with sloped prow, armored canopy cage & dual nacelles!
    const hullGeo = makeExtrudedHull(
      [
        [1.82, -0.44],
        [2.05, -0.18],
        [2.05, 0.18],
        [1.82, 0.44],
        [0.65, 0.84],
        [-1.12, 0.8],
        [-1.42, 0.48],
        [-1.42, -0.48],
        [-1.12, -0.8],
        [0.65, -0.84],
      ],
      0.52,
      0.08
    );
    group.add(new THREE.Mesh(hullGeo, hullMat));

    // Twin tapered salvage grappling mandibles + plasma cutter tips (sleek industrial silhouette!)
    const tipMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
    for (const s of [-1, 1]) {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.22), darkFrameMat);
      collar.position.set(1.9, -0.05, s * 0.38);
      const jaw = new THREE.Mesh(
        makeExtrudedHull(
          [
            [0.0, -0.11],
            [0.54, -0.06],
            [0.64, 0.0],
            [0.52, 0.08],
            [0.0, 0.11],
          ],
          0.18,
          0.03
        ),
        trimMat
      );
      jaw.position.set(1.92, -0.06, s * 0.36);
      jaw.rotation.y = -s * 0.12;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.08), tipMat);
      tip.position.set(2.5, -0.06, s * 0.3);
      group.add(collar, jaw, tip);
    }

    // Armored stepped bridge superstructure + glowing recessed slit viewport!
    const bridge = new THREE.Mesh(
      makeExtrudedHull(
        [
          [1.25, -0.36],
          [1.25, 0.36],
          [0.05, 0.46],
          [0.05, -0.46],
        ],
        0.24,
        0.05
      ),
      darkFrameMat
    );
    bridge.position.set(0.06, 0.34, 0.04);
    group.add(bridge);

    // Recessed sloped front viewport glass slit
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.62), glassMat);
    slit.position.set(1.3, 0.41, 0.04);
    slit.rotation.z = -0.32;
    group.add(slit);

    // Exposed dorsal copper radiator fins + antenna mast
    for (let i = 0; i < 3; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.09), radMat);
      fin.position.set(-0.62, 0.38, -0.3 + i * 0.3);
      group.add(fin);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.55, 6), darkFrameMat);
    mast.position.set(-0.95, 0.52, -0.45);
    group.add(mast);

    // Port salvage fuel pod + external pressure straps
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.95, 6, 12), trimMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(-0.22, 0.02, -0.96);
    group.add(tank);
    for (const sx of [-0.45, 0.02]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 6, 12), darkFrameMat);
      strap.rotation.y = Math.PI / 2;
      strap.position.set(sx, 0.02, -0.96);
      group.add(strap);
    }

    addWeaponHardpoint(group, stats.primaryWeapon, 0.95, 0.86, radMat, trimMat);
    if (stats.hasTwinBarrel) {
      addWeaponHardpoint(group, stats.primaryWeapon, 0.95, -0.86, radMat, trimMat);
    }

    addNavLights(0.55, 0.98);
    addPlume(-1.45, 0, -0.3, 0.24, 1.35, 0xfff0c8, 0xff7b29);
    addPlume(-1.45, 0, 0.3, 0.24, 1.35, 0xfff0c8, 0xff7b29);
  } else if (tier === 2) {
    // TIER 2: "CINDER-II" — Sleek Swept-Wing Twin-Boom Interceptor!
    const hullGeo = makeExtrudedHull(
      [
        [2.38, 0.0],
        [1.22, 0.56],
        [0.15, 0.74],
        [-0.3, 1.98],
        [-1.25, 2.28],
        [-1.48, 1.56],
        [-1.15, 0.72],
        [-1.62, 0.45],
        [-1.62, -0.45],
        [-1.15, -0.72],
        [-1.48, -1.56],
        [-1.25, -2.28],
        [-0.3, -1.98],
        [0.15, -0.74],
        [1.22, -0.56],
      ],
      0.42,
      0.07
    );
    group.add(new THREE.Mesh(hullGeo, hullMat));

    const canopyFrame = new THREE.Mesh(
      makeExtrudedHull(
        [
          [1.62, 0.0],
          [0.55, 0.38],
          [-0.4, 0.3],
          [-0.4, -0.3],
          [0.55, -0.38],
        ],
        0.24,
        0.05
      ),
      darkFrameMat
    );
    canopyFrame.position.set(0.08, 0.28, 0);
    group.add(canopyFrame);

    const canopyGlass = new THREE.Mesh(
      makeExtrudedHull(
        [
          [1.45, 0.0],
          [0.58, 0.28],
          [-0.18, 0.22],
          [-0.18, -0.22],
          [0.58, -0.28],
        ],
        0.16,
        0.04
      ),
      glassMat
    );
    canopyGlass.position.set(0.14, 0.36, 0);
    group.add(canopyGlass);

    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.1, 0.16), trimMat);
      strip.position.set(-0.55, 0.25, s * 1.48);
      strip.rotation.y = s * 0.48;
      group.add(strip);

      const rad = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.28), radMat);
      rad.position.set(-0.95, 0.27, s * 0.65);
      group.add(rad);

      addWeaponHardpoint(group, stats.primaryWeapon, 0.85, s * 1.05, radMat, trimMat);
      addPlume(-1.64, 0, s * 0.62, 0.26, 1.85, 0xffffff, 0x3be8ff);
    }
    addNavLights(-0.8, 2.24);
  } else {
    // TIER 3: "SOLARIS SOVEREIGN" — God-Level Winged Apex Warship!
    const hullGeo = makeExtrudedHull(
      [
        [2.98, 0.0],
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

    // Sculpted dark-titanium reactor shroud framing the golden Star-Core turbine (no poached-egg orb!)
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.02, 0.24, 16), darkFrameMat);
    housing.position.set(-0.35, 0.34, 0);
    group.add(housing);

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xe6a840,
      emissive: new THREE.Color(0xff9633),
      emissiveIntensity: 0.95,
      metalness: 0.85,
      roughness: 0.28,
    });
    spinRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 10, 28), ringMat);
    spinRing.rotation.x = Math.PI / 2;
    spinRing.position.set(-0.35, 0.48, 0);
    group.add(spinRing);

    const coreWell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.16, 16),
      new THREE.MeshStandardMaterial({
        color: 0xffd27a,
        emissive: new THREE.Color(0xffa038),
        emissiveIntensity: 1.1,
        roughness: 0.25,
        metalness: 0.3,
      })
    );
    coreWell.position.set(-0.35, 0.44, 0);
    group.add(coreWell);

    const canopyGlass = new THREE.Mesh(
      makeExtrudedHull(
        [
          [2.02, 0.0],
          [1.02, 0.34],
          [0.42, 0.26],
          [0.42, -0.26],
          [1.02, -0.34],
        ],
        0.2,
        0.04
      ),
      glassMat
    );
    canopyGlass.position.set(0.32, 0.31, 0);
    group.add(canopyGlass);

    for (const s of [-1, 1]) {
      // Flush integrated dorsal cowling ribs & glowing vents
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.28), darkFrameMat);
      cowl.position.set(0.15, 0.26, s * 1.38);
      cowl.rotation.y = -s * 0.22;
      const vent = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.1), trimMat);
      vent.position.set(0.18, 0.32, s * 1.38);
      vent.rotation.y = -s * 0.22;
      group.add(cowl, vent);

      // Armored weapon pylon strut anchoring forward barrels flush into the delta hull (zero floating weapons!)
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.42), darkFrameMat);
      pylon.position.set(0.86, 0.06, s * 1.38);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.56), hullMat);
      brace.position.set(0.68, 0.1, s * 1.12);
      brace.rotation.y = -s * 0.35;
      group.add(pylon, brace);

      const rad = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.3), radMat);
      rad.position.set(-1.05, 0.26, s * 1.75);
      rad.rotation.y = s * 0.32;
      group.add(rad);

      addWeaponHardpoint(group, stats.primaryWeapon, 1.05, s * 1.38, radMat, trimMat);
      addPlume(-1.95, 0, s * 1.0, 0.28, 2.25, 0xffffff, 0x3be8ff);
    }
    addPlume(-2.05, 0, 0, 0.42, 2.85, 0xffffff, 0xffb84d);
    addNavLights(-1.1, 2.9);
  }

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

/**
 * Sculpted 3D Pippin faithfully matching our painterly portrait `pippin.webp`!
 * Segmented ivory-ceramic tardigrade plates, brushed-brass joints, 6 stubby grabber paws,
 * ringed glossy cyan eyes, rosy cheeks, tiny smile, and industrial hard-hat.
 */
export function buildPippinMesh(hat: PippinHatId): THREE.Group {
  const g = new THREE.Group();

  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xe9e1d2,
    metalness: 0.14,
    roughness: 0.42,
  });
  const seamBrassMat = new THREE.MeshStandardMaterial({
    color: 0xc29248,
    metalness: 0.78,
    roughness: 0.34,
  });
  const darkJointMat = new THREE.MeshStandardMaterial({
    color: 0x262d38,
    metalness: 0.72,
    roughness: 0.45,
  });
  // Glossy deep-sapphire optical lenses matching pippin.webp (no stark cartoon white rings!)
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x091a30,
    emissive: new THREE.Color(0x1f9ec9),
    emissiveIntensity: 0.42,
    roughness: 0.12,
    metalness: 0.55,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xeaf8ff });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xd98a78, roughness: 0.6, metalness: 0.1 });

  // 3 segmented tardigrade ceramic carapace lobes (head -> mid -> rear)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 16), ceramicMat);
  head.position.set(0.16, 0.06, 0);
  head.scale.set(0.96, 0.94, 0.98);
  g.add(head);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.51, 20, 16), ceramicMat);
  torso.position.set(-0.18, -0.02, 0);
  torso.scale.set(1.06, 0.92, 1.02);
  g.add(torso);

  const rear = new THREE.Mesh(new THREE.SphereGeometry(0.41, 18, 14), ceramicMat);
  rear.position.set(-0.52, -0.07, 0);
  g.add(rear);

  // Recessed brushed-brass segment collar rings + dorsal EVA thruster winglets (distinct top-down silhouette!)
  for (const rx of [-0.02, -0.37]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.042, 8, 24), seamBrassMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(rx, -0.02, 0);
    g.add(ring);
  }
  const dorsalPack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.44), darkJointMat);
  dorsalPack.position.set(-0.24, 0.44, 0);
  g.add(dorsalPack);
  for (const s of [-1, 1]) {
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.28), seamBrassMat);
    winglet.position.set(-0.28, 0.24, s * 0.56);
    winglet.rotation.y = -s * 0.35;
    const microGlow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0x3be8ff }));
    microGlow.position.set(-0.44, 0.24, s * 0.58);
    g.add(winglet, microGlow);
  }

  // Brass side ear-bolts
  for (const s of [-1, 1]) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 12), seamBrassMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0.14, 0.07, s * 0.44);
    g.add(bolt);
  }

  // Glossy dark-sapphire optical lenses + tiny cyan crescent glint + warm brass bezel!
  for (const s of [-1, 1]) {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.018, 8, 18), seamBrassMat);
    bezel.rotation.y = Math.PI / 2;
    bezel.position.set(0.54, 0.13, s * 0.155);
    g.add(bezel);

    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 12), lensMat);
    lens.position.set(0.545, 0.13, s * 0.155);
    g.add(lens);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), glintMat);
    glint.position.set(0.635, 0.165, s * 0.135);
    g.add(glint);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), cheekMat);
    cheek.position.set(0.5, 0.02, s * 0.24);
    g.add(cheek);

    // 3 pairs of sleek tucked tardigrade brass-and-steel paws
    for (const [px, py, pz] of [
      [0.22, -0.22, s * 0.34],
      [-0.14, -0.3, s * 0.4],
      [-0.45, -0.28, s * 0.34],
    ]) {
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), darkJointMat);
      joint.position.set(px, py, pz);
      const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.09, 4, 8), seamBrassMat);
      paw.position.set(px + 0.06, py - 0.07, pz + s * 0.04);
      paw.rotation.z = 0.62;
      g.add(joint, paw);
    }
  }

  // Cute curved little smile!
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 12, Math.PI), darkJointMat);
  smile.rotation.y = Math.PI / 2;
  smile.rotation.z = Math.PI;
  smile.position.set(0.56, 0.01, 0);
  g.add(smile);

  // Hats!
  if (hat === 'hardhat') {
    const capMat = new THREE.MeshStandardMaterial({ color: 0xe5a817, roughness: 0.34, metalness: 0.18 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54), capMat);
    dome.position.set(0.14, 0.36, 0);
    g.add(dome);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.14), capMat);
    ridge.position.set(0.14, 0.78, 0);
    g.add(ridge);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.5, 0.05, 18), capMat);
    brim.position.set(0.2, 0.37, 0);
    g.add(brim);
  } else if (hat === 'goggles') {
    const lensMat = new THREE.MeshBasicMaterial({ color: 0x62ffda });
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 14), seamBrassMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(0.48, 0.38, s * 0.17);
      g.add(ring);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), lensMat);
      lens.rotation.y = Math.PI / 2;
      lens.position.set(0.5, 0.38, s * 0.17);
      g.add(lens);
    }
  } else if (hat === 'scarf') {
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xd93848, roughness: 0.84 });
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.095, 8, 18), scarfMat);
    wrap.rotation.y = Math.PI / 2;
    wrap.position.set(-0.02, -0.02, 0);
    g.add(wrap);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.18), scarfMat);
    tail.position.set(-0.35, -0.22, 0.36);
    tail.rotation.y = 0.4;
    g.add(tail);
  } else if (hat === 'catears') {
    const earMat = new THREE.MeshStandardMaterial({
      color: 0x3be8ff,
      emissive: new THREE.Color(0x3be8ff),
      emissiveIntensity: 1.2,
    });
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 4), earMat);
      ear.position.set(0.14, 0.58, s * 0.24);
      ear.rotation.x = s * 0.32;
      g.add(ear);
    }
  } else if (hat === 'crown') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: new THREE.Color(0xff9e3d),
      emissiveIntensity: 0.65,
      metalness: 0.92,
      roughness: 0.18,
    });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.2, 8, 1, true), goldMat);
    band.position.set(0.14, 0.56, 0);
    g.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.17, 4), goldMat);
      spike.position.set(0.14 + Math.cos(a) * 0.26, 0.72, Math.sin(a) * 0.26);
      g.add(spike);
    }
  }

  return g;
}

// Shared Enemy Geometry & Material Prototype Cache (Zero per-spawn geometry allocations!)
let sharedEnemyHullMat: THREE.MeshStandardMaterial | null = null;
let sharedSkiffTrimMat: THREE.MeshStandardMaterial | null = null;
let sharedArchonGoldMat: THREE.MeshStandardMaterial | null = null;
let sharedPhalanxShieldMat: THREE.MeshBasicMaterial | null = null;
const sharedEnemyGeos = new Map<string, THREE.BufferGeometry>();

function getSharedGeo(key: string, factory: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = sharedEnemyGeos.get(key);
  if (!g) {
    g = factory();
    sharedEnemyGeos.set(key, g);
  }
  return g;
}

export interface EnemyMeshBundle {
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  frontShieldMesh?: THREE.Mesh;
  spinPart?: THREE.Object3D;
  usesSharedGeos: boolean;
}

export function buildEnemyMesh(type: EnemyArchetype): EnemyMeshBundle {
  const tex = getProceduralTextures();
  const group = new THREE.Group();

  if (!sharedEnemyHullMat) {
    sharedEnemyHullMat = new THREE.MeshStandardMaterial({
      map: tex.enemyHull,
      bumpMap: tex.hullBump,
      bumpScale: 0.08,
      metalness: 0.76,
      roughness: 0.32,
    });
    sharedSkiffTrimMat = new THREE.MeshStandardMaterial({
      color: 0xff5a36,
      emissive: new THREE.Color(0xff4222),
      emissiveIntensity: 0.9,
    });
    sharedArchonGoldMat = new THREE.MeshStandardMaterial({
      color: 0xe3be72,
      metalness: 0.9,
      roughness: 0.2,
    });
    sharedPhalanxShieldMat = new THREE.MeshBasicMaterial({
      color: 0x39b8ff,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
  }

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

  // Only coreMat is per-instance so hit-flash & primer glow are independent per enemy!
  // Clamp boss_archon emissive so its faceted core & gold halo never white-out under bloom!
  const coreMat = new THREE.MeshStandardMaterial({
    color: coreColors[type],
    emissive: new THREE.Color(coreColors[type]),
    emissiveIntensity: type === 'boss_archon' ? 0.92 : type === 'boss_hearth' ? 1.2 : 1.45,
    roughness: 0.24,
    metalness: 0.45,
  });

  let frontShieldMesh: THREE.Mesh | undefined;
  let spinPart: THREE.Object3D | undefined;

  if (type === 'skiff') {
    const geo = getSharedGeo('skiff_hull', () =>
      makeExtrudedHull(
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
      )
    );
    group.add(new THREE.Mesh(geo, sharedEnemyHullMat));
    const bladeGeo = getSharedGeo('skiff_blade', () => new THREE.BoxGeometry(1.1, 0.08, 0.14));
    for (const s of [-1, 1]) {
      const blade = new THREE.Mesh(bladeGeo, sharedSkiffTrimMat!);
      blade.position.set(-0.35, 0.22, s * 0.78);
      blade.rotation.y = s * 0.52;
      group.add(blade);
    }
    const core = new THREE.Mesh(getSharedGeo('skiff_core', () => new THREE.SphereGeometry(0.34, 10, 10)), coreMat);
    core.position.set(0.1, 0.22, 0);
    group.add(core);
  } else if (type === 'phalanx') {
    const geo = getSharedGeo('phalanx_hull', () =>
      makeExtrudedHull(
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
      )
    );
    group.add(new THREE.Mesh(geo, sharedEnemyHullMat));
    const core = new THREE.Mesh(getSharedGeo('phalanx_core', () => new THREE.SphereGeometry(0.58, 12, 12)), coreMat);
    core.position.set(-0.95, 0.35, 0);
    group.add(core);

    frontShieldMesh = new THREE.Mesh(
      getSharedGeo('phalanx_sh', () => new THREE.CylinderGeometry(2.3, 2.3, 1.45, 18, 1, true, -Math.PI * 0.42, Math.PI * 0.84)),
      sharedPhalanxShieldMat!
    );
    frontShieldMesh.rotation.y = Math.PI / 2;
    frontShieldMesh.position.set(0.35, 0, 0);
    group.add(frontShieldMesh);
  } else if (type === 'stalker') {
    const geo = getSharedGeo('stalker_hull', () =>
      makeExtrudedHull(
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
      )
    );
    group.add(new THREE.Mesh(geo, sharedEnemyHullMat));
    const eye = new THREE.Mesh(getSharedGeo('stalker_eye', () => new THREE.SphereGeometry(0.36, 10, 10)), coreMat);
    eye.position.set(0.75, 0.25, 0);
    group.add(eye);
  } else if (type === 'weaver') {
    group.add(new THREE.Mesh(getSharedGeo('weaver_orb', () => new THREE.OctahedronGeometry(0.95, 0)), sharedEnemyHullMat));
    const ring = new THREE.Mesh(getSharedGeo('weaver_ring', () => new THREE.TorusGeometry(1.3, 0.14, 8, 20)), coreMat);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    spinPart = ring;
  } else if (type === 'mend_drone') {
    group.add(new THREE.Mesh(getSharedGeo('mend_disc', () => new THREE.CylinderGeometry(0.95, 0.95, 0.45, 14)), sharedEnemyHullMat));
    const cross1 = new THREE.Mesh(getSharedGeo('mend_c1', () => new THREE.BoxGeometry(1.15, 0.24, 0.3)), coreMat);
    cross1.position.y = 0.28;
    const cross2 = new THREE.Mesh(getSharedGeo('mend_c2', () => new THREE.BoxGeometry(0.3, 0.24, 1.15)), coreMat);
    cross2.position.y = 0.28;
    const holder = new THREE.Group();
    holder.add(cross1, cross2);
    group.add(holder);
    spinPart = holder;
  } else if (type === 'mortar') {
    group.add(new THREE.Mesh(getSharedGeo('mortar_drum', () => new THREE.CylinderGeometry(1.5, 1.72, 1.05, 8)), sharedEnemyHullMat));
    const maw = new THREE.Mesh(getSharedGeo('mortar_maw', () => new THREE.CylinderGeometry(0.85, 0.58, 0.72, 12)), coreMat);
    maw.position.y = 0.58;
    group.add(maw);
  } else if (type === 'boss_hearth') {
    group.add(new THREE.Mesh(getSharedGeo('hearth_hull', () => new THREE.CylinderGeometry(4.5, 5.1, 2.2, 8)), sharedEnemyHullMat));
    const furnaceCore = new THREE.Mesh(getSharedGeo('hearth_core', () => new THREE.SphereGeometry(2.1, 20, 14)), coreMat);
    furnaceCore.position.y = 1.05;
    group.add(furnaceCore);

    const spinner = new THREE.Group();
    const armGeo = getSharedGeo('hearth_arm', () => new THREE.BoxGeometry(3.4, 0.8, 1.35));
    const ventGeo = getSharedGeo('hearth_vent', () => new THREE.CylinderGeometry(0.48, 0.58, 1.05, 10));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const arm = new THREE.Mesh(armGeo, sharedEnemyHullMat);
      arm.position.set(Math.cos(a) * 4.6, 0.2, Math.sin(a) * 4.6);
      arm.rotation.y = -a;
      spinner.add(arm);

      const vent = new THREE.Mesh(ventGeo, coreMat);
      vent.position.set(Math.cos(a) * 5.8, 0.55, Math.sin(a) * 5.8);
      spinner.add(vent);
    }
    group.add(spinner);
    spinPart = spinner;
  } else if (type === 'boss_archon') {
    const innerCore = new THREE.Mesh(getSharedGeo('archon_core', () => new THREE.IcosahedronGeometry(2.6, 1)), coreMat);
    innerCore.position.y = 0.85;
    group.add(innerCore);

    const haloOuter = new THREE.Mesh(getSharedGeo('archon_halo', () => new THREE.TorusGeometry(5.8, 0.68, 12, 36)), sharedArchonGoldMat!);
    haloOuter.rotation.x = Math.PI / 2;
    group.add(haloOuter);

    const petals = new THREE.Group();
    const petalGeo = getSharedGeo('archon_petal', () => new THREE.BoxGeometry(3.6, 0.9, 1.45));
    const gemGeo = getSharedGeo('archon_gem', () => new THREE.OctahedronGeometry(0.66, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, sharedEnemyHullMat);
      petal.position.set(Math.cos(a) * 6.4, 0.3, Math.sin(a) * 6.4);
      petal.rotation.y = -a;
      petals.add(petal);

      const gem = new THREE.Mesh(gemGeo, coreMat);
      gem.position.set(Math.cos(a) * 7.8, 0.65, Math.sin(a) * 7.8);
      petals.add(gem);
    }
    group.add(petals);
    spinPart = petals;
  }

  return { group, coreMat, frontShieldMesh, spinPart, usesSharedGeos: true };
}
