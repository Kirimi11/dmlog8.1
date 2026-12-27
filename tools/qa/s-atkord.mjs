// 12-28：攻撃の順番。相手の「攻撃する時」の能力・ニンジャ・ストライク・ブロックが全部終わってから、ブレイクするシールドを選ぶ（総合ルール 507〜509・Q&A 37325・43805・37449）
import { F } from "./lib.mjs";
import { withWatch } from "./h-wait.mjs";
const X = (n, x) => Array(n).fill(x), has = (l, n, k = 1) => l.filter((x) => x.includes(n)).length >= k;
const S5 = ["凶戦士ブレイズ・クロー", "解体人形ジェニー", "お宝猫ニャンジロー", "アクア・ハルカス", "シャーマン・ブロッコリー"], W2 = "ボルシャック・ドラゴン", J = "解体人形ジェニー", BC = S5[0], NY = S5[2], HL = S5[3], SB = S5[4];
const W = (o) => { const out = new Map(), e0 = o.end; const w = withWatch(o, out); return { ...w, end: (a, b, x) => { if (out.size) console.log("　　" + [...out.values()].join("／")); return !out.size && e0(a, b, x); } }; };
const n = (x, t) => x.T.sent.filter((m) => m.t === t).length;
const sh = (l, ...k) => l.length === k.length && k.every((y) => l.some((z) => z.includes(y)));
export default [
  W({ q: 1, t: "ブロックなしと決まってから選ぶ（3つ目と5つ目）", A: { battle: [W2] }, B: { shield: S5 }, go: ["atk " + W2], a: ["シールド2+シールド4"], end: (a, b, x) => sh(b.h, NY, SB) && b.s.length === 3 && n(x, "shq") === 1 }),
  W({ q: 2, t: "同じ（CPU対戦で人が攻撃）", cpu: true, A: { battle: [W2] }, B: { shield: S5 }, go: ["atk " + W2], a: ["シールド2+シールド4"], end: (a, b) => sh(b.h, NY, SB) && b.s.length === 3 }),
  W({ q: 3, t: "ブロックされたら、シールドは選ばない", A: { battle: [W2] }, B: { battle: ["アクア・ガード"], shield: S5 }, go: ["atk " + W2], b: ["アクア・ガード"], end: (a, b, x) => b.s.length === 5 && n(x, "shq") === 0 && has(b.g, "アクア・ガード") }),
  W({ q: 4, t: "ブロックできるのにしない時も、そのあとで選ぶ", A: { battle: [W2] }, B: { battle: ["アクア・ガード"], shield: S5 }, go: ["atk " + W2], b: ["攻撃を受ける"], a: ["シールド0+シールド1"], end: (a, b, x) => sh(b.h, BC, J) && n(x, "shq") === 1 }),
  W({ q: 5, t: "相手の「攻撃する時」でシールドが減ってから、残りから選ぶ（八極 ハリルヤ）", A: { battle: [W2] }, B: { battle: [{ n: "八極 ハリルヤ", tap: 1 }], shield: S5 }, go: ["atk " + W2], b: ["=使う", NY, "攻撃を受ける"], a: ["シールド2+シールド3"], end: (a, b) => (console.log(b.h, b.s.length), b.s.length === 2 && b.h.length === 3) }),
  W({ q: 6, t: "相手の「攻撃する時」の後に攻撃したクリーチャーが離れたら、選ばずに攻撃は終わる", A: { battle: [J] }, B: { battle: [{ n: "八極 ハリルヤ", tap: 1 }], shield: S5 }, go: [async (x) => { x.A.S().attack(x.find(x.A, J, ["battle"]), "player"); await x.T.run(0.4); x.A.S().change("点検", (s) => { const i = x.find(x.A, J); s.z.battle = s.z.battle.filter((y) => y !== i); s.z.grave.push(i); }); }], b: ["no"], end: (a, b, x) => b.s.length === 5 && n(x, "shq") === 0 && !x.A.st().atk && !x.B.st().oppAtk && !x.A.S().shSh }),
  W({ q: 7, t: "全部ブレイクする時は、聞かない", A: { battle: [W2] }, B: { shield: S5.slice(0, 2) }, go: ["atk " + W2], end: (a, b) => b.s.length === 0 && b.h.length === 2 }),
  W({ q: 37449, t: "シールド・セイバー：選ばれたシールドを見てから、守るかを決める", A: { battle: [W2] }, B: { battle: [{ n: "Disタルー", tap: 1 }], shield: S5 }, go: ["atk " + W2, "wait 3", (x) => { x.ok1 = Array.isArray(x.B.st().oppAtk.pick) && x.B.st().oppAtk.pick.join() === "1,3"; }], a: ["シールド1+シールド3"], b: ["破壊して防ぐ", "攻撃を受ける"], end: (a, b) => has(b.g, "タルー") && b.s.length === 4 && b.h.length === 1 }),
  W({ q: 8, t: "ブレイクの前の能力（ドラゴン・W・ブレイカー）も、選んだ後に使う", A: { battle: ["煌龍 サッヴァーク"], shield: 2 }, B: { shield: S5 }, go: ["atk 煌龍"], a: ["シールド0+シールド4"], end: (a, b) => sh(b.h, BC, SB) && a.s.length === 4 }),
  W({ q: 9, t: "コンゴウノ裁徒：守る側が選ぶ時は、攻撃した側には聞かない", A: { battle: [W2] }, B: { battle: [{ n: "コンゴウノ裁徒", tap: 1 }], shield: S5 }, go: ["atk " + W2], a: ["シールド3+シールド4"], end: (a, b) => b.s.length === 3 && b.h.length === 2 }),
  { q: 10, t: "知らせが届かなくても、聞き直して続く", A: { battle: [W2] }, B: { shield: S5 }, go: ["atk " + W2, "wait 1.6", (x) => { x.T.cut.b = true; }, "wait 4", (x) => { x.T.cut.b = false; }, "wait 8"], a: ["シールド2+シールド4"], sec: 60, end: (a, b) => sh(b.h, NY, SB) },
  W({ q: 12, t: "2回続けて攻撃する", A: { battle: [W2, "ボルシャック・大和・ドラゴン"] }, B: { shield: S5 }, go: ["atk " + W2, "wait 3", "atk ボルシャック・大和"], a: ["シールド2+シールド4", "シールド1+シールド2"], end: (a, b) => b.s.length === 1 && b.h.length === 4 }),
];
