// 追加の文の読み取り（担当 e：新しく追加したデッキ（オボロ・ヒバナ・黒緑・ドリメ・qed・ジャイ・シーザー・ギアラ・ガザミ・デモニオ）で見つかった文）
// prejoin_e：2つの文をつないで、本体が読める1つの文にする（効果文の段階で置き換える）
// pre_e：本体より先に見る文（本体が読み落とす・違う手順にしてしまう文）
// extra_e：parseSentence が「手で処理」にした文を、ここで手順にできれば返す（できなければ null）

import { parseBody, parseFilter } from "../effects.js";

let gidE = 900000;
// eslint-disable-next-line no-unused-vars
const body = (t, ctx) => parseBody(t.endsWith("。") ? t : t + "。");
const ZONE_E = { 手札: "hand", 墓地: "grave", マナゾーン: "mana", 山札: "deck", シールドゾーン: "shield" };

export function prejoin_e(text) {
  return (
    String(text || "")
      // 「その中から〜を1枚選んでもよい。残りを好きな順序で山札の下に戻し、選んだ呪文をコストを支払わずに唱える」（ポジトロン・サイン）
      // → 選んだカードをいったん手札に加え、残りを戻してから、そのカードを唱える
      .replace(/その中から([^。]{1,40}?)を1枚選んでもよい。残りを好きな順序で山札の(下|上)に戻し、選んだ(呪文|カード)をコストを支払わずに(?:唱える|使う)。/g, (_, w, ud) => `その中から${w}を1枚選び、手札に加えてもよい。残りを好きな順序で山札の${ud}に戻す。【E:CASTMOVED】。`)
      // 「〜を1枚、自分のマナゾーンから選んでもよい。選んだカードをコストを支払わずに使う」（Disアイ・チョイス）
      .replace(/([^。]{1,60}?)を1枚、自分の(マナゾーン|墓地|手札)から選んでもよい。(?:そうしたら、)?選んだ(?:カード|呪文)をコストを支払わずに(使う|唱える)。/g, (_, w, z, u) => `${w}を1枚、自分の${z}からコストを支払わずに${u === "使う" ? "使って" : "唱えて"}もよい。`)
      // 「〜を、自分の手札から1枚選んでもよい。そうしたら、そのカードをコストを支払わずに使う」（エターナル・ブレイン）
      .replace(/([^。]{1,60}?)を、自分の(手札|マナゾーン|墓地)から1枚選んでもよい。そうしたら、そのカードをコストを支払わずに(使う|唱える)。/g, (_, w, z, u) => `${w}を1枚、自分の${z}からコストを支払わずに${u === "使う" ? "使って" : "唱えて"}もよい。`)
      // 「いずれかのプレイヤーの墓地から〜唱える」：一人回しの相手の墓地はないので、自分の墓地から（暫定）
      .replace(/いずれかのプレイヤーの墓地から/g, "自分の墓地から")
  );
}

// 「自分のマナゾーンにあるカードがすべて〜なら」などの条件 → if 手順の c（読めなければ null）
function condE(w) {
  let m;
  if ((m = w.match(/^自分のマナゾーンにあるカードがすべて(.+?)(?:・カード|カード)?$/)) && !/^(?:光|水|闇|火|自然)(?:の|文明の?)?$/.test(m[1])) return { manaAllW: m[1].replace(/の$/, "") };
  if ((m = w.match(/^エレメントが(\d+)つ以上$/))) return { elemN: +m[1] };
  if (/^このターン(?:、)?自分のシールドゾーンにカードが置かれていた$/.test(w)) return { shieldPutTurn: true };
  return null;
}

export function pre_e(s0, ctx) {
  const s = String(s0 || "").normalize("NFKC").replace(/\s+/g, "").replace(/。$/, "");
  let m;
  if (s === "【E:CASTMOVED】") return [{ k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "cast", f: {}, cond: "選んだカード（コストを支払わずに使う）", onlyMoved: true, ifPrev: true }];
  // 条件つきの文（本体では「はい／いいえ」で聞いていたもの）
  if ((m = s.match(/^(その後、)?(自分のマナゾーンにあるカードがすべて[^、]+?|エレメントが\d+つ以上|このターン、?自分のシールドゾーンにカードが置かれていた)(?:なら|あれば|ら)、(.+)$/))) {
    const c = condE(m[2].replace(/あれ$/, ""));
    if (c) {
      const g = ++gidE;
      const rest = body(m[3].replace(/置き、その後、/g, "置く。その後、").replace(/引き、その後、/g, "引く。その後、"), ctx);
      const bad = rest.some((x) => x.k === "manual" || (x.k === "pick" && (x.n == null || !x.from)));
      if (rest.length && !bad) return [{ k: "if", c, text: m[2], g }, ...rest.map((x) => ({ ...x, ig: x.ig || g }))];
    }
  }
  // 「他のカードを1枚、自分の墓地から表向きのまま、新しいシールドとしてシールドゾーンに置く」（月を閉じ込めたヒバナ）
  if ((m = s.match(/^(他の)?カードを(\d+)枚、自分の墓地から表向きのまま、新しいシールドとしてシールドゾーンに置(く|いてもよい)$/)))
    return [{ k: "pick", from: "grave", n: +m[2], upTo: false, may: m[3] !== "く", to: "shield", up: true, f: m[1] ? { other: true } : {}, cond: `${m[1] || ""}カード（表向きのままシールドへ）` }];
  return null;
}

