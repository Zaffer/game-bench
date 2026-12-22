import { chromium } from "playwright";
for (const args of [["--use-angle=vulkan","--enable-features=Vulkan","--ignore-gpu-blocklist"],["--use-angle=gl-egl","--ignore-gpu-blocklist"],["--use-gl=egl","--ignore-gpu-blocklist"]]) {
  const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--headless=new", ...args] });
  const p = await b.newPage();
  console.log(args[0], await p.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"); if(!g) return "none"; const e = g.getExtension("WEBGL_debug_renderer_info"); return g.getParameter(e!.UNMASKED_RENDERER_WEBGL); }));
  await b.close();
}
