// GLOAMWICK story: data + interpreter. The runtime (src/story/runtime) wires this to the world.
export * from './types';
export * as dsl from './dsl';
export { SCRIPTS } from './scripts';
export { DIR, LEADS, LEAD_BY_ID, MAIN_LEADS } from './leads';
export { NPCS, NPC_BY_ID, PLACES, SPEAKERS, MAREN_AFTER } from './npcs';
export { ENDINGS, ENDING_BY_ID, CREDITS, RELIGHT_WAX } from './endings';
export { LORE, LORE_BY_ID, TIPS, BESTIARY, BESTIARY_BY_ID, BARKS } from './lore';
export type { BarkSet } from './lore';
export { initStory, storyApi, runScript, registerHook, advanceLead, resetStory, setObjectiveRefresher, test as testCond, leads, journal } from './runner';
