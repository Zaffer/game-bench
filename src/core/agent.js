// First-Class AI Agent Control & Observation Interface (window.ASHEN_AGENT)
// Makes Ashen Crown effortlessly inspectable and playable by AI agents via deterministic structured state & action commands.

import { dist, normalize } from './math.js';
import { MAIN_QUEST_STAGES } from '../data/quests.js';
import { ACTIVE_SKILLS } from '../data/skills.js';
import { saveToSlot, loadFromSlot, getOwnStorageBytes } from './save.js';
import { trainPet, feedPet, evolvePet, startPetBattle, stepPetBattle } from '../systems/petSystem.js';
import { createCardMatch, playCardTurn, lanePower, LANES } from '../systems/cardGame.js';
import { equipItem, craftForgeRecipe, brewConsumable, useConsumable, unlockNode } from '../systems/progression.js';
import { plantCrop, waterPlot, harvestPlot, harvestAllReady, buildDefense, upgradeDefense, startDefenseWave } from '../systems/homestead.js';

export function attachAgentAPI(game) {
  const api = {
    version: '1.0',

    help() {
      return {
        description: 'Ashen Crown Agent API — inspect state via getState(), list valid actions via getActions(), execute commands via act(cmd).',
        commands: [
          'startNewGame()', 'continueGame()', 'moveTo(x, y)', 'moveDir(dx, dy, ms)', 'stop()',
          'attack()', 'dodge(dx, dy)', 'parry()', 'useSkill(slotIndex 0..3)', 'useFlask()',
          'toggleLantern()', 'usePetSkill()', 'interact(targetId?)', 'selectDialogue(index)',
          'reelFish()', 'openMenu(tab)', 'closeMenu()', 'teleportShrine(shrineId)',
          'equip(itemId)', 'unlockStar(nodeId)', 'craft(recipeId)', 'brew(consumableId)', 'useConsumable(consumableId)',
          'trainPet(drill)', 'feedPet(foodId)', 'evolvePet()', 'startPetBattle(tier)', 'petBattleMove(moveIdx)',
          'startCardMatch(opponentId)', 'playCard(handIdx, lane)', 'enterRift(tier)', 'startArenaDuel()',
          'plantCrop(plotId, cropId)', 'waterPlot(plotId)', 'harvestPlot(plotId)', 'harvestAll()',
          'buildDefense(padId, typeId)', 'upgradeDefense(padId)', 'startDefenseWave(waveNum?)',
          'toggleCouchCoop()', 'joinMultiplayer(roomCode, pvp?)', 'saveLocal(slot?)', 'loadLocal(slot?)', 'exitGame()',
        ],
      };
    },

    getState() {
      const p = game.player;
      const stats = game.getPlayerStats();
      const world = game.activeWorld;
      const biome = game.getCurrentBiome();
      const quest = MAIN_QUEST_STAGES[Math.min(game.quest.stage, MAIN_QUEST_STAGES.length - 1)];

      const nearbyEnemies = game.enemies
        .filter((e) => !e.dead && e.worldId === world.id)
        .map((e) => ({
          id: e.id, typeId: e.typeId, name: e.name, x: Number(e.x.toFixed(2)), y: Number(e.y.toFixed(2)),
          dist: Number(dist(p.x, p.y, e.x, e.y).toFixed(2)),
          hp: Math.ceil(e.hp), maxHp: e.maxHp, isBoss: e.isBoss, isElite: e.isElite,
          spectral: e.spectral, weak: e.weak, catchable: e.catchable && e.hp / e.maxHp < 0.65,
          windingUp: e.attackWindup > 0, parryable: e.attackWindup > 0 && e.attackParryable,
          staggered: e.staggerTimer > 0,
        }))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 12);

      const nearbyProps = world.props
        .filter((pr) => !pr.removed && (!pr.hidden || p.lanternOn) && ['shrine', 'chest', 'gather', 'fishing', 'brazier', 'portal', 'signpost'].includes(pr.type))
        .map((pr) => ({
          id: pr.id, type: pr.type, label: pr.label, x: pr.x, y: pr.y,
          dist: Number(dist(p.x, p.y, pr.x, pr.y).toFixed(2)),
          opened: pr.opened, lit: pr.lit, shrineId: pr.shrineId,
        }))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 12);

      const npcs = world.npcs.map((n) => ({
        id: n.id, name: n.name, x: n.x, y: n.y, dist: Number(dist(p.x, p.y, n.x, n.y).toFixed(2)),
      }));

      return {
        screen: game.titleOpen ? 'title' : game.ui.activeDialogue ? 'dialogue' : game.ui.currentModal ? `modal:${game.ui.currentModal}` : game.fishing?.active ? 'fishing' : 'playing',
        world: { id: world.id, name: world.name, biome: biome?.name, w: world.w, h: world.h },
        player: {
          x: Number(p.x.toFixed(2)), y: Number(p.y.toFixed(2)),
          hp: Math.ceil(p.hp), maxHp: stats.maxHp, mp: Math.floor(p.mp), maxMp: stats.maxMp,
          stamina: Math.floor(p.stamina), shield: p.shield, level: p.level, xp: p.xp,
          gold: p.gold, skillPoints: p.skillPoints, flasks: p.flasks, maxFlasks: stats.maxFlasks,
          lanternOn: p.lanternOn, atk: stats.atk, def: stats.def,
          skills: game.loadout.skills.map((sid, i) => ({ slot: i, id: sid, name: ACTIVE_SKILLS[sid]?.name, cd: Number((p.skillCds[i] || 0).toFixed(2)) })),
        },
        quest: {
          stage: game.quest.stage, title: quest.title, objective: quest.objective,
          shards: game.quest.shards, woodsKills: game.quest.woodsKills,
        },
        discoveredShrines: game.discoveredShrines,
        nearestInteract: game.nearestInteract ? { id: game.nearestInteract.id, label: game.nearestInteract.label || game.nearestInteract.name } : null,
        nearbyEnemies,
        nearbyProps,
        npcs,
        dialogue: game.ui.activeDialogue ? {
          speaker: game.ui.activeDialogue.speaker,
          text: game.ui.activeDialogue.text,
          choices: game.ui.activeDialogue.choices.map((c, i) => ({ index: i, label: c.label })),
        } : null,
        fishing: game.fishing?.active ? {
          cursor: Number(game.fishing.cursor.toFixed(3)),
          zoneStart: Number(game.fishing.zoneStart.toFixed(3)),
          zoneEnd: Number((game.fishing.zoneStart + game.fishing.zoneWidth).toFixed(3)),
          inZone: game.fishing.cursor >= game.fishing.zoneStart && game.fishing.cursor <= game.fishing.zoneStart + game.fishing.zoneWidth,
        } : null,
        petBattle: game.ui.petBattle ? {
          over: game.ui.petBattle.over, winner: game.ui.petBattle.winner, turn: game.ui.petBattle.turn,
          playerHp: game.ui.petBattle.player.hp, enemyHp: game.ui.petBattle.enemy.hp,
          moves: game.ui.petBattle.player.moves.map((m, i) => ({ index: i, name: m.name, cd: game.ui.petBattle.player.cds[i] })),
        } : null,
        cardMatch: game.ui.tcgMatch ? {
          over: game.ui.tcgMatch.over, winner: game.ui.tcgMatch.winner, turn: game.ui.tcgMatch.turn,
          hand: game.ui.tcgMatch.playerHand,
          lanes: Object.fromEntries(LANES.map((ln) => [ln, { player: lanePower(game.ui.tcgMatch.board.player[ln]), enemy: lanePower(game.ui.tcgMatch.board.enemy[ln]) }])),
        } : null,
        inventoryCount: game.inventory.length,
        materials: { ...game.materials },
        homestead: game.homestead ? {
          bestWave: game.homestead.bestWave,
          raidActive: game.homestead.raid.active,
          raidWave: game.homestead.raid.wave,
          plots: game.homestead.plots.map((pl) => ({ id: pl.id, crop: pl.crop, progress: Number((pl.progress || 0).toFixed(2)) })),
          defenses: game.homestead.defenses.map((d) => ({ id: d.id, type: d.type, level: d.level, hp: d.hp })),
        } : null,
        pets: game.pets.map((pt) => ({ id: pt.id, name: pt.name, level: pt.level, bond: pt.bond, evolved: pt.evolved })),
        multiplayer: { mode: game.mp.mode, roomId: game.mp.roomId, peers: game.remotePeers.size, couchCoop: game.player2.active },
        storageBytes: getOwnStorageBytes(),
        stats: { ...game.stats },
      };
    },

    getActions() {
      const st = this.getState();
      if (st.screen === 'title') return ['startNewGame', 'continueGame'];
      if (st.screen === 'dialogue') return st.dialogue.choices.map((c) => `selectDialogue(${c.index})`);
      if (st.screen === 'fishing') return ['reelFish'];
      const acts = ['moveTo', 'attack', 'dodge', 'parry', 'useSkill(0..3)', 'useFlask', 'toggleLantern', 'usePetSkill', 'openMenu'];
      if (st.nearestInteract) acts.unshift(`interact("${st.nearestInteract.id}")`);
      return acts;
    },

    act(command, ...args) {
      if (typeof command === 'object' && command !== null) {
        return this.act(command.action || command.cmd, ...(command.args || []));
      }
      switch (command) {
        case 'startNewGame': game.startNewGame(); return { ok: true };
        case 'continueGame': game.continueGame(); return { ok: true };
        case 'moveTo': {
          const [tx, ty] = args;
          game.player.moveTarget = { x: Number(tx), y: Number(ty) };
          return { ok: true, target: game.player.moveTarget };
        }
        case 'moveDir': {
          const [dx, dy, ms = 300] = args;
          const n = normalize(dx, dy);
          game.input.agentMove = { wx: n.x, wy: n.y, until: performance.now() + ms };
          return { ok: true };
        }
        case 'stop':
          game.player.moveTarget = null;
          game.input.agentMove = null;
          return { ok: true };
        case 'attack': return { ok: game.executeActionByName('attack') };
        case 'dodge': {
          const [dx = 1, dy = 0] = args;
          return { ok: game.executeActionByName('dodge', { x: dx, y: dy, active: true }) };
        }
        case 'parry': return { ok: game.executeActionByName('parry') };
        case 'useSkill': return { ok: game.executeActionByName(`skill${args[0] ?? 0}`) };
        case 'useFlask': return { ok: game.executeActionByName('flask') };
        case 'toggleLantern': return { ok: game.executeActionByName('lantern'), lanternOn: game.player.lanternOn };
        case 'usePetSkill': return { ok: game.executeActionByName('petSkill') };
        case 'interact': return { ok: game.triggerInteract(args[0]) };
        case 'selectDialogue': return { ok: game.ui.selectDialogueChoice(args[0] ?? 0) };
        case 'reelFish': return game.reelCurrentFish();
        case 'openMenu': game.ui.openModal(args[0] || 'inventory', args[1] || null); return { ok: true };
        case 'closeMenu': game.ui.closeModal(); game.ui.closeDialogue(); return { ok: true };
        case 'teleportShrine': return { ok: game.teleportToShrine(args[0]) };
        case 'equip': return { ok: equipItem(game, args[0]) };
        case 'unlockStar': return { ok: unlockNode(game, args[0]) };
        case 'craft': return { ok: craftForgeRecipe(game, args[0]) };
        case 'brew': return { ok: brewConsumable(game, args[0]) };
        case 'useConsumable': return { ok: useConsumable(game, args[0]) };
        case 'trainPet': return trainPet(game, game.activePetId, args[0] || 'atk');
        case 'feedPet': return feedPet(game, game.activePetId, args[0] || 'rest');
        case 'evolvePet': return evolvePet(game, game.activePetId);
        case 'startPetBattle':
          game.ui.petBattle = startPetBattle(game, args[0] || 1);
          game.ui.openModal('pets', 'battle');
          return { ok: true, battle: game.ui.petBattle };
        case 'petBattleMove':
          stepPetBattle(game, game.ui.petBattle, args[0] ?? 0);
          game.ui.render();
          return { ok: true, battle: game.ui.petBattle };
        case 'startCardMatch':
          game.ui.tcgMatch = createCardMatch(game, args[0] || 'mira');
          game.ui.openModal('cards', 'play');
          return { ok: true };
        case 'playCard':
          playCardTurn(game, game.ui.tcgMatch, args[0] ?? 0, args[1] || 'vanguard');
          game.ui.render();
          return { ok: true, over: game.ui.tcgMatch?.over, winner: game.ui.tcgMatch?.winner };
        case 'enterRift': game.enterRift(args[0] || 1); return { ok: true };
        case 'startArenaDuel': game.startArenaDuel(); return { ok: true };
        case 'plantCrop': return plantCrop(game, args[0] || 'plot_1', args[1] || 'sunwheat');
        case 'waterPlot': return waterPlot(game, args[0] || 'plot_1');
        case 'harvestPlot': return harvestPlot(game, args[0] || 'plot_0');
        case 'harvestAll': return { ok: true, count: harvestAllReady(game) };
        case 'buildDefense': return buildDefense(game, args[0] || 'pad_0', args[1] || 'turret_flame');
        case 'upgradeDefense': return upgradeDefense(game, args[0] || 'pad_1');
        case 'startDefenseWave': return startDefenseWave(game, args[0] || null);
        case 'toggleCouchCoop': return { ok: true, active: game.mp.toggleCouchCoop() };
        case 'joinMultiplayer': return game.mp.joinRoom(args[0] || 'VALE', !!args[1]);
        case 'saveLocal': {
          const slot = args[0] ?? game.saveSlot;
          return { ok: saveToSlot(game, slot), bytes: getOwnStorageBytes() };
        }
        case 'loadLocal': {
          const d = loadFromSlot(args[0] ?? game.saveSlot);
          if (!d) return { ok: false, error: 'Empty slot' };
          game.applyLoadedSave(d);
          return { ok: true };
        }
        case 'exitGame': game.exitGame(); return { ok: true };
        default:
          return { ok: false, error: `Unknown command: ${command}` };
      }
    },

    getMapSummary() {
      const w = game.activeWorld;
      return {
        id: w.id, name: w.name, width: w.w, height: w.h,
        player: { x: Number(game.player.x.toFixed(1)), y: Number(game.player.y.toFixed(1)) },
        shrines: w.props.filter((p) => p.type === 'shrine').map((s) => ({ id: s.shrineId, x: s.x, y: s.y, discovered: game.discoveredShrines.includes(s.shrineId) })),
        bosses: game.enemies.filter((e) => e.isBoss && e.worldId === w.id).map((b) => ({ id: b.typeId, name: b.name, x: b.x, y: b.y, alive: !b.dead })),
      };
    },
  };

  window.ASHEN_AGENT = api;
  return api;
}
