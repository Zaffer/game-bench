// Online play: trystero (WebRTC, nostr signalling) or BroadcastChannel (same-browser tabs).
// Model: every peer is authoritative over its own hero. In co-op the host owns the monsters;
// guests render them from snapshots and send damage they deal. In duels both sides send hits.
import { G } from './state.js';
import { ID, uid, R, esc, rng, TAU } from './util.js';
import { ui, $, el } from './ui.js';
import { Player } from './player.js';
import { Entity, addEntity } from './entity.js';
import { hooks, hit } from './combat.js';
import { camera } from './gfx.js';
import { telegraph, dmgText, wordText } from './fx.js';
import { sfx, playMusic } from './audio.js';
import { game } from './game.js';
import { CALLINGS } from './skills.js';
import { Level } from './level.js';
import { T } from './terrain.js';
import { prebake } from './render.js';
import { input } from './input.js';

const APP = ID + ':v1';
let sendRaw = null, bc = null, room = null;

export const net = {
  active: false, room: null, code: '', peers: {}, selfId: uid(), mode: null, host: false, guest: false, status: 'offline',
  async connect(code, transport) {
    this.leave();
    this.code = code.toUpperCase();
    this.status = 'connecting';
    const handle = (msg, from) => this.onMsg(msg, from);
    if (transport === 'local') {
      bc = new BroadcastChannel(ID + ':net:' + this.code);
      bc.onmessage = (e) => { const m = e.data; if (m.from === this.selfId || (m.to && m.to !== this.selfId)) return; handle(m, m.from); };
      sendRaw = (m, to) => bc.postMessage(Object.assign({ from: this.selfId, to }, m));
      this.status = 'connected';
    } else {
      try {
        const mod = await import('../lib/trystero.min.js');
        room = mod.joinRoom({ appId: APP, identity: 'none' }, ID + ':' + this.code);
        const act = room.makeAction('m');
        act.onMessage((data, ctx) => handle(data, ctx.peerId));
        sendRaw = (m, to) => act.send(m, to ? { target: to } : undefined).catch(() => {});
        room.onPeerJoin(({ peerId }) => { this.hello(peerId); });
        room.onPeerLeave(({ peerId }) => this.peerLeft(peerId));
        this.status = 'connected';
      } catch (e) { console.warn(e); this.status = 'failed'; ui.toast('Could not reach the matchmaking relays.'); return false; }
    }
    this.active = true; this.room = true; G.net = this;
    this.hello();
    this.helloT = setInterval(() => { this.hello(); this.prune(); }, 2500);
    return true;
  },
  leave() {
    if (this.mode === 'coop' && this.guest) this.endGuest();
    if (this.mode === 'duel') this.endDuel(true);
    clearInterval(this.helloT);
    if (bc) { bc.close(); bc = null; }
    if (room) { room.leave().catch(() => {}); room = null; }
    sendRaw = null; this.active = false; this.room = null; this.peers = {}; this.mode = null; this.host = this.guest = false; this.status = 'offline';
    if (G.net === this) G.net = null;
    for (const e of G.entities) if (e.netPuppet) e.remove = true;
    G.players = G.players.filter((p) => !p.netPuppet);
  },
  send(type, data = {}, to) { if (sendRaw) sendRaw({ t: type, d: data }, to); },
  me() { const h = G.save.hero; return { name: h.name, calling: h.calling, level: h.level, ts: Date.now() }; },
  hello(to) { this.send('hello', this.me(), to); },
  prune() { const now = Date.now(); for (const k in this.peers) if (now - this.peers[k].seen > 9000) this.peerLeft(k); this.refreshLobby(); },
  peerLeft(id) {
    const p = this.peers[id]; if (!p) return;
    delete this.peers[id];
    ui.toast(`${esc(p.name)} left.`);
    if (p.player) { p.player.remove = true; G.players = G.players.filter((x) => x !== p.player); }
    if (this.mode === 'duel' && this.duelPeer === id) this.endDuel(true);
    if (this.mode === 'coop' && this.guest && this.hostId === id) this.endGuest();
    this.refreshLobby();
  },
  onMsg(m, from) {
    const d = m.d;
    let peer = this.peers[from];
    if (m.t === 'hello') {
      const isNew = !peer;
      peer = this.peers[from] = Object.assign(peer || {}, d, { id: from, seen: Date.now() });
      if (isNew) { ui.toast(`${esc(d.name)} (Lv ${d.level} ${CALLINGS[d.calling]?.name || ''}) is here.`); this.hello(from); }
      this.refreshLobby();
      return;
    }
    if (!peer) { peer = this.peers[from] = { id: from, name: '?', seen: Date.now() }; }
    peer.seen = Date.now();
    const h = this.handlers[m.t];
    if (h) h.call(this, d, from, peer);
  },
  handlers: {
    // ----- invitations -----
    invite(d, from, peer) {
      const what = { coop: 'join their world (co-op)', duel: 'duel you (PvP)', cards: 'play Lantern Lanes', pets: 'battle pets' }[d.kind];
      ui.dialog([{ who: peer.name, text: `${peer.name} wants to ${what}.` }], { options: [{ t: 'Accept', fn: () => this.accept(d, from) }, { t: 'Decline', fn: () => this.send('decline', {}, from) }] });
      sfx('quest');
    },
    decline(d, from, peer) { ui.toast(`${esc(peer.name)} declined.`); },
    accept(d, from, peer) { this.begin(d.kind, from, d, true); },
    // ----- duel / co-op player state -----
    st(d, from, peer) {
      const p = peer.player;
      if (!p) return;
      p.net = d.s; p.netIn = d.i;
      if (d.i) { const q = p.inQ ||= {}; for (const k in d.i.e) if (d.i.e[k]) q[k] = true; p.netAim = d.i; }
    },
    hurt(d, from) {
      // someone dealt damage to my hero
      const me = G.players.find((p) => p.local && !p.netPuppet);
      if (!me || me.dead) return;
      const src = this.peers[from]?.player || null;
      hit(me, Object.assign({}, d, { src: src || undefined, net: true }));
    },
    // ----- co-op (host -> guest) -----
    snap(d) { if (this.guest) this.applySnap(d); },
    tele(d) { if (this.guest) telegraph(d.s, d.d, d.c); },
    level(d) { if (this.guest) this.guestLevel(d); },
    kill(d) {
      if (!this.guest) return;
      const me = G.players[0];
      game.giveXp(me.hero, d.xp, me);
      game.dropLoot({ x: d.x, y: d.y, lvl: d.lvl, rank: d.rank, boss: d.boss, mobId: d.id, def: null });
      if (d.boss) { G.save.shards += 20; ui.toast('Boss defeated! Your share of loot has dropped.'); }
    },
    boss(d) { if (this.guest) this.bossInfo = d; },
    // ----- co-op (guest -> host) -----
    dmg(d, from, peer) {
      if (!this.host) return;
      const t = G.entities.find((e) => e.id === d.id && !e.dead);
      if (!t) return;
      hit(t, Object.assign({}, d.h, { src: peer.player || G.players[0], net: true }));
    },
    // ----- duel -----
    duelStart(d, from) { this.startDuel(from, d.seed, false); },
    duelRound(d) { this.duelRoundEnd(d.winner === this.selfId); },
    // ----- turn based -----
    cards(d, from) { if (this.cardRemote) { if (d.plays) { if (this.cardRemote.onPlays) this.cardRemote.onPlays(d.plays); else this.cardRemote.queued = d.plays; } if (d.forfeit) ui.toast('Opponent conceded.'); } },
    pets(d) { if (this.petRemote) { if (d.act && this.petRemote.onAct) this.petRemote.onAct(d.act); if (d.forfeit && this.petRemote.onForfeit) this.petRemote.onForfeit(); } },
  },
  invite(kind, to) { this.send('invite', { kind, name: G.save.hero.name }, to); ui.toast('Invitation sent.'); },
  accept(d, from) { this.send('accept', { kind: d.kind }, from); this.begin(d.kind, from, d, false); },
  begin(kind, peerId, d, iAmInviter) {
    const peer = this.peers[peerId];
    ui.closeAll();
    if (kind === 'coop') { if (iAmInviter) this.startHost(peerId); else this.startGuest(peerId); }
    else if (kind === 'duel') { if (iAmInviter) { const seed = (Math.random() * 1e9) | 0; this.send('duelStart', { seed }, peerId); this.startDuel(peerId, seed, true); } }
    else if (kind === 'cards') { this.startCards(peerId, iAmInviter); }
    else if (kind === 'pets') { this.startPets(peerId, iAmInviter); }
  },
  challenge(kind) {
    const ids = Object.keys(this.peers);
    if (!ids.length) { ui.toast('No one else is in the room.'); return; }
    this.invite(kind, ids[0]);
  },

  // ---------------- remote hero puppets ----------------
  makePuppet(peerId, hero, opts = {}) {
    const peer = this.peers[peerId];
    const ctrl = { devices: [], read: (p) => this.remoteIntent(p) };
    const p = new Player(hero, 1, ctrl, { local: false, remote: true, alt: true });
    p.netPuppet = true; p.netGhost = true; p.peerId = peerId; p.name = hero.name;
    p.x = opts.x ?? G.players[0].x + 1; p.y = opts.y ?? G.players[0].y;
    peer.player = p;
    G.players.push(p); addEntity(p);
    return p;
  },
  remoteIntent(p) {
    const a = p.netAim || {};
    const q = p.inQ || {};
    p.inQ = {};
    const it = { mx: a.mx || 0, my: a.my || 0, ax: a.ax || 0, ay: a.ay || 0, aimSet: !!(a.ax || a.ay), mouseAim: true, attack: !!a.at, attackP: !!q.at, skill: [!!q.s0, !!q.s1, !!q.s2, !!q.s3], skillHeld: [!!a.h0, !!a.h1, !!a.h2, !!a.h3], dodge: !!q.dg, interact: false, flare: !!q.fl, flask: !!q.fk };
    // positional correction toward authoritative state
    if (p.net) {
      const dx = p.net.x - p.x, dy = p.net.y - p.y, d = Math.hypot(dx, dy);
      if (d > 3) { p.x = p.net.x; p.y = p.net.y; } else if (d > 0.05) { p.x += dx * 0.25; p.y += dy * 0.25; }
      p.hp = p.net.hp; p.maxHp = p.net.mhp; p.iframes = Math.max(p.iframes, p.net.ifr || 0);
      if (p.net.dead && !p.dead) { p.dead = true; p.pose = 'dead'; } else if (!p.net.dead && p.dead) { p.dead = false; p.toFree(); }
    }
    return it;
  },
  tick(dt) {
    this.stT = (this.stT || 0) - dt;
    const me = G.players.find((p) => p.local && !p.netPuppet);
    if (!me) return;
    // collect my input edges between sends
    const it = me.intent;
    const e = this.edges ||= {};
    if (it) { if (it.attackP) e.at = 1; it.skill.forEach((v, i) => { if (v) e['s' + i] = 1; }); if (it.dodge) e.dg = 1; if (it.flare) e.fl = 1; if (it.flask) e.fk = 1; }
    if (this.stT > 0) return;
    this.stT = 1 / 20;
    const needState = this.mode === 'duel' || this.mode === 'coop';
    if (needState && it) {
      const s = { x: +me.x.toFixed(2), y: +me.y.toFixed(2), hp: Math.round(me.hp), mhp: me.maxHp, dead: me.dead ? 1 : 0, ifr: me.iframes > 0 ? +me.iframes.toFixed(2) : 0, lvk: G.level.netKey || G.level.kind };
      const i = { mx: +it.mx.toFixed(2), my: +it.my.toFixed(2), ax: +me.aimx.toFixed(2), ay: +me.aimy.toFixed(2), at: it.attack ? 1 : 0, h0: it.skillHeld[0] ? 1 : 0, h1: it.skillHeld[1] ? 1 : 0, h2: it.skillHeld[2] ? 1 : 0, h3: it.skillHeld[3] ? 1 : 0, e: this.edges };
      this.edges = {};
      this.send('st', { s, i });
    }
    if (this.host && this.mode === 'coop') this.sendSnap();
  },

  // ---------------- co-op ----------------
  startHost(peerId) {
    const peer = this.peers[peerId];
    this.mode = 'coop'; this.host = true; this.guest = false; this.coopPeer = peerId;
    const hero = { name: peer.name, calling: peer.calling || 'ranger', level: peer.level || 1, talents: {}, gear: {}, bag: [], skills: await_skills(peer.calling), flask: { max: 3, charges: 3 } };
    const p = this.makePuppet(peerId, hero);
    p.netGhost = true; p.netTargetable = true; p.hittable = true; p.team = 0;
    G.partyScale = 1 + 0.6 * (G.players.length - 1);
    ui.toast(`${esc(peer.name)} joined your world!`);
    this.sendLevel();
  },
  sendLevel() {
    const L = G.level;
    if (L.kind === 'overworld') this.send('level', { k: 'ow', x: G.players[0].x, y: G.players[0].y });
    else if (L.netGen) this.send('level', Object.assign({ k: 'rift' }, L.netGen, { x: G.players[0].x, y: G.players[0].y, name: G.rift ? G.rift.name : '' }));
  },
  startGuest(hostId) {
    this.mode = 'coop'; this.guest = true; this.host = false; this.hostId = hostId;
    G.netGuest = true;
    // clear my own monsters; they come from the host now
    for (const e of G.entities) if (e.type === 'mob') e.remove = true;
    const peer = this.peers[hostId];
    const hero = { name: peer.name, calling: peer.calling || 'vanguard', level: peer.level || 1, talents: {}, gear: {}, bag: [], skills: await_skills(peer.calling), flask: { max: 3, charges: 3 } };
    const hp = this.makePuppet(hostId, hero); hp.hittable = false;
    this.puppets = new Map();
    ui.toast(`Joined ${esc(peer.name)}’s world. Monsters and loot are shared — each of you gets your own drops.`);
  },
  endGuest() {
    G.netGuest = false; this.guest = false; this.mode = null;
    for (const e of G.entities) if (e.netPuppet || e.netMob) e.remove = true;
    G.players = G.players.filter((p) => !p.netPuppet);
    if (G.level.kind !== 'overworld') { G.level = G.overworld; game.populateOverworld(); const p = G.players[0]; G.entities.push(p); }
    ui.toast('Left co-op.');
  },
  sendSnap() {
    const mobs = [], projs = [];
    const p0 = G.players[0];
    for (const e of G.entities) {
      if (e.dead && !(e.deathT < 1.5)) continue;
      if (Math.abs(e.x - p0.x) > 30 || Math.abs(e.y - p0.y) > 30) continue;
      if (e.type === 'mob' || e.isPet) mobs.push([e.id, e.kind, +e.x.toFixed(2), +e.y.toFixed(2), Math.round(e.z || 0), +e.facing.toFixed(2), e.pose, e.poseFrame, Math.round(e.hp), e.maxHp, (e.elite ? 1 : 0) | (e.boss ? 2 : 0) | (e.dead ? 4 : 0) | (e.isPet ? 8 : 0) | (e.st.shroud && !e.st.revealed ? 16 : 0) | (e.hidden ? 32 : 0), e.r]);
      else if (e.type === 'proj') projs.push([e.id, e.look, +e.x.toFixed(2), +e.y.toFixed(2), Math.round(e.z), +e.ang.toFixed(2), e.col, e.size]);
    }
    const b = G.bossFight;
    this.send('snap', { m: mobs, p: projs, dt: +G.dayTime.toFixed(3), b: b ? [b.name, b.subtitle, Math.round(b.hp), b.maxHp, Math.round(b.poise), b.maxPoise, b.staggerT > 0 ? 1 : 0] : null });
  },
  applySnap(d) {
    const seen = new Set();
    for (const m of d.m) {
      seen.add(m[0]);
      let e = this.puppets.get(m[0]);
      if (!e) { e = addEntity(new NetMob(m)); this.puppets.set(m[0], e); }
      e.sync(m);
    }
    for (const p of d.p) {
      seen.add(p[0]);
      let e = this.puppets.get(p[0]);
      if (!e) { e = addEntity(new NetProj(p)); this.puppets.set(p[0], e); }
      e.sync(p);
    }
    for (const [id, e] of this.puppets) if (!seen.has(id)) { e.remove = true; this.puppets.delete(id); }
    G.dayTime = d.dt;
    if (d.b) { const [name, subtitle, hp, maxHp, poise, maxPoise, stag] = d.b; G.bossFight = { name, subtitle, hp, maxHp, poise, maxPoise, staggerT: stag, st: {}, dead: false }; } else if (G.bossFight && G.bossFight.st && !G.bossFight.def) G.bossFight = null;
  },
  guestLevel(d) {
    const me = G.players[0];
    for (const e of this.puppets?.values() || []) e.remove = true;
    this.puppets = new Map();
    if (d.k === 'ow') {
      if (G.level !== G.overworld) { const keep = G.entities.filter((e) => e.isPlayer || e.isPet); G.entities = []; G.level = G.overworld; game.populateOverworld(); for (const k of keep) G.entities.push(k); for (const e of G.entities) if (e.type === 'mob') e.remove = true; }
    } else {
      import('./rift.js').then((r) => {
        const L = r.genRoomNet(d);
        const keep = G.entities.filter((e) => e.isPlayer || e.isPet);
        G.entities = []; G.groundFx = []; G.airFx = []; G.level = L;
        for (const k of keep) G.entities.push(k);
        me.x = d.x + 0.8; me.y = d.y + 0.5; camera.x = me.x; camera.y = me.y; prebake(L, me.x, me.y, 2);
        G.riftName = d.name;
      });
      return;
    }
    if (Math.hypot(me.x - d.x, me.y - d.y) > 20) { me.x = d.x + 0.8; me.y = d.y + 0.5; camera.x = me.x; camera.y = me.y; prebake(G.level, me.x, me.y, 2); }
  },

  // ---------------- duel ----------------
  startDuel(peerId, seed, inviter) {
    const peer = this.peers[peerId];
    this.mode = 'duel'; this.duelPeer = peerId; this.duelScore = [0, 0]; this.duelSeed = seed;
    this.preDuel = { level: G.level, x: G.players[0].x, y: G.players[0].y, ents: G.entities };
    const L = makeArena(seed);
    G.entities = []; G.groundFx = []; G.airFx = [];
    G.level = L;
    const me = G.players[0];
    G.players = [me];
    G.entities.push(me);
    const side = inviter ? 0 : 1;
    me.x = L.spots[side][0]; me.y = L.spots[side][1];
    me.pvp = true; me.pvpTeam = side; me.hp = me.maxHp; me.dead = false; me.toFree(); me.st = {};
    me.duelHp = true; me.computeStats(); me.hp = me.maxHp;
    const hero = { name: peer.name, calling: peer.calling || 'vanguard', level: peer.level || 1, talents: {}, gear: {}, bag: [], skills: (await_skills(peer.calling)), flask: { max: 3, charges: 3 } };
    const op = this.makePuppet(peerId, hero, { x: L.spots[1 - side][0], y: L.spots[1 - side][1] });
    op.pvp = true; op.pvpTeam = 1 - side; op.hittable = true; op.team = 5; op.netProxy = true;
    camera.x = me.x; camera.y = me.y; prebake(L, me.x, me.y, 2);
    playMusic('boss');
    ui.areaBanner('Duel!', `${G.save.hero.name} vs ${peer.name} — best of 3`);
    G.duel = { round: 1, t: 0 };
    this.roundLock = G.time + 2;
  },
  duelUpdate() {
    if (this.mode !== 'duel' || !G.duel) return;
    const me = G.players[0];
    if (me.dead && !this.sentDeath && G.time > this.roundLock) {
      this.sentDeath = true;
      const winner = this.duelPeer;
      this.send('duelRound', { winner });
      this.duelRoundEnd(false);
    }
  },
  duelRoundEnd(iWon) {
    this.duelScore[iWon ? 0 : 1]++;
    ui.areaBanner(iWon ? 'Round won!' : 'Round lost', `${this.duelScore[0]} – ${this.duelScore[1]}`);
    sfx(iWon ? 'quest' : 'die');
    if (this.duelScore[0] >= 2 || this.duelScore[1] >= 2) { setTimeout(() => this.endDuel(false, this.duelScore[0] >= 2), 2200); return; }
    setTimeout(() => {
      const me = G.players[0], L = G.level;
      me.dead = false; me.hp = me.maxHp; me.st = {}; me.toFree(); me.pose = 'idle';
      const side = me.pvpTeam; me.x = L.spots[side][0]; me.y = L.spots[side][1];
      for (const p of G.players) p.hero.flask && (p.hero.flask.charges = p.hero.flask.max);
      this.sentDeath = false; this.roundLock = G.time + 2;
    }, 2000);
  },
  endDuel(silent, won) {
    if (this.mode !== 'duel') return;
    this.mode = null; G.duel = null;
    const me = G.players[0];
    me.pvp = false; me.duelHp = false; me.computeStats(); me.dead = false; me.hp = me.maxHp; me.st = {}; me.toFree && me.toFree();
    for (const e of G.entities) if (e.netPuppet) e.remove = true;
    G.players = G.players.filter((p) => !p.netPuppet);
    const pre = this.preDuel;
    if (pre) { G.level = pre.level; G.entities = pre.ents.filter((e) => !e.netPuppet); if (!G.entities.includes(me)) G.entities.push(me); me.x = pre.x; me.y = pre.y; camera.x = me.x; camera.y = me.y; game.lastBiome = -1; }
    if (!silent) { ui.toast(won ? '<span class="gold">You won the duel!</span>' : 'You lost the duel. Train and try again!'); if (won) G.save.stats.duels = (G.save.stats.duels || 0) + 1; }
  },

  // ---------------- cards / pets ----------------
  startCards(peerId, inviter) {
    const peer = this.peers[peerId];
    const deck = G.save.cards.deck.length >= 12 ? G.save.cards.deck : ['thornling', 'thornling', 'foxling', 'bandit', 'wolf', 'wolf', 'slime', 'moth', 'puffer', 'boar', 'boar', 'brute'];
    this.send('cards', { deck, seed: inviter ? (this.cardSeed = (Math.random() * 1e9) | 0) : undefined }, peerId);
    this.cardWait = { peerId, inviter, deck };
  },
  startPets(peerId, inviter) {
    const team = G.save.pets.slice(0, 3);
    if (!team.length) { ui.toast('You have no companions.'); return; }
    this.send('pets', { team, seed: inviter ? (this.petSeed = (Math.random() * 1e9) | 0) : undefined, name: G.save.hero.name }, peerId);
    this.petWait = { peerId, inviter };
  },

  // ---------------- lobby UI ----------------
  refreshLobby() { if (this.lobby && document.body.contains(this.lobby.root)) this.lobby.render(); },
};

