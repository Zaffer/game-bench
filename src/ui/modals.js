// Complete Modal UI & Gamepad Navigation System
// Covers: Inventory/Gear, Skills/Constellation, Forge/Alchemy, Pet Ranch/Battle, Crown & Ember TCG, World Map/Fast Travel, Quests/Bestiary, Ashen Rifts, Multiplayer/Co-op, Save Transfer, Story Ending

import { ACTIVE_SKILLS, SUPPORT_RUNES, CONSTELLATION_NODES } from '../data/skills.js';
import { CONSUMABLES, MATERIALS, forgeRecipes } from '../data/items.js';
import { ENEMY_TYPES } from '../data/enemies.js';
import { MAIN_QUEST_STAGES, BOUNTY_CONTRACTS } from '../data/quests.js';
import { PET_SPECIES, createPetInstance, getPetCombatStats } from '../data/pets.js';
import { TCG_CARDS, TCG_OPPONENTS } from '../data/cards.js';
import { equipItem, salvageItem, temperEquipped, craftForgeRecipe, brewConsumable, useConsumable, canUnlockNode, unlockNode, respecConstellation } from '../systems/progression.js';
import { trainPet, feedPet, evolvePet, startPetBattle, stepPetBattle } from '../systems/petSystem.js';
import { createCardMatch, playCardTurn, lanePower, LANES } from '../systems/cardGame.js';
import { exportSaveCode, parseSaveCode, downloadSaveFile, buildShareLink, listSaveSlots, loadFromSlot, saveToSlot } from '../core/save.js';
import { audio } from '../core/audio.js';

