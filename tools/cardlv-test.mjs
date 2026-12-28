// 12-25：「カードを選ぶ・カードをすべて」の効果は、クリーチャーの下のカードも1枚ずつ（公式Q&A 37177・37150・39946・45266・48916）。src/upCards.js の cardLv
// 受ける側が攻撃の処理の途中に「出た時」で手札に加えた鬼エンドは、その攻撃では使えない（42933）
// 使い方：node tools/cardlv-test.mjs（ONLY=ことば・V=1）
import { scene, split, finish, ok, F } from "./pvp/scene.mjs";
import { cardLv, splitSel, topOff, withUps, allUps, cameIn } from "../src/upCards.js";
import { ncOkC, oppLegalC } from "../src/fx/leftoverC.js";
import { effectsOf } from "../src/effects.js";
import { findCard } from "./cpu-cards.mjs";
{
  const o = { k: "oact", who: "me", zone: "battle", to: "grave", f: {} }, p = { k: "pick", from: "hand", from2: "battle", to: "deck", f: {} };
  ok(["カード", "コスト5以下の進化ではないカード", "クリーチャーではないカード", "山札の下に置く相手のカード（コストの合計が2枚（表）以下）"].every((cond) => cardLv({ ...o, cond })) && cardLv({ ...p, cond: "手札とバトルゾーンの自分のカード（13枚）" }), "「カード」を選ぶ手順");
  ok(!cardLv({ ...o, cond: "エレメント" }) && !cardLv({ ...o, cond: "そのカード以下のコストのクリーチャー" }) && !cardLv({ ...o, cond: "カード", to: "tap" }) && !cardLv({ ...o, zone: "mana", cond: "カード" }) && !cardLv({ ...p, from2: "mana", cond: "自分のカード" }) && !cardLv({ ...p, only: ["a"], cond: "カード" }) && cardLv({ k: "all", from: "battle", only: ["a"], cl: 1 }), "クリーチャー・エレメント・ほかのゾーンは今までどおり");
  const C = (n, x = {}) => ({ n, c: { n, t: "クリーチャー" }, up: true, under: [], ...x });
  const mk = () => ({ z: { battle: ["p", "q", "g"] }, atk: { id: "p" }, cards: { p: C("P", { under: ["a", "b", "d"], tap: true, bt: 1 }), a: C("A"), b: C("B"), d: C("D", { up: false }), q: C("Q", { under: ["e"], seal: ["z"] }), e: C("E"), g: C("G", { cross: "p" }), h: C("H") } });
  let s = mk();
  ok(withUps(s, s.z.battle).join() === "p,a,b,q,g" && allUps(s, ["g"], (u) => u === "b").join() === "b,g", "裏向き・封印の下は選べない");
  let l = splitSel(s, ["b", "p"]);
  ok(l.join() === "b,p" && !l.whole.size && s.cards.p.under.join() === "a,d", "上と下を選ぶと先に切り離す");
  topOff(s, "p");
  ok(s.z.battle.join() === "a,q,g,p" && s.cards.a.tap && s.cards.a.under.join() === "d" && s.cards.g.cross === "a" && s.atk.id === "a", "すぐ下のカードが残り、向き・クロス・攻撃を引きつぐ");
  const n = structuredClone(s); n.z.battle = ["a", "q", "g", "h"];
  ok(!cameIn(mk(), n, "a") && cameIn(mk(), n, "h") && !cameIn(mk(), n, "q"), "残ったカードは「出た」ではない");
  s = mk(); s.cards.p.under = ["a", "b"]; l = splitSel(s, ["p", "a", "b"]);
  ok(l.join() === "p" && l.whole.has("p") && s.cards.p.under.length === 2, "全部選んだら、クリーチャーごと動く");
  ok(ncOkC({ f: { notType: "クリーチャー" } }) && oppLegalC({ k: "oact", who: "me", zone: "battle", to: "grave", cond: "カード", f: {} }, { battle: [{ n: "P", nx: 1, un: ["A"] }, { n: "Q", nx: 1, un: [] }] }, (x) => ({ n: x, t: "クリーチャー" }), () => true, () => true) === 2, "選ばれないクリーチャーも、重なっていればカードとして選べる（39946）");
}
await split(import.meta.url, "「カード」を選ぶ効果で、下のカードも1枚ずつ");
const WB = "ボルメテウス・ホワイト・ドラゴン", MX = "禁断英雄 モモキングダムX", AZ = "アリゾナ・ヘッドショット", KC = "アクア・サーファー", FU = "一王二命三眼槍の封", CRY = "CRY-S-MAX ジャオウガ";
const cardOf = (n) => { const c = findCard(n); return c; };
const stepsOf = (n, m) => { const c = cardOf(n); for (const f of [c, ...(c.b || [])]) { const e = effectsOf(f, m); if (e && e.steps && e.steps.length) return structuredClone(e.steps); } return []; };
// who の側が、カード n の効果を使う
const use = (n, m = "spell", w = "A") => (x) => { const S = x[w].S(); S.queue([S.mkEff(null, n, stepsOf(n, m), m)]); };
const st = (T, sel) => (P, f) => { P.S().setF({ ...f, sel }); };
const und = (P, h = 0) => { const s = P.st(), b = P.z().battle[h]; return b == null ? [] : s.cards[b].under.map((u) => s.cards[u].n); };
// 相手の下のカード（"u:i:j"）などを選んで決定
const choose = (sel, see) => ({ P, st: x, f, A }) => { if (P !== A || x.k !== "oact" || x.who !== "me") return false; if (see) see.t = P.txt(); if (!f.sel.length) P.S().setF({ ...f, sel }); else P.click(/^決定（\d/); return true; };
const mode = (P, i) => { const qa = P.w.document.querySelectorAll("[data-quickask]")[0]; if (qa) { const e = qa.querySelectorAll("[data-opt]").find((y) => String(y.dataset.opt) === String(i)) || qa.querySelectorAll("[data-quickno]")[0]; if (e) e.click(); return true; } /* 1回で決まる窓 */ const f = P.fx(); if ((f.sel || [])[0] !== i) P.S().setF({ ...f, sel: [i] }); else P.click(/^決定(?!（0)/); return true; };
const EV = { n: MX, under: [KC, WB, F] };
for (const [m, o] of [["対戦", {}], ["CPU対戦", { cpu: true }]]) {
  const see = {};
  await scene(`${m}：相手の下のカードを1枚`, { ...o, A: {}, B: { battle: [EV] }, go: use(AZ), step: choose(["u:0:1"], see), end: ({ B, LB }) => { ok(B.names("battle").join() === MX && und(B).join() === [KC, F].join() && B.st().cards[B.z().deck.at(-1)].n === WB, `${m}：下のカードだけが山札の下へ`, [LB, und(B)]); ok(see.t.includes(`${MX}の下`), `${m}：「〜の下」と出る`, see.t.slice(0, 300)); ok(LB.some((l) => l.includes("の下の《")), `${m}：記録にも出る`, LB); } });
  await scene(`${m}：相手の一番上のカード`, { ...o, A: {}, B: { battle: [EV, F] }, go: use(AZ), step: choose([0]), end: ({ B, LB }) => { ok(B.names("battle").join() === [KC, F].join() && und(B).join() === [WB, F].join(), `${m}：一番上だけが離れ、下が残る`, [LB, B.names("battle"), und(B)]); ok(!LB.some((l) => /出た時/.test(l)), `${m}：残ったカードの「出た時」は使わない`, LB); } });
}
await scene("下だけが条件に合う", { A: {}, B: { battle: [EV] }, go: use("熱血龍 メッタギルス", "creature"), step: choose(["u:0:2"]), end: ({ B, LB, A }) => ok(B.names("grave").join() === F && und(B).length === 2, "条件に合うのが下のカードだけでも飛ばさない", [LB, A.st().z]) });
await scene("クリーチャーではないカード", { A: {}, B: { battle: [EV, "希望のジョー星"] }, go: use("アッカン・ペロケット", "creature"), step: choose([1]), end: ({ B, LB }) => ok(B.names("grave").join() === "希望のジョー星" && und(B).length === 3, "クリーチャーではないカードを選べる", [LB, B.names("battle")]) });
await scene("ウェイブの伝説", { A: {}, B: { battle: [EV] }, go: use("ウェイブの伝説"), step: (x) => { if (choose(["u:0:0"])(x)) return true; if (x.st.k === "modes") return mode(x.P, 1); return false; }, end: ({ B, LB }) => ok((B.names("hand").join() === KC || B.names("mana").join() === KC) && und(B).length === 2, "持ち主が下のカードの行き先を選ぶ", [LB, B.names("mana")]) });
await scene("サッヴァーク", { A: {}, B: { battle: [EV], shield: 2 }, go: use("煌龍 サッヴァーク", "creature"), step: choose(["u:0:0"]), end: ({ B, LB }) => ok(und(B).length === 2 && B.z().shield.length === 2 && Object.values(B.st().cards).some((c) => c.n === KC && c.up), "下のカードが表向きでシールドの上に", LB) });
await scene("すべて：コスト5以下", { A: {}, B: { battle: [EV, { n: F, under: [WB, KC] }, F] }, go: ({ A }) => { const S = A.S(); S.queue([S.mkEff(null, "点検", [{ k: "oact", who: "all", zone: "battle", n: 99, may: false, to: "hand", f: { max: 5 }, tapf: null, cond: "コスト5以下のカード", text: "相手のコスト5以下のカードをすべて手札に" }], "spell")]); }, end: ({ B, LB }) => ok(B.names("battle").join() === KC && und(B).join() === WB && B.names("grave").length === 2 /* 進化ではないカードの下にあったカードは墓地へ（Q&A 45124） */, "条件に合うカードだけが上も下も戻る", [LB, B.names("battle"), und(B)]) });
await scene("ハイドロ・フォーメーション", { A: {}, B: { battle: [EV, F] }, go: (x) => { x.A.h0 = x.A.z().hand.length; use("ハイドロ・フォーメーション")(x); }, end: ({ A, B, L }) => ok(!B.z().battle.length && A.z().hand.length - A.h0 === 5, "相手のカードの枚数は下も数える", [L, A.z().hand.length - A.h0]) });
await scene("各文明1枚ずつ", { A: { battle: [] }, B: { battle: [EV] }, go: ({ A }) => { const S = A.S(); S.queue([S.mkEff(null, "点検", stepsOf(WB, "x").concat(["水", "光"].map((v) => ({ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "deck", bottom: true, f: { civ: [v] }, tapf: null, cond: `${v}のカード`, text: `相手の${v}のカード` }))), "attack")]); }, step: ({ P, st: x, f, A }) => { if (P !== A || x.k !== "oact") return false; if (!f.sel.length) { const d = P.w.document.querySelectorAll("[data-ound]").find((q) => q.getAttribute("data-ocand") != null); if (d) P.S().setF({ ...f, sel: [d.getAttribute("data-ound")] }); } else P.click(/^決定（\d/); return true; }, end: ({ B, LB }) => ok(und(B).length === 1 && B.names("battle").join() === MX, "文明ごとに、下のカード自身の文明で選べる", [LB, und(B)]) });
for (const [m, o] of [["対戦", {}], ["CPU対戦", { cpu: true }]])
  await scene(`${m}：自分が選んで墓地へ`, { ...o, A: {}, B: { battle: [EV], mana: 0 }, go: use("クライシス・ボーラー"), step: ({ P, st: x, f, B }) => { if (P !== B || x.k !== "pick") return false; if (!f.sel.length) P.S().setF({ ...f, sel: [P.st().cards[P.z().battle[0]].under[1]] }); else { P.t = P.txt(); P.click(/^決定/); } return true; }, end: ({ B, LB }) => ok(und(B).length === 2 && B.names("battle").join() === MX && B.z().grave.length === 1 && (o.cpu || B.t.includes(`${MX}の下`)), `${m}：選ばされた側も下のカードを選べる`, [LB, B.names("battle"), und(B)]) });
