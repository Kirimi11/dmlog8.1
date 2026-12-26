// 追加の読み取り（担当 b・2回目）：誘発のきっかけの書き方をそろえる・他のクリーチャーが破壊された時などの watcher
// effects.js の cleanText の最後に normB3 を通す。watcher は SoloPlay.jsx から使う
import { fcText } from "./fc.js"; // 全カード点検
import { parseBody, cleanText, parseFilter, parseSentence2 } from "../effects.js";

const linesOf = (card) =>
  card && card.e
    ? cleanText(card.e)
        .split("\n")
        .map((l) => l.replace(/^\s*[■●]\s*/, "").trim())
        .filter(Boolean)
    : [];
let gidB3 = 900000; // 条件（if）の手順のグループの番号（effects.js の gid と重ならないように大きい数から）
const okSteps = (st) => st && st.length && !st.some((y) => y.k === "manual");

// ---------- 言い回しの違いをそろえる（cleanText の最後） ----------
export function normB3(t) {
  return (
    String(t || "")
      // 「各ターン、このクリーチャーがはじめてバトルに勝った時、」→ そのターンに1度だけ（c の【ONCE】の印）
      .replace(/(^|\n)(\s*)各ターン、このクリーチャーが(?:はじめて|初めて|最初に)バトルに勝った時、/g, "$1$2このクリーチャーがバトルに勝った時、【ONCE:bwin】")
      // 行頭の「バトルに勝った時、」（このクリーチャーが、の省略）
      .replace(/(^|\n)(\s*)バトルに勝った時、/g, "$1$2このクリーチャーがバトルに勝った時、")
      // 「このクリーチャーがバトルに勝った時、アンタップする」（目的語の省略）
      .replace(/(このクリーチャーがバトルに勝った時、(?:【ONCE:bwin】)?)アンタップする。/g, "$1このクリーチャーをアンタップする。")
      // 「〜パワーは+N000される」→「パワーを+N000する」の形（パワーの数を読めるように）は parseGrant 側で読む
      .replace(/(^|\n)(\s*)各ターン、このクリーチャーが(?:はじめて|初めて|最初に)攻撃する時、/g, "$1$2各ターン、このクリーチャーがはじめて攻撃する時、")
      // 「各ターン、初めて自分の〜が攻撃する時」（初めて → はじめて。c の allyAtkWatchers の形）
      .replace(/(^|\n)(\s*)各ターン、初めて自分の/g, "$1$2各ターン、はじめて自分の")
      // 行頭の「バトルゾーンに出た時、」「バトルゾーンを離れた時、」（このクリーチャーが、の省略）。「自分のターン開始時」はターンのはじめに
      .replace(/(^|\n)(\s*)バトルゾーンに出た時、または自分のターン(?:開始時|のはじめに)、/g, "$1$2このクリーチャーが出た時、または自分のターンのはじめに、")
      .replace(/(^|\n)(\s*)バトルゾーンに出た時、(?=または(?:自分の他の|相手が|自分が))/g, "$1$2このクリーチャーが出た時、")
      .replace(/(^|\n)(\s*)バトルゾーンを離れた時、/g, "$1$2このクリーチャーが離れた時、")
      // レインボーナス：条件（多色クリーチャーがあれば）は本文にあるので、ラベルを外す
      .replace(/(^|\n)(\s*)レインボーナス\s*[:：]\s*(?=(?:各ターン、|自分の)[^\n]*?時、[^\n]*?多色クリーチャーがあれば)/g, "$1$2")
      // マナ武装N：破壊された時、（条件は本文にある）
      .replace(/(^|\n)(\s*)マナ武装\s*\d+\s*[:：]\s*破壊された時、(?=[^\n]*?マナゾーンに[^\n]*?あれば)/g, "$1$2このクリーチャーが破壊された時、")
      // 「〜クリーチャーすべてを、持ち主の〜」→「〜クリーチャーをすべて、持ち主の〜」（ガルクライフ・ドラゴン）
      .replace(/(?<!パワー\d+の)クリーチャーすべてを、持ち主の(墓地|手札|マナゾーン)/g, "クリーチャーをすべて、持ち主の$1")
      // 「このクリーチャーが自分の山札から墓地に置かれた時、バトルゾーンに出す」（アロガント・アウェイン：目的語の省略）
      .replace(/(このクリーチャーが(?:自分の)?山札から(?:自分の)?墓地に置かれた時、)バトルゾーンに出す。/g, "$1このクリーチャーを自分の墓地からバトルゾーンに出す。")
      // 「〜てよい」（「も」が抜けている）→「〜てもよい」
      .replace(/(加え|戻し|置い|出し|引い|捨て|唱え)てよい(?=[。、])/g, "$1てもよい")
      // 「〜時、そのターン中、〜（は攻撃することができない／誰も〜を使えない）」→「このターン、〜」（巡霊者ミ・アモーレ・無双恐皇ガラムタ）
      .replace(/(時、)そのターン中、(?=(?:他のクリーチャー|誰も)[^。\n]*(?:できない|使えない)。)/g, "$1このターン、")
      .replace(/(このターン、他のクリーチャーは)攻撃することができない。/g, "$1攻撃できない。")
      // 「相手のクリーチャーが攻撃する時、可能ならクリーチャーを攻撃する」は常在の攻撃の制限（mustAtkCrB3）。攻撃する時の誘発にはしない
      .replace(/(^|\n)(\s*)相手のクリーチャーが攻撃する時、可能(?:なら|であれば)、?クリーチャーを攻撃する。/g, "$1$2相手のクリーチャーは、可能ならクリーチャーを攻撃する。")
      // 「そのあと、山札をシャッフルする」（閃光の伝道師ラグナ）
      .replace(/。そのあと、/g, "。その後、")
      // 見たカードの振り分けの書き方（無敵死神ヘックスペイン・センシング・ドラグーン）
      .replace(/(上から3枚を見る。)そのうち1枚を墓地に、1枚をマナゾーンに置き、1枚を手札に加える。/g, "$1その中から1枚を墓地に置き、1枚をマナゾーンに置き、残りを手札に加える。")
      .replace(/そのうちの1枚を山札の一番上に裏向きにして置き、残りを墓地に置く。/g, "その中から1枚を山札の一番上に置き、残りを墓地に置く。")
      // 「カードが表向きで自分のシールドゾーンに置かれた時」（effects.js の shieldWatchers の形）
      .replace(/(^|\n)(\s*)カードが表向きで自分のシールドゾーンに置かれた時、/g, "$1$2カードが自分のシールドゾーンに表向きで置かれた時、")
      // 「各ターン、自分が1枚目の呪文を唱えた時」→ そのターンはじめて呪文を唱えた時（c の【ONCE:cast】）
      .replace(/(^|\n)(\s*)各ターン、自分が1枚目の呪文を唱えた時、/g, "$1$2各ターン、自分がはじめて呪文を唱えた時、")
  );
}

