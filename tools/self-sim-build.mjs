// アプリの自己対戦の「画面なしの係」（12-28）：src/headless/selfWorker.js を、1つのファイルにまとめる（vite.config.js と試験が使う）。
// 中身は3つ：係の本体・1人分の対戦の部品（seat）・簡単な先読み（look）。seat と look は「window のもの」を引数で受け取る関数にして、1つの係の中で2人分を別々に作れるようにする（tools/headless/hooks.mjs と同じ考え方）
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { keepNames } from "./keep-names.mjs";
import { NAMES } from "../src/headless/dom.js";
const ROOT = fileURLToPath(new URL("..", import.meta.url)), H = path.join(ROOT, "src/headless");
const req = createRequire(import.meta.url);
// esbuild は vite に付いてくる物
const esbuild = () => { try { return req("esbuild"); } catch { return createRequire(req.resolve("vite"))("esbuild"); } };
const swap = {
  name: "swap",
  setup(b) {
    b.onResolve({ filter: /^react(\/jsx-runtime|-dom\/client)?$/ }, () => ({ path: path.join(H, "react.js") }));
    b.onResolve({ filter: /^react-dom$/ }, () => ({ path: "portal", namespace: "stub" }));
    b.onResolve({ filter: /^(lucide-react|recharts)$/ }, (a) => ({ path: a.path + "|" + a.importer, namespace: "stub", pluginData: a }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => {
      if (a.path === "portal") return { contents: "export const createPortal=(x)=>x;" };
      const names = new Set(), { path: m, importer } = a.pluginData;
      for (const x of fs.readFileSync(importer, "utf8").matchAll(new RegExp(`import \\{([^}]*)\\} from "${m}"`, "g"))) x[1].split(",").forEach((n) => n.trim() && names.add(n.trim().split(/\s+as\s+/)[0]));
      return { contents: [...names].map((n) => `export const ${n}=()=>null;`).join("\n") };
    });
  },
};
export async function buildSelfSim({ ver = "dev", minify = true, names = false } = {}) {
  const solo = fs.readFileSync(path.join(ROOT, "src/SoloPlay.jsx"), "utf8");
  const one = async (entry, o = {}) => (await esbuild().build({
    entryPoints: [path.join(ROOT, entry)], bundle: true, write: false, format: "iife", platform: "browser", target: "es2022", jsx: "automatic", minify, keepNames: names, legalComments: "none", logLevel: "error", charset: "utf8", plugins: [swap],
    loader: { ".png": "empty", ".svg": "empty", ".jpg": "empty", ".webp": "empty", ".css": "empty" },
    define: { "import.meta.env": '{"BASE_URL":"/","PROD":true,"DEV":false,"MODE":"production"}', "import.meta.url": '"http://localhost/assets/x.js"', "process.env.NODE_ENV": '"production"', __APP_VER__: JSON.stringify(ver), __KEEP_NAMES__: JSON.stringify(keepNames(solo)) }, ...o,
  })).outputFiles[0].text;
  const [seat, look, main] = await Promise.all([one("src/headless/entry.js", { globalName: "SEAT" }), one("src/cpuLookWorker.js"), one("src/headless/selfWorker.js")]);
  const P = NAMES.join(",");
  return `(()=>{const G=globalThis;G.__seat=function(${P}){"use strict";${seat};return SEAT};G.__look=function(${P}){"use strict";${look}};})();\n${main}`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const t = Date.now(), s = await buildSelfSim({ names: process.argv[3] === "names", minify: process.argv[3] !== "names" }); fs.writeFileSync(process.argv[2] || "/tmp/self-sim.js", s); console.log(`${(s.length / 1e6).toFixed(2)}M文字 ${Date.now() - t}ms`); }
