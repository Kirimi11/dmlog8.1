// 担当 viva：《真実の名 ビバ・ラ・レヴォリューション》などの「ガチンコ・ジャッジに勝った数だけ、相手の〜を1体選ぶ」のテスト（node tools/viva-test.mjs）
import fs from "fs";
import { effectsOf } from "../src/effects.js";
import { vivaPlan, vivaRepSteps, vivaCpuCand } from "../src/fx/viva.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); return { ...c, e: (tx[n] || [])[0], ...(c.b ? { b: c.b.map((f, i) => ({ ...f, e: tx[n][i + 1] })) } : {}) }; };
// 1. 読み取り：出た時・離れた時の両方で、くり返すガチンコ・ジャッジのあとに「勝った数だけ -4000」
const V = card("真実の名 ビバ・ラ・レヴォリューション");
for (const mode of ["creature", "leave"]) {
  const st = effectsOf(V, mode).steps;
  eq(`ビバ（${mode}）：ガチンコ・ジャッジをくり返す`, st[0] && st[0].k === "gachi" && st[0].b5loop, true);
  const y = st[1] || {};
  eq(`ビバ（${mode}）：勝った数だけ相手のクリーチャーを1体選ぶ`, [y.k, y.who, y.zone, y.n, y.power, y.until, y.vivaRep], ["oact", "me", "battle", 1, -4000, "turn", { b5: "gwins" }]);
}
// 2. R.S.F.K.：勝った回数、相手のシールドを1つブレイク
for (const n of ["R.S.F.K.", "R.S.F.K.／オールイン・チャージャー"]) {
  const y = (effectsOf(card(n), "attack").steps || [])[1] || {};
  eq(`${n}：勝った回数、シールドを1つブレイク`, [y.k, y.zone, y.n, !!y.brk, y.vivaRep], ["oact", "shield", 1, true, { b5: "gwins" }]);
}
// 3. 勝った数だけ分ける（公式Q&A：選ぶのはジャッジの後・同じクリーチャーでもよい）
const x = effectsOf(V, "creature").steps[1];
const opp = { battle: [{ n: "A", p: 3000 }, { n: "B", p: 7000 }, { n: "C", p: 12000 }] };
eq("0回勝ち：選ばない", vivaRepSteps(x, 0, { vs: true, opp }).steps.length, 0);
eq("一人回し：省略してログ", [vivaRepSteps(x, 2, { vs: false }).steps.length, /一人回しでは相手がいないので省略/.test(vivaRepSteps(x, 2, { vs: false }).msg)], [0, true]);
const r3 = vivaRepSteps(x, 3, { vs: true, opp });
eq("3回勝ち：1体ずつ3回", r3.steps.map((y) => [y.n, y.power, !!y.vivaRep]), [[1, -4000, false], [1, -4000, false], [1, -4000, false]]);
eq("3回勝ち：回数の表示", r3.steps.map((y) => /（\d\/3回目）$/.test(y.text)), [true, true, true]);
// 4. CPUの選び方：倒せるもののうち大きいものから
eq("3回：7000に2回・3000に1回", vivaPlan(opp.battle, 3, 4000), ["B", "B", "A"]);
eq("1回：3000を倒す", vivaPlan(opp.battle, 1, 4000), ["A"]);
eq("4回：12000に3回・3000に1回", vivaPlan(opp.battle, 4, 4000), ["C", "C", "C", "A"]);
eq("3回：2体倒せるほうを選ぶ（12000の1体より7000と3000）", vivaPlan(opp.battle, 3, 4000).sort(), ["A", "B", "B"]);
eq("倒せないときは大きいものに", vivaPlan([{ n: "Z", p: 20000 }], 2, 4000), ["Z", "Z"]);
eq("クリーチャーでないものは選ばない", vivaPlan([{ n: "F", p: 0, nc: 1 }, { n: "G", p: 1000 }], 1, 4000), ["G"]);
eq("相手のクリーチャーがいない", vivaPlan([], 2, 4000), []);
eq("計画は手順に入る", r3.steps.map((y) => y.cpuPick), ["B", "B", "A"]);
const cand = [{ dataset: { ocand: "0" } }, { dataset: { ocand: "1" } }];
eq("CPU：計画のカードを選ぶ", vivaCpuCand({ cpuPick: "B" }, cand, opp.battle).map((d) => d.dataset.ocand), ["1"]);
eq("CPU：計画のカードがもういない → ふだんの選び方", vivaCpuCand({ cpuPick: "Q" }, cand, opp.battle), null);
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
