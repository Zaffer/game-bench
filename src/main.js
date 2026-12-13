// Ashen Crown: The Shattered Vale — Main Game Engine & Loop

import { dist, normalize, randInt, uid, worldToIso } from './core/math.js';
import { audio } from './core/audio.js';
import { InputManager } from './core/input.js';
import { saveToSlot, loadFromSlot, listSaveSlots, getLastActiveSlot, loadSettings } from './core/save.js';
import { attachAgentAPI } from './core/agent.js';
import { Renderer } from './gfx/renderer.js';
import { getStarterGear, generateEquipment, LEGENDARY_UNIQUES } from './data/items.js';
import { getNpcDialogue, BOUNTY_CONTRACTS } from './data/quests.js';
import { createPetInstance } from './data/pets.js';
import { STARTER_COLLECTION, TCG_CARDS } from './data/cards.js';
import { buildOverworld, getBiomeAt, isTileWalkable } from './world/worldgen.js';
import { buildRiftWorld, buildArenaWorld } from './world/riftgen.js';
import { performBasicAttack, performDodge, performParry, castActiveSkill, updateEnemies, damageEnemy, damagePlayer } from './systems/combat.js';
import { computePlayerStats, grantXp } from './systems/progression.js';
import { updateFishing, reelFishing, interactWithProp, checkFireBrazierHit } from './systems/activities.js';
import { createInitialHomestead, updateHomestead, harvestPlot, plantCrop } from './systems/homestead.js';
import { updateActivePet, triggerPetCompanionSkill, tryCaptureWildPet } from './systems/petSystem.js';
import { MultiplayerManager } from './systems/multiplayer.js';
import { HudController } from './ui/hud.js';
import { ModalManager } from './ui/modals.js';

class AshenCrownGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new Renderer(this.canvas);
    this.input = new InputManager(this.canvas);
    this.hud = new HudController(this);
    this.ui = new ModalManager(this);
    this.mp = new MultiplayerManager(this);

    this.saveSlot = getLastActiveSlot();
    this.titleOpen = true;
    this.hitstop = 0;
    this.dayTime = 0;
    this.fps = 60;
    this.deferredInstallPrompt = null;
    this.remotePeers = new Map();

    this.resetWorldState();
    this._bindGlobalControls();
    this._setupPWA();
    attachAgentAPI(this);

    // Read saved data & settings from localStorage on start
    const prefs = loadSettings();
    if (prefs.tvMode) document.body.classList.add('tv-mode');
    if (prefs.muted) audio.setMuted(true);
    if (prefs.musicEnabled === false) audio.setMusicEnabled(false);

    const existing = loadFromSlot(this.saveSlot);
    if (existing) {
      this.applyLoadedSave(existing, true);
    }
    this.renderTitleSlots();

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  resetWorldState() {
    this.overworld = buildOverworld();
    this.activeWorld = this.overworld;
    this.enemies = [...this.overworld.initialEnemies];
    this.lootDrops = [];
    this.projectiles = [];
    this.particles = [];
    this.telegraphs = [];
    this.floatingTexts = [];
    this.nearestInteract = null;
    this.fishing = { active: false };

    this.player = {
      isP2: false,
      x: this.overworld.spawnX,
      y: this.overworld.spawnY,
      vx: 0, vy: 0,
      facingX: 1, facingY: 0, facingIsoX: 1, facingIsoY: 0,
      hp: 165, mp: 90, stamina: 100, shield: 0,
      level: 1, xp: 0, gold: 45, skillPoints: 1,
      flasks: 3, lanternOn: false,
      attackCd: 0, attackAnim: 0, comboStep: 0,
      dodgeCd: 0, dodgeTimer: 0, dodgeVx: 0, dodgeVy: 0,
      parryCd: 0, parryTimer: 0, invulnTimer: 0, hitFlash: 0,
      skillCds: [0, 0, 0, 0],
      moveTarget: null,
      weaponOil: null,
      buffs: { fury: 0, wellFed: 0, haste: 0 },
      guaranteedCrit: false,
      dead: false,
    };

    // Local Couch Co-op Player 2
    this.player2 = {
      isP2: true, active: false, dead: false,
      x: this.overworld.spawnX + 1.5, y: this.overworld.spawnY,
      vx: 0, vy: 0, facingX: 1, facingY: 0, facingIsoX: 1, facingIsoY: 0,
      hp: 150, mp: 80, stamina: 100, shield: 0,
      attackCd: 0, attackAnim: 0, comboStep: 0,
      dodgeCd: 0, dodgeTimer: 0, dodgeVx: 0, dodgeVy: 0,
      parryCd: 0, parryTimer: 0, invulnTimer: 0, hitFlash: 0,
      skillCds: [0, 0, 0, 0],
      stats: null,
    };

    this.equipment = getStarterGear();
    this.inventory = [];
    this.materials = {
      iron_ore: 3, mythril_ore: 1, moonpetal: 2, emberroot: 2,
      ember_dust: 2, spirit_bell: 2, fish_silver: 1, fish_ember: 0, fish_abyss: 0,
      timber: 6, sunwheat: 1, starbloom: 0,
    };
    this.homestead = createInitialHomestead();
    this.consumables = { oil_beast: 1, oil_spectral: 0, elixir_fury: 0, stew_fish: 1 };
    this.loadout = {
      skills: ['cinder_wave', 'frost_nova', 'chain_lightning', 'sun_ward'],
      supports: ['multistrike', 'none', 'none', 'none'],
    };
    this.constellation = ['core'];
    this.quest = { stage: 0, woodsKills: 0, shards: [] };
    this.bounties = { progress: {}, completed: [] };
    this.discoveredShrines = ['havenbrook'];
    this.bestiary = {};

    const starterPet = createPetInstance('emberpup', 1);
    this.pets = [starterPet];
    this.activePetId = starterPet.id;
    this.activePet = null;

    this.tcg = {
      collection: [...new Set(STARTER_COLLECTION)],
      deck: STARTER_COLLECTION.slice(0, 10),
    };

    this.stats = { kills: 0, maxRiftTier: 0, fishCaught: 0, cardWins: 0, petWins: 0, arenaWins: 0, cropsHarvested: 0 };
    const st = this.getPlayerStats();
    this.player.hp = st.maxHp;
    this.player.mp = st.maxMp;
    this.player.flasks = st.maxFlasks;
  }

  getPlayerStats() {
    return computePlayerStats(this);
  }

  getCurrentBiome() {
    return getBiomeAt(this.activeWorld, this.player.x, this.player.y);
  }

  getQuestWaypoint() {
    if (this.activeWorld.id === 'rift') {
      const guard = this.enemies.find((e) => !e.dead && e.isRiftGuardian && e.worldId === 'rift');
      return guard ? { x: guard.x, y: guard.y } : { x: 6, y: 19 };
    }
    if (this.activeWorld.id !== 'overworld') return null;
    const st = this.quest.stage;
    if (st === 0 || st === 4) return { x: 16, y: 34 }; // Elder Rowan
    if (st === 1) return { x: 38, y: 36 }; // Whispering Woods Shrine
    if (st === 2) {
      if (!this.quest.shards.includes('shard_woods')) return { x: 45, y: 36 }; // Brazier Puzzle
      if (!this.quest.shards.includes('shard_marsh')) return { x: 49, y: 65 }; // Oakhart
      if (!this.quest.shards.includes('shard_quarry')) return { x: 50, y: 12 }; // Varkos
    }
    if (st === 3) return { x: 70, y: 37 }; // Malakor in Sunken Spire
    return null;
  }

  startNewGame() {
    audio.unlock();
    this.resetWorldState();
    this.titleOpen = false;
    document.getElementById('title-screen')?.classList.add('hidden');
    this.saveAuto();
    this.showToast('Welcome to Havenbrook! Talk to Elder Rowan [E] or explore east into Whispering Woods!');
    audio.setMood('town');
  }

  continueGame(slot = 0) {
    audio.unlock();
    const saved = loadFromSlot(slot);
    if (saved) {
      this.saveSlot = slot;
      this.applyLoadedSave(saved);
    } else {
      this.resetWorldState();
    }
    this.titleOpen = false;
    document.getElementById('title-screen')?.classList.add('hidden');
  }

  applyLoadedSave(data, silent = false) {
    this.resetWorldState();
    Object.assign(this.player, data.player || {});
    if (data.equipment) this.equipment = data.equipment;
    if (data.inventory) this.inventory = data.inventory;
    if (data.materials) this.materials = { ...this.materials, ...data.materials };
    if (data.consumables) this.consumables = { ...this.consumables, ...data.consumables };
    if (data.loadout) this.loadout = data.loadout;
    if (data.constellation) this.constellation = data.constellation;
    if (data.quest) this.quest = data.quest;
    if (data.bounties) this.bounties = data.bounties;
    if (data.discoveredShrines) this.discoveredShrines = data.discoveredShrines;
    if (data.bestiary) this.bestiary = data.bestiary;
    if (data.pets && data.pets.length) this.pets = data.pets;
    if (data.activePetId) this.activePetId = data.activePetId;
    if (data.tcg) this.tcg = data.tcg;
    if (data.stats) this.stats = { ...this.stats, ...data.stats };
    if (data.homestead) {
      this.homestead.bestWave = data.homestead.bestWave || 0;
      if (Array.isArray(data.homestead.plots)) {
        for (const sp of data.homestead.plots) {
          const target = this.homestead.plots.find((p) => p.id === sp.id);
          if (target) Object.assign(target, { crop: sp.crop, progress: sp.progress || 0, watered: !!sp.watered });
        }
      }
      if (Array.isArray(data.homestead.defenses)) {
        for (const sd of data.homestead.defenses) {
          const target = this.homestead.defenses.find((d) => d.id === sd.id);
          if (target) Object.assign(target, { type: sd.type, level: sd.level || 1, hp: sd.hp || 0, maxHp: sd.maxHp || 0 });
        }
      }
    }

    // Restore opened chests, lit braziers, defeated overworld bosses
    const openedSet = new Set(data.openedChests || []);
    const litSet = new Set(data.litBraziers || []);
    for (const pr of this.overworld.props) {
      if (pr.type === 'chest' && openedSet.has(`${pr.x},${pr.y}`)) pr.opened = true;
      if (pr.type === 'brazier' && litSet.has(`${pr.x},${pr.y}`)) pr.lit = true;
    }
    const deadBosses = new Set(data.defeatedBosses || []);
    for (const e of this.enemies) {
      if (e.isBoss && deadBosses.has(e.typeId)) e.dead = true;
    }

    const st = this.getPlayerStats();
    this.player.hp = Math.min(st.maxHp, Math.max(20, this.player.hp));
    this.player.mp = Math.min(st.maxMp, this.player.mp);
    if (!silent) this.showToast(`Loaded Hero Lv${this.player.level} (${this.player.gold}g)!`);
  }

  exitGame() {
    if (!this.titleOpen) this.saveAuto();
    window.location.href = '/';
  }

  saveAuto() {
    saveToSlot(this, this.saveSlot);
  }

  renderTitleSlots() {
    const slots = listSaveSlots();
    const hasSave = slots.some((s) => !s.empty);
    const contBtn = document.getElementById('btn-title-continue');
    if (contBtn) {
      contBtn.style.display = hasSave ? 'inline-block' : 'none';
      const first = slots.find((s) => !s.empty);
      if (first) contBtn.textContent = `▶ Continue Journey (Lv${first.level} • ${first.gold}g)`;
    }
  }

  _bindGlobalControls() {
    window.addEventListener('resize', () => this.renderer.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.renderer.resize(), 120));

    document.getElementById('btn-title-new')?.addEventListener('click', () => this.startNewGame());
    document.getElementById('btn-title-continue')?.addEventListener('click', () => {
      const first = listSaveSlots().find((s) => !s.empty && s.slot === this.saveSlot) || listSaveSlots().find((s) => !s.empty);
      this.continueGame(first ? first.slot : 0);
    });
    document.getElementById('btn-title-exit')?.addEventListener('click', () => this.exitGame());
    document.getElementById('btn-hud-exit')?.addEventListener('click', () => this.exitGame());

    // Quick HUD buttons
    document.querySelectorAll('[data-hud-modal]').forEach((b) => {
      b.addEventListener('click', () => {
        audio.unlock();
        this.ui.openModal(b.getAttribute('data-hud-modal'));
      });
    });

    document.getElementById('minimap-canvas')?.addEventListener('click', () => this.ui.openModal('map'));
    document.getElementById('btn-fish-reel')?.addEventListener('click', () => this.reelCurrentFish());

    document.getElementById('btn-fullscreen')?.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    document.getElementById('btn-mute')?.addEventListener('click', (e) => {
      audio.unlock();
      audio.setMuted(!audio.muted);
      e.currentTarget.textContent = audio.muted ? '🔇' : '🔊';
    });
  }

  _setupPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      const btn = document.getElementById('btn-install-pwa');
      if (btn) btn.style.display = 'inline-block';
    });
    document.getElementById('btn-install-pwa')?.addEventListener('click', async () => {
      if (!this.deferredInstallPrompt) return;
      this.deferredInstallPrompt.prompt();
      await this.deferredInstallPrompt.userChoice;
      this.deferredInstallPrompt = null;
      document.getElementById('btn-install-pwa').style.display = 'none';
    });
  }

  showToast(msg) {
    const stack = document.getElementById('toast-stack');
    if (!stack) return;
    const div = document.createElement('div');
    div.className = 'toast-msg';
    div.textContent = msg;
    stack.appendChild(div);
    while (stack.children.length > 3) stack.removeChild(stack.firstChild);
    setTimeout(() => { div.remove(); }, 3800);
  }

  addLog(msg) { this.showToast(msg); }

  addFloatText(x, y, text, color = '#fff', big = false) {
    this.floatingTexts.push({ x, y, text, color, big, life: big ? 1.15 : 0.8, maxLife: big ? 1.15 : 0.8 });
  }

  spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1 + Math.random() * 3.5;
      this.particles.push({
        x, y, z: 0.3 + Math.random() * 0.5,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, vz: 1 + Math.random() * 2,
        color, size: 3 + Math.random() * 3, life: 0.35 + Math.random() * 0.3, maxLife: 0.65,
      });
    }
  }

  giveItemMaterial(id, qty = 1) {
    this.materials[id] = (this.materials[id] || 0) + qty;
  }

  grantXp(amt) { grantXp(this, amt); }

  refillFlasks() {
    const s = this.getPlayerStats();
    this.player.hp = s.maxHp;
    this.player.mp = s.maxMp;
    this.player.stamina = 100;
    this.player.flasks = s.maxFlasks;
  }

  advanceQuest(newStage) {
    if (newStage > this.quest.stage) {
      this.quest.stage = newStage;
      audio.play('quest');
      this.saveAuto();
    }
  }

  collectEmberShard(shardId, label) {
    if (!this.quest.shards.includes(shardId)) {
      this.quest.shards.push(shardId);
      audio.play('quest');
      this.showToast(`EMBER SHARD RECOVERED: ${label} (${this.quest.shards.length}/3)!`);
      this.checkMainQuestProgress();
      this.saveAuto();
    }
  }

  checkMainQuestProgress() {
    if (this.quest.stage === 1 && this.quest.woodsKills >= 3 && this.discoveredShrines.includes('woods')) {
      this.advanceQuest(2);
      this.showToast('Quest Updated: Recover the 3 Ember Shards across the Shattered Vale!');
    }
    if (this.quest.stage <= 2 && this.quest.shards.length >= 3) {
      this.advanceQuest(3);
      this.showToast('All 3 Ember Shards united! March east into The Sunken Spire to face Malakor!');
    }
  }

  completeChapterEpilogue() {
    this.advanceQuest(5);
    const mythic = { ...LEGENDARY_UNIQUES[2], id: uid('item'), upgrade: 0 };
    this.inventory.push(mythic);
    this.player.gold += 300;
    this.grantXp(250);
    audio.play('levelup');
    this.showToast('CHAPTER I COMPLETE! Received Mythic Shard of the Ashen Crown & Unlocked Endgame Rifts!');
    this.saveAuto();
    this.ui.openModal('ending');
  }

  checkBounties(special, enemyTypeId) {
    for (const b of BOUNTY_CONTRACTS) {
      if (this.bounties.completed.includes(b.id)) continue;
      if ((b.special && b.special === special) || (b.targetType && b.targetType === enemyTypeId)) {
        this.bounties.progress[b.id] = (this.bounties.progress[b.id] || 0) + 1;
        if (this.bounties.progress[b.id] >= b.count) {
          this.bounties.completed.push(b.id);
          this.player.gold += b.rewardGold;
          this.grantXp(b.rewardXp);
          if (b.rewardMat) this.giveItemMaterial(b.rewardMat.id, b.rewardMat.qty);
          if (b.rewardCard && !this.tcg.collection.includes(b.rewardCard)) {
            this.tcg.collection.push(b.rewardCard);
          }
          audio.play('quest');
          this.showToast(`BOUNTY COMPLETE: ${b.title}! +${b.rewardGold}g, +${b.rewardXp} XP`);
        }
      }
    }
  }

  checkFireBrazierHit(wx, wy, rad) { checkFireBrazierHit(this, wx, wy, rad); }

  spawnLootDrop(x, y, drop) {
    this.lootDrops.push({
      id: uid('loot'),
      worldId: this.activeWorld.id,
      x: x + (Math.random() - 0.5) * 0.9,
      y: y + (Math.random() - 0.5) * 0.9,
      ...drop,
    });
  }

  collectLootDrop(idx) {
    const l = this.lootDrops[idx];
    if (!l) return;
    this.lootDrops.splice(idx, 1);
    if (l.kind === 'gold') {
      this.player.gold += l.amount;
      audio.play('loot_common');
      this.addFloatText(this.player.x, this.player.y, `+${l.amount}g`, '#ffdf5e');
    } else if (l.kind === 'item') {
      this.inventory.push(l.item);
      audio.play(l.rarity === 'legendary' || l.rarity === 'mythic' ? 'loot_legendary' : l.rarity === 'rare' ? 'loot_rare' : 'loot_common');
      this.showToast(`Looted: ${l.item.name} (${l.rarity.toUpperCase()})`);
    }
  }

  onEnemyKilled(e) {
    if (e.dead) return;
    e.dead = true;
    e.respawnTimer = 42;
    this.stats.kills = (this.stats.kills || 0) + 1;
    this.bestiary[e.typeId] = (this.bestiary[e.typeId] || 0) + 1;

    // Flask recharge chance (PoE/Estus rhythm!)
    const st = this.getPlayerStats();
    if (this.player.flasks < st.maxFlasks && (e.isElite || e.isBoss || Math.random() < 0.35)) {
      this.player.flasks += 1;
      this.addFloatText(this.player.x, this.player.y, '+1 Flask', '#ff7b7b');
    }

    // XP & Gold loot fountain!
    const riftBonus = this.activeWorld.id === 'rift' ? 1.35 : 1.0;
    this.grantXp(Math.round(e.xp * riftBonus));
    const goldAmt = Math.round(randInt(e.gold[0], e.gold[1]) * riftBonus);
    this.spawnLootDrop(e.x, e.y, { kind: 'gold', amount: goldAmt, rarity: 'common', name: 'Gold' });

    // Equipment drops!
    const dropChance = e.isBoss ? 1.0 : e.isElite ? 0.85 : (0.34 + (st.luck || 0));
    if (Math.random() < dropChance) {
      const forcedRar = e.isBoss ? (Math.random() < 0.45 ? 'legendary' : 'rare') : e.isElite ? 'rare' : null;
      const item = generateEquipment(Math.max(this.player.level, e.level || 1), forcedRar);
      this.spawnLootDrop(e.x, e.y, { kind: 'item', item, rarity: item.rarity, name: item.name });
    }
    if (e.isElite || e.isBoss) this.giveItemMaterial('ember_dust', e.isBoss ? 3 : 1);
    if (Math.random() < 0.35 || e.isRaider) this.giveItemMaterial('timber', 1);

    // TCG Card drops from bosses!
    if (e.cardDrop && !this.tcg.collection.includes(e.cardDrop)) {
      this.tcg.collection.push(e.cardDrop);
      this.showToast(`Unlocked TCG Card: ${TCG_CARDS[e.cardDrop].name}!`);
    }

    // Story & Quest Hooks
    const biome = getBiomeAt(this.activeWorld, e.x, e.y);
    if (biome?.id === 'woods' && this.quest.stage <= 1) {
      this.quest.woodsKills = (this.quest.woodsKills || 0) + 1;
      this.checkMainQuestProgress();
    }
    if (e.shardDrop) {
      this.collectEmberShard(e.shardDrop, e.name);
    }
    if (e.isFinalBoss && this.activeWorld.id === 'overworld') {
      this.advanceQuest(4);
      this.showToast('MALAKOR DEFEATED! Return to Elder Rowan in Havenbrook [M] for the Epilogue!');
      audio.play('levelup');
    }
    if (e.isRiftGuardian) {
      this.stats.maxRiftTier = Math.max(this.stats.maxRiftTier || 0, e.riftTier || 1);
      this.showToast(`RIFT TIER ${e.riftTier} CONQUERED! Return via portal or dive deeper!`);
      audio.play('levelup');
    }
    if (e.isArenaChampion) {
      this.stats.arenaWins = (this.stats.arenaWins || 0) + 1;
      this.player.gold += 100;
      this.showToast('ARENA CHAMPION DEFEATED! +100g & Glory!');
      audio.play('levelup');
    }

    this.checkBounties(null, e.typeId);
    this.saveAuto();
  }

  damagePlayerDirect(dmg) {
    damagePlayer(this, this.player, dmg, null, true);
  }

  onPlayerDefeated() {
    this.showToast('You fell in battle—revived at Havenbrook Sanctuary with full flasks!');
    this.returnToOverworld();
    this.teleportToShrine('havenbrook');
  }

  teleportToShrine(shrineId) {
    const shrine = this.overworld.props.find((p) => p.type === 'shrine' && p.shrineId === shrineId);
    if (!shrine) return false;
    this.activeWorld = this.overworld;
    this.player.x = shrine.x;
    this.player.y = shrine.y + 1.1;
    this.player.moveTarget = null;
    if (this.player2.active) { this.player2.x = shrine.x + 1.2; this.player2.y = shrine.y + 1.1; }
    this.refillFlasks();
    audio.play('heal');
    this.spawnParticles(this.player.x, this.player.y, '#6cf0ff', 22);
    this.saveAuto();
    return true;
  }

  enterRift(tier = 1) {
    const rift = buildRiftWorld(tier);
    this.activeWorld = rift;
    this.enemies = this.enemies.filter((e) => e.worldId === 'overworld').concat(rift.initialEnemies);
    this.player.x = rift.spawnX;
    this.player.y = rift.spawnY;
    this.player.moveTarget = null;
    if (this.player2.active) { this.player2.x = rift.spawnX + 1; this.player2.y = rift.spawnY; }
    this.refillFlasks();
    audio.play('quest');
    this.showToast(`Entered ${rift.name} — ${rift.modifier.desc}`);
  }

  startArenaDuel() {
    const arena = buildArenaWorld(this.player.level);
    this.activeWorld = arena;
    this.enemies = this.enemies.filter((e) => e.worldId === 'overworld').concat(arena.initialEnemies);
    this.player.x = arena.spawnX;
    this.player.y = arena.spawnY;
    this.player.moveTarget = null;
    if (this.player2.active) { this.player2.x = arena.spawnX + 1; this.player2.y = arena.spawnY; }
    this.refillFlasks();
    audio.play('boss');
    this.showToast('ARENA DUEL STARTED! Parry, Dodge & unleash your build!');
  }

  returnToOverworld() {
    this.activeWorld = this.overworld;
    this.enemies = this.enemies.filter((e) => e.worldId === 'overworld');
    this.player.x = 12;
    this.player.y = 39;
    this.player.moveTarget = null;
    if (this.player2.active) { this.player2.x = 13.5; this.player2.y = 39; }
    audio.play('ui');
    this.showToast('Returned to Havenbrook Sanctuary.');
  }

  reelCurrentFish() {
    return reelFishing(this);
  }

  executeActionByName(act, vec = null) {
    audio.unlock();
    const p = this.player;
    const stats = this.getPlayerStats();
    switch (act) {
      case 'attack': return performBasicAttack(this, p);
      case 'dodge': return performDodge(this, p, vec || this.input.getP1MoveVector());
      case 'parry': return performParry(this, p);
      case 'skill0': return castActiveSkill(this, p, 0);
      case 'skill1': return castActiveSkill(this, p, 1);
      case 'skill2': return castActiveSkill(this, p, 2);
      case 'skill3': return castActiveSkill(this, p, 3);
      case 'petSkill': return triggerPetCompanionSkill(this);
      case 'lantern':
        p.lanternOn = !p.lanternOn;
        // Safety check: if turning off lantern while standing on a Spectral Bridge, gently warp to safe ground
        if (!p.lanternOn && !isTileWalkable(this.activeWorld, Math.floor(p.x), Math.floor(p.y), false)) {
          p.x = 14;
          p.y = 42;
          this.addFloatText(p.x, p.y, 'Returned to Shore', '#7ff7ff');
        }
        audio.play('lantern');
        this.spawnParticles(p.x, p.y, '#6cf0ff', 16);
        this.showToast(p.lanternOn ? 'Astral Lantern LIT — Spectral Bridges, Hidden Chests & Wraiths revealed!' : 'Astral Lantern extinguished.');
        return true;
      case 'flask':
        if (p.flasks <= 0) { audio.play('error'); this.showToast('No Flask charges left! Slay enemies or rest at a Shrine.'); return false; }
        p.flasks -= 1;
        const heal = Math.round(stats.maxHp * 0.48);
        p.hp = Math.min(stats.maxHp, p.hp + heal);
        p.mp = Math.min(stats.maxMp, p.mp + Math.round(stats.maxMp * 0.25));
        if (stats.keystones.has('alchemist')) p.buffs.haste = 4.0;
        audio.play('heal');
        this.addFloatText(p.x, p.y, `+${heal} HP`, '#52db7f', true);
        this.spawnParticles(p.x, p.y, '#52db7f', 14);
        return true;
      case 'interact':
        return this.triggerInteract();
      default:
        return false;
    }
  }

  triggerInteract(explicitId = null) {
    const p = this.player;
    // 1. Check weakened catchable wild pet nearby!
    const catchTarget = this.enemies.find((e) => !e.dead && e.worldId === this.activeWorld.id && e.catchable && e.hp / e.maxHp < 0.65 && dist(p.x, p.y, e.x, e.y) < 3.0);
    if (catchTarget && (!explicitId || explicitId === catchTarget.id)) {
      return tryCaptureWildPet(this, catchTarget);
    }

    // 2. Check NPCs
    const npc = this.activeWorld.npcs.find((n) => (explicitId ? n.id === explicitId : dist(p.x, p.y, n.x, n.y) < 2.6));
    if (npc) {
      this.ui.openDialogue(getNpcDialogue(npc.id, this));
      return true;
    }

    // 3. Check Interactive Props
    const prop = this.activeWorld.props.find((pr) =>
      !pr.removed && (!pr.hidden || p.lanternOn) &&
      ['shrine', 'chest', 'gather', 'fishing', 'brazier', 'portal', 'raid_bell', 'signpost'].includes(pr.type) &&
      (explicitId ? pr.id === explicitId : dist(p.x, p.y, pr.x, pr.y) < 2.6)
    );
    if (prop) {
      return interactWithProp(this, prop);
    }

    // 4. Direct Homestead farm plot harvest/plant on [E]
    if (this.activeWorld.id === 'overworld' && this.homestead) {
      const plot = this.homestead.plots.find((pl) => dist(p.x, p.y, pl.x, pl.y) < 1.8);
      if (plot) {
        if (plot.crop && plot.progress >= 1) {
          const r = harvestPlot(this, plot.id);
          if (r.msg) this.showToast(r.msg);
        } else if (!plot.crop) {
          const r = plantCrop(this, plot.id, 'sunwheat');
          if (r.msg) this.showToast(r.msg);
        } else {
          this.ui.openModal('homestead');
        }
        return true;
      }
      const pad = this.homestead.defenses.find((d) => dist(p.x, p.y, d.x, d.y) < 1.8);
      if (pad) {
        this.ui.openModal('homestead', 'defense');
        return true;
      }
    }
    return false;
  }

  loop(now) {
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.fps = this.fps * 0.9 + (1 / Math.max(0.001, rawDt)) * 0.1;

    this.input.pollGamepads();

    if (!this.titleOpen) {
      this.update(dt, now);
    }
    this.renderer.updateCamera(this, dt);
    this.renderer.render(this);
    if (!this.titleOpen) {
      this.hud.update();
    }
    this.input.endFrame();

    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt, now) {
    this.dayTime += dt;

    // Zoom with mouse wheel
    if (this.input.mouse.wheelDelta !== 0 && !this.ui.isOpen()) {
      this.renderer.adjustZoom(this.input.mouse.wheelDelta);
    }

    // Modal & Dialogue input handling
    if (this.ui.isOpen()) {
      this.ui.handleInput(this.input);
      this.mp.update(now);
      return;
    }

    // Fishing mini-game active
    if (this.fishing && this.fishing.active) {
      updateFishing(this, dt);
      if (this.input.actionJustPressed('attack') || this.input.actionJustPressed('interact') || this.input.mouse.justClicked) {
        this.reelCurrentFish();
      } else if (this.input.actionJustPressed('menu')) {
        this.fishing.active = false;
      }
      return;
    }

    // Shortcut menus
    if (this.input.actionJustPressed('inventory')) { this.ui.openModal('inventory'); return; }
    if (this.input.actionJustPressed('skills')) { this.ui.openModal('skills'); return; }
    if (this.input.actionJustPressed('craft')) { this.ui.openModal('craft'); return; }
    if (this.input.actionJustPressed('homestead')) { this.ui.openModal('homestead'); return; }
    if (this.input.actionJustPressed('pets')) { this.ui.openModal('pets'); return; }
    if (this.input.actionJustPressed('cards')) { this.ui.openModal('cards'); return; }
    if (this.input.actionJustPressed('quests')) { this.ui.openModal('quests'); return; }
    if (this.input.actionJustPressed('map')) { this.ui.openModal('map'); return; }
    if (this.input.actionJustPressed('menu')) { this.ui.openModal('save'); return; }

    // Hitstop freeze frames for juicy melee crits & parries!
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }

    // Respawn gatherables
    for (const pr of this.activeWorld.props) {
      if (pr.removed && pr.respawnAt && now > pr.respawnAt) {
        pr.removed = false;
        pr.respawnAt = 0;
      }
    }

    // Player 1 movement & combat
    this._updateHero(this.player, dt, false);

    // Couch Co-op Player 2 join / update
    if (!this.player2.active && this.input.p2ActionJustPressed('join')) {
      this.mp.toggleCouchCoop();
    }
    if (this.player2.active) {
      this.player2.stats = this.getPlayerStats();
      this._updateHero(this.player2, dt, true);
    }

    // Update Pet Companion, Homestead (Farming + Base Defense Turrets/Raids), Enemies, Projectiles, Telegraphs, Particles
    updateActivePet(this, dt);
    updateHomestead(this, dt);
    updateEnemies(this, dt);
    this._updateProjectiles(dt);
    this._updateTelegraphs(dt);
    this._updateParticlesAndText(dt);
    this._updateNearestInteract();
    this._updateMusicMood();
    this.mp.update(now);
  }

  _updateHero(actor, dt, isP2) {
    const stats = isP2 ? actor.stats : this.getPlayerStats();
    if (actor.attackCd > 0) actor.attackCd -= dt;
    if (actor.attackAnim > 0) actor.attackAnim -= dt;
    if (actor.dodgeCd > 0) actor.dodgeCd -= dt;
    if (actor.parryCd > 0) actor.parryCd -= dt;
    if (actor.parryTimer > 0) actor.parryTimer -= dt;
    if (actor.invulnTimer > 0) actor.invulnTimer -= dt;
    if (actor.hitFlash > 0) actor.hitFlash -= dt;
    for (let i = 0; i < 4; i++) if (actor.skillCds[i] > 0) actor.skillCds[i] = Math.max(0, actor.skillCds[i] - dt);

    // Passive Regen
    actor.mp = Math.min(stats.maxMp, actor.mp + stats.mpRegen * dt);
    actor.stamina = Math.min(100, actor.stamina + stats.staminaRegen * dt);
    if (!isP2) {
      if (actor.weaponOil && actor.weaponOil.timer > 0) actor.weaponOil.timer = Math.max(0, actor.weaponOil.timer - dt);
      for (const k of Object.keys(actor.buffs)) {
        if (actor.buffs[k] > 0) actor.buffs[k] = Math.max(0, actor.buffs[k] - dt);
      }
      // Gentle sanctuary heal in Havenbrook
      if (this.getCurrentBiome()?.id === 'havenbrook') {
        actor.hp = Math.min(stats.maxHp, actor.hp + 10 * dt);
      }
    }

    // Mouse Click-to-Move / Hold-to-Steer / Click-to-Attack (Diablo fluidity!)
    if (!isP2 && (this.input.mouse.justClicked || this.input.mouse.down)) {
      if (this.input.mouse.justClicked) audio.unlock();
      const wpt = this.renderer.screenToWorld(this.input.mouse.x, this.input.mouse.y);
      const clickedEnemy = this.input.mouse.justClicked
        ? this.enemies.find((e) => !e.dead && e.worldId === this.activeWorld.id && dist(e.x, e.y, wpt.x, wpt.y) < 1.35)
        : null;
      if (clickedEnemy && dist(actor.x, actor.y, clickedEnemy.x, clickedEnemy.y) < 3.0) {
        const n = normalize(clickedEnemy.x - actor.x, clickedEnemy.y - actor.y);
        actor.facingX = n.x; actor.facingY = n.y;
        performBasicAttack(this, actor);
      } else if (this.input.mouse.justClicked && this.nearestInteract && dist(this.nearestInteract.x, this.nearestInteract.y, wpt.x, wpt.y) < 1.5) {
        this.triggerInteract(this.nearestInteract.id);
      } else {
        actor.moveTarget = { x: wpt.x, y: wpt.y };
      }
    }

    // Movement Vector
    let moveVec = isP2 ? this.input.getP2MoveVector() : this.input.getP1MoveVector();
    if (moveVec.active && !isP2) actor.moveTarget = null;

    if (!isP2 && !moveVec.active && actor.moveTarget) {
      const d = dist(actor.x, actor.y, actor.moveTarget.x, actor.moveTarget.y);
      if (d < 0.25) {
        actor.moveTarget = null;
      } else {
        const n = normalize(actor.moveTarget.x - actor.x, actor.moveTarget.y - actor.y);
        moveVec = { x: n.x, y: n.y, active: true };
      }
    }

    if (actor.dodgeTimer > 0) {
      actor.dodgeTimer -= dt;
      this._moveEntity(actor, actor.dodgeVx * dt, actor.dodgeVy * dt);
    } else if (moveVec.active) {
      const spd = stats.moveSpeed;
      actor.vx = moveVec.x * spd;
      actor.vy = moveVec.y * spd;
      actor.facingX = moveVec.x;
      actor.facingY = moveVec.y;
      const iso = worldToIso(moveVec.x, moveVec.y);
      actor.facingIsoX = iso.x;
      actor.facingIsoY = iso.y;
      this._moveEntity(actor, actor.vx * dt, actor.vy * dt);
    } else {
      actor.vx = 0;
      actor.vy = 0;
    }

    // Actions
    if (!isP2) {
      if (this.input.actionJustPressed('attack')) {
        this.executeActionByName('attack');
        // Live WebRTC PvP melee strike sync when in a PvP Room!
        if (this.mp.pvpMode && this.mp.mode !== 'offline') {
          for (const rp of this.remotePeers.values()) {
            if (rp.worldId === this.activeWorld.id && dist(actor.x, actor.y, rp.x, rp.y) < 2.6) {
              const s = this.getPlayerStats();
              this.mp.broadcastAction({ kind: 'pvp_hit', dmg: Math.round(s.atk * 0.85) });
              this.addFloatText(rp.x, rp.y, 'PvP HIT!', '#ff7096', true);
            }
          }
        }
      }
      if (this.input.actionJustPressed('dodge')) this.executeActionByName('dodge', moveVec);
      if (this.input.actionJustPressed('parry')) this.executeActionByName('parry');
      if (this.input.actionJustPressed('skill0')) this.executeActionByName('skill0');
      if (this.input.actionJustPressed('skill1')) this.executeActionByName('skill1');
      if (this.input.actionJustPressed('skill2')) this.executeActionByName('skill2');
      if (this.input.actionJustPressed('skill3')) this.executeActionByName('skill3');
      if (this.input.actionJustPressed('flask')) this.executeActionByName('flask');
      if (this.input.actionJustPressed('lantern')) this.executeActionByName('lantern');
      if (this.input.actionJustPressed('petSkill')) this.executeActionByName('petSkill');
      if (this.input.actionJustPressed('interact')) this.triggerInteract();

      // Auto-pickup nearby loot!
      for (let i = this.lootDrops.length - 1; i >= 0; i--) {
        const l = this.lootDrops[i];
        if (l.worldId === this.activeWorld.id && dist(actor.x, actor.y, l.x, l.y) < 1.35) {
          this.collectLootDrop(i);
        }
      }
    } else {
      if (this.input.p2ActionJustPressed('attack')) performBasicAttack(this, actor);
      if (this.input.p2ActionJustPressed('dodge')) performDodge(this, actor, moveVec);
      if (this.input.p2ActionJustPressed('skill0')) castActiveSkill(this, actor, 0);
      if (this.input.p2ActionJustPressed('skill1')) castActiveSkill(this, actor, 1);
    }
  }

  _moveEntity(actor, dx, dy) {
    const world = this.activeWorld;
    const lantern = this.player.lanternOn;
    const canStand = (nx, ny) => {
      if (!isTileWalkable(world, Math.floor(nx), Math.floor(ny), lantern)) return false;
      for (const pr of world.props) {
        if (!pr.solid || pr.removed) continue;
        if (dist(nx, ny, pr.x, pr.y) < (pr.type === 'building' ? 1.45 : 0.65)) return false;
      }
      return true;
    };
    if (canStand(actor.x + dx, actor.y)) actor.x += dx;
    if (canStand(actor.x, actor.y + dy)) actor.y += dy;
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.lightsBraziers) checkFireBrazierHit(this, pr.x, pr.y, 1.4);

      let hit = false;
      if (pr.friendly) {
        for (const e of this.enemies) {
          if (e.dead || e.worldId !== this.activeWorld.id) continue;
          if (dist(pr.x, pr.y, e.x, e.y) < (e.isBoss ? 1.3 : 0.85)) {
            damageEnemy(this, e, pr.dmg, pr.elem || 'fire', { actor: pr.actor, extraCrit: pr.extraCrit, leechPct: pr.leechPct });
            hit = true;
            break;
          }
        }
      } else {
        if (dist(pr.x, pr.y, this.player.x, this.player.y) < 0.85) {
          damagePlayer(this, this.player, pr.dmg, pr.attacker, true);
          hit = true;
        } else if (this.player2.active && dist(pr.x, pr.y, this.player2.x, this.player2.y) < 0.85) {
          damagePlayer(this, this.player2, pr.dmg, pr.attacker, true);
          hit = true;
        }
      }

      if (hit || pr.life <= 0) {
        this.spawnParticles(pr.x, pr.y, pr.color || '#ff9442', 5);
        this.projectiles.splice(i, 1);
      }
    }
  }

  _updateTelegraphs(dt) {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.remaining -= dt;
      if (t.remaining <= 0) {
        if (!t.friendly && !t.visualOnly && t.dmg > 0) {
          if (dist(this.player.x, this.player.y, t.x, t.y) <= t.radius) {
            damagePlayer(this, this.player, t.dmg, t.attacker, t.parryable);
          }
          if (this.player2.active && dist(this.player2.x, this.player2.y, t.x, t.y) <= t.radius) {
            damagePlayer(this, this.player2, t.dmg, t.attacker, t.parryable);
          }
          this.spawnParticles(t.x, t.y, '#ff5938', 18);
          this.renderer.addShake(6);
        }
        this.telegraphs.splice(i, 1);
      }
    }
  }

  _updateParticlesAndText(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z = Math.max(0, pt.z + pt.vz * dt);
      pt.vz -= 6 * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].life -= dt;
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  _updateNearestInteract() {
    const p = this.player;
    let best = null;
    let bestD = 2.6;

    for (const n of this.activeWorld.npcs) {
      const d = dist(p.x, p.y, n.x, n.y);
      if (d < bestD) { bestD = d; best = n; }
    }
    for (const pr of this.activeWorld.props) {
      if (pr.removed || (pr.hidden && !p.lanternOn)) continue;
      if (!['shrine', 'chest', 'gather', 'fishing', 'brazier', 'portal', 'raid_bell', 'signpost'].includes(pr.type)) continue;
      const d = dist(p.x, p.y, pr.x, pr.y);
      if (d < bestD) { bestD = d; best = pr; }
    }
    this.nearestInteract = best;
  }

  _updateMusicMood() {
    const nearBoss = this.enemies.some((e) => !e.dead && e.isBoss && e.worldId === this.activeWorld.id && dist(this.player.x, this.player.y, e.x, e.y) < 13);
    if (nearBoss) { audio.setMood('boss'); return; }
    const biome = this.getCurrentBiome();
    audio.setMood(biome?.mood || 'explore');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.ASHEN_GAME = new AshenCrownGame();
});
