// 12-28：自分の盤面を相手が見て、誘発した効果を片づけるまで、次の段階（シールドを選ぶ・次の攻撃・ターンの終わり）を開かない。待つ物がなければ、すぐ開く。止まらない
import { withWatch } from "./h-wait.mjs";
const H = "ハッター・ルピア", Q = "龍后凰翔クイーン・ルピア", F = "予言者クルト", BR = "お宝猫ニャンジロー", has = (l, n) => l.some((x) => x.includes(n));
const W = (o) => { const out = new Map(), e0 = o.end; const w = withWatch(o, out); return { ...w, end: (a, b, x) => { if (out.size) console.log("　　" + [...out.values()].join("／")); return !out.size && e0(a, b, x); } }; };
const stq = (x) => x.T.sent.filter((m) => m.t === "stq").length;
const sum = (n) => (x) => x.A.S().useCard(x.find(x.A, n), "battle", "creature");
export default [
  W({ q: 1, t: "メクレイドで出したクイーン・ルピアを、相手のハッター・ルピアが破壊してから、シールドを選ぶ", A: { battle: [{ n: H, hy: 1 }], mana: 3, deck: [Q, F, F, F, F, F] }, B: { battle: [H], mana: 2 }, go: ["atk " + H], a: ["クイーン", "no"], end: (a, b) => a.b.length === 1 && has(a.g, Q) && b.s.length === 4 }),
  W({ q: 2, t: "同じ（CPU対戦）", cpu: true, A: { battle: [{ n: H, hy: 1 }], mana: 3, deck: [Q, F, F, F, F, F] }, B: { battle: [H], mana: 2 }, go: ["atk " + H], a: ["クイーン", "no"], end: (a, b) => a.b.length === 1 && has(a.g, Q) && b.s.length === 4 }),
  W({ q: 3, t: "見ている能力が相手にない時は、何も聞かない・すぐ選べる", A: { battle: [{ n: H, hy: 1 }], mana: 3, deck: [Q, F, F, F, F, F] }, B: { battle: [F], mana: 2 }, go: ["atk " + H], a: ["クイーン"], b: ["no"], end: (a, b, x) => a.b.length === 2 && b.s.length === 4 && stq(x) === 0 }),
  W({ q: 4, t: "出してすぐ攻撃：相手のハッター・ルピアが、出たクリーチャーを破壊してから", A: { battle: [F], hand: [Q], mana: 3 }, B: { battle: [H], mana: 2 }, go: [async (x) => { sum(Q)(x); await x.T.run(0.35); x.at = x.A.S().live.current; x.A.S().attack(x.find(x.A, F, ["battle"]), "player"); }, "wait 1", (x) => { if (!x.A.st().atk && !x.A.st().atkN) x.A.S().attack(x.find(x.A, F, ["battle"]), "player"); }], a: ["no"], end: (a, b) => a.b.length === 1 && has(a.g, Q) && b.s.length === 4 }),
  W({ q: 5, t: "出してすぐ攻撃：何も起きなければ、押し直さなくても攻撃する", A: { battle: [F], hand: [BR], mana: 9 }, B: { battle: [H], mana: 2 }, go: [async (x) => { sum(BR)(x); await x.T.run(0.35); x.A.S().attack(x.find(x.A, F, ["battle"]), "player"); }], end: (a, b, x) => a.b.length === 2 && b.s.length === 4 && stq(x) > 0 }),
  W({ q: 6, t: "出してすぐターン終了：破壊が終わってから、相手のターンになる（押し直しはいらない時だけ続ける）", A: { battle: [F], hand: [Q], mana: 3 }, B: { battle: [H], mana: 2 }, go: [async (x) => { sum(Q)(x); await x.T.run(0.35); x.A.S().endTurn(); }, "end"], a: ["no"], end: (a, b, x) => has(a.g, Q) && x.B.S().vsTurn === "me" }),
  W({ q: 7, t: "相手の画面から返事が来なくても、約6秒でシールドを選べる", A: { battle: [{ n: H, hy: 1 }], mana: 3, deck: [Q, F, F, F, F, F] }, B: { battle: [H], mana: 9 }, go: [(x) => { x.T.cut.b = true; x.A.S().attack(x.find(x.A, H, ["battle"]), "player"); }, "wait 20", async (x) => { x.T.cut.b = false; await x.T.run(20); }], a: ["クイーン", "no"], b: ["クイーン"], sec: 60, end: (a, b) => b.s.length === 4 }),
];
