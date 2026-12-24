// 選んだ画像を、長い辺 max までに縮めて JPEG の base64 にする（文字は読めて、送る量は小さく）。
// 向き（スマホの写真の回転）は、ブラウザが絵にする時に直してくれる。すける画像は白を下に敷く。
// 開けない形式（端末が読めない HEIC など）は geminiError("image")
import { geminiError } from "./gemini.js";

const load = (url) =>
  new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(geminiError("image"));
    img.src = url;
  });

export async function shrinkImage(file, max = 1800, limit = 6000000) {
  const url = URL.createObjectURL(file);
  try {
    const img = await load(url);
    const W = img.naturalWidth || img.width;
    const H = img.naturalHeight || img.height;
    if (!W || !H) throw geminiError("image");
    // 大きすぎる時は、もう少し縮めてやり直す
    for (const [side, q] of [[max, 0.9], [max * 0.8, 0.8], [max * 0.6, 0.75]]) {
      const k = Math.min(1, side / Math.max(W, H));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(W * k));
      c.height = Math.max(1, Math.round(H * k));
      const g = c.getContext("2d");
      if (!g) throw geminiError("image");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL("image/jpeg", q).split(",")[1] || "";
      if (out.length < 200) throw geminiError("image");
      if (out.length <= limit) return out;
    }
    throw geminiError("big");
  } finally {
    URL.revokeObjectURL(url);
  }
}
