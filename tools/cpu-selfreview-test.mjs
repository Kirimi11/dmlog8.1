// 1戦ごとに振り返って直す自己対戦（src/cpuSelfReview.js・cpuFix.js・cpuSelfDecks.js・cpuSelfBg.js の reviewGame）
import fs from "node:fs";
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const { blankRev, hypsOf, hypKey, noteGame, pickScenes, addPairs, syncFixes, afterGame, pruneRev, revProposal, logLine, views } = await import("../src/cpuSelfReview.js");
const { fixPick, fitDeck, tokOf, fixText, adoptFixes, savedFixes } = await import("../src/cpuFix.js");
const { envPair, selfPair, envDecks, weights, freshEnv, FRESH_MS } = await import("../src/cpuSelfDecks.js");
const { cpuSig } = await import("../src/cpuFlags.js");
const { cleanCloud } = await import("../src/cpuSelfCloud.js");
const { rng } = await import("../src/headless/rng.js");
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const D = ["甲", "乙", "丙", "丁", "戊"], X = { k: "u", who: "", toks: ["甲", "乙", "-"], pick: 0, t: 3 };
// 直しの使い方：ターン・デッキ・選んだ手が合う時だけ
const fix = { id: "f1", d: D, k: "u", to: "乙", over: "甲", t: 3 };
ok(fixPick([fix], X).j === 1, "同じ頃に同じ手を選んだら、直した手に替える");
ok(!fixPick([fix], { ...X, toks: ["甲", "丙"] }) && !fixPick([fix], { ...X, toks: ["乙", "甲"] }) && !fixPick([fix], { ...X, t: 5 }) && !fixPick([fix], { ...X, k: "c" }), "直した手ができない時・ほかの手を選んだ時・ほかのターンでは替えない");
ok(!fixPick([fix], { ...X, pv: [1, 0, 0] }) && fixPick([fix], { ...X, pv: [0, 0, 0] }) && hypsOf({ ...X, pv: [1, 0, 1] }).length === 1, "教えてもらった事に逆らう向きへは、替えない・試さない");
ok(fitDeck(D, D) && !fitDeck(D, ["甲", "己", "庚", "辛", "壬"]) && tokOf("a", "c2") === "cr" && tokOf("u", -1) === "-", "ほかのデッキでは使わない");
ok(/3ターン目は、《甲》を使うより、《乙》を使う/.test(fixText(fix)), fixText(fix));
// 場面 → 仮説。直しを使った所では、その直しと元の手だけ（入れた後も確かめる）
ok(hypsOf(X).length === 2 && hypsOf({ ...X, fix: "f1", over: "甲", pick: 1 }).length === 1 && !hypsOf({ ...X, open: 1 }).length, "選んだ手と、ほかの手を比べる組を作る");
// 本当に良い手だけ、何試合分もためて直しになる。悪く見えたら取り消す
const learn = (gain, games, rnd, st = blankRev()) => { for (let i = 0; i < games; i++) { noteGame(st, [X], "赤", D); for (const s of pickScenes(st, [{ deck: "赤", recs: [X] }], 1, rnd)) { const g = s.h.to === "乙" ? gain : 0, u = rnd(); addPairs(st, s.key, [u < 0.1 + g / 2 ? 1 : u < 0.2 ? -1 : 0]); } syncFixes(st); } return st; };
{ const r = rng(5); let good = 0, bad = 0; for (let i = 0; i < 40; i++) { if (learn(0.15, 200, r).fixes.some((f) => f.to === "乙")) good++; if (learn(-0.1, 200, r).fixes.some((f) => f.to === "乙")) bad++; } ok(good >= 32 && bad <= 3, `15%良い手は見つかり（${good}/40）、10%悪い手は入らない（${bad}/40）`); }
{ const st = learn(0.2, 300, rng(9)), key = hypKey("赤", { k: "u", over: "甲", to: "乙", t: 3 }), e = st.pool[key], f = st.fixes.find((x) => x.to === "乙"); ok(f && /直した/.test(logLine(f, true)), f ? logLine(f, true) : "見つからない"); addPairs(st, key, Array(200).fill(0).map((_, i) => (i % 3 ? 0 : -1))); const z = syncFixes(st); ok(e && views(st).get(key).mean < 0 && z.drop.some((x) => x.to === "乙") && /取り消した/.test(logLine(z.drop[0], false)), "入れた後に悪いと分かったら、取り消す"); }
{ const st = blankRev(); noteGame(st, [{ ...X, toks: ["甲", "乙", "丙"] }, { ...X, toks: ["丁", "乙", "丙"], t: 5 }], "赤", D); const K = (over, to, t) => hypKey("赤", { k: "u", over, to, t }); addPairs(st, K("甲", "乙", 3), Array(60).fill(0.15), false); const v = views(st); ok(v.get(K("甲", "乙", 3)).mean > 0.05 && v.get(K("丁", "乙", 5)).mean > v.get(K("丁", "丙", 5)).mean + 0.01 && v.get(K("丁", "乙", 5)).mean < v.get(K("甲", "乙", 3)).mean, "同じカードの結果を、ほかの組・ほかのターンにも少し生かす"); }
// 1戦ごとの進み方
const mk = () => { const st = blankRev(); noteGame(st, [X], "赤", D); addPairs(st, hypKey("赤", { k: "u", over: "甲", to: "乙", t: 3 }), Array(20).fill(1)); syncFixes(st); return st; };
let st = mk(); const id = st.fixes[0].id;
for (let i = 0; i < 6; i++) afterGame(st, false, [id]);
ok(st.fixes.length === 1 && afterGame(st, false, [id]).drop.length === 1 && !st.fixes.length && !syncFixes(st).add.length, "使った試合ではっきり負け越した直しは外し、もう入れない");
st = mk();
let ev = "", n = 0;
while (ev !== "check") { ev = afterGame(st, n++ % 5 !== 0, []).ev; }
noteGame(st, [{ ...X, t: 4 }], "赤", D); addPairs(st, hypKey("赤", { k: "u", over: "甲", to: "丙", t: 4 }) in st.pool ? "" : hypKey("赤", { k: "u", over: "甲", to: "乙", t: 4 }), Array(20).fill(1));
ok(!syncFixes(st).add.length && st.fixes.length === 1, `${n}戦で勝ち越し → 確かめの間は、新しい直しを混ぜない`);
while (ev !== "good") ev = afterGame(st, n++ % 5 !== 0, []).ev;
ok(st.won.fixes.length === 1 && syncFixes(st).add.length === 1 && st.fixes.length === 2 && !st.chk, `確かめでも勝ち越したら提案（${n}戦）。待たせた直しは次の回から`);
const pr = revProposal(st.won);
ok(pr.kind === "fix" && /勝/.test(pr.ev) && pr.data.fixes.length === 1 && !savedFixes().length, "提案に出すだけで、普段のCPUにはまだ入らない");
const sig0 = cpuSig({ fix: 1 }); adoptFixes(pr.data.fixes, 9);
ok(savedFixes().length === 1 && savedFixes()[0].t === 3 && cpuSig({ fix: 1 }) !== sig0, "入れると使われ、相性は数え直しになる");
st = mk(); ev = ""; n = 0;
while (ev !== "reset" && n < 700) ev = afterGame(st, n++ % 2 === 0, []).ev;
ok(ev === "reset" && n < 700 && st.fixes.length === 1, `勝ち越せない時は、数え直して続ける（${n}戦）`);
st = mk();
ok(pruneRev(st, [{ cards: D.map((x) => ({ n: x })) }]) === 0 && pruneRev(st, [{ cards: [{ n: "己" }] }]) === 1 && !st.fixes.length && !Object.keys(st.pool).length, "環境から消えたデッキの直しと記録は外す");
// 公開の場所から読む時は、形の合う物だけ
const J = { v: 1, rec: {}, rev: { won: { w: 30, l: 10, fixes: [{ ...fix, x: "<b>" }, { ...fix, id: "bad id" }, { ...fix, to: 5 }] } } }, C = cleanCloud(J);
ok(C.rev.fixes.length === 1 && !C.rev.fixes[0].x && cleanCloud({ v: 1, rec: {} }).rev === null, "閉じている間の結果は、形の合う直しだけ読む");
// デッキ選び：環境デッキ中心・使用率の高いほど多い・週が変われば新しい一覧
const env = [["A", 20], ["B", 10], ["C", 5]].map(([name, rate]) => ({ name, rate, env: 1 })), mine = [{ name: "自分" }], r = rng(3), c = {}; let my = 0;
for (let i = 0; i < 6000; i++) { const [a, b] = selfPair(env, mine, r); if (a === b) ng++; if (a.name === "自分") { my++; if (!b.env) ng++; } else [a, b].forEach((x) => (c[x.name] = (c[x.name] || 0) + 1)); }
ok(my > 1050 && my < 1350 && c.A > c.B && c.B > c.C, `8割が環境デッキどうし、残りは自分のデッキ 対 環境デッキ（${Math.round(my / 60)}%）。使用率の高い順に多い`);
ok(envPair([mine[0]])[1] === mine[0] && selfPair([], mine)[0] === mine[0], "一覧がまだない端末でも止まらない");
const tier = (w, n) => (mem.dmlog_tier_samples = JSON.stringify({ week: w, decks: [{ id: "t", archetype: n, rate: 9, cards: [{ n: "x", q: 40 }] }] }));
tier("1", "先週"); const w1 = envDecks()[0].name; tier("2", "今週");
ok(w1 === "先週" && envDecks()[0].name === "今週", "新しい週の一覧に、次の組から切りかわる");
{ const w = weights([{ rate: 30 }, { rate: 9 }, { rate: 0.5 }]); ok(w[0] === 30 && w[1] === 9 && w[2] > 5 && w[2] < 6 && weights([{}, {}]).join() === "1,1", "使用率がごく少ないデッキも、平均の4割までは当たる"); }
{ let n = 0; const load = async () => void n++, two = () => (mem.dmlog_tier_samples = JSON.stringify({ week: "2", decks: ["甲", "乙"].map((x) => ({ id: x, archetype: x, rate: 9, cards: [{ n: x, q: 40 }] })) })), t = 1e12;
  delete mem.dmlog_tier_samples; await freshEnv({ load, now: t }); await freshEnv({ load, now: t + 1 }); const none = n;
  two(); await freshEnv({ load, now: t + 2 }); const has = n; await freshEnv({ load, now: t + 1 + FRESH_MS }); await freshEnv({ load: () => Promise.reject(new Error("x")), now: t + 3 * FRESH_MS }); const q = Date.now(); await freshEnv({ load: () => new Promise(() => {}), now: t + 5 * FRESH_MS, wait: 30 });
  ok(none === 2 && has === 2 && n === 3 && Date.now() - q < 1000, "一覧がない端末では1組ごとに読みに行き、ある時は6時間ごと。つながらなくても止まらない"); }
