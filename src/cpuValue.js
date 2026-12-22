// 自己対戦で鍛える形勢の判断（担当 cpurl。2026-12-22〜。自分だけの機能）：AlphaZero のやり方を小さくしたもの。
// ①盤面（cpuSim.js の簡単な対戦の局面）から「この人がどれくらい有利か」（-1〜1）を答える小さなニューラルネット（特徴 VF → 隠れ層 VH → 1）
// ②CPU同士の自己対戦（selfPlaySamples）で、各ターンの終わりの局面に最後の勝ち負けを答えとしてつけ、学ぶ（trainValue）
// ③先読み（cpuLook.js の evalCands）は、試し打ちを最後まで打たず、数ターン先で止めてこの判断で点をつける（同じ時間で多く読める）。見えないカードは混ぜなおす
// ④強くなった先読みでまた自己対戦して鍛え直す（tools/cpu-rl/value-train.mjs・画面の学習）。今のCPUに同じ配りで勝った時だけ使う
export const VF = 24;
export const VH = 32;
export const VALUE_KEY = "dmlog_cpu_value"; // 端末で鍛えた重み

const crs = (b) => b.filter((x) => x.c && x.c.creature);
const brk = (x) => Math.max(1, Math.min(4, x.c.brk || 1));
// 局面の特徴（me から見て）。数は大体 0〜1 にそろえる
export function valueFeat(G, me) {
  const A = G.P[me];
  const B = G.P[1 - me];
  const ca = crs(A.board);
  const cb = crs(B.board);
  const pw = (l) => l.reduce((s, x) => s + (x.c.power || 0), 0);
  const mx = (l) => l.reduce((m, x) => Math.max(m, x.c.power || 0), 0);
  const br = (l) => l.filter((x) => !x.sick || x.c.speed).reduce((s, x) => s + brk(x), 0);
  const blk = (l) => l.filter((x) => x.c.blocker && !x.tap).length;
  const toMove = (G.first + G.T) % 2 === me ? 1 : 0;
  const reachA = br(ca) - blk(cb) - (B.shield.length + 1);
  const reachB = br(cb) - blk(ca) - (A.shield.length + 1);
  return [
    A.shield.length / 5,
    B.shield.length / 5,
    (A.shield.length - B.shield.length) / 5,
    ca.length / 5,
    cb.length / 5,
    pw(ca) / 20000,
    pw(cb) / 20000,
    mx(ca) / 15000,
    mx(cb) / 15000,
    br(ca) / 6,
    br(cb) / 6,
    blk(ca) / 3,
    blk(cb) / 3,
    A.mana.length / 10,
    B.mana.length / 10,
    A.hand.length / 8,
    B.hand.length / 8,
    A.deck.length / 30,
    B.deck.length / 30,
    Math.min(1, Math.max(A.turn, B.turn) / 12),
    toMove,
    Math.max(-1, Math.min(1, reachA / 4)),
    Math.max(-1, Math.min(1, reachB / 4)),
    A.grave.length / 15,
  ];
}
// 重み：{ v: 1, w1: [VH][VF], b1: [VH], w2: [VH], b2, n（学んだ局面の数） }
// h：隠れ層の大きさ（局面が増えたら大きいネットへ：VH の2倍など。重みの w1 の行の数で分かる）
export function newValue(seed = 1, h = VH) {
  let s = seed >>> 0 || 1;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5) * 0.4;
  return { v: 1, w1: Array.from({ length: h }, () => Array.from({ length: VF }, r)), b1: new Array(h).fill(0), w2: Array.from({ length: h }, r), b2: 0, n: 0 };
}
export function cleanValue(m) {
  const H = m && Array.isArray(m.w1) ? m.w1.length : 0;
  if (!H || H > 256 || !m.w1.every((r) => Array.isArray(r) && r.length === VF)) return null;
  const num = (x) => (Number.isFinite(+x) ? +x : 0);
  return { v: 1, w1: m.w1.map((r) => r.map(num)), b1: (m.b1 || []).slice(0, H).map(num).concat(new Array(Math.max(0, H - (m.b1 || []).length)).fill(0)), w2: (m.w2 || []).slice(0, H).map(num).concat(new Array(Math.max(0, H - (m.w2 || []).length)).fill(0)), b2: num(m.b2), n: +m.n || 0 };
}
const fwd = (m, f) => {
  const VH = m.w1.length;
  const h = new Array(VH);
  let o = m.b2;
  for (let i = 0; i < VH; i++) {
    let z = m.b1[i];
    const w = m.w1[i];
    for (let j = 0; j < VF; j++) z += w[j] * f[j];
    h[i] = Math.tanh(z);
    o += m.w2[i] * h[i];
  }
  return { h, y: Math.tanh(o) };
};
// me から見た有利さ（-1〜1）
export const valueOf = (m, G, me) => fwd(m, valueFeat(G, me)).y;
// 勝つ見込み（0〜1）
export const winOf = (m, G, me) => (valueOf(m, G, me) + 1) / 2;

