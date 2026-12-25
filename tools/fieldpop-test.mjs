// 場のカードを押した時の小さい窓（src/FieldPop.jsx）：押したカードを隠さず、画面からはみ出さないか。使う処理を1か所から呼んでいるか
import fs from "node:fs";
import { popPlace } from "../src/popPlace.js";
let ng = 0; const ok = (c, m) => { if (!c) (ng++, console.log("NG", m)); };
const sf = { t: 8, r: 62, b: 20, l: 62 };
for (const [W, H] of [[956, 440], [844, 390], [667, 375]]) for (const w of [40, 66, 92]) for (let x = 70; x + w < W - 70; x += 20) {
  const p = popPlace({ left: x, right: x + w, top: 180, bottom: 180 + w * 1.4 }, W, H, false, sf);
  const l = p.left != null ? p.left : W - p.right - p.width, r = l + p.width;
  ok(l >= 0 && r <= W && p.top + p.maxHeight <= H, `横 ${W} はみ出し x${x}`);
  ok(W < 700 || r <= x || l >= x + w, `横 ${W}×${H} 幅${w} x${x}：カードに重なる`);
}
for (const [W, H] of [[440, 870], [390, 760], [375, 667]]) for (let y = 200; y < H - 260; y += 15) {
  const c = { left: 100, right: 180, top: y, bottom: y + 112 }, p = popPlace(c, W, H, true, { t: 50, r: 8, b: 34, l: 8 });
  const t = p.top != null ? p.top : H - p.bottom - p.maxHeight, b = p.top != null ? p.top + p.maxHeight : H - p.bottom;
  ok(p.left >= 0 && p.left + p.width <= W && t >= 0 && b <= H, `縦 ${W}×${H} はみ出し y${y}`);
  ok(b <= y || t >= y + 112, `縦 ${W}×${H} y${y}：カードに重なる`);
  ok(p.maxHeight >= 190, `縦 ${W}×${H} y${y}：低すぎる ${p.maxHeight}`);
}
const S = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
for (const f of ["hyperGo", "stayGo", "crossGo", "dynamoGo", "ritGo", "gigaGo"]) ok((S.match(new RegExp(`\\b${f}\\(`, "g")) || []).length >= 2 && S.split(`const ${f} = `).length === 2, `${f}：窓とくわしい画面で同じ処理`);
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exitCode = ng ? 1 : 0;
