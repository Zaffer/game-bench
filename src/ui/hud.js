// Live HUD Controller: Vitals, Skill Bar, Cooldowns, Boss Bar, Quest Tracker, Minimap, Fishing Bar, Touch Controls

import { ACTIVE_SKILLS } from '../data/skills.js';
import { MAIN_QUEST_STAGES } from '../data/quests.js';
import { xpForLevel } from '../systems/progression.js';
import { clamp } from '../core/math.js';

export class HudController {
  constructor(game) {
    this.game = game;
    this.els = {
      level: document.getElementById('hud-level'),
      gold: document.getElementById('hud-gold'),
      hpFill: document.getElementById('hud-hp-fill'),
      hpText: document.getElementById('hud-hp-text'),
      mpFill: document.getElementById('hud-mp-fill'),
      mpText: document.getElementById('hud-mp-text'),
      stFill: document.getElementById('hud-st-fill'),
      xpFill: document.getElementById('hud-xp-fill'),
      buffs: document.getElementById('hud-buffs'),
      biome: document.getElementById('hud-biome'),
      qTitle: document.getElementById('hud-quest-title'),
      qObj: document.getElementById('hud-quest-obj'),
      skillBar: document.getElementById('hud-skill-bar'),
      bossBar: document.getElementById('boss-bar'),
      bossName: document.getElementById('boss-name'),
      bossHpText: document.getElementById('boss-hp-text'),
      bossFill: document.getElementById('boss-hp-fill'),
      bossPostureFill: document.getElementById('boss-posture-fill'),
      minimap: document.getElementById('minimap-canvas'),
      fishingOverlay: document.getElementById('fishing-overlay'),
      fishZone: document.getElementById('fish-zone'),
      fishCursor: document.getElementById('fish-cursor'),
      touchControls: document.getElementById('touch-controls'),
      joyZone: document.getElementById('touch-joy-zone'),
      joyKnob: document.getElementById('touch-joy-knob'),
      inputHint: document.getElementById('hud-input-hint'),
    };
    this._setupTouchJoystick();
    this._setupTouchButtons();
    this._lastSkillKey = '';
    this._lastBuffKey = '';
  }

