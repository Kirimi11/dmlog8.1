// CPUの先読み（担当 cpurl）：迷う判断（マナに置く・使う・攻撃）で、候補ごとに「簡単な対戦（src/cpuSim.js）」を
// その場から最後まで何回か打ってみて、いちばん勝てた候補を選ぶ（モンテカルロの先読み）。
// 見えないもの（自分の山札の順番とシールド、相手の手札・山札・シールド）は1回ごとに混ぜなおす（相手の分は読んだデッキから）。
// 打ってみる対戦の手は、ふつうのCPU＋AIのモデル（makeAgent）。同じ回は、どの候補も同じ混ぜ方・同じ乱数で比べる（運の差を消す）。
// 練習の対戦の中（makeLookAgent・tools/cpu-rl/look-eval.mjs）と、本物の対戦（lookDecide。Web Worker の src/cpuLookWorker.js から）で使う。
import { makeAgent, runGame, playTurn, resolveAttack, finishAttack, readyOf, enter, pay, simCard, useNow } from "./cpuSim.js";
import { rlScore } from "./cpuRL.js";
import { rlGate, teachPrior, weighTaught } from "./cpu.js"; // 教えと先読みを比べる（測る用の makeLookAgent）
import { aimProgress, pickAim, AIM_LAM } from "./cpuAim.js";
import { winOf } from "./cpuValue.js"; // 担当 cpurl：自己対戦で鍛えた形勢の判断（自分だけ）

export const LOOK_N = 16; // 候補ごとに打ってみる回数（上限。2026-12-20 に 8→16：400戦で勝率が約3%上がった。時間の上限 LOOK_MS で止まる）
export const LOOK_MS = 450; // 1つの判断にかける時間の目安（ミリ秒。2回ずつは必ず打つ）
export const LOOK_K = 4; // 比べる候補の数（ふつうの手＋ほか）

// 決まった乱数（mulberry32）
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (a, rng) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const cp = (x) => ({ ...x });
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

