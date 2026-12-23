import { AudioEngine } from '../engine/audio';

// Directions: 0 = Up, 1 = Right, 2 = Down, 3 = Left
type Dir = 0 | 1 | 2 | 3;
type PipeShape = 'straight' | 'corner' | 'tee' | 'cross' | 'source' | 'exit';

interface CircuitTile {
  x: number;
  y: number;
  shape: PipeShape;
  rot: number; // 0..3 clockwise 90deg steps
  locked: boolean;
  hasShard: boolean;
  shardCollected: boolean;
  icePulse: number; // > 0 means firewall hazard active on this tile
  visited: boolean;
}

const BASE_PORTS: Record<PipeShape, Dir[]> = {
  straight: [0, 2],
  corner: [0, 1],
  tee: [0, 1, 2],
  cross: [0, 1, 2, 3],
  source: [1],
  exit: [3],
};

function getPorts(tile: CircuitTile): Dir[] {
  return BASE_PORTS[tile.shape].map((d) => ((d + tile.rot) % 4) as Dir);
}

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const OPP: Dir[] = [2, 3, 0, 1];

export interface HelixResult {
  success: boolean;
  tier: number;
  score: number;
  shards: number;
  scrapReward: number;
  starGlassReward: number;
  foundrySpeedupSec: number;
}

