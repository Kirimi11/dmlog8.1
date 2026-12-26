// 追加の文の読み取り（担当 e：新しく追加したデッキ（オボロ・ヒバナ・黒緑・ドリメ・qed・ジャイ・シーザー・ギアラ・ガザミ・デモニオ）で見つかった文）
// prejoin_e：2つの文をつないで、本体が読める1つの文にする（効果文の段階で置き換える）
// pre_e：本体より先に見る文（本体が読み落とす・違う手順にしてしまう文）
// extra_e：parseSentence が「手で処理」にした文を、ここで手順にできれば返す（できなければ null）

import { fcText } from "./fc.js";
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
      // 「相手は自分のシールドを2つ選ぶ。それらを墓地に置き、こうして墓地に置いたクリーチャーをすべて出す」（深淵天使 ゴルド＝ゴルドラン）
      // → 相手が選ぶ（中身は見えない）ので、ランダムに2つ選んで墓地へ。その中のクリーチャーをすべて出す
      .replace(/相手は自分のシールドを(\d+)つ選ぶ。それらを墓地に置き、こうして墓地に置いたクリーチャーをすべて(?:バトルゾーンに)?出す。/g, "【E:RNDSHG$1】。【E:MOVEDCR】。")
      // 「自分のシールドゾーンにあるカードを1枚見る。それがコスト3以下のクリーチャーなら出してもよい。こうして出さなければ、手札に加える。その「S・トリガー」は使えない」（マタン＝ピカドール）
      // → そのシールドを手札に加え（S・トリガーは使わない）、それが条件に合うクリーチャーなら手札から出してもよい
      .replace(/自分のシールドゾーンにあるカードを1枚見る。それが([^。]{1,30}?クリーチャー)なら出してもよい。こうして出さなければ、手札に加える。その「S・トリガー」は使えない。/g, "【E:SHLOOK】。【E:SHPUT:$1】。")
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
  if (/^相手は自分自身の手札、マナゾーン、墓地、バトルゾーンから、このバトルで負けたクリーチャーと同じ名前の自分自身のカードをすべて山札の一番下に置く$/.test(s)) // 続き14：エクスプロード・カタストロフィー（名前は SoloPlay の vsOact で bwinDiffRef.ln を入れる）
    return [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, loserName: true, f: {}, tapf: null, cond: "", text: "相手は、このバトルで負けたクリーチャーと同じ名前の自分のカードを、手札・マナゾーン・墓地・バトルゾーンからすべて山札の一番下に置く", steps: ["hand", "mana", "grave", "battle"].map((z) => ({ k: "all", from: z, to: "deck", bottom: true, may: false, f: { name: "" }, cond: "負けたクリーチャーと同じ名前のカード" })) }];
  if (/^自分のマナゾーンにある裏向きのカードをすべてアンタップする$/.test(s)) return [{ k: "tapall", zone: "mana", f: {}, cond: "裏向きのカード", tap: false, may: false, downOnly: true }]; // 続き14：Dの寺院 タブラサ・チャンタラム
  if ((m = s.match(/^自分の、?ドラグナーとマナゾーンにあるドラグナー・カードが合計(\d+)以上なら、このドラグハートをウエポン側に裏返し、自分の名前に《([^》]+)》とあるクリーチャーに装備してもよい$/))) { // 続き14：ガイアールの伝説（龍魂解放）
    const g = 914001;
    return [{ k: "if", c: { bmSum: { fb: { type: "クリーチャー", word: "ドラグナー" }, fm: { word: "ドラグナー" }, n: +m[1] } }, text: `自分のドラグナーとマナゾーンのドラグナー・カードが合計${m[1]}以上なら`, g }, { k: "flipself", may: true, soul: true, untap: false, text: "このドラグハートをウエポン側に裏返す（龍魂解放）", ig: g }, { k: "crossto", ifPrev: true, nameHas: m[2], text: `名前に《${m[2]}》とある自分のクリーチャーに装備する`, ig: g }];
  }
  if ((m = s.match(/^【BECOME:(\w+):(0|1)(:etb)?】$/))) { // 続き14：「このクリーチャーはその選んだクリーチャーになる」（SoloPlay の become。名前・能力・パワーをそのカードにし、期限で元に戻す）
    const may = m[2] === "1";
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: may, may, to: "none", f: { type: "クリーチャー" }, tapf: null, cond: "このクリーチャーがなる相手のクリーチャー", text: `相手のクリーチャーを1体選${may ? "んでもよい" : "ぶ"}` }, { k: "become", until: m[1], etb: !!m[3], soft: may, text: `${m[1] === "turn" ? "このターンの終わり" : "次の相手のターンの終わり"}まで、このクリーチャーは選んだクリーチャーになる` }];
  }
  if ((m = s.match(/^(?:G\.R\.D\.[:：])?相手は自身の超GRの上から(\d+)枚目を横向きにする$/))) return [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", text: `相手は自分の超GRの上から${m[1]}枚目を横向きにする`, steps: [{ k: "decksw", zone: "gr", pos: +m[1] - 1, text: `超GRの上から${m[1]}枚目を横向きにする` }] }]; // 続き14：G.R.QX.
  if (s === "相手の山札または超GRのどちらかを選ぶ") return [{ k: "modes", n: 1, text: "相手の山札と超GRのどちらの上から1枚目を、相手のマナゾーンに置くか（置かなくてもよい）", options: [["deck", "山札"], ["gr", "超GR"]].map(([z, w]) => ({ text: `相手の${w}の上から1枚目をマナゾーンへ`, steps: [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", text: `相手は自分の${w}の上から1枚目をマナゾーンに置く`, steps: [{ k: "zonetop", zone: z, to: "mana", text: `${w}の上から1枚目をマナゾーンに置く` }] }] })).concat([{ text: "置かない", steps: [] }]) }]; // 続き14：G.R.QX.
  if (s === "そうしたら、その選んだ方の上から1枚目を、持ち主のマナゾーンに置いてもよい") return [{ k: "note", text: "（上の選択で処理した）" }];
  if ((m = s.match(/^(?:5\.S\.D\.[:：])?相手は自身の山札の上から(\d+)枚目を横向きにする$/))) return [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", text: `相手は自分の山札の上から${m[1]}枚目を横向きにする`, steps: [{ k: "decksw", pos: +m[1] - 1, text: `山札の上から${m[1]}枚目を横向きにする` }] }]; // 続き14：極楽轟破5.S.トラップ（SoloPlay の decksw）
  if ((m = s.match(/^(?:その|この)ターン、自分のクリーチャーすべての種族に([^、。]+?)を追加する$/))) return [{ k: "raceadd", race: m[1], until: "turn", text: `このターン、自分のクリーチャーすべての種族に${m[1]}を追加する` }]; // 続き14：獣軍隊 フォック（SoloPlay の raceadd。become と同じ cp で期限に戻す）
  if (/^それがクリーチャーなら、それが超次元ゾーンを離れるまで、このクリーチャーはそのクリーチャーになる$/.test(s)) return [{ k: "become", until: "leave", needCre: true, needSel: true, text: "それがクリーチャーなら、このクリーチャーはそのクリーチャーになる（このクリーチャーが離れるまで。相手の超次元ゾーンを離れたら手で戻す）" }]; // 続き14：模倣の炎 ボルメテウス・エコー（選んだカードは oppSel）
  if (/^他のクリーチャーすべてを、ランダムなスーパーレアのクリーチャーに変身させる$/.test(s)) return [{ k: "polyall", rarity: "SR", text: "他のクリーチャーすべてを、ランダムなスーパーレアのクリーチャーに変身させる" }]; // 続き14：アクア・パリン（SoloPlay の polyall・相手の分は polyset で相手の画面）
  if (/^進化クリーチャーではない、「ブロッカー」を持つクリーチャーを1体、自分の手札からバトルゾーンにタップして置いてもよい$/.test(s)) return [{ k: "pick", from: "hand", n: 1, upTo: true, may: true, to: "battle", bottom: false, tap: true, f: { type: "クリーチャー", noEvo: true, kw: "ブロッカー" }, cond: "タップして置く、進化ではない「ブロッカー」を持つクリーチャー" }]; // 続き14：デジロン
  if (/^そうした場合、このクリーチャーを自分の手札に戻し、かわりに、タップして置いたクリーチャーが攻撃クリーチャーとバトルする$/.test(s)) return [{ k: "blkswap", ifPrev: true, text: "このクリーチャーを手札に戻し、置いたクリーチャーがかわりに攻撃クリーチャーとバトルする" }]; // 続き14：デジロン（SoloPlay の blkswap）
  if ((m = s.match(/^(?:そうした場合、)?ゲーム外から、自分の《([^》]+)》以外の([^、。]+?)すべての上に《([^》]+)》を1枚ずつ置く$/))) return [{ k: "outevo", notName: m[1], word: m[2], name: m[3], ifPrev: /^そうした場合/.test(s), text: `ゲーム外から、自分の《${m[1]}》以外の${m[2]}すべての上に《${m[3]}》を1枚ずつ置く（進化）` }]; // 続き14：超電星クリスタル・ドライランサー（SoloPlay の outevo）
  if (/^次の、?相手のターンの終わりまで、その置いたカードが持つ能力をすべて、このクリーチャーに与える$/.test(s)) return [{ k: "giveabil", until: "oppend", text: "次の相手のターンの終わりまで、マナゾーンに置いたカードの能力をすべて、このクリーチャーに与える" }]; // 続き14：MAX-Gジョラゴン（SoloPlay の giveabil。cp で期限に戻す）
  if (s === "【MEMOTTA】") return [{ k: "memotta", text: "シールド化したのが進化ではないクリーチャーなら、このクリーチャーはそのクリーチャーになる（ブロッカー・ターンの終わりにアンタップ・そのシールドが離れたら手札へ、を持つ）" }]; // 続き14：秘王邪伏 メモッタ
  if ((m = s.match(/^【E:RNDSHG(\d+)】$/))) return [{ k: "all", from: "shield", to: "grave", rnd: +m[1], f: {}, cond: `シールド${m[1]}つ（相手が選ぶ：ランダム）`, may: false, text: `相手が自分のシールドを${m[1]}つ選び（ランダム）、墓地に置く` }];
  if (s === "【E:MOVEDCR】") return [{ k: "all", from: "grave", to: "battle", f: { type: "クリーチャー" }, onlyMoved: true, etb: true, cond: "こうして墓地に置いたクリーチャー", may: false, text: "こうして墓地に置いたクリーチャーをすべて出す" }];
  if (s === "【E:SHLOOK】") return [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "hand", f: {}, cond: "見るシールド（手札に加える・S・トリガーは使えない）", text: "自分のシールドを1つ見て、手札に加える（S・トリガーは使えない）" }];
  if ((m = s.match(/^【E:SHPUT:(.+)】$/))) return [{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "battle", f: parseFilter(m[1]), cond: `${m[1]}（いま見たカード）`, onlyMoved: true, text: `それが${m[1]}なら出してもよい` }];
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
    return [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "untap", tapf: "tapped", wasU: true /* 全カード点検 gc：どのクリーチャーでも選べた */, f: { type: "クリーチャー" }, cond: "その下にあったクリーチャー" }];
  // 「このタマシードから進化できるコスト6以下のNEOクリーチャーを1体、自分の手札からこの上に置いてもよい」（ウルの天宝）
  if ((m = s.match(/^このタマシードから進化できる(コスト\d+以下の)?(NEOクリーチャー|進化クリーチャー)を1体、自分の手札からこの上に置いてもよい$/)))
    return [{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "battle", evoOnSrc: true, f: { ...parseFilter(`${m[1] || ""}クリーチャー`), word: m[2] === "NEOクリーチャー" ? "NEO" : undefined }, cond: `${m[1] || ""}${m[2]}（このタマシードの上に置く）` }];
  // 「そのシールドに含まれるカードを1枚、表向きまたは裏向きにしてもよい」（シンクロ・ルピアの呪文側）
  if (/^そのシールドに含まれるカードを1枚、表向きまたは裏向きにしてもよい$/.test(s)) return [{ k: "pick", from: "shield", n: 1, upTo: true, may: true, to: "fliptoggle", f: {}, onlyMoved: true, cond: "表向き／裏向きを入れかえるシールド（見たシールド）" }];
  // 「プレイヤーを1人選ぶ。そのプレイヤーはバトルゾーン、手札、墓地にある自身のカードをすべて山札に加えてシャッフルする」（LOVE＆ABYSS）
  if (/^そのプレイヤーは(?:、)?バトルゾーン、手札、墓地にある自身のカードをすべて山札に加えてシャッフルする$/.test(s))
    return [{ k: "reshuffle", text: "選んだプレイヤーは、バトルゾーン・手札・墓地のカードをすべて山札に加えてシャッフル" }];
  // 「そのカードの、出た時にトリガーする能力を、自分が1つ使ってもよい。その後、そのカードを持ち主の山札の下に置く」（深淵の壊炉 マーダン＝ロウ）
  { const um = s.match(/^自分の(.+?クリーチャー)1体につき、そのクリーチャーが出た時にトリガーする能力を1つ使ってもよい$/); if (um) return [{ k: "pick", from: "battle", n: 99, upTo: true, may: true, to: "sel", f: parseFilter(um[1]), cond: `「出た時」の能力を使う自分の${um[1]}（1体につき1つ）` }, { k: "useetb", all: true, ifPrev: true, text: "選んだクリーチャーの「出た時」の能力を、1体につき1つ使う" }]; } // 続き14：イミッシュ・イツァヤナ
  if (/^そのカードの、出た時にトリガーする能力を、自分が1つ使ってもよい$/.test(s)) return [{ k: "useetb", may: true, text: "選んだカードの「出た時」の能力を使う" }];
  if (/^その後、そのカードを持ち主の山札の下に置く$/.test(s)) return [{ k: "movedto", to: "deck", bottom: true, text: "選んだカードを持ち主の山札の下へ" }];
  // 使う時・盤面で処理する文（SoloPlay の selfStrigCond・altCostE・oniEndOf・shieldDiscountOf）は、唱えた時の手順にはしない
  if (/^(?:自分の)?(?:シールドゾーンにある|シールドゾーンから手札に加える)この(?:呪文|カード|クリーチャー)に「S・トリガー」を与える$/.test(s)) return [{ k: "note", text: "（S・トリガーになる条件は、シールドからブレイクされた時に調べる）" }];
  if (/^自分のエレメントを\d+つ破壊し、\[[^\]]*\]支払ってこの呪文を唱えてもよい$/.test(s)) return [{ k: "note", text: "（代わりのコストは、唱える時に選ぶ）" }];
  if (/^<鬼エンド>クリーチャーが攻撃する時、/.test(s)) return [{ k: "note", text: "（鬼エンド：クリーチャーが攻撃する時に、手札から唱えられるか調べる）" }];
  if (/^選んだシールドを手札に加える$/.test(s)) return [{ k: "shieldpick", text: "召喚する時に選んだシールドを手札に加える（その「S・トリガー」は使えない）" }];
  // 「そうでなければ、その攻撃を中止する」（お目覚めメイ様）：攻撃の前に調べて、ブレイクしない（atkCancelOf）
  // 12-25：Dの駅舎 カエリバンホーム（いま超次元ゾーンに置いたカードと、攻撃している相手のクリーチャーのコストを比べる）
  if (/^【KAERI】$/.test(s)) return [{ k: "if", c: { movOAtk: true }, text: "その中に攻撃しているクリーチャーと同じコストのカードがあれば", g: 1 }, { k: "fxc8", op: "oppAtkStop", text: "相手の攻撃を中止する", ig: 1 }];
  if (/^(?:そうでなければ、)?その攻撃を中止する$/.test(s)) return [{ k: "note", text: "条件を満たしていなければ、その攻撃は中止（シールドはブレイクしない）" }];
  return null;
}

// ---------- カードの読み取り（SoloPlay から使う） ----------
const linesOf = (card) => [card, ...((card && card.b) || [])].flatMap((f) => String((f && f.e) || "").normalize("NFKC").split("\n")).map((l) => l.replace(/^\s*[■●]\s*/, "").trim());

// 自分にだけ「S・トリガー」を与える条件（宝魂剣と獄門盾の決断・理想と平和の決断）→ 条件の文（if の c に使う）か null
export function selfStrigCond(card) {
  for (const l of linesOf(card)) {
    if (/^このターン、相手のクリーチャーが相手のマナゾーンのカードをタップせずに出ていたら、自分のシールドゾーンにあるこの呪文に「S・トリガー」を与える。?$/.test(l)) return "このターン、相手のクリーチャーがコストを支払わずに出ていたら"; // 続き14：原死殻と宙星始の決断（oppFreeCr）
    const m = l.match(/^(?:革命\d+[:：])?(.+?)(?:なら|あれば|(?<=出て)いれば)、(?:自分の)?シールドゾーン(?:にある|から手札に加える)この(?:呪文|カード|クリーチャー)に「S・トリガー」を与える。?$/);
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
  for (const l00 of linesOf(card)) {
    const l = fcText(l00).replace(/。?\([^()]*\)$/, "。"); // 全カード点検 fc：月を象るデスサイズ・昏き月のシニガミ・月のアカリ（説明の（ ）を外す）
    const m = l.match(/^(?:<[^>]+>)?カードが自分のシールドゾーンを離れた時、(.+)$/);
    if (m) { out.push({ text: l, steps: body(m[1].replace(/[(（][^()（）]*[)）]/g, "").replace(/–/g, "-")) }); continue; } // 全カード点検 fb：かっこの説明と「–」（月を象るデスサイズ・昏き月のシニガミ・街に届かぬ月のアカリ）
    // 「各ターンに1度、自分のシールドが離れた時、〜」（ニンジャ＝マントラ）・「シビルカウント3：自分のシールドが離れた時、〜」（ヨンク＝ドメチアーレ）
    const q = l.match(/^(各ターンに1度、)?(?:シビルカウント\d+[:：])?自分のシールドが離れた時、(.+)$/);
    if (q) {
      const steps = body(q[2]);
      if (steps.length && !steps.every((y) => y.k === "manual")) out.push({ text: l, steps, once: !!q[1] });
    }
  }
  return out;
}

// 「自分が「S・トリガー」を持つカードを実行した時、〜」（邪富 ヨンク＝ドラン） → [{ text, steps }]
export function strigUseWatchers(card) {
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(/^自分が「S・トリガー」を持つカードを(?:実行|使用)した時、(.+)$/);
    if (m) out.push({ text: l, steps: body(m[1].replace(/^このクリーチャーをアンタップし、/, "このクリーチャーをアンタップする。")) });
  }
  return out;
}

// 「相手のエレメント（クリーチャー）が破壊された時（または相手が自身の手札を1枚捨てた時）、〜」（邪龍 ジャデンカ など）
// → [{ destroy: "エレメント"|"クリーチャー", text, steps }]。対戦で相手の盤面の動きから見つける。「それ」「同じ枚数」など、動いたカードを使うものは除く
// 「相手が手札を捨てた時」は oppDiscardWatchers（effects.js）が扱う
export function oppLossWatchers(card) {
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(/^相手の(エレメント|クリーチャー)が破壊された時(または相手が自身の手札を1枚捨てた時)?、(.+)$/);
    if (!m || /それ|同じ枚数/.test(m[3])) continue;
    const steps = body(m[3].replace(/（[^（）]*）|\([^()]*\)/g, ""));
    if (!steps.length || steps.every((y) => y.k === "manual")) continue;
    out.push({ destroy: m[1], text: l, steps });
  }
  return out;
}

// 「自分がカードを引いた時、〜」（邪句 コトダマ＝バンデ のシビルカウントなど）→ [{ text, steps }]。引いた1枚ごとに使う。「それ」「そのカード」を使うものは除く
export function drawWatchers(card) {
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(/^(?:シビルカウント\d+[:：])?(このクリーチャーがリンクしていて、)?(ターン最初のドロー以外で)?自分がカードを引いた時、(.+)$/);
    if (m) { m[4] = m[2]; m[2] = m[3]; } // 全カード点検 fb：奇天烈 ディーラー（ターン最初のドロー以外）
    if (!m || /それ|そのカード/.test(m[2])) continue;
    const steps = body(m[2].replace(/^引いた枚数と同じ数の手札を相手は選んで捨てる。?$/, "相手は自身の手札を1枚選んで捨てる。")); // 559：外道神カイカイ（引いた1枚ごとに1枚）
    if (steps.length && !steps.every((y) => y.k === "manual")) out.push({ text: l, steps, ...(m[1] ? { link: true } : {}), ...(m[4] ? { not1st: true } : {}) });
  }
  return out;
}

// 「カードを1枚以上自分の山札の上から墓地に置いた時、その中から1枚を墓地から手札に戻してもよい」（邪粋 ナグリアイ＝バイブス）→ { n, may, text } か null
export function millWatcher(card) {
  for (const l of linesOf(card)) {
    const m = l.match(/^カードを1枚以上自分の山札(?:の上)?から墓地に置いた時、その中から(\d+)枚を(?:墓地から)?手札に(?:戻|加え)(す|てもよい|してもよい)。?$/);
    if (m) return { n: +m[1], may: m[2] !== "す", text: l };
  }
  return null;
}

// マナゾーンの置き換え・マナの能力（怪盗妖精カサブランカ・コンダマ）
export function manaMods(card) {
  const ls = linesOf(card);
  return {
    allCivs: ls.some((l) => /^自分のマナゾーンにあるカード(?:は、すべての文明を持つ|を、?すべての文明のカードとして扱う)。?$/.test(l)), // コートニーなど「〜すべての文明のカードとして扱う」も同じ
    // 久遠の本質の月面：「自分のマナゾーンにあるツインパクトカードは、すべての文明を持つ」
    twinAllCivs: ls.some((l) => /^自分のマナゾーンにあるツインパクトカード(?:は、すべての文明を持つ|を、?すべての文明のカードとして扱う)。?$/.test(l)),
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
    // 「コストを支払うかわりに自分のクリーチャーを3体破壊して、このクリーチャーを召喚してもよい」（フォーエバー・オカルト・ジョルジュ・バタイユ・闇王ゼーロ）
    const d = l.match(/^コストを支払うかわりに、?(?:自分の手札から(光|水|闇|火|自然)?の?カードを(\d+)枚捨て、)?自分の(光|水|闇|火|自然)?の?クリーチャーを(\d+)体破壊して、この(クリーチャーを召喚し|呪文を唱え)てもよい。?$/);
    if (d)
      return {
        kind: "destroy",
        n: +d[4],
        civ: d[3] || null,
        disc: d[2] ? +d[2] : 0,
        discCiv: d[1] || null,
        spell: d[5] === "呪文を唱え",
        text: `代わりのコスト：${d[2] ? `手札から${d[1] ? d[1] + "の" : ""}カードを${d[2]}枚捨て、` : ""}自分の${d[3] ? d[3] + "の" : ""}クリーチャーを${d[4]}体破壊する`,
      };
    const m = l.match(/^自分のエレメントを(\d+)つ破壊し、\[([^\]]*?)(?:\((\d+)\))?\]支払ってこの呪文を唱えてもよい。?$/);
    if (m) return { kind: "elem", n: +m[1], civs: m[2].split("/"), pay: m[3] ? +m[3] : m[2].split("/").length, text: `代わりのコスト：自分のエレメントを${m[1]}つ破壊し、${m[2]}${m[3] ? `（${m[3]}）` : ""}を支払う` };
    // 全カード点検 fa：「この呪文を、[闇/火(4)]を支払い、自分のシールドを1つ墓地に置いて唱えてもよい」
    const sp = l.match(/^この呪文を、?\[([^\]]*?)(?:[:(](\d+)\)?)?\](?:を)?支払い、自分のシールドを(\d+)つ墓地に置いて唱えてもよい。?$/);
    if (sp) return { kind: "shpay", n: +sp[3], civs: sp[1].split("/"), pay: sp[2] ? +sp[2] : sp[1].split("/").length, text: `代わりのコスト：${sp[1]}${sp[2] ? `（${sp[2]}）` : ""}を支払い、自分のシールドを${sp[3]}つ墓地に置く` };
  }
  return null;
}

// 「＜鬼エンド＞クリーチャーが攻撃する時、シールドが1つもないプレイヤーがいて、自分のマナゾーンに闇と火文明があれば、この呪文を自分の手札からコストを支払わずに唱えてもよい」
export function oniEndOf(card) {
  for (const l of linesOf(card)) {
    const m = l.match(/^<鬼エンド>\s*クリーチャーが攻撃する時、シールドが1つもないプレイヤーがいて、自分のマナゾーンに(.+?)(?:が)?あれば、この(呪文|タマシード|クリーチャー)を自分の手札からコストを支払わずに(?:唱え|実行し|召喚し)てもよい。?$/);
    if (m) return { civs: ["光", "水", "闇", "火", "自然"].filter((v) => m[1].includes(v)), text: l, tama: m[2] !== "呪文" }; // 中途半端の点検 29：タマシード（一王二命三眼槍の封）・クリーチャー（鬼ヶ魔槍 ジャオウガ・鬼ヶ英悪 ジャオウガOG）も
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
