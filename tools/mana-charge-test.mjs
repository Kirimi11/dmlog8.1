// マナチャージは1ターンに1回・臨時で動かす（12-26）：node tools/mana-charge-test.mjs
import { two } from "./pvp/two.mjs";
import { chargeMax, chargeCount, addCharge, addChargeMax, moreOf, chargeStop } from "../src/manaCharge.js";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + (typeof x === "string" ? x : JSON.stringify(x))}`); };
const base = () => ({ turn: 3, cards: {}, z: { battle: [] } });
{ const s = base(); ok(chargeMax(s) === 1 && !chargeStop(s, 1), "ふつうは1回"); addCharge(s); ok(/1ターンに1回です/.test(chargeStop(s, 1)), "2回目は止める"); addChargeMax(s); ok(chargeMax(s) === 2 && !chargeStop(s, 1), "増やす効果があれば、その分できる"); s.turn = 4; ok(chargeCount(s) === 0 && chargeMax(s) === 1, "次のターンは数え直す"); ok(/相手のターン/.test(chargeStop(s, 1, { opp: true })), "相手のターンは止める"); }
ok(moreOf("自分のターン、もう1枚マナチャージしてもよい。") === 1 && moreOf("マナチャージをさらに2回してもよい。") === 2 && !moreOf("自分は、マナチャージステップのマナチャージを墓地から行ってもよい。"), "増やす文を読む（墓地からの文では増えない）");
const A1 = "予言者クルト", MT = "マタン＝スイセン＆ガ：ナテハ";
const kit = async (tag, solo) => {
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
  const T = await two(tag, solo ? { solo: true } : {}); if (solo) { await T.solo1(); T.A.S().change("点検", (s) => void (s.turn = 5)); } else ok(await T.start(), "対戦が始まる");
  const { A } = T, q = (s) => A.w.document.querySelectorAll(s), hand = () => A.z().hand[0];
  A.set({ battle: [], hand: [A1, A1, A1, A1], mana: 3, deck: 15, shield: 5 }); await T.run(1.5);
  const mv = async (to, n = 1, z = "hand") => { const r = A.S().handMove(A.z()[z].slice(0, n), to); await T.run(0.8); return r !== false; };
  return { T, A, q, hand, mv, m: () => A.z().mana.length };
};
for (const solo of [false, true]) {
  const K = await kit("mc" + (solo ? 2 : 1), solo), { T, A, q, mv, m } = K, W = solo ? "一人回し：" : "対戦：";
  if (!solo) { const s0 = m(); ok(!(await mv("mana", 2)) && m() === s0, W + "2枚まとめては置けない"); }
  const a = m(); ok((await mv("mana")) && m() === a + 1, W + "1枚目は置ける"); ok(!(await mv("mana")) && m() === a + 1 && /マナチャージは1ターンに1回です/.test(A.txt()), W + "2枚目は止めて知らせる", A.txt().slice(-200));
  A.click(/^戻す$/) || (q('button[aria-label="戻す"]')[0] || { click() {} }).click(); await T.run(1); ok(m() === a, W + "「戻す」で戻る", m()); ok((await mv("mana")) && m() === a + 1, W + "戻したら、もう一度置ける");
  A.S().change("効果：点検", (s) => { const i = s.z.hand.shift(); s.z.mana.push(i); }); await T.run(0.5); ok(m() === a + 2, W + "効果で置く物は止めない");
  A.S().setTmpMv(true); await T.run(0.5); ok(q("[data-tmpon]").length === 1 && q("[data-tmpend]").length === 1, W + "臨時で動かす：印と「終える」が出る"); ok((await mv("mana")) && m() === a + 3, W + "臨時の間は、2枚目も動かせる"); ok(A.S().hist.entries.some((e) => /^臨時：《/.test(e.label)), W + "記録に「臨時：」と残る");
  if (!solo) { await T.run(2); const B = T.B; ok(/臨時で動かしています：《/.test(B.txt()), "相手の画面にも、臨時と動かした内容が出る", B.txt().slice(0, 300)); ok(B.S().oppLog.some((e) => /^臨時：/.test(e.l)), "相手の記録にも残る"); }
  await mv("shield"); q("[data-tmpend]")[0].click(); await T.run(0.5); ok(!q("[data-tmpon]").length && !A.S().tmpMv, W + "「臨時を終える」で戻る");
  A.S().flash("《X》の効果は手で処理してください"); await T.run(0.3); ok(q("[data-tmpask]").length === 1, W + "手で処理する時は、その場でボタンが出る"); q("[data-tmpgo]")[0].click(); await T.run(0.5); ok(A.S().tmpMv && !q("[data-tmpask]").length, W + "押すと臨時で動かせる");
  A.click(/^ターン終了$/); await T.run(4); ok(!A.S().tmpMv, W + "ターンが終わると自動で切れる");
  if (!solo) { A.S().change("点検", (s) => void s.z.hand.push(s.z.deck.pop())); await T.run(0.5); const b = m(); ok(!(await mv("mana")) && m() === b && /相手のターン/.test(A.txt()), "相手のターンは置けない", A.txt().slice(0, 200)); }
  ok(!T.P.errs.length, W + "例外なし", T.P.errs[0]);
}
{ const K = await kit("mc3"), { T, A, mv, m } = K; A.set({ battle: [MT], hand: [A1, A1], grave: [A1, A1], mana: 3, deck: 15, shield: 5 }); await T.run(1.5); const a = m();
  ok((await mv("mana", 1, "grave")) && m() === a + 1, "《マタン＝スイセン》：墓地から1枚置ける"); ok(!(await mv("mana", 1, "hand")) && !(await mv("mana", 1, "grave")) && m() === a + 1, "墓地からも同じ1回に数える"); ok(!T.P.errs.length, "例外なし", T.P.errs[0]); }
console.log(ng ? `NG ${ng}` : "すべて OK"); process.exit(ng ? 1 : 0);
