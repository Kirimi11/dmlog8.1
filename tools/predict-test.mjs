// 予測の計算（src/predict.js）のテスト：node tools/predict-test.mjs
import { refreshLeague, addLeagueGame, nextLeagueJob, leagueToCpu, leagueSummary } from "../src/envLeague.js";
import { fitMatchupModel, forecastOpponents, recommendDecks, cpuPairsFromBench, mapDeckName, backtest, canonDeck } from "../src/predict.js";

let ng = 0;
const ok = (c, m) => {
  console.log(`${c ? "OK" : "NG"} ${m}`);
  if (!c) ng++;
};
const day = (i) => new Date(Date.UTC(2026, 8, 1 + i, 3)).toISOString();
const ms = [];
// A は B に強い（8勝2敗）、B は C に強い、C の記録は少ない
for (let i = 0; i < 10; i++) ms.push({ date: day(i), myDeck: "Aデッキ", opponentDeck: "Bデッキ", result: i < 8 ? "win" : "lose" });
for (let i = 0; i < 10; i++) ms.push({ date: day(i), myDeck: "Bデッキ", opponentDeck: "Cデッキ", result: i < 7 ? "win" : "lose" });
ms.push({ date: day(11), myDeck: "Aデッキ", opponentDeck: "Ｃデッキ", result: "win" }); // 全角の表記ゆれ
const now = new Date(day(12)).getTime();

const m = fitMatchupModel(ms, { now });
const ab = m.rate("Aデッキ", "Bデッキ");
ok(ab.p > 0.6 && ab.p < 0.85, `記録の多い組は記録に近い（A対B ${(ab.p * 100).toFixed(0)}%）`);
ok(ab.n === 10, "その組の記録の数");
const ac = m.rate("Aデッキ", "Cデッキ");
ok(ac.n === 1 && ac.p > 0.5 && ac.p < 0.95, `1戦だけの組は100%にならない（A対C ${(ac.p * 100).toFixed(0)}%）`);
ok(canonDeck("Ｃデッキ") === canonDeck("Cデッキ"), "全角半角を同じ名前に");
const unk = m.rate("Aデッキ", "見たことないデッキ");
ok(unk.p > 0.5 && unk.n === 0, "記録のない相手は地力と通算の勝ちやすさで見込む");
ok(m.strength[canonDeck("Aデッキ")] > m.strength[canonDeck("Cデッキ")], "地力：A は C より上");

// CPUどうしの対戦を足すと、記録のない組の見込みが動く
const m2 = fitMatchupModel(ms, { now, cpu: [{ my: "Aデッキ", opp: "見たことないデッキ", w: 0, l: 10 }] });
const u2 = m2.rate("Aデッキ", "見たことないデッキ");
ok(u2.p < unk.p - 0.1 && u2.cpu === 10, `CPU対戦で全敗なら見込みが下がる（${(unk.p * 100).toFixed(0)}%→${(u2.p * 100).toFixed(0)}%）`);
ok(u2.p > 0.2, "CPU対戦だけで極端にはしない");

// 相手の分布：最近の記録・取りこんだ使用率・DUEL HUB
const dist = forecastOpponents(ms, {
  now,
  externalMeta: [{ weekKey: "2026-09-07", deckType: "Dデッキ", percentage: 50 }, { weekKey: "2026-09-07", deckType: "Bデッキ", percentage: 50 }],
  tier: { week: "2026-09-14", decks: [{ key: "c", archetype: "Cデッキ", rate: 40 }, { key: "e", archetype: "Eデッキ型", rate: 10 }] },
});
const sum = dist.reduce((a, d) => a + d.share, 0);
ok(Math.abs(sum - 1) < 1e-9, "分布の合計は1");
ok(dist.some((d) => d.name === "Dデッキ") && dist.some((d) => d.name === "Eデッキ型"), "取りこんだ使用率・DUEL HUB のデッキも入る");
ok(dist.filter((d) => canonDeck(d.name) === canonDeck("Cデッキ")).length === 1, "同じデッキは1つにまとまる");

const rec = recommendDecks(m, dist, ["Aデッキ", "Bデッキ", "Cデッキ"]);
ok(rec.length === 3 && rec[0].myDeck === "Aデッキ", `使用候補の1位は A（${rec.map((r) => r.myDeck + Math.round(r.expectedRate)).join("・")}）`);
ok(rec.every((r) => r.lo <= r.expectedRate && r.expectedRate <= r.hi), "見込みの幅の中に期待勝率");

