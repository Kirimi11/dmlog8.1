// 追加の文の読み取り（担当 d：特殊な仕組み）
// pre_d：本体より先に見る文（本体が「覚えておく効果」などにしてしまう、自分を守る効果など）
// extra_d：parseSentence が「手で処理」にした文を、ここで手順にできれば返す（できなければ null）

import { parseBody } from "../effects.js";

const UNTIL_D = [
  [/^(?:このターン|そのターン)、/, "turn"],
  [/^次の自分のターンのはじめまで、/, "mystart"],
  [/^次の相手のターンのはじめまで、/, "oppstart"],
  [/^次の相手のターンの終わりまで、|^次の相手のターン中、|^次のターン、/, "oppend"],
];

// 「自分は（相手の）パワーN以下のクリーチャーに攻撃されない」などの、プレイヤーを守る効果の中身 → { maxPow?, ltSrc?, civ? } か null
export function guardBody(r) {
  let m;
  if (/^自分は攻撃されない$|^(?:相手の)?クリーチャーは、?自分を攻撃できない$/.test(r)) return {};
  if ((m = r.match(/^自分は(?:相手の)?パワー(\d+)以下のクリーチャーに攻撃されない$|^(?:相手の)?パワー(\d+)以下のクリーチャーは、?自分を攻撃できない$/))) return { maxPow: +(m[1] || m[2]) };
  if (/^自分はこのクリーチャーよりパワーが小さいクリーチャーに攻撃されない$/.test(r)) return { ltSrc: true };
  if (/^自分はそれよりパワー[がの]小さいクリーチャーに攻撃されない$/.test(r)) return { ltMoved: true }; // 450：無敵の超人（選んだ自分のクリーチャーのパワー）
  if ((m = r.match(/^自分は(?:相手の)?(光|水|闇|火|自然)の(?:クリーチャー|カード)に攻撃されない$/))) return { civ: m[1] };
  return null;
}

// eslint-disable-next-line no-unused-vars
export function pre_d(s0, ctx) {
  const s = String(s0 || "").normalize("NFKC").replace(/\s+/g, "").replace(/。$/, "");
  // 一時的に自分を守る：「次の自分のターンのはじめまで、自分は相手のパワー6000以下のクリーチャーに攻撃されない」（バラギアラ-MAX など）
  // 「自分の手札をすべて捨て、その後、それと同じ枚数、カードを引く」：前半を読んでから、動かした枚数だけ引く
  let m = s.match(/^(自分の手札をすべて.+?)、その後、(?:自分は)?それと同じ枚数、?(?:の)?カードを引(く|いてもよい)$/);
  if (m) {
    const head = parseBody(m[1].replace(/捨て$/, "捨てる").replace(/置き$/, "置く") + "。");
    if (head.length && !head.some((x) => x.k === "manual")) return [...head, { k: "draw", n: 1, dynN: { moved: true }, may: m[2] !== "く", upTo: false }];
  }
  // 担当 magnum：「自分の手札をすべて捨て、その枚数より1枚多くカードを引く」（炎氷渦と鎮魂禍の決断。前は捨てるだけで引かなかった）
  m = s.match(/^(自分の手札をすべて捨て)(?:て|、)(?:その後、)?(?:その|捨てた|それと同じ)枚数より(\d+)枚多く(?:カードを)?引(く|いてもよい)$/);
  if (m) return [{ k: "all", from: "hand", to: "grave", may: false, f: {} }, { k: "draw", n: 1, dynN: { moved: true }, may: m[3] !== "く", upTo: false }, { k: "draw", n: +m[2], may: m[3] !== "く", upTo: false }];
  const u = UNTIL_D.find(([re]) => re.test(s));
  if (u) {
    const g = guardBody(s.replace(u[0], ""));
    if (g) return [{ k: "restrict", who: "opp", until: u[1], text: s, pg: g }];
  }
  return null;
}

// eslint-disable-next-line no-unused-vars
export function extra_d(s0, ctx) {
  const s = String(s0 || "").normalize("NFKC").replace(/\s+/g, "").replace(/。$/, "");
  let m;
  // 「自分の山札の上から3枚まで、タップしてマナゾーンに置く」（バラギアラ-MAX）
  if ((m = s.match(/^(?:自分の)?山札の上から(\d+)枚まで、?(タップして)?マナゾーンに置く$/))) return [{ k: "top", n: +m[1], up: false, tap: !!m[2], to: "mana", may: true, upTo: true }];
  // 「自分の墓地にあるカードを数える」：数えた枚数を、続く「それと同じ枚数」で使う
  if ((m = s.match(/^自分の(墓地にあるカード|墓地|マナゾーンにあるカード|マナゾーン|手札|シールド)を数える$/))) return [{ k: "count", zone: /墓地/.test(m[1]) ? "grave" : /マナ/.test(m[1]) ? "mana" : /手札/.test(m[1]) ? "hand" : "shield", text: s }];
  // 「それと同じ枚数のカードを引く」「それと同じ枚数のカードを、自分の山札の上から墓地／マナゾーン／シールドに置く」
  if ((m = s.match(/^(?:その後、)?(?:自分は)?それと同じ枚数、?(?:の)?カードを引(く|いてもよい)$/))) return [{ k: "draw", n: 1, dynN: { moved: true }, may: m[1] !== "く", upTo: false }];
  if ((m = s.match(/^(?:その後、)?それと同じ(?:枚)?数(?:の)?(?:カード)?を、?自分の山札の上から(?:裏向きのまま、新しいシールドとして自分の)?(タップして)?(墓地|マナゾーン|シールドゾーン)に(タップして)?置(く|いてもよい)$/)))
    return [{ k: "top", n: 1, dynN: { moved: true }, up: false, tap: !!(m[1] || m[3]), to: { 墓地: "grave", マナゾーン: "mana", シールドゾーン: "shield" }[m[2]], may: m[4] !== "く" }];
  // ゼロ輪廻∞：「このクリーチャーの呪文側を、バトルゾーンに置いたままコストを支払わずに唱えてもよい」
  if (/^このクリーチャーの呪文側を、?バトルゾーンに置いたまま(?:コストを支払わずに)?唱えてもよい$/.test(s)) return [{ k: "self", to: "cast", spellSide: true, stay: true, may: true }];
  // 「それと同じ枚数のカードを自分のマナゾーンから手札に戻す」：直前に動かした枚数と同じだけ
  if ((m = s.match(/^(?:その後、)?(?:それと|それらと)同じ(?:枚)?数の(?:カード|クリーチャー)?を、?自分の(マナゾーン|手札|墓地)から(手札に戻す|手札に加える|墓地に置く|捨てる|マナゾーンに置く|山札の(?:一番)?下に置く)$/))) {
    const from = { マナゾーン: "mana", 手札: "hand", 墓地: "grave" }[m[1]];
    const to = /手札/.test(m[2]) ? "hand" : /墓地|捨てる/.test(m[2]) ? "grave" : /マナ/.test(m[2]) ? "mana" : "deck";
    return [{ k: "pick", from, n: 1, dynN: { moved: true }, upTo: false, may: false, to, bottom: to === "deck", tap: false, f: {}, cond: "同じ枚数" }];
  }
  return null;
}
