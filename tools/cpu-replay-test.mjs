// CPU対戦のリプレイ（src/cpuReplay.js）：画面なしの対戦を書きながら進め、書いた物が本当の盤面と同じか・対戦が変わらないか・覚える数の決まり
// 使い方：node tools/cpu-replay-test.mjs（OUT=ファイル で、書いたリプレイを出す）
import fs from "node:fs";
import { newPair } from "./headless/match.mjs";
import { DECKS } from "./headless/resume.mjs";
import { ROOT } from "./headless/hooks.mjs";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };
const store = new Map();
let limit = Infinity, broken = false; // 端末の置き場がいっぱい・使えない
const idb = { open() {
  const r = {};
  r.result = { createObjectStore() {}, close() {}, transaction() {
    const tx = {}, back = new Map(store), q = (f) => { const x = {}; x.result = f(); return x; };
    tx.objectStore = () => ({ get: (k) => q(() => store.get(k)), put: (v, k) => q(() => void store.set(k, structuredClone(v))), delete: (k) => q(() => void store.delete(k)) });
    setTimeout(() => { let n = 0; store.forEach((v) => (n += typeof v === "string" ? v.length : 0)); if (n > limit) { store.clear(); back.forEach((v, k) => store.set(k, v)); tx.error = new Error("いっぱい"); tx.onabort(); } else tx.oncomplete(); }, 0);
    return tx;
  } };
  setTimeout(() => (broken ? r.onerror() : r.onsuccess()), 0);
  return r;
} };
const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const { MAX_KEEP, Side, pickDrop, openReplay, apply, ...X } = await import("../src/cpuReplay.js");

async function match(seed, a, b, rec, tag) {
  const P = await newPair(tag, { look: false });
  for (const k of ["a", "b"]) P.S[k].w.__dmlogKeepTest = 1;
  P.S.a.w.indexedDB = idb;
  const M = await import(`file://${ROOT}/src/cpuReplay.js?s=${tag}a`);
  const o = { M, P, bad: [], n: 0, ms: 0, max: 0 };
  let stop = null;
  const now = (k) => P.S[k].w.__dmlogKeep;
  const onStep = () => {
    if (!rec) return false;
    if (!stop && now("a") && now("b") && now("a").hist && P.S.a.w.__dmlogCpuNow && P.S.a.w.__dmlogCpuNow().st.turn >= 0) stop = M.startReplay(now("a"), { key: "k" + seed, me: a.name, cpu: b.name, first: true, cpuWin: () => P.S.b.w, dk: { me: a.cards.map((x) => [x.n, x.q]), cpu: b.cards.map((x) => [x.n, x.q]) } });
    return false;
  };
  const r = await P.play({ seed, first: "a", guide: false, a, b, onStep, maxTurn: 60, maxWall: 200 });
  if (rec) {
    o.hist = { a: now("a").hist, b: now("b").hist };
    M.endReplay({ win: r.win === "a", reason: r.reason, turn: r.turn });
    stop();
    await wait();
  }
  o.r = r;
  return o;
}
// 盤面を、見返す時と同じ形で比べる
const seen = (st) => JSON.stringify([Object.entries(st.z).filter(([k]) => k !== "deck" && k !== "mg" /* 合体後のカードの置き場は見せないので書かない */).map(([k, l]) => [k, l.map((id) => [id, st.cards[id].n, !!st.cards[id].tap, !!st.cards[id].up, (st.cards[id].under || []).join()])]).sort(), st.z.deck.length]);
const seen2 = (s, names) => JSON.stringify([Object.entries(s.z).map(([k, l]) => [k, l.map((id) => { const c = X.cardOf(s, id, names); return [id, c.n, c.tap, c.up, c.un.join()]; })]).sort(), s.d]);
let sample = null;
for (const [seed, i, j] of [[3, 0, 1], [8, 4, 5]]) {
  const x = await match(seed, DECKS[i], DECKS[j], true, `p${seed}`), y = await match(seed, DECKS[i], DECKS[j], false, `q${seed}`);
  const strip = (r) => JSON.stringify([r.why, r.win, r.reason, r.turn, r.msgs, r.errs]);
  ok(`書いても対戦は同じ（${DECKS[i].name}×${DECKS[j].name} ${x.r.why} T${x.r.turn}）`, strip(x.r) === strip(y.r) && x.r.why === "決着", strip(x.r) + strip(y.r));
  const m = store.get("index").find((v) => v.key === "k" + seed), d = store.get("d:" + m.id), R = openReplay(d);
  const raw = JSON.parse(d);
  let bad = 0, cnt = 0;
  for (const k of ["a", "b"]) { // 書いた物を全部開き、残っている操作の盤面と1手ずつ比べる
    let s = null; const h = x.hist[k], off = h.off || 0;
    raw[k].forEach((l, n) => { s = apply(s, l); const e = h.entries[n > 0 ? n - off : 0]; if (n > 0 && n - off < 1) return; cnt++; if (!e || e.label !== l.l || seen(e.st) !== seen2(s, raw.names)) bad++; });
    if (raw[k].length !== h.idx + off + 1) bad += 1000;
  }
  ok(`書いた盤面が全部同じ（${cnt}手・${Math.round(d.length / 1024)}KB・見返す手 ${R.steps.length}・考え ${raw.th.length}）`, !bad && cnt > 50, String(bad));
  ok("勝ち負け・名前が付く", m.end && m.end.win === (x.r.win === "a") && m.cpu === DECKS[j].name);
  ok("手ごとに両方の盤面がある", R.steps.every((s) => s.a && s.b) && R.steps.some((s) => s.who === "cpu" && s.mv.length));
  sample = sample || { d, m };
}
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(sample));

