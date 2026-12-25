// プレイマット：範囲に合わせる大きさ（ゆがめない・全体の1.2倍まで）・知っている番号だけ・相手に送る物（12-25）
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { OFF_MATS, offMat, offMatList, offCrop } from "../src/officialMats.js";
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const src = readFileSync(new URL("../src/playmat.js", import.meta.url), "utf8");
const matFit = new Function(`${src.match(/const matFit = [\s\S]*?\n};/)[0]} return matFit;`)();
for (const [iw, ih] of [[1000, 583], [550, 943], [800, 800]]) for (const [W, H] of [[956, 254], [440, 572], [956, 186], [440, 281]]) {
  const f = matFit(iw, ih, W, H), all = Math.min(W / iw, H / ih);
  ok(Math.abs(f.w / f.h - iw / ih) < 1e-6 && f.w / iw >= all - 1e-9 && f.w / iw <= all * 1.2 + 1e-9 && Math.abs(f.x + f.w / 2 - W / 2) < 1e-6, `${iw}×${ih} の絵を ${W}×${H} に：ゆがまず、まん中で、全体の1.2倍まで`);
}
ok(OFF_MATS.length === offMatList.length && offMatList.every((o) => /^\/prodimg\/protect\/\d+_o\.jpg$/.test(o.src) && offCrop(o).length === 4 && o.label), "公式のマットは番号と名前だけ・読み込み先は決まった場所だけ");
ok(["o0", "o169x", "../x", "https://example.com/a.jpg", "__proto__", "", null, 169, {}].every((x) => offMat(x) === null) && offMat("o169"), "知らない番号や住所は受け付けない");
ok(!/data:|fetch\(|vsSend|vsMat/.test(src) && /id !== "img"/.test(src), "自分で読み込んだ画像は相手に送らない（送る仕組みがない）");
const d = mkdtempSync(path.join(tmpdir(), "mats-")), f = path.join(d, "a.html");
writeFileSync(f, '<img src="https://x/wp-content/themes/dm2019/img/product/protect/169.jpg" alt="デュエル・マスターズ ラバーマット 逆転こそが、カードゲームだ。モノクロver."><img alt="デュエル・マスターズ DXカードスリーブ A" src="/img/product/protect/167.jpg"><img alt="デュエル・マスターズ ラバーマット ドギラゴン＆レッドゾーン" src="/img/product/protect/168.jpg">');
const out = execFileSync("python3", ["-I", new URL("./carddata/mats.py", import.meta.url).pathname, f], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
ok(out === '  [169, "逆転こそが、カードゲームだ。モノクロver."],\n  [168, "ドギラゴン＆レッドゾーン"],\n', "一覧を作る道具：スリーブは入れず、番号と名前を拾う");
console.log(ng ? `NG ${ng}件` : "playmat ALL OK"); process.exit(ng ? 1 : 0);
