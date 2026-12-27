// 12-28：CPU が使っていなかった動き（強化のスイッチ moves）。人の画面でも同じ物が出るか
const X = (n, x) => Array(n).fill(x), NJ = "切札混成 光隼 蒼斬丸", SO = "創世竜 Drache der'Zen", MF = "CRY-S-MAX ジャオウガ", J = "解体人形ジェニー", BR = "青銅の鎧", GY = "深淵の逆転撃", RZ = "轟く邪道 レッドゾーン", KS = "熊四駆 ベアシガラ";
const on = ({ B, A }, f = { cost: 1, moves: 1 }) => { for (const P of [A, B]) for (const w of [P.w, P.w.top].filter(Boolean)) w.__dmlogFlags = f; };
const wait = (n) => ({ T }) => T.run(n), log = (x, k = "B") => x[k].st().log ? JSON.stringify(x[k].st().log) : "", n = (l, s) => l.filter((x) => x.includes(s)).length;
const cpuTurn = async ({ A, B, T }) => { A.S().endTurn(); await T.run(5); await T.run(150, () => A.S().vsTurn === "me" && !B.fx()); await T.run(3); };
const DEF = { battle: [SO], hand: [NJ], mana: X(6, NJ), shield: 5 };
export default [
  { q: 1, t: "CPU：創世竜がマッハファイターに攻撃されたら、蒼斬丸をウラ・ニンジャ・ストライクで出す", cpu: true, pre: (T) => on(T), A: { battle: [{ n: MF, sick: 1 }] }, B: DEF, go: [`atk ジャオウガ > 創世竜`, wait(8)], end: (a, b) => n(b.b, "蒼斬丸") === 1 },
  { q: 2, t: "スイッチが切なら、CPUは今までと同じ（使わない）", cpu: true, pre: (T) => on(T, { cost: 1 }), A: { battle: [{ n: MF, sick: 1 }] }, B: DEF, go: [`atk ジャオウガ > 創世竜`, wait(8)], end: (a, b) => n(b.b, "蒼斬丸") === 0 },
  { q: 3, t: "人：創世竜がマッハファイターに攻撃された時も、宣言の画面に出て使える", A: { battle: [{ n: MF, sick: 1 }] }, B: DEF, go: [`atk ジャオウガ > 創世竜`, wait(8)], b: ["宣:蒼斬丸"], end: (a, b) => n(b.b, "蒼斬丸") === 1 },
  { q: 4, t: "CPU：マナが5枚なら使えない", cpu: true, pre: (T) => on(T), A: { battle: [{ n: MF, sick: 1 }] }, B: { ...DEF, mana: X(5, NJ) }, go: [`atk ジャオウガ > 創世竜`, wait(8)], end: (a, b) => n(b.b, "蒼斬丸") === 0 },
  { q: 5, t: "CPU：シールド0で攻撃されたら、逆転撃でとどめを止める", cpu: true, pre: (T) => on(T), A: { battle: [J] }, B: { hand: [GY], mana: X(3, J), shield: 0 }, go: ["atk ジェニー", wait(8)], end: (a, b) => n(a.g, "ジェニー") === 1 },
  { q: 6, t: "CPU：次の番に払えない逆転撃は使わない", cpu: true, pre: (T) => on(T), A: { battle: [J] }, B: { hand: [GY], mana: X(3, BR), shield: 1 }, go: ["atk ジェニー", wait(8)], end: (a, b) => n(b.h, "逆転撃") === 1 },
  { q: 7, t: "CPU：4マナ残して攻撃し、レッドゾーンを D・D・D で攻撃しているクリーチャーに重ねる", cpu: true, pre: (T) => on(T, { cost: 1, swap: 1, moves: 1 }), A: { shield: 5 }, B: { battle: ["コッコ・ルピア"], hand: [RZ, "ボルシャック・ドラゴン"], mana: X(4, "コッコ・ルピア") }, go: [cpuTurn], end: (a, b) => n(b.b, "レッドゾーン") === 1 && a.s.length <= 2 },
  { q: 8, t: "CPU：攻撃の終わりにキリフダッシュを使う", cpu: true, pre: (T) => on(T, { cost: 1, swap: 1, moves: 1 }), A: { shield: 5 }, B: { battle: [J], hand: [KS], mana: X(4, BR) }, go: [cpuTurn], end: (a, b) => n(b.b, "ベアシガラ") === 1 },
  { q: 9, t: "CPU：手札に使えるカードがなければ、《ヨビニオン・トライブ》をマナゾーンから召喚する", cpu: true, pre: (T) => on(T), A: { shield: 5 }, B: { hand: [], mana: ["ヨビニオン・トライブ", ...X(4, BR)] }, go: [cpuTurn], end: (a, b) => n(b.b, "トライブ") === 1 },
  { q: 10, t: "CPU：場に残る手札のカードがあれば、ターンの終わりに山札へ行くアビスラッシュは後", cpu: true, pre: (T) => on(T), A: { shield: 5 }, B: { hand: ["ヨビニオン・フレイムバーン"], grave: ["邪幽 ジャヴェール"], mana: X(5, "鬼核アトム・ジャオウガ") }, go: [cpuTurn], end: (a, b) => n(b.b, "フレイムバーン") === 1 && n(b.g, "ジャヴェール") === 1 },
  { q: 11, t: "CPU：《グリーン・グランドクロス》の「1少なくしてもよい」を使い、1マナ軽く出す", cpu: true, pre: (T) => on(T), A: { shield: 5 }, B: { hand: [BR], mana: X(2, BR), shield: [{ n: "魂が休む庭園 グリーン・グランドクロス", up: 1 }, ...X(4, J)] }, go: [cpuTurn], end: (a, b) => n(b.b, BR) === 1 },
  { q: 12, t: "CPU：このターンに出して、まだ攻撃できないクリーチャーをタップして、《ハッター・ルピア》をハイパー化する", cpu: true, pre: (T) => on(T), A: { shield: 5 }, B: { battle: ["ハッター・ルピア"], hand: [BR], mana: X(4, BR) }, go: [cpuTurn], end: (a, b, x) => { const st = x.B.st(); return st.z.battle.every((i) => st.cards[i].tap) && st.z.battle.some((i) => st.cards[i].hy); } },
];