export function extra_e(s0, ctx) {
  const s = String(s0 || "").normalize("NFKC").replace(/\s+/g, "").replace(/。$/, "");
  let m;
  // 「コスト5以下の、タマシードとデモニオを最大1つずつ、自分のマナゾーンまたは墓地から出す」（孤高の決闘）
  if ((m = s.match(/^(コスト\d+以下の)、?(.+?)と(.+?)を最大1(?:つ|体|枚)ずつ、自分の(手札|墓地|マナゾーン)(?:または(手札|墓地|マナゾーン))?から出(す|してもよい)$/))) {
    const one = (w) => ({ k: "pick", from: ZONE_E[m[4]], ...(m[5] ? { from2: ZONE_E[m[5]] } : {}), n: 1, upTo: true, may: true, to: "battle", f: parseFilter(m[1] + w), cond: m[1] + w });
    return [one(m[2]), one(m[3])];
  }
  // 「こうして墓地に置いたカードの中から、〜を1体出す」
  if ((m = s.match(/^(?:こうして(?:墓地に置いた|捨てた)カードの中|その中)から、?(.+?)を(\d+)(?:体|枚|つ)(まで)?(?:選び、)?(?:バトルゾーンに)?出(す|してもよい)$/))) {
    const last = ctx && ctx.steps && ctx.steps[ctx.steps.length - 1];
    if (last && ((last.k === "top" && last.to === "grave") || (last.k === "pick" && last.to === "grave")))
      return [{ k: "pick", from: "grave", n: +m[2], upTo: !!m[3], may: m[4] !== "す", to: "battle", f: parseFilter(m[1]), cond: `${m[1]}（こうして墓地に置いたカードから）`, onlyMoved: true }];
  }
  // 「その後、そのクリーチャーを手札に戻す」（直前に出したクリーチャー）
  if ((m = s.match(/^(?:その後、)?(?:その|こうして出した)クリーチャーを(?:持ち主の)?手札に戻(す|してもよい)$/))) {
    const last = ctx && ctx.steps && ctx.steps[ctx.steps.length - 1];
    if (last && last.k === "pick" && last.to === "battle") return [{ k: "pick", from: "battle", n: 1, upTo: false, may: m[1] !== "す", to: "hand", f: {}, cond: "そのクリーチャー", onlyMoved: true, ifPrev: !!last.may }];
  }
  // 「このクリーチャーと同じ名前のクリーチャーをすべて、自分の墓地からバトルゾーンに出す」（暗黒鎧 ダースシスK）
  if (/^この(?:クリーチャー|カード)と同じ名前のクリーチャーをすべて、自分の墓地から(?:バトルゾーンに)?出す$/.test(s))
    return [{ k: "all", from: "grave", to: "battle", f: { type: "クリーチャー", sameName: true }, cond: "同じ名前のクリーチャー", may: false }];
  // 「そうしたら、そのプレイヤーは自身の山札の上から1枚目をシールド化する」（堕呪 ウキドゥ。一人回しでは自分のシールドとして扱う）
  if ((m = s.match(/^(?:そうしたら、)?そのプレイヤーは(?:自身の)?山札の上から(\d+)枚(?:目)?をシールド化する$/))) return [{ k: "top", n: +m[1], up: false, tap: false, to: "shield", may: false }];
  // 「いずれかのマナゾーンからカードを1枚選び、持ち主の山札の一番上に置く」（コラプス・ウェーブ）
  if ((m = s.match(/^いずれかのマナゾーンから(?:カードを)?(\d+)枚選び、持ち主の山札の(?:一番)?(上|下)に置く$/))) {
    const n = +m[1];
    const bottom = m[2] === "下";
    return [
      { k: "pick", from: "mana", n, upTo: true, may: true, to: "deck", bottom, f: {}, cond: "自分のマナゾーンのカード（自分のを選ぶとき）" },
      { k: "oact", who: "me", zone: "mana", n, upTo: true, may: true, to: "deck", bottom, f: {}, tapf: null, cond: "カード", elsePrev: true, text: `相手のマナゾーンのカードを${n}枚選び、持ち主の山札の${m[2]}に置く` },
    ];
  }
  // 「このクリーチャーが離れた時、その下にあったクリーチャーをアンタップする」（キャンベロ）：残ったクリーチャーを選んでアンタップ
  if (/^(?:このクリーチャーが離れた時、)?その下にあったクリーチャーをアンタップする$/.test(s))
    return [{ k: "pick", from: "battle", n: 1, upTo: true, may: true, to: "untap", tapf: "tapped", f: { type: "クリーチャー" }, cond: "その下にあったクリーチャー" }];
  // 「このタマシードから進化できるコスト6以下のNEOクリーチャーを1体、自分の手札からこの上に置いてもよい」（ウルの天宝）
  if ((m = s.match(/^このタマシードから進化できる(コスト\d+以下の)?(NEOクリーチャー|進化クリーチャー)を1体、自分の手札からこの上に置いてもよい$/)))
    return [{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "battle", evoOnSrc: true, f: { ...parseFilter(`${m[1] || ""}クリーチャー`), word: m[2] === "NEOクリーチャー" ? "NEO" : undefined }, cond: `${m[1] || ""}${m[2]}（このタマシードの上に置く）` }];
  // 「そのシールドに含まれるカードを1枚、表向きまたは裏向きにしてもよい」（シンクロ・ルピアの呪文側）
  if (/^そのシールドに含まれるカードを1枚、表向きまたは裏向きにしてもよい$/.test(s)) return [{ k: "pick", from: "shield", n: 1, upTo: true, may: true, to: "fliptoggle", f: {}, onlyMoved: true, cond: "表向き／裏向きを入れかえるシールド（見たシールド）" }];
  // 「プレイヤーを1人選ぶ。そのプレイヤーはバトルゾーン、手札、墓地にある自身のカードをすべて山札に加えてシャッフルする」（LOVE＆ABYSS）
  if (/^そのプレイヤーは(?:、)?バトルゾーン、手札、墓地にある自身のカードをすべて山札に加えてシャッフルする$/.test(s))
    return [{ k: "reshuffle", text: "選んだプレイヤーは、バトルゾーン・手札・墓地のカードをすべて山札に加えてシャッフル" }];
  // 「そのカードの、出た時にトリガーする能力を、自分が1つ使ってもよい。その後、そのカードを持ち主の山札の下に置く」（深淵の壊炉 マーダン＝ロウ）
  if (/^そのカードの、出た時にトリガーする能力を、自分が1つ使ってもよい$/.test(s)) return [{ k: "useetb", may: true, text: "選んだカードの「出た時」の能力を使う" }];
  if (/^その後、そのカードを持ち主の山札の下に置く$/.test(s)) return [{ k: "movedto", to: "deck", bottom: true, text: "選んだカードを持ち主の山札の下へ" }];
  // 使う時・盤面で処理する文（SoloPlay の selfStrigCond・altCostE・oniEndOf・shieldDiscountOf）は、唱えた時の手順にはしない
  if (/^(?:自分の)?(?:シールドゾーンにある|シールドゾーンから手札に加える)この(?:呪文|カード|クリーチャー)に「S・トリガー」を与える$/.test(s)) return [{ k: "note", text: "（S・トリガーになる条件は、シールドからブレイクされた時に調べる）" }];
  if (/^自分のエレメントを\d+つ破壊し、\[[^\]]*\]支払ってこの呪文を唱えてもよい$/.test(s)) return [{ k: "note", text: "（代わりのコストは、唱える時に選ぶ）" }];
  if (/^<鬼エンド>クリーチャーが攻撃する時、/.test(s)) return [{ k: "note", text: "（鬼エンド：クリーチャーが攻撃する時に、手札から唱えられるか調べる）" }];
  if (/^選んだシールドを手札に加える$/.test(s)) return [{ k: "shieldpick", text: "召喚する時に選んだシールドを手札に加える（その「S・トリガー」は使えない）" }];
  // 「そうでなければ、その攻撃を中止する」（お目覚めメイ様）：攻撃の前に調べて、ブレイクしない（atkCancelOf）
  if (/^(?:そうでなければ、)?その攻撃を中止する$/.test(s)) return [{ k: "note", text: "条件を満たしていなければ、その攻撃は中止（シールドはブレイクしない）" }];
  return null;
}