// samples：[{ f, y（-1 負け・0 引き分け・1 勝ち） }]。二乗誤差を小さくする（ミニバッチの確率的勾配降下）。返り値：最後の平均誤差
export function trainValue(m, samples, opt = {}) {
  const lr = opt.lr || 0.02;
  const ep = opt.epochs || 3;
  const bs = opt.batch || 32;
  const rng = opt.rng || Math.random;
  const idx = samples.map((_, i) => i);
  let loss = 0;
  const VH = m.w1.length;
  for (let e = 0; e < ep; e++) {
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    loss = 0;
    for (let b = 0; b < idx.length; b += bs) {
      const gw1 = m.w1.map((r) => new Array(VF).fill(0));
      const gb1 = new Array(VH).fill(0);
      const gw2 = new Array(VH).fill(0);
      let gb2 = 0;
      const end = Math.min(idx.length, b + bs);
      for (let k = b; k < end; k++) {
        const { f, y } = samples[idx[k]];
        const { h, y: p } = fwd(m, f);
        const d = (p - y) * (1 - p * p); // 出力の tanh を通した誤差
        loss += (p - y) * (p - y);
        gb2 += d;
        for (let i = 0; i < VH; i++) {
          gw2[i] += d * h[i];
          const dh = d * m.w2[i] * (1 - h[i] * h[i]);
          gb1[i] += dh;
          const g = gw1[i];
          for (let j = 0; j < VF; j++) g[j] += dh * f[j];
        }
      }
      const s = lr / (end - b);
      m.b2 -= s * gb2;
      for (let i = 0; i < VH; i++) {
        m.w2[i] -= s * gw2[i];
        m.b1[i] -= s * gb1[i];
        const w = m.w1[i];
        const g = gw1[i];
        for (let j = 0; j < VF; j++) w[j] -= s * g[j];
      }
    }
    loss /= Math.max(1, idx.length);
  }
  m.n = (m.n || 0) + samples.length;
  return loss;
}

// 自己対戦：G（cpuSim.js の newGame で作った対戦）を最後まで打ち、各ターンの終わりの局面を両方の目線で記録して、勝ち負けをつける
// sim：{ playTurn }（cpuSim.js。循環 import を避けて渡す）。keep：記録する確率（似た局面ばかりにならないように）
export function selfPlaySamples(G, sim, opt = {}) {
  const keep = opt.keep != null ? opt.keep : 1;
  const rng = opt.rng || Math.random;
  const recs = [];
  for (; G.T < G.maxTurn * 2 && G.winner == null; G.T++) {
    sim.playTurn(G, 0);
    if (G.winner != null) break;
    if (rng() < keep) [0, 1].forEach((p) => recs.push({ p, f: valueFeat({ ...G, T: G.T + 1 }, p) }));
  }
  const w = G.winner;
  return recs.map((r) => ({ f: r.f, y: w == null ? 0 : w === r.p ? 1 : -1 }));
}
// 正解率（勝つ側を当てた割合）・平均誤差
export function valueScore(m, samples) {
  let ok = 0;
  let n = 0;
  let se = 0;
  samples.forEach(({ f, y }) => {
    const p = fwd(m, f).y;
    se += (p - y) * (p - y);
    if (y !== 0) {
      n++;
      if ((p > 0) === (y > 0)) ok++;
    }
  });
  return { acc: n ? ok / n : 0, mse: samples.length ? se / samples.length : 0 };
}
export function loadValue() {
  try {
    return cleanValue(JSON.parse(localStorage.getItem(VALUE_KEY) || "null"));
  } catch {
    return null;
  }
}
export function saveValue(m) {
  try {
    localStorage.setItem(VALUE_KEY, JSON.stringify(m));
  } catch {
    // 入らなくてもよい
  }
}