// 一手戻す・続きから：いまの流れに合わせる
{
  const C = (n, o = {}) => ({ id: n, n, tap: false, up: true, under: [], ...o });
  const st = (hand, battle, tap = 0) => ({ turn: 1, cards: { a: C("A"), b: C("B", { tap: !!tap }), c: C("C") }, z: { deck: [], hand, battle } });
  const e = (l, at, s) => ({ label: l, turn: 1, at, st: s });
  const H = [e("0", 0, st(["a", "b", "c"], [])), e("1", 1, st(["a", "c"], ["b"])), e("2", 2, st(["a", "c"], ["b"], 1)), e("3", 3, st(["c"], ["b", "a"], 1))];
  const names = [], nn = (x) => { if (!names.includes(x)) names.push(x); return names.indexOf(x); };
  const S = new Side(nn), L = () => S.lines.map((l) => JSON.parse(l).l).join("");
  S.read({ entries: H, idx: 3 }); const a = L();
  S.read({ entries: H, idx: 1 }); const b = L();
  const H2 = [...H.slice(0, 2), e("X", 9, st(["a", "c", "b"], []))];
  S.read({ entries: H2, idx: 2 }); const c = L();
  const S2 = new Side(nn, S.lines.slice()); // 閉じて、続きから（前の盤面から）
  S2.read({ entries: [...H.slice(0, 2), e("Y", 12, st(["a"], ["b"]))], idx: 2 });
  let s = null; S2.lines.forEach((l) => (s = apply(s, JSON.parse(l))));
  ok("戻した手は消えて、続きが足される", a === "0123" && b === "01" && c === "01X" && S2.lines.length === 3 && s.z.hand.join() === "a" && s.z.battle.join() === "b", [a, b, c, JSON.stringify(s)].join(" "));
  const h2 = e("X", 9, st(["a", "c"], ["b"]));
  S.read({ entries: [...H.slice(0, 2), h2], idx: 2 });
  s = null; S.lines.forEach((l) => (s = apply(s, JSON.parse(l))));
  ok("行を足さない盤面の変化も入る", S.lines.length === 3 && s.z.battle.join() === "b");
}
// 覚える数
{
  const l = Array.from({ length: 60 }, (_, i) => ({ id: "x" + i, at: i, size: 1000, ...(i === 2 ? { fav: 1 } : {}) }));
  const d = pickDrop(l, "x59");
  ok("新しい50とお気に入りを残す", d.length === 60 - MAX_KEEP - 1 && !d.includes("x2") && !d.includes("x59") && d.includes("x0"), d.join());
  ok("大きさの上限", pickDrop(l.map((x) => ({ ...x, size: 5e6 })), "x59").length === 60 - 4, String(pickDrop(l.map((x) => ({ ...x, size: 5e6 })), "x59").length));
}
// 「これは変」（src/cpuOdd.js）：場面の形・「あとで答える」に入る・CPUは変わらない
{
  const P = await newPair("odd", { look: false }), w = P.S.a.w; w.indexedDB = idb;
  const O = await import(`file://${ROOT}/src/cpuOdd.js?s=odda`), C = await import(`file://${ROOT}/src/cpu.js?s=odda`);
  const R = openReplay(sample.d), m = sample.m, ix = R.steps.map((s, i) => (O.canOdd(s) ? i : -1)).filter((i) => i >= 0);
  const use = ix.find((i) => /を使う/.test(R.steps[i].l)), fx = ix.find((i) => /^効果：/.test(R.steps[i].l));
  const a = O.oddScene(R, m, use), b = O.oddScene(R, m, fx), c = R.steps[use].l.match(/《([^》]+)》/)[1];
  ok("場面：その手の前の盤面・使ったカードはまだ手札・相手の手札は枚数だけ", a.me.hand.includes(c) && a.opp.hand === undefined && a.opp.handN >= 0 && a.deck.cards.reduce((n, x) => n + x.q, 0) === 40 && new RegExp(a.not[0]).test(R.steps[use].l), JSON.stringify(a).slice(0, 400));
  ok("場面：効果の途中の手は、使う前の盤面から", !!b.from && !/^効果/.test(b.from), JSON.stringify([b.from, b.did]));
  const l = await O.markOdd(R, m, use, "先に《テスト》を出す"), q = C.listLater();
  ok("「あとで答える」に1つ入る（メモつき）", l.length === 1 && q.length === 1 && q[0].id === l[0].q && /メモ：先に/.test(q[0].q.q) && q[0].q.kind === "odd", JSON.stringify(q).slice(0, 300));
  const pf = Object.values(C.loadProfiles()), taught = JSON.stringify(pf.map((p) => [p.notes.ex, p.notes.policies, p.policies, p.charge, p.use]));
  ok("答えるまでは何も覚えない", !/テスト/.test(taught), taught.slice(0, 200));
  const l2 = await O.markOdd(R, m, use, "書き直し"), q2 = C.listLater();
  ok("メモを直すと、質問は入れかわる", l2.length === 1 && q2.length === 1 && /書き直し/.test(q2[0].q.q));
  const e = JSON.parse(O.exportOdd(l2)); ok("書き出しは場面集と同じ形", e.scenes.length === 1 && e.scenes[0].me.mana && e.scenes[0].deck.name === m.cpu);
  if (process.env.OUT) fs.writeFileSync(process.env.OUT + ".odd", O.exportOdd(l2));
  const l3 = await O.unmarkOdd(l2[0].id); ok("取り消すと、質問も消える", !l3.length && !C.listLater().length);
  P.stop();
}
// 端末がいっぱい・置き場が使えない：対戦は最後まで進む
{
  const old = store.get("index").length;
  limit = 0; [...store.values()].forEach((v) => (limit += typeof v === "string" ? v.length : 0)); limit += 5000;
  const x = await match(3, DECKS[0], DECKS[1], true, "full");
  ok("いっぱいの時は古い対戦を消して入れる", x.r.why === "決着" && store.get("index").some((v) => v.key === "k3" && v.end) && store.get("index").length <= old, JSON.stringify(store.get("index").map((v) => v.key)));
  broken = true; store.clear();
  const y = await match(3, DECKS[0], DECKS[1], true, "dead");
  ok("置き場が使えなくても対戦は最後まで", y.r.why === "決着" && y.r.turn === x.r.turn && !store.size, JSON.stringify(y.r).slice(0, 200));
}
process.exit(ng ? 1 : 0);
