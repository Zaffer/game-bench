import puppeteer from "puppeteer-core";

const url = process.argv[2] ?? "http://127.0.0.1:4173/";
const out = process.argv[3] ?? "/tmp/ironhail-play";

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--enable-unsafe-webgpu",
    "--use-angle=swiftshader",
    "--window-size=1280,720",
  ],
});

const page = await browser.newPage();
page.setDefaultTimeout(20000);
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
await page.setViewport({ width: 1280, height: 720 });
await page.goto(url, { waitUntil: "networkidle0" });
await page.waitForFunction(() => (window as any).ironhail?.ready === true);
await page.waitForSelector("#screen-title:not(.hidden)");
await page.screenshot({ path: `${out}-title.png` });

const clickSel = async (sel: string) => {
  await page.$eval(sel, (el) => (el as HTMLElement).click());
};

await clickSel("#screen-title .menu-btn");
await page.waitForSelector("#screen-main:not(.hidden)");
await page.screenshot({ path: `${out}-main.png` });

const menus = [
  ["CAMPAIGN", "campaign"],
  ["LOADOUT", "loadout"],
  ["SURVIVAL", "survival"],
  ["HOW TO PLAY", "howto"],
  ["SETTINGS", "settings"],
  ["SERVICE RECORD", "scores"],
  ["CREDITS", "credits"],
] as const;

for (const [label, id] of menus) {
  await page.$$eval("#screen-main .menu-btn", (btns, lab) => {
    const b = btns.find((el) => el.textContent?.trim() === lab) as HTMLElement | undefined;
    b?.click();
  }, label);
  await page.waitForSelector(`#screen-${id}:not(.hidden)`);
  await page.screenshot({ path: `${out}-${id}.png` });
  const back = await page.$(`#screen-${id} [data-go="main"]`);
  if (back) await page.$eval(`#screen-${id} [data-go="main"]`, (el) => (el as HTMLElement).click());
  await page.waitForSelector("#screen-main:not(.hidden)");
}

await page.evaluate(() => (window as any).ironhail.startCampaign());
await page.waitForFunction(() => !(document.getElementById("hud") as HTMLElement).classList.contains("hidden"));
await new Promise((r) => setTimeout(r, 1800));
const obs1 = await page.evaluate(() => (window as any).ironhail.getObservation());
await page.screenshot({ path: `${out}-mission.png` });

await page.evaluate(() => {
  (window as any).ironhail.setAction({ moveX: 0.4, moveZ: -0.6, aimX: 0, aimZ: -1, fire: true });
});
await new Promise((r) => setTimeout(r, 1200));
const obs2 = await page.evaluate(() => (window as any).ironhail.getObservation());
await page.screenshot({ path: `${out}-combat.png` });

await page.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: `${out}-pause.png` });
const pauseVisible = await page.$eval("#screen-pause", (el) => !el.classList.contains("hidden"));

if (pauseVisible) await clickSel("#btn-resume");
await new Promise((r) => setTimeout(r, 200));

const keys = await page.evaluate(() => Object.keys(localStorage));
console.log(JSON.stringify({ errors, obs1, obs2, pauseVisible, keys }, null, 2));
await browser.close();
if (errors.length) process.exit(2);
