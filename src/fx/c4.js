// 追加の文の読み取り（担当 c・3回目）
// normC4：cleanText の最後（normC3 の中）で、読める書き方に言いかえる
// extra_c4：本体で「手で処理」になった文を手順にする（extra_c3 から呼ぶ）
// oppEnterC4 / oppEnterC4Run：相手のクリーチャーが「召喚以外の方法で」「コストを支払わずに」「手札以外から」などで出た時（対戦）
import { normGC } from "./gc.js"; // 全カード点検（担当 gc）
import { fcText, BATUDA_FC, batudaFC } from "./fc.js"; // 全カード点検
import { parseFace, parseFilter } from "../effects.js";
import { civsOf } from "../deckrules.js";
import { bzCivs } from "./twin.js"; // 担当 twin
import { normC5, extra_c5 } from "./c5.js";
import { freeDrawC4PJ } from "./pJ.js"; // 12-24 環境J

const body = (t) => parseFace(t.endsWith("。") ? t : t + "。", "spell").steps || [];
const hasMan = (st) => JSON.stringify(st || []).includes('"k":"manual"');

// ---------- 言いかえ ----------
const CIVS = "(?:光|水|闇|火|自然)";
const civOr = (w) => w.match(/光|水|闇|火|自然/g).join("または");
export function normC4(t) {
  return (
    normC5(String(t || "")) // 担当 c（4回目）の言いかえ
      // 「（自分の）水、闇、火、または自然のクリーチャーを召喚した時、あるいは、（自分の）水、闇、火、または自然の呪文を唱えた時、〜」（彩空の精霊フォルテイン・彩大闘機マックスガイザー）
      // → 召喚によって出た時（enterWatchers）と、呪文を唱えた時（【SPF】）の2行に分ける
      .replace(new RegExp(`(^|\\n)(\\s*)(?:自分の)?(${CIVS}(?:、${CIVS})*、?または${CIVS})のクリーチャーを召喚した時、あるいは、(?:自分の)?(${CIVS}(?:、${CIVS})*、?または${CIVS})の呪文を唱えた時、([^\\n]+)`, "g"), (m0, a, b, c1, c2, x) => `${a}${b}自分の${civOr(c1)}のクリーチャーが召喚によって出た時、${x}\n${b}自分が呪文を唱えた時、【SPF:${c2}の呪文】${x}`)
      // 「相手のクリーチャーが自分または自分のクリーチャーを攻撃する時」（逆転兵ウインドアックス）＝相手のクリーチャーが攻撃する時
      .replace(/(^|\n)(\s*)相手のクリーチャーが自分または自分のクリーチャーを攻撃する時、/g, "$1$2相手のクリーチャーが攻撃する時、")
      // 行の頭の「相手プレイヤーを攻撃する時、攻撃の後、このクリーチャーを破壊する」（黒神龍ジョブヴェール・ゾルヴェール）→ このクリーチャーが相手プレイヤーを攻撃する時
      .replace(/(^|\n)(\s*)相手プレイヤーを攻撃する時、/g, "$1$2このクリーチャーが相手プレイヤーを攻撃する時、")
      // 「次の自分のターンのはじめまで自分のクリーチャーは破壊されない」（読点がない）
      .replace(/次の自分のターンのはじめまで自分のクリーチャーは/g, "次の自分のターンのはじめまで、自分のクリーチャーは")
      // 「自分の進化ではないサイバーを好きな数、バトルゾーンから手札に戻してもよい」（超電磁トワイライトΣ）
      //  「その後、こうして戻したクリーチャー1体につき、進化ではないサイバー・クリーチャーを1体、自分の手札から出してもよい」は戻した数まで出す（【C4:PERMV】）
      .replace(/(自分の[^、。\n]{1,20}?)を好きな数、バトルゾーンから手札に戻してもよい。その後、こうして戻したクリーチャー1体につき、([^、。\n]+?)を1体、自分の手札から出してもよい。/g, "【C4:PERMV:$1:$2】。")
      // 「自分の他のオラクル、アンノウン、またはゼニスが出た時」（聖邪のサトリ バジル）→「〜または〜または〜」（enterWatchers で読む）
      .replace(/(^|\n)(\s*)自分の(他の)?([ァ-ヴー・]+)、([ァ-ヴー・]+)、または([ァ-ヴー・]+)が出た時、/g, "$1$2自分の$3$4または$5または$6が出た時、")
      // 「自分のドラゴン（メカ）が攻撃またはブロックした時、〜」（蒼華の精霊龍 ラ・ローゼ・ブルエ・聖沌大忍者 シキソクゼック）→ 攻撃する時の行と、ブロックした時の行に分ける
      .replace(/(^|\n)(\s*)自分の(ドラゴン|メカ)が攻撃またはブロックした時、([^\n]+)/g, (m0, a, b, w, x) => `${a}${b}自分の${w === "メカ" ? "メカ・クリーチャー" : w}が攻撃する時、${x}\n${b}自分の${w}がブロックした時、${x}`)
      // 相手は1人（2人対戦）：「相手1人につき」「相手プレイヤー1人につき、その相手の〜」「自分より手札が多い相手1人につき」
      .replace(/相手(?:プレイヤー)?1人につき、その相手の/g, "相手の")
      .replace(/(^|[、。\n]|時、)相手1人につき、?(?!パワー)/g, "$1")
      .replace(/自分より(手札|シールドの数)が多い相手(?:プレイヤー)?1人につき、/g, (m0, w) => `相手の${w === "手札" ? "手札" : "シールド"}が自分より多ければ、`)
      .replace(/マナゾーンのカードが自分のより多い相手1人につき1枚、/g, "相手のマナゾーンのカードが自分より多ければ、")
      // 「誰かが呪文を唱えた時、〜」（日輪の守護者ソル・ガーラ・光器ナターリャ）→ 自分が唱えた時と相手が唱えた時の2行に
      .replace(/(^|\n)(\s*)誰かが呪文を唱えた時、([^\n]+)/g, "$1$2自分が呪文を唱えた時、$3\n$2相手が呪文を唱えた時、$3")
      // 「相手が呪文を唱えた時、このクリーチャーをバトルゾーンから自分の手札に戻す」（闘龍騎リューガライザー）
      .replace(/(相手が呪文を唱えた時、)このクリーチャーをバトルゾーンから自分の手札に戻す。/g, "$1このクリーチャーを自分の手札に戻す。")
      // 「相手は呪文を唱えた時、自分自身の手札を1枚選んで捨て、自分自身のマナゾーンからカードを1枚選んで持ち主の墓地に置く」（崩壊の影デス・タギア）
      .replace(/(^|\n)(\s*)相手は呪文を唱えた時、自分自身の手札を1枚選んで捨て、自分自身のマナゾーンからカードを1枚選んで持ち主の墓地に置く。/g, "$1$2相手が呪文を唱えた時、相手は自身の手札を1枚選んで捨てる。相手は自身のマナゾーンのカードを1枚選び、墓地に置く。")
  );
}

