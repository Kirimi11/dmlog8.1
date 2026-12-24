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
{ let seed = 12345; Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); }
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
process.on("uncaughtException", (e) => { if (process.env.DBG) { try { const f = w.__dmlogSweep.fxRef.current; process.stderr.write(`CRASH fx=${f && f.name} i=${f && f.i} wait=${JSON.stringify((f && f.wait) || []).slice(0, 800)}\n`); } catch { /* なし */ } } fs.appendFileSync("/tmp/vs.log", "UNCAUGHT " + String((e && e.stack) || e).slice(0, 600) + "\n"); errs.push(`uncaught(${CUR}): ${String((e && e.stack) || e).split("\n").slice(0, 3).join(" ").slice(0, 300)}`); });
w.__dmlogSweepOn = true; if (process.env.DBGE) w.__dbgE = [];
w.__histMax = 4; w.__vsLog = (t) => fs.appendFileSync("/tmp/vs.log", t + "\n");
fs.writeFileSync("/tmp/vs.log", "start\n"); const { run2, act } = await import(process.env.BUNDLE); fs.appendFileSync("/tmp/vs.log", "imported\n");
const cards = JSON.parse(fs.readFileSync(path.join(pub, "cards.json"), "utf8"));
const texts = JSON.parse(fs.readFileSync(path.join(pub, "cards-text.json"), "utf8"));
const list = Array.isArray(cards) ? cards : Object.values(cards);
const withText = (n) => { const c = list.find((x) => x.n === n); if (!c) return null; const t = texts[n] || []; const o = { ...c, e: t[0] || "" }; if (c.b) o.b = c.b.map((b, i) => ({ ...b, e: t[i + 1] || "" })); return o; };
const FILL = ["予言者クルト", "A・ザラシー", "うごめく者ボーン・グール", "“LES”のスパナ", "お宝猫ニャンジロー"];
const SPELL = "偉大なる感謝";
const L = (...a) => fs.appendFileSync("/tmp/vs.log", a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ") + "\n");
import { setTimeout as nodeSleep } from "node:timers/promises";
const sleep = (ms) => nodeSleep(ms);
const tick = async (ms = 30) => { await sleep(ms); };
const rows = FILL.map((n) => ({ n, q: 8, c: withText(n) }));
fs.appendFileSync("/tmp/vs.log", "mount\n"); const [A, B] = await run2({ rowsA: rows, rowsB: rows, pass: "cpu:sweep1" });
const SA = () => w.__dmlogSweepBy.A, SB = () => w.__dmlogSweepBy.B;
const btns = (el) => [...el.querySelectorAll("button")].map((b) => b.textContent.trim()).filter(Boolean);
const press = async (el, re) => { const b = [...el.querySelectorAll("button")].find((x) => re.test(x.textContent.trim())); if (b) { b.click(); await tick(100); } return !!b; };
globalThis.IS_REACT_ACT_ENVIRONMENT = false; fs.appendFileSync("/tmp/vs.log", "mounted\n"); fs.appendFileSync("/tmp/vs.log", typeof nodeSleep + "\n"); await tick(500); fs.appendFileSync("/tmp/vs.log", "slept\n");
L("A", SA() && SA().vs, SA() && SA().vsPhase, btns(A.el).slice(0, 30).join("|"));
L("B", SB() && SB().vs, SB() && SB().vsPhase);
L(await press(A.el, /^対戦開始$/), await press(B.el, /^対戦開始$/));
await tick(3000);
for (const [n, S, X] of [["A", SA, A], ["B", SB, B]]) L(n, S().vsPhase, S().vsTurn, !!S().oppSnap, S().live.current.z.hand.length, S().live.current.z.shield.length, btns(X.el).slice(0, 25).join("|"));
const put = (S, n, z = "battle", tap = false) => { const id = `${n}${Math.random().toString(36).slice(2, 6)}`; S().change("点検：置く", (s) => { s.cards[id] = { id, n, c: withText(n), tap, up: true, under: [], bt: 0 }; s.z[z].push(id); }); return id; };
const a1 = put(SA, "A・ザラシー"); const b1 = put(SB, process.env.DEF || "アクア・シューター");
await tick(2500);
SA().attack(a1, "player");
await tick(2500);
await press(A.el, /^攻撃を通す/); await tick(2500);
L("Abtn", btns(A.el).slice(0, 40).join("|")); L("Bbtn", btns(B.el).slice(0, 40).join("|"));
const tx = (el) => (el.textContent.match(/[^。]{0,40}(?:攻撃|ブロック)[^。]{0,40}/g) || []).slice(0, 6);
L("Atxt", tx(A.el)); L("Btxt", tx(B.el));
L("B shields", SB().live.current.z.shield.length, "B hand", SB().live.current.z.hand.length);
L(errs.slice(0, 5));
process.exit(0);