// ---------- 他のクリーチャーが破壊された時 ----------
// 「（他の）クリーチャーが破壊された時、〜」「各ターン、はじめてクリーチャーが破壊された時、〜」「各ターン、はじめて相手のクリーチャーが破壊された時、〜」
// どちらのプレイヤーのクリーチャーでも誘発する（相手の、は相手のものだけ）
// → [{ once（そのターンはじめての1回だけ）, other（このクリーチャー以外）, opp（相手のクリーチャーだけ）, text, steps }]
export function destroyWatchersB3(card) {
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(/^(?:レインボーナス\s*[:：]\s*)?(各ターン、?(?:はじめて|初めて))?(相手の)?(他の)?クリーチャーが破壊された時、(.+)$/);
    if (!m) continue;
    const [, once, opp, other, body] = m;
    // 「相手のクリーチャーが破壊された時」（各ターン、のないもの）は fx/e.js の oppLossWatchers が読む
    if (opp && !once) continue;
    if (/それ|同じ|他に|リンク/.test(body) || (/その(?:クリーチャー|カード)/.test(body) && !/選ぶ。そのターン、そのクリーチャー/.test(body))) continue;
    const steps = parseBody(body.replace(/^自分は/, ""));
    if (!okSteps(steps)) continue;
    out.push({ once: !!once, other: !!other, opp: !!opp, text: l, steps });
  }
  return out;
}

