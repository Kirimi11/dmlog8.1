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

// 6. 担当 zonepay2：墓地から唱える・アビスラッシュ・ナイトラッシュ・リサイクル・フシギバース・ムゲンクライム・マナ爆誕・[水(5)]支払いも盤面の軽減を入れる
for (const k of ["abyss", "night", "recycle", "gcast"]) {
  const l = (src.match(new RegExp(`out\\.push\\(\\{ key: "${k}"[^\\n]*`)) || [""])[0];
  eq(`${k} は zp つき（ボタンと支払い）`, /zone: true, zp: true/.test(l) && /fromZone: true, zp: true/.test(l), true);
}
const bk = (src.match(/out\.push\(\{ key: "bakutan"[^\n]*/) || [""])[0];
eq("マナ爆誕は zp つき", /zp: true/.test(bk) && /fromZone: true, zp: true/.test(bk), true);
const mg = (src.match(/out\.push\(\{ key: "mugen"[^\n]*/) || [""])[0];
eq("ムゲンクライムは手札以外なら zp・コストつき", /zp: zNow !== "hand"/.test(mg) && /cost: a\.cost/.test(mg), true);
const fs2 = (src.match(/out\.push\(\{ key: "fushigi"[^\n]*/) || [""])[0];
eq("フシギバースは zp・軽減を見出しに出す", /zp: true/.test(fs2) && /軽減\$\{fr\}/.test(fs2), true);
eq("フシギバースはダイヤモン星などがいると出さない（Q&A 2022.7.28）", /if \(s3CostInfo\(id, "creature"\)\.stop\) continue;/.test(src), true);
eq("ムゲンクライム・フシギバースの支払いに軽減の行（前は reds: []）", /reds: \[\], on: \{\}, sel: \[\], manual: 0, noMana: false/.test(src), false);
eq("ムゲンクライム・フシギバースはもとのゾーンで軽減を見る", /zonePayReds\(id, "creature", s0, fromZ\)/.test(src) && /redsFor\(id, "creature", "hand"\)/.test(src), true);
eq("redsFor・s3・s6 にもとのゾーン（zAs）", /const redsFor = \(id, mode, zAs\)/.test(src) && /zone: zAs \|\| zoneOf\(s0, id\)/.test(src), true);
eq("[水(5)]支払いも手札以外なら zp", /o\.zone \? \{ \.\.\.alt, zp: true \} : alt/.test(src), true);
eq("zone の印がなくても zp なら軽減をボタンに出す", /if \(\(!o\.zone && !o\.zp\) \|\| !\(o\.cost > 0\)\) return o;/.test(src), true);
// 公式Q&A：ジャシン帝の軽減はアビスラッシュ・ムゲンクライム・フシギバースに入る（2022.9.16）→ 墓地のゾーンの軽減で効く
const GI = card("大樹王 ギガンディダノス");
eq("ギガンディダノスはフシギバース", !!altAbilities(GI).find((a) => a.k === "fushigi"), true);
eq("ジャシン帝は墓地から召喚するギガンディダノスに効く", applies(rt[0], GI, "creature", "grave"), true);

// 7. 担当 zonepay2：数える軽減で、使うカード自身は数えない（保留状態。Q&A 2025.4.18・2023.7.21。総合ルール 409.1c）
eq("countFor は使うカード（self）を数えない", /const countFor = \(spec, s0 = live\.current, self = null\)/.test(src) && /x !== self \/\* 担当 zonepay2 \*\//.test(src), true);
eq("シンパシーは countFor に自分を渡す", /countFor\(a\.spec, live\.current, id\)/.test(src), true);
eq("昔のシンパシーの数えも自分を除く", /x !== id \/\* 担当 zonepay2：使うカード自身は数えない \*\//.test(src), true);
eq("カード自身の数える軽減も自分を除く", /countFor\(r\.spec, s0, id\)/.test(src), true);
eq("s3・s6 の数えも自分を除く", (src.match(/s3Count\(per, owner, src, s0, id\)/g) || []).length, 2);
eq("s3Count は used を除く", /\(x !== src \|\| !per\.other\) && x !== used/.test(src), true);
// ウラギリダムス（墓地のクリーチャーの数のシンパシー）が墓地にあり、墓地のクリーチャーが自分を入れて3体：数えるのは2体
{
  const grave = [UD, card("ボルシャック・ドラゴン"), card("かぐやば姫")].map((c, i) => ({ id: "g" + i, c }));
  const cnt = (self) => grave.filter((x) => x.id !== self && matchFilter({ type: "クリーチャー" }, x.c)).length;
  eq("自分を入れずに数える（墓地のクリーチャー3体 → 2）", cnt("g0"), 2);
}

// 8. 担当 zonepay2（2回目）：表向きのシールドにある自分は数えない・フシギバースでマナに置くクリーチャーの軽減も効く（Q&A 2021.9.24《ボルシャック・西南・ドラゴン》）
eq("表向きのシールドを数えるときも自分を除く", /shieldUpCount\(s0\) - \(self != null && s0\.z\.shield\.includes\(self\) && s0\.cards\[self\]\.up \? 1 : 0\)/.test(src) && /shieldUpCount\(st\) - \(st\.z\.shield\.includes\(id\) && st\.cards\[id\]\.up \? 1 : 0\)/.test(src), true);
{
  const ax = src.slice(src.indexOf("const altExec_ = () => {"), src.indexOf("const altCancel = () => {"));
  eq("フシギバースの軽減はマナに置く前に見る（preReds が change より前）", ax.indexOf("const preReds") > 0 && ax.indexOf("const preReds") < ax.indexOf("change(`代わりのコスト"), true);
  eq("マナに置くクリーチャーのササゲールは使えない", /rs\.filter\(\(r\) => !\(r\.sasage && chosen\.includes\(r\.src\)\)\)/.test(ax), true);
}
const SN = card("ボルシャック・西南・ドラゴン");
const rs = reducersOf(SN);
eq("西南はドラゴンの召喚コストを2少なく（ゾーンの決まりなし）", rs[0] && rs[0].n === 2 && !rs[0].zone, true);
// 能力で墓地から召喚（テブルカッケ＝エディ）は s1zu の zp で盤面の軽減が入り、《～黒馬の騎兵長～》は墓地の自分を数えない（Q&A 2025.4.18）
const KB = card("～黒馬の騎兵長～");
eq("黒馬の騎兵長は墓地のカードを数える軽減（countFor で自分を除く）", (selfReductions(KB)[0] || {}).k, "count");

console.log(ng ? `NG ${ng}件` : "ALL OK");
if (ng) process.exit(1);
