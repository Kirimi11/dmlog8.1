// CPUのAIの自己対戦の学習（担当 cpurl）。Node（tools/cpu-rl/train.mjs）と端末の「学習する」の両方で使う。
// やり方：進化戦略（ES。重みを少しずつ ±ゆらして、同じ配り・同じデッキで対戦させ、勝ったほうの向きへ動かす。
// 勾配を計算しない強化学習の一種で、判断が「いちばん点の高いもの」でも学べる）。
// 相手は「ふつうのCPU」（AIなし）と、前に保存した自分（相手の候補を混ぜて、ひとつの相手だけに強くならないように）。
// それに、学習中のモデルの判断の記録から REINFORCE（rlLearnGame）も少し足す。
import { playGame, makeAgent, deckNames } from "./cpuSim.js";
import { cleanModel, emptyModel, KINDS, FEAT_N, rlGrad, rlApply, pushHist } from "./cpuRL.js";
import { understandDeck, deckCtx } from "./cpuDeck.js";

export function prepDecks(decks, lookup) {
  return (decks || [])
    .map((d) => {
      const rows = (d.cards || []).map((r) => (Array.isArray(r) ? { n: r[0], q: r[1], c: lookup(r[0]) } : { n: r.n, q: r.q, c: lookup(r.n) }));
      const names = deckNames(rows.map((r) => [r.n, r.q]), lookup);
      if (names.length < 20) return null;
      let dc = null;
      try {
        dc = deckCtx(understandDeck(rows));
      } catch {
        dc = null;
      }
      return { name: d.name, names, dc };
    })
    .filter(Boolean);
}
export const toVec = (m) => KINDS.flatMap((k) => m.w[k]);
export function fromVec(v, base) {
  const m = cleanModel(base || emptyModel());
  let i = 0;
  KINDS.forEach((k) => (m.w[k] = Array.from({ length: FEAT_N[k] }, () => v[i++])));
  return m;
}
const agentFor = (model, d, explore = 0) => makeAgent(model, { deckCtx: d.dc, roles: (d.dc && d.dc.roles) || {}, explore });
// 1回の対戦：model（AI）と opp（null＝ふつうのCPU）。seed の乱数で、デッキ・先攻後攻・山札が決まる
export function duel(model, opp, dA, dB, rng, opt = {}) {
  const a = agentFor(model, dA, opt.explore || 0);
  const b = agentFor(opp, dB);
  const sw = rng() < 0.5;
  const r = playGame(sw ? [dB.names, dA.names] : [dA.names, dB.names], sw ? [b, a] : [a, b], { rng, lookup: opt.lookup, cardCache: opt.cardCache, maxTurn: opt.maxTurn || 25 });
  const me = sw ? 1 : 0;
  return { R: r.win === -1 ? 0.5 : r.win === me ? 1 : 0, turns: r.turns, recs: a.recs };
}
// 勝率：model と opp を、決まった組み合わせ（seeds）で対戦させる（同じ seed なら同じ配り）
export function winRate(model, opp, decks, seeds, opt = {}) {
  let s = 0;
  seeds.forEach((sd) => {
    const rng = opt.seeded(sd);
    if (opt.setRandom) opt.setRandom(rng);
    const dA = decks[Math.floor(rng() * decks.length)];
    const dB = decks[Math.floor(rng() * decks.length)];
    s += duel(model, opp, dA, dB, rng, opt).R;
  });
  return s / Math.max(1, seeds.length);
}
// 学習の1歩（ES・対称のゆらぎ）：pop 組のゆらぎ、それぞれ games 回ずつ同じ配りで対戦
export function esStep(st, opt) {
  const { decks, seeded, gauss } = opt;
  const v = toVec(st.model);
  const n = v.length;
  const sigma = opt.sigma || 0.25;
  const pop = opt.pop || 8;
  const games = opt.games || 12;
  const grad = new Array(n).fill(0);
  let fsum = 0;
  for (let k = 0; k < pop; k++) {
    const eps = Array.from({ length: n }, () => gauss());
    const plus = fromVec(v.map((x, i) => x + sigma * eps[i]), st.model);
    const minus = fromVec(v.map((x, i) => x - sigma * eps[i]), st.model);
    // 相手：ふつうのCPU（6割）か、前に保存した自分
    const opp = st.pool.length && opt.rnd() < 0.4 ? st.pool[Math.floor(opt.rnd() * st.pool.length)] : null;
    let fp = 0;
    let fm = 0;
    for (let g = 0; g < games; g++) {
      const sd = (st.seed = (st.seed * 1103515245 + 12345) >>> 0);
      const run = (m) => {
        const rng = seeded(sd);
        if (opt.setRandom) opt.setRandom(rng);
        const dA = decks[Math.floor(rng() * decks.length)];
        const dB = decks[Math.floor(rng() * decks.length)];
        return duel(m, opp, dA, dB, rng, opt).R;
      };
      fp += run(plus);
      fm += run(minus);
    }
    const d = (fp - fm) / games;
    fsum += (fp + fm) / (2 * games);
    for (let i = 0; i < n; i++) grad[i] += d * eps[i];
  }
  const lr = opt.lr || 0.6;
  const nv = v.map((x, i) => Math.max(-20, Math.min(20, x + (lr / (pop * sigma)) * grad[i] * sigma)));
  st.model = fromVec(nv, st.model);
  st.model.sim = (st.model.sim || 0) + pop * games * 2;
  st.model.games = (st.model.games || 0) + pop * games * 2;
  st.iter = (st.iter || 0) + 1;
  st.lastFit = fsum / pop;
  return st;
}
export function gaussOf(rnd) {
  return () => {
    let u = 0;
    let v = 0;
    while (!u) u = rnd();
    while (!v) v = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
}

// 学習の1歩（REINFORCE）：batch 回、学習中のモデル（ゆらぎつき）で対戦し、判断の記録と勝ち負けで重みを動かす。
// 基準（baseline）は、同じ配りでふつうのCPUどうしが対戦した結果ではなく、勝ち負けの移動平均（st.base）
export function rfStep(st, opt) {
  const { decks, seeded } = opt;
  const batch = opt.batch || 32;
  const g = {};
  KINDS.forEach((k) => (g[k] = Array(FEAT_N[k]).fill(0)));
  let rs = 0;
  for (let b = 0; b < batch; b++) {
    const sd = (st.seed = (st.seed * 1103515245 + 12345) >>> 0);
    const rng = seeded(sd);
    if (opt.setRandom) opt.setRandom(rng);
    const dA = decks[Math.floor(rng() * decks.length)];
    const dB = decks[Math.floor(rng() * decks.length)];
    const opp = st.pool.length && rng() < 0.3 ? st.pool[Math.floor(rng() * st.pool.length)] : null;
    const r = duel(st.model, opp, dA, dB, rng, { ...opt, explore: opt.explore || 1 });
    const gg = rlGrad(r.recs, r.R, st.base == null ? 0.5 : st.base, st.model);
    KINDS.forEach((k) => gg[k].forEach((x, i) => (g[k][i] += x / batch)));
    rs += r.R;
    st.base = st.base == null ? r.R : st.base * 0.98 + r.R * 0.02;
  }
  const m = rlApply(st.model, g, opt.lr || 0.05, true);
  m.sim = (st.model.sim || 0) + batch;
  m.games = (st.model.games || 0) + batch;
  st.model = m;
  st.iter = (st.iter || 0) + 1;
  st.lastFit = rs / batch;
  return st;
}

// 端末の「学習する」：1回ずつ対戦して（ふつうのCPUが相手）、batch 回ごとに重みを動かす（REINFORCE）。
// step() は1回の対戦だけ（スマホで画面が固まらないように、呼ぶ側が間をあけて少しずつ呼ぶ）。返り値 { model, games, R }
export function makeLearner(model, decks, opt = {}) {
  const st = { model: cleanModel(model), pool: [], seed: (opt.seed || Date.now()) >>> 0, base: 0.5, g: null, n: 0 };
  const batch = opt.batch || 16;
  const zero = () => {
    const g = {};
    KINDS.forEach((k) => (g[k] = Array(FEAT_N[k]).fill(0)));
    return g;
  };
  st.g = zero();
  const rnd = () => (st.seed = (st.seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  return {
    get model() {
      return st.model;
    },
    // ほかで学んだモデル（あなたとの対戦の結果）に入れかえる。ためていた勾配は捨てる
    reset(m) {
      st.model = cleanModel(m);
      st.g = zero();
    },
    step() {
      const dA = decks[Math.floor(rnd() * decks.length)];
      const dB = decks[Math.floor(rnd() * decks.length)];
      const r = duel(st.model, null, dA, dB, rnd, { lookup: opt.lookup, cardCache: opt.cardCache, explore: opt.explore || 1 });
      const gg = rlGrad(r.recs, r.R, st.base, st.model);
      KINDS.forEach((k) => gg[k].forEach((x, i) => (st.g[k][i] += x / batch)));
      st.base = st.base * 0.95 + r.R * 0.05;
      st.n++;
      let m = cleanModel(st.model);
      if (st.n % batch === 0) {
        m = rlApply(m, st.g, opt.lr || 0.1);
        st.g = zero();
      }
      m.games += 1;
      m.sim += 1;
      pushHist(m, { r: r.R, s: 1, at: Date.now() });
      m.at = Date.now();
      st.model = m;
      return { model: m, games: st.n, R: r.R };
    },
  };
}