// CPU の成績を名前の組に直す
const sig = (cards) => cards.map((c) => c.n + c.q).join("|");
const bench = { "jk::X4": { w: 3, l: 1, n: 0 }, "zz::X4": { w: 1, l: 1, n: 0 } };
const pairs = cpuPairsFromBench(bench, [{ name: "Aデッキ", cards: [{ n: "X", q: 4 }] }], [{ key: "jk", archetype: "ジョーカーズ" }], sig);
ok(pairs.length === 1 && pairs[0].my === "Aデッキ" && pairs[0].opp === "ジョーカーズ" && pairs[0].w === 3, "CPU の成績をデッキ名の組に");
ok(mapDeckName("ジョーカーズ", ["赤零ジョーカーズ", "白緑リバース"]) === "赤零ジョーカーズ", "近い名前に寄せる");
ok(mapDeckName("まったく別", ["赤零ジョーカーズ"]) === null, "近くなければ寄せない");

// 精度の確かめ：その日より前の記録だけを使う（未来の記録を使っていない）
const bt = backtest(ms, { skipDays: 2 });
ok(bt.games > 0 && bt.brier != null && bt.acc != null, `過去の記録で精度を測れる（${bt.games}戦）`);
let peeked = false;
backtest(ms, {
  skipDays: 2,
  predictor: (before, start) => {
    if (before.some((x) => new Date(x.date).getTime() >= start)) peeked = true;
    return { rate: () => 0.5, dist: [] };
  },
});
ok(!peeked, "予想にはその日より前の記録だけを渡す");

// 環境デッキどうしのCPU対戦（src/envLeague.js）
const env = [
  { key: "a", archetype: "Aデッキ", rate: 20, cards: [{ n: "x", q: 40 }] },
  { key: "b", archetype: "Bデッキ", rate: 10, cards: [{ n: "y", q: 40 }] },
  { key: "c", archetype: "Cデッキ", rate: 5, cards: [{ n: "z", q: 40 }] },
];
let lg = refreshLeague({ sigs: {}, pairs: {} }, env, sig);
const j1 = nextLeagueJob(lg, env, 4);
ok(j1 && ((j1.a.key === "a" && j1.b.key === "b") || (j1.a.key === "b" && j1.b.key === "a")), "最初は使用率の大きい組から");
lg = addLeagueGame(lg, "b", "a", "a"); // b が先（左）で b の勝ち
lg = addLeagueGame(lg, "a", "b", "a"); // a の勝ち
lg = addLeagueGame(lg, "a", "c", "a");
const j2 = nextLeagueJob(lg, env, 4);
ok(j2 && [j2.a.key, j2.b.key].sort().join("") === "bc", "次は試合の少ない組");
const sm = leagueSummary(lg, env, 4);
ok(sm.games === 3 && sm.left === 9, `試合数と残り（${sm.games}・${sm.left}）`);
const ra = sm.rows.find((x) => x.key === "a");
ok(ra.w === 2 && ra.l === 1, "デッキごとの勝ち負け（左右を入れかえても正しく数える）");
const cp = leagueToCpu(lg, (k) => env.find((e) => e.key === k).archetype);
ok(cp.length === 2 && cp.every((c) => c.w + c.l > 0), "相性の見込みに渡す形");
const lg2 = refreshLeague(lg, [{ ...env[0], cards: [{ n: "x2", q: 40 }] }, env[1], env[2]], sig);
ok(!Object.keys(lg2.pairs).some((k) => k.includes("a")), "リストが変わったデッキの記録は消す");
// 環境どうしのCPU対戦で強いデッキは、記録のない相手としての地力も上がる
const many = [];
for (let i = 0; i < 20; i++) many.push({ my: "強いデッキ", opp: "弱いデッキ", w: 1, l: 0 });
const m3 = fitMatchupModel(ms, { now, cpu: many });
ok(m3.rate("Aデッキ", "強いデッキ").p < m3.rate("Aデッキ", "弱いデッキ").p, "CPU対戦で強いと出たデッキは、相手にしたときの見込みが下がる");

console.log(ng ? `NG ${ng}` : "すべて OK");
process.exit(ng ? 1 : 0);
