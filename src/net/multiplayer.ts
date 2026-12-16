import { joinRoom, type Room } from 'trystero/nostr';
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
  team: number;
};

export type NetActionPacket = {
  type: 'attack' | 'dash' | 'parry' | 'skill' | 'chat';
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  text?: string;
};

export class WebRTCMultiplayer {
  room: Room | null = null;
  roomCode = '';
  connected = false;
  isHost = false;
  peers = new Map<string, NetPlayerSnapshot>();
  statusText = 'Offline (Local / Couch Co-op ready)';
  private sendStateFn: ((data: NetPlayerSnapshot) => void) | null = null;
  private sendActionFn: ((data: NetActionPacket) => void) | null = null;
  private onRemoteAction: (peerId: string, pkt: NetActionPacket) => void;
  private onPeersChanged: () => void;

  constructor(
    onRemoteAction: (peerId: string, pkt: NetActionPacket) => void,
    onPeersChanged: () => void
  ) {
    this.onRemoteAction = onRemoteAction;
    this.onPeersChanged = onPeersChanged;
  }

  connect(rawCode: string, asHost: boolean): void {
    this.disconnect();
    const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16) || generateRoomCode();
    this.roomCode = clean;
    this.isHost = asHost;
    try {
      // Strictly prefixed appId & roomId with "kindlefell:" for shared-origin safety!
      this.room = joinRoom({ appId: `${GAME_ID}:webrtc-v1` }, `${GAME_ID}:room:${clean}`);
      const [sendState, getState] = this.room.makeAction<NetPlayerSnapshot>('state');
      const [sendAction, getAction] = this.room.makeAction<NetActionPacket>('action');
      this.sendStateFn = sendState;
      this.sendActionFn = sendAction;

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
        this.statusText = `WebRTC Room ${clean} · ${this.peers.size + 1} connected`;
        this.onPeersChanged();
      });

      this.room.onPeerLeave((peerId) => {
        this.peers.delete(peerId);
        this.statusText = `WebRTC Room ${clean} · ${this.peers.size + 1} connected`;
        this.onPeersChanged();
      });

      getState((data, peerId) => {
        this.peers.set(peerId, { ...data, peerId });
      });

      getAction((pkt, peerId) => {
        this.onRemoteAction(peerId, pkt);
      });

      this.connected = true;
      this.statusText = `WebRTC Room ${clean} (${asHost ? 'Host' : 'Joined'}) · Share code with friends!`;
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
      // Ignore transient WebRTC send errors
    }
  }

  broadcastAction(pkt: NetActionPacket): void {
    if (!this.connected || !this.sendActionFn) return;
    try {
      this.sendActionFn(pkt);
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
