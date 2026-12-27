// キリフダッシュの窓は、攻撃の終わりだけ（12-28）：次の攻撃・次の自分のターンには残らない。窓を開いたままの状態を作ってから、すぐ次へ進む
const X = (n, x) => Array(n).fill(x), J = "解体人形ジェニー", BR = "青銅の鎧", DR = "ボルシャック・ドラゴン", KS = "熊四駆 ベアシガラ";
const open = (x) => x.A.S().change("点検：窓を開いたままにする", (s) => { s.kiri = J; s.kiriL = [{ h: x.find(x.A, KS), o: [{ n: 4, civs: ["自然"] }] }]; });
export default [
  { q: 33337.1, t: "窓が出たまま次の攻撃を始めたら、前の攻撃の分は使えない", A: { battle: [J, DR], hand: [KS], mana: X(8, BR) }, B: { battle: [{ n: BR, tap: 1 }], shield: 5 }, go: [(x) => { open(x); x.k1 = !!x.A.st().kiri; x.A.S().attack(x.find(x.A, "ボルシャック", ["battle"]), "creature", 0); x.k2 = !x.A.st().kiri; }], a: [], end: (a, b, x) => x.k1 && x.k2 },
  { q: 33337.2, t: "前のターンの窓は、次の自分のターンには出ない", A: { battle: [J], hand: [KS], mana: X(8, BR) }, B: { shield: 5 }, go: ["end", "b:start", "b:end", (x) => { open(x); x.k1 = !!x.A.st().kiri; x.A.S().nextTurn(); x.k2 = !x.A.st().kiri; }], a: [], end: (a, b, x) => x.k1 && x.k2 },
];
