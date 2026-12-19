// CPUの先読み（src/cpuLook.js。担当 cpurl）のテスト：node tools/cpu-look-test.mjs
// 本物の盤面（view）からの写し・はっきりした場面で正しい手を選ぶ・同じ乱数なら同じ答え・練習の対戦の中で最後まで動く
import { RL, Sim, Train, lookup, DECKS, seeded } from "./cpu-rl/common.mjs";
const L = await import(new URL("../src/cpuLook.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => {
  console.log((c ? "OK  " : "NG  ") + m);
  if (!c) fail++;
};
const model = RL.cleanModel(JSON.parse((await import("node:fs")).readFileSync(new URL("../public/cpu-model.json", import.meta.url), "utf8")));
// カード（cards.json の形）
const cards = {
  A: { n: "A", k: "2", c: ["火"], t: "クリーチャー", a: [], p: "3000" },
  B: { n: "B", k: "5", c: ["火"], t: "クリーチャー", a: ["W・ブレイカー"], p: "7000" },
  S: { n: "S", k: "3", c: ["火"], t: "クリーチャー", a: ["スピードアタッカー"], p: "2000" },
  R: { n: "R", k: "3", c: ["火"], t: "呪文", a: ["S・トリガー"], e: "相手のクリーチャーを1体破壊する。", p: "" },
  K: { n: "K", k: "2", c: ["火"], t: "クリーチャー", a: ["ブロッカー"], p: "4000" },
};
const deck = ["A", "A", "A", "B", "B", "S", "S", "R", "R", "K"];
const view = (o = {}) => ({
  me: { hand: ["A", "B", "S"], mana: [{ n: "A" }, { n: "A" }, { n: "R" }], board: [{ n: "B", p: 7000, b: 2 }], shield: ["A", "R", "K", "A", "S"], deck: [...deck, ...deck], grave: [], turn: 4, ...(o.me || {}) },
  opp: { hand: 4, mana: [{ n: "A" }, { n: "A" }, { n: "R" }], board: [], shield: 5, deck: 20, grave: [], turn: 4, pool: [...deck, ...deck, ...deck], ...(o.opp || {}) },
  used: [],
  cur: "me",
});

// 1. 写し
{
  const { G } = L.simFromView(view(), cards);
  ok(G.P[0].hand.length === 3 && G.P[0].mana.length === 3 && G.P[0].board.length === 1 && G.P[0].shield.length === 5, "自分の手札・マナ・バトルゾーン・シールドの数");
  ok(G.P[1].hand.length === 4 && G.P[1].shield.length === 5 && G.P[1].deck.length === 20, "相手の手札・シールド・山札の数（読んだデッキのカードで）");
  ok(G.P[0].board[0].c.brk === 2 && G.P[0].board[0].c.power === 7000, "パワー・ブレイク数は本物の盤面の値");
  ok((G.first + G.T) % 2 === 0, "今は自分のターン");
}
// 2. はっきりした場面：相手のシールド0・ブロッカーなし（こちらもシールド0で、相手の次のターンに負ける）。攻撃しない（ふつうの手）より、プレイヤーを攻撃（とどめ）を選ぶ
const threat = [{ n: "B", p: 7000, b: 2 }, { n: "B", p: 7000, b: 2 }];
{
  const r = L.lookDecide({ view: view({ me: { shield: [] }, opp: { shield: 0, board: threat } }), cards, kind: "atk", a: 0, opts: [-1, "pl"], model, n: 4 });
  ok(r.best === 1 && r.rate[1] === 1, `とどめがあれば攻撃する（勝率 ${r.rate.map((x) => Math.round(x * 100)).join("%・")}%）`);
}
// 3. スピードアタッカーでとどめ：使わない（ふつうの手）より、使う
{
  const v = view({ me: { board: [], hand: ["S", "A"], shield: [] }, opp: { shield: 0, board: threat } });
  const r = L.lookDecide({ view: v, cards, kind: "use", opts: [-1, 0], model, n: 4 });
  ok(r.best === 1, `とどめをさせるクリーチャーを使う（勝率 ${r.rate.map((x) => Math.round(x * 100)).join("%・")}%）`);
}
// 4. 同じ乱数なら同じ答え・時間の上限があっても2回ずつは打つ
{
  const q = { view: view(), cards, kind: "charge", opts: [0, 1, 2], model, n: 6, seed: 42 };
  const a = L.lookDecide(q);
  const b = L.lookDecide(q);
  ok(a.best === b.best && a.rate.join() === b.rate.join() && a.n === 6, `同じ乱数なら同じ答え（${a.rate.map((x) => Math.round(x * 100)).join("%・")}%）`);
  const c = L.lookDecide({ ...q, ms: 1 });
  ok(c.n === 2, "時間が足りなくても候補ごとに2回は打つ");
}
// 5. Math.random を元に戻す
{
  const R0 = Math.random;
  L.lookDecide({ view: view(), cards, kind: "charge", opts: [0, 1], model, n: 2 });
  ok(Math.random === R0, "Math.random を元に戻す");
}
// 6. 練習の対戦の中で最後まで動く（先読みのCPUとふつうのCPU）
{
  const decks = Train.prepDecks(DECKS, lookup).slice(0, 6);
  const cardCache = new Map();
  let done = 0;
  let dec = 0;
  for (let i = 0; i < 4; i++) {
    const rng = seeded(4000 + i);
    Math.random = rng;
    const a = L.makeLookAgent(model, { deckCtx: decks[i].dc }, { n: 2, seed: i + 1 });
    const b = Sim.makeAgent(null, { deckCtx: decks[i + 1].dc });
    const r = Sim.playGame([decks[i].names, decks[i + 1].names], [a, b], { rng, lookup, cardCache, maxTurn: 25 });
    if (r.win === 0 || r.win === 1 || r.win === -1) done++;
    dec += a.stats.dec;
  }
  ok(done === 4 && dec > 0, `練習の対戦が最後まで終わる（先読みした判断 ${dec}回）`);
}
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
