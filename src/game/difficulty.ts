export const difficulty = {
  recruit: {
    damage: 0.63,
    projectile: 0.81,
    reload: 1.25,
    score: 0.75,
    note: 'Slower fire. Recover up to 60 HP after six seconds without taking damage.',
  },
  regular: {
    damage: 1,
    projectile: 1,
    reload: 1,
    score: 1,
    note: 'Standard enemy fire. Break crates for supplies and collect field medkits.',
  },
  veteran: {
    damage: 1.27,
    projectile: 1.29,
    reload: 0.81,
    score: 1.5,
    note: 'Faster, harder-hitting enemies. Scores earn a 50% bonus.',
  },
} as const
export type Difficulty = keyof typeof difficulty
