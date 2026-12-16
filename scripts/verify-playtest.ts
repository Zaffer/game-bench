import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright-core';

const DIST_DIR = join(process.cwd(), 'dist');
const OUT_DIR = join(process.cwd(), 'test-artifacts');
const PROMO_DIR = join(process.cwd(), 'assets-promo');
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(PROMO_DIR, { recursive: true });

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
  // Compose iconic Promo Screen 1 (1280x720): Full Bram + Bram nameplate (100% clear of P2 HUD & top edge!) + Cottage + Hearthfire + Spaced Wardens + Pippin
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.addLocalCoopPlayer();
    k.moveTo(63.8, 65.0);
  });
  // Wait cleanly for drop-in toast (3.2s) to fade out, then snap a razor-clean sunlit Oakhaven shot!
  await page.waitForTimeout(3700);
  await page.evaluate(() => (window as any).KINDLEFELL.stopMove());
  await page.waitForTimeout(160);
  await page.screenshot({ path: join(PROMO_DIR, 'screen1.jpg'), type: 'jpeg', quality: 93 });

  const desktopTouchVisible = await page.evaluate(() => {
    const el = document.getElementById('touch-root');
    if (!el) return false;
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && el.classList.contains('visible');
  });

  // 3. Test Real A* Navigation South into Amber Birchwoods -> Live Squad Combat!
  await page.evaluate(() => (window as any).KINDLEFELL.moveTo(62, 92));
  let birchState: { biome: string; pos: number[] | null; foes: any[] } = { biome: '', pos: null, foes: [] };
  for (let step = 0; step < 36; step++) {
    await page.waitForTimeout(450);
    birchState = await page.evaluate(() => {
      const st = (window as any).KINDLEFELL.getState();
      return {
        biome: st.biome,
        pos: st.players[0] ? [st.players[0].x, st.players[0].y] : null,
        foes: st.nearbyEnemies.filter((e: any) => !e.name.includes('Stag')),
      };
    });
    if (birchState.biome === 'birchwoods' && birchState.pos && birchState.pos[1] > 83 && birchState.foes.length > 0 && birchState.foes[0].dist < 6.5) break;
    if (step === 14 && birchState.pos && birchState.pos[1] < 80) {
      await page.evaluate(() => (window as any).KINDLEFELL.moveTo(62, 93));
    }
  }
  const birchTarget = await page.evaluate(() => {
    const st = (window as any).KINDLEFELL.getState();
    const e = st.nearbyEnemies.find((x: any) => !x.name.includes('Stag')) ?? st.nearbyEnemies[0];
    if (e) (window as any).KINDLEFELL.moveTo(e.x - 0.8, e.y);
    return e ?? null;
  });
  if (birchTarget) await page.waitForTimeout(950);
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.stopMove();
    k.action('attack');
    k.action('skill');
  });
  await page.waitForTimeout(160);
  await page.evaluate(() => (window as any).KINDLEFELL.action('dash'));
  await page.waitForTimeout(110);
  await page.screenshot({ path: join(OUT_DIR, '03_birchwoods_action.png') });
  await page.screenshot({ path: join(OUT_DIR, '03_combat.png') });

  // 4. Test Crucible Stone Ring 2v2 Co-op PvP Duel vs Distinct Champions (Ser Aldric + Nyx!) -> LIVE Round 1 Mid-Clash Promo Screen 3!
  await page.evaluate(() => (window as any).KINDLEFELL.startPvpDuel('champ_aldric'));
  await page.waitForTimeout(1750);
  const pvpCheck = await page.evaluate(() => {
    const st = (window as any).KINDLEFELL.getState();
    const p2 = st.players[1];
    const aldric = st.nearbyEnemies.find((e: any) => e.name.includes('Aldric'));
    const pvpBotNames = st.nearbyEnemies.map((e: any) => e.name);
    const p2DistToAldric = p2 && aldric ? Math.hypot(p2.x - aldric.x, p2.y - aldric.y) : -1;
    // Step cleanly onto the upper arena lane facing Ser Aldric so P1 vs Aldric (north) and P2 vs Nyx (south) stay cleanly separated!
    if (aldric) (window as any).KINDLEFELL.moveTo(aldric.x - 2.2, aldric.y - 0.6);
    return { playerCount: st.players.length, p2DistToAldric, pvpBotNames };
  });
  await page.waitForTimeout(480);
  // Tap P2 split-keyboard movement briefly so P2 HUD shows live 'Warden P2' (no '(AI)' tag in storefront Screen 3!)
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(90);
  await page.keyboard.up('ArrowRight');
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.stopMove();
    k.action('attack');
    k.action('skill');
  });
  await page.waitForTimeout(175);
  await page.screenshot({ path: join(OUT_DIR, '04_coop_pvp_combat.png') });
  await page.screenshot({ path: join(OUT_DIR, '09_pvp.png') });
  await page.screenshot({ path: join(PROMO_DIR, 'screen3.jpg'), type: 'jpeg', quality: 93 });

  // Leave Crucible PvP cleanly via the real Pause modal button!
  await page.evaluate(() => (window as any).KINDLEFELL.openModal('pause'));
  await page.waitForTimeout(180);
  const leavePvpBtn = await page.$('#p-leave-pvp');
  if (leavePvpBtn) {
    await leavePvpBtn.click();
    await page.waitForTimeout(220);
  }
  await page.evaluate(() => (window as any).KINDLEFELL.openModal(null));

  // Verify Oakhaven proximity gating genuinely disables remote Kettle cooking while away in Birchwoods, then Fast-Travel home!
  await page.evaluate(() => (window as any).KINDLEFELL.openModal('cook'));
  await page.waitForTimeout(160);
  const remoteCookBlocked = await page.evaluate(() => {
    const btn = document.querySelector<HTMLButtonElement>('[data-cook="stew"]');
    return Boolean(btn && btn.disabled);
  });
  const ftFromAway = await page.$('#btn-home-ft');
  if (ftFromAway) {
    await ftFromAway.click();
    await page.waitForTimeout(220);
  }

  // 5. Exercise Every Key Modal Screen (Map, Forge, Cook/Farm, Pets, Defense, PvP, Co-op, Codex, Pause)
  const modals = ['map', 'forge', 'cook', 'pets', 'defense', 'pvp', 'coop', 'codex', 'pause'] as const;
  let webrtcInputClean = false;
  for (const m of modals) {
    await page.evaluate((name) => (window as any).KINDLEFELL.openModal(name), m);
    await page.waitForTimeout(220);
    if (m === 'coop') {
      const codeInput = await page.$('#webrtc-code');
      if (codeInput) {
        await codeInput.click();
        await page.keyboard.type('MIRA-101');
        await page.waitForTimeout(120);
        // Verify typing 'M' and 'I' did NOT hijack the modal into Map or Forge!
        webrtcInputClean = await page.evaluate(() => Boolean(document.getElementById('webrtc-code')));
      }
    }
    await page.screenshot({ path: join(OUT_DIR, `modal_${m}.png`) });
  }

  // 5b. Play Sigil-Board TCG BEFORE Siege so cozy card table has clean backdrop!
  await page.evaluate(() => (window as any).KINDLEFELL.startCardGame(1));
  await page.waitForTimeout(250);
  await page.click('[data-cell="4"]');
  await page.waitForTimeout(850);
  const emptyCell = await page.$('[data-cell="3"]:not(.occupied)');
  if (emptyCell) {
    await emptyCell.hover();
    await page.waitForTimeout(120);
  }
  await page.screenshot({ path: join(OUT_DIR, '05_sigil_board.png') });
  await page.evaluate(() => (window as any).KINDLEFELL.openModal(null));

  // 5c. Test Playable Hearth-Kin Beast Sparring Cup!
  await page.evaluate(() => (window as any).KINDLEFELL.openModal('pets'));
  await page.waitForTimeout(220);
  const sparBtn = await page.$('[data-pet-cup="pet_fox:1"]');
  let petBattleStarted = false;
  if (sparBtn) {
    await sparBtn.click();
    await page.waitForTimeout(260);
    const moveBtn = await page.$('[data-pb="element"]');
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

  // 6. REAL A* Traversal ALL THE WAY to the Flooded Mill -> Live Mire-Matriarch Boss Fight + Promo Screen 2!
  await page.evaluate(() => (window as any).KINDLEFELL.openModal('map'));
  await page.waitForTimeout(150);
  const ftOak = await page.$('[data-ft]');
  if (ftOak) {
    await ftOak.click();
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => (window as any).KINDLEFELL.moveTo(23.2, 23.8));
  // Poll up to 22s for real walking arrival inside Flooded Mill paved courtyard right beside the Waterwheel & Mire-Matriarch!
  let bossState: { biome: string; pos: number[] | null; bosses: any[] } = { biome: '', pos: null, bosses: [] };
  for (let step = 0; step < 44; step++) {
    await page.waitForTimeout(500);
    bossState = await page.evaluate(() => {
      const st = (window as any).KINDLEFELL.getState();
      return {
        biome: st.biome,
        pos: st.players[0] ? [st.players[0].x, st.players[0].y] : null,
        bosses: st.nearbyEnemies.filter((e: any) => e.isBoss),
      };
    });
    if (bossState.pos && Math.hypot(bossState.pos[0] - 23.2, bossState.pos[1] - 23.8) < 3.5 && bossState.bosses.length > 0) break;
  }
  // Engage Mire-Matriarch right beside the Waterwheel inside the paved Millstone Courtyard for an iconic Screen 2!
  let matriarchSurvivedStormSling = false;
  if (bossState.bosses.length > 0) {
    const b = bossState.bosses[0];
    // Position P1 cleanly on the front (south-west) cobble apron facing Mire-Matriarch so P1, P2, Pippin & the Waterwheel ALL frame cleanly!
    await page.evaluate(
      ([bx, by]) => {
        const k = (window as any).KINDLEFELL;
        k.moveTo(Math.max(21.2, Math.min(24.8, bx - 1.1)), Math.max(25.2, Math.min(27.2, by + 1.5)));
      },
      [b.x, b.y]
    );
    await page.waitForTimeout(1150);
    // Fire Storm-Sling bolt at wet Mire-Matriarch -> confirm NO infinite recursion insta-kill!
    await page.evaluate(() => {
      const k = (window as any).KINDLEFELL;
      k.stopMove();
      k.action('swap');
    });
    await page.waitForTimeout(100);
    await page.evaluate(() => (window as any).KINDLEFELL.action('attack'));
    await page.waitForTimeout(320);
    matriarchSurvivedStormSling = await page.evaluate(() => {
      const mb = (window as any).KINDLEFELL.getState().nearbyEnemies.find((e: any) => e.isBoss);
      return Boolean(mb && mb.hp > 0);
    });
    await page.evaluate(() => (window as any).KINDLEFELL.action('swap'));
    // Wait briefly so the weapon-swap floating text clears before our clean showcase boss clash shot!
    await page.waitForTimeout(720);
    // Guaranteed Towering Visible Boss Clash for dist/screen2.jpg: retry cleanly if Mire-Matriarch dives!
    for (let attempt = 0; attempt < 3; attempt++) {
      for (let w = 0; w < 22; w++) {
        await page.waitForTimeout(180);
        const ready = await page.evaluate(() => {
          const k = (window as any).KINDLEFELL;
          const st = k.getState();
          const p0 = st.players[0];
          if (p0 && p0.hp < p0.maxHp * 0.72 && p0.potions > 0) k.action('potion');
          const b = st.nearbyEnemies.find((e: any) => e.isBoss);
          const p2 = st.players[1];
          const p2Close = !p2 || Math.hypot(p2.x - 24, p2.y - 25.5) < 6.0;
          return Boolean(b && !b.submerged && b.aiState !== 'windup' && p2Close && p0 && p0.state !== 'downed');
        });
        if (ready) break;
      }
      await page.evaluate(() => {
        const k = (window as any).KINDLEFELL;
        const st = k.getState();
        if (st.players[0]?.hp < st.players[0]?.maxHp * 0.75) k.action('potion');
        k.action('attack');
        k.action('skill');
      });
      await page.waitForTimeout(55);
      const stillVisible = await page.evaluate(() => {
        const st = (window as any).KINDLEFELL.getState();
        const b = st.nearbyEnemies.find((e: any) => e.isBoss);
        return Boolean(b && !b.submerged && st.players[0]?.state !== 'downed');
      });
      await page.screenshot({ path: join(OUT_DIR, '11_boss_fight.png') });
      if (stillVisible) break;
    }
  } else {
    await page.screenshot({ path: join(OUT_DIR, '11_boss_fight.png') });
  }

  // 6b. Curated Storefront Promo Screen 2: Dramatic Sunken Kiln — Vesper, Cinder-Architect Boss Clash (Molten Magma + Furnace-Heart + Cooling Cisterns!)
  await page.evaluate(() => (window as any).KINDLEFELL.openModal('map'));
  await page.waitForTimeout(150);
  const ftKilnStart = await page.$('[data-ft]');
  if (ftKilnStart) {
    await ftKilnStart.click();
    await page.waitForTimeout(220);
  }
  await page.evaluate(() => (window as any).KINDLEFELL.moveTo(104.2, 90.2));
  for (let step = 0; step < 44; step++) {
    await page.waitForTimeout(450);
    const kilnPos = await page.evaluate(() => {
      const k = (window as any).KINDLEFELL;
      const st = k.getState();
      const p0 = st.players[0];
      if (p0 && p0.hp < p0.maxHp * 0.55 && p0.potions > 0) k.action('potion');
      return p0 ? [p0.x, p0.y] : null;
    });
    if (kilnPos && Math.hypot(kilnPos[0] - 104.2, kilnPos[1] - 90.2) < 4.5) break;
  }
  // Position P1 cleanly on Vesper's foreground south-west apron so P1 is NEVER occluded behind Vesper's tall sprite!
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    const st = k.getState();
    const v = st.nearbyEnemies.find((e: any) => e.isBoss);
    if (v) k.moveTo(v.x - 1.2, v.y + 2.3);
  });
  await page.waitForTimeout(650);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(80);
  await page.keyboard.up('ArrowRight');
  await page.evaluate(() => {
    const k = (window as any).KINDLEFELL;
    k.stopMove();
    k.action('attack');
    k.action('skill');
  });
  await page.waitForTimeout(190);
  await page.screenshot({ path: join(PROMO_DIR, 'screen2.jpg'), type: 'jpeg', quality: 93 });

  // 7. Fast-Travel back to Oakhaven -> Test Interactive Defense Blueprint + Live Dusk-Tide Siege!
  await page.evaluate(() => (window as any).KINDLEFELL.openModal('map'));
  await page.waitForTimeout(160);
  const ftHome = await page.$('[data-ft]');
  if (ftHome) {
    await ftHome.click();
    await page.waitForTimeout(220);
  }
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
  await page.click('#btn-start-siege');
  await page.waitForTimeout(2400);
  await page.screenshot({ path: join(OUT_DIR, '09_siege_defense.png') });

  // 8. Test Main Story Completion Flow, Explicit Agent Notification & Save-Reload Persistence!
  await page.evaluate(() => (window as any).KINDLEFELL.chooseEnding('rekindle'));
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(OUT_DIR, '06_story_complete.png') });
  // Close ending modal so unobtrusive #story-complete-banner appears cleanly above gameplay!
  await page.evaluate(() => (window as any).KINDLEFELL.openModal(null));
  await page.waitForTimeout(220);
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

  // Verify real page.reload() persistence from localStorage (kindlefell:save:v1)!
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean((window as any).KINDLEFELL));
  await page.evaluate(() => (window as any).KINDLEFELL.startGame());
  await page.waitForTimeout(350);
  const reloadPersisted = await page.evaluate(() => (window as any).KINDLEFELL.getState().storyCompleted === true);

  // 9. Test Ultrawide (2560x1080) and Mobile Portrait (390x844) Viewports!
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
  await mobilePage.evaluate(() => (window as any).KINDLEFELL.startCardGame(1));
  await mobilePage.waitForTimeout(250);
  await mobilePage.screenshot({ path: join(OUT_DIR, '08b_mobile_sigil.png') });
  await mobileCtx.close();

  const report = {
    fps: endState.state.fps,
    saveBytes: endState.state.saveBytes,
    desktopTouchVisible,
    ultrawideTouchVisible,
    pvpPlayerCount: pvpCheck.playerCount,
    pvpP2DistToAldric: Math.round(pvpCheck.p2DistToAldric * 100) / 100,
    pvpBotNames: pvpCheck.pvpBotNames,
    reloadPersisted,
    remoteCookBlocked,
    webrtcInputClean,
    matriarchSurvivedStormSling,
    birchBiome: birchState.biome,
    birchPos: birchState.pos,
    birchFoesNearby: birchState.foes.length,
    petBattleStarted,
    bossBiome: bossState.biome,
    bossPlayerPos: bossState.pos,
    bossEncountered: bossState.bosses.map((b: any) => b.name),
    promoScreensCreated: ['screen1.jpg', 'screen2.jpg', 'screen3.jpg'].every((f) => existsSync(join(PROMO_DIR, f))),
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
  if (!report.storyCompleted || !report.bannerVisible || !report.allKeysPrefixed || !report.promoScreensCreated) {
    console.error('[playtest] FAIL: contract verification failed!');
    process.exitCode = 1;
  }
  if (report.bossEncountered.length === 0) {
    console.error('[playtest] FAIL: agent never reached Flooded Mill boss!');
    process.exitCode = 1;
  }
  if (report.birchBiome !== 'birchwoods') {
    console.error('[playtest] FAIL: agent never reached Amber Birchwoods!');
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
