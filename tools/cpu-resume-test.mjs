// CPU対戦の「続きから」（src/cpuKeep.js・src/CpuResume.jsx・SoloPlay.jsx）
import fs from "node:fs";
import { DECKS } from "./headless/resume.mjs";
import { newPair } from "./headless/match.mjs";
import { ROOT } from "./headless/hooks.mjs";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };

// ---- 端末の置き場（IndexedDB）のかわり ----
const store = new Map();
let failPut = false;
const idb = { open() {
  const r = {}, req = (f) => { const q = {}; try { q.result = f(); } catch (e) { q.error = e; } return q; };
  r.result = { createObjectStore() {}, close() {}, transaction() { const tx = {}; setTimeout(() => (failPut && tx.put ? tx.onerror && tx.onerror() : tx.oncomplete && tx.oncomplete()), 0); tx.objectStore = () => ({ get: (k) => req(() => store.get(k)), put: (v, k) => { tx.put = 1; return req(() => failPut || store.set(k, structuredClone(v))); }, delete: (k) => req(() => store.delete(k)) }); return tx; } };
  setTimeout(() => r.onsuccess(), 0);
  return r;
} };
const wait = () => new Promise((r) => setTimeout(r, 25));

// ---- 自分の画面（CpuResume）とCPUの画面（iframe の代わりに b の窓）をつなぐ ----
const P = await newPair("h", { look: false });
const A = P.S.a, B = P.S.b, C = P.C;
const mod = (n, f) => import(`file://${ROOT}/src/${f}?s=${n}`.replace("//src", "/src"));
const K = await mod("ha", "cpuKeep.js"), { default: CpuResume } = await mod("ha", "CpuResume.jsx");
P.stop(); P.rooms.clear();
for (const s of [A, B]) s.w.indexedDB = idb;
A.w.localStorage.setItem("dmlog_lab", "1");
A.w.confirm = A.w.__dmAsk = () => true;
let rec = 0, exits = 0, picked = [];
const find = A.e.findCard, db = A.e.cardsNow();
const props = (d = DECKS[1], id = "d1", ver = "v1") => ({ rows: d.cards.map((x) => ({ ...x, c: find(db, x.n) })), onZoom() {}, cpuStart: true, deckId: id, deckName: d.name, deckVer: ver, deckChoices: DECKS.map((x, j) => ({ id: "d" + j, name: x.name, total: 40, main: 40, preview: [] })), onPickDeck: (x) => picked.push(x), onExit: () => exits++, onRecord: () => rec++, onVsChange() {}, onSoloTurn() {} });
const all = (s) => A.w.document.querySelectorAll(s), txt = () => A.w.document.body.textContent;
const btn = (re) => all("button").find((b) => re.test(b.textContent) && !b.disabled);
const run = async (sec, until = () => false) => { const t = C.now + sec * 1000; while (C.now < t) { frame(); if (until()) return true; if (!(await C.step())) return until(); } return until(); };
let job = "";
const frame = () => { // iframe が出たら、CPUの画面を開く
  const f = all('iframe[title="CPU"]')[0], src = f ? f.getAttribute("src") : "";
  if (src === job) { if (f) f.contentWindow = B.w; return; }
  if (B.root) { B.root.unmount(); B.root = null; B.e.reset(); }
  job = src;
  if (!f) return;
  f.contentWindow = B.w;
  delete B.w.__dmlogKeep;
  B.w.__dmlogKeepTest = 1;
  B.w.top = A.w;
  B.w.location.search = src.replace("/", "") + "&cpufast=1";
  B.w.localStorage.setItem("dmlog_cpu_job", A.w.localStorage.getItem("dmlog_cpu_job"));
  B.w.document.body.kids = [];
  B.root = B.e.createRoot(B.w.document.body);
  B.root.render(B.e.createElement(B.e.CpuHost));
};
const open = async (p = props()) => { A.w.document.body.kids = []; A.root = A.e.createRoot(A.w.document.body); A.root.render(A.e.createElement(CpuResume, p)); await run(1); await wait(); await wait(); await run(1); };
const close = () => { if (A.root) A.root.unmount(); A.root = null; if (B.root) B.root.unmount(); B.root = null; job = ""; A.e.reset(); B.e.reset(); C.reset.keep = C.now; const n = C.now; C.reset(); C.now = n + 7200000; P.rooms.clear(); delete A.w.__dmlogCpuBoot; delete A.w.__dmlogCpuClock; };
const board = () => { const k = A.w.__dmlogKeep; const v = K.unpack(k.pack().j).vals; const h = v.find((x) => x[1] && x[1].entries)[1]; const s = h.entries[h.idx].st; return { s, sig: JSON.stringify([s.turn, s.z, Object.values(s.cards).map((c) => [c.id, c.n, c.tap, c.up])]), n: h.entries.length }; };
const click = (re) => { const b = btn(re); if (b) b.click(); return !!b; };
const begin = async () => { // 「このCPUと対戦する」→ 待合画面 → 対戦開始 → 対戦が始まるまで
  await run(3, () => btn(/^このCPUと対戦する/)); click(/^このCPUと対戦する/);
  await run(5, () => btn(/^対戦開始/)); click(/^先攻$/); await run(1); click(/^対戦開始/);
  return run(60, () => A.w.__dmlogKeep && /あなたのターン|ターン終了/.test(txt()) && board().s.turn > 0);
};
// 人のかわり：出てきた画面を閉じ、攻撃を受け、自分の番が来たら何もせずターンを終える
const play = async (sec, until) => { const t = C.now + sec * 1000; while (C.now < t) { if (until && until()) return true; click(/^攻撃を受ける/) || click(/^(使わない|選ばない|しない|この効果を使わない)/) || click(/^(確認|OK|閉じる|決定)/) || click(/^ターン終了/); await run(1.5); } return !!(until && until()); };
const saved = () => store.get("last");
const settle = async () => { await run(4); await wait(); await wait(); };
const over = () => /対戦ルーム/.test(txt()) && !/ターン終了/.test(txt());

