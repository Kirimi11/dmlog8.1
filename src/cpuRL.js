// CPUのAI（強化学習）：判断ごとに「候補の特徴（数字の並び）」を作り、小さな線形モデルで点をつける。
// 担当 cpurl。教えたこと（チャットの方針・お手本・デッキごとの教え・メタ判断）が関係する判断では使わない（cpu.js の rlGate）。
// ふつうの考え方（cpu.js の rankCharge・pickUse・attackEdge・blockEdge）の点に、上限つきの点（RL_CAP）を足すだけなので、
// 決まり（とどめ・必ずブロックなど）は変わらない。
// 学習：①ここ（Node）の簡単な対戦（src/cpuSim.js）で自己対戦 → public/cpu-model.json（tools/cpu-rl/train.mjs）
//       ②端末の「学習する」（同じ簡単な対戦を少しずつ）③ 自分との対戦の結果（rlLearnGame：方策勾配 REINFORCE）
import { lsSet } from "./lsSafe.js";

export const RL_KEY = "dmlog_cpu_rl"; // 端末ごとのモデル（書き出しに入れる。まとめ方は学習した対戦が多いほう）
export const RL_OPT = "dmlog_cpu_rl_opt"; // { on, gem, look }（AIを使う・迷ったら Gemini に聞く・先を読む）
export const RL_EV = "dmlog-cpu-rl";
// 足す点の上限（cap×tanh(w・特徴)）：マナ・使うカードは点（だいたい -10〜+15）に ±4、攻撃・ブロックは確率（0〜1）に ±0.4
export const RL_CAP = { charge: 4, use: 4, atk: 0.4, blk: 0.4, aim: 0.4, tgt: 4, ord: 1 };
export const KINDS = ["charge", "use", "atk", "blk", "aim", "tgt", "ord"];
// 候補から1つ選ぶ判断（softmax）。ほかは「する／しない」の確率
export const PICK_KINDS = ["charge", "use", "tgt", "ord"];
// 特徴は後ろに足していく（前の版のモデルの重みがそのまま使えるように）
export const FEAT_N = { charge: 21, use: 21, atk: 18, blk: 13, aim: 12, tgt: 10, ord: 10 };
export const FEAT_LABEL = {
  charge: ["コスト", "今使える", "重なり", "新しい文明", "多色", "クリーチャー", "呪文", "ドロー", "マナ加速", "除去", "ブロッカー", "S・トリガー", "重すぎる", "序盤×コスト", "除去×相手の数", "S・トリガー×自分のシールド", "切り札", "序盤用", "同じ文明の手札", "ターン×今使える", "手札の多さ×コスト"],
  use: ["コスト", "クリーチャー", "呪文", "ドロー", "マナ加速", "除去", "ハンデス", "ブロッカー", "パワー", "ブレイク数", "スピードアタッカー", "除去×相手の数", "クリーチャー×相手のシールド少", "ドロー×手札少", "ブロッカー×自分のシールド少", "マナの使い切り", "切り札", "ターン", "相手のブロッカー×クリーチャー", "除去×相手に大型", "相手より強い"],
  atk: ["かたより", "パワー", "ブロッカー", "相手のシールド", "自分のシールド", "相手の数", "相手のほうが強い", "相手のブロッカー", "ブロッカーより強い", "盤面の差", "ふつうの強さ", "ブレイク数", "ターン", "相手の手札", "自分の手札", "シールドを割り切れる", "攻撃できる数", "相手の次のとどめ"],
  tgt: ["パワー", "コスト", "ブレイク数", "ブロッカー", "タップ", "相手のターン", "自分のシールド", "相手のシールド", "とどめが近い", "進化"],
  ord: ["パワー", "ブレイク数", "ブロッカー", "ブロックされない", "ブロッカーより強い", "相手のブロッカー", "負けるかも", "相手のシールド", "とどめ", "W以上"],
  aim: ["かたより", "相手のパワー", "相手がブロッカー", "相手のコスト", "自分のパワー", "相手のシールド", "自分のシールド", "相手の数", "自分の数", "相手のシールド少", "ターン", "相手の手札"],
  blk: ["かたより", "攻撃側のパワー", "ブロッカーのパワー", "勝てる", "相打ち", "自分のシールド", "プレイヤーへの攻撃", "ブレイク数", "相手の数", "自分の数", "まだ攻撃できる相手", "大型の攻撃", "ターン"],
};

const cl = (x, a = -1, b = 1) => Math.max(a, Math.min(b, Number.isFinite(x) ? x : 0));
const n0 = (x) => (Number.isFinite(+x) ? +x : 0);

