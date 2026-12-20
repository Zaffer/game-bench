# Agent-playable game + long-running one-shot build: research notes

Sourced facts are cited [n]. Items marked (rec) are our design inferences from those facts, not quoted from a source.

## A. Making Gloamwick agent-playable (no cheating)

1. **Fixed-step sim decoupled from rAF.** Run the sim at 60 Hz fixed dt; expose `window.advanceTime(ms)` that runs `Math.max(1, Math.round(ms/(1000/60)))` update steps then renders once. This is the hook OpenAI's `develop-web-game` skill requires; without it automated tests are flaky [5].
2. **`window.render_game_to_text()`** returning concise JSON "with enough detail to play without seeing the visuals" [5]. (rec) Fairness rule: include only what a human sees on screen: entities inside the camera rect and not hidden by Gloam, HUD values, visible prompts/dialogue, enemy telegraph state (`windup`, ms until hit). Exclude AI internals, off-screen entities, RNG, unrevealed map. Include coordinate convention (origin, axis directions, tile size) and the player's facing.
3. **Step mode is mandatory, not optional.** VideoGameBench found model latency makes actions stale in real time; its "Lite" mode halts the emulator while the model decides. Even so, the best model completed 0.48% (real-time) / 1.6% (Lite) [3]. lmgame-Bench likewise pauses until the response arrives and takes actions as timed inputs (button held N frames) [3, secondary]. (rec) `?agent=1` freezes the sim until an action arrives; each action = `{buttons, stick, holdFrames}`; return new text state + screenshot after it.
4. **Same input path as humans.** (rec) Implement a virtual gamepad feeding the identical input-mapping layer as keyboard/Gamepad API, so agent play exercises the real code path (buffering, coyote windows, dodge i-frames). No teleport/godmode in the agent API; put those in a separate `window.__debug` for QA only.
5. **Macro actions for navigation.** Claude Plays Pokemon gave the model coordinate-based navigation: pick a visible on-screen coordinate, the tool presses buttons to get there; arbitrary cross-map destinations were not allowed. Tool results returned a screenshot plus an overlay of state parsed from memory; explicit location text was needed because the model otherwise invented successful zone transitions [4, secondary write-ups]. (rec) Offer `moveTo(screenX, screenY)` limited to visible, walkable points; always return `zone`, `pos`, and `lastActionResult` (`blocked`, `hit`, `missed`).
6. **Always-in-context memory.** In that harness, memory the model had to choose to read/write was underused; always-present memory worked better [4]. (rec) Ship an in-game journal (quests, known lamps, NPC facts) included in every observation. It is diegetic and helps humans too.
7. **Playwright driving.** `page.clock.install()` fakes `Date`, timers and `requestAnimationFrame` for the whole BrowserContext; call it before any other clock call; `runFor()` fires callbacks, `fastForward()` jumps [6]. (rec) Prefer our own `advanceTime` (deterministic, works with WebAudio/WebRTC stubs) and use the Playwright clock only as fallback. Capture console errors every step and fail on any [5].
8. **Look at the screenshots.** The skill requires the agent to open and inspect the latest screenshots, not just produce them [5]. Text state can pass while the canvas is black.
9. **AGENTS.md contents (rec):** one command to build/serve; URL flags (`?agent=1`, `?seed=`, `?skipIntro`); action schema with frame timings (dodge i-frames, attack windup); observation schema; controls table; win/fail conditions for the first 10 minutes; a 20-line example play loop; known limits.

## B. Long-running one-shot build

1. **Planner -> generator -> separate evaluator.** Solo run of a game-maker: 20 min, $9, core wiring broken (entities ignored input). Full harness: 6 h, $200, working. Planner prevents under-scoping [1].
2. **Evaluator plays the running app via Playwright** like a user, grades per criterion with a **hard threshold on each**; any criterion below threshold fails the round [1].
3. **Self-praise is the default.** Agents praise their own mediocre work; early QA "talked itself into approving" and tested superficially. A standalone evaluator is far easier to tune toward skepticism; calibrate its prompt against human judgment from its logs [1].
4. **Contract before code:** generator and evaluator agree on testable "done" criteria in files (one sprint had 27) [1].
5. **Feature list as JSON**, each entry `{category, description, steps, passes:false}`; agents may only flip `passes`; deleting/editing tests is forbidden. 200+ entries in the reference build. JSON is tampered with less than Markdown [2].
6. **Session start ritual:** read progress file + feature list, run `init.sh`, run a basic end-to-end smoke test *before* new work; end each session with a progress note and a clean, working tree [2].
7. **Context:** resets with structured handoff were needed for older models; newer ones ran one session with compaction [1]. Keep handoff files regardless; they are cheap.
8. **Judging rubric:** one isolated judge per dimension; grade outcome not path; allow "Unknown"; partial credit; multiple trials; read transcripts [7]. For pairwise comparison, judge both orders and treat disagreement as a tie (position bias is systematic, not noise) [8].
9. (rec) Blind judges: give them only the running build + rubric, never the builder's notes, commit messages or self-assessment; require evidence (screenshot, state dump, repro steps) per score.

## Pitfalls

- Marking features done from unit tests/curl; end-to-end browser testing caught what those missed [2].
- Browser-native `alert`/`confirm` are invisible to automation [2]; use DOM dialogs only.
- Text state richer than the screen = cheating and hides rendering bugs.
- Real-time-only agent mode: results measure latency, not the game [3].
- Sim tied to wall clock/rAF or `Math.random` unseeded: non-reproducible QA.
- Evaluator and generator sharing context, or one judge scoring all dimensions at once [1, 7].

## Sources

1. https://www.anthropic.com/engineering/harness-design-long-running-apps
2. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
3. https://arxiv.org/abs/2505.18134 (VideoGameBench); lmgame-Bench slides https://iclr.cc/media/iclr-2026/Slides/10007223.pdf
4. https://michaelyliu6.github.io/posts/claude-plays-pokemon ; https://www.lesswrong.com/posts/HyD3khBjnBhvsp8Gb/so-how-well-is-claude-playing-pokemon
5. https://skills.sh/openai/skills/develop-web-game (mirror of the OpenAI skill; upstream repo not checked directly)
6. https://playwright.dev/docs/clock
7. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
8. https://arxiv.org/html/2406.07791v9 ; https://arxiv.org/pdf/2504.03846
