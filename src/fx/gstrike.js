import { hasPr, keepMust } from "./mustpick.js";
// 担当 gstrike：G・ストライク（シールドから手札に加わる時に見せて、相手のクリーチャーを1体選ぶ。このターン、そのクリーチャーは攻撃できない）
// ・攻撃中のクリーチャーも選べる。ただし、その攻撃は止まらない（公式Q&A 39515）。そのターンのそれからの攻撃ができない
// ・ジャストダイバー・封印・ラビリンス（ns）・効果の「選ばれない」（nx）・クリーチャーではないカード（nc）は選べない
// ・相手に「可能ならこれを選ぶ」（《同期の妖精》など）がいれば、それだけ選べる（mustpick.js。12-28）
// ・「攻撃されない」だけ（na）のクリーチャーは選べる。ジャストダイバー・封印は ns も付く
// ・覚醒・封印が外れても攻撃できないまま（Q&A 48149・45072）。バトルゾーンを離れたら別のカード（印は消える）
// ・印は攻撃する側の画面のカード noAtkT（その時のターン）。対戦では act の to:"noatk" で相手の画面に付ける。相手の盤面には nk で届く

// 相手の盤面 battle（vsSnapOf の形）から、G・ストライクで選べるもの [{ i, n, tap, p, nk }]
// ban(o) が true のもの（「〜によって選ばれない」・クリーチャーではない）は除く
// picked：このターンにもう選んだ位置（相手の盤面が届く前でも、2枚目のG・ストライクで同じクリーチャーを選びなおさないように）
// pr(b)：先に選ばなければならない物か
export function gsCands(battle, ban = () => false, picked = [], pr = hasPr) {
  const l = (battle || [])
    .map((b, i) => ({ i, n: b && b.n, nc: b && b.nc, tap: !!(b && b.tap), p: (b && b.p) || 0, nk: !!(b && b.nk) || picked.includes(i), b }))
    .filter((o) => o.n && !o.nc && !o.b.ns && !o.b.nx && !ban(o));
  return keepMust(l, (o) => pr(o.b));
}

// CPU：まだ止めていない・アンタップ（まだ攻撃できる）・パワーの大きいものから
export function gsBest(cands) {
  return (cands || []).slice().sort((a, b) => (a.nk ? 1 : 0) - (b.nk ? 1 : 0) || (a.tap ? 1 : 0) - (b.tap ? 1 : 0) || b.p - a.p)[0] || null;
}

// このカード（自分のクリーチャー）は、いまのターンに攻撃できない印があるか
export function noAtkNow(card, s0) {
  return !!card && !!s0 && (card.noAtkT === s0.turn || s0.noAtkAll === s0.turn);
}

// 印を付ける（攻撃する側の画面で。s は変えてよい盤面）
export function markNoAtk(s, ids) {
  (ids || []).forEach((id) => s.cards[id] && (s.cards[id] = { ...s.cards[id], noAtkT: s.turn }));
  return s;
}
