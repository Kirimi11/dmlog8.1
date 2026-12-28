// ループの手順書の「盤面を作る所まで」の練習（2026-12-28 ユーザー「時間ある時に学べるようにして」）。画面・対戦には触らない計算だけ。
// 自己対戦の空き時間の1割までで、ループのデッキ（public/cpu-loop-decks.json）を環境デッキと戦わせる。中心は今まで通り環境デッキどうし。
// 手順書ごとに（st.d[id]）：①try 集め方（cpuBookPlan.js の KNOBS）と「集めない」を同じ配りで打つ ②盤面がそろって回せた事があり、勝ちが多い集め方を1つ選ぶ
// ③check 新しい配りで「あり」「なし」を1組ずつ打つ。はっきり勝ち越した物だけ「改善の提案」へ（自動では入れない）。そろった番と、そろわなかった訳も残す
import { KNOBS, knobOf } from "./cpuBookPlan.js";
import { pickW } from "./cpuSelfDecks.js";
import { booksOf } from "./cpuBook.js";
export const BKL_KEY = "dmlog_cpu_booklearn";
export const TRY_R = 8, CHECK_P = 80, SHARE = 0.1; // TRY_R：集め方くらべの回数（1回＝同じ配りで全部の集め方）、CHECK_P：確かめの組の数、SHARE：自己対戦のうち、この練習に使う割合
const namesOf = (d) => d.cards.flatMap((c) => Array(+c.q || 0).fill(c.n));
export const recipesOf = (d, book) => booksOf(namesOf(d), book).filter((b) => !b.side);
// 練習するデッキ：環境デッキ（part＝"env"）・本人のデッキ（"my"）のうち、手順書の部品が全部ある物に、id を付ける
export const asLoops = (decks, book, part) => decks.flatMap((d) => { const b = recipesOf(d, book)[0]; return b ? [{ id: `${part}-${b.id}`, name: d.name, cards: d.cards }] : []; });
export const blankBkl = () => ({ v: 1, n: 0, d: {} });
export const armsOf = () => ["off", ...KNOBS.map((k) => k.id)];
export const flagOf = (arm) => (arm === "off" ? { bookin: 0 } : { bookin: { near: knobOf(arm).near, stand: knobOf(arm).stand } });
export const loadBkl = () => { try { const j = JSON.parse(localStorage.getItem(BKL_KEY) || "null"); return j && j.v === 1 && j.d ? j : blankBkl(); } catch { return blankBkl(); } };
export const saveBkl = (st) => { try { localStorage.setItem(BKL_KEY, JSON.stringify(st)); } catch { /* いっぱい：今の画面の中だけ */ } };
const track = (st, id) => (st.d[id] = st.d[id] || { ph: "try", r: 0, a: {}, why: {}, fix: "" });
export const isOpen = (T) => !T || T.ph === "try" || T.ph === "check";
// 次の1回：進みの少ない手順書から。→ { id, r, arms, foe（相手のデッキ）, fixed }。相手は、1回おきに「いつも同じ1つ」と「いろいろ」
export function nextPractice(st, decks, env, rnd = Math.random) {
  const l = decks.filter((d) => isOpen(st.d[d.id]));
  if (!l.length || !env.length) return null;
  const T0 = (d) => st.d[d.id] || { ph: "try", r: 0 }, lo = Math.min(...l.map((d) => T0(d).r + (T0(d).ph === "check" ? 1000 : 0))), c = l.filter((d) => T0(d).r + (T0(d).ph === "check" ? 1000 : 0) === lo), D = c[Math.floor(rnd() * c.length)], T = track(st, D.id);
  if (!T.fix || !env.some((d) => d.name === T.fix)) T.fix = pickW(env, rnd).name;
  const fixed = T.r % 2 === 0;
  return { id: D.id, deck: D, r: T.r, ph: T.ph, arms: T.ph === "check" ? ["off", T.pick] : armsOf(), foe: fixed ? env.find((d) => d.name === T.fix) : pickW(env, rnd), fixed };
}
// 1回分の結果を足す。res：{ 集め方: { win:0|1|null, turn, runs:[{ t, ok }], not } }。→ 段が変わったら、その名前
export function notePractice(st, p, res) {
  const T = track(st, p.id), l = p.arms.map((a) => res[a]);
  T.r++;
  st.n += l.filter(Boolean).length;
  const full = l.every((x) => x && x.win != null);
  if (p.ph === "try") {
    for (const a of p.arms) {
      const x = res[a]; if (!x || x.win == null) continue;
      const s = (T.a[a] = T.a[a] || { n: 0, w: 0, ok: 0, t: 0 }), run = (x.runs || []).find((y) => y.ok);
      s.n++; s.w += x.win;
      if (run) s.ok++, (s.t += run.t);
      else if (a !== "off" && x.not) T.why[x.not] = (T.why[x.not] || 0) + 1;
    }
    const w = Object.entries(T.why).sort((a, b) => b[1] - a[1]).slice(0, 5); T.why = Object.fromEntries(w);
    if (T.r < TRY_R) return "";
    const b0 = T.a.off || { n: 1, w: 0 }, best = Object.entries(T.a).filter(([k, s]) => k !== "off" && s.ok > 0 && s.n).map(([k, s]) => ({ k, d: s.w / s.n - b0.w / Math.max(1, b0.n), ok: s.ok / s.n })).sort((a, b) => b.d - a.d || b.ok - a.ok)[0];
    if (!best || best.d < 0) return (T.ph = "none");
    T.pick = best.k; T.r = 0; T.c = { p: 0, s: 0, s2: 0, w: 0, l: 0 };
    return (T.ph = "check");
  }
  if (!full) return "";
  const d = res[T.pick].win - res.off.win, c = T.c;
  c.p++; c.s += d; c.s2 += d * d; c.w += res[T.pick].win; c.l += res.off.win;
  if (c.p < CHECK_P) return "";
  const m = c.s / c.p, se = Math.sqrt(Math.max(0.05, c.s2 / c.p - m * m) / c.p);
  return (T.ph = m > 2.2 * se ? "good" : "none"); // 数を決めておいて、最後に1回だけ見る（途中の勝ち越しでは決めない）
}
// 勝ち越した物 → [{ id, k, p, w, l }]（w・l：同じ配りで、あり・なしの勝ち）
export const bookGoods = (st) => Object.entries((st && st.d) || {}).filter(([, T]) => T.ph === "good" && T.c).map(([id, T]) => ({ id, k: T.pick, p: T.c.p, w: T.c.w, l: T.c.l }));
const okId = /^[\w-]{1,40}$/;
export const cleanGoods = (l) => (Array.isArray(l) ? l : []).slice(0, 100).filter((x) => x && okId.test(x.id) && KNOBS.some((k) => k.id === x.k) && [x.p, x.w, x.l].every((v) => Number.isInteger(v) && v >= 0 && v < 1e6)).map(({ id, k, p, w, l: y }) => ({ id, k, p, w, l: y }));
// 練習の覚え：1つの手順書を1行に
export function bookLine(T) {
  if (!T || !T.r && T.ph === "try") return "まだ練習していない";
  const s = Object.entries(T.a || {}).filter(([k]) => k !== "off").reduce((o, [, x]) => ({ n: o.n + x.n, ok: o.ok + x.ok, t: o.t + x.t }), { n: 0, ok: 0, t: 0 }), y = Object.entries(T.why || {}).sort((a, b) => b[1] - a[1])[0];
  return `${s.n}試合で${s.ok}回そろった${s.ok ? `（平均${(s.t / s.ok).toFixed(1)}ターン目）` : ""}${y ? `。そろわない訳で多いのは「${y[0]}」` : ""}${T.ph === "good" ? "。勝ちが増えた" : T.ph === "none" ? "。勝ちは増えなかった" : ""}`;
}
// 通った物 → 改善の提案。入れると、その手順書の部品がデッキにある時だけ、この集め方をする
// ids：そのデッキで組める手順書の全部
export function bookProposal(g, name, where, ids) {
  return {
    key: `book:${g.id}:${g.k}`, kind: "book", title: `${name}：部品がそろいそうな時は、盤面を作りにいく`,
    why: "ループの手順書を見て、あと少しで始められる時だけ、足りない部品を残す・先に取る・場に出す。とどめが見える番と、負けそうな番は、いつも通り",
    ev: `${where}で、同じ配りの${g.p}組：入れた時${g.w}勝・入れない時${g.l}勝`,
    data: { ids, k: g.k },
  };
}
export const cloudBook = (l, decks, book) => cleanGoods(l).map((g) => { const d = decks.find((x) => x.id === g.id); return d ? bookProposal(g, d.name, "アプリを閉じている間の自己対戦（相手は環境デッキ）", recipesOf(d, book).map((b) => b.id)) : null; }).filter(Boolean);