// ---------- 文の読み取り ----------
let busy = false;
export function extra_c4(s0, ctx) {
  if (busy) return null;
  busy = true;
  try {
    return extraC4(String(s0 || "").trim().replace(/。$/, ""), ctx || {});
  } finally {
    busy = false;
  }
}
// eslint-disable-next-line no-unused-vars
function extraC4(s, ctx) {
  let m;
  // 「自分のシールド1枚につき相手の手札を1枚見ないで選び、捨てさせる」（ソウル・アドバンテージ）
  // 「自分の手札1枚につき、相手のクリーチャーを1体選び、タップする」（聖霊王の聖典）：相手への効果を、数えた数だけ（数えるのは使う時）
  if ((m = s.match(/^自分の(シールド|手札)(?:1つ|1枚|ひとつ)につき、?(.+)$/))) {
    const st = body(m[2]);
    if (st.length === 1 && st[0].k === "oact" && (st[0].n || 1) === 1 && !st[0].dynN && !st[0].upTo && !st[0].look)
      return [{ ...st[0], dynN: { zone: m[1] === "シールド" ? "shield" : "hand", f: {} }, text: s + "。" }];
  }
  if ((m = s.match(/^【C4:PERMV:(.+):(.+)】$/))) { // Q&A 47064：戻すのは「サイバー」（タマシードもよい）。出せる数は、戻した「クリーチャー」の数
    const f0 = parseFilter(m[1].replace(/^自分の/, "")), f = parseFilter(m[2]);
    if (!f0.loose && !f.loose) return [{ k: "pick", from: "battle", n: 99, upTo: true, may: true, to: "hand", f: f0, cond: m[1] }, { k: "pick", from: "hand", n: 1, upTo: true, may: true, to: "battle", tap: false, f, dynN: "movedW:クリーチャー", cond: `${m[2]}（こうして戻したクリーチャー1体につき1体）` }];
  }
  // 「自分のマナゾーンにある光のカードと火のカードを1枚ずつアンタップする」（ポンポン・ルピア）
  if ((m = s.match(/^自分のマナゾーンにある((?:光|水|闇|火|自然))のカードと((?:光|水|闇|火|自然))のカードを1枚ずつアンタップする$/)))
    return [m[1], m[2]].map((v) => ({ k: "pick", from: "mana", n: 1, upTo: false, may: false, to: "untap", f: { civ: [v] }, cond: `マナゾーンの${v}のカード` }));
  return extra_c5(s, ctx); // 担当 c（4回目）
}

