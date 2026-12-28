// 12-28：公開の動きで手札に入ったカードを、相手（CPU）が覚えている（src/pubHand.js）。送る名前は、見えた物だけ
const X = (n, x) => Array(n).fill(x), J = "解体人形ジェニー", BR = "青銅の鎧", DR = "ボルシャック・ドラゴン", DG = "蒼き団長 ドギラゴン剣", RC = "リバース・チャージャー", DM = "ディメンジョン・ゲート";
const kn = (x, k) => (x[k].st().kh || []).filter((y) => y.p == null).map((y) => y.n).sort().join("、"), seen = (x, k) => ((x[k].S().oppSnap || {}).kh || []).slice().sort().join("、"), wait = (n) => ({ T }) => T.run(n);
export default [
  { q: 1, t: "バウンスされたクリーチャーは、手札にあると分かる（相手の画面にも届く）", A: {}, B: { battle: [BR], hand: [DR] }, go: ["bounce 青銅の鎧", wait(4)], a: ["相:青銅の鎧"], end: (a, b, x) => kn(x, "B") === BR && seen(x, "A") === BR && !JSON.stringify((x.A.S().oppSnap || {}).kh).includes(DR) },
  { q: 2, t: "墓地から回収したカードは分かる。もとからの手札は分からないまま", A: { hand: [RC, DR], grave: [BR], mana: X(4, J) }, B: {}, go: [`spell ${RC}`, wait(4)], a: [BR], end: (a, b, x) => kn(x, "A") === BR && seen(x, "B") === BR },
  { q: 3, t: "見せて手札に加えたカード（条件つきのサーチ）は分かる", A: { hand: [DM], deck: [DR, BR, J, ...X(10, "予言者クルト")] }, B: {}, go: [`spell ${DM}`, wait(6)], a: [BR], end: (a, b, x) => kn(x, "A") === BR && seen(x, "B") === BR },
  { q: 4, t: "革命チェンジで入れ替わって手札に戻ったカードは分かる。出てきたほうは忘れる", A: { battle: [DR], hand: [DG, J], mana: X(6, DR) }, B: { shield: 5 }, go: ["atk ボルシャック", wait(6)], a: ["/革命チェンジ/"], end: (a, b, x) => kn(x, "A") === DR && a.b.some((n) => n.includes("ドギラゴン剣")) },
  { q: 5, t: "手札を見て捨てさせたら、残りの手札は全部分かる", A: { hand: [J] }, B: { hand: [BR, DR, DG] }, go: [`put ${J}`, wait(5)], a: [DG], end: (a, b, x) => kn(x, "B") === [BR, DR].sort().join("、") },
  { q: 6, t: "分かっているカードを出したら忘れる", A: { battle: [BR], hand: [J] }, B: {}, go: [(x) => x.A.S().change("点検：手札に戻す", (s) => { const id = x.find(x.A, BR, ["battle"]); s.z.battle = s.z.battle.filter((i) => i !== id); s.z.hand.push(id); }), (x) => { x.k = kn(x, "A"); }, `put ${BR}`, wait(3)], end: (a, b, x) => x.k === BR && !kn(x, "A") },
];
