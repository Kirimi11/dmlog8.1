// 全カード点検 ha（12-24・3回目）のテスト（node tools/ha-test.mjs）：A2-09〜13
import { effectsOf, parseFilter, matchFilter, parseIf } from "../src/effects.js";
import { condHA } from "../src/fx/ha.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const C = (n) => findCard(n);
const st = (n, k) => { const r = effectsOf(C(n), k); return (r && r.steps) || []; };
const by = (a, k) => a.filter((x) => x.k === k);
// ---- A2-09 ----
for (const n of ["弾丸のリュウセイ・リボルバー", "未知なる弾丸 リュウセイ"]) ok(st(n, "creature")[0].keep === true && st(n, "creature")[0].n === 6, `${n}：選んだ6枚を残す`);
ok(!matchFilter(parseFilter("クリーチャー以外のカード"), C("ボルシャック・ドラゴン")) && matchFilter(parseFilter("クリーチャー以外のカード"), C("ホーリー・スパーク")), "クリーチャー以外のカード");
ok(st("暴座の羊駱駝", "creature")[1].up === true && st("守護大帝 ストーンゴルド", "attack")[0].up === true, "表向きのままシールドに");
// ---- A2-10 ----
ok(by(st("「絶対の楯騎士」", "creature"), "pick")[1].up === true, "絶対の楯騎士：もう1枚は表向き");
{ const f = st("The ネギミソ漢", "creature")[1].f; ok(matchFilter(f, { n: "The 名人", t: "クリーチャー", k: "1", c: [] }) && matchFilter(f, { n: "The ネギミソ漢", t: "クリーチャー", k: "1", c: [] }) && !matchFilter(f, C("ボルシャック・ドラゴン")), "ネギミソ漢：漢か名人"); }
{ const x = st("スパイク・スピーゲル", "creature"); ok(x[0].k === "if" && x[0].c.ha && x[0].c.neg && x[1].ig === x[0].g, "スピーゲル：手札以外から出た時"); ok(condHA(x[0].c.ha, { cards: { 1: { ent: "hand" } } }, 1) === true && condHA(x[0].c.ha, { cards: { 1: { ent: "grave" } } }, 1) === false, "スピーゲル：どこから出たか"); }
{ const f = st("真実の名 ラゴン・NEX", "creature")[0].f; ok(!matchFilter(f, C("ボルシャック・ドラゴン")) && matchFilter(f, C("ステッピ・ジナン")), "ラゴン・NEX：3つの名前だけ"); }
ok(st("天井院さま／床弾坊", "spell")[0].f.dyn.cnt.d7 === "oppGrave" && !st("天井院さま／床弾坊", "spell")[0].f.word, "床弾坊：相手の墓地の枚数");
for (const [n, k, o] of [["モモダチ ケントナーク", "attack", 3], ["ケツカッちん", "creature", 2]]) { const x = st(n, k)[0]; ok(x.k === "modes" && x.options.length === o && x.options[1].steps[0].from === "shield", `${n}：自分のシールドもブレイクできる`); }
// ---- A2-11 ----
{ const x = st("ラ・ズーネヨマ・パンツァー／逆転のオーロラ", "spell")[0]; ok(x.from === "shield" && x.to === "mana" && x.n === 99, "逆転のオーロラ：シールドをマナへ"); }
for (const n of ["超次元ブルーホワイト・ホール", "超次元ブラックブルー・ホール", "貝獣 カイバシラ／コバシーラ・ポコポーコ", "サーフ a.k.a. 無敵", "漂流大陸の進撃"]) ok(by(st(n, "spell"), "grant").some((x) => x.kws.includes("ブロックされない")), `${n}：ブロックされない`);
for (const n of ["サーフ a.k.a. 無敵", "漂流大陸の進撃"]) ok(by(st(n, "spell"), "grant").some((x) => /(?:は|すべて)、?攻撃されない/.test(x.text)), `${n}：攻撃されない`);
{ const g = by(st("ドスコイ・イチバンボシ", "creature"), "grant")[0]; ok(g.bplus === 1 && g.kws.length === 2, "ドスコイ：シールドをさらに1枚"); }
ok(by(st("護蓮妖精ミスティーナ", "attack"), "grant")[0].kws.some((k) => /パワー5000以下のクリーチャーにブロックされない/.test(k)), "ミスティーナ");
{ const x = st("サイバー・K・ウォズレック／ウォズレックの審問", "creature")[0]; ok(x.k === "modes" && x.options[2].steps[0].op === "ocastg" && x.options[2].steps[0].kmax === 3, "ウォズレック：相手の墓地からも"); }
ok(st("音奏 シャンタン", "creature")[0].tapf === "untapped", "タップしてもよい：アンタップしているものだけ");
void parseIf;
export { ok, st, by, C };
const done = () => { console.log(ng ? `NG ${ng}件` : "OK"); process.exit(ng ? 1 : 0); };
setTimeout(done, 0);