// ---------- 各ターン、自分のN体目のクリーチャーが出た時 ----------
// 「各ターン、自分の2体目のクリーチャーが出た時、〜」（ヨビニオン・マルルなど）
// → [{ nth（このターンに出た自分のクリーチャーの何体目か）, text, steps }]。「それより（そのクリーチャーより）コストが小さい〜」は出たクリーチャーと比べる（ltThat）
export function enterNthB3(card) {
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(/^各ターン、自分の(\d+)体目のクリーチャーが(?:バトルゾーンに)?出た時、(.+)$/);
    if (!m) continue;
    const steps = parseBody(m[2]);
    if (!okSteps(steps)) continue;
    steps.forEach((y) => {
      const lm = y.k === "pick" && typeof y.cond === "string" && y.cond.match(/^(?:それ|そのクリーチャー)よりコストが小さい(.+)$/);
      if (lm) y.f = { ...parseFilter(lm[1]), ltThat: true };
    });
    if (steps.some((y) => y.k === "pick" && y.f && y.f.loose)) continue;
    out.push({ nth: +m[1], text: l, steps });
  }
  return out;
}

// ---------- 各ターン、はじめてカードが自分の墓地から離れた時 ----------
// → [{ text, steps }]（続く「▶」の行は「次のうちいずれか1つを選ぶ」の選択肢）。SoloPlay はそのターンはじめて自分の墓地からカードが離れた時だけ使う
export function graveLeaveB3(card) {
  const out = [];
  const ls = linesOf(card);
  for (let i = 0; i < ls.length; i++) {
    const m = ls[i].match(/^各ターン、?(?:はじめて|初めて)カードが自分の墓地から離れた時、(.+)$/);
    if (!m || /そうしなければ|それ|そのカード/.test(m[1])) continue;
    const opts = [];
    for (let j = i + 1; j < ls.length && /^[▶►]/.test(ls[j]); j++) opts.push(ls[j].replace(/^[▶►]\s*/, ""));
    let steps;
    const mm = m[1].match(/^次のうちいずれか(\d+)つを選ぶ。?$/);
    if (mm && opts.length) {
      const options = opts.map((o) => ({ text: o, steps: parseBody(o) }));
      if (options.some((o) => !okSteps(o.steps))) continue;
      steps = [{ k: "modes", n: +mm[1], text: m[1], options }];
    } else steps = parseBody(m[1]);
    if (!okSteps(steps)) continue;
    out.push({ text: ls[i], steps });
  }
  return out;
}

// ---------- カードが自分のシールドゾーンから離れた時（fx/e.js の shieldLeaveWatchers が読まない書き方） ----------
// 「カードが自分のシールドゾーンから離れた時、〜」（極限右神 オメガ・ウィリデ・ゴルギーニ）・「各ターンに1度、カードが自分のシールドゾーンを離れた時、〜」（霊騎ガルテオ）
// → [{ text, steps, once }]（shieldLeaveWatchers と同じ形。SoloPlay で続けて使う）
export function shieldLeaveB3(card) {
  const out = [];
  if (!card || !card.e) return out;
  for (const l0 of fcText(String(card.e).normalize("NFKC")).split("\n")) {
    const l = l0.replace(/^\s*[■●]\s*/, "").trim();
    const m = l.match(/^(各ターンに1度、)?カードが自分のシールドゾーン(から|を)離れた時、(.+)$/);
    if (!m || (!m[1] && m[2] === "を")) continue;
    const steps = parseBody(m[3].replace(/（[^（）]*）|\([^()]*\)/g, ""));
    if (okSteps(steps)) out.push({ text: l, steps, once: !!m[1] });
  }
  return out;
}

