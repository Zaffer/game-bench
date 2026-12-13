// Multiplayer System (Shared-Origin Safe: all channels & appIds prefixed with "ashen-crown:")
// WebRTC via Trystero (serverless P2P) + BroadcastChannel (same-device tab sync) + Local Couch Co-op

import { audio } from '../core/audio.js';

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

    // Shared-origin safe BroadcastChannel strictly prefixed with "ashen-crown:"
    try {
      this.bc = new BroadcastChannel(`ashen-crown:room:${clean}`);
      this.bc.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || msg.from === this.peerName) return;
        if (msg.type === 'state') this._onPeerState(msg.payload, msg.from);
        if (msg.type === 'action') this._onPeerAction(msg.payload, msg.from);
      };
    } catch {
      // ignore unsupported
    }

    // Attempt serverless WebRTC via Trystero (strictly prefixed appId "ashen-crown:trystero-v1")
    try {
      const mod = await import('https://esm.sh/trystero@0.21.0/nostr');
      const room = mod.joinRoom({ appId: 'ashen-crown:trystero-v1' }, `ashen-crown:${clean}`);
      this.trysteroRoom = room;

      const [sendState, getState] = room.makeAction('state');
      const [sendAction, getAction] = room.makeAction('act');
      this.sendState = sendState;
      this.sendAction = sendAction;

      getState((payload, peerId) => this._onPeerState(payload, peerId));
      getAction((payload, peerId) => this._onPeerAction(payload, peerId));

      room.onPeerJoin(() => {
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
      this.mode = 'local_channel';
      this.statusText = `Room ${clean} Ready (Local Tab Sync — Trystero WebRTC activates online)`;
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
