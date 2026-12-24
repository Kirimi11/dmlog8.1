// 全カード点検 hb（12-24・担当 hb）：対象・数・条件・期間の読み違いの直し（純粋な関数だけ）
// ---------- 文の言いかえ（cleanTextRaw の normGB のすぐ後） ----------
const RULES_HB = [
  // 超奇天烈 ガチダイオー：下に3枚以上ある時、1体戻した後にさらに3体まで戻せた
  [/(相手のクリーチャーを1体選び、持ち主の手札に戻してもよい。)(このクリーチャーの下にカードが\d+枚以上重ねて)あれば、相手のクリーチャーを1体のかわりに(\d+)体まで選び、持ち主の手札に戻す。?/g, "$2なければ、$1$2あれば、相手のクリーチャーを$3体まで選び、持ち主の手札に戻す。"],
  // 双月怪鳥 パルプ・フィクション：自分の分が、手札ではなくバトルゾーンの「手札」というカードを探していた
  [/各プレイヤーは自身の手札を(\d+)枚選び、マナゾーンに置く/g, "各プレイヤーは自身の手札を$1枚、マナゾーンに置く"],
];
export function normHB(t0) {
  let t = String(t0 || "");
  for (const [a, b] of RULES_HB) t = t.replace(a, b);
  return t;
}
const NUM = { ひとつ: 1, 一つ: 1, ふたつ: 2 };
// ---------- 1つの文の手順（parseSentence2 の先頭） ----------
export function extraHB(s0) {
  const s = String(s0 || "").trim().replace(/。$/, "");
  let m;
  // 「自分の封印を2つ、墓地に置く」（デカルパ・リベレーション・ジ・エンド・オブ・エックス）：バトルゾーンから「封印」というカードを探して、何も外せなかった
  if ((m = s.match(/^(?:その後、)?自分の封印を(\d+つ|ひとつ|一つ|ふたつ)、?墓地に置く$/))) return [{ k: "fxd8", op: "unsealAnyHB", n: NUM[m[1]] || parseInt(m[1], 10), text: `自分の封印を${NUM[m[1]] || parseInt(m[1], 10)}つ墓地に置く` }];
  // 覚星龍界 剣聖ジゲン：相手のドラグハート・サイキックも裏返せる（「自分の」がない。公式Q&A 38713）
  if (/^ドラグハートとサイキック・クリーチャーを好きな数、裏返してもよい$/.test(s)) {
    const f = { any: [{ word: "ドラグハート" }, { type: "クリーチャー", word: "サイキック" }] };
    return [
      { k: "pick", from: "battle", n: 99, upTo: true, may: true, to: "flipface", f, cond: "裏返す自分のドラグハート・サイキック・クリーチャー" },
      { k: "oact", who: "me", zone: "battle", n: 99, upTo: true, may: true, to: "none", f, tapf: null, cond: "裏返す相手のドラグハート・サイキック・クリーチャー", text: "裏返す相手のドラグハート・サイキック・クリーチャーを好きな数選ぶ" },
      { k: "fxc7", op: "oppsteps", selName: true, nSel: true, steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "flipface", f: { nameSel: true }, cond: "裏返す（選ばれたカード）" }], text: "選ばれた相手のカードを裏返す" },
    ];
  }
  return null;
}
// ---------- 手順の実行 ----------
// 封印の付いている自分のカードを選んで外す（1枚だけなら聞かない）
export function unsealAnyHB(x, api) {
  const s0 = api.s0;
  const cand = s0.z.battle.filter((id) => s0.cards[id] && (s0.cards[id].seal || []).length);
  if (!cand.length) return [];
  const rest = x.n > 1 ? [{ ...x, n: x.n - 1 }] : [];
  const why = "効果：";
  if (cand.length === 1) return api.insert([{ k: "unseal", id: cand[0], why }, ...rest]);
  return api.insert([{ k: "modes", n: 1, text: "墓地に置く封印を選ぶ", options: cand.map((id) => ({ text: `《${s0.cards[id].n}》の封印を外す`, steps: [{ k: "unseal", id, why }] })) }, ...rest]);
}
