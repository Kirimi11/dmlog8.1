// 12-28（1228c）：一人回しでも、選ぶ物がない時は押さずにブレイクまで進む（枝 claude/break-auto の直し）。node tools/brk-solo-test.mjs [-v]
import { ROOT } from "./headless/hooks.mjs";
import { readPub, load } from "./headless/match.mjs";
const { makeWindow } = await import(new URL("../src/headless/dom.js", import.meta.url));
const { makeClock, rng } = await import(new URL("../src/headless/sim.js", import.meta.url));
const { effectsOf, matchFilter } = await import("../src/effects.js");
const texts = JSON.parse(readPub("cards-text.json")), list = JSON.parse(readPub("cards.json")), by = new Map((Array.isArray(list) ? list : Object.values(list)).map((x) => [x.n, x]));
const card = (n) => { const x = by.get(n); if (!x) throw new Error("カードがない：" + n); return { ...x, n, e: (texts[n] || [""])[0] }; };
let ng = 0;
const ok = (c, m) => { if (!c) ng++; if (!c || process.argv.includes("-v")) console.log(c ? "OK" : "NG", m); };
globalThis.__scr = globalThis.__scr || {};
const errs = [];
const deck = [["ボルシャック・ドラゴン", 4], ["天災 デドダム", 4], ["カンゴク入道", 4], ["邪鬼 コオニ-4", 4], ["アクア・ハルカス", 4], ["ヘブンズ・ゲート", 4], ["青銅の鎧", 4], ["予言者コロン", 4], ["フェアリー・ライフ", 4], ["地獄スクラッパー", 4]].filter(([n]) => by.has(n)).map(([n, q]) => ({ n, q }));
const C = makeClock(), rooms = new Map(), results = {};
C.onError = (x) => errs.push(String((x && x.stack) || x).slice(0, 400));
const fetchOf = async (u) => { const t = readPub(String(u).replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, "").replace(/^\//, "")); return t != null ? { ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t } : { ok: false, status: 404, json: async () => ({}), text: async () => "" }; };
async function screen(name, vsAuto) {
  const rnd = rng(name.length * 77 + name.charCodeAt(0));
  const w = makeWindow({ now: () => 1798000000000 + C.now, perf: () => C.now, random: rnd, setTimeout: (f, ms, ...a) => C.add(f, ms, false, a), clearTimeout: C.clear, setInterval: (f, ms, ...a) => C.add(f, ms, true, a), clearInterval: C.clear, fetch: fetchOf, search: "", shared: { __dmlogCpuRooms: rooms, __dmlogCpuResults: results } });
  w.__dmlogSweepOn = 1; w.localStorage.setItem("dmlog_vs_pid", "pid" + name);
  const e = await load(name, w);
  e.setEnv({ setTimeout: (f, ms) => C.add(f, ms, false, []), onError: (x) => errs.push(name + " " + String((x && x.stack) || x).slice(0, 400)) });
  await e.loadCards(); await e.loadCardText();
  const S = await import(`file://${ROOT.replace(/\/$/, "")}/src/SoloPlay.jsx?s=${name}`);
  const db = e.cardsNow ? e.cardsNow() : null;
  const rows = deck.map((x) => ({ ...x, c: (db && e.findCard(db, x.n)) || card(x.n) }));
  const el = w.document.body; el.kids = [];
  const root = e.createRoot(el);
  root.render(e.createElement(S.default, { rows, onZoom() {}, deckName: name, ...(vsAuto ? { vsAuto } : {}) }));
  return { w, el, name, of: (n) => ({ ...((db && e.findCard(db, n)) || card(n)), n }), api: () => (w.__dmlogSweepBy || {})[name] || w.__dmlogSweep };
}
const run = async (ms) => { const t = C.now + ms; let n = 0; while (C.now < t && n++ < 60000) if (!(await C.step())) break; };
const btns = (s) => [...s.w.document.querySelectorAll("button")].map((b) => ({ b, t: String(b.innerText || "").trim(), off: !!b.disabled }));
const skipOf = (s) => btns(s).filter((x) => /^(選ばない|しない|使わない|置かない|飛ばす|使わない（手で処理）)$/.test(x.t));
const find = (s, rx) => btns(s).find((x) => rx.test(x.t) && !x.off);
// ---- ここから場面 ----
const s = await screen("solo"), W2 = "ボルシャック・ドラゴン";
await run(1500); { const b = find(s, /^(対戦開始|始める|このまま始める|キープ|マリガンしない)/); if (b) { b.b.click(); await run(800); } }
const set = async (battle, opp, hand = []) => { s.api().change("盤面", (g) => { const take = () => g.z.deck.shift(); for (const z of ["battle", "hand", "mana", "grave", "shield"]) { g.z.deck.push(...g.z[z]); g.z[z] = []; } const put = (z, nm) => { const i = take(), k = s.of(nm); g.cards[i] = { ...g.cards[i], c: k, n: nm, art: null, up: z !== "shield", tap: false, sick: false, und: [] }; g.z[z].push(i); return i; }; battle.forEach((n) => put("battle", n)); hand.forEach((n) => put("hand", n)); for (let i = 0; i < 5; i++) put("shield", "天災 デドダム"); g.opp = opp; g.atk = null; g.tmp = []; g.turn = Math.max(g.turn || 1, 3); }); await run(400); };
const kw = (k) => s.api().change("能力", (g) => { g.tmp = [...(g.tmp || []), { id: g.z.battle[0], text: "点検", until: "turn", power: 0, kws: [k], bplus: 0, ref: null, srcName: "点検", n: 1 }]; });
const L = () => s.api().live.current, seen = [];
const atk = async (press = null, ms = 6000) => { seen.length = 0; s.api().attack(L().z.battle[0], "player"); for (let i = 0; i < ms / 200 && (i < 5 || L().atk || s.api().fxRef.current); i++) { await run(200); const d = s.api().trigAskRef && s.api().trigAskRef.current && s.api().trigAskRef.current.dc; if (press && d && d.items && !d.on.length) { d.on = [d.items[0].k]; seen.push(d.items[0].kind); s.api().trigDecide(); } const us = press && [...s.w.document.querySelectorAll("[data-opt]")].find((x) => /(?:^|》)使う$/.test(String(x.textContent || "").trim())) /* 12-29：宣言した物は、使うかどうかを後で選ぶ */, g = us ? { b: us } : press && find(s, /^(この効果を処理する|選ばない|使わない|しない)/); if (g) g.b.click(); } };
const st = () => JSON.stringify({ opp: L().opp, atk: !!L().atk, b: btns(s).map((x) => x.t).filter((t) => /ブレイ|通す|攻撃|侵略|チェンジ/.test(t)) });
await set([W2], 5); await atk(); ok(L().opp === 3 && !L().atk, "W・シールド5：押さずに2つ " + st());
await set([W2], 2); kw("T・ブレイカー"); await run(200); await atk(); ok(L().opp === 0 && !L().atk, "W と T・シールド2：聞かずに全部 " + st());
await set([W2], 3); kw("T・ブレイカー"); await run(200); await atk(); ok(L().opp === 3 && !!L().atk, "W と T・シールド3：聞く " + st()); { const b = find(s, /T・|T（|T：|T \(/) || find(s, /^T/); if (b) { b.b.click(); await run(400); } const c = find(s, /^攻撃を通す/); if (c) c.b.click(); await run(2500); ok(L().opp === 0 && !L().atk, "　T を選んで通すと3つ " + st()); }
await set([W2], 2); kw("G・ブレイカー"); await run(200); await atk(); ok(L().opp === 2 && !!L().atk, "W と G・シールド2：聞く " + st()); { const c = find(s, /^攻撃を通す/); if (c) c.b.click(); await run(2500); }
await set(["轟速 ザ・レッド"], 1, ["轟く侵略 レッドゾーン"]); await atk(/^(宣言する|使う|侵略)/); await run(1500); ok(L().z.battle.some((i) => L().cards[i].n.includes("レッドゾーン")) && L().opp === 0 && !L().atk, "侵略したあと、押さずに進む " + seen.join() + st());
await set(["ボルシャック・ドギラゴン"], 1, ["蒼き団長 ドギラゴン剣"]); await atk(/^(宣言する|使う|革命チェンジ)/); await run(1500); ok(L().z.battle.some((i) => L().cards[i].n.includes("ドギラゴン剣")) && L().opp === 0 && !L().atk, "革命チェンジしたあと、押さずに進む " + seen.join() + st());
ok(!errs.length, "エラーなし " + errs[0]); console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
