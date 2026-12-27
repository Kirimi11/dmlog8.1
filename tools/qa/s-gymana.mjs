// 逆転撃・クロスで、タップするマナを自分で選ぶ（12-27 ユーザーの希望）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), J = "解体人形ジェニー", DR = "ボルシャック・ドラゴン", HL = "アクア・ハルカス", CG = "バジュラズ・ソウル";
const GY = { d: { name: "深淵の逆転撃", n: 3, civs: ["闇"] }, w: { name: "自由の逆転撃", n: 2, civs: ["水"] } };
const owe = (...l) => (x) => x.B.S().change("点検", (s) => { s.gyaku = l.map((k) => GY[k]); });
const tapd = (P) => P.z().mana.filter((m) => P.st().cards[m].tap).map((m) => P.st().cards[m].n).sort().join();
const go = (o, ...more) => [owe(...o), "end", "wait 2", async (x) => { x.h0 = x.B.z().hand.length; x.B.S().nextTurn(); await x.T.run(0.3); x.h1 = x.B.z().hand.length; }, ...more, "wait 3"];
export default [
  { q: 1, t: "深淵の逆転撃：選んだマナだけがタップされ、払ってからドローする", A: {}, B: { hand: 1, mana: [J, J, DR, DR, HL] }, go: go(["d"], ), b: [DR, DR, J], end: (a, b, x) => x.h1 === x.h0 && tapd(x.B) === [DR, DR, J].sort().join() && x.B.z().hand.length === x.h0 + 1 && !x.B.st().lose },
  { q: 2, t: "闇を1枚も選ばずに3枚にはできない（3枚目に火・水は選べない）", A: {}, B: { mana: [J, DR, DR, HL] }, go: go(["d"]), b: [DR, HL, DR], end: (a, b, x) => tapd(x.B).split(",").includes(J) && tapd(x.B).split(",").length === 3 },
  { q: 3, t: "2つ使った時は、まとめて5枚。水と闇を1枚ずつふくめる", A: {}, B: { mana: [J, HL, HL, DR, DR, DR] }, go: go(["d", "w"]), b: [DR, DR, DR, J, HL], end: (a, b, x) => tapd(x.B) === [DR, DR, DR, J, HL].sort().join() },
  { q: 4, t: "どれを選んでも同じマナなら、聞かずに支払う", A: {}, B: { mana: X(5, J) }, go: go(["d"], (x) => (x.f = x.B.fx())), end: (a, b, x) => !x.f && tapd(x.B) === X(3, J).join() },
  { q: 5, t: "足りなければ、支払えない画面になる（ドローはまだ）", A: {}, B: { hand: 1, mana: [HL, HL, DR, DR] }, go: go(["d"], (x) => (x.t = /逆転撃のコストを支払えません/.test(x.B.txt()) && x.h1 === x.h0), (x) => x.B.click(/^払えない/)), end: (a, b, x) => x.t && !!x.B.st().lose },
  { q: 6, t: "払う間、相手の画面に「コストに使うマナを選んでいます」", still: 1, A: {}, B: { mana: [J, J, DR, DR, HL] }, go: [owe("d"), "end", "wait 2", async (x) => { x.B.S().nextTurn(); await x.T.run(4); x.d = /コストに使うマナを選んでいます/.test(x.A.txt()) || (x.A.S().oppSnap || {}).ds; }], b: ["=" + J, "=" + DR, "=" + HL], end: (a, b, x) => x.d === true },
  { q: 7, t: "クロス：タップするマナを選ぶ（火を1枚以上）", A: { battle: [DR, CG], mana: [DR, DR, HL, HL, HL, J, J, J] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "crossto", src: x.find(x.A, CG, ["battle"]), pay: true }]), "wait 3"], a: ["/ボルシャック/", HL, J, HL, J, DR, HL, J], end: (a, b, x) => { const s = x.A.st(), g = s.cards[x.find(x.A, CG, ["battle"])]; return g.cross === x.find(x.A, DR, ["battle"]) && tapd(x.A).split(",").includes(J) && tapd(x.A).split(",").includes(HL); } },
  { q: 8, t: "CPU：次に使えるカードの文明を残して支払う", cpu: true, A: {}, B: { hand: [HL], mana: [J, J, HL, HL, HL, DR] }, go: [owe("d"), "end", "wait 6"], end: (a, b, x) => { const L = x.B.S().hist.entries.map((e) => e.label || e.l || String(e)).join("/"); x.L = L; return /《解体人形ジェニー》《解体人形ジェニー》《ボルシャック・ドラゴン》をタップ/.test(L) && !x.B.st().lose; } },
  { q: 9, t: "効果の自動を切っていても、選んで支払う", opt: { auto: false }, A: {}, B: { mana: [J, J, DR, DR, HL] }, go: go(["d"]), b: [DR, HL, J], end: (a, b, x) => tapd(x.B) === [DR, HL, J].sort().join() },
];
