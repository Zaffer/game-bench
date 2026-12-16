import { WORLD_SIZE } from '../config';
import type { DefenseNode, TileKind, WorldProp } from '../entities/types';
import { isTileWalkable } from './worldGen';

export interface Waypoint {
  x: number;
  y: number;
}

const DIRS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.414],
  [-1, 1, 1.414],
  [1, -1, 1.414],
  [-1, -1, 1.414],
];

// Reusable typed buffers so A* allocates almost zero garbage at 60Hz
const gScore = new Float32Array(WORLD_SIZE * WORLD_SIZE);
const fScore = new Float32Array(WORLD_SIZE * WORLD_SIZE);
const cameFrom = new Int32Array(WORLD_SIZE * WORLD_SIZE);
const closedStamp = new Uint32Array(WORLD_SIZE * WORLD_SIZE);
const openStamp = new Uint32Array(WORLD_SIZE * WORLD_SIZE);
let searchStamp = 1;

/**
 * Builds a fast 128x128 walkability mask:
 * 0 = open, 1 = blocked by tile/prop, 2 = blocked by active Spike Barricade
 */
export function buildNavGrid(tiles: TileKind[], props: WorldProp[], defenseNodes?: DefenseNode[]): Uint8Array {
  const grid = new Uint8Array(WORLD_SIZE * WORLD_SIZE);
  for (let y = 0; y < WORLD_SIZE; y++) {
    for (let x = 0; x < WORLD_SIZE; x++) {
      if (!isTileWalkable(tiles[y * WORLD_SIZE + x])) {
        grid[y * WORLD_SIZE + x] = 1;
      }
    }
  }
  for (const pr of props) {
    if (!pr.solid) continue;
    // Account for entity collision radius (0.34) + integer-coord tile-center diagonal (0.71) so A* NEVER walks into small solid props!
    const rad = Math.max(0.76, pr.radius + 0.42);
    const minX = Math.max(0, Math.floor(pr.x - rad));
    const maxX = Math.min(WORLD_SIZE - 1, Math.floor(pr.x + rad));
    const minY = Math.max(0, Math.floor(pr.y - rad));
    const maxY = Math.min(WORLD_SIZE - 1, Math.floor(pr.y + rad));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (Math.hypot(x + 0.5 - pr.x, y + 0.5 - pr.y) <= rad) {
          grid[y * WORLD_SIZE + x] = 1;
        }
      }
    }
  }
  if (defenseNodes) {
    for (const n of defenseNodes) {
      if (n.kind === 'barricade' && n.hp > 0) {
        const gx = Math.floor(n.x);
        const gy = Math.floor(n.y);
        if (gx >= 0 && gy >= 0 && gx < WORLD_SIZE && gy < WORLD_SIZE && grid[gy * WORLD_SIZE + gx] === 0) {
          grid[gy * WORLD_SIZE + gx] = 2;
        }
      }
    }
  }
  return grid;
}

/**
 * Fast bounded 8-directional grid A* pathfinder.
 * Returns simplified world-center waypoints from (sx, sy) to (tx, ty).
 */
export function findGridPath(
  navGrid: Uint8Array,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  options?: { ignoreBarricades?: boolean; maxNodes?: number }
): Waypoint[] {
  const startX = Math.max(1, Math.min(WORLD_SIZE - 2, Math.floor(sx)));
  const startY = Math.max(1, Math.min(WORLD_SIZE - 2, Math.floor(sy)));
  const goalX = Math.max(1, Math.min(WORLD_SIZE - 2, Math.floor(tx)));
  const goalY = Math.max(1, Math.min(WORLD_SIZE - 2, Math.floor(ty)));

  if (startX === goalX && startY === goalY) return [{ x: tx, y: ty }];

  const ignoreBarricades = options?.ignoreBarricades ?? true;
  const maxNodes = options?.maxNodes ?? 480;
  const startIdx = startY * WORLD_SIZE + startX;
  const goalIdx = goalY * WORLD_SIZE + goalX;

  searchStamp++;
  if (searchStamp >= 0x7ffffff0) {
    closedStamp.fill(0);
    openStamp.fill(0);
    searchStamp = 1;
  }
  const stamp = searchStamp;

  const isPassable = (gx: number, gy: number): boolean => {
    if (gx < 1 || gy < 1 || gx >= WORLD_SIZE - 1 || gy >= WORLD_SIZE - 1) return false;
    const idx = gy * WORLD_SIZE + gx;
    if (idx === startIdx || idx === goalIdx) return true;
    const v = navGrid[idx];
    return v === 0 || (ignoreBarricades && v === 2);
  };

  const heuristic = (ax: number, ay: number): number => {
    const dx = Math.abs(ax - goalX);
    const dy = Math.abs(ay - goalY);
    return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
  };

  // Binary min-heap of node indices
  const heap: number[] = [startIdx];
  gScore[startIdx] = 0;
  fScore[startIdx] = heuristic(startX, startY);
  cameFrom[startIdx] = -1;
  openStamp[startIdx] = stamp;

  const heapPush = (idx: number) => {
    heap.push(idx);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (fScore[heap[p]] <= fScore[heap[i]]) break;
      const tmp = heap[p];
      heap[p] = heap[i];
      heap[i] = tmp;
      i = p;
    }
  };
  const heapPop = (): number => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let sm = i;
        if (l < heap.length && fScore[heap[l]] < fScore[heap[sm]]) sm = l;
        if (r < heap.length && fScore[heap[r]] < fScore[heap[sm]]) sm = r;
        if (sm === i) break;
        const tmp = heap[i];
        heap[i] = heap[sm];
        heap[sm] = tmp;
        i = sm;
      }
    }
    return top;
  };

  let bestNode = startIdx;
  let bestH = heuristic(startX, startY);
  let expanded = 0;

  while (heap.length > 0 && expanded < maxNodes) {
    const cur = heapPop();
    if (closedStamp[cur] === stamp) continue;
    closedStamp[cur] = stamp;
    expanded++;

    if (cur === goalIdx) {
      bestNode = cur;
      break;
    }

    const cx = cur % WORLD_SIZE;
    const cy = (cur / WORLD_SIZE) | 0;
    const hCur = heuristic(cx, cy);
    if (hCur < bestH) {
      bestH = hCur;
      bestNode = cur;
    }

    for (let d = 0; d < 8; d++) {
      const [dx, dy, cost] = DIRS[d];
      const nx = cx + dx;
      const ny = cy + dy;
      if (!isPassable(nx, ny)) continue;
      // Prevent diagonal corner-clipping through solid obstacles
      if (dx !== 0 && dy !== 0) {
        if (!isPassable(cx + dx, cy) || !isPassable(cx, cy + dy)) continue;
      }
      const nIdx = ny * WORLD_SIZE + nx;
      if (closedStamp[nIdx] === stamp) continue;
      const tentativeG = gScore[cur] + cost;
      if (openStamp[nIdx] !== stamp || tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = cur;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + heuristic(nx, ny);
        openStamp[nIdx] = stamp;
        heapPush(nIdx);
      }
    }
  }

  // Reconstruct path from bestNode
  const raw: Waypoint[] = [];
  let cur = bestNode;
  while (cur !== -1 && cur !== startIdx) {
    const gx = cur % WORLD_SIZE;
    const gy = (cur / WORLD_SIZE) | 0;
    raw.push({ x: gx + 0.5, y: gy + 0.5 });
    cur = cameFrom[cur];
  }
  raw.reverse();
  if (raw.length > 0 && bestNode === goalIdx) {
    raw[raw.length - 1] = { x: tx, y: ty };
  }
  return raw;
}