await open();
ok("途中の対戦がない時は、いつもの準備の画面", await run(3, () => btn(/^このCPUと対戦する/)) && !/途中の対戦/.test(txt()));
ok("対戦が始まる", await begin(), txt().slice(-300));
await play(60, () => board().s.turn >= 3);
await settle();
const b1 = board();
ok("対戦中に覚えている", !!saved() && saved().info.turn === b1.s.turn && K.keepSaved(), JSON.stringify(saved() && saved().info).slice(0, 200));
ok("記録などの保存（localStorage）には入れない", ![...Array(A.w.localStorage.length)].some((_, j) => /keep/.test(A.w.localStorage.key(j))));
await run(3600);
ok("1時間触らなくても対戦が続く", /ターン終了|攻撃を受ける|相手のターン/.test(txt()) && !/無操作/.test(txt()) && board().s.turn === b1.s.turn);
await settle();
const b2 = board();
close(); // 画面を閉じる（全部捨てる）
await open();
ok("戻ると「続きから」と「新しく始める」が出る", /途中の対戦があります/.test(txt()) && btn(/^続きから/) && btn(/^新しく始める/), txt().slice(-300));
ok("まだ続けられる対戦は、リプレイに出ない", (store.get("index") || []).length === 1 && !store.get("index")[0].end && !btn(/^リプレイを見る/));
click(/^続きから/); await wait(); await run(2); await wait();
await run(8, () => A.w.__dmlogKeep && all("button").length > 5);
const b3 = board();
ok("続きから：盤面・山札の順番が同じ", b3.sig === b2.sig, `${b3.s.turn} ${b2.s.turn}`);
ok("続きから：ログ（操作の記録）も残っている", b3.n === b2.n, `${b3.n}/${b2.n}`);
ok("続きから：前のデッキに合わせる", !picked.length || picked[0] === "d1");
let fin = await play(1500, over);
ok("続きから最後まで進む", fin, txt().slice(-400));
await wait(); await wait();
ok("勝ち負けが決まったら、続きは消える", !saved());
{ const l = K.unpack(A.w.__dmlogKeep.pack().j).vals.filter((x) => Array.isArray(x[1]) && x[1][0] && x[1][0].reason); ok("部屋の戦績は1つだけ", l.length === 1 && l[0][1].length === 1, JSON.stringify(l).slice(0, 300)); }
// ---- リプレイ（src/cpuReplay.js・CpuReplay.jsx） ----
{
  const X = await mod("ha", "cpuReplay.js"), I = store.get("index"), h = (() => { const v = K.unpack(A.w.__dmlogKeep.pack().j).vals; const x = v.find((y) => y[1] && y[1].entries)[1]; const e = x.entries.findIndex((y) => /（負け）$|とどめの攻撃が通った$/.test(y.label)); return (e < 0 ? x.idx : e) + (x.off || 0) + 1; })(); // 決着のあとに相手が続けて出した攻撃は、リプレイに入らない
  ok("リプレイ：続きからの前と後が1つにつながる", I.length === 1 && I[0].end && I[0].turn > b2.s.turn && I[0].cpu && I[0].me === DECKS[1].name, JSON.stringify(I));
  const R = X.openReplay(store.get("d:" + I[0].id)), raw = JSON.parse(store.get("d:" + I[0].id));
  ok("リプレイ：自分の操作が抜けない", raw.a.length >= h - 1 /* 決着のあとの「ターンの終わり」は入らないことがある */ && new Set(raw.a.map((x) => x.a)).size > raw.a.length * 0.6 /* 12-26：対戦が短い（26手ほど）と、時刻の種類が20ちょうどになり、たまに NG になっていた。決まった数ではなく割合で見る */ && raw.b.length > 20 && R.steps.some((x) => x.t === 1) && R.steps.at(-1).t >= b2.s.turn, `${raw.a.length}/${h}`);
  const one = () => (all('[data-replay="text"]')[0] || {}).textContent || "", tap = async (l) => { const b = all('[data-replay="screen"]')[0].querySelectorAll("button").find((x) => x.getAttribute("aria-label") === l || x.textContent === l); b.click(); await run(0.1); return one(); };
  const roomN = P.rooms.size;
  await run(1); await wait(); await run(1);
  ok("リプレイ：待合画面にボタンが出る", click(/^リプレイを見る（1）/), txt().slice(-300)); await wait(); await run(1); await wait(); await run(1);
  all('[data-replay="row"]')[0].click(); await wait(); await run(0.2); await wait(); await run(0.2);
  const t0 = one(), t1 = await tap("1つ進む"), t2 = await tap("1つ進む"), t3 = await tap("1つ戻る");
  ok("リプレイ：1つ進む・戻る", /1／/.test(t0) && t1 !== t0 && t2 !== t1 && t3 === t1, [t0, t1, t2, t3].join("|"));
  await tap("流す"); await run(6); const n1 = +one().match(/(\d+)／/)[1]; await tap("止める"); const n2 = +one().match(/(\d+)／/)[1]; await run(6);
  ok("リプレイ：流す・止める", n1 >= 4 && +one().match(/(\d+)／/)[1] === n2, `${n1} ${n2} ${one().slice(0, 60)}`);
  await tap("早送り"); await run(6); const n3 = +one().match(/(\d+)／/)[1];
  ok("リプレイ：早送り", n3 - n2 >= 12, `${n2}→${n3}`);
  await run(400); ok("リプレイ：最後で止まり、勝ち負けが出る", /の勝ち/.test(one()) && all("button").some((x) => x.getAttribute("aria-label") === "早送り"), one().slice(-120));
  const t4 = await tap("前の番"); ok("リプレイ：前の番へ飛ぶ", /ターン目へ/.test(t4), t4);
  for (let k = 0; k < 12 && !(/これは変/.test(all('[data-replay="screen"]')[0].textContent)); k++) await tap("1つ進む");
  await tap("これは変"); const okb = all('[data-replay="odd"]')[0].querySelectorAll("button").find((x) => x.textContent === "残す"); if (okb) okb.click(); await wait(); await wait(); await run(0.3);
  ok("リプレイ：「これは変」を押すと残る", store.get("odd") && store.get("odd").length === 1 && /にしました/.test(all('[data-replay="odd"]')[0].textContent), all('[data-replay="odd"]')[0].textContent);
  await tap("一覧"); await run(0.2); await tap("これは変にした手（1）"); await run(0.2); ok("リプレイ：印の一覧", all('[data-replay="oddrow"]').length === 1); await tap("この場面を見る"); await wait(); await run(0.2); await wait(); await run(0.2); ok("リプレイ：印の場面に飛ぶ", /にしました/.test(all('[data-replay="odd"]')[0].textContent));
  await tap("一覧"); await tap("もどる"); await run(0.2); ok("リプレイ：一覧に戻る", !one() && all('[data-replay="row"]').length === 1);
  ok("リプレイ：見ても、戦績・途中の対戦・部屋は変わらない", P.rooms.size === roomN && !saved() && store.get("index").length === 1);
  await tap("お気に入りに入れる"); await wait(); ok("リプレイ：お気に入り", store.get("index")[0].fav === 1);
  await tap("もどる");
}
close();
await open();
ok("決着のあとは、いつもの準備の画面", !!btn(/^このCPUと対戦する/) && !/途中の対戦/.test(txt()));
await begin(); await play(20, () => board().s.turn >= 2); await settle();
const old = saved();
close(); await open();
click(/^新しく始める/); await run(2);
ok("新しく：準備の画面へ。始めるまでは前の対戦も残る", !!btn(/^このCPUと対戦する/) && saved() === old);
await begin(); await settle(); await wait();
ok("新しく始めると、前の対戦の続きは消える", !saved() || saved().room !== old.room);
ok("やめた対戦も「途中まで」として残る", store.get("index").some((x) => x.key === old.key && !x.end), JSON.stringify(store.get("index").map((x) => [x.key, !!x.end])));
close();
ok("覚えた物に、名前と「何も動いていない所」の印がある", old.named && old.fmt === K.KEEP_FMT && (old.idle || store.get("safe")), JSON.stringify([old.named, old.fmt, old.idle]));
const calm0 = { ...(old.idle ? old : store.get("safe") || old), idle: true };
store.set("last", { ...old, idle: false, ver: "前の版" }); store.set("safe", { ...calm0, ver: "前の版" }); await open();
ok("アプリが新しくなった後：落ち着いた所から続けられる", /アプリが新しくなりました/.test(txt()) && btn(/^続きから/) && btn(/^新しく始める/), txt().slice(-300));
click(/^続きから/); await wait(); await run(2); await wait(); await run(8, () => A.w.__dmlogKeep && all("button").length > 5);
ok("アプリが新しくなった後：盤面が出て、番を進められる", board().s.turn >= 1 && !P.errs.length && (await play(40, () => board().s.turn > calm0.info.turn)), txt().slice(-200));
close(); await wait(); // 閉じた時の最後の保存が終わってから、保存を作り物に替える（待たないと、後から上書きされる）
for (const [t, x, y] of [["しくみが変わった（番号がちがう）", { ...calm0, ver: "前の版", fmt: 0 }, null], ["落ち着いた所がない", { ...old, idle: false, ver: "前の版" }, null], ["別の対戦の物しかない", { ...old, idle: false, ver: "前の版" }, { ...calm0, key: "別" }]]) {
  store.delete("safe"); if (y) store.set("safe", y); store.set("last", x); await open();
  ok(`続けられない時は、新しく始める案内だけ：${t}`, /続きはできません/.test(txt()) && !btn(/^続きから/) && !!btn(/^新しく始める/)); close();
}
store.set("last", { ...old, me: "こわれた" }); await open();
click(/^続きから/); await wait(); await run(1); await wait();
ok("こわれた保存：エラーにせず、新しく始められる", /読み込めませんでした/.test(txt()) && !!btn(/^新しく始める/) && !saved());
click(/^新しく始める/); await run(2);
ok("こわれた保存のあとも、準備の画面へ進める", !!btn(/^このCPUと対戦する/));
close();
failPut = true; await open(); await begin(); await settle();
ok("覚えられない端末でも対戦は続く（閉じる時は前のように確かめる）", !K.keepSaved() && /ターン終了|相手のターン/.test(txt()));
failPut = false; close();
ok("例外が出ていない", !P.errs.length, JSON.stringify(P.errs.slice(0, 3)));

