// 担当 spec：「召喚によって出た時」と「呪文を唱えた」の数え方のテスト：node tools/summon-cast-test.mjs
// ① S・トリガー・効果・ニンジャ・ストライク・メクレイドで「コストを支払わずに召喚」したクリーチャーも召喚（総合ルール 112.3a・112.3c・112.3g）
//    → SoloPlay.jsx の useTrigger / selfPutOut / ninja が sumRef を立ててから change・stepsFor を呼ぶ
// ② S・トリガー・効果で唱えた呪文も「唱えた」→ castT に数える（「そのターン自分が呪文を唱えていれば」・回数の制限）
// SoloPlay.jsx は import できないので、つなぎ忘れを文字列で確かめる（盤面の解決は2人対戦・CPU対戦で確かめる）。
import fs from "node:fs";
const E = await import(new URL("../src/effects.js", import.meta.url).href);
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const body = (name) => { const i = src.indexOf(`const ${name} = `); return i < 0 ? "" : src.slice(i, i + 20000); };

const ut = body("useTrigger");
ok(/sumRef\.current = id/.test(ut) && /finally \{\s*sumRef\.current = sum0/.test(ut), "S・トリガー・効果で召喚したクリーチャー：sumRef を立てて、終わったら元に戻す");
ok(ut.indexOf("sumRef.current = id") < ut.indexOf("change(`${byFx"), "S・トリガー：sumRef は change（出た時の見張り）より前に立てる");
ok(/if \(mode === "spell"\) castAdd\(s, turnK\(s\)\)/.test(ut), "S・トリガー・効果で唱えた呪文も castT に数える");
const sp = body("selfPutOut");
ok(/if \(x\.sum && x\.to === "battle"\) sumRef\.current = id/.test(sp) && /finally \{\s*magPaidRef\.current = mp0;\s*sumRef\.current = sum0/.test(sp), "メクレイドなど sum:true で出すクリーチャー：sumRef を立てる");
const nj = body("ninja");
ok(/sumRef\.current = h;/.test(nj) && nj.indexOf("sumRef.current = h") < nj.indexOf("change(`ニンジャ"), "ニンジャ・ストライク：召喚として sumRef を立ててから出す");
ok(/finally \{\s*sumRef\.current = sum0/.test(nj), "ニンジャ・ストライク：終わったら sumRef を元に戻す");
// stepsFor の sumOnly はsumNow（sumRef か、召喚して出た印）で判定している（判定の場所が変わったらこのテストを直す）
ok(/!x\.sumOnly \|\| sumNow\(id\)/.test(src) && /const sumNow = \(id\) => sumRef\.current === id \|\| /.test(src), "stepsFor：「召喚によって出た時」は sumRef（と、このターンに召喚して出た印）で判定");
// 読み取り側：「召喚によって出た時」が sumOnly / d.sum として読まれている（例：天地命動 バラギアラ）
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const names = Object.keys(texts).filter((n) => /召喚によって出た時/.test((texts[n] || [""])[0])).slice(0, 40);
const sumOnlyN = names.filter((n) => ((E.effectsOf({ n, t: "クリーチャー", e: texts[n][0] }, "creature") || {}).steps || []).some((x) => x.sumOnly)).length;
const watchN = names.filter((n) => (E.enterWatchers({ n, t: "クリーチャー", e: texts[n][0] }) || []).some((d) => d.sum)).length;
ok(names.length > 0 && sumOnlyN + watchN > 0, `「召喚によって出た時」のカードの読み取り（${names.length}枚中 sumOnly ${sumOnlyN}・見張り ${watchN}）`);
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
