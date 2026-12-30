// 12-27：CPU対戦が途中で止まらないか（引く効果と捨てさせる効果の連続・ターンのはじめ・逆転撃の支払い・返事が失われた時）
const BD = "邪句 コトダマ＝バンデ", VR = "蝕眼のV ヴェノム・ランブル", G = "うごめく者ボーン・グール", J = "解体人形ジェニー", C = "コッコ・ルピア", KH = "デーモン・ハンド", L = "“LES”のスパナ";
const KY = "幽幻人形キヨ＆ヨン＆シー", KG = "チェンジの海幻";
const B3 = { battle: [BD, VR, G] }, turn = async ({ A, B, T }) => { A.S().endTurn(); await T.run(5); await T.run(120, () => A.S().vsTurn === "me" && !B.fx()); await T.run(3); };
const wait = (n) => ({ T }) => T.run(n), yes = Array(6).fill("/^する$/");
// CPUから届くはずの「処理し終えた」の返事を捨てる
const lose = ({ A }) => { const m = (A.w.top || A.w).__dmlogCpuRooms; for (const r of m.values()) { const p = r.log.push.bind(r.log); r.log.push = (x) => (["actack", "sqack"].includes(x.t) ? r.log.length : p(x)); } };
const drew = (x) => /1枚ドロー|ターンのはじめのドロー/.test(x.L.join("\n"));
export default [
  { q: 1, t: "人のターンのはじめ：引く→捨てさせる→引く→捨てさせる", cpu: true, A: { ...B3 }, B: { hand: [J, C, KH, L] }, go: [turn, "start"], a: ["/^しない$/", ...yes], end: (a, b, x) => b.g.length >= 2 && !x.A.S().actOppBusy?.() },
  { q: 2, t: "同じ・CPUの手札が0枚", cpu: true, A: { ...B3 }, B: { hand: [] }, go: [turn, "start"], a: ["/^しない$/", ...yes], end: (a) => a.h.length >= 2 },
  { q: 3, t: "CPUのターンのはじめ→人が2回捨てる", cpu: true, A: { hand: [J, C, KH] }, B: { ...B3 }, go: [turn], a: [J, "=" + C], end: (a) => a.g[0].includes(J) && a.g[1].includes(C) && (a.g.length === 2 || a.s.length < 5) /* 見終わる時が少しずれると、CPUが続けて攻撃した後の盤面になる（それも正しい） */ },
  { q: 4, t: "同じ・人の手札が1枚", cpu: true, A: { hand: [J] }, B: { ...B3 }, go: [turn], a: [J], end: (a) => a.g.length >= 1 },
  ...[[5, KY, "grave"], [6, KY, "hand"], [7, KG, "grave"]].map(([q, n, z]) => ({ q, t: `条件を満たさない《${n}》（${z}）があっても、ターンのはじめに引く`, A: { hand: [], [z]: [n] }, B: {}, go: ["start", wait(3)], end: (a) => a.h.length === (z === "hand" ? 2 : 1) })),
  { q: 8, t: "CPUの墓地に《" + KY + "》《" + KG + "》：CPUの番が終わる", cpu: true, A: {}, B: { grave: [KY, KG] }, go: [turn], end: (a, b, x) => x.A.S().vsTurn === "me" },
  { q: 9, t: "CPUが逆転撃を支払えない：止まらず、CPUの負けになる", cpu: true, A: {}, B: { mana: [J] }, go: [(x) => x.B.S().change("点検", (s) => { s.gyaku = [{ name: "深淵の逆転撃", n: 3, civs: ["闇"] }]; }), turn], end: (a, b) => /支払えなかった/.test(b.L.join("\n")) },
  { q: 10, t: "CPUの返事が失われても、約15秒で先へ進む", cpu: true, A: { ...B3 }, B: { hand: [J, C, KH, L] }, go: [lose, turn, wait(70), wait(70)] /* 12-28：次の効果が出る前にも、返事を約6秒待つので、待ちを2回 */, a: ["/^しない$/", ...yes], end: (a, b, x) => /返事が来ないので、待つのをやめて/.test(a.L.join("\n")) && !x.A.st().ended },
];
