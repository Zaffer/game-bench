import * as THREE from 'three';

export interface ProceduralTextureSet {
  hullRust: THREE.CanvasTexture;
  hullInterceptor: THREE.CanvasTexture;
  hullSovereign: THREE.CanvasTexture;
  hullBump: THREE.CanvasTexture;
  enemyHull: THREE.CanvasTexture;
  asteroidRock: THREE.CanvasTexture;
  hangarDeck: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function drawPanelTexture(
  baseHex: string,
  accentHex: string,
  stripeHex: string,
  weathered: boolean
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Metallic brush noise
  for (let i = 0; i < 480; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 4 + Math.random() * 26;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(x, y, w, 2);
  }

  // Armor panel seams
  ctx.strokeStyle = 'rgba(0,0,0,0.48)';
  ctx.lineWidth = 3;
  for (const p of [64, 128, 192]) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.stroke();
  }

  // Subtle accent trim band
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 118, 256, 18);

  // Hazard diagonal stripes on edge
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 256, 22);
  ctx.clip();
  ctx.fillStyle = stripeHex;
  for (let x = -32; x < 288; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 12, 0);
    ctx.lineTo(x + 2, 22);
    ctx.lineTo(x - 10, 22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Rivets
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let y = 12; y < 256; y += 64) {
    for (let x = 12; x < 256; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (weathered) {
    for (let i = 0; i < 36; i++) {
      const gx = Math.random() * 256;
      const gy = Math.random() * 256;
      const r = 8 + Math.random() * 24;
      const grad = ctx.createRadialGradient(gx, gy, 1, gx, gy, r);
      grad.addColorStop(0, 'rgba(92, 42, 16, 0.42)');
      grad.addColorStop(1, 'rgba(92, 42, 16, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawBumpTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#303030';
  ctx.lineWidth = 4;
  for (const p of [64, 128, 192]) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.stroke();
  }
  ctx.fillStyle = '#c8c8c8';
  for (let y = 12; y < 256; y += 64) {
    for (let x = 12; x < 256; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function drawRockTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#3f4758';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 4 + Math.random() * 24;
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(130,155,190,0.14)' : 'rgba(12,16,24,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawHangarDeckTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#181d28';
  ctx.fillRect(0, 0, 512, 512);

  // Grating pattern
  ctx.strokeStyle = '#252d3d';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Yellow safety ring around drydock center
  ctx.strokeStyle = 'rgba(255, 168, 56, 0.55)';
  ctx.lineWidth = 8;
  ctx.setLineDash([20, 12]);
  ctx.beginPath();
  ctx.arc(256, 256, 172, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Dock markings
  ctx.fillStyle = 'rgba(255, 168, 56, 0.35)';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('BAY 04 // BRIMSTONE LADY', 110, 44);
  ctx.fillText('CAUTION: LIVE REACTOR', 130, 488);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cached: ProceduralTextureSet | null = null;

export function getProceduralTextures(): ProceduralTextureSet {
  if (cached) return cached;
  cached = {
    hullRust: drawPanelTexture('#5e5752', '#b85c28', '#d99a38', true),
    hullInterceptor: drawPanelTexture('#3d4e66', '#2cb8e8', '#ff9642', false),
    hullSovereign: drawPanelTexture('#dfe6f5', '#ffab38', '#3be8ff', false),
    hullBump: drawBumpTexture(),
    enemyHull: drawPanelTexture('#2a2833', '#d9264a', '#ff6b35', false),
    asteroidRock: drawRockTexture(),
    hangarDeck: drawHangarDeckTexture(),
  };
  return cached;
}
