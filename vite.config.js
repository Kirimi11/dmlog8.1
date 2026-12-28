import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import crypto from "node:crypto";
import { keepNames } from "./tools/keep-names.mjs";
import { buildSelfSim } from "./tools/self-sim-build.mjs";

// 公式カード画像を同じオリジン経由で読む（デッキ画像の書き出しに必要）。本番は vercel.json の rewrites が同じ役割。
const cardImgProxy = {
  "/cardimg": {
    target: "https://dm.takaratomy.co.jp",
    changeOrigin: true,
    rewrite: (p) => p.replace(/^\/cardimg/, "/wp-content/card/cardimage"),
  },
  // カードリストにまだ載っていない新弾の先行公開画像（公式の商品ページ）
  "/prodimg": {
    target: "https://dm.takaratomy.co.jp",
    changeOrigin: true,
    rewrite: (p) => p.replace(/^\/prodimg/, "/wp-content/themes/dm2019/img/product"),
  },
};
// 大会のマットの画像（/matimg/番号.jpg）。読み込み先は vercel.json に1枚ずつ書いてある所だけ
for (const { source, destination } of JSON.parse(fs.readFileSync(new URL("./vercel.json", import.meta.url), "utf8")).rewrites)
  if (source.startsWith("/matimg/")) { const u = new URL(destination); cardImgProxy[`^${source.replace(".", "\\.")}$`] = { target: u.origin, changeOrigin: true, rewrite: () => u.pathname }; }

// 手元（npm run dev / preview）でも対戦の api/room.js を動かす（データ置き場がなければメモリに置く）
const apiRoom = () => {
  const mw = async (req, res, next) => {
    const f = ["room", "report"].find((x) => req.url.startsWith(`/api/${x}`));
    if (!f) return next();
    const { default: handler } = await import(`./api/${f}.js`);
    let body = "";
    for await (const ch of req) body += ch;
    const q = Object.fromEntries(new URL(req.url, "http://x").searchParams);
    const r = {
      setHeader: (k, v) => res.setHeader(k, v),
      status: (c) => ((res.statusCode = c), r),
      json: (o) => (res.setHeader("Content-Type", "application/json"), res.end(JSON.stringify(o))),
    };
    await handler({ method: req.method, url: req.url, query: q, body, headers: req.headers }, r);
  };
  return { name: "api-room", configureServer(s) {
      s.middlewares.use(mw);
    },
    configurePreviewServer(s) {
      s.middlewares.use(mw);
    },
   };
};

// ファイルの分け方（2026-12-24）。中身を直していない部分は名前が変わらず、公開のたびに読み直さなくてよいようにする
// ・lib：React など　・rules：カードの効果の処理（いちばん大きい。対戦を開いた時だけ）　・base／parts：起動と対戦の両方で使う部品
// 起動の時に読むものから静的にたどれるファイルは、rules に入れない（起動で大きいファイルを引き込まないため）
const chunkOf = () => {
  let sets = null;
  const reach = (from, info) => {
    const seen = new Set(), todo = [...from];
    while (todo.length) {
      const id = todo.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      const m = info(id);
      if (m) todo.push(...m.importedIds);
    }
    return seen;
  };
  return (id, { getModuleInfo, getModuleIds }) => {
    if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "lib";
    if (!sets) {
      const ids = [...getModuleIds()];
      const at = (re) => ids.filter((x) => re.test(x));
      sets = { start: reach(at(/\/src\/main\.jsx$/), getModuleInfo), rules: reach(at(/\/src\/effects\.js$/), getModuleInfo), play: reach(at(/\/src\/SoloPlay\.jsx$/), getModuleInfo) };
    }
    if (!/\/src\//.test(id)) return undefined;
    if (sets.rules.has(id)) return sets.start.has(id) ? "base" : "rules";
    if (sets.play.has(id) && sets.start.has(id)) return "parts";
    return undefined;
  };
};

// アプリの自己対戦の「画面なしの係」（src/headless/selfWorker.js）：自己対戦を始めた時だけ読む、別の1つのファイル。名前に中身の印を入れるので、中身が同じなら読み直さない
const APP_VER = (process.env.VERCEL_GIT_COMMIT_SHA || "dev").slice(0, 7);
const selfSim = () => {
  let code = "", name = "assets/self-sim.js";
  return { name: "self-sim",
    async config(_, { command }) {
      if (command === "build") (code = await buildSelfSim()), (name = `assets/self-sim-${crypto.createHash("md5").update(code).digest("hex").slice(0, 8)}.js`);
      return { define: { __SELF_SIM__: JSON.stringify("/" + name) } };
    },
    generateBundle() { this.emitFile({ type: "asset", fileName: name, source: code }); },
    configureServer(s) { s.middlewares.use("/" + name, async (q, r) => { r.setHeader("Content-Type", "text/javascript"); r.end(await buildSelfSim({ names: true, minify: false })); }); },
  };
};

export default defineConfig({
  build: { rollupOptions: { output: { manualChunks: chunkOf() } } },
  plugins: [react(), apiRoom(), selfSim()],
  define: { __APP_VER__: JSON.stringify(APP_VER) /* 不具合の報告に付ける版の番号 */, __KEEP_NAMES__: JSON.stringify(keepNames(fs.readFileSync(new URL("./src/SoloPlay.jsx", import.meta.url), "utf8"))) /* 続きから：状態の名前 */ },
  server: { proxy: cardImgProxy },
  preview: { proxy: cardImgProxy },
});
