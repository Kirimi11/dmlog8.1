// 追加の読み取り（担当 b・5回目）：書き方のゆれを本体が読める形に直す（normB6）・本体にない文を手順にする（extra_b6）
// effects.js の cleanText の最後に normB6 を、parseSentence の追加ルールに extra_b6 を通す。
// 新しい手順 { k: "fxb6", op, text } は SoloPlay.jsx の runStep から fxb6Run で処理する（一人回し・対戦）
import { parseBody, parseFilter } from "../effects.js";

let gidB6 = 970000; // 条件（if・ask）の手順のグループの番号（effects.js・b3・b4・b5 と重ならないように大きい数から）
const okSteps = (st) => Array.isArray(st) && st.length && !st.some((y) => y.k === "manual" || y.k === "opp" || y.memo);
const body = (t) => parseBody(t.endsWith("。") ? t : t + "。") || [];
// 裏向きのシールド・山札・手札のカードは、ログ（対戦では相手にも見える）に名前を出さない（a_run.js の nm と同じ）
const hiddenAt = (s0, id) => !!s0.z && ((s0.z.shield || []).includes(id) ? !(s0.cards[id] && s0.cards[id].up) : (s0.z.deck || []).includes(id) || (s0.z.hand || []).includes(id));
const nm = (s0, id) => (hiddenAt(s0, id) ? ((s0.z.shield || []).includes(id) ? "裏向きのシールド" : "カード") : `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`);

// ---------- 言い回しの違いをそろえる（cleanText の最後） ----------
export function normB6(t) {
  return (
    String(t || "")
      // 「その後。山札をシャッフルする」（クルセイド・チャージャー）：句点の打ち間違い
      .replace(/その後。(?=山札をシャッフル)/g, "その後、")
      // 「自分の手札をすべて捨て、カードを4枚引き、その後、自分の手札を1枚マナゾーンに置く」（夏だ！デュエル修業だ!!）→ 3つの文に分ける
      .replace(/自分の手札をすべて捨て、カードを(\d+)枚引き、その後、自分の手札を(\d+)枚マナゾーンに置く。/g, "自分の手札をすべて捨てる。カードを$1枚引く。その後、自分の手札を$2枚マナゾーンに置く。")
      // 「そのクリーチャーはこのターン、「スピードアタッカー」と「このターンの終了時、このクリーチャーを破壊する。」を得る」（ライトニングエルドラゴ）
      .replace(/そのクリーチャーはこのターン、「スピードアタッカー」と「このターンの終了時、このクリーチャーを破壊する。?」を得る。/g, "このターン、そのクリーチャーに「スピードアタッカー」を与える。このターンの終わりに、そのクリーチャーを破壊する。")
      // 「このターン、選ばれたクリーチャーは「W・ブレイカー」を得る」（メガ・ブラスター）：直前に選んだクリーチャー
      .replace(/このターン、選ばれたクリーチャーは(「[^」]+」)を得る。/g, "このターン、そのクリーチャーは$1を得る。")
      // 「このクリーチャーの下のあるカード」（超竜G・紫電・ドラゴン）：打ち間違い
      // 「このクリーチャーがクリーチャーを攻撃しているなら、そのクリーチャーを破壊する」（エンドブリンガー・ドラグーン）：「そのクリーチャー」は攻撃されているクリーチャー
      .replace(/(このクリーチャーがクリーチャーを攻撃しているなら、|このクリーチャーがクリーチャーを攻撃する時、)そのクリーチャーを破壊する。/g, "$1攻撃されている相手のクリーチャーを破壊する。")
      .replace(/このクリーチャーの下のあるカード/g, "このクリーチャーの下にあるカード")
      // 「クリーチャーを1体選ぶ。そのクリーチャーと、同じ名前を持つ他のクリーチャーをすべて、バトルゾーンから持ち主の手札に戻す」（蓄積された魔力の渦）
      // 「バトルゾーンにあるクリーチャーを1体選ぶ。そのクリーチャーと、バトルゾーンにある同じ名前を持つクリーチャーをすべて、持ち主の手札に戻す」（連弾スパイラル）
      .replace(/(?:バトルゾーンにある)?クリーチャーを1体選ぶ。そのクリーチャーと、(?:バトルゾーンにある)?同じ名前を持つ(?:他の)?クリーチャーをすべて、(?:バトルゾーンから)?持ち主の手札に戻す。/g, "バトルゾーンにあるクリーチャーを1体選び、それと同じ名前のクリーチャーをすべて持ち主の手札に戻す。")
  );
}

