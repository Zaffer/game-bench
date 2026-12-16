import { KindlefellGame } from './game';

const game = new KindlefellGame();
game.init().catch((err) => {
  console.error('[Kindlefell] Failed to initialize:', err);
});
