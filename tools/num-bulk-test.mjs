// 12-25 数字のまとめ宣言（0〜999と∞）と、ループでためた効果の破棄：node tools/num-bulk-test.mjs [番号]（ブラウザなし。tools/pvp/two.mjs）
import fs from "fs";
import { two } from "./pvp/two.mjs";
import { parseFace, matchFilter, restrictRules, restrictHits } from "../src/effects.js";
import { NUM_ALL, numNorm, numSize, numHas, numAdd, numDrop, numSteps, numOnly, costNum } from "../src/numSet.js";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + (typeof x === "string" ? x : JSON.stringify(x))}`); };
const only = process.argv[2], C = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8")), T0 = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8")), card = (n) => C.find((c) => c.n === n);
if (!only || only === "1") {
  ok(numNorm("3・0〜2・∞・7") === "0〜3・7・∞" && numSize(NUM_ALL) === 1001 && numHas(NUM_ALL, Infinity) && !numHas("0〜999", Infinity) && !numHas("∞", 0) && !numHas(NUM_ALL, 1000) && numHas(5, 5) && !numNorm("-1") && numDrop(numAdd("1〜3", "9"), "9") === "1〜3", "数字の集まり");
  const R = (v) => restrictRules(`次の自分のターンのはじめまで、相手は宣言した数字（${v}）と同じコストの呪文を唱えられず、同じコストの相手のクリーチャーは攻撃もブロックもできない`), hit = (v, k, kind) => R(v).some((r) => restrictHits(r, { k, t: kind === "spell" ? "呪文" : "クリーチャー", c: [] }, kind));
  ok(["0", "5", "999", "∞"].every((k) => hit(NUM_ALL, k, "spell") && hit(NUM_ALL, k, "attack")) && hit("0〜3・7", "7", "spell") && !hit("0〜3・7", "5", "spell"), "制限が、選んだ数字すべてに効く");
  ok(hit("∞", "∞", "spell") && !hit("∞", "0", "spell") && !hit("∞", "9", "attack") && !hit("0", "∞", "spell") && !hit("0〜999", "∞", "spell"), "∞はコスト∞のカードにだけ効き、0〜999は∞に効かない", R("∞"));
  ok(matchFilter({ nums: "0〜4・∞" }, { n: "a", k: "∞", t: "クリーチャー" }, "battle") && !matchFilter({ nums: "0〜4・∞" }, { n: "a", k: "5", t: "クリーチャー" }, "battle") && costNum("∞卍") === Infinity, "その場で起きる効果（手札に戻す・破壊する）の相手も同じ集まりで見る");
  // 全カードの「数字を1つ選ぶ・言う」：どこまでまとめられるか
  const walk = (o, f) => { if (!o || typeof o !== "object") return; if (Array.isArray(o) && o.some((x) => x && x.k === "declare")) f(o); for (const k in o) walk(o[k], f); }, all = [], lap = [];
  for (const [n, v] of Object.entries(T0)) { let a = 0, b = 0; for (const e of [].concat(v)) for (const k of ["spell", "creature", "attack"]) { let p; try { p = parseFace(e || "", k); } catch { continue; } walk(p, (l) => (numOnly(l) ? (a = 1) : numSteps(l.slice(l.findIndex((x) => x.k === "declare") + 1)).length && (b = 1))); } if (a) all.push(n); else if (b) lap.push(n); }
  ok(["奇天烈 シャッフ", "機術士ディール／「本日のラッキーナンバー！」", "チーター", "神ナル機カイ「亜堕無」", "数ー字ーQ", "武将利と威嚇命の決断", "イニシャッフチブ"].every((n) => all.includes(n)) && lap.includes("♪立ち上がる 悪魔に天使 堕ちるかな"), "数字を選ぶカードを、同じ形で読む", [all, lap]); console.log("  たまった分も", all.join("・"), "／1周の中で", lap.join("・"));
}
const kit = async (tag, mine, foe) => {
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
  const T = await two(tag); if (!(await T.start())) return ok(false, "対戦が始まる"), null;
  const { A, B } = T, q = (s) => A.w.document.querySelectorAll(s), press = (s) => { const e = q(s)[0]; if (e) e.click(); return !!e; }, id = (z, n, X = A) => X.z()[z].find((i) => X.st().cards[i].n === n);
  B.set(foe); A.set(mine); await T.run(3);
  const sp = (n) => !!B.S().blockedBy(card(n), "spell"), cr = (n) => !!B.S().blockedBy(card(n), "creature"), at = (n) => { const i = id("battle", n, B); return !!B.S().blockedBy(B.st().cards[i].c, "attack", i); };
  const n = (nm) => (A.fx() ? A.fx().wait : []).filter((e) => e.name === nm).reduce((t, e) => t + (e.cnt || 1), 0), nl = (nm) => (A.fx() ? A.fx().wait : []).filter((e) => e.name === nm && e.lp).reduce((t, e) => t + (e.cnt || 1), 0);
  const inp = (s, v) => q(s)[0].props.onChange({ target: { value: String(v) } });
  return { T, A, B, S: () => A.S(), q, press, id, sp, cr, at, n, nl, inp, logA: () => A.S().hist.entries.map((e) => e.label), logB: () => B.S().hist.entries.map((e) => e.label) };
};
const INF = "極限の精霊インフィニティ・シリウス", DD = "天災 デドダム", FA = "フォース・アゲイン", Q = "奇天烈 シャッフ", foe = { battle: [DD, INF], hand: 1, mana: 5, deck: 12, shield: 3 };
// ── 2. 奇天烈 シャッフ：ループでためた分があれば、まとめて宣言できる ──
if (!only || only === "2") {
  const K = await kit("nb2", { battle: [Q], hand: 0, mana: 3, deck: 15, shield: 2 }, foe), { T, A, S, q, press, id, sp, at, n, nl } = K, ef = () => S().effFor(id("battle", Q), "creature");
  S().queue([ef()]); await T.run(1); ok(q("[data-npk=\"∞\"]").length === 1 && !q("[data-numask]").length, "ループでない1回：数字は1つだけ（まとめての宣言は出ない）。∞は選べる");
  press("[data-npk=\"∞\"]"); await T.run(0.3); press("[data-npk=ok]"); await T.run(4); ok(at(INF) && !at(DD) && sp("夢幻の無") && !sp(FA), "∞を1つ選ぶと、コスト∞のカードにだけ効く", [at(INF), at(DD), sp("夢幻の無"), sp(FA)]);
  S().queue([ef(), ef(), ef()]); await T.run(1); if (!A.step()) { A.click(/^この効果を処理する/); await T.run(0.6); } ok(q("[data-npk=\"∞\"]").length === 1 && !q("[data-numask]").length, "ふつうに3つ誘発しただけでも出ない"); S().setF(null); await T.run(0.5);
  const atk = S().abilParts(id("battle", Q)).find((p) => JSON.stringify(p).includes('"declare"')); console.log("  攻撃する時の能力", !!atk);
  S().queue([ef(), { ...ef(), cnt: 1200, lp: true }]); await T.run(1); A.click(/^この効果を処理する/); await T.run(0.6); ok(press("[data-numask]"), "ループでためた分があれば「数字をまとめて宣言する」が出る"); await T.run(0.3);
  press('[data-numset="all"]'); await T.run(0.2); press("[data-numgo]"); await T.run(4); ok(at(INF) && at(DD) && sp("夢幻の無") && sp(FA), "0〜999と∞の全部に効く"); ok(n(Q) === 200, "使った1001回分だけ減る", String(n(Q)));
  ok(K.logB().some((l) => /数字「0〜999・∞」を宣言しました/.test(l)) && K.logA().some((l) => /【数字】0〜999・∞$/.test(l)), "お互いのログに1行で出る", K.logB().slice(-3)); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 3. 機術士ディール：同じコストの相手をまとめて手札へ／「本日のラッキーナンバー！」：召喚と呪文 ──
if (!only || only === "3") {
  const DL = "機術士ディール／「本日のラッキーナンバー！」", K = await kit("nb3", { battle: [DL], hand: 0, mana: 3, deck: 15, shield: 2 }, { ...foe, battle: [DD, INF, Q] }), { T, A, B, S, press, id, sp, cr, n, inp } = K;
  S().queue([{ ...S().effFor(id("battle", DL), "creature"), cnt: 12, lp: true }]); await T.run(1); A.click(/^この効果を処理する/); await T.run(0.6); press("[data-numask]"); await T.run(0.3);
  inp("[data-numa]", 0); inp("[data-numb]", 5); await T.run(0.2); press("[data-numadd]"); await T.run(0.2); press('[data-numset="inf"]'); await T.run(0.2); press("[data-numgo]"); await T.run(6);
  for (let i = 0; i < 6 && B.fx(); i++) { if (B.step()) B.S().fxDo(); else B.click(/^OK$/); await T.run(1); }
  ok(B.z().battle.length === 0 && B.z().hand.length === 4, "《機術士ディール》：0〜5と∞を選ぶと、当てはまる相手のクリーチャーが全部まとめて手札に戻る", [B.names("battle"), B.names("hand")]); ok(n(DL) === 5, "使った7回分だけ減る", String(n(DL)));
  S().setF(null); await T.run(0.5); S().queue([{ ...S().effFor(id("battle", DL), "spell"), lp: true }, { ...S().effFor(id("battle", DL), "spell"), cnt: 1100, lp: true }]); await T.run(1); if (!A.step()) { A.click(/^この効果を処理する/); await T.run(0.6); }
  press("[data-numask]"); await T.run(0.3); press('[data-numset="all"]'); await T.run(0.2); press("[data-numgo]"); await T.run(4); ok(cr(DD) && cr(INF) && sp(FA) && sp("夢幻の無"), "「本日のラッキーナンバー！」：全部のコストの召喚と呪文が止まる", [cr(DD), cr(INF), sp(FA), sp("夢幻の無")]); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 4. ループでためた効果の残りを破棄する ──
if (!only || only === "4") {
  const K = await kit("nb4", { battle: [DD], hand: 0, mana: 3, deck: 15, shield: 2 }, foe), { T, A, S, q, press, id, n, nl, inp } = K, ef = () => S().effFor(id("battle", DD), "creature");
  S().queue([ef(), ef()]); await T.run(1); S().setF({ ...A.fx(), steps: [], wait: [...A.fx().wait] }); await T.run(0.5); ok(!q("[data-lpdrop]").length, "ふつうに誘発した分だけなら、破棄は出ない（強制のまま）", A.bs().slice(0, 200)); S().setF(null); await T.run(0.3);
  S().queue([ef(), ef(), { ...ef(), cnt: 40, lp: true }]); await T.run(1); ok(n(DD) === 42 && press("[data-lpdrop]"), "ループでためた分があれば「残りを破棄」が出る", A.bs().slice(0, 300)); await T.run(0.3);
  inp("[data-dropn]", 15); await T.run(0.2); press("[data-dropgo]"); await T.run(1); ok(nl(DD) === 25 && n(DD) === 27, "数を決めて捨てられる（15）", [nl(DD), n(DD)]);
  press("[data-lpdrop]"); await T.run(0.3); inp("[data-dropn]", 999); await T.run(0.2); press("[data-dropgo]"); await T.run(3); ok(nl(DD) === 0 && n(DD) + (A.step() ? 1 : 0) === 2, "全部捨てても、ふつうに誘発した2つは残る", [nl(DD), n(DD)]);
  ok(K.logB().filter((l) => /ループでためた《天災 デドダム》の効果の残りを(15|25)つ破棄しました/.test(l)).length === 2, "相手のログに、何をいくつ破棄したかが出る", K.logB().slice(-4));
  S().setF(null); await T.run(0.5); S().queue([ef(), { ...ef(), cnt: 9, lp: true }]); await T.run(1); press("[data-lpdrop]"); await T.run(0.3); press("[data-dropall]"); await T.run(0.6); const a = nl(DD); ok(press('[aria-label="戻す"]'), "戻すボタンを押せる", A.bs().slice(-300)); await T.run(1); ok(a === 0 && nl(DD) === 9, "戻すボタンで、破棄した分が戻る", [a, nl(DD), A.S().hist.entries.length]); await T.run(3); ok(K.logB().some((l) => /破棄を取り消しました/.test(l)), "相手のログにも、取り消したことが出る", K.logB().slice(-3));
  ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 5. ユーザーの創世竜ループ（12-25）：《ドギラゴン逆》で負けない・山札0枚。スコーピオン＋アトランティスでマナを起こし、パーリ騎士で墓地の呪文を山札→マナ→手札と戻して、同じ呪文をまた唱える ──
if (!only || only === "5") {
  const Z = "創世竜 Drache der'Zen", SC = "轟廻！グランドスラム・スコーピオン", AT = "アトランティスの海幻", PA = "パーリ騎士の心絵", SP = "♪立ち上がる 悪魔に天使 堕ちるかな", RV = "烈しき切札 ドギラゴン逆";
  const K = await kit("nb5", { battle: [Z, Z, RV], hand: [SC, AT, PA, SP], mana: Array(7).fill(Z), deck: 1, shield: 1 }, foe), { T, A, B, S, q, press, id, sp } = K, N = (i) => A.st().cards[i].n, tapOf = (i) => A.st().cards[i].tap;
  S().queue([S().effFor(id("battle", RV), "creature")]); await T.run(2); S().change("点検：山札0枚・マナ1枚タップ", (s) => { s.z.deck = []; const m = s.z.mana[0]; s.cards[m] = { ...s.cards[m], tap: true }; }); await T.run(2); A.click(/^する$/); await T.run(1);
  const tap = async (n) => { S().change(`マナを${n}枚タップ`, (s) => { let k = n; s.z.mana.forEach((m) => { if (k && !s.cards[m].tap) (s.cards[m] = { ...s.cards[m], tap: true }), k--; }); if (k) ok(false, "マナが足りる"); }); await T.run(0.2); };
  let host;
  const settle = async () => { for (let i = 0; i < 30 && A.fx(); i++) {
    const f = A.fx(), x = A.step(), nm = f.name;
    if (x) {
      if (x.k === "plsel") A.click(/^自分$/);
      else if (x.k === "declare") { S().setF({ ...f, num: "1" }); await T.run(0.2); A.click(/^宣言$/); }
      else if (x.k === "tuck") { if (!A.z().battle.includes(x.that)) A.click(/^置かない$/); else press(`[data-tuckhost="${host}"]`); }
      else if (x.k === "oppwait") await T.run(3);
      else if (x.k === "pick" && nm === PA) S().fxDo([id("mana", SP)]);
      else if (x.k === "pick" && nm === SC) S().fxDo(A.z().mana.slice().sort((a, b) => (tapOf(b) ? 1 : 0) - (tapOf(a) ? 1 : 0)).slice(0, 4));
      else if (x.k === "pick" && nm === AT) S().fxDo(x.to === "grave" || x.from === "grave" ? [] : [host]);
      else return ok(false, "読めない手順", x);
      await T.run(0.8); continue;
    }
    if (!f.wait.length) return;
    const e = f.wait.find((w) => w.name !== Z) || f.wait[0], drop = e.name === Z && ![SC, AT, PA].some((n) => id("battle", n)), o = q("[data-opt]").find((y) => y.getAttribute("data-opt") === String(e.key));
    if (o) o.click(); await T.run(0.2); A.click(drop ? /^破棄$/ : /^この効果を処理する/); await T.run(0.8);
  } };
  const cast = async (n, c) => { await tap(c); host = A.z().battle.find((i) => N(i) === Z); S().useCard(id("hand", n), n === SP ? "grave" : "battle", n === SP ? "spell" : "creature"); await T.run(1.2); await settle(); };
  press('[aria-label="メニュー"]'); await T.run(0.4); ok(press('[data-menu="loopstart"]'), "効果を処理していない時も、メニューから「ループ開始」を押せる"); await T.run(0.4);
  await cast(SP, 4); await cast(PA, 1); for (let i = 0; i < 3; i++) { await cast(SC, 1); await cast(AT, 1); }
  ok(A.names("hand").length === 4 && A.names("hand").includes(SP) && A.z().mana.filter((m) => !tapOf(m)).length === 6 && !A.z().deck.length && !A.z().grave.length, "1周で、呪文が手札に戻り、マナも元に戻る", [A.names("hand"), A.names("mana")]);
  A.click(/^1周終わり$/); await T.run(0.6); ok(!/始めと盤面が少し違います/.test(A.txt()), "1周として証明できる（盤面のちがいなし）"); ok(press("[data-numall]"), "「0〜999と∞を全部」が出る", A.bs().slice(-200)); await T.run(4);
  ok(A.S().hist.entries.some((e) => e.label === `宣言：数字「0〜999・∞」（《${SP}》をループで1001回）`), "1回押すだけで1001回分を宣言できる"); ok(sp(FA) && sp("夢幻の無"), "相手は、どのコストの呪文も唱えられない");
  ok(B.z().battle.every((i) => (B.st().tmp || []).some((x) => x.id === i && /コスト0〜999・∞のエレメントの能力を無視する/.test(x.text))), "バトルゾーンの相手のエレメントの能力は、全部無視される", B.st().tmp); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 5. ためた「墓地から呪文を唱える」（《サイクルペディア》）で、数字を選ぶ呪文を何回も唱える（12-28）──
if (!only || only === "5") {
  ok(numDrop("0〜5・∞", "3") === "0〜2・4〜5・∞" && numDrop("0〜5", "0") === "1〜5", "続いた数の途中の1つだけ外せる", numDrop("0〜5・∞", "3"));
  const CY = "龍素記号wD サイクルペディア", DL = "機術士ディール／「本日のラッキーナンバー！」";
  for (const on of [false, true]) {
    const K = await kit(on ? "nb5b" : "nb5a", { battle: [CY], hand: 0, mana: 3, deck: 15, shield: 2, grave: on ? [DL, DL, DL] : [DL] }, foe), { T, A, S, q, press, id, sp, cr, n } = K, cy = id("battle", CY), e = S().effFor(cy, "creature");
    if (!on) S().change("点検：場を離れた", (s) => { s.z.battle = s.z.battle.filter((b) => b !== cy); s.z.grave.push(cy); });
    S().queue([{ ...e }, { ...e, cnt: 30, lp: true }]); await T.run(1); if (!A.step()) { A.click(/^この効果を処理する/); await T.run(1); }
    S().fxDo([id("grave", DL)]); await T.run(1.5);
    const b = q("[data-numask]")[0]; ok(b && b.textContent.includes(on ? "あと3回分" : "あと31回分"), on ? "場にいる時は、唱えた呪文が山札の下へ行くので、墓地にある3枚まで" : "場を離れた後は、同じ1枚を何回でも唱えられるので、ためた分だけ", b && b.textContent);
    b.click(); await T.run(0.3); for (const k of [3, 5, 6]) press(`[data-numkey="${k}"]`), await T.run(0.1); press('[data-numkey="6"]'); await T.run(0.1);
    if (on) { press('[data-numkey="7"]'); await T.run(0.2); press('[data-numkey="8"]'); await T.run(0.2); }
    ok(/あと\d+回/.test(q("[data-numplan]")[0].textContent) || on, "あと何回かが出る", q("[data-numplan]")[0].textContent.slice(-40));
    if (on) { ok(q("[data-numgo]")[0].disabled, "★使える回数より多くは選べない"); press('[data-numkey="8"]'); await T.run(0.2); }
    press("[data-numgo]"); await T.run(4);
    ok(cr(DD) && !sp(FA) && n(CY) + (A.step() && A.step().to === "cast" ? 1 : 0) === (on ? 28 : 29), "選んだ数字が全部効き、使った分だけへる", [cr(DD), sp(FA), n(CY)]);
    ok(A.z().grave.filter((i) => A.st().cards[i].n === DL).length === (on ? 0 : 1), on ? "使った3枚は山札の下へ" : "唱えた呪文は墓地に残る", A.names("grave"));
    ok(K.logB().some((l) => /ラッキーナンバー.*回唱え、数字「3・5/.test(l)), "相手の記録に、何回唱えて何を宣言したかが出る", K.logB().slice(-3));
    const nA = q("[data-numson]")[0], nB = K.B.w.document.querySelector("[data-numson]"); ok(nA && /^宣言 3・5/.test(nA.textContent) && nB && /^相手の宣言 3・5/.test(nB.textContent), "効いている数字が、両方の画面に小さく出る", [nA && nA.textContent, nB && nB.textContent]); ok(!T.P.errs.length, "エラーなし", T.P.errs.map(String));
  }
}
console.log(ng ? `NG ${ng}` : "すべて OK");
process.exit(ng ? 1 : 0);