// ---- 手読み（2026-12-21。デュエチューブの「状況から手札を予測するクイズ」の考え方） ----
// 相手の前のターンの終わりに「マナが N 枚あいていたのに使わなかった」なら、その時に手札にあったカードは
// 「N 枚で今すぐ使えるカード」ではなさそう（READ_EPS 倍に下げる）。そのあとに増えた手札（こちらがブレイクしたシールドなど）は読めないので重みなし。
// 手札に加える時に見せたカード（known）は、手札にある見込みが高い（READ_KNOWN 倍）。ニンジャ・ストライク・革命0トリガー・侵略・革命チェンジ（simCard の hold）は下げない。
// rd：{ held: 前のターンの終わりからある手札の枚数, free: あいていたマナの数, civ: [あいていたマナの文明], cre: バトルゾーンにクリーチャーがいた, known: [名前], eps }
export const READ_EPS = 0.15;
export const READ_KNOWN = 6;
export const READ_DUP = 2.5; // 本物の対戦だけ（練習の対戦のCPUはかぶりを埋める決まりがないので、測ったら差がなかった）
export const READ_EPS_REAL = 0.3; // 本物の対戦の相手（人）は、わざと使わずに持っておくこともあるので、下げ方を弱める
export function readWeight(rd, c) {
  if (!rd || !c) return 1;
  if ((rd.known || []).includes(c.n)) return READ_KNOWN;
  if ((rd.dup || []).includes(c.n)) return READ_DUP; // かぶったカードは1枚を埋めるので、前のターンに置いたカードの2枚目は手札にありそう
  if (c.hold) return 1; // ニンジャ・ストライク・革命0トリガー・侵略・革命チェンジは、使えても持っておくカード
  const castable = c.cost > 0 && c.cost < 99 && !c.notMain && c.cost <= rd.free && (c.civ || []).every((v) => (rd.civ || []).includes(v)) && !(c.evo && !rd.cre);
  return castable ? (rd.eps != null ? rd.eps : READ_EPS) : 1;
}
// 相手の見えないカード（並びは自由）から、手札・シールド・山札を作る。手札の held 枚は手読みの重みで選び、のこりはふつうに混ぜる
// pub（cpuKnown.js の knownOf）：もう見えている手札・山札。手札は必ず入れ、見込みだけの物はその割合で入れ、山札の分は手札・シールドに入れない
export function dealHidden(cards, nh, ns, rd, rng, pub = null) {
  const rest = shuffle(cards.slice(), rng);
  const hand = [];
  const top = [], bot = [];
  if (pub) {
    const take = (n) => { const i = rest.findIndex((x) => x.c.n === n); return i < 0 ? null : rest.splice(i, 1)[0]; };
    pub.sure.forEach((n) => { const x = hand.length < nh && take(n); if (x) hand.push({ ...x, pub: 1 }); });
    pub.may.forEach(([n, p]) => { const x = hand.length < nh && rng() < p && take(n); if (x) hand.push({ ...x, pub: 1 }); });
    pub.top.forEach((n) => { const x = take(n); if (x) top.push(x); });
    pub.bot.forEach((n) => { const x = take(n); if (x) bot.push(x); });
  }
  const held = rd ? Math.min(nh - hand.length, Math.max(0, (rd.held || 0) - (pub ? rd.hk || 0 : 0))) : 0;
  for (let i = 0; i < held && rest.length; i++) {
    const w = rest.map((c) => readWeight(rd, c.c));
    let t = rng() * w.reduce((a, b) => a + b, 0);
    let j = 0;
    while (j < w.length - 1 && (t -= w[j]) > 0) j++;
    hand.push(rest.splice(j, 1)[0]);
  }
  while (hand.length < nh && rest.length) hand.push(rest.shift());
  const shield = rest.splice(0, ns);
  if (!pub) return { hand, shield, deck: rest };
  bot.forEach((x) => rest.splice(Math.floor(rng() * (rest.length + 1)), 0, x)); // 何枚目かまでは決めない
  return { hand, shield, deck: [...top, ...rest] };
}
// 盤面（練習の対戦の G）から、相手 o の手読みの材料を作る。held：こちらのターンのはじめの相手の手札の枚数（null なら読まない）
export function readOf(G, o, held) {
  const b = G.P[o];
  if (held == null || !b.turn) return null;
  const free = b.mana.filter((m) => !m.tap);
  return { held: Math.min(held, b.hand.length), free: free.length, civ: [...new Set(free.flatMap((m) => m.c.civ || []))], cre: b.board.some((x) => x.c.creature), known: [] };
}
// 盤面の写し。me（判断する側）から見えないものは混ぜなおす：自分の山札＋シールド、相手の手札＋山札＋シールド
// opool(b, rng)：相手の見えないカードのかわり（本物の対戦では読んだデッキから）。なければ相手の本当の残り（練習の対戦）
export function cloneFor(G, me, rng, opt = {}) {
  const P = G.P.map((x) => ({ deck: x.deck.map(cp), hand: x.hand.map(cp), shield: x.shield.map(cp), mana: x.mana.map(cp), board: x.board.map(cp), grave: x.grave.map(cp), turn: x.turn, ...(x.lureT != null ? { lureT: x.lureT } : {}), ...(x.owe ? { owe: x.owe } : {}) }));
  const H0 = { entered: G.entered || 0, free: G.free || 0 };
  if (!opt.peek) {
    const a = P[me];
    const pool = shuffle([...a.deck, ...a.shield], rng);
    a.shield = pool.splice(0, a.shield.length);
    a.deck = pool;
    const b = P[1 - me];
    // peekHand（測定用）：相手の手札だけ本当のまま（手読みが完ぺきなときの上限）
    if (opt.peekHand) {
      const ph = shuffle([...b.deck, ...b.shield], rng);
      b.shield = ph.splice(0, b.shield.length);
      b.deck = ph;
      return { P, rng, sc: G.sc, opt: G.opt, agents: null, first: G.first, T: G.T, maxTurn: G.maxTurn, winner: null, ...H0 };
    }
    const op = opt.opool ? opt.opool(b, rng) : [...b.hand, ...b.deck, ...b.shield];
    const nd = b.deck.length;
    const d = dealHidden(op, b.hand.length, b.shield.length, opt.read || null, rng, opt.pub || null);
    b.hand = d.hand;
    b.shield = d.shield;
    b.deck = d.deck.slice(0, nd);
  }
  return { P, rng, sc: G.sc, opt: G.opt, agents: null, first: G.first, T: G.T, maxTurn: G.maxTurn, winner: null, ...H0 };
}
const byId = (list, x) => list.find((y) => y.id === x.id);