// ---- 特徴 ----
// ctx：cpu.js と同じ盤面（turn・mana・hand・shield・oshield・board・oboard・oblk・oblkP・omax・deckN・ohand・free）
// c：候補のカード（cpu.js の info：cost・playable・dup・newCiv・multi・tags・power・brk・speed）
export function featCharge(c, ctx = {}) {
  const tg = c.tags || {};
  const mana = n0(ctx.mana != null ? ctx.mana : ctx.turn);
  const t = cl(n0(ctx.turn) / 10, 0, 1);
  const cost = cl(n0(c.cost) / 10, 0, 1.5);
  return [cost, c.playable ? 1 : 0, c.dup > 0 ? 1 : 0, c.newCiv ? 1 : 0, c.multi ? 1 : 0, tg.creature ? 1 : 0, tg.spell ? 1 : 0, tg.draw ? 1 : 0, tg.boost ? 1 : 0, tg.removal ? 1 : 0, tg.blocker ? 1 : 0, tg.trigger ? 1 : 0, n0(c.cost) > mana + 2 ? 1 : 0, (1 - t) * cost, tg.removal ? cl(n0(ctx.oboard) / 5, 0, 1) : 0, tg.trigger ? 1 - cl(n0(ctx.shield != null ? ctx.shield : 5) / 5, 0, 1) : 0, roleIs(ctx, c, "fin"), roleIs(ctx, c, "early") || roleIs(ctx, c, "draw"), cl(n0(c.sameCiv) / 5, 0, 1), t * (c.playable ? 1 : 0), cl(n0(ctx.hand) / 8, 0, 1.5) * cost];
}
const roleIs = (ctx, c, r) => (ctx && ctx.deck && ctx.deck.roles && ctx.deck.roles[c.n] === r ? 1 : 0);
export function featUse(c, ctx = {}) {
  const tg = c.tags || {};
  const free = Math.max(1, n0(ctx.free) || n0(ctx.mana) || 1);
  return [cl(n0(c.cost) / 10, 0, 1.5), tg.creature ? 1 : 0, tg.spell ? 1 : 0, tg.draw ? 1 : 0, tg.boost ? 1 : 0, tg.removal ? 1 : 0, tg.handes ? 1 : 0, tg.blocker ? 1 : 0, cl(n0(c.power) / 10000, 0, 2), cl(n0(c.brk || (tg.creature ? 1 : 0)) / 3, 0, 1.5), c.speed ? 1 : 0, tg.removal ? cl(n0(ctx.oboard) / 5, 0, 1) : 0, tg.creature && n0(ctx.oshield) <= 2 ? 1 : 0, tg.draw ? 1 - cl(n0(ctx.hand) / 6, 0, 1) : 0, tg.blocker ? 1 - cl(n0(ctx.shield != null ? ctx.shield : 5) / 5, 0, 1) : 0, cl(n0(c.cost) / free, 0, 1), roleIs(ctx, c, "fin"), cl(n0(ctx.turn) / 10, 0, 1.5), tg.creature && n0(ctx.oblk) > 0 ? 1 : 0, tg.removal && ctx.obig ? 1 : 0, tg.creature && n0(c.power) > n0(ctx.omax) ? 1 : 0];
}
export function featAtk(a = {}, ctx = {}, edge = 0) {
  const myP = n0(a.p);
  return [1, cl(myP / 10000, 0, 2), a.blocker ? 1 : 0, cl(n0(ctx.oshield) / 5, 0, 1), cl(n0(ctx.shield != null ? ctx.shield : 5) / 5, 0, 1), cl(n0(ctx.oboard) / 5, 0, 1.5), n0(ctx.omax) >= myP && n0(ctx.oboard) > 0 ? 1 : 0, n0(ctx.oblk) > 0 ? 1 : 0, n0(ctx.oblk) > 0 && myP > n0(ctx.oblkP) ? 1 : 0, cl((n0(ctx.board) - n0(ctx.oboard)) / 5), cl(edge, 0, 1), cl(n0(a.brk || 1) / 3, 0, 1.5), cl(n0(ctx.turn) / 10, 0, 1.5), ctx.ohand != null ? cl(n0(ctx.ohand) / 8, 0, 1) : 0.5, cl(n0(ctx.hand) / 8, 0, 1.5), n0(a.brk || 1) >= n0(ctx.oshield) ? 1 : 0, cl(n0(ctx.ready) / 5, 0, 1.5), ctx.olethal ? 1 : 0];
}
export function featBlk(a = {}, ctx = {}) {
  const ap = n0(a.ap);
  const bp = n0(a.bp);
  return [1, cl(ap / 10000, 0, 2), cl(bp / 10000, 0, 2), bp > ap ? 1 : 0, bp === ap ? 1 : 0, cl(n0(ctx.shield != null ? ctx.shield : 5) / 5, 0, 1), a.target === "player" ? 1 : 0, cl(n0(a.breaks || 1) / 3, 0, 1.5), cl(n0(ctx.oboard) / 5, 0, 1.5), cl(n0(ctx.board) / 5, 0, 1.5), cl(n0(a.more) / 3, 0, 1), ap >= 6000 ? 1 : 0, cl(n0(ctx.turn) / 10, 0, 1.5)];
}
// 効果で相手のクリーチャーを選ぶ（破壊・手札に戻すなど）。o：{ p, cost, b（ブレイク数）, blk, tap, u（進化の下の数） }、x：{ oppTurn, near }
export function featTgt(o = {}, ctx = {}, x = {}) {
  return [cl(n0(o.p) / 10000, 0, 2), cl(n0(o.cost) / 10, 0, 1.5), cl(n0(o.b || 1) / 3, 0, 1.5), o.blk ? 1 : 0, o.tap ? 1 : 0, x.oppTurn ? 1 : 0, cl(n0(ctx.shield != null ? ctx.shield : 5) / 5, 0, 1), cl(n0(ctx.oshield) / 5, 0, 1), x.near ? 1 : 0, cl(n0(o.u) / 3, 0, 1)];
}
// 攻撃するクリーチャーの順番（先に攻撃する1体）。a：{ p, brk, blocker, unbl }
export function featOrd(a = {}, ctx = {}) {
  const p = n0(a.p);
  return [cl(p / 10000, 0, 2), cl(n0(a.brk || 1) / 3, 0, 1.5), a.blocker ? 1 : 0, a.unbl ? 1 : 0, n0(ctx.oblk) > 0 && p > n0(ctx.oblkP) ? 1 : 0, n0(ctx.oblk) > 0 ? 1 : 0, n0(ctx.oblk) > 0 && p <= n0(ctx.oblkP) ? 1 : 0, cl(n0(ctx.oshield) / 5, 0, 1), ctx.lethal ? 1 : 0, n0(a.brk || 1) >= 2 ? 1 : 0];
}