// ---------- 文の読み取り（parseSentence が「手で処理」にした文） ----------
// per の { b3: "bothCr" }（両方のバトルゾーンのクリーチャーの数）・{ b3: "races", ex }（自分のクリーチャーの種族の数）は SoloPlay の perCount で数える
export function extra_b3(s0, ctx) {
  const s = String(s0 || "").trim();
  let m;
  // 「バトルゾーンにあるクリーチャー1体につき1枚、カードを引く」（パーロックの宝物庫）：どちらのクリーチャーも数える
  if ((m = s.match(/^バトルゾーンにあるクリーチャー1体につき(?:1枚、カードを|、カードを1枚)引(く|いてもよい)。?$/))) return [{ k: "draw", n: 1, per: { b3: "bothCr" }, may: m[1] !== "く" }];
  // 「バトルゾーンにある自分の、ミステリー・トーテム以外の種族1種類につき1枚、カードを引いてもよい」（口寄の化身）
  if ((m = s.match(/^バトルゾーンにある自分の、?(?:([^、。]+?)以外の)?種族1種類につき(?:1枚、カードを|、カードを1枚)引(く|いてもよい)。?$/))) return [{ k: "draw", n: 1, per: { b3: "races", ex: m[1] || "" }, may: m[2] !== "く" }];
  // 「バトルゾーンにあるサバイバーの数と同じ枚数のカードを引いてもよい」（ゼータ・トゥレイト）・「バトルゾーンにある《漢》と名前にあるカード1枚につき、カードを1枚引いてもよい」（The レー漢）：どちらのバトルゾーンも数える
  if ((m = s.match(/^バトルゾーンにある(?:([^、。]+?)の数と同じ枚数のカードを|(.+?)(?:1枚|1体)につき、カードを1枚)引(く|いてもよい)。?$/))) {
    const w = (m[1] || m[2]).replace(/^《([^》]+)》と名前にあるカード$/, "名前に《$1》とあるカード");
    if (!/自分|相手|の数|につき/.test(w) && !parseFilter(w).loose) return [{ k: "draw", n: 1, per: { b3: "both", w }, may: m[3] !== "く" }];
  }
  // 「バトルゾーンにある自分のカードの文明ひとつにつき、カードを1枚引く」（エナジー・ステッキ）
  if ((m = s.match(/^バトルゾーンにある自分のカードの文明(?:ひとつ|1つ)につき、カードを1枚引(く|いてもよい)。?$/))) return [{ k: "draw", n: 1, per: { b3: "civB" }, may: m[1] !== "く" }];
  // 「そのうちの1枚をマナゾーンに置き、残りを山札の上または下に置く」（「大親分、ここにあり！」）
  if ((m = s.match(/^(?:そのうちの|その中から)(\d+)枚を(マナゾーン|手札|墓地)に(?:置き|加え)、残りを山札の上または下に置く。?$/)))
    return [
      { k: "pick", from: "look", n: +m[1], upTo: false, may: false, to: { マナゾーン: "mana", 手札: "hand", 墓地: "grave" }[m[2]], bottom: false, tap: false, f: {}, cond: "" },
      { k: "modes", n: 1, text: "残りを山札の上または下に置く", options: [{ text: "山札の上に置く", steps: [{ k: "rest", to: "deck", bottom: false, shuffle: false }] }, { text: "山札の下に置く", steps: [{ k: "rest", to: "deck", bottom: true, shuffle: false }] }] },
    ];
  // 「そのターン中、すでに自分の他のクリーチャーがバトルゾーンに出ていれば、〜」（スリップ尖車 スピンクル）：このターンに出た自分の他のクリーチャーがいるか
  if ((m = s.match(/^そのターン中、すでに自分の他のクリーチャーがバトルゾーンに出ていれば、(.+)$/))) {
    const rest = parseBody(m[1]);
    if (okSteps(rest)) {
      const g = ++gidB3;
      return [{ k: "if", c: { entT: "クリーチャー", other: true, min: 1 }, text: "このターンに自分の他のクリーチャーが出ていれば", g }, ...rest.map((x) => ({ ...x, ig: g }))];
    }
  }
  // 「（山札の上から1枚目を見る。）それが呪文なら唱えてもよい」（ハタモチ・チュリス）：見ているカードが呪文なら、コストを支払わずに唱える
  if (/^それが呪文な(?:ら|らば)、?(?:コストを支払わずに)?唱えてもよい。?$/.test(s)) return [{ k: "pick", from: "look", n: 1, upTo: true, may: true, to: "cast", f: { type: "呪文" }, cond: "呪文（コストを支払わずに唱える）" }];
  // 「クリーチャーを1体選んでもよい。」（続く「そのクリーチャー」への効果の対象）：「選ぶ」と同じく、対象を覚えておく
  if (/^(?:バトルゾーンにある)?クリーチャーを1体選んでもよい。?$/.test(s)) {
    const y = parseSentence2("クリーチャーを1体選ぶ。", ctx);
    if (y && y.length === 1 && y[0].k === "note") return [{ ...y[0], text: y[0].text.replace(/選ぶ。$/, "選んでもよい。") }];
  }
  // 「バトルゾーンにあるパワー1000のクリーチャーすべてを、持ち主の墓地に置く」（マグマティラノス）：パワーがちょうど N のクリーチャー
  if ((m = s.match(/^バトルゾーンにあるパワー(\d+)のクリーチャー(?:すべてを|をすべて)、持ち主の墓地に置く。?$/))) {
    const y = parseSentence2(`バトルゾーンにあるパワー${m[1]}以上のクリーチャーをすべて、持ち主の墓地に置く。`, ctx);
    if (y && y.length && y.every((z) => z.f && z.f.pmin === +m[1]))
      return y.map((z) => ({ ...z, f: { ...z.f, pmax: +m[1] }, cond: `パワー${m[1]}のクリーチャー`, ...(z.text ? { text: z.text.replace(`パワー${m[1]}以上の`, `パワー${m[1]}の`) } : {}) }));
  }
  // 「バトルゾーンにあるパワー3000以下の自分のクリーチャーを1体選び、自分の墓地に置く」（毒煙虫ポイズン・ワーム）
  if ((m = s.match(/^バトルゾーンにある(パワー\d+以下|コスト\d+以下)の自分のクリーチャーを(\d+)体選び、自分の墓地に置く。?$/))) {
    const y = parseSentence2(`自分の${m[1]}のクリーチャーを${m[2]}体選び、墓地に置く。`, ctx);
    if (y && y.length && !y.some((z) => z.k === "manual")) return y;
  }
  // 「バトルゾーンにあるクリーチャーを1体選び、持ち主の手札に戻してよい」（アクア・バウンサー：「もよい」の「も」が抜けている）
  if (/てよい。?$/.test(s) && !/てもよい/.test(s)) {
    const y = parseSentence2(s.replace(/てよい(。?)$/, "てもよい$1"), ctx);
    if (y && y.length && !y.some((z) => z.k === "manual")) return y;
  }
  return null;
}

