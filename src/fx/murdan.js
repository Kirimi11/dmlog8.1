// 担当 murdan：相手のカードの「出た時」の能力を自分が使う（深淵の壊炉 マーダン＝ロウ・鉄禍逆夢 アイングダン・オウマ武斗ン）
// pre_murdan：本体より先に見る文（本体は「相手への効果（手で処理）」にしていた）
//  ・「相手の墓地にあるカードを1枚選んでもよい」→ 相手の墓地から1枚選ぶ（選ぶだけ。動かすのは「その後、山札の下に置く」で）
//  ・「そのカードの、出た時にトリガーする能力を、自分が1つ使ってもよい」→ 選んだ相手のカードの「出た時」の能力を1つ使う（useetb opp）
//  ・「その後、そのカードを持ち主の山札の下に置く」→ 選んだ相手のカードを相手の山札の下へ（movedto opp）
//  ・「そうしたら、その選んだクリーチャーの、出た時にトリガーする能力を、自分が1つ使ってもよい」（アイングダン）
// 対戦では、選んだ相手のカード（oPick：ゾーン・場所・名前）を覚えて、続く手順で使う。一人回しには相手がいないので飛ばす。

export function pre_murdan(s0) {
  const s = String(s0 || "").normalize("NFKC").replace(/\s+/g, "").replace(/。$/, "");
  if (/^相手の墓地にあるカードを1枚選んでもよい$/.test(s))
    return [{ k: "oact", who: "me", zone: "grave", n: 1, upTo: true, may: true, to: "none", murdan: true, f: {}, tapf: null, cond: "カード", text: "相手の墓地にあるカードを1枚選ぶ（任意）" }];
  if (/^そのカードの、出た時にトリガーする能力を、自分が1つ使ってもよい$/.test(s)) return [{ k: "useetb", may: true, opp: true, text: "選んだ相手のカードの「出た時」の能力を1つ使う（任意）" }];
  if (/^その後、そのカードを持ち主の山札の下に置く$/.test(s)) return [{ k: "movedto", to: "deck", bottom: true, opp: true, text: "選んだカードを持ち主の山札の下へ" }];
  if (/^そうしたら、その選んだクリーチャーの、出た時にトリガーする能力を、自分が1つ使ってもよい$/.test(s)) return [{ k: "useetb", may: true, opp: true, ifPrev: true, text: "選んだ相手のクリーチャーの「出た時」の能力を1つ使う（任意）" }];
  return null;
}

// 相手のカードを選んだ時に覚えておく（効果ごと：key が違えば使わない）
export const murdanRemember = (cur, x, ids, names) => ({ ...cur, oPick: { key: cur.key, zone: x.zone, idx: ids.slice(), names: names.slice() } });

// 手順の中の useetb / movedto（opp）をどうするか
//  → { kind: "borrow", step } 能力を選ぶ画面にする / { kind: "send", msg, idx } 相手に送る / { kind: "skip", why } 飛ばす
export function murdanStep(x, cur, { oppCard, usableCip, by }) {
  const p = cur && cur.oPick && cur.oPick.key === cur.key ? cur.oPick : null;
  const name = p && p.names && p.names[0];
  if (x.k === "useetb") {
    if (!name) return { kind: "skip", why: "" };
    const c = oppCard(name);
    if (!c || !usableCip(c, true).length) return { kind: "skip", why: `《${name}》には、使える「出た時」の能力がありません` };
    return { kind: "borrow", step: { k: "borrow", ref: "oppn", fr: 1, names: [name], may: x.may !== false, f: {}, cond: "", text: x.text } };
  }
  if (x.k === "movedto") {
    if (!name || !p.idx || !p.idx.length) return { kind: "skip", why: "" };
    return { kind: "send", idx: p.idx.slice(0, 1), msg: { k: "oact", who: "me", zone: p.zone, n: 1, upTo: false, may: false, to: x.to || "deck", bottom: !!x.bottom, f: {}, tapf: null, cond: "", text: `《${name}》を持ち主の山札の${x.bottom ? "下" : "上"}に置く（${by ? `《${by}》の効果` : "効果"}）` } };
  }
  return { kind: "skip", why: "" };
}