// extend handlers for the setup handshake of card/pet matches
const baseCards = net.handlers.cards;
net.handlers.cards = function (d, from, peer) {
  if (d.deck) {
    const w = this.cardWait;
    if (!w) { this.cardWait = { peerId: from, inviter: false, deck: G.save.cards.deck }; this.send('cards', { deck: this.cardWait.deck }, from); }
    const seed = d.seed ?? this.cardSeed;
    const inviter = this.cardWait.inviter;
    const remote = { name: peer.name, deck: d.deck, seed, side: inviter ? 0 : 1, send: (x) => this.send('cards', x, from) };
    this.cardRemote = remote; this.cardWait = null;
    import('./cards.js').then((m) => m.playMatch({ remote }));
    return;
  }
  baseCards.call(this, d, from, peer);
};
const basePets = net.handlers.pets;
net.handlers.pets = function (d, from, peer) {
  if (d.team) {
    if (!this.petWait) { this.petWait = { peerId: from, inviter: false }; this.send('pets', { team: G.save.pets.slice(0, 3), name: G.save.hero.name }, from); }
    const seed = d.seed ?? this.petSeed;
    const remote = { name: d.name || peer.name, team: d.team, seed, send: (x) => this.send('pets', x, from) };
    this.petRemote = remote; this.petWait = null;
    import('./pets.js').then((m) => m.startPetBattle(-1, remote));
    return;
  }
  basePets.call(this, d, from, peer);
};

