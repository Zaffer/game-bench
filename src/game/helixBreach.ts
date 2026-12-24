import { AudioEngine } from '../engine/audio';

type Dir = 0 | 1 | 2 | 3; // 0=Up, 1=Right, 2=Down, 3=Left
type PipeShape = 'straight' | 'corner' | 'tee' | 'cross' | 'source' | 'exit';

interface CircuitTile {
  x: number;
  y: number;
  shape: PipeShape;
  rot: number;
  visualAngle: number;
  locked: boolean;
  hasShard: boolean;
  shardCollected: boolean;
  hasIceNode: boolean;
  icePhaseOffset: number;
  iceGraceUntil: number;
  wasWarn: boolean;
  visited: boolean;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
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
  failReason?: string;
}

export class HelixBreachGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: AudioEngine;
  private onFinish: (res: HelixResult) => void;
  public onStateChange?: () => void;

  public active = false;
  public previewOnly = true;
  public tier = 1;
  public gridSize = 6;
  public tiles: CircuitTile[][] = [];
  public cursorX = 1;
  public cursorY = 1;

  public pulseLaunched = false;
  private prepTimer = 8.0;
  private pulseTileX = 0;
  private pulseTileY = 0;
  private pulseEntryDir: Dir = 3;
  private pulseExitDir: Dir = 1;
  private pulseProgress = 0;
  private pulseSpeed = 0.72;
  public boostActive = false;

  public integrity = 2;
  public maxIntegrity = 2;
  public empFreezeTimer = 0;
  public empCharges = 2;
  public score = 0;
  public shardsCollected = 0;
  public totalShards = 0;
  private traceTimer = 40;
  private elapsed = 0;
  private shakeTimer = 0;
  private trail: Array<{ x: number; y: number }> = [];
  private sparks: SparkParticle[] = [];
  private rafId: number | null = null;
  private lastTs = 0;
  private statusMsg = 'CLICK START OR ANY CONDUIT TO BEGIN';
  private orinRapportBonus = 1;

  constructor(canvas: HTMLCanvasElement, audio: AudioEngine, onFinish: (res: HelixResult) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.audio = audio;
    this.onFinish = onFinish;
    this.bindInput();
  }

  private bindInput(): void {
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.active && !this.previewOnly) return;
      const rect = this.canvas.getBoundingClientRect();
      const { ox, oy, cell } = this.getLayout(rect.width, rect.height);
      const gx = Math.floor((e.clientX - rect.left - ox) / cell);
      const gy = Math.floor((e.clientY - rect.top - oy) / cell);
      if (gx >= 0 && gy >= 0 && gx < this.gridSize && gy < this.gridSize) {
        this.cursorX = gx;
        this.cursorY = gy;
      }
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active && !this.previewOnly) return;
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const { ox, oy, cell } = this.getLayout(rect.width, rect.height);
      const gx = Math.floor((px - ox) / cell);
      const gy = Math.floor((py - oy) / cell);
      if (gx >= 0 && gy >= 0 && gx < this.gridSize && gy < this.gridSize) {
        this.cursorX = gx;
        this.cursorY = gy;
        if (this.previewOnly) this.start(this.tier, this.orinRapportBonus);
        this.rotateTile(gx, gy, e.button === 2 ? -1 : 1);
      }
    });
  }

  public handleKeyOrNav(action: 'up' | 'down' | 'left' | 'right' | 'rotate' | 'emp' | 'launch'): void {
    if (!this.active && !this.previewOnly) return;
    if (action === 'up') this.cursorY = (this.cursorY + this.gridSize - 1) % this.gridSize;
    else if (action === 'down') this.cursorY = (this.cursorY + 1) % this.gridSize;
    else if (action === 'left') this.cursorX = (this.cursorX + this.gridSize - 1) % this.gridSize;
    else if (action === 'right') this.cursorX = (this.cursorX + 1) % this.gridSize;
    else if (action === 'rotate') {
      if (this.previewOnly) this.start(this.tier, this.orinRapportBonus);
      this.rotateTile(this.cursorX, this.cursorY, 1);
    } else if (action === 'emp') this.triggerEmpFreeze();
    else if (action === 'launch') {
      if (this.previewOnly) this.start(this.tier, this.orinRapportBonus);
      else this.launchOrBoost();
    }
  }

  public preparePreview(tier: number, orinRapport = 1): void {
    this.stop();
    this.tier = Math.max(1, tier);
    this.orinRapportBonus = orinRapport;
    this.gridSize = this.tier >= 5 ? 7 : 6;
    this.previewOnly = true;
    this.active = false;
    this.pulseLaunched = false;
    this.prepTimer = Math.max(5.5, 9.5 - this.tier * 0.35);
    this.traceTimer = Math.max(28, 44 - this.tier * 1.1);
    this.empCharges = 2 + (orinRapport >= 3 ? 1 : 0) + (this.tier >= 4 ? 1 : 0);
    this.integrity = 2;
    this.maxIntegrity = 2;
    this.score = 0;
    this.shardsCollected = 0;
    this.trail = [];
    this.sparks = [];
    this.shakeTimer = 0;
    this.statusMsg = 'CLICK START OR ANY CONDUIT (RMB = CCW)';
    this.generateSolvableBoard();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  public start(tier: number, orinRapport = 1): void {
    if (!this.previewOnly || this.tier !== tier) {
      this.preparePreview(tier, orinRapport);
    }
    this.previewOnly = false;
    this.active = true;
    this.pulseSpeed = 0.58 + Math.min(0.58, this.tier * 0.05);
    this.boostActive = false;
    this.empFreezeTimer = 0;
    this.statusMsg = 'ROUTE IN → OUT · [E] EMP ICE · [F] LAUNCH';
    this.onStateChange?.();
  }

  public stop(): void {
    this.active = false;
    this.previewOnly = false;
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
      this.statusMsg = 'SIGNAL LIVE — KEEP ROUTING AHEAD!';
    } else {
      this.boostActive = !this.boostActive;
      this.audio.playUiClick(this.boostActive ? 1020 : 540);
    }
    this.onStateChange?.();
  }

  public triggerEmpFreeze(): void {
    if (!this.active || this.empCharges <= 0) {
      this.audio.playUiError();
      return;
    }
    this.empCharges--;
    this.empFreezeTimer = 4.5;
    this.audio.playParry();
    this.statusMsg = 'EMP FREEZE (4.5s) — ICE & PULSE PAUSED!';
    this.onStateChange?.();
  }

  private spawnSparks(gx: number, gy: number, color: string, count = 10): void {
    const rect = this.canvas.getBoundingClientRect();
    const { ox, oy, cell } = this.getLayout(rect.width, rect.height);
    const cx = ox + (gx + 0.5) * cell;
    const cy = oy + (gy + 0.5) * cell;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 35 + Math.random() * 85;
      this.sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        color,
      });
    }
  }

  public rotateTile(gx: number, gy: number, delta: 1 | -1 = 1): void {
    const t = this.tiles[gy]?.[gx];
    if (!t) return;
    if (t.locked) {
      this.audio.playUiError();
      return;
    }
    if (this.pulseLaunched && gx === this.pulseTileX && gy === this.pulseTileY) {
      this.audio.playUiError();
      return;
    }
    t.rot = (t.rot + delta + 4) % 4;
    this.audio.playUiClick(620 + t.rot * 60);
    this.spawnSparks(gx, gy, '#3be8ff', 6);
  }

  private isIceActive(tile: CircuitTile): boolean {
    if (!tile.hasIceNode || this.empFreezeTimer > 0 || this.elapsed < tile.iceGraceUntil) return false;
    const cycle = (this.elapsed + tile.icePhaseOffset) % 4.4;
    return cycle >= 3.2;
  }

  private isIceWarning(tile: CircuitTile): boolean {
    if (!tile.hasIceNode || this.empFreezeTimer > 0 || this.elapsed < tile.iceGraceUntil) return false;
    const cycle = (this.elapsed + tile.icePhaseOffset) % 4.4;
    return cycle >= 2.3 && cycle < 3.2;
  }

  private generateSolvableBoard(): void {
    const n = this.gridSize;
    this.tiles = [];
    for (let y = 0; y < n; y++) {
      const row: CircuitTile[] = [];
      for (let x = 0; x < n; x++) {
        const rot = Math.floor(Math.random() * 4);
        row.push({
          x,
          y,
          shape: Math.random() < 0.45 ? 'corner' : Math.random() < 0.72 ? 'straight' : 'tee',
          rot,
          visualAngle: (rot * Math.PI) / 2,
          locked: false,
          hasShard: false,
          shardCollected: false,
          hasIceNode: false,
          icePhaseOffset: Math.random() * 4.4,
          iceGraceUntil: 0,
          wasWarn: false,
          visited: false,
        });
      }
      this.tiles.push(row);
    }

    const startY = Math.floor(Math.random() * (n - 2)) + 1;
    const endY = Math.floor(Math.random() * (n - 2)) + 1;
    const path: Array<{ x: number; y: number }> = [{ x: 0, y: startY }, { x: 1, y: startY }];
    let cx = 1;
    let cy = startY;

    while (cx < n - 2) {
      const targetRow = cx === n - 3 ? endY : Math.floor(Math.random() * n);
      while (cy !== targetRow) {
        cy += cy < targetRow ? 1 : -1;
        path.push({ x: cx, y: cy });
      }
      cx++;
      path.push({ x: cx, y: cy });
    }
    while (cy !== endY) {
      cy += cy < endY ? 1 : -1;
      path.push({ x: cx, y: cy });
    }
    path.push({ x: n - 1, y: endY });

    for (let i = 0; i < path.length; i++) {
      const cur = path[i];
      const tile = this.tiles[cur.y][cur.x];
      if (i === 0) {
        tile.shape = 'source';
        tile.rot = 0;
        tile.locked = true;
      } else if (i === path.length - 1) {
        tile.shape = 'exit';
        tile.rot = 0;
        tile.locked = true;
      } else {
        const prev = path[i - 1];
        const next = path[i + 1];
        const d1 = this.dirBetween(cur.x, cur.y, prev.x, prev.y);
        const d2 = this.dirBetween(cur.x, cur.y, next.x, next.y);
        tile.shape = (d1 + 2) % 4 === d2 ? (Math.random() < 0.25 ? 'tee' : 'straight') : Math.random() < 0.25 ? 'tee' : 'corner';
        const solvedRot = this.rotForPorts(tile.shape, d1, d2);
        if (i === 1) {
          tile.rot = solvedRot;
        } else if (this.tier >= 6 && i === Math.floor(path.length * 0.5)) {
          // Tier 6+ Firewall Relay Lock: pre-aligned locked hub you MUST route through!
          tile.rot = solvedRot;
          tile.locked = true;
        } else if (tile.shape === 'straight') {
          // Straight pipes MUST rotate ±90° (+1 or +3), never +180° (which leaves them already solved!)
          tile.rot = (solvedRot + (Math.random() < 0.5 ? 1 : 3)) % 4;
        } else {
          tile.rot = (solvedRot + 1 + Math.floor(Math.random() * 3)) % 4;
        }
      }
      tile.visualAngle = (tile.rot * Math.PI) / 2;
    }

    this.totalShards = Math.min(4, 2 + Math.floor(this.tier / 2));
    let placed = 0;
    for (let i = 2; i < path.length - 1 && placed < this.totalShards; i += 2) {
      this.tiles[path[i].y][path[i].x].hasShard = true;
      placed++;
    }
    this.totalShards = placed;

    if (this.tier >= 2) {
      const iceCount = Math.min(5, 1 + Math.floor(this.tier * 0.7));
      let added = 0;
      for (let i = 3; i < path.length - 2 && added < iceCount; i += 2) {
        const node = this.tiles[path[i].y][path[i].x];
        if (!node.locked) {
          node.hasIceNode = true;
          node.icePhaseOffset = added * 1.45;
          added++;
        }
      }
    }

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

  // BFS lookahead from a candidate exit direction so tee/cross junctions ALWAYS prefer a live route to OUT (or shard)!
  private chooseSmartExit(nx: number, ny: number, neededEntry: Dir, exits: Dir[]): Dir {
    const valid = exits.filter((dir) => {
      const tx = nx + DX[dir];
      const ty = ny + DY[dir];
      const neighbor = this.tiles[ty]?.[tx];
      return neighbor && getPorts(neighbor).includes(OPP[dir]);
    });
    if (valid.length === 0) return exits[0] ?? OPP[neededEntry];
    if (valid.length === 1) return valid[0];

    let bestDir = valid[0];
    let bestScore = -Infinity;

    for (const dir of valid) {
      const sx = nx + DX[dir];
      const sy = ny + DY[dir];
      const seen = new Set<string>([`${nx},${ny}`, `${sx},${sy}`]);
      const queue: Array<[number, number, number]> = [[sx, sy, 1]];
      let reachesExit = false;
      let exitSteps = 99;
      let reachesShard = false;
      let reachableCount = 0;

      while (queue.length > 0) {
        const [qx, qy, dist] = queue.shift()!;
        const qt = this.tiles[qy]?.[qx];
        if (!qt) continue;
        reachableCount++;
        if (qt.shape === 'exit') {
          reachesExit = true;
          exitSteps = Math.min(exitSteps, dist);
        }
        if (qt.hasShard && !qt.shardCollected) reachesShard = true;
        for (const pDir of getPorts(qt)) {
          const cx = qx + DX[pDir];
          const cy = qy + DY[pDir];
          const key = `${cx},${cy}`;
          if (seen.has(key)) continue;
          const ct = this.tiles[cy]?.[cx];
          if (ct && getPorts(ct).includes(OPP[pDir])) {
            seen.add(key);
            queue.push([cx, cy, dist + 1]);
          }
        }
      }

      const branchScore =
        (reachesExit ? 1000 - exitSteps * 5 : 0) +
        (reachesShard ? 140 : 0) +
        reachableCount * 12 +
        (dir === 1 ? 4 : 0);
      if (branchScore > bestScore) {
        bestScore = branchScore;
        bestDir = dir;
      }
    }

    return bestDir;
  }

  private loop = (ts: number): void => {
    if (!this.active && !this.previewOnly) return;
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    this.update(dt);
    this.draw();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.elapsed += dt;
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.92;
      s.vy *= 0.92;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }

    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        const t = this.tiles[y][x];
        const target = (t.rot * Math.PI) / 2;
        let diff = target - t.visualAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        t.visualAngle += diff * Math.min(1, dt * 18);

        if (this.active && t.hasIceNode) {
          const warnNow = this.isIceWarning(t);
          if (warnNow && !t.wasWarn && Math.hypot(x - this.pulseTileX, y - this.pulseTileY) <= 2.5) {
            this.audio.playIceTick(true);
          }
          t.wasWarn = warnNow;
        }
      }
    }

    if (!this.active) return;

    if (this.empFreezeTimer > 0) {
      this.empFreezeTimer = Math.max(0, this.empFreezeTimer - dt);
      return;
    }

    this.traceTimer -= dt;
    if (this.traceTimer <= 0) {
      this.finish(false, 'TRACE LOCK EXPIRED');
      return;
    }

    if (!this.pulseLaunched) {
      this.prepTimer -= dt;
      if (this.prepTimer <= 0) {
        this.pulseLaunched = true;
        this.audio.playUiClick(820);
        this.statusMsg = 'SIGNAL LIVE — ROUTE INTO OUT CORE!';
      }
      return;
    }

    const spd = this.pulseSpeed * (this.boostActive ? 2.4 : 1.0);
    this.pulseProgress += spd * dt;

    const curTile = this.tiles[this.pulseTileY][this.pulseTileX];
    // 2-pip Signal Integrity absorbs first ICE burn with dramatic stun & grace!
    if (this.isIceActive(curTile)) {
      this.integrity--;
      this.shakeTimer = 0.38;
      this.spawnSparks(this.pulseTileX, this.pulseTileY, '#ff2c55', 18);
      if (this.integrity <= 0) {
        this.finish(false, 'SIGNAL INTEGRITY LOST TO CONCORD ICE');
        return;
      } else {
        curTile.iceGraceUntil = this.elapsed + 1.6;
        this.audio.playShieldBreak();
        this.statusMsg = `ICE HIT! INTEGRITY ${this.integrity}/${this.maxIntegrity} — USE EMP [E]!`;
      }
    }

    if (curTile.hasShard && !curTile.shardCollected && this.pulseProgress >= 0.45) {
      curTile.shardCollected = true;
      this.shardsCollected++;
      this.score += 220 * this.tier;
      this.audio.playPickup();
      this.spawnSparks(this.pulseTileX, this.pulseTileY, '#ffd166', 16);
      this.statusMsg = `SHARD CAPTURED (${this.shardsCollected}/${this.totalShards})!`;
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
        this.finish(false, 'SIGNAL HIT BOUNDARY');
        return;
      }

      const nextTile = this.tiles[ny][nx];
      const neededEntry = OPP[this.pulseExitDir];
      const ports = getPorts(nextTile);
      if (!ports.includes(neededEntry)) {
        this.finish(false, 'OPEN CIRCUIT DEAD-END');
        return;
      }

      this.pulseTileX = nx;
      this.pulseTileY = ny;
      this.pulseEntryDir = neededEntry;
      this.score += 65;

      if (nextTile.shape === 'exit') {
        this.pulseExitDir = 1;
      } else {
        const exits = ports.filter((p) => p !== neededEntry);
        this.pulseExitDir = this.chooseSmartExit(nx, ny, neededEntry, exits);
      }
      this.audio.playUiClick(740 + this.shardsCollected * 70);
    }
  }

  private finish(success: boolean, failReason?: string): void {
    this.active = false;
    this.previewOnly = false;
    this.stop();
    if (success) {
      this.score += 400 * this.tier + Math.round(this.traceTimer * 25) + this.integrity * 100;
      this.audio.playClaimFanfare();
    } else {
      this.audio.playExplosion(0.6);
    }

    const orinMult = this.orinRapportBonus >= 3 ? 1.25 : 1.0;
    this.onFinish({
      success,
      tier: this.tier,
      score: this.score,
      shards: this.shardsCollected,
      scrapReward: Math.round((success ? 75 + this.tier * 38 + this.shardsCollected * 25 : Math.max(15, this.shardsCollected * 15)) * orinMult),
      starGlassReward: success && this.tier >= 3 ? Math.floor(this.tier / 2) : 0,
      foundrySpeedupSec: success ? Math.round((45 + this.tier * 15) * orinMult) : 0,
      failReason,
    });
  }

  public getObserveSnapshot() {
    return {
      active: this.active,
      previewOnly: this.previewOnly,
      tier: this.tier,
      gridSize: this.gridSize,
      cursorX: this.cursorX,
      cursorY: this.cursorY,
      pulseTileX: this.pulseTileX,
      pulseTileY: this.pulseTileY,
      integrity: this.integrity,
      empCharges: this.empCharges,
      traceTimer: Math.round(this.traceTimer * 10) / 10,
      score: this.score,
    };
  }

  private getLayout(w: number, h: number): { pad: number; cell: number; ox: number; oy: number } {
    const headerH = w < 480 ? 52 : 44;
    const size = Math.min(w, h - headerH - 8);
    const pad = 12;
    const cell = (size - pad * 2) / this.gridSize;
    return { pad, cell, ox: (w - size) * 0.5 + pad, oy: headerH + pad };
  }

  private computeConnectedFrom(startX: number, startY: number): Set<string> {
    const out = new Set<string>();
    const queue: Array<[number, number]> = [[startX, startY]];
    out.add(`${startX},${startY}`);
    while (queue.length > 0) {
      const [x, y] = queue.shift()!;
      const t = this.tiles[y]?.[x];
      if (!t) continue;
      for (const dir of getPorts(t)) {
        const nx = x + DX[dir];
        const ny = y + DY[dir];
        const key = `${nx},${ny}`;
        if (out.has(key)) continue;
        const nt = this.tiles[ny]?.[nx];
        if (!nt) continue;
        if (getPorts(nt).includes(OPP[dir])) {
          out.add(key);
          queue.push([nx, ny]);
        }
      }
    }
    return out;
  }

  private draw(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(280, Math.floor(rect.width));
    const h = Math.max(340, Math.floor(rect.height));
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Subtle PCB trace background
    ctx.fillStyle = '#060b16';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(42, 74, 120, 0.14)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 28) {
      ctx.beginPath();
      ctx.moveTo(gx, 44);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 44; gy < h; gy += 28) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // Compact responsive header bar (never clips on mobile!)
    const compact = w < 480;
    const headerH = compact ? 50 : 42;
    ctx.fillStyle = '#0f192d';
    ctx.fillRect(0, 0, w, headerH);
    ctx.strokeStyle = 'rgba(59, 232, 255, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, headerH);
    ctx.lineTo(w, headerH);
    ctx.stroke();

    const pips = '◆'.repeat(this.integrity) + '◇'.repeat(Math.max(0, this.maxIntegrity - this.integrity));
    ctx.fillStyle = this.empFreezeTimer > 0 ? '#52ffd8' : '#a8eeff';
    ctx.font = compact ? 'bold 10px monospace' : 'bold 12px monospace';
    ctx.fillText(
      compact
        ? `T${this.tier} · SCR ${this.score} · SHRD ${this.shardsCollected}/${this.totalShards} · HP ${pips} · EMP ${this.empCharges}`
        : `TIER ${this.tier}  |  SCORE ${this.score}  |  SHARDS ${this.shardsCollected}/${this.totalShards}  |  INTEGRITY ${pips}  |  EMP [E]: ${this.empCharges}`,
      12,
      compact ? 17 : 17
    );
    ctx.fillStyle = this.traceTimer < 8 ? '#ff4d6d' : this.boostActive ? '#52ffd8' : '#ffd166';
    const subLine = this.previewOnly
      ? `READY · CLICK START OR ANY CONDUIT (RMB = CCW)`
      : this.pulseLaunched
        ? `${this.boostActive ? 'BOOST ×2.4 · ' : ''}TRACE ${this.traceTimer.toFixed(1)}s · ${this.statusMsg}`
        : `LAUNCH ${this.prepTimer.toFixed(1)}s · ${this.statusMsg}`;
    ctx.fillText(subLine.slice(0, compact ? 48 : 86), 12, compact ? 37 : 34);

    if (this.shakeTimer > 0) {
      const m = this.shakeTimer * 14;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    const { cell, ox, oy } = this.getLayout(w, h);
    const liveConnected = this.computeConnectedFrom(this.pulseTileX, this.pulseTileY);

    // Reverse connectivity from OUT node (illuminates tiles wired to exit in emerald!)
    let exitX = this.gridSize - 1;
    let exitY = 0;
    for (let y = 0; y < this.gridSize; y++) {
      if (this.tiles[y][this.gridSize - 1]?.shape === 'exit') {
        exitY = y;
        break;
      }
    }
    const exitConnected = this.computeConnectedFrom(exitX, exitY);
    const fullCircuitSolved = liveConnected.has(`${exitX},${exitY}`);

    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        const t = this.tiles[y][x];
        const key = `${x},${y}`;
        const isLive = liveConnected.has(key);
        const isExitWired = exitConnected.has(key);
        const iceHot = this.isIceActive(t);
        const iceWarn = this.isIceWarning(t);
        const tx = ox + x * cell;
        const ty = oy + y * cell;
        const cx = tx + cell * 0.5;
        const cy = ty + cell * 0.5;

        ctx.fillStyle = iceHot
          ? 'rgba(255, 44, 85, 0.34)'
          : iceWarn
            ? 'rgba(255, 140, 43, 0.24)'
            : fullCircuitSolved && isLive
              ? '#0e2d2e'
              : t.locked
                ? '#13243b'
                : t.visited
                  ? '#11293d'
                  : isLive
                    ? '#112440'
                    : isExitWired
                      ? '#0e2426'
                      : '#0b1322';
        ctx.strokeStyle =
          x === this.cursorX && y === this.cursorY
            ? '#ffd166'
            : iceHot
              ? '#ff2c55'
              : fullCircuitSolved && isLive
                ? '#34f5a4'
                : isLive
                  ? 'rgba(59,232,255,0.55)'
                  : isExitWired
                    ? 'rgba(52,245,164,0.38)'
                    : '#1f3152';
        ctx.lineWidth = x === this.cursorX && y === this.cursorY ? 2.5 : iceHot ? 2 : 1;
        ctx.beginPath();
        ctx.roundRect(tx + 3, ty + 3, cell - 6, cell - 6, 8);
        ctx.fill();
        ctx.stroke();

        // Smooth-eased rotating conduit with subtle outer glow + inner bright core
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t.visualAngle);
        const pipeCol = iceHot
          ? '#ff4d6d'
          : fullCircuitSolved && isLive
            ? '#34f5a4'
            : t.shape === 'source'
              ? '#3be8ff'
              : t.shape === 'exit'
                ? '#34f5a4'
                : t.visited
                  ? '#52ffd8'
                  : isLive
                    ? '#3be8ff'
                    : isExitWired
                      ? '#2ac98c'
                      : '#4f6ea1';

        ctx.strokeStyle = pipeCol;
        ctx.lineWidth = Math.max(6, cell * 0.17);
        ctx.lineCap = 'round';
        for (const baseDir of BASE_PORTS[t.shape]) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(DX[baseDir] * cell * 0.44, DY[baseDir] * cell * 0.44);
          ctx.stroke();
        }

        // Animated marching light packet ticks along live powered conduits!
        if (isLive && !iceHot) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.lineWidth = Math.max(2, cell * 0.05);
          ctx.setLineDash([4, 8]);
          ctx.lineDashOffset = -this.elapsed * 32;
          for (const baseDir of BASE_PORTS[t.shape]) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(DX[baseDir] * cell * 0.44, DY[baseDir] * cell * 0.44);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        }
        ctx.restore();

        // Center solder node
        ctx.fillStyle = iceHot ? '#ff2c55' : t.shape === 'source' ? '#3be8ff' : t.shape === 'exit' ? '#34f5a4' : isLive ? '#295782' : '#1f3152';
        ctx.beginPath();
        ctx.arc(cx, cy, cell * (t.locked ? 0.17 : 0.11), 0, Math.PI * 2);
        ctx.fill();

        if (t.shape === 'source' || t.shape === 'exit') {
          if (t.shape === 'exit') {
            const outPulse = 0.25 + 0.15 * Math.sin(this.elapsed * 5.2);
            ctx.fillStyle = `rgba(52, 245, 164, ${outPulse})`;
            ctx.beginPath();
            ctx.arc(cx, cy, cell * 0.34, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = t.shape === 'source' ? '#3be8ff' : '#34f5a4';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(t.shape === 'source' ? 'IN' : 'OUT', cx, ty + 14);
        } else if (t.locked) {
          ctx.fillStyle = '#ffd166';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('LOCK', cx, ty + 14);
        }

        if (t.hasIceNode) {
          ctx.fillStyle = iceHot ? '#ff9fb0' : iceWarn ? '#ffd166' : 'rgba(255,90,110,0.62)';
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(iceHot ? 'ICE!' : iceWarn ? 'WARN' : 'ICE', cx, ty + cell - 7);
        }

        if (t.hasShard && !t.shardCollected) {
          const pulse = 1 + 0.16 * Math.sin(this.elapsed * 6);
          ctx.fillStyle = '#ffd166';
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.14 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Live luminous Data Pulse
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

    if (this.pulseLaunched) {
      this.trail.push({ x: px, y: py });
      if (this.trail.length > 26) this.trail.shift();
    }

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

    // Spark burst particles
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}
