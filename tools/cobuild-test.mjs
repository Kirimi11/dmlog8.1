// CPUと構築する（src/build/）の確認：カードの理解・環境の重み・聞き取り・案の生成・一人回し・CPUの試合・直しの記録・まとめ方
// node tools/cobuild-test.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const R = new URL("..", import.meta.url).pathname;
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = globalThis.window || { dispatchEvent() {}, addEventListener() {} };
const { findCard } = await import(R + "tools/cpu-cards.mjs");
const B = await import(R + "src/build/buildCards.js");
const E = await import(R + "src/build/buildEnv.js");
const G = await import(R + "src/build/buildGen.js");
const S = await import(R + "src/build/buildSolo.js");
const T = await import(R + "src/build/buildTest.js");
const L = await import(R + "src/build/buildLearn.js");
const H = await import(R + "src/build/buildHear.js");
const RG = await import(R + "src/regulation.js");
const RL = await import(R + "src/cpuRL.js");
const IM = await import(R + "src/importMerge.js");
const BB = await import(R + "src/build/buildBase.js");
const RB = await import(R + "src/build/buildReal.js");

let ok = 0;
const t = async (name, fn) => {
  try {
    await fn();
    ok++;
    console.log("OK " + name);
  } catch (e) {
    console.log("NG " + name + "：" + e.message);
    process.exitCode = 1;
  }
};
const list = JSON.parse(readFileSync(R + "public/cards.json", "utf8"));
const text = JSON.parse(readFileSync(R + "public/cards-text.json", "utf8"));
list.forEach((c) => {
  const tx = text[c.n];
  if (tx) [c, ...(c.b || [])].forEach((f, i) => tx[i] && (f.e = tx[i]));
});
const races = [...new Set(list.flatMap((c) => [c, ...(c.b || [])].flatMap((f) => f.r || [])))];
const tier = JSON.parse(readFileSync(R + "public/tier-lists.json", "utf8"));
const P = new Set(RG.PREMIUM);
const Hl = new Set(RG.HALL);
const maxCopies = (n, reg) => (reg === "zero" ? 4 : P.has(n) ? 0 : Hl.has(n) ? 1 : 4);
const info = (n) => B.cardInfo(findCard(n));

