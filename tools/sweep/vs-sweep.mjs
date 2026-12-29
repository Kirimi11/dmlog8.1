// 担当 tsweep（2026-12-24）：全カードを実際のエンジン（SoloPlay.jsx を jsdom で動かす）に通して、誘発の回数を数える。
// ユーザー「他に処理できていなかったり、先日の流れ星アーシュのような誘発していない効果はない」。
// 使い方：node tools/sweep/run-sweep.mjs（まとめて esbuild → この道具を何本かに分けて流す）。ここは1本分：
//   BUNDLE=まとめたファイル FROM=0 TO=500 OUT=結果.jsonl JSDOM=jsdom の場所 node tools/sweep/sweep.mjs
// 1枚ごとに盤面を作り直し、読み取った能力（abilParts）があるきっかけだけ試す：
//   summon（手札から召喚＝出た時）・put（効果で出す＝出た時）・spell（唱える）・attack（攻撃する時）・destroy（破壊された時）・leave（離れた時・手札へ）・castme（自分が呪文を唱えた時）
// 数えるもの：そのカードから待機に入った効果（queue）の数。0＝誘発しない・2以上＝二重・err＝例外
import fs from "node:fs";
import path from "node:path";
const { JSDOM } = await import(process.env.JSDOM || "jsdom");
const REPO = process.env.REPO || new URL("../..", import.meta.url).pathname;
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
const w = dom.window;
for (const k of ["window", "document", "navigator", "localStorage", "sessionStorage", "HTMLElement", "Node", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent", "PointerEvent", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "DOMParser", "Image", "HTMLCanvasElement", "File", "FileReader", "Blob", "URL", "MutationObserver", "Option", "location", "history", "matchMedia", "innerWidth", "innerHeight", "screen", "devicePixelRatio", "self"]) { try { if (!(k in globalThis) || ["navigator", "window", "document", "location", "self"].includes(k)) Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true }); } catch { /* なし */ } }
globalThis.window.matchMedia = globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
globalThis.ResizeObserver = w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.IntersectionObserver = w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.PointerEvent = w.PointerEvent || w.MouseEvent;
w.HTMLElement.prototype.scrollIntoView = function () {};
w.HTMLCanvasElement.prototype.getContext = () => null;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
{ let seed = +(process.env.RSEED || 12345); Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); }
const pub = path.join(REPO, "public");
globalThis.fetch = w.fetch = async (u) => {
  const p = String(u).replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, "");
  const f = path.join(pub, p);
  if (fs.existsSync(f) && fs.statSync(f).isFile()) { const t = fs.readFileSync(f, "utf8"); return { ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t }; }
  return { ok: false, status: 404, json: async () => ({}), text: async () => "" };
};
const errs = [];
w.addEventListener("error", (e) => errs.push(String((e.error && e.error.stack) || e.message).slice(0, 300)));
console.error = (...a) => { const t = a.map(String).join(" "); if (!/act\(|not wrapped|Warning:/.test(t)) errs.push(t.slice(0, 300)); };
console.warn = () => {};
let CUR = "";
let X = "x0"; // 点検するカードの id（カードごとに変える：前のカードの残りの効果を数えないように）
let XN = 0;
const LOGF = process.env.LOGF || "/tmp/vs.log";
const L = (...a) => fs.appendFileSync(LOGF, a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ") + "\n");
process.on("uncaughtException", (e) => { errs.push(`uncaught(${CUR}): ${String((e && e.stack) || e).split("\n").slice(0, 3).join(" ").slice(0, 300)}`); });
process.on("unhandledRejection", (e) => { L("REJECT", String((e && e.stack) || e).slice(0, 500)); process.exit(3); });
w.__dmlogSweepOn = true;
w.__histMax = 4;
w.HTMLElement.prototype.scrollTo = function () {}; w.scrollTo = () => {}; w.confirm = globalThis.confirm = () => false; w.alert = globalThis.alert = () => {}; w.prompt = globalThis.prompt = () => null;
const { run2 } = await import(process.env.BUNDLE);
const cards = JSON.parse(fs.readFileSync(path.join(pub, "cards.json"), "utf8"));
const texts = JSON.parse(fs.readFileSync(path.join(pub, "cards-text.json"), "utf8"));
const list = Array.isArray(cards) ? cards : Object.values(cards);
const withText = (n) => { const c = list.find((x) => x.n === n); if (!c) return null; const t = texts[n] || []; const o = { ...c, e: t[0] || "" }; if (c.b) o.b = c.b.map((b, i) => ({ ...b, e: t[i + 1] || "" })); return o; };
const FILL = ["予言者クルト", "A・ザラシー", "うごめく者ボーン・グール", "“LES”のスパナ", "お宝猫ニャンジロー"];
const SPELL = "偉大なる感謝";
import { setTimeout as nodeSleep } from "node:timers/promises";
// 決まった時間だけ待つと、ほかの試験と重なって混んだ時に、画面の処理が終わる前に次の操作をしていた（《ギガント・テキサリス》などが時々 NG）。待った後、この処理が手すきになるまで足す（12-29）
import { performance as perf } from "node:perf_hooks";
const sleep = async (ms) => {
  const t0 = Date.now(); await nodeSleep(ms);
  for (let calm = 0; calm < 2 && Date.now() - t0 < ms + 15000;) { const u = perf.eventLoopUtilization(); await nodeSleep(25); calm = perf.eventLoopUtilization(u).utilization < 0.5 ? calm + 1 : 0; }
};
const tick = sleep;
// 担当 tsweep（12-24）：相手がいる時のきっかけ（バトル・ブロック・ブレイク・相手の行動）を、2つの画面を並べた対戦で数える。
// A＝点検する側（自分のターン）、B＝相手。カードは A に置く（攻撃する側の能力）か B に置く（守る側・相手の行動の能力）。
// 使い方：BUNDLE=… JSDOM=… NAMESFILE=… FROM= TO= OUT=結果.jsonl node tools/sweep/vs-sweep.mjs
const rows = FILL.map((n) => ({ n, q: 8, c: withText(n) }));
const [A, B] = await run2({ rowsA: rows, rowsB: rows, pass: "cpu:sweep" + (process.env.FROM || "0") });
globalThis.IS_REACT_ACT_ENVIRONMENT = false;
const SA = () => w.__dmlogSweepBy.A, SB = () => w.__dmlogSweepBy.B;
const btnsOf = (el) => [...el.querySelectorAll("button")];
const btns = (el) => btnsOf(el).map((b) => b.textContent.trim()).filter(Boolean);
const click = (b) => b.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
const press = async (el, re) => { const b = btnsOf(el).find((x) => re.test(x.textContent.trim())); if (b) { click(b); await tick(120); } return !!b; };
await tick(400);
// 12-29：「対戦開始」は、2人とも対戦に入るまで押し直す。前は1回だけ押して4秒で先へ進んでいたので、混んでいると待合画面のまま点検して、相手の動きが全部「働かない」になった
const inGame = () => SA().vsPhase === "game" && SB().vsPhase === "game";
for (let i = 0; i < 120 && !inGame(); i++) { if (i % 10 === 0) { if (SA().vsPhase !== "game") await press(A.el, /^対戦開始$/); if (SB().vsPhase !== "game") await press(B.el, /^対戦開始$/); } await tick(100); }
if (!inGame()) { console.error("対戦が始まらない"); process.exit(4); }
for (let i = 0; i < 60 && !SA().hist.entries.some((e) => /ターン目へ/.test(e.label)); i++) await tick(100);
await tick(800);
if (SA().vsTurn !== "me") { /* 12-26：どの使い方でも。先攻は通信の早い方で決まるので、混んでいると B が先になり、何も動かさずに終わっていた */ SB().endTurn(); for (let i = 0; i < 80 && SA().vsTurn !== "me"; i++) await tick(150); await tick(800); for (let i = 0; i < 50 && !SA().hist.entries.some((e) => /ターン目へ/.test(e.label)); i++) await tick(200); } // 12-24 夜：ETAMA は先攻でなくても B のターンを終えて続ける
if (SA().vsTurn !== "me") { L("A is not first"); process.exit(4); }
let KN = 0;
const mkC = (n, extra = {}) => ({ n, c: withText(n), tap: false, up: true, under: [], bt: 0, ...extra });
const MID = process.env.MID || "A・ザラシー", W = "予言者クルト", BIG = "激竜王", BLK = "アクア・シューター", ATK = "A・ザラシー", SPL = "ガード・グリップ";
const fresh = (S, add) => S().change("点検：盤面を作り直す", (s) => {
  const cards = {}; const z = { deck: [], hand: [], battle: [], mana: [], shield: [], grave: [], hyper: [], gr: [], look: [], use: [], abyss: [] };
  const put = (zone, n, extra) => { const P = w.__dmlogSweepPut; if (n === "__X") { cards[X] = { id: X, n: P.card.n, c: P.card, tap: false, up: true, under: [], bt: 0, ...extra }; z[zone].push(X); return X; } const id = `k${++KN}`; cards[id] = { id, ...mkC(n, extra) }; z[zone].push(id); return id; };
  for (let i = 0; i < 20; i++) put("deck", FILL[i % 5], { up: false });
  for (let i = 0; i < 10; i++) put("mana", FILL[i % 5]);
  for (let i = 0; i < 5; i++) put("shield", FILL[i % 5], { up: false });
  put("grave", FILL[0]);
  const ids = add(put, cards, z) || {};
  Object.assign(s, { cards, z, lookFrom: null, lookUp: true, win: 0, tmp: [], atk: null, oppAtk: null });
  s._ids = ids;
});
const clearSide = (S) => { try { S().setF(null); S().clearUI(); S().onceRef.current.clear(); S().pendRef.current = []; } catch { /* なし */ } };
const WAITRX = /相手の処理を待っています|処理中|^攻撃を受ける|^攻撃を通す|^🛡/;
// 攻撃・ブロック・バトルが終わるまで、出てきたボタンを押して進める
const settle = async (o = {}) => {
  for (let i = 0; i < 60; i++) {
    await tick(150);
    let did = false;
    if (await press(A.el, /^攻撃を通す/)) did = true;
    if (o.block && (await press(B.el, new RegExp(`^🛡 《${o.block.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}》`)))) did = true;
    else if (await press(B.el, /^攻撃を受ける/)) did = true;
    if (await press(A.el, /^(?:使わない|宣言しない|閉じる)$/)) did = true;
    if (await press(B.el, /^(?:使わない|宣言しない|閉じる|S・トリガーを使わない)$/)) did = true;
    const busy = btns(A.el).some((t) => WAITRX.test(t)) || btns(B.el).some((t) => WAITRX.test(t)) || SA().fxRef.current || SB().fxRef.current;
    if (!did && !busy && i > (process.env.SLOW ? 14 : 3)) return true;
  }
  return false;
};
// 数えたあと：残った効果を止めて、攻撃・相手の処理待ちを終わらせる（次のカードに残さない）
const drain = async () => {
  for (let i = 0; i < 50; i++) {
    let did = false;
    for (const S0 of [SA, SB]) if (S0().fxRef.current) { try { S0().fxStop(); } catch { S0().setF(null); } did = true; }
    for (const el of [A.el, B.el]) if (await press(el, /^(?:攻撃を通す|攻撃を受ける|使わない|宣言しない|閉じる|待たずに進める|S・トリガーを使わない)/)) did = true;
    await tick(150);
    const busy = btns(A.el).some((t) => WAITRX.test(t)) || btns(B.el).some((t) => WAITRX.test(t)) || SA().fxRef.current || SB().fxRef.current;
    if (!did && !busy && i > 3) return true;
  }
  return false;
};
// 12-29：自分の番で何も動かない間は、相手の盤面を見に行く間が最大4秒（src/vsPace.js）。3秒で打ち切ると、届く前に攻撃して外れることがあった（《ギガント・テキサリス》）
const waitSnap = async (S, n) => { for (let i = 0; i < 120; i++) { const b = (S().oppSnap || {}).battle || []; if (b.some((x) => x && x.n === n)) return b; await tick(100); } return (S().oppSnap || {}).battle || []; };
const count = () => (w.__dmlogSweepLog || []).filter((e) => e.src === X).length;
const lines = (card) => [card.e, ...((card.b || []).map((f) => f.e))].join("\n").replace(/（[^）]*）/g, "").split("\n");
// 試す型：［名前, 文の形, カードを置く側, 置き方, 動かし方］
const ER = {};
// 12-26：A のターンが本当に始まる（「Nターン目へ」まで進む）のを待つ。混んでいるパソコンでは、始まる前に盤面を作り直して、攻撃できずに 0回になることがあった（《ギガント・テキサリス》がたまに NG）
const started = async () => { for (let i = 0; i < 100; i++) { const l = SA().hist.entries.map((e) => e.label), t = l.findLastIndex((x) => /ターン目へ/.test(x)); if (SA().vsTurn === "me" && t >= 0 && t > l.lastIndexOf("相手のターンの終わり") && !SA().fxRef.current) { await tick(300); return true; } await tick(200); } return false; };
// 12-24 夜：データだけで確かめていたカードを2画面で動かす（VSC=盤面の JSON・NAMES=カード）。A が自分のターンで動き、カード（X）は xs の側に置く
// { 名前: { xs: "A"|"B", xz: ゾーン, xe: 追加, a: [[ゾーン, 名前, 追加]], b: [[…]], go: [[やること, …]], exp } }
// やること（A が行う）：sum 名前・spell 名前・atk 名前 [相手の名前]・fx 手順 名前（A の効果で A のカードを選ぶ）・oact 手順 名前（A の効果で B のカードを選ぶ）・end（A のターンを終える）
if (process.env.VSC) {
  const SPEC = JSON.parse(fs.readFileSync(process.env.VSC, "utf8")).cards;
  const OUTF = fs.createWriteStream(process.env.OUT || "/tmp/vsc.jsonl");
  for (const nm of (process.env.NAMES || "").split(",").filter(Boolean)) {
    const sp = SPEC[nm]; const card = withText(nm);
    if (!sp || !card) continue;
    if (XN) { SA().endTurn(); for (let i = 0; i < 30 && SA().vsTurn === "me"; i++) await tick(200); await tick(600); await settle({}); SB().endTurn(); for (let i = 0; i < 30 && SA().vsTurn !== "me"; i++) await tick(200); await tick(800); await settle({}); await started(); } // カードごとに新しいターン（このターンの数えを残さない）
    X = `x${++XN}`;
    clearSide(SA); clearSide(SB);
    w.__dmlogSweepPut = { side: sp.xs, X, card };
    const ids = { A: {}, B: {} };
    for (const side of ["B", "A"]) await fresh(side === "A" ? SA : SB, (p) => { if (sp.xs === side) p(sp.xz || "battle", "__X", sp.xe || {}); for (const [zn, n2, ex] of sp[side.toLowerCase()] || []) (ids[side][n2] = ids[side][n2] || []).push(p(zn, n2, { bt: -1, ...(ex || {}) })); });
    await tick(700); clearSide(SA); clearSide(SB);
    // 12-29：相手の場が、作り直した盤面と同じ（名前とタップ）になるまで待つ。名前だけだと、前のカードの点検で使った同じ名前のクリーチャー（《ヤミノドーベル》の後の《ギガント・テキサリス》）を見て、届く前に攻撃していた
    { const bz = () => { const L = SB().live.current; return JSON.stringify(L.z.battle.map((b) => [L.cards[b].n, !!L.cards[b].tap])); }, sz = () => JSON.stringify(((SA().oppSnap || {}).battle || []).map((x) => x && [x.n, !!x.tap])); for (let i = 0; i < 120 && bz() !== sz(); i++) await tick(100); if (bz() !== sz()) console.log("盤面が届かない", nm, bz(), sz()); }
    { const bn = [...(sp.xs === "B" && (sp.xz || "battle") === "battle" ? [card.n] : []), ...(sp.b || []).filter((x) => x[0] === "battle").map((x) => x[1])]; if (bn.length) await waitSnap(SA, bn[bn.length - 1]); await tick(300); }
    w.__dmlogSweepLog = []; w.__dmlogSweepSeen = new Set();
    const idA = (n2) => (n2 === "X" ? X : (ids.A[n2] || [])[0]);
    const ee = errs.length;
    for (const [op, a1, a2] of sp.go || []) {
      if (op === "sum") SA().useCard(idA(a1), "battle", "creature");
      else if (op === "spell") SA().useCard(idA(a1), "grave", "spell");
      else if (op === "end") SA().endTurn();
      else if (op === "atk") { if (a2) { const b = await waitSnap(SA, a2); SA().attack(idA(a1), "creature", Math.max(0, b.findIndex((x) => x && x.n === a2))); } else SA().attack(idA(a1), "player"); }
      else if (op === "fx" || op === "oact") {
        const src = SA().live.current.z.battle.find((b) => b !== X) || SA().live.current.z.battle[0];
        SA().queue([SA().mkEff(src, "点検：効果", a1.map((y) => ({ src, ...y })), "point")]);
        for (let i = 0; i < 12; i++) {
          await tick(250);
          const f = SA().fxRef.current; const st = f && f.steps && f.steps[f.i];
          if (!f) break;
          if (op === "fx" && st && st.k === "pick") { SA().fxDo([idA(a2)]); continue; }
          if (op === "oact") { const ob = (SA().oppSnap || {})[(st && st.zone) || "battle"] || []; const oi = a2 ? ob.findIndex((x) => x && typeof x === "object" && x.n && x.n.includes(a2)) : -1; const oc = (oi >= 0 && A.el.querySelector(`[data-ocand="${oi}"]`)) || (a2 ? null : A.el.querySelector("[data-ocand]")); if (oc && !A.el.querySelector("[data-osel]")) { click(oc); await tick(150); } if (await press(A.el, /^決定（\d+）$/)) continue; }
        }
      }
      await tick(900);
      await settle(sp.blk ? { block: sp.blk } : {});
    }
    await tick(1500);
    const lg = (w.__dmlogSweepLog || []).filter((e) => e.src === X);
    const S2 = sp.xs === "A" ? SA : SB;
    OUTF.write(JSON.stringify({ n: nm, t: lg.length, e: sp.exp != null ? sp.exp : 1, kinds: lg.map((e) => e.kind + ":" + JSON.stringify(e.opt || e.o || "").slice(0, 60)), lgk: lg.length ? Object.keys(lg[0]).join(",") : "", hA: SA().hist.entries.slice(-3).map((e) => e.label.slice(0, 60)), hB: SB().hist.entries.slice(-3).map((e) => e.label.slice(0, 60)), xz: Object.keys(S2().live.current.z).find((k) => S2().live.current.z[k].includes(X)), aB: SA().live.current.z.battle.map((i) => SA().live.current.cards[i].n).join(","), err: errs.length > ee ? errs.slice(ee, ee + 1).join("").slice(0, 200) : undefined }) + "\n");
    for (let i = 0; i < 20 && SA().vsTurn !== "me"; i++) { if (i === 0) { await settle({}); SB().endTurn(); } await tick(300); } // A の番に戻す
  }
  OUTF.end(); await tick(300);
  process.exit(0);
}
// 12-24 夜：「クリーチャー1体またはタマシードを1枚」を必ず選ぶ（《トラップの地版》）。ETAMA=相手の場のカード（コンマ区切り）。自分の場は《アトランティスの海幻》（コスト5で選べない）だけ
if (process.env.ETAMA) {
  const OPPN = process.env.ETAMA.split(",");
  await fresh(SB, (p) => { OPPN.forEach((n) => p("battle", n)); });
  await fresh(SA, (p) => { p("battle", "アトランティスの海幻"); p("mana", "トラップの地版"); });
  await waitSnap(SA, OPPN[0]); await tick(500);
  const s0 = SA().live.current, src = s0.z.mana.find((i) => s0.cards[i].n === "トラップの地版");
  const st = [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, either: true, to: "mana", bottom: false, f: { max: 4, any: [{ type: "クリーチャー" }, { word: "タマシード" }] }, cond: "コスト4以下のクリーチャーまたはタマシード", src }];
  SA().queue([SA().mkEff(src, "トラップの地版", st, "cip")]);
  let n = 0;
  for (let i = 0; i < 12; i++, n++) {
    await tick(600);
    if (!SA().fxRef.current) break;
    if (await press(A.el, /^相手のクリーチャーから選ぶ$/)) continue;
    const oc = A.el.querySelector("[data-ocand]");
    if (oc && !A.el.querySelector("[data-osel]")) { click(oc); await tick(200); continue; }
    if (await press(A.el, /^決定（1）$/)) continue;
    if (await press(A.el, /^自分のクリーチャーから選ぶ$/)) continue;
    await press(A.el, /^次へ$/);
  }
  await tick(4000);
  const sb = SB().live.current;
  fs.writeSync(1, "ETAMA " + JSON.stringify({ end: !SA().fxRef.current, n, oppBattle: sb.z.battle.map((i) => sb.cards[i].n), oppMana: sb.z.mana.map((i) => sb.cards[i].n).filter((x) => !FILL.includes(x)) }) + "\n");
  process.exit(0);
}
const T = [
  ["batkW", /バトルに勝った時|バトルの後|バトルする時|バトルが始まった時/, "A", async () => { await fresh(SA, (p) => { p("battle", "__X"); }); await fresh(SB, (p) => { p("battle", W, { tap: true }); }); const b = await waitSnap(SA, W); return { ...{}, go: () => { SA().attack(X, "creature", Math.max(0, b.findIndex((x) => x && x.n === W))); } }; }],
  ["batkL", /バトルに負けた時|バトルの後|バトルする時|バトルが始まった時/, "A", async () => { await fresh(SA, (p) => { p("battle", "__X"); }); await fresh(SB, (p) => { p("battle", BIG, { tap: true }); }); const b = await waitSnap(SA, BIG); return { ...{}, go: () => { SA().attack(X, "creature", Math.max(0, b.findIndex((x) => x && x.n === BIG))); } }; }],
  ["unblk", /ブロックされなかった時|ブレイクした時|ブレイクする時|ブレイクするたび|プレイヤーを攻撃した時/, "A", async () => { await fresh(SA, (p) => { p("battle", "__X"); }); await fresh(SB, () => {}); await tick(300); return { ...{}, go: () => { SA().attack(X, "player"); } }; }],
  ["blocked", /ブロックされた時/, "A", async () => { await fresh(SA, (p) => { p("battle", "__X"); }); await fresh(SB, (p) => { p("battle", BLK); }); await waitSnap(SA, BLK); return { ...{ block: BLK }, go: () => { SA().attack(X, "player"); } }; }],
  ["atkd", /攻撃された時|相手のクリーチャーがこのクリーチャーを攻撃した時|相手のクリーチャーが自分を攻撃した時|相手のクリーチャーが攻撃する時|相手のクリーチャーが攻撃した時|バトルする時|バトルの後|バトルに(?:勝|負け)った時|相手のクリーチャーがタップ/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X", { tap: true }); }); await fresh(SA, (p) => { p("battle", ATK); }); const b = await waitSnap(SA, CUR); const a = SA().live.current.z.battle[0]; return { ...{}, go: () => { SA().attack(a, "creature", Math.max(0, b.findIndex((x) => x && x.n === CUR))); } }; }],
  ["block", /ブロックした時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { p("battle", ATK); }); await waitSnap(SB, ATK); await tick(400); const a = SA().live.current.z.battle[0]; return { ...{ block: CUR }, go: () => { SA().attack(a, "player"); } }; }],
  ["oAtkP", /相手のクリーチャーが攻撃する時|相手のクリーチャーが攻撃した時|ブレイクされた時|相手がシールドをブレイクした時|相手のクリーチャーがタップ|相手のクリーチャーが攻撃してブロックされなかった時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { p("battle", ATK); }); await tick(300); const a = SA().live.current.z.battle[0]; return { ...{}, go: () => { SA().attack(a, "player"); } }; }],
  ["oSum", /相手が(?:クリーチャーを)?召喚した時|相手がバトルゾーンに(?:自身の|、?そのターン最初の)?クリーチャーを出した時|相手のクリーチャーが(?:バトルゾーンに)?出た時|相手がクリーチャーを(?:バトルゾーンに)?出した時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { p("hand", ATK); }); await tick(1500); return { ...{}, go: () => { SA().useCard(SA().live.current.z.hand[0], "battle", "creature"); } }; }],
  ["oPut", /マナゾーンのカードをタップせずに(?:、?クリーチャー(?:またはクロスギア)?を)?(?:バトルゾーンに)?出(?:し)?た時|召喚以外の方法で|コストを支払わずに(?:バトルゾーンに)?出た時|相手のクリーチャーが(?:バトルゾーンに)?出た時|相手がクリーチャーを(?:バトルゾーンに)?出した時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { p("hand", ATK); }); await tick(1500); const h = SA().live.current.z.hand[0]; return { ...{}, go: () => { SA().queue(SA().selfPutOut(h, { to: "battle", from: "hand" })); } }; }],
  ["oSpell", /相手が(?:自身のターン中に|手札から)?呪文を唱えた時|相手がカードを実行した時|相手がクリーチャーまたは呪文を実行した時|各ターン、相手がはじめて、クリーチャーまたは呪文を実行した時|相手が自身の手札からカードを使った時|相手が(?:クリーチャーを召喚した時)?または呪文を唱えた時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { p("hand", SPL); }); await tick(1500); return { ...{}, go: () => { SA().useCard(SA().live.current.z.hand[0], "grave", "spell"); } }; }],
  ["oDraw", /相手が(?:カードを)?引いた時|相手がカードを引くたび/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, () => {}); await tick(1500); return { ...{}, go: async () => { SA().setTmpMv(true); await tick(300); SA().draw(1); /* 12-27：対戦中に手で引くのは臨時の間だけ */ } }; }],
  ["bpow", /バトルしている相手(?:の)?クリーチャーのパワーを/, "A", async () => { await fresh(SA, (p) => { p("battle", "__X"); }); await fresh(SB, (p) => { p("battle", MID, { tap: true }); }); const b = await waitSnap(SA, MID); return { ...{}, go: () => { SA().attack(X, "creature", Math.max(0, b.findIndex((x) => x && x.n === MID))); } }; }],
  ["oBatW", /自分の(?:他の)?[^、。「」]{1,16}?が(?:攻撃して、?)?バトル(?:に勝った|する)時/, "A", async () => { await fresh(SA, (p) => { p("battle", "__X"); p("battle", SUBA); }); await fresh(SB, (p) => { p("battle", W, { tap: true }); }); const b = await waitSnap(SA, W); const a0 = SA().live.current.z.battle.find((x) => x !== X); return { ...{}, go: () => { SA().attack(a0, "creature", Math.max(0, b.findIndex((x) => x && x.n === W))); } }; }],
  ["oBatL", /自分の(?:他の)?[^、。「」]{1,16}?が(?:攻撃して、?)?バトル(?:に負けた|する)時/, "A", async () => { await fresh(SA, (p) => { p("battle", "__X"); p("battle", SUBA); }); await fresh(SB, (p) => { p("battle", BIG, { tap: true }); }); const b = await waitSnap(SA, BIG); const a0 = SA().live.current.z.battle.find((x) => x !== X); return { ...{}, go: () => { SA().attack(a0, "creature", Math.max(0, b.findIndex((x) => x && x.n === BIG))); } }; }],
  ["oUnblk", /自分の(?:他の)?[^、。「」]{1,16}?が(?:相手プレイヤーを)?攻撃して、?ブロックされなかった時|自分の(?:他の)?[^、。「」]{1,16}?が(?:相手の)?シールドをブレイクした時/, "A", async () => { await fresh(SA, (p) => { p("battle", "__X"); p("battle", SUBA); }); await fresh(SB, () => {}); await tick(300); const a0 = SA().live.current.z.battle.find((x) => x !== X); return { ...{}, go: () => { SA().attack(a0, "player"); } }; }],
  ["oBlocked", /自分の(?:他の)?[^、。「」]{1,16}?が(?:攻撃して、?)?ブロックされた時/, "A", async () => { await fresh(SA, (p) => { p("battle", "__X"); p("battle", SUBA); }); await fresh(SB, (p) => { p("battle", BLK); }); await waitSnap(SA, BLK); const a0 = SA().live.current.z.battle.find((x) => x !== X); return { block: BLK, go: () => { SA().attack(a0, "player"); } }; }],
  ["oAtkd", /自分の(?:他の)?[^、。「」]{1,16}?が攻撃された時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); p("battle", SUBA, { tap: true }); }); await fresh(SA, (p) => { p("battle", BIG); }); const b = await waitSnap(SA, SUBA); const a = SA().live.current.z.battle[0]; return { ...{}, go: () => { SA().attack(a, "creature", Math.max(0, b.findIndex((x) => x && x.n === SUBA))); } }; }],
  ["oDes", /相手のクリーチャーが(?:はじめて)?破壊された時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { p("battle", ATK); p("battle", W); }); await fresh(SB, (p) => { p("battle", "__X"); p("battle", BIG, { tap: true }); }); const b = await waitSnap(SA, BIG); const a = SA().live.current.z.battle[0]; return { ...{}, go: () => { SA().attack(a, "creature", Math.max(0, b.findIndex((x) => x && x.n === BIG))); } }; }],
  ["oDisc", /相手が(?:自分)?自身の手札を(?:\d+枚)?捨てた時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { for (let i = 0; i < 4; i++) p("hand", W); }); await tick(1500); return { ...{}, go: () => { SA().change("点検：手札を1枚捨てる", (s2) => { const h = s2.z.hand[0]; s2.z.hand = s2.z.hand.slice(1); s2.z.grave.push(h); s2.discN = (s2.discN || 0) + 1; s2.discT = (s2.discT || 0) + 1; }); } }; }],
  ["oManaIn", /相手が自身の山札からカードをマナゾーンに置いた時|相手の山札または墓地から、カードがマナゾーンに置かれた時|相手のマナゾーンに、手札以外のどこからでもカードが置かれた時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { for (let i = 0; i < 4; i++) p("hand", W); }); await tick(1500); return { ...{}, go: () => { SA().change("点検：山札の上をマナへ", (s2) => { const d = s2.z.deck.shift(); s2.z.mana.push(d); s2.cards[d] = { ...s2.cards[d], up: true }; }); } }; }],
  ["oShOut", /カードが相手のシールドゾーンを離れた時|相手のシールドが離れた時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { for (let i = 0; i < 4; i++) p("hand", W); }); await tick(1500); return { ...{}, go: () => { SA().change("点検：シールドを手札へ", (s2) => { s2.z.hand.push(s2.z.shield.shift()); }); } }; }],
  ["oShIn", /カードが相手のシールドゾーンに置かれた時|相手のカードがシールドゾーンに加えられた時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { for (let i = 0; i < 4; i++) p("hand", W); }); await tick(1500); return { ...{}, go: () => { SA().change("点検：山札の上をシールドへ", (s2) => { s2.z.shield.push(s2.z.deck.shift()); }); } }; }],
  ["oTurnDraw", /相手が自身のターンに最初のカードを引いた時|いずれかのプレイヤーが自身のターンに最初のカードを引いた時/, "A", async () => { await fresh(SA, (p) => { p("battle", "__X"); }); await fresh(SB, () => {}); await tick(1500); return { ...{}, go: () => { SA().endTurn(); } }; }], // 12-24 夜：相手のターンのはじめのドロー（自分のターンを終えて、相手のターンへ）
  ["oTurnStart", /(?:^|、|:|：|または)相手のターンのはじめに、/, "A", async () => { await fresh(SA, (p) => { p("battle", "__X"); }); await fresh(SB, (p) => { p("battle", W); p("battle", W); }); await tick(1500); return { ...{}, go: () => { SA().endTurn(); } }; }], // 12-24 夜：相手のターンのはじめに（自分の場のカード）
  // 12-24 夜：相手の「クリーチャーが出る時、かわりに〜に置く」（キャディ・ビートルなど）。A がクリーチャーを出し、出なかったことで何も働かないかを見る
  ["oEnterRepl", /(?:出る|出す)時、[^。\n]{0,60}かわりに/, "B", async () => {
    const ERC = process.env.ERC || "アクア・ハルカス";
    await fresh(SB, (p) => { p("battle", "__X"); p("battle", "ファニー・クロウラー"); p("battle", "ガンリキ・インディゴ・カイザー"); });
    await fresh(SA, (p) => { p("battle", "アクア・ベララー"); p("hand", ERC); if (process.env.ERBASE) p("battle", process.env.ERBASE); });
    SA().change("点検：マナを2枚に", (s) => { s.z.mana = s.z.mana.slice(0, 2); });
    await waitSnap(SA, CUR); await tick(1200);
    return { ...{}, go: () => { const L0 = SA().live.current; const h = L0.z.hand.find((y) => L0.cards[y].n === ERC); ER.id = h; ER.h0 = SA().hist.entries.length; ER.hb0 = SB().hist.entries.length; const GO = process.env.ERGO || "use";
      if (GO === "use") SA().useCard(h, "battle", "creature", { label: "点検", cost: 0 });
      else if (GO === "put") SA().queue(SA().selfPutOut(h, { to: "battle", from: "hand" }));
      else if (GO === "evo") { const b0 = L0.z.battle.find((y) => L0.cards[y].n === process.env.ERBASE); ER.base = b0; SA().useCard(h, "battle", "creature", { label: "点検", cost: 0, evoDone: true, evo: [b0] }); }
      else if (GO === "inv") { const b0 = L0.z.battle.find((y) => L0.cards[y].n === process.env.ERBASE); ER.base = b0; SA().attack(b0, "player"); try { SA().useAtk(h, "invade"); } catch (e) { ER.pressed = ["err " + e.message]; } }
      else if (GO === "atk") { const b0 = L0.z.battle.find((y) => L0.cards[y].n === process.env.ERBASE); ER.base = b0; SA().attack(b0, "player"); setTimeout(async () => { for (let i = 0; i < 8; i++) { const bt = btnsOf(A.el).find((x) => /侵略|革命チェンジ/.test(x.textContent) && !/しない|使わない/.test(x.textContent)); if (bt) { click(bt); ER.pressed = (ER.pressed || []).concat(bt.textContent.trim().slice(0, 30)); } await tick(300); const bt2 = btnsOf(A.el).find((x) => new RegExp(ERC.slice(0, 4)).test(x.textContent)); if (bt2 && i > 0) { click(bt2); } await tick(300); } }, 600); }
      else if (GO === "mek") { SA().change("点検：山札の上に置く", (s) => { s.z.hand = s.z.hand.filter((y) => y !== h); s.z.deck.unshift(h); }); SA().queue([SA().mkEff(L0.z.battle[0], "点検：山札の上を見て出す", [{ k: "look", n: 1, may: false }, { k: "pick", from: "look", n: 1, upTo: false, may: true, to: "battle", f: {}, cond: "点検" }, { k: "rest", to: "deck", bottom: true }], "point")]); setTimeout(() => { try { SA().fxDo([h]); } catch { /* なし */ } }, 900); }
      else if (GO === "grave") { SA().change("点検：墓地に置く", (s) => { s.z.hand = s.z.hand.filter((y) => y !== h); s.z.grave.push(h); }); SA().queue([SA().mkEff(L0.z.battle[0], "点検：墓地から出す", [{ k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "battle", f: {}, cond: "点検" }], "point")]); setTimeout(() => { try { SA().fxDo([h]); } catch { /* なし */ } }, 900); }
    } };
  }],
  // 12-24 夜：7777777（相手は好きな順序で山札の下に置く）：A が唱えた形で B に送り、B が4枚の順番を選べるか
  ["oS7", /相手は好きな順序で山札の下に置く/, "B", async () => {
    await fresh(SB, (p) => { p("battle", "予言者クルト"); });
    await fresh(SA, () => {});
    await tick(1500);
    return { ...{}, go: async () => {
      SA().vsSend({ t: "s7top", n: 3, by: "7777777" });
      await tick(1500);
      const LB = SB().live.current; const kr = LB.z.battle.find((y) => LB.cards[y].n === "予言者クルト"); const K = parseInt(LB.cards[kr].c.k, 10);
      ER.s7 = { look: LB.z.look.slice() };
      SA().vsSend({ t: "s7do", cost: K, costs: [K], by: "7777777" });
      await tick(1500);
      const L1 = SB().live.current; ER.s7.look2 = L1.z.look.slice(); ER.s7.btn = btns(B.el).filter((t) => /戻す/.test(t));
      const want = [...L1.z.look].reverse(); // 並びを逆にして選ぶ
      const f = SB().fxRef.current; if (f) { SB().setF({ ...f, sel: want }); await tick(200); }
      const bt = btnsOf(B.el).find((x) => /^この順で下に戻す/.test(x.textContent.trim())); if (bt) { click(bt); await tick(600); }
      const L2 = SB().live.current; ER.s7.want = want; ER.s7.bottom = L2.z.deck.slice(-want.length); ER.s7.kr = kr; ER.s7.krZone = Object.keys(L2.z).find((z) => L2.z[z].includes(kr));
    } };
  }],
  // 12-24 夜：「相手は（選ばれたカードを）好きな順序で山札の下に置く」：A が B のクリーチャー2体を選んで山札の下へ。B が順番を選べるか
  ["oOrd", /相手は(?:それ|それら|選ばれたカード)(?:のカード)?を、?好きな順序で/, "B", async () => {
    await fresh(SB, (p) => { p("battle", "予言者クルト"); p("battle", "A・ザラシー"); });
    await fresh(SA, () => {});
    const b = await waitSnap(SA, "A・ザラシー"); await tick(800);
    return { ...{}, go: async () => {
      const i1 = b.findIndex((x) => x && x.n === "予言者クルト"), i2 = b.findIndex((x) => x && x.n === "A・ザラシー");
      SA().vsSend({ t: "act", by: CUR, text: "相手はそれらを好きな順序で山札の下に置く", who: "me", zone: "battle", n: 2, upTo: false, may: false, to: "deck", bottom: true, f: {}, cond: "カード", idx: [i1, i2], names: ["予言者クルト", "A・ザラシー"] });
      await tick(4000);
      const L1 = SB().live.current; ER.o = { look: L1.z.look.map((y) => L1.cards[y].n) };
      const want = [...L1.z.look].reverse();
      const f = SB().fxRef.current; if (f) { SB().setF({ ...f, sel: want }); await tick(200); }
      const bt = btnsOf(B.el).find((x) => /^この順で下に戻す/.test(x.textContent.trim())); if (bt) { click(bt); await tick(600); }
      const L2 = SB().live.current; ER.o.want = want; ER.o.bottom = L2.z.deck.slice(-want.length);
    } };
  }],
  // 12-24 夜：ord の印がついた山札の下へ送る効果（2回に分けて届く・相手が自分で置く h3）：置かれる側がまとめて順番を選べるか
  ["oOrd2", /相手は[^。]{0,80}好きな順序で[^。]{0,8}山札の(?:一番)?下/, "B", async () => {
    await fresh(SB, (p) => { p("battle", "予言者クルト"); p("battle", "A・ザラシー"); p("battle", "うごめく者ボーン・グール"); });
    await fresh(SA, () => {});
    const b = await waitSnap(SA, "うごめく者ボーン・グール"); await tick(800);
    return { ...{}, go: async () => {
      const i1 = b.findIndex((x) => x && x.n === "予言者クルト"), i2 = b.findIndex((x) => x && x.n === "A・ザラシー");
      const H3 = process.env.ORDH3;
      if (process.env.ORDC7) { SA().vsSend({ t: "act", by: CUR, text: "", who: "none", zone: "battle", n: 0, to: "none", special: "c7", rop: "steps", ord: true, f: {}, steps: [{ k: "pick", from: "battle", n: 2, upTo: false, may: false, to: "deck", bottom: true, f: {}, cond: "自分のカード" }], idx: null, names: null }); await tick(1500); const LB = SB().live.current; const pk = LB.z.battle.filter((y) => ["予言者クルト", "A・ザラシー"].includes(LB.cards[y].n)); try { SB().fxDo(pk); } catch { /* なし */ } }
      else if (H3) SA().vsSend({ t: "act", by: CUR, text: "相手は自身のクリーチャーをすべて山札の下に置く", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, ord: true, steps: [{ k: "all", from: "battle", to: "deck", bottom: true, tap: false, may: false, f: { max: 5, notColorless: true }, cond: "コスト5以下の無色ではないエレメント" }], f: {}, cond: "", idx: null, names: null });
      else {
        SA().vsSend({ t: "act", by: CUR, text: "相手のクリーチャーを1体選び、持ち主の山札の一番下に置く", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "deck", bottom: true, ord: true, f: {}, cond: "クリーチャー", idx: [i1], names: ["予言者クルト"] });
        await tick(300);
        SA().vsSend({ t: "act", by: CUR, text: "相手のクリーチャーを1体選び、持ち主の山札の一番下に置く", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "deck", bottom: true, ord: true, f: {}, cond: "クリーチャー", idx: [Math.max(0, i2 - 1)], names: ["A・ザラシー"] });
      }
      await tick(4500);
      const L1 = SB().live.current; ER.o = { look: L1.z.look.map((y) => L1.cards[y].n), btn: btns(B.el).filter((t) => /戻す/.test(t)), fx: SB().fxRef.current && SB().fxRef.current.name, dbg: w.__ordDbg, hist: SB().hist.entries.slice(-5).map((e) => e.label.slice(0, 70)) };
      const want = [...L1.z.look].reverse();
      const f = SB().fxRef.current; if (f) { SB().setF({ ...f, sel: want }); await tick(200); }
      const bt = btnsOf(B.el).find((x) => /^この順で下に戻す/.test(x.textContent.trim())); if (bt) { click(bt); await tick(600); }
      const L2 = SB().live.current; ER.o.want = want; ER.o.bottom = L2.z.deck.slice(-want.length);
    } };
  }],
  // 12-24 夜：「相手のターンの終わりに、相手のタップしているクリーチャーがなければ」（PP-「P」）：A がターンを終える。A のクリーチャーのタップの状態で決まる（B の自分のクリーチャーがタップしていても関係ない）
  ["oTurnEndTap", /相手のターンの終わりに、相手の(?:タップ|アンタップ)しているクリーチャーがなければ/, "B", async () => {
    const atap = !!process.env.ATAP;
    await fresh(SB, (p) => { p("battle", "__X"); p("battle", "予言者クルト", { tap: true }); });
    await fresh(SA, (p) => { p("battle", "A・ザラシー", { tap: atap }); });
    await waitSnap(SB, "A・ザラシー"); await tick(1500);
    return { ...{}, go: () => { SA().endTurn(); } };
  }],
  ["oDraw2", /相手がカードを(\d+)枚引いた時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { for (let i = 0; i < 4; i++) p("hand", W); }); await tick(1500); return { ...{}, go: async () => { SA().setTmpMv(true); await tick(300); SA().draw(2); } }; }],
  ["oPutG", /手札以外(?:のどこからでも|から)(?:バトルゾーンに)?出た時|召喚以外の方法で|コストを支払わずに(?:クリーチャー|エレメント)?を?(?:バトルゾーンに)?出(?:し)?た時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { p("grave", ATK); }); await tick(1500); const g = SA().live.current.z.grave.slice(-1)[0]; return { ...{}, go: () => { SA().queue(SA().selfPutOut(g, { to: "battle", from: "grave" })); } }; }],
  // 12-24 夜：相手が選んだ時：相手の画面から「このクリーチャーを選んでタップする」効果を送る（効果の送り方は SoloPlay の vsOact と同じ）
  ["oSel", /相手が(?:この|自分の)クリーチャーを選んだ時|相手の呪文またはカードの効果によって、相手がこのクリーチャーを選んだ時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, () => {}); const b = await waitSnap(SA, CUR); await tick(800); const i = Math.max(0, b.findIndex((x) => x && x.n === CUR)); return { ...{}, go: () => { SA().vsSend({ t: "act", by: "点検の呪文", text: "相手のクリーチャーを1体選び、タップする。", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "tap", f: {}, cond: "クリーチャー", spell: true, idx: [i], names: [CUR] }); } }; }],
  ["oTapped", /相手の呪文の効果またはクリーチャーの能力によって、自分のクリーチャーがタップした時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, () => {}); const b = await waitSnap(SA, CUR); await tick(800); const i = Math.max(0, b.findIndex((x) => x && x.n === CUR)); return { ...{}, go: () => { SA().vsSend({ t: "act", by: "点検の呪文", text: "相手のクリーチャーを1体選び、タップする。", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "tap", f: {}, cond: "クリーチャー", spell: true, idx: [i], names: [CUR] }); } }; }], // 12-24 夜：獣軍隊 シュパック
  // 12-24 夜：相手がS・トリガーを使った時：相手の画面の記録に「S・トリガー：」が入ると数える（SoloPlay の useTrigger と同じ書き方）
  ["oStrig", /相手(?:は、?|が、?)(?:自分自身の|自身の)?(?:シールドの)?「S・トリガー」(?:を持つカード|能力)?を使(?:った|う)時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { p("hand", SPL); }); await tick(1500); return { ...{}, go: () => { SA().change("S・トリガー：《ガード・グリップ》を使う（点検）", () => {}); } }; }],
  // 12-24 夜：相手の文明・多色・大きいコスト・文明つきの破壊
  ["oSpellC", /相手が(?:光|水|闇|火|自然)(?:または(?:光|水|闇|火|自然))?の呪文を唱えた時/, "B", async () => { const cv = (lines(withText(CUR)).join("\n").match(/相手が(光|水|闇|火|自然)/) || [])[1]; const sp = { 光: "エンジェル・ソング", 水: "ガード・グリップ", 闇: "大罪より生まれし果実", 火: "“魔神轟怒”万軍投", 自然: "超GR・チャージャー" }[cv]; await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { p("hand", sp); }); await tick(1500); return { ...{}, go: () => { SA().useCard(SA().live.current.z.hand[0], "grave", "spell"); } }; }],
  ["oMulti", /相手の多色クリーチャーが(?:バトルゾーンに)?出た時|他の多色のクリーチャーがバトルゾーンに出た時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { p("hand", "ツッコミパンダ・ディス"); }); await tick(1500); const h = SA().live.current.z.hand[0]; return { ...{}, go: () => { SA().queue(SA().selfPutOut(h, { to: "battle", from: "hand" })); } }; }],
  ["oBig", /マナゾーン(?:にある|の)カードの枚数よりコスト(?:が|の)大きいクリーチャーを(?:バトルゾーンに)?出した時/, "B", async () => { await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { p("hand", "D2J ジェルヴィス"); }); await tick(1500); const h = SA().live.current.z.hand[0]; return { ...{}, go: () => { SA().queue(SA().selfPutOut(h, { to: "battle", from: "hand" })); } }; }],
  ["oDesC", /相手の(?:光|水|闇|火|自然)(?:または(?:光|水|闇|火|自然))?のクリーチャーが破壊された時/, "B", async () => { const cv = (lines(withText(CUR)).join("\n").match(/相手の(光|水|闇|火|自然)/) || [])[1]; const at = { 光: "予言者クルト", 水: "A・ザラシー", 闇: "うごめく者ボーン・グール", 火: "“LES”のスパナ", 自然: "お宝猫ニャンジロー" }[cv]; await fresh(SB, (p) => { p("battle", "__X"); }); await fresh(SA, (p) => { p("battle", at); p("battle", W); }); await fresh(SB, (p) => { p("battle", "__X"); p("battle", BIG, { tap: true }); }); const b = await waitSnap(SA, BIG); const a = SA().live.current.z.battle[0]; return { ...{}, go: () => { SA().attack(a, "creature", Math.max(0, b.findIndex((x) => x && x.n === BIG))); } }; }],
];
// 担当 tsweep（12-24・主語がほかのクリーチャー）：「自分の（他の）〜が攻撃して〜時」などは、主語に合う文のないクリーチャーを攻撃役にする
const CIVS = ["光", "水", "闇", "火", "自然"];
const subjOf = (ls) => { for (const l of ls) { const m = l.match(/(?:^|、)(?:各ターン(?:に[1一]度)?、)?(?:このクリーチャー、?または)?自分の(?:他の)?([^、。「」]{1,16}?)が(?:相手プレイヤーを)?(?:攻撃して、?)?(?:バトルに勝った|バトルに負けた|バトルする|ブロックされた|ブロックされなかった|シールドをブレイクした|攻撃された)時/); if (m) return m[1]; } return null; };
const pickSub = (word, minP) => {
  const w0 = String(word || "クリーチャー").replace(/・クリーチャー$/, "");
  const civ = CIVS.find((v) => new RegExp(`^${v}の(?:クリーチャー)?$`).test(w0));
  const cm = w0.match(/^(コスト|パワー)(\d+)以上のクリーチャー$/);
  const fit = (c) => /クリーチャー/.test(c.t || "") && !/進化|サイキック|GR|ドラグハート|NEO/.test(c.t || "") && !c.b && +(c.p || 0) >= minP && (cm ? +((cm[1] === "コスト" ? c.k : c.p) || 0) >= +cm[2] : w0 === "クリーチャー" ? true : w0 === "多色クリーチャー" ? (c.c || []).length > 1 : civ ? (c.c || []).length === 1 && c.c[0] === civ : (c.r || []).some((r) => r.includes(w0)));
  const hits = list.filter(fit);
  return (hits.find((c) => !String((texts[c.n] || [""])[0]).trim()) || hits.find((c) => !/時、|攻撃できない|ブロッカー/.test(String((texts[c.n] || [""])[0]))) || {}).n || null;
};
let SUBA = null;
const names = process.env.NAMESFILE ? JSON.parse(fs.readFileSync(process.env.NAMESFILE, "utf8")) : String(process.env.NAMES || "").split(",").filter(Boolean);
const FROM = +(process.env.FROM || 0), TO = +(process.env.TO || names.length);
const out = fs.createWriteStream(process.env.OUT || "/tmp/vs-out.jsonl");
const t0 = Date.now();
for (const n of names.slice(FROM, TO)) {
  CUR = n; const card = withText(n); if (!card) continue;
  const ls = lines(card); const r = { n, t: {}, e: {} };
  { const sw = subjOf(ls.map((l) => l.replace(/^[^、。]{1,12}[：−-]/, ""))); SUBA = sw ? pickSub(sw, 1000) : null; if (sw && !SUBA) r.t.subj = "nofit"; }
  for (const [key, rx, side, run] of T) {
    const ex = ls.filter((l) => rx.test(l) && (key === "oEnterRepl" || !/かわりに/.test(l))).length; if (!ex) continue;
    if (process.env.ONLYK && key !== process.env.ONLYK) continue;
    if (key === "block" && !/ブロッカー/.test(ls.join("\n"))) { r.t[key] = "noblocker"; continue; }
    if (/^o(?:BatW|BatL|Unblk|Blocked|Atkd)$/.test(key) && !SUBA) continue;
    if (process.env.ONLYO && !/^o(?:BatW|BatL|Unblk|Blocked|Atkd)$/.test(key)) continue;
    X = `x${++XN}`;
    // fresh の "__X" をこのカードにする
    const S0 = side === "A" ? SA : SB;
    const orig = S0().change;
    try {
      clearSide(SA); clearSide(SB);
      w.__dmlogSweepPut = { side, X, card };
      const ee = errs.length;
      w.__dmlogSweepLog = []; w.__dmlogSweepSeen = new Set();
      const o = await run();
      await tick(200); clearSide(SA); clearSide(SB);
      w.__dmlogSweepLog = []; w.__dmlogSweepSeen = new Set(); // 盤面づくりで入ったものは数えない
      w.__dmlogVsMsgs = [];
      if (process.env.ERGO === "inv") await tick(1500); // 盤面づくりで誘発した効果を、相手が片づけて知らせるまで（ターンの人の効果が先：101.4）。すぐ攻撃すると止められる
      await o.go();
      const ok = await settle(o);
      await tick(150);
      r.e[key] = ex; r.t[key] = count();
      if (key === "oTurnEndTap") { const f = SB().fxRef.current; r.pp = { step: f && f.steps && f.steps[f.i] && f.steps[f.i].k, name: f && f.name, btn: btns(B.el).filter((t) => !/^(?:一覧|⚔|対戦|ログ|ドロー|全アンタップ|ターン終了|×)/.test(t)).slice(-6), hist: SB().hist.entries.slice(-3).map((e) => e.label.slice(0, 60)) }; }
      if (key === "oOrd2") { r.ord = ER.o; const q = ER.o || {}; r.t[key] = q.want && q.want.length >= 2 && JSON.stringify(q.want) === JSON.stringify(q.bottom) ? 1 : 0; }
      if (key === "oOrd") { r.ord = ER.o; const q = ER.o || {}; r.t[key] = q.want && q.want.length === 2 && JSON.stringify(q.want) === JSON.stringify(q.bottom) ? 1 : 0; }
      if (key === "oS7") { r.s7 = ER.s7; const q = ER.s7 || {}; r.t[key] = q.want && q.bottom && JSON.stringify(q.want) === JSON.stringify(q.bottom) && q.krZone === "deck" ? 1 : 0; }
      if (key === "oEnterRepl") { const LA = SA().live.current, LB = SB().live.current; const zn = Object.keys(LA.z).find((z) => LA.z[z].includes(ER.id)) || "gone"; const effA = (w.__dmlogSweepLog || []).filter((e) => e.src !== X && e.kind !== "point").map((e) => `${(LA.cards[e.src] || LB.cards[e.src] || {}).n || e.src}:${e.kind}`); r.er = { zone: zn, base: ER.base ? [Object.keys(LA.z).find((z) => LA.z[z].includes(ER.base)), (LA.cards[ER.base] || {}).n, (LA.cards[ER.base] || {}).tap] : null, pressed: ER.pressed, btns: btns(A.el).slice(-8), effs: effA, histA: SA().hist.entries.slice(ER.h0).map((e) => e.label.slice(0, 90)), histB: SB().hist.entries.slice(ER.hb0).map((e) => e.label.slice(0, 90)), sumd: LA.cards[ER.id] && LA.cards[ER.id].sumd, sumN: LA.sumN, entCnt: LA.entCnt }; r.t[key] = zn !== "battle" && !effA.length ? 1 : 0; }
      if (key === "bpow") { const LB = SB().live.current; r.t[key] = LB.z.grave.some((g) => LB.cards[g] && LB.cards[g].n === MID) && SA().live.current.z.battle.includes(X) ? 1 : 0; } // パワーを下げて勝てたか（バトルの計算の中で処理するので、待機の数では見ない）
      { const L0 = (side === "A" ? SA : SB)().live.current; const zn = Object.keys(L0.z).find((z) => L0.z[z].includes(X)) || "gone"; (r.z = r.z || {})[key] = zn + (L0.cards[X] && L0.cards[X].tap ? ":tap" : ""); }
      if (process.env.LOGS) (r.l = r.l || {})[key] = [(w.__dmlogSweepLog || []).map((e) => `${e.src === X ? "X" : e.src}:${e.kind}:${(e.name || "").slice(0, 8)}`), SA().hist.entries.slice(-6).map((e) => e.label.slice(0, 70)), SB().hist.entries.slice(-6).map((e) => e.label.slice(0, 70)), w.__dmlogVsMsgs, (() => { try { const e = (side === "A" ? SA : SB)().effFor(X, "unblk"); return e ? e.steps.map((y) => y.k) : null; } catch (er) { return String(er.message); } })(), (side === "A" ? SA : SB)().live.current.z.battle];
      if (!ok && !(await drain())) (r.stuck = r.stuck || {})[key] = [...btns(A.el).slice(-6), "/", ...btns(B.el).slice(-6)];
      if (errs.length > ee) r.t[key] = `err:${errs.slice(ee, ee + 1).join("").slice(0, 160)}`;
    } catch (e) { r.t[key] = `err:${String(e && e.message).slice(0, 160)}`; }
    void orig;
  }
  out.write(JSON.stringify(r) + "\n");
}
await new Promise((ok) => out.end(ok));
L(`done ${TO - FROM} in ${Math.round((Date.now() - t0) / 1000)}s`);
process.exit(0);
