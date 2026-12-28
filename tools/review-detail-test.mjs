// CPUの振り返りの「効果で選んだ物・理由・くわしい盤面」（src/cpuPick.js・src/reviewDetail.js・cpuReplay.js の pk）
// 使い方：node tools/review-detail-test.mjs（OUT=ファイル で、画面を見る時の見本を出す。GAMES=数 で、残す大きさを測る対戦を増やす）
import fs from "node:fs";
import { newPair } from "./headless/match.mjs";
import { ROOT } from "./headless/hooks.mjs";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };
const store = new Map();
const idb = { open() { const r = {}; r.result = { createObjectStore() {}, close() {}, transaction() { const tx = {}, q = (f) => ({ result: f() }); tx.objectStore = () => ({ get: (k) => q(() => store.get(k)), put: (v, k) => q(() => void store.set(k, structuredClone(v))), delete: (k) => q(() => void store.delete(k)) }); setTimeout(() => tx.oncomplete(), 0); return tx; } }; setTimeout(() => r.onsuccess(), 0); return r; } };
const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const { openReplay, Side, apply } = await import("../src/cpuReplay.js");
const { pickReason, pickText, pickStart, pickWhy, pickRec, pickPut, packPick, openPick, PICK_SAME } = await import("../src/cpuPick.js");
const { detailFrom, detailText, matchReplay } = await import("../src/reviewDetail.js");
const DK = JSON.parse(fs.readFileSync(new URL("./headless/bench-decks.json", import.meta.url))).decks;

