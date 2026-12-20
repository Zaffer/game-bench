// Story-completion record. Tiny on purpose: save.ts reads it for slot metadata, agent.ts reports it,
// and it must not import either of them (no cycles).
import { G } from '../core/game';

export const story = { completed: false, ending: '', at: 0 };

const TITLE_PLAIN = 'Gloamwick';
const TITLE_DONE = 'Gloamwick \u2014 STORY COMPLETE';
let installed = false;

function proclaim(): void {
  if (typeof document === 'undefined') return;
  const want = story.completed ? TITLE_DONE : TITLE_PLAIN;
  if (document.title !== want) document.title = want;
}

/** Registers the 'story-meta' save section and makes completion loud (title bar + console). Idempotent. */
export function initStoryMeta(): void {
  if (installed) return;
  installed = true;
  G.save.register('story-meta', {
    serialize: () => ({ completed: story.completed, ending: story.ending, at: story.at }),
    deserialize(data: unknown) {
      const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
      story.completed = d.completed === true;
      story.ending = typeof d.ending === 'string' ? d.ending : '';
      story.at = typeof d.at === 'number' ? d.at : 0;
      proclaim();
      if (story.completed) console.log('[gloamwick] MAIN STORY COMPLETE: ' + story.ending + ' (loaded from save)');
    },
    reset() { story.completed = false; story.ending = ''; story.at = 0; proclaim(); },
  });
  G.events.on('storyComplete', (p) => {
    const ending = p && typeof p.ending === 'string' && p.ending ? p.ending : 'unknown';
    const first = !story.completed;
    story.completed = true; story.ending = ending;
    if (first) story.at = Math.round(G.time.now);
    proclaim();
    console.log('[gloamwick] MAIN STORY COMPLETE: ' + ending);
    try { G.save.save(true); } catch { /* storage unavailable: the in-memory record still stands */ }
  });
}
