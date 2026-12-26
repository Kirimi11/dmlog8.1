// 12-25：①鬼エンドは宣言＝攻撃した時・条件＝処理する時（公式Q&A 41650・39070・40396・44121）。その攻撃のブレイクのあとには出ない
// ②「自分の表向きのカードを3枚破壊」（鬼S-MAX進化）は下のカードも1枚ずつ（41461・44315・41459・41575・49439・49229）③S-MAX進化が2体以上なら、ほかの効果より先に1体にする（604.4・47923・42142）
// 使い方：node tools/oniend-test.mjs（ONLY=ことば・V=1）。画面なしの2画面・一人回し（tools/pvp/two.mjs）
import { scene, split, finish, ok, F } from "./pvp/scene.mjs";
import { oniOk, oniSplit } from "../src/oniEnd.js";
import { upPool, killUp, smaxOn, upCpuVal } from "../src/upCards.js";
import { cutNow, cutIn, waitPri } from "../src/strigOrder.js";
{
  const S = (sh) => ({ z: { shield: Array(sh).fill("x") } }), have = new Set(["闇", "火"]);
  ok(oniOk(S(0), ["闇", "火"], { oppNone: false, have }) && oniOk(S(2), ["闇"], { oppNone: true, have }) && !oniOk(S(1), ["闇"], { oppNone: false, have }) && !oniOk(S(0), ["自然"], { oppNone: true, have }), "条件：どちらかのシールドが0・マナの文明");
  const a = { kind: "onien", key: 1, m: true }, b = { kind: "onien", key: 2 }, c = { kind: "attack", key: 3 };
  const r = oniSplit({ side: "me", effs: [a, b] }, [c], (e) => e.m);
  ok(r.wait.length === 2 && r.wait[1] === a && r.D.effs[0] === b, "満たした分だけ待機へ");
  const q = oniSplit({ side: "me", effs: [] }, [c, b], (e) => e.m), q2 = oniSplit(null, [c, b], (e) => e.m);
  ok(q.wait.length === 1 && q.D.effs.length === 1 && q2.wait.length === 1, "待機中に満たさなくなったら戻す（攻撃が終わっていれば消える）");
}
{
  const C = (n, o = {}) => ({ n, c: { n, t: o.t || "クリーチャー", e: o.e || "" }, up: true, under: [], ...o });
  const s = { z: { battle: ["p", "z", "se", "w", "au", "dn"], grave: [] }, cards: { p: C("進化", { under: ["u1", "u2", "ud"] }), u1: C("a"), u2: C("b"), ud: C("c", { up: false }), z: C("零龍", { under: ["zz"] }), zz: C("儀"), se: C("封印", { seal: ["k"], under: ["k", "su"] }), k: C("k"), su: C("su"), w: C("ウエポン", { cross: "se" }), au: C("オーラ", { aura: "se" }), dn: C("裏", { up: false }) } };
  ok(upPool(s, (x, b) => (b === "z" ? "離れない" : "")).join() === "p,u1,u2,w", "選べるカード（裏向き・零龍・封印を除く）", upPool(s, () => ""));
  ok(upPool(s, () => "離れない").join() === "u1,u2", "離れないクリーチャーの下のカードは選べる");
  const out = killUp(s, ["p", "u1"], (q, id) => { q.z.battle = q.z.battle.filter((x) => x !== id); q.z.grave.push(id); });
  ok(out.join() === "p,u1" && s.z.battle[0] === "u2" && s.cards.u2.under.join() === "ud" && s.z.grave.length === 2, "一番上と下を同時に選ぶと、残りの一番上が残る", [out, s.z]);
  const M = { z: { battle: ["m", "j", "h"], hand: [] }, cards: { m: C("X", { e: "このクリーチャーは、カードが6枚以上含まれていなければ、攻撃できず", under: ["1", "2", "3", "4", "5", "6"] }), j: C("J", { t: "S-MAX進化クリーチャー" }), h: C("h") } };
  for (const i of "123456") M.cards[i] = C(i);
  const v = (id, sel = []) => upCpuVal(M, id, { src: "j", val: 5, sel });
  ok(v("1") > v("2", ["1"]) && v("2", ["1"]) > v("h") && v("h") > v("j"), "CPU：余っている下のカード → 足りなくなる下のカード → クリーチャー → 自分自身");
  ok(smaxOn(M).length === 1 && smaxOn({ z: M.z, cards: { ...M.cards, j: { ...M.cards.j, seal: ["1"] } } }).length === 0, "封印されたS-MAX進化は数えない");
  const e = { sba: true, cut: true, key: 9 }, l = cutIn({ steps: [], i: 1, wait: [] }, false, [e, { kind: "creature" }]);
  ok(cutNow({ k: "draw" }, [e]) && !cutNow({ k: "finish" }, [e]) && waitPri(l[0]) > waitPri(l[2]) && waitPri(l[2]) > waitPri(l[1]), "割り込み → 止めた効果の続き → 出た時 の順");
}
const FU = "一王二命三眼槍の封", CRY = "CRY-S-MAX ジャオウガ", MAXO = "CRYMAX ジャオウガ", WB = "ボルメテウス・ホワイト・ドラゴン", MX = "禁断英雄 モモキングダムX", MANA = [CRY, CRY];
await split(import.meta.url, "鬼エンド・表向きのカードの破壊・S-MAX進化が2体以上");
const hit = ({ A }) => A.S().attack(A.z().battle[0], "player"), oni = (tl) => tl.filter((x) => /:onien:/.test(x.tag));
for (const [m, o] of [["一人回し", { solo: true }], ["対戦", {}], ["CPU対戦", { cpu: true }]]) {
  await scene(`${m}：相手の最後のシールドをブレイク`, { ...o, A: { mana: MANA, hand: [FU], battle: [WB], opp: 2 }, B: { shield: 2 }, go: hit, end: ({ A, B, tl }) => { ok(!oni(tl).length && A.names("hand").includes(FU), `${m}：ブレイクのあとに鬼エンドが出ない`, tl); ok((B ? B.z().shield.length : A.st().opp) === 0, `${m}：ブレイクはする`); } });
  await scene(`${m}：自分のシールドが0`, { ...o, A: { mana: MANA, hand: [FU], battle: [WB], shield: 0, opp: 2 }, B: { shield: 2 }, go: hit, end: ({ B, A, tl, L }) => { const i = L.findIndex((l) => /を鬼エンド/.test(l)); ok(i >= 0 && i < L.findIndex((l) => /の攻撃：/.test(l)), `${m}：鬼エンドを選ぶのはブレイクより前`, tl); ok((B ? B.z().shield.length : A.st().opp) === 0, `${m}：そのあとブレイクする`); } });
}
await scene("攻撃する時の効果で自分のシールドが0", { solo: true, A: { mana: MANA, hand: [FU, FU], battle: ["コダマ入道"], shield: 1, opp: 5 }, go: hit, step: ({ P, st }) => { if (st.k === "pick" && st.from === "shield") { P.S().fxDo(P.z().shield.slice(0, 1)); return true; } if (st.k === "rev0") return P.click(/^(する|使う|実行)/); }, end: ({ A, tl }) => { ok(tl[1] && /attack/.test(tl[1].tag) && !tl[1].wait.includes("onien"), "シールドがある間は待機に出さない", tl); ok(A.names("battle").filter((n) => n === FU).length === 2, "0になったら使える（2枚とも）", [tl, A.names("battle")]); } });
await scene("守る側：シールドがある", { A: { battle: [WB] }, B: { mana: MANA, hand: [FU], shield: 2 }, go: hit, end: ({ tl, B }) => ok(!oni(tl).length && !B.z().shield.length, "守る側もブレイクのあとに出ない", tl) });
const lose = { A: { battle: [WB] }, go: hit };
await scene("負ける時：下のカード3枚", { ...lose, B: { shield: 0, battle: [CRY, { n: MX, under: [F, F, F, F, F, F] }] }, step: ({ P, st }) => { if (st.k === "pick" && st.up1) { P.pool = st.only.length; P.txtUp = P.txt(); P.S().fxDo(P.z().battle.flatMap((b) => P.st().cards[b].under).slice(0, 3)); return true; } },
  end: ({ B, tl, LB }) => { const m = B.z().battle.find((b) => B.st().cards[b].n === MX); ok(B.pool === 8 && !B.st().lose && m && B.st().cards[m].under.length === 3 && B.z().grave.length === 3, "下のカードを1枚ずつ選べる", [B.pool, LB]); ok(/モモキングダムXの下/.test(B.txtUp), "だれの下のカードか書く"); ok(!tl.some((x) => /b:creature:禁断英雄/.test(x.tag)), "7枚→4枚では「6枚になった時」は誘発しない（49229）", tl); } });