// ---------- 相手のクリーチャーが（出方の条件つきで）出た時 ----------
// 「相手のクリーチャーが召喚以外の方法で出た時、そのクリーチャーを破壊する」（魔誕音像スカルテット）
// 「相手のクリーチャーがコストを支払わずに出た時、それを持ち主のマナゾーンに置く」（悠久を統べる者 フォーエバー）
// 「相手のターン中、相手のクリーチャーがマナゾーンのカードをタップせずに出た時、そのクリーチャーを破壊する」（アカシック・A）
// 「相手のエレメントが手札以外から出た時、そのエレメントを破壊する」（轟速 ザ・ドック）
// 「相手のマナゾーンにあるカードの枚数よりコストが大きい相手のクリーチャーが出た時、そのクリーチャーを破壊する」（爆衆 マキシ-2）
// 「相手の多色クリーチャーが出た時、このクリーチャーとバトルさせてもよい」（マッテ・ルピア）
// → [{ text, how: ""|"notSum"|"free"|"noTap"|"notHand", turn: "me"|"opp"|null, what: "cre"|"elem"|"creTama", max, multi, gtMana: "opp"|"me"|null, body, that, lecost }]
const HOW = [
  [/^召喚以外の方法で$/, "notSum"],
  [/^召喚以外の方法で持ち主の手札から$/, "notSumHand"], // 並列 G：星姫械 デネビア
  [/^コストを支払わずに$/, "free"],
  [/^(?:相手の)?マナゾーンのカードをタップせずに$/, "noTap"],
  [/^(?:相手の)?手札以外(?:のどこから(?:でも)?|から)$/, "notHand"],
  [/^$/, ""],
];
export function oppEnterC4(card) {
  const out = [];
  if (!card) return out;
  for (const f of [card, ...(card.b || [])]) {
    if (!f || !f.e) continue;
    for (const l0 of normGC(fcText(String(f.e).normalize("NFKC"))).split("\n")) {
      let l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").replace(/^相手のターン中に、相手のマナゾーンにあるカードをタップせずに相手のエレメントが出た時、/, "相手のターン中、相手のエレメントがマナゾーンのカードをタップせずに出た時、") /* 並列 G：魔力妖精バーベナ */.replace(/^相手のターン中に、相手のマナゾーンのカードをタップせずに、相手のエレメントが出た時または相手が呪文を唱えた時、/, "相手のターン中、相手のエレメントがマナゾーンのカードをタップせずに出た時、") /* 並列 G：冥土人形ロッカ・マグナム（呪文の分は oppUseWatchers の noTap） */.replace(/([たる])とき、/g, "$1時、").replace(/^相手ターン中、/, "相手のターン中、").replace(/^いずれかのプレイヤーが、?(コストを支払わずに|召喚以外の方法で)クリーチャーを(?:バトルゾーンに)?出した時、/, "相手が$1クリーチャーを出した時、") /* 中途半端の点検 23：キャタピラ親方・マグナム・チュリス（相手の分。自分の分は手で） */.replace(/^((?:相手|自分)のターン(?:中)?に?、?)?相手が、?(コストを支払わずに|召喚以外の方法で|マナゾーンのカードをタップせずに)クリーチャーを(?:バトルゾーンに)?出した時、/, "$1相手のクリーチャーが$2出た時、").replace(/^相手が、?自身のマナゾーン(?:にある|の)カードの枚数よりコスト(?:の|が)大きいクリーチャーを(?:バトルゾーンに)?出した時、/, "相手のマナゾーンにあるカードの枚数よりコストが大きい相手のクリーチャーが出た時、").replace(/、そのクリーチャーとこのクリーチャーをバトルさせてもよい。$/, "、このクリーチャーとそのクリーチャーをバトルさせてもよい。").replace(/、相手は(?:そのクリーチャー|それ)を(?:自身の)?山札の(?:一番)?下に置く。$/, "、そのクリーチャーを持ち主の山札の一番下に置く。") /* 中途半端の点検 4：「相手がコストを支払わずにクリーチャーを出した時」などの言い方（ウソと盗みのエンターテイナー・闇鎧亜キング・アルカディアス・爆炎覇龍 ガイフレア・異端流し オニカマス・策士のカルマ シフォン・制御の翼 オリオティス・天翼 クリティブ-1） */.replace(/^相手のクリーチャーが(?:バトルゾーンに)?出た時、それが相手のマナゾーン(にある|の)カードの枚数よりコストが大きいクリーチャーなら、(?:それを|そのクリーチャーを)?/, "相手のマナゾーン$1カードの枚数よりコストが大きい相手のクリーチャーが出た時、そのクリーチャーを").trim(); // 担当 常在2：洗打の妖精
      l = freeDrawC4PJ(l); // 12-24 環境J：ボン・キゴマイム・邪眼右神デリート（コストを支払わずに出ていたら引く）
      if (/^ハイパーモード/.test(l)) { if (f === card && card._orig && card.e === card._orig.e) continue; break; } // ハイパーモードの能力（解放している間だけ）は読まない。並列 G：解放中のカード（hyperPair の on：全文）なら読む（朱神のC ガリョウ）
      // 並列 D：《黒豆だんしゃく》「相手の「このクリーチャーが出た時」で始まる能力を持つクリーチャーが出た時」（etb：実行時に出たカードの文で確かめる）
      let etb = false;
      let first = false; // 並列 D：《死滅恐皇グラヴィッツZ》「相手がバトルゾーンに、そのターン最初のクリーチャーを出した時」（実行時に ctx.crBefore で数える）
      if (/^相手が、?バトルゾーンに、?そのターン最初のクリーチャーを出した時、/.test(l)) (first = true), (l = l.replace(/^相手が、?バトルゾーンに、?そのターン最初のクリーチャーを出した時、/, "相手のクリーチャーが出た時、"));
      if (/^相手の[「｢]このクリーチャーが出た時[」｣]で始まる能力を持つクリーチャーが出た時、/.test(l)) (etb = true), (l = l.replace(/^相手の[「｢]このクリーチャーが出た時[」｣]で始まる能力を持つクリーチャーが出た時、/, "相手のクリーチャーが出た時、"));
      const evoO = /^相手の進化クリーチャーがバトルゾーンに出た時、/.test(l); // 全カード点検 gc：ガウルザガンタ
      if (evoO) l = l.replace(/^相手の進化クリーチャー/, "相手のクリーチャー");
      { const r2 = l.match(/^革命\d[^相]{1,2}相手のクリーチャーが(?:バトルゾーンに)?出た時、自分のシールドが(\d)つ以下なら、そのクリーチャーをタップする。$/); if (r2) { out.push({ what: "cre", how: null, shMax: +r2[1], body: "相手のクリーチャーを1体選び、タップする。", that: true, text: l0 }); continue; } } // 12-28：《革命龍 スターリースカイ》（前は何も起きなかった）
      if (BATUDA_FC.test(l)) { out.push({ what: "cre", how: null, min2: true, batuda: true, body: "", text: l0 }); continue; } // 全カード点検 fc：《罰打の妖精》
      const m = l.match(/^(?:(相手|自分)のターン(?:中)?に?、?)?(?:(相手|自分)のマナゾーン(?:にある|の)カードの枚数よりコストが大きい)?(相手の、?)?(?:コスト(\d+)以下の)?(多色)?(クリーチャー|エレメント)(または、?タマシード)?が、?(.*?)(?:バトルゾーンに)?出た時、(.+)$/);
      if (!m) continue;
      const [, turnW, gtW, oppW, maxW, multiW, whatW, tamaW, howW, rest] = m;
      if (!oppW && !gtW) continue; // 相手のクリーチャーと読めないもの
      const hw = HOW.find(([re]) => re.test(howW));
      if (!hw) continue;
      const how = hw[1];
      // 条件のない「相手のクリーチャーが出た時」は本体（oppenter）で読む
      if (!how && !turnW && !gtW && !maxW && !multiW && !etb && !first && !evoO) continue;
      if (whatW === "エレメント" && tamaW) continue;
      let b = rest;
      let that = false;
      // 出たクリーチャーへの効果：「そのクリーチャー（それ・そのエレメント）を〜」→ 相手のクリーチャーを1体選んで（実行時にそのカードだけ選べるようにする）
      if (/^このクリーチャーと(?:そのクリーチャーを)?バトルさせてもよい。$/.test(b)) {
        b = "相手のクリーチャーを1体選んでもよい。このクリーチャーとそのクリーチャーをバトルさせる。";
        that = true;
      } else if (/^(?:その(?:クリーチャー|エレメント)|それ)を/.test(b)) {
        b = b.replace(/^(?:その(?:クリーチャー|エレメント)|それ)を、?/, "相手のクリーチャーを1体選び、");
        that = true;
      }
      const tb = /^相手はそれを山札の上か下に置く。$/.test(b); // 12-27：《カクラリコ》（上か下かは持ち主が選ぶ。前は何も起きなかった）
      if (tb) (b = "相手のクリーチャーを1体選び、持ち主の山札の下に置く。"), (that = true);
      // 並列 F：《ツッコミ英雄 マトモくん》「「マナコストはちゃんとはらえよ！」とツッコんでもよい。そうしたら、相手はそれを山札の下に置く」（ツッコむ＝出たクリーチャーを1体まで選ぶ）
      if (/^「[^」]+」とツッコんでもよい。そうしたら、(?:相手はそれを山札の下に置く|そのクリーチャーを持ち主の山札の一番下に置く)。$/.test(b)) (b = "相手のクリーチャーを1体まで選び、持ち主の山札の下に置く。"), (that = true);
      // 並列 F：《アクア・バッド》「そのクリーチャーを山札に加えてシャッフルしてもよい。そのクリーチャーが山札に加えられたなら、相手はカードを1枚引く」（1体まで選ぶ＝してもよい）
      if (that && /^相手のクリーチャーを1体選び、山札に加えてシャッフルしてもよい。そのクリーチャーが山札に加えられたなら、相手はカードを1枚引く。$/.test(b)) b = "相手のクリーチャーを1体まで選び、持ち主の山札に加えてシャッフルする。そうしたら、相手はカードを1枚引く。";
      if (/^このタマシードを破壊してもよい。/.test(b)) b = b.replace(/^このタマシード/, "このクリーチャー"); // 並列 F：《チッタ・ペロルの冠》（このカードを破壊＝self の墓地へ）
      // 「そのクリーチャー以下のコストのクリーチャー」（アセビ with 9OD-2）：実行時に出たクリーチャーのコストにする
      // 並列 G：「そのクリーチャーのコスト以下の、光のクリーチャー1体または光のタマシードを1枚、」（星姫械 デネビア）
      b = b.replace(/^そのクリーチャーのコスト以下の、(光|水|闇|火|自然)のクリーチャー1体または\1のタマシードを1枚、/, "コスト【C4COST】以下の$1のクリーチャーまたはコスト【C4COST】以下の$1のタマシードを1枚、");
      if (/^自分はカードを1枚引く。その後、そのエレメント以下のコストの/.test(b)) b = b.replace(/^自分はカードを1枚引く。その後、そのエレメント以下のコストの/, "カードを1枚引く。その後、コスト【C4COST】以下の"); // 並列 G：魔力妖精バーベナ
      const lecost = /そのクリーチャー以下のコストの/.test(b) || b.includes("【C4COST】");
      if (lecost) b = b.replace(/そのクリーチャー以下のコストの/, "コスト【C4COST】以下の");
      // 「自分は、相手の山札の上から5枚を墓地に置いてもよい」（ドラグ変怪）
      b = b.replace(/^自分は、相手の山札の上から(\d+)枚を墓地に置(く|いてもよい)。$/, (m0, n, e) => `相手は自身の山札の上から${n}枚を墓地に置${e}。`); // 12-24 tsweep：前は飛ばしていた（使うかは効果を使うかの確認で聞く）
      const skipT = /^ターンの残りを(?:とば|飛ば)してもよい。$/.test(b); // 担当 c（4回目）：相手のターンの残りをとばす（fx/b4.js の skipturn）
      if (!skipT && /その|それ|ターンの残り/.test(b.replace(/このクリーチャーとそのクリーチャーをバトルさせる/, "").replace(/。その後、/g, "。").replace(/^自分の山札の上から1枚(?:目)?を表向きにする。それが[^。]+なら出す。それ以外なら山札の下に置く。$/, ""))) continue; // 並列 G：「その後」・表向きにした1枚（ガリョウ）はよい
      const st = body(b.replace(/【C4COST】/g, "99"));
      if (!st.length || hasMan(st) || st.some((y) => y.k === "opp" || (y.k === "ask" && !skipT))) continue;
      if (that && !(st[0].k === "oact" && st[0].who === "me" && st[0].zone === "battle" && st[0].n === 1)) continue;
      out.push({ text: l, how, turn: turnW === "相手" ? "opp" : turnW === "自分" ? "me" : null, what: tamaW ? "creTama" : whatW === "エレメント" ? "elem" : "cre", max: maxW ? +maxW : null, multi: !!multiW, gtMana: gtW === "相手" ? "opp" : gtW === "自分" ? "me" : null, body: b, that, tb, ...(evoO ? { evoO: true } : {}), lecost, ...(etb ? { etb } : {}), ...(first ? { first } : {}) });
    }
  }
  return out;
}