// 候補を比べる。cands：[(H) => 続けるところ]（写しの盤面 H に候補の手を入れ、今のターンをどこから続けるか 2 使う・3 攻撃 を返す）
// mid：今のターンの手番の側の途中の状態 { charged, used }。返り値 { best, rate: [勝率…], n: 回数 }
// look.traps（true/false）：試し打ちの中で、手札から相手のターンに使われるカード（ニンジャ・ストライク・逆転撃など。cpuSim.js）を動かすか（なければ盤面のまま）
// look.halving：打ってみる回数の配り方を「半分ずつ残す」（Sequential Halving、Karnin ほか 2013）にする。同じ回数で、よさそうな候補に多く打つ
export function evalCands(G, me, cands, look = {}, mid = {}) {
  const k = cands.length;
  if (k < 2) return { best: 0, rate: [], n: 0 };
  const N = (look.n || LOOK_N) * (look.nMul || 1);
  const ms = (look.ms || 0) * (look.nMul || 1);
  const t0 = now();
  const sum = new Array(k).fill(0);
  const cnt = new Array(k).fill(0);
  const psum = new Array(k).fill(0); // 狙い（cpuAim.js）の計画の進み具合
  const aim = look.aim && look.aim.k ? look.aim : null;
  const base = { oshield: G.P[1 - me].shield.length };
  const R0 = Math.random;
  let seed = (look.seed || 1) >>> 0;
  let n = 0;
  const agentOpt = (i) => (i === me ? look.meOpt || {} : look.oppOpt || {});
  // 候補 j を、混ぜ方 s0 で1回打ってみる
  const one = (j, s0) => {
    const rng = mulberry(s0);
    Math.random = rng;
    const H = cloneFor(G, me, rng, look);
    if (look.pub) H.opt = { ...(H.opt || {}), pub: 1 };
    if (look.tm) H.opt = { ...(H.opt || {}), tm: 1, ...(look.fd ? { fd: 1 } : {}) };
    if ("traps" in look) H.opt = { ...(H.opt || {}), traps: !!look.traps };
    // 相手の動きの予測（look.oppModel があれば相手はその重み。oppOpt.prof で相手のくせ）
    H.agents = [0, 1].map((i) => makeAgent(i !== me && "oppModel" in look ? look.oppModel : look.model || null, agentOpt(i)));
    const cur = (H.first + H.T) % 2;
    const ap = H.agents[cur];
    ap.charged = true;
    ap.used = cur === me ? (mid.used || []).slice() : [];
    const from = cands[j](H);
    let cut = false;
    if (H.winner == null) {
      playTurn(H, from || 2);
      if (aim) psum[j] += H.winner === me ? 1 : aimProgress(H, me, aim, base);
      H.T++;
      if (H.winner == null) {
        if (look.value) {
          // 形勢の判断（cpuValue.js）：最後まで打たず、depth ターン先で止めて点をつける
          for (let d = 0; d < (look.depth != null ? look.depth : 1) && H.winner == null && H.T < H.maxTurn * 2; d++) {
            playTurn(H, 0);
            if (H.winner == null) H.T++;
          }
          cut = H.winner == null;
        } else runGame(H, 0);
      }
    } else if (aim) psum[j] += H.winner === me ? 1 : 0;
    sum[j] += H.winner === me ? 1 : H.winner == null ? (cut ? winOf(look.value, H, me) : 0.5) : 0;
    cnt[j]++;
  };
  const next = () => (seed = (seed * 1664525 + 1013904223) >>> 0);
  try {
    if (look.halving && k > 2) {
      // 半分ずつ残す：回数の合計は N×k のまま。各回は残った候補を同じ混ぜ方で比べる（運の差を消す）
      let alive = cands.map((_, j) => j);
      const rounds = Math.ceil(Math.log2(k));
      const B = N * k;
      for (let r = 0; r < rounds && alive.length > 1; r++) {
        const m = Math.max(1, Math.floor(B / (alive.length * rounds)));
        for (let i = 0; i < m; i++) {
          if (ms && n >= 2 && now() - t0 > ms) break;
          const s0 = next();
          alive.forEach((j) => one(j, s0));
          n++;
        }
        const mean = (j) => (sum[j] + (aim ? (look.lam != null ? look.lam : AIM_LAM) * psum[j] : 0) + (j === 0 ? 0.5 : 0)) / Math.max(1, cnt[j]);
        alive = alive.slice().sort((x, y) => mean(y) - mean(x)).slice(0, Math.ceil(alive.length / 2));
      }
      const win = alive[0];
      const rate = sum.map((x, j) => x / Math.max(1, cnt[j]));
      const prog = psum.map((x, j) => x / Math.max(1, cnt[j]));
      return { best: win, rate, n, ...(aim ? { prog } : {}) };
    }
    const NX = look.adapt ? Math.round(N * 1.5) : N;
    for (; n < NX; n++) {
      if (ms && n >= 2 && now() - t0 > ms) break;
      // 考える時間の配分（look.adapt）：はっきり差がついたら早めにやめ、僅差の時だけ多めに読む
      if (look.adapt && n >= 6) {
        const r = sum.map((x) => x / n).sort((a, b) => b - a);
        if (r[0] - r[1] > 0.3 || (n >= N && r[0] - r[1] > 0.08)) break;
      }
      const s0 = next();
      for (let j = 0; j < k; j++) one(j, s0);
    }
  } finally {
    Math.random = R0;
  }
  const rate = sum.map((x) => x / Math.max(1, n));
  const prog = psum.map((x) => x / Math.max(1, n));
  // 勝率に、狙いの計画の進み具合を少し足す（同じくらいの手なら狙いに合う手）。ふつうの手（0番）を少しだけひいきする（同じくらいなら変えない）
  const lam = look.lam != null ? look.lam : AIM_LAM;
  const adj = sum.map((x, j) => x + (aim ? lam * psum[j] : 0));
  adj[0] += 0.5;
  let best = 0;
  adj.forEach((x, i) => x > adj[best] && (best = i));
  return { best, rate, n, ...(aim ? { prog } : {}) };
}

