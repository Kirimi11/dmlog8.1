// 担当 neosick：NEO・G-NEO進化の召喚酔いのテスト：node tools/neosick-test.mjs
// 下にカードがある間だけ進化（召喚酔いしない）。同じターンに下のカードがすべて離れたら召喚酔いに戻る（公式Q&A 46523・46524・41077）
import fs from "node:fs";
const { evoNow, newNonEvo, btUnder } = await import(new URL("../src/fx/neosick.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const T = 5;
const card = (t, under = [], bt = T) => ({ c: { t }, under, bt });

// ① NEO・G-NEO
ok(evoNow(card("G-NEOクリーチャー", ["x"])), "G-NEO：下にカードがあれば進化");
ok(!newNonEvo(card("G-NEOクリーチャー", ["x"]), T), "G-NEO進化で出たターンは召喚酔いしない");
ok(newNonEvo(card("G-NEOクリーチャー", []), T), "同じターンに下のカードがすべて離れたら召喚酔い（Q&A 46523）");
ok(newNonEvo(card("NEOクリーチャー", []), T), "NEO：下のカードがなくなったら召喚酔い");
ok(!newNonEvo(card("NEOクリーチャー", ["x", "y"].slice(1)), T), "下のカードが一部だけ離れた：まだ進化");
ok(!newNonEvo(card("NEOクリーチャー", ["tamaseed"]), T), "下がタマシード（シンカライズ）でも進化（Q&A 41077）");
ok(!newNonEvo(card("G-NEOクリーチャー", [], T - 1), T), "前のターンに出たものは、下がなくなっても召喚酔いしない");
ok(!newNonEvo(card("NEOクリーチャー", ["x"]), T), "ふつうに出したNEOに、あとから下へカードを置いたら攻撃できる");
ok(evoNow(card("NEO GRクリーチャー", ["x"])) && evoNow(card("G-NEOサイキック・クリーチャー", ["x"])), "NEO GR・G-NEOサイキックも同じ");
// ② ふつうの進化・ふつうのクリーチャー
ok(evoNow(card("進化クリーチャー", [])) && !newNonEvo(card("進化クリーチャー", []), T), "進化クリーチャーは下がなくなっても進化のまま");
ok(evoNow(card("スター進化クリーチャー", ["x"])), "スター進化も進化");
ok(!evoNow(card("クリーチャー", ["x"])) && newNonEvo(card("クリーチャー", ["x"]), T), "ふつうのクリーチャーは下にカードがあっても進化ではない");
ok(!evoNow(null) && !evoNow({}), "カードがないとき");
// ③ 下に置いたカードの出たターン
ok(btUnder({ bt: 2 }, true, T) === 2, "バトルゾーンから下に入ったカードは、もとの出たターンのまま");
ok(btUnder({ bt: 2 }, false, T) === T, "ほかのゾーンから下に置いたカードは、このターンに出た扱い（Q&A 40527・33290）");
ok(btUnder({}, true, T) === T, "出たターンがわからないときはこのターン");

// ④ 一人回しの画面のコードが新しい判定を使っているか
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/if \(c\.bt !== st\.turn \|\| evoNow\(c\)\) return false;/.test(src), "sickOf がいまの進化の状態で召喚酔いを決める");
ok(!/bt: -1/.test(src), "進化・侵略・入れ替えで出たターンを消していない（bt: -1 がない）");
ok(/bt: btUnder\(s\.cards\[x\], z === "battle", s\.turn\)/.test(src), "進化元にしたカードの出たターン");
ok(/c\.bt = btUnder\(c, from === "battle" \|\| !!par, s\.turn\)/.test(src), "下に置いたカードの出たターン");
ok((src.match(/\(!sickOf\(id\) \|\| plHaste\(id\)\)/g) || []).length >= 3, "CPU・攻撃ボタンも sickOf を使う");

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