// 相手の新しいログから、カード nm がどうやって出たか（召喚か・コストを支払ったか・マナをタップしたか・手札からか）
// logs：今回はじめて見えた相手のログの文。from：出る前のゾーン（相手の盤面の差から。"hand"・"mana"・"grave"・"shield"・"deck" など）
// 召喚は「《X》を使う」（G・ゼロなどの別の方法も「〜で使う」）・「S・トリガー：《X》を使う」・「ニンジャ・ストライク：《X》をコストを支払わずに召喚」・GR召喚
// GR召喚はコストを支払ったものとして召喚する（総合ルール 701.30a）。マナはタップしない（仮）
// sm：相手の盤面にある「どう出たか」の印（fx/magnum.js の sumBits。12-28）。あれば記録の文より先に使う（GR召喚・無月の門・キリフダッシュ・まとめて召喚は、文だけでは分からなかった）
export function enterHowC4(nm, from, logs, k0, sm) {
  const PUB = ["mana", "grave", "shield"];
  if (sm & 8) return { summoned: true, free: !!(sm & 2), noTap: !!(sm & 4), fromHand: from === "hand" || (!PUB.includes(from) && !/^(?:gr|hyper)$/.test(from || "") && !(logs || []).some((l) => /^GR召喚/.test(String(l || "")) && String(l).includes(`《${nm}》`))) };
  if (sm === 0) return { summoned: false, free: true, noTap: true, fromHand: from === "hand" };
  const esc = String(nm).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const useRe = new RegExp(`^(アタック・チャンス：|S・トリガー：|ニンジャ・ストライク：|効果：)?《${esc}》を(?:((?:[^《》]|《[^》]*》)*?)で)?(使う|コストを支払わずに召喚|コストを支払ったものとして召喚|コストを支払って召喚)`); // 担当 twin：「効果：《X》をコストを支払わずに召喚」（メクレイドなど）も召喚
  const grRe = new RegExp(`GR召喚[：:]?《${esc}》`);
  let use = null;
  for (const l of logs || []) {
    const m = String(l || "").match(useRe);
    if (m) use = m;
  }
  const gr = !use && (logs || []).some((l) => grRe.test(String(l || "")));
  const summoned = !!use || gr;
  const label = use ? use[2] || "" : "";
  const free = !summoned ? true : gr ? false : !!(use[1] === "S・トリガー：" || use[1] === "ニンジャ・ストライク：" || use[3] === "コストを支払わずに召喚" || /^G・ゼロ$/.test(label) || /コスト0$|コストを支払わず/.test(label) || (k0 && !/コスト[1-9]/.test(label)) /* 40376：コスト0のカードの召喚は、コストを支払っていない */);
  const PUBZ = ["mana", "grave", "shield"];
  return {
    summoned,
    free,
    noTap: !summoned || gr || free || (!!use && use[3] === "コストを支払ったものとして召喚"), // ギャラクシールド：コストは支払ったものとして扱い、マナはタップしていない
    fromHand: summoned ? !gr && !PUBZ.includes(from) : from === "hand",
  };
}

