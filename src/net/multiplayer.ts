import { joinRoom, selfId, type Room } from 'trystero/nostr';
import { GAME_ID } from '../config';

export type NetPlayerSnapshot = {
  peerId: string;
  name: string;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  state: string;
  weaponIndex: 0 | 1;
  weaponId?: string;
  bladeOil?: string;
  chargeRatio?: number;
  reviveProgress?: number;
  team: number;
  isHost?: boolean;
};

export type NetEnemyDelta = {
  id: string;
  kind: string;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  poise: number;
  aiState: string;
  attackType: string;
  telegraphAngle: number;
  telegraphX: number;
  telegraphY: number;
  telegraphRadius: number;
  stateTimer: number;
  phase: 1 | 2;
  kilnShieldActive?: boolean;
  submerged?: boolean;
  beamSweepTimer?: number;
  beamLength?: number;
  isRaider?: boolean;
  isSapper?: boolean;
  isRift?: boolean;
  isPvpBot?: boolean;
  eliteAffix?: 'molten' | 'frost_warded' | 'storm_linked';
  customSprite?: string;
  name?: string;
  pvpWeapon?: string;
  statusMask?: number;
};

export type NetDefenseDelta = {
  id: string;
  kind: string | null;
  hp: number;
  maxHp: number;
  level: number;
  fortified?: boolean;
};

export type NetHazardDelta = {
  id: string;
  x: number;
  y: number;
  radius: number;
  kind: string;
  team: number;
  life: number;
};

export type NetProjectileDelta = {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage?: number;
  element?: string;
  color: string;
  team: number;
  ownerId?: string;
  life?: number;
  reflectable?: boolean;
};

export type NetWorldSyncPacket = {
  enemies: NetEnemyDelta[];
  deadEnemyIds?: string[];
  projectiles?: NetProjectileDelta[];
  activatedProps?: string[];
  removedPropIds?: string[];
  defenses: NetDefenseDelta[];
  hazards: NetHazardDelta[];
  loots?: Array<{ id: string; x: number; y: number; kind: string; amount: number; label: string }>;
  hearthHp: number;
  millPurified: boolean;
  millValvesTurned?: number;
  thornwatchReclaimed: boolean;
  barrowUnlocked: boolean;
  barrowBraziersLit?: number;
  siegeActive: boolean;
  siegeCleared: boolean;
  vesperDefeated: boolean;
  storyCompleted: boolean;
  endingChoice?: 'none' | 'rekindle' | 'cinder_crown';
  hearthLevel?: number;
  farmPlots?: Array<{ id: string; crop: string | null; growth: number; watered: boolean }>;
  riftDepth?: number;
  activeRiftMutators?: string[];
  pendingRiftDraft?: string[] | null;
  pets?: Array<{
    id: string;
    x: number;
    y: number;
    species: string;
    evolved: boolean;
    active: boolean;
    unlocked?: boolean;
    stationedAtBase?: boolean;
    facingX?: number;
  }>;
  bossBarkText?: string;
  valleyWeatherMode?: 'breeze' | 'rain' | 'gust';
  reactionsDiscovered?: string[];
  pvpState?: {
    active: boolean;
    mode?: 'ai_duel' | 'local_pvp' | 'online_pvp' | 'boss_rush';
    modifier?: 'standard' | 'oil_chaos' | 'sekiro_parry';
    round: number;
    countdown: number;
    bossRushStage?: number;
    bossRushTime?: number;
    hostScore: number;
    clientScore: number;
    scores?: number[];
  };
};

export type NetCombatPacket = {
  type:
    | 'enemy_hit'
    | 'pvp_hit'
    | 'player_hit'
    | 'slash'
    | 'interact'
    | 'pvp_start'
    | 'pvp_round_reset'
    | 'pvp_end'
    | 'client_proj'
    | 'client_defense'
    | 'client_siege'
    | 'client_rift'
    | 'resource_grant'
    | 'ping'
    | 'revive'
    | 'parry_stagger'
    | 'client_prop_hit'
    | 'client_hazard'
    | 'client_homestead'
    | 'client_pvp'
    | 'reflect_proj'
    | 'party_buff'
    | 'card_invite'
    | 'card_deck_sync'
    | 'card_move';
  targetId: string;
  damage: number;
  poise: number;
  element: string;
  x: number;
  y: number;
  angle: number;
  vx?: number;
  vy?: number;
  pierce?: number;
  color?: string;
  action?: string;
  reflectable?: boolean;
};

export class WebRTCMultiplayer {
  readonly localPeerId = selfId;
  room: Room | null = null;
  roomCode = '';
  connected = false;
  isHost = false;
  hostPeerId: string | null = null;
  peers = new Map<string, NetPlayerSnapshot>();
  statusText = 'Offline (Local / Couch Co-op ready)';

  private sendStateFn: ((data: NetPlayerSnapshot) => void) | null = null;
  private sendWorldFn: ((data: NetWorldSyncPacket) => void) | null = null;
  private sendCombatFn: ((data: NetCombatPacket) => void) | null = null;
  private onCombatPacket: (peerId: string, pkt: NetCombatPacket) => void;
  private onWorldSync: (pkt: NetWorldSyncPacket) => void;
  private onPeersChanged: () => void;
  private onHostMigrated?: (becameHost: boolean) => void;