await scene("負ける時：6枚になる", { ...lose, B: { shield: 0, battle: [CRY, { n: MX, under: [F, F, F, F, F, F, F] }, F] }, step: ({ P, st }) => { if (st.k === "pick" && st.up1) { const m = P.z().battle.find((b) => P.st().cards[b].n === MX); P.S().fxDo([...P.st().cards[m].under.slice(0, 2), P.z().battle[2]]); return true; } },
  end: ({ B, LB, A }) => ok(!B.st().lose && !A.names("battle").includes(WB), "8枚→6枚で「6枚になった時」が誘発する", [LB, A.names("battle")]) });
await scene("負ける時：一番上と下を同時に", { ...lose, B: { shield: 0, battle: [CRY, { n: MX, under: [F, "鬼核アトム・ジャオウガ", F] }] }, step: ({ P, st }) => { if (st.k === "pick" && st.up1) { const m = P.z().battle[1], u = P.st().cards[m].under; P.S().fxDo([m, u[0], u[2]]); return true; } },
  end: ({ B, LB }) => ok(!B.st().lose && B.names("battle").join() === `${CRY},鬼核アトム・ジャオウガ` && B.z().grave.length === 3, "残ったカードが再構築で残る（49439）", [LB, B.names("battle")]) });
await scene("負ける時：3枚に足りない", { ...lose, B: { shield: 0, battle: [CRY, F] }, end: ({ B }) => ok(B.st().lose, "表向きのカードが2枚なら負ける") });
const mode = (P, i) => { const qa = P.w.document.querySelectorAll("[data-quickask]")[0]; if (qa) { const e = qa.querySelectorAll("[data-opt]").find((y) => String(y.dataset.opt) === String(i)) || qa.querySelectorAll("[data-quickno]")[0]; if (e) e.click(); return true; } /* 1回で決まる窓 */ const f = P.fx(); if ((f.sel || [])[0] !== i) P.S().setF({ ...f, sel: [i] }); else P.click(/^決定(?!（0)/); return true; };
const enter = (n) => ({ A }) => A.S().change("点検：出す", (s) => { const id = s.z.hand.find((h) => s.cards[h].n === n); s.z.hand = s.z.hand.filter((x) => x !== id); s.z.battle.push(id); s.cards[id] = { ...s.cards[id], up: true, bt: s.turn }; });
await scene("2体目が出た：出た時より先に1体に", { solo: true, A: { hand: [MAXO], battle: [CRY], shield: 5 }, go: async (x) => { enter(MAXO)(x); x.A.S().startFx(x.A.z().battle[1], "creature"); }, step: ({ P, st, f }) => { if (f.smaxR) { P.S().fxDo([st.only[1]]); return true; } if (st.k === "modes" && /S-MAX進化/.test(st.text)) { return mode(P, st.options.length - 1); } },
  end: ({ A, tl }) => { ok(tl.length && /smax:/.test(tl[0].tag), "最初に1体を選ぶ", tl); ok(A.names("battle").join() === MAXO && A.names("hand").includes(CRY), "残りは手札へ", [A.names("battle"), A.names("hand")]); ok(A.z().shield.length <= 3, "そのあと「出た時」", A.z().shield.length); } });
