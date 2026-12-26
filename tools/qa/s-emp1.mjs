// 選べるカードが1枚もない時は、画面を出さずに次へ進む（12-26・枝 claude/quick-decline）
const has = (l, n, k = 1) => l.filter((x) => x.replace("↷", "").startsWith(n)).length === k;
const K = (n) => (x) => x.fx(x.A, [{ k: "oact", who: "me", zone: "battle", n, to: "grave", upTo: false, f: { type: "クリーチャー" }, text: `相手のクリーチャーを${n}体破壊する` }], "点検の呪文");
const D = "ボルシャック・ドラゴン", M = "凰翔竜機マーチ・ルピア", H = "ハンプティ・ルピア", C = "コッコ・ルピア", F = "予言者クルト";
const nx = (x) => (x.log.match(/^[AB] ［次へ］/gm) || []).length, say = (x) => (x.all.match(/選べるカードがない/g) || []).length;
export default [
  { q: 1, t: "ハンプティ：捨てたカードと同じコストがいない＝画面なしで終わる", A: { hand: [H] }, B: { hand: [D], battle: [F, C] }, go: ["sum ハンプティ"], a: [D], end: (a, b, x) => b.b.length === 2 && has(b.g, D) && !nx(x) && say(x) === 1 && !/ハンプティ・ルピア:oact「同じコスト/.test(x.log) },
  { q: 2, t: "ハンプティ：同じコストがいれば選ぶ", A: { hand: [H] }, B: { hand: [D], battle: ["ボルシャック・ロマネスク", "超竜バジュラ", D] }, go: ["sum ハンプティ"], a: [D, "=" + D], end: (a, b, x) => has(b.g, D, 2) && b.b.length === 2 && !say(x) },
  { q: 3, t: "マーチ：墓地に出せる物がない分は聞かない", B: { battle: [M, C, H], grave: [] }, go: [K(2)], a: ["コッコ+ハンプティ"], end: (a, b, x) => has(b.b, M) && !nx(x) },
  { q: 4, t: "マーチ：出せる物がある分だけ聞く（コッコの分は無し、ドラゴンでない方だけ）", B: { battle: [M, C, "ボルシャック・爆・ルピア"], grave: ["チッタ・ペロル"] }, go: [K(2)], a: ["コッコ+爆・ルピア"], end: (a, b, x) => !/マーチ・ルピア:pick.*〔〕/.test(x.log) },
  { q: 5, t: "人との対戦：手札に無いことは、相手に伝わらないように止まって待つ", A: { hand: [F, F] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, may: true, upTo: true, to: "battle", f: { type: "呪文" }, cond: "呪文" }], "点検")], end: (a, b, x) => nx(x) === 1 && !say(x) },
  { q: 6, t: "CPUとの対戦：手札に無ければ次へ進む", cpu: true, A: { hand: [F, F] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, may: true, upTo: true, to: "battle", f: { type: "呪文" }, cond: "呪文" }], "点検")], end: (a, b, x) => nx(x) === 0 && say(x) === 1 },
  { q: 7, t: "手札が0枚なら、人との対戦でも進む", A: {}, B: {}, go: [(x) => x.fx(x.A, [{ k: "pick", from: "hand", n: 1, may: true, upTo: true, to: "battle", f: { type: "呪文" }, cond: "呪文" }], "点検")], end: (a, b, x) => nx(x) === 0 },
  { q: 8, t: "「そうしたら」：選べなければ、続きも起きない", A: { grave: [F] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "pick", from: "grave", n: 1, may: true, upTo: false, to: "hand", f: { type: "呪文" }, cond: "呪文" }, { k: "draw", n: 1, may: false, ifPrev: true }], "点検")], end: (a, b, x) => a.h.length === 0 && nx(x) === 0 && say(x) === 1 },
  { q: 9, t: "「そうしなければ」：選べなければ、そちらが起きる", A: { grave: [F] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "pick", from: "grave", n: 1, may: true, upTo: false, to: "hand", f: { type: "呪文" }, cond: "呪文" }, { k: "draw", n: 1, may: false, elsePrev: true }], "点検")], end: (a, b, x) => a.h.length === 1 && nx(x) === 0 },
  { q: 10, t: "山札を見て選ぶ物は、選べなくても見せる", A: { deck: [F, F, F, F, F] }, B: {}, go: [(x) => x.fx(x.A, [{ k: "look", n: 3 }, { k: "pick", from: "look", n: 1, may: true, upTo: true, to: "hand", f: { type: "呪文" }, cond: "呪文" }, { k: "rest", to: "deck", bottom: true }], "点検")], end: (a, b, x) => /点検:pick/.test(x.log) && !say(x) },
  { q: 11, t: "相手の墓地に選べるカードがない", A: {}, B: { grave: [F] }, go: [(x) => x.fx(x.A, [{ k: "oact", who: "me", zone: "grave", n: 1, upTo: false, to: "deck", f: { type: "呪文" }, cond: "呪文", text: "相手の墓地から呪文を1枚選び、山札の下に置く" }], "点検")], end: (a, b, x) => b.g.length === 1 && nx(x) === 0 && say(x) === 1 },
  { q: 12, t: "相手の手札を見る：0枚なら進む", A: {}, B: { battle: [F] }, go: [(x) => x.fx(x.A, [{ k: "oact", who: "me", zone: "hand", look: true, n: 1, upTo: false, to: "grave", f: {}, cond: "", text: "相手の手札を見て1枚選び、捨てさせる。" }], "点検")], end: (a, b, x) => nx(x) === 0 },
  { q: 13, t: "相手の手札を見る：1枚でもあれば見せる", A: {}, B: { hand: [F] }, go: [(x) => x.fx(x.A, [{ k: "oact", who: "me", zone: "hand", look: true, n: 1, upTo: true, to: "grave", f: { type: "呪文" }, cond: "呪文", text: "相手の手札を見て、呪文を1枚選び、捨てさせる。" }], "点検")], end: (a, b, x) => /点検:oact/.test(x.log) && b.h.length === 1 },
  { q: 14, t: "選ばれないクリーチャーしかいない時も進む", A: {}, B: { battle: ["禁断英雄 モモキングダムX"] }, go: ["kill *"], end: (a, b, x) => b.b.length === 1 && nx(x) === 0 },
  { q: 15, t: "G・ストライク：止めるクリーチャーがいなければ進む", A: {}, B: {}, go: [(x) => x.fx(x.A, [{ k: "gstrike" }], "点検")], end: (a, b, x) => !/対象がいない］/.test(x.log) },
];
