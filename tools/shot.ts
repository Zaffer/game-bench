// usage: bun tools/shot.ts out.png WxH "js to run before the shot" [waitms] [url query]
import { chromium } from "playwright"; import { serve } from "./serve";
const [out, size = "1280x720", js = "", wait = "400", q = ""] = process.argv.slice(2); const [w, h] = size.split("x").map(Number); const s = serve(0);
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--headless=new", "--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const p = await b.newPage({ viewport: { width: w!, height: h! } }); p.on("console", (m) => { if (m.type() !== "log" || true) console.log("[" + m.type() + "]", m.text().slice(0, 600)); }); p.on("pageerror", (e) => console.log("[pageerror]", e.message, e.stack?.slice(0, 400)));
await p.goto(`http://localhost:${s.port}/${q}`); await p.waitForTimeout(1200); const parts = js.split("@@"); let i = 0; for (const j of parts) { if (j.trim()) { const r = await p.evaluate(j); if (r !== undefined) console.log(typeof r === "string" ? r : JSON.stringify(r)); } await p.waitForTimeout(+wait); const o = parts.length > 1 ? out!.replace(".png", `-${i++}.png`) : out!; await p.screenshot({ path: o }); }
await b.close(); s.stop();
