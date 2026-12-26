// 能力の無視：♪立ち上がる など効果で付く「能力をすべて無視する」・お互いに無視しあう時（総合ルール 608.5）（12-26）
const F = "予言者クルト", X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length === k, no = (l, n) => has(l, n, 0);
const TA = "♪立ち上がる 悪魔に天使 堕ちるかな", G = "∞龍 ゲンムエンペラー", M = "切札電融 モモムゲン", E = "神聖龍 エモーショナル・ハードコア", DR = "ボルシャック・ドラゴン", AR = "闇鎧亜グランド・アルカディアス";
export default [
  { q: 46065, t: "立ち上がる：能力が無視されたW・ブレイカーは1枚だけブレイク", A: { hand: [TA] }, B: { battle: [DR] }, go: ["spell ♪立ち", "end", "wait 2", "b:atk ボルシャック"], a: ["数:6"], end: (a) => a.s.length === 4 },
  { q: 46065.1, t: "立ち上がる：数字が違えば無視されない", A: { hand: [TA] }, B: { battle: [DR] }, go: ["spell ♪立ち", "end", "wait 2", "b:atk ボルシャック"], a: ["数:5"], end: (a) => a.s.length === 3 },
  { q: 46065.2, t: "立ち上がる：無視されたクリーチャーが進化しても、出た時は使えない", A: { battle: ["アクア・ガード"], hand: ["マーシャル・クイーン", F, F] }, B: { hand: [TA] }, go: [(x) => 0, "b:spell ♪立ち", "sum マーシャル"], b: ["数:1"], a: ["アクア・ガード", F], end: (a) => a.s.length === 5, v: 1 },
  { q: 46063, t: "立ち上がる：唱えた後に出たデドダムは使える", A: { hand: ["天災 デドダム"] }, B: { hand: [TA] }, go: ["b:spell ♪立ち", "put デドダム"], b: ["数:3"], end: (a) => a.h.length === 1 },
  { q: 45930, t: "立ち上がる：ペルフェクトを無視させれば、続けて召喚できる", A: { hand: [TA, F, "青銅の鎧", F] }, B: { battle: ["支配の精霊ペルフェクト／ギャラクシー・チャージャー"] }, go: ["spell ♪立ち", "use 青銅", "use クルト", "use クルト"], a: ["数:7"], end: (a) => a.b.length === 3, v: 1 },
  { q: 42657, t: "アルカディアス：ベートーベンの能力が無視されれば、次のクリーチャーは好きな所へ攻撃できる", A: { battle: [AR, F] }, B: { battle: [{ n: "「戦慄」の頂 ベートーベン", tap: 1 }] }, go: ["atk アルカディアス", "atk クルト"], a: ["ベートーベン"], end: (a, b) => b.s.length === 4, v: 1 },
  { q: 49544, t: "エモーショナル（モモムゲンを選択）が先にいれば、後から出たモモムゲンが無視される", A: { hand: [M] }, B: { battle: [{ n: E, st: { declN: M } }, F] }, go: ["sum モモムゲン", (x) => (x.ig = [x.B.S().oppSnap.battle.map((b) => !!b.ig), x.A.S().oppSnap.battle.map((b) => !!b.ig)])], end: (a, b, x) => JSON.stringify(x.ig) === "[[true],[false,false]]", v: 1 },
  { q: 49545, t: "封印されていたモモムゲンが先なら、エモーショナルが無視される", A: { battle: [{ n: M, seal: [F] }], hand: ["偽りの希望 鬼丸「終斗」"] }, B: { battle: [F], hand: ["神聖龍 エモーショナル・ハードコア"] }, go: ["b:put 神聖龍", "put 鬼丸", (x) => (x.ig = [x.B.S().oppSnap.battle.map((b) => [b.n, !!b.ig]), x.A.S().oppSnap.battle.map((b) => [b.n, !!b.ig])])], b: ["神聖龍", "効果 2"], end: (a, b, x) => !x.ig[0].find((q) => q[0].includes("モモムゲン"))[1] && x.ig[1].find((q) => q[0].includes("神聖龍"))[1], v: 1 },
];