// クリーチャーを攻撃するか（プレイヤーのかわりに）。t：倒せる相手のクリーチャー { p, blk, cost }、a：攻撃するクリーチャー { p }
export function featAim(t = {}, a = {}, ctx = {}) {
  return [1, cl(n0(t.p) / 10000, 0, 2), t.blk ? 1 : 0, cl(n0(t.cost) / 10, 0, 1.5), cl(n0(a.p) / 10000, 0, 2), cl(n0(ctx.oshield) / 5, 0, 1), cl(n0(ctx.shield != null ? ctx.shield : 5) / 5, 0, 1), cl(n0(ctx.oboard) / 5, 0, 1.5), cl(n0(ctx.board) / 5, 0, 1.5), n0(ctx.oshield) <= 2 ? 1 : 0, cl(n0(ctx.turn) / 10, 0, 1.5), ctx.ohand != null ? cl(n0(ctx.ohand) / 8, 0, 1) : 0.5];
}

// ---- モデル ----
export function emptyModel() {
  const w = {};
  KINDS.forEach((k) => (w[k] = Array(FEAT_N[k]).fill(0)));
  return { v: 1, ver: "0", games: 0, sim: 0, real: 0, w, hist: [], at: 0 };
}
export function cleanModel(m) {
  const e = emptyModel();
  if (!m || typeof m !== "object" || !m.w) return e;
  KINDS.forEach((k) => {
    const a = Array.isArray(m.w[k]) ? m.w[k] : [];
    e.w[k] = e.w[k].map((_, i) => cl(n0(a[i]), -20, 20));
  });
  e.ver = String(m.ver || "0");
  e.games = Math.max(0, n0(m.games));
  e.sim = Math.max(0, n0(m.sim));
  e.real = Math.max(0, n0(m.real));
  e.hist = Array.isArray(m.hist) ? trimHist(m.hist.filter((x) => x && (x.r === 1 || x.r === 0 || x.r === 0.5))) : [];
  e.at = n0(m.at);
  if (m.bc) e.bc = Math.max(0, n0(m.bc)); // あなたのプレーをまねして学んだ判断の数（cpuImitate.js）
  if (m.base) e.base = String(m.base);
  if (m.ev) e.ev = m.ev;
  if (n0(m.ep) > 0) e.ep = n0(m.ep); // リセットした・バックアップから戻した時刻（まとめる時は、これが新しいほうが勝つ）
  return e;
}
// 勝ち負けの履歴：自分との対戦（s なし）と練習（s: 1）を、それぞれ最近30回まで
const trimHist = (h) => [...h.filter((x) => !x.s).slice(-30), ...h.filter((x) => x.s).slice(-30)].sort((a, b) => (a.at || 0) - (b.at || 0));
export const pushHist = (m, x) => (m.hist = trimHist([...(m.hist || []), x]));
const dot = (w, f) => f.reduce((s, x, i) => s + x * (w[i] || 0), 0);
// 点：w・特徴 を上限で切る（モデルがなければ 0）
export function rlScore(model, kind, f) {
  if (!model || !model.w || !model.w[kind]) return 0;
  return RL_CAP[kind] * Math.tanh(dot(model.w[kind], f));
}

