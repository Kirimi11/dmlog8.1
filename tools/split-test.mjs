// 12-28：見たカードを手札・マナ・墓地などに分ける画面（splitPlan.js・SplitView.jsx）。決まりの計算と、本物の対戦の画面
import { two } from "./pvp/two.mjs";
import { destOf, planOf, checkPlan, tapCard, tapSlot, aheadOf, planText } from "../src/splitPlan.js";
import { effectsOf } from "../src/effects.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + JSON.stringify(x)}`); };
const stepsOf = (n) => { const c = findCard(n); for (const m of ["creature", "spell"]) { const r = effectsOf(c, m), L = r ? [r.steps, ...(r.abil || []).map((a) => a.steps)].filter(Boolean) : [], h = L.find((a) => a.some((s) => s && (s.k === "look" || s.k === "pick"))); if (h) return h; } return []; };
{ // 計算だけ
  const L = stepsOf("天災 デドダム"), P = planOf(L, 1);
  ok(P && P.slots.length === 2 && planText(P.slots.map((s) => s.x), P.rest) === "1枚を手札、1枚をマナゾーン、残りを墓地", "デドダム：カードの文の順に、行き先と枚数が並ぶ", P);
  ok(aheadOf(L, 2).rest && !aheadOf(L, 2).next.length, "2つ目を選ぶ時は、残りだけが後に続く");
  const S = [{ n: 1, can: new Set(["a", "b", "c"]), must: true }, { n: 1, can: new Set(["a", "b", "c"]), must: true }], pool = ["a", "b", "c"], go = (s, ...l) => l.reduce((q, y) => tapCard(S, pool, true, q, y), s), z = { m: {}, up: null, at: null };
  let s = go(z, "b", "a"); ok(s.m.b === 0 && s.m.a === 1 && checkPlan(S, pool, s.m).ok && checkPlan(S, pool, s.m).left.join() === "c", "押した順に枠へ入り、残った1枚が残りになる", s);
  s = go(s, "b", "c"); ok(s.m.c === 0 && s.m.b == null && s.m.a === 1, "置いたカードと残りのカードを入れ替える", s);
  s = go(s, "c", "a"); ok(s.m.a === 0 && s.m.c === 1, "枠どうしを入れ替える", s);
  s = go(s, "a", "a"); ok(s.m.a == null && s.at === 0 && !checkPlan(S, pool, s.m).ok, "もう一度押すと戻り、その枠が空く", s);
  s = go(s, "b"); ok(s.m.b === 0, "空いた枠に、次のカードが入る", s);
  s = tapSlot(S, pool, tapCard(S, pool, true, s, "b"), 1); ok(s.m.b === 1 && s.m.c === 0, "持ち上げて枠を押すと、その枠と入れ替わる", s);
  ok(go(z, "a").m.b == null && checkPlan(S, ["a"], { a: 0 }).ok, "1枚しかなければ、はじめの行き先だけで決められる");
  ok(tapCard(S, ["a", "b"], false, z, "a").m.b === 1, "残りの行き先が1つに決まったら、入れておく");
  ok(!planOf(stepsOf("ホーガン・ブラスター"), 1) && !planOf(stepsOf("ミノガミ＆オウ禍武斗／T.2.D."), 1), "出す・唱える、行き先を選べる物は、1つずつ選ぶ");
  ok(planOf(stepsOf("パーロック〜呪われし航海〜"), 0).slots.length === 3, "マナから選んで分ける物も同じ枠");
  ok(destOf({ to: "deck", bottom: true }).t === "山札の下" && destOf({ to: "grave", from: "hand" }).v === "捨てる" && destOf({ to: "tap" }) === null, "行き先の名前");
  ok(destOf({ to: "deckbottom", from: "hand" }).v === "山札の下に置く", "「山札の上か下に置く」の下も、行き先の名前がある（心転地と透幻郷の決断・蒼斬しのぶ）");
  { const S = [{ x: {}, n: 1, can: new Set(["a", "b"]), must: false }, { x: {}, n: 1, can: new Set(["c"]), must: false }], pool = ["a", "b", "c"]; let q = { m: {}, up: null, at: null }; for (const y of ["a", "b", "c"]) q = tapCard(S, pool, true, q, y); ok(q.m.a === 0 && q.m.c === 1 && q.m.b === undefined && q.up === null, "枠がいっぱいのカードを押した後でも、次のカードは1回で枠に入る（蒼狼設計図）", q); }
}
const T = await two();
ok(await T.start(), "対戦が始まる", T.P.errs.slice(0, 1));
const { A, B } = T, q = (s) => A.w.document.querySelectorAll(s);
const D = ["ボルシャック・ドリーム・ドラゴン", "フェアリー・ギフト", "“LES”のスパナ", "予言者クルト", "A・ザラシー"];
const play = async (n, deck = D, o = {}) => { await T.run(1); A.set({ battle: [n], mana: 3, hand: 2, deck, ...o, eff: 0 }); await T.run(2); const id = A.z().battle.find((i) => A.st().cards[i].n === n); A.S().queue([o.eff ? A.S().effFor(id, "creature") : A.S().mkEff(id, n, stepsOf(n), "creature")]); await T.run(2); };
const card = async (n) => { const e = q("[data-tcard]").find((y) => A.st().cards[y.key ?? ""] ? A.st().cards[y.key].n === n : false) || q("[data-tcard]")[A.z().look.findIndex((i) => A.st().cards[i].n === n)]; if (e) e.click(); await T.run(0.2); };
const has = (z, n) => A.names(z).includes(n);
await play("天災 デドダム");
ok(q("[data-slot]").length === 3 && q("[data-slot]").map((e) => e.getAttribute("data-slotto")).join() === "hand,mana,grave", "デドダム：手札・マナ・墓地の枠が出る", A.bs().slice(0, 200));
ok(/手札に加えるカードを1枚選んでください/.test(A.txt()) && !A.btn(/^決定$/), "今どこへ置く1枚かが題名に出て、全部決まるまで決定は押せない");
await card(D[1]); ok(/マナゾーンに置くカードを1枚選んでください/.test(A.txt()), "1枚置くと、次の行き先に変わる");
await card(D[0]); ok(q("[data-dest]").map((e) => e.getAttribute("data-dest")).join() === "mana,hand,grave" && !!A.btn(/^決定$/), "全部のカードに行き先の札が付き、決定を押せる", q("[data-dest]").map((e) => e.textContent));
await card(D[1]); await card(D[2]); ok(q("[data-dest]").map((e) => e.getAttribute("data-dest")).join() === "mana,grave,hand", "入れ替えられる");
A.click(/^盤面を見る$/); await T.run(0.3); ok(!q("[data-tray]").length && !!A.btn(/^選ぶ画面へ$/), "盤面を見られる"); A.click(/^選ぶ画面へ$/); await T.run(0.3);
ok(q("[data-dest]").length === 3, "戻っても、分けた内容が残る");
A.click(/^決定$/); await T.run(3);
ok(has("hand", D[2]) && has("mana", D[0]) && has("grave", D[1]) && !A.fx() && !A.z().look.length, "決めたとおりに、1回で全部動く", [A.names("hand"), A.names("mana"), A.names("grave"), A.step()]);
{ // 元に戻して、もう一度分ける
  const H = A.S().hist, at = H.entries.findIndex((e) => /山札の上から3枚を見る/.test(e.label));
  ok(at > 0 && H.entries.slice(at).filter((e) => /手札へ|マナゾーンへ|墓地へ/.test(e.label)).length === 3, "動かした記録は、前と同じく1か所ずつ残る", H.entries.slice(-6).map((e) => e.label));
}
await play("天災 デドダム"); A.click(/^くわしく$/); await T.run(0.4); ok(/1枚を手札、1枚をマナゾーン、残りを墓地/.test(A.txt()), "「くわしく」の画面にも行き先が並ぶ");
A.S().fxDo([A.z().look[2]]); await T.run(1); ok(A.step().to === "mana" && q("[data-slot]").map((e) => e.getAttribute("data-slot")).join() === "p1,n" + "mana,rest", "1つずつ選んだ時は、もう決めた分も並ぶ", q("[data-slot]").map((e) => e.getAttribute("data-slot")));
A.S().fxDo([A.z().look[0]]); await T.run(2); ok(has("hand", D[2]) && has("mana", D[0]) && has("grave", D[1]), "1つずつ選ぶ動きは前のまま");
await play("グレートブルーの海幻"); ok(!!A.btn(/^どれも選ばない$/), "「してもよい」だけの物は、選ばずに終われる");
await card(D[1]); ok(q("[data-dest]").map((e) => e.getAttribute("data-dest")).join() === "deckb,hand,deckb", "クリーチャーでないカードは、2つ目の枠に入る", q("[data-dest]").map((e) => e.textContent));
A.click(/^決定$/); await T.run(3); ok(has("hand", D[1]) && A.step() && A.step().k === "rest" && q("[data-slot]").length === 2, "1つ目を選ばずに2つ目だけ動き、残りの順番の画面に決めた分が並ぶ", [A.names("hand"), A.step(), q("[data-slot]").length]);
A.click(/^今の並び(で戻す|に決める)$/); for (let i = 0; i < 8 && A.fx(); i++) { B.click(/^(確認した|確認|OK|閉じる)/); await T.run(1.5); } ok(!A.fx(), "終わる", [A.step(), B.bs().slice(0, 200)]);
await play("切札縫合 零災", [...D, ...D, ...D], { eff: 1 });
{ let n = 0; for (let i = 0; i < 12 && A.fx() && n < 3; i++) { const x = A.step(); if (x && x.k === "modes") { A.S().setF({ ...A.fx(), sel: [0] }); await T.run(0.3); A.click(/^決定/); } else if (x && x.k === "pick" && q("[data-slot]").length === 3) { q("[data-tcard]")[0].click(); await T.run(0.2); q("[data-tcard]")[1].click(); await T.run(0.2); if (A.click(/^決定$/)) n++; } await T.run(2.5); } ok(n === 3 && A.z().grave.length === 3, `くり返し使う物は、毎回はじめから分ける（${n}回）`, [n, A.step(), A.bs().slice(0, 200)]); }
A.S().fxStop && A.fx() && A.S().fxStop(); await T.run(1);
// 前の効果で見せたカードが残っている時（相手の確認を待つ間がはさまる場面は split-all --run 0/3 で通る）
A.S().queue([A.S().mkEff(A.z().battle[0], "見せる", [{ k: "look", n: 1, open: true }, { k: "pick", from: "look", n: 1, may: true, force: true, to: "hand", f: { notType: "クリーチャー" } }, { k: "pick", from: "look", n: 1, may: true, force: true, to: "mana", f: { type: "クリーチャー" } }], "creature")]); await T.run(2); if (A.fx()) A.S().fxStop();
await play("無頼BEN-K1000");
await card(D[0]); await card(D[1]); { const m0 = A.z().mana.length; A.click(/^決定$/); await T.run(2.5); for (let i = 0; i < 8 && A.fx(); i++) { B.click(/^(確認した|確認)/); await T.run(1.5); } ok(!A.fx() && A.z().mana.length === m0 + 1 && has("mana", D[1]), "相手に見せたカードが残っていても、決めた所へ動く", [A.step(), A.names("mana")]); }
await play("パーロック〜呪われし航海〜", D, { mana: ["予言者クルト", "A・ザラシー", "うごめく者ボーン・グール", "お宝猫ニャンジロー"] });
ok(q("[data-slot]").map((e) => e.getAttribute("data-slotto")).join() === "hand,deckb,deck", "パーロック：手札・山札の下・山札の上", q("[data-slot]").map((e) => e.textContent));
for (const i of [0, 1, 2]) { q("[data-tcard]")[i].click(); await T.run(0.2); } A.click(/^決定$/); await T.run(3);
ok(has("hand", "予言者クルト") && A.names("deck")[0] === "うごめく者ボーン・グール" && A.names("deck").at(-1) === "A・ザラシー" && !A.fx(), "3枚とも決めた所へ", [A.names("deck"), A.names("mana"), A.step()]);
await play("天災 デドダム", D.slice(0, 1)); await card(D[0]); ok(!!A.btn(/^決定$/), "山札が1枚なら、手札の1枚だけで決められる"); A.click(/^決定$/); await T.run(3); ok(has("hand", D[0]), "1枚だけでも動く（山札がなくなるので、ここで試合は終わる）", A.step());
ok(!T.P.errs.length, "例外なし", T.P.errs.slice(0, 2)); void B;
console.log(ng ? `NG ${ng}` : "全部OK"); process.exit(ng ? 1 : 0);