await t("出し方の読み取り（革命チェンジ・侵略の条件・メクレイド・墓地から）", async () => {
  const j = info("ジョギラゴン＆ジョニー 〜Jの旅路〜");
  const rc = j.entries.find((e) => e.k === "revchange");
  assert.ok(rc && rc.cond.min === 5 && rc.cond.race.includes("ジョーカーズ"));
  const q = info("龍后凰翔クイーン・ルピア");
  assert.ok(q.enablers.some((e) => e.k === "meclaid" && e.n === 8 && e.race === "ファイアー・バード"));
  const a = info("至高の魂 アビスベル＝ジャシン帝");
  assert.ok(a.enablers.some((e) => e.k === "reanim" && e.n === 4));
  const c = B.parseCond("闇または火のドラゴン");
  assert.deepEqual(c.civ, ["闇", "火"]);
  assert.ok(c.race.includes("ドラゴン"));
  assert.equal(B.parseCond("闇、火、または自然のクリーチャー1体の上に置いてもよい。").race.length, 0);
});
await t("実際に出せるターン：D・D・D・革命チェンジ", async () => {
  const rz = info("轟く邪道 レッドゾーン");
  const lt = B.landTurn(rz, [rz, info("轟腕のR ダグラジャパニカン")]);
  assert.ok(lt.t < rz.cost, JSON.stringify(lt));
});
const user = { externalMetaShares: [{ weekKey: "2026-12-14", deckType: "ジョーカーズ", percentage: 30 }] };
const env = E.envDecks(tier, user.externalMetaShares, ["デアリアトム"], { now: new Date("2026-12-20").getTime() });
await t("環境の重み：使用率×強さ・捨てた対面は0・合計1", async () => {
  const sum = env.decks.reduce((a, d) => a + d.weight, 0);
  assert.ok(Math.abs(sum - 1) < 0.01, String(sum));
  assert.equal(env.decks.find((d) => d.name === "デアリアトム").weight, 0);
  const j = env.decks.find((d) => d.name === "ジョーカーズ");
  assert.ok(j.share > 21.8, "取りこんだ使用率と平均");
  assert.ok(E.lowWeight(env).length >= 1);
  const old = E.envDecks(tier, [{ weekKey: "2026-08-01", deckType: "ジョーカーズ", percentage: 90 }], [], { now: new Date("2026-12-20").getTime() });
  assert.equal(old.decks.find((d) => d.name === "ジョーカーズ").share, 21.8, "古い使用率は使わない");
});
const ctx = G.makeCtx({ list, find: findCard, races, tier, lists: [], maxCopies, env });
let prefs = H.emptyPrefs();
await t("聞き取り：カード名・レギュレーション・おまかせ・好み", async () => {
  let r = H.parseLocal("《ジョギラゴン＆ジョニー 〜Jの旅路〜》を軸にしたい", "axis", prefs, ctx, env);
  assert.ok(r.understood);
  assert.deepEqual(r.prefs.axis.cards, ["ジョギラゴン＆ジョニー 〜Jの旅路〜"]);
  r = H.parseLocal("オリジナル", "reg", r.prefs, ctx, env);
  assert.equal(r.prefs.reg, "original");
  r = H.parseLocal("おまかせ", "discard", r.prefs, ctx, env);
  assert.equal(r.prefs.discard, "auto");
  r = H.parseLocal("速めにしたい。《キング・ザ・スロットン7／7777777》は使いたくない", "wants", r.prefs, ctx, env);
  assert.equal(r.prefs.style.speed, 1);
  assert.ok(r.prefs.exclude.includes("キング・ザ・スロットン7／7777777"));
  assert.equal(H.nextSlot(r.prefs), null);
  prefs = r.prefs;
  const d = H.parseLocal("レッドゾーンで組みたい", "axis", H.emptyPrefs(), ctx, env);
  assert.equal(d.prefs.axis.deck, "レッドゾーン");
});
let gen;
await t("案の生成：5〜10個・40枚・殿堂の枚数・使いたくないカードなし・理由つき", async () => {
  gen = G.generate({ ...prefs, discard: [] }, ctx, env);
  assert.ok(gen.cands.length >= 5 && gen.cands.length <= 10, String(gen.cands.length));
  gen.cands.forEach((c) => {
    assert.equal(c.cards.reduce((a, x) => a + x.q, 0), 40, c.label);
    c.cards.forEach((x) => assert.ok(x.q <= maxCopies(x.n, "original"), x.n));
    assert.ok(!c.cards.some((x) => x.n === "キング・ザ・スロットン7／7777777"), "使いたくないカード");
    assert.ok(c.cards.some((x) => x.n === "ジョギラゴン＆ジョニー 〜Jの旅路〜"), "軸");
    assert.ok(c.aim && c.solo && c.codes.length);
    c.cards.forEach((x) => assert.ok((c.why[x.n] || []).length, "理由 " + x.n));
  });
  assert.ok(new Set(gen.cands.map((c) => c.kind)).size === gen.cands.length, "型はちがう");
});
await t("デッキタイプからの生成（定番型がサンプルを使う）", async () => {
  const g = G.generate({ axis: { deck: "レッドゾーン" }, reg: "original" }, ctx, env);
  const s = g.cands.find((c) => c.kind === "sample");
  assert.ok(s, "定番型");
  assert.ok(s.cards.some((x) => x.n === "轟く邪道 レッドゾーン"));
});
await t("一人回し：初動・事故率・切り札のターン・起点の枚数", async () => {
  const rz = tier.decks.find((d) => d.key === "redzone");
  const s = S.soloStats(rz.cards, findCard, { runs: 200 });
  assert.ok(s.firstPlay >= 1 && s.firstPlay <= 4, String(s.firstPlay));
  assert.ok(s.finAvg && s.finAvg < 6, String(s.finAvg));
  assert.ok(s.how["D・D・D"] > 0.3, JSON.stringify(s.how));
  const needs = S.enablerNeeds(gen.cands[0].cards, findCard, { runs: 100 });
  assert.ok(Array.isArray(needs));
});
await t("CPUの試合：重みつき勝率・相手ごと・捨てた対面は試さない", async () => {
  const model = RL.cleanModel(JSON.parse(readFileSync(R + "public/cpu-model.json", "utf8")));
  const res = await T.testCandidate(gen.cands[0], env, { lookup: findCard, model, games: 4 });
  assert.ok(res.wwr >= 0 && res.wwr <= 1);
  assert.ok(!res.per.some((p) => p.name === "デアリアトム"));
  assert.equal(res.per.length, env.decks.filter((d) => !d.dropped).length);
  const sc = await T.screenNovel(gen.cands[1], gen.cands[0], env, { lookup: findCard, model, games: 2 });
  assert.equal(typeof sc.keep, "boolean");
});
await t("直しの記録：点の調整・理由のルール・精度", async () => {
  let lr = L.emptyLearn();
  const st = L.startSession(lr, prefs, gen.cands);
  lr = L.recordPick(st.learn, st.sid, [gen.cands[0].id]);
  lr = L.recordTest(lr, st.sid, gen.cands[0].id, { wwr: 0.55, flat: 0.5, range: "中速", good: [], bad: [] }, gen.cands[0].cards);
  const outN = gen.cands[0].cards[gen.cands[0].cards.length - 1].n;
  lr = L.recordEdit(lr, { sid: st.sid, cid: gen.cands[0].id, out: [outN], in: ["ヤッタレマン"], why: "重いし受けが足りない", outInfo: info(outN) });
  assert.ok(lr.cardAdj[outN] < 0 && lr.cardAdj["ヤッタレマン"] > 0);
  assert.ok(lr.costAdj > 0);
  assert.ok(lr.roleAdj.trigger > 0);
  const a = L.accuracy(lr);
  assert.equal(a.picked, 1);
  assert.ok(a.pickRate > 0 && a.avgWr === 0.55 && a.editPer === 2);
  // 学習を入れて組み直すと、抜いたカードが減る
  const ctx2 = G.makeCtx({ list, find: findCard, races, tier, lists: [], maxCopies, env, learn: { ...lr, cardAdj: { ...lr.cardAdj, [outN]: -3 } } });
  const g2 = G.generate({ ...prefs, discard: [] }, ctx2, env);
  const q1 = gen.cands.reduce((s, c) => s + (c.cards.find((x) => x.n === outN) || { q: 0 }).q, 0);
  const q2 = g2.cands.reduce((s, c) => s + (c.cards.find((x) => x.n === outN) || { q: 0 }).q, 0);
  assert.ok(q2 <= q1, `${q1}→${q2}`);
  // 書き出しの「まとめる」
  const m = JSON.parse(IM.mergeLocalExtra("dmlog_build_learn", JSON.stringify(lr), JSON.stringify(L.emptyLearn())));
  assert.equal(m.sessions.length, 1);
  const o = JSON.parse(IM.mergeLocalExtra("dmlog_build_owned", JSON.stringify({ a: 1, b: 4 }), JSON.stringify({ a: 3 })));
  assert.deepEqual(o, { a: 3, b: 4 });
});
await t("持っていないカードの印と代わりの候補", async () => {
  const owned = { ヤッタレマン: 4, "ジョギラゴン＆ジョニー 〜Jの旅路〜": 4 };
  const ctx3 = G.makeCtx({ list, find: findCard, races, tier, lists: [], maxCopies, env, owned });
  const m = G.missingOf(gen.cands[1], gen.pool, ctx3);
  assert.ok(m.length > 0 && !m.some((x) => x.n === "ジョギラゴン＆ジョニー 〜Jの旅路〜"));
});
await t("おまかせ：軸を決めなくても、環境に強そうな軸と新案から型のちがう案", async () => {
  let r = H.parseLocal("おまかせで", "axis", H.emptyPrefs(), ctx, env);
  assert.ok(r.understood && r.prefs.axis.auto);
  assert.notEqual(H.nextSlot(r.prefs), "axis");
  const simWr = Object.fromEntries(env.decks.map((d, i) => [d.key, 0.3 + i * 0.05]));
  const axes = G.autoAxes(ctx, env, { simWr });
  assert.ok(axes.filter((a) => a.kind === "env").length >= 2);
  assert.ok(axes.every((a) => a.why));
  const g = G.generate({ axis: { auto: true }, reg: "original", discard: [] }, ctx, env, { simWr });
  assert.ok(g.cands.length >= 4, String(g.cands.length));
  assert.ok(new Set(g.cands.map((c) => c.axisName)).size >= 2, "軸が2つ以上");
  g.cands.forEach((c) => {
    assert.ok(c.axisWhy && c.axisWhy.includes("選んだ理由"));
    assert.equal(c.cards.reduce((a, x) => a + x.q, 0), 40, c.label);
  });
});
await t("構築意図：案から・ふつうのデッキから同じ形", async () => {
  const I = await import(R + "src/build/buildIntent.js");
  const a = I.intentOfCand(gen.cands[0], findCard, ["ジョギラゴン＆ジョニー 〜Jの旅路〜"]);
  assert.equal(a.v, 1);
  assert.equal(a.src, "cobuild");
  assert.ok(a.fins[0].n === "ジョギラゴン＆ジョニー 〜Jの旅路〜" && a.fins[0].how);
  assert.ok(a.keep.includes("ジョギラゴン＆ジョニー 〜Jの旅路〜"));
  assert.ok(["速攻", "中速", "コントロール", "ランプ", "踏み倒し", "メタビート"].includes(a.type));
  const rz = tier.decks.find((d) => d.key === "redzone");
  const b = I.intentOf({ cards: rz.cards }, findCard);
  assert.equal(b.src, "auto");
  assert.ok(b.fins.some((f) => f.n === "轟く邪道 レッドゾーン" && /D・D・D/.test(f.how)), JSON.stringify(b.fins));
  assert.ok(b.roles["轟く邪道 レッドゾーン"].includes("fin"));
  const saved = { cards: rz.cards, intent: { ...b, src: "cobuild", sig: I.intentSig(rz.cards) } };
  assert.equal(I.intentOf(saved, findCard).src, "cobuild", "保存した意図を使う");
  assert.equal(I.intentOf({ ...saved, cards: rz.cards.slice(1) }, findCard).src, "auto", "中身が変われば読み直す");
});
await t("書き出し・引き継ぎコードの対象に入っている", async () => {
  const br = readFileSync(R + "src/BattleRecord.jsx", "utf8");
  const sc = readFileSync(R + "src/cloud/syncCore.js", "utf8");
  ["dmlog_build_learn", "dmlog_build_owned"].forEach((k) => {
    assert.ok(br.includes(`"${k}"`) && sc.includes(`"${k}"`), k);
  });
  assert.ok(!br.includes('"dmlog_unlock_build"') && !br.includes('"dmlog_build_on"'), "解放の印は書き出さない");
});
await t("作り直し：CS入賞リストを土台に入れ替えるだけ。中心カードは残し、40枚・殿堂を守る", () => {
  const f = BB.forge({ axis: { cards: [], deck: "レッドゾーン", races: [] }, reg: "original" }, ctx, env);
  const ref = f.refs.find((r) => r.name === "レッドゾーン");
  assert.ok(ref, "比べる基準はレッドゾーンの入賞リスト");
  assert.ok(f.cands.length >= 2);
  const fours = ref.cards.filter((c) => c.q >= 4).map((c) => c.n);
  f.cands.filter((c) => c.swaps.length).forEach((c) => {
    assert.equal(c.cards.reduce((a, x) => a + x.q, 0), 40, c.label);
    c.cards.forEach((x) => assert.ok(x.q <= maxCopies(x.n, "original"), x.n));
    fours.forEach((n) => assert.ok(c.cards.some((x) => x.n === n), `${c.label}に${n}が残る`));
    assert.ok(c.swaps.reduce((a, w) => a + w.q, 0) <= 8, "入れ替えは8枚まで");
    assert.ok(c.simBase >= 0.8, "土台と8割以上同じ");
    c.swaps.forEach((w) => assert.ok(w.why && w.num, "1枚ごとに理由と数字"));
  });
});
await t("判定：役わりが崩れる・自動でないカード・上回らない案は出さない", () => {
  const ref = tier.decks.find((d) => d.archetype === "レッドゾーン");
  const per = [{ key: "a", name: "A", weight: 0.5, wr: 0.5 }];
  const c = { cards: ref.cards, check: { ok: true, bad: [] } };
  assert.equal(BB.judge({ ...c, check: { ok: false, bad: ["S・トリガー12"] } }, null, { wwr: 0.5, per }, {}, ref.cards).ok, false);
  assert.equal(BB.judge(c, null, { wwr: 0.5, per }, { [ref.cards[0].n]: ["x"] }, ref.cards).unreliable, true);
  assert.equal(BB.judge(c, null, { wwr: 0.5, per }, {}, ref.cards).need, true);
  assert.equal(BB.judge(c, { wwr: 0.52, per }, { wwr: 0.5, per }, {}, ref.cards).ok, false, "+2ポイントは足りない");
  assert.equal(BB.judge(c, { wwr: 0.3, per }, { wwr: 0.2, per }, {}, ref.cards).unreliable, true, "基準がほとんど勝てない型は測れない");
  assert.equal(BB.judge(c, { wwr: 0.6, per: [{ ...per[0], wr: 0.3 }] }, { wwr: 0.5, per }, {}, ref.cards).ok, false, "苦手が増える");
  assert.equal(BB.judge(c, { wwr: 0.6, per: [{ ...per[0], wr: 0.55 }] }, { wwr: 0.5, per }, {}, ref.cards).ok, true);
});
await t("お題のカード名：正式名称でなければ候補で確かめる", () => {
  const full = tier.decks[0].cards[0].n;
  assert.equal(G.nameCands(ctx, full).sure, true);
  const part = full.replace(/[《》]/g, "").slice(0, 4);
  const nc = G.nameCands(ctx, part);
  assert.equal(nc.sure, false);
  assert.ok(nc.cands.length >= 1 && nc.cands.length <= 4);
  const r = H.parseLocal(`《${part}》`, "axis", H.emptyPrefs(), ctx, env, []);
  assert.equal(r.found.raw[0].raw, part);
});
await t("本物の対戦の成績：少ない試合では決めない・はっきり上回ったら出す・上回らなければ外す", () => {
  const opps = [{ key: "x", weight: 0.6 }, { key: "y", weight: 0.4 }];
  const ref = [{ n: "A", q: 40 }];
  const cand = [{ n: "B", q: 40 }];
  let b = {};
  const put = (cards, key, w, l) => {
    for (let i = 0; i < w; i++) b = RB.addRec(b, cards, key, { win: "a" });
    for (let i = 0; i < l; i++) b = RB.addRec(b, cards, key, { win: "b" });
  };
  put(cand, "x", 3, 0);
  put(ref, "x", 0, 3);
  assert.equal(RB.realVerdict(b, cand, ref, opps).state, "measuring", "6試合では決めない");
  put(cand, "x", 5, 1);
  put(cand, "y", 5, 1);
  put(ref, "x", 3, 3);
  put(ref, "y", 3, 3);
  assert.equal(RB.realVerdict(b, cand, ref, opps).state, "stronger");
  let b2 = {};
  b = b2;
  put(cand, "x", 9, 9);
  put(cand, "y", 9, 9);
  put(ref, "x", 9, 9);
  put(ref, "y", 9, 9);
  assert.equal(RB.realVerdict(b, cand, ref, opps).state, "notStronger", "36試合で差がなければ外す");
  const j = RB.nextJob({}, [{ id: "r", cards: ref }, { id: "c", cards: cand }], opps);
  assert.ok(j && j.g === 0);
  assert.equal(RB.deckSig([{ n: "B", q: 1 }, { n: "A", q: 2 }]), "A×2|B×1");
});
console.log(`cobuild: ${ok}/17 OK`);
