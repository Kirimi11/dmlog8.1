// 12-28（break-auto）：選ぶ物も処理する効果も残っていない時は、ボタンを押さなくてもブレイクまで進む。
// 自動の答え（lib.mjs）が押したボタンを数えて、よけいな「攻撃を通す」「ブレイクする」「攻撃を受ける」がないことを見る
import { withWatch } from "./h-wait.mjs";
const S5 = ["凶戦士ブレイズ・クロー", "解体人形ジェニー", "お宝猫ニャンジロー", "アクア・ハルカス", "シャーマン・ブロッコリー"], W2 = "ボルシャック・ドラゴン", J = "解体人形ジェニー", BC = S5[0], NY = S5[2], SB = S5[4];
const PASS = /［(?:攻撃を通す|攻撃を終える|ダイレクトアタック|おまかせ|残りはおまかせ|ブレイクする|ブレイクせずに)/, TAKE = /［攻撃を受ける/;
const W = (o) => { const out = new Map(), e0 = o.end; const w = withWatch({ patience: 14, ...o }, out); return { ...w, end: (a, b, x) => { if (out.size) console.log("　　" + [...out.values()].join("／")); const p = PASS.test(x.log), t = TAKE.test(x.log); if (p !== !!o.pass || t !== !!o.take) console.log(`　　押した：通す ${p}・受ける ${t}`); return !out.size && p === !!o.pass && t === !!o.take && e0(a, b, x); } }; };
const n = (x, t) => x.T.sent.filter((m) => m.t === t).length;
const sh = (l, ...k) => l.length === k.length && k.every((y) => l.some((z) => z.includes(y)));
const kw = (x, name, ...ks) => x.A.S().change("点検：能力を足す", (s) => { const id = x.find(x.A, name, ["battle"]); s.tmp = [...(s.tmp || []), { id, text: "点検", until: "turn", power: 0, kws: ks, bplus: 0, ref: null, srcName: "点検", n: 1 }]; });
const shp = (P, i) => P.w.document.querySelectorAll("[data-shpick]").find((e) => String(e.dataset.shpick) === String(i));
const btn = (P, re) => P.w.document.querySelectorAll("button").find((e) => re.test(e.textContent.trim()));
const one = (i) => async (x) => { x.A.S().attack(x.find(x.A, J, ["battle"]), "player"); await until(x, opened(x)); shp(x.A, i).click(); };
const until = async (x, f, sec = 12) => { for (let i = 0; i < sec * 10 && !f(); i++) await x.T.run(0.1); if (!f()) throw new Error("その場面にならない"); };
const opened = (x) => () => x.A.S().shSh && x.A.S().shRdy === x.A.S().shSh.q && shp(x.A, 0);
const T3 = (...ks) => (x) => kw(x, W2, ...ks);
export default [
  // 12-28（no-auto-advance）：割るシールドを選ぶ時は、必要な数を選んでも「ブレイクする」を押すまで進まない
  W({ q: 1, t: "W・ブレイカー・シールド5：2つ選んでも、押すまで進まない", pass: true, A: { battle: [W2] }, B: { shield: S5 }, go: [async (x) => { x.A.S().attack(x.find(x.A, W2, ["battle"]), "player"); await until(x, opened(x)); shp(x.A, 2).click(); await x.T.run(1.5); if (x.B.z().shield.length !== 5 || !x.A.S().shSh) throw new Error("1つ選んだだけで進んだ"); shp(x.A, 4).click(); await x.T.run(5); if (!x.A.S().shSh || x.B.z().shield.length !== 5) throw new Error("押していないのに進んだ"); }], end: (a, b) => sh(b.h, NY, SB) && b.s.length === 3 }),
  W({ q: 2, t: "同じ（CPU対戦で人が攻撃）", cpu: true, pass: true, A: { battle: [W2] }, B: { shield: S5 }, go: [async (x) => { x.A.S().attack(x.find(x.A, W2, ["battle"]), "player"); await until(x, opened(x)); shp(x.A, 2).click(); await x.T.run(0.2); shp(x.A, 4).click(); await x.T.run(5); if (!x.A.S().shSh || x.B.z().shield.length !== 5) throw new Error("押していないのに進んだ"); }], end: (a, b) => sh(b.h, NY, SB) && b.s.length === 3 }),
  W({ q: 3, t: "選び終わった直後にもう一度押すと外せて、進まない → 別のを選ぶ", pass: true, A: { battle: [W2] }, B: { shield: S5 }, go: [async (x) => { x.A.S().attack(x.find(x.A, W2, ["battle"]), "player"); await until(x, opened(x)); shp(x.A, 0).click(); await x.T.run(0.2); shp(x.A, 1).click(); await x.T.run(0.25); shp(x.A, 1).click(); await x.T.run(1.5); if (!x.A.S().shSh || x.B.z().shield.length !== 5) throw new Error("外したのに進んだ"); shp(x.A, 4).click(); }], end: (a, b) => sh(b.h, BC, SB) }),
  W({ q: 4, t: "選び終わった直後に盤面を見に行ったら、戻っても押すまで待つ", pass: true, A: { battle: [W2] }, B: { shield: S5 }, go: [async (x) => { x.A.S().attack(x.find(x.A, W2, ["battle"]), "player"); await until(x, opened(x)); shp(x.A, 0).click(); await x.T.run(0.2); shp(x.A, 1).click(); await x.T.run(0.15); btn(x.A, /^盤面を見る/).click(); await x.T.run(2); btn(x.A, /^シールドを選ぶ画面へ/).click(); await x.T.run(2); if (!x.A.S().shSh) throw new Error("見に行っている間に進んだ"); }], end: (a, b) => b.s.length === 3 }),
  // ブレイカー能力
  W({ q: 10, t: "W と T・シールド2：聞かずに全部", A: { battle: [W2] }, B: { shield: S5.slice(0, 2) }, go: [T3("T・ブレイカー"), "atk " + W2], end: (a, b) => !b.s.length && b.h.length === 2 }),
  W({ q: 11, t: "同じ（CPU対戦）", cpu: true, A: { battle: [W2] }, B: { shield: S5.slice(0, 2) }, go: [T3("T・ブレイカー"), "atk " + W2], end: (a, b) => !b.s.length && b.h.length === 2 }),
  W({ q: 12, t: "W と T・シールド1：聞かずに全部", A: { battle: [W2] }, B: { shield: S5.slice(0, 1) }, go: [T3("T・ブレイカー"), "atk " + W2], end: (a, b) => !b.s.length }),
  W({ q: 13, t: "W と T・シールド3：割れる数が変わるので聞く", pass: true, A: { battle: [W2] }, B: { shield: S5.slice(0, 3) }, go: [T3("T・ブレイカー"), "atk " + W2], end: (a, b) => !b.s.length }),
  W({ q: 14, t: "W と ドラゴン・T・シールド2：ブレイクの前の能力がちがうので聞く", pass: true, A: { battle: [W2], shield: 2 }, B: { shield: S5.slice(0, 2) }, go: [T3("ドラゴン・T・ブレイカー"), "atk " + W2], end: (a, b) => !b.s.length }),
  W({ q: 15, t: "W と G・シールド2：攻撃の後がちがうので聞く", pass: true, A: { battle: [W2], shield: 2 }, B: { shield: S5.slice(0, 2) }, go: [T3("G・ブレイカー"), "atk " + W2], end: (a, b) => !b.s.length }),
  W({ q: 16, t: "W とワールド・シールド2：聞かずに全部", A: { battle: [W2] }, B: { shield: S5.slice(0, 2) }, go: [T3("ワールド・ブレイカー"), "atk " + W2], end: (a, b) => !b.s.length }),
  W({ q: 17, t: "とどめ（シールド0）は、W と T でも聞かない", A: { battle: [W2] }, B: { shield: [] }, go: [T3("T・ブレイカー"), "atk " + W2], end: (a, b, x) => !!x.A.S().vsResultRef.current }),
  // 革命チェンジ・侵略のあと
  W({ q: 20, t: "革命チェンジしたあと、そのまま進む（シールド1）", A: { battle: ["ボルシャック・ドギラゴン"], hand: ["蒼き団長 ドギラゴン剣"] }, B: { shield: S5.slice(0, 1) }, go: ["atk ボルシャック・ドギラゴン"], a: ["宣:ドギラゴン剣"], end: (a, b) => (console.log("　　", a.b.join(), b.s.length), a.b.some((y) => y.includes("ドギラゴン剣")) && !b.s.length) }),
  W({ q: 21, t: "侵略したあと、そのまま進む（シールド1）", A: { battle: [{ n: "轟速 ザ・レッド" }], hand: ["轟く侵略 レッドゾーン"] }, B: { shield: S5.slice(0, 1) }, go: ["atk 轟速 ザ・レッド"], a: ["宣:レッドゾーン"], end: (a, b) => (console.log("　　", a.b.join(), b.s.length), a.b.some((y) => y.includes("レッドゾーン")) && !b.s.length) }),
  W({ q: 22, t: "同じ（CPU対戦）", cpu: true, A: { battle: [{ n: "轟速 ザ・レッド" }], hand: ["轟く侵略 レッドゾーン"] }, B: { shield: S5.slice(0, 1) }, go: ["atk 轟速 ザ・レッド"], a: ["宣:レッドゾーン"], end: (a, b) => a.b.some((y) => y.includes("レッドゾーン")) && !b.s.length }),
  W({ q: 23, t: "革命チェンジで出たクリーチャーを相手のハッター・ルピアが見ている：片づくまで攻撃は進まない", pass: true, A: { battle: ["ボルシャック・ドギラゴン"], hand: ["蒼き団長 ドギラゴン剣"] }, B: { battle: ["ハッター・ルピア"], mana: 2, shield: S5.slice(0, 1) }, go: ["atk ボルシャック・ドギラゴン"], a: ["宣:ドギラゴン剣"], end: (a, b, x) => a.g.some((y) => y.includes("ドギラゴン剣")) && b.s.length === 1 && n(x, "atk") === 0 }),
  // 守る側
  W({ q: 30, t: "シールド・セイバーで守って、選ぶ物がなくなったら進む", pass: true, A: { battle: [J] }, B: { battle: [{ n: "Disタルー", tap: 1 }], shield: S5 }, go: [one(1)], b: ["破壊して防ぐ"], end: (a, b) => b.s.length === 5 && b.g.length === 1 }),
  W({ q: 31, t: "シールド・セイバーを使えるうちは、押すまで待つ", pass: true, take: true, A: { battle: [J] }, B: { battle: [{ n: "Disタルー", tap: 1 }], shield: S5 }, go: [one(1)], end: (a, b) => b.s.length === 4 }),
  W({ q: 32, t: "ブロックできる時は、押すまで待つ", take: true, A: { battle: [W2] }, B: { battle: ["アクア・ガード"], shield: S5.slice(0, 2) }, go: ["atk " + W2, "wait 6"], end: (a, b) => !b.s.length }),
  W({ q: 33, t: "ガードマンを使える時は、押すまで待つ", take: true, A: { battle: [W2] }, B: { battle: [{ n: J, tap: 1 }, "とことこガム太郎"], shield: S5 }, go: ["atk " + W2 + " > " + J, "wait 1"], end: (a, b) => b.g.length === 1 }),
  W({ q: 34, t: "ブロックされないクリーチャーの攻撃：ブロッカーがいても、「攻撃する時」の効果のあとはそのまま受ける", A: { battle: ["アクア・メル"] }, B: { battle: [{ n: "八極 ハリルヤ", tap: 1 }, "アクア・ガード"], shield: S5 }, go: ["atk アクア・メル"], a: ["シールド0"], pass: true, b: ["no"], end: (a, b) => b.s.length === 4 }),
  W({ q: 35, t: "CPUがガードマンを持っていても、止まらない", cpu: true, A: { battle: [W2] }, B: { battle: [{ n: J, tap: 1 }, "とことこガム太郎"], shield: S5 }, go: ["atk " + W2 + " > " + J, "wait 1"], end: (a, b, x) => (console.log("　　", a.b.join(), "/", b.b.join()), !x.A.st().atk) }),
  W({ q: 36, t: "バイオ・T を使わないと決めるまでは待つ", pass: true, A: { battle: ["アクア・サーファー"], hand: ["アクア・スイッチ"] }, B: { battle: [{ n: J, tap: 1 }] }, go: ["atk サーファー > " + J], end: (a, b, x) => !x.A.st().atk }),
  // 12-28（no-auto-advance）：人が選んでいる間は、何分たってもCPUが先に進めない（前は5分で、左のシールドから割っていた）
  W({ q: 40, t: "シールドを選ぶ所で7分考えても、進まない（CPU対戦）", cpu: true, pass: true, A: { battle: [W2] }, B: { shield: S5 }, go: [async (x) => { x.A.S().attack(x.find(x.A, W2, ["battle"]), "player"); await until(x, opened(x)); await x.T.run(420); if (!x.A.S().shSh || x.B.z().shield.length !== 5) throw new Error("押していないのに進んだ"); shp(x.A, 1).click(); await x.T.run(60); if (x.B.z().shield.length !== 5) throw new Error("押していないのに進んだ"); shp(x.A, 3).click(); }], end: (a, b) => b.s.length === 3 }),
  W({ q: 41, t: "ブレイクの前の能力を選ぶ所で7分考えても、進まない（CPU対戦）", cpu: true, A: { battle: [W2], shield: 2 }, B: { shield: S5.slice(0, 2) }, go: [T3("ドラゴン・T・ブレイカー"), async (x) => { x.A.S().attack(x.find(x.A, W2, ["battle"]), "player"); await until(x, () => btn(x.A, /^ドラゴン・T/)); btn(x.A, /^ドラゴン・T/).click(); await x.T.run(0.5); btn(x.A, /ブレイクする$/).click(); await until(x, () => x.A.step()); const k = x.A.fx().key; await x.T.run(420); if (!x.A.fx() || x.A.fx().key !== k || x.B.z().shield.length !== 2) throw new Error("押していないのに進んだ"); }], end: (a, b) => !b.s.length }),
];