export class ModalManager {
  constructor(game) {
    this.game = game;
    this.backdrop = document.getElementById('modal-backdrop');
    this.tabsEl = document.getElementById('modal-tabs');
    this.bodyEl = document.getElementById('modal-body');
    this.dlgBox = document.getElementById('dialogue-box');
    this.currentModal = null;
    this.subTab = null;
    this.activeDialogue = null;
    this.petBattle = null;
    this.tcgMatch = null;
    this.selectedCardIdx = 0;
    this.focusIndex = 0;

    document.getElementById('modal-close-btn')?.addEventListener('click', () => this.closeModal());
    this.backdrop?.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.closeModal();
    });
  }

  isOpen() {
    return !!this.currentModal || !!this.activeDialogue;
  }

  openDialogue(dlg) {
    this.closeModal();
    this.activeDialogue = dlg;
    this.dlgBox.classList.add('visible');
    this.renderDialogue();
    audio.play('ui');
  }

  closeDialogue() {
    this.activeDialogue = null;
    this.dlgBox.classList.remove('visible');
  }

  selectDialogueChoice(idx) {
    if (!this.activeDialogue) return false;
    const choice = this.activeDialogue.choices[idx];
    if (!choice) return false;
    this.closeDialogue();
    if (choice.action) choice.action();
    return true;
  }

  renderDialogue() {
    const d = this.activeDialogue;
    if (!d) return;
    this.dlgBox.innerHTML = `
      <div class="dlg-speaker">${d.speaker}</div>
      <div class="dlg-text">${d.text}</div>
      <div class="dlg-choices">
        ${d.choices.map((c, i) => `<button class="btn ${i === 0 ? 'btn-gold' : ''}" data-dlg-idx="${i}" data-agent-dlg="${i}">${i + 1}. ${c.label}</button>`).join('')}
      </div>
    `;
    this.dlgBox.querySelectorAll('[data-dlg-idx]').forEach((b) => {
      b.addEventListener('click', () => this.selectDialogueChoice(Number(b.getAttribute('data-dlg-idx'))));
    });
  }

  openModal(name, subTab = null) {
    this.closeDialogue();
    this.currentModal = name;
    this.subTab = subTab;
    this.focusIndex = 0;
    this.backdrop.classList.add('visible');
    this.render();
    audio.play('ui');
  }

  closeModal() {
    this.currentModal = null;
    this.backdrop.classList.remove('visible');
  }

  // Full Gamepad / Keyboard UI Navigation inside Modals & Dialogues!
  handleInput(input) {
    if (this.activeDialogue) {
      if (input.actionJustPressed('uiBack')) { this.closeDialogue(); return; }
      if (input.justPressed.has('Digit1') || input.actionJustPressed('uiConfirm')) { this.selectDialogueChoice(0); return; }
      if (input.justPressed.has('Digit2')) { this.selectDialogueChoice(1); return; }
      if (input.justPressed.has('Digit3')) { this.selectDialogueChoice(2); return; }
      return;
    }
    if (!this.currentModal) return;
    if (input.actionJustPressed('uiBack')) {
      this.closeModal();
      return;
    }

    const tabs = ['inventory', 'skills', 'craft', 'pets', 'cards', 'quests', 'map', 'multiplayer', 'save'];
    if (input.actionJustPressed('uiNextTab')) {
      const idx = (tabs.indexOf(this.currentModal) + 1) % tabs.length;
      this.openModal(tabs[idx]);
      return;
    }
    if (input.actionJustPressed('uiPrevTab')) {
      const idx = (tabs.indexOf(this.currentModal) - 1 + tabs.length) % tabs.length;
      this.openModal(tabs[idx]);
      return;
    }

    const focusables = [...this.bodyEl.querySelectorAll('button:not(:disabled)')];
    if (!focusables.length) return;
    if (this.focusIndex >= focusables.length) this.focusIndex = 0;
    if (input.actionJustPressed('uiDown') || input.actionJustPressed('uiRight')) {
      this.focusIndex = (this.focusIndex + 1) % focusables.length;
      this._applyFocus(focusables);
    } else if (input.actionJustPressed('uiUp') || input.actionJustPressed('uiLeft')) {
      this.focusIndex = (this.focusIndex - 1 + focusables.length) % focusables.length;
      this._applyFocus(focusables);
    } else if (input.actionJustPressed('uiConfirm')) {
      const target = focusables[this.focusIndex];
      if (target) target.click();
    }
  }

  _applyFocus(focusables) {
    focusables.forEach((b, i) => b.classList.toggle('focused', i === this.focusIndex));
    focusables[this.focusIndex]?.scrollIntoView({ block: 'nearest' });
  }

  render() {
    if (!this.currentModal) return;
    const navTabs = [
      ['inventory', '🎒 Gear'],
      ['skills', '★ Skills'],
      ['craft', '⚒ Craft'],
      ['pets', '🐾 Pets'],
      ['cards', '🃏 Cards'],
      ['quests', '📜 Quests'],
      ['map', '🗺 Map'],
      ['multiplayer', '🌐 Co-op/PvP'],
      ['save', '💾 Save Sync'],
    ];

    this.tabsEl.innerHTML = navTabs.map(([id, label]) => `
      <button class="btn ${this.currentModal === id ? 'btn-gold' : ''}" data-open-tab="${id}">${label}</button>
    `).join('');
    this.tabsEl.querySelectorAll('[data-open-tab]').forEach((b) => {
      b.addEventListener('click', () => this.openModal(b.getAttribute('data-open-tab')));
    });

    switch (this.currentModal) {
      case 'inventory': this._renderInventory(); break;
      case 'skills': this._renderSkills(); break;
      case 'craft': this._renderCraft(); break;
      case 'pets': this._renderPets(); break;
      case 'cards': this._renderCards(); break;
      case 'quests': this._renderQuests(); break;
      case 'map': this._renderMap(); break;
      case 'rift': this._renderRiftPortal(); break;
      case 'multiplayer': this._renderMultiplayer(); break;
      case 'save': this._renderSaveSync(); break;
      case 'ending': this._renderEnding(); break;
      default: this._renderInventory();
    }
  }

  _renderInventory() {
    const g = this.game;
    const stats = g.getPlayerStats();
    const itemStatsLine = (it) => {
      const parts = [];
      if (it.atk) parts.push(`ATK ${Math.round(it.atk * (1 + (it.upgrade || 0) * 0.14))}`);
      if (it.def) parts.push(`DEF ${Math.round(it.def * (1 + (it.upgrade || 0) * 0.14))}`);
      if (it.hp) parts.push(`HP +${Math.round(it.hp * (1 + (it.upgrade || 0) * 0.14))}`);
      if (it.mp) parts.push(`MP +${Math.round(it.mp * (1 + (it.upgrade || 0) * 0.14))}`);
      if (it.crit) parts.push(`CRIT +${Math.round(it.crit * 100)}%`);
      if (it.cdr) parts.push(`CDR +${Math.round(it.cdr * 100)}%`);
      if (it.leech) parts.push(`LEECH ${Math.round(it.leech * 100)}%`);
      return parts.join(' • ');
    };

    this.bodyEl.innerHTML = `
      <div class="grid-2">
        <div class="subcard">
          <h4>Hero Attributes (Level ${g.player.level})</h4>
          <div style="font-size:13px;line-height:1.7">
            <b>ATK:</b> ${stats.atk} &nbsp;|&nbsp; <b>DEF:</b> ${stats.def} &nbsp;|&nbsp; <b>CRIT:</b> ${Math.round(stats.crit * 100)}%<br>
            <b>Max HP:</b> ${stats.maxHp} &nbsp;|&nbsp; <b>Max MP:</b> ${stats.maxMp} &nbsp;|&nbsp; <b>CDR:</b> ${Math.round(stats.cdr * 100)}%<br>
            <b>Gold:</b> 🪙 ${g.player.gold}g &nbsp;|&nbsp; <b>Ember Shards:</b> ${g.quest.shards.length}/3 &nbsp;|&nbsp; <b>Rift Best:</b> T${g.stats.maxRiftTier}
          </div>
          <h4 style="margin-top:12px">Equipped Gear</h4>
          ${['weapon', 'armor', 'relic'].map((slot) => {
            const it = g.equipment[slot];
            if (!it) return `<div style="margin-bottom:6px">${slot.toUpperCase()}: Empty</div>`;
            return `<div class="subcard" style="margin-bottom:6px;padding:7px">
              <div class="rarity-${it.rarity}"><b>${it.icon} ${it.name}${it.upgrade ? ` +${it.upgrade}` : ''}</b> <small>(${slot})</small></div>
              <div style="font-size:11px;color:#c9c0db">${itemStatsLine(it)}</div>
              ${it.uniquePower ? `<div style="font-size:11px;color:#ffbe4f">★ ${it.uniquePower}</div>` : ''}
            </div>`;
          }).join('')}
        </div>
        <div class="subcard">
          <h4>Consumables & Oils</h4>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
            ${Object.values(CONSUMABLES).map((c) => {
              const qty = g.consumables[c.id] || 0;
              return `<button class="btn" ${qty <= 0 ? 'disabled' : ''} data-use-cons="${c.id}">${c.icon} ${c.name} (${qty})</button>`;
            }).join('')}
          </div>
          <h4>Materials Pouch</h4>
          <div style="display:flex;flex-wrap:wrap;gap:6px;font-size:12px;margin-bottom:10px">
            ${Object.values(MATERIALS).map((m) => `<span class="buff-pill">${m.icon} ${m.name}: <b>${g.materials[m.id] || 0}</b></span>`).join('')}
          </div>
          <h4>Backpack (${g.inventory.length})</h4>
          ${g.inventory.length === 0 ? '<p style="font-size:12px;color:#999">Defeat monsters, open chests, or forge gear to fill your backpack.</p>' : g.inventory.map((it) => `
            <div class="subcard" style="margin-bottom:6px;padding:7px;display:flex;justify-content:space-between;align-items:center;gap:8px">
              <div>
                <div class="rarity-${it.rarity}"><b>${it.icon} ${it.name}</b> <small>(${it.slot} Lv${it.level})</small></div>
                <div style="font-size:11px;color:#c9c0db">${itemStatsLine(it)}</div>
              </div>
              <div style="display:flex;gap:4px">
                <button class="btn btn-gold" data-equip="${it.id}">Equip</button>
                <button class="btn btn-danger" data-salvage="${it.id}">Salvage</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    this.bodyEl.querySelectorAll('[data-equip]').forEach((b) => b.addEventListener('click', () => { equipItem(g, b.getAttribute('data-equip')); this.render(); }));
    this.bodyEl.querySelectorAll('[data-salvage]').forEach((b) => b.addEventListener('click', () => { salvageItem(g, b.getAttribute('data-salvage')); this.render(); }));
    this.bodyEl.querySelectorAll('[data-use-cons]').forEach((b) => b.addEventListener('click', () => { useConsumable(g, b.getAttribute('data-use-cons')); this.render(); }));
  }

  _renderSkills() {
    const g = this.game;
    // SVG edges between Constellation stars
    const lines = [];
    for (const node of CONSTELLATION_NODES) {
      for (const reqId of node.req) {
        const parent = CONSTELLATION_NODES.find((n) => n.id === reqId);
        if (!parent) continue;
        const lit = g.constellation.includes(node.id) && g.constellation.includes(parent.id);
        lines.push(`<line x1="${parent.x}%" y1="${parent.y}%" x2="${node.x}%" y2="${node.y}%" stroke="${lit ? '#ffdf5e' : '#4a3d66'}" stroke-width="${lit ? 3 : 2}" />`);
      }
    }

    this.bodyEl.innerHTML = `
      <div class="grid-2">
        <div class="subcard">
          <h4>Socketed Active Skills & Support Runes</h4>
          <p style="font-size:12px;color:#b5aac9;margin-top:0">Swap any Active Skill or Support Rune freely to craft your build!</p>
          ${[0, 1, 2, 3].map((slot) => {
            const curSk = g.loadout.skills[slot];
            const curSup = g.loadout.supports[slot] || 'none';
            return `<div class="subcard" style="margin-bottom:8px;padding:8px">
              <div style="font-size:12px;font-weight:700;color:#ffe082;margin-bottom:4px">Slot ${slot + 1}</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
                <select data-skill-slot="${slot}">
                  ${Object.values(ACTIVE_SKILLS).map((s) => `<option value="${s.id}" ${s.id === curSk ? 'selected' : ''}>${s.icon} ${s.name} (${s.mana}m)</option>`).join('')}
                </select>
                <select data-sup-slot="${slot}">
                  ${Object.values(SUPPORT_RUNES).map((r) => `<option value="${r.id}" ${r.id === curSup ? 'selected' : ''}>${r.icon} ${r.name}</option>`).join('')}
                </select>
              </div>
              <div style="font-size:11px;color:#bfb5d4;margin-top:4px">${ACTIVE_SKILLS[curSk]?.desc} <i>(${SUPPORT_RUNES[curSup]?.desc})</i></div>
            </div>`;
          }).join('')}
        </div>
        <div class="subcard">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <h4 style="margin:0">Constellation Tree — <span style="color:#6cf0ff">${g.player.skillPoints} Points</span></h4>
            <button class="btn" id="btn-respec">Free Respec</button>
          </div>
          <div class="constellation-box">
            <svg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">${lines.join('')}</svg>
            ${CONSTELLATION_NODES.map((n) => {
              const unlocked = g.constellation.includes(n.id);
              const avail = canUnlockNode(g, n.id);
              return `<button class="star-node ${unlocked ? 'unlocked' : avail ? 'available' : ''} ${n.keystone ? 'keystone' : ''}"
                style="left:${n.x}%;top:${n.y}%" title="${n.name}: ${n.desc}" data-star="${n.id}">${n.icon}</button>`;
            }).join('')}
          </div>
          <div id="star-info" style="font-size:12px;margin-top:8px;color:#e5ddf5;min-height:36px">
            Click a glowing blue star to unlock it! Hover or tap any star to inspect its Keystone power.
          </div>
        </div>
      </div>
    `;

    this.bodyEl.querySelectorAll('[data-skill-slot]').forEach((sel) => {
      sel.addEventListener('change', () => {
        g.loadout.skills[Number(sel.getAttribute('data-skill-slot'))] = sel.value;
        g.saveAuto();
        this.render();
      });
    });
    this.bodyEl.querySelectorAll('[data-sup-slot]').forEach((sel) => {
      sel.addEventListener('change', () => {
        g.loadout.supports[Number(sel.getAttribute('data-sup-slot'))] = sel.value;
        g.saveAuto();
        this.render();
      });
    });
    this.bodyEl.querySelectorAll('[data-star]').forEach((btn) => {
      const nid = btn.getAttribute('data-star');
      const node = CONSTELLATION_NODES.find((n) => n.id === nid);
      btn.addEventListener('mouseenter', () => {
        const info = document.getElementById('star-info');
        if (info && node) info.innerHTML = `<b style="color:#ffdf5e">${node.name}</b>: ${node.desc}`;
      });
      btn.addEventListener('click', () => {
        if (unlockNode(g, nid)) {
          this.render();
        } else {
          const info = document.getElementById('star-info');
          if (info && node) info.innerHTML = `<b style="color:#ffdf5e">${node.name}</b>: ${node.desc} <span style="color:#ff8a80">(Need connected unlocked star & 1 point)</span>`;
        }
      });
    });
    document.getElementById('btn-respec')?.addEventListener('click', () => { respecConstellation(g); this.render(); });
  }

  _renderCraft() {
    const g = this.game;
    this.bodyEl.innerHTML = `
      <div class="grid-2">
        <div class="subcard">
          <h4>⚒ Orin's Forge & Tempering</h4>
          <p style="font-size:12px;color:#b8add0">Gold: <b>${g.player.gold}g</b> • Iron: <b>${g.materials.iron_ore || 0}</b> • Mythril: <b>${g.materials.mythril_ore || 0}</b> • Ember Dust: <b>${g.materials.ember_dust || 0}</b></p>
          <div style="margin-bottom:10px">
            ${['weapon', 'armor', 'relic'].map((slot) => {
              const it = g.equipment[slot];
              if (!it) return '';
              const costD = 1 + (it.upgrade || 0);
              const costG = 25 + (it.upgrade || 0) * 20;
              return `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;font-size:12px">
                <span class="rarity-${it.rarity}">${it.icon} ${it.name} +${it.upgrade || 0}</span>
                <button class="btn btn-gold" data-temper="${slot}">Temper (${costD}✨, ${costG}g)</button>
              </div>`;
            }).join('')}
          </div>
          <h4>Forge New Equipment</h4>
          ${forgeRecipes().map((r) => `
            <div class="subcard" style="margin-bottom:6px;padding:7px;display:flex;justify-content:space-between;align-items:center;gap:8px">
              <div>
                <b>${r.icon} ${r.name}</b>
                <div style="font-size:11px;color:#bfb5d4">${r.desc}</div>
                <div style="font-size:11px;color:#ffdf5e">Cost: ${r.gold}g + ${Object.entries(r.cost).map(([k, v]) => `${v} ${MATERIALS[k]?.name || k}`).join(', ')}</div>
              </div>
              <button class="btn btn-gold" data-forge="${r.id}">Forge</button>
            </div>
          `).join('')}
        </div>
        <div class="subcard">
          <h4>⚗ Lyra's Alchemy & Cooking</h4>
          <p style="font-size:12px;color:#b8add0">Emberroot: <b>${g.materials.emberroot || 0}</b> • Moonpetal: <b>${g.materials.moonpetal || 0}</b> • Trout: <b>${g.materials.fish_silver || 0}</b></p>
          ${Object.values(CONSUMABLES).map((c) => `
            <div class="subcard" style="margin-bottom:7px;padding:8px;display:flex;justify-content:space-between;align-items:center;gap:8px">
              <div>
                <b>${c.icon} ${c.name}</b> <small>(Owned: ${g.consumables[c.id] || 0})</small>
                <div style="font-size:11px;color:#bfb5d4">${c.desc}</div>
                <div style="font-size:11px;color:#7ff7ff">Needs: ${Object.entries(c.recipe).map(([k, v]) => `${v} ${MATERIALS[k]?.name || k}`).join(', ')}</div>
              </div>
              <div style="display:flex;gap:4px">
                <button class="btn btn-teal" data-brew="${c.id}">Brew</button>
                <button class="btn" ${(g.consumables[c.id] || 0) <= 0 ? 'disabled' : ''} data-use="${c.id}">Use</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    this.bodyEl.querySelectorAll('[data-temper]').forEach((b) => b.addEventListener('click', () => { temperEquipped(g, b.getAttribute('data-temper')); this.render(); }));
    this.bodyEl.querySelectorAll('[data-forge]').forEach((b) => b.addEventListener('click', () => { craftForgeRecipe(g, b.getAttribute('data-forge')); this.render(); }));
    this.bodyEl.querySelectorAll('[data-brew]').forEach((b) => b.addEventListener('click', () => { brewConsumable(g, b.getAttribute('data-brew')); this.render(); }));
    this.bodyEl.querySelectorAll('[data-use]').forEach((b) => b.addEventListener('click', () => { useConsumable(g, b.getAttribute('data-use')); this.render(); }));
  }

  _renderPets() {
    const g = this.game;
    const mode = this.subTab === 'battle' ? 'battle' : 'ranch';
    if (mode === 'battle' && !this.petBattle) {
      this.petBattle = startPetBattle(g, 1);
    }

    const activePet = g.pets.find((p) => p.id === g.activePetId) || g.pets[0];

    let content = '';
    if (mode === 'ranch') {
      const st = activePet ? getPetCombatStats(activePet) : null;
      content = `
        <div class="grid-2">
          <div class="subcard">
            <h4>Your Spirit Familiars (${g.pets.length})</h4>
            ${g.pets.map((p) => {
              const s = getPetCombatStats(p);
              const isAct = p.id === g.activePetId;
              return `<div class="subcard" style="margin-bottom:6px;padding:8px;border-color:${isAct ? '#ffdf5e' : '#3c3157'}">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <b>${s.displayName} ${p.evolved ? '★' : ''}</b>
                  <span class="buff-pill">Lv${p.level} • ${p.elem.toUpperCase()}</span>
                </div>
                <div style="font-size:11px;color:#bfb5d4;margin:4px 0">HP ${s.maxHp} • ATK ${s.atk} • DEF ${s.def} • Bond ${p.bond}/100 • Energy ${p.energy}%</div>
                <div style="font-size:11px;color:#7ff7ff;margin-bottom:6px">Companion Skill [Z]: ${s.skillDesc}</div>
                <button class="btn ${isAct ? 'btn-gold' : ''}" data-set-pet="${p.id}">${isAct ? 'Active Companion' : 'Set Active'}</button>
              </div>`;
            }).join('')}
          </div>
          <div class="subcard">
            <h4>Monster Rancher Training & Care</h4>
            ${activePet ? `
              <p style="font-size:12px;color:#e5ddf5">Training <b>${st.displayName}</b> — Energy: <b>${activePet.energy}%</b>, Bond: <b>${activePet.bond}/100</b></p>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
                <button class="btn btn-gold" data-train="atk">⚔ Strength Drill (+ATK)</button>
                <button class="btn btn-gold" data-train="hp">❤ Endurance Run (+HP)</button>
                <button class="btn btn-gold" data-train="def">🛡 Guard Spar (+DEF)</button>
              </div>
              <h4>Feed & Rest (Use Fish from Fishing!)</h4>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
                <button class="btn" data-feed="rest">💤 Rest (100% Energy)</button>
                <button class="btn btn-teal" data-feed="fish_silver">🐟 Silverfin (${g.materials.fish_silver || 0})</button>
                <button class="btn btn-teal" data-feed="fish_ember">🐠 Ember Koi (${g.materials.fish_ember || 0})</button>
                <button class="btn btn-teal" data-feed="fish_abyss">🐍 Abyssal Eel (${g.materials.fish_abyss || 0})</button>
              </div>
              ${!activePet.evolved ? `<button class="btn btn-gold" id="btn-evolve-pet">✨ Evolve into ${PET_SPECIES[activePet.speciesId].evolvedName} (Req: Lv3 or 40 Bond)</button>` : '<div class="buff-pill">★ Fully Evolved Master Familiar!</div>'}
              <hr style="border-color:#352b4a;margin:12px 0">
              <h4>🥚 Spirit Egg Hatchery</h4>
              <p style="font-size:11px;color:#bfb5d4;margin:4px 0 8px 0">Hatch a random unowned Spirit Familiar right at the Ranch! (80g + 2 Ember Dust)</p>
              <button class="btn btn-teal" id="btn-hatch-pet">🥚 Hatch Mystery Familiar (80g, 2✨)</button>
            ` : '<p>No pets yet!</p>'}
          </div>
        </div>
      `;
    } else {
      const b = this.petBattle;
      content = `
        <div class="subcard">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <h4 style="margin:0">⚔ Pet Battle Arena (Turn ${b.turn})</h4>
            <div style="display:flex;gap:5px">
              <button class="btn" data-new-pb="1">Tier 1</button>
              <button class="btn" data-new-pb="2">Tier 2</button>
              <button class="btn btn-gold" data-new-pb="3">Tier 3 Champion</button>
            </div>
          </div>
          <div class="grid-2" style="margin-bottom:10px">
            <div class="subcard">
              <b>${b.player.name} (${b.player.elem.toUpperCase()})</b>
              <div class="bar-row" style="margin-top:6px"><div class="bar-fill bar-st" style="width:${(b.player.hp / b.player.maxHp) * 100}%"></div><span class="bar-label">${b.player.hp}/${b.player.maxHp}</span></div>
            </div>
            <div class="subcard">
              <b>${b.enemy.name} (${b.enemy.elem.toUpperCase()})</b>
              <div class="bar-row" style="margin-top:6px"><div class="bar-fill bar-hp" style="width:${(b.enemy.hp / b.enemy.maxHp) * 100}%"></div><span class="bar-label">${b.enemy.hp}/${b.enemy.maxHp}</span></div>
            </div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px">
            ${b.over
              ? `<button class="btn btn-gold" data-new-pb="${b.tier}">Rematch Arena Tier ${b.tier}</button>`
              : b.player.moves.map((m, idx) => `<button class="btn btn-gold" ${b.player.cds[idx] > 0 ? 'disabled' : ''} data-pb-move="${idx}">${m.name}${b.player.cds[idx] > 0 ? ` (${b.player.cds[idx]}t)` : ''} — <small>${m.desc}</small></button>`).join('')}
          </div>
          <div style="font-size:12px;font-family:var(--font-mono);color:#d7cfe8;max-height:110px;overflow:auto">
            ${b.log.slice(0, 6).map((l) => `<div>• ${l}</div>`).join('')}
          </div>
        </div>
      `;
    }

    this.bodyEl.innerHTML = `
      <div style="display:flex;gap:8px;margin-bottom:10px">
        <button class="btn ${mode === 'ranch' ? 'btn-gold' : ''}" id="tab-pet-ranch">🏡 Pet Ranch & Training</button>
        <button class="btn ${mode === 'battle' ? 'btn-gold' : ''}" id="tab-pet-battle">⚔ Pet Battle Arena (Wins: ${g.stats.petWins || 0})</button>
      </div>
      ${content}
    `;

    document.getElementById('tab-pet-ranch')?.addEventListener('click', () => { this.subTab = 'ranch'; this.render(); });
    document.getElementById('tab-pet-battle')?.addEventListener('click', () => { this.subTab = 'battle'; this.petBattle = startPetBattle(g, 1); this.render(); });
    this.bodyEl.querySelectorAll('[data-set-pet]').forEach((b) => b.addEventListener('click', () => { g.activePetId = b.getAttribute('data-set-pet'); g.saveAuto(); this.render(); }));
    this.bodyEl.querySelectorAll('[data-train]').forEach((b) => b.addEventListener('click', () => { const r = trainPet(g, g.activePetId, b.getAttribute('data-train')); g.showToast(r.msg); this.render(); }));
    this.bodyEl.querySelectorAll('[data-feed]').forEach((b) => b.addEventListener('click', () => { const r = feedPet(g, g.activePetId, b.getAttribute('data-feed')); g.showToast(r.msg); this.render(); }));
    document.getElementById('btn-evolve-pet')?.addEventListener('click', () => { const r = evolvePet(g, g.activePetId); g.showToast(r.msg); this.render(); });
    document.getElementById('btn-hatch-pet')?.addEventListener('click', () => {
      if (g.player.gold < 80 || (g.materials.ember_dust || 0) < 2) {
        audio.play('error'); g.showToast('Need 80g and 2 Ember Dust to hatch a Spirit Egg!'); return;
      }
      const owned = new Set(g.pets.map((p) => p.speciesId));
      const pool = Object.keys(PET_SPECIES).filter((id) => !owned.has(id));
      const pickId = pool.length ? pool[Math.floor(Math.random() * pool.length)] : Object.keys(PET_SPECIES)[Math.floor(Math.random() * 6)];
      g.player.gold -= 80;
      g.materials.ember_dust -= 2;
      const np = createPetInstance(pickId, Math.max(1, g.player.level));
      g.pets.push(np);
      g.activePetId = np.id;
      audio.play('levelup');
      g.showToast(`Hatched a Spirit Familiar: ${np.name}!`);
      g.saveAuto();
      this.render();
    });
    this.bodyEl.querySelectorAll('[data-new-pb]').forEach((b) => b.addEventListener('click', () => { this.petBattle = startPetBattle(g, Number(b.getAttribute('data-new-pb'))); this.render(); }));
    this.bodyEl.querySelectorAll('[data-pb-move]').forEach((b) => b.addEventListener('click', () => { stepPetBattle(g, this.petBattle, Number(b.getAttribute('data-pb-move'))); this.render(); }));
  }

  _renderCards() {
    const g = this.game;
    const mode = this.subTab === 'deck' ? 'deck' : 'play';
    if (mode === 'play' && !this.tcgMatch) {
      this.tcgMatch = createCardMatch(g, 'mira');
      this.selectedCardIdx = 0;
    }

    let content = '';
    if (mode === 'play') {
      const m = this.tcgMatch;
      this.selectedCardIdx = Math.min(this.selectedCardIdx, Math.max(0, m.playerHand.length - 1));
      content = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px">
          <div><b>Crown & Ember</b> vs <b>${m.opponent.name}</b> • Turn ${m.turn}/${m.maxTurns}</div>
          <div style="display:flex;gap:4px">
            ${TCG_OPPONENTS.map((o) => `<button class="btn ${m.opponent.id === o.id ? 'btn-gold' : ''}" data-tcg-opp="${o.id}">${o.name.split(' ')[0]}</button>`).join('')}
          </div>
        </div>
        ${LANES.map((ln) => {
          const pp = lanePower(m.board.player[ln]);
          const ep = lanePower(m.board.enemy[ln]);
          return `<div class="tcg-lane">
            <div class="tcg-lane-head">
              <span>${ln.toUpperCase()} LANE (You: <b style="color:#7ff7ff">${pp}</b> vs Foe: <b style="color:#ff7b7b">${ep}</b>)</span>
              ${!m.over ? `<button class="btn btn-gold" style="padding:3px 9px;font-size:11px" data-play-lane="${ln}">Play Selected Card Here</button>` : ''}
            </div>
            <div style="font-size:11px;color:#ffb4b4;margin-bottom:4px">Foe: ${m.board.enemy[ln].map((c) => `${c.icon}${c.name}(${c.curPower})`).join(', ') || '—'}</div>
            <div style="font-size:11px;color:#baf9ff">You: ${m.board.player[ln].map((c) => `${c.icon}${c.name}(${c.curPower})`).join(', ') || '—'}</div>
          </div>`;
        }).join('')}
        <div class="subcard" style="margin-bottom:8px">
          <div style="font-size:12px;color:#ffdf5e;margin-bottom:6px">${m.over ? 'Match Finished!' : 'Select a card from your hand, then click a Lane above:'}</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${m.over
              ? `<button class="btn btn-gold" data-tcg-opp="${m.opponent.id}">Play Rematch</button>`
              : m.playerHand.map((cid, idx) => {
                  const c = TCG_CARDS[cid];
                  return `<button class="tcg-card ${idx === this.selectedCardIdx ? 'selected' : ''}" data-sel-card="${idx}">
                    <span class="rarity-${c.rarity}"><b>${c.icon} ${c.name}</b></span>
                    <span>PWR <b>${c.power}</b> • ${c.lane.toUpperCase()}</span>
                    <small style="color:#b8add0">${c.desc}</small>
                  </button>`;
                }).join('')}
          </div>
        </div>
        <div style="font-size:11px;font-family:var(--font-mono);color:#cfc6e3">
          ${m.log.slice(0, 4).map((l) => `<div>• ${l}</div>`).join('')}
        </div>
      `;
    } else {
      content = `
        <div class="subcard">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px">
            <h4 style="margin:0">Deck Builder (${g.tcg.deck.length}/10 cards) — Collection: ${g.tcg.collection.length}/${Object.keys(TCG_CARDS).length}</h4>
            <button class="btn btn-gold" id="btn-buy-booster">🎁 Buy Tavern Booster Pack (60g)</button>
          </div>
          <p style="font-size:12px;color:#b8add0">Click any unlocked card below to toggle it in your 10-card battle deck. Unlock rare Boss cards by defeating bosses, opening chests, and fishing!</p>
          <div class="grid-3">
            ${Object.values(TCG_CARDS).map((c) => {
              const owned = g.tcg.collection.includes(c.id);
              const inDeck = g.tcg.deck.includes(c.id);
              return `<div class="subcard" style="opacity:${owned ? 1 : 0.45};border-color:${inDeck ? '#ffdf5e' : '#3c3157'}">
                <div class="rarity-${c.rarity}"><b>${c.icon} ${c.name}</b> (${c.power})</div>
                <div style="font-size:11px;color:#7ff7ff">${c.lane.toUpperCase()}</div>
                <div style="font-size:11px;color:#bfb5d4;margin:4px 0">${c.desc}</div>
                ${owned ? `<button class="btn ${inDeck ? 'btn-gold' : ''}" data-toggle-deck="${c.id}">${inDeck ? 'In Deck ✓' : 'Add to Deck'}</button>` : '<small>Locked — Explore the Vale</small>'}
              </div>`;
            }).join('')}
          </div>
        </div>
      `;
    }

    this.bodyEl.innerHTML = `
      <div style="display:flex;gap:8px;margin-bottom:10px">
        <button class="btn ${mode === 'play' ? 'btn-gold' : ''}" id="tab-tcg-play">🃏 Play Match (Wins: ${g.stats.cardWins || 0})</button>
        <button class="btn ${mode === 'deck' ? 'btn-gold' : ''}" id="tab-tcg-deck">📚 Deck Builder (${g.tcg.deck.length}/10)</button>
      </div>
      ${content}
    `;

    document.getElementById('tab-tcg-play')?.addEventListener('click', () => { this.subTab = 'play'; this.render(); });
    document.getElementById('tab-tcg-deck')?.addEventListener('click', () => { this.subTab = 'deck'; this.render(); });
    document.getElementById('btn-buy-booster')?.addEventListener('click', () => {
      if (g.player.gold < 60) { audio.play('error'); g.showToast('Need 60g for a Tavern Booster Pack!'); return; }
      g.player.gold -= 60;
      const allIds = Object.keys(TCG_CARDS);
      const unowned = allIds.filter((id) => !g.tcg.collection.includes(id));
      const pulled = [];
      for (let i = 0; i < 2; i++) {
        const cid = unowned.length ? unowned.splice(Math.floor(Math.random() * unowned.length), 1)[0] : allIds[Math.floor(Math.random() * allIds.length)];
        if (!g.tcg.collection.includes(cid)) g.tcg.collection.push(cid);
        pulled.push(TCG_CARDS[cid].name);
      }
      audio.play('loot_legendary');
      g.showToast(`Booster Opened: ${pulled.join(' & ')}!`);
      g.saveAuto();
      this.render();
    });
    this.bodyEl.querySelectorAll('[data-tcg-opp]').forEach((b) => b.addEventListener('click', () => { this.tcgMatch = createCardMatch(g, b.getAttribute('data-tcg-opp')); this.selectedCardIdx = 0; this.render(); }));
    this.bodyEl.querySelectorAll('[data-sel-card]').forEach((b) => b.addEventListener('click', () => { this.selectedCardIdx = Number(b.getAttribute('data-sel-card')); this.render(); }));
    this.bodyEl.querySelectorAll('[data-play-lane]').forEach((b) => b.addEventListener('click', () => { playCardTurn(g, this.tcgMatch, this.selectedCardIdx, b.getAttribute('data-play-lane')); this.render(); }));
    this.bodyEl.querySelectorAll('[data-toggle-deck]').forEach((b) => b.addEventListener('click', () => {
      const cid = b.getAttribute('data-toggle-deck');
      const i = g.tcg.deck.indexOf(cid);
      if (i >= 0 && g.tcg.deck.length > 8) g.tcg.deck.splice(i, 1);
      else if (i === -1 && g.tcg.deck.length < 10) g.tcg.deck.push(cid);
      else g.showToast('Deck must contain 8–10 cards!');
      g.saveAuto();
      this.render();
    }));
  }

  _renderQuests() {
    const g = this.game;
    const q = MAIN_QUEST_STAGES[Math.min(g.quest.stage, MAIN_QUEST_STAGES.length - 1)];
    this.bodyEl.innerHTML = `
      <div class="grid-2">
        <div class="subcard">
          <h4>Chapter I: The Shattered Vale</h4>
          <div style="font-size:15px;font-weight:800;color:#ffe066">${q.title}</div>
          <p style="font-size:13px">${q.objective}</p>
          <p style="font-size:12px;color:#7ff7ff">💡 ${q.hint}</p>
          <div style="margin-top:8px">
            <b>Ember Shards Collected (${g.quest.shards.length}/3):</b>
            <div style="display:flex;gap:6px;margin-top:5px;flex-wrap:wrap">
              <span class="buff-pill">${g.quest.shards.includes('shard_woods') ? '🔥' : '○'} Glade Braziers</span>
              <span class="buff-pill">${g.quest.shards.includes('shard_marsh') ? '🔥' : '○'} Oakhart (Marsh)</span>
              <span class="buff-pill">${g.quest.shards.includes('shard_quarry') ? '🔥' : '○'} Varkos (Quarry)</span>
            </div>
          </div>
          <h4 style="margin-top:14px">Monster Contracts & Bounties</h4>
          ${BOUNTY_CONTRACTS.map((b) => {
            const prog = g.bounties.progress[b.id] || 0;
            const done = g.bounties.completed.includes(b.id);
            return `<div class="subcard" style="margin-bottom:6px;padding:7px">
              <b>${b.title}</b> ${done ? '<span style="color:#52db7f">✓ COMPLETED</span>' : `(${Math.min(prog, b.count)}/${b.count})`}
              <div style="font-size:11px;color:#bfb5d4">${b.desc} — Reward: ${b.rewardGold}g, ${b.rewardXp} XP</div>
            </div>`;
          }).join('')}
        </div>
        <div class="subcard">
          <h4>Witcher Bestiary & Weaknesses</h4>
          ${Object.values(ENEMY_TYPES).map((e) => {
            const kills = g.bestiary[e.id] || 0;
            return `<div class="subcard" style="margin-bottom:6px;padding:7px;opacity:${kills > 0 ? 1 : 0.65}">
              <b>${e.name}</b> <small>(Slain: ${kills})</small>
              <div style="font-size:11px;color:#ffdf5e">Family: ${e.family.toUpperCase()} • Weak to: <b>${e.weak.toUpperCase()}</b></div>
              <div style="font-size:11px;color:#bfb5d4">${e.lore}</div>
            </div>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  _renderMap() {
    const g = this.game;
    const shrines = g.overworld.props.filter((p) => p.type === 'shrine');
    this.bodyEl.innerHTML = `
      <div class="grid-2">
        <div class="subcard">
          <h4>Wayshrine Fast Travel</h4>
          <p style="font-size:12px;color:#b8add0">Discover Wayshrines across the Shattered Vale to fast travel instantly and refill flasks.</p>
          ${shrines.map((s) => {
            const unlocked = g.discoveredShrines.includes(s.shrineId);
            return `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px">
              <span>${unlocked ? '🔷' : '🔒'} ${s.label} (${s.x}, ${s.y})</span>
              <button class="btn ${unlocked ? 'btn-teal' : ''}" ${unlocked ? '' : 'disabled'} data-tp="${s.shrineId}">Fast Travel</button>
            </div>`;
          }).join('')}
          <hr style="border-color:#352b4a;margin:12px 0">
          <h4>Quick Landmarks</h4>
          <div style="font-size:12px;line-height:1.7;color:#cfc6e3">
            • <b>Havenbrook</b> (West): Safe hub, Forge, Alchemy, Pet Ranch, Tavern Cards, Rift Portal, Fishing Pier<br>
            • <b>Secret Moonlit Isle</b> (SW Lake): Activate <b>Astral Lantern [L]</b> to walk the Spectral Bridge!<br>
            • <b>Whispering Woods</b> (Center): 3-Brazier Fire Puzzle, Wolves & Goblins<br>
            • <b>Moonwell Marsh</b> (South): Wraiths, Spectral Shortcut & <b>Oakhart Mini-Boss</b><br>
            • <b>Ironridge Quarry</b> (North): Mythril Ore, Golems & <b>Varkos Mini-Boss</b><br>
            • <b>The Sunken Spire</b> (Far East): <b>Malakor Final Boss Sanctum</b>
          </div>
        </div>
        <div class="subcard" style="text-align:center">
          <h4>The Shattered Vale Overview</h4>
          <canvas id="big-map-canvas" width="280" height="280" style="width:100%;max-width:300px;image-rendering:pixelated;border:2px solid #594b7a;border-radius:6px"></canvas>
          <div style="margin-top:8px;display:flex;gap:6px;justify-content:center;flex-wrap:wrap">
            <button class="btn btn-gold" id="btn-open-rift">🌀 Enter Ashen Rift</button>
            <button class="btn" id="btn-toggle-tv">📺 Toggle TV / Big UI</button>
          </div>
        </div>
      </div>
    `;
    const bigCanvas = document.getElementById('big-map-canvas');
    if (bigCanvas) g.renderer.renderMinimap(bigCanvas, g);
    this.bodyEl.querySelectorAll('[data-tp]').forEach((b) => b.addEventListener('click', () => { g.teleportToShrine(b.getAttribute('data-tp')); this.closeModal(); }));
    document.getElementById('btn-open-rift')?.addEventListener('click', () => this.openModal('rift'));
    document.getElementById('btn-toggle-tv')?.addEventListener('click', () => {
      document.body.classList.toggle('tv-mode');
      g.showToast(`TV / 10-ft UI Mode: ${document.body.classList.contains('tv-mode') ? 'ON' : 'OFF'}`);
    });
  }

  _renderRiftPortal() {
    const g = this.game;
    const maxUnlocked = Math.max(1, g.stats.maxRiftTier + 1);
    this.bodyEl.innerHTML = `
      <div class="subcard">
        <h4>🌀 Endless Ashen Rifts (Roguelike Endgame Delves)</h4>
        <p style="font-size:13px;color:#d6cde8">Procedural multi-chamber roguelike dungeons with randomized Modifiers, Spectral Vaults, Elite Packs, and Rift Guardians! Guaranteed Rare/Legendary loot on Guardian clear.</p>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">
          ${[1, 2, 3, 4, 5, maxUnlocked].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b).map((tier) => `
            <button class="btn ${tier === maxUnlocked ? 'btn-gold' : 'btn-teal'}" data-enter-rift="${tier}">Enter Rift Tier ${tier}</button>
          `).join('')}
        </div>
      </div>
    `;
    this.bodyEl.querySelectorAll('[data-enter-rift]').forEach((b) => b.addEventListener('click', () => {
      g.enterRift(Number(b.getAttribute('data-enter-rift')));
      this.closeModal();
    }));
  }

  _renderMultiplayer() {
    const g = this.game;
    this.bodyEl.innerHTML = `
      <div class="grid-2">
        <div class="subcard">
          <h4>🎮 Local Couch Co-op (Shared Screen)</h4>
          <p style="font-size:12px;color:#bfb5d4">Play together on the same PC or TV! Player 2 uses <b>Gamepad #2</b> (or Numpad 8456 + 0/7/9) and shares the dynamic camera.</p>
          <button class="btn btn-gold" id="btn-couch-coop">${g.player2.active ? 'Remove Player 2' : 'Spawn Player 2 (Join Couch Co-op)'}</button>
          <hr style="border-color:#352b4a;margin:12px 0">
          <h4>⚔ PvP Arena Trials</h4>
          <p style="font-size:12px;color:#bfb5d4">Test your build in real-time combat against an AI Shadow Champion solo, or duel peers in a PvP WebRTC Room!</p>
          <button class="btn btn-danger" id="btn-solo-pvp">Enter Solo PvP Duel Arena</button>
        </div>
        <div class="subcard">
          <h4>🌐 Online WebRTC Multiplayer (Trystero P2P)</h4>
          <p style="font-size:12px;color:#7ff7ff">Status: <b>${g.mp.statusText}</b> (${g.remotePeers.size} remote peers)</p>
          <input type="text" id="mp-room-input" value="${g.mp.roomId || 'VALE'}" placeholder="Enter 4-letter Room Code (e.g. VALE)" style="margin-bottom:8px" />
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
            <button class="btn btn-gold" id="btn-mp-coop">Join Co-op Room</button>
            <button class="btn btn-danger" id="btn-mp-pvp">Join PvP Room</button>
            ${g.mp.mode !== 'offline' ? '<button class="btn" id="btn-mp-leave">Disconnect</button>' : ''}
          </div>
          ${g.mp.mode !== 'offline' ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn btn-teal" id="btn-mp-emote">Wave Emote 👋</button>
              <button class="btn btn-teal" id="btn-mp-sync-save">Send Save to Room 📡</button>
            </div>
          ` : '<p style="font-size:11px;color:#a89ec2">Open this game in two browser tabs or two devices with the same Room Code to explore and battle together!</p>'}
        </div>
      </div>
    `;
    document.getElementById('btn-couch-coop')?.addEventListener('click', () => { g.mp.toggleCouchCoop(); this.render(); });
    document.getElementById('btn-solo-pvp')?.addEventListener('click', () => { g.startArenaDuel(); this.closeModal(); });
    document.getElementById('btn-mp-coop')?.addEventListener('click', async () => {
      const code = document.getElementById('mp-room-input')?.value || 'VALE';
      await g.mp.joinRoom(code, false);
      this.render();
    });
    document.getElementById('btn-mp-pvp')?.addEventListener('click', async () => {
      const code = document.getElementById('mp-room-input')?.value || 'VALE';
      await g.mp.joinRoom(code, true);
      this.render();
    });
    document.getElementById('btn-mp-leave')?.addEventListener('click', () => { g.mp.leaveRoom(); this.render(); });
    document.getElementById('btn-mp-emote')?.addEventListener('click', () => {
      g.mp.broadcastAction({ kind: 'emote', text: '👋 Hail, Seeker!' });
      g.addFloatText(g.player.x, g.player.y, '👋 Hail!', '#80e5ff', true);
    });
    document.getElementById('btn-mp-sync-save')?.addEventListener('click', () => g.mp.sendSaveToRoom());
  }

  _renderSaveSync() {
    const g = this.game;
    const code = exportSaveCode(g);
    const slots = listSaveSlots();
    this.bodyEl.innerHTML = `
      <div class="grid-2">
        <div class="subcard">
          <h4>Local Save Slots (Auto-saved)</h4>
          ${slots.map((s) => `
            <div class="subcard" style="margin-bottom:6px;padding:7px;display:flex;justify-content:space-between;align-items:center">
              <div style="font-size:12px">
                <b>Slot ${s.slot + 1}</b> ${s.slot === g.saveSlot ? '(Active)' : ''}<br>
                ${s.empty ? 'Empty' : `Lv${s.level} • ${s.gold}g • Rift T${s.maxRift}`}
              </div>
              <div style="display:flex;gap:4px">
                <button class="btn btn-gold" data-save-slot="${s.slot}">Save</button>
                <button class="btn" ${s.empty ? 'disabled' : ''} data-load-slot="${s.slot}">Load</button>
              </div>
            </div>
          `).join('')}
          ${g.pendingIncomingSave ? `
            <div class="subcard" style="border-color:#6cf0ff;margin-top:8px">
              <b>📡 Incoming P2P Save from ${g.pendingIncomingSave.from}</b>
              <button class="btn btn-teal" id="btn-apply-p2p-save" style="margin-top:6px">Apply Received Save</button>
            </div>
          ` : ''}
          <hr style="border-color:#352b4a;margin:10px 0">
          <h4>Display, Audio &amp; Controls</h4>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            <button class="btn" id="btn-opt-music">🎵 Music: ${audio.musicEnabled ? 'ON' : 'OFF'}</button>
            <button class="btn" id="btn-opt-tv">📺 TV Big UI: ${document.body.classList.contains('tv-mode') ? 'ON' : 'OFF'}</button>
            <button class="btn" id="btn-opt-touch">📱 Touch Pad: ${g.input.touch.active ? 'ON' : 'AUTO'}</button>
          </div>
        </div>
        <div class="subcard">
          <h4>Transfer Save Between Devices</h4>
          <p style="font-size:12px;color:#bfb5d4">Copy your checksummed Save Code, share a direct Link, download a <code>.ashen.json</code> file, or push over WebRTC Room!</p>
          <textarea id="save-code-out" rows="3" readonly>${code}</textarea>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin:7px 0 12px 0">
            <button class="btn btn-gold" id="btn-copy-save">📋 Copy Code</button>
            <button class="btn btn-teal" id="btn-copy-link">🔗 Copy Share URL</button>
            <button class="btn" id="btn-dl-save">⬇ Download File</button>
          </div>
          <h4>Import Save Code or File</h4>
          <textarea id="save-code-in" rows="2" placeholder="Paste ASHEN1:... code or JSON here"></textarea>
          <div style="display:flex;gap:6px;margin-top:6px;align-items:center;flex-wrap:wrap">
            <button class="btn btn-gold" id="btn-import-save">Import Save Code</button>
            <input type="file" id="save-file-in" accept=".json" style="width:auto;font-size:11px" />
          </div>
        </div>
      </div>
    `;

    this.bodyEl.querySelectorAll('[data-save-slot]').forEach((b) => b.addEventListener('click', () => {
      const slot = Number(b.getAttribute('data-save-slot'));
      g.saveSlot = slot;
      saveToSlot(g, slot);
      g.showToast(`Saved to Slot ${slot + 1}!`);
      this.render();
    }));
    this.bodyEl.querySelectorAll('[data-load-slot]').forEach((b) => b.addEventListener('click', () => {
      const slot = Number(b.getAttribute('data-load-slot'));
      const data = loadFromSlot(slot);
      if (data) { g.applyLoadedSave(data); g.saveSlot = slot; this.closeModal(); }
    }));
    document.getElementById('btn-copy-save')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(code).catch(() => {});
      g.showToast('Save Code copied to clipboard!');
    });
    document.getElementById('btn-copy-link')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(buildShareLink(g)).catch(() => {});
      g.showToast('Direct Save Transfer URL copied!');
    });
    document.getElementById('btn-dl-save')?.addEventListener('click', () => downloadSaveFile(g));
    document.getElementById('btn-import-save')?.addEventListener('click', () => {
      const raw = document.getElementById('save-code-in')?.value;
      try {
        const parsed = parseSaveCode(raw);
        g.applyLoadedSave(parsed);
        g.saveAuto();
        this.closeModal();
      } catch (err) {
        g.showToast(`Import failed: ${err.message}`);
      }
    });
    document.getElementById('save-file-in')?.addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = parseSaveCode(String(reader.result));
          g.applyLoadedSave(parsed);
          g.saveAuto();
          this.closeModal();
        } catch (err) {
          g.showToast(`File import failed: ${err.message}`);
        }
      };
      reader.readAsText(file);
    });
    document.getElementById('btn-apply-p2p-save')?.addEventListener('click', () => {
      if (g.pendingIncomingSave) {
        g.applyLoadedSave(g.pendingIncomingSave.data);
        g.pendingIncomingSave = null;
        this.closeModal();
      }
    });
    document.getElementById('btn-opt-music')?.addEventListener('click', () => {
      audio.unlock();
      audio.setMusicEnabled(!audio.musicEnabled);
      this.render();
    });
    document.getElementById('btn-opt-tv')?.addEventListener('click', () => {
      document.body.classList.toggle('tv-mode');
      this.render();
    });
    document.getElementById('btn-opt-touch')?.addEventListener('click', () => {
      g.input.touch.active = !g.input.touch.active;
      this.render();
    });
  }

  _renderEnding() {
    const g = this.game;
    this.bodyEl.innerHTML = `
      <div class="subcard" style="text-align:center;padding:20px">
        <h2 style="color:#ffdf5e;margin:0">👑 CHAPTER I COMPLETE: THE SHATTERED VALE 👑</h2>
        <p style="font-size:14px;max-width:560px;margin:12px auto;line-height:1.6">
          Malakor, Vessel of the Ashen Crown, has fallen. The Hearthfire of Havenbrook burns bright again,
          and your legend echoes across the Vale! Your journey now continues in the <b>Endless Endgame</b>.
        </p>
        <div class="grid-3" style="margin:16px 0">
          <div class="subcard"><b>Hero Level</b><div style="font-size:22px;color:#ffdf5e">${g.player.level}</div></div>
          <div class="subcard"><b>Monsters Slain</b><div style="font-size:22px;color:#7ff7ff">${g.stats.kills || 0}</div></div>
          <div class="subcard"><b>Cards / Pets / Fish</b><div style="font-size:18px;color:#a3f7b5">${g.tcg.collection.length} / ${g.pets.length} / ${g.stats.fishCaught || 0}</div></div>
        </div>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button class="btn btn-gold" id="btn-end-rift">🌀 Enter Endless Ashen Rifts</button>
          <button class="btn btn-teal" id="btn-end-continue">Continue Exploring the Vale</button>
        </div>
      </div>
    `;
    document.getElementById('btn-end-rift')?.addEventListener('click', () => { g.enterRift(1); this.closeModal(); });
    document.getElementById('btn-end-continue')?.addEventListener('click', () => this.closeModal());
  }
}
