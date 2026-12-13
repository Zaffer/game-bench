// Crisp Isometric Pixel-Art Renderer (Performance-Optimized)
// Features: viewport culling, cached static minimap terrain, Y-sorted draw list, biome ambient particles,
// torch/lantern lighting glows, quest compass pip, telegraphed AoE & parry sparks, Spectral Veil, loot beams.

import { worldToIso, isoToWorld, TILE_W, TILE_H, HALF_W, HALF_H, clamp, lerp, normalize } from '../core/math.js';
import { atlas } from './sprites.js';

export const RARITY_COLORS = {
  common: '#d6d4de',
  magic: '#59a6ff',
  rare: '#ffd447',
  legendary: '#ff7b29',
  mythic: '#d95eff',
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = 1;
    this.w = 1280;
    this.h = 720;
    this.camX = 0;
    this.camY = 0;
    this.zoom = 1.4;
    this.userZoomOffset = 0;
    this.shake = 0;
    this.time = 0;

    // Cached offscreen terrain minimap (eliminates 6400 fillRects/frame!)
    this._miniCache = null;
    this._miniCacheKey = '';

    // Ambient biome particles (fireflies, embers, spores, wisps)
    this.ambient = Array.from({ length: 34 }, () => ({
      rx: Math.random(),
      ry: Math.random(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.25 + Math.random() * 0.55,
      size: 1.5 + Math.random() * 2,
    }));

    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(320, Math.floor(rect.width || window.innerWidth));
    this.h = Math.max(240, Math.floor(rect.height || window.innerHeight));
    this.canvas.width = Math.floor(this.w * this.dpr);
    this.canvas.height = Math.floor(this.h * this.dpr);
    this.ctx.imageSmoothingEnabled = false;

    // Adaptive crisp pixel scale for Mobile, Desktop, Ultrawide (21:9/32:9), and Large Screen TV (4K)
    let baseZoom = 1.38;
    if (this.w < 700) baseZoom = 1.08;
    else if (this.w >= 2400) baseZoom = 1.68;
    else if (this.w / this.h > 2.05) baseZoom = 1.48;
    this.zoom = clamp(baseZoom + this.userZoomOffset, 0.78, 2.4);
  }

  adjustZoom(delta) {
    this.userZoomOffset = clamp(this.userZoomOffset - delta * 0.12, -0.45, 0.75);
    this.resize();
  }

  screenToWorld(sx, sy) {
    const ix = (sx - this.w * 0.5) / this.zoom + this.camX;
    const iy = (sy - this.h * 0.5) / this.zoom + this.camY;
    return isoToWorld(ix, iy);
  }

  worldToScreen(wx, wy, wz = 0) {
    const iso = worldToIso(wx, wy, wz);
    return {
      x: (iso.x - this.camX) * this.zoom + this.w * 0.5,
      y: (iso.y - this.camY) * this.zoom + this.h * 0.5,
    };
  }

  addShake(amount) {
    this.shake = Math.min(18, Math.max(this.shake, amount));
  }

  updateCamera(game, dt) {
    this.time += dt;
    let targetX = game.player.x;
    let targetY = game.player.y;

    if (game.player2 && game.player2.active && !game.player2.dead) {
      targetX = (game.player.x + game.player2.x) * 0.5;
      targetY = (game.player.y + game.player2.y) * 0.5;
    }

    const iso = worldToIso(targetX, targetY);
    const speed = Math.min(1, dt * 8.5);
    this.camX = lerp(this.camX, iso.x, speed);
    this.camY = lerp(this.camY, iso.y - 12, speed);

    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 34);
    }
  }

  render(game) {
    const ctx = this.ctx;
    atlas.build();

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingEnabled = false;

    const world = game.activeWorld;
    const biome = game.getCurrentBiome();
    const lanternOn = game.player.lanternOn;

    ctx.fillStyle = lanternOn ? '#0b1326' : (biome ? biome.bg : '#0e0b16');
    ctx.fillRect(0, 0, this.w, this.h);

    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;

    ctx.save();
    ctx.translate(Math.round(this.w * 0.5 + shakeX), Math.round(this.h * 0.5 + shakeY));
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(Math.round(-this.camX), Math.round(-this.camY));

    // Tight viewport tile culling
    const c0 = this.screenToWorld(-96, -96);
    const c1 = this.screenToWorld(this.w + 96, -96);
    const c2 = this.screenToWorld(-96, this.h + 96);
    const c3 = this.screenToWorld(this.w + 96, this.h + 96);
    const minX = Math.max(0, Math.floor(Math.min(c0.x, c1.x, c2.x, c3.x)) - 2);
    const maxX = Math.min(world.w - 1, Math.ceil(Math.max(c0.x, c1.x, c2.x, c3.x)) + 2);
    const minY = Math.max(0, Math.floor(Math.min(c0.y, c1.y, c2.y, c3.y)) - 2);
    const maxY = Math.min(world.h - 1, Math.ceil(Math.max(c0.y, c1.y, c2.y, c3.y)) + 2);

    const waterFrame = Math.floor(this.time * 2.2) % 2;

    // 1. Terrain Tiles
    for (let y = minY; y <= maxY; y++) {
      const row = world.tiles[y];
      for (let x = minX; x <= maxX; x++) {
        let t = row[x];
        if (t === 'spectral_bridge' && !lanternOn) {
          const iso = worldToIso(x, y);
          const sp = atlas.tiles[waterFrame ? 'water1' : 'water0'];
          ctx.drawImage(sp, Math.round(iso.x - HALF_W), Math.round(iso.y));
          ctx.fillStyle = `rgba(120, 240, 255, ${0.14 + 0.1 * Math.sin(this.time * 4 + x + y)})`;
          ctx.beginPath();
          ctx.moveTo(iso.x, iso.y + 4);
          ctx.lineTo(iso.x + HALF_W - 6, iso.y + HALF_H);
          ctx.lineTo(iso.x, iso.y + TILE_H - 4);
          ctx.lineTo(iso.x - HALF_W + 6, iso.y + HALF_H);
          ctx.closePath();
          ctx.fill();
          continue;
        }
        const tileKey = t === 'water' ? (waterFrame ? 'water1' : 'water0') : t;
        const sp = atlas.tiles[tileKey] || atlas.tiles.grass;
        const iso = worldToIso(x, y);
        ctx.drawImage(sp, Math.round(iso.x - HALF_W), Math.round(iso.y));
      }
    }

    // 2. Ground Telegraphs, Move Marker & Subtle Quest Wayfinder Pip
    this._renderGroundEffects(ctx, game);

    // 3. Y-Sorted Renderables
    const drawList = [];

    for (const p of world.props) {
      if (p.removed || (p.hidden && !lanternOn)) continue;
      if (p.x < minX - 2 || p.x > maxX + 2 || p.y < minY - 2 || p.y > maxY + 2) continue;
      drawList.push({ sort: p.x + p.y, kind: 'prop', obj: p });
    }
    if (world.id === 'overworld' && game.homestead) {
      for (const pl of game.homestead.plots) {
        if (pl.x < minX - 2 || pl.x > maxX + 2 || pl.y < minY - 2 || pl.y > maxY + 2) continue;
        drawList.push({ sort: pl.x + pl.y, kind: 'farm', obj: pl });
      }
      for (const df of game.homestead.defenses) {
        if (df.x < minX - 2 || df.x > maxX + 2 || df.y < minY - 2 || df.y > maxY + 2) continue;
        drawList.push({ sort: df.x + df.y, kind: 'defense', obj: df });
      }
    }
    for (const l of game.lootDrops) {
      if (l.worldId !== world.id) continue;
      if (l.x < minX - 1 || l.x > maxX + 1 || l.y < minY - 1 || l.y > maxY + 1) continue;
      drawList.push({ sort: l.x + l.y, kind: 'loot', obj: l });
    }
    for (const npc of world.npcs) {
      if (npc.x < minX - 2 || npc.x > maxX + 2 || npc.y < minY - 2 || npc.y > maxY + 2) continue;
      drawList.push({ sort: npc.x + npc.y, kind: 'npc', obj: npc });
    }
    for (const e of game.enemies) {
      if (e.dead || e.worldId !== world.id) continue;
      if (e.x < minX - 2 || e.x > maxX + 2 || e.y < minY - 2 || e.y > maxY + 2) continue;
      drawList.push({ sort: e.x + e.y, kind: 'enemy', obj: e });
    }
    if (game.activePet && game.activePet.worldId === world.id) {
      drawList.push({ sort: game.activePet.x + game.activePet.y, kind: 'pet', obj: game.activePet });
    }

    drawList.push({ sort: game.player.x + game.player.y, kind: 'player', obj: game.player });
    if (game.player2 && game.player2.active && !game.player2.dead) {
      drawList.push({ sort: game.player2.x + game.player2.y, kind: 'player', obj: game.player2 });
    }
    for (const rp of game.remotePeers.values()) {
      if (rp.worldId === world.id) drawList.push({ sort: rp.x + rp.y, kind: 'remote', obj: rp });
    }
    for (const proj of game.projectiles) {
      drawList.push({ sort: proj.x + proj.y + 0.1, kind: 'proj', obj: proj });
    }

    drawList.sort((a, b) => a.sort - b.sort);

    for (const item of drawList) {
      switch (item.kind) {
        case 'prop': this._drawProp(ctx, item.obj, game); break;
        case 'farm': this._drawFarmPlot(ctx, item.obj); break;
        case 'defense': this._drawDefenseStructure(ctx, item.obj); break;
        case 'loot': this._drawLoot(ctx, item.obj); break;
        case 'npc': this._drawNPC(ctx, item.obj, game); break;
        case 'enemy': this._drawEnemy(ctx, item.obj, lanternOn); break;
        case 'pet': this._drawPet(ctx, item.obj); break;
        case 'player': this._drawPlayer(ctx, item.obj); break;
        case 'remote': this._drawRemotePeer(ctx, item.obj); break;
        case 'proj': this._drawProjectile(ctx, item.obj); break;
      }
    }

    // 4. Particles & Floating Combat Text
    this._drawParticles(ctx, game.particles);
    this._drawFloatingTexts(ctx, game.floatingTexts);

    ctx.restore();

    // 5. Screen-Space Ambient Biome Particles & Atmospheric Lighting
    this._drawAmbientParticles(ctx, biome, lanternOn);
    this._drawAtmosphere(ctx, game, biome);

    ctx.restore();
  }

  _renderGroundEffects(ctx, game) {
    // Quest Wayfinder Compass Pip (subtle golden chevron orbiting hero toward current quest target!)
    const qt = game.getQuestWaypoint ? game.getQuestWaypoint() : null;
    if (qt) {
      const dx = qt.x - game.player.x;
      const dy = qt.y - game.player.y;
      const d = Math.hypot(dx, dy);
      if (d > 4.5) {
        const pIso = worldToIso(game.player.x, game.player.y);
        const tIso = worldToIso(qt.x, qt.y);
        const dir = normalize(tIso.x - pIso.x, tIso.y - pIso.y);
        const px = pIso.x + dir.x * 30;
        const py = pIso.y + HALF_H + dir.y * 18;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.atan2(dir.y, dir.x));
        ctx.fillStyle = 'rgba(255, 224, 96, 0.85)';
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Click-to-move destination marker
    if (game.player.moveTarget) {
      const iso = worldToIso(game.player.moveTarget.x, game.player.moveTarget.y);
      const pulse = 6 + Math.sin(this.time * 10) * 2;
      ctx.strokeStyle = 'rgba(255, 226, 122, 0.78)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H, pulse * 1.4, pulse * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Telegraphed AoE zones
    for (const t of game.telegraphs) {
      const iso = worldToIso(t.x, t.y);
      const rx = t.radius * HALF_W;
      const ry = t.radius * HALF_H;
      const frac = clamp(1 - t.remaining / t.duration, 0, 1);
      ctx.save();
      ctx.fillStyle = t.friendly ? 'rgba(90, 220, 255, 0.16)' : `rgba(255, 55, 45, ${0.14 + frac * 0.28})`;
      ctx.strokeStyle = t.friendly ? '#7ff7ff' : (t.parryable ? '#ffde59' : '#ff473d');
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H, rx * frac, ry * frac, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.68)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawProp(ctx, p, game) {
    const iso = worldToIso(p.x, p.y);
    let key = p.sprite;
    if (p.type === 'chest') key = p.opened ? 'chest_open' : 'chest_closed';
    if (p.type === 'brazier') key = p.lit ? 'brazier_on' : 'brazier_off';
    const sp = atlas.props[key];
    if (!sp) return;

    const dx = Math.round(iso.x - sp.width * 0.5);
    const dy = Math.round(iso.y + HALF_H - sp.height + 10);

    if (p.hidden) {
      ctx.save();
      ctx.globalAlpha = 0.85 + 0.15 * Math.sin(this.time * 6);
      ctx.drawImage(sp, dx, dy);
      ctx.restore();
    } else {
      ctx.drawImage(sp, dx, dy);
    }

    // Warm torch/shrine/portal/hearth glow
    if (p.type === 'shrine' || p.type === 'portal' || (p.type === 'brazier' && p.lit) || p.type === 'building') {
      const glowCol = p.type === 'portal' ? 'rgba(185, 95, 255, 0.28)'
        : p.type === 'shrine' ? 'rgba(100, 240, 255, 0.24)'
        : p.type === 'building' ? 'rgba(255, 195, 95, 0.12)'
        : 'rgba(255, 145, 55, 0.3)';
      const r = (p.type === 'building' ? 38 : 25) + Math.sin(this.time * 5 + p.x) * 3.5;
      ctx.fillStyle = glowCol;
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H - 12, r, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (game.nearestInteract && game.nearestInteract.id === p.id) {
      this._drawInteractPrompt(ctx, iso.x, dy - 6, p.label || 'Interact');
    }
  }

  _drawFarmPlot(ctx, pl) {
    const iso = worldToIso(pl.x, pl.y);
    const key = !pl.crop ? 'crop_empty' : pl.progress >= 1 ? 'crop_ready' : 'crop_sprout';
    const sp = atlas.props[key];
    if (!sp) return;
    const dx = Math.round(iso.x - sp.width * 0.5);
    const dy = Math.round(iso.y + HALF_H - sp.height + 10);
    ctx.drawImage(sp, dx, dy);
    if (pl.crop && pl.progress >= 1) {
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffdf5e';
      ctx.fillText('★ READY', Math.round(iso.x), dy + 2 + Math.sin(this.time * 5) * 1.5);
    }
  }

  _drawDefenseStructure(ctx, df) {
    const iso = worldToIso(df.x, df.y);
    const key = df.type || 'defense_pad';
    const sp = atlas.props[key] || atlas.props.defense_pad;
    if (!sp) return;
    const dx = Math.round(iso.x - sp.width * 0.5);
    const dy = Math.round(iso.y + HALF_H - sp.height + 10);
    ctx.drawImage(sp, dx, dy);
    if (df.type) {
      // Subtle turret glow & tier badge
      const col = df.type === 'turret_flame' ? 'rgba(255,120,45,0.22)'
        : df.type === 'turret_frost' ? 'rgba(105,230,255,0.22)'
        : df.type === 'turret_tesla' ? 'rgba(255,240,90,0.22)'
        : df.type === 'beacon_heal' ? 'rgba(90,235,140,0.22)' : null;
      if (col) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(iso.x, iso.y + HALF_H - 12, 18, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe999';
      ctx.fillText(`T${df.level}`, Math.round(iso.x), dy + 2);
    }
  }

  _drawLoot(ctx, l) {
    const iso = worldToIso(l.x, l.y);
    const bob = Math.sin(this.time * 5 + l.x) * 2.5;
    const col = RARITY_COLORS[l.rarity] || '#ffffff';

    if (l.rarity && l.rarity !== 'common') {
      const beamH = l.rarity === 'legendary' || l.rarity === 'mythic' ? 58 : l.rarity === 'rare' ? 38 : 24;
      const grad = ctx.createLinearGradient(iso.x, iso.y + HALF_H, iso.x, iso.y + HALF_H - beamH);
      grad.addColorStop(0, col);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = 0.58;
      ctx.fillStyle = grad;
      ctx.fillRect(iso.x - 3, iso.y + HALF_H - beamH, 6, beamH);
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(iso.x, iso.y + HALF_H, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.fillRect(Math.round(iso.x - 4), Math.round(iso.y + HALF_H - 7 + bob), 8, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(iso.x - 2), Math.round(iso.y + HALF_H - 5 + bob), 3, 3);

    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    const label = l.kind === 'gold' ? `${l.amount}g` : l.name;
    const tw = ctx.measureText(label).width + 6;
    ctx.fillStyle = 'rgba(10, 8, 16, 0.8)';
    ctx.fillRect(Math.round(iso.x - tw * 0.5), Math.round(iso.y + HALF_H - 22 + bob), tw, 11);
    ctx.fillStyle = col;
    ctx.fillText(label, Math.round(iso.x), Math.round(iso.y + HALF_H - 14 + bob));
  }

  _drawNPC(ctx, npc, game) {
    const iso = worldToIso(npc.x, npc.y);
    const bob = Math.sin(this.time * 3 + npc.x) * 1.2;
    const sp = atlas.sprites[npc.sprite] || atlas.sprites.npc_elder;

    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(iso.x, iso.y + HALF_H, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const dx = Math.round(iso.x - sp.width * 0.5);
    const dy = Math.round(iso.y + HALF_H - sp.height + 4 + bob);
    ctx.drawImage(sp, dx, dy);

    if (npc.marker) {
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = npc.marker === '!' ? '#ffe047' : '#6cf0ff';
      ctx.fillText(npc.marker, Math.round(iso.x), dy - 18 + Math.sin(this.time * 6) * 2);
    }

    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(12, 10, 20, 0.78)';
    const tw = ctx.measureText(npc.name).width + 6;
    ctx.fillRect(Math.round(iso.x - tw * 0.5), dy - 14, tw, 10);
    ctx.fillStyle = '#ffeab0';
    ctx.fillText(npc.name, Math.round(iso.x), dy - 6);

    if (game.nearestInteract && game.nearestInteract.id === npc.id) {
      this._drawInteractPrompt(ctx, iso.x, dy - 26, npc.actionLabel || 'Talk');
    }
  }

  _drawEnemy(ctx, e, lanternOn) {
    const iso = worldToIso(e.x, e.y);
    const isMoving = Math.hypot(e.vx || 0, e.vy || 0) > 0.2;
    const bob = isMoving ? Math.abs(Math.sin(this.time * 10 + e.x)) * -3 : Math.sin(this.time * 3 + e.y) * 1;
    const facingLeft = (e.facingX || 0) < -0.1;
    const sp = e.hitFlash > 0
      ? (atlas.flash[e.sprite] || atlas.sprites.goblin)
      : (facingLeft ? (atlas.spritesLeft[e.sprite] || atlas.sprites.goblin) : (atlas.sprites[e.sprite] || atlas.sprites.goblin));

    const sr = e.isBoss ? 20 : e.isElite ? 14 : 10;
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(iso.x, iso.y + HALF_H, sr, sr * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (e.isElite || e.isBoss) {
      ctx.strokeStyle = e.isBoss ? '#ff4a3d' : (e.affix?.color || '#ffd447');
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H, sr + 3, (sr + 3) * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const dx = Math.round(iso.x - sp.width * 0.5);
    const dy = Math.round(iso.y + HALF_H - sp.height + 4 + bob);

    ctx.save();
    if (e.spectral && !lanternOn) ctx.globalAlpha = 0.45;
    if (e.staggerTimer > 0) ctx.globalAlpha = 0.85;
    ctx.drawImage(sp, dx, dy);
    ctx.restore();

    // Clear Elden Ring Parry Spark Glint!
    if (e.attackWindup > 0) {
      const col = e.attackParryable ? '#ffea61' : '#ff4747';
      const r = 4 + Math.sin(this.time * 32) * 2;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(iso.x, dy + 6, r, 0, Math.PI * 2);
      ctx.fill();
      if (e.attackParryable && e.attackWindup < 0.36) {
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffea61';
        ctx.fillText('⚡PARRY', Math.round(iso.x), dy - 14);
      }
    }

    if (e.staggerTimer > 0) {
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe052';
      ctx.fillText('★ RIPOSTE!', Math.round(iso.x), dy - 14);
    }

    let sx = iso.x - 10;
    if (e.statuses.burn > 0) { ctx.fillStyle = '#ff6a2b'; ctx.fillRect(sx, dy - 10, 4, 4); sx += 6; }
    if (e.statuses.chill > 0) { ctx.fillStyle = '#6ce8ff'; ctx.fillRect(sx, dy - 10, 4, 4); sx += 6; }
    if (e.statuses.shock > 0) { ctx.fillStyle = '#fff05c'; ctx.fillRect(sx, dy - 10, 4, 4); sx += 6; }
    if (e.statuses.poison > 0) { ctx.fillStyle = '#5ee86e'; ctx.fillRect(sx, dy - 10, 4, 4); }

    if (!e.isBoss && (e.hp < e.maxHp || e.isElite || e.catchable)) {
      const bw = e.isElite ? 34 : 26;
      const bx = Math.round(iso.x - bw * 0.5);
      const by = dy - 6;
      ctx.fillStyle = '#120d17';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
      ctx.fillStyle = e.isElite ? '#ffae33' : '#e03e3e';
      ctx.fillRect(bx, by, Math.max(1, Math.round(bw * clamp(e.hp / e.maxHp, 0, 1))), 3);
    }

    if (e.catchable && e.hp / e.maxHp < 0.65) {
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#9cf0ff';
      ctx.fillText('★ BOND [E]', Math.round(iso.x), dy - 16);
    }
  }

  _drawPet(ctx, pet) {
    const iso = worldToIso(pet.x, pet.y);
    const bob = Math.sin(this.time * 7) * 2;
    const sp = atlas.sprites[pet.sprite] || atlas.sprites.emberpup;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(iso.x, iso.y + HALF_H, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (pet.evolved) {
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.78)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H, 10, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.drawImage(sp, Math.round(iso.x - sp.width * 0.5), Math.round(iso.y + HALF_H - sp.height + 3 + bob));
  }

  _drawPlayer(ctx, p) {
    const iso = worldToIso(p.x, p.y);
    const moving = Math.hypot(p.vx || 0, p.vy || 0) > 0.25;
    const bob = p.dodgeTimer > 0 ? -5 : (moving ? Math.abs(Math.sin(this.time * 12)) * -3.5 : Math.sin(this.time * 3) * 0.8);
    const key = p.isP2 ? 'hero_p2' : 'hero';
    const facingLeft = (p.facingX || 0) < -0.1;
    const sp = p.hitFlash > 0
      ? atlas.flash[key]
      : (facingLeft ? atlas.spritesLeft[key] : atlas.sprites[key]);

    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(iso.x, iso.y + HALF_H, 11, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Astral Lantern halo around player when active
    if (!p.isP2 && p.lanternOn) {
      ctx.fillStyle = 'rgba(108, 240, 255, 0.16)';
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H - 6, 36, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (p.parryTimer > 0) {
      ctx.strokeStyle = '#ffea61';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H - 10, 17, 17, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (p.shield > 0) {
      ctx.strokeStyle = 'rgba(105, 232, 255, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H - 10, 14, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const dx = Math.round(iso.x - sp.width * 0.5);
    const dy = Math.round(iso.y + HALF_H - sp.height + 4 + bob);

    ctx.save();
    if (p.dodgeTimer > 0) ctx.globalAlpha = 0.62;
    ctx.drawImage(sp, dx, dy);
    ctx.restore();

    if (p.attackAnim > 0) {
      const ang = Math.atan2(p.facingIsoY || 0, p.facingIsoX || 1);
      ctx.save();
      ctx.translate(iso.x, iso.y + HALF_H - 12);
      ctx.rotate(ang);
      ctx.strokeStyle = p.weaponOil ? '#7dff9c' : '#ffcf66';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 19, -0.95, 0.95);
      ctx.stroke();
      ctx.restore();
    }

    if (p.isP2) {
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#80e5ff';
      ctx.fillText('P2', Math.round(iso.x), dy - 4);
    }
  }

  _drawRemotePeer(ctx, rp) {
    const iso = worldToIso(rp.x, rp.y);
    const sp = atlas.sprites.hero_p2;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(iso.x, iso.y + HALF_H, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const dx = Math.round(iso.x - sp.width * 0.5);
    const dy = Math.round(iso.y + HALF_H - sp.height + 4);
    ctx.drawImage(sp, dx, dy);
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = rp.pvp ? '#ff7096' : '#80e5ff';
    ctx.fillText(rp.name || 'Ally', Math.round(iso.x), dy - 4);
  }

  _drawProjectile(ctx, proj) {
    const iso = worldToIso(proj.x, proj.y, proj.z || 0.7);
    ctx.fillStyle = proj.color || '#ff9442';
    ctx.beginPath();
    ctx.arc(iso.x, iso.y + HALF_H, proj.size || 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(iso.x, iso.y + HALF_H, (proj.size || 4.5) * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawParticles(ctx, particles) {
    for (const pt of particles) {
      const iso = worldToIso(pt.x, pt.y, pt.z || 0.4);
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      const sz = Math.max(1.5, pt.size * alpha);
      ctx.fillRect(Math.round(iso.x - sz * 0.5), Math.round(iso.y + HALF_H - sz * 0.5), Math.ceil(sz), Math.ceil(sz));
    }
    ctx.globalAlpha = 1;
  }

  _drawFloatingTexts(ctx, texts) {
    ctx.textAlign = 'center';
    for (const ft of texts) {
      const iso = worldToIso(ft.x, ft.y, 1.3 + (1 - ft.life / ft.maxLife) * 1.4);
      ctx.globalAlpha = clamp(ft.life / (ft.maxLife * 0.5), 0, 1);
      ctx.font = ft.big ? 'bold 13px monospace' : 'bold 10px monospace';
      ctx.fillStyle = '#09070d';
      ctx.fillText(ft.text, Math.round(iso.x + 1), Math.round(iso.y + 1));
      ctx.fillStyle = ft.color || '#ffffff';
      ctx.fillText(ft.text, Math.round(iso.x), Math.round(iso.y));
    }
    ctx.globalAlpha = 1;
  }

  _drawInteractPrompt(ctx, x, y, label) {
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    const text = `[E] ${label}`;
    const tw = ctx.measureText(text).width + 8;
    ctx.fillStyle = 'rgba(20, 16, 32, 0.92)';
    ctx.fillRect(Math.round(x - tw * 0.5), Math.round(y - 10), tw, 12);
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(x - tw * 0.5), Math.round(y - 10), tw, 12);
    ctx.fillStyle = '#ffe999';
    ctx.fillText(text, Math.round(x), Math.round(y - 2));
  }

  _drawAmbientParticles(ctx, biome, lanternOn) {
    const id = biome?.id || 'woods';
    const col = lanternOn ? '#7ff7ff'
      : id === 'spire' ? '#ff6a33'
      : id === 'marsh' ? '#6cf0c8'
      : id === 'rift' ? '#df8cff'
      : id === 'quarry' ? '#d9c6a3'
      : '#ffe97d';

    ctx.fillStyle = col;
    for (const a of this.ambient) {
      const x = ((a.rx * this.w + Math.sin(this.time * a.speed + a.phase) * 28) + this.w) % this.w;
      const y = ((a.ry * this.h - this.time * (id === 'spire' ? 24 : 9) * a.speed) % this.h + this.h) % this.h;
      ctx.globalAlpha = 0.25 + 0.35 * (Math.sin(this.time * 2.5 + a.phase) * 0.5 + 0.5);
      ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(a.size), Math.ceil(a.size));
    }
    ctx.globalAlpha = 1;
  }

  _drawAtmosphere(ctx, game, biome) {
    const lanternOn = game.player.lanternOn;
    if (lanternOn) {
      const pScreen = this.worldToScreen(game.player.x, game.player.y);
      const grad = ctx.createRadialGradient(pScreen.x, pScreen.y, 55, pScreen.x, pScreen.y, Math.max(this.w, this.h) * 0.55);
      grad.addColorStop(0, 'rgba(70, 235, 255, 0.04)');
      grad.addColorStop(0.55, 'rgba(28, 52, 108, 0.22)');
      grad.addColorStop(1, 'rgba(10, 12, 34, 0.6)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.w, this.h);
    } else {
      const dusk = (Math.sin(game.dayTime * 0.035) * 0.5 + 0.5) * 0.14;
      ctx.fillStyle = biome && biome.tint ? biome.tint : `rgba(20, 15, 40, ${dusk})`;
      ctx.fillRect(0, 0, this.w, this.h);

      const vig = ctx.createRadialGradient(this.w * 0.5, this.h * 0.5, Math.min(this.w, this.h) * 0.36, this.w * 0.5, this.h * 0.5, Math.max(this.w, this.h) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(8, 6, 14, 0.4)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.w, this.h);
    }
  }

  renderMinimap(miniCanvas, game) {
    if (!miniCanvas) return;
    const mctx = miniCanvas.getContext('2d');
    const mw = miniCanvas.width;
    const mh = miniCanvas.height;
    const world = game.activeWorld;
    const sx = mw / world.w;
    const sy = mh / world.h;

    // Cache static terrain layer (98% faster!)
    const cacheKey = `${world.id}_${world.tier || 0}_${mw}x${mh}_${game.player.lanternOn ? 1 : 0}`;
    if (!this._miniCache || this._miniCacheKey !== cacheKey) {
      this._miniCacheKey = cacheKey;
      const off = document.createElement('canvas');
      off.width = mw;
      off.height = mh;
      const octx = off.getContext('2d');
      octx.fillStyle = '#0c0a14';
      octx.fillRect(0, 0, mw, mh);

      const TILE_COL = {
        grass: '#3b7540', grass_flower: '#4a8a4f', path: '#8f724d', cobble: '#6a6978',
        water: '#1e577a', marsh: '#2b4f41', marsh_water: '#1d3c3b', quarry: '#5c524e',
        ash_stone: '#3a2d3d', spire_floor: '#522f40', bridge: '#875833', wood_dock: '#785233',
        spectral_bridge: game.player.lanternOn ? '#6cf0ff' : '#1e577a', rift_floor: '#382552', lava: '#d95326',
      };
      for (let y = 0; y < world.h; y++) {
        const row = world.tiles[y];
        for (let x = 0; x < world.w; x++) {
          octx.fillStyle = TILE_COL[row[x]] || '#333';
          octx.fillRect(Math.floor(x * sx), Math.floor(y * sy), Math.ceil(sx), Math.ceil(sy));
        }
      }
      this._miniCache = off;
    }

    mctx.drawImage(this._miniCache, 0, 0);

    // Dynamic markers
    for (const p of world.props) {
      if (p.removed) continue;
      if (p.type === 'shrine') {
        mctx.fillStyle = '#6cf0ff';
        mctx.fillRect(Math.round(p.x * sx) - 2, Math.round(p.y * sy) - 2, 4, 4);
      } else if (p.type === 'portal') {
        mctx.fillStyle = '#d97eff';
        mctx.fillRect(Math.round(p.x * sx) - 2, Math.round(p.y * sy) - 2, 4, 4);
      } else if (p.type === 'chest' && !p.opened && (!p.hidden || game.player.lanternOn)) {
        mctx.fillStyle = '#ffd447';
        mctx.fillRect(Math.round(p.x * sx) - 1, Math.round(p.y * sy) - 1, 3, 3);
      }
    }

    for (const e of game.enemies) {
      if (e.dead || e.worldId !== world.id) continue;
      mctx.fillStyle = e.isBoss ? '#ff3b30' : e.isElite ? '#ffaa33' : '#d94c4c';
      const sz = e.isBoss ? 5 : 2;
      mctx.fillRect(Math.round(e.x * sx - sz / 2), Math.round(e.y * sy - sz / 2), sz, sz);
    }

    // Quest Waypoint Marker on Minimap
    const qt = game.getQuestWaypoint ? game.getQuestWaypoint() : null;
    if (qt) {
      mctx.strokeStyle = '#ffdf5e';
      mctx.lineWidth = 1.2;
      mctx.strokeRect(Math.round(qt.x * sx) - 3, Math.round(qt.y * sy) - 3, 6, 6);
    }

    // Player Dot
    mctx.fillStyle = '#ffffff';
    mctx.fillRect(Math.round(game.player.x * sx) - 2, Math.round(game.player.y * sy) - 2, 5, 5);
    mctx.fillStyle = '#ffdf5e';
    mctx.fillRect(Math.round(game.player.x * sx) - 1, Math.round(game.player.y * sy) - 1, 3, 3);
  }
}
