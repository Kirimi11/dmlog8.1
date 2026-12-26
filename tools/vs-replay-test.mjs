// 人との対戦のリプレイ：2つの画面を「人どうし」としてつなぎ（サーバーの代わりはこのファイルの中）、番を回して決着まで進め、書いた物を確かめる
// 使い方：node tools/vs-replay-test.mjs　／　SENT=1 REPO=前のソースの場所 で、送り合った内容だけを1行で出す（前の版と比べる用）
import crypto from "node:crypto";
import { newPair } from "./headless/match.mjs";
import { DECKS } from "./headless/resume.mjs";
import { ROOT } from "./headless/hooks.mjs";
import { rng } from "../src/headless/sim.js";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const store = { a: new Map(), b: new Map() };
const idbOf = (S) => ({ open() { const r = {}; r.result = { createObjectStore() {}, close() {}, transaction() { const tx = {}, q = (f) => ({ result: f() }); tx.objectStore = () => ({ get: (k) => q(() => S.get(k)), put: (v, k) => q(() => void S.set(k, structuredClone(v))), delete: (k) => q(() => void S.delete(k)) }); setTimeout(() => tx.oncomplete(), 0); return tx; } }; setTimeout(() => r.onsuccess(), 0); return r; } });
const load = async (k, f) => (await import(`file://${ROOT}/src/${f}?s=v${k}`));