await scene("CPUが相手のカードを選ぶ", { cpu: true, A: { battle: [EV] }, B: {}, go: use(AZ, "spell", "B"), end: ({ A, B, LB }) => ok(!B.fx() && A.names("battle").length === 1 && und(A).length === 2, "CPUも止まらずに選ぶ", [LB, A.names("battle"), und(A)]) });
await scene("CPU：下だけが条件に合う", { cpu: true, A: { battle: [EV] }, B: {}, go: use("熱血龍 メッタギルス", "creature", "B"), end: ({ A, B, LB }) => ok(!B.fx() && und(A).length === 2 && A.names("battle").join() === MX, "CPUも下のカードを選ぶ", [LB, und(A)]) });
const own = (sel) => ({ P, st: x, f }) => { if (x.k !== "pick" || x.up1) return false; if (!f.sel.length) P.S().setF({ ...f, sel: sel(P) }); else { P.t = P.txt(); P.click(/^決定/); } return true; };
const U = (P, j, h = 0) => P.st().cards[P.z().battle[h]].under[j];
await scene("一人回し：手札とバトルゾーン", { solo: true, A: { hand: [F, F], battle: [EV] }, go: use("針柩医 ゼントヨウ", "creature"), step: own((P) => [P.z().battle[0]]), end: ({ A, L }) => ok(A.z().hand.length >= 1 && (A.st().z.battle.length === 0 || A.names("battle")[0] === KC || A.names("battle")[0] === MX), "止まらない", L) });
await scene("一人回し：上と下をいっしょに", { solo: true, A: { battle: [EV], hand: 0 }, go: ({ A }) => { const S = A.S(); S.queue([S.mkEff(null, "点検", [{ k: "pick", from: "battle", from2: "hand", n: 2, may: false, to: "deck", bottom: true, f: {}, cond: "自分のカード" }], "spell")]); }, step: (x) => (x.st.k === "rest" ? x.P.click(/^今の並びで下に戻す/) : own((P) => [U(P, 0), P.z().battle[0]])(x)) /* 12-28：2枚を山札の下に置く順番を選ぶ（Q&A 43765） */, end: ({ A, L }) => ok(A.names("battle").join() === WB && und(A).join() === F && A.t.includes(`${MX}の下`) && A.t.includes("一番上のカード"), "残りの一番上が残る", [L, A.names("battle"), und(A)]) });
await scene("一人回し：再構築は「出た」ではない", { solo: true, A: { battle: [{ n: MX, under: [CRY] }, { n: MX, under: [F] }], deck: 20 }, go: ({ A }) => { const S = A.S(); S.queue([S.mkEff(null, "点検", [{ k: "pick", from: "battle", n: 1, may: false, to: "grave", f: {}, cond: "自分のカード" }], "creature")]); }, step: own((P) => [P.z().battle[0]]), end: ({ A, tl, L }) => ok(A.names("battle").join() === [CRY, MX].join() && !tl.slice(tl.findIndex((x) => /:pick$/.test(x.tag))).some((x) => /entero/.test(x.tag)), "ほかのクリーチャーの「出た時」が働かない", [tl, L]) });
await scene("一人回し：置き換えで一番上が残る", { solo: true, A: { battle: [{ n: CRY, under: [F, KC], tap: true }], shield: 3 }, go: ({ A }) => { const S = A.S(); S.queue([S.mkEff(null, "点検", [{ k: "pick", from: "battle", n: 1, may: false, to: "grave", f: {}, cond: "自分のカード" }], "creature")]); }, step: (x) => { if (x.st.k === "pick" && x.st.from === "battle" && !x.st.up1) return own((P) => [P.z().battle[0]])(x); if (x.st.k === "modes") return mode(x.P, Math.max(0, x.st.options.findIndex((q) => /シールド/.test(q.text)))); return false; }, end: ({ A, L }) => ok(A.names("battle").join() === CRY && und(A).join() === [F, KC].join() && A.st().cards[A.z().battle[0]].tap, "元の重なりのまま残る", [L, A.names("battle"), und(A)]) });
for (const [m, late] of [["「出た時」で引いた", true], ["はじめから手札", false]])
  await scene(`守る側の鬼エンド：${m}`, { A: { battle: ["コダマ入道"], shield: 1, deck: 20 }, B: { mana: [CRY, CRY], battle: [F], hand: late ? 0 : [FU], deck: [FU, ...Array(15).fill(F)], shield: 3 },
    go: ({ A }) => A.S().attack(A.z().battle[0], "player"),
    step: async ({ P, st: x, A, B, T }) => { if (P === A && x.from === "shield") { if (late && !A.did) { A.did = 1; await T.run(1.5); const S = B.S(); S.queue([S.mkEff(B.z().battle[0], F, [{ k: "draw", n: 1, src: B.z().battle[0] }], "creature")]); await T.run(1.5); A.drew = B.names("hand").includes(FU); } P.S().fxDo(P.z().shield.slice(0, 1)); return true; } if (P === B && x.k === "oact") return P.S().fxStop(), true; return false; },
    end: ({ A, B, tl, LB }) => { ok((!late || A.drew) && LB.some((x) => /を鬼エンド/.test(x)) === !late, late ? "その攻撃では使えない（42933）" : "攻撃した時に条件を満たせば使える", [A.drew, tl, LB]); } });
finish();
