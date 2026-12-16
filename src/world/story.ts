import type { StoryState } from '../entities/types';

export function createInitialStory(): StoryState {
  return {
    millPurified: false,
    millValvesTurned: 0,
    thornwatchReclaimed: false,
    barrowUnlocked: false,
    barrowBraziersLit: 0,
    siegeTriggered: false,
    siegeActive: false,
    siegeCleared: false,
    siegeWave: 0,
    vesperDefeated: false,
    storyCompleted: false,
    endingChoice: 'none',
    cluesFound: [],
    riftDepth: 0,
    endlessSiegeBest: 0,
    pvpWins: 0,
    cardWins: 0,
  };
}

export function getResolvedAnomalyCount(s: StoryState): number {
  return (s.millPurified ? 1 : 0) + (s.thornwatchReclaimed ? 1 : 0) + (s.barrowUnlocked ? 1 : 0);
}

export function getDiegeticHint(s: StoryState): string {
  if (s.storyCompleted) {
    return s.endingChoice === 'rekindle'
      ? 'Endgame: Golden Hearth restored — delve the Ashen Rifts, test Oakhaven defenses, or master Sigil-Board & Arena.'
      : 'Endgame: Cinder-Crown claimed — conquer deeper Ashen Rifts, Endless Sieges, and Crucible Champions.';
  }
  if (s.vesperDefeated) {
    return 'Approach the Cracked Furnace-Heart in the Sunken Kiln to decide the valley’s fate.';
  }
  if (s.siegeActive) {
    return `DEFEND OAKHAVEN! Dusk-Tide Siege Wave ${s.siegeWave}/3 — fight alongside your defenses & Hearth-Kin!`;
  }
  const count = getResolvedAnomalyCount(s);
  if (count >= 2 && !s.siegeCleared) {
    return 'The Ash-Tide swells! Return to Oakhaven Hearthfire (or march straight east to the Sunken Kiln).';
  }
  if (s.siegeCleared) {
    return 'Oakhaven stands! March east to the Sunken Kiln Caldera and confront Vesper, the Cinder-Architect.';
  }
  const hints: string[] = [];
  if (!s.millPurified) hints.push('NW Flooded Mill (green silt)');
  if (!s.thornwatchReclaimed) hints.push('NE Thornwatch Bastion (red flares)');
  if (!s.barrowUnlocked) hints.push('SW Whispering Barrow (blue hum)');
  return `Follow the horizon smoke: ${hints.join(' · ')} — or fortify Oakhaven.`;
}
