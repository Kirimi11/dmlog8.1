// 出す番の読み（flag:timing。12-28）：node tools/cpu-timing-test.mjs（--full で選ぶ割合を多めに数える）。src/cpuTiming.js（読み取り）・src/cpuSim.js（出し方と止め方）・src/cpuLook.js（いま・次の番・出さないを比べる）
import fs from "node:fs";
const { lookup } = await import("./cpu-rl/common.mjs");
const T = await import("../src/cpuTiming.js");
const L = await import("../src/cpuLook.js");
const { simCard, enter, useNow, costNow, makeAgent, playTurn, resolveAttack } = await import("../src/cpuSim.js");
const { knownOf } = await import("../src/cpuKnown.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK  " : "NG  ") + m), c || ng++);
const J = (x) => JSON.stringify(x);
const TABI = "ジョギラゴン＆ジョニー 〜Jの旅路〜", MELA = "メラベンチャー・ザ・ジョニー", BRAND = "“↑↑”ブランド", PP = "PP-「P」", QUEEN = "クイーン＆かぼちゃうちゃう", HASSLE = "我竜塔第七層 ハッスル・キャッスル";

// ---- 読み取り ----
const g = (n) => T.gatesOf(lookup(n).e);
ok(J(g(PP)) === '[{"k":"over","turn":"any","to":"mana"}]' && g("キャディ・ビートル")[0].turn === "opp" && g("奇石 ミクセル／ジャミング・チャフ")[0].to === "deck", "マナの数より大きいクリーチャーを止めるメタを読む（置かれる先・相手の番だけ、も）");
ok(g("流星アーシュ＜私が主役!?＞")[0].not === "ドラゴン" && !g(TABI).length && !g("単騎連射 マグナム").some((x) => x.turn !== "own"), "出たターンに攻撃できない・自分の番だけ止める物を読む");
const p = T.putOf(lookup(MELA).e); ok(p.from === "hand" && p.n === 2 && p.sa && p.back && p.who.race[0] === "ジョーカーズ", "手札から出す効果を読む（何体・種族・すぐ攻撃・終わりに戻る）");
ok(T.copyOf(lookup(TABI).e).race[0] === "ジョーカーズ", "捨てたカードの「出た時」を使う効果を読む");
ok(T.whoOf("自分のシールドの数よりコストが小さいクリーチャー") === null && T.whoOf("コスト5以下の進化ではない光のクリーチャー").max === 5, "読めない条件の物は使わない");
const sPP = simCard(lookup(PP)); ok(!sPP.tm.on.removal && !sPP.tm.on.boost && sPP.tm.end.boost === 2, "止める文を「出た時の除去・マナ加速」に数えない。ターンの終わりのマナは別に数える");

// ---- 簡単な対戦の中の動き ----
const C = new Map(), sc = (n) => C.get(n) || (C.set(n, simCard(lookup(n))), C.get(n));
let id = 0; const c = (n, o = {}) => ({ id: ++id, c: sc(n), ...o });
const side = (o = {}) => ({ deck: Array.from({ length: 20 }, () => c("にやにYAH")), hand: [], shield: Array.from({ length: 5 }, () => c(HASSLE)), mana: [], board: [], grave: [], turn: 4, ...o });
const mk = (me, op, tm = 1) => { const G = { P: [side(me), side(op)], rng: L.mulberry(3), sc, opt: { ...(tm ? { tm: 1 } : {}) }, first: 0, T: 1, maxTurn: 16, winner: null }; G.agents = [makeAgent(null, {}), makeAgent(null, {})]; return G; };
const mana = (n, k) => Array.from({ length: k }, () => c(n));
let G = mk({}, { mana: mana(BRAND, 4), hand: [c(BRAND), c(TABI), c(MELA), c(TABI)] });
ok(costNow(G, 1, sc(BRAND)).k === 3 && costNow(G, 1, sc(BRAND)).joe && costNow(mk({}, { mana: mana(BRAND, 7) }), 1, sc(BRAND)).k === 7, "J・O・E：マナが足りない時だけ安く出す");
useNow(G, 1, G.P[1].hand[0]);
resolveAttack(G, 1, G.P[1].board[0], { t: "pl" });
ok(G.P[1].board.some((x) => x.c.n === TABI) && G.P[1].grave.some((x) => x.c.n === MELA) && G.P[1].board.length >= 2, `攻撃中に入れかわって、捨てたカードの効果で手札からさらに出す（${G.P[1].board.map((x) => x.c.n.slice(0, 6)).join("・")}）`);
G = mk({ board: [c(PP)] }, { mana: mana(BRAND, 4), hand: [c(BRAND)] });
enter(G, 1, G.P[1].hand.pop()); ok(!G.P[1].board.length && G.P[1].mana.length === 5, "メタがいると、マナの数より大きいクリーチャーはマナに置かれる");
G = mk({ board: [c(PP)] }, { mana: mana(BRAND, 4), hand: [c(BRAND)] }, 0);
enter(G, 1, G.P[1].hand.pop()); ok(G.P[1].board.length === 1, "スイッチがオフの時は今までどおり");
G = mk({ board: [c(PP)] }, { mana: mana(BRAND, 4), hand: [c(BRAND)] }); G.P[1].turn = 4; const use = G.agents[1]; use.begin(G, 1);
ok(!use.use(G, 1), "相手は、メタに止められる出し方をしない");
G = mk({ hand: [c(PP), c(HASSLE)], mana: mana(HASSLE, 3), turn: 3 }, {}); G.T = 0; const A = G.agents[0]; A.begin(G, 0); A.tm = { n: PP, next: 4 };
ok(A.use(G, 0).c.n === HASSLE && ((G.P[0].turn = 4), A.use(G, 0).c.n === PP), "「次の番に出す」と決めたら、この番は出さず、次の番に先に出す");

