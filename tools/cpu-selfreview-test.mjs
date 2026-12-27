// 1戦ごとに振り返って直す自己対戦（src/cpuSelfReview.js・cpuFix.js・cpuSelfDecks.js・cpuSelfBg.js の reviewGame）
import fs from "node:fs";
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const { blankRev, judgeTry, addTry, afterGame, pickScene, pruneRev, revProposal, logLine, tryKey } = await import("../src/cpuSelfReview.js");
const { fixPick, fitDeck, sitKey, tokOf, fixText, adoptFixes, savedFixes } = await import("../src/cpuFix.js");
const { envPair, selfPair, envDecks } = await import("../src/cpuSelfDecks.js");
const { cpuSig } = await import("../src/cpuFlags.js");
const { cleanCloud } = await import("../src/cpuSelfCloud.js");
const { rng } = await import("../src/headless/rng.js");
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const rep = (n, v) => Array(n).fill(v), D = ["甲", "乙", "丙", "丁", "戊"], S = sitKey({ turn: 3, oshield: 5, shield: 5, oboard: 1 });
// 直しにする・しないの決め方
ok(judgeTry([1]) === "" && judgeTry(rep(4, 0)) === "no" && judgeTry([1, 1, 1, -1]) === "" && judgeTry(rep(8, 1)) === "good" && judgeTry([1, 1, 1, 0, 1, -1, 1, -1]) !== "good", "1回の偶然では直さない。差がはっきりした手だけ");
{ const r = rng(5); let miss = 0; for (let i = 0; i < 3000; i++) { const d = []; while (!judgeTry(d)) { const x = r(); d.push(x < 0.2 ? 1 : x < 0.4 ? -1 : 0); } if (judgeTry(d) === "good") miss++; } ok(miss < 90, `同じ強さの手を、まちがって直しにする割合 ${(miss / 30).toFixed(1)}%`); }
// 直しの使い方：場面・デッキ・選んだ手が合う時だけ
const fix = { id: "f1", d: D, k: "u", to: "乙", over: "甲", s: S };
ok(fixPick([fix], { k: "u", toks: ["甲", "乙", "-"], pick: 0, s: S }).j === 1, "同じ場面なら、直した手に替える");
ok(!fixPick([fix], { k: "u", toks: ["甲", "丙"], pick: 0, s: S }) && !fixPick([fix], { k: "u", toks: ["乙", "甲"], pick: 0, s: S }) && !fixPick([fix], { k: "u", toks: ["甲", "乙"], pick: 0, s: { ...S, t: 5 } }) && !fixPick([fix], { k: "c", toks: ["甲", "乙"], pick: 0, s: S }), "手がない・もう選んでいる・ちがう場面・ちがう種類では使わない");
ok(fitDeck(D, D) && !fitDeck(D, ["甲", "己", "庚", "辛", "壬"]) && tokOf("a", "c2") === "cr" && tokOf("u", -1) === "-", "ほかのデッキでは使わない");
ok(/3ターン目.*《甲》を使うより、《乙》を使う/.test(fixText(fix)), fixText(fix));
// 場面選び：答えの出た比べは選ばない
const X = { k: "u", who: "", toks: ["甲", "乙"], pick: 0, s: S, turn: 3, rate: [0.5, 0.48] };
const p = pickScene([X], "赤", {}, () => 0);
ok(p.j === 1 && !pickScene([X], "赤", { [tryKey("赤", X, "乙")]: 2 }) && !pickScene([{ ...X, fix: "f1" }], "赤"), "迷った場面を選ぶ。前に答えが出た比べ・直しを使った場面は選ばない");
// 1戦ごとの進み方
const h = (ds, to = "乙") => ({ key: "k" + to, deck: "赤", d: D, k: "u", who: "", over: "甲", to, s: S, ds });
let st = blankRev();
const g1 = addTry(st, h(rep(8, 1)));
ok(g1.v === "good" && st.fixes.length === 1 && /直した/.test(logLine(h(rep(8, 1)), g1)), logLine(h(rep(8, 1)), g1));
const g2 = addTry(st, h(rep(4, 0), "丙"));
ok(g2.v === "no" && st.fixes.length === 1 && /そのまま/.test(logLine(h(rep(4, 0), "丙"), g2)), logLine(h(rep(4, 0), "丙"), g2));
const id = st.fixes[0].id;
for (let i = 0; i < 3; i++) afterGame(st, false, [id]);
ok(st.fixes.length === 1 && afterGame(st, false, [id]).drop.length === 1 && !st.fixes.length, "使った試合で負け越した直しは、自動で外す");
st = blankRev(); addTry(st, h(rep(8, 1)));
let ev = "", n = 0;
while (ev !== "check") { ev = afterGame(st, n++ % 5 !== 0, []).ev; }
addTry(st, h(rep(8, 1), "丁"));
ok(st.fixes.length === 1 && st.wait.length === 1, `${n}戦で勝ち越し → 確かめの間は、新しい直しを混ぜない`);
while (ev !== "good") ev = afterGame(st, n++ % 5 !== 0, []).ev;
ok(st.won.fixes.length === 1 && st.fixes.length === 2 && !st.chk, `確かめでも勝ち越したら提案（${n}戦）。待たせた直しは次の回から`);
const pr = revProposal(st.won);
ok(pr.kind === "fix" && /勝/.test(pr.ev) && pr.data.fixes.length === 1 && !savedFixes().length, "提案に出すだけで、普段のCPUにはまだ入らない");
const sig0 = cpuSig({ fix: 1 }); adoptFixes(pr.data.fixes, 9);
ok(savedFixes().length === 1 && cpuSig({ fix: 1 }) !== sig0, "入れると使われ、相性は数え直しになる");
st = blankRev(); addTry(st, h(rep(8, 1))); ev = ""; n = 0;
while (ev !== "reset" && n < 700) ev = afterGame(st, n++ % 2 === 0, [st.fixes[0] && st.fixes[0].id].slice(0, n % 2)).ev;
ok(ev === "reset" && n < 700, `勝ち越せない時は、数え直して続ける（${n}戦）`);
st = blankRev(); addTry(st, h(rep(8, 1)));
ok(pruneRev(st, [{ cards: D.map((x) => ({ n: x })) }]) === 0 && pruneRev(st, [{ cards: [{ n: "己" }] }]) === 1 && !st.fixes.length, "環境から消えたデッキの直しは外す");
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
// 本物の処理：記録 → 打ち直し → 直しが次の試合で使われる
const { newPair } = await import("./headless/match.mjs"), { lookReal } = await import("../src/headless/look.js");
const K = JSON.parse(fs.readFileSync(new URL("./headless/bench-decks.json", import.meta.url))).decks, P = await newPair("v", { look: false }), Q = await newPair("w", { look: false });
const [A, B] = ["レッドゾーン", "バード"].map((x) => K.find((d) => d.name === x));
const g = await P.play({ seed: 3, first: "a", a: { ...A, rec: 1 }, b: { ...B, rec: 1 } }), rec = P.S.a.w.__dmlogRv;
ok(g.why === "決着" && rec.length > 5 && rec.every((x) => x.toks.length === x.ids.length), `比べた場面が残る（${rec.length}）`);
const x = rec.find((y) => y.k !== "a"), j = x.toks.findIndex((t, i) => i !== x.pick && t !== x.toks[x.pick]);
const a = await lookReal(Q, () => 0.5, { k: x.k, who: x.wid, ids: [x.ids[x.pick], x.ids[j]], st: x.st, once: x.once, r: x.r, opp: x.opp, pool: [], known: [], rows: x.rows }, { n: 2, depth: 400, lists: [{ cards: B.cards, w: 1 }], seed: 5 });
ok(a && a.vals.length === 2 && a.vals.flat().every((v) => v === 0 || v === 1), "同じ場面から、2つの手を最後まで打ち直せる");
const F = { id: "f9", d: A.cards.map((c) => c.n), k: x.k, ...(x.who ? { who: x.who } : {}), to: x.toks[j], over: x.toks[x.pick], s: x.s };
await P.play({ seed: 3, first: "a", a: { ...A, rec: 1, fixes: [F] }, b: { ...B, rec: 1 } });
const y = P.S.a.w.__dmlogRv.find((z) => z.key === x.key);
ok(y && y.fix === "f9" && y.toks[y.pick] === F.to && P.S.a.w.__dmlogFixHit.includes("f9") && !(P.S.b.w.__dmlogFixHit || []).length, "直した手を、次の試合の同じ場面で使う（相手の席は使わない）");
process.exit(ng ? 1 : 0);