// ---- 判断の記録（自分との対戦から学ぶ用）と自信 ----
// 候補から選ぶ（マナ・使う）：s＝最後の点、f＝特徴。いちばん点の高いものを選ぶ。自信＝点の softmax（温度 TEMP）の選んだものの確率
export const TEMP = { charge: 1.5, use: 1.5, tgt: 1.5, ord: 0.5 };
export function softmax(s, temp = 1) {
  const m = Math.max(...s);
  const e = s.map((x) => Math.exp((x - m) / temp));
  const z = e.reduce((a, b) => a + b, 0) || 1;
  return e.map((x) => x / z);
}
export function confOf(scores, idx, kind = "use") {
  if (!scores.length) return 0;
  return Math.round(softmax(scores, TEMP[kind] || 1.5)[idx] * 100);
}

// ---- 学習（方策勾配 REINFORCE）：1回の対戦の判断の記録と結果（1 勝ち・0 負け・0.5 引き分け）から重みを少し動かす ----
// rec：{ k: "charge"|"use", f: [特徴…], s: [点…], ch: 選んだ番号 } / { k: "atk"|"blk", f, p: する確率, act: したか }
export function rlGrad(recs, R, base = 0.5, model = null) {
  const g = {};
  KINDS.forEach((k) => (g[k] = Array(FEAT_N[k]).fill(0)));
  const adv = R - base;
  const W = (model && model.w) || {};
  // 点 = cap×tanh(w・f) の w についての微分：cap×(1−tanh²)×f
  const dS = (k, f) => {
    const th = Math.tanh(dot(W[k] || [], f));
    return RL_CAP[k] * (1 - th * th);
  };
  (recs || []).forEach((r) => {
    if (!r || !g[r.k] || !Array.isArray(r.f)) return;
    const n = FEAT_N[r.k];
    if (PICK_KINDS.includes(r.k)) {
      if (!(r.f.length > 1) || r.ch == null || !Array.isArray(r.s)) return;
      const T = r.tau || TEMP[r.k];
      const pi = softmax(r.s, T);
      r.f.forEach((f, j) => {
        const c = (((j === r.ch ? 1 : 0) - pi[j]) * dS(r.k, f) * adv) / T;
        if (c) for (let i = 0; i < n; i++) g[r.k][i] += c * (f[i] || 0);
      });
    } else {
      const p = cl(n0(r.p), 0.05, 0.95);
      const c = (r.act ? 1 / p : -1 / (1 - p)) * dS(r.k, r.f) * adv;
      for (let i = 0; i < n; i++) g[r.k][i] += c * (r.f[i] || 0);
    }
  });
  return g;
}
// 重みを動かす。norm：種類ごとに勾配の長さで割って、いつも lr だけ動かす（練習の学習用。少ない判断でも進む）
export function rlApply(model, g, lr = 0.02, norm = false) {
  const m = cleanModel(model);
  KINDS.forEach((k) => {
    const n = Math.sqrt(g[k].reduce((a, x) => a + x * x, 0));
    if (!(n > 1e-9)) return;
    const sc = norm ? 1 / n : 1 / Math.max(1, n / 5);
    m.w[k] = m.w[k].map((w, i) => cl(w + lr * g[k][i] * sc, -20, 20));
  });
  return m;
}
// 自分との対戦が終わった：判断の記録で学ぶ。勝ち負けを履歴（最近の勝率）にも
export function rlLearnGame(model, recs, R, opt = {}) {
  let m = cleanModel(model);
  if ((recs || []).length) m = rlApply(m, rlGrad(recs, R, opt.base != null ? opt.base : 0.5, m), opt.lr || 0.03);
  m.games += 1;
  if (opt.real !== false) m.real += 1;
  else m.sim += 1;
  pushHist(m, { r: R, ...(opt.real === false ? { s: 1 } : {}), at: Date.now() });
  m.at = Date.now();
  return m;
}
// 最近の勝率（自分との対戦だけ。なければ null）
export function recentWin(m, real = true) {
  const h = ((m && m.hist) || []).filter((x) => (real ? !x.s : x.s)).slice(-20);
  if (!h.length) return null;
  return Math.round((h.reduce((a, x) => a + x.r, 0) / h.length) * 100);
}