// ---- 2つの場面：見えている手札で、メタを出す番が変わる ----
const D = JSON.parse(fs.readFileSync(new URL("./headless/bench-decks.json", import.meta.url), "utf8")).decks;
const names = (k) => D.find((d) => d.name === k).cards.flatMap((x) => Array(x.q).fill(x.n));
const minus = (a, b) => { a = a.slice(); b.forEach((n) => { const i = a.indexOf(n); if (i >= 0) a.splice(i, 1); }); return a; };
const JO = names("ジョーカーズ"), ME = names("白緑ドギラゴン逆"), cards = Object.fromEntries([...JO, ...ME].map((n) => [n, lookup(n)]));
const my = [QUEEN, HASSLE, "烈しき切札 ドギラゴン逆", "地封院ギャイ＜まかしとき！＞"], mm = ["神判のカルマ コットン／ジャッジ・水晶チャージャー", "ウィリデ・ゴル・ゲルス", "天V王 エバーラスト"], om = [BRAND, "Dr.富士山ッピング", "にやにYAH"];
const rest = minus(ME, [...my, ...mm]);
const view = (hand, kh) => ({ me: { hand: my, mana: mm.map((n) => ({ n })), board: [], shield: rest.slice(0, 5), deck: rest.slice(5), grave: [], turn: 3 }, opp: { hand, mana: om.map((n) => ({ n, tap: true })), board: [], shield: 5, deck: 24, grave: [], turn: 3, pool: minus(JO, om), ...(kh ? { pub: knownOf({ hand, kh }) } : {}) }, used: [], cur: "me" });
const N = process.argv.includes("--full") ? 60 : 14;
const share = (v, flags) => { let k = 0, r = null; for (let s = 1; s <= N; s++) { r = L.lookDecide({ view: v, cards, kind: "use", opts: [1, 0, -1], n: 16, ms: 1e9, seed: s * 77, flags }); if (r.best === 1) k++; } return { k, r }; };
const strong = view(4, [TABI, MELA, BRAND]), weak = view(3, ["にやにYAH", "勝敵逆夢王 モウジャキンガ", "ジョリー・ザ・ジョニー Final"]), dark = view(4);
const s0 = share(strong, {}), s1 = share(strong, { timing: 1 }), w1 = share(weak, { timing: 1 }), d1 = share(dark, { timing: 1 });
ok(s1.k > s0.k && s1.k >= N * 0.25, `強い動きを抱えているのが見えている：この番にメタを出す（${N}回中 前${s0.k}→今${s1.k}）`);
ok(w1.k <= N * 0.2 && s1.k > w1.k, `全部見えていて弱い：この番はほかの事に使う（メタを出したのは${N}回中${w1.k}）`);
ok(d1.k < s1.k, `手札が見えていない時は、今までの予想で埋めて比べる（${N}回中${d1.k}）`);
ok(s1.r.time && s1.r.time.known === 3 && s1.r.time.hand === 4 && w1.r.time.hand === 3 && s1.r.time.l.some((x) => x.n === QUEEN && x.now != null && x.next != null && x.no != null) && s1.r.rate.length === 3, "見えている枚数・不明の枚数と、出す番ごとの勝率を残す");
if (ng) process.exit(1);
