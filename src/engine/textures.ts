import * as THREE from 'three/webgpu';

export interface GroundTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureRepeat(tex: THREE.CanvasTexture, rx: number, ry: number, isColor: boolean): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export class TextureBank {
  private groundCache = new Map<string, GroundTextureSet>();
  private propCache = new Map<string, THREE.CanvasTexture>();

  public getGroundTextures(kind: 'desert' | 'dock' | 'foundry' | 'arctic' | 'urban'): GroundTextureSet {
    const existing = this.groundCache.get(kind);
    if (existing) return existing;

    const size = 1024;
    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = size;
    albedoCanvas.height = size;
    const ctx = albedoCanvas.getContext('2d')!;

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rCtx = roughCanvas.getContext('2d')!;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bCtx = bumpCanvas.getContext('2d')!;

    const rand = seededRandom(kind.charCodeAt(0) * 997 + kind.length * 37);

    // Base fill
    if (kind === 'desert') {
      ctx.fillStyle = '#b99362';
      rCtx.fillStyle = '#dadada';
      bCtx.fillStyle = '#808080';
    } else if (kind === 'dock') {
      ctx.fillStyle = '#26303a';
      rCtx.fillStyle = '#5a5a5a'; // wet glossy dock
      bCtx.fillStyle = '#7e7e7e';
    } else if (kind === 'foundry') {
      ctx.fillStyle = '#332c28';
      rCtx.fillStyle = '#8a8a8a';
      bCtx.fillStyle = '#7a7a7a';
    } else if (kind === 'arctic') {
      ctx.fillStyle = '#c8dae6';
      rCtx.fillStyle = '#929292';
      bCtx.fillStyle = '#828282';
    } else {
      ctx.fillStyle = '#3d4044';
      rCtx.fillStyle = '#b8b8b8';
      bCtx.fillStyle = '#808080';
    }

    ctx.fillRect(0, 0, size, size);
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillRect(0, 0, size, size);

    // Concrete / industrial plate grid seams ONLY on constructed floors (NEVER on natural desert sand or arctic snow!)
    if (kind === 'dock' || kind === 'foundry' || kind === 'urban') {
      const tile = kind === 'foundry' ? 64 : 128;
      ctx.strokeStyle = 'rgba(10, 12, 15, 0.36)';
      ctx.lineWidth = kind === 'foundry' ? 2 : 3;
      bCtx.strokeStyle = '#383838';
      bCtx.lineWidth = 3;

      for (let i = 0; i <= size; i += tile) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();

        bCtx.beginPath();
        bCtx.moveTo(i, 0);
        bCtx.lineTo(i, size);
        bCtx.stroke();
        bCtx.beginPath();
        bCtx.moveTo(0, i);
        bCtx.lineTo(size, i);
        bCtx.stroke();
      }
    } else if (kind === 'desert') {
      // Seamless isotropic 2D mottled desert sand + wind-scattered pebbles (ZERO wood-grain horizontal lines!)
      for (let i = 0; i < 64; i++) {
        const sx = rand() * size;
        const sy = rand() * size;
        const rad = 22 + rand() * 54;
        const warm = rand() > 0.5;
        // Draw wrapped across tile edges for 100% seamless periodic tiling
        for (const ox of [-size, 0, size]) {
          for (const oy of [-size, 0, size]) {
            const cx = sx + ox;
            const cy = sy + oy;
            if (cx + rad < 0 || cx - rad > size || cy + rad < 0 || cy - rad > size) continue;
            const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
            g.addColorStop(0, warm ? 'rgba(226, 192, 138, 0.22)' : 'rgba(138, 102, 58, 0.16)');
            g.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else if (kind === 'arctic') {
      // Seamless periodic 2D snow mounds & windblown frost mottling
      for (let i = 0; i < 54; i++) {
        const sx = rand() * size;
        const sy = rand() * size;
        const rad = 24 + rand() * 56;
        const bright = rand() > 0.45;
        for (const ox of [-size, 0, size]) {
          for (const oy of [-size, 0, size]) {
            const cx = sx + ox;
            const cy = sy + oy;
            if (cx + rad < 0 || cx - rad > size || cy + rad < 0 || cy - rad > size) continue;
            const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
            g.addColorStop(0, bright ? 'rgba(255, 255, 255, 0.28)' : 'rgba(138, 174, 202, 0.18)');
            g.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Fine grit, crisp desert pebbles, puddles, tire tracks, or steel treads (1024px high-frequency crispness!)
    for (let i = 0; i < 9200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = kind === 'desert' ? 1.5 + rand() * 3.6 : 1.4 + rand() * 4.2;
      const dark = rand() > 0.48;
      if (kind === 'desert') {
        ctx.fillStyle = dark ? 'rgba(78,52,26,0.24)' : 'rgba(240,214,165,0.22)';
      } else if (kind === 'dock') {
        ctx.fillStyle = dark ? 'rgba(12,18,26,0.25)' : 'rgba(78,98,118,0.16)';
      } else if (kind === 'foundry') {
        ctx.fillStyle = dark ? 'rgba(18,14,12,0.28)' : 'rgba(130,86,58,0.14)';
      } else if (kind === 'arctic') {
        ctx.fillStyle = dark ? 'rgba(125,155,180,0.22)' : 'rgba(255,255,255,0.32)';
      } else {
        ctx.fillStyle = dark ? 'rgba(20,22,25,0.22)' : 'rgba(122,126,132,0.16)';
      }
      ctx.fillRect(x, y, r, r);

      bCtx.fillStyle = dark ? 'rgba(32,32,32,0.35)' : 'rgba(230,230,230,0.32)';
      bCtx.fillRect(x, y, r, r);
    }

    if (kind === 'desert') {
      // Crisp small desert stones & gravel clusters for high-frequency tactical ground sharpness
      for (let i = 0; i < 160; i++) {
        const sx = rand() * size;
        const sy = rand() * size;
        const rw = 3 + rand() * 5;
        const rh = 2 + rand() * 4;
        ctx.fillStyle = rand() > 0.4 ? 'rgba(105, 80, 52, 0.42)' : 'rgba(195, 165, 120, 0.38)';
        ctx.fillRect(sx, sy, rw, rh);
        bCtx.fillStyle = '#d8d8d8';
        bCtx.fillRect(sx, sy, rw, rh);
      }
    }

    // Theater-specific signature details
    if (kind === 'dock') {
      // Wet puddles (low roughness dark blobs) + tactical yellow lane stripes
      for (let i = 0; i < 18; i++) {
        const px = rand() * size;
        const py = rand() * size;
        const pr = 18 + rand() * 44;
        const grad = rCtx.createRadialGradient(px, py, 2, px, py, pr);
        grad.addColorStop(0, 'rgba(18,18,18,0.92)');
        grad.addColorStop(1, 'rgba(90,90,90,0)');
        rCtx.fillStyle = grad;
        rCtx.beginPath();
        rCtx.arc(px, py, pr, 0, Math.PI * 2);
        rCtx.fill();
      }
      ctx.fillStyle = 'rgba(218, 174, 48, 0.42)';
      ctx.fillRect(10, 0, 8, size);
      ctx.fillRect(size - 18, 0, 8, size);
    } else if (kind === 'foundry') {
      // Diamond plate ticks + subtle hazard trim
      bCtx.fillStyle = '#c8c8c8';
      for (let y = 8; y < size; y += 16) {
        for (let x = 8; x < size; x += 16) {
          bCtx.fillRect(x, y, 5, 2);
        }
      }
      ctx.fillStyle = 'rgba(224, 118, 28, 0.28)';
      for (let x = 0; x < size; x += 32) {
        ctx.fillRect(x, 0, 14, 10);
      }
    } else if (kind === 'desert') {
      // Subtle gravel & tire track flecks (isotropic, no wood-grain stripes!)
      for (let i = 0; i < 160; i++) {
        const gx = rand() * size;
        const gy = rand() * size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(105, 76, 44, 0.24)' : 'rgba(240, 214, 166, 0.2)';
        ctx.fillRect(gx, gy, 3 + rand() * 4, 2 + rand() * 3);
      }
    } else if (kind === 'urban') {
      // Subtle road markings & cracks
      ctx.fillStyle = 'rgba(210, 195, 130, 0.25)';
      ctx.fillRect(size / 2 - 4, 24, 8, 96);
      ctx.fillRect(size / 2 - 4, 280, 8, 96);
    }

    const set: GroundTextureSet = {
      map: configureRepeat(new THREE.CanvasTexture(albedoCanvas), 18, 15, true),
      roughnessMap: configureRepeat(new THREE.CanvasTexture(roughCanvas), 18, 15, false),
      bumpMap: configureRepeat(new THREE.CanvasTexture(bumpCanvas), 18, 15, false),
    };
    this.groundCache.set(kind, set);
    return set;
  }

  public getHazardBarrelTexture(): THREE.CanvasTexture {
    const key = 'barrel_hazard';
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#b9261c';
    ctx.fillRect(0, 0, 256, 256);

    // Metallic ribs
    ctx.fillStyle = '#8b1b13';
    ctx.fillRect(0, 56, 256, 12);
    ctx.fillRect(0, 188, 256, 12);

    // Warning stripe band
    ctx.fillStyle = '#f2b824';
    ctx.fillRect(0, 102, 256, 52);
    ctx.fillStyle = '#18191b';
    for (let x = -64; x < 320; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 102);
      ctx.lineTo(x + 16, 102);
      ctx.lineTo(x + 36, 154);
      ctx.lineTo(x + 20, 154);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.propCache.set(key, tex);
    return tex;
  }

  public getCrateTexture(accentHex = '#6c7458'): THREE.CanvasTexture {
    const key = `crate_${accentHex}`;
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 256, 256);

    // Frame border & diagonal brace
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, 238, 238);

    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(22, 22);
    ctx.lineTo(234, 234);
    ctx.moveTo(234, 22);
    ctx.lineTo(22, 234);
    ctx.stroke();

    // Stencil mark
    ctx.fillStyle = 'rgba(255, 225, 130, 0.72)';
    ctx.fillRect(88, 114, 80, 28);
    ctx.fillStyle = '#1d201a';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NATO-55', 128, 134);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.propCache.set(key, tex);
    return tex;
  }

  public getContainerTexture(colorHex: string, stencil = 'USMC-04'): THREE.CanvasTexture {
    const key = `container_${colorHex}_${stencil}`;
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = colorHex;
    ctx.fillRect(0, 0, 256, 128);

    // Vertical corrugation ribs
    for (let x = 0; x < 256; x += 12) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, 8, 4, 112);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(x + 4, 8, 3, 112);
    }

    // Steel top & bottom rails + weathering rust strip
    ctx.fillStyle = 'rgba(12,14,18,0.52)';
    ctx.fillRect(0, 0, 256, 10);
    ctx.fillRect(0, 118, 256, 10);
    ctx.fillStyle = 'rgba(110, 54, 24, 0.25)';
    ctx.fillRect(0, 104, 256, 14);

    // Distinct stencil livery
    ctx.fillStyle = stencil === 'HAZMAT' ? 'rgba(255, 206, 56, 0.92)' : 'rgba(245,245,245,0.82)';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(stencil, 16, 36);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.propCache.set(key, tex);
    return tex;
  }

  public getContainerRoofTexture(colorHex: string): THREE.CanvasTexture {
    const key = `container_roof_${colorHex}`;
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = colorHex;
    ctx.fillRect(0, 0, 256, 128);
    // Sunlit metallic corrugation ribs across container roof (never pitch-black slab!)
    for (let x = 0; x < 256; x += 10) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x, 6, 4, 116);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x + 4, 6, 3, 116);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 120);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.propCache.set(key, tex);
    return tex;
  }

