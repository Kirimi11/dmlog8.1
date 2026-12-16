// デッキの確率（初動チェック・カードごとの確率・デッキのヒント）のテスト：node tools/deck-odds-test.mjs
const R = await import(new URL("../src/deckrules.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const near = (a, b) => Math.abs(a - b) < 1e-6;
// 40枚に4枚、手札5枚：0枚 C(36,5)/C(40,5)=376992/658008、ちょうど1枚 4×C(36,4)/C(40,5)=235620/658008
const o = R.firstMoveOdds(40, 4, 5);
ok(near(o.p, (1 - 376992 / 658008) * 100), "1枚以上（40枚に4枚・手札5枚）");
ok(near(o.p2, (1 - 376992 / 658008 - 235620 / 658008) * 100), "2枚以上（超幾何分布）= " + o.p2.toFixed(2) + "%");
ok(o.p2 < o.p, "2枚以上は1枚以上より小さい");
ok(R.firstMoveOdds(40, 1, 10).p2 === 0, "1枚しかないカードは2枚以上 0%");
ok(near(R.firstMoveOdds(40, 40, 5).p2, 100) && near(R.firstMoveOdds(40, 40, 5).p, 100), "全部が初動なら100%");
ok(near(R.firstMoveOdds(40, 39, 5).p2, 100), "39枚が初動で手札5枚なら必ず2枚以上");
// 合計が1になるか（0枚・1枚・2枚以上）
const t = R.firstMoveOdds(40, 12, 8);
let p0 = 1; for (let i = 0; i < 8; i++) p0 *= (28 - i) / (40 - i);
ok(t.p2 > 0 && t.p2 < t.p && near(100 - t.p, p0 * 100), "12枚・手札8枚の 0枚の確率");
ok(R.firstMoveOdds(0, 4, 5).p2 === 0 && R.firstMoveOdds(40, 0, 5).p2 === 0, "空のときは0");
// カードごとの確率（1〜5ターン目、先攻は手札4+ターン・後攻は5+ターン）
const to = R.turnOdds(40, 4, 5);
ok(to.length === 5 && to[0].t === 1 && to[4].t === 5, "1〜5ターン目");
ok(near(to[0].first, R.firstMoveOdds(40, 4, 5).p) && near(to[0].second, R.firstMoveOdds(40, 4, 6).p), "1ターン目：先攻は手札5枚、後攻は6枚");
ok(near(to[1].first, to[0].second), "先攻2ターン目と後攻1ターン目は同じ（手札6枚）");
ok(to.every((o, i) => o.second > o.first && (i === 0 || o.first > to[i - 1].first)), "後攻のほうが高く、ターンが進むほど高い");
// デッキのヒント（やさしめ。はっきり少ない・多いときだけ）
const T = await import(new URL("../src/deckTools.js", import.meta.url).href);
const keys = (s) => T.deckHints(s).map((x) => x.k).join(",");
ok(keys({ total: 40, low: 8, trig: 8, avg: 4.2, civs: 2 }) === "", "ふつうのデッキにはヒントなし");
ok(keys({ total: 40, low: 3, trig: 8, avg: 4.2, civs: 2 }) === "low", "2コスト以下が3枚なら「少なめ」");
ok(keys({ total: 40, low: 4, trig: 4, avg: 5.5, civs: 3 }) === "", "4枚・平均5.5・3文明は出さない（ひかえめ）");
ok(keys({ total: 40, low: 0, trig: 2, avg: 6.1, civs: 4 }) === "low,trig,heavy,civ", "全部あてはまる");
ok(T.deckHints({ total: 20, low: 0, trig: 0, avg: 9, civs: 5 }).length === 0, "30枚より少ない（作りかけ）なら出さない");
ok(T.deckHints({ total: 40, low: 1, trig: 8, avg: 4, civs: 2 })[0].why.includes("1枚"), "理由に枚数が入る");
console.log(fail ? `NG ${fail}件` : "ALL OK");
process.exit(fail ? 1 : 0);