await scene("戻るかわりに残したら、もう一度", { solo: true, A: { hand: [CRY], battle: [{ n: CRY, tap: true }], shield: 2 }, go: enter(CRY), step: ({ P, st, f }) => { if (f.smaxR) { P.n = (P.n || 0) + 1; P.S().fxDo([st.only[st.only.length - 1]]); return true; } if (st.k === "modes" && /S-MAX進化/.test(st.text)) { return mode(P, 0); } },
  end: ({ A, tl, L }) => { ok(A.n === 3 && A.z().shield.length === 0 && smaxOn(A.st()).length === 1 && A.z().hand.length === 1, "シールドがなくなるまで払えて、最後は1体になる", [A.n, L, tl]); } });
await scene("3体", { solo: true, A: { hand: [MAXO], battle: ["ジョニー-MAX", "ブランド-MAX"], shield: 5 }, go: async (x) => { enter(MAXO)(x); }, step: ({ P, st, f }) => { if (f.smaxR) { P.S().fxDo([st.only[0]]); return true; } if (st.k === "modes") { return mode(P, st.options.length - 1); } }, end: ({ A }) => ok(smaxOn(A.st()).length === 1 && A.z().hand.length === 2, "2体とも手札へ", A.names("battle")) });
const keepLast = ({ P, st, f }) => { if (f.smaxR) { P.hAt = P.z().hand.length; P.S().fxDo([st.only[st.only.length - 1]]); return true; } if (st.k === "modes") return mode(P, st.options.length - 1); };
await scene("効果の途中で2体目が出た", { solo: true, A: { hand: [CRY], battle: [CRY], shield: 0 }, go: ({ A }) => { const h = A.z().hand[0], S = A.S(); S.queue([S.mkEff(null, "点検", [{ k: "self", to: "battle", src: h, noEtb: true }, { k: "draw", n: 2 }], "creature")]); }, step: keepLast,
  end: ({ A, tl }) => ok(A.hAt === 0 && smaxOn(A.st()).length === 1 && A.z().hand.length === 3, "続き（2枚引く）より先に1体にして、そのあと続きをする", [A.hAt, A.names("hand"), tl]) });
