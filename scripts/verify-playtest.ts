import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright-core';

const DIST_DIR = join(process.cwd(), 'dist');
const OUT_DIR = join(process.cwd(), 'test-artifacts');
mkdirSync(OUT_DIR, { recursive: true });

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.md': 'text/markdown; charset=utf-8',
};

const server = Bun.serve({
  port: 0,
  fetch(req) {
    const url = new URL(req.url);
    let p = url.pathname === '/' ? '/index.html' : url.pathname;
    const full = join(DIST_DIR, p);
    if (!existsSync(full)) return new Response('Not found', { status: 404 });
    const data = readFileSync(full);
    return new Response(data, {
      headers: { 'Content-Type': MIME[extname(full)] ?? 'application/octet-stream' },
    });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}/`;
console.log(`[playtest] Serving dist/ at ${baseUrl}`);

const chromeCandidates = [
  '/home/james/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome',
  '/home/james/.cache/ms-playwright/chromium-1243/chrome-linux/chrome',
  '/home/james/.cache/ms-playwright/chromium_headless_shell-1243/chrome-linux64/chrome-headless-shell',
  '/home/james/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell',
];
const executablePath = chromeCandidates.find((p) => existsSync(p));
if (!executablePath) {
  console.error('[playtest] Could not find Chromium binary in /home/james/.cache/ms-playwright!');
  server.stop();
  process.exit(1);
}
console.log(`[playtest] Launching Chromium: ${executablePath}`);

const consoleErrors: string[] = [];
const pageErrors: string[] = [];

const browser = await chromium.launch({
  executablePath,
  headless: true,
  env: {
    ...process.env,
    XDG_CONFIG_HOME: '/tmp/kf-chrome-cfg',
    XDG_CACHE_HOME: '/tmp/kf-chrome-cache',
  },
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-crash-reporter', '--disable-gpu'],
});

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean((window as any).KINDLEFELL));
  await page.waitForTimeout(450);

  // 1. Title Screen
  await page.screenshot({ path: join(OUT_DIR, '01_title.png') });
  const s0 = await page.evaluate(() => (window as any).KINDLEFELL.getState());
  console.log('[playtest] Title state:', s0.screen, 'FPS:', s0.fps);

  // 2. Start Game -> Oakhaven Outpost
  await page.evaluate(() => (window as any).KINDLEFELL.startGame());
  await page.waitForTimeout(450);
  await page.screenshot({ path: join(OUT_DIR, '02_oakhaven.png') });

  // Verify touch controls do NOT bleed onto desktop!
  const desktopTouchVisible = await page.evaluate(() => {
    const el = document.getElementById('touch-root');
    if (!el) return false;
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && el.classList.contains('visible');
  });

  // 3. Test Petting + Real Birchwoods Combat against live enemy pack!
  await page.evaluate(() => (window as any).KINDLEFELL.action('pet'));
  await page.waitForTimeout(300);
  await page.evaluate(() => (window as any).KINDLEFELL.moveTo(68, 72));
  await page.waitForTimeout(2100);
  // Lock onto closest nearby enemy and engage!
  const birchTarget = await page.evaluate(() => {
    const st = (window as any).KINDLEFELL.getState();
    const e = st.nearbyEnemies[0];
    if (e) (window as any).KINDLEFELL.moveTo(e.x, e.y);
    return e ?? null;
  });
  if (birchTarget) {
    await page.waitForTimeout(1100);
  }
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.stopMove();
    k.action('attack');
    k.action('skill');
  });
  await page.waitForTimeout(180);
  await page.evaluate(() => (window as any).KINDLEFELL.action('dash'));
  await page.waitForTimeout(90);
  await page.screenshot({ path: join(OUT_DIR, '03_birchwoods_action.png') });

  // 4. Test Couch Co-op Drop-in + Crucible Stone Ring PvP Duel!
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.addLocalCoopPlayer();
    k.startPvpDuel('champ_aldric');
  });
  // Wait for 3-2-1 countdown to finish and combatants to engage!
  await page.waitForTimeout(2250);
  const pvpCheck = await page.evaluate(() => {
    const st = (window as any).KINDLEFELL.getState();
    const p1 = st.players[0];
    const p2 = st.players[1];
    const aldric = st.nearbyEnemies.find((e: any) => e.name.includes('Aldric'));
    const p2DistToAldric = p2 && aldric ? Math.hypot(p2.x - aldric.x, p2.y - aldric.y) : -1;
    return { playerCount: st.players.length, p1, p2, aldric, p2DistToAldric };
  });
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.action('attack');
    k.action('skill');
  });
  await page.waitForTimeout(180);
  await page.screenshot({ path: join(OUT_DIR, '04_coop_pvp_combat.png') });

  // Leave Crucible PvP cleanly via the real Pause modal button!
  await page.evaluate(() => (window as any).KINDLEFELL.openModal('pause'));
  await page.waitForTimeout(180);
  const leavePvpBtn = await page.$('#p-leave-pvp');
  if (leavePvpBtn) {
    await leavePvpBtn.click();
    await page.waitForTimeout(220);
  }
  await page.evaluate(() => (window as any).KINDLEFELL.openModal(null));

  // 5. Exercise Every Key Modal Screen (Map, Forge, Cook/Farm, Pets, Defense, Co-op, Pause)
  const modals = ['map', 'forge', 'cook', 'pets', 'defense', 'coop', 'pause'] as const;
  for (const m of modals) {
    await page.evaluate((name) => (window as any).KINDLEFELL.openModal(name), m);
    await page.waitForTimeout(220);
    await page.screenshot({ path: join(OUT_DIR, `modal_${m}.png`) });
  }

  // 5b. Test Playable Hearth-Kin Beast Sparring Ring!
  await page.evaluate(() => (window as any).KINDLEFELL.openModal('pets'));
  await page.waitForTimeout(220);
  const sparBtn = await page.$('[data-pet="pet_fox:spar"]');
  let petBattleStarted = false;
  if (sparBtn) {
    await sparBtn.click();
    await page.waitForTimeout(260);
    const moveBtn = await page.$('[data-pb="strike"]');
    if (moveBtn) {
      petBattleStarted = true;
      await moveBtn.click();
      await page.waitForTimeout(350);
    }
    await page.screenshot({ path: join(OUT_DIR, '10_pet_battle.png') });
    const closePb = await page.$('#pb-close');
    if (closePb) await closePb.click();
    await page.waitForTimeout(150);
  }

  // 5c. Test Base Defense node selection + Flame Turret & Watchtower build + Live Dusk-Tide Siege!
  await page.evaluate(() => (window as any).KINDLEFELL.openModal('defense'));
  await page.waitForTimeout(200);
  const selectNodeBtn = await page.$('[data-sel-node="def_node_2"]');
  if (selectNodeBtn) {
    await selectNodeBtn.click();
    await page.waitForTimeout(150);
  }
  const buildFlame = await page.$('[data-build="def_node_2:flametower"]');
  if (buildFlame) {
    await buildFlame.click();
    await page.waitForTimeout(150);
  }
  const selectNode1 = await page.$('[data-sel-node="def_node_1"]');
  if (selectNode1) {
    await selectNode1.click();
    await page.waitForTimeout(150);
  }
  const buildWatch = await page.$('[data-build="def_node_1:watchtower"]');
  if (buildWatch) {
    await buildWatch.click();
    await page.waitForTimeout(150);
  }
  await page.click('#btn-start-siege');
  await page.waitForTimeout(2600);
  await page.screenshot({ path: join(OUT_DIR, '09_siege_defense.png') });

  // 6. Play Sigil-Board TCG + hover capture preview!
  await page.evaluate(() => (window as any).KINDLEFELL.startCardGame(1));
  await page.waitForTimeout(250);
  await page.click('[data-cell="4"]');
  await page.waitForTimeout(850);
  // Hover an empty cell to verify live capture preview highlight
  const emptyCell = await page.$('[data-cell="3"]:not(.occupied)');
  if (emptyCell) {
    await emptyCell.hover();
    await page.waitForTimeout(120);
  }
  await page.screenshot({ path: join(OUT_DIR, '05_sigil_board.png') });
  await page.evaluate(() => (window as any).KINDLEFELL.openModal(null));

  // 6b. Walk northwest along the road to the Flooded Mill -> Live Mire-Matriarch Boss Fight!
  await page.evaluate(() => (window as any).KINDLEFELL.moveTo(42, 42));
  await page.waitForTimeout(4200);
  await page.evaluate(() => (window as any).KINDLEFELL.moveTo(22, 26));
  await page.waitForTimeout(4800);
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.stopMove();
    k.action('attack');
    k.action('skill');
  });
  await page.waitForTimeout(240);
  const bossState = await page.evaluate(() => {
    const st = (window as any).KINDLEFELL.getState();
    return {
      biome: st.biome,
      pos: st.players[0] ? [st.players[0].x, st.players[0].y] : null,
      bosses: st.nearbyEnemies.filter((e: any) => e.isBoss),
    };
  });
  await page.screenshot({ path: join(OUT_DIR, '11_boss_fight.png') });

  // 7. Test Main Story Completion Flow & Explicit Agent Notification!
  await page.evaluate(() => (window as any).KINDLEFELL.chooseEnding('rekindle'));
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(OUT_DIR, '06_story_complete.png') });
  const endState = await page.evaluate(() => {
    const banner = document.getElementById('story-complete-banner');
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i)!);
    return {
      state: (window as any).KINDLEFELL.getState(),
      bannerVisible: banner ? !banner.hidden : false,
      bannerText: banner?.textContent ?? '',
      storageKeys: keys,
    };
  });

  // 8. Test Ultrawide (2560x1080) and Mobile Portrait (390x844) Viewports!
  await page.evaluate(() => (window as any).KINDLEFELL.openModal(null));
  await page.setViewportSize({ width: 2560, height: 1080 });
  await page.waitForTimeout(350);
  const ultrawideTouchVisible = await page.evaluate(() => {
    const el = document.getElementById('touch-root');
    if (!el) return false;
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && el.classList.contains('visible');
  });
  await page.screenshot({ path: join(OUT_DIR, '07_ultrawide.png') });

  // Mobile context with hasTouch: true so touch controls actually activate cleanly on mobile!
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const mobilePage = await mobileCtx.newPage();
  mobilePage.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[mobile] ${msg.text()}`);
  });
  mobilePage.on('pageerror', (err) => pageErrors.push(`[mobile] ${String(err)}`));
  await mobilePage.goto(baseUrl, { waitUntil: 'networkidle' });
  await mobilePage.waitForFunction(() => Boolean((window as any).KINDLEFELL));
  await mobilePage.evaluate(() => (window as any).KINDLEFELL.startGame());
  await mobilePage.waitForTimeout(450);
  await mobilePage.screenshot({ path: join(OUT_DIR, '08_mobile.png') });
  await mobileCtx.close();

  const report = {
    fps: endState.state.fps,
    saveBytes: endState.state.saveBytes,
    desktopTouchVisible,
    ultrawideTouchVisible,
    pvpPlayerCount: pvpCheck.playerCount,
    pvpP2DistToAldric: Math.round(pvpCheck.p2DistToAldric * 100) / 100,
    petBattleStarted,
    bossEncountered: bossState.bosses.map((b: any) => b.name),
    storyCompleted: endState.state.storyCompleted,
    endingChoice: endState.state.endingChoice,
    bannerVisible: endState.bannerVisible,
    bannerText: endState.bannerText,
    storageKeys: endState.storageKeys,
    allKeysPrefixed: endState.storageKeys.every((k: string) => k.startsWith('kindlefell:')),
    consoleErrors,
    pageErrors,
  };
  writeFileSync(join(OUT_DIR, 'playtest-report.json'), JSON.stringify(report, null, 2));
  console.log('[playtest] REPORT:', JSON.stringify(report, null, 2));

  if (consoleErrors.length > 0 || pageErrors.length > 0) {
    console.error('[playtest] FAIL: runtime errors detected!');
    process.exitCode = 1;
  }
  if (!report.storyCompleted || !report.bannerVisible || !report.allKeysPrefixed) {
    console.error('[playtest] FAIL: contract verification failed!');
    process.exitCode = 1;
  }
  if (desktopTouchVisible || ultrawideTouchVisible) {
    console.error('[playtest] FAIL: touch controls bled onto desktop/ultrawide!');
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  server.stop();
}
