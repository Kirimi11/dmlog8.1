// CPUのAI（強化学習。担当 cpurl）のテスト：node tools/cpu-rl-test.mjs
// 特徴の長さ・教えたことの優先（AIの点を足さない）・とどめ/必ずブロックは変えない・学習の向き・まとめ方・練習の対戦・Gemini の答えの読み方・アプリに入れた重み
import { readFileSync, existsSync } from "node:fs";
import { RL, Sim, Train, lookup, DECKS, seeded, useSeed } from "./cpu-rl/common.mjs";
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const IM = await import(new URL("../src/importMerge.js", import.meta.url).href);
const G = await import(new URL("../src/cpuGemini.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => {
  console.log((c ? "OK  " : "NG  ") + m);
  if (!c) fail++;
};
Math.random = () => 0.5;
const card = (n, cost, tags = {}, o = {}) => ({ id: n, n, cost, tags: { creature: 1, ...tags }, civ: ["火"], playable: true, dup: 0, power: 3000, brk: 1, ...o });
const ctx0 = { turn: 4, mana: 4, hand: 5, shield: 5, oshield: 5, board: 1, oboard: 1, free: 4 };

// 1. 特徴の長さ
ok(RL.featCharge(card("A", 3), ctx0).length === RL.FEAT_N.charge, "マナの特徴の長さ");
ok(RL.featUse(card("A", 3), ctx0).length === RL.FEAT_N.use, "使うカードの特徴の長さ");
ok(RL.featAtk({ p: 3000 }, ctx0, 0.5).length === RL.FEAT_N.atk, "攻撃の特徴の長さ");
ok(RL.featBlk({ ap: 3000, bp: 2000 }, ctx0).length === RL.FEAT_N.blk, "ブロックの特徴の長さ");
ok(RL.featAim({ p: 2000 }, { p: 5000 }, ctx0).length === RL.FEAT_N.aim, "クリーチャーを攻撃する特徴の長さ");

// 2. 重みが0のモデルは、ふつうの考え方と同じ
const cands = [card("A", 2), card("B", 5, { spell: 1, creature: 0 }), card("C", 7)];
const plain = C.rankCharge(cands, null, 4, { ...ctx0 }).map((x) => x.c.n).join(",");
const zero = C.rankCharge(cands, null, 4, { ...ctx0, rl: RL.emptyModel() }).map((x) => x.c.n).join(",");
ok(plain === zero, `重み0ならマナの順番は同じ（${plain}）`);

// 3. 重みがあれば順番が変わる（コストの低いカードをマナに置きたがるモデル）
const cheap = RL.emptyModel();
cheap.w.charge[0] = -3;
const r1 = { ...ctx0, rl: cheap, rlRec: [] };
const top = C.rankCharge(cands, null, 4, r1)[0].c.n;
ok(top !== "C" || plain.split(",")[0] !== "C", `AIの点でマナに置くカードが変わる（${plain.split(",")[0]}→${top}）`);
ok(r1.rlRec.length === 1 && r1.rlRec[0].f.length === 3, "判断を記録する");
ok(r1.rlLast && r1.rlLast.conf > 0 && r1.rlLast.conf <= 100, `自信（${r1.rlLast && r1.rlLast.conf}%）`);

// 4. 教えたことが先：カードの指示（《C》はマナに置かない）・覚えた例・方針があれば、AIの点を足さない
const pol = [{ act: { k: "card", n: "A", v: "nomana" } }];
const taught = { ...ctx0, pol, rl: cheap, rlRec: [] };
const t1 = C.rankCharge(cands, null, 4, taught);
ok(taught.rlRec.length === 0, "カードの指示があればAIの点は足さない（マナ）");
ok(t1[0].c.n !== "A", "教えたとおり《A》はマナに置かない");
const pol2 = [{ act: { k: "chargeKind", v: "spell" } }];
const t2 = { ...ctx0, pol: pol2, rl: cheap, rlRec: [] };
C.rankCharge(cands, null, 4, t2);
ok(t2.rlRec.length === 0, "マナに置く種類の方針があればAIの点は足さない");
const ex = [{ act: "charge", card: { n: "B", civ: ["火"], cost: 5 }, v: 1, w: 1 }];
const t3 = { ...ctx0, ex, rl: cheap, rlRec: [] };
C.rankCharge(cands, null, 4, t3);
ok(t3.rlRec.length === 0, "覚えた例（お手本など）があればAIの点は足さない");
const t4 = { ...ctx0, deck: { want: { C: 5 }, roles: {}, dq: {} }, rl: cheap, rlRec: [] };
C.rankCharge(cands, null, 4, t4);
ok(t4.rlRec.length === 0, "デッキに教えた使う予定のターンがあればAIの点は足さない");
const planPol = [{ act: { k: "plan", v: "more" } }]; // 「先を考えて」と教えた
const t5 = { ...ctx0, pol: planPol, plan: { charge: "B", keep: {}, steps: [], now: [], later: [] }, rl: cheap, rlRec: [] };
C.rankCharge(cands, null, 4, t5);
ok(t5.rlRec.length === 0, "計画を強めるよう教えたら、計画で決まったマナにAIの点は足さない");
const t6 = { ...ctx0, plan: { charge: "B", keep: {}, steps: [], now: [], later: [] }, rl: cheap, rlRec: [] };
const t6r = C.rankCharge(cands, null, 4, t6);
ok(t6.rlRec.length === 1 && t6r[0].c.n === "B", "ふつうの計画（自動）にはAIの点も足すが、計画の点のほうが大きい");
// 使うカード：計画を強めるよう教えたら足さない
const u1 = { ...ctx0, free: 8, pol: planPol, plan: { now: ["A"], done: [], later: [], keep: {}, steps: [] }, rl: cheap, rlRec: [] };
C.pickUse(cands, null, 4, [], u1);
ok(u1.rlRec.length === 0, "計画を強めるよう教えたら、使う順にAIの点は足さない");
const u2 = { ...ctx0, free: 8, rl: cheap, rlRec: [] };
C.pickUse([card("A", 3), card("B", 5)], null, 4, [], u2);
ok(u2.rlRec.length === 1 && u2.rlRec[0].k === "use", "計画がなければ使う順にAIの点を足す");

// 5. 攻撃・ブロック・クリーチャーを攻撃
const shy = RL.emptyModel();
shy.w.atk[0] = -3;
shy.w.blk[0] = 3;
shy.w.aim[0] = 3;
const a0 = C.rlAtk(null, { ...ctx0, rl: shy }, { p: 3000 }, 0.5, 0.75);
ok(a0.f && a0.pr < 0.75, `AIの点で攻撃の確率が下がる（0.75→${a0.pr.toFixed(2)}）`);
ok(C.rlAtk(null, { ...ctx0, rl: shy, lethal: true }, { p: 3000 }, 1, 1).pr === 1, "とどめのときは変えない");
ok(C.rlAtk(null, { ...ctx0, rl: shy, pol: [{ act: { k: "atk", v: "more" } }] }, { p: 3000 }, 0.5, 0.75).pr === 0.75, "攻撃の方針を教えたら変えない");
ok(C.rlAtk(null, { ...ctx0, rl: shy, oblk: 1, oblkP: 9000, ready: 1 }, { p: 3000 }, 0, 0).f === undefined, "負けるだけの攻撃には足さない");
ok(C.rlBlk(null, { ...ctx0, rl: shy }, { ap: 3000, bp: 2000 }, 1, 1).pr === 1, "かならず止めるブロックは変えない");
ok(C.rlBlk(null, { ...ctx0, rl: shy }, { ap: 3000, bp: 5000 }, 0.85, 1).f === undefined, "勝てるブロックには足さない");
const b1 = C.rlBlk(null, { ...ctx0, rl: shy }, { ap: 3000, bp: 2000 }, 0.12, 0);
ok(b1.f && b1.pr > 0, `AIの点でブロックの確率が上がる（0→${b1.pr.toFixed(2)}）`);
ok(C.rlBlk(null, { ...ctx0, rl: shy, pol: [{ act: { k: "atk", v: "def" } }] }, { ap: 3000, bp: 2000 }, 0.12, 0).pr === 0, "ブロックの方針を教えたら変えない");
const m1 = C.rlAim(null, { ...ctx0, rl: shy }, { p: 2000 }, { p: 5000 }, 0.5);
ok(m1.f && m1.pr > 0.5, "AIの点でクリーチャーを攻撃する確率が変わる");
ok(C.rlAim(null, { ...ctx0, rl: shy, pol: [{ act: { k: "aim", v: "pl" } }] }, { p: 2000 }, { p: 5000 }, 0.5).pr === 0.5, "狙いの方針を教えたら変えない");

// 5b. 効果で選ぶ相手・先に攻撃するクリーチャー（rlRank）
const tg = [{ c: "x", s: 5, f: RL.featTgt({ p: 9000, blk: 0 }, ctx0, {}) }, { c: "y", s: 4.5, f: RL.featTgt({ p: 2000, blk: 1 }, ctx0, {}) }];
ok(C.rlRank("tgt", tg.map((x) => ({ ...x })), { ...ctx0 }) === 0, "AIなし：危なさのいちばん高い相手");
const bm = RL.emptyModel();
bm.w.tgt[3] = 2; // ブロッカーを選びたがる
const tc = { ...ctx0, rl: bm, rlRec: [] };
ok(C.rlRank("tgt", tg.map((x) => ({ ...x })), tc) === 1 && tc.rlRec[0].k === "tgt", "AIの点で選ぶ相手が変わり、記録する");
const om = RL.emptyModel();
om.w.ord[1] = 3; // ブレイク数の多いクリーチャーから
ok(C.rlRank("ord", [{ c: 1, s: 0, f: RL.featOrd({ p: 3000, brk: 1 }, ctx0) }, { c: 2, s: 0, f: RL.featOrd({ p: 6000, brk: 2 }, ctx0) }], { ...ctx0, rl: om }) === 1, "先に攻撃するクリーチャーをAIが選ぶ");

// 6. 学習の向き：勝った対戦で選んだカードの特徴のほうへ動く／攻撃して勝てば攻撃の向きへ
const rec = { k: "charge", f: [RL.featCharge(card("A", 2), ctx0), RL.featCharge(card("C", 8), ctx0)], s: [0, 0], ch: 1 };
const mW = RL.rlLearnGame(RL.emptyModel(), [rec], 1);
ok(mW.w.charge[0] > 0, "勝った対戦：選んだ（重い）カードの向きへ（コストの重みが上がる）");
const mL = RL.rlLearnGame(RL.emptyModel(), [rec], 0);
ok(mL.w.charge[0] < 0, "負けた対戦：逆の向きへ");
ok(mW.games === 1 && mW.real === 1 && RL.recentWin(mW) === 100, "対戦の数と最近の勝率");
const mA = RL.rlLearnGame(RL.emptyModel(), [{ k: "atk", f: RL.featAtk({ p: 3000 }, ctx0, 0.5), p: 0.6, act: true }], 1);
ok(mA.w.atk[0] > 0, "攻撃して勝った：攻撃する向きへ");

// 7. まとめ方：学習した対戦の多いほう
const big = { ...RL.emptyModel(), games: 50, at: 1 };
const small = { ...RL.emptyModel(), games: 3, at: 2 };
ok(RL.mergeRL(small, big).games === 50 && RL.mergeRL(big, small).games === 50, "mergeRL：対戦の多いほう");
ok(JSON.parse(IM.mergeLocalExtra("dmlog_cpu_rl", JSON.stringify(small), JSON.stringify(big))).games === 50, "読み込み：多いほうに置きかえる");
ok(JSON.parse(IM.mergeLocalExtra("dmlog_cpu_rl", JSON.stringify(big), JSON.stringify(small))).games === 50, "読み込み：いまのほうが多ければそのまま");
ok(RL.cleanModel({ w: { atk: [1e9, "x"] } }).w.atk[0] === 20 && RL.cleanModel({ w: { atk: [1e9, "x"] } }).w.atk[1] === 0, "おかしな重みは直す");

// 8. 練習の対戦：終わる・同じ seed なら同じ結果
const decks = Train.prepDecks(DECKS, lookup);
ok(decks.length >= 20, `練習のデッキ ${decks.length}個`);
const run = (sd) => Train.duel(null, null, decks[0], decks[1], useSeed(sd), { lookup });
const g1 = run(7);
const g2 = run(7);
ok((g1.R === 0 || g1.R === 1 || g1.R === 0.5) && g1.turns > 0, `練習の対戦が終わる（${g1.turns}ターン）`);
ok(g1.R === g2.R && g1.turns === g2.turns, "同じ seed なら同じ結果");
let bad = 0;
for (let i = 0; i < 40; i++) {
  const r = Train.duel(RL.emptyModel(), null, decks[i % decks.length], decks[(i * 7 + 3) % decks.length], useSeed(100 + i), { lookup, explore: 1 });
  if (!(r.turns > 0 && r.turns <= 26)) bad++;
}
ok(bad === 0, "40回の練習の対戦がすべて終わる");
const L = Train.makeLearner(RL.emptyModel(), decks, { lookup, batch: 4, seed: 3 });
for (let i = 0; i < 8; i++) L.step();
ok(L.model.sim === 8 && L.model.games === 8 && RL.recentWin(L.model, false) != null, "端末の「学習する」：練習の数と勝率");
Math.random = () => 0.5;

// 9. Gemini：迷った場面・答えの読み方・キーがなければ聞かない
ok(G.hardSpot({ k: "use", conf: 30 }, 2) && !G.hardSpot({ k: "use", conf: 80 }, 5), "迷った場面（自信が低い）");
ok(!G.hardSpot({ k: "charge", conf: 30 }, 2), "序盤のマナは聞かない");
ok(G.parseGemAnswer("２", 3) === 1 && G.parseGemAnswer("答え：3番", 3) === 2 && G.parseGemAnswer("5", 3) === null && G.parseGemAnswer("わからない", 3) === null, "Gemini の答え（番号）を読む");
ok(/マナゾーンに置くカード/.test(G.gemPrompt("charge", [{ n: "A", cost: 2 }, { n: "B", cost: 5 }], { turn: 3, mana: 3, hand: 4, shield: 5, board: 0, oshield: 5, oboard: 1 })), "聞く文");
let called = 0;
const ans = await G.consultGemini("use", [{ n: "A", cost: 2 }, { n: "B", cost: 3 }], {}, { call: async () => (called++, "1") });
ok(ans === null && called === 0, "キーがなければ Gemini を呼ばない");

// 11. あなたのプレーをまねる（行動のまね）：選んだほうの点が上がる・攻撃した判断で攻撃の点が上がる
{
  const BC = await import(new URL("../src/cpuImitate.js", import.meta.url).href);
  BC.bcClear();
  const m0 = RL.emptyModel();
  const cs = [card("A", 2), card("B", 6)];
  const fB = RL.featCharge(cs[1], ctx0);
  for (let i = 0; i < 20; i++) BC.bcPick("charge", cs, 1, ctx0, m0);
  const m1 = BC.bcFlush(m0, { save: false, lr: 0.05 });
  const fA = RL.featCharge(cs[0], ctx0);
  ok(m1 && RL.rlScore(m1, "charge", fB) - RL.rlScore(m1, "charge", fA) > 0 && m1.bc === 20, "まね：あなたがマナに置いたほうの点が上がる");
  const a = { p: 5000 };
  for (let i = 0; i < 20; i++) BC.bcAtk(a, ctx0, true, m0);
  const m2 = BC.bcFlush(m0, { save: false, lr: 0.05 });
  ok(m2 && RL.rlScore(m2, "atk", RL.featAtk(a, ctx0, 0.5)) > 0, "まね：あなたが攻撃した場面で攻撃しやすくなる");
  ok(BC.bcFlush(m0, { save: false }) === null, "まね：記録がなければ何もしない");
}
// 12. Gemini：とどめの確認・手で処理の効果（答えの読み方・キーなしでは呼ばない）
ok(G.parseYes("はい") === true && G.parseYes("いいえ") === false && G.parseYes("?") === null, "とどめの答え（はい／いいえ）を読む");
ok(G.hardLethal({ oblk: 1, oshield: 2, lethal: false }, [1, 1, 2]) && !G.hardLethal({ oblk: 0, oshield: 2 }, [1, 1, 1]) && !G.hardLethal({ oblk: 2, oshield: 2 }, [1, 1]), "迷うとどめの場面だけ聞く");
{
  const a1 = G.parseManual("1 2"), a2 = G.parseManual("3"), a3 = G.parseManual("２　９");
  ok(a1.k === "draw" && a1.n === 2 && a2.k === "none" && a3.k === "mana" && a3.n === 3 && G.parseManual("わからない") === null, "手で処理の効果の答え（引く・マナ・何もしない）を読む");
  let n = 0;
  const r1 = await G.consultLethal([{ n: "A", p: 1, b: 1 }], [], { turn: 3 }, { call: async () => (n++, "はい") });
  const r2 = await G.consultManual("A", "カードを1枚引く", { turn: 3 }, { call: async () => (n++, "1 1") });
  ok(r1 === null && r2 === null && n === 0, "キーがなければ、とどめ・手で処理でも Gemini を呼ばない");
}
// 13. 端末の学習：ほかで学んだモデルに入れかえられる
{
  const L = Train.makeLearner(RL.emptyModel(), [DECKS[0], DECKS[1]].map((d) => d), { lookup, seed: 3 });
  const m = RL.emptyModel();
  m.w.atk[0] = 0.3;
  L.reset(m);
  ok(L.model.w.atk[0] === 0.3, "端末の学習：ほかで学んだモデルに入れかえる");
}

// 10. アプリに入れた最初の重み
const p = new URL("../public/cpu-model.json", import.meta.url);
ok(existsSync(p), "public/cpu-model.json がある");
if (existsSync(p)) {
  const raw = readFileSync(p, "utf8");
  const sm = RL.cleanModel(JSON.parse(raw));
  ok(raw.length < 8000, `小さい（${raw.length}字）`);
  ok(RL.KINDS.every((k) => sm.w[k].length === RL.FEAT_N[k]) && sm.sim > 0 && sm.ev && sm.ev.n > 0, `学習ずみ（練習 ${sm.sim}回・勝率 ${sm.ev && sm.ev.before}%→${sm.ev && sm.ev.after}%）`);
}
console.log(fail ? `NG ${fail}` : "すべてOK");
process.exit(fail ? 1 : 0);