// ---------- 「相手のクリーチャーが攻撃する時、可能ならクリーチャーを攻撃する」 ----------
// 相手のクリーチャーは、クリーチャーを攻撃できるならプレイヤーを攻撃できない（BUCKET-化決闘372 など）。対戦の盤面の印（mc）にして、相手の画面で攻撃先を決める
// （normB3 が「相手のクリーチャーは、可能ならクリーチャーを攻撃する。」に直すので、攻撃する時の誘発にはしない）
// shN：自分のシールドの数。渡すと「革命2−自分のシールドが2つ以下なら、相手のクリーチャーは、可能ならクリーチャーを攻撃する」（爆革命 グレンモルト）も読む（前は効いていなかった）
export function mustAtkCrB3(card, shN) {
  if (!card || !card.e) return false;
  if (shN != null) { const m = String(card.e).normalize("NFKC").match(/(?:^|\n)\s*革命\d+[^\n]{0,2}自分のシールドが(\d+)つ以下なら、?相手のクリーチャーは、?可能(?:なら|であれば)、?クリーチャーを攻撃する/); if (m && shN <= +m[1]) return true; }
  return [card, ...(card.b || [])].some((f) => f && f.e && /クリーチャー/.test(f.t || "クリーチャー") && /(?:^|\n)\s*相手のクリーチャー(?:が(?:自分を)?攻撃する時、|は、)可能(?:なら|であれば)、?(?:自分の)?クリーチャーを攻撃する。?\s*(?:\n|$)/ /* 担当 常在2：最終覇音 ワールド無法松「相手のクリーチャーが自分を攻撃する時、可能なら自分のクリーチャーを攻撃する」 */.test(String(f.e).normalize("NFKC")));
}
