// 合体（キング・セル、ディメンジョン・セル）：デッキにセルがそろっていれば、合体後のカードを別に入れなくても出せる（12-26）
const F = "予言者クルト", D = "うごめく者ボーン・グール", CA = "天災 デドダム", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const BSD = "ボルシャック・ドラゴン", PM = { payMana: true };
const opt = (n) => (x) => { const S = x.A.S(), id = x.find(x.A, n, ["mg", "hand", "mana", "grave"]), z = Object.keys(x.A.z()).find((k) => x.A.z()[k].includes(id)); const o = z === "hand" ? S.altOptions(id) : S.zoneOpts(id, z); x.alt = o.filter((q) => !S.zoneNg(q, id)).map((q) => q.title); x.ng = o.map((q) => S.zoneNg(q, id)).join(","); x.log.push("K " + x.alt.join(" | ") + " / NG:" + x.ng); };
const VO = "新世界王 ヴォルゼオス・バラモルド", O1 = "王の思念", O2 = "王の覇気", VZ = "Volzeos-Balamord", K = ["新世界王の権威", "新世界王の思想", "新世界王の闘気"];
const GE = "境界主クゥオーン・ゲルド", C4 = ["久遠の本質の光芒", "久遠の本質の湧水", "久遠の本質の燎火", "久遠の本質の霊脈"];
const un = (x, n) => { const s = x.A.st(), i = s.z.battle.find((b) => s.cards[b].n === n); return i == null ? -1 : s.cards[i].under.length; };
const can = (x, r = /合体/) => x.alt.some((t) => r.test(t));
// 本物のデッキの行から、超次元ゾーンに合体後のカードを書かずに始める
const deck = (rows) => (x) => { const S = x.A.S(), T = x.T.P.S[x.A.k].e, db = T.cardsNow(); x.start = S.setupOf(rows.map(([n, q]) => ({ n, q, c: T.findCard(db, n) }))); };
export default [
  { q: 1, t: "バラモルド：手札のセルを押して合体。手札1・マナ1", opt: PM, A: { hyper: [VO], hand: [O1], mana: [O2, ...X(8, CA)] }, go: [opt(O1), "zuse " + O2], end: (a, b, x) => can(x) && has(a.b, "ヴォルゼオス") && un(x, VO) === 2 && a.m.length === 8, v: 1 },
  { q: 2, t: "バラモルド：手札に2枚", opt: PM, A: { hyper: [VO], hand: [O1, O2], mana: X(8, CA) }, go: [opt(O2), "zuse 新世界王 ヴォルゼオス"], end: (a, b, x) => can(x) && has(a.b, "ヴォルゼオス"), v: 1 },
  { q: 3, t: "バラモルド：1枚足りなければ出せない", opt: PM, A: { hyper: [VO], hand: [O1], mana: X(9, CA) }, go: [opt(O1)], end: (a, b, x) => !can(x), v: 1 },
  { q: 4, t: "Volzeos：手札に3枚", opt: PM, A: { hyper: [VZ], hand: K, mana: [...X(7, CA), "ボルシャック・ドラゴン", F] }, go: [opt(K[2]), "zuse Volzeos"], end: (a, b, x) => can(x) && has(a.b, "Volzeos") && un(x, VZ) === 3, v: 1 },
  { q: 4.1, t: "Volzeos：マナの3枚を含めてちょうど9マナでも出せる（40616）", opt: PM, A: { hyper: [VZ], mana: [...K, ...X(6, CA)] }, go: ["zuse " + K[0]], end: (a, b, x) => has(a.b, "Volzeos") && a.m.length === 6, v: 1 },
  { q: 4.2, t: "Volzeos：足りない文明があれば、押す前に知らせる", opt: PM, A: { hyper: [VZ], hand: K, mana: X(9, CA) }, go: [opt(K[2])], end: (a, b, x) => !can(x) && /光・火のマナがありません/.test(x.ng), v: 1 },
  { q: 5, t: "ゲルド：墓地の4枚を合体（闇1枚）", opt: PM, A: { hyper: [GE], grave: C4, mana: [D, F] }, go: [opt(C4[1]), "zuse " + C4[1]], end: (a, b, x) => can(x) && has(a.b, "ゲルド") && un(x, GE) === 4 && a.g.length === 0, v: 1 },
  { q: 6, t: "ゲルド：3種では出せない", opt: PM, A: { hyper: [GE], grave: C4.slice(0, 3), mana: [D, F] }, go: [opt(C4[0])], end: (a, b, x) => !can(x), v: 1 },
  { q: 7, t: "ゲルド：闇のマナがなければ、押す前に知らせる", opt: PM, A: { hyper: [GE], grave: C4, mana: [F, F] }, go: [opt(C4[0])], end: (a, b, x) => !can(x) && /闇のマナがありません/.test(x.ng), v: 1 },
  { q: 8, t: "ゲルド：同じ名前が4枚では出せない", opt: PM, A: { hyper: [GE], grave: X(4, C4[0]), mana: [D, F] }, go: [opt(C4[0])], end: (a, b, x) => !can(x), v: 1 },
  { q: 9, t: "ゲルド：破壊されたら、セルは4枚とも墓地へ。もう1度合体できる", opt: PM, A: { hyper: [GE], grave: C4, mana: [D, D, F] }, go: ["zuse " + C4[0], "b:kill 境界主", opt(C4[0])], a: ["no"], end: (a, b, x) => a.b.length === 0 && a.g.length === 4 && can(x) && x.A.st().z.hyper.length === 0, v: 1 },
  { q: 10, t: "バラモルド：手札に戻されたら、セルは手札へ", A: { hyper: [VO], hand: [O1, O2] }, go: ["zuse 新世界王 ヴォルゼオス", "b:bounce 新世界王", "b:bounce 新世界王"], a: ["no"], b: ["相:新世界王", "相:新世界王"], end: (a, b, x) => a.h.length === 2 && a.b.length === 0, v: 1 },
  { q: 11, t: "ゲルド：セルが2組あれば、同時に2体出せる", A: { hyper: [GE, GE], grave: [...C4, ...C4] }, go: ["zuse " + C4[0], "zuse " + C4[0]], end: (a) => has(a.b, "ゲルド", 2) && a.g.length === 0, v: 1 },
  { q: 12, t: "とこしえの超人：墓地のセルから出ようとしたゲルドは、4枚ともマナへ", A: { hyper: [GE], grave: C4 }, B: { battle: ["とこしえの超人"] }, go: ["zuse " + C4[0]], end: (a) => a.b.length === 0 && a.m.length === 4 && a.g.length === 0, v: 1 },
  { q: 13, t: "デッキ：セルがそろっていれば、合体後のカードを用意する（いちばん少ないセルの枚数だけ）", go: [deck([...C4.map((n, i) => [n, i ? 4 : 2]), [F, 26]])], end: (a, b, x) => { const s = x.start; return s.z.mg.length === 2 && s.z.hyper.length === 0 && s.z.mg.every((i) => s.cards[i].n === GE) && s.z.deck.length === 30; }, v: 1 },
  { q: 14, t: "デッキ：超次元ゾーンに書いてあっても、二重にならない", go: [deck([[O1, 3], [O2, 3], [VO, 1], [F, 34]])], end: (a, b, x) => x.start.z.mg.length === 3 && x.start.z.hyper.length === 0, v: 1 },
  { q: 15, t: "デッキ：1種足りなければ用意しない", go: [deck([[K[0], 4], [K[1], 4], [F, 32]])], end: (a, b, x) => x.start.z.mg.length === 0, v: 1 },
  { q: 15.1, t: "前の版で始めた対戦の続きから：合体後のカードを用意しなおす", A: { grave: C4, mana: [D, F] }, go: [(x) => { const L = x.A.S().live.current; delete L.z.mg; }, "end", "b:end", opt(C4[0]), "zuse " + C4[0]], end: (a, b, x) => can(x) && has(a.b, "ゲルド"), v: 1 },
  { q: 40946, t: "新世界秩序：セルが2枚ともマナゾーンにあっても唱えられる。セルはマナに残る", opt: PM, A: { hyper: ["新世界秩序"], mana: ["新世界王の創造", "新世界王の破壊", BSD, ...X(10, CA)] }, B: { battle: [F] }, go: ["zuse 新世界王の創造"], end: (a, b, x) => b.h.length === 1 && a.m.length === 13 && a.g.length === 0 && x.A.st().z.mg.length === 1, v: 1 },
  { q: 40946.1, t: "新世界秩序：手札とマナに1枚ずつ。手札のセルは墓地へ", opt: PM, A: { hand: ["新世界王の創造"], mana: ["新世界王の破壊", BSD, F, ...X(10, CA)] }, B: { battle: [F] }, go: ["use 新世界王の創造"], a: ["/合体/"], end: (a, b, x) => b.h.length === 1 && a.m.length === 13 && has(a.g, "新世界王の創造"), v: 1 },
  { q: 40619, t: "キング・セル1枚だけでは出せない。押すと、何とそろえるかを知らせる", A: { hand: [O1] }, go: ["use " + O1], end: (a) => a.b.length === 0 && has(a.h, O1), v: 1 },
  { q: 40619.1, t: "手札のセルを使うと、合体だけが選べる", opt: PM, A: { hyper: [VO], hand: [O1, O2], mana: X(7, CA) }, go: ["use " + O1], end: (a, b, x) => has(a.b, "ヴォルゼオス") || /合体/.test(x.log.join()), a: ["/合体して/", "/これで使う/"], v: 1 },
  { q: 49932, t: "ディメンジョン・カードは、手札から呪文として唱えられる（光を含む5コスト。闇はいらない）", opt: PM, A: { hand: [C4[0]], mana: [F, F, F, F, F] }, B: { battle: [F, F] }, go: ["use " + C4[0]], end: (a, b) => b.b.every((n) => n.startsWith("↷")) && has(a.g, C4[0]), v: 1 },
  { q: 16, t: "CPUも、そろっていれば合体させて出す", cpu: true, A: {}, B: { hyper: [GE], grave: C4, mana: [D, D, F], hand: [F] }, go: ["end", "wait 60"], end: (a, b) => has(b.b, "ゲルド"), v: 1 },
  { q: 17, t: "CPU：キング・セルもそろっていれば出す", cpu: true, A: {}, B: { hyper: [VO], hand: [O1, O2, F], mana: X(8, CA) }, go: ["end", "wait 60"], end: (a, b) => has(b.b, "ヴォルゼオス"), v: 1 },
];
