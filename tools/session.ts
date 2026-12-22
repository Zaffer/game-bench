// A browser that stays open so a tester can play step by step. bun tools/session.ts <port> [WxH] [touch|pad]
//   curl -s localhost:PORT/js -d 'coalbearers.look()'      run code in the page, prints the JSON result (await works)
//   curl -s 'localhost:PORT/shot?o=/abs/path.png'          screenshot
//   curl -s 'localhost:PORT/key?k=KeyW&ms=300&o=/abs.png'  hold real keys (comma separated), then optional screenshot
//   curl -s 'localhost:PORT/mouse?x=600&y=300&b=left&ms=80&o=…'  move, press, optional screenshot
//   curl -s 'localhost:PORT/clip?ms=1500&n=6&keys=KeyD&o=/abs.png' n frames over ms, tiled in one picture
//   curl -s localhost:PORT/log  console output;  curl -s localhost:PORT/quit
import { chromium } from "playwright"; import { serve } from "./serve";
const [port = "7700", size = "1280x720", mode = ""] = process.argv.slice(2); const [w, h] = size.split("x").map(Number); const s = serve(0);
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--headless=new", "--use-angle=gl", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const c = await b.newContext({ viewport: { width: w!, height: h! }, hasTouch: mode === "touch", isMobile: mode === "touch", deviceScaleFactor: mode === "touch" ? 2 : 1 }); const p = await c.newPage(); const log: string[] = []; p.on("console", (m) => { const t = m.text(); if (!/GL Driver/.test(t)) log.push(`[${m.type()}] ${t}`); }); p.on("pageerror", (e) => log.push("[pageerror] " + e.message)); await p.goto(`http://localhost:${s.port}/`); await p.waitForTimeout(1500);
const wait = (n: number) => new Promise((r) => setTimeout(r, n));
Bun.serve({ port: +port, idleTimeout: 250, async fetch(q) {
  const u = new URL(q.url), g = (k: string, d = "") => u.searchParams.get(k) ?? d, o = g("o"); let r: unknown = "ok"; try {
    if (u.pathname === "/js") { const t = await q.text(); r = await p.evaluate(`(async () => { ${/\breturn\b|;/.test(t) ? t : "return (" + t + ")"} })()`); }
    else if (u.pathname === "/key") { const K = g("k").split(","); for (const k of K) await p.keyboard.down(k); await wait(+g("ms", "80")); for (const k of K) await p.keyboard.up(k); await wait(60); }
    else if (u.pathname === "/mouse") { await p.mouse.move(+g("x"), +g("y")); if (g("b")) { await p.mouse.down({ button: g("b") as "left" }); await wait(+g("ms", "80")); await p.mouse.up({ button: g("b") as "left" }); } await wait(60); }
    else if (u.pathname === "/tap") { await p.touchscreen.tap(+g("x"), +g("y")); await wait(100); }
    else if (u.pathname === "/clip") { const n = +g("n", "6"), ms = +g("ms", "1500"), K = g("keys") ? g("keys").split(",") : []; for (const k of K) await p.keyboard.down(k); const F: string[] = []; for (let i = 0; i < n; i++) { const f = `${o}.${i}.png`; await p.screenshot({ path: f }); F.push(f); await wait(Math.max(0, ms / n - 70)); } for (const k of K) await p.keyboard.up(k); Bun.spawnSync(["python3", "tools/montage.py", o, "3", ...F]); Bun.spawnSync(["rm", ...F]); return new Response("ok\n"); }
    else if (u.pathname === "/log") r = log.splice(0).join("\n"); else if (u.pathname === "/quit") { setTimeout(async () => { await b.close(); process.exit(0); }, 50); }
    if (o) await p.screenshot({ path: o });
  } catch (e) { r = "ERROR " + (e as Error).message.slice(0, 500); } return new Response((typeof r === "string" ? r : JSON.stringify(r)) + "\n"); } });
console.log("ready", port);