// 出たカードに当てはまる能力の手順を作る
// ent：[{ n, from }]（相手のバトルゾーンに出たカード）。prev・snap：前と今の相手の盤面。ctx：{ mine: [{ w, n, c }]（自分の表向きのバトルゾーンのカード）, findCard, oppTurn, myMana }
// → [{ w, n, name, steps }]
export function oppEnterC4Run(ent, prev, snap, ctx) {
  const out = [];
  if (!snap || !Array.isArray(ent) || !ent.length) return out;
  const seen = new Set(prev && Array.isArray(prev.log) ? prev.log.map((x) => x && x.i) : []);
  const logs = (Array.isArray(snap.log) ? snap.log : []).filter((x) => x && !seen.has(x.i)).map((x) => String(x.l || ""));
  const tops = (snap.battle || []).map((x) => x && (x.cpn || x.n)).filter(Boolean);
  const oppMana = (snap.mana || []).length;
  let crSeenD = 0; // 並列 D
  for (const e of ent) {
    const r0b = tops.includes(e.n) ? null : (snap.battle || []).find((x) => x && x.r0 === e.n); // Q&A 40249：革命0トリガーで出て、すぐ下に入ったクリーチャーも出ている。「そのクリーチャー」はその束
    if (!tops.includes(e.n) && !r0b) continue; // 進化の下などに置かれたカードは「出た」に数えない
    const oc = ctx.findCard ? ctx.findCard(e.n) : null;
    if (!oc) continue;
    const faces = [oc, ...(oc.b || [])];
    const isCre = !e.tm && faces.some((f) => /クリーチャー/.test(f.t || ""));
    const isTama = faces.some((f) => /タマシード/.test(f.t || ""));
    const crNo = isCre ? crSeenD++ : -1; // 並列 D：このターンに相手が出したクリーチャーの何体目か（ctx.crBefore：前の変化までの数）
    const cost = parseInt(oc.k, 10);
    const how = enterHowC4(e.n, e.from, logs, cost === 0, e.sm);
    for (const me of ctx.mine || []) {
      for (const d of oppEnterC4(me.c)) {
        if (d.what === "cre" && !isCre) continue;
        if (d.what === "creTama" && !isCre && !isTama) continue;
        if (d.turn && (d.turn === "opp") !== (e.eo != null ? !e.eo : !!ctx.oppTurn)) continue; // eo：出た時のターン（1＝出した側から見て相手のターン）。Q&A 39854
        if (d.max != null && !(cost <= d.max)) continue;
        if (d.shMax != null && !(ctx.mySh <= d.shMax)) continue;
        if (d.first && (crNo < 0 || (ctx.crBefore || 0) + crNo !== 0)) continue; // 並列 D：そのターン最初のクリーチャー
        if (d.min2 && (crNo < 0 || (ctx.crBefore || 0) + crNo < 1)) continue; // 全カード点検 fc：このターン2体目以降
        if (d.evoO && !/進化/.test(oc.t || "")) continue; // 全カード点検 gc
        if (d.batuda) { out.push({ w: me.w, n: me.n, name: e.n, steps: batudaFC(e.n) }); continue; }
        if (d.etb && !faces.some((f) => /クリーチャー/.test(f.t || "") && String(f.e || "").normalize("NFKC").split("\n").some((x) => /^\s*(?:[■●]\s*)?このクリーチャーが(?:バトルゾーンに)?出た時/.test(x)))) continue; // 並列 D：黒豆だんしゃく
        if (d.multi && bzCivs(oc).length < 2 /* 担当 twin：出たクリーチャーはクリーチャーの面 */) continue;
        if (d.gtMana && !(cost > (d.gtMana === "opp" ? (e.em != null ? e.em : oppMana) /* Q&A 34403：出た時の枚数で決める（後から増えていても） */ : ctx.myMana || 0))) continue;
        if (d.how === "notSum" && how.summoned) continue;
        if (d.how === "notSumHand" && (how.summoned || !how.fromHand)) continue; // 並列 G
        if (d.how === "free" && !how.free) continue;
        if (d.how === "noTap" && !how.noTap) continue;
        if (d.how === "notHand" && how.fromHand) continue;
        if (d.lecost && isNaN(cost)) continue;
        let steps = body(d.body.replace(/【C4COST】/g, String(cost)));
        if (!steps.length || hasMan(steps)) continue;
        if (d.that) {
          const y = steps[0];
          steps = [{ ...y, noSel: 1, f: { name: r0b ? r0b.n : e.n }, cond: `《${e.n}》`, text: String(y.text || "").replace(/^相手のクリーチャーを1体(?:まで)?選(?:び|んでもよい)、?(?:。)?/, `出た《${e.n}》を`).replace(/その選んだクリーチャー/, `《${e.n}》`) }, ...steps.slice(1)];
        }
        if (d.tb) steps = [{ ...steps[0], to: "none", bottom: false, special: "c7", rop: "topbot", text: `出た《${e.n}》を、持ち主が山札の上か下に置く` }];
        out.push({ w: me.w, n: me.n, name: e.n, steps });
      }
    }
  }
  if (ctx) ctx.crN = crSeenD; // 並列 D：相手が出したクリーチャーの数（SoloPlay が次の crBefore に足す）
  return out;
}