  constructor(
    onCombatPacket: (peerId: string, pkt: NetCombatPacket) => void,
    onWorldSync: (pkt: NetWorldSyncPacket) => void,
    onPeersChanged: () => void,
    onHostMigrated?: (becameHost: boolean) => void
  ) {
    this.onCombatPacket = onCombatPacket;
    this.onWorldSync = onWorldSync;
    this.onPeersChanged = onPeersChanged;
    this.onHostMigrated = onHostMigrated;
  }

  connect(rawCode: string, asHost: boolean): void {
    this.disconnect();
    const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16) || generateRoomCode();
    this.roomCode = clean;
    this.isHost = asHost;
    this.hostPeerId = asHost ? this.localPeerId : null;
    try {
      this.room = joinRoom({ appId: `${GAME_ID}:webrtc-v2` }, `${GAME_ID}:room:${clean}`);
      const [sendState, getState] = this.room.makeAction<NetPlayerSnapshot>('state');
      const [sendWorld, getWorld] = this.room.makeAction<NetWorldSyncPacket>('world');
      const [sendCombat, getCombat] = this.room.makeAction<NetCombatPacket>('combat');
      this.sendStateFn = sendState;
      this.sendWorldFn = sendWorld;
      this.sendCombatFn = sendCombat;

      this.room.onPeerJoin((peerId) => {
        this.peers.set(peerId, {
          peerId,
          name: `Warden-${peerId.slice(0, 4)}`,
          x: 64,
          y: 66,
          facingX: 0,
          facingY: 1,
          hp: 120,
          maxHp: 120,
          state: 'idle',
          weaponIndex: 0,
          team: 0,
        });
        this.statusText = `WebRTC ${clean} (${this.isHost ? 'Host' : 'Client'}) · ${this.peers.size + 1} online`;
        this.onPeersChanged();
      });

      this.room.onPeerLeave((peerId) => {
        this.peers.delete(peerId);
        // Deterministic Live Host Migration: if Host disconnects, lexicographically lowest remaining peerId promotes to Host!
        if (!this.isHost && (peerId === this.hostPeerId || this.hostPeerId === null)) {
          const remaining = [this.localPeerId, ...Array.from(this.peers.keys())].sort();
          if (remaining[0] === this.localPeerId) {
            this.isHost = true;
            this.hostPeerId = this.localPeerId;
            this.onHostMigrated?.(true);
          } else {
            this.hostPeerId = remaining[0] ?? null;
          }
        }
        this.statusText = `WebRTC ${clean} (${this.isHost ? 'Host' : 'Client'}) · ${this.peers.size + 1} online`;
        this.onPeersChanged();
      });

      getState((data, peerId) => {
        this.peers.set(peerId, { ...data, peerId });
        // Deterministic Duplicate-Host Resolution: if two friends click Host, lexicographically lowest peerId wins!
        if (data.isHost) {
          if (this.isHost && peerId < this.localPeerId) {
            this.isHost = false;
            this.hostPeerId = peerId;
            this.statusText = `WebRTC ${clean} (Client) · ${this.peers.size + 1} online`;
            this.onHostMigrated?.(false);
            this.onPeersChanged();
          } else if (!this.isHost) {
            this.hostPeerId = peerId;
          }
        }
      });

      getWorld((pkt) => {
        if (!this.isHost) this.onWorldSync(pkt);
      });

      getCombat((pkt, peerId) => {
        this.onCombatPacket(peerId, pkt);
      });

      this.connected = true;
      this.statusText = `WebRTC ${clean} (${asHost ? 'Host' : 'Joined'}) · Share code with friends!`;
      this.onPeersChanged();
    } catch (err) {
      this.statusText = `WebRTC unavailable (${String(err)}) — local couch co-op works offline!`;
      this.connected = false;
      this.onPeersChanged();
    }
  }

  broadcastLocalState(snap: Omit<NetPlayerSnapshot, 'peerId'>): void {
    if (!this.connected || !this.sendStateFn) return;
    try {
      this.sendStateFn({ ...snap, peerId: 'local' });
    } catch {
      // Ignore transient WebRTC errors
    }
  }

  broadcastWorldSync(pkt: NetWorldSyncPacket): void {
    if (!this.connected || !this.isHost || !this.sendWorldFn || this.peers.size === 0) return;
    try {
      this.sendWorldFn(pkt);
    } catch {
      // Ignore
    }
  }

  broadcastCombat(pkt: NetCombatPacket): void {
    if (!this.connected || !this.sendCombatFn || this.peers.size === 0) return;
    try {
      this.sendCombatFn(pkt);
    } catch {
      // Ignore
    }
  }

  disconnect(): void {
    if (this.room) {
      try {
        this.room.leave();
      } catch {
        // Ignore
      }
      this.room = null;
    }
    this.peers.clear();
    this.connected = false;
    this.roomCode = '';
    this.statusText = 'Offline (Local / Couch Co-op ready)';
    this.onPeersChanged();
  }
}

export function generateRoomCode(): string {
  const words = ['HEARTH', 'CINDER', 'BIRCH', 'VALE', 'KILN', 'EMBER'];
  const w = words[Math.floor(Math.random() * words.length)];
  const n = Math.floor(100 + Math.random() * 900);
  return `${w}-${n}`;
}