// ---- 候補の手（練習の対戦・本物の対戦で共通） ----
const chargeC = (p, card) => (H) => {
  const m = H.P[p];
  const x = byId(m.hand, card);
  m.hand.splice(m.hand.indexOf(x), 1);
  m.mana.push({ ...x, tap: (x.c.civ || []).length > 1 });
  return 2;
};
const useC = (p, card) => (H) => {
  if (!card) return 3; // 使わない：攻撃から
  const m = H.P[p];
  const x = byId(m.hand, card);
  if (H.opt && H.opt.tm) return useNow(H, p, x), 2;
  pay(H, p, x);
  m.hand.splice(m.hand.indexOf(x), 1);
  enter(H, p, x, true);
  return 2;
};
// 出す番（flag:timing。12-28）：カード t を「次の番に出す（next）」「しばらく出さない（null）」と決めて、この番はほかの手 f で進める
const laterC = (p, t, next, f) => (H) => {
  H.agents[p].tm = { n: t.c.n, next };
  return f(H);
};
// いつ出すかを比べるカードか：相手の動きを止めるメタ・除去・ハンデス・守り（ブロッカー、相手の番に使うカード）
export const timely = (c) => (c.tm && c.tm.gate && c.tm.gate.some((g) => !g.f) ? 4 : c.tm && c.tm.on.removal ? 3 : c.tm && c.tm.on.handes ? 2 : c.blocker || c.trap ? 1 : 0);
const atkC = (p, a, d) => (H) => {
  const m = H.P[p];
  const ah = byId(m.board, a);
  if (!d) {
    ah.skip = m.turn;
    return 3;
  }
  const dd = d.t === "pl" ? d : { t: "cr", x: byId(H.P[1 - p].board, d.x) };
  resolveAttack(H, p, ah, dd, undefined, readyOf(H, p).filter((x) => x !== ah).length);
  return 3;
};
// 効果の中の選択（cpuChoice.js。kind "fx"）：o＝{ n: カードの名前（なければ選ばない）, from, to, tap, go: そのあと今のターンをどこから続けるか }。from "top"＝山札の上から（まだ見ていない1枚）
const fxC = (p, o) => (H) => {
  const m = H.P[p];
  if (o.n || o.from === "top") {
    let x = null;
    if (o.from === "top") x = m.deck.shift();
    else {
      const z = { hand: m.hand, mana: m.mana, grave: m.grave }[o.from], i = z ? z.findIndex((y) => y.c.n === o.n) : -1;
      x = i >= 0 ? z.splice(i, 1)[0] : { id: `fx${o.n}`, c: H.sc(o.n) };
    }
    if (x && x.c) {
      if (o.to === "hand") m.hand.push(x);
      else if (o.to === "mana") m.mana.push({ ...x, tap: !!o.tap || (x.c.civ || []).length > 1 });
      else if (o.to === "battle" || o.to === "cast") enter(H, p, x, true);
      else m.grave.push(x);
    }
  }
  return o.go || 2;
};
// 使えるか（マナの数・文明・進化元）
export const canUse = (P, card) => {
  const free = P.mana.filter((m) => !m.tap);
  const c = card.c;
  return c.cost > 0 && c.cost < 99 && free.length >= c.cost && (c.civ || []).every((v) => free.some((m) => (m.c.civ || []).includes(v))) && !(c.evo && !P.board.some((y) => y.c.creature));
};
const uniq = (list) => {
  const s = new Set();
  return list.filter((x) => !x || (!s.has(x.c.n) && s.add(x.c.n)));
};

