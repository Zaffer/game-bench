// Complete Self-Contained Chapter I Story: "The Shattered Vale" + Side Contracts + Endgame Progression

export const MAIN_QUEST_STAGES = [
  {
    id: 'q0_welcome',
    title: 'Awakening in Havenbrook',
    objective: 'Speak with Elder Rowan in Havenbrook Square.',
    hint: 'Walk north-east in Havenbrook or press [E] near Elder Rowan.',
    targetNpc: 'elder_rowan',
  },
  {
    id: 'q1_woods',
    title: 'Shadows in the Glade',
    objective: 'Clear 3 monsters in Whispering Woods & discover the Glade Shrine.',
    hint: 'Head east across the wooden bridge into Whispering Woods. Try Parrying (Right-Click / T / LB) or Cinder Slash (1 / Q)!',
  },
  {
    id: 'q2_shards',
    title: 'The Three Ember Shards',
    objective: 'Recover the 3 Ember Shards: Marsh Boss, Quarry Boss, and the Glade Brazier Puzzle.',
    hint: '1) Light all 3 Braziers in Whispering Woods with Cinder Slash (1). 2) Slay Oakhart in Moonwell Marsh (South). 3) Slay Varkos in Ironridge Quarry (North-East).',
  },
  {
    id: 'q3_spire',
    title: 'The Sunken Spire',
    objective: 'Enter the Sunken Spire (Far East) and defeat Malakor, Vessel of the Ashen Crown.',
    hint: 'Brew Spectral Oil at Lyra the Alchemist, upgrade gear at Orin the Smith, and march east into the Sunken Spire!',
  },
  {
    id: 'q4_epilogue',
    title: 'Crownless Dawn',
    objective: 'Return to Elder Rowan to rekindle the Hearthfire & unlock Endless Ashen Rifts!',
    hint: 'Fast travel to Havenbrook via Map [M] and speak with Elder Rowan.',
    targetNpc: 'elder_rowan',
  },
  {
    id: 'q5_endgame',
    title: 'Endgame: Endless Ashen Rifts',
    objective: 'Conquer escalating Ashen Rifts, master Pet & Card Leagues, and challenge PvP Arena!',
    hint: 'Step through the Violet Rift Portal in Havenbrook, duel in the Arena, or invite friends via Multiplayer!',
  },
];

export const BOUNTY_CONTRACTS = [
  {
    id: 'bounty_wolves', title: 'Contract: Timber Pack', targetType: 'wolf', count: 3,
    rewardGold: 85, rewardXp: 110, rewardMat: { id: 'ember_dust', qty: 2 },
    desc: 'Slay 3 Timber Direwolves prowling the Whispering Woods.',
  },
  {
    id: 'bounty_wraiths', title: 'Contract: Veil Haunting', targetType: 'wraith', count: 3,
    rewardGold: 120, rewardXp: 150, rewardMat: { id: 'moonpetal', qty: 3 },
    desc: 'Banish 3 Veil Wraiths in Moonwell Marsh (use your Astral Lantern [L]!).',
  },
  {
    id: 'bounty_golems', title: 'Contract: Rogue Sentinels', targetType: 'golem', count: 2,
    rewardGold: 150, rewardXp: 190, rewardMat: { id: 'mythril_ore', qty: 2 },
    desc: 'Dismantle 2 Runestone Golems in Ironridge Quarry.',
  },
  {
    id: 'bounty_fish', title: 'Leisure: Angler of Havenbrook', special: 'fish', count: 2,
    rewardGold: 95, rewardXp: 90, rewardCard: 'golden_koi',
    desc: 'Catch 2 fish at any shimmering Fishing Dock. Relax and enjoy the waters!',
  },
];

