import { build } from "esbuild";
import fs from "node:fs";
const ui = await build({ entryPoints: ["src/ui.ts"], bundle: true, format: "iife", minify: true, write: false, target: "es2020", platform: "browser" });
const js = ui.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
fs.writeFileSync("dist/ui.html", fs.readFileSync("src/ui.html", "utf8").replace("/*__APP__*/", () => js));
await build({ entryPoints: ["src/worker.ts"], bundle: true, format: "esm", minify: true, outfile: "dist/worker.js", platform: "browser", target: "es2022",
  conditions: ["workerd", "worker", "browser"], loader: { ".html": "text" }, external: ["node:*", "cloudflare:*"] });
console.log("ui", fs.statSync("dist/ui.html").size, "worker", fs.statSync("dist/worker.js").size);
