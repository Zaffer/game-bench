import * as THREE from "three/webgpu";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODELS = [
  "soldier", "enemy", "heavy", "crate", "barrel", "sandbag", "wall", "building",
  "tank", "drone", "heli", "technical", "tree", "tower", "medkit", "ammobox",
];

// The models that have a front: soldiers and vehicles.
const FACING = new Set(["soldier", "enemy", "heavy", "tank", "drone", "heli", "technical"]);

export class Assets {
  models = new Map<string, THREE.Object3D>();
  loader = new GLTFLoader();

  async load(onProgress?: (t: number) => void) {
    let done = 0;
    await Promise.all(MODELS.map(async (name) => {
      const gltf = await this.loader.loadAsync(`./models/${name}.glb`);
      const root = gltf.scene;
      root.traverse((o: THREE.Object3D) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = true;
          m.receiveShadow = true;
        }
      });
      if (FACING.has(name)) {
        // These models were exported with their front along -Z, and the game aims along +Z at yaw 0.
        // The half turn sits on the model inside a holder, since the game sets the holder's yaw.
        root.rotation.y = Math.PI;
        const holder = new THREE.Group();
        holder.add(root);
        this.models.set(name, holder);
      } else {
        this.models.set(name, root);
      }
      done++;
      onProgress?.(done / MODELS.length);
    }));
  }

  clone(name: string): THREE.Object3D {
    const src = this.models.get(name);
    if (!src) {
      const fallback = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.3, 0.8, 4, 8),
        new THREE.MeshStandardMaterial({ color: 0x556644 }),
      );
      fallback.castShadow = true;
      return fallback;
    }
    return src.clone(true);
  }
}

export function makeGroundTexture(biome: string): THREE.DataTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  const pal: Record<string, [string, string, string]> = {
    beach: ["#8a7a52", "#6e6240", "#c2b280"],
    compound: ["#5c5a4a", "#3f4036", "#7a7560"],
    road: ["#4a463c", "#2f2d28", "#6a6458"],
    night: ["#1c2218", "#12160f", "#2a3324"],
    citadel: ["#3a3834", "#242320", "#555048"],
  };
  const [a, b, d] = pal[biome] ?? pal.compound;
  g.fillStyle = a;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = Math.random() > 0.5 ? b : d;
    g.globalAlpha = 0.18 + Math.random() * 0.25;
    g.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 8, 2 + Math.random() * 6);
  }
  g.globalAlpha = 0.12;
  g.strokeStyle = b;
  for (let i = 0; i < 18; i++) {
    g.beginPath();
    g.moveTo(Math.random() * 512, Math.random() * 512);
    g.lineTo(Math.random() * 512, Math.random() * 512);
    g.stroke();
  }
  const img = g.getImageData(0, 0, 512, 512);
  const tex = new THREE.DataTexture(new Uint8Array(img.data), 512, 512, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}