function await_skills(calling) { return { vanguard: ['dash', 'bulwark', 'whirl', 'brand'], ranger: ['volley', 'trap', 'vault', 'storm'], arcanist: ['fireball', 'nova', 'blink', 'chain'] }[calling || 'vanguard']; }

// ---------------- hit routing hooks ----------------
hooks.netHurt = (t, h) => {
  // a local attack landed on a remote-owned entity
  if (!net.active) return;
  const info = { dmg: h.dmg, elem: h.elem, crit: h.crit, poise: h.poise, kb: h.kb, dirx: h.dirx, diry: h.diry, status: h.status, heavy: h.heavy, tag: h.tag, noReact: h.noReact };
  if (t.netMob) net.send('dmg', { id: t.netId, h: info }, net.hostId);
  else if (t.netPuppet) net.send('hurt', info, t.peerId);
};

// puppet monster on guests
class NetMob extends Entity {
  constructor(m) { super('mob', m[2], m[3]); this.netMob = true; this.netId = m[0]; this.kind = m[1]; this.team = 1; this.hittable = true; this.r = m[11] || 0.3; this.tx = m[2]; this.ty = m[3]; }
  sync(m) {
    this.tx = m[2]; this.ty = m[3]; this.z = m[4]; this.facing = m[5]; this.pose = m[6]; this.poseFrame = m[7]; this.hp = m[8]; this.maxHp = m[9];
    const f = m[10]; this.elite = !!(f & 1); this.boss = !!(f & 2); this.dead = !!(f & 4); this.isPetPuppet = !!(f & 8); this.hidden = !!(f & 32);
    if (this.isPetPuppet) { this.team = 0; this.hittable = false; }
    if (f & 16) this.st.shroud = 1; else delete this.st.shroud;
    this.r = m[11] || this.r;
  }
  update(dt) {
    const k = Math.min(1, dt * 12);
    if (Math.hypot(this.tx - this.x, this.ty - this.y) > 4) { this.x = this.tx; this.y = this.ty; }
    this.x += (this.tx - this.x) * k; this.y += (this.ty - this.y) * k;
    this.animT += dt; if (this.flashT > 0) this.flashT -= dt; if (this.hpBarT > 0) this.hpBarT -= dt;
  }
}
class NetProj extends Entity {
  constructor(p) { super('netproj', p[2], p[3]); this.netId = p[0]; this.shadow = false; this.tx = p[2]; this.ty = p[3]; }
  sync(p) { this.look = p[1]; this.tx = p[2]; this.ty = p[3]; this.z = p[4]; this.ang = p[5]; this.col = p[6]; this.size = p[7] || 1; }
  update(dt) { const k = Math.min(1, dt * 15); this.x += (this.tx - this.x) * k; this.y += (this.ty - this.y) * k; }
  render(ctx) { import('./combat.js').then(() => {}); ProjRender.call(this, ctx); }
}
let ProjRender = function () {};
import('./combat.js').then((c) => { ProjRender = c.Proj.prototype.render; });

