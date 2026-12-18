// 担当 jagaist：《邪幽 ジャガイスト》
//  ①「自分の手札をN枚捨ててもよい。そうしたら、〜」：ちょうどN枚捨てるか、捨てないかのどちらか（exact）。
//    手札がN枚より少なければ捨てようとすることもできず、「そうしたら」以降もしない（公式Q&A 2023.7.21）
//  ②「各ターンに1度、自分の山札からクリーチャーが出た時」：山札から出た時だけ（手札・墓地などからは誘発しない）。
//    自身が山札から出た時も誘発する（公式Q&A 2023.8.4）
//  ③「そのクリーチャー以下のコストのアビス・クリーチャーを1体、自分の墓地から出してもよい。そのターン、そのアビスは相手プレイヤーを攻撃でき、
//    そのターン中に攻撃したら、ターンの終わりに山札の下に置く」：コストの上限は山札から出たクリーチャー（that）のコスト。
//    出したアビスには印 jgst（そのターン）を付け、そのターンに攻撃していたら（クリーチャーへの攻撃でも：公式Q&A 2023.10.11）ターンの終わりに山札の下へ
import { parseFilter, parseBody } from "../effects.js";

const JG_BODY = /^そのクリーチャー以下のコストの(.+?)を1体、自分の墓地から(?:バトルゾーンに)?出してもよい。そのターン、その(?:アビス|クリーチャー)は相手プレイヤーを攻撃でき、そのターン中に攻撃したら、ターンの終わりに山札の下に置く。?$/;

// enterWatchers の本文（②③）→ 手順。合わなければ null
export function jagaistBody(text) {
  const m = String(text || "").trim().match(JG_BODY);
  if (!m) return null;
  const f = { ...parseFilter(m[1]), dynMax: "that" };
  return [{ k: "pick", from: "grave", n: 1, upTo: true, may: true, to: "battle", bottom: false, tap: false, f, mark: "jgst", cond: `${m[1]}（山札から出たクリーチャー以下のコスト）` }];
}

// 《超暴淵 ボジャガイスト》：「相手は自身の手札を2枚選び、捨てる。その後、相手の手札が1枚もなければ、相手のクリーチャーを1体選ぶ。このターン、〜パワーを-9000する」
// 前は「相手の手札が1枚もなければ」が抜けて、相手の手札があっても -9000 していた → 条件（相手の手札が0枚以下）の手順にする。
// 対戦では捨てるのは相手の画面で、届く前にこの条件を見るので、送った枚数（ohandSent）を引いた残りで見る（相手は必ず min(枚数, 手札) 枚捨てる）
let bgG = 0;
export function jagaistBoja(text) {
  const m = String(text || "").trim().match(/^(相手は自身の手札を(\d+)枚選び、捨てる。)その後、相手の手札が1枚もなければ、(.+)$/);
  if (!m) return null;
  const g = 880000000 + ++bgG;
  const rest = parseBody(m[3]);
  if (!rest.length) return null;
  return [...parseBody(m[1]), { k: "if", c: { ohandMax: 0, ohandSent: +m[2] }, text: "その後、相手の手札が1枚もなければ", g }, ...rest.map((x) => ({ ...x, ig: x.ig || g }))];
}

// 「山札から〜が出た時」の〜（what）→ { fromDeck, what }
export function jagaistWhat(what) {
  const m = String(what || "").match(/^(?:自分の)?山札から(.+)$/);
  return m ? { fromDeck: true, what: m[1] } : { fromDeck: false, what };
}

// ①：「手札をN枚（2枚以上）捨ててもよい」のすぐあとに「そうしたら」が続くとき、ちょうどN枚（exact）
export function jagaistExact(steps) {
  if (!Array.isArray(steps)) return steps;
  return steps.map((x, i) => (x && x.k === "modes" && Array.isArray(x.options) ? { ...x, options: x.options.map((o) => (o && Array.isArray(o.steps) ? { ...o, steps: jagaistExact(o.steps) } : o)) } : x && x.k === "pick" && x.from === "hand" && x.to === "grave" && x.may && !x.upTo && (x.n || 1) >= 2 && (x.n || 1) < 99 && steps[i + 1] && steps[i + 1].ifPrev ? { ...x, exact: true } : x));
}

// 「〜してもよい。そうしたら、（アビス・マジック・）メクレイドNする」：メクレイドで何も使わなかった時も、見たカードは山札の下へ（rest に mekAll）。
// 前は「使わない」を選ぶと、続く「残りを山札の下に置く」まで「そうしたら」として飛ばされ、見たカードが山札の上に戻っていた
export function jagaistMekRest(steps) {
  if (!Array.isArray(steps)) return steps;
  return steps.map((x, i) => {
    if (x && x.k === "modes" && Array.isArray(x.options)) return { ...x, options: x.options.map((o) => (o && Array.isArray(o.steps) ? { ...o, steps: jagaistMekRest(o.steps) } : o)) };
    const a = steps[i - 2], b = steps[i - 1];
    if (x && x.k === "rest" && x.ifPrev && x.to === "deck" && x.bottom && a && a.k === "look" && a.ifPrev && b && b.k === "pick" && b.from === "look" && b.to === "cast" && b.ifPrev && (b.may || b.upTo)) return { ...x, mekAll: true };
    return x;
  });
}

// カードが山札から（見ている・使っている途中を通っても）バトルゾーンに出たか：place で付ける印
//  from：動かす前のゾーン、c：動かしているカード、lookFrom：見ているカードの元のゾーン
export function jagaistDeckMark(c, from, to, lookFrom) {
  const deckish = from === "deck" || (from === "look" && (lookFrom || "deck") === "deck");
  if (to === "use" && from !== "use") c.uDk = deckish;
  if (to === "battle" && from !== "battle") c.entDk = from === "use" ? !!c.uDk : deckish;
  if (from === "battle" && to !== "battle") delete c.jgst; // 離れたら別のカード（印は消す）
  return c;
}

// ターンの終わり：このターン墓地から出して（jgst）、このターンに攻撃したアビス
export const jagaistEnd = (s) => s.z.battle.filter((id) => s.cards[id] && s.cards[id].jgst === s.turn && (s.atkL || []).includes(id));