// ---------- カードの読み取り（SoloPlay から使う） ----------
const linesOf = (card) => [card, ...((card && card.b) || [])].flatMap((f) => String((f && f.e) || "").normalize("NFKC").split("\n")).map((l) => l.replace(/^\s*[■●]\s*/, "").trim());

// 自分にだけ「S・トリガー」を与える条件（宝魂剣と獄門盾の決断・理想と平和の決断）→ 条件の文（if の c に使う）か null
export function selfStrigCond(card) {
  for (const l of linesOf(card)) {
    const m = l.match(/^(?:革命\d+[:：])?(.+?)(?:なら|あれば)、自分のシールドゾーン(?:にある|から手札に加える)この(?:呪文|カード|クリーチャー)に「S・トリガー」を与える。?$/);
    if (m) return m[1];
  }
  return null;
}

// 「このカードが自分のシールドゾーンに表向きであれば、バトルゾーンにある自分のクリーチャーはすべて「シールド・セイバー」を得る」（守護すぎる守護 鋼鉄）
export function grantsSaverFromShield(card) {
  return linesOf(card).some((l) => /^このカードが自分のシールドゾーンに表向きであれば、バトルゾーンにある自分のクリーチャーはすべて「シールド・セイバー」を得る/.test(l));
}

// 「カードが自分のシールドゾーンを離れた時、〜」（オシオキムーン） → [{ text, steps }]
export function shieldLeaveWatchers(card) {
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(/^(?:<[^>]+>)?カードが自分のシールドゾーンを離れた時、(.+)$/);
    if (m) out.push({ text: l, steps: body(m[1]) });
  }
  return out;
}

