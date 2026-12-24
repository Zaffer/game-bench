import * as THREE from 'three';

export interface ProceduralTextureSet {
  hullRust: THREE.CanvasTexture;
  hullInterceptor: THREE.CanvasTexture;
  hullSovereign: THREE.CanvasTexture;
  hullBump: THREE.CanvasTexture;
  hullRoughness: THREE.CanvasTexture;
  enemyHull: THREE.CanvasTexture;
  asteroidIce: THREE.CanvasTexture;
  asteroidCrucible: THREE.CanvasTexture;
  asteroidAlloy: THREE.CanvasTexture;
  hangarDeck: THREE.CanvasTexture;
  hangarWall: THREE.CanvasTexture;
  smokeSprite: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function drawPanelTexture(
  baseHex: string,
  panelAltHex: string,
  accentHex: string,
  stripeHex: string,
  weathered: boolean
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle tonal panel variation
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      if ((gx + gy) % 2 === 0) {
        ctx.fillStyle = panelAltHex;
        ctx.fillRect(gx * 256 + 4, gy * 256 + 4, 248, 248);
      }
    }
  }

  // Fine brushed metal grain
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const w = 14 + Math.random() * 72;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(x, y, w, 2);
  }

  // Crisp beveled armor seams & access hatches
  ctx.strokeStyle = 'rgba(0,0,0,0.52)';
  ctx.lineWidth = 6;
  for (const p of [256, 512, 768]) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(1024, p);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 1024);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  for (const p of [260, 516, 772]) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(1024, p);
    ctx.stroke();
  }

  // Maintenance hatches & recessed louvers
  ctx.strokeStyle = 'rgba(0,0,0,0.42)';
  ctx.lineWidth = 3;
  for (let y = 40; y < 1024; y += 256) {
    for (let x = 40; x < 1024; x += 256) {
      ctx.strokeRect(x, y, 92, 64);
      for (let v = 0; v < 4; v++) {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fillRect(x + 115, y + 6 + v * 14, 72, 6);
      }
    }
  }

  // Trim livery band
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 480, 1024, 52);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 480, 1024, 6);

  // Crisp industrial hazard stripes
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 1024, 54);
  ctx.clip();
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, 1024, 54);
  ctx.fillStyle = stripeHex;
  for (let x = -64; x < 1120; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 28, 0);
    ctx.lineTo(x + 6, 54);
    ctx.lineTo(x - 22, 54);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Rivet rows
  ctx.fillStyle = 'rgba(255,255,255,0.26)';
  for (let y = 24; y < 1024; y += 256) {
    for (let x = 24; x < 1024; x += 48) {
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (weathered) {
    for (let i = 0; i < 64; i++) {
      const gx = Math.random() * 1024;
      const gy = Math.random() * 1024;
      const r = 24 + Math.random() * 68;
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
      grad.addColorStop(0, 'rgba(92, 42, 16, 0.36)');
      grad.addColorStop(1, 'rgba(92, 42, 16, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawBumpTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.strokeStyle = '#242424';
  ctx.lineWidth = 8;
  for (const p of [256, 512, 768]) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(1024, p);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 1024);
    ctx.stroke();
  }
  ctx.fillStyle = '#d4d4d4';
  for (let y = 24; y < 1024; y += 256) {
    for (let x = 24; x < 1024; x += 48) {
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function drawRoughnessTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 600; i++) {
    const v = 70 + Math.floor(Math.random() * 110);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 16 + Math.random() * 48, 8 + Math.random() * 24);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function drawBiomeRock(base: string, vein: string, highlight: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 8 + Math.random() * 42;
    ctx.fillStyle = Math.random() > 0.45 ? highlight : 'rgba(6,10,18,0.3)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Mineral / fissure cracks
  ctx.strokeStyle = vein;
  ctx.lineWidth = 3.5;
  for (let i = 0; i < 18; i++) {
    let x = Math.random() * 512;
    let y = Math.random() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (Math.random() - 0.5) * 90;
      y += (Math.random() - 0.5) * 90;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawHangarDeckTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);
  ctx.fillStyle = '#141923';
  ctx.fillRect(0, 0, 1024, 1024);

  // Brushed deck plates
  ctx.strokeStyle = '#202838';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 1024; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // Subtle floor specular sheen rings
  const grad = ctx.createRadialGradient(512, 512, 40, 512, 512, 460);
  grad.addColorStop(0, 'rgba(59, 232, 255, 0.08)');
  grad.addColorStop(0.55, 'rgba(255, 168, 72, 0.04)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // High-res safety perimeter ring
  ctx.strokeStyle = 'rgba(255, 168, 56, 0.58)';
  ctx.lineWidth = 12;
  ctx.setLineDash([36, 22]);
  ctx.beginPath();
  ctx.arc(512, 512, 336, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp inner alignment ticks
  ctx.strokeStyle = 'rgba(59, 232, 255, 0.32)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(512, 512, 224, 0, Math.PI * 2);
  ctx.stroke();

  // Symmetrical industrial alignment ticks around Bay 04 turntable (clean from every camera orbit angle!)
  ctx.strokeStyle = 'rgba(255, 184, 92, 0.45)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r0 = i % 4 === 0 ? 352 : 364;
    const r1 = 398;
    ctx.beginPath();
    ctx.moveTo(512 + Math.cos(a) * r0, 512 + Math.sin(a) * r0);
    ctx.lineTo(512 + Math.cos(a) * r1, 512 + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 184, 92, 0.36)';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BAY 04 // BRIMSTONE LADY', 512, 92);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawHangarWallTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#151c29';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#1d2638';
  for (let y = 0; y < 512; y += 128) {
    ctx.fillRect(8, y + 8, 496, 112);
    ctx.fillStyle = 'rgba(255, 168, 72, 0.14)';
    ctx.fillRect(16, y + 106, 480, 6);
    ctx.fillStyle = '#1d2638';
  }
  ctx.strokeStyle = '#0c1018';
  ctx.lineWidth = 6;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawRadialSprite(inner: string, mid: string, outer: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, inner);
  g.addColorStop(0.4, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

let cached: ProceduralTextureSet | null = null;

export function getProceduralTextures(): ProceduralTextureSet {
  if (cached) return cached;
  cached = {
    hullRust: drawPanelTexture('#58514c', '#665d56', '#c46028', '#e29e38', true),
    hullInterceptor: drawPanelTexture('#34465e', '#405673', '#2cb8e8', '#ff9642', false),
    hullSovereign: drawPanelTexture('#667794', '#7689a8', '#e59c32', '#2bc2e6', false),
    hullBump: drawBumpTexture(),
    hullRoughness: drawRoughnessTexture(),
    enemyHull: drawPanelTexture('#242230', '#2e2b3d', '#d9264a', '#ff6b35', false),
    asteroidIce: drawBiomeRock('#3b4c63', 'rgba(98, 224, 255, 0.65)', 'rgba(175, 220, 255, 0.22)'),
    asteroidCrucible: drawBiomeRock('#2e2022', 'rgba(255, 108, 36, 0.85)', 'rgba(110, 62, 52, 0.24)'),
    asteroidAlloy: drawBiomeRock('#2b3140', 'rgba(155, 107, 255, 0.55)', 'rgba(130, 155, 200, 0.18)'),
    hangarDeck: drawHangarDeckTexture(),
    hangarWall: drawHangarWallTexture(),
    smokeSprite: drawRadialSprite('rgba(205,215,235,0.65)', 'rgba(110,125,150,0.32)', 'rgba(40,50,70,0)'),
    glowSprite: drawRadialSprite('rgba(255,252,240,1)', 'rgba(255,190,95,0.68)', 'rgba(255,140,40,0)'),
  };
  return cached;
}