// ---------- 自分の（〜の）クリーチャーが相手（プレイヤー）を攻撃する時 ----------
// 「自分のクリーチャーが相手を攻撃する時、カードを1枚引いてもよい」（マサオカ・ドラムハイカー）
// 「自分のパワー6000以上のクリーチャーが相手プレイヤーを攻撃する時」（錬粋SANDAR-33）・「自分のドラゴンが相手プレイヤーを攻撃する時」（地龍神バラフィオル）
// 「自分の他の、《聖帝リオン・ザード》以外のクリーチャーが相手プレイヤーを攻撃する時」・「自分の他のクリーチャーが相手プレイヤーを攻撃する時、このターン、そのクリーチャーのパワーを+6000し〜」（シンベロム）
// 「自分の《ボルメテウス・武者・ドラゴン》が攻撃する時」（ムシャ・ルピア）
// → [{ text, other, f, notName, player（相手プレイヤーへの攻撃だけ）, steps（atk：攻撃しているクリーチャーへの手順） }]
export function allyAtkC4(card) {
  const out = [];
  if (!card) return out;
  for (const f0 of [card, ...(card.b || [])]) {
    if (!f0 || !f0.e) continue;
    for (const l0 of fcText(String(f0.e).normalize("NFKC")).split("\n")) {
      const l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").trim();
      let m = l.match(/^自分の、?(他の、?)?(?:《([^》]+)》以外の)?([^、。「」]{0,20}?)が(相手プレイヤー|相手)を攻撃する時、(.+)$/);
      let named = null;
      if (!m) {
        const m2 = l.match(/^自分の《([^》]+)》が攻撃する時、(.+)$/);
        if (!m2) continue;
        named = m2[1];
        m = [m2[0], "", "", "", "", m2[2]];
      }
      const [, other, notName, w0, , rest] = m;
      let f = {};
      if (named) f = { name: named };
      else if (w0 && w0 !== "クリーチャー") {
        const w = w0.replace(/の$/, "");
        f = parseFilterC4(/クリーチャー$/.test(w) || /^(?:ドラゴン|[ァ-ヴー・]{3,})$/.test(w) ? w : "");
        if (!f) continue;
      }
      const steps = [];
      let ok = true;
      let buf = "";
      const flush = () => {
        if (buf) steps.push(...body(buf));
        buf = "";
      };
      // Q&A 41446：EVE-鬼MAX「自分のクリーチャーが相手を攻撃する時、相手のクリーチャーを1体選んでもよい。その2体をバトルさせる」（前は読めず、何も起きなかった）
      const duo = /^相手のクリーチャーを1体選んでもよい。その2体をバトルさせる。?$/.test(rest);
      if (duo) steps.push(...body("相手のクリーチャーを1体選んでもよい。その選んだクリーチャーとこのクリーチャーをバトルさせる。").map((x) => ({ ...x, atk: true })));
      for (const sen of duo ? [] : rest.split(/(?<=。)/).map((x) => x.trim()).filter(Boolean)) {
        if (/そのクリーチャー|^それ/.test(sen)) {
          if (/このクリーチャー/.test(sen) || !/^(?:このターン、)?そのクリーチャー/.test(sen)) {
            ok = false;
            break;
          }
          flush();
          const st = body(sen.replace(/そのクリーチャー/g, "このクリーチャー"));
          steps.push(...st.map((x) => ({ ...x, atk: true })));
        } else buf += sen;
      }
      flush();
      if (!ok || !steps.length || hasMan(steps) || steps.some((y) => y.k === "ask" || y.fighter)) continue;
      out.push({ text: l, other: !!other, f, notName: notName || null, player: !named, steps });
    }
  }
  return out;
}
const parseFilterC4 = (w) => {
  if (!w) return null;
  const f = parseFilter(w);
  return f.loose || f.word === "以外" ? null : f;
};