export class HelixBreachGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: AudioEngine;
  private onFinish: (res: HelixResult) => void;

  public active = false;
  public tier = 1;
  public gridSize = 6;
  public tiles: CircuitTile[][] = [];
  public cursorX = 1;
  public cursorY = 1;

  // Live signal pulse
  private pulseLaunched = false;
  private prepTimer = 7.5; // Seconds to pre-align conduits before pulse launches (or launch early for bonus!)
  private pulseTileX = 0;
  private pulseTileY = 0;
  private pulseEntryDir: Dir = 3;
  private pulseExitDir: Dir = 1;
  private pulseProgress = 0;
  private pulseSpeed = 0.85;
  private boostActive = false;

  // Abilities & scoring
  public empFreezeTimer = 0;
  public empCharges = 2;
  public score = 0;
  public shardsCollected = 0;
  public totalShards = 0;
  private traceTimer = 38;
  private maxTraceTimer = 38;
  private elapsed = 0;
  private trail: Array<{ x: number; y: number }> = [];
  private rafId: number | null = null;
  private lastTs = 0;
  private statusMsg = 'ROTATE CONDUITS TO ROUTE SIGNAL';

  constructor(canvas: HTMLCanvasElement, audio: AudioEngine, onFinish: (res: HelixResult) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.audio = audio;
    this.onFinish = onFinish;
    this.bindInput();
  }

  private bindInput(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const { pad, cell } = this.getLayout(rect.width, rect.height);
      const gx = Math.floor((px - pad) / cell);
      const gy = Math.floor((py - pad) / cell);
      if (gx >= 0 && gy >= 0 && gx < this.gridSize && gy < this.gridSize) {
        this.cursorX = gx;
        this.cursorY = gy;
        this.rotateTile(gx, gy);
      }
    });
  }

  public handleKeyOrNav(action: 'up' | 'down' | 'left' | 'right' | 'rotate' | 'emp' | 'launch'): void {
    if (!this.active) return;
    if (action === 'up') this.cursorY = (this.cursorY + this.gridSize - 1) % this.gridSize;
    else if (action === 'down') this.cursorY = (this.cursorY + 1) % this.gridSize;
    else if (action === 'left') this.cursorX = (this.cursorX + this.gridSize - 1) % this.gridSize;
    else if (action === 'right') this.cursorX = (this.cursorX + 1) % this.gridSize;
    else if (action === 'rotate') this.rotateTile(this.cursorX, this.cursorY);
    else if (action === 'emp') this.triggerEmpFreeze();
    else if (action === 'launch') this.launchOrBoost();
  }

  public start(tier: number): void {
    this.stop();
    this.tier = Math.max(1, tier);
    this.gridSize = this.tier >= 5 ? 7 : 6;
    this.active = true;
    this.pulseLaunched = false;
    this.prepTimer = Math.max(5.5, 9.5 - this.tier * 0.35);
    this.pulseSpeed = 0.62 + Math.min(0.65, this.tier * 0.055);
    this.boostActive = false;
    this.empFreezeTimer = 0;
    this.empCharges = 2 + (this.tier >= 4 ? 1 : 0);
    this.score = 0;
    this.shardsCollected = 0;
    this.maxTraceTimer = Math.max(26, 44 - this.tier * 1.1);
    this.traceTimer = this.maxTraceTimer;
    this.elapsed = 0;
    this.trail = [];
    this.statusMsg = 'ALIGN PIPES · CLICK/SPACE TO ROTATE · PRESS F TO LAUNCH EARLY';

    this.generateSolvableBoard();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  public stop(): void {
    this.active = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public launchOrBoost(): void {
    if (!this.active) return;
    if (!this.pulseLaunched) {
      this.pulseLaunched = true;
      this.score += Math.round(this.prepTimer * 40);
      this.audio.playUiClick(880);
      this.statusMsg = 'SIGNAL LIVE — KEEP ROUTING AHEAD OF THE PULSE!';
    } else {
      this.boostActive = !this.boostActive;
      this.audio.playUiClick(this.boostActive ? 1020 : 540);
    }
  }

  public triggerEmpFreeze(): void {
    if (!this.active || this.empCharges <= 0) return;
    this.empCharges--;
    this.empFreezeTimer = 4.5;
    this.audio.playParry();
    this.statusMsg = 'EMP FREEZE ACTIVE (4.5s) — ICE & PULSE PAUSED!';
  }

  public rotateTile(gx: number, gy: number): void {
    const t = this.tiles[gy]?.[gx];
    if (!t || t.locked) return;
    // Prevent rotating the exact tile the live pulse is currently traversing
    if (this.pulseLaunched && gx === this.pulseTileX && gy === this.pulseTileY) {
      this.audio.playUiClick(240);
      return;
    }
    t.rot = (t.rot + 1) % 4;
    this.audio.playUiClick(620 + (t.rot * 60));
  }

  private generateSolvableBoard(): void {
    const n = this.gridSize;
    this.tiles = [];
    for (let y = 0; y < n; y++) {
      const row: CircuitTile[] = [];
      for (let x = 0; x < n; x++) {
        row.push({
          x,
          y,
          shape: Math.random() < 0.45 ? 'corner' : Math.random() < 0.7 ? 'straight' : 'tee',
          rot: Math.floor(Math.random() * 4),
          locked: false,
          hasShard: false,
          shardCollected: false,
          icePulse: 0,
          visited: false,
        });
      }
      this.tiles.push(row);
    }

    // Carve guaranteed clean path from left edge (0, startY) to right edge (n-1, endY)!
    const startY = Math.floor(Math.random() * (n - 2)) + 1;
    const endY = Math.floor(Math.random() * (n - 2)) + 1;
    const path: Array<{ x: number; y: number }> = [{ x: 0, y: startY }, { x: 1, y: startY }];
    const visited = new Set<string>(['0,' + startY, '1,' + startY]);

    let cx = 1;
    let cy = startY;
    let safety = 0;
    while (cx < n - 2 && safety++ < 90) {
      const candidates: Array<{ x: number; y: number; weight: number }> = [];
      if (cx + 1 < n - 1 && !visited.has(`${cx + 1},${cy}`)) candidates.push({ x: cx + 1, y: cy, weight: 3 });
      if (cy > 0 && !visited.has(`${cx},${cy - 1}`)) candidates.push({ x: cx, y: cy - 1, weight: cy > endY ? 3 : 2 });
      if (cy < n - 1 && !visited.has(`${cx},${cy + 1}`)) candidates.push({ x: cx, y: cy + 1, weight: cy < endY ? 3 : 2 });
      if (candidates.length === 0) {
        cx++;
        path.push({ x: cx, y: cy });
        visited.add(`${cx},${cy}`);
      } else {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        cx = pick.x;
        cy = pick.y;
        path.push({ x: cx, y: cy });
        visited.add(`${cx},${cy}`);
      }
    }
    while (cy !== endY) {
      cy += cy < endY ? 1 : -1;
      path.push({ x: cx, y: cy });
    }
    path.push({ x: n - 1, y: endY });

    // Assign exact shapes along path so it is 100% solvable, then scramble rotations!
    for (let i = 0; i < path.length; i++) {
      const cur = path[i];
      const tile = this.tiles[cur.y][cur.x];
      if (i === 0) {
        tile.shape = 'source';
        tile.rot = 0; // exits Right (1)
        tile.locked = true;
      } else if (i === path.length - 1) {
        tile.shape = 'exit';
        tile.rot = 0; // enters Left (3)
        tile.locked = true;
      } else {
        const prev = path[i - 1];
        const next = path[i + 1];
        const d1 = this.dirBetween(cur.x, cur.y, prev.x, prev.y);
        const d2 = this.dirBetween(cur.x, cur.y, next.x, next.y);
        if ((d1 + 2) % 4 === d2) {
          tile.shape = Math.random() < 0.25 ? 'tee' : 'straight';
        } else {
          tile.shape = Math.random() < 0.25 ? 'tee' : 'corner';
        }
        // Scramble 1..3 turns so player actively solves it (except first tile right after source stays friendly!)
        tile.rot = i === 1 ? this.rotForPorts(tile.shape, d1, d2) : Math.floor(Math.random() * 4);
      }
    }

    // Place golden Data Shards along the path!
    this.totalShards = Math.min(4, 2 + Math.floor(this.tier / 2));
    let placed = 0;
    for (let i = 2; i < path.length - 1 && placed < this.totalShards; i += 2) {
      this.tiles[path[i].y][path[i].x].hasShard = true;
      placed++;
    }
    this.totalShards = placed;

    this.pulseTileX = 0;
    this.pulseTileY = startY;
    this.pulseEntryDir = 3;
    this.pulseExitDir = 1;
    this.pulseProgress = 0.5;
    this.cursorX = 2;
    this.cursorY = startY;
  }

  private dirBetween(ax: number, ay: number, bx: number, by: number): Dir {
    if (bx > ax) return 1;
    if (bx < ax) return 3;
    if (by > ay) return 2;
    return 0;
  }

  private rotForPorts(shape: PipeShape, d1: Dir, d2: Dir): number {
    for (let r = 0; r < 4; r++) {
      const ports = BASE_PORTS[shape].map((d) => ((d + r) % 4) as Dir);
      if (ports.includes(d1) && ports.includes(d2)) return r;
    }
    return 0;
  }

  private loop = (ts: number): void => {
    if (!this.active) return;
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    this.update(dt);
    this.draw();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.elapsed += dt;

    if (this.empFreezeTimer > 0) {
      this.empFreezeTimer = Math.max(0, this.empFreezeTimer - dt);
      return;
    }

    this.traceTimer -= dt;
    if (this.traceTimer <= 0) {
      this.finish(false);
      return;
    }

    if (!this.pulseLaunched) {
      this.prepTimer -= dt;
      if (this.prepTimer <= 0) {
        this.pulseLaunched = true;
        this.audio.playUiClick(820);
        this.statusMsg = 'SIGNAL LIVE — ROUTE INTO THE EXIT CORE!';
      }
      return;
    }

    const spd = this.pulseSpeed * (this.boostActive ? 2.4 : 1.0);
    this.pulseProgress += spd * dt;

    const curTile = this.tiles[this.pulseTileY][this.pulseTileX];
    if (curTile.hasShard && !curTile.shardCollected && this.pulseProgress >= 0.45) {
      curTile.shardCollected = true;
      this.shardsCollected++;
      this.score += 220 * this.tier;
      this.audio.playPickup();
      this.statusMsg = `DATA SHARD CAPTURED (${this.shardsCollected}/${this.totalShards})!`;
    }

    if (this.pulseProgress >= 1.0) {
      this.pulseProgress -= 1.0;
      curTile.visited = true;

      if (curTile.shape === 'exit') {
        this.finish(true);
        return;
      }

      const nx = this.pulseTileX + DX[this.pulseExitDir];
      const ny = this.pulseTileY + DY[this.pulseExitDir];
      if (nx < 0 || ny < 0 || nx >= this.gridSize || ny >= this.gridSize) {
        this.finish(false);
        return;
      }

      const nextTile = this.tiles[ny][nx];
      const neededEntry = OPP[this.pulseExitDir];
      const ports = getPorts(nextTile);
      if (!ports.includes(neededEntry)) {
        // Dead end!
        this.finish(false);
        return;
      }

      this.pulseTileX = nx;
      this.pulseTileY = ny;
      this.pulseEntryDir = neededEntry;
      this.score += 65;

      if (nextTile.shape === 'exit') {
        this.pulseExitDir = 1;
      } else {
        // Choose exit port (prefer continuing straight or toward exit)
        const exits = ports.filter((p) => p !== neededEntry);
        const preferred = exits.includes(1) ? 1 : exits[0] ?? OPP[neededEntry];
        this.pulseExitDir = preferred;
      }
      this.audio.playUiClick(740 + this.shardsCollected * 70);
    }
  }

  private finish(success: boolean): void {
    this.active = false;
    this.stop();
    if (success) {
      const timeBonus = Math.round(this.traceTimer * 25);
      this.score += 400 * this.tier + timeBonus;
      this.audio.playParry();
    } else {
      this.audio.playExplosion(0.6);
    }

    this.onFinish({
      success,
      tier: this.tier,
      score: this.score,
      shards: this.shardsCollected,
      scrapReward: success ? 70 + this.tier * 35 + this.shardsCollected * 25 : Math.max(15, this.shardsCollected * 15),
      starGlassReward: success && this.tier >= 3 ? Math.floor(this.tier / 2) : 0,
      foundrySpeedupSec: success ? 45 + this.tier * 15 : 0,
    });
  }

  private getLayout(w: number, h: number): { pad: number; cell: number; ox: number; oy: number } {
    const size = Math.min(w, h - 54);
    const pad = 16;
    const cell = (size - pad * 2) / this.gridSize;
    return { pad, cell, ox: (w - size) * 0.5 + pad, oy: 44 + pad };
  }

  private draw(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(340, Math.floor(rect.height));
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = '#080d19';
    ctx.fillRect(0, 0, w, h);

    // Top telemetry strip
    ctx.fillStyle = '#111a2e';
    ctx.fillRect(0, 0, w, 40);
    ctx.fillStyle = this.empFreezeTimer > 0 ? '#52ffd8' : '#a8eeff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(
      `TIER ${this.tier}  |  SCORE ${this.score}  |  SHARDS ${this.shardsCollected}/${this.totalShards}  |  EMP [E]: ${this.empCharges}`,
      14,
      17
    );
    ctx.fillStyle = this.traceTimer < 8 ? '#ff4d6d' : '#ffd166';
    ctx.fillText(
      this.pulseLaunched
        ? `TRACE LOCK: ${this.traceTimer.toFixed(1)}s  ·  ${this.statusMsg}`
        : `LAUNCH IN ${this.prepTimer.toFixed(1)}s  ·  ${this.statusMsg}`,
      14,
      34
    );

    const { cell, ox, oy } = this.getLayout(w, h);

    // Draw grid tiles
    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        const t = this.tiles[y][x];
        const tx = ox + x * cell;
        const ty = oy + y * cell;
        const cx = tx + cell * 0.5;
        const cy = ty + cell * 0.5;

        ctx.fillStyle = t.locked ? '#13243b' : t.visited ? '#122638' : '#0f1729';
        ctx.strokeStyle = x === this.cursorX && y === this.cursorY ? '#ffd166' : '#1f3152';
        ctx.lineWidth = x === this.cursorX && y === this.cursorY ? 2.5 : 1;
        ctx.beginPath();
        ctx.roundRect(tx + 3, ty + 3, cell - 6, cell - 6, 8);
        ctx.fill();
        ctx.stroke();

        // Draw conduit pipes
        const ports = getPorts(t);
        ctx.strokeStyle =
          t.shape === 'source'
            ? '#3be8ff'
            : t.shape === 'exit'
              ? '#34f5a4'
              : t.visited
                ? '#3be8ff'
                : '#4f6d9c';
        ctx.lineWidth = Math.max(6, cell * 0.16);
        ctx.lineCap = 'round';
        for (const p of ports) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + DX[p] * cell * 0.45, cy + DY[p] * cell * 0.45);
          ctx.stroke();
        }

        // Hub node
        ctx.fillStyle = t.shape === 'source' ? '#3be8ff' : t.shape === 'exit' ? '#34f5a4' : '#223659';
        ctx.beginPath();
        ctx.arc(cx, cy, cell * (t.locked ? 0.22 : 0.13), 0, Math.PI * 2);
        ctx.fill();

        if (t.shape === 'source') {
          ctx.fillStyle = '#04121f';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('IN', cx, cy + 4);
        } else if (t.shape === 'exit') {
          ctx.fillStyle = '#041f14';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('OUT', cx, cy + 4);
        }

        // Golden Data Shard pickup!
        if (t.hasShard && !t.shardCollected) {
          const pulse = 1 + 0.15 * Math.sin(this.elapsed * 6);
          ctx.fillStyle = '#ffd166';
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.14 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Draw Live Luminous Data Pulse!
    const pxBase = ox + this.pulseTileX * cell + cell * 0.5;
    const pyBase = oy + this.pulseTileY * cell + cell * 0.5;
    let px = pxBase;
    let py = pyBase;
    if (this.pulseLaunched) {
      if (this.pulseProgress < 0.5) {
        const k = 1 - this.pulseProgress * 2;
        px = pxBase + DX[this.pulseEntryDir] * cell * 0.5 * k;
        py = pyBase + DY[this.pulseEntryDir] * cell * 0.5 * k;
      } else {
        const k = (this.pulseProgress - 0.5) * 2;
        px = pxBase + DX[this.pulseExitDir] * cell * 0.5 * k;
        py = pyBase + DY[this.pulseExitDir] * cell * 0.5 * k;
      }
    }

    this.trail.push({ x: px, y: py });
    if (this.trail.length > 26) this.trail.shift();

    if (this.trail.length > 1) {
      ctx.strokeStyle = this.empFreezeTimer > 0 ? '#52ffd8' : '#3be8ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(this.trail[0].x, this.trail[0].y);
      for (let i = 1; i < this.trail.length; i++) ctx.lineTo(this.trail[i].x, this.trail[i].y);
      ctx.stroke();
    }

    const grad = ctx.createRadialGradient(px, py, 2, px, py, 16);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#3be8ff');
    grad.addColorStop(1, 'rgba(59, 232, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
