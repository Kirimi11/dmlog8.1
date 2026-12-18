// 担当 zonepay：手札以外（マナ・墓地・シールド・超次元）からコストを払って使うときも、手札と同じ軽減が効くかのテスト（node tools/zonepay-test.mjs）
import fs from "fs";
import { reducersOf, selfReductions, matchFilter, altAbilities } from "../src/effects.js";
let ng = 0;
const eq = (name, got, want) => { const ok = Object.is(got, want); if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${String(got)}${ok ? "" : ` （ほしいのは ${String(want)}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); return { ...c, e: (tx[n] || [])[0] }; };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");

// SoloPlay の redsFor と同じ「ゾーンの決まった軽減は、そのゾーンから使うときだけ」の見方
const applies = (r, c, mode, zone) => (r.kind === "any" || r.kind === mode) && !(r.zone && r.zone !== zone) && (r.f.loose || matchFilter(r.f, c));
// SoloPlay の payInfo と同じ計算（強制の軽減だけ・コストは1より少なくならない）
const payCost = (base, reds) => { const red = reds.filter((r) => !r.opt && !r.cond).reduce((a, r) => a + r.n, 0); return base > 0 ? Math.max(1, base - red) : 0; };

// 1. 創世竜 Drache der'Zen：タマシードを実行するコストを2少なく（ゾーンの決まりなし）→ マナから実行しても効く
const DZ = card("創世竜 Drache der'Zen");
const TA = card("アカシック・ヴィジョン");
const rz = reducersOf(DZ);
eq("Drache の軽減は1つ", rz.length, 1);
eq("Drache の軽減は2", rz[0] && rz[0].n, 2);
eq("Drache の軽減はゾーンの決まりなし", rz[0] && (rz[0].zone || ""), "");
eq("タマシードはコスト4", TA.k, "4");
eq("マナから実行するタマシードに効く", applies(rz[0], TA, "creature", "mana"), true);
eq("マナから実行するタマシードのコストは2", payCost(+TA.k, rz.filter((r) => applies(r, TA, "creature", "mana"))), 2);
eq("手札から実行しても同じく2", payCost(+TA.k, rz.filter((r) => applies(r, TA, "creature", "hand"))), 2);
// 2. 原始龍覇 ジュラ＝デッドマン：自然のクリーチャーの召喚コストを1少なく → マナから召喚する《かぐやば姫》（コスト3）は2
const JD = card("原始龍覇 ジュラ＝デッドマン");
const KG = card("かぐやば姫");
const rj = reducersOf(JD).filter((r) => applies(r, KG, "creature", "mana"));
eq("かぐやば姫に効く軽減は1つ（自然）", rj.length, 1);
eq("マナから召喚するかぐやば姫のコストは2", payCost(+KG.k, rj), 2);
// 3. ゾーンの決まった軽減はそのゾーンだけ
const JT = card("アビスベル＝ジャシン帝");
const rt = reducersOf(JT);
eq("ジャシン帝は墓地だけ", rt[0] && rt[0].zone, "grave");
eq("ジャシン帝はマナから召喚するカードに効かない", applies(rt[0], KG, "creature", "mana"), false);
eq("ジャシン帝は墓地から召喚するカードに効く", applies(rt[0], KG, "creature", "grave"), true);
const HF = { n: "てすと", t: "クリーチャー", c: ["火"], k: "3", e: "自分の手札からドラゴンを召喚するコストを1少なくする。" };
const rh = reducersOf(HF);
eq("「手札から召喚する」の軽減は手札だけ", rh[0] && rh[0].zone, "hand");
const DR = card("ボルシャック・ドラゴン");
eq("手札から召喚するドラゴンに効く", applies(rh[0], DR, "creature", "hand"), true);
eq("マナから召喚するドラゴンには効かない", applies(rh[0], DR, "creature", "mana"), false);
// 4. シンパシー（altAbilities）・カード自身の数える軽減（selfReductions。手札と同じ redsFor で出る）
const UD = card("大魔王 ウラギリダムス");
const sy = altAbilities(UD).find((a) => a.k === "sympathy");
eq("ウラギリダムスはシンパシー（墓地のクリーチャー）", !!(sy && sy.spec && sy.spec.zones[0].zone === "grave"), true);
eq("シンパシーは手札以外でも軽減の行にする", /a\.k !== "sympathy"\) return;\s*const r = sympathyCost\(id, a\);/.test(src) && /key: `symp\$\{i\}`/.test(src), true);
const OU = card("オニウッカリ 爆マル");
eq("爆マルはマナのクリーチャーを数える軽減", (selfReductions(OU)[0] || {}).k, "count");

// 5. SoloPlay：ゾーンからの使い方に zp・useCard が zonePayReds を使う・Drache のボタンで先に引かない
eq("useCard は zp のとき zonePayReds", /const zp = !fromHand && !!\(alt && alt\.zp\);/.test(src) && /zp \? zonePayReds\(id, mode\) : redsFor\(id, mode\)/.test(src), true);
eq("zonePayReds・zonePayCost がある", /const zonePayReds = /.test(src) && /const zonePayCost = /.test(src), true);
const mub = (src.match(/out\.push\(\{ key: "mub"[^\n]*/) || [""])[0];
eq("Drache のボタンは zp つき", /fromZone: true, zp: true/.test(mub), true);
eq("Drache のボタンで redsFor を先に引かない", /redsFor\(id, "creature"\)\.filter\(\(r\) => r\.type === "toggle" && r\.on && r\.red > 0\)/.test(src), false);
for (const k of ['key: "zone" + ui', 'key: "zsg" + b', 'key: "s1zu" + b + "_" + ui']) {
  const l = (src.match(new RegExp(`out\\.push\\(\\{ ${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^\\n]*`)) || [""])[0];
  eq(`${k} の使い方も zp つき`, /zp: true \/\* 担当 zonepay \*\/,/.test(l) && /fromZone: true, zp: true/.test(l), true);
}
eq("ボタンのコストも zonePayCost で軽減を入れる", /o\.zp \? zonePayCost\(/.test(src), true);
eq("CPU の支払いは payInfo（支払いの画面と同じ軽減）", /if \(pay\) \{\s*const c = s0\.cards\[pay\.id\];\s*const \{ cost \} = payInfo\(pay\);/.test(src), true);

console.log(ng ? `NG ${ng}件` : "ALL OK");
if (ng) process.exit(1);
