// Crisp Isometric Pixel-Art Renderer
// Features: viewport culling, Y-sorted draw list, dynamic zoom for mobile/desktop/ultrawide/TV,
// telegraphed AoE indicators, Spectral Veil mode, lighting glow, particles, loot beams, floating combat text, minimap.

import { worldToIso, isoToWorld, TILE_W, TILE_H, HALF_W, HALF_H, clamp, lerp } from '../core/math.js';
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

    // Adaptive base zoom for mobile, desktop, ultrawide, and large screen TV
    let baseZoom = 1.35;
    if (this.w < 700) baseZoom = 1.05; // Mobile: comfortable tactical view
    else if (this.w >= 2400) baseZoom = 1.65; // 4K / TV / Ultrawide crisp pixel scale
    else if (this.w / this.h > 2.1) baseZoom = 1.45; // Ultrawide: keep crisp pixels while granting wider FOV!
    this.zoom = clamp(baseZoom + this.userZoomOffset, 0.75, 2.4);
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

    // Couch Co-op shared camera smoothly centers between P1 and P2!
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

    // Sky / backdrop color adapted to biome & Spectral Veil
    ctx.fillStyle = lanternOn ? '#0c1324' : (biome ? biome.bg : '#0e0b16');
    ctx.fillRect(0, 0, this.w, this.h);

    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;

    ctx.save();
    ctx.translate(Math.round(this.w * 0.5 + shakeX), Math.round(this.h * 0.5 + shakeY));
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(Math.round(-this.camX), Math.round(-this.camY));

    // Compute visible world tile bounds for crisp high-FPS culling
    const c0 = this.screenToWorld(-96, -96);
    const c1 = this.screenToWorld(this.w + 96, -96);
    const c2 = this.screenToWorld(-96, this.h + 96);
    const c3 = this.screenToWorld(this.w + 96, this.h + 96);
    const minX = Math.max(0, Math.floor(Math.min(c0.x, c1.x, c2.x, c3.x)) - 2);
    const maxX = Math.min(world.w - 1, Math.ceil(Math.max(c0.x, c1.x, c2.x, c3.x)) + 2);
    const minY = Math.max(0, Math.floor(Math.min(c0.y, c1.y, c2.y, c3.y)) - 2);
    const maxY = Math.min(world.h - 1, Math.ceil(Math.max(c0.y, c1.y, c2.y, c3.y)) + 2);

    const waterFrame = Math.floor(this.time * 2.2) % 2;

    // 1. Render Terrain Tiles in diamond depth order
    for (let y = minY; y <= maxY; y++) {
      const row = world.tiles[y];
      for (let x = minX; x <= maxX; x++) {
        let t = row[x];
        if (t === 'spectral_bridge' && !lanternOn) {
          // Faint ghostly shimmer hint in normal vision, solid in Spectral Veil!
          t = 'water';
          const iso = worldToIso(x, y);
          const sp = atlas.tiles[waterFrame ? 'water1' : 'water0'];
          ctx.drawImage(sp, Math.round(iso.x - HALF_W), Math.round(iso.y));
          ctx.fillStyle = `rgba(120, 240, 255, ${0.12 + 0.08 * Math.sin(this.time * 4 + x + y)})`;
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

    // 2. Render Ground Telegraphs (Boss/Enemy AoE cones & circles, Shrine rings, Click target)
    this._renderGroundEffects(ctx, game);

    // 3. Collect Y-sorted renderables (props, chests, loot, NPCs, enemies, pets, players, projectiles)
    const drawList = [];

    for (const p of world.props) {
      if (p.x < minX - 2 || p.x > maxX + 2 || p.y < minY - 2 || p.y > maxY + 2) continue;
      if (p.hidden && !lanternOn) continue;
      if (p.removed) continue;
      drawList.push({ sort: p.x + p.y, kind: 'prop', obj: p });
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
      if (rp.worldId === world.id) {
        drawList.push({ sort: rp.x + rp.y, kind: 'remote', obj: rp });
      }
    }

    for (const proj of game.projectiles) {
      drawList.push({ sort: proj.x + proj.y + 0.1, kind: 'proj', obj: proj });
    }

    drawList.sort((a, b) => a.sort - b.sort);

    for (const item of drawList) {
      switch (item.kind) {
        case 'prop': this._drawProp(ctx, item.obj, game); break;
        case 'loot': this._drawLoot(ctx, item.obj); break;
        case 'npc': this._drawNPC(ctx, item.obj, game); break;
        case 'enemy': this._drawEnemy(ctx, item.obj, lanternOn); break;
        case 'pet': this._drawPet(ctx, item.obj); break;
        case 'player': this._drawPlayer(ctx, item.obj); break;
        case 'remote': this._drawRemotePeer(ctx, item.obj); break;
        case 'proj': this._drawProjectile(ctx, item.obj); break;
      }
    }

    // 4. Particles & Slash Arcs
    this._drawParticles(ctx, game.particles);

    // 5. Floating Combat Numbers & Notices
    this._drawFloatingTexts(ctx, game.floatingTexts);

    ctx.restore(); // end camera transform

    // 6. Atmospheric Lighting / Spectral Veil / Day-Night Color Wash
    this._drawAtmosphere(ctx, game, biome);

    ctx.restore(); // end DPR scale
  }

  _renderGroundEffects(ctx, game) {
    // Click-to-move destination marker
    if (game.player.moveTarget) {
      const iso = worldToIso(game.player.moveTarget.x, game.player.moveTarget.y);
      const pulse = 6 + Math.sin(this.time * 10) * 2;
      ctx.strokeStyle = 'rgba(255, 226, 122, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H, pulse * 1.4, pulse * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Telegraphed AoE zones (Elden Ring / Diablo readability!)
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
      // Inner fill progress ring
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H, rx * frac, ry * frac, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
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

    // Spectral shimmer for hidden props revealed by Lantern
    if (p.hidden) {
      ctx.save();
      ctx.globalAlpha = 0.85 + 0.15 * Math.sin(this.time * 6);
      ctx.drawImage(sp, dx, dy);
      ctx.restore();
    } else {
      ctx.drawImage(sp, dx, dy);
    }

    // Torch / Shrine / Portal subtle glow
    if (p.type === 'shrine' || p.type === 'portal' || (p.type === 'brazier' && p.lit)) {
      const glowCol = p.type === 'portal' ? 'rgba(180, 90, 255, 0.25)'
        : p.type === 'shrine' ? 'rgba(100, 240, 255, 0.22)'
        : 'rgba(255, 145, 55, 0.28)';
      const r = 24 + Math.sin(this.time * 5 + p.x) * 4;
      ctx.fillStyle = glowCol;
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H - 12, r, r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Interact prompt ring if player is nearby
    if (game.nearestInteract && game.nearestInteract.id === p.id) {
      this._drawInteractPrompt(ctx, iso.x, dy - 6, p.label || 'Interact');
    }
  }

  _drawLoot(ctx, l) {
    const iso = worldToIso(l.x, l.y);
    const bob = Math.sin(this.time * 5 + l.x) * 2.5;
    const col = RARITY_COLORS[l.rarity] || '#ffffff';

    // Diablo-style loot beam for Magic+ items!
    if (l.rarity && l.rarity !== 'common') {
      const beamH = l.rarity === 'legendary' || l.rarity === 'mythic' ? 56 : l.rarity === 'rare' ? 38 : 24;
      const grad = ctx.createLinearGradient(iso.x, iso.y + HALF_H, iso.x, iso.y + HALF_H - beamH);
      grad.addColorStop(0, col);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = 0.55;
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

    // Compact label pill
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    const label = l.kind === 'gold' ? `${l.amount}g` : l.name;
    const tw = ctx.measureText(label).width + 6;
    ctx.fillStyle = 'rgba(10, 8, 16, 0.78)';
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

    // Role / Quest marker above head
    if (npc.marker) {
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = npc.marker === '!' ? '#ffe047' : '#6cf0ff';
      ctx.fillText(npc.marker, Math.round(iso.x), dy - 6 + Math.sin(this.time * 6) * 2);
    }

    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(12, 10, 20, 0.75)';
    const tw = ctx.measureText(npc.name).width + 6;
    ctx.fillRect(Math.round(iso.x - tw * 0.5), dy - 16, tw, 10);
    ctx.fillStyle = '#ffeab0';
    ctx.fillText(npc.name, Math.round(iso.x), dy - 8);

    if (game.nearestInteract && game.nearestInteract.id === npc.id) {
      this._drawInteractPrompt(ctx, iso.x, dy - 22, npc.actionLabel || 'Talk');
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

    // Shadow
    const sr = e.isBoss ? 20 : e.isElite ? 14 : 10;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(iso.x, iso.y + HALF_H, sr, sr * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Elite affix aura
    if (e.isElite || e.isBoss) {
      ctx.strokeStyle = e.isBoss ? '#ff4a3d' : '#ffd447';
      ctx.lineWidth = 1.5;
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

    // Windup parry glint! (Elden Ring visual cue)
    if (e.attackWindup > 0) {
      ctx.fillStyle = e.attackParryable ? '#ffea61' : '#ff4747';
      const r = 4 + Math.sin(this.time * 30) * 2;
      ctx.beginPath();
      ctx.arc(iso.x, dy + 6, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Staggered Riposte indicator!
    if (e.staggerTimer > 0) {
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe052';
      ctx.fillText('STAGGERED!', Math.round(iso.x), dy - 12);
    }

    // Status dots (Burn, Chill, Shock, Poison)
    let sx = iso.x - 10;
    if (e.statuses.burn > 0) { ctx.fillStyle = '#ff6a2b'; ctx.fillRect(sx, dy - 10, 4, 4); sx += 6; }
    if (e.statuses.chill > 0) { ctx.fillStyle = '#6ce8ff'; ctx.fillRect(sx, dy - 10, 4, 4); sx += 6; }
    if (e.statuses.shock > 0) { ctx.fillStyle = '#fff05c'; ctx.fillRect(sx, dy - 10, 4, 4); sx += 6; }
    if (e.statuses.poison > 0) { ctx.fillStyle = '#5ee86e'; ctx.fillRect(sx, dy - 10, 4, 4); }

    // Health bar (compact for normal enemies, bosses also get top HUD bar)
    if (!e.isBoss && (e.hp < e.maxHp || e.isElite || e.catchable)) {
      const bw = e.isElite ? 34 : 26;
      const bx = Math.round(iso.x - bw * 0.5);
      const by = dy - 6;
      ctx.fillStyle = '#120d17';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
      ctx.fillStyle = e.isElite ? '#ffae33' : '#e03e3e';
      ctx.fillRect(bx, by, Math.max(1, Math.round(bw * clamp(e.hp / e.maxHp, 0, 1))), 3);
    }

    if (e.catchable && e.hp / e.maxHp < 0.6) {
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#9cf0ff';
      ctx.fillText('★ BOND READY (E)', Math.round(iso.x), dy - 14);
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
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.75)';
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

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(iso.x, iso.y + HALF_H, 11, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Parry shield ring
    if (p.parryTimer > 0) {
      ctx.strokeStyle = '#ffea61';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H - 10, 16, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Active Ward / Shield aura
    if (p.shield > 0) {
      ctx.strokeStyle = 'rgba(105, 232, 255, 0.8)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y + HALF_H - 10, 14, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const dx = Math.round(iso.x - sp.width * 0.5);
    const dy = Math.round(iso.y + HALF_H - sp.height + 4 + bob);

    ctx.save();
    if (p.dodgeTimer > 0) ctx.globalAlpha = 0.65;
    ctx.drawImage(sp, dx, dy);
    ctx.restore();

    // Weapon swing arc visual
    if (p.attackAnim > 0) {
      const ang = Math.atan2(p.facingIsoY || 0, p.facingIsoX || 1);
      ctx.save();
      ctx.translate(iso.x, iso.y + HALF_H - 12);
      ctx.rotate(ang);
      ctx.strokeStyle = p.weaponOil ? '#7dff9c' : '#ffcf66';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18, -0.9, 0.9);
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
    ctx.fillStyle = '#80e5ff';
    ctx.fillText(rp.name || 'Ally', Math.round(iso.x), dy - 4);
  }

  _drawProjectile(ctx, proj) {
    const iso = worldToIso(proj.x, proj.y, proj.z || 0.7);
    ctx.save();
    ctx.fillStyle = proj.color || '#ff9442';
    ctx.beginPath();
    ctx.arc(iso.x, iso.y + HALF_H, proj.size || 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(iso.x, iso.y + HALF_H, (proj.size || 4.5) * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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
    ctx.fillStyle = 'rgba(20, 16, 32, 0.9)';
    ctx.fillRect(Math.round(x - tw * 0.5), Math.round(y - 10), tw, 12);
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(x - tw * 0.5), Math.round(y - 10), tw, 12);
    ctx.fillStyle = '#ffe999';
    ctx.fillText(text, Math.round(x), Math.round(y - 2));
  }

  _drawAtmosphere(ctx, game, biome) {
    // Subtle day/night & biome vignette
    const lanternOn = game.player.lanternOn;
    if (lanternOn) {
      // Spectral Veil teal/violet astral vision overlay!
      const pScreen = this.worldToScreen(game.player.x, game.player.y);
      const grad = ctx.createRadialGradient(pScreen.x, pScreen.y, 50, pScreen.x, pScreen.y, Math.max(this.w, this.h) * 0.55);
      grad.addColorStop(0, 'rgba(70, 235, 255, 0.05)');
      grad.addColorStop(0.55, 'rgba(30, 55, 110, 0.24)');
      grad.addColorStop(1, 'rgba(10, 12, 34, 0.62)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.w, this.h);
    } else {
      // Gentle dusk/daylight breathing cycle + edge vignette
      const dusk = (Math.sin(game.dayTime * 0.04) * 0.5 + 0.5) * 0.16;
      const tint = biome && biome.tint ? biome.tint : `rgba(20, 15, 40, ${dusk})`;
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, this.w, this.h);

      const vig = ctx.createRadialGradient(this.w * 0.5, this.h * 0.5, Math.min(this.w, this.h) * 0.35, this.w * 0.5, this.h * 0.5, Math.max(this.w, this.h) * 0.7);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(8, 6, 14, 0.42)');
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
    mctx.fillStyle = '#0c0a14';
    mctx.fillRect(0, 0, mw, mh);

    const sx = mw / world.w;
    const sy = mh / world.h;

    const TILE_COL = {
      grass: '#3b7540', grass_flower: '#4a8a4f', path: '#8f724d', cobble: '#6a6978',
      water: '#1e577a', marsh: '#2b4f41', marsh_water: '#1d3c3b', quarry: '#5c524e',
      ash_stone: '#3a2d3d', spire_floor: '#522f40', bridge: '#875833', wood_dock: '#785233',
      spectral_bridge: game.player.lanternOn ? '#6cf0ff' : '#1e577a', rift_floor: '#382552', lava: '#d95326',
    };

    for (let y = 0; y < world.h; y++) {
      for (let x = 0; x < world.w; x++) {
        mctx.fillStyle = TILE_COL[world.tiles[y][x]] || '#333';
        mctx.fillRect(Math.floor(x * sx), Math.floor(y * sy), Math.ceil(sx), Math.ceil(sy));
      }
    }

    // Shrines & Portals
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

    // Enemies
    for (const e of game.enemies) {
      if (e.dead || e.worldId !== world.id) continue;
      mctx.fillStyle = e.isBoss ? '#ff3b30' : e.isElite ? '#ffaa33' : '#d94c4c';
      const sz = e.isBoss ? 5 : 2;
      mctx.fillRect(Math.round(e.x * sx - sz / 2), Math.round(e.y * sy - sz / 2), sz, sz);
    }

    // Player dot
    mctx.fillStyle = '#ffffff';
    mctx.fillRect(Math.round(game.player.x * sx) - 2, Math.round(game.player.y * sy) - 2, 5, 5);
    mctx.fillStyle = '#ffdf5e';
    mctx.fillRect(Math.round(game.player.x * sx) - 1, Math.round(game.player.y * sy) - 1, 3, 3);
  }
}
