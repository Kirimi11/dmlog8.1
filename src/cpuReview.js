// 対戦後の振り返り（担当 cpurl。2026-12-22〜）：CPUと対戦のあと、ターンごとに「その時の盤面（CPUの手札・マナ・場・シールド、相手の場）」と
// 「CPUの考え（狙い・計画・候補手と試し打ちの勝率・した事）」を並べて見せる。ターンごとにアドバイスして話し合える（教えると同じ読み方：teachCpu）。
// 記録は CPU の画面（SoloPlay の cpuTick の trace）が端末の localStorage に書き、あなたの画面が対戦の終わりに読む（同じ端末なので共有される）。
// オンオフ（REVIEW_ON）・あとで振り返る（stock）。チャットとは別の「振り返り」の画面（CpuReview.jsx の ReviewScreen）。データはこの端末だけ。
import { loadThink } from "./cpuAim.js";

export const REVIEW_KEY = "dmlog_cpu_review";
export const REVIEW_ON = "dmlog_cpu_review_on";
const MAX_GAMES = 20;
const MAX_ACTS = 30;

const read = () => {
  try {
    const a = JSON.parse(localStorage.getItem(REVIEW_KEY) || "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
};
const write = (a) => {
  try {
    localStorage.setItem(REVIEW_KEY, JSON.stringify(a.slice(-MAX_GAMES)));
  } catch {
    // 入らなくても対戦は続ける
  }
};
export const loadReviews = () => read();
export const reviewOf = (id) => read().find((x) => x.id === id) || null;
export const latestReview = () => {
  const a = read();
  return a.length ? a[a.length - 1] : null;
};
export function reviewOn() {
  try {
    return localStorage.getItem(REVIEW_ON) !== "0";
  } catch {
    return true;
  }
}
export function setReviewOn(on) {
  try {
    localStorage.setItem(REVIEW_ON, on ? "1" : "0");
  } catch {
    // ignore
  }
  return !!on;
}

// CPU の画面から：判断ごとに呼ぶ。g：この部屋の対戦の番号、a：した事の種類（atk・noatk・use・charge…）、n：カード、x：くわしく、snap：その時の盤面
export function reviewNote(g, a, n, x = {}, snap = null) {
  const all = read();
  let G = all.length ? all[all.length - 1] : null;
  const t = +((snap && snap.t) || x.t || 0);
  // 新しい対戦：番号が変わった・終わっている・ターンが戻った
  // 対戦の終わりのすぐあと（1分以内）に CPU の画面が書く分は、同じ対戦に入れる
  const ended = G && G.end && Date.now() - G.end > 60000;
  if (!G || G.g !== String(g) || ended || (G.turns.length && t && t < G.turns[G.turns.length - 1].t)) {
    G = { id: "rv" + Date.now().toString(36), g: String(g), at: Date.now(), turns: [] };
    all.push(G);
  }
  let T = G.turns.find((y) => y.t === t);
  if (!T) {
    T = { t, snap: snap || null, acts: [] };
    G.turns.push(T);
  }
  if (!T.snap && snap) T.snap = snap;
  if (a !== "end" && T.acts.length < MAX_ACTS) T.acts.push({ a, n: n || "", ...(x.tgt ? { tgt: x.tgt } : {}), ...(x.why ? { why: x.why } : {}) });
  if (a === "end") T.endSnap = snap || null;
  G.upd = Date.now();
  write(all);
}
// あなたの画面から：対戦が終わった（win：あなたが勝ったか）
export function reviewFinish(win) {
  const all = read();
  const G = all.length ? all[all.length - 1] : null;
  if (!G || G.end) return G || null;
  G.end = Date.now();
  G.cpuWin = !win;
  write(all);
  return G;
}
// その対戦のターンごとの考え（cpuAim.js の recordThink：狙い・候補と勝率）
export function thinkOf(G) {
  if (!G) return {};
  const from = (G.at || 0) - 5000;
  const to = (G.end || G.upd || Date.now()) + 5000;
  const out = {};
  loadThink()
    .filter((e) => e && e.at >= from && e.at <= to)
    .forEach((e) => (out[e.t] = out[e.t] || []).push(e));
  return out;
}

// 見直すとよいターン（ミスの自動検出。2026-12-23・持ち主のスイッチ review）：ターンごとの「試し打ちの勝率」（そのターンの判断で選んだ手の勝率）を並べ、
// 前のターンから大きく下がったターン（drop 以上）を、下がった順に返す。[{ t, from, to }]（勝率は %）
export function turningPoints(G, th, drop = 20) {
  if (!G) return [];
  const est = [];
  (G.turns || []).forEach((T) => {
    const ps = (th[T.t] || []).filter((e) => e.cands && e.cands.length > 1);
    if (!ps.length) return;
    const e = ps[0];
    const i = Math.max(0, e.cands.findIndex((c) => c.label === e.pick));
    est.push({ t: T.t, r: +(e.cands[i] || e.cands[0]).rate || 0 });
  });
  const out = [];
  for (let i = 1; i < est.length; i++) if (est[i - 1].r - est[i].r >= drop) out.push({ t: est[i].t, from: est[i - 1].r, to: est[i].r });
  return out.sort((a, b) => b.from - b.to - (a.from - a.to)).slice(0, 3);
}

const sn = (n) => `《${String(n || "").split("／")[0]}》`;
const ACT_L = { atk: "攻撃", noatk: "攻撃しない", use: "使った", nouse: "使わなかった", charge: "マナに置いた", tgt: "効果で選んだ", either: "選んだ", strig: "S・トリガー" };
export const actText = (x) => (x.a === "atk" ? `${sn(x.n)}で${x.tgt ? sn(x.tgt) + "を" : "プレイヤーを"}攻撃` : `${sn(x.n)}${x.a === "noatk" ? "は攻撃しない" + (x.why === "suicide" ? "（ブロックされて負けるだけ）" : x.why === "sick" ? "（召喚酔い）" : "") : "を" + (ACT_L[x.a] || x.a).replace(/^を/, "")}`);
// 話し合いのための短いまとめ（チャットの流れにも入る）
export function turnText(G, T, th = []) {
  const s = T.snap || {};
  const parts = [`${T.t}ターン目`];
  if (s.hand) parts.push(`手札${s.hand.map((h) => sn(h.n)).join("") || "なし"}`);
  if (s.mana != null) parts.push(`マナ${s.mana}`);
  if (s.bz) parts.push(`自分の場${s.bz.map((b) => sn(b.n)).join("") || "なし"}`);
  if (s.ob) parts.push(`相手の場${s.ob.map((b) => sn(b.n)).join("") || "なし"}`);
  if (s.sh != null) parts.push(`シールド 自分${s.sh}・相手${s.osh}`);
  const aim = (th || []).filter((e) => e.aim).slice(-1)[0];
  const acts = (T.acts || []).map(actText);
  return `${parts.join("、")}。${aim ? `狙い：${aim.aim.text}。` : ""}${acts.length ? `した事：${acts.join("、")}。` : ""}`;
}

// 振り返りの画面（チャットとは別。2026-12-22 ユーザー指示）：ためる（stock）・話し終えた（done）・消す
export function markReview(id, patch = {}) {
  const all = read();
  const G = all.find((x) => x.id === id);
  if (!G) return null;
  Object.assign(G, patch);
  write(all);
  return G;
}
export function dropReviews(ids) {
  const set = new Set(ids || []);
  const all = read();
  const keep = all.filter((x) => !set.has(x.id));
  write(keep);
  return all.length - keep.length;
}
export function dropAllReviews() {
  const n = read().length;
  write([]);
  return n;
}
export const reviewTitle = (G) => `${new Date(G.at).getMonth() + 1}/${new Date(G.at).getDate()} ${String(new Date(G.at).getHours()).padStart(2, "0")}:${String(new Date(G.at).getMinutes()).padStart(2, "0")} の対戦（${G.turns.length}ターン・CPUの${G.cpuWin ? "勝ち" : G.end ? "負け" : "途中"}）`;
