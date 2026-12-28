// CPU の効果の中の選択（src/cpuChoice.js）：種類の見分け・行き先・並べ方・先読みとの合わせ方。先読み（cpuLook.js の kind "fx"）は自分のシールドの中身を使わない
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { chKind, destModes, rankChoice, decide } = await import("../src/cpuChoice.js");
const { cloneFor, simFromView, lookDecide } = await import("../src/cpuLook.js");
let ng = 0; const ok = (c, t) => { console.log(`${c ? "OK" : "NG"} ${t}`); if (!c) ng++; };
ok(chKind({ k: "pick", from: "look", to: "hand", alt: "mana", n: 1 }) === "chD", "手札に加えるかマナゾーンに置く＝行き先");
ok(chKind({ k: "pick", from: "look", to: "hand", n: 1 }) === "chH" && chKind({ k: "pick", from: "hand", to: "mana", n: 1 }) === "chM", "手札に加える・マナに置く");
ok(chKind({ k: "pick", from: "hand", to: "grave", n: 1 }, { k: "borrow" }) === null, "捨てたカードの能力を使う効果は、今までの選び方のまま");
ok(chKind({ k: "pick", from: "shield", to: "hand", n: 1 }) === null && chKind({ k: "pick", from: "look", to: "hand", n: 1, forOpp: 1 }) === null, "シールド・相手の効果は対象にしない");
const dm = destModes({ k: "modes", n: 1, options: [{ text: "手札に加える" }, { text: "マナゾーンに置く" }] });
ok(dm && dm.hand === 0 && dm.mana === 1 && !destModes({ k: "modes", n: 1, options: [{ text: "カードを1枚引く" }, { text: "マナゾーンに置く" }] }), "手札かマナかのモード");
const c = (id, cost, civ = ["自然"]) => ({ id, n: id, cost, civ, tags: {} }), m = (n) => Array.from({ length: n }, (_, i) => ({ id: `m${i}`, civ: ["自然"], tap: false }));
const both = (card) => ["hand", "mana"].map((to) => ({ id: card.id, card, to, from: "look" }));
const early = rankChoice(both(c("x", 7)), { hand: [c("a", 4), c("b", 5), c("d", 6)], mana: m(2), charged: true, free: 0 }, { turn: 2 });
ok(early[0].to === "mana", "重いカードばかりの2ターン目は、7コストの1枚をマナに置く");
const late = rankChoice(both(c("x", 7)), { hand: [], mana: m(9), charged: true, free: 9 }, { turn: 9 });
ok(late[0].to === "hand", "手札がなく、すぐ使えるなら手札に加える");
const civ = rankChoice([{ id: "f", card: c("f", 2, ["火"]), to: "mana", from: "hand" }, { id: "g", card: c("g", 2, ["自然"]), to: "mana", from: "hand" }], { hand: [c("f", 2, ["火"]), c("g", 2), c("h", 4, ["火"])], mana: m(3), charged: true, free: 0 }, { turn: 3 });
ok(civ[0].id === "f", "手札の火のカードを使えるように、火のカードをマナに置く");
const l = [{ v: 10 }, { v: 9 }];
ok(decide(l, null).i === 0 && decide(l, { n: 16, rate: [0.3, 0.7] }).i === 1 && decide(l, { n: 16, rate: [0.5, 0.52] }).i === 0, "先読みの差がはっきりした時だけ、計画の1番と替える");
const V = (sh) => ({ me: { hand: ["A"], mana: [{ n: "A" }], board: [], shield: sh, deck: ["C", "C", "C", "B"], grave: [], turn: 3 }, opp: { hand: 1, mana: [], board: [], shield: 1, deck: 5, grave: [], turn: 3, pool: ["A"] }, used: [], cur: "me" });
const K = { A: { n: "A", k: "2", c: ["自然"], t: "クリーチャー", a: [], p: "1000" }, B: { n: "B", k: "9", c: ["火"], t: "クリーチャー", a: [], p: "9000" }, C: { n: "C", k: "3", c: ["自然"], t: "クリーチャー", a: [], p: "3000" } };
const seen = new Set(); for (let i = 0; i < 60; i++) { const S = simFromView(V(["B", "B"]), K), H = cloneFor(S.G, 0, Math.random, { opool: S.opool }); seen.add(H.P[0].shield.map((x) => x.c.n).join("")); }
ok(seen.size > 1, "先読みの中の自分のシールドは、山札と混ぜ直してある（中身を知らない）");
const r = lookDecide({ kind: "fx", view: V(["C"]), cards: K, opts: [{ n: "C", from: "look", to: "hand", go: 2 }, { n: "C", from: "look", to: "mana", go: 2 }, { n: "", from: "top", to: "mana", go: 2 }], n: 4, ms: 400, seed: 3 });
ok(r.n >= 2 && r.rate.length === 3, "先読みで行き先を比べる");
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0);