// ---------- 相手の（〜の）クリーチャーが（自分を）攻撃する時 ----------
// 「相手の火または自然のクリーチャーが攻撃する時、カードを1枚引いてもよい」（ドルンカ）
// 「相手のクリーチャーが自分を攻撃する時、「S・トリガー」を持つ呪文を1枚、自分の手札からコストを支払わずに唱えてもよい」（術英雄 チュレンテンホウ）
// 「相手のクリーチャーが自分または自分のクリーチャーを攻撃する時、相手は〜」（逆転兵ウインドアックス）
// → [{ text, f（攻撃するクリーチャーの条件）, target: "player"|"creature"|null, steps }]（対戦で、攻撃するクリーチャーと攻撃先がわかるときだけ使う）
export function oppAtkC4(card) {
  const out = [];
  if (!card) return out;
  for (const f0 of [card, ...(card.b || [])]) {
    if (!f0 || !f0.e || !/クリーチャー|タマシード|クロスギア|フィールド/.test(f0.t || "")) continue;
    for (const l0 of fcText(String(f0.e).normalize("NFKC")).split("\n")) {
      let l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").trim();
      l = l.replace(/^エイリアンが攻撃する時、/, "相手のエイリアン・クリーチャーが攻撃する時、"); // 並列 D：《ザビメテウス・武者・BLACK》「エイリアンが攻撃する時」は相手のエイリアンも（自分のは s5 の normS5 → allyAtkWatchers）
      // 中途半端の点検 7：「相手のクリーチャーが、出たターンに攻撃する時」（試練の大地ダン・ティラン・走らせぬ者 カエランコ）
      let newOnly = false, that = false;
      l = l.replace(/^相手のクリーチャーが、?(?:バトルゾーンに)?出たターンに攻撃する時、/, () => ((newOnly = true), "相手のクリーチャーが攻撃する時、"));
      if (newOnly) l = l.replace(/、このクリーチャーとバトルさせてもよい。$/, () => ((that = true), "、相手のクリーチャーを1体選んでもよい。このクリーチャーとそのクリーチャーをバトルさせる。")); // 手が空いた時の点検 A：瓜割の超人（攻撃しているクリーチャーとバトル）
      if (newOnly) l = l.replace(/、相手はそのクリーチャーを自身のマナゾーンに置く。$/, () => ((that = true), "、相手のクリーチャーを1体選び、持ち主のマナゾーンに置く。")).replace(/、自分はカードを(\d+)枚引いてもよい。$/, "、カードを$1枚引いてもよい。");
      // 並列 F：《偽りの星夜ライス・シャワー》「光以外のエンジェル・コマンドが攻撃する時」の相手のほう（自分のほうは s5 の normS5 → allyAtkWatchers）
      l = l.replace(/^光以外のエンジェル・コマンドが攻撃する時、(自分のシールドをひとつ自分の墓地に置いてもよい。そうした場合、相手のクリーチャー1体と、)そのクリーチャーと(同じ名前を持つ相手のクリーチャーをすべて破壊する。)$/, "相手の光以外のエンジェル・コマンド・クリーチャーが攻撃する時、自分のシールドをひとつ自分の墓地に置いてもよい。そうした場合、相手のクリーチャーを1体破壊し、破壊したクリーチャーと$2");
      const m = l.match(/^相手の、?([^、。「」]{0,20}?)クリーチャーが(?:(自分|自分のクリーチャー|自分または自分のクリーチャー)を)?攻撃する時、(.+)$/);
      if (!m) continue;
      const [, w0, tg, rest] = m;
      if (!w0 && !newOnly && (!tg || tg === "自分または自分のクリーチャー")) continue; // 条件のないものは本体（oppatk）で読む
      if (newOnly && !w0 && !tg && /^その攻撃の後、そのクリーチャーを破壊する。?$/.test(rest)) { out.push({ text: l, f: {}, target: null, steps: [{ k: "fxb4", op: "afterKill", text: "その攻撃の後、攻撃している相手のクリーチャーを破壊する" }], newOnly }); continue; } // 手が空いた時の点検 A：落下男（相手の画面の「攻撃の後」の予約に入れてもらう）
      if (/この(?:クリーチャー|カード|タマシード)を(?:自分の)?(?:手札|墓地|マナゾーン)から/.test(rest)) continue; // 全カード点検：手札などから使う能力は s5 の見はり（zone つき）で読む（MMM-ジョーキング）
      if (/その|それ|可能なら|中止/.test(that ? rest.replace(/このクリーチャーとそのクリーチャーをバトルさせる/, "") : rest)) continue;
      let f = {};
      if (w0) {
        f = parseFilterC4(w0.replace(/の$/, "") + "クリーチャー");
        if (!f) continue;
      }
      const steps = body(rest);
      if (!steps.length || hasMan(steps) || steps.some((y) => y.k === "ask" || y.fighter)) continue;
      if (that && !(steps[0] && steps[0].k === "oact" && steps[0].n === 1)) continue;
      out.push({ text: l, f, target: tg === "自分" ? "player" : tg === "自分のクリーチャー" ? "creature" : null, steps, ...(newOnly ? { newOnly } : {}), ...(that ? { that } : {}) });
    }
  }
  return out;
}