export function getNpcDialogue(npcId, game) {
  const stage = game.quest.stage;
  const shards = game.quest.shards.length;

  switch (npcId) {
    case 'elder_rowan':
      if (stage === 0) {
        return {
          speaker: 'Elder Rowan',
          portrait: 'npc_elder',
          text: 'At last, an Ashen Seeker wakes! Last night the Ashen Crown shattered atop the Sunken Spire. Three Ember Shards rained across our Vale, twisting beasts and awakening ancient stone.',
          choices: [
            {
              label: 'I will restore the Vale. Where do I begin?',
              action: () => {
                game.advanceQuest(1);
                game.addLog('Quest Updated: Head east into Whispering Woods!');
                game.giveItemMaterial('spirit_bell', 2);
                game.showToast('Received 2x Spirit Bells & Astral Lantern!');
              },
            },
            {
              label: 'Tell me about the Astral Lantern [L].',
              action: () => {
                game.advanceQuest(1);
                game.showToast('Press [L] (or D-Pad Up) to toggle Spectral Vision — reveals hidden bridges & chests!');
              },
            },
          ],
        };
      }
      if (stage === 1) {
        return {
          speaker: 'Elder Rowan',
          portrait: 'npc_elder',
          text: `Head east across the bridge into Whispering Woods (${game.quest.woodsKills}/3 monsters cleared). Also seek the Glade Wayshrine to attune fast travel.`,
          choices: [{ label: 'On my way!', action: () => {} }],
        };
      }
      if (stage === 2) {
        return {
          speaker: 'Elder Rowan',
          portrait: 'npc_elder',
          text: `You hold ${shards}/3 Ember Shards. Seek the remaining shards: light the 3 ancient braziers in Whispering Woods with fire, quell Oakhart in Moonwell Marsh (south), and shatter Varkos in Ironridge Quarry (north-east).`,
          choices: [
            { label: 'I will bring back every Shard.', action: () => {} },
            { label: 'Open World Map [M]', action: () => game.ui.openModal('map') },
          ],
        };
      }
      if (stage === 3) {
        return {
          speaker: 'Elder Rowan',
          portrait: 'npc_elder',
          text: 'All three Ember Shards resonate as one! The gate to the Sunken Spire in the far east now yields to you. Face Malakor, Vessel of the Ashen Crown—and prepare well with Orin and Lyra first.',
          choices: [{ label: 'Malakor falls today.', action: () => {} }],
        };
      }
      if (stage === 4) {
        return {
          speaker: 'Elder Rowan',
          portrait: 'npc_elder',
          text: 'You did it! The crimson haze lifts from the Shattered Vale, and Havenbrook breathes free once more! Take this Mythic Relic—and should your spirit crave greater trials, the Endless Ashen Rifts now stir by the western portal.',
          choices: [
            {
              label: 'Accept the Crownless Dawn & Unlock Endgame!',
              action: () => {
                game.completeChapterEpilogue();
              },
            },
          ],
        };
      }
      return {
        speaker: 'Elder Rowan',
        portrait: 'npc_elder',
        text: `The Vale thrives thanks to you, Champion! You have cleared Rift Tier ${game.stats.maxRiftTier}. Enter the Violet Portal for endless roguelike delves, or enjoy fishing, pets, cards, and arena duels.`,
        choices: [
          { label: 'Enter Ashen Rift Portal', action: () => game.enterRift(Math.max(1, game.stats.maxRiftTier + 1)) },
          { label: 'View Chapter Victory Summary', action: () => game.ui.openModal('ending') },
          { label: 'Farewell, Elder.', action: () => {} },
        ],
      };

    case 'smith_orin':
      return {
        speaker: 'Orin the Blacksmith',
        portrait: 'npc_smith',
        text: 'Bring me Iron, Mythril, or Ember Dust from your travels. I can forge fresh Rare & Legendary arms, temper your equipped gear, or salvage spare loot!',
        choices: [
          { label: 'Open Forge & Tempering', action: () => game.ui.openModal('craft', 'forge') },
          { label: 'Check Monster Bounties', action: () => game.ui.openModal('quests') },
          { label: 'Just passing by.', action: () => {} },
        ],
      };

    case 'alchemist_lyra':
      return {
        speaker: 'Lyra the Alchemist',
        portrait: 'npc_alchemist',
        text: 'Gather Moonpetal and Emberroot in the wilds—or fresh fish from the docks! A drop of Beastbane or Spectral Oil turns a deadly hunt into an art form.',
        choices: [
          { label: 'Open Alchemy & Cooking', action: () => game.ui.openModal('craft', 'alchemy') },
          { label: 'Refill Flasks (Free)', action: () => { game.refillFlasks(); game.showToast('Flasks refilled & wounds mended!'); } },
          { label: 'Thanks, Lyra.', action: () => {} },
        ],
      };

    case 'rancher_pip':
      return {
        speaker: 'Pip the Spirit Rancher',
        portrait: 'npc_rancher',
        text: 'Wild Spirit Familiars roam every biome! Weaken them and press [E] with a Spirit Bell—or train, feed, evolve, and duel your Familiars right here at the Ranch!',
        choices: [
          { label: 'Open Pet Ranch & Training', action: () => game.ui.openModal('pets', 'ranch') },
          { label: 'Challenge Pet Battle Arena!', action: () => game.ui.openModal('pets', 'battle') },
          { label: 'See you soon!', action: () => {} },
        ],
      };

    case 'barkeep_mira':
      return {
        speaker: 'Mira of the Hearth Tavern',
        portrait: 'npc_barkeep',
        text: 'Pull up a stool, Seeker! Care for a round of "Crown & Ember"? Build a 10-card deck, outwit challengers across 3 lanes, and win rare cards & gold—no adrenaline required!',
        choices: [
          { label: 'Play Crown & Ember (TCG)', action: () => game.ui.openModal('cards', 'play') },
          { label: 'Deck Builder & Collection', action: () => game.ui.openModal('cards', 'deck') },
          { label: 'Maybe later.', action: () => {} },
        ],
      };

    case 'arena_kael':
      return {
        speaker: 'Kael, Arena Master',
        portrait: 'npc_champion',
        text: 'Want to test your build against real rivals? Duel our Shadow Champions solo, invite a Couch Co-op partner, or connect via WebRTC Multiplayer for online Co-op & PvP!',
        choices: [
          { label: 'Solo PvP Trial (vs Shadow Champion)', action: () => game.startArenaDuel() },
          { label: 'WebRTC Multiplayer & Couch Co-op', action: () => game.ui.openModal('multiplayer') },
          { label: 'Not right now.', action: () => {} },
        ],
      };

    default:
      return {
        speaker: 'Traveler',
        portrait: 'npc_elder',
        text: 'Safe travels across the Shattered Vale.',
        choices: [{ label: 'Farewell.', action: () => {} }],
      };
  }
}
