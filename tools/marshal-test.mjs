// 担当 marshal：《マーシャル・クロウラー》の読み取り・本物のカードでのマークロとバウMのループ・テレスコ＝テレスで出ていたまちがったループ・絶望神サガのテスト（node tools/marshal-test.mjs）
import fs from "fs";
import { effectsOf, stepLabel } from "../src/effects.js";
import { boardSigN, stockMap, findCycle, busyList, OPP_LABEL } from "../src/loopFind.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); return { ...c, e: (tx[n] || [])[0] }; };

// 1. マーシャル・クロウラー：手札を好きな枚数シールド化 → 同じ数の自分のシールドをブレイク
const M = effectsOf(card("マーシャル・クロウラー"), "creature").steps;
eq("マーシャル：手札から好きな枚数をシールドへ（任意）", [M[0].k, M[0].from, M[0].to, M[0].n, M[0].upTo, M[0].may], ["pick", "hand", "shield", 99, true, true]);
eq("マーシャル：同じ数のシールドをブレイク", [M[1].k, M[1].from, M[1].to, !!M[1].brk, M[1].dynN && M[1].dynN.moved], ["pick", "shield", "hand", true, true]);
eq("マーシャル：手順の見出しは「ブレイク」", /同じ数の自分のシールドをブレイク/.test(stepLabel(M[1])), true);
// ペテンシーは S・トリガーを持たない（ループではバウMの「EXライフ」シールドが離れた時の踏み倒しで唱える）
eq("真気楼と誠偽感の決断：S・トリガーなし", effectsOf(card("真気楼と誠偽感の決断"), "spell").strig, false);
eq("ブレイン・スラッシュ・ゼノミックナウ・ペテンズ・ゲート：S・トリガー", ["ブレイン・スラッシュ", "死神ゼノミックナウ", "ペテンズ・ゲート"].map((n) => effectsOf(card(n), "spell").strig), [true, true, true]);

// 2. ループの見つけ方
const mk = (turn, hand, grave) => ({ turn, opp: 5, z: { hand: hand.map((n, i) => "h" + i), grave: grave.map((n, i) => "g" + i), battle: [], deck: [], mana: [], shield: [] }, cards: Object.fromEntries([...hand.map((n, i) => ["h" + i, { n }]), ...grave.map((n, i) => ["g" + i, { n }])]) });
const S0 = mk(3, ["A", "B"], ["C"]);
const sig = boardSigN(S0);
const e = (name, kind, extra) => ({ name, kind, src: "x", steps: [{ k: "pick" }], ...(extra || {}) });
const MC = e("マーシャル・クロウラー", "creature"), BX = e("真邪連結 バウ・M・ロマイオン", "exlleave"), ST = e("死神ゼノミックナウ", "strig", { decl: true });
const snap = (q, list, extra) => ({ sig, stk: stockMap(list), opp: 5, q, busy: busyList(list), oe: 0, ...(extra || {}) });
const labs = (a, b, l) => Array.from({ length: b - a }, (_, i) => ({ q: a + i + 1, label: l || "効果：《X》を唱える" }));
// 2-1. 宣言したS・トリガーを使っている途中（busy）は1周の始めにしない（前は「マーシャルの出た時が増えた」とまちがえていた）
{
  const snaps = [snap(1, [BX, ST, ST]), snap(5, [BX, MC])];
  eq("S・トリガーを使っている途中は始めにしない", findCycle(snaps, labs(1, 5), []), null);
  eq("busyList：宣言したS・トリガーがあれば途中", [busyList([BX, ST]), busyList([BX, MC])], [true, false]);
}
// 2-2. 本当の1周（マーシャルの出た時・バウMの踏み倒しが残ったまま同じ盤面）：一人回しで省いた相手への効果があればループ
{
  const snaps = [snap(1, [BX, MC], { oe: 0 }), snap(20, [BX, MC], { oe: 4 })];
  const r = findCycle(snaps, labs(1, 20), []);
  eq("マークロとバウMの1周：ストックは増えない・相手への効果4つ", r && [r.gain.length, r.oppE], [0, 4]);
  eq("相手への効果もストックも増えないなら知らせない", findCycle([snap(1, [BX, MC]), snap(20, [BX, MC])], labs(1, 20), []), null);
}
// 2-3. テレスコ＝テレス：相手が捨てるたびに誘発する「引いてもよい」（相手の行動で誘発・by.opp）は増えたものに数えない
{
  const TD = (k) => e("謀遠 テレスコ＝テレス", "oppdisc", { by: { opp: true }, key: k });
  eq("相手の行動で誘発した効果は数えない", Object.keys(stockMap([TD(1), TD(2)])).length, 0);
  const snaps = [snap(1, [TD(1)]), snap(6, [TD(1), TD(2), TD(3)])];
  eq("テレスコ：引く効果が増えてもループではない", findCycle(snaps, labs(1, 6, "効果：《X》を唱える"), []), null);
  const snaps2 = [snap(1, [MC]), snap(6, [MC, MC])];
  const l2 = [...labs(1, 5), { q: 6, label: "相手の処理：相手の《ボルシャック・ドラゴン》を手札から墓地へ" }];
  eq("あいだに相手の操作が入っていたらループではない", findCycle(snaps2, l2, []), null);
  eq("相手のログの見分け", ["相手の処理：x", "相手の《A》の効果：x", "効果：相手のクリーチャーをすべてタップ"].map((x) => OPP_LABEL.test(x)), [true, true, false]);
}

// 3. 絶望神サガ：引いて捨てる → 墓地にクリーチャー3体以上なら、コスト5以下のゴッド/オリジンを出してもよい → そうしたら自分を破壊
const G = effectsOf(card("絶望神サガ"), "creature").steps;
eq("サガ：手順", G.map((y) => y.k), ["draw", "pick", "if", "pick", "self"]);
eq("サガ：条件は墓地のクリーチャー3体以上", [G[2].c.zone, G[2].c.w, G[2].c.n], ["grave", "クリーチャー", 3]);
eq("サガ：出すのは条件の続き・任意", [G[3].ig === G[2].g, G[3].may, G[3].from, G[3].to], [true, true, "grave", "battle"]);
eq("サガ：破壊は「そうしたら」（出したときだけ）", [G[4].ifPrev, G[4].to, G[4].may], [true, "grave", false]);
eq("サガ自身はコスト3のゴッド/オリジン（もう1枚のサガを出せる）", (() => { const c = db.find((x) => x.n === "絶望神サガ"); return [c.k, c.r]; })(), ["3", ["ゴッド", "オリジン"]]);

console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
