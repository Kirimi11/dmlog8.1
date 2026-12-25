// 「このクリーチャーの下にあるカードを〜」（メテオバーンなど）：誘発したあと、使う前に元のクリーチャーがどうなったか（12-25 ユーザーの報告：スターフォージ）
// ・バトルゾーンを離れた／離れて出し直した（出た番号 entK が違う＝新しいクリーチャー）：下のカードはもう使えない → { gone }
// ・上に別のクリーチャーが進化した：進化したクリーチャーの下のカードを使う（公式Q&A 43745）→ { move: 上のクリーチャー }
// ・下にカードが1枚もない → { none }／使える → null
export const underPick = (x) => !!x && x.k === "pick" && x.from === "under" && !x.skipped;
const hasUnder = (steps) => (steps || []).some((x) => underPick(x) || (x && Array.isArray(x.options) && x.options.some((o) => hasUnder(o && o.steps))));
// 待機に入る時に、元のクリーチャーの出た番号を覚える
export function mbMark(e, s) {
  if (!e || e.src == null || e.mbK != null || !hasUnder(e.steps) || !s.z.battle.includes(e.src)) return e;
  return { ...e, mbK: s.cards[e.src].entK || 0 };
}
export function mbState(s, e) {
  const c = s.cards[e.src];
  if (!c) return { gone: true };
  if (!s.z.battle.includes(e.src)) {
    const p = s.z.battle.find((b) => ((s.cards[b] || {}).under || []).includes(e.src));
    return p != null && e.mbK != null && (c.entK || 0) === e.mbK ? { move: p, mbK: s.cards[p].entK || 0 } : { gone: true };
  }
  if (e.mbK != null && (c.entK || 0) !== e.mbK) return { gone: true };
  return (c.under || []).length ? null : { none: true };
}
// 上のクリーチャーが使う形にする（手順の「このクリーチャー」も、進化したクリーチャー）
export function mbMove(e, m) {
  const go = (y) => (y && typeof y === "object" ? { ...y, ...(y.src === e.src ? { src: m.move } : {}), ...(Array.isArray(y.options) ? { options: y.options.map((o) => ({ ...o, steps: (o.steps || []).map(go) })) } : {}) } : y);
  return { ...e, src: m.move, mbK: m.mbK, steps: e.steps.map(go) };
}
// もう何も起きない効果（最初が下のカードを使う手順で、残りはすべて「そうしたら、」）
export const mbDead = (s, e) => {
  const st = (e && e.steps) || [];
  return underPick(st[0]) && st.slice(1).every((x) => x.ifPrev) && !!(mbState(s, e) || {}).gone;
};