// ---- 練習の対戦の中の先読み（勝率を測る用） ----
// look：{ n, k, ms, kinds: { charge, use, atk }, peek, opool, seed }
export function makeLookAgent(model = null, opt = {}, look = {}) {
  const A = makeAgent(model, look.rec ? { ...opt, ids: 1 } : opt);
  // look.rec（配列）：先読みの判断を学び直し用に残す { k, f:[特徴…], s:[ふつうの点…], r:[試し打ちの勝率…] }（tools/cpu-rl/distill.mjs）
  const note = (kind, opts, r, recN) => {
    if (!look.rec || !model || r.n < 2) return;
    const rec = A.recs.slice(recN).reverse().find((x) => x.k === kind && Array.isArray(x.ids));
    if (!rec) return;
    const f = [];
    const s = [];
    const rr = [];
    opts.forEach((c, j) => {
      const i = c ? rec.ids.indexOf(c.id) : -1;
      if (i < 0) return;
      f.push(rec.f[i]);
      s.push(rec.s[i] - rlScore(model, kind, rec.f[i]));
      rr.push(r.rate[j]);
    });
    if (f.length >= 2 && Math.max(...rr) - Math.min(...rr) > 0) look.rec.push({ k: kind, f, s, r: rr });
  };
  const K = look.k || LOOK_K;
  const kinds = look.kinds || { charge: 1, use: 1, atk: 1 };
  const base = { charge: A.charge, use: A.use, attack: A.attack, block: A.block };
  // 次のターンのとどめ警戒（look.danger）：相手が次のターンにとどめまで行けそうな時は、マナ・使う判断を多めに読む
  const withDanger = (G, p, f) => {
    if (!look.danger) return f();
    let d = false;
    try {
      d = !!A.ctxOf(G, p).olethal;
    } catch {
      d = false;
    }
    if (d) look.nMul = 2;
    try {
      return f();
    } finally {
      if (d) look.nMul = 1;
    }
  };
  A.stats = { dec: 0, roll: 0, changed: 0 };
  let seed = (look.seed || 1) >>> 0;
  // 狙い（練習の対戦）：デッキの理解（deckCtx）のタイプ・切り札と、盤面から
  const simAim = (G, p) => {
    if (!look.aim) return null;
    const me = G.P[p];
    const op = G.P[1 - p];
    const dc = opt.deckCtx || {};
    const fin = Object.keys(dc.roles || {}).filter((n) => dc.roles[n] === "fin");
    const finCost = fin.length ? Math.min(...fin.map((n) => (G.sc(n) || {}).cost || 99)) : 0;
    const crs = (b) => b.filter((x) => x.c.creature);
    return pickAim({ type: dc.type, turn: me.turn, shield: me.shield.length, oshield: op.shield.length, board: crs(me.board).length, oboard: crs(op.board).length, myPow: crs(me.board).reduce((a, x) => a + x.c.power, 0), oPow: crs(op.board).reduce((a, x) => a + x.c.power, 0), mana: me.mana.length, hand: me.hand.length, oblk: op.board.filter((x) => x.c.blocker && !x.tap).length, fin, finCost: finCost < 99 ? finCost : 0, intent: dc.intent || null });
  };
  let curG = null;
  let curP = 0;
  // 手読み（look.read）：こちらのターンのはじめの相手の手札の枚数を覚える（そのあとブレイクで増えた分は読まない）
  let held = null;
  const begin0 = A.begin;
  A.begin = (G, p) => {
    begin0(G, p);
    held = G.P[1 - p].turn ? G.P[1 - p].hand.length : null;
  };
  const readNow = () => (look.read && curG ? readOf(curG, 1 - curP, held) : null);
  // 教え（opt.les・opt.pol）があるとき：本物の対戦（SoloPlay の lookPick）と同じく、寄せる点を勝率に足して選ぶ。
  // look.gate：前の動き（教えが関係する判断では先読みを使わない）を測る用
  const taught = !!(opt.les || (opt.pol && opt.pol.length));
  const L = (me) => {
    const rd = readNow();
    return { ...look, aim: curG ? simAim(curG, curP) : null, read: rd ? { ...rd, eps: look.read.eps } : null, model, meOpt: taught ? { ...opt, les: null, pol: null } : opt, oppOpt: look.oppOpt || {}, seed: (seed = (seed * 69069 + 1) >>> 0) };
  };
  const gated = (kind, G, p) => {
    if (!taught || !look.gate) return false;
    const c = A.ctxOf(G, p);
    return rlGate(kind, kind === "atk" ? [] : G.P[p].hand.map((h) => A.infoOf(G, p, h)), null, c);
  };
  const pris = (kind, G, p, opts, a) => {
    if (!taught || look.gate) return null;
    const c = A.ctxOf(G, p);
    return opts.map((x) => teachPrior(kind, kind === "atk" ? { to: !x ? "" : x.t, p: a.c.power, n: a.c.n, cost: a.c.cost, tags: a.c.tags } : x ? A.infoOf(G, p, x) : null, null, c));
  };
  const run = (G, p, cands, mid, after, pri = null) => {
    curG = G;
    curP = p;
    const r = evalCands(G, p, cands, L(p), mid);
    if (pri) {
      const w = weighTaught(r, pri, undefined, look.aim ? AIM_LAM : 0);
      if (w.over) A.stats.over = (A.stats.over || 0) + 1;
      if (w.used) A.stats.used = (A.stats.used || 0) + 1;
      r.best = w.best;
    }
    if (cands.length > 1) {
      A.stats.dec++;
      A.stats.roll += r.n * cands.length;
      if (r.best) A.stats.changed++;
    }
    if (after) after(r);
    return r.best;
  };
  A.charge = (G, p) => withDanger(G, p, () => charge1(G, p));
  A.use = (G, p) => withDanger(G, p, () => use1(G, p));
  const charge1 = (G, p) => {
    const n0 = A.recs.length;
    const def = base.charge(G, p);
    if (!kinds.charge || !def || gated("charge", G, p)) return def;
    const opts = uniq([def, ...G.P[p].hand]).slice(0, K);
    return opts[run(G, p, opts.map((c) => chargeC(p, c)), { used: [] }, (r) => note("charge", opts, r, n0), pris("charge", G, p, opts))];
  };
  const use1 = (G, p) => {
    const n0 = A.recs.length;
    const def = base.use(G, p);
    if (!kinds.use || gated("use", G, p)) return def;
    const me = G.P[p];
    const used = def ? A.used.slice(0, -1) : A.used.slice();
    const opts = uniq([def, ...me.hand.filter((h) => canUse(me, h)), ...(def ? [null] : [])]).slice(0, K + 1);
    if (opts.length < 2) return def;
    const pick = opts[run(G, p, opts.map((c) => useC(p, c)), { used }, (r) => note("use", opts, r, n0), pris("use", G, p, opts))];
    A.used = used;
    if (pick) A.used.push(pick.c.n);
    return pick;
  };
  // ブロックの先読み（kinds.blk）：プレイヤーへの攻撃を、どのブロッカーで止めるか・止めないかを打ってみて決める
  A.block = (G, p, a, bl, target, more) => {
    const def = base.block(G, p, a, bl, target, more);
    if (!kinds.blk || target !== "player") return def;
    const opts = uniq([def, ...bl.slice().sort((x, y) => y.c.power - x.c.power), null]).slice(0, K + 1);
    if (opts.length < 2) return def;
    const ap = 1 - p;
    return opts[run(G, p, opts.map((b) => (H) => {
      const ah = byId(H.P[ap].board, a);
      if (!ah) return 3;
      finishAttack(H, ap, ah, { t: "pl" }, b ? byId(H.P[p].board, b) : null);
      return 3;
    }), { used: [] })];
  };
  A.attack = (G, p, a) => {
    const def = base.attack(G, p, a);
    if (!kinds.atk || gated("atk", G, p)) return def;
    const o = G.P[1 - p];
    // とどめ（シールド0でブロッカーがいない）はそのまま
    if (def && def.t === "pl" && !o.shield.length && !o.board.some((x) => x.c.blocker && !x.tap)) return def;
    // とどめの読み切り（look.lethalRead）：打点が足りそうな時は、S・トリガーやブロッカーも含めて多めに読む
    const me0 = G.P[p];
    const brk = me0.board.filter((x) => x.c.creature && !x.tap && (!x.sick || x.c.speed)).reduce((s, x) => s + Math.max(1, Math.min(4, x.c.brk || 1)), 0);
    const near = look.lethalRead && brk >= o.shield.length + 1 - 1;
    const key = (d) => (!d ? "-" : d.t === "pl" ? "pl" : "cr" + d.x.id);
    const opts = [def];
    const add = (d) => !opts.some((x) => key(x) === key(d)) && opts.push(d);
    if (!a.c.noPl) add({ t: "pl" });
    o.board.filter((x) => x.c.creature && x.tap && x.c.power < a.c.power).slice(0, 2).forEach((x) => add({ t: "cr", x }));
    add(null);
    if (near) look.nMul = 2;
    try {
      return opts[run(G, p, opts.map((d) => atkC(p, a, d)), { used: A.used }, null, pris("atk", G, p, opts, a))];
    } finally {
      look.nMul = 1;
    }
  };
  return A;
}

