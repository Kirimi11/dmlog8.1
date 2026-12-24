// 振り返りの「このターンは〜のほうがよくない？」と、踏み倒しメタの読み（担当 cpurl。2026-12-23）：node tools/cpu-lesson-test.mjs
const { lookup } = await import(new URL("./cpu-rl/common.mjs", import.meta.url).href);
const L = await import(new URL("../src/cpuLesson.js", import.meta.url).href);
const M = await import(new URL("../src/cpuMeta.js", import.meta.url).href);
let ng = 0;
const ok = (c, m) => (c ? 0 : (ng++, console.log("NG", m)));
const hand = ["カンゴク入道", "PP-「P」", "単騎連射 マグナム", "轟く邪道 レッドゾーン", "キャディ・ビートル"].map((n) => ({ n }));
const a = L.altLine("このターンキャディチャージでpp-p出すので良くない？", hand);
ok(a && a.charge === "キャディ・ビートル" && a.use[0] === "PP-「P」", "文から手を読む " + JSON.stringify(a));
ok(!L.altLine("キャディ・ビートルはマナに置いていい", hand), "使うカードがない文は別の手にしない");
const T = { t: 3, snap: { t: 3, hand, mana: 2, ob: [{ n: "Dr.富士山ッピング" }], osh: 5, sh: 5, om: 2 }, acts: [{ a: "charge", n: "キャディ・ビートル" }, { a: "use", n: "単騎連射 マグナム" }] };
const r = L.altAnswer(T, a, lookup);
ok(r.better && /PP-「P」》のほうがよかった/.test(r.text) && /富士山/.test(r.text), "PP-「P」のほうがよいと理由つきで " + r.text);
ok(/キャディ・ビートル》も/.test(r.text) && /残せる/.test(r.text) && !/置いていい/.test(r.text), "キャディをマナに置くと失う物も言う（安易に置いていいにしない）");
ok(r.lesson && r.lesson.prefer === "PP-「P」" && r.lesson.over === "単騎連射 マグナム" && r.lesson.when === "cheat", "場面にしぼった教え " + JSON.stringify(r.lesson));
ok(M.classifyMeta(lookup("キャディ・ビートル")).some((m) => m.k === "free"), "キャディ・ビートルは踏み倒しメタ");
ok(M.usesOf(lookup("Dr.富士山ッピング")).free === 1, "Dr.富士山ッピングは踏み倒し");
const rows = ["PP-「P」", "単騎連射 マグナム", "キャディ・ビートル"].map((n) => ({ n, q: 4, c: lookup(n) }));
const m = M.metaFromGame({ rows, snap: { battle: [{ n: "Dr.富士山ッピング" }], mana: [{ n: "a" }, { n: "b" }], grave: [] }, pred: null, lookup, profiles: {}, decks: [] });
ok(m.cards["PP-「P」"].hit >= 0.9 && m.cards["キャディ・ビートル"].hit >= 0.9, "マナより重いクリーチャーを見たら踏み倒しメタが刺さる");
// 使えるからといって使わない（教え・スイッチ）
const PL = await import(new URL("../src/cpuPolicy.js", import.meta.url).href);
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
for (const t of ["cpuが除去対象がないのに除去札を意味もなく無駄撃ちし手札少なくてプランを組めなくなってるからそういうところを見直してほしい", "減らすメリットがある場合は使用してもいいから使えるからって考えないでプレイしないようにしてほしい"]) {
  const P = PL.parsePolicy(t);
  ok(P.items.some((x) => x.act.k === "useJudge") && !P.items.some((x) => x.act.k === "atk"), "教えを「使う得と持っておく得を比べる」1つに読む：" + JSON.stringify(P.items.map((x) => x.act)));
}
const rem = { n: "除去", tags: { removal: 1 }, cost: 3 };
ok(!C.useMerit(rem, { oboard: 0, hand: 3 }), "相手のクリーチャーがいない除去は使わない");
ok(!C.useMerit(rem, { oboard: 1, omax: 2000, hand: 3 }), "小さい相手だけで手札も少ない時は除去を撃たない");
ok(C.useMerit(rem, { oboard: 1, omax: 2000, oblk: 1, hand: 3 }), "ブロッカーには撃つ");
ok(C.useMerit(rem, { oboard: 1, omax: 7000, obig: true, hand: 2 }), "大きい相手には撃つ");
ok(C.useMerit({ n: "ドロー", tags: { removal: 1, draw: 1 } }, { oboard: 0 }), "ほかの得（ドロー）があれば使う");
ok(C.HAND_PAY.test("自分の手札が2枚以下なら、このクリーチャーを"), "手札が少ないほど得なカードを見つける");
const pick = C.pickUse([{ id: 1, n: "除去", tags: { removal: 1 }, cost: 3, playable: true }], null, 4, [], { oboard: 1, omax: 1000, hand: 2, free: 3, useJudge: 1 });
ok(pick === null, "スイッチがオンの時：意味のない除去は使わない");
const pick2 = C.pickUse([{ id: 1, n: "除去", tags: { removal: 1 }, cost: 3, playable: true }], null, 4, [], { oboard: 1, omax: 1000, hand: 2, free: 3, useJudge: 1, handPay: true });
ok(pick2 && pick2.n === "除去", "手札を減らす得があるデッキでは使う");
console.log(ng ? `NG ${ng}件` : "OK cpu-lesson");
process.exit(ng ? 1 : 0);