// ---------- 相手のターン中、自分の（他の）〜が出た時 ----------
// 「相手のターン中に、自分のクリーチャーが出た時、カードを1枚引いてもよい」（怒流牙 セイント・イサ・マリ）
// 「相手のターン中、自分の他のクリーチャーがバトルゾーンに出た時、自分の手札が5枚以下なら、カードを1枚引く」（蒼神龍バイケン）
// → [{ text, other, f, steps }]（対戦の相手のターン中だけ）
export function allyEnterOppC4(card) {
  const out = [];
  if (!card) return out;
  for (const f0 of [card, ...(card.b || [])]) {
    if (!f0 || !f0.e) continue;
    for (const l0 of fcText(String(f0.e).normalize("NFKC")).split("\n")) {
      const l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").trim();
      const m = l.match(/^相手のターン中に?、自分の(他の)?([^、。「」]{1,20}?)が(?:バトルゾーンに)?出た時、(.+)$/);
      if (!m) continue;
      const f = parseFilterC4(m[2]);
      if (!f || /その|それ/.test(m[3])) continue;
      const steps = body(m[3]);
      if (!steps.length || hasMan(steps) || steps.some((y) => y.k === "ask")) continue;
      out.push({ text: l, other: !!m[1], f, steps });
    }
  }
  return out;
}
