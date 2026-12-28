// 1周の中に「どのカードでもよい」選ぶ所があるループ：《絶望神サガ》2体（引いて1枚捨て、もう1体を墓地から出して自分を破壊）。選び方と、どこまで行うかを決める（12-28）
// node tools/loop-choose-test.mjs [1|2|3|4]
import { two } from "./pvp/two.mjs";
let ng = 0;
const ok = (n, c, x) => (c ? console.log(`OK  ${n}`) : (ng++, console.log(`NG  ${n}`, JSON.stringify(x))));
const SG = "絶望神サガ", G = "アクア・ガード", K1 = "予言者クルト", F = "フェアリー・ライフ", Y = "ブラッディ・イヤリング";
const start = async (tag, deck, graveOver) => {
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
  const T = await two(tag, { opt: {} }); if (!(await T.start())) throw new Error("始まらない");
  const A = T.A, S = () => A.S(), q = (s) => [...A.w.document.querySelectorAll(s)], nm = (i) => A.st().cards[i].n;
  T.B.set({ battle: [], hand: 3, mana: 3, deck: 20, shield: 5 });
  A.set({ battle: [], hand: [SG, G, K1], mana: [G, G, Y, Y], grave: graveOver || [SG, G, G], deck, shield: 3 }); await T.run(1); S().clearUI();
  const hum = (f) => { A.w.event = { type: "click" }; try { return f(); } finally { A.w.event = undefined; } };
  hum(() => S().useCard(A.z().hand.find((i) => nm(i) === SG), "battle", "creature")); await T.run(2);
  const menu = async () => { q('[aria-label="メニュー"]')[0].click(); await T.run(0.4); q('[data-menu="loopstart"]')[0].click(); await T.run(0.4); };
  const lap = async () => { hum(() => S().fxDo([A.z().hand[A.z().hand.length - 1]])); await T.run(1.5); if (A.step() && A.step().from === "grave") hum(() => S().fxDo([A.z().grave.find((i) => nm(i) === SG)])); await T.run(2); };
  await menu(); const marked = S().loopHit === null; await lap(); q("button").filter((b) => b.textContent.trim() === "1周終わり").pop().click(); await T.run(1);
  const pick = async (o) => { for (const k of o) { q(`[data-loopopt="${k}"]`)[0].click(); await T.run(0.2); } };
  const set = async (k, v) => { const e = q(`[data-loopnum="${k}"]`)[0], P = e.constructor.prototype; Object.getOwnPropertyDescriptor(P, "value").set.call(e, String(v)); e.dispatchEvent(new A.w.Event(e.tagName === "SELECT" ? "change" : "input", { bubbles: true })); await T.run(0.2); };
  const go = async (sec = 30) => { const b = q("[data-loopchoosego]")[0]; if (b.disabled) return false; b.click(); for (let i = 0; i < sec && !q("[data-loopsummary]").length; i++) await T.run(1); return true; };
  const sum = () => (q("[data-loopsummary]")[0] || {}).textContent || "";
  return { T, A, S, q, nm, hum, pick, set, go, sum, marked };
};
const D = [F, G, K1, F, G, K1, F, F, G, G], CASE = {
  async 1() { // 引いたカードを捨てて、3周
    const K = await start("sg1", D), L = K.S().loopHit;
    ok("引いて捨てる1周を、効果の途中からでもループと認める", L && !L.diff && !L.ng && L.drift && L.fxAt, L && { d: L.diff, ng: L.ng, dr: L.drift, f: L.fxAt });
    ok("山札が1周で1枚へるので、負けない数までにする", L.res && L.res.cap && L.res.left === K.A.z().deck.length - 1, [L.res, K.A.z().deck.length]);
    ok("選び方と、どこまで行うかが出る", K.q("[data-loopchoose]").length === 1);
    await K.set("n", 99); ok("★引きすぎて負ける数は選べない", K.q("[data-loopchoosego]")[0].disabled);
    const h0 = K.A.names("hand").slice(0, 2), d0 = K.A.z().deck.length, g0 = K.A.z().grave.length;
    await K.set("n", 3); await K.go();
    ok("3周で山札が3枚へり、引いた物を捨てている", K.A.z().deck.length === d0 - 3 && K.A.z().grave.length === g0 + 3 && h0.every((n, i) => K.A.names("hand")[i] === n), { d: [d0, K.A.z().deck.length], h: K.A.names("hand"), s: K.sum() });
    ok("引いた物と捨てた物の一覧が出る", /引いた 3枚：/.test(K.sum()) && /捨てた 3枚：/.test(K.sum()), K.sum());
    await K.T.run(2);
    const o = K.T.B.S().hist.entries.map((e) => e.label).filter((l) => /3枚引いて/.test(l)).join();
    ok("相手には、引いた枚数と捨てた物だけ", /3枚引いて、《/.test(o) && !new RegExp(`${K.nm(K.A.z().hand[2])}.*を引いた`).test(o), o);
    return K;
  },
  async 2() { // 指定したカードを引くまで
    const K = await start("sg2", [F, G, F, F, G, Y, F, F, G]);
    await K.pick(["drawn", "ecard"]); await K.set("card", Y); await K.go();
    ok("引きたいカードを引いたら、捨てる前に止まる", K.A.names("hand").includes(Y) && /《ブラッディ・イヤリング》を引いたので/.test(K.sum()), { h: K.A.names("hand"), s: K.sum() });
    return K;
  },
  async 3() { // 毎回選ぶ
    const K = await start("sg3", D);
    await K.pick(["ask", "edeck"]); await K.set("deck", 5); K.q("[data-loopchoosego]")[0].click(); await K.T.run(3);
    let n = 0; for (let i = 0; i < 40 && !K.sum(); i++) { const x = K.A.step(); if (x && x.from === "hand" && K.q("[data-macbar]").length) { const g = K.A.z().hand[0]; n++; K.hum(() => K.S().fxDo([g])); } await K.T.run(1); }
    ok("毎回選ぶ：引くたびに止まり、選んだ後は自動で進む", n >= 2 && K.A.z().deck.length === 5, { n, d: K.A.z().deck.length, s: K.sum(), t: K.A.bs().slice(0, 300) });
    return K;
  },
  async 5() { // 途中で切り替える
    const K = await start("sg5", D);
    await K.pick(["ask", "en"]); await K.set("n", 4); K.q("[data-loopchoosego]")[0].click(); await K.T.run(3); const d0 = K.A.z().deck.length;
    ok("毎回選ぶの間は、選ぶまで進まない", K.q('[data-macbar="human"]').length === 1 && d0 === 8, d0);
    K.q('[data-mac="pol"]')[0].click(); for (let i = 0; i < 30 && !K.sum(); i++) await K.T.run(1);
    ok("「引いたカードにする」に切り替えると、残りは自動で進む", K.A.z().deck.length === d0 - 4, [d0, K.A.z().deck.length, K.sum()]);
    return K;
  },
  async 4() { // 続かない形：墓地のクリーチャーが足りない
    const K = await start("sg4", D, [SG]), L = K.S().loopHit;
    ok("★もう1体を出せない時は、ループと認めない", !L || L.diff || L.ng, L && { d: L.diff, ng: L.ng, dr: L.drift });
    return K;
  },
};
const want = process.argv[2];
for (const k of Object.keys(CASE)) if (!want || want === k) { const K = await CASE[k](); ok(`${k}：エラーなし`, !K.T.P.errs.length, K.T.P.errs.map(String).slice(0, 3)); }
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
