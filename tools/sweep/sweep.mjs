// 担当 tsweep（2026-12-24）：全カードを実際のエンジン（SoloPlay.jsx を jsdom で動かす）に通して、誘発の回数を数える。
// ユーザー「他に処理できていなかったり、先日の流れ星アーシュのような誘発していない効果はない」。
// 使い方：node tools/sweep/run-sweep.mjs（まとめて esbuild → この道具を何本かに分けて流す）。ここは1本分：
//   BUNDLE=まとめたファイル FROM=0 TO=500 OUT=結果.jsonl JSDOM=jsdom の場所 node tools/sweep/sweep.mjs
// 1枚ごとに盤面を作り直し、読み取った能力（abilParts）があるきっかけだけ試す：
//   summon（手札から召喚＝出た時）・put（効果で出す＝出た時）・spell（唱える）・attack（攻撃する時）・destroy（破壊された時）・leave（離れた時・手札へ）・castme（自分が呪文を唱えた時）
// 数えるもの：そのカードから待機に入った効果（queue）の数。0＝誘発しない・2以上＝二重・err＝例外
import fs from "node:fs";
import path from "node:path";
const REPO0 = () => new URL("../..", import.meta.url).pathname;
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
process.on("uncaughtException", (e) => { if (process.env.DBG) { try { const f = w.__dmlogSweep.fxRef.current; process.stderr.write(`CRASH fx=${f && f.name} i=${f && f.i} wait=${JSON.stringify((f && f.wait) || []).slice(0, 800)}\n`); } catch { /* なし */ } } errs.push(`uncaught(${CUR}): ${String((e && e.stack) || e).split("\n").slice(0, 3).join(" ").slice(0, 300)}`); });
w.__dmlogSweepOn = true; if (process.env.DBGE) w.__dbgE = [];
w.__histMax = 4;
const { run, act } = await import(process.env.BUNDLE);
const GL = { E: await import(path.join(REPO0(), "src/effects.js")), G: await import(path.join(REPO0(), "src/fx/glink.js")) }; // 12-24 夜：ゴッドのリンク相手を探す
const cards = JSON.parse(fs.readFileSync(path.join(pub, "cards.json"), "utf8"));
const texts = JSON.parse(fs.readFileSync(path.join(pub, "cards-text.json"), "utf8"));
const list = Array.isArray(cards) ? cards : Object.values(cards);
const withText = (n) => { const c = list.find((x) => x.n === n); if (!c) return null; const t = texts[n] || []; const o = { ...c, e: t[0] || "" }; if (c.b) o.b = c.b.map((b, i) => ({ ...b, e: t[i + 1] || "" })); return o; };
const FILL = ["予言者クルト", "A・ザラシー", "うごめく者ボーン・グール", "“LES”のスパナ", "お宝猫ニャンジロー"];
const SPELL = "偉大なる感謝";
const rows = FILL.map((n) => ({ n, q: 8, c: withText(n) }));
const { el } = await run({ rows });
let BTN0 = new Set();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tick = async (ms = 30) => { await act(async () => { await sleep(ms); }); };
await tick(600);
const S = () => w.__dmlogSweep;
BTN0 = new Set([...el.querySelectorAll("button")].map((b) => b.textContent.trim()));
if (!S()) { console.log("NO HOOK"); process.exit(2); }
const fill = {};
let k = 0;
const mk = (n, extra = {}) => { const id = `f${k++}`; fill[id] = { id, n, c: withText(n), tap: false, up: true, under: [], ...extra }; return id; };
const base = { deck: [], hand: [], battle: [], mana: [], shield: [], grave: [], hyper: [], gr: [], look: [], use: [], abyss: [] };
for (let i = 0; i < 20; i++) base.deck.push(mk(FILL[i % 5], { up: false }));
for (let i = 0; i < 12; i++) base.mana.push(mk(FILL[i % 5]));
for (let i = 0; i < +(process.env.SHIELDS || 5); i++) base.shield.push(mk(FILL[i % 5], { up: false }));
for (let i = 0; i < 2; i++) base.grave.push(mk(FILL[i]));
for (let i = 0; i < 2; i++) base.battle.push(mk(FILL[i + 2], { bt: 1 }));
const spellId = mk(SPELL);
const hcr = mk(FILL[4]);
const hcr2 = mk(FILL[4]); // 担当 tsweep（12-24・回数の点検）：2体目に召喚するクリーチャー
// 担当 tsweep：「自分のドラゴンが出た時」などの点検用に、その言葉に合うクリーチャー（文のないものを先に）を選ぶ
const CIVS = ["光", "水", "闇", "火", "自然"];
const pickFill = (word) => {
  const w0 = String(word || "").replace(/・クリーチャー$/, "");
  const cand = list.filter((c) => /クリーチャー/.test(c.t || "") && !/進化|サイキック|GR|ドラグハート|NEO/.test(c.t || "") && !c.b);
  const civ = CIVS.find((v) => new RegExp(`^${v}の(?:クリーチャー)?$`).test(w0));
  const cm = w0.match(/^(コスト|パワー)(\d+)(以上|以下)の(?:クリーチャー)?$/);
  const both = w0.match(/^((?:光|水|闇|火|自然))と((?:光|水|闇|火|自然))を両方持つクリーチャー$/);
  const orc = w0.match(/^((?:光|水|闇|火|自然)(?:または(?:光|水|闇|火|自然))+)の(?:クリーチャー)?$/); // 「光または水のクリーチャー」
  const orv = orc ? CIVS.filter((v) => orc[1].includes(v)) : null;
  const fit = (c) => (both ? (c.c || []).includes(both[1]) && (c.c || []).includes(both[2]) : w0 === "無色クリーチャー" ? !(c.c || []).length || (c.c || []).includes("無色") : orv ? (c.c || []).length === 1 && orv.includes(c.c[0]) : cm ? (cm[3] === "以下" ? +((cm[1] === "コスト" ? c.k : c.p) || 0) <= +cm[2] : +((cm[1] === "コスト" ? c.k : c.p) || 0) >= +cm[2]) : w0 === "多色クリーチャー" ? (c.c || []).length > 1 : civ ? (c.c || []).length === 1 && c.c[0] === civ : (c.r || []).some((r) => r.includes(w0)));
  const hits = cand.filter(fit);
  const plain = hits.filter((c) => !String((texts[c.n] || [""])[0]).trim());
  const c = plain[0] || hits.find((c) => !/出た時|破壊|攻撃する時|離れた時/.test(String((texts[c.n] || [""])[0]))) || null;
  return c ? withText(c.n) : null;
};
let HCRC = null;
let EVOH = null;
let HCRP = null; // 12-24 夜：ゴッドのリンク相手
let EVOB = []; // 担当 tsweep（進化）：進化元の候補（同じ種族・文明のクリーチャー） // この点検で使う「ほかのクリーチャー」（なければ自然の文なし） // 手札のクリーチャー（ほかのカードがきっかけの点検で召喚する）
const klt = mk(FILL[0]); // 光のクリーチャー（与える能力の点検用）
const reset = async (card, zone, extra = {}) => {
  await act(async () => { S().setF(null); S().clearUI(); });
  await act(async () => {
    S().change("点検：盤面を作り直す", (s) => {
      s.cards = { ...JSON.parse(JSON.stringify(fill)), [X]: { id: X, n: card.n, c: card, tap: false, up: true, under: [], bt: 1, ...extra } };
      s.z = JSON.parse(JSON.stringify(base));
      if (zone === "deckTop") s.z.deck.unshift(X);
      else if (zone) s.z[zone].push(X);
      s.z.hand.push(spellId, hcr);
      if (process.env.ONLY === "once" || process.env.ONLY === "more") s.z.hand.push(hcr2);
      if (process.env.ONLY === "evo" && EVOB.length) EVOB.forEach((c0, i) => { const h = base.battle[i]; if (h) s.cards[h] = { ...s.cards[h], n: c0.n, c: c0 }; });
      if (extra && extra.twin) { s.cards[X + "b"] = { ...s.cards[X], id: X + "b" }; s.z.battle.push(X + "b"); } // 同じカードをもう1体（回数はクリーチャー1体ごと）
      if (HCRP) s.cards[base.battle[0]] = { ...s.cards[base.battle[0]], n: HCRP.n, c: HCRP };
      if (EVOH) { s.cards[hcr] = { ...s.cards[hcr], n: EVOH[0].n, c: EVOH[0] }; s.cards[base.battle[0]] = { ...s.cards[base.battle[0]], n: EVOH[1].n, c: EVOH[1] }; } // 12-24 夕方：手札の進化クリーチャーと進化元
      if (HCRC) for (const h of [hcr, hcr2, base.battle[0], base.battle[1]]) s.cards[h] = { ...s.cards[h], n: HCRC.n, c: HCRC };
      // 前のカードで残った数え（このターンの攻撃の数・引いた数・出た数など）を消す：盤面の入れ物を作り直す
      for (const k0 of Object.keys(s)) if (!["cards", "z"].includes(k0)) delete s[k0];
      Object.assign(s, { turn: 3, first: true, lookFrom: null, lookUp: true, opp: 5, win: 0, tmp: [], atk: null, oppAtk: null });
    });
    await sleep(5);
  });
  await act(async () => { S().setF(null); });
  // 盤面を作り直したこと自体で「出た時」などが働き、「各ターンに1度」を使ってしまうので、その記録と待ちの効果を消す
  try { S().onceRef.current.clear(); S().pendRef.current = []; if (S().allyOnceRef) S().allyOnceRef.current = {}; if (S().frRef) S().frRef.current = {}; } catch { /* なし */ }
  w.__dmlogSweepLog = [];
  w.__dmlogSweepSeen = new Set();
};
const count = (mode) => (w.__dmlogSweepLog || []).filter((e) => (e.src === X || e.src === X + "b") && (!mode || mode === "*" || e.kind === mode)).length;
const FROM = +(process.env.FROM || 0), TO = +(process.env.TO || 1e9);
const names = (process.env.NAMES ? process.env.NAMES.split(",") : JSON.parse(fs.readFileSync(process.env.NAMESFILE || path.join(REPO, "tools/sweep/names.json"), "utf8"))).slice(FROM, TO);
const out = fs.createWriteStream(process.env.OUT || "/tmp/sweep.jsonl");
const isSp = (c) => [c, ...(c.b || [])].some((f) => /呪文/.test(f.t || "")) && ![c, ...(c.b || [])].some((f) => /クリーチャー/.test(f.t || ""));
const allTx2 = (c) => [c, ...(c.b || [])].map((f) => f.e || "").join("\n");
const isCr = (c) => [c].some((f) => /クリーチャー|^タマシード$/.test(f.t || "")); // タマシードも出た時を持つので同じに試す
const t0 = Date.now();
for (const n of names) {
  const card = withText(n);
  CUR = n;
  X = `x${++XN}`;
  HCRC = null;
  EVOB = process.env.ONLY === "evo" && card ? [...(card.r || []).slice(0, 2).map((x) => pickFill(x)), pickFill(`${(card.c || [])[0]}のクリーチャー`)].filter(Boolean) : [];
  if (!card) continue;
  const r = { n, t: {} };
  const LOGS = {};
  const e0 = errs.length;
  const has = (mode) => { try { return S().abilParts(X, mode).length > 0; } catch (e) { return false; } };
  const tryT = async (key, zone, mode, fn, extra, after, cmode, expO) => { if (process.env.TK) fs.appendFileSync(process.env.TK, `${card.n} ${key}\n`);
    try {
      await reset(card, zone, extra);
      if (mode && !has(mode)) return;
      const ee = errs.length;
      await act(async () => { fn(); await sleep(20); });
      if (after) await after();
      await tick(20);
      const exp = expO != null ? expO : mode ? S().abilParts(X, mode).length : 1;
      (r.e = r.e || {})[key] = exp;
      r.t[key] = count(mode || cmode);
      if (r.t[key] < exp || /^t(?:end|start)$/.test(key)) { await tick(/^t(?:end|start)$/.test(key) ? 500 : 150); r.t[key] = count(mode || cmode); } // 遅れて待機に入るもの（攻撃する時・ターンの切りかえ）
      // NEO などの「進化して出すか」：重ねずに出す（進化元を選ぶ画面は選ばない）
      for (let u = 0; u < 3 && r.t[key] < exp && !/^mekSpell/.test(key); u++) {
        const bt = [...el.querySelectorAll("button")].find((b) => /^重ねずに出す|^進化せずに出す|^進化しない|^使う$/.test(b.textContent.trim())) || (u > 0 ? null : [...el.querySelectorAll("button")].find((b) => b.textContent.trim() === "選ばない"));
        if (!bt) break;
        await act(async () => { bt.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await sleep(30); });
        await tick(60);
        r.t[key] = count(mode || cmode);
        (r.u = r.u || {})[key] = bt.textContent.trim().slice(0, 12);
      }
      if (process.env.LOGS) LOGS[key + "_z"] = Object.entries(S().live.current.z).filter(([k1, v]) => v.includes(hcr)).map(([k1]) => k1).join() + "/" + Object.entries(S().live.current.z).filter(([k1, v]) => v.includes(X)).map(([k1]) => k1).join();
      if (process.env.LOGS) LOGS[key] = (w.__dmlogSweepLog || []).map((e) => `${e.src === X ? "X" : e.src}:${e.kind}:${(e.name || "").slice(0, 8)}`);
      if (r.t[key] < exp && !/^mekSpell/.test(key)) (r.b = r.b || {})[key] = [...el.querySelectorAll("button")].map((b) => b.textContent.trim()).filter((t) => t && !BTN0.has(t)).slice(0, 8);
      // 効果の途中で唱えた呪文は、その場で元の効果に手順として入る（新しい効果にはならない）：入った手順の数で見る
      if (/^mekSpell/.test(key) && r.t[key] === 0 && pickX.ins != null) r.t[key] = pickX.ins > 0 ? 1 : pickX.ins === 0 ? 0 : "ended";
      if (errs.length > ee) r.t[key] = `err:${errs.slice(ee, ee + 1).join("").slice(0, 160)}`;
    } catch (e) { r.t[key] = `err:${String(e && e.message).slice(0, 160)}`; }
  };
  // 12-24 夜：データだけで確かめたカードを、カードごとの盤面で動かす（ONLY=scen・SCEN=盤面の JSON）。
  // { 名前: { x: 置くゾーン, ex: X の追加, set: [[ゾーン, 名前, 追加]], go: [[やること, …]], exp: 期待する数, cm: 数える種類 } }
  // やること：sum 名前（召喚）・put 名前 ゾーン（効果で出す）・spell 名前（唱える）・atk 名前・mana 名前（手札からマナ）・fx 手順 名前（効果で選ぶ）・tend・tstart・draw 枚数・press 文字（ボタン）
  if (process.env.ONLY === "scen") {
    const SC = (globalThis.__scen = globalThis.__scen || (() => { const j = JSON.parse(fs.readFileSync(process.env.SCEN, "utf8")); return j.cards || j; })())[n];
    if (SC) {
      const sid = {};
      if (SC.ex && SC.ex.fort === "SH0") SC.ex = { ...SC.ex, fort: base.shield[0] };
      await tryT("scen", SC.x || "battle", null, () => {
        S().change("点検：場面を作る", (s2) => { (SC.set || []).forEach(([zn, nm, ex], i) => { const id = `y${XN}_${i}`; s2.cards[id] = { id, n: nm, c: withText(nm), tap: false, up: zn !== "deck" && zn !== "shield", under: [], bt: 1, ...(ex || {}) }; if (zn === "deckTop") s2.z.deck.unshift(id); else s2.z[zn].push(id); (sid[nm] = sid[nm] || []).push(id); }); });
      }, SC.ex, async () => {
        await tick(250);
        await act(async () => { S().setF(null); S().clearUI(); });
        try { S().onceRef.current.clear(); S().pendRef.current = []; } catch { /* なし */ }
        w.__dmlogSweepLog = [];
        const idOf = (nm) => (nm === "X" ? X : nm === "SH0" ? base.shield[0] : nm === "SP" ? spellId : nm === "B0" ? base.battle[0] : nm === "B1" ? base.battle[1] : (sid[nm] || [])[0]);
        for (const g of SC.go || []) {
          const [op, a1, a2] = g;
          if (op === "fx") {
            S().queue([S().mkEff(base.battle[1], "点検：効果", a1.map((y) => ({ src: base.battle[1], ...y })), "point")]);
            for (let i = 0; i < 12; i++) { await tick(80); const f = S().fxRef.current; const st = f && f.steps && f.steps[f.i]; if (st && st.k === "pick" && f.name === "点検：効果") { await act(async () => { S().fxDo(a2 ? [idOf(a2)] : []); await sleep(20); }); break; } }
          } else if (op === "pickimg") { // 代わりのコストの画面（ムゲンクライムなど）：カードの絵を押して選ぶ
            if (process.env.SCZ) { const bt = [...el.querySelectorAll("button")].find((b) => /^タップして出す/.test(b.textContent.trim())); let pa = bt; for (let i = 0; i < 3 && pa; i++) pa = pa.parentElement; r.scenDom = pa ? pa.innerHTML.replace(/src="[^"]*"/g, "").replace(/style="[^"]*"/g, "").slice(0, 1500) : "no-btn"; }
            for (const nm2 of a1) { const n3 = S().live.current.cards[idOf(nm2)].n; const im = [...el.querySelectorAll("img")].find((x) => x.alt === n3) || [...el.querySelectorAll("div")].find((x) => x.textContent === n3 && !x.children.length); const d = im && im.parentElement && (im.parentElement.style.cursor === "pointer" ? im.parentElement : im.closest("div[style*='cursor: pointer']")); if (d) await act(async () => { d.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await sleep(20); }); await tick(80); }
          } else if (op === "pickp") { // いま出ている選ぶ画面で、このカードたちを選んで決める
            for (let i = 0; i < 10; i++) { await tick(100); const f = S().fxRef.current; const st = f && f.steps && f.steps[f.i]; if (st && st.k === "pick") { await act(async () => { S().fxDo(a1.map(idOf)); await sleep(20); }); break; } }
          } else if (op === "press") {
            const b = [...el.querySelectorAll("button")].find((b0) => new RegExp(a1).test(b0.textContent.trim()));
            if (b) await act(async () => { b.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await sleep(20); });
          } else await act(async () => {
            if (op === "sum") S().useCard(idOf(a1), "battle", "creature");
            else if (op === "inv") S().useAtk(idOf(a1), a2 || "invade");
            else if (op === "mugen") { const o2 = (S().altOptions(idOf(a1)) || []).find((y) => y.key === "mugen"); r.scenAlt = o2 ? o2.title : "none"; if (o2 && o2.run) o2.run(); }
            else if (op === "alt") { const o2 = (S().altOptions(idOf(a1)) || []).find((y) => y.s6alt); r.scenAlt = o2 ? o2.title : "none"; if (o2) o2.run(); }
            else if (op === "evo") S().useCard(idOf(a1), "battle", "creature", { evoDone: true, evo: [idOf(a2)] });
            else if (op === "put") S().queue(S().selfPutOut(idOf(a1), { to: "battle", from: a2 || "hand" }));
            else if (op === "spell") S().useCard(idOf(a1), "grave", "spell");
            else if (op === "atk") S().attack(idOf(a1), "player");
            else if (op === "mana") S().useCard(idOf(a1), "mana");
            else if (op === "tend") S().endTurn();
            else if (op === "tstart") S().nextTurn();
            else if (op === "draw") S().draw(a1 || 1);
            await sleep(20);
          });
          await tick(SC.wait || 400);
        }
        r.scenLog = (w.__dmlogSweepLog || []).map((e) => `${e.src === X ? "X" : e.src}:${e.kind}`).slice(0, 8);
        if (process.env.SCZ) { const s3 = S().live.current; r.scenZ = Object.fromEntries([["X", [X]], ...Object.entries(sid)].map(([nm, ids]) => [nm, ids.map((id) => Object.keys(s3.z).find((zk) => s3.z[zk].includes(id)) + (s3.cards[id] && s3.cards[id].tap ? "T" : ""))])); r.scenHand = s3.z.hand.length; r.scenH = (S().hist.entries || []).slice(-3).map((e) => e.label.slice(0, 40)); }
      }, SC.cm || "*", SC.exp != null ? SC.exp : 1);
      r.t.scen = count(SC.cm || "*");
      if (SC.xzone) { const s3 = S().live.current; r.t.scen = (Object.keys(s3.z).find((zk) => s3.z[zk].includes(X)) || "") === SC.xzone ? 1 : 0; } // 待機に入れずに処理するもの：X の行き先で見る
    }
    out.write(JSON.stringify(r) + "\n");
    continue;
  }
  const evo = /進化/.test(card.t || "");
  const lowSp = !!(card.b && card.b.some((f) => /呪文/.test(f.t || "") && String(f.e || "").trim()));
  // メクレイドの形（山札の上を見て、その中から出す／唱える）：効果の途中で出す・唱える
  const mek = (to) => () => {
    S().queue([S().mkEff(base.battle[0], "点検：山札の上を見て出す", [{ k: "look", n: 1, may: false }, { k: "pick", from: "look", n: 1, upTo: false, may: true, to, f: {}, cond: "点検" }, { k: "rest", to: "deck", bottom: true }], "point")]);
  };
  const pickX = async () => { pickX.ins = null; for (let i = 0; i < 8; i++) { const f = S().fxRef.current; const st = f && f.steps && f.steps[f.i]; if (process.env.DBG) process.stderr.write(`pickX ${i} ${f ? f.name + ":" + f.i + ":" + (st && st.k) + " wait" + (f.wait || []).length : "nofx"} look=${JSON.stringify(S().live.current.z.look)}\n`); if (st && st.k === "pick") { const k0 = f.key, n0 = f.steps.length; await act(async () => { S().fxDo([X]); await sleep(20); }); { const g = S().fxRef.current; pickX.ins = g && g.key === k0 ? g.steps.length - n0 : -1; } await tick(30); if (process.env.DBG) { const g = S().fxRef.current; process.stderr.write(`after ${g ? g.name + ":" + g.i + ":" + (g.steps[g.i] && g.steps[g.i].k) + " wait" + (g.wait || []).map((e) => e.name + "/" + e.kind) : "nofx"} zones x=${Object.entries(S().live.current.z).filter(([k, v]) => v.includes(X)).map(([k]) => k)} log=${JSON.stringify(w.__dmlogSweepLog)}\n`); } return; } await tick(15); } };
  const ONLY = process.env.ONLY || ""; // turn：ターンの終わり・はじめだけ（あとから足した点検）
  if (isCr(card) && (!ONLY || ONLY === "summon")) {
    if (!evo) await tryT("summon", "hand", "creature", () => S().useCard(X, "battle", "creature"));
    // 「召喚によって出た時」だけのもの：召喚の前には読めた能力に数えられないので、文の数で見る（担当 tsweep・足した型）
    const sumL = allTx2(card).replace(/（[^）]*）/g, "").split("\n").filter((l) => /このクリーチャーが召喚によって(?:バトルゾーンに)?出た時/.test(l)).length;
    if (!evo && sumL && !("summon" in r.t)) await tryT("summonS", "hand", null, () => S().useCard(X, "battle", "creature"), null, null, "creature", sumL);
    if (!evo) await tryT("mek", "deckTop", "creature", mek("battle"), null, pickX);
    await tryT("put", "hand", "creature", () => { const ef = S().selfPutOut(X, { to: "battle", from: "hand" }); S().queue(ef); });
    await tryT("attack", "battle", "attack", () => S().attack(X, "player"));
    await tryT("destroy", "battle", "destroy", () => S().change("点検：破壊", (s) => { s.z.battle = s.z.battle.filter((b) => b !== X); s.z.grave.push(X); }));
    await tryT("leave", "battle", "leave", () => S().change("点検：手札へ", (s) => { s.z.battle = s.z.battle.filter((b) => b !== X); s.z.hand.push(X); }));
    await tryT("castme", "battle", "castme", () => S().useCard(spellId, "grave", "spell"));
    if (r.t.castme === 0) { await tryT("castmeG", "grave", "castme", () => S().useCard(spellId, "grave", "spell")); await tryT("castmeH", "hand", "castme", () => S().useCard(spellId, "grave", "spell")); }
  }
  // S・トリガー：ブレイクされて手札に来た → 宣言 → 使う（流星アーシュの型：S・トリガーで出したクリーチャーの出た時）
  const stRx = /(?:^|\n)\s*(?:スーパー・)?S・トリガー/;
  const strigTop = stRx.test(String(card.e || "")); // クリーチャーの面（上）の S・トリガー
  const strigLow = (card.b || []).some((f) => /呪文/.test(f.t || "") && stRx.test(String(f.e || ""))); // ツインパクトの呪文の面の S・トリガー
  const strig = strigTop || strigLow;
  const declT = async () => { await declT0(); if (process.env.DBG) { const f = S().fxRef.current; process.stderr.write(`STRIG fx=${f && f.name}/${f && f.kind} steps=${f && f.steps.map((y) => y.k + ":" + String(y.text || y.cond || "").slice(0, 25)).join(" | ")} wait=${f && (f.wait || []).map((e) => e.name + "/" + e.kind + "/" + e.steps.length).join(",")}\n`); } };
  const declT0 = async () => { for (let i = 0; i < 6; i++) { const bt = [...el.querySelectorAll("button")].find((b) => /^(使うものを宣言|決定|(?:使う|宣言する)（[1-9]\d*枚）)$/.test(b.textContent.trim())); if (bt) { await act(async () => { bt.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await sleep(30); }); await tick(80); return; } await tick(20); } };
  if (!ONLY && strigTop && isCr(card) && !evo) await tryT("strig", "hand", "creature", () => S().trigDecl([X], true), null, declT);
  if (!ONLY && strigLow && isCr(card)) await tryT("strigSp2", "hand", null, () => S().trigDecl([X], true), null, declT, "spell"); // ツインパクトの呪文の面を S・トリガーで唱える
  if (!ONLY && strig && isSp(card)) await tryT("strigSp", "hand", null, () => S().trigDecl([X], true), null, declT, "spell");
  // 与える能力（流星アーシュの型）：場のこのカードが「シールドゾーンにある〜に「S・トリガー」「G・ストライク」を与える」。ブレイクされたカードで宣言の画面に出るか
  const gx = String([card, ...(card.b || [])].map((f) => f.e || "").join("\n")).match(/(?:自分の)?シールドゾーンにある([^。「」]{0,30}?)(?:すべて)?に、?「(S・トリガー|G・ストライク)」を与える/);
  const gcond = gx && /(?:ば|間|中|なら|まで)、[^。\n]*$/.test(String([card, ...(card.b || [])].map((f) => f.e || "").join("\n")).slice(0, gx.index).split("\n").pop());
  if (ONLY) { /* 与える能力は飛ばす */ } else if (gx && gcond && !process.env.GRANTALL) r.t.grant = "cond";
  else if (gx) {
    const self = /^この(?:クリーチャー|呪文|カード)$/.test(gx[1]);
    const tgt = self ? X : /^カード$/.test(gx[1]) ? base.battle[0] : /^呪文$/.test(gx[1]) ? spellId : /^光のコスト\d+以下のクリーチャー$/.test(gx[1]) ? klt : /^コスト\d+以下の(?:クリーチャー)?$|^クリーチャー$/.test(gx[1]) ? base.battle[0] : null;
    if (!tgt) r.t.grant = "untest";
    else {
      try {
        await reset(card, self ? "shield" : "battle");
        // ブレイクと同じ順：シールドにあるうちに与えられているかを見て（markGrant）、それから手札へ
        if (tgt !== X) await act(async () => { S().change("点検：シールドに置く", (s2) => { s2.z.battle = s2.z.battle.filter((b) => b !== tgt); s2.z.hand = s2.z.hand.filter((b) => b !== tgt); s2.z.shield.push(tgt); }); await sleep(10); });
        await act(async () => { S().markGrant([tgt]); S().change("点検：ブレイク", (s2) => { s2.z.shield = s2.z.shield.filter((b) => b !== tgt); s2.z.hand.push(tgt); }); await sleep(10); });
        await act(async () => { S().trigDecl([tgt], true); await sleep(30); });
        await tick(40);
        r.t.grant = el.querySelectorAll(`[data-trig]`).length ? 1 : 0;
        (r.e = r.e || {}).grant = 1;
        r.g = gx[2] + ":" + gx[1];
      } catch (e) { r.t.grant = `err:${String(e && e.message).slice(0, 120)}`; }
    }
  }
  // ターンの終わり・はじめ（自分のターン）：場にいるこのカードの「自分のターンの終わりに」「自分のターンのはじめに」
  const allTx = [card, ...(card.b || [])].map((f) => f.e || "").join("\n");
  const turnEnd = /(?:^|\n)(?:[^\n。]{0,12}、)?(?:各ターンの終わりに|自分のターンの終わりに|ターンの終わりに)/.test(allTx), turnStart = /(?:^|\n)(?:[^\n。]{0,12}、)?(?:各ターンのはじめに|自分のターンのはじめに|ターンのはじめに)/.test(allTx);
  const turnOk0 = isCr(card) || /フィールド|タマシード|クロスギア|D2|城|ドラグハート/.test(card.t || "");
  const tz = /G城/.test(card.t || "") ? "shield" : "battle"; const tex = /城/.test(card.t || "") && !/G城/.test(card.t || "") && !isCr(card) ? { fort: base.shield[0] } : null; // 城はシールドを要塞化してバトルゾーンに // 12-24 夜：場に置くカードも
  if (turnOk0 && (turnEnd || turnStart) && (!ONLY || ONLY === "turn")) {
    const nl = (re) => allTx.split("\n").map((l) => l.replace(/^[^、。\s]{1,8}[−-]/, "")).filter((l) => re.test(l) && !/アンタップしない|アンタップされない|アンタップできない/.test(l)).length; // 「覚醒−」なども数える。「アンタップしない」は誘発ではない
    if (turnEnd) await tryT("tend", tz, null, () => S().endTurn(), tex, null, "*", nl(/^(?:[^。]{0,12}、)?(?:各ターンの終わりに|自分のターンの終わりに|ターンの終わりに)/));
    await tick(800); // ターンの終わりのあとの自動の進み（次のターンのドローなど）が終わるのを待ってから盤面を作り直す
    if (turnStart) await tryT("tstart", tz, null, () => S().nextTurn(), tex, null, "*", nl(/^(?:[^。]{0,12}、)?(?:各ターンのはじめに|自分のターンのはじめに|ターンのはじめに)/));
  }
  if (turnOk0 && (turnEnd || turnStart) && (!ONLY || ONLY === "turn")) await tick(800);
  // 担当 tsweep（12-24 足した型）：ほかのカードがきっかけ・引いた時・場以外に置かれた時・シールドを離れた時・タップした時。ONLY=more のときだけ
  if (ONLY === "more") {
    const ls = allTx2(card).split("\n").map((l) => l.replace(/（[^）]*）/g, "")); // 説明の（〜）は除く
    const nm = (re) => ls.filter((l) => re.test(l) && !/相手の|相手が/.test(l.split(re)[0] || "")).length;
    // 主語が「自分の（他の）〜」：クリーチャー以外（ドラゴン・水のクリーチャー・多色クリーチャーなど）は、合うクリーチャーを選んで使う
    const SUBJ = ls.map((l) => (l.replace(/^[^、。]{1,12}[：−]/, "").match(/(?:^|、)(?:各ターン(?:に[1一]度)?、)?(?:このクリーチャー、?または)?自分の(?:他の)?、?([^、。「」]{1,20}?)(?:が(?:バトルゾーンに)?(?:出た時|破壊された時|攻撃する時|離れた時)|を(?:召喚して)?(?:バトルゾーンに)?出した時|を召喚した時)/) || [])[1]).find((x) => x && x !== "クリーチャー") || "";
    HCRC = SUBJ ? pickFill(SUBJ) : null;
    if (SUBJ && !HCRC) r.t.filler = "untest";
    const OWN = HCRC ? `(?:(?:このクリーチャー、?または)?自分の(?:他の)?、?|他の)(?:クリーチャー|${SUBJ.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})` : "(?:(?:このクリーチャー、?または)?自分の(?:他の)?|他の|)クリーチャー"; // 12-24 夕方：「他のクリーチャー」「クリーチャー」（だれのでも）も
    const ev = [
      ["oSummon", new RegExp(`(?:^|、|[：−])(?:各ターン(?:に[1一]度)?、)?${OWN}(?:が(?:バトルゾーンに)?出た時|を(?:召喚して)?(?:バトルゾーンに)?出した時|を召喚した時)`), "battle", () => S().useCard(hcr, "battle", "creature")],
      ["nth", /各ターン、自分の[2２二]体目のクリーチャーが(?:バトルゾーンに)?出た時/, "battle", async () => { S().useCard(hcr, "battle", "creature"); await sleep(150); S().useCard(hcr2, "battle", "creature"); }],
      ["oDestroy", new RegExp(`(?:^|、)(?:各ターン(?:に[1一]度)?、)?${OWN}が破壊された時`), "battle", () => S().change("点検：ほかのクリーチャーを破壊", (s2) => { s2.z.battle = s2.z.battle.filter((b) => b !== base.battle[0]); s2.z.grave.push(base.battle[0]); })],
      ["oAttack", new RegExp(`(?:^|、)(?:各ターン(?:に[1一]度)?、)?${OWN}が攻撃する時`), "battle", () => S().attack(base.battle[0], "player")],
      ["oLeave", new RegExp(`(?:^|、)(?:各ターン(?:に[1一]度)?、)?${OWN}が(?:バトルゾーンを)?離れた時`), "battle", () => S().change("点検：ほかのクリーチャーを手札へ", (s2) => { s2.z.battle = s2.z.battle.filter((b) => b !== base.battle[0]); s2.z.hand.push(base.battle[0]); })],
      ["draw", /(?:^|、)(?:自分が)?カードを引いた時/, "battle", () => S().draw(1)],
      ["toMana", /このカードが(?:自分の)?マナゾーンに置かれた時|このクリーチャーが(?:自分の)?マナゾーンに置かれた時/, "hand", () => S().change("点検：マナに置く", (s2) => { s2.z.hand = s2.z.hand.filter((b) => b !== X); s2.z.mana.push(X); })],
      ["toGrave", /この(?:カード|クリーチャー|呪文)が(?:自分の)?墓地に置かれた時/, "battle", () => S().change("点検：場から墓地に置く", (s2) => { s2.z.battle = s2.z.battle.filter((b) => b !== X); s2.z.grave.push(X); })],
      ["shLeave", /この(?:カード|クリーチャー)が(?:自分の)?シールドゾーンを離れた時/, "shield", () => S().change("点検：シールドを手札へ", (s2) => { s2.z.shield = s2.z.shield.filter((b) => b !== X); s2.z.hand.push(X); })],
      ["tapped", /このクリーチャーが(?:タップした|タップされた)時/, "battle", () => S().attack(X, "player")], // 攻撃でタップした時（手でタップしたのは誘発させない作り）
    ];
    // 「このクリーチャーを自分のマナゾーン（手札・墓地）から出してもよい」：そのゾーンで待つ能力（12-24 夕方）
    const zx = (re) => { const l = ls.find((x) => re.test(x)) || ""; const m = l.match(/このクリーチャーを(?:自分の)?(マナゾーン|手札|墓地)(?:または(?:手札|墓地))?から/); return m ? { マナゾーン: "mana", 手札: "hand", 墓地: "grave" }[m[1]] : null; };
    for (const [key, re, zone0, fn] of ev) { const zone = (zone0 === "battle" && zx(re)) || zone0; const n0 = nm(re); if (n0 && (zone !== "battle" || isCr(card) || /タマシード|フィールド|城|オーラ|クロスギア|ドラグハート|D2/.test(card.t || ""))) await tryT(key, zone, null, fn, null, null, "*", n0); }
  }
  // 担当 tsweep（12-24・回数の点検）：「各ターン（に）1度、〜時」を同じターンに2回起こして1回だけか・同じカードがもう1体いればそれぞれ1回か・次のターンにまた使えるか。ONLY=once のときだけ
  if (ONLY === "once") {
    const ls = allTx2(card).split("\n").map((l) => l.replace(/（[^）]*）/g, ""));
    const SUBJ = ls.map((l) => (l.match(/各ターン(?:に)?[1一]度、(?:このクリーチャー、?または)?自分の(?:他の)?([^、。「」]{1,16}?)が(?:バトルゾーンに)?(?:出た時|破壊された時|攻撃する時|離れた時)/) || [])[1]).find((x) => x && x !== "クリーチャー") || "";
    HCRC = SUBJ ? pickFill(SUBJ) : null;
    if (SUBJ && !HCRC) r.t.filler = "untest";
    const OWN = HCRC ? `(?:(?:このクリーチャー、?または)?自分の(?:他の)?、?|他の)(?:クリーチャー|${SUBJ.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})` : "(?:このクリーチャー、?または)?自分の(?:他の)?クリーチャー";
    const b0 = base.battle[0], b1 = base.battle[1];
    const mv = (id, to) => () => S().change("点検：ほかのクリーチャーを動かす", (s2) => { s2.z.battle = s2.z.battle.filter((b) => b !== id); s2.z[to].push(id); });
    const ev = [
      ["once:enter", new RegExp(`各ターン(?:に)?[1一]度、${OWN}が(?:バトルゾーンに)?出た時`), () => S().useCard(hcr, "battle", "creature"), () => S().useCard(hcr2, "battle", "creature")],
      ["once:destroy", new RegExp(`各ターン(?:に)?[1一]度、${OWN}が破壊された時`), mv(b0, "grave"), mv(b1, "grave")],
      ["once:leave", new RegExp(`各ターン(?:に)?[1一]度、${OWN}が(?:バトルゾーンを)?離れた時`), mv(b0, "hand"), mv(b1, "hand")],
      ["once:attack", new RegExp(`各ターン(?:に)?[1一]度、${OWN}が攻撃する時`), () => S().attack(b0, "player"), () => S().attack(b1, "player")],
    ];
    if (!SUBJ || HCRC) for (const [key, re, f1, f2] of ev) {
      const n0 = ls.filter((l) => re.test(l)).length; if (!n0 || !(isCr(card) || /タマシード|フィールド|城/.test(card.t || ""))) continue;
      // 同じターンに2回：1回だけ。1回目は本当に使う（12-28：使わずにやめた時は、使ったことにならない。公式Q&A 41155・44212）
      const useDraw = async () => { for (let i = 0; i < 6 && S().fxRef.current; i++) { const f = S().fxRef.current, x = (f.steps || [])[f.i || 0]; await act(async () => { if (!x) f.wait && f.wait[0] && S().fxResolve(f.wait[0].key); else if (x.k === "draw") S().fxDo([], x.n); await sleep(30); }); await tick(150); if (x && x.k !== "draw") break; } };
      await tryT(key, "battle", null, () => f1(), null, async () => { await tick(200); await useDraw(); S().clearUI(); if (S().fxRef.current) S().fxStop(); await tick(100); f2(); await tick(250); }, "*", n0);
      // 同じカードがもう1体：それぞれ1回
      await tryT(key + ":twin", "battle", null, () => f1(), { twin: 1 }, null, "*", n0 * 2);
    }
  }
  // 担当 tsweep（12-24・進化）：同じ種族・文明のクリーチャーをバトルゾーンに置き、進化元を選んで「進化して出す」。ONLY=evo のときだけ
  if (ONLY === "evo" && /進化|NEO/.test(card.t || "")) {
    const ls = allTx2(card).split("\n").map((l) => l.replace(/（[^）]*）/g, "").replace(/^[^、。]{1,12}[−-]/, ""));
    const exRx = /(?:^|。|[：―−])(?:このクリーチャーが、?(?:バトルゾーンに)?(?:出た|進化した|進化して出た|召喚によって出た)時|このクリーチャーを(?:バトルゾーンに)?出した時)/;
    const kwEtb = /^(?:侍流ジェネレート|スリリング・スリー|＜バズレンダ＞)/; // 出た時に働くキーワード（説明の（〜）の中に出た時と書いてある）
    const jdK = /^ジャストダイバー/.test(ls.join("\n").replace(/\n/g, "\n")) || ls.some((l) => /^ジャストダイバー/.test(l));
    const ex = ls.filter((l) => (exRx.test(l) || kwEtb.test(l)) && !/時、かわりに/.test(l)).length + (jdK ? 1 : 0) + (/(?:^|\n)When you put this creature into the battle zone/.test(allTx2(card)) ? 1 : 0);
    const race = (card.r || [])[0];
    const bc = race ? pickFill(race) : null;
    const civ = (card.c || [])[0];
    const cc = civ ? pickFill(`${civ}のクリーチャー`) : null;
    if (ex) await tryT("evoSum", "hand", null, () => S().useCard(X, "battle", "creature"), null, async () => {
      for (let i = 0; i < 6; i++) {
        await tick(80);
        const c1 = el.querySelector('[data-evocand="1"]');
        if (c1) { await act(async () => { c1.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await sleep(30); }); await tick(60); }
        const go = [...el.querySelectorAll("button")].find((b) => /^進化して出す$/.test(b.textContent.trim()) && !b.disabled);
        if (go) { await act(async () => { go.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await sleep(30); }); await tick(150); break; }
      }
      r.ev = Object.entries(S().live.current.z).filter(([, v]) => v.includes(X)).map(([k]) => k).join() + "/" + ((S().live.current.cards[X] || {}).under || []).length;
      if (jdK) r.jd = !!(S().live.current.cards[X] || {}).jd; // ジャストダイバーは待機に入らない：しるしが付いたかで見る
    }, "*", ex);
    if (jdK && r.jd && typeof r.t.evoSum === "number") r.t.evoSum += 1;
    void bc; void cc;
  }
  // 12-24 夕方：「自分の進化クリーチャーを召喚した時」「〜が進化した時」など：手札の《クリスタル・ランサー》をリキッド・ピープルの上に進化させる
  if (ONLY === "evo") {
    const ls2 = allTx2(card).split("\n").map((l) => l.replace(/（[^）]*）/g, "").replace(/^[^、。]{1,12}[：−-]/, ""));
    const wRx = /(?:^|、)(?:各ターン、はじめて)?自分の(?:他の|、)?(?:進化クリーチャー|NEOクリーチャー(?:または進化クリーチャー)?|進化クリーチャーまたは(?:タマシード|ゴッド))(?:を召喚した|を他のクリーチャーの上に置いた|が(?:バトルゾーンに)?出た)時|(?:^|、)(?:自分の)?(?:他の)?(?:[^、。]{0,24})?クリーチャーが進化した時|(?:^|、)進化クリーチャーがバトルゾーンに出た時|バトルゾーンに自分の進化クリーチャー(?:またはゴッド)?を出した時/;
    const n2 = ls2.filter((l) => wRx.test(l) && !/かわりに|このクリーチャーが進化した時/.test(l)).length;
    const lp = pickFill("リキッド・ピープル");
    if ((n2 || process.env.FORCEW) && lp && isCr(card)) {
      EVOH = [withText("クリスタル・ランサー"), lp];
      await tryT("evoW", "battle", null, () => S().useCard(hcr, "battle", "creature", { evoDone: true, evo: [base.battle[0]] }), null, async () => { await tick(150); r.evW = ((S().live.current.cards[hcr] || {}).under || []).length; }, "*", n2);
      EVOH = null;
    }
  }
  // 担当 tsweep（12-24・革命チェンジ・侵略）：条件に合うクリーチャーで攻撃し、攻撃中に手札のこのカードと入れ替える（重ねる）。ONLY=swap のときだけ
  if (ONLY === "swap") {
    const tx = allTx2(card);
    const m = tx.match(/(?:^|\n)(革命チェンジ|侵略(?:ZERO)?|S級侵略|SSS級侵略)[：:−\-―]\s*([^（(\n]+)/);
    const ls = tx.split("\n").map((l) => l.replace(/（[^）]*）/g, "").replace(/^[^、。]{1,12}[：−-]/, ""));
    const ex = ls.filter((l) => /^このクリーチャーが(?:「(?:革命チェンジ|侵略)」によって)?(?:バトルゾーンに)?出た時|^このクリーチャーを(?:バトルゾーンに)?出した時/.test(l) && !/時、かわりに/.test(l)).length;
    if (m && ex && !/ターンの終わり/.test(m[2])) {
      const cond = m[2].replace(/。$/, "");
      const cvs = CIVS.filter((v) => cond.includes(v + "の") || cond.includes(v + "または") || cond.includes(v + "、"));
      const cost = +((cond.match(/コスト(\d+)以上/) || [])[1] || 0);
      const pow = +((cond.match(/パワー(\d+)以上/) || [])[1] || 0);
      const word = (cond.match(/([^の、]+)$/) || [])[1] || "クリーチャー";
      // 12-24 夕方：「AまたはB」・多色・名前に《X》・進化クリーチャー・コストN（ちょうど）も見る
      const alts = cond.split(/または(?=コスト|[光水闇火自然]の|名前|多色|[^\x00-\x7f]{2,})/).map((a) => ({ cv: CIVS.filter((v) => a.includes(v + "の")), co: +((a.match(/コスト(\d+)以上/) || [])[1] || 0), ce: +((a.match(/コスト(\d+)(?!以)/) || [])[1] || 0), po: +((a.match(/パワー(\d+)以上/) || [])[1] || 0), multi: /多色/.test(a), nm: (a.match(/名前に《([^》]+)》|^《([^》]+)》$/) || [])[1] || (a.match(/^《([^》]+)》$/) || [])[1], evo: /進化クリーチャー/.test(a), w: ((a.replace(/クリーチャー$/, "").match(/([^の、》]+)$/) || [])[1] || "").replace(/^多色/, "").replace(/^進化$/, "") }));
      const ok = (c) => /クリーチャー/.test(c.t || "") && !/サイキック|GR|ドラグハート|NEO/.test(c.t || "") && !c.b && alts.some((a) => (a.evo ? /進化/.test(c.t || "") && !/スター進化|S-MAX|究極|超無限/.test(c.t || "") : !/進化/.test(c.t || "")) && (!a.cv.length || (c.c || []).some((v) => a.cv.includes(v))) && (!a.multi || (c.c || []).length >= 2) && (!a.nm || c.n.includes(a.nm)) && +(c.k || 0) >= a.co && (!a.ce || +(c.k || 0) === a.ce) && +(c.p || 0) >= a.po && (!a.w || a.w === "クリーチャー" || (c.r || []).some((r0) => r0.includes(a.w))));
      const hits = list.filter(ok);
      const pk = hits.find((c) => !String((texts[c.n] || [""])[0]).trim()) || hits.find((c) => !/時、|攻撃できない|ブロッカー/.test(String((texts[c.n] || [""])[0]))) || hits.find((c) => !/攻撃できない/.test(String((texts[c.n] || [""])[0])));
      if (!pk) r.t.swap = "nofit";
      else {
        HCRC = withText(pk.n);
        await tryT("swap", "hand", null, () => S().attack(base.battle[0], "player"), null, async () => { await tick(200); try { S().useAtk(X, /侵略/.test(m[1]) ? "invade" : "change"); } catch (e) { r.swapErr = String(e.message).slice(0, 80); } await tick(300); r.sz = Object.entries(S().live.current.z).filter(([, v]) => v.includes(X)).map(([k]) => k).join(); }, "*", ex);
      }
    }
  }
  // 担当 tsweep（12-24 残りの型）：クリーチャー以外の置くカードが出た時・クロスギア／ドラグハートを付けたクリーチャーが攻撃する時・オーラを付けた時。ONLY=rest のときだけ
  // 12-24 夜：主語つきの「自分の〜が出た時・破壊された時・離れた時・攻撃する時」を、ゲームの読み方（parseFilter）で合うカードを探して試す。ONLY=subj
  if (ONLY === "subj") {
    const ls = allTx2(card).split("\n").map((l) => l.replace(/（[^）]*）|\([^()]*\)/g, "").replace(/^[^、。]{1,14}[：:−-]/, "").trim());
    const fitAny = (S0) => { let f; try { f = GL.E.parseFilter(S0.replace(/^、/, "")); } catch { return null; } if (!f || !Object.keys(f).length) return null;
      const ok = (c0) => { const c1 = withText(c0.n); if (!c1 || c1.n === card.n || !/クリーチャー/.test(c1.t || "") || /サイキック|GR|ドラグハート|進化/.test(c1.t || "") || c1.b) return false; try { return GL.E.matchFilter(f, c1, "battle"); } catch { return false; } };
      const pre = FILL.map((n0) => list.find((x) => x.n === n0)).filter((x) => x && ok(x)); if (pre.length) return withText(pre[0].n); const hits = list.filter((x) => (x.c || []).length && (x.r || []).length && x.p && x.k && ok(x)); const c0 = hits.find((x) => !String((texts[x.n] || [""])[0]).trim()) || hits.find((x) => !/時、|攻撃できない|出せない/.test(String((texts[x.n] || [""])[0]))) || hits[0]; return c0 ? withText(c0.n) : null; };
    const pick = (re) => { const out = []; for (const l of ls) { if (/かわりに|相手のターン中/.test(l)) continue; const m = l.match(re); if (m && !/この|その|それ|相手/.test(m[1])) out.push(m[1]); } return out; };
    const tests = [
      ["sEnter", /(?:^|、)(?:各ターン、?)?(?:このクリーチャー、?または)?自分の、?(?:他の、?)?(.{1,30}?)(?:を(?:バトルゾーンに)?出した|が(?:バトルゾーンに)?出た)時/, "put"],
      ["sSum", /(?:^|、)(?:このクリーチャー、?または)?自分の、?(?:他の、?)?(.{1,30}?)(?:を召喚して(?:バトルゾーンに)?出した|が召喚によって出た|を召喚した)時/, "sum"],
      ["sDes", /(?:^|、)(?:このクリーチャー、?または)?自分の、?(?:他の、?)?(.{1,30}?)が破壊された時/, "des"],
      ["sLeave", /(?:^|、)自分の、?(?:他の、?)?(.{1,30}?)がバトルゾーンを離れた時/, "leave"],
      ["sAtk", /(?:^|、)(?:各ターン、はじめて)?自分の、?(.{1,30}?)が攻撃する時/, "atk"],
    ];
    const zOf = (re) => { const l = ls.find((x) => re.test(x)) || ""; const m = l.match(/このクリーチャーを(?:自分の)?(墓地|手札|超次元ゾーン|マナゾーン)(?:または(?:手札|墓地))?から/); return m ? { 墓地: "grave", 手札: "hand", 超次元ゾーン: "hyper", マナゾーン: "mana" }[m[1]] : "battle"; };
    for (const [key, re, how] of tests) {
      const ss = pick(re); const zn = zOf(re); if (!ss.length || !(isCr(card) || /タマシード|フィールド|城|D2|クロスギア|ドラグハート/.test(card.t || ""))) continue;
      const F = fitAny(ss[0]); if (!F) { r.t[key] = "nofit"; continue; }
      if (how === "put" || how === "sum") { HCRC = F;
        await tryT(key, zn, null, () => (how === "sum" ? S().useCard(hcr, "battle", "creature") : S().queue(S().selfPutOut(hcr, { to: "battle", from: "hand" }))), null, null, "*", ss.length); HCRC = null; }
      else { HCRP = F;
        const fn = how === "atk" ? () => S().attack(base.battle[0], "player") : () => S().change("点検：動かす", (s2) => { const b0 = base.battle[0]; s2.z.battle = s2.z.battle.filter((b) => b !== b0); s2.z[how === "des" ? "grave" : "hand"].push(b0); });
        await tryT(key, zn, null, fn, null, null, "*", ss.length); HCRP = null; }
      (r.sf = r.sf || {})[key] = F.n;
    }
  }
  // 12-24 夜：置き換え（効果で破壊する・動かす）。ONLY=repl：効果で壊したあと、壊したカードがどこにあるか・置き換えの確認が出たかを見る
  if (ONLY === "repl") {
    const ls = allTx2(card).split("\n").map((l) => l.replace(/（[^）]*）|\([^()]*\)/g, "").replace(/^[^、。]{1,14}[：:−-]/, "").trim());
    const kill = async (tid) => {
      S().queue([S().mkEff(base.battle[1], "点検：効果で破壊する", [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "点検" }])]);
      for (let i = 0; i < 10; i++) { await tick(80); const f = S().fxRef.current; const st = f && f.steps && f.steps[f.i]; if (st && st.k === "pick" && f.name === "点検：効果で破壊する") { await act(async () => { S().fxDo([tid]); await sleep(20); }); break; } }
      await tick(300);
      // 置き換えの「使う」確認：押して進める
      for (let i = 0; i < 4; i++) { const b = [...el.querySelectorAll("button")].find((b0) => /^(?:使う|置き換える|はい|かわりに.*|手札に戻す)$/.test(b0.textContent.trim())); if (!b) break; await act(async () => { b.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await sleep(20); }); await tick(200); }
      const L0 = S().live.current; return Object.keys(L0.z).find((z) => L0.z[z].includes(tid)) || "gone";
    };
    const dRx = /(?:^|、)(?:このクリーチャー|自分の(?:、)?(?:他の)?(.{1,24}?))が破壊される時、(?:墓地に置く)?かわりに/;
    const dl = ls.find((l) => dRx.test(l));
    if (dl && isCr(card)) {
      const subj = (dl.match(dRx) || [])[1];
      let tid = X;
      if (subj) { let F = null; try { const f = GL.E.parseFilter(subj); F = list.filter((c0) => /クリーチャー/.test(c0.t || "") && !/進化|サイキック|GR/.test(c0.t || "") && !c0.b && (c0.c || []).length && (c0.r || []).length && (() => { try { return GL.E.matchFilter(f, withText(c0.n), "battle"); } catch { return false; } })())[0]; } catch { /* なし */ } if (F) { HCRP = withText(F.n); tid = base.battle[0]; } }
      await reset(card, "battle", null);
      if (/墓地から山札の下/.test(dl)) S().change("点検：墓地を3枚に", (s2) => { for (let i = 0; i < 3; i++) s2.z.grave.push(s2.z.deck.shift()); });
      await tick(100);
      const z = await kill(tid);
      r.t.replD = z; r.e = r.e || {}; r.e.replD = "not grave"; r.replFx = (w.__dmlogSweepLog || []).filter((e) => e.src === X || e.src === tid).map((e) => e.kind); r.replB = [...el.querySelectorAll("button")].map((b) => b.textContent.trim()).filter((t0) => t0 && !BTN0.has(t0)).slice(0, 6); HCRP = null;
    }
  }
  // 12-24 夜：置き換え（1枚ずつ）。ONLY=repl2
  if (ONLY === "repl2") {
    const tx = allTx2(card);
    const btns = () => [...el.querySelectorAll("button")].map((b) => b.textContent.trim()).filter((t0) => t0 && !BTN0.has(t0)).slice(0, 8);
    const zn = (id) => { const L0 = S().live.current; return Object.keys(L0.z).find((z) => L0.z[z].includes(id)) || "gone"; };
    const runFx = async (name, steps, pickId) => { S().queue([S().mkEff(base.battle[1], name, steps)]); for (let i = 0; i < 10; i++) { await tick(80); const f = S().fxRef.current; const st = f && f.steps && f.steps[f.i]; if (st && st.k === "pick" && f.name === name) { await act(async () => { S().fxDo([pickId]); await sleep(20); }); break; } } await tick(300); };
    if (/唱えた後で墓地に置くかわりにマナゾーンに置いてもよい/.test(tx)) { await reset(card, "battle", null); await act(async () => { S().useCard(spellId, "grave", "spell"); await sleep(20); }); await tick(400); r.t.rSpell = zn(spellId) + "|" + btns().join(","); }
    if (/シールドゾーンから手札以外のゾーンに置かれる時、かわりにシールドゾーンにとどまる/.test(tx)) { await reset(card, "battle", /オーラ/.test(card.t || "") ? { aura: base.battle[0] } : null); const sh = base.shield[0]; await runFx("点検：シールドを墓地へ", [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "点検" }], sh); r.t.rShield = zn(sh) + "|" + btns().join(","); }
    if (/バトルゾーンを離れる時、その下に重ねたカードをすべて自分の手札に加える/.test(tx)) { await reset(card, "battle", { under: base.deck.slice(0, 2) }); const u = base.deck.slice(0, 2); await runFx("点検：手札に戻す", [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "hand", f: {}, cond: "点検" }], X); r.t.rUnder = u.map(zn).join(",") + "|" + btns().join(","); }
    if (/自分の山札の最後の1枚を引く時、かわりに/.test(tx)) { await reset(card, "battle", null); S().change("点検：山札を1枚に、墓地に呪文", (s2) => { const keep = s2.z.deck.slice(0, 1); s2.z.grave.push(...s2.z.deck.slice(1)); s2.z.deck = keep; s2.z.grave.push(spellId); s2.z.hand = s2.z.hand.filter((b) => b !== spellId); }); await tick(100); S().queue([S().mkEff(base.battle[1], "点検：引く", [{ k: "draw", n: 1, may: false, upTo: false }])]); await tick(600); r.t.rLast = "deck" + S().live.current.z.deck.length + "|" + btns().join(","); }
  }
  // 12-24 夜：手札・墓地・マナ・山札・引くの細かい動き（効果の手順で動かす）。ONLY=misc
  if (ONLY === "misc") {
    const ls = allTx2(card).split("\n").map((l) => l.replace(/（[^）]*）|\([^()]*\)/g, "").replace(/^[^、。]{1,14}[：:−-]/, "").trim()).filter((l) => !/かわりに/.test(l));
    const nmL = (re) => ls.filter((l) => re.test(l)).length;
    const fxRun = async (name, steps, pickId) => { S().queue([S().mkEff(base.battle[1], name, steps)]); for (let i = 0; i < 10; i++) { await tick(80); const f = S().fxRef.current; const st = f && f.steps && f.steps[f.i]; if (st && st.k === "pick" && f.name === name) { await act(async () => { S().fxDo([pickId]); await sleep(20); }); break; } if (!f) break; } await tick(300); };
    const zoneOfX = () => { const l = ls.join("\n"); const m = l.match(/このクリーチャーを(?:自分の)?(墓地|手札|超次元ゾーン|マナゾーン)(?:または(?:手札|墓地))?から/); return m ? { 墓地: "grave", 手札: "hand", 超次元ゾーン: "hyper", マナゾーン: "mana" }[m[1]] : "battle"; };
    const T = [
      ["mDisc", /(?:^|、)(?:各ターン(?:に1度)?、?(?:はじめて)?)?自分(?:が|の)?手札を(?:\d+枚)?捨てた時/, async () => fxRun("点検：手札を捨てる", [{ k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "点検" }], hcr)],
      ["mSelfDisc", /(?:^|、)このクリーチャーが(?:自分の)?手札から捨てられた時/, async () => fxRun("点検：手札を捨てる", [{ k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "点検" }], X), "hand"],
      ["mDraw", /(?:^|、)自分のターンに自分がカードを引いた時|ターン最初のドロー以外で自分がカードを引いた時/, async () => { S().queue([S().mkEff(base.battle[1], "点検：引く", [{ k: "draw", n: 1, may: false, upTo: false }])]); await tick(400); }],
      ["mStartDraw", /(?:^|、)(?:自分のターン中、最初の|自分のターンに、1枚目の|プレイヤーがターンのはじめに|いずれかのプレイヤーが自身のターンに最初の)カードを引いた時/, async () => { const h0 = S().live.current.z.hand.length; S().nextTurn(); await tick(2000); r.ntd = [h0, S().live.current.z.hand.length, S().live.current.turn, S().hist.entries.slice(-4).map((e) => e.label.slice(0, 30))]; }],
      ["mMill", /(?:^|、)いずれかの墓地にカードが置かれた時|(?:^|、)カードを自分の墓地に置いた時/, async () => { S().queue([S().mkEff(base.battle[1], "点検：墓地へ", [{ k: "top", n: 1, up: false, tap: false, to: "grave", may: false }])]); await tick(400); }],
      ["mShGrave", /(?:^|、)自分の墓地にシールドが置かれた時/, async () => fxRun("点検：シールドを墓地へ", [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "点検" }], base.shield[0])],
      ["mReani", /(?:^|、)カードが自分の墓地からバトルゾーンに置かれた時|(?:^|、)カードを自分の墓地からバトルゾーンに出した時|はじめてカードが自分の墓地から離れた時/, async () => { S().change("点検：墓地に1体", (s2) => { s2.z.hand = s2.z.hand.filter((b) => b !== hcr); s2.z.grave.push(hcr); }); await tick(100); await fxRun("点検：墓地から出す", [{ k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: {}, cond: "点検" }], hcr); }],
      ["mGyAny", /(?:^|、)自分の他のクリーチャーがどこからでも墓地に置かれた時|(?:^|、)このクリーチャーが、?どこからでも墓地に置かれた時/, async () => fxRun("点検：破壊", [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "点検" }], ls.some((l) => /このクリーチャーが、?どこからでも墓地/.test(l)) ? X : base.battle[0])],
      ["mManaAny", /(?:^|、)いずれかのプレイヤーが自身のマナゾーンにカードを置いた時|(?:^|、)カードが、?その持ち主の手札以外のゾーンからマナゾーンに置かれた時/, async () => { S().queue([S().mkEff(base.battle[1], "点検：マナへ", [{ k: "top", n: 1, up: false, tap: false, to: "mana", may: false }])]); await tick(400); }],
      ["mXgEnt", /(?:^|、)(?:自分の)?クロスギアを(?:バトルゾーンに出した|ジェネレートした)時|(?:^|、)(?:自分の|この)クロスギアが出た時/, null],
      ["mCastle", /(?:^|、)自分の城をシールドゾーンに置いた時/, null],
      ["mAuraOff", /(?:^|、)このオーラがバトルゾーンから自分の墓地に置かれた時|(?:^|、|。)これを付けたクリーチャーがバトルゾーンを離れた時/, null],
      ["mGyHand", /(?:^|、)カードを自分の墓地から手札に戻した時/, async () => fxRun("点検：墓地から戻す", [{ k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "hand", f: {}, cond: "点検" }], base.grave[0])],
      ["mXTap", /(?:^|、)これを装備したクリーチャーが各ターンはじめてタップした時/, null],
      ["mSumHand", /(?:^|、)クリーチャーが自分の手札から召喚によって出た時/, null],
      ["mViaDDD", /「D・D・D」によって出た時/, null],
      ["mViaKiri", /「キリフダッシュ」能力によって(?:バトルゾーンに)?出た時/, null],
      ["mViaVivid", /自分のクリーチャーを「ビビッドロー」能力を使って召喚した時/, null],
      ["mMugetsu", /(?:^|、)自分の魔導具をバトルゾーンに出した時、[^\n]*このクリーチャーを自分の手札|(?:^|、)自分の「無月の門」(?:能力)?を使った時/, null],
      ["mBR", /(?:^|、)各ターン、はじめて自分のBR能力を使った時/, null],
      ["mExl", /(?:^|、)(?:このクリーチャーの)?「EXライフ」シールドが(?:自分のシールドゾーンを)?離れた時/, null],
      ["mAwake5", /(?:^|、)自分が、?コスト5以上の、?クリーチャーではないカードを実行した時/, null],
      ["mRyuUntap", /(?:^|、)自分のドラゴンがアンタップした時/, null],
      ["mKaihou", /(?:^|、)このクリーチャーが禁断解放した時/, null],
      ["mRitDes", /(?:^|、)クリーチャーが破壊された時、このターン中、他に2体以上破壊されていたら/, null],
      ["mEnterReplSelf", /^(?:ドラゴンではない)?(?:クリーチャー|エレメント)が(?:手札以外から)?出る時、[^。]{0,20}かわりに|^プレイヤーが召喚以外の方法でクリーチャーを出す時、[^。]{0,20}かわりに/, null],
      ["mManaUntap", /自分のターンのはじめに、?このクリーチャーはアンタップしない|このクリーチャーは、?自分のターンのはじめにアンタップしない|自分のターンのはじめにアンタップしない。?$/, null],
      ["mDragEnt", /(?:^|、)自分のドラグハートを(?:バトルゾーンに)?出した時/, async () => { HCRC = withText("不滅槍 パーフェクト"); }],
    ];
    for (const [key, re, fn, z0] of T) {
      const n0 = key === "mEnterReplSelf" ? allTx2(card).split("\n").filter((l) => re.test(l.replace(/^[^、。:：]{1,14}[:：]/, "").trim())).length : nmL(re); if (!n0) continue;
      // 12-24 夜：クロスギア・城・オーラ（付ける・外す）
      if (key === "mXgEnt") { const self = /クロスギア/.test(card.t || ""); HCRC = self ? null : withText("イモータル・ブレード"); await tryT(key, self ? "hand" : zoneOfX(), null, () => S().queue(S().selfPutOut(self ? X : hcr, { to: "battle", from: "hand" })), null, null, "*", n0); HCRC = null; continue; }
      if (key === "mCastle") { HCRC = withText("ハッスル・キャッスル"); await tryT(key, zoneOfX(), null, () => S().change("点検：城で要塞化", (s2) => { s2.z.hand = s2.z.hand.filter((b) => b !== hcr); s2.z.battle.push(hcr); s2.cards[hcr] = { ...s2.cards[hcr], fort: base.shield[0] }; }), null, null, "*", n0); HCRC = null; continue; }
      if (key === "mXTap") { await tryT(key, "battle", null, () => S().attack(base.battle[0], "player"), { cross: base.battle[0] }, null, "*", n0); continue; }
      if (key === "mSumHand") { await tryT(key, "battle", null, () => S().useCard(hcr, "battle", "creature"), null, null, "*", n0); continue; }
      if (key === "mViaDDD" || key === "mViaKiri") { await tryT(key, "hand", null, () => S().useCard(X, "battle", "creature", (process.env.NEGVIA ? undefined : { label: key === "mViaDDD" ? "D・D・D" : "キリフダッシュ", cost: 0 })), null, async () => { await tick(400); }, "*", n0); continue; }
      if (key === "mViaVivid") { await tryT(key, "battle", null, () => S().useCard(hcr, "battle", "creature", process.env.NEGVIA ? undefined : { label: "ビビッドロー", cost: 0 }), null, async () => { await tick(400); }, "*", n0); continue; }
      if (key === "mMugetsu") {
        // 12-24 夜：無月の門（魔導具を出した時）。このカードが門なら手札に、門を使った時の能力なら墓地に置き、門は《ストロング・ゲドー 卍》
        const gate = /無月の門[:：]/.test(allTx2(card)) && !/無月の門」(?:能力)?を使った時/.test(ls.join("\n"));
        const MD = withText("堕魔 グリゲドル"), GD = withText("ストロング・ゲドー 卍");
        HCRC = MD;
        await tryT(key, gate ? "hand" : "grave", null, () => {
          S().change("点検：魔導具をそろえる", (s2) => { base.grave.forEach((g) => (s2.cards[g] = { ...s2.cards[g], n: MD.n, c: MD })); if (!gate) { s2.cards.gate1 = { id: "gate1", n: GD.n, c: GD, tap: false, up: true, under: [] }; s2.z.hand.push("gate1"); } });
          S().useCard(hcr, "battle", "creature", { label: "点検", cost: 0 });
        }, null, async () => {
          for (let i = 0; i < 12; i++) {
            await tick(100);
            const dq = S().trigAskRef.current; if (dq && dq.dc) { await act(async () => { S().trigAskRef.current = { ...dq, dc: { ...dq.dc, on: dq.dc.items.map((y) => y.k) } }; S().trigDecide(); await sleep(20); }); continue; } // 12-26：宣言の画面
            const f = S().fxRef.current; const st = f && f.steps && f.steps[f.i];
            if (st && st.k === "mugetsu") { if (gate) break; await act(async () => { S().setF({ ...f, sel: [base.battle[0], base.battle[1], base.grave[0], base.grave[1]] }); await sleep(20); }); const bt = [...el.querySelectorAll("button")].find((b) => /^召喚する（/.test(b.textContent.trim())); if (bt) await act(async () => { bt.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await sleep(30); }); await tick(400); break; }
          }
        }, "*", n0);
        HCRC = null; continue;
      }
      if (key === "mBR") { // 12-24 夜：《つぶやきブルーバード》BR能力をもう一度（バズレンダの呪文を唱えた時、効果の中に「もう一度使う」が入るか）
        try { await reset(card, "battle"); const SP = withText("【奇跡】まさかの神引き!!【豪運】"); S().change("点検：バズレンダの呪文", (s2) => { s2.cards[spellId] = { ...s2.cards[spellId], n: SP.n, c: SP }; }); await tick(30); await act(async () => { S().useCard(spellId, "grave", "spell", { label: "点検", cost: 0 }); await sleep(20); }); let hit = 0; for (let i = 0; i < 10 && !hit; i++) { await tick(80); const f = S().fxRef.current; if (f && (f.steps || []).some((y) => y.k === "ask" && y.src === X)) hit = 1; } (r.e = r.e || {})[key] = 1; r.t[key] = hit; } catch (e) { r.t[key] = "err:" + String(e && e.message).slice(0, 120); }
        continue;
      }
      if (key === "mExl") { await tryT(key, "battle", null, () => {}, { exl: [base.shield[0]], tap: true }, async () => { await fxRun("点検：シールドを手札へ", [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "hand", f: {}, cond: "点検" }], base.shield[0]); await tick(300); }, "*", n0); continue; }
      if (key === "mAwake5" || key === "mRyuUntap") { // 12-24 夜：覚醒（コスト5以上の呪文を唱えた時）・龍解（自分のドラゴンがアンタップした時）：裏返ったかで見る
        try {
          if (key === "mRyuUntap") HCRC = withText("ボルシャック・ドラゴン");
          await reset(card, "battle", key === "mRyuUntap" ? { fort: undefined } : {});
          if (key === "mAwake5") { const SP = withText("エナジー・ゼロ"); S().change("点検：コスト5の呪文", (s2) => { s2.cards[spellId] = { ...s2.cards[spellId], n: SP.n, c: SP }; }); await tick(30); await act(async () => { S().useCard(spellId, "grave", "spell", { label: "点検", cost: 0 }); await sleep(20); }); }
          else { S().change("点検：ドラゴンをタップ", (s2) => { s2.cards[base.battle[0]] = { ...s2.cards[base.battle[0]], tap: true }; }); await tick(30); await act(async () => { S().toggleTap(base.battle[0]); await sleep(20); }); }
          let hit = 0; for (let i = 0; i < 30 && !hit; i++) { await tick(150); const L0 = S().live.current; const c0 = L0.cards[X]; if (c0 && c0.n !== card.n) hit = 1; const bt = [...el.querySelectorAll("button")].find((b) => /^(?:裏返す|使う|はい)$/.test(b.textContent.trim())); if (bt && !hit) await act(async () => { bt.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await sleep(20); }); }
          if (!hit && count("*") > 0) hit = 1; // 点検の画面には裏の面を探すカードの一覧がない（cardDb なし）ので、裏返す効果が待機に入ったところまでを見る
          (r.e = r.e || {})[key] = 1; r.t[key] = hit; if (process.env.LOGS) LOGS[key] = [(w.__dmlogSweepLog || []).map((e) => `${e.src === X ? "X" : e.src}:${e.kind}:${(e.name || "").slice(0, 8)}`), S().hist.entries.slice(-4).map((e) => e.label.slice(0, 50)), JSON.stringify(S().fxRef.current && S().fxRef.current.steps).slice(0, 200), (S().pendRef.current || []).length]; if (!hit) (r.b = r.b || {})[key] = [...el.querySelectorAll("button")].map((b) => b.textContent.trim()).filter((t) => t && !BTN0.has(t)).slice(0, 8);
        } catch (e) { r.t[key] = "err:" + String(e && e.message).slice(0, 120); }
        HCRC = null; continue;
      }
      if (key === "mKaihou") { // 12-24 夜：禁断クリーチャー「このクリーチャーが禁断解放した時」：表の鼓動（card.fr）に封印を付けて置き、外して裏返す
        try {
          const fr = card.fr && withText(card.fr); if (!fr) continue;
          await reset(fr, "battle", { kndn: 1, seal: base.deck.slice(0, 1) });
          await act(async () => { S().change("点検：封印を外す", (s2) => { const sl = s2.cards[X].seal || []; s2.cards[X] = { ...s2.cards[X], seal: [] }; sl.forEach((id) => s2.z.grave.push(id)); }); await sleep(20); });
          let hit = 0; for (let i = 0; i < 20 && !hit; i++) { await tick(100); if (S().live.current.cards[X].n === card.n && count("*") > 0) hit = 1; }
          (r.e = r.e || {})[key] = 1; r.t[key] = hit; if (process.env.LOGS) LOGS[key] = [S().live.current.cards[X].n, (w.__dmlogSweepLog || []).map((e) => `${e.src === X ? "X" : e.src}:${e.kind}`), S().hist.entries.slice(-3).map((e) => e.label.slice(0, 50))];
        } catch (e) { r.t[key] = "err:" + String(e && e.message).slice(0, 120); }
        continue;
      }
      if (key === "mRitDes") { const ZM = withText("滅亡の起源 零無"); await tryT(key, "battle", null, () => S().change("点検：零無を置いて3体破壊", (s2) => { s2.cards.zm1 = { id: "zm1", n: ZM.n, c: ZM, tap: false, up: true, under: [], zm: true }; s2.z.battle.push("zm1"); s2.z.hand = s2.z.hand.filter((b) => b !== hcr); s2.z.battle.push(hcr); }), null, async () => { await tick(100); S().change("点検：3体破壊", (s2) => { for (const b of [base.battle[0], base.battle[1], hcr]) { s2.z.battle = s2.z.battle.filter((y) => y !== b); s2.z.grave.push(b); } }); await tick(600); }, "*", n0); continue; }
      if (key === "mEnterReplSelf") { // 12-24 夜：自分の場の「（お互いの）クリーチャーが出る時、かわりに〜」：墓地から出す。出ないで、出た時も働かないか
        try {
          HCRC = withText("アクア・ハルカス");
          await reset(card, "battle");
          await act(async () => { S().change("点検：墓地へ", (s2) => { s2.z.hand = s2.z.hand.filter((b) => b !== hcr); s2.z.grave.push(hcr); }); await sleep(20); });
          await fxRun("点検：墓地から出す", [{ k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "battle", f: {}, cond: "点検" }], hcr);
          await tick(500);
          const L0 = S().live.current; const zn = Object.keys(L0.z).find((z) => L0.z[z].includes(hcr));
          const effs = (w.__dmlogSweepLog || []).filter((e) => e.src === hcr);
          (r.e = r.e || {})[key] = 1; r.t[key] = zn !== "battle" && !effs.length ? 1 : 0; r.erz = zn;
        } catch (e) { r.t[key] = "err:" + String(e && e.message).slice(0, 120); }
        HCRC = null; continue;
      }
      if (key === "mManaUntap") { // 12-24 夜：「自分のターンのはじめにアンタップしない」はバトルゾーンだけ（マナゾーンではアンタップする：楯教の求道者 ザゼ・ゼーン）
        try {
          await reset(card, "mana", { tap: true }); await act(async () => { S().nextTurn(); await sleep(20); }); await tick(1500);
          const inMana = !S().live.current.cards[X].tap;
          await reset(card, "battle", { tap: true }); await act(async () => { S().nextTurn(); await sleep(20); }); await tick(1500);
          const inBattle = !!S().live.current.cards[X].tap;
          (r.e = r.e || {})[key] = 1; r.t[key] = inMana && inBattle ? 1 : 0; r.mu = [inMana, inBattle];
        } catch (e) { r.t[key] = "err:" + String(e && e.message).slice(0, 120); }
        continue;
      }
      if (key === "mAuraOff") { await tryT(key, "battle", null, () => {}, { aura: base.battle[1] }, async () => { await fxRun("点検：破壊", [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "点検" }], base.battle[1]); }, "*", n0); continue; }
      if (key === "mDragEnt") { HCRC = withText("不滅槍 パーフェクト"); await tryT(key, zoneOfX(), null, () => S().queue(S().selfPutOut(hcr, { to: "battle", from: "hand" })), null, null, "*", n0); HCRC = null; continue; }
      await tryT(key, z0 || zoneOfX(), null, () => {}, null, async () => { await fn(); }, "*", n0);
    }
  }
  if (ONLY === "rest") {
    const ls = allTx2(card).split("\n").map((l) => l.replace(/（[^）]*）/g, ""));
    const nm = (re) => ls.filter((l) => re.test(l) && !/かわりに/.test(l)).length;
    const host = base.battle[0];
    const ndRx = /(?:^|、)(?:この(?:ドラグハート|フィールド|タマシード|D2フィールド|カード|城|キング・セル|オーラ)|これ)が(?:バトルゾーンに)?出た時/;
    if (!isCr(card) && nm(ndRx)) await tryT("ndPut", "hand", null, () => { const ef = S().selfPutOut(X, { to: "battle", from: "hand" }); S().queue(ef); }, null, null, "*", nm(ndRx));
    const cxRx = /(?:^|、)これを(?:クロス|装備)したクリーチャーが攻撃する時/;
    if (nm(cxRx)) await tryT("crossAtk", "battle", null, () => S().attack(host, "player"), { cross: host }, null, "*", nm(cxRx));
    const auAtk = /(?:^|、)これを付けたクリーチャーが攻撃する時/;
    if (nm(auAtk)) await tryT("auraAtk", "battle", null, () => S().attack(host, "player"), { aura: host }, null, "*", nm(auAtk));
    // 場以外の動き（12-24 夕方）：シールド・マナ・墓地に置いた時
    const mvT = (key, re, zone, fn, extra) => nm(re) && tryT(key, zone, null, fn, extra || null, null, "*", nm(re));
    await mvT("shIn", /自分のシールドゾーンにカードが置かれた時/, /手札から(?:バトルゾーンに)?出してもよい/.test(ls.join("\n")) ? "hand" : "battle", () => S().change("点検：山札の上をシールドへ", (s2) => { const d = s2.z.deck.shift(); s2.z.shield.push(d); }));
    await mvT("manaIn", /自分のマナゾーンにカードを置いた時/, "battle", () => S().change("点検：手札をマナへ", (s2) => { s2.z.hand = s2.z.hand.filter((b) => b !== hcr); s2.z.mana.push(hcr); }));
    await mvT("manaSelf", /このカードを自分の(?:手札から)?マナゾーンに置いた時/, "hand", () => S().useCard(X, "mana"));
    await mvT("gyAny", /(?:^|、)(?:自分の)?(?:他の)?クリーチャーがどこからでも自分の墓地に置かれた時/, "battle", () => S().change("点検：ほかのクリーチャーを墓地へ", (s2) => { s2.z.battle = s2.z.battle.filter((b) => b !== host); s2.z.grave.push(host); }));
    // 12-24 夕方（続き）：シールド・マナ・墓地の動き、タップ・アンタップ、墓地から出た時、呪文を唱えた時
    const mvZ = (from, to, pick) => () => S().change("点検：カードを動かす", (s2) => { const id = pick(s2); if (id == null) return; s2.z[from] = s2.z[from].filter((b) => b !== id); s2.z[to].push(id); });
    // 12-24 夕方：覚醒・龍解した時（同じ場所のカードが裏返る）：いったん別の面にしてから、このカードの面に戻す
    await mvT("flipMe", /(?:^|、)このクリーチャーが(?:覚醒|龍解|覚醒リンク)した時/, "battle", () => { const c0 = S().live.current.cards[X]; S().change("点検：裏の面にする", (s2) => { s2.cards[X] = { ...s2.cards[X], n: FILL[0], c: fill[Object.keys(fill)[0]].c }; }); S().change("点検：覚醒・龍解する", (s2) => { s2.cards[X] = { ...s2.cards[X], n: c0.n, c: c0.c, flipFrom: FILL[0] }; }); });
    // 12-24 夜：はじめてタップした時・はじめて出た時・はじめて破壊された時・呪文を使った時・O・ドライブ・ジャストダイバー
    await mvT("tapFirst", /このクリーチャーが、?(?:各ターン)?(?:はじめて|はじめてまたは2度目に)タップ(?:し|され)た時/, "battle", () => S().attack(X, "player"));
    { const re = /(?:各ターン、?)?はじめて、?(?:自分の)?(?:他の)?クリーチャーが出た時/; if (nm(re)) await tryT("firstEnt", "battle", null, () => { S().useCard(hcr, "battle", "creature"); }, null, async () => { await tick(200); S().clearUI(); if (S().fxRef.current) S().fxStop(); await tick(100); S().useCard(hcr2, "battle", "creature"); await tick(250); }, "*", nm(re)); }
    await mvT("firstDes", /はじめて(?:、)?クリーチャーが破壊された時/, "battle", () => S().change("点検：クリーチャーを破壊する", (s2) => { const b0 = s2.z.battle.find((b) => b !== X); s2.z.battle = s2.z.battle.filter((b) => b !== b0); s2.z.grave.push(b0); }));
    await mvT("castNC", /はじめて自分がクリーチャー以外のカードを使った時|プレイヤーが呪文を唱えるかクリーチャーを召喚した時/, "battle", () => S().useCard(spellId, "grave", "spell"));
    { const odL = ls.filter((l) => /^OD\s*(?:\[?(?:光|水|闇|火|自然)(?:\(\d\))?\]?)?\s*[−\-ー―]?\s*このクリーチャー(?:を(?:バトルゾーンに)?出した|が出た)時/.test(l));
      const odM = allTx2(card).match(/O・ドライブ[\s−\-ー―]*([^\n(（]*)/); const odCs = odM ? (odM[1].match(/光|水|闇|火|自然/g) || []) : []; const odC = odCs[0] || null;
      const civsIn = [...new Set(odL.map((l) => (l.match(/^OD\s*\[?(光|水|闇|火|自然)/) || [])[1]).filter(Boolean))];
      for (const cv of (civsIn.length ? civsIn : odC ? [""] : [])) {
        const exp = odL.filter((l) => !cv || l.includes(cv)).length;
        const od = cv ? [cv] : odCs.length > 1 ? odCs : [odC, ""];
        await tryT(`od${cv || ""}`, "hand", null, () => S().useCard(X, "battle", "creature", { label: "O・ドライブ", cost: 1, od }), null, null, "*", exp);
      }
    }
    await mvT("sumSelf", /(?:^|、)このクリーチャーを召喚して(?:バトルゾーンに)?出した時|(?:^|、)このクリーチャーが召喚されて(?:バトルゾーンに)?出た時/, "hand", () => S().useCard(X, "battle", "creature"));
    if (/(?:^|\n)ジャストダイバー/.test(ls.join("\n")) && isCr(card)) await tryT("jd", "hand", null, () => S().useCard(X, "battle", "creature"), null, async () => { await tick(150); r.jdv = (S().live.current.cards[X] || {}).jd ? 1 : 0; }, "*", 1);
    if (r.jdv != null) { r.t.jd = r.jdv; delete r.jdv; }
    // 12-24 夜：ゴッドとリンクした時：リンクできるゴッドをバトルゾーンに置き、このカードを召喚してリンクのボタンを押す
    { const re = /(?:^|、)このクリーチャーが(?:ゴッドと)?リンクした時/; const n0 = nm(re);
      if (n0 && isCr(card)) {
        const hasKw = (c, k) => GL.E.cleanText((c && c.e) || "").split("\n").some((l) => l.trim().startsWith(k));
        const gl = GL.E.glinkOf(card);
        const pk = gl && list.find((c0) => { if (!/ゴッド/.test((c0.r || []).join("") + (c0.t || "")) || c0.n === card.n) return false; const p0 = withText(c0.n); if (!p0 || /リンクした時|出た時/.test(p0.e || "")) return false; const s0 = { z: { battle: [0, 1] }, cards: { 0: { n: p0.n, c: p0, up: true }, 1: { n: card.n, c: card, up: true } } }; try { return GL.G.glinkCands(s0, 1, gl, hasKw).includes(0); } catch { return false; } });
        if (!pk) r.t.gLink = "nofit";
        else {
          HCRP = withText(pk.n);
          await tryT("gLink", "hand", null, () => S().useCard(X, "battle", "creature"), null, async () => {
            for (let i = 0; i < 8; i++) { await tick(100); const b = [...el.querySelectorAll("button")].find((b0) => b0.textContent.trim() === `《${pk.n}》`); if (b) { await act(async () => { b.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await sleep(30); }); await tick(300); break; } }
          }, "a16god", n0);
          HCRP = null;
        }
      }
    }
    // 12-24 夜：封印がすべてなくなった時・封印が外された時（禁断）：封印を付けて置き、外す
    { const re = /封印が(?:すべて(?:なくなった|外れた)|外された)時/; const n0 = nm(re);
      if (n0) await tryT("sealOff", "battle", null, () => S().change("点検：封印を外す", (s2) => { const sl = s2.cards[X].seal || []; s2.cards[X] = { ...s2.cards[X], seal: [] }; sl.forEach((id) => { s2.z.grave.push(id); }); }), { seal: base.deck.slice(0, 1), ...(/禁断の鼓動|最終禁断フィールド/.test(card.t || "") ? { kndn: 1, ...(/最終禁断/.test(card.t || "") ? { fs: 1 } : {}) } : {}) }, /禁断の鼓動|最終禁断フィールド/.test(card.t || "") ? async () => { await tick(200); r.flv = (S().live.current.cards[X] || {}).n !== card.n ? 1 : null; } : null, "*", 1);
      if (r.flv != null) { r.t.sealOff = r.flv; delete r.flv; }
    }
    // 12-24 夜（続き）：タマシードが出た時・付けた／クロスしたクリーチャーが破壊された時・オシオキムーン・呪文を唱えた時
    { const re = /(?:^|、)(?:各ターンはじめて)?自分の(?:他の)?タマシードが出た時|(?:^|、)このタマシードまたは、?名前に《[^》]+》とある自分の他のタマシードが出た時/; const n0 = nm(re);
      if (n0) { const coin = ls.some((l) => /このタマシードまたは、?名前に《/.test(l)); HCRC = coin ? card : withText("アカシック・ヴィジョン");
        await tryT("tamaEnt", "battle", null, () => { const ef = S().selfPutOut(hcr, { to: "battle", from: "hand" }); S().queue(ef); }, null, null, "*", n0); HCRC = null; } }
    await mvT("auraDes", /(?:^|、)これを(?:付けた|クロスした|装備した)クリーチャーが破壊された時/, "battle", () => S().change("点検：付けたクリーチャーを破壊する", (s2) => { s2.z.battle = s2.z.battle.filter((b) => b !== base.battle[0]); s2.z.grave.push(base.battle[0]); }), /これをクロスした|これを装備した/.test(ls.join("\n")) ? { cross: base.battle[0] } : { aura: base.battle[0] });
    await mvT("shLeave", /＜オシオキムーン＞カードが自分のシールドゾーンを離れた時|(?:^|、)カードが自分のシールドゾーンを離れた時/, "battle", () => S().change("点検：シールドを手札へ", (s2) => { const d = s2.z.shield[0]; s2.z.shield = s2.z.shield.slice(1); s2.z.hand.push(d); }));
    await mvT("castAny", /(?:^|、)(?:各ターン、自分がはじめて|自分の(?:手札から)?)呪文を唱えた時|プレイヤーがクリーチャーを召喚した時または呪文を唱えた時|いずれかのプレイヤーが自身の手札から呪文を唱えた時|自分のタマシードを使った時または呪文を唱えた時|自分の呪文または他のタマシードを使った時/, "battle", () => S().useCard(spellId, "grave", "spell"));
    await mvT("gShIn", /この(?:G城|シールド)が表向きで、?自分のシールドゾーンに置かれた時|このクリーチャーを表向きにして自分のシールドゾーンに加えた時/, "hand", () => S().change("点検：このカードを表向きでシールドへ", (s2) => { s2.z.hand = s2.z.hand.filter((b) => b !== X); s2.z.shield.push(X); s2.cards[X] = { ...s2.cards[X], up: true }; }));
    await mvT("shOut", /(?:自分の)?シールドゾーンから(?:カードが)?(?:手札または)?墓地に置かれた時|カードが自分のシールドゾーンから(?:手札または)?墓地に置かれた時/, "battle", mvZ("shield", "grave", (s2) => s2.z.shield[0]));
    await mvT("shAdd", /(?<!表向きで、?)(?:カードが)?(?:自分の)?シールドゾーンに(?:カードが)?(?:置かれた|加えられた)時/, "battle", mvZ("deck", "shield", (s2) => s2.z.deck[0]));
    await mvT("manaOut", /マナゾーンから墓地に置かれた時|カードが(?:自分の)?マナゾーンを離れた時/, "battle", mvZ("mana", "grave", (s2) => s2.z.mana[0]));
    await mvT("deckGy", /カードを\d+枚以上自分の山札の上から墓地に置いた時/, "battle", () => S().change("点検：山札の上から3枚を墓地へ", (s2) => { for (let i = 0; i < 3; i++) s2.z.grave.push(s2.z.deck.shift()); }));
    await mvT("tapMe", /(?<!能力を使って)このクリーチャーを(?:自分で)?タップした時|このクリーチャーが(?:はじめて)?タップされた時/, "battle", () => S().attack(X, "player"));
    await mvT("untapMe", /このクリーチャーがアンタップ(?:し|され)た時/, "battle", () => S().toggleTap(X), { tap: true });
    await mvT("fromGy", /このクリーチャーが自分の墓地から(?:バトルゾーンに)?出た時/, "grave", () => S().queue(S().selfPutOut(X, { to: "battle", from: "grave" })));
    await mvT("gyDeck", /このクリーチャーが(?:どこからでも|自分の山札から)(?:自分の)?墓地に置かれた時/, "deckTop", () => S().change("点検：山札の上を墓地へ", (s2) => { s2.z.deck = s2.z.deck.filter((b) => b !== X); s2.z.grave.push(X); }));
    const auRx = /(?:^|、|\n|）)(?:これ|このオーラ)を(?:自分の)?クリーチャーに付けた時/;
    if (nm(auRx)) await tryT("auraOn", "hand", null, () => S().queue(S().auraAttach([X], host)), null, null, "*", nm(auRx));
  }
  if (!ONLY && isSp(card)) { await tryT("spell", "hand", "spell", () => S().useCard(X, "grave", "spell")); await tryT("mekSpell", "deckTop", "spell", mek("cast"), null, pickX); }
  if (!ONLY && lowSp) { await tryT("spell2", "hand", null, () => S().useCard(X, "grave", "spell", { side: true }), null, null, "spell"); await tryT("mekSpell2", "deckTop", null, mek("cast"), null, pickX, "spell"); }
  if (errs.length > e0 && !Object.keys(r.t).length) r.err = errs.slice(e0, e0 + 1).join("").slice(0, 200);
  if (process.env.LOGS) r.log = LOGS; if (w.__dbgE) { r.dbg = w.__dbgE.slice(-6); w.__dbgE = []; }
  out.write(JSON.stringify(r) + "\n");
}
await new Promise((res) => out.end(res)); // 書き終わるのを待ってから終える（前は最後の行が抜けることがあった）
process.stderr.write(`done ${names.length} in ${Math.round((Date.now() - t0) / 1000)}s\n`);
process.exit(0);