await scene("封印が外れて2体", { solo: true, A: { battle: [CRY, F], hand: [CRY], shield: 0 }, go: async ({ A, T }) => { const S = A.S(), h = A.z().hand[0], k = A.z().battle[1]; S.change("点検：封印つきで出す", (s) => { s.z.hand = []; s.z.battle = s.z.battle.filter((x) => x !== k); s.z.battle.push(h); s.cards[h] = { ...s.cards[h], up: true, seal: [k], under: [k], bt: 0 }; }); await T.run(1); A.quiet = !A.fx(); A.S().change("点検：外す", (s) => { s.cards[h] = { ...s.cards[h], seal: [], under: [] }; s.z.grave.push(k); }); }, step: keepLast, end: ({ A }) => ok(A.quiet && smaxOn(A.st()).length === 1 && A.z().hand.length === 1, "封印の間は数えず、外れたら1体に", [A.quiet, A.names("battle")]) });
await scene("置き換えで残った向き", { solo: true, A: { hand: [CRY], battle: [{ n: CRY, tap: true }], shield: 1 }, go: enter(CRY), step: ({ P, st, f }) => { if (f.smaxR) { const l = st.only.map((x) => P.st().cards[x]); P.wasTap = l.filter((c) => c.tap && c.bt === 0).length === 1; P.S().fxDo([l.find((c) => !c.tap).id]); return true; } if (st.k === "modes") return mode(P, 0); if (st.k === "pick" && st.from === "shield") { P.sent = 1; } },
  end: ({ A, L }) => ok(L.some((x) => /に残る/.test(x)) && A.wasTap, "タップのまま残る（もう一度は攻撃できない）", L) });
const under = (P) => { const m = P.z().battle.find((b) => P.st().cards[b].n === MX); return m ? P.st().cards[m].under.length : 0; };
await scene("CPUが負ける時に下のカードを選ぶ", { cpu: true, A: { battle: [WB] }, B: { shield: 0, battle: [CRY, { n: MX, under: [F, F, F, F, F, F, F, F] }, F] }, go: (x) => { x.B.n0 = under(x.B); return hit(x); }, end: ({ B, LB }) => { ok(!B.st().lose && B.n0 >= 8 && under(B) === B.n0 - 3 && B.z().battle.length === 3, "CPU：余っている下のカード3枚を選ぶ", [LB, B.names("battle")]); } });
await scene("CPUのS-MAX進化が2体", { cpu: true, A: { battle: [] }, B: { hand: [MAXO], battle: [CRY], shield: 5 }, go: ({ B }) => enter(MAXO)({ A: B }), end: ({ B, LB }) => ok(smaxOn(B.st()).length === 1 && !B.fx(), "CPUも1体にする", [LB, B.names("battle")]) });
finish();
