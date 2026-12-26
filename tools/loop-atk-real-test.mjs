import fs from "fs";
import { two } from "./pvp/two.mjs";
import { missParts, lapParts, tapDiff, tapFree, hinder, stopList, actKind } from "../src/loopMacro.js";
let ng = 0;
const ok = (c, m, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c ? "" : "　" + (typeof x === "string" ? x : JSON.stringify(x))}`); };
const only = process.argv[2];
const M = "愛銀河マーキュリー・スターフォージ", F = "昇カオスマントラ", MI = "黄昏ミミ＆トワイライトMk.3 -挑戦のヒロイン-", CY = "A・ザラシー", NO = "予言者クルト", BK = "斬隠蒼頭龍バイケン", DD = "天災 デドダム";
const kit = async (tag, saved, o) => {
  if (globalThis.__dmlogRooms) globalThis.__dmlogRooms.clear();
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

// 12-25：攻撃から始まる逆転龍神ループ（《逆転龍神ヘヴィ・ウィン・メタル》で攻撃 →《月を閉じ込めたヒバナ》を破壊 → 1周）を本物のカードで：node tools/loop-atk-real-test.mjs [人どうし=1／CPU対戦=2]
const W = "逆転龍神ヘヴィ・ウィン・メタル", H = "月を閉じ込めたヒバナ", K1 = "宝魂剣と獄門盾の決断", BX = "覇王の前線基地 ブラック・エクスプロード";
for (const cpu of [false, true]) if (!only || only === (cpu ? "2" : "1")) {
  console.log(cpu ? "── CPU対戦 ──" : "── 人どうし ──");
  const K = await kit("la" + (cpu ? "c" : "h"), null, { cpu }), { T, A, B, S, q, id, hum, press, bar, begin } = K, D = process.env.D;
  const wt = () => ((A.fx() || {}).wait || []).map((e) => `${e.name.slice(0, 6)}/${e.kind}×${e.cnt || 1}`).join(" "), sum = () => { const m = {}; ((A.fx() || {}).wait || []).forEach((e) => (m[`${e.name}/${e.kind}`] = (m[`${e.name}/${e.kind}`] || 0) + (e.cnt || 1))); return m; };
  const dbg = (t) => D && console.log("  ", t, "|", wt(), "|", JSON.stringify(A.step() || null).slice(0, 160), "|", A.bs().slice(0, 220));
  B.set({ battle: [], hand: [NO, NO], mana: 3, deck: 20, shield: 5 }); A.set({ battle: [W, W, H, H], hand: 0, mana: 3, deck: 20, shield: [K1, NO, NO, NO], grave: [BX] }); await T.run(2);
  S().setF(null); await T.run(1);
  S().change("点検：表向き", (s) => { const k = s.z.shield.find((i) => s.cards[i].n === K1); s.cards[k].up = true; }); await T.run(1);
  const take = async (n, k) => { const e = A.fx() && A.fx().wait.find((e) => e.name === n && (!k || e.kind === k)); if (!e) return ok(false, `待機に《${n}》${k}がある`, wt()); hum(() => S().fxResolve(e.key)); await T.run(1); dbg("take " + n.slice(0, 5) + k); };
  const put = async (n) => { hum(() => S().fxDo([id("grave", n)])); await T.run(1.2); dbg("put " + n.slice(0, 5)); };
  const md = async (a) => { for (const i of a) { const o = q("[data-opt]").find((x) => x.getAttribute("data-opt") === String(i)); if (!o) return ok(false, "選ぶ札がある " + i, A.bs().slice(0, 200)); o.click(); await T.run(0.3); } hum(() => A.click(/^決定$/)); await T.run(0.8); dbg("md " + a); };
  const own = async (n) => { await take(W, "destroyo"); await md([1]); hum(() => S().fxDo([id("shield", n)])); await T.run(1.6); dbg("own"); };
  const castK = async () => { hum(() => A.click(/^決定$|^宣言する（\d+枚）$/)); await T.run(1.2); dbg("cast"); await md([0, 1]); hum(() => S().fxDo([])); await T.run(1); dbg("出さない"); if (A.step() && A.step().k === "modes") await md([A.step().options.findIndex((x) => /自分のクリーチャー2体/.test(x.text))]); hum(() => S().fxDo(A.z().battle.filter((i) => A.st().cards[i].n === H))); await T.run(1.2); dbg("battle"); };
  const back = async () => { await take(H, "destroy"); await put(K1); await own(BX); await take(BX, "gleave"); await put(H); await take(H, "destroy"); await put(BX); await take(BX, "gplace"); await put(H); };
  hum(() => S().attack(id("battle", W), "player")); await T.run(2); dbg("attack");
  if (!A.step() && A.fx() && A.fx().wait.length) await take(W, "attack");
  hum(() => S().fxDo([id("battle", H)])); await T.run(2); dbg("破壊"); for (let i = 0; i < 6 && A.step(); i++) { if (A.step().k === "draw") hum(() => S().fxDo([], A.step().n)); else A.click(/^(選ばない|対象がいない|次へ|決定|処理した)/) || hum(() => S().fxNext && S().fxNext([], true)); await T.run(1); dbg("残り"); }
  ok(!!(A.st().atk) && sum()[`${W}/destroyo`] === 2 && sum()[`${H}/destroy`] === 1, "攻撃する時にヒバナを破壊して、ブレイク2つとヒバナが待機に入る（攻撃の途中）", wt());
  await take(H, "destroy"); await put(BX); await take(BX, "gplace"); await put(H); await own(K1); await castK(); await back(); const w0 = sum();
  press('[data-loopedge="1"]') || (await begin()); await T.run(0.3); await own(K1); await castK(); await back(); A.click(/^1周終わり$/); await T.run(1); const w1 = sum(); dbg("1周終わり");
  ok(!!A.btn(/^ループとして100回/), "攻撃の途中で1周を証明できる", [w0, w1, A.txt().slice(-300)]);
  A.click(/^ループとして100回/); await T.run(1.5); const w2 = sum(); ok(w2[`${W}/destroyo`] - w1[`${W}/destroyo`] === 198, "100回の宣言でブレイクが198たまる", w2); dbg("宣言");
  for (let i = 0; i < 5; i++) { await take(W, "destroyo"); await md([0]); await T.run(1); if (A.step()) { hum(() => S().fxDo([0])); await T.run(1); } for (let j = 0; j < 12 && B.S().vsPhase === "game" && (B.btn(/^(使わない|確認した|決定)/)); j++) { B.click(/^(使わない|確認した|決定)/); await T.run(1); } dbg("相手をブレイク" + B.z().shield.length); }
  ok(B.z().shield.length === 0, "相手のシールドを全部ブレイクできる", B.z().shield.length);
  for (let i = 0; i < 20 && A.fx(); i++) { const f = A.fx(), w = f.wait || []; if (f.steps.length) { if (A.step().k === "modes") await md([A.step().options.findIndex((o) => /しない/.test(o.text))]); /* Q&A 36815：シールドのない側は選択肢に出ない */ else A.click(/^(選ばない|使わない|しない)/); } else { const e = w.find((y) => y.lp) || w.find((y) => y.name !== W); if (!e) await take(W, "destroyo"); else { const o = q("[data-opt]").find((y) => y.getAttribute("data-opt") === String((w.find((y) => y.name === e.name && y.kind === e.kind) || e).key)); if (o) o.click(); await T.run(0.3); if (e.lp && press("[data-lpdrop]")) { await T.run(0.4); press("[data-dropall]") || A.click(/^全部破棄|^全部|^破棄する/); } else A.click(/を全部破棄$/) || A.click(/^破棄$/); } } await T.run(0.5); } if (A.fx()) console.log("  残り", wt(), JSON.stringify(A.step() || null).slice(0, 200), "|", A.bs().slice(0, 160));
  A.click(/^攻撃を通す|^決定/); await T.run(2); for (let i = 0; i < 15 && !A.S().vsResult && !A.st().win; i++) { B.click(/^(攻撃を受ける|とどめを受ける|受ける|使わない|確認した)/); A.click(/^(攻撃を通す|確認した)/); await T.run(1); } dbg("とどめ");
  ok(/勝/.test(A.txt()), "続きの攻撃で勝てる", A.txt().slice(-300)); ok(!T.P.errs.length, "例外なし", T.P.errs[0]);
}
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0);
