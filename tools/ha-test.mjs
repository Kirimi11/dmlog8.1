// 全カード点検 ha（12-24・3回目）のテスト（node tools/ha-test.mjs）：A2-09〜13
import { effectsOf, parseFilter, matchFilter, parseIf } from "../src/effects.js";
import { condHA, perHA } from "../src/fx/ha.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const C = (n) => findCard(n);
const st = (n, k) => { const r = effectsOf(C(n), k); return (r && r.steps) || []; };
const by = (a, k) => a.filter((x) => x.k === k);
// ---- A2-09 ----
for (const n of ["弾丸のリュウセイ・リボルバー", "未知なる弾丸 リュウセイ"]) ok((st(n, "creature")[0].keep === true || st(n, "creature")[0].to === "keep") && st(n, "creature")[0].n === 6, `${n}：選んだ6枚を残す`);
ok(!matchFilter(parseFilter("クリーチャー以外のカード"), C("ボルシャック・ドラゴン")) && matchFilter(parseFilter("クリーチャー以外のカード"), C("ホーリー・スパーク")), "クリーチャー以外のカード");
ok(st("暴座の羊駱駝", "creature")[1].up === true && st("守護大帝 ストーンゴルド", "attack")[0].up === true, "表向きのままシールドに");
// ---- A2-10 ----
ok(by(st("「絶対の楯騎士」", "creature"), "pick")[1].up === true, "絶対の楯騎士：もう1枚は表向き");
{ const f = st("The ネギミソ漢", "creature")[1].f; ok(matchFilter(f, { n: "The 名人", t: "クリーチャー", k: "1", c: [] }) && matchFilter(f, { n: "The ネギミソ漢", t: "クリーチャー", k: "1", c: [] }) && !matchFilter(f, C("ボルシャック・ドラゴン")), "ネギミソ漢：漢か名人"); }
{ const x = st("スパイク・スピーゲル", "creature"); ok(x[0].k === "if" && x[0].c.ha && x[0].c.neg && x[1].ig === x[0].g, "スピーゲル：手札以外から出た時"); ok(condHA(x[0].c.ha, { cards: { 1: { ent: "hand" } } }, 1) === true && condHA(x[0].c.ha, { cards: { 1: { ent: "grave" } } }, 1) === false, "スピーゲル：どこから出たか"); }
{ const f = st("真実の名 ラゴン・NEX", "creature")[0].f; ok(!matchFilter(f, C("ボルシャック・ドラゴン")) && matchFilter(f, C("ステッピ・ジナン")), "ラゴン・NEX：3つの名前だけ"); }
ok(st("天井院さま／床弾坊", "spell")[0].f.dyn.cnt.opp === "grave" && !st("天井院さま／床弾坊", "spell")[0].f.word, "床弾坊：相手の墓地の枚数");
for (const [n, k, o] of [["モモダチ ケントナーク", "attack", 3], ["ケツカッちん", "creature", 2]]) { const x = st(n, k)[0]; ok(x.k === "modes" && x.options.length === o && x.options[1].steps[0].from === "shield", `${n}：自分のシールドもブレイクできる`); }
// ---- A2-11 ----
{ const x = st("ラ・ズーネヨマ・パンツァー／逆転のオーロラ", "spell")[0]; ok(x.from === "shield" && x.to === "mana" && x.n === 99, "逆転のオーロラ：シールドをマナへ"); }
for (const n of ["超次元ブルーホワイト・ホール", "超次元ブラックブルー・ホール", "貝獣 カイバシラ／コバシーラ・ポコポーコ", "サーフ a.k.a. 無敵", "漂流大陸の進撃"]) ok(by(st(n, "spell"), "grant").some((x) => x.kws.includes("ブロックされない")), `${n}：ブロックされない`);
for (const n of ["サーフ a.k.a. 無敵", "漂流大陸の進撃"]) ok(by(st(n, "spell"), "grant").some((x) => /(?:は|すべて)、?攻撃されない/.test(x.text)), `${n}：攻撃されない`);
{ const g = by(st("ドスコイ・イチバンボシ", "creature"), "grant")[0]; ok(g.bplus === 1 && g.kws.length === 2, "ドスコイ：シールドをさらに1枚"); }
ok(by(st("護蓮妖精ミスティーナ", "attack"), "grant")[0].kws.some((k) => /パワー5000以下のクリーチャーにブロックされない/.test(k)), "ミスティーナ");
{ const x = st("サイバー・K・ウォズレック／ウォズレックの審問", "creature")[0]; ok(x.k === "modes" && x.options[2].steps[0].op === "ocastg" && x.options[2].steps[0].kmax === 3, "ウォズレック：相手の墓地からも"); }
ok(st("音奏 シャンタン", "creature")[0].tapf === "untapped", "タップしてもよい：アンタップしているものだけ");
// ---- A2-12 ----
for (const [n, k] of [["オニオン・リング", "creature"], ["メガブースト・チュリス／「ぶっ飛び特攻ッス!」", "spell"]]) ok(st(n, k)[0].keep === true || st(n, k)[0].to === "keep", `${n}：選んだ方を残す`);
ok(by(st("天体かんそ君", "creature"), "pick").map((x) => x.to + !!x.bottom).join() === "manafalse,decktrue" && st("天体かんそ君", "creature").at(-1).k === "rest", "天体かんそ君");
{ const o = st("超機動罠 デンジャデオン／地獄極楽トラップ黙示録", "spell").find((x) => x.k === "modes").options; ok(o[0].steps[0].zone === "battle" && o[1].steps[0].zone === "shield" && !o[1].steps[0].f.type, "黙示録：クリーチャーかシールド"); }
ok(by(st("悪魔世界の激流", "spell"), "grant").map((x) => /相手に選ばれない$/.test(x.text) + "" + /は攻撃されない$/.test(x.text)).join() === "truefalse,falsetrue", "激流：選ばれない・攻撃されない");
{ const g = by(st("龍装者 フィフス", "creature"), "grant"); ok(g.length === 2 && /離れない/.test(g[0].text) && g[1].until === "mystart" && g[1].kws[0] === "ブロッカー", "フィフス"); }
// ---- A2-13 ----
ok(by(st("夢のジョー星", "spell"), "pick").map((x) => x.to + !!x.bottom).join() === "handfalse,decktrue,manafalse", "夢のジョー星");
{ const e = by(st("ビギニング・ザ・メラビート", "creature"), "eot")[0]; ok(e && e.to === "deck" && e.draw === 1 && !by(st("ビギニング・ザ・メラビート", "creature"), "draw").length, "ビギニング：終わりに山札の下・引く"); }
for (const [n, k] of [["自然星人", "creature"], ["ドルツヴァイ・アステリオ", "bwin"]]) { const x = by(st(n, k), "top")[0]; ok(x && x.per && x.per.zone === "mana" && x.tap && x.may, `${n}：マナの枚数だけ`); }
ok(st("フェアリー・トラップ", "spell")[1].options[1].steps[0].f.dyn.cnt[0].ha === "lookCost" && perHA({ ha: "lookCost" }, { z: { look: [1] }, cards: { 1: { c: { k: "5" } } } }, (c) => +c.k) === 5, "フェアリー・トラップ：表向きのカードのコスト");
void parseIf;
export { ok, st, by, C };
const done = () => { console.log(ng ? `NG ${ng}件` : "OK"); process.exit(ng ? 1 : 0); };
setTimeout(done, 0);
