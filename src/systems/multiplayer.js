// Multiplayer System: WebRTC via Trystero (serverless P2P) + BroadcastChannel (same-device tab sync) + Local Couch Co-op + P2P Save Sync

import { audio } from '../core/audio.js';
import { exportSaveCode, parseSaveCode } from '../core/save.js';

export class MultiplayerManager {
  constructor(game) {
    this.game = game;
    this.roomId = '';
    this.mode = 'offline'; // 'offline' | 'connecting' | 'trystero' | 'local_channel'
    this.trysteroRoom = null;
    this.bc = null;
    this.sendState = null;
    this.sendAction = null;
    this.peerName = `Seeker-${Math.floor(100 + Math.random() * 899)}`;
    this.lastBroadcast = 0;
    this.pvpMode = false;
    this.statusText = 'Not connected';
  }

  async joinRoom(roomCode, pvpMode = false) {
    this.leaveRoom();
    const clean = (roomCode || 'VALE').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'VALE';
    this.roomId = clean;
    this.pvpMode = !!pvpMode;
    this.mode = 'connecting';
    this.statusText = `Connecting to Room ${clean}...`;

    // Always open BroadcastChannel for instant local multi-tab testing / LAN fallback
    try {
      this.bc = new BroadcastChannel(`ashen_crown_room_${clean}`);
      this.bc.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || msg.from === this.peerName) return;
        if (msg.type === 'state') this._onPeerState(msg.payload, msg.from);
        if (msg.type === 'action') this._onPeerAction(msg.payload, msg.from);
      };
    } catch {
      // ignore unsupported
    }

    // Attempt serverless WebRTC via Trystero (Nostr/Torrent signaling relays)
    try {
      const mod = await import('https://esm.sh/trystero@0.21.0/nostr');
      const room = mod.joinRoom({ appId: 'ashen-crown-shattered-vale-v1' }, clean);
      this.trysteroRoom = room;

      const [sendState, getState] = room.makeAction('state');
      const [sendAction, getAction] = room.makeAction('act');
      this.sendState = sendState;
      this.sendAction = sendAction;

      getState((payload, peerId) => this._onPeerState(payload, peerId));
      getAction((payload, peerId) => this._onPeerAction(payload, peerId));

      room.onPeerJoin((peerId) => {
        this.game.showToast(`Multiplayer: Peer joined Room ${clean}!`);
        audio.play('quest');
      });
      room.onPeerLeave((peerId) => {
        this.game.remotePeers.delete(peerId);
        this.game.showToast('A multiplayer peer disconnected.');
      });

      this.mode = 'trystero';
      this.statusText = `WebRTC (Trystero) Room ${clean} Active (${this.pvpMode ? 'PvP Duel' : 'Co-op'})`;
      this.game.showToast(this.statusText);
    } catch {
      // Offline / sandboxed environment gracefully uses BroadcastChannel
      this.mode = 'local_channel';
      this.statusText = `Room ${clean} Ready (Local Tab/Offline P2P — Trystero activates automatically online)`;
      this.game.showToast(`Joined Room ${clean} (Local Sync mode)`);
    }
    return this.statusText;
  }

  leaveRoom() {
    if (this.trysteroRoom) {
      try { this.trysteroRoom.leave(); } catch { /* ignore */ }
      this.trysteroRoom = null;
    }
    if (this.bc) {
      try { this.bc.close(); } catch { /* ignore */ }
      this.bc = null;
    }
    this.sendState = null;
    this.sendAction = null;
    this.game.remotePeers.clear();
    this.mode = 'offline';
    this.roomId = '';
    this.statusText = 'Not connected';
  }

  broadcastAction(payload) {
    if (this.sendAction) {
      try { this.sendAction(payload); } catch { /* ignore */ }
    }
    if (this.bc) {
      try { this.bc.postMessage({ type: 'action', from: this.peerName, payload }); } catch { /* ignore */ }
    }
  }

  sendSaveToRoom() {
    if (this.mode === 'offline') {
      this.game.showToast('Join a Room first to sync your save to another device!');
      return false;
    }
    const code = exportSaveCode(this.game);
    this.broadcastAction({ kind: 'save_sync', code, sender: this.peerName });
    this.game.showToast(`Sent save snapshot to Room ${this.roomId}!`);
    return true;
  }

  update(now) {
    if (this.mode === 'offline') return;
    if (now - this.lastBroadcast < 90) return;
    this.lastBroadcast = now;

    const p = this.game.player;
    const payload = {
      name: this.peerName,
      worldId: this.game.activeWorld.id,
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      hp: Math.round(p.hp),
      level: p.level,
      pvp: this.pvpMode,
    };
    if (this.sendState) {
      try { this.sendState(payload); } catch { /* ignore */ }
    }
    if (this.bc) {
      try { this.bc.postMessage({ type: 'state', from: this.peerName, payload }); } catch { /* ignore */ }
    }
  }

  _onPeerState(payload, peerId) {
    if (!payload) return;
    this.game.remotePeers.set(peerId, {
      id: peerId,
      name: payload.name || 'Ally',
      worldId: payload.worldId || 'overworld',
      x: payload.x || 16,
      y: payload.y || 38,
      hp: payload.hp || 100,
      level: payload.level || 1,
      pvp: !!payload.pvp,
      lastSeen: performance.now(),
    });
  }

  _onPeerAction(payload, peerId) {
    if (!payload) return;
    if (payload.kind === 'emote') {
      const rp = this.game.remotePeers.get(peerId);
      if (rp) this.game.addFloatText(rp.x, rp.y, payload.text, '#80e5ff', true);
    } else if (payload.kind === 'pvp_hit' && this.pvpMode) {
      this.game.damagePlayerDirect(payload.dmg || 14);
    } else if (payload.kind === 'save_sync' && payload.code) {
      try {
        const parsed = parseSaveCode(payload.code);
        this.game.pendingIncomingSave = { from: payload.sender || 'Peer', data: parsed };
        this.game.showToast(`Received Save Sync from ${payload.sender || 'Peer'}! Open Save Transfer to apply.`);
      } catch { /* ignore */ }
    }
  }

  toggleCouchCoop() {
    const p2 = this.game.player2;
    if (p2.active) {
      p2.active = false;
      this.game.showToast('Player 2 (Couch Co-op) left the party.');
    } else {
      const s = this.game.getPlayerStats();
      p2.active = true;
      p2.dead = false;
      p2.x = this.game.player.x + 1.5;
      p2.y = this.game.player.y + 0.5;
      p2.stats = { ...s };
      p2.hp = s.maxHp;
      p2.mp = s.maxMp;
      p2.stamina = 100;
      audio.play('quest');
      this.game.showToast('Player 2 Joined! (Gamepad 2 or Numpad 8456 + 0/7/9)');
    }
    return p2.active;
  }
}