async function match(seed, a, b, rec, tag, flags) {
  const P = await newPair(tag, { look: false });
  if (rec) for (const k of ["a", "b"]) P.S[k].w.__dmlogKeepTest = 1;
  P.S.a.w.indexedDB = idb;
  const M = await import(`file://${ROOT}/src/cpuReplay.js?s=${tag}a`), now = (k) => P.S[k].w.__dmlogKeep;
  let stop = null;
  const onStep = () => { if (rec && !stop && now("a") && now("b") && now("a").hist && P.S.a.w.__dmlogCpuNow && P.S.a.w.__dmlogCpuNow().st.turn >= 0) stop = M.startReplay(now("a"), { key: `k${tag}|1`, me: a.name, cpu: b.name, first: true, cpuWin: () => P.S.b.w }); return false; };
  const B = flags ? { ...b, flags } : b, r = await P.play({ seed, first: "a", guide: false, a, b: B, onStep, maxTurn: 40, maxWall: 90 });
  if (rec) { M.endReplay({ win: r.win === "a", reason: r.reason, turn: r.turn }); stop(); await wait(); }
  const ls = P.S.b.w.localStorage;
  return { r, list: rec ? now("b").pk.list : null, rv: JSON.parse(ls.getItem("dmlog_cpu_review") || "[]"), th: JSON.parse(ls.getItem("dmlog_cpu_think") || "[]") };
}
const strip = (r) => JSON.stringify([r.why, r.win, r.reason, r.turn, r.msgs, r.errs]);
const size = [];
const G = [[11, 5, 2], [4, 1, 5], [8, 2, 6], [5, 0, 4], ...Array.from({ length: +process.env.GAMES || 0 }, (_, i) => [20 + i, i % 9, (i * 5 + 2) % 9])];
let sam = null;
for (const [seed, i, j] of G) {
  const tag = `r${seed}`, x = await match(seed, DK[i], DK[j], true, tag);
  if (seed < 9 && seed > 4) { const y = await match(seed, DK[i], DK[j], false, `s${seed}`); ok(`残しても対戦は同じ（${DK[i].name}×${DK[j].name} T${x.r.turn}）`, strip(x.r) === strip(y.r), strip(x.r) + strip(y.r)); }
  const m = store.get("index").find((v) => v.key === `k${tag}|1`), d = store.get("d:" + m.id), v = JSON.parse(d), R = openReplay(d), D = detailFrom(R, m);
  const got = R.steps.flatMap((s, k) => (s.pk || []).map((p) => ({ k, p, s })));
  size.push([d.length, JSON.stringify(v.pk).length, v.pk.length]);
  if (process.env.GAMES && seed >= 20) continue;
  ok(`選んだ物が全部残る（${got.length}件）`, got.length === x.list.length && got.length > 0, `${got.length}/${x.list.length}`);
  // 行き先が、その後の本当の盤面と合う（置きかわる効果・すぐ次の処理で動いた物は real に出る）
  const own = got.filter(({ p }) => p.k === "p" && ["hand", "mana", "grave", "battle"].includes(p.o) && p.c.some((y) => y.s)), same = own.filter(({ p }) => p.real === p.o);
  ok(`行き先が盤面と合う（${same.length}/${own.length}）`, same.length >= own.length * 0.7);
  ok("選んだカードは、選ぶ前の盤面で元の場所にある", own.filter(({ p, k }) => p.z === "look" || p.z === "hand").every(({ p, k }) => { const pre = R.steps.slice(0, k).reverse().find((s) => s.b); return p.c.filter((y) => y.s).every((y) => y.id.every((id) => pre.b.z[p.z].includes(id) || pre.b.z.deck === undefined && !pre.b.c[id])); }), JSON.stringify(own.map(({ p, k }) => [k, p.f, p.z, p.o])));
  ok("全部、言葉になる", got.every(({ p }) => { const t = pickText(p); return t.did && t.why && !/undefined|null|NaN/.test(JSON.stringify(t)); }));
  if (seed === 11) {
    const g = got.find(({ p }) => /地龍神の魔陣/.test(p.f));
    ok("《地龍神の魔陣》：見た3枚・選んだ1枚・残り・理由", g && g.p.c.reduce((a, y) => a + y.q, 0) === 3 && g.p.c.filter((y) => y.s).length === 1 && g.p.r === "deckB" && g.p.z2 === "mana" && /手札に加えた/.test(pickText(g.p).did) && /行き先は比べていません/.test(pickReason(g.p)), JSON.stringify(g && g.p));
    sam = { d, m, rv: x.rv.slice(-1).map((g) => ({ ...g, g: "1", end: g.end || m.upd, cpuWin: x.r.win === "b" })), th: x.th };
    const t = g.p.t, txt = detailText(D, t), me = R.steps[D.turns[t].from].a, hand = me.z.hand.map((id) => R.names[+me.c[id].split("|")[0]]);
    ok("教えるチャットに渡す文：盤面と選んだ物。あなたの手札は枚数だけ", /CPU：場/.test(txt) && /地龍神の魔陣/.test(txt) && new RegExp(`あなた：[^\\n]*手札${hand.length}枚`).test(txt) && hand.length > 0, txt);
    // 前からある記録（pk がない）：見たカードが動いた所は出る、理由は出ない
    const o = JSON.parse(d); delete o.pk;
    const D0 = detailFrom(openReplay(JSON.stringify(o))), p0 = Object.values(D0.turns).flatMap((T) => T.picks).find(({ p }) => p.z === "look");
    ok("古い記録も開ける（見たカードと行き先だけ・理由は残っていないと出す）", p0 && p0.p.c.some((y) => y.s && y.n === g.p.c.find((z) => z.s).n) && /残っていません/.test(pickReason(p0.p)), JSON.stringify(p0));
    ok("同じ対戦のリプレイを見つける", matchReplay([m, { ...m, id: "x", key: "k|2" }, { ...m, id: "y", vs: 1 }], { g: "1", at: m.at + 3000, end: m.upd }).id === m.id && !matchReplay([m], { g: "1", at: m.upd + 9e5, end: m.upd + 1e6 }));
  }
}
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(sam));
const sum = (k) => size.reduce((a, x) => a + x[k], 0);
console.log(`大きさ：${size.length}戦で、1戦あたり ${Math.round(sum(0) / size.length / 1024 * 10) / 10}KB のうち選んだ物 ${Math.round(sum(1) / size.length / 1024 * 10) / 10}KB（${Math.round(sum(2) / size.length)}件・いちばん多い対戦 ${Math.round(Math.max(...size.map((x) => x[1])) / 1024 * 10) / 10}KB）`);
ok("増える量は1戦10KBまで", Math.max(...size.map((x) => x[1])) < 10240);