// ---- 保存（端末ごと）と、アプリに入れた最初の重み（public/cpu-model.json） ----
// 読むたびに保存の文字列を見て、変わっていたら読み直す（CPUの画面と準備画面の「学習する」が別々に書いても、古いモデルで上書きしない）
let cache = null;
let cacheRaw = null;
export function loadRL() {
  try {
    const raw = localStorage.getItem(RL_KEY);
    if (raw && raw === cacheRaw && cache) return cache;
    cacheRaw = raw;
    cache = raw ? cleanModel(JSON.parse(raw)) : null;
    return cache;
  } catch {
    return cache;
  }
}
export function saveRL(m) {
  const x = cleanModel(m), now = loadRL();
  // リセット・復元より前から動いていた学習（練習の Worker・CPUの画面）が、後から古いモデルを書くのは捨てる
  if (now && (now.ep || 0) > (x.ep || 0)) return now;
  cache = x;
  try {
    cacheRaw = JSON.stringify(cache);
    lsSet(RL_KEY, cacheRaw, "CPUのAI");
    window.dispatchEvent(new Event(RL_EV));
  } catch {
    // ignore
  }
  return cache;
}
// アプリに入っている最初の状態に（画面からは learnBackup.js の resetLearn を通す：先にバックアップを取る）
export function resetRL(shipped, now = Date.now()) {
  if (!shipped) return null;
  const old = loadRL();
  return saveRL({ ...cleanModel(shipped), games: 0, real: 0, sim: 0, hist: [], base: shipped.ver, ep: Math.max(now, ((old && old.ep) || 0) + 1) });
}
let shipP = null;
export function loadShipped() {
  if (!shipP)
    shipP = fetch(`${(import.meta.env && import.meta.env.BASE_URL) || "/"}cpu-model.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j ? cleanModel(j) : null))
      .catch(() => ((shipP = null), null));
  return shipP;
}
// 使うモデル：端末のモデル、なければアプリに入れた重み（読み込んで端末に保存）
let shippedChecked = false;
export async function ensureRL() {
  const m = loadRL();
  // 端末でまだ何も学んでいない（アプリに入れた重みのまま）なら、アプリの重みが新しくなったときに入れかえる（1回の起動で1回だけ確かめる）
  const fresh = m && m.base && !(m.real > 0) && !(m.sim > 0) && !(m.bc > 0);
  if (m && (!fresh || shippedChecked)) return m;
  shippedChecked = true;
  const s = await loadShipped();
  if (m && (!s || s.ver === m.base)) return m;
  return s ? saveRL({ ...s, games: 0, real: 0, sim: 0, hist: [], base: s.ver, ...(m && m.ep ? { ep: m.ep } : {}) }) : null;
}
export function rlOpt() {
  try {
    const o = JSON.parse(localStorage.getItem(RL_OPT) || "null");
    return { on: !o || o.on !== false, gem: !!(o && o.gem), look: !o || o.look !== false };
  } catch {
    return { on: true, gem: false, look: true };
  }
}
export function setRlOpt(p) {
  const o = { ...rlOpt(), ...p };
  try {
    localStorage.setItem(RL_OPT, JSON.stringify(o));
    window.dispatchEvent(new Event(RL_EV));
  } catch {
    // ignore
  }
  return o;
}
// 書き出しの読み込み・ほかの端末とのまとめ：リセット・復元（ep）が新しいほう。同じなら学習した対戦が多いほう、それも同じなら新しいほう
export const newerRL = (y, x) => (+y.ep || 0) - (+x.ep || 0) || (+y.games || 0) - (+x.games || 0) || (+y.at || 0) - (+x.at || 0);
export function mergeRL(a, b) {
  const x = a ? cleanModel(typeof a === "string" ? JSON.parse(a) : a) : null;
  const y = b ? cleanModel(typeof b === "string" ? JSON.parse(b) : b) : null;
  if (!x) return y;
  if (!y) return x;
  return newerRL(y, x) > 0 ? y : x;
}
export const _resetCache = () => ((cache = null), (cacheRaw = null));
