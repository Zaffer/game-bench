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

// Locate pre-installed Playwright Chromium binary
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

  // 3. Test Movement, Petting, Combat Combo, Dash, Skill, Weapon Swap!
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.action('pet');
  });
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.moveTo(64, 80);
  });
  await page.waitForTimeout(1600);
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.stopMove();
    k.action('attack');
    k.action('skill');
    k.action('dash');
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(OUT_DIR, '03_birchwoods_action.png') });

  // 4. Test Couch Co-op Drop-in + Enclosed Walled Crucible Stone Ring PvP Duel!
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.addLocalCoopPlayer();
    k.startPvpDuel('champ_aldric');
  });
  await page.waitForTimeout(450);
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.action('attack');
    k.action('skill');
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(OUT_DIR, '04_coop_pvp_combat.png') });

  // 5. Exercise Every Key Modal Screen (Map, Forge, Cook/Farm, Pets + Spar, Defense + Build, Co-op, Pause)
  const modals = ['map', 'forge', 'cook', 'pets', 'defense', 'coop', 'pause'] as const;
  for (const m of modals) {
    await page.evaluate((name) => (window as any).KINDLEFELL.openModal(name), m);
    await page.waitForTimeout(200);
    await page.screenshot({ path: join(OUT_DIR, `modal_${m}.png`) });
  }

  // Test Pet Sparring & Building a Flame Turret + Launching Live Dusk-Tide Siege!
  await page.evaluate(() => (window as any).KINDLEFELL.openModal('defense'));
  await page.waitForTimeout(180);
  await page.click('[data-build="def_node_2:flametower"]');
  await page.waitForTimeout(150);
  await page.click('#btn-start-siege');
  await page.waitForTimeout(1100);
  await page.screenshot({ path: join(OUT_DIR, '09_siege_defense.png') });

  // 6. Play an actual turn of Sigil-Board TCG!
  await page.evaluate(() => (window as any).KINDLEFELL.startCardGame(1));
  await page.waitForTimeout(250);
  await page.click('[data-cell="4"]');
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(OUT_DIR, '05_sigil_board.png') });
  await page.evaluate(() => (window as any).KINDLEFELL.openModal(null));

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
  await page.screenshot({ path: join(OUT_DIR, '07_ultrawide.png') });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: join(OUT_DIR, '08_mobile.png') });

  const report = {
    fps: endState.state.fps,
    saveBytes: endState.state.saveBytes,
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
} finally {
  await browser.close();
  server.stop();
}