const P = await newPair("v", { look: false }), C = P.C, sent = [], room = { seats: {}, log: [], snap: {} };
const J = (x) => JSON.parse(JSON.stringify(x));
let hold = false; // 相手の盤面が届かない間
P.api = async (u, o) => {
  if (!/^\/api\/room/.test(u)) return { ok: false, status: 404, json: async () => ({}), text: async () => "" };
  const res = (x) => ({ ok: true, status: 200, json: async () => J(x), text: async () => "" });
  if (!o || o.method !== "POST") {
    const q = new URLSearchParams(u.split("?")[1]), s = +q.get("since");
    const items = hold ? [] : room.log.slice(s).map((m, j) => ({ ...m, i: s + j }));
    return res({ items, next: s + items.length, opp: hold ? null : room.snap[q.get("seat") === "p1" ? "p2" : "p1"] || null });
  }
  const b = JSON.parse(o.body);
  if (b.op === "join") {
    let me = room.seats.p1 === b.pid ? "p1" : room.seats.p2 === b.pid ? "p2" : null;
    if (!me) { me = room.seats.p1 ? "p2" : "p1"; room.seats[me] = b.pid; if (me === "p2") { room.seats.first = "p1"; room.log.push({ t: "start", first: "p1", from: "server", at: 0 }); } }
    return res({ seat: me, first: room.seats.first || null, len: room.log.length });
  }
  if (b.op === "send") { room.log.push({ ...b.msg, from: b.seat }); sent.push([b.seat, b.msg]); }
  if (b.op === "snap") { room.snap[b.seat] = b.snap; sent.push([b.seat, b.snap]); }
  if (b.op === "restart") { room.log.push({ t: "start", first: "p1", from: b.seat }); return res({ first: "p1" }); }
  return res({ ok: true });
};
const cards = (k) => { const e = P.S[k].e, db = e.cardsNow(); return DECKS[k === "a" ? 1 : 0].cards.map((x) => ({ ...x, c: e.findCard(db, x.n) })); };
const mount = async (k) => {
  const s = P.S[k], { default: Solo } = await load(k, "SoloPlay.jsx");
  s.w.document.body.kids = [];
  s.root = s.e.createRoot(s.w.document.body);
  s.root.render(s.e.createElement(Solo, { rows: cards(k), onZoom() {}, vsAuto: "test-1234", deckName: k === "a" ? "デッキA" : "デッキB", deckId: k }));
};
const btn = (k, re) => P.S[k].w.document.querySelectorAll("button").find((b) => re.test(b.textContent) && !b.disabled), txt = (k) => P.S[k].w.document.body.textContent;
const click = (k, re) => { const b = btn(k, re); if (b) b.click(); return !!b; };
const run = async (sec, until = () => false) => { const t = C.now + sec * 1000; while (C.now < t) { if (until()) return true; if (!(await C.step())) return until(); } return until(); };
for (const k of ["a", "b"]) { P.S[k].rnd = rng(k === "a" ? 11 : 12); P.S[k].w.indexedDB = idbOf(store[k]); P.S[k].w.confirm = P.S[k].w.__dmAsk = () => true; P.S[k].w.localStorage.setItem("dmlog_vs_pid", "p-" + k); }
await mount("a"); await run(3); await wait(); await run(2); await mount("b"); await run(3); await wait();
for (const k of ["a", "b"]) { await run(20, () => btn(k, /^対戦開始/)); click(k, /^対戦開始/); await run(1); }
const started = await run(60, () => /ターン終了/.test(txt("a") + txt("b")));
// 1枚マナに置いて（出せれば）番を渡すだけの人
let cut = 0;
const act = async (k) => { click(k, /^攻撃を受ける/) || click(k, /^(使わない|選ばない|しない|この効果を使わない|何も使わない)/) || click(k, /^(確認|OK|閉じる|決定|この効果を処理する|次へ)$/) || click(k, /^ターン終了/); await run(1.3); };
const over = () => ["a", "b"].every((k) => /対戦ルーム/.test(txt(k)) && !/ターン終了/.test(txt(k)));
const idx = (k) => store[k].get("index") || [];
const T0 = Date.now();
let mid = null;
for (let n = 0; n < 900 && !over() && Date.now() - T0 < 70000; n++) {
  await act("a"); await act("b");
  if (!process.env.SENT && n === 40 && !cut) { // 途中で読み直して、同じ合言葉で続ける
    cut = 1; await run(9); await wait(); mid = { row: idx("b")[0], shown: [...P.S.b.w.document.querySelectorAll('[data-replay="open"]')].length };
    P.S.b.root.unmount(); await wait(); await mount("b"); await run(6); await wait(); await run(4);
  }
}
if (process.env.SENT) { if (process.env.DUMP) (await import("node:fs")).writeFileSync(process.env.DUMP, sent.map((x) => JSON.stringify(x)).join("\n")); console.log(sent.length, crypto.createHash("md5").update(sent.map((y) => JSON.stringify(y, (k, x) => (/^(at|v|mid)$/.test(k) ? 0 : x))).sort().join() /* 時刻と、同じ瞬間の順番だけは除く */).digest("hex"), over()); process.exit(0); }
await run(3); await wait(); await wait();
ok("人どうしの対戦が最後まで進む", started && over() && !P.errs.length, JSON.stringify(P.errs.slice(0, 2)) + txt("a").slice(-200));
const { openReplay, cardOf, SnapSide } = await import("../src/cpuReplay.js");
for (const k of ["a", "b"]) {
  const I = idx(k), m = I[0];
  ok(`${k}：1つにまとまって残る・勝ち負け・相手のデッキ名`, I.length === 1 && m.vs === 1 && m.end && m.cpu === (k === "a" ? "デッキB" : "デッキA"), JSON.stringify(I));
  const d = store[k].get("d:" + m.id), R = openReplay(d), raw = JSON.parse(d);
  const own = R.steps.filter((s) => s.who === "me").length, opp = R.steps.filter((s) => s.who === "cpu").length;
  ok(`${k}：両方の手が順に並ぶ（自分${own}・相手${opp}・${Math.round(d.length / 1024)}KB）`, own > 20 && opp > 20 && R.steps.every((s, i) => !i || s.at >= R.steps[i - 1].at));
  // 隠れているカードが書かれていないか：相手の手札・裏のシールド、自分の裏のシールド
  let bad = 0;
  R.steps.forEach((s) => { ["hand", "shield"].forEach((z) => s.b && s.b.z[z].forEach((id) => { const c = cardOf(s.b, id, R.names); if (c.n !== "？" && !(z === "shield" && c.up)) bad++; })); s.a.z.shield.forEach((id) => { const c = cardOf(s.a, id, R.names); if (c.n !== "？" && !c.up) bad++; }); });
  const other = new Set(cards(k === "a" ? "b" : "a").map((x) => x.n)), seen = JSON.stringify(sent.filter(([s]) => s === (k === "a" ? "p2" : "p1")));
  ok(`${k}：相手の見えないカードは書かれない`, !bad && raw.names.every((n) => !other.has(n) || seen.includes(JSON.stringify(n).slice(1, -1)) || cards(k).some((x) => x.n === n)), String(bad));
  const last = R.steps.at(-1).b, sn = room.snap[k === "a" ? "p2" : "p1"];
  ok(`${k}：最後の相手の盤面が、届いた盤面と同じ`, !!last && last.z.battle.map((id) => cardOf(last, id, R.names).n).join() === sn.battle.map((x) => x.n || "？").join() && Math.abs(last.z.mana.length - sn.mana.length) <= 1, JSON.stringify([last && last.d, sn.deck]));
}
ok("続けられる間は、一覧に出ない（途中では決着の印がない）", mid && mid.row && !mid.row.end, JSON.stringify(mid));
ok("読み直しても、番の始めの数がそろう", (() => { const R = openReplay(store.b.get("d:" + idx("b")[0].id)); const t = R.steps.filter((s) => s.who === "me" && s.ts).map((s) => s.tn); return t.length > 5 && t.every((x, i) => x === t[0] + i); })());
{ // 相手の盤面のつなぎ方
  const names = [], nn = (x) => { if (!names.includes(x)) names.push(x); return names.indexOf(x); }, S = new SnapSide(nn);
  const o = (v, x) => ({ ph: "game", v, turn: 1, deck: 30, hand: 5, battle: [], mana: [], grave: [], shield: [null, null], log: [], ...x });
  S.read(o(1, {}), 1); S.read(o(2, { hand: 4, battle: [{ n: "A", tap: false, p: 3000 }], log: [{ i: 1, l: "《A》を使う", t: 1 }] }), 2);
  const id = S.s.z.battle[0]; S.read(o(3, { hand: 4, battle: [{ n: "A", tap: true, p: 3000 }], log: [{ i: 1, l: "《A》を使う", t: 1 }, { i: 2, l: "攻撃", t: 1 }] }), 3); const id2 = S.s.z.battle[0];
  S.read(o(4, { hand: 4, grave: ["A"], log: [{ i: 3, l: "破壊", t: 1 }] }), 4);
  ok("同じカードは、タップしても墓地へ行っても同じ番号", id === id2 && S.s.z.grave[0] === id && S.lines.length === 4 && !JSON.parse(S.lines[0]).l);
  ok("変わっていなければ書かない", !S.read(o(5, { hand: 4, grave: ["A"], log: [{ i: 3, l: "破壊", t: 1 }] }), 5) && S.lines.length === 4);
}
process.exit(ng ? 1 : 0);