// 本物の処理：記録 → 打ち直し → 直しが次の試合で使われる
const { newPair } = await import("./headless/match.mjs"), { lookReal } = await import("../src/headless/look.js");
const K = JSON.parse(fs.readFileSync(new URL("./headless/bench-decks.json", import.meta.url))).decks, P = await newPair("v", { look: false }), Q = await newPair("w", { look: false });
const [A, B] = ["レッドゾーン", "バード"].map((x) => K.find((d) => d.name === x));
const g = await P.play({ seed: 3, first: "a", a: { ...A, rec: 1 }, b: { ...B, rec: 1 } }), rec = P.S.a.w.__dmlogRv;
ok(g.why === "決着" && rec.length > 5 && rec.every((x) => x.toks.length === x.ids.length), `比べた場面が残る（${rec.length}）`);
ok(new Set(rec.map((x) => x.k)).size === 3 && rec.filter((x) => x.k === "a" && !x.fix).every((x) => !x.open || x.pick === 0), `マナ・使う・攻撃の判断が全部残る（${["c", "u", "a"].map((k) => rec.filter((x) => x.k === k).length).join("・")}）`);
for (const k of ["c", "u", "a"]) { const x = rec.find((y) => y.k === k && hypsOf(y).length), { o, j } = hypsOf(x)[0]; const a = await lookReal(Q, () => 0.5, { k, who: x.wid, ids: [x.ids[o], x.ids[j]], st: x.st, once: x.once, r: x.r, opp: x.opp, pool: [], known: [], rows: x.rows }, { n: 2, depth: 400, lists: [{ cards: B.cards, w: 1 }], seed: 5 }); ok(a && a.vals.length === 2 && a.vals.flat().every((v) => v === 0 || v === 1), `同じ場面から、2つの手を最後まで打ち直せる（${k}：${x.toks[o]} と ${x.toks[j]}）`); }
for (const k of ["c", "u", "a"]) {
  const x = rec.find((y) => y.k === k && hypsOf(y).length), { h } = hypsOf(x)[0], F = { id: "f9", d: A.cards.map((c) => c.n), ...h };
  await P.play({ seed: 3, first: "a", a: { ...A, rec: 1, fixes: [F] }, b: { ...B, rec: 1 } });
  const y = P.S.a.w.__dmlogRv.find((z) => z.key === x.key);
  ok(y && y.fix === "f9" && y.toks[y.pick] === h.to && P.S.a.w.__dmlogFixHit.includes("f9") && !(P.S.b.w.__dmlogFixHit || []).length, `直した手を、次の試合の同じ場面で使う（${k}。相手の席は使わない）`);
}
process.exit(ng ? 1 : 0);