// マナゾーンの置き換え・マナの能力（怪盗妖精カサブランカ・コンダマ）
export function manaMods(card) {
  const ls = linesOf(card);
  return {
    allCivs: ls.some((l) => /^自分のマナゾーンにあるカードは、すべての文明を持つ。?$/.test(l)),
    untapCharged: ls.some((l) => /^カードを自分の手札からマナゾーンに置いた時、そのカードをアンタップする。?$/.test(l)),
    twinUntap: ls.some((l) => /^ツインパクトカードを自分のマナゾーンに置いた時、(?:自分の)?マナゾーン(?:にある|の)カードを1枚アンタップする。?$/.test(l)),
  };
}

// 「〜あれば、自分はゲームに勝つ。そうでなければ、その攻撃を中止する」：攻撃の前に調べる条件（文）か null
export function atkCancelOf(card) {
  for (const l of linesOf(card)) {
    const m = l.match(/^このクリーチャーが相手プレイヤーを攻撃してブロックされなかった時、(.+?)(?:あれば|なら)、自分はゲームに勝つ。そうでなければ、その攻撃を中止する。?$/);
    if (m) return m[1];
  }
  return null;
}

// 代わりのコスト（暗黒鎧 ダースシスK・黎悪銃と邪煉哀の決断）→ { kind, text, civ?, pay? } か null
export function altCostE(card) {
  for (const l of linesOf(card)) {
    if (/^このクリーチャーの召喚コストを支払う時、かわりに自分のクリーチャーを1体破壊し、自分の山札の上から1枚目を墓地に置き、自分の手札を1枚捨ててもよい。?$/.test(l))
      return { kind: "darth", text: "代わりのコスト：自分のクリーチャー1体を破壊し、山札の上から1枚を墓地に置き、手札を1枚捨てる" };
    const m = l.match(/^自分のエレメントを(\d+)つ破壊し、\[([^\]]*?)(?:\((\d+)\))?\]支払ってこの呪文を唱えてもよい。?$/);
    if (m) return { kind: "elem", n: +m[1], civs: m[2].split("/"), pay: m[3] ? +m[3] : m[2].split("/").length, text: `代わりのコスト：自分のエレメントを${m[1]}つ破壊し、${m[2]}${m[3] ? `（${m[3]}）` : ""}を支払う` };
  }
  return null;
}

// 「＜鬼エンド＞クリーチャーが攻撃する時、シールドが1つもないプレイヤーがいて、自分のマナゾーンに闇と火文明があれば、この呪文を自分の手札からコストを支払わずに唱えてもよい」
export function oniEndOf(card) {
  for (const l of linesOf(card)) {
    const m = l.match(/^<鬼エンド>クリーチャーが攻撃する時、シールドが1つもないプレイヤーがいて、自分のマナゾーンに(.+?)(?:が)?あれば、この呪文を自分の手札からコストを支払わずに唱えてもよい。?$/);
    if (m) return { civs: ["光", "水", "闇", "火", "自然"].filter((v) => m[1].includes(v)), text: l };
  }
  return null;
}

// 「このクリーチャーを召喚する時、自分のシールドを2つまで選ぶ。選んだシールド1つにつき、このクリーチャーの召喚コストを1少なくする。このクリーチャーが出た時、選んだシールドを手札に加える」
export function shieldDiscountOf(card) {
  for (const l of linesOf(card)) {
    const m = l.match(/^このクリーチャーを召喚する時、自分のシールドを(\d+)つまで選ぶ。選んだシールド1つにつき、このクリーチャーの召喚コストを(\d+)少なくする。/);
    if (m) return { max: +m[1], per: +m[2], noTrig: /その「S・トリガー」は使えない/.test(l) };
  }
  return null;
}
