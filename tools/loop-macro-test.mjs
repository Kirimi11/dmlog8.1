// 12-25 1周の手順を本物の処理で進める（証明ずみをすぐ行う・保存したループを自動で1周・途中まで・マクロ・1周ずつのハンデス）：node tools/loop-macro-test.mjs [番号]
import fs from "fs";
import { two } from "./pvp/two.mjs";
import { missParts, lapParts, tapDiff, tapFree, hinder, stopList, actKind } from "../src/loopMacro.js";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + (typeof x === "string" ? x : JSON.stringify(x))}`); };
const only = process.argv[2];
const M = "愛銀河マーキュリー・スターフォージ", F = "昇カオスマントラ", MI = "黄昏ミミ＆トワイライトMk.3 -挑戦のヒロイン-", CY = "A・ザラシー", NO = "予言者クルト", BK = "斬隠蒼頭龍バイケン", DD = "天災 デドダム";
const kit = async (tag, saved, o) => {
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear(); // 前の場面の部屋を残さない
  const T = await two(tag, o); if (saved) T.P.S.a.w.localStorage.setItem("dmlog_loops", saved);
  if (o && o.solo) { await T.solo1(); T.B = { S: () => T.A.S(), z: T.A.z, st: T.A.st, fx: () => null, set() {} }; T.A.S().change("点検", (s) => void (s.turn = 5)); } else if (!(await T.start())) return ok(false, "対戦が始まる"), null;
  const { A, B } = T, S = () => A.S(), q = (s) => A.w.document.querySelectorAll(s), nm = (i) => A.st().cards[i].n, id = (z, n) => A.z()[z].find((i) => nm(i) === n);
  const hum = (f) => { A.w.event = { type: "click" }; try { return f(); } finally { A.w.event = undefined; } };
  const press = (s) => { const e = q(s)[0]; if (e) e.click(); return !!e; }, bar = () => (q("[data-macbar]")[0] || {}).textContent || "";
  const pick = async (f, drop) => { const w = A.fx() && A.fx().wait.find(f); if (!w) return ok(false, "待機に選びたい効果がある", A.fx() && A.fx().wait.map((e) => e.name + e.kind)); const o = q("[data-opt]").find((y) => y.getAttribute("data-opt") === String(w.key)); if (o) o.click(); await T.run(0.3); A.click(drop ? /^破棄$/ : /^この効果を処理する|^OK$/); await T.run(1); };
  const put = async (n) => { hum(() => S().fxDo([id("hand", n)])); await T.run(1); }, evo = async (ids) => { hum(() => S().evoPick(ids)); await T.run(1.5); };
  // 《マーキュリー》の下に un を重ねた盤面
  const board = async (un, hand, deck, more = {}) => { A.set({ battle: [M, ...un], hand, mana: 4, deck, shield: 3, ...more }); await T.run(2); S().change("点検：下に置く", (s) => { const m = s.z.battle[0], u = s.z.battle.slice(1, 1 + un.length); s.z.battle = [m, ...s.z.battle.slice(1 + un.length)]; s.cards[m] = { ...s.cards[m], under: u }; }); await T.run(1); };
  const begin = async () => { press('[aria-label="メニュー"]'); await T.run(0.4); press('[data-menu="loopstart"]'); await T.run(0.4); };
  const isT = (e) => e.kind === "attack" && e.steps.length === 1 && e.steps[0].from === "hand", enter = (e) => e.kind === "entero";
  const mek = async (n) => { for (let k = 0; k < 14 && A.fx() && A.step(); k++) { const x = A.step(); if (x.k === "pick" && x.from === "look") { const i = n && A.z().look.find((y) => nm(y) === n); if (i) hum(() => S().fxDo([i])); else (q('[data-pk="skip"]')[0] || A.btn(/^選ばない$/)).click(); } else if (x.k === "rest") A.click(/今の並びで下に戻す/); else break; await T.run(1.2); } };
  return { T, A, B, S, q, nm, id, hum, press, bar, pick, put, evo, board, begin, isT, enter, mek, bz: () => A.z().battle.map((i) => `${nm(i)}+${(A.st().cards[i].under || []).length}${A.st().cards[i].tap ? "T" : ""}`).sort().join(), log: () => A.S().hist.entries.map((e) => e.label), logB: () => B.S().hist.entries.map((e) => e.label) };
};
// ユーザーのマーキュリーのループの1周（下に《昇カオスマントラ》3枚・手札に《黄昏ミミ》2枚）
const lapM = async (K, first) => {
  const { S, T, A, id, hum, pick, put, evo, isT, enter, mek, nm } = K;
  hum(() => S().attack(id("battle", M), "player")); await T.run(2); if (first) await first();
  await pick(isT); await put(MI); await evo([id("battle", M)]);
  await pick(isT); await put(MI); if (S().evoNow) await evo([]);
  await pick(enter); hum(() => S().fxDo([A.z().battle.find((i) => nm(i) === MI && A.st().cards[i].under.length)])); await T.run(1.5);
  await pick(isT); await put(M); await evo(A.z().hand.filter((i) => nm(i) === F));
  await pick(enter); hum(() => S().fxDo([id("battle", MI)])); await T.run(1.5);
  if (A.fx() && A.fx().wait.some((e) => e.steps.length === 3)) ok(false, "離れた《マーキュリー》のメテオバーンは、待機に残らない（12-25 ユーザーの報告）");
  for (let k = 0; k < 3 && A.fx(); k++) { if (!A.step()) await pick(() => true); await mek(null); }
};
// 相手（B）の画面：《バイケン》は「かわりに出す」を選び、手札に戻す相手は to（なければ選ばない）
const bWait = (K, to = DD) => {
  const { T, B } = K;
  const bq = (s) => B.w.document.querySelectorAll(s), seen = [];
  const bSettle = async (yes) => { for (let i = 0; i < 10 && B.fx(); i++) { const x = B.step(); if (!x) B.click(/^この効果を処理する|^OK$/); else if (x.k === "modes") { const o = bq("[data-opt]"); (yes ? o[0] : o[o.length - 1]).click(); await T.run(0.3); B.click(/^決定|^この効果|^選ぶ$/); } else if (x.k === "pick") { seen.push([x.from, x.may, !!(bq('[data-pk="skip"]')[0] || B.btn(/^選ばない$/))]); const o = B.z().battle.find((y) => B.st().cards[y].n === to); if (x.from === "battle" && !o && x.may) (bq('[data-pk="skip"]')[0] || B.btn(/^選ばない$/)).click(); else B.S().fxDo(x.from === "battle" && o ? [o] : []); } else B.click(/^する$|^OK$|^出す/); await T.run(0.8); } };
  return bSettle;
};
const nextMine = async (K) => { const { T, A, B } = K; const t = A.st().turn; A.click(/^ターン終了/); await T.run(6); for (let i = 0; i < 40 && !(A.S().vsTurn === "me" && A.st().turn > t); i++) { if (B.S().vsTurn === "me") B.click(/^ターン終了/); await T.run(2); } await T.run(4); return A.st().turn > t; };
const foe = { battle: [DD], hand: 2, mana: 3, deck: 15, shield: 5 };
let savedStr = "";
if (!only || only === "1") {
  const un = (battle, cards) => ({ z: { hand: [], battle, mana: [], grave: [], hyper: [], shield: [], deck: [], look: [], gr: [] }, cards });
  const c = (n, tap, under = []) => ({ n, tap, under, up: true });
  const a = un(["x", "y"], { x: c("甲", false), y: c("乙", false) }), b = un(["x", "y"], { x: c("甲", false), y: c("乙", true) }), op = (n, o = {}) => ({ k: "atk", ref: { id: "x", n, z: "battle" }, ...o });
  ok(tapDiff(a, b, [op("甲")]).free.length === 1 && !tapDiff(a, b, [op("甲")]).need.length, "手順に使わないカードの向きだけがちがう1周は、同じとみなす");
  ok(tapDiff(a, b, [op("乙")]).need.length === 1 && tapDiff(a, b, [op("乙")]).left === 0, "攻撃などで使うカードなら、今までどおり止める（あと0周）");
  ok(tapDiff(a, b, [{ k: "do", tapf: true, refs: [] }]).need.length === 1, "「タップしている〜」を読む効果があれば、関係するとみなす");
  const s = un(["p", "q", "r"], { p: c("乙", false), q: c("乙", false), r: c("乙", true) }); tapFree(s, [{ k: "乙|0", n: "乙", d: 1 }], 5); ok(s.z.battle.every((i) => s.cards[i].tap), "省いた周の分だけ、関係ないカードの向きも実際と同じになる");
  ok(actKind({ t: "act", who: "rand", zone: "hand", to: "grave", text: "相手の手札を1枚見ないで選び、捨てさせる" }) === "hand" && actKind({ t: "act", who: "all", zone: "battle", to: "tap", text: "" }) === "", "相手の手札を捨てさせる効果を見分ける");
  ok(hinder([DD], [DD, "X"], (n) => (n === "X" ? "相手は呪文を唱えることができない。" : "")).join() === "X" && !hinder([DD, "X"], [DD, "X"], () => "相手は呪文を唱えることができない。").length, "証明した時にいなかった、じゃまをするカードだけを見つける");
}
// ── 2. マーキュリーのループ：証明 → 1周ずつ・続けて回す・やめる → 次の自分のターンにすぐ → 欠けていれば出ない ──
if (!only || only === "2") {
  const K = await kit("mc2"), { T, A, B, S, q, id, press, bar, board, begin } = K;
  B.set(foe); await board([F, F, F], [MI, MI], 15);
  await begin(); const z0 = K.bz(); await lapM(K); ok(K.bz() === z0 && A.names("hand").length === 2 && !A.st().atk, "攻撃から始まる1周で、攻撃前の盤面に戻る", [K.bz(), A.names("hand")]);
  A.click(/^1周終わり$/); await T.run(1); ok(!/少し違います/.test(A.txt()) && q("[data-maccont]").length === 1 && !q("[data-macsave]").length, "証明できる1周：「1周ずつ回す」「続けて回す」が出る", A.bs().slice(-200));
  const n0 = K.log().filter((l) => /相手プレイヤーを攻撃/.test(l)).length; press("[data-maccont]"); await T.run(40, () => /3周目/.test(bar())); ok(/3周目/.test(bar()), "続けて回すと、本物の処理で1周ずつ進む", bar()); ok(K.log().filter((l) => /相手プレイヤーを攻撃/.test(l)).length >= n0 + 2, "1手ずつログに出る");
  await T.run(1.5); press('[data-mac="stop"]'); await T.run(1); const atk = !!A.st().atk, w = A.fx() ? A.fx().wait.length : 0; ok(!bar() && atk && w > 0, "途中でやめると、その時の盤面と待機のまま、ふつうの操作に戻る", [bar(), atk, w]);
  // 元の盤面に戻して、次の自分のターンへ
  S().setF(null); S().clearUI(); S().evoNow && S().clearUI(); await T.run(0.3); await board([F, F, F], [MI, MI], 15); S().change("点検：攻撃を消す", (s) => void (s.atk = null)); await T.run(2);
  ok(await nextMine(K), "相手のターンをはさんで、次の自分のターン"); if (A.z().hand.length > 2) await T.run(1);
  ok(q("[data-loopbtn]").length === 1 && !q("[data-loopstart]").length, "盤面がそろっているので「ループ」ボタンだけが出る（窓は勝手に出ない）", [K.bz(), A.names("hand"), A.bs().slice(0, 200)]);
  press("[data-loopbtn]"); await T.run(0.6); ok(q("[data-loopask]").length === 1 && q("[data-macgo]").length === 1, "押すと、1周見せずに回数・1周ずつ・途中までを選ぶ画面になる", A.bs().slice(-250));
  press("[data-part]"); await T.run(0.4); const st = q("[data-partstep]"); ok(st.length > 8, "1周の手順が並ぶ", st.map((x) => x.textContent)); const go = st.find((x) => /《黄昏ミミ＆トワイライトMk.3 -挑戦のヒロイン-》を選ぶ/.test(x.textContent)); go.click(); await T.run(0.2); press("[data-partgo]"); await T.run(1.5); await T.run(20, () => !bar()); await T.run(1);
  ok(K.bz() === `${MI}+4T` && !bar() && A.st().atk, "0周と、選んだ手順（《黄昏ミミ》を重ねる所）まで本物の処理で進んで止まる", [K.bz(), bar(), K.log().slice(-3)]);
  ok(K.logB().some((l) => /を0周と、.*所まで進めた/.test(l)), "相手のログにも、どこまで進めたかが出る", K.logB().slice(-3));
  S().setF(null); S().clearUI(); S().evoNow && S().clearUI(); await T.run(0.3); await board([F, F, F], [MI], 15); S().change("点検：攻撃を消す", (s) => void (s.atk = null)); await T.run(2);
  ok(!q("[data-loopbtn]").length, "手札の《黄昏ミミ》が1枚足りない時は出ない"); await board([F, F, F], [MI, MI, NO], 15, { battle: [M, F, F, F, DD] }); await T.run(1); ok(q("[data-loopbtn]").length === 1, "関係ないカードがふえても使える");
  savedStr = A.w.localStorage.getItem("dmlog_loops") || ""; ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 3. 保存したループ：次の対戦で、始めの盤面がそろったら自動で1周 → 証明 ──
if (!only || only === "3") {
  const K0 = await kit("mc3a"); K0.B.set(foe); await K0.board([F, F, F], [MI, MI], 15); await K0.begin(); await lapM(K0); K0.A.click(/^1周終わり$/); await K0.T.run(1); K0.A.click(/^ループとして3回$/); await K0.T.run(2);
  const sv = K0.A.w.localStorage.getItem("dmlog_loops"); ok(sv && JSON.parse(sv)[0] && JSON.parse(sv)[0].ops, "宣言すると、1周の手順ごと保存される", String(sv).slice(0, 100));
  // 12-25 の公開の版で保存したループ：離れた《マーキュリー》のメテオバーンを「破棄」した手順が入っている。今は自動で消えるので、飛ばして進む
  const sv0 = JSON.parse(sv), op0 = sv0[0].ops, le = op0.map((o) => o.k).lastIndexOf("evo"); ok(op0[le + 1].k === "res" && op0[le + 2].k === "do", "前の版の手順を作る場所", op0.slice(le).map((o) => o.k)); op0.splice(le + 3, 0, { k: "disc", all: false, key: "x", fk: `${M}|attack` });
  globalThis.__dmlogRooms.clear(); const K = await kit("mc3b", JSON.stringify(sv0)), { T, A, B, q, press, bar, board } = K; B.set(foe); await board([F, F, F], [MI, MI], 15);
  ok(q("[data-loopbtn]").length === 1 && !q("[data-loopstart]").length, "新しい対戦で始めの盤面がそろうと「ループ」ボタンが出る（勝手には動かない）", A.bs().slice(0, 200)); press("[data-loopbtn]"); await T.run(0.5);
  ok(/1周を自動で進める/.test(A.bs()), "「1周を自動で進める」が選べる", A.bs().slice(-120)); press("[data-loopgo]"); await T.run(2); ok(/1周目を進めています/.test(bar()), "省略せず、1手ずつ進む", bar());
  await T.run(30, () => /1周して、始めの盤面に戻りました/.test(A.txt())); ok(/1周して、始めの盤面に戻りました/.test(A.txt()) && q("[data-maccont]").length === 1, "元に戻ったら証明ずみになり、回数などを選ぶ画面になる", [bar(), A.bs().slice(-200)]);
  ok(K.logB().length > 0 && B.S().oppSnap.battle.length === 1, "相手の画面も同じ盤面"); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 4. マクロ：メクレイドで出たカードしだいで続く1周（当たり・はずれ） ──
if (!only || only === "4") {
  const K = await kit("mc4"), { T, A, B, S, q, id, nm, hum, press, bar, pick, put, evo, board, begin, isT, enter, mek } = K;
  const dk = [CY, NO, NO, CY, NO, NO, NO, NO, NO, NO, NO, NO];
  B.set(foe); await board([F, F, NO], [MI], dk); await begin(); hum(() => S().attack(id("battle", M), "player")); await T.run(2);
  await pick(isT); await put(MI); await evo([id("battle", M)]); await pick((e) => e.name === MI && e.kind === "creature"); await mek(CY); await T.run(1);
  await pick(enter); hum(() => S().fxDo([id("battle", MI)])); await T.run(1.5); if (A.step() && A.step().k === "rest") await mek(null);
  await pick(isT); await put(M); await evo(A.z().hand.filter((i) => [F, NO].includes(nm(i)))); if (A.step()) (q('[data-pk="skip"]')[0] || A.btn(/^選ばない$|使わない/)).click(); await T.run(1.5);
  ok(!A.fx(), "1周の終わりに、残った効果がない", A.step()); ok(K.bz() === `${CY}+0,${M}+3` && A.names("hand").join() === MI, "《黄昏ミミ》のメクレイドでサイバーが出ると、攻撃前と同じ形（＋出たサイバー）に戻る", [K.bz(), A.names("hand"), A.fx() && A.fx().wait.map((e) => e.name)]);
  A.click(/^1周終わり$/); await T.run(1); ok(q("[data-macsave]").length === 1 && !A.btn(/^ループとして/) && !q("[data-stockask]").length, "証明できない1周：「マクロとして保存」だけが出て、回数の宣言は出ない", A.bs().slice(-200));
  press("[data-macsave]"); await T.run(0.8); ok(/もう1周/.test(bar()) && /山札 残り9枚|山札 残り1\d枚/.test(bar()), "保存すると「もう1周」と山札の残りが出る", bar());
  const top = () => A.z().deck.slice(0, 3).map(nm); console.log("  次の3枚", top());
  press('[data-mac="more"]'); await T.run(25, () => /自分で選んで/.test(bar())); ok(/自分で選んで/.test(bar()) && A.step() && A.step().from === "look", "1回押すと、メクレイドで出すカードを選ぶ画面まで自動で進んで必ず止まる", [bar(), A.step()]);
  const y = A.z().look.find((i) => nm(i) === CY); ok(!!y, "当たり（サイバー）がある"); hum(() => S().fxDo([y])); await T.run(30, () => /2周しました|1周しました|もう1周/.test(bar())); ok(/もう1周/.test(bar()) && K.bz() === `${CY}+0,${CY}+0,${M}+3`, "当たりを選ぶと、元の盤面に戻るまで自動で進み、「もう1周」で止まる", [bar(), K.bz(), A.names("hand"), K.log().slice(-3)]);
  press('[data-mac="more"]'); await T.run(25, () => /自分で選んで/.test(bar())); (q('[data-pk="skip"]')[0] || A.btn(/^選ばない$/)).click(); await T.run(1.5); ok(!bar(), "はずれ（選べるカードがない）なら、マクロを終えて普通の操作に戻る", bar());
  ok(/マクロ/.test(A.w.localStorage.getItem("dmlog_loops")), "マクロは次の対戦でも使えるように保存される"); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 5. 手札を捨てさせるループ：書かれた枚数ごとに1回ずつ。《バイケン》は普段どおり「かわりに出す」を聞かれる ──
for (const cpu of [false, true]) if (!only || only === (cpu ? "5c" : "5")) {
  const K = await kit("mc5" + (cpu ? "c" : ""), null, { cpu }), { T, A, B, S, q, id, nm, hum, press, bar, pick } = K, H = "ループ点検H", GT = "ゴースト・タッチ", FA = "フォース・アゲイン";
  const bSettle = cpu ? () => T.run(3) : bWait(K); console.log(cpu ? "── CPU対戦 ──" : "── 人どうし ──");
  B.set({ battle: [DD], hand: [BK, NO, NO, NO, NO], mana: 3, deck: 15, shield: 5 }); A.set({ battle: [DD, CY], hand: 0, mana: 4, grave: [GT, FA], deck: 15, shield: 3 }); await T.run(2);
  S().change("点検：Hにする", (s) => { const h = s.z.battle[0]; s.cards[h] = { ...s.cards[h], n: H, c: { n: H, k: "4", t: "クリーチャー", c: ["闇"], r: [], p: "3000", e: Array(2).fill("このクリーチャーが出た時、コスト4以下の呪文を1枚、自分の墓地からコストを支払わずに唱えてもよい。").join("\n") } }; }); await T.run(1);
  const ef = () => S().effFor(id("battle", H), "creature"), one = () => { const e = ef(); return [e, ...(e.split || [])][0]; };
  S().queue([one()]); await T.run(1); S().setF({ ...A.fx(), steps: [], i: 0, wait: A.fx().steps.length ? [{ ...one(), key: 99901 }] : A.fx().wait }); await T.run(0.5);
  press('[data-loopedge="1"]'); await T.run(0.4); const lap = async () => { // 待機のHで《フォース・アゲイン》→ Hを出し直して2つ誘発 → 1つで《ゴースト・タッチ》
    if (!A.step()) await pick((e) => e.name === H); hum(() => S().fxDo([id("grave", FA)])); await T.run(1); for (let i = 0; i < 2 && A.step() && A.step().to !== "cast"; i++) { hum(() => S().fxDo([id("battle", H) || id("grave", H)])); await T.run(0.8); }
    if (!A.step()) await pick((e) => e.name === H); hum(() => S().fxDo([id("grave", GT)])); await T.run(1.5); };
  await lap(); await bSettle(true); await T.run(2); console.log("  1周の後", A.fx() && [A.fx().name, A.step() && A.step().k, A.fx().wait.map((e) => e.name + (e.cnt || 1))], B.names("hand"), B.names("battle"));
  A.click(/^1周終わり$/); await T.run(1); ok(q("[data-macgo]").length === 1 && /ループとして10回/.test(A.bs()), "手札を捨てさせるループ：1周ずつ本物で回すことも、回数を決めることもできる", A.bs().slice(-300)); const h0 = B.z().hand.length;
  A.click(/^ループとして10回$/); let most = 0, waited = 0, prev = B.z().hand.length; for (let i = 0; i < 160 && (bar() || i < 4); i++) { await T.run(0.25); const n = B.z().hand.length; most = Math.max(most, prev - n); prev = n; if (B.fx()) { const b = B.z().hand.length, m = K.log().length; await T.run(1.5); if (!cpu && (B.z().hand.length !== b || !waited++)) ok(B.z().hand.length === b, "相手が選んでいる間は、次の1回を送らない"); await bSettle(true); prev = B.z().hand.length; } }
  const all = K.logB().filter((l) => /ループ点検H/.test(l) && /捨て|手札から/.test(l)).length; ok(h0 >= 3 && most === 1 && (B.z().hand.length === 0 || (cpu && /1回ずつ、9回|回で止めました/.test(A.txt()))), "1枚ずつ捨てさせ、相手の手札が0枚になったら終わる", [h0, most, B.names("hand"), all]); ok(B.names("battle").includes(BK), "《バイケン》は、捨てられる時に「かわりに出す」を選べる", B.names("battle"));
  ok(!K.log().some((l) => /相手の手札/.test(l) && /バイケン/.test(l)), "捨てられる前の手札の中身は、自分のログに出ない"); ok(/相手の手札が0枚|1回ずつ、9回|回で止めました/.test(A.txt()), "止まった理由が1行で出る", A.txt().match(/.{0,40}0枚.{0,20}/)); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
  // ためた分を使う時も1回ずつ
  B.set({ battle: [DD], hand: [NO, BK, NO], mana: 3, deck: 15, shield: 5 }); S().setF(null); S().clearUI(); await T.run(1); const GE = { ...S().effFor(id("grave", GT), "spell"), kind: "creature" }; S().queue([{ ...GE, cnt: 20, lp: true }, { ...GE }]); await T.run(1.5); if (ok(q("[data-bulkask]").length === 1, "まとめて使うが出る"), press("[data-bulkask]")) { await T.run(0.4); press("[data-bulkall]"); } most = 0; prev = 3;
  for (let i = 0; i < 160; i++) { await T.run(0.25); const n = B.z().hand.length; most = Math.max(most, prev - n); prev = n; if (B.fx()) { await bSettle(true); prev = B.z().hand.length; } if (!n && i > 20) break; } await T.run(3);
  ok(B.z().hand.length === 0 && most === 1, "ためた分をまとめて使う時も、1枚ずつ", [most, B.names("hand"), A.bs().slice(0, 200)]); const left = (A.fx() ? A.fx().wait : []).reduce((t, e) => t + (e.cnt || 1), 0); ok(left >= 15 && q("[data-lpdrop]").length === 1, "相手の手札が0枚になったら止まり、残りは破棄できる", [left, A.bs().slice(0, 200)]);
}
// ── 6. 攻撃から始まるハンデスのループ：ためずに、1周ごとに攻撃→ハンデス→相手の応答まで済ませる ──
if (!only || only === "6") {
  const DM = "邪悪の魔黒デビル・マーシャル", K = await kit("mc6"), { T, A, B, S, q, id, press, bar, pick, board, begin } = K, bSettle = bWait(K, "なし");
  B.set({ battle: [DD], hand: [NO, BK, NO, NO], mana: 3, deck: 15, shield: 5 }); await board([F, F, F], [MI, MI], 15, { battle: [M, F, F, F, DM] });
  await begin(); await lapM(K, async () => { await pick((e) => e.name === DM); await T.run(1); await bSettle(true); await T.run(1.5); }); console.log("  1周の後", K.bz(), B.names("hand"), B.names("battle"));
  A.click(/^1周終わり$/); await T.run(1); ok(q("[data-macgo]").length === 1 && q("[data-maccont]").length === 1 && !A.btn(/^ループとして/) && !q("[data-stockask]").length, "ためる形・回数の宣言は出ず、1周ずつ回す形だけが出る", A.bs().slice(-250));
  press("[data-macgo]"); let h = B.z().hand.length; for (let i = 0; i < 80 && !/もう1周/.test(bar()); i++) { await T.run(0.5); if (B.fx()) await bSettle(true); } ok(/もう1周/.test(bar()) && /続けて回す/.test(bar()) && B.z().hand.length >= h - 1, "1周ごとに止まり、続けるかやめるかを選べる", [bar(), h, B.names("hand")]);
  press('[data-mac="go"]'); let most = 0, prev = B.z().hand.length, atk = K.log().filter((l) => /プレイヤーを攻撃/.test(l)).length; for (let i = 0; i < 240 && bar(); i++) { await T.run(0.25); const n = B.z().hand.length; most = Math.max(most, prev - n); prev = n; if (B.fx()) { await bSettle(true); prev = B.z().hand.length; } }
  ok(!bar() && !B.z().hand.length && most <= 1, "続けて回すと、1枚ずつ捨てさせて、相手の手札が0枚になったら終わる", [bar(), most, B.names("hand")]); ok(B.names("battle").includes(BK) && B.st().z.shield.length === 5, "《バイケン》が出ても、じゃまにならなければ続く", B.names("battle")); ok(/手札が0枚/.test(A.txt()), "止まった理由が出る"); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 7. 攻撃の途中で始まる1周：攻撃したクリーチャーがタップしていても、手順に関係なければ続けられる ──
if (!only || only === "7") {
  const K = await kit("mc7"), { T, A, B, S, q, id, nm, hum, press, pick } = K, X = "電磁魔天イエス・ザナドゥ", W = "逆転龍神ヘヴィ・ウィン・メタル", FA = "フォース・アゲイン", H = "ループ点検H";
  B.set({ battle: [DD], hand: 2, mana: 3, deck: 15, shield: 5 }); A.set({ battle: [DD, W, CY], hand: 0, mana: 4, grave: [FA], deck: 15, shield: 3 }); await T.run(2);
  S().change("点検：Hにする", (s) => { const h = s.z.battle[0]; s.cards[h] = { ...s.cards[h], n: H, c: { n: H, k: "4", t: "クリーチャー", c: ["闇"], r: [], p: "3000", e: "このクリーチャーが出た時、コスト4以下の呪文を1枚、自分の墓地からコストを支払わずに唱えてもよい。\nこのクリーチャーが攻撃する時、コスト4以下の呪文を1枚、自分の墓地からコストを支払わずに唱えてもよい。" } }; }); await T.run(1);
  hum(() => S().attack(id("battle", H), "player")); await T.run(2); ok(!!A.st().atk && A.st().cards[id("battle", H)].tap, "攻撃した（タップしている）");
  const lap = async (n) => { if (!A.step()) await pick((e) => e.name === H); hum(() => S().fxDo([id("grave", FA)])); await T.run(1); for (let i = 0; i < 2 && A.step() && A.step().to !== "cast"; i++) { hum(() => S().fxDo([id("battle", n) || id("grave", n)])); await T.run(0.8); } };
  await lap(H); ok(A.st().atk && !A.st().cards[id("battle", H)].tap, "攻撃中のクリーチャーが出直して、アンタップになった", K.bz());
  if (!A.step()) await pick((e) => e.name === H); press('[data-loopedge="1"]'); await T.run(0.3);
  S().change("点検：関係ないカードがタップ", (s) => { const c = s.z.battle.find((i) => s.cards[i].n === CY); s.cards[c] = { ...s.cards[c], tap: true }; }); await lap(H); await T.run(1);
  A.click(/^1周終わり$/); await T.run(1); const t = A.txt().replace(/\s+/g, " "); ok(/手で区切った1周/.test(t) && !/少し違います/.test(t) && !/成立しません/.test(t), "途中で関係ないカードがタップしても、同じ1周として認める", t.match(/ループとして宣言する.{0,300}/)); ok(q("[data-stockask]").length === 1, "攻撃の途中のループでも、効果をためる形が出る", A.bs().slice(-200));
  A.click(/^ループとして3回$/); await T.run(1.5); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 8. 一人回し ──
if (!only || only === "8") {
  const K = await kit("mc8", null, { solo: true }), { T, A, S, q, press, bar, board, begin } = K;
  await board([F, F, F], [MI, MI], 15); await begin(); const z0 = K.bz(); await lapM(K); A.click(/^1周終わり$/); await T.run(1); ok(K.bz() === z0 && q("[data-maccont]").length === 1, "一人回しでも、1周ずつ回す形が出る", [K.bz(), A.bs().slice(-200)]);
  press("[data-maccont]"); await T.run(30, () => /3周目/.test(bar())); ok(/3周目/.test(bar()), "続けて回せる", bar()); press('[data-mac="stop"]'); await T.run(0.5); ok(!bar(), "やめられる"); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 9. シールドをブレイクするループ：1つずつ。S・トリガーは普段どおり聞かれる。途中の一手戻す ──
if (!only || only === "9") {
  const K = await kit("mc9"), { T, A, B, S, q, id, hum, press, bar, pick, board, begin } = K, H = "ループ点検H", FA = "フォース・アゲイン", ST = "デーモン・ハンド";
  B.set({ battle: [DD], hand: 0, mana: 3, deck: 15, shield: [NO, ST, NO, NO, NO] }); A.set({ battle: [DD, CY], hand: 0, mana: 4, grave: [FA], deck: 15, shield: 3 }); await T.run(2);
  S().change("点検：Hにする", (s) => { const h = s.z.battle[0]; s.cards[h] = { ...s.cards[h], n: H, c: { n: H, k: "4", t: "クリーチャー", c: ["闇"], r: [], p: "3000", e: "このクリーチャーが出た時、コスト4以下の呪文を1枚、自分の墓地からコストを支払わずに唱えてもよい。\nこのクリーチャーが出た時、相手のシールドを1つブレイクする。" } }; }); await T.run(1);
  const e0 = S().effFor(id("battle", H), "creature"), all = [e0, ...(e0.split || [])], castE = all.find((e) => e.steps.some((x) => x.to === "cast")); console.log("  効果", all.map((e) => e.steps.map((x) => x.to || x.k).join()));
  S().queue([castE]); await T.run(1); press('[data-loopedge="1"]'); await T.run(0.4);
  const sel = async (a) => { S().setF({ ...A.fx(), sel: a }); await T.run(0.3); A.click(/^決定$/); await T.run(0.5); };
  const isC = (e) => e.name === H && e.steps.some((x) => x.to === "cast"), isB = (e) => e.name === H && !isC(e);
  if (!A.step()) await pick(isC); hum(() => S().fxDo([id("grave", FA)])); await T.run(1); for (let i = 0; i < 2 && A.step() && A.step().to !== "cast"; i++) { hum(() => S().fxDo([id("battle", H) || id("grave", H)])); await T.run(0.8); }
  if (!A.fx() || !A.step()) await pick(isB); await T.run(2); await sel([0]); await T.run(4); console.log("  1周の後", A.fx() && [A.fx().name, A.step(), A.fx().wait.map((e) => e.name + (e.cnt || 1))], B.st().z.shield.length, B.names("hand"));
  A.click(/^1周終わり$/); await T.run(1); console.log("  画面", (A.txt().match(/手で区切った.{0,260}/) || [""])[0]); ok(q("[data-macgo]").length === 1, "シールドをブレイクするループも、1周ずつ回せる", A.bs().slice(-300));
  ok(!A.btn(/^ループとして/), "シールドは回数でまとめない", A.bs().slice(-200)); const n0 = B.st().z.shield.length; press("[data-maccont]"); let most = 0, prev = n0, trig = 0; for (let i = 0; i < 200 && (bar() || i < 4 || B.fx()); i++) { await T.run(0.25); const n = B.st().z.shield.length; most = Math.max(most, prev - n); prev = n; const y = B.btn(/使わない|手札に加える/); if (y) { if (!trig++) { await T.run(2); ok(B.st().z.shield.length === n, "S・トリガーを使うか聞いている間は、次のブレイクを送らない"); prev = n; } y.click(); } }
  ok(most <= 1 && n0 >= 3 && B.st().z.shield.length < n0, "シールドは1つずつブレイクする", [n0, most, B.st().z.shield.length, bar(), A.txt().match(/.{0,60}(止めました|行いました|終わりました).{0,30}/)]); ok(trig > 0, "S・トリガーを使うか、普段どおり聞かれる", B.bs().slice(-200)); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
if (!only || only === "10") {
  const K = await kit("mc10", null, { solo: true }), { T, A, S, q, press, bar, board, begin } = K;
  await board([F, F, F], [MI, MI], 15); await begin(); await lapM(K); A.click(/^1周終わり$/); await T.run(1); press("[data-maccont]"); await T.run(30, () => /2周目/.test(bar())); await T.run(2); const a = JSON.stringify(A.st().z), i0 = K.log().length;
  hum: { const u = q('button[aria-label="戻す"]')[0] || q('button[title="戻す"]')[0]; ok(!!u, "回している間も「戻す」がある", q("button").map((b) => b.getAttribute("aria-label")).filter(Boolean).slice(-12)); if (!u) break hum; u.click(); await T.run(2); }
  const s1 = JSON.stringify(A.st().z); await T.run(4); ok(!bar() && JSON.stringify(A.st().z) === s1 && (s1 !== a || K.log().length !== i0), "戻すと一手戻り、自動で進むのは止まる", [bar(), a === s1]); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 11. 攻撃から始まるループで、《奇天烈 シャッフ》《シュトラ》の効果をためる（どれも本物のカード。《ゴリナボルト》で手札から出し、《黄昏ミミ》を重ねて戻す） ──
for (const X of ["奇天烈 シャッフ", "シュトラ"]) if (only === (X === "シュトラ" ? "11s" : "11")) {
  const K = await kit("mc11" + X.length), { T, A, B, S, q, id, nm, hum, press, pick, put, evo, board, begin, isT, enter, mek } = K, G = "爆龍羅王 ゴリナボルト", own = X === "シュトラ"; console.log("──", X);
  B.set({ battle: [DD], hand: 1, mana: own ? 2 : 5, deck: 15, shield: 5 }); await board([F, F, F], [MI, MI, X], 20, { battle: [M, F, F, F, G] });
  const st = () => (A.fx() ? [...A.fx().wait, ...(A.step() && A.fx().name === X ? [{ name: X, cnt: 1 }] : [])] : []).filter((e) => e.name === X).reduce((t, e) => t + (e.cnt || 1), 0);
  const isX = (e) => e.name === X, lap = async (use) => {
    hum(() => S().attack(id("battle", M), "player")); await T.run(2);
    await pick((e) => e.name === G); for (let i = 0; i < 3 && A.step() && A.step().from !== "hand"; i++) { (q('[data-pk="skip"]')[0] || A.btn(/^引かない$|^使わない$|^しない$|^選ばない$/)).click(); await T.run(0.6); } await put(X); if (use) { await pick(isX); await use(); }
    await pick(isT); await put(MI); await evo([id("battle", M)]); await pick(isT); await put(MI); await evo([id("battle", X)]);
    await pick(enter); hum(() => S().fxDo([A.z().battle.find((i) => nm(i) === MI && (A.st().cards[i].under || []).length > 1)])); await T.run(1.5);
    await pick(isT); await put(M); await evo(A.z().hand.filter((i) => nm(i) === F)); await pick(enter); hum(() => S().fxDo([id("battle", MI)])); await T.run(1.5);
    await pick((e) => e.steps.length === 3 && e.name === M, true); for (let k = 0; k < 3; k++) { if (!A.step()) { if (!(A.fx() ? A.fx().wait : []).some((e) => e.name === MI && e.kind === "creature")) break; await pick((e) => e.name === MI && e.kind === "creature"); } await mek(null); } await T.run(1); };
  await begin(); const z0 = K.bz(); await lap(); const h = A.names("hand").sort().join(); ok(K.bz() === z0 && h === [MI, MI, X].sort().join(), "1周で攻撃前の盤面に戻り、効果だけが残る", [K.bz(), h, A.fx() && A.fx().wait.map((e) => e.name)]);
  A.click(/^1周終わり$/); await T.run(1); ok(!/少し違います/.test(A.txt()) && !!A.btn(/^ループとして10回/) && !q("[data-macgo]").length && q("[data-loopgain]").some((x) => x.textContent.includes(X)), "攻撃から始まるループでも、効果をためる形が出る", [A.txt().match(/ループとして宣言.{0,250}/), A.bs().slice(-200)]);
  A.click(/^ループとして10回/); await T.run(1.5); ok(st() === 10, "10回分たまる", [st(), A.fx() && A.fx().wait.map((e) => [e.name, e.cnt])]);
  if (!own) {
    if (!A.step()) await pick(isX); ok(q("[data-numall]").length === 1 || q("[data-numask]").length >= 1, "ためた分で、数字をまとめて宣言できる", A.bs().slice(0, 300)); S().setF(null); S().clearUI(); S().change("点検：攻撃を消す", (s) => void (s.atk = null)); await T.run(1);
    // 1周の中で使った時：0〜999と∞を一度に
    await begin(); await lap(async () => { S().setF({ ...A.fx(), num: 3 }); await T.run(0.3); if (A.step() && A.step().k === "declare") { const b = A.btn(/^決定|^この数字|宣言/); if (b) b.click(); await T.run(1); } console.log("  宣言の後", A.step(), A.bs().slice(0, 200)); }); A.click(/^1周終わり$/); await T.run(1); ok(q("[data-numall]").length === 1, "1周の中で数字を選んだ時は「0〜999と∞を全部」が出る", [K.bz(), A.txt().match(/ループとして宣言.{0,250}/), A.bs().slice(-200)]); press("[data-numall]"); await T.run(1.5); ok(K.logB().some((l) => /0〜999・∞/.test(l)), "相手のログにもまとめて出る", K.logB().slice(-3));
  } else {
    const m0 = A.z().mana.length, o0 = B.z().mana.length; if (!A.step()) await pick(isX); hum(() => S().fxDo([A.z().mana[0]])); await T.run(3); ok(B.fx() && B.step() && B.step().from === "mana", "相手も自分のマナを選ぶ画面になる", B.step());
    await T.run(3); const s1 = st(); ok(A.z().mana.length === m0 - 1 && s1 === 9 && !(A.fx() && A.step()), "相手が選び終わるまで、次へ進まない", [A.z().mana.length, m0, s1, A.step()]); const oppDo = async () => { for (let i = 0; i < 6 && B.fx(); i++) { if (B.step()) { if (B.z().mana.length) B.S().fxDo([B.z().mana[0]]); else { const b = B.btn(/^選ばない$|次へ|とばす|^決定/); if (b) b.click(); } } else B.click(/^この効果を処理する|^OK$/); await T.run(1); } }; await oppDo(); await T.run(2); ok(B.z().mana.length === o0 - 1, "相手のマナも1枚戻る", B.z().mana.length);
    if (A.step()) S().setF({ ...A.fx(), steps: [], i: 0, wait: [A.fx().o0.e, ...A.fx().wait] }); await T.run(0.5); ok(press("[data-bulkask]"), "まとめて使うもできる", A.bs().slice(0, 200)); await T.run(0.4); press('[data-bulkn="1"]') || press("[data-bulkall]"); let most = 0, prev = B.z().mana.length, stay = false;
    for (let k = 0; k < 60 && B.z().mana.length; k++) { await T.run(0.5); if (A.step() && A.z().mana.length) hum(() => S().fxDo([A.z().mana[0]])); if (B.fx()) { const m = A.z().mana.length; await T.run(2); stay = stay || A.z().mana.length !== m; B.step() ? B.S().fxDo([B.z().mana[0]]) : B.click(/^この効果を処理する|^OK$/); await T.run(1); } most = Math.max(most, prev - B.z().mana.length); prev = B.z().mana.length; }
    ok(!B.z().mana.length && most === 1 && !stay, "まとめて使う時も、相手が選び終わるのを待って1枚ずつ", [B.z().mana.length, most, stay, st()]); if (q("[data-bulkstop]")[0]) press("[data-bulkstop]"); await T.run(1);
    for (let k = 0; k < 2 && A.z().mana.length; k++) { if (!A.step()) await pick(isX); if (A.z().mana.length) hum(() => S().fxDo([A.z().mana[0]])); await T.run(3); await oppDo(); await T.run(2); } ok(A.z().mana.length === 0 && B.z().mana.length === 0 && st() > 0, "相手のマナが0枚になっても、自分の分は続けて使える", [A.z().mana.length, B.z().mana.length, st(), A.step(), A.bs().slice(0, 200)]); ok(q("[data-lpdrop]").length === 1, "残りは破棄できる", A.bs().slice(0, 200));
  }
  ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
// ── 12. ループしそうな間だけ出るボタンと、保存したループの一覧（12-26 ユーザー「ループしそうな場面の間はボタンを表示して遠のいたら消える」「盤面に当てはまっているものは明るくする」） ──
if (!only || only === "12") {
  const { closeTo, repTail, nearStep } = await import("../src/loopNear.js");
  const L = (...a) => a.map((label, q) => ({ q: q + 1, label })), a1 = "《A》を召喚", a2 = "《B》を唱えた", p4 = { battle: [{ n: "A" }], hand: [{}, {}, {}] };
  ok(!!repTail(L(a1, a2, a1, a2)) && !repTail(L(a1, a2, a1)) && !repTail(L(a1, a1, a1, a1)), "同じ並びが2回続いた時だけ（1種類のカードだけでは出ない）");
  ok(!repTail(L(a1, a2, "3ターン目へ", a1, a2)), "ターンをまたいだ繰り返しは数えない");
  const l6 = [1, 2, 3, 4, 5, 6].map((x) => `《C${x}》を召喚`); ok(!!repTail(L(...l6, ...l6.slice(0, 4))) && !repTail(L(...l6, ...l6.slice(0, 3))), "長い並びは、2周目の半分をすぎたら出る");
  ok(closeTo(p4, [], []) && closeTo(p4, ["x"], ["A"]) && !closeTo(p4, ["x"], []) && !closeTo(p4, ["x", "y"], ["A"]) && !closeTo({ battle: [{ n: "A" }], hand: [{}] }, ["x"], ["A"]), "保存したループに近いか");
  const base = { turn: 1, mine: true, busy: false, labs: [], cyc: null, bz: ["A"], all: ["A", "B"] }, sv1 = (miss) => [{ id: "i", p: p4, miss }];
  let w = nearStep(null, { ...base, q: 1, saved: sv1(["x"]) }); ok(w.on, "あと1つで出る"); w = nearStep(w, { ...base, q: 2, saved: sv1(["x", "y"]) }); ok(w.on, "一瞬離れただけでは消えない"); w = nearStep(nearStep(w, { ...base, q: 3, saved: sv1(["x", "y"]) }), { ...base, q: 4, saved: sv1(["x", "y"]) }); ok(!w.on, "離れたままなら消える");
  w = nearStep({ turn: 1, from: 0, on: false }, { ...base, q: 4, labs: L(a1, a2, a1, a2), saved: [] }); ok(w.on && w.why === "rep", "繰り返し始めたら出る");
  ok(!nearStep(w, { ...base, turn: 2, q: 5, saved: [] }).on && !nearStep(w, { ...base, q: 5, mine: false, saved: [] }).on && !nearStep(w, { ...base, q: 5, busy: true, saved: [] }).on, "番が終わった時・ループを始めた時はすぐ消える");
  let g = w; for (let k = 5; k < 8; k++) g = nearStep(g, { ...base, all: ["B"], bz: [], q: k, saved: [] }); ok(!g.on, "使うカードがなくなったら消える");
  const K0 = await kit("mc12a"); K0.B.set(foe); await K0.board([F, F, F], [MI, MI], 15); ok(!K0.q("[data-loopnear],[data-loopbtn]").length, "保存したループがなく、繰り返していない時は出ない");
  await K0.begin(); ok(!K0.q("[data-looplist]").length && !!K0.A.btn(/^1周終わり$/), "保存が何もない時は、一覧を出さずにそのまま始まる"); await lapM(K0); K0.A.click(/^1周終わり$/); await K0.T.run(1); K0.A.click(/^ループとして3回$/); await K0.T.run(2);
  const one = JSON.parse(K0.A.w.localStorage.getItem("dmlog_loops"))[0], two2 = { ...one, id: one.id + "z", name: "足りないループ", parts: { ...one.parts, hand: [...(one.parts.hand || []), DD, NO] } };
  globalThis.__dmlogRooms.clear(); const K = await kit("mc12b", JSON.stringify([two2, one])), { T, A, B, q, press, board } = K; B.set(foe);
  await board([F, F, F], [MI, NO, NO], 15); ok(q("[data-loopnear]").length === 1 && !q("[data-loopbtn]").length, "あと1枚の時は「ループ開始」が出る", A.bs().slice(0, 200));
  ok(press("[data-loopnear]"), "押せる"); await T.run(0.4); const r = () => q("[data-looprow]").map((x) => [x.getAttribute("data-savedloop"), x.getAttribute("data-ready")]); ok(r().length === 2 && r().every((x) => x[1] === "0"), "保存したループが並ぶ（どれも暗い）", r());
  press(`[data-savedloop="${one.id}"]`); await T.run(0.3); ok(q("[data-loopmiss]").some((x) => /あと《黄昏ミミ.*手札に必要/.test(x.textContent)), "暗い物を押すと足りない物が出る", q("[data-loopmiss]").map((x) => x.textContent)); ok(!/ループ中|周目/.test(K.bar()), "暗い物では始まらない");
  await board([F, F, F], [MI, MI], 15); await T.run(0.5); ok(r()[0] && r()[0][0] === one.id && r()[0][1] === "1" && r()[1][1] === "0", "開いたままでも、そろった物は明るくなって上に来る", r());
  press("[data-loopgo]"); await T.run(2); ok(/1周目を進めています/.test(K.bar()), "明るい物を押すと、今までの始め方で進む", K.bar()); ok(!q("[data-loopnear]").length, "始めたらボタンは消える");
  globalThis.__dmlogRooms.clear(); const K3 = await kit("mc12d"); K3.B.set(foe); await K3.board([F, F, F], [MI, MI], 15); await lapM(K3); await K3.T.run(1); const n1 = K3.q("[data-loopnear]").length; ok(!n1, "1周しただけでは出ない"); await lapM(K3); await K3.T.run(1); ok(K3.q("[data-loopnear]").length === 1, "保存がなくても、2周くり返すと出る（本物の処理）", K3.log().slice(-6));
  press3: { const e = K3.q("[data-loopnear]")[0]; if (!e) break press3; e.click(); await K3.T.run(0.5); ok(!!K3.A.btn(/^1周終わり$/) && !K3.q("[data-looplist]").length, "保存がない時に押すと、一覧なしで始まる"); }
  globalThis.__dmlogRooms.clear(); const K2 = await kit("mc12c", JSON.stringify([one])); K2.B.set(foe); await K2.board([F, F, F], [MI, NO], 15); ok(K2.q("[data-loopnear]").length === 1, "あと1枚で出る");
  K2.A.set({ battle: [NO], hand: [NO], mana: 4, deck: 15, shield: 3 }); await K2.T.run(1); for (let k = 0; k < 3; k++) { K2.S().change("点検" + k, (s) => void (s.z.battle = [...s.z.battle])); await K2.T.run(0.5); } ok(!K2.q("[data-loopnear]").length, "使うカードがなくなると消える");
  await K2.board([F, F, F], [MI, NO], 15); ok(K2.q("[data-loopnear]").length === 1, "戻ればまた出る"); ok(!K2.B.w.document.querySelectorAll("[data-loopnear]").length, "相手の画面には出ない");
  K2.A.click(/ターン終了|ターンエンド/); await K2.T.run(3); ok(!K2.q("[data-loopnear],[data-loopbtn]").length, "自分のターンが終わると消える", K2.A.bs().slice(0, 200)); ok(![K0, K, K2].some((x) => x.T.P.errs.length), "例外なし");
}
console.log(ng ? `NG ${ng}` : "すべて OK");
process.exit(ng ? 1 : 0);