// ---- 部品 ----
{ const c = { n: 1 }, o = { a: [c, c, undefined, NaN, -Infinity], s: new Set([c, 2]), m: new Map([["k", c]]), t: "x", z: null }; o.me = o; const p = K.pack(o), q = K.unpack(p.j);
  ok("文にして戻す：同じ物を指す参照・Set・Map・undefined", !p.bad.length && q.a[0] === q.a[1] && q.s.has(q.a[0]) && q.m.get("k") === q.a[0] && q.me === q && 2 in q.a && q.a[2] === undefined && Number.isNaN(q.a[3]) && q.a[4] === -Infinity && q.z === null);
  ok("関数・Promise が混ざると覚えない", K.pack({ f() {}, p: Promise.resolve() }).bad.length === 2);
  const k = { off: 0 }; K.clockTick(k, 1000, 1000); K.clockTick(k, 1500, 1000); K.clockTick(k, 2000, 1000); const x0 = k.off; K.clockTick(k, 100000, 1000); const x1 = k.off; K.clockTick(k, 100500, 1000);
  ok("待ち時間の時計：触っている間は進み、止まっていた間・触っていない間は進まない", x0 === 0 && x1 === 98000 && k.off === 98500); }
{ const s = fs.readFileSync(`${ROOT}/src/SoloPlay.jsx`, "utf8");
  ok("人との対戦・一人回しは控えない（CPU対戦の画面だけ）", /useKeep\(\(cpuStart && !vsAuto\) \|\| \(cpuMode &&/.test(s) && /if \(!cpuRoomAny\(\)\) return setTimeout\(f, ms\);/.test(s)); }

process.exit(ng ? 1 : 0);