  _setupTouchJoystick() {
    const zone = this.els.joyZone;
    const knob = this.els.joyKnob;
    if (!zone || !knob) return;
    let activeId = null;

    const updateJoy = (clientX, clientY) => {
      const r = zone.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const maxR = r.width * 0.38;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.game.input.setTouchJoy(dx / maxR, dy / maxR);
    };

    zone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      activeId = t.identifier;
      updateJoy(t.clientX, t.clientY);
    }, { passive: false });

    zone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === activeId) updateJoy(t.clientX, t.clientY);
      }
    }, { passive: false });

    const reset = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === activeId) {
          activeId = null;
          knob.style.transform = 'translate(0px, 0px)';
          this.game.input.setTouchJoy(0, 0);
        }
      }
    };
    zone.addEventListener('touchend', reset);
    zone.addEventListener('touchcancel', reset);
  }

  _setupTouchButtons() {
    document.querySelectorAll('[data-touch-action]').forEach((btn) => {
      const act = btn.getAttribute('data-touch-action');
      const down = (e) => {
        e.preventDefault();
        this.game.input.triggerTouchAction(act);
      };
      const up = (e) => {
        e.preventDefault();
        this.game.input.releaseTouchAction(act);
      };
      btn.addEventListener('touchstart', down, { passive: false });
      btn.addEventListener('touchend', up, { passive: false });
      btn.addEventListener('mousedown', down);
      btn.addEventListener('mouseup', up);
    });
  }

  update() {
    const g = this.game;
    const p = g.player;
    const stats = g.getPlayerStats();

    this.els.level.textContent = `LV ${p.level} SEEKER${p.skillPoints > 0 ? ` (+${p.skillPoints}★)` : ''}`;
    this.els.gold.textContent = `🪙 ${p.gold}g`;

    const hpPct = clamp((p.hp / stats.maxHp) * 100, 0, 100);
    const mpPct = clamp((p.mp / stats.maxMp) * 100, 0, 100);
    const stPct = clamp(p.stamina, 0, 100);
    const xpPct = clamp((p.xp / xpForLevel(p.level)) * 100, 0, 100);

    this.els.hpFill.style.width = `${hpPct}%`;
    this.els.hpText.textContent = `${Math.ceil(p.hp)}/${stats.maxHp}${p.shield > 0 ? ` (+${p.shield})` : ''}`;
    this.els.mpFill.style.width = `${mpPct}%`;
    this.els.mpText.textContent = `${Math.floor(p.mp)}/${stats.maxMp}`;
    this.els.stFill.style.width = `${stPct}%`;
    this.els.xpFill.style.width = `${xpPct}%`;

    // Active Buff Pills
    const pills = [];
    if (p.lanternOn) pills.push('🏮 Spectral Sight');
    if (p.weaponOil && p.weaponOil.timer > 0) pills.push(`🧪 ${p.weaponOil.name} ${Math.ceil(p.weaponOil.timer)}s`);
    if (p.buffs.fury > 0) pills.push(`🍷 Fury ${Math.ceil(p.buffs.fury)}s`);
    if (p.buffs.wellFed > 0) pills.push(`🍲 Well-Fed ${Math.ceil(p.buffs.wellFed)}s`);
    if (g.homestead?.raid?.active) pills.push(`🛡 Raid Wave ${g.homestead.raid.wave} Active`);
    if (g.player2 && g.player2.active) pills.push('🎮 P2 Co-op Active');
    if (g.mp.mode !== 'offline') pills.push(`🌐 Room ${g.mp.roomId} (${g.remotePeers.size + 1}p)`);
    const buffKey = pills.join('|');
    if (buffKey !== this._lastBuffKey) {
      this._lastBuffKey = buffKey;
      this.els.buffs.innerHTML = pills.map((t) => `<span class="buff-pill">${t}</span>`).join('');
    }

    // Biome & Quest
    const biome = g.getCurrentBiome();
    this.els.biome.textContent = g.activeWorld.id === 'rift' ? g.activeWorld.name : (biome ? biome.name : 'The Shattered Vale');
    const q = MAIN_QUEST_STAGES[Math.min(g.quest.stage, MAIN_QUEST_STAGES.length - 1)];
    this.els.qTitle.textContent = `${q.title} (${g.quest.shards.length}/3 Shards)`;
    this.els.qObj.textContent = q.objective;

    // Input Mode Prompts
    if (this.els.inputHint) {
      if (g.input.mode === 'gamepad') {
        this.els.inputHint.textContent = '🎮 X:Attack  B:Dodge  LB:Parry  RB/RT/LT:Skills  Y:Flask  D-Up:Lantern  A:Interact';
      } else if (g.input.mode === 'touch') {
        this.els.inputHint.textContent = '📱 Virtual Stick + Action Pad Active';
      } else {
        this.els.inputHint.textContent = '⌨ WASD/Click:Move  Space:Atk  Shift:Dodge  RClick/T:Parry  1-4:Skills  L:Lantern  H:Flask  E:Interact';
      }
    }

    // Touch Controls auto-toggle
    const showTouch = g.input.touch.active || window.matchMedia('(pointer: coarse)').matches;
    this.els.touchControls.classList.toggle('visible', showTouch && !g.ui.isOpen() && !g.titleOpen);

    // Boss Health Bar (nearest living boss in active world within 14 tiles)
    const boss = g.enemies.find((e) => !e.dead && e.isBoss && e.worldId === g.activeWorld.id && Math.hypot(e.x - p.x, e.y - p.y) < 15);
    if (boss) {
      this.els.bossBar.classList.add('visible');
      this.els.bossName.textContent = `${boss.name}${boss.phase === 2 ? ' — PHASE II' : ''}`;
      this.els.bossHpText.textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
      this.els.bossFill.style.width = `${clamp((boss.hp / boss.maxHp) * 100, 0, 100)}%`;
      if (this.els.bossPostureFill) {
        const posturePct = clamp((1 - boss.posture / boss.maxPosture) * 100, 0, 100);
        this.els.bossPostureFill.style.width = `${posturePct}%`;
      }
    } else {
      this.els.bossBar.classList.remove('visible');
    }

    // Fishing Mini-Game Overlay
    if (g.fishing && g.fishing.active) {
      this.els.fishingOverlay.classList.add('visible');
      this.els.fishZone.style.left = `${g.fishing.zoneStart * 100}%`;
      this.els.fishZone.style.width = `${g.fishing.zoneWidth * 100}%`;
      this.els.fishCursor.style.left = `${g.fishing.cursor * 100}%`;
    } else {
      this.els.fishingOverlay.classList.remove('visible');
    }

    // Skill Bar
    this._renderSkillBar(g, stats);

    // Minimap
    g.renderer.renderMinimap(this.els.minimap, g);
  }

  _renderSkillBar(g, stats) {
    const p = g.player;
    const isPad = g.input.mode === 'gamepad';
    const slots = [
      ...g.loadout.skills.map((sid, idx) => {
        const sk = ACTIVE_SKILLS[sid];
        const cd = p.skillCds[idx] || 0;
        const key = isPad ? ['RB', 'RT', 'LT', 'R3'][idx] : `${idx + 1}`;
        const tint = sk?.elem === 'fire' ? '#ff944d' : sk?.elem === 'frost' ? '#7ff7ff' : sk?.elem === 'shock' ? '#fff05c' : sk?.elem === 'arcane' ? '#ffdf6b' : '#e6dcf5';
        return { action: `skill${idx}`, icon: sk?.icon || '?', key, sub: `${sk?.mana || 0}m`, cd, tint };
      }),
      { action: 'parry', icon: '🛡', key: isPad ? 'LB' : 'T', sub: 'Parry', cd: p.parryCd, tint: '#ffe066' },
      { action: 'flask', icon: '🧪', key: isPad ? 'Y' : 'H', sub: `${p.flasks}/${stats.maxFlasks}`, cd: 0, tint: '#ff7b8a' },
      { action: 'lantern', icon: '🏮', key: isPad ? '↑' : 'L', sub: p.lanternOn ? 'ON' : 'OFF', cd: 0, active: p.lanternOn, tint: '#6cf0ff' },
      { action: 'petSkill', icon: '🐾', key: isPad ? '↓' : 'Z', sub: 'Pet', cd: g.activePet?.skillCd || 0, tint: '#a3f7b5' },
    ];

    const keySig = slots.map((s) => `${s.icon}${s.key}${s.sub}${s.active ? 1 : 0}${s.cd > 0.05 ? s.cd.toFixed(1) : 0}`).join('|');
    if (keySig === this._lastSkillKey) return;
    this._lastSkillKey = keySig;

    this.els.skillBar.innerHTML = slots.map((s) => `
      <button class="skill-slot ${s.active ? 'active-toggle' : ''}" data-skill-act="${s.action}" data-agent-action="${s.action}">
        <span class="s-key">${s.key}</span>
        <span class="s-icon" style="color:${s.tint}">${s.icon}</span>
        <span class="s-sub">${s.sub}</span>
        ${s.cd > 0.05 ? `<span class="s-cd">${s.cd.toFixed(1)}</span>` : ''}
      </button>
    `).join('');

    this.els.skillBar.querySelectorAll('[data-skill-act]').forEach((el) => {
      el.addEventListener('click', () => {
        const act = el.getAttribute('data-skill-act');
        g.executeActionByName(act);
      });
    });
  }
}
