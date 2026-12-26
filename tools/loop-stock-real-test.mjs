// 12-25 効果をためるループを、本物のカードで：node tools/loop-stock-real-test.mjs [番号]（ブラウザなし。tools/pvp/two.mjs）
// 1：《逆転龍神ヘヴィ・ウィン・メタル》×2・《月を閉じ込めたヒバナ》×2・《宝魂剣と獄門盾の決断》・《ブラック・エクスプロード》（2種類以上が一度にたまる）
// 2：《イエス・ザナドゥ》・《逆転龍神》・《フォース・アゲイン》（呪文を唱える効果がたまる。1周ごとに当てる相手を変えて、ためる効果を選ぶ）
// 4：《撃髄医 スパイナー》・《百発人形マグナム》・《暴発秘宝ベンゾ》・《月を閉じ込めたヒバナ》（ヒバナループ。墓地のコスト4以下の「出た時」がたまる）
// 3：《フォース・アゲイン》のほかの「どかしたカードを出し直す」カード
import { two } from "./pvp/two.mjs";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + (typeof x === "string" ? x : JSON.stringify(x))}`); };
const only = process.argv[2], W = "逆転龍神ヘヴィ・ウィン・メタル", K0 = "予言者クルト";
const kit = async (tag) => {
  const T = await two(tag); await T.solo1(); const A = T.A, S = () => A.S(); S().change("点検", (s) => void (s.turn = 5));
  const q = (s) => A.w.document.querySelectorAll(s), id = (z, n) => A.z()[z].find((i) => A.st().cards[i].n === n);
  const sum = () => { const m = {}; ((A.fx() || {}).wait || []).forEach((e) => (m[`${e.name}/${e.kind}`] = (m[`${e.name}/${e.kind}`] || 0) + (e.cnt || 1))); return m; };
  const take = async (n, k) => { const e = A.fx() && A.fx().wait.find((e) => e.name === n && (!k || e.kind === k)); if (!e) return ok(false, `待機に《${n}》がある`, sum()); const o = q("[data-opt]").find((x) => x.getAttribute("data-opt") === String(e.key)) || q("[data-opt]").find((x) => x.textContent.includes(n)); if (o) o.click(); await T.run(0.2); A.click(/^この効果を処理する/); await T.run(0.6); };
  const sel = async (a) => { S().setF({ ...A.fx(), sel: a }); await T.run(0.3); A.click(/^決定$/); await T.run(0.5); };
  const own = async (n) => { await take(W, "destroyo"); await sel([1]); S().fxDo([id("shield", n)]); await T.run(1.2); }; // 自分のシールドをブレイク
  const press = (s) => { const e = q(s)[0]; if (e) e.click(); return !!e; };
  const mark = async () => { ok(press('[data-loopedge="1"]'), "「ループ開始」を押せる"); await T.run(0.3); if (q("[data-loopnew]").length) { press("[data-loopnew]"); await T.run(0.3); } } /* 宣言したループがある時は一覧が開くので「新しく区切る」を押す */, end = async () => { A.click(/^1周終わり$/); await T.run(0.5); };
  const declare = async (n) => { const r = A.click(new RegExp(`^ループとして${n}回`)); await T.run(1); return r; };
  return { T, A, S, q, id, sum, take, sel, own, press, mark, end, declare };
};
if (!only || only === "1") {
  const { T, A, S, id, sum, take, sel, own, press, mark, end, declare } = await kit("lr1"), H = "月を閉じ込めたヒバナ", K = "宝魂剣と獄門盾の決断", B = "覇王の前線基地 ブラック・エクスプロード";
  A.set({ battle: [W, W, H, H], hand: 0, mana: 3, deck: 15, shield: [K, K0, K0, K0], grave: [B] });
  S().change("点検：表向き", (s) => { const k = s.z.shield.find((i) => s.cards[i].n === K); s.cards[k].up = true; }); await T.run(1);
  S().change("点検：ヒバナを破壊", (s) => { const h = s.z.battle.find((i) => s.cards[i].n === H); s.z.battle = s.z.battle.filter((i) => i !== h); s.z.grave.push(h); }); await T.run(1);
  const put = async (n) => { S().fxDo([id("grave", n)]); await T.run(1); };
  const castK = async () => { A.click(/^決定$|^宣言する（\d+枚）$/); await T.run(0.8); await sel([0, 1]); S().fxDo([]); await T.run(0.6); await sel([A.step().options.findIndex((x) => /自分のクリーチャー2体/.test(x.text))]); const hs = A.z().battle.filter((i) => A.st().cards[i].n === H); S().fxDo(hs); await T.run(0.8); };
  const back = async () => { await take(H, "destroy"); await put(K); await own(B); await take(B, "gleave"); await put(H); await take(H, "destroy"); await put(B); await take(B, "gplace"); await put(H); };
  await take(H, "destroy"); await put(B); await take(B, "gplace"); await put(H); await own(K); await castK(); await back();
  const w0 = sum(); await mark(); await own(K); await castK(); await back(); await end();
  const t = A.txt().replace(/\s+/g, " "), w1 = sum(); ok(/1周ごとに待機中の効果（ストック）が増えます[^。]*ヒバナ》（シールドゾーンを離れた時×2）[^。]*ヘヴィ・ウィン・メタル》（クリーチャーが破壊された時×2）/.test(t), "逆転龍神：1周で2種類以上の効果が増えると読む", [w0, w1]);
  ok(await declare(100), "100回を宣言できる"); const w2 = sum(); ok(w2[`${W}/destroyo`] - w1[`${W}/destroyo`] === 198 && w2[`${H}/shieldleave`] - w1[`${H}/shieldleave`] === 198, "2種類とも198ずつたまる", w2);
  const o0 = A.st().opp; await take(W, "destroyo"); await sel([0]); await T.run(0.5); ok(!T.P.errs.length, "例外なし", T.P.errs[0]); console.log("  相手シールド", o0, "→", A.st().opp, JSON.stringify(sum()));
}
if (!only || only === "2") {
  const { T, A, S, q, id, sum, take, sel, own, press, mark, end, declare } = await kit("lr2"), X = "電磁魔天イエス・ザナドゥ", F = "フォース・アゲイン", D = "天災 デドダム";
  A.set({ battle: [W, X, D], hand: 0, mana: 3, deck: 15, shield: [K0, K0], grave: [F] }); await T.run(1);
  const fa = async (n) => { const x = id("battle", n); S().fxDo([x]); await T.run(0.5); if (A.step() && A.step().to === "battle") S().fxDo([x]); await T.run(1); };
  const etb = async (n) => { if (!A.step()) await take(X, "creature"); S().fxDo([id("grave", F)]); await T.run(0.8); await fa(n); };
  const brk = async (n) => { await own(F); A.click(/^決定$|^宣言する（\d+枚）$/); await T.run(0.8); await fa(n); };
  const rest = async () => { for (let i = 0; i < 4 && sum()[`${X}/castme`]; i++) await take(X, "castme"); };
  S().queue([S().effFor(id("battle", X), "creature")]); await T.run(1); await etb(X); await brk(X); await rest();
  await mark(); await etb(X); await brk(X); await rest(); await end(); const a0 = sum();
  ok(!q("[data-stockask]").length && q("[data-stockaway]").length === 1, "唱えた呪文がシールドへ行く時は、続けて当てる画面を出さず、見せ方を案内する", A.bs().slice(-200)); ok(await declare(100), "宣言できる"); const a1 = sum();
  ok(a1[`${X}/creature`] - a0[`${X}/creature`] === 99 && a1[`${W}/destroyo`] - a0[`${W}/destroyo`] === 99, "呪文を唱える効果とブレイクが99ずつたまる", a1);
  await mark(); await etb(D); await brk(X); await rest(); await end(); ok(await declare(100), "続けて、当てる相手だけを変えた1周も宣言できる"); const a2 = sum();
  ok(a2[`${D}/creature`] === 100 && a2[`${X}/creature`] === a1[`${X}/creature`], "変えた相手（デドダム）の出た時が100たまり、前にためた分は残る", a2); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
if (!only || only === "3") {
  // 呪文は、出た時に墓地の呪文を唱えるカード（点検用の文をつけた《予言者クルト》）から唱える
  // [ためるカード, 面, 場, 当てられるカード, 当てられないカード, 当てる相手]
  const cases = [
    ["アトランティスの海幻", "creature", ["アトランティスの海幻", "パーリ騎士の心絵", "グレートブルーの海幻", "天災 デドダム"], ["パーリ騎士の心絵", "グレートブルーの海幻"], ["天災 デドダム", "アトランティスの海幻" /* コスト5なので自分では戻れない */], "グレートブルーの海幻"],
    ["聖沌忍法 7r0y", "spell", ["アシステスト・アルデッド", "天災 デドダム"], ["アシステスト・アルデッド"], ["天災 デドダム"], "アシステスト・アルデッド"],
    ["深淵なる大地", "spell", ["アイロン＝バイロン", "天災 デドダム"], ["アイロン＝バイロン"], ["天災 デドダム"], "アイロン＝バイロン"],
    ["バベル・アゲイン", "spell", ["Disゲルネ", "天災 デドダム"], ["Disゲルネ"], ["天災 デドダム"], "Disゲルネ"],
    ["チューン・アゲイン", "spell", ["イグゾースト・II・フォー", "天災 デドダム"], ["イグゾースト・II・フォー"], ["天災 デドダム"], "イグゾースト・II・フォー"],
    ["フォース・リローデッド", "spell", ["パワーフォース・ドラグーン", "天災 デドダム"], ["パワーフォース・ドラグーン"], ["天災 デドダム"], "パワーフォース・ドラグーン"],
    ["魔龍バベルギヌス", "creature", ["魔龍バベルギヌス", "天災 デドダム"], ["天災 デドダム"], ["魔龍バベルギヌス"], "天災 デドダム"],
    ["斬皇接続 ガラムシッド", "creature", ["斬皇接続 ガラムシッド", "Disゲルネ", "天災 デドダム"], ["Disゲルネ"], ["天災 デドダム"], "Disゲルネ"],
  ];
  const { T, A, S, q, id, sum, press } = await kit("lr3"), HN = "ループ点検H";
  for (const [n, face, battle, yes, no, aim] of cases) {
    S().setF(null); S().onceRef.current = new Set(); S().change("点検", (s) => void (s.turn += 1));
    A.set({ battle: face === "spell" ? [K0, ...battle] : battle, hand: 1, mana: 5, deck: 12, shield: 2, grave: face === "spell" ? [n] : 0 }); await T.run(1); S().setF(null);
    if (face === "spell") S().change("点検：カードの文", (s) => { const k = s.z.battle.find((i) => s.cards[i].n === K0); s.cards[k] = { ...s.cards[k], n: HN, c: { ...s.cards[k].c, n: HN, k: "9", e: "このクリーチャーが出た時、呪文を1枚、自分の墓地からコストを支払わずに唱えてもよい。" } }; }); await T.run(0.3);
    const h = face === "spell" ? HN : n;
    const src = id("battle", h), e = () => S().effFor(src, "creature"); S().queue([e(), e(), e(), e(), e(), e()]); await T.run(1);
    if (A.fx() && A.fx().steps.length) S().fxStop && S().setF({ ...A.fx(), steps: [], wait: [...A.fx().wait] }); await T.run(0.5);
    const o = press("[data-stockaim]"); await T.run(0.5); const rows = q("[data-stockrow]").map((r) => A.st().cards[r.getAttribute("data-stockrow")].n);
    ok(o && yes.every((y) => rows.includes(y)) && !no.some((y) => rows.includes(y)), `《${n}》：当てられるカードだけが並ぶ`, [o, rows, sum(), A.bs().slice(0, 160)]); if (!o) continue;
    const inp = q(`[data-stockn="${id("battle", aim)}"]`)[0]; if (!inp) { ok(false, "数を入れられる"); continue; } const w0 = sum();
    inp.props.onChange({ target: { value: "3" } }); await T.run(0.3); press("[data-stockgo]"); await T.run(0.3); await T.run(3); let sf = 0; for (; sf < 3 && A.step() && A.step().k === "sfpick" && A.click(/^1枚目$/); sf++) await T.run(4); /* シールド・フォースのシールドは「出た時」より先に選ぶ（Q&A 42633・43748）。1回選べば、次からは同じ */ const fin = await T.run(40, () => !q("[data-bulkbar]").length);
    const w1 = sum(), up = Object.entries(w1).filter(([k]) => k.startsWith(aim + "/")).reduce((a, [, v]) => a + v, 0);
    ok(fin && sf <= 1 && A.names("battle").includes(aim) && (w0[`${h}/creature`] || 0) - (w1[`${h}/creature`] || 0) - (sf && A.step() ? 1 : 0) === 3 && (sf ? up === 0 : up >= 3) /* 出た時のないカードは、シールドを選び終われば何もたまらず、次の1つがすぐ始まる */, `《${n}》を《${aim}》に3回当てると、出た時が3つたまる`, [fin, sf, w0, w1, A.names("battle"), A.step()]);
  }
  ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
if (!only || only === "4") {
  const { T, A, S, q, id, sum, take, press, mark, end, declare } = await kit("lr4"), P = "撃髄医 スパイナー", M = "百発人形マグナム", B = "暴発秘宝ベンゾ", H = "月を閉じ込めたヒバナ", D = "天災 デドダム";
  A.set({ battle: [M, B, D], hand: 0, mana: 3, deck: 15, shield: [P], grave: [H] }); await T.run(1); S().setF(null);
  S().queue([S().effFor(id("battle", B), "creature")]); await T.run(1); S().fxDo([id("shield", P)]); await T.run(1); A.click(/^決定$|^宣言する（\d+枚）$/); await T.run(1); // シールド0でスパイナーをスーパー・S・トリガーで出す
  ok(sum()[`${P}/creature`] === 2 && sum()[`${M}/magnum`] === 1, "スパイナーが出て、マグナムの破壊がたまる", sum());
  S().setF({ ...A.fx(), wait: A.fx().wait.map((e) => (e.kind === "magnum" ? { ...e, cnt: 4 } : e)) }); await T.run(0.5); // ここまでの周でたまった分
  S().change("点検：ヒバナを場へ", (s) => { const h = s.z.grave.find((i) => s.cards[i].n === H); s.z.grave = s.z.grave.filter((i) => i !== h); s.z.battle.push(h); }); await T.run(1);
  const lap = async () => {
    for (const n of [D, B, P, H]) { await take(M, "magnum"); S().fxDo([id("battle", n)]); await T.run(1); }
    await take(H, "destroy"); S().fxDo([id("grave", P)]); await T.run(1);
    const w = A.fx().wait.find((e) => e.name === P && JSON.stringify(e.steps).includes('"from":"grave"')), o = w && q("[data-opt]").find((x) => x.getAttribute("data-opt") === String(w.key)); if (o) o.click(); await T.run(0.2); A.click(/^この効果を処理する/); await T.run(0.6);
    const x = A.step(); ok(x && x.from === "grave" && x.to === "battle", "シールドが増えた後でも、使った時に0枚だったスパイナーのS能力は使える", x); S().fxDo([B, H, D].map((n) => id("grave", n))); await T.run(1.2);
    await take(B, "creature"); if (A.step()) { S().fxDo([id("shield", P)]); await T.run(1); } A.click(/^決定$|^宣言する（\d+枚）$/); await T.run(1.2);
  };
  await lap(); await mark(); await lap(); await end(); const w0 = sum(); ok(await declare(100), "1周として認め、100回を宣言できる", A.bs().slice(-200)); const w1 = sum();
  ok(w1[`${D}/creature`] - w0[`${D}/creature`] === 99 && w1[`${P}/creature`] - w0[`${P}/creature`] === 99, "デドダムの出た時と、スパイナーの -3000 が99ずつたまる", [w0, w1]); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
console.log(ng ? `NG ${ng}` : "すべて OK");
process.exit(ng ? 1 : 0);