// 理由の言葉：CPU が比べた点だけから作る
{
  const P = pickStart(1), mk = (by, c, o = {}, sel = ["1"], x = {}) => { P.why = null; if (by) pickWhy({ pk: P }, "k:1", by, c, o); return openPick(JSON.parse(JSON.stringify(packPick(pickRec(P, { x: { from: "look", n: 1, ...x }, at: "k:1", cur: { name: "X" }, now: 1, turn: 2, sel, names: (k) => "ABC"[k - 1], cands: [1, 2, 3].map((k) => ({ k })), tick: true, k: "p", dest: "hand", ...o.e }), (n) => (T.includes(n) ? T.indexOf(n) : T.push(n) - 1)))), T); }, T = [];
  const c = [{ k: 1, v: 62 }, { k: 2, v: 55 }, { k: 3, v: 41 }];
  const look = pickReason(mk("look", c, { note: "次の番に《D》を出せる" }));
  ok("先まで打って比べた時：勝率と訳が出る", /《A》がいちばん勝ちやすかった/.test(look) && /《A》62%・《B》55%・《C》41%/.test(look) && /次の番に《D》を出せる。/.test(look), look);
  ok("点を渡されていない時：正直に「比べずに選びました」", pickReason(mk("", [])) === "比べずに選びました。");
  ok("比べた点と違う物を選んだ時も、作った理由は出さない", /^比べずに選びました/.test(pickReason(mk("val", c, {}, ["2"]))));
  ok("大きさだけで比べた時は、先の展開は比べていないと出す", /大きさだけで比べて、いちばん大きい《A》.*このあとの展開までは比べていません/.test(pickReason(mk("val", c))));
  ok("方針・足りない部品の印が理由になる", /足りない部品/.test(pickReason(mk("val", [{ k: 1, v: 40, tag: "need" }, { k: 2, v: 5 }]))) && /《B》は、残しておきたい部品なので外しました/.test(pickReason(mk("val", [{ k: 1, v: -3 }, { k: 2, v: -40, tag: "hold" }], { e: { dest: "grave" } }))));
  ok("選ばなかった時", /1枚も選ばなかった/.test(pickText(mk("", [], {}, [], { may: true })).did) && /選ばないほう/.test(pickReason(mk("", [], {}, [], { may: true }))));
  const Q = pickStart(1); for (let i = 0; i < 40; i++) pickPut(Q, mk("val", c));
  ok("同じ効果のくり返しは、回数だけ残す", Q.list.length === PICK_SAME && Q.list[PICK_SAME - 1].more === 40 - PICK_SAME);
}
// 一手戻した間に選んだ物は消える（印 undo）
{
  const C = (n) => ({ id: n, n, tap: false, up: true, under: [] }), st = (hand) => ({ turn: 1, cards: { a: C("A") }, z: { deck: [], hand } }), e = (l, at, h) => ({ label: l, turn: 1, at, st: st(h) });
  const H = [e("0", 0, []), e("1", 1e4, ["a"]), e("2", 2e4, [])], S = new Side((x) => "0A".indexOf(x));
  S.read({ entries: H, idx: 2 }); const u0 = S.undo;
  S.read({ entries: H, idx: 1 });
  ok("戻した時刻が分かる", !u0 && S.undo && S.undo[0] === 1e4 && S.undo[1] >= 2e4, JSON.stringify([u0, S.undo]));
}
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
