import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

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

// 手元（npm run dev / preview）でも対戦の api/room.js を動かす（データ置き場がなければメモリに置く）
const apiRoom = () => {
  const mw = async (req, res, next) => {
    if (!req.url.startsWith("/api/room")) return next();
    const { default: handler } = await import("./api/room.js");
    let body = "";
    for await (const ch of req) body += ch;
    const q = Object.fromEntries(new URL(req.url, "http://x").searchParams);
    const r = {
      setHeader: (k, v) => res.setHeader(k, v),
      status: (c) => ((res.statusCode = c), r),
      json: (o) => (res.setHeader("Content-Type", "application/json"), res.end(JSON.stringify(o))),
    };
    await handler({ method: req.method, url: req.url, query: q, body }, r);
  };
  return { name: "api-room", configureServer(s) {
      s.middlewares.use(mw);
    },
    configurePreviewServer(s) {
      s.middlewares.use(mw);
    },
   };
};

export default defineConfig({
  plugins: [react(), apiRoom()],
  server: { proxy: cardImgProxy },
  preview: { proxy: cardImgProxy },
});
