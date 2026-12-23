import { joinRoom, selfId as trysteroSelfId, type ActionSender, type DataPayload, type Room } from 'trystero/torrent';
import { NET_CONFIG } from '../constants';
import type { ComputedShipStats, DamageElement, EnemyArchetype } from '../types';

export type NetMode = 'coop' | 'pvp';

export interface NetPeerInfo {
  peerId: string;
  callsign: string;
  chassisTier: 1 | 2 | 3;
  powerRating: number;
  stats?: ComputedShipStats;
  ready: boolean;
  lastSeen: number;
  rttMs?: number;
}

export interface NetShipSnapshot {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hull: number;
  maxHull: number;
  shield: number;
  maxShield: number;
  heat: number;
  alive: boolean;
  boosting: boolean;
  firePrimary: boolean;
  fireSecondary: boolean;
  parry: boolean;
}

export interface NetWorldSync {
  t: number;
  hostPeerId: string;
  missionId: string;
  mode: NetMode;
  waveIndex: number;
  waveLabel: string;
  matchState: 'playing' | 'victory' | 'gameover';
  winnerTeam?: 'ally' | 'rival';
  winnerPeerId?: string;
  matchWinner?: string;
  solarFlare: { active: number; x: number; y: number };
  players: Array<{
    peerId: string;
    hull: number;
    shield: number;
    alive: boolean;
    reviveProgress: number;
  }>;
  enemies: Array<{
    id: number;
    type: EnemyArchetype;
    x: number;
    y: number;
    angle: number;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    primed: 'none' | 'arc' | 'thermal';
    telegraphTimer: number;
    telegraphAngle: number;
    phase: number;
    beamActive: boolean;
    beamAngle: number;
    beamWindup: number;
  }>;
  pylons: Array<{
    id: number;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    label: string;
    orbitBossId?: number;
  }>;
  projectiles: Array<{
    id: number;
    team: 'ally' | 'enemy' | 'rival';
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    damage: number;
    color: number;
    scale: number;
    element: DamageElement;
    parryable: boolean;
    isMortar?: boolean;
    targetX?: number;
    targetY?: number;
    blastRadius?: number;
    life: number;
    maxLife: number;
  }>;
  gravWells: Array<{ x: number; y: number; radius: number; life: number; ownerTeam: 'ally' | 'enemy' | 'rival' }>;
  pickups: Array<{ id: number; x: number; y: number; kind: 'scrap' | 'repair' | 'starglass'; value: number }>;
}

export class WebRTCNetManager {
  private room: Room | null = null;
  public roomCode = '';
  public isConnected = false;
  public isHost = false;
  public mode: NetMode = 'coop';
  public selfCallsign = 'Cinder-01';
  public selfPeerId: string = trysteroSelfId;
  public hostPeerId = '';
  public peers = new Map<string, NetPeerInfo>();
  public remoteSnapshots = new Map<string, NetShipSnapshot>();
  public latestWorldSync: NetWorldSync | null = null;
  public statusText = 'Offline (Local)';
  public rttMs: number | null = null;

  private sendHello: ActionSender<DataPayload> | null = null;
  private sendShip: ActionSender<DataPayload> | null = null;
  private sendStart: ActionSender<DataPayload> | null = null;
  private sendWorld: ActionSender<DataPayload> | null = null;
  private sendEvent: ActionSender<DataPayload> | null = null;
  private sendPing: ActionSender<DataPayload> | null = null;
  private pingTimer: number | null = null;

  public onPeersChanged: (() => void) | null = null;
  public onMatchStart: ((missionId: string, mode: NetMode) => void) | null = null;
  public onWorldSync: ((sync: NetWorldSync) => void) | null = null;
  public onNetEvent: ((peerId: string, ev: { type: string; payload?: unknown }) => void) | null = null;
  public onPeerDisconnected: ((peerId: string, callsign: string) => void) | null = null;

  private lastShipSend = 0;
  private lastWorldSend = 0;

