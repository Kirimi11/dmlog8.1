// 「パワーN以下」は、カードに書かれたパワーでなく、いまのパワーで見る（12-29。環境デッキどうしの対戦の記録から。src/fx/leftoverC.js の oppLegalC）
const W = "アクア・ハルカス", J = "無限龍王ボルシャック・ライジングNEX", SP = "スプレー・スパイラル", SS = "スパイシー・スパイラル", F = "予言者クルト", G = "青銅の鎧"; // J：自分の他のクリーチャーすべてのパワーを+5000
export default [
  { q: 1, t: "5000以下を1体選ぶ：相手に5000以下がいなければ、選ばずに終わる", A: { hand: [SP] }, B: { battle: [J, W] }, go: ["spell " + SP], end: (a, b, x) => b.b.length === 2 && !x.stuck && !x.A.fx() },
  { q: 2, t: "5000以下を1体選ぶ：自分のしか選べなければ、自分のを選ぶ", A: { hand: [SP], battle: [G] }, B: { battle: [J, W] }, go: ["spell " + SP], a: [G], end: (a, b, x) => !a.b.length && b.b.length === 2 && !x.stuck },
  { q: 3, t: "4000以下を2体まで：強化された相手は選べない", A: { hand: [SS], battle: [G] }, B: { battle: [J, W, F] }, go: ["spell " + SS], a: [G], end: (a, b, x) => !a.b.length && b.b.length === 3 && !x.stuck },
  { q: 4, t: "5000以下を1体選ぶ：強化がなければ相手のを選べる", A: { hand: [SP], battle: [G] }, B: { battle: [W] }, go: ["spell " + SP], a: ["相:" + W], end: (a, b, x) => a.b.length === 1 && !b.b.length && !x.stuck },
];