  public getContactShadowTexture(): THREE.CanvasTexture {
    const key = 'contact_ao';
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 16, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(0, 0, 0, 0.56)');
    g.addColorStop(0.65, 'rgba(0, 0, 0, 0.32)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    this.propCache.set(key, tex);
    return tex;
  }

  public getSoftDriftTexture(rgbCss: string, peakAlpha = 0.58): THREE.CanvasTexture {
    const key = `drift_${rgbCss}_${peakAlpha}`;
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    g.addColorStop(0.0, `rgba(${rgbCss}, ${peakAlpha})`);
    g.addColorStop(0.5, `rgba(${rgbCss}, ${(peakAlpha * 0.48).toFixed(2)})`);
    g.addColorStop(1.0, `rgba(${rgbCss}, 0.0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    this.propCache.set(key, tex);
    return tex;
  }

  public getArmorPlateTexture(baseHex: string, camoHex: string): THREE.CanvasTexture {
    const key = `armor_${baseHex}_${camoHex}`;
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle angular military camo patches
    const rand = seededRandom(baseHex.charCodeAt(1) * 313 + camoHex.charCodeAt(2) * 97);
    ctx.fillStyle = camoHex;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      const px = rand() * 256;
      const py = rand() * 256;
      ctx.moveTo(px, py);
      ctx.lineTo(px + 28 + rand() * 36, py + (rand() - 0.5) * 32);
      ctx.lineTo(px + 18 + rand() * 26, py + 26 + rand() * 30);
      ctx.lineTo(px - 12, py + 16 + rand() * 24);
      ctx.closePath();
      ctx.fill();
    }

    // Welded armor panel seams & rivets
    ctx.strokeStyle = 'rgba(10, 12, 16, 0.38)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 244, 244);
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    for (const rx of [16, 118, 138, 240]) {
      for (const ry of [16, 118, 138, 240]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.propCache.set(key, tex);
    return tex;
  }

  public getDebrisTexture(): THREE.CanvasTexture {
    const key = 'debris_shard';
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#c8c4be';
    ctx.fillRect(0, 0, 128, 128);
    // Scorched grain & battle char edges so debris shards look gritty, never flat lego cubes
    for (let y = 0; y < 128; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? 'rgba(30,24,20,0.32)' : 'rgba(255,255,255,0.16)';
      ctx.fillRect(0, y, 128, 4);
    }
    ctx.strokeStyle = 'rgba(18,14,12,0.58)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.propCache.set(key, tex);
    return tex;
  }

  public getRunwayTexture(kind: 'desert' | 'arctic'): THREE.CanvasTexture {
    const key = `runway_${kind}`;
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const w = 1024;
    const h = 512;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    const rand = seededRandom(kind === 'arctic' ? 409 : 701);

    ctx.fillStyle = kind === 'arctic' ? '#526f86' : '#32302c';
    ctx.fillRect(0, 0, w, h);

    // Concrete slab expansion joints (sharp high-res 1024x512 tarmac)
    ctx.strokeStyle = kind === 'arctic' ? 'rgba(24, 38, 52, 0.42)' : 'rgba(12, 11, 10, 0.48)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= w; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (const y of [128, 256, 384]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // High-frequency aggregate tarmac micro-grain (ZERO blurry blocky texels!)
    for (let i = 0; i < 8500; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const dark = rand() > 0.48;
      ctx.fillStyle =
        kind === 'arctic'
          ? dark
            ? 'rgba(28, 46, 62, 0.24)'
            : 'rgba(220, 240, 255, 0.24)'
          : dark
            ? 'rgba(14, 13, 12, 0.28)'
            : 'rgba(146, 132, 110, 0.2)';
      ctx.fillRect(x, y, 1.5 + rand() * 2.5, 1.5 + rand() * 2.5);
    }

    // Organic oil stains, blast scorch smudges & irregular asphalt patches to break up slab tiling!
    for (let i = 0; i < 22; i++) {
      const ox = rand() * w;
      const oy = 70 + rand() * (h - 140);
      const rad = 28 + rand() * 68;
      const og = ctx.createRadialGradient(ox, oy, 4, ox, oy, rad);
      og.addColorStop(0, kind === 'arctic' ? 'rgba(22, 36, 48, 0.26)' : 'rgba(12, 10, 8, 0.34)');
      og.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(ox, oy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Aircraft/vehicle rubber tire skid tracks & weathered shoulder stripes
    ctx.fillStyle = kind === 'arctic' ? 'rgba(26, 40, 54, 0.22)' : 'rgba(10, 10, 8, 0.28)';
    for (const ty of [136, 184, 328, 376]) {
      ctx.fillRect(0, ty, w, 14);
    }
    ctx.fillStyle = kind === 'arctic' ? 'rgba(225, 240, 255, 0.46)' : 'rgba(235, 198, 96, 0.44)';
    ctx.fillRect(0, 24, w, 10);
    ctx.fillRect(0, h - 34, w, 10);

    // Seamless continuous shoulder weathering gradient (ZERO repeating spotted edge blotches!)
    const topEdge = ctx.createLinearGradient(0, 0, 0, 56);
    topEdge.addColorStop(0, kind === 'arctic' ? 'rgba(218, 238, 252, 0.34)' : 'rgba(176, 138, 88, 0.28)');
    topEdge.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topEdge;
    ctx.fillRect(0, 0, w, 56);
    const botEdge = ctx.createLinearGradient(0, h - 56, 0, h);
    botEdge.addColorStop(0, 'rgba(0,0,0,0)');
    botEdge.addColorStop(1, kind === 'arctic' ? 'rgba(218, 238, 252, 0.34)' : 'rgba(176, 138, 88, 0.28)');
    ctx.fillStyle = botEdge;
    ctx.fillRect(0, h - 56, w, 56);

    const tex = configureRepeat(new THREE.CanvasTexture(c), 6, 1, true);
    this.propCache.set(key, tex);
    return tex;
  }

  public getOuterBuildingTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
    const key = `outer_bldg_${baseHex}_${accentHex}`;
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const rand = seededRandom(baseHex.charCodeAt(1) * 233 + 17);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 256);

    // Precast fortified bunker concrete panels & vertical structural pilasters
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x, 0, 6, 256);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 6, 0, 4, 256);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 124, 512, 6);

    // Recessed armored bunker slits & industrial roller-shutter hangar bay doors
    ctx.fillStyle = '#151c24';
    for (let x = 22; x < 490; x += 128) {
      ctx.fillRect(x, 38, 76, 26);
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.28;
      ctx.fillRect(x + 4, 42, 68, 18);
      ctx.globalAlpha = 1.0;
      ctx.fillStyle = '#151c24';
      // Lower hangar shutter
      ctx.fillRect(x - 6, 148, 88, 108);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      for (let sy = 158; sy < 252; sy += 12) {
        ctx.fillRect(x - 2, sy, 80, 3);
      }
      ctx.fillStyle = '#151c24';
    }

    // Weathering grit + base soot gradient
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(18,16,14,0.16)' : 'rgba(255,255,255,0.1)';
      ctx.fillRect(rand() * 512, rand() * 256, 2 + rand() * 3, 2 + rand() * 2);
    }
    const soot = ctx.createLinearGradient(0, 200, 0, 256);
    soot.addColorStop(0, 'rgba(12,10,8,0)');
    soot.addColorStop(1, 'rgba(12,10,8,0.45)');
    ctx.fillStyle = soot;
    ctx.fillRect(0, 200, 512, 56);

    const tex = configureRepeat(new THREE.CanvasTexture(c), 1, 1, true);
    this.propCache.set(key, tex);
    return tex;
  }

  public getSandbagTexture(): THREE.CanvasTexture {
    const key = 'sandbag_burlap';
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const rand = seededRandom(519);
    ctx.fillStyle = '#bfa374';
    ctx.fillRect(0, 0, 128, 128);
    // Woven burlap cross-hatch weave & desert dust shading
    for (let y = 0; y < 128; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(72, 54, 30, 0.16)' : 'rgba(245, 224, 180, 0.14)';
      ctx.fillRect(0, y, 128, 2);
    }
    for (let x = 0; x < 128; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? 'rgba(72, 54, 30, 0.12)' : 'rgba(245, 224, 180, 0.1)';
      ctx.fillRect(x, 0, 2, 128);
    }
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(65, 48, 24, 0.2)' : 'rgba(240, 218, 175, 0.18)';
      ctx.fillRect(rand() * 128, rand() * 128, 2, 2);
    }
    // Stitched bag seam near ends
    ctx.strokeStyle = 'rgba(58, 42, 22, 0.5)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 10, 120, 108);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.propCache.set(key, tex);
    return tex;
  }

  public getConcreteTexture(baseHex: string): THREE.CanvasTexture {
    const key = `concrete_${baseHex}`;
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const rand = seededRandom(baseHex.charCodeAt(1) * 197 + 53);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 128);

    // Poured concrete aggregate grain + formwork seam lines + bottom grime
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(20,22,24,0.16)' : 'rgba(255,255,255,0.14)';
      ctx.fillRect(rand() * 256, rand() * 128, 2 + rand() * 3, 2 + rand() * 2);
    }
    const grime = ctx.createLinearGradient(0, 88, 0, 128);
    grime.addColorStop(0, 'rgba(22,18,14,0)');
    grime.addColorStop(1, 'rgba(22,18,14,0.42)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, 88, 256, 40);
    ctx.strokeStyle = 'rgba(18,20,22,0.34)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 252, 124);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.propCache.set(key, tex);
    return tex;
  }

  public getFloodlightPoolTexture(hexCss: string): THREE.CanvasTexture {
    const key = `flood_${hexCss}`;
    const existing = this.propCache.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, hexCss);
    grad.addColorStop(0.55, hexCss.replace('0.55', '0.18'));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    this.propCache.set(key, tex);
    return tex;
  }

  public dispose(): void {
    for (const set of this.groundCache.values()) {
      set.map.dispose();
      set.roughnessMap.dispose();
      set.bumpMap.dispose();
    }
    this.groundCache.clear();
    for (const tex of this.propCache.values()) {
      tex.dispose();
    }
    this.propCache.clear();
  }
}