function makeArena(seed) {
  const W = 22, H = 22, L = new Level('arena', W, H, seed);
  L.dark = 0.35; L.tint = '#0a0614'; L.netKey = 'arena';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot(x + 0.5 - 11, y + 0.5 - 11);
    L.ground[y * W + x] = d < 9 ? (d < 3 ? T.RUNE : T.STONE) : T.VOID;
    if (d >= 9 && d < 10.5) L.setBlock(x, y, 3, (x + y) % 5);
  }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; L.addProp(Math.floor(11 + Math.cos(a) * 6), Math.floor(11 + Math.sin(a) * 6), 'pillar', i, 'round'); L.lights.push({ x: 11 + Math.cos(a) * 7.5, y: 11 + Math.sin(a) * 7.5, r: 60, col: '#c8a0ff', flicker: 0.4, z: 10 }); }
  L.spots = [[11.5, 16.5], [11.5, 5.5]];
  L.recomputeAll();
  return L;
}

// ---------------- lobby ----------------
ui.register('online', (args) => {
  if (args.fromTitle) {
    import('./save.js').then(({ loadProfile }) => {
      const s = loadProfile();
      if (!s) { ui.toast('Create a hero first (New Game), then play online from the System menu.'); return; }
      import('./title.js').then((t) => { t.title.begin(s); setTimeout(() => ui.open('online', {}), 800); });
    });
    return;
  }
  const code = net.code || Math.random().toString(36).slice(2, 7).toUpperCase();
  const L = ui.panel(`<div class="tabs"><span class="hdr grow">Online — play with friends</span><button class="btn x" data-nav data-close>×</button></div><div class="pbody"><div class="col grow ol"></div></div>`, {});
  net.lobby = L;
  L.render = () => {
    const ol = $('.ol', L.root);
    const peers = Object.values(net.peers);
    if (!net.active) {
      ol.innerHTML = `<div>Share a room code with a friend. You both enter it to meet. (Peer-to-peer over WebRTC.)</div>
        <div class="row"><span>Room code</span><input class="name code" maxlength="8" value="${esc(code)}" data-nav><button class="btn primary" data-nav data-go data-default="1">Connect</button><button class="btn" data-nav data-local>Same-device test</button></div>
        <div class="dim">Status: ${net.status}</div>
        <div class="sep"></div><div class="dim">Modes: <span class="gold">Co-op</span> (a friend joins your world; monsters shared, loot is per player) • <span class="gold">Duel</span> (PvP arena, best of 3) • <span class="gold">Lantern Lanes</span> • <span class="gold">Pet battles</span><br>Couch co-op for a second local player is in the System menu.</div>`;
      const inp = $('.code', ol); inp.onfocus = () => (input.textFocus = true); inp.onblur = () => (input.textFocus = false); inp.onclick = () => inp.focus();
      $('[data-go]', ol).onclick = async () => { net.status = 'connecting'; L.render(); await net.connect(inp.value || code, 'trystero'); L.render(); };
      $('[data-local]', ol).onclick = async () => { await net.connect(inp.value || code, 'local'); L.render(); };
      ui.refocus(L);
      return;
    }
    ol.innerHTML = `<div>Room <span class="gold">${esc(net.code)}</span> — ${net.status}${net.mode ? ` • in <span class="gold">${net.mode}</span>` : ''}</div>
      <div class="hdr" style="margin-top:4px">Players here</div>${peers.length ? peers.map((p) => `<div class="row"><span class="grow">${esc(p.name)} <span class="dim">Lv ${p.level || '?'} ${CALLINGS[p.calling]?.name || ''}</span></span>
        <button class="btn" data-nav data-k="coop" data-p="${p.id}">Co-op</button><button class="btn" data-nav data-k="duel" data-p="${p.id}">Duel</button><button class="btn" data-nav data-k="cards" data-p="${p.id}">Cards</button><button class="btn" data-nav data-k="pets" data-p="${p.id}">Pets</button></div>`).join('') : '<div class="dim">Waiting for a friend to join this code…</div>'}
      <div class="sep"></div><div class="row"><button class="btn danger" data-nav data-leave>Disconnect</button><button class="btn" data-nav data-close>Close</button></div>`;
    ol.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => net.invite(b.dataset.k, b.dataset.p));
    $('[data-leave]', ol).onclick = () => { net.leave(); L.render(); };
    ui.refocus(L);
  };
  L.render();
});
