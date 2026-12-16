// 公式Q&Aとの照合（6回目）で足したしくみ（担当 qa6）
// - 相手の場の「自分のクリーチャーがバトルする時、バトルしている相手クリーチャーのパワーを-N」（相手のバトルゾーン・表向きのG城 我竜塔最高層 ローズ・キャッスル）を、効果によるバトルでも見る
// - 「このターン、バトルしている相手クリーチャーのパワーを-N」（ジャリ ＜デスマ.Star＞）：バトルのあとも、そのターンの間は残す
import { qa5FoeMinus } from "./qa5.js";

// 相手の見えている盤面（snap）から、相手のクリーチャーがバトルする時に、こちらのクリーチャーのパワーから引く数のうち、
// そのクリーチャー自身ではないもの（相手のほかのクリーチャー・表向きのG城が与える「自分のクリーチャーがバトルする時」）。
// oIdx：バトルする相手のクリーチャーの位置（自分自身の「このクリーチャー」の分は qa5CardMinus で別に数える）
export function qa6OppTeamMinus(snap, oppCard, oIdx = -1, onlyTurn = false) {
  if (!snap || typeof oppCard !== "function") return 0;
  let n = 0;
  const add = (c, selfOk) =>
    qa5FoeMinus(c).forEach((d) => {
      if (onlyTurn && !d.turn) return;
      if (!d.self || selfOk) n += d.n;
    });
  (Array.isArray(snap.battle) ? snap.battle : []).forEach((o, i) => {
    if (!o || typeof o !== "object" || !o.n || o.sl || i === oIdx) return;
    const c = oppCard(o.n);
    if (c) add(c, false);
  });
  (Array.isArray(snap.shield) ? snap.shield : []).forEach((nm) => {
    if (!nm || typeof nm !== "string") return;
    const c = oppCard(nm);
    if (c && /G城/.test(c.t || "")) add(c, false);
  });
  return n;
}

// 「このターン、パワーを-N」の一時効果（SoloPlay.jsx の tmp の形）。until は自分のターンなら "turn"、相手のターンなら "mystart"
export function qa6TurnMinusTmp(id, n, by, until) {
  return { id, text: `このターン、パワー-${n}（${by}とのバトル）`, until, power: -n, kws: [], bplus: 0, ref: null, srcName: by || "", n: 1 };
}
