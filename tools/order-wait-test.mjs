// 担当 orderwait（12-25）：①相手に選ばせている間は番が進まない ②見ているカードは山札にある扱い ③相手の確認中に残りの順番を先に決められる
// 人どうしの2画面を仮の時計で動かす（tools/pvp/two.mjs）。使い方：node tools/order-wait-test.mjs（REPO=前のソース で前の版の結果も見られる）
import { two } from "./pvp/two.mjs";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + x}`); };
const T = await two();
ok(await T.start(), "対戦が始まる", JSON.stringify(T.P.errs.slice(0, 1)));
const { A, B } = T, FC = "予言者クルト", JJ = "ジョジョジョ・ジョーカーズ", JC = "ヤッタレマン";
const n0 = () => T.turns(), ends = () => T.sent.filter((m) => m.t === "end").length;
const pushEnd = (sec) => { const k = n0(); return T.run(sec, () => { A.click(/^ターン終了/); return n0() > k; }); };
const skipBtn = (p) => !!p.btn(/^待たずに進める/);
// 相手（B）に番を回して、また A の番にする
const back = async () => { await pushEnd(20); await T.run(30, () => B.S().vsTurn === "me" && B.btn(/^ターン終了/)); const k = n0(); await T.run(30, () => { B.click(/^(使わない|選ばない|しない|確認した|今の並びで)/) || B.click(/^ターン終了/); return n0() > k; }); await T.run(30, () => A.S().vsTurn === "me" && A.btn(/^ターン終了/)); await T.run(3); };
const cast7 = async (bd) => {
  A.set({ hand: ["7777777", FC], mana: 7 }); B.set({ battle: [FC], ...bd }); await T.run(3);
  A.cast("7777777"); await T.run(1); A.click(/表向きにしてもらう/); await T.run(3); A.click(/^確認した/); await T.run(1); A.tap(/コスト1$/); await T.run(0.3);
};
// ① 7777777：山札3枚ちょうど（全部表向き）の相手に
await cast7({ deck: 3 });
ok(!(await pushEnd(40)), "7777777：相手が順番を選んでいる間は、押し続けても番が終わらない（40秒）");
ok(B.step() && B.step().k === "rest" && B.z().look.length === 4, "相手は4枚の順番を選んでいる", JSON.stringify([B.step(), B.z().look.length]));
ok(!ends(), "山札3枚を全部見ていても、山札切れにならない");
ok(!skipBtn(A), "相手がつながっている間は「待たずに進める」を出さない");
ok(!(await pushEnd(400)), "6分以上選んでいても、番は進まない");
ok(skipBtn(A), "5分をこえたら、人が押せる「待たずに進める」は出る（止まったままにならない）");
B.click(/^今の並びで下に戻す/); await T.run(2);
ok(B.z().deck.length === 4 && !B.z().look.length, "選び終わると山札の下へ", String(B.z().deck.length));
ok(await pushEnd(5), "選び終わったら、すぐ番を終えられる");
await T.run(30, () => B.S().vsTurn === "me" && B.btn(/^ターン終了/)); { const k = n0(); await T.run(30, () => { B.click(/^ターン終了/); return n0() > k; }); } await T.run(8);
// ①-2 選んでいる途中で相手の通信が切れる
await cast7({ deck: 20 }); await T.run(6); T.cut.b = true;
{ const t = T.C.now; const g = await T.run(60, () => skipBtn(A)); const s = Math.round((T.C.now - t) / 1000); ok(g && s <= 30, `相手の通信が切れたら「待たずに進める」が出る（${s}秒）`); }
T.cut.b = false; await T.run(12); ok(!skipBtn(A), "つながり直したら引っこむ"); T.cut.b = true; await T.run(60, () => skipBtn(A));
A.click(/^待たずに進める/); await T.run(1); ok(await pushEnd(5), "押せば番を終えられる");
T.cut.b = false; await T.run(12); ok(B.step() && B.step().k === "rest" && B.S().vsTurn === "me", "戻ってきた相手は、選び終えてから自分の番を始める", JSON.stringify([B.step(), B.S().vsTurn]));
B.click(/^今の並びで下に戻す/); await T.run(8); ok(!B.step() && B.st().turn > 0, "続けられる"); { const k = n0(); await T.run(30, () => { B.click(/^ターン終了/); return n0() > k; }); } await T.run(8);
// ①-3 同じ仕組み：「相手は好きな順序で山札の下に置く」を何枚か送る形（まとめている2.5秒の間も待つ）
A.set({ hand: 3, battle: [FC], mana: 7 }); B.set({ battle: [FC, "A・ザラシー", "お宝猫ニャンジロー"] }); await T.run(3);
A.S().vsSend({ t: "act", who: "me", zone: "battle", to: "deck", bottom: true, ord: true, by: "点検", text: "相手は好きな順序で山札の下に置く", idx: [0, 1], names: [FC, "A・ザラシー"] });
ok(!(await pushEnd(20)) && B.step() && B.step().k === "rest", "好きな順序で山札の下へ送る効果も、選び終わるまで待つ", JSON.stringify([B.step(), B.names("battle")]));
B.click(/^今の並びで下に戻す/); ok(await pushEnd(5), "選び終わったら番を終えられる");
await T.run(30, () => B.S().vsTurn === "me" && B.btn(/^ターン終了/)); { const k = n0(); await T.run(30, () => { B.click(/^ターン終了/); return n0() > k; }); } await T.run(8);
// ② 山札4枚を4枚とも見る
const D4 = [JC, "天災 デドダム", "哀樹 コシン", "れもんきー"];
const look4 = async () => { A.set({ hand: [JJ, FC], mana: 7, deck: D4 }); await T.run(3); T.sent.length = 0; A.cast(JJ); await T.run(1); };
const pick1 = async () => { const o = A.w.document.querySelectorAll("[data-pcand]").filter((e) => (e.props.style || {}).cursor === "pointer").map((e) => e.getAttribute("data-pcand")); A.S().fxDo(o.slice(0, 1)); await T.run(2); await T.run(6, () => !!B.btn(/^確認した/)); }; // 90秒動きがない後は、相手の画面に届くまで長くて数秒かかる（vsPace.js）
const snapA = () => (T.sent.filter((m) => m.t === "snap" && m.who === "a").pop() || {}).snap || {};
await look4(); await T.run(90);
ok(A.z().look.length === 4 && !ends(), "山札4枚で4枚を見ている間（90秒）、山札切れにならない");
ok(snapA().deck === 4, "見ている間も、相手に見える山札は4枚", String(snapA().deck));
// ③ 先に決める → 確認で自動で戻る
await pick1();
ok(A.step() && A.step().k === "rest" && B.btn(/^確認した/), "相手が確認している間に、残りの順番を選べる", JSON.stringify(A.step()));
const L = A.z().look.slice(), want = [L[2], L[0], L[1]];
for (const id of want) { A.S().setF({ ...A.fx(), sel: [...A.fx().sel, id] }); await T.run(0.2); }
ok(A.click(/^この順に決める/), "「この順に決める」を押せる", A.bs().slice(0, 200)); await T.run(25);
ok(A.z().look.length === 3 && !A.z().deck.length && !ends(), "決めても、確認が終わるまで戻らない（山札切れにもならない）");
ok(!A.btn(/^待たずに戻す/), "相手が確認中なら「待たずに戻す」は出ない");
ok(A.click(/^選び直す/) && (await T.run(0.5), !A.step().ordOk && !A.fx().sel.length), "決めた後でも選び直せる");
for (const id of want) { A.S().setF({ ...A.fx(), sel: [...A.fx().sel, id] }); await T.run(0.2); } A.click(/^この順に決める/); await T.run(1);
B.click(/^確認した/); await T.run(3);
ok(JSON.stringify(A.z().deck) === JSON.stringify(want) && !A.z().look.length && !A.fx(), "確認が終わると、決めた順で自動で山札の下へ", JSON.stringify([A.z().deck, want]));
ok(D4.slice(1).every((n) => !JSON.stringify(T.sent.filter((m) => m.who === "a").map((m) => (m.t === "snap" ? { lk: m.snap.lk, rv: m.snap.rv, log: m.snap.log } : m))).includes(n)), "残りのカードの名前は相手に送られない");
// ③-2 確認が先に終わる → ボタンで戻す
await look4(); await pick1(); A.S().setF({ ...A.fx(), sel: [A.z().look[1]] }); B.click(/^確認した/); await T.run(20);
ok(A.z().look.length === 3 && A.fx().sel.length === 1, "確認が先に終わっても、選んでいる途中で勝手に戻らない（選んだ分も残る）");
ok(A.click(/^この順で下に戻す/) && (await T.run(1), A.z().deck.length === 3), "選び終えてボタンを押すと戻る");
// ③-3 確認しないまま通信が切れる
await look4(); await pick1(); A.click(/^今の並びに決める/); T.cut.b = true;
ok(await T.run(40, () => A.btn(/^待たずに戻す/)), "確認しないまま通信が切れたら「待たずに戻す」が出る"); A.click(/^待たずに戻す/); await T.run(2); T.cut.b = false;
ok(A.z().deck.length === 3 && !A.fx(), "押せば戻って、止まらない"); await T.run(6); B.click(/^確認した/); await T.run(2);
ok(await pushEnd(8), "そのあと番を終えられる"); await T.run(3);
// ②-2 本当に0枚になったら負け
{ await T.run(30, () => B.S().vsTurn === "me" && B.btn(/^ターン終了/)); B.set({ deck: [FC], hand: 2 }); await T.run(2); B.S().change("点検：最後の1枚を見る", (s) => { s.lookFrom = "deck"; s.z.look = s.z.deck.splice(0, 1); }); await T.run(20); ok(!ends(), "最後の1枚を見ているだけなら負けない");
  B.S().change("点検：その1枚を手札へ", (s) => { s.z.hand.push(...s.z.look); s.z.look = []; s.lookFrom = null; }); await T.run(3); ok(T.sent.some((m) => m.t === "end" && m.who === "b" && m.reason === "deckout"), "その1枚が手札へ行って本当に0枚になったら負け"); }
ok(!T.P.errs.length, "例外なし", JSON.stringify(T.P.errs.slice(0, 2)));
console.log(ng ? `NG ${ng}` : "すべて OK");
process.exit(ng ? 1 : 0);