// ---- 本物の対戦の盤面から（SoloPlay.jsx の cpuTick が作る view。Web Worker で動かす） ----
// view：{
//   me:  { hand:[名前], mana:[{n,tap}], board:[{n,tap,sick,p,b}], shield:[名前], deck:[名前], grave:[名前], turn },
//   opp: { hand: 枚数, mana:[{n,tap}], board:[{n,tap,p,b}], shield: 枚数, deck: 枚数, grave:[名前], turn, pool:[名前]（読んだデッキのカード） },
//   used:[このターンに使ったカード名], cur: "me"|"opp"（今のターンの側）
// }
// cards：{ 名前: cards.json の形のカード }。opts：kind ごとの候補（下の lookDecide）
export function simFromView(view, cards) {
  const cache = new Map();
  const sc0 = (n) => {
    if (!cache.has(n)) cache.set(n, simCard(cards[n] || { n, k: "99", c: [], t: "", a: [], p: "" }));
    return cache.get(n);
  };
  let uid = 0;
  const card = (n, o = {}) => {
    let c = sc0(n);
    if (o.p != null && c.creature && +o.p !== c.power) c = { ...c, power: +o.p || 0 };
    if (o.b != null && c.creature && +o.b > 0 && +o.b !== c.brk) c = { ...c, brk: Math.min(99, +o.b) };
    return { id: ++uid, c };
  };
  const side = (s, mine) => ({
    hand: mine ? (s.hand || []).map((n) => card(n)) : [],
    mana: (s.mana || []).map((m) => ({ ...card(m.n), tap: !!m.tap })),
    board: (s.board || []).map((x) => ({ ...card(x.n, x), tap: !!x.tap, sick: !!x.sick })),
    shield: mine ? (s.shield || []).map((n) => card(n)) : [],
    deck: mine ? (s.deck || []).map((n) => card(n)) : [],
    grave: (s.grave || []).map((n) => card(n)),
    turn: s.turn || 1,
  });
  const me = side(view.me, true);
  const op = side(view.opp, false);
  // 相手の手札・シールド・山札は、枚数だけ読んだデッキのカード（混ぜなおす時に入れかわる）
  const pub = view.opp.pub || null;
  const pool = (view.opp.pool || []).length ? view.opp.pool : (view.me.deck || []).concat(view.me.hand || []);
  const pick = (i) => card(pool[i % pool.length]);
  let k = 0;
  op.hand = Array.from({ length: view.opp.hand || 0 }, () => pick(k++));
  op.shield = Array.from({ length: view.opp.shield || 0 }, () => pick(k++));
  op.deck = Array.from({ length: Math.min(40, view.opp.deck || 0) }, () => pick(k++));
  const curI = view.cur === "opp" ? 1 : 0;
  const G = { P: [me, op], rng: Math.random, sc: sc0, opt: {}, agents: null, first: (curI + 1) % 2, T: 1, maxTurn: 16, winner: null };
  // 混ぜなおすときの相手のカード：読んだデッキの「まだ見えていないカード」から重ならないように（枚数読み）。足りない分だけランダムに足す
  const need = (b) => b.hand.length + b.shield.length + b.deck.length;
  const opool = (b, rng) => {
    const out = pool.map((n) => card(n));
    // 見えている手札・山札のカードが、読んだデッキに足りなければ足す
    if (pub) {
      const have = {};
      out.forEach((x) => (have[x.c.n] = (have[x.c.n] || 0) + 1));
      [...pub.sure, ...pub.may.map((x) => x[0]), ...pub.top, ...pub.bot].forEach((n) => (have[n] > 0 ? have[n]-- : out.push(card(n))));
    }
    while (out.length < need(b)) out.push(card(pool[Math.floor(rng() * pool.length)]));
    return out;
  };
  // 手読みの材料（SoloPlay.jsx の lookView が view.opp.read に入れる）
  // view.opp.read：{ held: こちらのターンのはじめの相手の手札の枚数, known: [手札に加える時に見せたカード], dup: [前のターンにマナに置いたカード] }。あいていたマナ・文明は盤面から
  const r0 = view.opp.read;
  const rd = r0 && r0.held > 0 ? readOf(G, 1, r0.held) : null;
  const read = rd ? { ...rd, known: (r0.known || []).filter((n) => pool.includes(n)), dup: (r0.dup || []).filter((n) => pool.includes(n)), eps: READ_EPS_REAL, ...(pub ? { hk: r0.hk || 0 } : {}) } : null;
  return { G, opool, read, pub };
}
// 本物の対戦の判断。kind：charge（opts＝手札の番号の並び。0番がふつうの手）／use（手札の番号、-1＝使わない）／
// atk（a＝攻撃するクリーチャーのバトルゾーンの番号、opts＝"pl"・相手のクリーチャーの番号・-1＝攻撃しない）
// 返り値 { best（opts の番号）, rate: [勝率…], n }
export function lookDecide(q) {
  const { G, opool, read, pub } = simFromView(q.view, q.cards || {});
  const me = 0;
  const look = { model: q.model || null, n: q.n || LOOK_N, ms: q.ms || LOOK_MS, seed: q.seed || 1, opool, read, meOpt: q.meOpt || {}, oppOpt: {}, aim: q.aim || null, ...(pub ? { pub } : {}), ...(q.value ? { value: q.value, depth: q.depth || 1 } : {}) };
  // 「改善の提案」で入れた強化（cpuFlags.js。持ち主だけ）
  const F = q.flags || {};
  if (F.traps) look.traps = true;
  if (F.halving) look.halving = true;
  const P = G.P[me];
  if ((F.danger && (q.kind === "charge" || q.kind === "use")) || (F.lethal && q.kind === "atk")) {
    let more = false;
    try {
      const ag = makeAgent(null, {});
      const c = ag.ctxOf(G, me);
      more = q.kind === "atk" ? P.board.filter((x) => x.c.creature && !x.tap && (!x.sick || x.c.speed)).reduce((s, x) => s + Math.max(1, Math.min(4, x.c.brk || 1)), 0) >= G.P[1].shield.length : !!c.olethal;
    } catch {
      more = false;
    }
    if (more) look.nMul = 2;
  }
  if (F.timing && F.field) look.fd = 1; // 場に残るメタ・革命チェンジを止めるカードも数える
  if (F.timing) look.tm = 1; // 出し方・止め方も入れて試し打ちする（cpuTiming.js）
  let cands = [];
  const vars = [];
  if (q.kind === "charge") cands = q.opts.map((i) => chargeC(me, P.hand[i]));
  else if (q.kind === "use") {
    cands = q.opts.map((i) => useC(me, i < 0 ? null : P.hand[i]));
    if (look.tm) {
      // 「いま出す（＝そのカードを使う候補）／次の番に出す／しばらく出さない」を、ほかの候補といっしょに毎回比べる。
      // ほかの手は、ふつうの手（そのカードなら、その次の候補）。止めるメタ以外は、相手の手札が見えている時だけ
      q.opts.map((i, j) => ({ i, j, c: i >= 0 && P.hand[i] ? P.hand[i].c : null })).filter((x) => x.c && (timely(x.c) === 4 || (pub && timely(x.c)))).sort((a, b) => timely(b.c) - timely(a.c)).slice(0, 2).forEach((x) => {
        const o = q.opts.findIndex((i) => i !== x.i && !(i >= 0 && P.hand[i] && P.hand[i].c.n === x.c.n));
        if (o < 0) return;
        const f = cands[o];
        vars.push({ of: o, n: x.c.n, w: "next", at: x.j }, { of: o, n: x.c.n, w: "no", at: x.j });
        cands.push(laterC(me, P.hand[x.i], P.turn + 1, f), laterC(me, P.hand[x.i], null, f));
      });
    }
  }
  else if (q.kind === "atk") {
    const a = P.board[q.a];
    if (!a) return { best: 0, rate: [], n: 0 };
    cands = q.opts.map((o) => atkC(me, a, o === "pl" ? { t: "pl" } : o < 0 ? null : { t: "cr", x: G.P[1].board[o] }));
  }
  else if (q.kind === "fx") cands = q.opts.map((o) => fxC(me, o));
  if (vars.length) look.ms *= 1.6; // 候補が増えた分
  const r = evalCands(G, me, cands, look, { used: q.view.used || [] });
  if (vars.length && r.n) {
    // 「次の番に出す」「出さない」がいちばんよければ、この番はそのほかの手。勝率は、その手の中でいちばんよい読みの分
    const k = q.opts.length, all = r.rate, b = r.best >= k ? vars[r.best - k] : null;
    r.rate = all.slice(0, k);
    vars.forEach((v, i) => (r.rate[v.of] = Math.max(r.rate[v.of], all[k + i])));
    if (r.prog) r.prog = r.prog.slice(0, k);
    if (b) r.best = b.of;
    // 記録用：見えている枚数・不明の枚数と、出す番ごとの勝率
    r.time = { known: pub ? pub.sure.length : 0, hand: G.P[1].hand.length, l: vars.filter((v) => v.w === "next").map((v) => ({ n: v.n, now: all[v.at], next: all[k + vars.indexOf(v)], no: all[k + vars.indexOf(v) + 1] })), ...(b ? { hold: b.n, w: b.w } : {}) };
  }
  // 手読みのまとめ（判断の記録・ログ用）：前のターンからある手札の枚数・あいていたマナ・「手札にはなさそう」なカード・見せたカード
  if (read) {
    const pool = [...new Set(q.view.opp.pool || [])];
    const unlikely = pool.filter((n) => readWeight({ ...read, known: [], dup: [] }, G.sc(n)) < 1);
    r.read = { held: read.held, free: read.free, civ: read.civ, unlikely: unlikely.slice(0, 8), un: unlikely.length, known: read.known, dup: read.dup };
  }
  return r;
}