  public generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = 'CW-';
    for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  public join(
    code: string,
    mode: NetMode,
    callsign: string,
    stats: ComputedShipStats,
    asHost: boolean
  ): void {
    this.leave();
    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || this.generateRoomCode();
    this.roomCode = cleanCode;
    this.mode = mode;
    this.isHost = asHost;
    this.selfCallsign = callsign.trim() || 'Cinder-01';
    this.selfPeerId = trysteroSelfId;
    this.hostPeerId = asHost ? this.selfPeerId : '';

    try {
      const fullRoomId = `${NET_CONFIG.roomPrefix}${cleanCode}`;
      this.room = joinRoom({ appId: NET_CONFIG.appId }, fullRoomId);
      this.isConnected = true;
      this.statusText = `WebRTC Room ${cleanCode} (${asHost ? 'HOST' : 'CLIENT'} · ${mode.toUpperCase()})`;

      const [sendHello, getHello] = this.room.makeAction('hello');
      const [sendShip, getShip] = this.room.makeAction('ship');
      const [sendStart, getStart] = this.room.makeAction('start');
      const [sendWorld, getWorld] = this.room.makeAction('world');
      const [sendEvent, getEvent] = this.room.makeAction('ev');
      const [sendPing, getPing] = this.room.makeAction('ping');

      this.sendHello = sendHello;
      this.sendShip = sendShip;
      this.sendStart = sendStart;
      this.sendWorld = sendWorld;
      this.sendEvent = sendEvent;
      this.sendPing = sendPing;

      const announceSelf = (targetPeer?: string) => {
        this.sendHello?.(
          {
            callsign: this.selfCallsign,
            chassisTier: stats.chassisTier,
            powerRating: stats.powerRating,
            stats: stats as unknown as DataPayload,
            isHost: this.isHost,
            ready: true,
          } as unknown as DataPayload,
          targetPeer
        );
      };

      this.room.onPeerJoin((peerId) => {
        this.peers.set(peerId, {
          peerId,
          callsign: `Pilot-${peerId.slice(0, 4)}`,
          chassisTier: 1,
          powerRating: 150,
          ready: true,
          lastSeen: Date.now(),
        });
        announceSelf(peerId);
        this.onPeersChanged?.();
      });

      this.room.onPeerLeave((peerId) => {
        const lost = this.peers.get(peerId);
        this.peers.delete(peerId);
        this.remoteSnapshots.delete(peerId);
        if (this.peers.size === 0) this.rttMs = null;
        if (lost) this.onPeerDisconnected?.(peerId, lost.callsign);
        this.onPeersChanged?.();
      });

      getHello((raw, peerId) => {
        const data = raw as unknown as Partial<NetPeerInfo & { isHost?: boolean }>;
        if (data.isHost) this.hostPeerId = peerId;
        this.peers.set(peerId, {
          peerId,
          callsign: data.callsign ?? `Pilot-${peerId.slice(0, 4)}`,
          chassisTier: (data.chassisTier as 1 | 2 | 3) ?? 1,
          powerRating: data.powerRating ?? 180,
          stats: data.stats,
          ready: true,
          lastSeen: Date.now(),
        });
        this.onPeersChanged?.();
      });

      getShip((raw, peerId) => {
        const snap = raw as unknown as NetShipSnapshot;
        snap.id = peerId;
        this.remoteSnapshots.set(peerId, snap);
      });

      getStart((raw, peerId) => {
        const data = raw as unknown as { missionId: string; mode: NetMode };
        if (data?.missionId) {
          this.hostPeerId = peerId;
          this.mode = data.mode ?? 'coop';
          this.onMatchStart?.(data.missionId, this.mode);
        }
      });

      getWorld((raw) => {
        const sync = raw as unknown as NetWorldSync;
        if (sync && Array.isArray(sync.enemies)) {
          if (sync.hostPeerId) this.hostPeerId = sync.hostPeerId;
          this.latestWorldSync = sync;
          this.onWorldSync?.(sync);
        }
      });

      getEvent((raw, peerId) => {
        const ev = raw as unknown as { type: string; payload?: unknown };
        if (ev?.type) this.onNetEvent?.(peerId, ev);
      });

      getPing((raw, peerId) => {
        const p = raw as unknown as { kind: 'req' | 'res'; ts: number };
        if (!p) return;
        if (p.kind === 'req') {
          this.sendPing?.({ kind: 'res', ts: p.ts } as unknown as DataPayload, peerId);
        } else if (p.kind === 'res') {
          const rtt = Math.max(1, Math.round(performance.now() - p.ts));
          this.rttMs = rtt;
          const info = this.peers.get(peerId);
          if (info) {
            info.rttMs = rtt;
            info.lastSeen = Date.now();
          }
          this.onPeersChanged?.();
        }
      });

      this.pingTimer = window.setInterval(() => {
        if (!this.isConnected || this.peers.size === 0 || !this.sendPing) return;
        this.sendPing({ kind: 'req', ts: performance.now() } as unknown as DataPayload);
      }, 2000);

      announceSelf();
      this.onPeersChanged?.();
    } catch (err) {
      console.warn('[Cinderwake] WebRTC room init fallback:', err);
      this.statusText = 'WebRTC unavailable offline (Local Co-op & Arena Bot ready)';
      this.isConnected = false;
    }
  }

  public broadcastShipSnapshot(snap: NetShipSnapshot): void {
    if (!this.isConnected || !this.sendShip || this.peers.size === 0) return;
    const now = performance.now();
    if (now - this.lastShipSend < 33) return; // 30 Hz
    this.lastShipSend = now;
    this.sendShip(snap as unknown as DataPayload);
  }

  public broadcastWorldSync(sync: NetWorldSync, force = false): void {
    if (!this.isConnected || !this.isHost || !this.sendWorld || this.peers.size === 0) return;
    const now = performance.now();
    if (!force && now - this.lastWorldSend < 50) return; // 20 Hz host authority
    this.lastWorldSend = now;
    this.sendWorld(sync as unknown as DataPayload);
  }

  public broadcastMatchStart(missionId: string, mode: NetMode): void {
    if (!this.isConnected || !this.sendStart) return;
    this.mode = mode;
    this.sendStart({ missionId, mode } as unknown as DataPayload);
  }

  public broadcastEvent(type: string, payload?: unknown, targetPeer?: string): void {
    if (!this.isConnected || !this.sendEvent || this.peers.size === 0) return;
    this.sendEvent({ type, payload } as unknown as DataPayload, targetPeer);
  }

  public leave(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.room) {
      try {
        this.room.leave();
      } catch {
        // ignore
      }
      this.room = null;
    }
    this.isConnected = false;
    this.roomCode = '';
    this.hostPeerId = '';
    this.latestWorldSync = null;
    this.rttMs = null;
    this.peers.clear();
    this.remoteSnapshots.clear();
    this.statusText = 'Offline (Local)';
    this.onPeersChanged?.();
  }
}