// ---------- 本体で「手で処理」になった文 ----------
export function extra_b6(s0, ctx) {
  const s = String(s0 || "").trim();
  const steps = (ctx && Array.isArray(ctx.steps) && ctx.steps) || [];
  const prev = steps.length ? steps[steps.length - 1] : null;
  const has = (fn) => steps.some(fn);
  let m;
  // 「このカードを山札に加え、シャッフルする」（レイド・エントリー）：唱えている呪文をすぐ山札に加えてシャッフルし、そのあとメクレイドする（公式Q&A 2023.4.14）
  if (/^このカードを山札に加え(?:て)?、?シャッフルする。?$/.test(s)) return [{ k: "spellto", to: "deck", shuffle: true, target: "now", may: false, text: "この呪文を山札に加えてシャッフルする" }];
  // 「攻撃されている相手のクリーチャーを破壊する」（normB6 で直した文：エンドブリンガー・ドラグーン）：相手に頼む
  if (/^攻撃されている相手のクリーチャーを破壊する。?$/.test(s)) return [{ k: "oact", who: "opp", zone: "battle", n: 1, upTo: false, may: false, f: {}, tapf: null, to: "grave", atkTgt: true, cond: "攻撃されている相手のクリーチャー", text: "攻撃されている相手のクリーチャーを破壊する" }]; // 担当 silent：自分の攻撃先（atkTgt）を選んで破壊
  // 「このようにして、名前に《紫電》とあるドラゴンを自分の墓地に置いた場合、このクリーチャーをアンタップする」（超竜G・紫電・ドラゴン）：直前に下から墓地に置いたカード
  if ((m = s.match(/^このようにして、(.+?)を自分の墓地に置いた場合、このクリーチャーをアンタップする。?$/)) && has((y) => y.k === "pick" && y.from === "under" && y.to === "grave")) {
    const f = parseFilter(m[1]);
    if (!f.loose) {
      const g = ++gidB6;
      return [{ k: "if", c: { movedW: m[1], neg: false }, text: `${m[1]}を墓地に置いたなら`, g }, { k: "tapself", tap: false, may: false, ig: g }];
    }
  }
  // 「この会場にデュエ神さまがいれば、もう1枚引く」（デュエマの神店員 デュエ神さま）：会場のことなので答えてもらう
  if ((m = s.match(/^この会場に(.+?)がいれば、もう(\d+)枚引く。?$/))) {
    const g = ++gidB6;
    return [{ k: "ask", neg: false, text: `この会場に${m[1]}がいれば`, g }, { k: "draw", n: +m[2], may: false, upTo: false, ig: g }];
  }
  // 「このターンが自分のターンなら、ターンの残りをとばす」（夏だ！デュエル修業だ!!）
  if (/^このターンが自分のターンなら、ターンの残りをとばす。?$/.test(s)) {
    const g = ++gidB6;
    return [{ k: "if", c: { oppTurn: true, neg: true }, text: "このターンが自分のターンなら", g }, { k: "fxb4", op: "skipturn", text: "ターンの残りをとばす（そのターンの終わりの効果も起きない）", ig: g }];
  }
  // 覚醒：「このクリーチャーを《X》の方（側・ほう）に裏返す」（時空のハイド ジオ・マッチョ・覚醒竜機ボルバルザークJr.）
  // 「そうしたなら、このクリーチャーを《X》のほうに裏返す」（オプティマスプライムトレーラー）
  if ((m = s.match(/^(そうしたなら、|そうした場合、|そうしたら、)?このクリーチャーを《([^》]+)》(?:の(?:方|ほう)|側)に裏返(す|して召喚として扱う)。?$/))) return [{ k: "flipself", may: false, untap: false, name: m[2], ...(m[3] !== "す" ? { etb: true } : {}), text: `このクリーチャーを《${m[2]}》に裏返す`, ...(m[1] ? { ifPrev: true } : {}) }];
  // 「このクリーチャーと自分の手札と自分の墓地のカードをすべて山札に加えてシャッフルする」（散舞する世界 パシフィック R）
  if (/^このクリーチャーと自分の手札と自分の墓地のカードをすべて山札に加えてシャッフルする。?$/.test(s))
    return [
      { k: "self", to: "deck", bottom: false, may: false },
      { k: "all", from: "hand", to: "deck", bottom: false, may: false, f: {}, cond: "手札" },
      { k: "all", from: "grave", to: "deck", bottom: false, may: false, f: {}, cond: "カード" },
      { k: "shuffle" },
    ];
  // 「そうした場合、その無色クリーチャーをコストを支払わずに召喚する」（天頂のゼロ・エッグ）：直前に山札の下から墓地に置いたカード
  if ((m = s.match(/^そうした場合、その(.+?)をコストを支払わずに召喚する。?$/)) && has((y) => y.k === "deckbot" && y.to === "grave")) {
    const f = parseFilter(m[1]);
    if (!f.loose) return [{ k: "pick", from: "grave", n: 1, upTo: true, may: false, to: "battle", bottom: false, tap: false, f, onlyMoved: true, ifPrev: true, cond: `その${m[1]}（いま墓地に置いたもの）` }];
  }
  // 「（下にあるクリーチャーを表向きにして山札の上に置いてもよい。）そうした場合、そのクリーチャーをバトルゾーンに出す」（守護聖天タース・ケルケルヨ）
  if (/^そうした場合、そのクリーチャーをバトルゾーンに出す。?$/.test(s) && prev && prev.k === "pick" && prev.from === "under" && prev.to === "deck" && !prev.bottom)
    return [{ k: "pick", from: "deck", n: 1, upTo: true, may: false, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー" }, onlyMoved: true, ifPrev: true, cond: "山札の上に置いたクリーチャー" }];
  // 「（自分のシールドを1つ見る。）そのシールドカードをすべて表向きにしてもよい」（「諜報の名人」）
  if (/^そのシールドカードを(?:すべて)?表向きにしてもよい。?$/.test(s) && prev && prev.k === "pick" && prev.from === "shield" && prev.to === "view")
    return [{ k: "pick", from: "shield", n: 99, upTo: true, may: true, to: "flipup", f: {}, onlyMoved: true, cond: "見たシールド" }];
  // 「（自分のシールドからカードを1枚相手に選ばせる。）そのカードを見て、進化以外のクリーチャーであれば、バトルゾーンに出してもよい」（森獣妖精ポニーネイチャー）
  if (/^そのカードを見て、進化以外のクリーチャーであれば、バトルゾーンに出してもよい。?$/.test(s) && prev && prev.k === "pick" && prev.from === "shield" && prev.to === "view")
    return [{ k: "pick", from: "shield", n: 1, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", noEvo: true }, onlyMoved: true, cond: "見たシールド（進化以外のクリーチャー）" }];
  // 「（山札の上から1枚目を表向きにする／見る。）そのカードの名前に《白騎士》とあれば、そのカードを裏向きにし、新しいシールドとして自分のシールドゾーンに加えてもよい」（白騎士の守護者ステリオス）
  // 「そのカードが呪文であれば、相手に見せてから裏向きにして、新しいシールドとして自分シールドゾーンに加えてもよい」（絆の戦士ラプソディ）：加えなければ山札の上に戻す
  if (prev && prev.k === "look" && prev.n === 1) {
    let w = null;
    if ((m = s.match(/^そのカードの名前に《([^》]+)》とあれば、そのカードを裏向きにし、新しいシールドとして自分のシールドゾーンに加えてもよい。?$/))) w = { f: { name: m[1] }, cond: `名前に《${m[1]}》とあるカード` };
    else if ((m = s.match(/^そのカードが(.+?)であれば、相手に見せてから裏向きにして、新しいシールドとして自分の?シールドゾーンに加えてもよい。?$/))) {
      const f = parseFilter(m[1]);
      if (!f.loose) w = { f, cond: m[1] };
    }
    if (w) return [{ k: "pick", from: "look", n: 1, upTo: true, may: true, to: "shield", bottom: false, tap: false, f: w.f, cond: `${w.cond}（裏向きのまま新しいシールドに）` }, { k: "rest", to: "deck", bottom: false, shuffle: false, ordered: true }];
  }
  // 「このクリーチャーと攻撃しているクリーチャーを持ち主の手札に戻す」（ワダウザノミコト：ブロックした時）
  if (/^このクリーチャーと攻撃しているクリーチャーを持ち主の手札に戻す。?$/.test(s)) return [{ k: "self", to: "hand", bottom: false, may: false }, { k: "oact", who: "opp", zone: "battle", n: 1, upTo: false, may: false, to: "hand", f: {}, tapf: null, atkNow: true, cond: "攻撃している相手のクリーチャー", text: "攻撃している相手のクリーチャーを持ち主の手札に戻す" }]; // 担当 silent：atkNow
  // 「（山札の上から4枚を見る。）その中から1枚を手札に加え、残りを好きな順序で山札の上か下に置く」（ワダウザノミコト）：上に置くカードを選び、残りは下へ
  if ((m = s.match(/^その中から(\d+)枚を手札に加え、残りを好きな順序で山札の上か下に置く。?$/)) && ctx && ctx.src === "look")
    return [
      { k: "pick", from: "look", n: +m[1], upTo: false, may: false, to: "hand", bottom: false, tap: false, f: {}, cond: "" },
      { k: "pick", from: "look", n: 99, upTo: true, may: true, to: "deck", bottom: false, tap: false, f: {}, cond: "山札の上に置くカード（選ばなかった残りは山札の下）" },
      { k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true },
    ];
  // 「（自分の山札を見る。）その中から3枚選び、残りをすべて墓地に置き、その後、選んだ3枚を好きな順序で山札に置く」（黒神龍エンド・オブ・ザ・ワールド）
  if ((m = s.match(/^その中から(\d+)枚選び、残りをすべて墓地に置き、その後、選んだ\d+枚を好きな順序で山札に置く。?$/)))
    return [
      { k: "pick", from: "deck", n: +m[1], upTo: true, may: false, to: "sel", f: {}, cond: `山札に残すカード（${m[1]}枚。残りはすべて墓地へ）` },
      { k: "fxb6", op: "keepTop", text: `選んだ${m[1]}枚を山札に残し、残りをすべて墓地に置く` },
    ];
  // 「その後、こうして破壊した数だけ、カードを引き、手札からエグザイル・クリーチャーを出す」（神聖牙 US パンク）
  if ((m = s.match(/^その後、こうして破壊した数だけ、カードを引き、手札から(.+?)を出す。?$/)) && prev && prev.k === "pick" && prev.to === "grave" && prev.from === "battle") {
    const f = parseFilter(m[1]);
    if (!f.loose)
      return [
        { k: "draw", n: 1, may: false, upTo: false, per: { moved: true, w: "" } },
        { k: "pick", from: "hand", n: 1, dynN: { moved: true, w: "" }, upTo: true, may: false, to: "battle", bottom: false, tap: false, f, cond: `${m[1]}（破壊した数まで）` },
      ];
  }
  // 「こうして捨てた手札1枚につき、バトルゾーンにある「ブロッカー」を持つクリーチャーを1体選び、持ち主の手札に戻す」（封魔アンドロリウス）
  if ((m = s.match(/^こうして捨てた手札1枚につき、バトルゾーンにある(.+?)を1体選び、持ち主の手札に戻す。?$/)) && prev && prev.k === "pick" && prev.from === "hand" && prev.to === "grave") {
    const f = parseFilter(m[1]);
    if (!f.loose) return [{ k: "pick", from: "battle", n: 1, dynN: { moved: true, w: "" }, upTo: false, may: false /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, either: true, to: "hand", bottom: false, f, cond: `${m[1]}（捨てた枚数と同じ数）` }];
  }
  // 「その後、その枚数と同じ数の自分のクリーチャーをバトルゾーンから選ぶ」（メガ・ブラスター）：直前に墓地に置いた手札の枚数
  if (/^その後、その枚数と同じ数の自分のクリーチャーをバトルゾーンから選ぶ。?$/.test(s) && prev && prev.k === "pick" && prev.from === "hand")
    return [{ k: "pick", from: "battle", n: 1, dynN: { moved: true, w: "" }, upTo: true, may: false, to: "sel", f: { type: "クリーチャー" }, cond: "自分のクリーチャー（墓地に置いた枚数と同じ数）" }];
  // 「このクリーチャーは、こうしてマナゾーンに置いたカード1枚につきシールドをさらに1つブレイクする」（ドギラゴン・フォーエバー）
  if (/^このクリーチャーは、こうしてマナゾーンに置いたカード1枚につきシールドをさらに1つブレイクする。?$/.test(s) && prev && prev.k === "pick" && prev.to === "mana")
    return [{ k: "grant", target: "self", f: null, until: "turn", text: "このクリーチャーは、マナゾーンに置いたカード1枚につきシールドをさらに1つブレイクする", power: 0, kws: [], bplus: 0, dynPow: { per: { moved: true, w: "" }, n: 0, b: 1 } }];
  // 「そうしたら、その中から自分のマナゾーンにあるカードの枚数よりコストが小さいクリーチャーを1体出してもよい」（「K」-9＋9）：いまマナゾーンに置いたカードから
  if ((m = s.match(/^そうしたら、その中から自分のマナゾーンにあるカードの枚数よりコストが小さい(.*?クリーチャー)を1体出してもよい。?$/)) && prev && prev.k === "top" && prev.to === "mana") {
    const f = parseFilter(m[1]);
    if (!f.loose) return [{ k: "pick", from: "mana", n: 1, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: { ...f, manaLt: true }, onlyMoved: true, ifPrev: true, cond: `${m[1]}（いまマナゾーンに置いたカードのうち、コストがマナゾーンの枚数より小さいもの）` }];
  }
  // 「その中から名前に《ルピア》とある、自分の最大マナより小さいコストを持つクリーチャー1枚をバトルゾーンに出してもよい」（ボルシャック・サンライト・NEX）
  if ((m = s.match(/^その中から名前に《([^》]+)》とある、自分の最大マナより小さいコストを持つクリーチャー1枚をバトルゾーンに出してもよい。?$/)) && ctx && ctx.src === "look")
    return [{ k: "pick", from: "look", n: 1, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: { name: m[1], type: "クリーチャー", manaLt: true }, cond: `名前に《${m[1]}》とある、コストが最大マナより小さいクリーチャー` }];
  // 「（下にある呪文を1枚墓地に置いてもよい。）その呪文が自分のマナゾーンにあるカードの枚数以下のコストであれば、コストを支払わずに唱えてもよい」（氷牙要塞クランヴィアV世）
  if (/^その呪文が自分のマナゾーンにあるカードの枚数以下のコストであれば、コストを支払わずに唱えてもよい。?$/.test(s) && prev && prev.k === "pick" && prev.to === "grave")
    return [{ k: "pick", from: "grave", n: 1, upTo: true, may: true, to: "cast", bottom: false, tap: false, f: { type: "呪文", dynMax: "mana" }, onlyMoved: true, ifPrev: true, cond: "墓地に置いた呪文（コストがマナゾーンの枚数以下）" }];
  // 「（山札の上から1枚目を表向きにする。）そのカードのコストが、自分のマナゾーンの枚数以下なら、コストを支払わずに使ってもよい」（完全神核トリノ・アトム）
  if (/^そのカードのコストが、?自分のマナゾーンの枚数以下なら、コストを支払わずに使ってもよい。?$/.test(s) && prev && prev.k === "look" && prev.n === 1)
    return [{ k: "pick", from: "look", n: 1, upTo: true, may: true, to: "cast", bottom: false, tap: false, f: { dynMax: "mana" }, cond: "表向きにしたカード（コストがマナゾーンの枚数以下）" }];
  // 続く「そのカードのコストが自分のマナゾーンの枚数より大きい場合、または、使わない場合、そのカードをマナゾーンに置く」：使わなかった（残った）カードをマナゾーンへ
  if (/^そのカードのコストが自分のマナゾーンの枚数より大きい場合、または、使わない場合、そのカードをマナゾーンに置く。?$/.test(s) && prev && prev.k === "pick" && prev.from === "look" && prev.to === "cast")
    return [{ k: "rest", to: "mana", bottom: false, shuffle: false, ordered: false }];
  // 「その中から水の、侵略者、???またはジ・アンサーをすべて手札に加え、それ以外をランダムな順番で山札の一番下に置く」（侵略者 ランドショルド）
  if (/^その中から水の、侵略者、\?\?\?またはジ・アンサーをすべて手札に加え、それ以外をランダムな順番で山札の一番下に置く。?$/.test(s) && ctx && ctx.src === "look")
    return [
      { k: "pick", from: "look", n: 99, upTo: false, may: false, to: "hand", bottom: false, tap: false, f: { any: [{ civ: ["水"] }, { word: "侵略者" }, { word: "???" }, { word: "ジ・アンサー" }] }, cond: "水のカード・侵略者・???・ジ・アンサー（すべて）" },
      { k: "rest", to: "deck", bottom: true, shuffle: true, ordered: false },
    ];
  // 「こうして表向きにした、呪文以外のカードをすべて山札に加えてシャッフルし、その後、その3枚の呪文をコストを支払わずに唱える」（甲型龍帝式 キリコ3）
  if ((m = s.match(/^こうして表向きにした、呪文以外のカードをすべて山札に加えてシャッフルし、その後、その(\d+)枚の呪文をコストを支払わずに唱える。?$/)) && prev && prev.k === "until")
    return [
      { k: "fxb6", op: "restExcept", text: "表向きにした呪文以外のカードを山札に加えてシャッフルする" },
      { k: "pick", from: "look", n: +m[1], upTo: true, may: false, to: "cast", bottom: false, tap: false, f: { type: "呪文" }, onlyMoved: true, cond: "表向きにした呪文（コストを支払わずに唱える）" },
      { k: "fxb6", op: "backTop", text: "唱えられなかった呪文を、めくった順に山札の上へ戻す" }, // Q&A 37117
    ];
  // 「AC−（ブロックされなかった時、）このクリーチャーよりパワーの小さいクリーチャーを1体、バトルゾーンから持ち主の手札に戻してもよい」（シンカイドウザン）
  if (/^このクリーチャーよりパワーの小さいクリーチャーを1体、バトルゾーンから持ち主の手札に戻してもよい。?$/.test(s))
    return [{ k: "pick", from: "battle", n: 1, upTo: true, may: true, either: true, to: "hand", bottom: false, f: { type: "クリーチャー", dyn: { srcPower: true, key: "pmax", add: -1 } }, cond: "このクリーチャーよりパワーの小さいクリーチャー" }];
  // 進化：「このクリーチャーから進化できる（コスト6以下の）〜を1体、自分の（手札・墓地・マナゾーン）からこのクリーチャーの上に置いてもよい」（グラスパー・至高の邪騎 スベルニル・未来王龍 モモキングJO）
  if ((m = s.match(/^このクリーチャーから進化できる、?(.+?)を1体、自分の(手札|墓地|マナゾーン)からこのクリーチャーの上に置(く|いてもよい)。?$/))) {
    const f0 = parseFilter(m[1]);
    if (!f0.loose) {
      const f = f0.any || f0.type === "進化" ? f0 : { ...f0, any: [{ type: "進化" }, { word: "NEO" }] };
      return [{ k: "pick", from: { 手札: "hand", 墓地: "grave", マナゾーン: "mana" }[m[2]], n: 1, upTo: true, may: m[3] !== "く", to: "battle", evoOnSrc: true, f, cond: `${m[1]}（このクリーチャーの上に置く：進化できるものを選ぶ）` }];
    }
  }
  // 「バトルゾーンにあるクリーチャーを1体選び、それと同じ名前のクリーチャーをすべて持ち主の手札に戻す」（normB6 で直した文：蓄積された魔力の渦・連弾スパイラル）
  if (/^バトルゾーンにあるクリーチャーを1体選び、それと同じ名前のクリーチャーをすべて持ち主の手札に戻す。?$/.test(s))
    return [
      { k: "pick", from: "battle", n: 1, upTo: false, may: false /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, either: true, to: "hand", bottom: false, f: { type: "クリーチャー" }, cond: "クリーチャー" },
      { k: "fxb6", op: "sameName", text: "選んだクリーチャーと同じ名前のクリーチャーをすべて、持ち主の手札に戻す" },
    ];
  return null;
}

// ---------- 手順を処理する（SoloPlay.jsx の runStep から） ----------
// api：{ s0, cur, vs, oppSnap, change, flash, place, shuffle, vsOact, isCreature }
export function fxb6Run(x, api) {
  const s0 = api.s0;
  const moved = ((api.cur && api.cur.moved) || []).filter((id) => s0.cards[id]);
  switch (x.op) {
    case "sameName": {
      // 選んだクリーチャー（自分のものは moved、相手のものは対戦で選んだ名前 oNames）と同じ名前のクリーチャーを、すべて持ち主の手札に戻す
      const name = moved.length && s0.z.hand.includes(moved[0]) ? s0.cards[moved[0]].n : (api.cur && api.cur.oNames && api.cur.oNames[0]) || null;
      if (!name) return api.flash(`${x.text}：選んだクリーチャーの名前がわからないので、手で処理してください`, 3500), [];
      const mine = s0.z.battle.filter((id) => s0.cards[id].up !== false && s0.cards[id].n === name && s0.cards[id].c && api.isCreature(s0.cards[id].c));
      if (mine.length) api.change(`効果：《${name}》と同じ名前の自分のクリーチャー${mine.length}体を手札に戻す`, (s) => mine.forEach((id) => api.place(s, id, "hand")));
      if (api.vs && api.oppSnap) {
        const ns = api.selNames ? api.selNames([name]) : [name], has = (api.oppSnap.battle || []).some((b) => b && (ns.includes(b.n) || (b.gn || []).some((g) => ns.includes(g))));
        if (has) api.vsOact({ k: "oact", who: "all", zone: "battle", n: 99, upTo: false, may: false, to: "hand", f: { type: "クリーチャー" }, nameIn: api.selNames ? api.selNames([name]) : [name], tapf: null, cond: `《${name}》`, text: `《${name}》と同じ名前のクリーチャーをすべて、持ち主の手札に戻す` });
      } else if (!api.vs) api.flash(`相手の《${name}》も、すべて持ち主の手札に戻ります`, 3000);
      return [];
    }
    case "backTop": {
      const rest = [...s0.z.look];
      if (!rest.length) return [];
      const od = moved.filter((id) => rest.includes(id)), l = [...od, ...rest.filter((id) => !od.includes(id))];
      api.change(`効果：唱えられなかった${l.length}枚を山札の上へ戻す`, (s) => {
        s.z.look = [];
        l.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false, tap: false }));
        s.z.deck = [...l, ...s.z.deck];
      });
      return [];
    }
    case "restExcept": {
      // 見ているカードのうち、こうして表向きにしたカード（moved）以外を山札に加えてシャッフルする
      const rest = s0.z.look.filter((id) => !moved.includes(id));
      if (!rest.length) return [];
      api.change(`効果：表向きにした${rest.length}枚（呪文以外）を山札に加えてシャッフル`, (s) => {
        s.z.look = s.z.look.filter((id) => !rest.includes(id));
        rest.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false, tap: false }));
        s.z.deck = api.shuffle([...s.z.deck, ...rest]);
      });
      return [];
    }
    case "keepTop": {
      // 山札のうち、選んだカード（moved）だけを残し（選んだ順に上から）、残りをすべて墓地へ。順番を変えたいときは手で直す
      const keep = moved.filter((id) => s0.z.deck.includes(id));
      const rest = s0.z.deck.filter((id) => !keep.includes(id));
      if (!rest.length) return [];
      api.change(`効果：山札のカードを${keep.length}枚残し、残り${rest.length}枚を墓地へ`, (s) => {
        rest.forEach((id) => api.place(s, id, "grave"));
        const back = s.z.deck.filter((id) => !keep.includes(id)); // Q&A 41288：墓地に置くかわりに山札へ戻ったカード（《フォーエバー・プリンセス》など。前は消えていた）
        s.z.deck = back.length ? s.z.deck.slice() : keep.slice();
      });
      return [];
    }
    default:
      api.flash(`${x.text || "効果"}：手で処理してください`, 3000);
      return [];
  }
}
