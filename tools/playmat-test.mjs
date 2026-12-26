// プレイマット：範囲に合わせる大きさ（ゆがめない・全体の1.2倍まで）・知っている番号だけ・相手に送る物（12-25）
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { OFF_MATS, EVENT_MATS, offMat, offMatList } from "../src/officialMats.js";
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const src = readFileSync(new URL("../src/playmat.js", import.meta.url), "utf8");
const matFit = new Function(`${src.match(/const matFit = [\s\S]*?\n};/)[0]} return matFit;`)();
for (const [iw, ih] of [[1000, 583], [550, 943], [800, 800]]) for (const [W, H] of [[956, 254], [440, 572], [956, 186], [440, 281]]) {
  const f = matFit(iw, ih, W, H), all = Math.min(W / iw, H / ih);
  ok(Math.abs(f.w / f.h - iw / ih) < 1e-6 && f.w / iw >= all - 1e-9 && f.w / iw <= all * 1.2 + 1e-9 && Math.abs(f.x + f.w / 2 - W / 2) < 1e-6, `${iw}×${ih} の絵を ${W}×${H} に：ゆがまず、まん中で、全体の1.2倍まで`);
}
// 12-26：自分で決めた位置と大きさ（MatAdjust.jsx）
const matPos = new Function(`${src.match(/const matPos = [\s\S]*?\n};/)[0]} return matPos;`)(), near = (x, y, e = 0.6) => Math.abs(x - y) <= e;
for (const [iw, ih] of [[900, 1600], [1200, 1600], [1600, 900], [1200, 1200]]) for (const [W, H, W2, H2] of [[440, 536, 390, 464], [956, 228, 844, 201]]) {
  let bad = "";
  for (const z of [0, 0.4, 1, 1.7, 3]) for (const x of [-9, 0.1, 0.5, 0.8, 9]) for (const y of [-9, 0.3, 0.5, 9]) {
    const f = matFit(iw, ih, W, H, { x, y, z }), g = matFit(iw, ih, W, H, matPos(iw, ih, W, H, f)), s = matFit(iw, ih, W2, H2, matPos(iw, ih, W, H, f));
    if (!near(f.w / f.h, iw / ih, 1e-6) || ![[f.x, f.w, W], [f.y, f.h, H]].every(([p, n, L]) => (n >= L ? p <= 1e-6 && p + n >= L - 1e-6 : p >= -1e-6 && p + n <= L + 1e-6))) bad ||= `はみ出し・空きすぎ ${[z, x, y]}`;
    if (![["x"], ["y"], ["w"], ["h"]].every(([k]) => near(f[k], g[k]))) bad ||= `保存して戻すとずれる ${[z, x, y]}`;
    if (z >= 1 && (!near((W / 2 - f.x) / f.w, (W2 / 2 - s.x) / s.w, 0.02) || !near((H / 2 - f.y) / f.h, (H2 / 2 - s.y) / s.h, 0.02))) bad ||= `別の大きさの端末でまん中の所が変わる ${[z, x, y]}`;
  }
  ok(!bad, `${iw}×${ih} を ${W}×${H} で決めた位置と大きさ：すきまを作らない・保存して同じ・別の端末でも同じ所 ${bad}`);
}
const rw = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")).rewrites.filter((r) => /matimg/.test(r.source));
ok(OFF_MATS.length + EVENT_MATS.length === offMatList.length && new Set(offMatList.map((o) => o.id)).size === offMatList.length && offMatList.every((o) => /^\/(prodimg\/protect\/\d+_o|matimg\/[\w-]+)\.jpg$/.test(o.src) && (o.crop === null || (o.crop.every((x) => x >= 0 && x <= 1) && o.crop[0] + o.crop[2] <= 1 && o.crop[1] + o.crop[3] <= 1)) && o.label && o.group), "公式のマットは番号と名前だけ・読み込み先は決まった場所だけ");
const im = new Set(EVENT_MATS.map(([k, , , , i = k]) => i));
ok(rw.length === im.size && [...im].every((k) => rw.filter((r) => r.source === `/matimg/${k}.jpg`).length === 1) && rw.every((r) => !/[:*(]/.test(r.source) && /^https:\/\/(dm\.takaratomy\.co\.jp|dm25th-tour\.jp|www\.hbst\.net|cardbox\.nextone-iga\.co\.jp)\/[\x21-\x7e]+\.(png|jpg|webp)$/.test(r.destination) && !/[:*]/.test(r.destination.slice(8))), "大会のマットの読み込み先は、vercel.json に1枚ずつ（まとめて通す形がない）");
ok(["o0", "o169x", "../x", "https://example.com/a.jpg", "__proto__", "o119", "e-x", "e-../x", "", null, 169, {}].every((x) => offMat(x) === null) && offMat("o169"), "知らない番号や住所は受け付けない");
ok(!/fetch\(|vsSend|vsMat/.test(src) && /id !== "img"/.test(src), "自分で読み込んだ画像は相手に送らない（送る仕組みがない）");
// 四隅の白：角の丸いマット・まわりの白い写真は切る。白い絵・四隅が白くない絵は切らない
const cutWhite = new Function(`${src.match(/export function cutWhite[\s\S]*?\n}\n/)[0].replace("export ", "")} return cutWhite;`)();
const pic = (w, h, f) => { const p = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f(x, y); p.set([...v, 255], (y * w + x) * 4); } return [p, w, h]; };
const WH = [255, 255, 255], CO = [30, 90, 160], round = (w, h, m, R) => (x, y) => { const X = Math.min(x - m, w - 1 - m - x), Y = Math.min(y - m, h - 1 - m - y); return X < 0 || Y < 0 || (X < R && Y < R && (R - X) ** 2 + (R - Y) ** 2 > R * R) ? WH : CO; };
const cornersOk = (c, f, w, h) => c && [[c[0], c[1]], [c[0] + c[2], c[1]], [c[0], c[1] + c[3]], [c[0] + c[2], c[1] + c[3]]].every(([x, y]) => f(Math.min(w - 1, Math.round(x * w)), Math.min(h - 1, Math.round(y * h))) === CO);
for (const [w, h, m, R] of [[480, 280, 0, 7], [480, 280, 0, 30], [280, 480, 0, 12], [480, 300, 25, 10]]) { const f = round(w, h, m, R), c = cutWhite(...pic(w, h, f)); ok(cornersOk(c, f, w, h) && c[2] > 1 - 2 * (m + R * 0.3 + 5) / w, `四隅の白（余白${m}・丸み${R}）は切れて、切りすぎない`); }
ok(cutWhite(...pic(300, 200, () => CO)) === null, "四隅が白くない絵は切らない");
ok(cutWhite(...pic(300, 200, (x, y) => (Math.hypot(x - 150, y - 100) < 60 ? CO : WH))) === null && cutWhite(...pic(300, 200, () => WH)) === null, "絵そのものが白い時は切らない");
const d = mkdtempSync(path.join(tmpdir(), "mats-")), f = path.join(d, "a.html");
writeFileSync(f, '<img src="https://x/wp-content/themes/dm2019/img/product/protect/169.jpg" alt="デュエル・マスターズ ラバーマット 逆転こそが、カードゲームだ。モノクロver."><img alt="デュエル・マスターズ DXカードスリーブ A" src="/img/product/protect/167.jpg"><img alt="デュエル・マスターズ ラバーマット ドギラゴン＆レッドゾーン" src="/img/product/protect/168.jpg">');
const out = execFileSync("python3", ["-I", new URL("./carddata/mats.py", import.meta.url).pathname, f], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
ok(out === '  [169, "逆転こそが、カードゲームだ。モノクロver.", [0.012, 0.016]],\n  [168, "ドギラゴン＆レッドゾーン", [0.012, 0.016]],\n', "一覧を作る道具：スリーブは入れず、番号と名前を拾う");
console.log(ng ? `NG ${ng}件` : "playmat ALL OK"); process.exit(ng ? 1 : 0);
