import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 公式カード画像を同じオリジン経由で読む（デッキ画像の書き出しに必要）。本番は vercel.json の rewrites が同じ役割。
const cardImgProxy = {
  "/cardimg": {
    target: "https://dm.takaratomy.co.jp",
    changeOrigin: true,
    rewrite: (p) => p.replace(/^\/cardimg/, "/wp-content/card/cardimage"),
  },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy: cardImgProxy },
  preview: { proxy: cardImgProxy },
});
