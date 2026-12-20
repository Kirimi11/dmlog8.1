// CPUの手読み（src/cpuLook.js の readWeight・dealHidden・readOf。担当 cpurl）のテスト：node tools/cpu-read-test.mjs
// 相手がマナをあけて使わなかったカードは手札に来にくい・見せたカードは来やすい・読まないときは前と同じ配り・本物の盤面（view）からの材料
import { Sim, seeded } from "./cpu-rl/common.mjs";
const L = await import(new URL("../src/cpuLook.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => {
  console.log((c ? "OK  " : "NG  ") + m);
  if (!c) fail++;
};
const cards = {
  A: { n: "A", k: "2", c: ["火"], t: "クリーチャー", a: [], p: "3000" },
  B: { n: "B", k: "5", c: ["火"], t: "クリーチャー", a: ["W・ブレイカー"], p: "7000" },
  W: { n: "W", k: "2", c: ["水"], t: "クリーチャー", a: [], p: "2000" },
  E: { n: "E", k: "2", c: ["火"], t: "進化クリーチャー", a: [], p: "5000" },
  N: { n: "N", k: "3", c: ["火"], t: "クリーチャー", a: ["ニンジャ・ストライク 4"], p: "3000" },
};
let id = 0;
const mk = (n) => ({ id: ++id, c: Sim.simCard(cards[n]) });
const rd = { held: 2, free: 3, civ: ["火"], cre: false, known: [] };
// 1. 重み
ok(L.readWeight(rd, mk("A").c) === L.READ_EPS, "あいていたマナ（3・火）で使えたカードは下げる");
ok(L.readWeight(rd, mk("B").c) === 1, "コストが足りないカードは下げない");
ok(L.readWeight(rd, mk("W").c) === 1, "文明が足りないカードは下げない");
ok(L.readWeight(rd, mk("E").c) === 1, "進化元がいなかった進化は下げない");
ok(L.readWeight({ ...rd, known: ["A"] }, mk("A").c) === L.READ_KNOWN, "見せたカードは上げる");
ok(L.readWeight(null, mk("A").c) === 1, "読まないときは1");
ok(L.readWeight({ ...rd, dup: ["B"] }, mk("B").c) === L.READ_DUP, "前のターンにマナに置いたカードの2枚目は上げる（かぶりを埋める）");
ok(L.readWeight(rd, mk("N").c) === 1, "ニンジャ・ストライクは使えても下げない（わざと持っておく）");
// 2. 配り：A と B が半分ずつ。手札2枚（前のターンからある）は B が多くなる
{
  const pool = [];
  for (let i = 0; i < 10; i++) pool.push(mk("A"), mk("B"));
  const rng = seeded(5);
  let nb = 0;
  let nb0 = 0;
  for (let t = 0; t < 400; t++) {
    nb += L.dealHidden(pool, 2, 5, rd, rng).hand.filter((x) => x.c.n === "B").length;
    nb0 += L.dealHidden(pool, 2, 5, null, rng).hand.filter((x) => x.c.n === "B").length;
  }
  ok(nb / 800 > 0.8 && Math.abs(nb0 / 800 - 0.5) < 0.08, `手読みで手札の B が増える（${Math.round((nb / 800) * 100)}%・読まないと ${Math.round((nb0 / 800) * 100)}%）`);
  const d = L.dealHidden(pool, 4, 5, { ...rd, held: 1 }, seeded(9));
  ok(d.hand.length === 4 && d.shield.length === 5 && d.deck.length === 11, "枚数は手札4・シールド5・山札の残り");
  const ids = new Set([...d.hand, ...d.shield, ...d.deck].map((x) => x.id));
  ok(ids.size === 20, "同じカードを2回使わない");
}
// 3. 読まないときは前と同じ配り（混ぜてから手札・シールド・山札の順に切る）
{
  const pool = ["A", "B", "W", "A", "B", "W", "A", "B"].map(mk);
  const shuffle = (a, rng) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const old = shuffle(pool.slice(), seeded(3));
  const d = L.dealHidden(pool, 3, 2, null, seeded(3));
  ok([...d.hand, ...d.shield, ...d.deck].map((x) => x.id).join() === old.map((x) => x.id).join(), "読まないときの配りは前と同じ");
}
// 4. 本物の盤面（view）から：相手のあいたマナ2枚（火）・前のターンからの手札2枚
{
  const view = {
    me: { hand: ["A"], mana: [{ n: "A" }], board: [], shield: ["A"], deck: ["A", "A"], grave: [], turn: 3 },
    opp: { hand: 3, mana: [{ n: "A" }, { n: "A" }, { n: "B", tap: true }], board: [], shield: 5, deck: 10, grave: [], turn: 3, pool: ["A", "B", "A", "B", "A", "B", "A", "B", "A", "B", "A", "B", "A", "B", "A", "B", "A", "B"], read: { held: 2, known: ["B", "Z"], dup: ["A", "Z"] } },
    used: [],
    cur: "me",
  };
  const { read, opool, G } = L.simFromView(view, cards);
  ok(read && read.held === 2 && read.free === 2 && read.civ.join() === "火" && read.known.join() === "B" && read.dup.join() === "A", "あいていたマナ・文明・見せたカード（デッキにないものは除く）");
  const o = opool(G.P[1], seeded(1));
  ok(o.length === 18 && o.filter((x) => x.c.n === "A").length === 9, "相手のカードは見えていないカードから重ならないように（枚数読み）");
  const v2 = { ...view, opp: { ...view.opp, read: null } };
  ok(L.simFromView(v2, cards).read === null, "材料がなければ読まない");
}
// 5. 練習の対戦：手読みありの先読みで最後まで動く
{
  const { DECKS, lookup, Train } = await import("./cpu-rl/common.mjs");
  const decks = Train.prepDecks(DECKS, lookup);
  const mr = Math.random;
  const rng = seeded(11);
  Math.random = rng;
  try {
    const a = L.makeLookAgent(null, {}, { n: 2, k: 3, read: {}, seed: 3 });
    const b = Sim.makeAgent(null, {});
    const r = Sim.playGame([decks[0].names, decks[1].names], [a, b], { rng, lookup, cardCache: new Map(), maxTurn: 12 });
    ok(r && r.turns > 0 && a.stats.dec > 0, `手読みつきの先読みで1戦できる（${r.turns}ターン・判断${a.stats.dec}回）`);
  } finally {
    Math.random = mr;
  }
}
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
