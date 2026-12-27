// 12-27：引く効果と捨てさせる効果が、2人の間で続く場面（《邪句 コトダマ＝バンデ》と《蝕眼のV ヴェノム・ランブル》）
import { F } from "./lib.mjs";
const BD = "邪句 コトダマ＝バンデ", VR = "蝕眼のV ヴェノム・ランブル", G = "うごめく者ボーン・グール", J = "解体人形ジェニー", C = "コッコ・ルピア", KH = "デーモン・ハンド";
const B3 = { battle: [BD, VR, G] };
export default [
  { q: 1, t: "ターンはじめのドロー→捨てさせる→引く→捨てさせる", A: { hand: [J, C, KH] }, B: { ...B3 }, go: ["end", "b:start"], a: [J, "=" + C], b: ["/^する$/"], end: (a, b) => a.h.length === 1 && a.g.length === 2 && b.h.length === 2 },
  { q: 2, t: "同じ・相手の手札が1枚（2回目は捨てる物がない）", A: { hand: [J] }, B: { ...B3 }, go: ["end", "b:start"], a: [J], b: ["/^する$/"], end: (a, b) => a.h.length === 0 && a.g.length === 1 && b.h.length === 2 },
  { q: 3, t: "同じ・相手の手札が2枚", A: { hand: [J, C] }, B: { ...B3 }, go: ["end", "b:start"], a: [J, "=" + C], b: ["/^する$/"], end: (a, b) => a.h.length === 0 && a.g.length === 2 && b.h.length === 2 },
  { q: 4, t: "同じ・引かない", A: { hand: [J, C, KH] }, B: { ...B3 }, go: ["end", "b:start"], a: [J], b: ["no"], end: (a, b) => a.h.length === 2 && a.g.length === 1 && b.h.length === 1 },
];
