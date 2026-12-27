// 12-25 効果をためるループ：node tools/loop-stock-test.mjs（ブラウザなし・仮の時計。tools/pvp/two.mjs）
// 点検用の《ループ点検Z》（出た時、墓地のコスト4以下の呪文を唱えてよい、が2つ）と《フォース・アゲイン》で、1周ごとに「呪文を唱えてよい」が1つずつ増えるループを作る
import { ctrOf, ctrDiff, ctrAdd, sameRun, reuseSteps, convertGain, setCount, sumCount, lapsFor, dropStock, packStock, watches } from "../src/loopStock.js";
import { two } from "./pvp/two.mjs";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + (typeof x === "string" ? x : JSON.stringify(x))}`); };
const FA = "フォース・アゲイン", ZN = "ループ点検Z", ZT = Array(2).fill("このクリーチャーが出た時、コスト4以下の呪文を1枚、自分の墓地からコストを支払わずに唱えてもよい。").join("\n");
// ── 1. 判定だけ ──
{
  const s = { turn: 3, castT: { t: 3, n: 2 }, entT: ["a", "b"], tmp: [{ p: 1 }], drawT: 1, z: {}, cards: {} }, a = ctrOf({ ...s, castT: { t: 3, n: 1 }, entT: ["a"] }), d = ctrDiff(a, ctrOf(s));
  ok(JSON.stringify(d) === '{"castT.n":1,"entT#":1}', "回数の増え方を読む", d);
  const t = ctrAdd({ ...s }, d, 10); ok(t.castT.n === 12 && t.entT.length === 12 && s.castT.n === 2, "10回分の回数を足す", t.castT);
  ok(!!reuseSteps([{ k: "pick", from: "battle", n: 1, to: "grave", f: {} }, { k: "pick", from: "grave", to: "battle", onlyMoved: true }]) && reuseSteps([{ k: "pick", from: "battle", n: 1, to: "grave" }, { k: "pick", from: "grave", to: "battle", f: { max: 4 } }]).loose && !reuseSteps([{ k: "pick", from: "battle", n: 1, to: "grave" }, { k: "pick", from: "grave", to: "battle", f: { dyn: { key: "eq", cnt: ["movedCost"], add: 1 } } }]), "どかしたカードを出し直せる形だけを当てる効果とみなす（コストが1多いものを出すなどは違う）");
  const S = (k, o = {}) => ({ sig: "s", stk: { K: 9 - k, A: k }, opp: 5, once: [], ctr: { n: k }, oth: "", os: "", acts: "0", ...o });
  ok(sameRun(S(0), S(1), S(2), "K", "x").ok, "2回とも同じなら、残りをまとめてよい");
  ok(!sameRun(S(0), S(1), S(2, { once: ["w:3"] }), "K", "x").ok, "ほかのカードの「ターンに1回」を使ったら、まとめない");
  ok(sameRun(S(0), S(1), S(2, { once: ["x:3"] }), "K", "x").ok, "出し直したクリーチャー自身の「ターンに1回」は新しく使える");
  ok(!sameRun(S(0), S(1), S(2, { sig: "t" }), "K", "x").ok && !sameRun(S(0), S(1), S(2, { os: "1" }), "K", "x").ok, "盤面や相手が変わったら、まとめない");
  ok(!sameRun(S(0), S(1), S(2, { stk: { K: 7, A: 1 } }), "K", "x").ok, "2回目に増えなければ（1回だけの誘発）、まとめない");
  const cv = convertGain([{ key: "A", n: 1 }, { key: "B", n: 1 }], [{ key: "K", x: "x", gain: [{ key: "A", n: 1 }] }]);
  ok(cv && cv.key === "K" && cv.rest.length === 1 && cv.rest[0].key === "B", "1周の中で1体に当てていたら、当てる相手を選び直せる", cv);
  ok(setCount({ a: 5 }, "b", 9, 10).b === 5 && sumCount(setCount({ a: 5 }, "a", 0)) === 0 && lapsFor(7, 2) === 4, "数の上限と、要る周の数");
  const kf = (e) => e.k, cf = (e) => e.cnt || 1, w = [{ k: "a", cnt: 3 }, { k: "b" }, { k: "a" }];
  ok(dropStock(w, "a", 3, kf, cf).took === 3 && dropStock(w, "a", 3, kf, cf).wait.length === 2 && packStock(w, kf, cf, 3)[0].cnt === 4, "待機からまとめて減らす・まとめて並べる");
  ok(watches("相手のクリーチャーが出た時、カードを1枚引く。") && watches("クリーチャーが出た時、") && !watches("このクリーチャーが出た時、") && !watches("自分の他のクリーチャーが出た時、"), "相手の「出た時に誘発する」カードを見分ける");
}
// ── 2. 本物の画面 ──
const mk = async (tag, vs) => { const T = await two(tag); if (vs) ok(await T.start(), "対戦が始まる", T.P.errs.slice(0, 1)); else { await T.solo1(); T.A.S().change("点検", (s) => void (s.turn = 5)); } return T; };
const zText = (A, name = ZN, e = ZT) => A.S().change("点検：カードの文", (s) => { const id = s.z.battle.find((i) => s.cards[i].n === "予言者クルト"); s.cards[id] = { ...s.cards[id], n: name, c: { ...s.cards[id].c, n: name, e } }; });
const idOf = (A, n, z = "battle") => A.z()[z].find((i) => A.st().cards[i].n === n);
const waits = (A) => { const m = {}; ((A.fx() || {}).wait || []).forEach((e) => (m[e.name] = (m[e.name] || 0) + (e.cnt || 1))); return m; };
const lap = async (T, A, aim = ZN, reg = true) => { // 効果を1つ使って FA を aim に当てる
  const mark = reg && press(A, '[data-loopedge="1"]'); await T.run(0.2); // 登録する前は、自分で「ループ開始」「1周終わり」で1周を示す
  if (!A.fx().steps.length) { A.click(/^OK$/); await T.run(0.5); }
  A.S().fxDo([idOf(A, FA, "grave")]); await T.run(0.3); const x = idOf(A, aim); A.S().fxDo([x]); await T.run(0.3); A.S().fxDo([x]); await T.run(0.6);
  if (mark) { ok(!/ループを見つけました/.test(A.txt()), "登録していないループは、勝手に聞かない"); A.click(/^1周終わり$/); await T.run(0.3); }
};
const setup = async (T, A, battle, extra = {}, texts = {}) => { A.set({ battle: ["予言者クルト", ...battle], grave: [FA], hand: 3, mana: 7, deck: 15, ...extra }); zText(A); A.S().change("点検", (s) => { for (const [n, [m, e]] of Object.entries(texts)) { const id = s.z.battle.find((i) => s.cards[i].n === n); s.cards[id] = { ...s.cards[id], n: m, c: { ...s.cards[id].c, n: m, e } }; } }); await T.run(1); A.S().queue([A.S().effFor(idOf(A, ZN), "creature")]); await T.run(1); };
const inp = (A, sel, v) => { const e = A.w.document.querySelectorAll(sel)[0]; e.props.onChange({ target: { value: String(v) } }); };
const press = (A, sel) => { const e = A.w.document.querySelectorAll(sel)[0]; if (e) e.click(); return !!e; };
const done = async (T, A, sec = 60) => (await T.run(0.3), T.run(sec, () => !press_(A)));
const press_ = (A) => A.w.document.querySelectorAll("[data-bulkbar]").length > 0;
{
  const T = await mk("ls1"), A = T.A, DD = "天災 デドダム", ZA = "A・ザラシー";
  await setup(T, A, [DD, ZA]); await lap(T, A);
  ok(press(A, "[data-stockask]"), "1周を証明すると「どのクリーチャーの効果をいくつためるか選ぶ」が出る", A.bs().slice(-300)); await T.run(0.5);
  ok(/どのクリーチャーの効果をためますか/.test(A.txt()) && A.w.document.querySelectorAll("[data-stockrow]").length === 3, "選ぶ画面にバトルゾーンの3体が出る");
  inp(A, `[data-stockn="${idOf(A, DD)}"]`, 60); await T.run(0.2); inp(A, `[data-stockn="${idOf(A, ZA)}"]`, 40); await T.run(0.2);
  const c0 = A.st().castT.n, h0 = A.S().hist.entries.length;
  press(A, "[data-stockgo]"); await T.run(0.2); ok(press_(A), "使っている途中の帯が出る"); const t0 = T.C.now; ok(await done(T, A), "止まらずに終わる", A.fx()); const sec = (T.C.now - t0) / 1000;
  const w = waits(A); ok(w[DD] === 60, "《デドダム》の出た時が60たまる", w); ok(w[ZN] >= 2, "ループの元の効果は残り、また続けられる", w);
  ok(sec < 15 && A.S().hist.entries.length - h0 < 40, `100回分が一気に終わる（${sec.toFixed(1)}秒・操作の記録${A.S().hist.entries.length - h0}行）`);
  ok(A.st().castT.n - c0 === 200, "「このターンに唱えた呪文の数」にも、くり返した100周と使った100回が入る", String(A.st().castT.n - c0));
  console.log("  待機", JSON.stringify(w), "例外", T.P.errs.slice(0, 2));
  // 登録ずみになったので、次に同じ1周をしたら「ループにしますか」が自動で出る
  A.S().setF(null); A.S().change("点検", (s) => void (s.turn = 6)); await setup(T, A, [DD, ZA]); await lap(T, A, ZN, false); await T.run(1);
  ok(/ループを見つけました|登録したループ|ループにしますか/.test(A.txt()) && press(A, "[data-stockask]"), "登録ずみのループと同じ1周なら、自動で聞いて、ためる画面も開ける", A.bs().slice(0, 300)); await T.run(0.4);
  inp(A, `[data-stockn="${idOf(A, DD)}"]`, 7); await T.run(0.2); press(A, "[data-stockgo]"); await done(T, A); ok(waits(A)[DD] === 7, "7だけたまる", waits(A));
  ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ためた効果をまとめて使う・途中で止める・まとめて破棄
{
  const T = await mk("ls2"), A = T.A, DK = "点検ドロー";
  A.set({ battle: ["予言者クルト"], hand: 0, mana: 3, deck: 20 }); zText(A, DK, "このクリーチャーが出た時、カードを1枚引いてもよい。"); await T.run(1);
  const one = A.S().effFor(idOf(A, DK), "creature"); A.S().queue([{ ...one, cnt: 100 }]); await T.run(1);
  ok(A.fx() && !A.fx().steps.length && waits(A)[DK] === 100, "×100がたまっている時は、勝手に始めずに一覧で止まる", A.fx());
  ok(press(A, "[data-bulkask]"), "「まとめて使う」がある", A.bs()); await T.run(0.3); A.click(/^10回$/); await T.run(1);
  ok(/ここは選んでください/.test(A.txt()) || A.step(), "1つ目は自分で選ぶ"); A.click(/^(使う|引く|する)/) || A.S().fxDo(); await done(T, A);
  ok(A.z().hand.length === 10 && waits(A)[DK] === 90, "2つ目からは同じ選び方で、10枚引いて残り90", [A.z().hand.length, waits(A)]);
  press(A, "[data-bulkask]"); await T.run(0.3); press(A, "[data-bulkall]"); await T.run(1); if (A.step()) A.S().fxDo(); await T.run(0.3); ok(press(A, "[data-bulkstop]"), "途中で「止める」を押せる"); await T.run(3);
  const n = A.z().hand.length; ok(n > 10 && n < 20 && !press_(A) && waits(A)[DK] === 100 - n - (A.step() ? 1 : 0), "止めたところまでで、残りは待機に残る", [n, waits(A), A.step()]);
  if (A.step()) { A.S().fxDo(); await T.run(1); }
  ok(press(A, "[data-bulkdrop]"), "任意の効果は「全部破棄」を押せる"); await T.run(0.5); ok(!A.fx(), "まとめて破棄すると、待機がなくなる", waits(A));
  ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ターンに1回の誘発・途中で離れる・当てる相手がいない
{
  const T = await mk("ls3"), A = T.A, ZA = "A・ザラシー", W = "点検見張り";
  await setup(T, A, [ZA, "お宝猫ニャンジロー"], {}, { "お宝猫ニャンジロー": [W, "各ターンに1度、自分の他のクリーチャーが出た時、カードを1枚引いてもよい。"] });
  await lap(T, A); console.log("  1周", waits(A), A.S().hist.entries.length);
  press(A, "[data-stockask]"); await T.run(0.5); inp(A, `[data-stockn="${idOf(A, ZA)}"]`, 50); await T.run(0.2); press(A, "[data-stockgo]"); ok(await done(T, A), "止まらずに終わる", A.fx());
  ok((waits(A)[W] || 0) <= 1, "「ターンに1回」の誘発は、50回当てても1回分だけ", waits(A));
  // 墓地に FA がなくなった時は、ためた効果をむだに減らさない
  A.S().change("点検：墓地をなくす", (s) => { const id = s.z.grave.find((i) => s.cards[i].n === FA); s.z.grave = s.z.grave.filter((i) => i !== id); s.z.deck.push(id); }); await T.run(0.5);
  ok(!press(A, "[data-stockaim]"), "《フォース・アゲイン》が墓地にない時は「当てるクリーチャーを選ぶ」を出さない"); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// 出し直せないクリーチャー（破壊されるかわりに山札の下へ）
{
  const T = await mk("ls4"), A = T.A, SC = "龍素記号Sr スペルサイクリカ";
  await setup(T, A, [SC]); await lap(T, A); press(A, "[data-stockask]"); await T.run(0.5); inp(A, `[data-stockn="${idOf(A, SC)}"]`, 20); await T.run(0.2); press(A, "[data-stockgo]"); ok(await done(T, A), "1回目で離れても止まらない", A.fx());
  ok(press(A, "[data-stockaim]"), "待機の一覧からも、当てるクリーチャーと数を選べる", A.bs()); await T.run(0.4); inp(A, `[data-stockn="${idOf(A, ZN)}"]`, 99); await T.run(0.2); ok(+A.w.document.querySelectorAll(`[data-stockn="${idOf(A, ZN)}"]`)[0].props.value === 22, "たまっている数（22）より多くは選べない"); A.click(/^戻る$/); await T.run(0.2);
  ok(!A.names("battle").includes(SC) && waits(A)[ZN] === 22, "当てる相手がいなくなったら、残りの19回は当てずに待機に残る（元の3つと合わせて22）", [A.names("battle"), waits(A)]);
  ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 3. 人どうしの対戦：相手の画面に、何を何回ためたか出る。相手の「出た時に誘発する」カードがある時は、まとめずに1回ずつ ──
{
  const T = await mk("ls5", true), { A, B } = T, DD = "天災 デドダム"; B.set({ battle: 1 }); 
  await setup(T, A, [DD]); await T.run(3); await lap(T, A); await T.run(1); ok(press(A, "[data-stockask]"), "対戦でも選ぶ画面が出る", A.bs().slice(-200)); await T.run(0.5);
  inp(A, `[data-stockn="${idOf(A, DD)}"]`, 100); await T.run(0.2); press(A, "[data-stockgo]"); const t0 = T.C.now; ok(await done(T, A, 120), "対戦でも止まらずに終わる", A.fx());
  ok(waits(A)[DD] === 100, `100たまる（${((T.C.now - t0) / 1000).toFixed(1)}秒）`, waits(A)); await T.run(4);
  const bl = B.S().hist.entries.map((e) => e.label).filter((l) => /まとめて/.test(l)); ok(bl.length === 1 && /《天災 デドダム》に100回/.test(bl[0]), "相手の画面の記録に「《天災 デドダム》に100回」と出る", bl);
  console.log("  相手：", bl[0]); ok(T.sent.length < 200, `通信は少ない（${T.sent.length}）`);
  A.S().setF(null); A.S().onceRef.current = new Set(); B.set({ battle: ["龍素記号Rv ペニシリン"], deck: 20 }); await T.run(2);
  await setup(T, A, [DD]); await T.run(3); await lap(T, A); await T.run(4); B.click(/^(引かない|しない|使わない|選ばない)/); await T.run(2); const w0 = waits(B), h0 = B.z().hand.length, p0 = w0["龍素記号Rv ペニシリン"] || 0; // p0：前の1回ぶんの誘発が、まだ待っている数（通信の間しだいで残る）
  ok(A.click(/^行う$/), "宣言したあとは「このループを行う」からも", A.bs().slice(0, 300)); await T.run(0.5); ok(press(A, "[data-stockask]"), "ためる画面を開ける"); await T.run(0.5); inp(A, `[data-stockn="${idOf(A, DD)}"]`, 6); await T.run(0.2); press(A, "[data-stockgo]"); let n = 0;
  ok(await (async () => { await T.run(0.3); return T.run(120, () => { if (B.step() && B.step().k === "draw") { B.S().fxDo(); } return !press_(A); }); })(), "相手に誘発する能力があっても止まらずに終わる", [A.fx(), B.step()]);
  for (let i = 0; i < 20 && B.fx(); i++) { if (B.step()) B.S().fxDo(); else B.click(/^OK$/); await T.run(1); }
  ok(waits(A)[DD] === 6 && B.z().hand.length - h0 === 6 + p0, "相手の《ペニシリン》が6回とも誘発する", [waits(A), B.z().hand.length - h0, w0]); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
console.log(ng ? `NG ${ng}` : "すべて OK");
process.exit(ng ? 1 : 0);
