// 担当 s1：まだ読めていなかった「〜時、」の能力を、盤面の変化から見つけて使う（汎用のきっかけ）
//   s1Watchers(card)       … カードの文から { ev（きっかけの種類）, f, self, other, once, turn, nth, steps, text } を読む
//   s1Hits(prev, n, ctx)   … 自分の盤面の変化（prev → n）から、誘発した能力を探す（SoloPlay の change から呼ぶ）
//   s1OppHits(s0, a, b, ctx) … 対戦：相手の盤面（スナップショット a → b）の変化から、自分のカードの能力を探す
//   s1Chosen(s0, ids)      … 対戦：相手の効果で自分のクリーチャーが選ばれた時（「相手がこのクリーチャーを選んだ時」）
//   s1Battle(s0, id)       … このクリーチャーがバトルする時（バトルの結果を決めたあとに待機に入れる（仮））・「バトルの後、このクリーチャーを破壊する」
// 本文が読めない能力は { k: "manual" } にして、誘発したことだけは知らせる（手で処理）
// ほかの担当がすでに読んでいる書き方（enterWatchers・manaWatchers・TRIG など）は handledElsewhere で除く
import { onceGo } from "./once.js"; // 12-28：「各ターンに1度」
import { qa5FoeMinusBody } from "./qa5.js"; // 担当 qa5
import { btimeLine } from "./btime.js"; // 続き16
import { modesA15 } from "./a15.js"; // 担当 a15
import { isMultiCard } from "./twin.js"; // 担当 twin
import { bswapLine } from "./bswap.js"; // 担当 abyssbattle
import { parseBody, parseFilter, matchFilter, cleanText, parseFace, trigKindsS1, selfReductions, enterWatchers, manaWatchers, shieldWatchers, untapWatchers, tapUntapWatchers, bwinWatchers, allyAtkWatchers, oppDiscardWatchers, oppUseWatchers, leaveWatchers } from "../effects.js";
import { destroyWatchersB3, graveLeaveB3, shieldLeaveB3, enterNthB3 } from "./b3.js";
import { oppLossC3 } from "./c3.js";
import { shieldLeaveWatchers, oppLossWatchers, drawWatchers } from "./e.js";
import { selfShieldWatchers } from "./a2.js";
import { ordNgGC, entNthGC } from "./gc.js";
import { allyEnterOppC4 } from "./c4.js";
import { s3BattleBuffs } from "./s3.js";

const isCr = (c) => !!c && [c, ...(c.b || [])].some((f) => /クリーチャー/.test((f && f.t) || ""));
const zoneIn = (s, id) => Object.keys(s.z).find((k) => s.z[k].includes(id));
const fOk = (f, c) => !f || !Object.keys(f).length || (!f.loose && !!c && matchFilter(f, c));

// ---------- 言いかえ（effects.js の cleanText から呼ぶ） ----------
// 同じタイミングの書き方を、すでに読めるきっかけの書き方にそろえる
export function normS1(t) {
  let s = String(t || "");
  // 「ブロックする時」＝ブロックした時（ブロックを宣言した時）
  s = s.replace(/(^|\n)このクリーチャーがブロックする時、/g, "$1このクリーチャーがブロックした時、");
  // 「攻撃した時」＝攻撃する時（古い書き方）
  s = s.replace(/(^|\n)このクリーチャーが攻撃した時、/g, "$1このクリーチャーが攻撃する時、");
  // 「バトルした時」＝バトルする時（s1 の battle）
  s = s.replace(/(^|\n)このクリーチャーがバトルした時、/g, "$1このクリーチャーがバトルする時、");
  // 「相手のターンはじめに」
  s = s.replace(/(^|\n)相手のターンはじめに、/g, "$1相手のターンのはじめに、");
  // 「各ターンの終わりに自分の〜」（読点なし）・「ターンの終わりに、」（各ターン）
  s = s.replace(/(^|\n)各ターンの終わりに(?=[^、])/g, "$1各ターンの終わりに、");
  // （呪文の「ターンの終わりに」は「このターンの終わりに」なので、このクリーチャーのことを言う行だけ）
  s = s.replace(/(^|\n)ターンの終わりに、(?=[^\n]*このクリーチャー)/g, "$1各ターンの終わりに、");
  // 「各ターンのはじめに、〜」：自分のターンのはじめと、相手のターンのはじめの両方
  s = s.replace(/(^|\n)各ターンのはじめに、([^\n]*)/g, "$1自分のターンのはじめに、$2\n相手のターンのはじめに、$2");
  return normS1b(s);
}
// 担当 tail1（2026-12-21）：読めない「〜時」の書き方を、読めるきっかけにそろえる
//  ・「（相手の呪文の効果またはカードの能力によって、）相手がこのクリーチャーを選ぶ時」＝選んだ瞬間に誘発（公式Q&A 35800 光器クシナダ）→ 選んだ時
//  ・「〜によって、バトルゾーンにある自分の他のX1体を相手が選ぶ時」→「相手が自分の他のXを選んだ時」（効果の出どころの区別はしない（仮））
//  ・「どちらかのプレイヤーがクリーチャーを召喚した時または呪文を唱えた時」→ 自分・相手 × 召喚・唱えた の4行
//  ・「Xを召喚によって自分の手札からバトルゾーンに出した時」→「Xを召喚した時」
//  ・「相手がカードをシールドゾーンに置く時、」→「カードが相手のシールドゾーンに置かれた時、」（引くのが置く前か後かの違いだけ（仮））
//  ・「自分のクロスギアをジェネレートした時」→「自分のクロスギアを出した時」
//  ・「自分の、カード名に《X》と書かれているカードがバトルゾーンを離れた時」（神帝スヴァ。同じ名前はこのカードだけ）→ このクリーチャーが離れた時
const BY_EFF = "(?:相手の呪文(?:の効果)?または(?:相手の)?(?:カード|クリーチャー)の(?:効果|能力)によって、)?";
export function normS1b(t) {
  let s = String(t || "");
  s = s.replace(new RegExp(`(^|\\n)${BY_EFF}相手がこのクリーチャーを選(?:ぶ|んだ)時、`, "g"), "$1相手がこのクリーチャーを選んだ時、");
  s = s.replace(new RegExp(`(^|\\n)${BY_EFF}(?:バトルゾーンにある)?自分の(他の、?)?((?![^、。\\n]*(?:シールド|カード|手札|マナ))[^、。\\n]{1,20}?)(?:[0-9]+体)?を相手が選ぶ時、(?![^\\n]*(?:かわり|選べない|選ぶことはできない|選ばない))`, "g"), "$1相手が自分の$2$3を選んだ時、");
  s = s.replace(/(^|\n)どちらかのプレイヤーがクリーチャーを召喚した時または呪文を唱えた時、([^\n]+)/g, "$1クリーチャーを召喚した時、$2\n相手がクリーチャーを召喚した時、$2\n自分が呪文を唱えた時、$2\n相手が呪文を唱えた時、$2");
  s = s.replace(/(^|\n)([^、。\n]{1,30}?)を召喚によって自分の手札からバトルゾーンに出した時、/g, "$1$2を召喚した時、");
  s = s.replace(/(^|\n)相手がカードをシールドゾーンに置く時、(?:自分は、?)?/g, "$1カードが相手のシールドゾーンに置かれた時、");
  s = s.replace(/(^|\n)自分のクロスギアをジェネレートした時、/g, "$1自分のクロスギアを出した時、");
  s = s.replace(/(^|\n)自分の、?カード名に《神帝スヴァ》と書かれているカードがバトルゾーンを離れた時、/g, "$1このクリーチャーがバトルゾーンを離れた時、");
  // 「A時、または、B時、〜」を2行に（ラスティ・ザ・レインボー・神星の守護者アルト・コロニスなど）
  s = s.replace(/(^|\n)(自分が多色の呪文を唱えた時)、または、?(多色クリーチャーを召喚した時)、([^\n]+)/g, "$1$2、$4\n$3、$4");
  s = s.replace(/(^|\n)(自分の他のクリーチャーが破壊された時)、または(自分の進化クリーチャーの下にあるカードが墓地に置かれた時)、([^\n]+)/g, "$1$2、$4\n$3、$4");
  // 「マナ武装N―このクリーチャーが破壊される時、（条件あれば、）〜」：このクリーチャーのことを言わない本文は破壊された時（s5 の言いかえと同じ（仮））
  s = s.replace(/(^|\n)((?:龍)?マナ武装\s*[0-9]+\s*[―−\-:：]\s*)このクリーチャーが破壊される時、(?![^\n]*(?:かわり|とどま|この|その|それ))/g, "$1$2このクリーチャーが破壊された時、");
  // 「相手が自分自身の手札を捨てた時、その捨てられたカードと同じ枚数のカードを引いてもよい」＝1枚捨てるたびに1枚（oppDiscardWatchers は1枚ずつ誘発）
  s = s.replace(/(^|\n)相手が自分自身の手札を捨てた時、その捨てられたカードと同じ枚数のカードを引いてもよい。?/g, "$1相手が自身の手札を捨てた時、カードを1枚引いてもよい。");
  // 担当 tail1（2回目）
  // 「自分のP'S封印を墓地に置いた時」（終断γ ドルテラ）→ 封印を墓地に置いた時（P'S封印かどうかは見ない（仮））
  s = s.replace(/(^|\n)自分のP'S封印を墓地に置いた時、/g, "$1自分の封印を墓地に置いた時、");
  // 「自分のXを召喚する時、このクリーチャーが自分の墓地にあれば、このクリーチャーを墓地から手札に戻してもよい」（魔道凶獣バラムゲイナー）→ 召喚した時（戻すのが召喚の前か後かの違いだけ（仮））
  s = s.replace(/(^|\n)(自分の[^、。\n]{1,20}?)を召喚する時、このクリーチャーが自分の墓地にあれば、このクリーチャーを(?:自分の)?墓地から手札に戻してもよい。?/g, "$1$2を召喚した時、このクリーチャーを自分の墓地から手札に戻してもよい。");
  // 「相手は自身のシールドを1つ選ぶ。このクリーチャーはそのシールドをブレイクする」（ゼロ・カイザーなど3枚）→ 相手のシールドを1つブレイクする（選ぶのは本来は相手（仮））
  s = s.replace(/相手は(?:自身|自分自身)のシールドを1(?:つ|枚)選ぶ。このクリーチャーはそのシールドをブレイクする/g, "相手のシールドを1つブレイクする");
  // 「相手のシールドを1枚選び、その後、このクリーチャーは相手の残りのシールドをすべてブレイクする」（終末の覇王アザファウスト）
  s = s.replace(/相手のシールドを1(?:つ|枚)選び、その後、このクリーチャーは相手の残りのシールドをすべてブレイクする/g, "相手のシールドを1つ選び、それ以外のシールドをすべてブレイクする");
  // 「このクリーチャーは、（バトルゾーンにある）自分のX1体につき、シールドをさらに（もう）1枚ブレイクする」（超竜バハム）→ s3 の読む形
  s = s.replace(/(^|\n)このクリーチャーは、((?:バトルゾーンにある)?自分の(?:他の)?[^、。\n]{1,20}?[0-9]+(?:体|枚)につき)、シールドをさらに(?:もう)?1(?:枚|つ)ブレイクする/g, "$1$2、このクリーチャーはシールドをさらに1つブレイクする");
  // 「自分の進化ではないA、B、またはCいずれか1体をマナゾーンからバトルゾーンに出してもよい」（宇宙巨匠ゼノン・ダヴィンチ）
  s = s.replace(/自分の(進化ではない[^。\n]{1,40}?)いずれか1体をマナゾーンからバトルゾーンに出してもよい/g, "$1を1体、自分のマナゾーンからバトルゾーンに出してもよい");
  // TT「バトルゾーンにある自分のクリーチャーを1体は、このターンが終わるまで「X」を得る」（ムラマサ・リザード）
  s = s.replace(/バトルゾーンにある自分のクリーチャーを1体は、このターンが終わるまで(「[^」]+」)を得る/g, "自分のクリーチャーを1体選ぶ。このターン、そのクリーチャーに$1を与える");
  // 「SS−このクリーチャーは、相手のシールドをN枚ブレイクする」（ベノム・カプセル・災厄秘宝ゲジラ）・選択肢「▶このクリーチャーは相手のシールドを1つブレイクする」（堕チシ八叉ノ蛇神）
  s = s.replace(/(^|\n)(\s*(?:SS\s*[−\-―]|[▶►][\uFE0E\uFE0F]?)\s*)[\uFE0E\uFE0F]?このクリーチャーは、?相手のシールドを([0-9]+)(?:枚|つ)ブレイクする/g, "$1$2相手のシールドを$3つブレイクする");
  // 「相手の手札を見てカードを選ぶ。相手はそれを捨てる」（減退の魔将スクリューマー）
  s = s.replace(/相手の手札を見てカードを(?:1枚)?選ぶ。相手はそれを捨てる/g, "相手の手札を見て1枚選び、捨てさせる");
  // 「相手のXを1体選んでもよい。相手はそれをシールド化する」（ストップンの心絵・ルベル・ゴルギーニ）
  s = s.replace(/相手の([^、。\n]{0,20}?クリーチャー)を1体選んでもよい。相手はそれをシールド化する/g, "相手の$1を1体選び、シールド化してもよい");
  // 「進化−」の書かれていない進化の行（無敵巨兵グランダイバーX）
  s = s.replace(/^(自分のグレートメカオー1体の上に置く。)/, "進化−$1");
  // 主語・言い回しのゆれ（文の中）
  s = s.replace(/このクリーチャーがバトルに負けた時、自分の超次元ゾーンに戻す/g, "このクリーチャーがバトルに負けた時、このクリーチャーを自分の超次元ゾーンに戻す");
  s = s.replace(/このクリーチャーをバトルゾーンから自分の手札に戻す/g, "このクリーチャーを自分の手札に戻す");
  s = s.replace(/バトルゾーンにある、自分の他のクリーチャーを/g, "自分の他のクリーチャーを");
  s = s.replace(/自分の他のクリーチャーすべてをアンタップする/g, "自分の他のクリーチャーをすべてアンタップする");
  s = s.replace(/(^|[\n−\-―:：、。])クリーチャーをすべて、バトルゾーンから持ち主の手札に戻す/g, "$1バトルゾーンにあるクリーチャーをすべて、持ち主の手札に戻す");
  return s;
}

// ---------- ほかで読んでいる書き方か ----------
// 状態を見て処理するもの（fx/c5.js の相手のシールドが離れた時・自分のクリーチャーがシールドをブレイクした時）も除く
const STATE_DONE = [/^このクリーチャーを召喚する時、自分の[^、。]{1,12}?を\d+つ破壊してもよい。そうしたら、このクリーチャーの召喚コストを\[(?:光|水|闇|火|自然)\]にする/ /* 続き14：ナテハ（selfReductions） */, /^自分の(?:他の)?.{1,24}?が(?:相手(?:の)?クリーチャーと)?バトルする時、かわりにこのクリーチャー(?:が|に|を)バトル(?:する|させてもよい|してもよい)。?$/, /^このクリーチャーがバトルする時、かわりに自分の[^、。]{1,12}?クリーチャーにバトルさせてもよい。?$/, /^このクリーチャーを召喚する時、自分のマナゾーンにある[^、。]{1,10}?(?:のマナの数字は、?|を好きな数選び、そのマナの数字を)1のかわりに\d(?:になる|にしてもよい)/, /^相手のシールドが離れた時、(?!.*(?:その|それ|この(?:フィールド|D2)))/, /^自分のクリーチャーが(?:相手の)?シールドをブレイクした時、/];
const doneCache = new Map();
function handledElsewhere(l) {
  if (doneCache.has(l)) return doneCache.get(l);
  let r = STATE_DONE.some((re) => re.test(l));
  const c = { n: "", t: "クリーチャー", e: l };
  const fns = [enterWatchers, manaWatchers, shieldWatchers, untapWatchers, tapUntapWatchers, bwinWatchers, allyAtkWatchers, oppDiscardWatchers, oppUseWatchers, leaveWatchers, destroyWatchersB3, graveLeaveB3, shieldLeaveB3, enterNthB3, shieldLeaveWatchers, oppLossWatchers, drawWatchers, selfShieldWatchers, allyEnterOppC4, oppLossC3 /* 死神の邪蹄ベル・ヘル・デ・ガウル：ここでも読んで、2回働いていた（12-26 combo） */];
  for (const fn of fns) {
    if (r) break;
    try {
      const o = fn(c);
      if (Array.isArray(o) ? o.length : o) r = true;
    } catch {
      /* 読めない */
    }
  }
  if (!r && /^この(?:クリーチャー|呪文)を(?:召喚す|唱え)る時、/.test(l)) { try { r = selfReductions(c).some((x) => x.k === "act" || x.k === "after"); } catch { /* 読めない */ } } // 続き14：召喚する時に戻して・タップしてコストを下げるもの（ジョット・ガン・ジョラゴン）は使う画面の軽減で処理する
  if (!r && btimeLine(l)) r = true; // 続き16：バトルする時のパワー・勝ち（src/fx/btime.js）
  if (!r && /がバトルする時、(?:その(?:バトル|ターン)|このターン)/.test(l)) { try { r = s3BattleBuffs(c).length > 0; } catch { /* 読めない */ } } // 続き14：バトルする時のパワー
  for (const k of trigKindsS1()) {
    if (r) break;
    try {
      const o = parseFace(l, k);
      if (o && o.steps && o.steps.length && o.abil.some((a) => l.includes(a.text.split("\n")[0].slice(0, 12)))) r = true;
    } catch {
      /* 読めない */
    }
  }
  doneCache.set(l, r);
  return r;
}

// ---------- きっかけの読み取り ----------
// 先頭の「覚醒：」「龍解：」などは、そのまま本文の手順（裏返す）になるので外す。条件つきのキーワード（マナ武装など）は手で確かめる
const PFX_FREE = /^(?:覚醒|龍解|覚醒リンク|WS|MM|AC|メテオバーン)\s*[:：−\-―]\s*/;
const PFX_COND = /^((?:龍)?マナ武装\s*\d+|バラバラエティ\s*\d+|ラビリンス(?:・マジック)?|レインボーナス|シビルカウント\s*\d+|革命\s*\d+|サイキック・チャンス|アッパー・ゴー|ファイナル・ドロン|灼熱ドロン・ゴー|クライマックス・ドロン・ゴー|P'S\s*ドロン・ゴー)\s*[:：−\-―]\s*/;
const ONCE = /^(各ターンに[1一]度、|各ターン、?(?:はじめて|初めて)、?|各ターンはじめて、|自分のターンに[1一]度、|自分のターン中、?(?:そのターン)?(?:はじめて|初めて)、?)/;
const TURN = /^(自分のターン(?:中)?(?:に)?、?|相手のターン(?:中)?(?:に)?、?)/;
const NUM = (x) => (x == null ? null : /^[0-9]+$/.test(x) ? +x : x === "一" ? 1 : x === "二" ? 2 : null);

// ev：きっかけ。what：対象の言葉（parseFilter に渡す）
// 自分の盤面：enter（出した時）・draw・disc・mana・manaleave・brk・shleave・shput・grave・gleave・under・tap・untap・selfleave・otherleave・flip・manatap
// 相手の盤面（対戦）：ograve・oshleave・oshput・oleave・odraw・otap・odestroy
// そのほか：chosen（相手がこのクリーチャーを選んだ時）・battle（バトルする時）
// 「（このクリーチャーまたは）自分の（他の）〜を出した時」。相手・プレイヤーが出すもの（ほかの担当が読む）は除く。「このドラグハートを出した時」は自分自身
const enterD = (m, how) => {
  const what = m[4];
  if (/相手|プレイヤー|が|能力を使って/.test(what)) return null;
  if (/^この/.test(what)) return { ev: "enter", selfOnly: true, what: "", how };
  return { ev: "enter", self: !!m[1], mine: true, other: !!m[3], what, how };
};
const HEADS = [
  // 出した時・召喚した時（自分の）
  [/^(このクリーチャーまたは、?)?(自分の、?)?(他の、?)?(.{1,40}?)を(召喚して|自分の手札から|自分の墓地から|手札以外のゾーンから)?(?:バトルゾーンに)?出した時/, (m) => enterD(m, m[5] || "")],
  [/^(このクリーチャーまたは、?)?(自分の、?)?(他の、?)?(.{1,40}?)を召喚した時/, (m) => enterD(m, "召喚して")],
  [/^手札以外のゾーンから出した時/, () => ({ ev: "enter", self: true, selfOnly: true, what: "", how: "手札以外のゾーンから" })],
  [/^(自分の)?(.{1,30}?)が(自分の)?(マナゾーン|手札|超次元ゾーン|墓地)から(召喚によって)?(?:バトルゾーンに)?出た時/, (m) => (/相手|プレイヤー/.test(m[2]) ? null : /^この/.test(m[2]) ? { ev: "enter", selfOnly: true, what: "", from: m[4], how: m[5] ? "召喚して" : "" } : { ev: "enter", mine: true, what: m[2], from: m[4], how: m[5] ? "召喚して" : "" })],
  [/^自分の(エレメント)が(?:バトルゾーンに)?出た時/, (m) => ({ ev: "enter", mine: true, what: m[1], how: "" })],
  // カードを引いた時
  [/^(?:自分(?:が|は)、?)?(?:各ターン(?:の|、)?)?(?:([0-9]+)枚目の|最初の)?カードを引いた時/, (m, l) => ({ ev: "draw", nth: m[1] ? +m[1] : /最初の/.test(l) ? 1 : null })],
  [/^自分がそのターン(\d+)枚目以降のカードを引いた時/, (m) => ({ ev: "draw", nth: null, nthMin: +m[1] })], // 全カード点検 fc：龍波弩級戦艦 エビデックス
  [/^ターン最初のドロー以外で自分がカードを引いた時/, () => ({ ev: "draw", nth: null, nthMin: 2 })], // 全カード点検 fc：奇天烈 ディーラー
  [/^相手が自身のターンに最初のカードを引いた時/, () => ({ ev: "odraw", nthMin: null, firstOpp: true })], // 12-24 tsweep：Dの牢閣 メメント守神宮（相手のターンの1枚目だけ）
  [/^ターンのはじめにカードを引く時以外に、相手がカードを引いた時/, () => ({ ev: "odraw", nthMin: null, noStart: true })], // 続き14：天恵の精霊アステリア
  [/^相手(?:が|は、?)(?:そのターン)?(?:([0-9]+)枚目以降の)?カードを(?:([0-9]+)枚)?引いた時/, (m) => ({ ev: "odraw", nthMin: m[1] ? +m[1] : null })],
  // 手札を捨てた時
  [/^(?:自分が|自分の)?手札を(?:([0-9]+)枚)?捨てた時/, (m) => ({ ev: "disc", n: m[1] ? +m[1] : null, what: "" })],
  [/^(.{1,40}?)を自分の手札から捨てた時/, (m) => ({ ev: "disc", what: m[1] })],
  [/^(.{1,30}?)が(はじめて)?自分の手札から捨てられた時/, (m) => ({ ev: "disc", what: m[1], first: !!m[2] })],
  // マナゾーンに置いた時
  [/^(?:自分の)?マナゾーンにカードを置いた時|^カードを自分のマナゾーンに置いた時|^(?:カードが自分の|自分のマナゾーンにカードが)マナゾーンに置かれた時|^自分のマナゾーンにカードが置かれた時/, () => ({ ev: "mana", what: "" })],
  [/^(?:自分が)?(はじめて)?(?:自分が)?(多色カード|ツインパクトカード)を(?:自分の)?マナゾーンに置いた時/, (m) => ({ ev: "mana", what: m[2], first: !!m[1] })],
  [/^各ターン([0-9]+)枚目のカードを自分のマナゾーンに置いた時/, (m) => ({ ev: "mana", what: "", nth: +m[1] })],
  [/^カードが、?自分の手札以外のゾーンから自分のマナゾーンに置かれた時/, () => ({ ev: "mana", what: "", notHand: true })], // 464：グングン☆マグネットマン
  [/^カードが自分のマナゾーンを離れた時/, () => ({ ev: "manaleave" })],
  [/^カードが自分のマナゾーンから墓地に置かれた時/, () => ({ ev: "manaleave", toG: true })], // 全カード点検 fc：報復士シュバイン
  [/^自分のマナゾーンのカードをタップした時/, () => ({ ev: "manatap" })],
  // シールド
  [/^自分の、?表向きのシールドがブレイクされた時/, () => ({ ev: "brk", fu: true })], // 並列 G：大焔団 フォルクス（ブレイクされる前に表向きだったシールドだけ）
  [/^(?:自分の)?シールドがブレイクされた時|^(?:相手の)?クリーチャーが自分のシールドを(?:[0-9]+つ以上)?ブレイクした時|^自分のシールドを相手のクリーチャーがブレイクした時/, () => ({ ev: "brk" })],
  [/^(?:自分の)?シールドが(?:シールドゾーンを)?離れた時/, () => ({ ev: "shleave", to: "" })],
  [/^(?:カードが自分のシールドゾーンから|自分のシールドゾーンからカードが)(手札または)?墓地に置かれた時/, (m) => ({ ev: "shleave", to: m[1] ? "handgrave" : "grave" })],
  [/^(?:自分の)?(カード|城)を(?:自分の)?シールドゾーンに置いた時|^自分のシールドゾーンにカードを置いた時|^シールドゾーンにカードが加えられた時/, (m) => ({ ev: "shput", what: m[1] === "城" ? "城" : "" })],
  // 墓地
  [/^自分の進化クリーチャーの下にあるカードが墓地に置かれた時/, () => ({ ev: "under", toGrave: true, evoHost: true })], // 担当 tail1（神星の守護者アルト・コロニス。grave より先に）
  [/^(?:自分の)?(封印)(?:が|を)墓地に置(?:かれ|い)た時/, () => ({ ev: "seal" })],
  [/^自分の墓地にシールドが置かれた時/, () => ({ ev: "shleave", to: "grave" })], // 全カード点検 gc：偽りの星夜 ブーケトス
  [/^自分の墓地に(?:どこからでも)?(.{1,30}?)が置かれた時/, (m) => ({ ev: "grave", what: m[1] })],
  [/^(自分の)?(他の)?(.{1,30}?)が(?:どこからでも)?(?:自分の)?墓地に置かれた時/, (m, l) => (/自分の墓地|^自分の/.test(l) && !/^(?:この|その|それ)/.test(m[3]) ? { ev: "grave", what: m[3], other: !!m[2] } : null)],
  [/^(?:カードが)?自分の墓地から(?:カードが)?離れた時/, () => ({ ev: "gleave" })],
  [/^カードが(自分のクリーチャー|このクリーチャー)の下(?:を離れた|から墓地に置かれた)時/, (m, l) => ({ ev: "under", selfOnly: m[1] === "このクリーチャー", toGrave: /墓地に置かれた/.test(l) })],
  // タップ・アンタップ
  [/^このクリーチャー(?:を|が、?)(はじめて|はじめてまたは2度目に|各ターンはじめて)?タップ(?:し|され)た時/, (m) => ({ ev: "tap", selfOnly: true, first: !!m[1] })],
  [/^(?:自分の)?(他の)?(.{1,20}?)がタップ(?:し|され)た時/, (m) => (/相手|この|その|それ/.test(m[2]) ? null : { ev: "tap", what: m[2].replace(/^はじめて/, ""), other: !!m[1], first: /^はじめて/.test(m[2]) })],
  [/^このクリーチャー(?:が|は、?)アンタップ(?:し|され)た時/, () => ({ ev: "untap", selfOnly: true })],
  [/^このクリーチャーが自分のターンのはじめにアンタップした時/, () => ({ ev: "untap", selfOnly: true, atStart: true })], // 全カード点検 fa：土神 クサビラガミ
  [/^他のクリーチャーがアンタップした時/, () => ({ ev: "untap", what: "クリーチャー", other: true })],
  // このクリーチャー自身が離れた・破壊された（自分のターン中・相手のターン中だけのもの）
  [/^(?:このクリーチャーが)?(?:バトルゾーンを)?離れた時/, () => ({ ev: "selfleave" })],
  [/^(?:このクリーチャーが)?破壊された時/, () => ({ ev: "selfleave", destroy: true })],
  [/^他のエレメントが離れた時/, () => ({ ev: "otherleave" })],
  // このカード自身が表向きでシールドゾーンに置かれた時（シールドゾーンで見る）
  [/^(?:このクリーチャーを表向きにして自分のシールドゾーンに加えた時|この(?:クリーチャー|カード)が表向きで(?:自分の)?シールドゾーンに置かれた時|このカードを表向きで(?:自分の)?シールドゾーンに置いた時)/, () => ({ ev: "selfsh" })],
  // このクリーチャーを召喚する時（コストを減らすなど。召喚した後に、手で処理する知らせだけ出す（仮））
  [/^このクリーチャーを召喚する時/, () => ({ ev: "summoning", manualOnly: true })],
  // 自分の（〜）クリーチャーの攻撃の終わりに（攻撃したのが自分のクリーチャーの時だけ見る）
  [/^(自分の)?(.{0,20}?)クリーチャーの攻撃の終わりに/, (m) => (/この|これ|その|相手|最初|アオハル/.test(m[2]) ? null : { ev: "atkend", what: m[2] ? m[2].replace(/、$/, "") + "クリーチャー" : "クリーチャー" })],
  // 覚醒・龍解した時（同じカードが裏返った）
  [/^このクリーチャーが(覚醒|龍解|覚醒リンク)した時/, (m) => ({ ev: "flip", how: m[1] })],
  [/^自分の([^、。こそ]{2,20}?クリーチャー)が(覚醒)した時/, (m) => ({ ev: "flip", what: m[1], how: m[2] })], // 全カード点検 gc：超時空ストームG・XX（超次元ゾーンで働く）
  // 相手の盤面（対戦）
  [/^(?:(カード|呪文|クリーチャー)が(?:どこからでも)?相手の墓地(?:に|へ)置かれた時|相手の墓地に(?:どこからでも)?カードが置かれた時|相手のカードがどこからでも墓地へ置かれた時)/, (m) => ({ ev: "ograve", what: m[1] || "カード" })],
  [/^(?:相手のシールドが(?:シールドゾーンを)?離れた時|カードが相手のシールドゾーンを離れた時)/, () => ({ ev: "oshleave" })],
  [/^カードが相手のシールドゾーンに置かれた時/, () => ({ ev: "oshput" })],
  [/^相手が(?:自身|自分自身)の山札からカードを(?:自身の)?マナゾーンに置いた時/, () => ({ ev: "omanadeck" })], // 担当 tail1（減退の魔将スクリューマー）
  [/^相手の(?:クリーチャー|エレメント)が(?:バトルゾーンを)?離れた時/, () => ({ ev: "oleave" })], // 中途半端の点検 28：エレメント（Eineのマイク）
  [/^相手のクリーチャーが破壊された時/, () => ({ ev: "odestroy" })],
  [/^(?:バトルゾーンにある)?相手のクリーチャーが(はじめて)?タップ(?:し|され)た時/, (m) => ({ ev: "otap", first: !!m[1] })],
  // 相手がカードを使った時（対戦の相手のログから。oppUseWatchers が読まない書き方：各ターンに1度・はじめて・それを使うものなど）
  [/^相手が、?(?:自身の)?(?:手札から)?(.{0,20}?)(呪文|クリーチャー|カード)を(唱えた|召喚した|実行した|使った)時/, (m) => (/が|を|この|その/.test(m[1]) ? null : { ev: "ouse", what: m[1].replace(/の$/, ""), spell: m[2] !== "クリーチャー", creature: m[2] !== "呪文" })],
  // 相手がこのクリーチャー（自分のクリーチャー）を選んだ時
  [/^(?:相手がこのクリーチャーを選んだ時|相手プレイヤーによってこのクリーチャーが選ばれた時)/, () => ({ ev: "chosen", selfOnly: true })],
  [/^相手が自分のクリーチャー(?:またはタマシード)?を選んだ時/, () => ({ ev: "chosen" })],
  // 担当 tail1：「相手が自分の（他の）Xを選んだ時」（スペース・セブ・ポセイドン）
  [/^相手が自分の(他の、?)?([^、。]{1,20}?)を選んだ時/, (m) => (/この|その|それ/.test(m[2]) ? null : { ev: "chosen", what: m[2], other: !!m[1] })],
  // 担当 tail1：「このクリーチャーまたは自分の他のクリーチャーがバトルゾーンから（自分の）手札に戻された時」（ディープ・パープルドラゴン・魚籠びっくん）
  [/^(このクリーチャーまたは、?)?自分の(他の、?)?([^、。]{1,20}?)が(?:バトルゾーンから)?(?:自分の)?手札に戻された時/, (m) => (/この|その|それ|相手/.test(m[3]) ? null : { ev: "bounce", what: m[3], self: !!m[1], other: !!m[2] })],
  [/^このクリーチャーがバトルゾーンから自分の手札に戻された時/, () => ({ ev: "bounce", what: "", self: true, onlySelf: true })], // 全カード点検 hc：アゲアゲ実況DJ・ショー
  // 担当 tail1：「自分の墓地からXが離れた時」（黒神龍ヘル・オベル）
  [/^自分の墓地から([^、。]{1,20}?)が離れた時/, (m) => (/カード$|この|その|それ/.test(m[1]) ? null : { ev: "gleave", what: m[1] })],
  // 担当 tail1：「相手のクリーチャーがバトルゾーンまたは持ち主の手札から墓地に置かれた時」（地獄魔槍 ブリティッシュ）
  [/^相手のクリーチャーがバトルゾーンまたは持ち主の手札から墓地に置かれた時/, () => ({ ev: "ograve", what: "クリーチャー", fromZ: ["battle", "hand"] })],
  // 担当 tail1：「クロスギアがバトルゾーンから墓地に置かれた時」（どちらのプレイヤーのものでも。紅神龍ガルワインド）
  [/^(クロスギア)がバトルゾーンから(?:持ち主の)?墓地に置かれた時/, (m) => ({ ev: "xgrave", what: m[1] })],
  // バトルする時
  [/^(?:このクリーチャー(?:が|は))?(?:(サイキック・クリーチャー|ナイト|サムライ)と)?バトルする時/, (m) => ({ ev: "battle", selfOnly: true, vsWhat: m[1] || "" })],
  [/^(?:自分の)?(.{1,12}?)がバトルする時/, (m) => (/この|その|これ|相手/.test(m[1]) ? null : { ev: "battle", what: m[1].replace(/^はじめて自分の/, ""), first: /はじめて/.test(m[1]) })],
];

// 「それ」「そのカード」を動かす1文目：出来事のカード（that）を選ぶ手順にする
const THAT_RE = /^(?:それ|そのカード|そのクリーチャー|そのタマシード|そのシールド)を、?(?:自分の墓地から|持ち主の|自分の)?(手札に戻|手札に加え|マナゾーンに置|墓地に置|破壊|アンタップ|タップ|山札の下に置|シールド化|バトルゾーンに出)(する|す|る|く|える|してもよい|てもよい|いてもよい|えてもよい)?。?$/; // 続き13：「破壊する」「タップする」も（封魔フォラス・ベルフェギウス・アビスハリケーン）
const THAT_TO = { バトルゾーンに出: "battle", 手札に戻: "hand", 手札に加え: "hand", マナゾーンに置: "mana", 墓地に置: "grave", 破壊: "grave", アンタップ: "untap", タップ: "tap", 山札の下に置: "deck", シールド化: "shield" };
function bodySteps(body0, opp) {
  // 続き13：言いかえ（スカーレッドゾーン・ヘモグロ・アシガ・ルピア）と、出来事のカードの条件で行き先が変わるもの（パーフェクト・ワールド）
  const body = String(body0 || "")
    .replace(/^それを出(す|してもよい)。/, "それをバトルゾーンに出$1。")
    .replace(/^そのターン終了時、自分の墓地からこのクリーチャーをバトルゾーンに出す。$/, "このターンの終わりに、このクリーチャーを自分の墓地からバトルゾーンに出す。")
    .replace(/^自分の山札の上から同じ枚数をシールド化する。$/, "自分の山札の上から1枚目をシールド化する。")
    .replace(/^このクリーチャーが自分の墓地にあれば、手札に戻してもよい。$/, "このクリーチャーが自分の墓地にあれば、このクリーチャーを手札に戻してもよい。"); // 死神覇王 XENARCH
  if (/^捨てた手札と同じコストを持つ相手のエレメントをすべて、持ち主の手札に戻す。$/.test(body)) // 楽しみの夜 フミビロム・パラダイス（捨てたカード＝出来事のカード）
    return [{ k: "oact", who: "all", zone: "battle", n: 99, may: false, to: "hand", f: { dyn: { key: "eq", cnt: ["srcCost"] } }, tapf: null, cond: "捨てた手札と同じコストのエレメント", text: "捨てた手札と同じコストの相手のエレメントをすべて手札に戻す", onThat: true }];
  if (/^自分の手札を1枚捨ててもよい。そうしたら、その捨てた手札よりコストが小さい相手のクリーチャーを1体選び、破壊する。$/.test(body)) // ケンスケのツールボックス
    return [{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "grave", f: {}, cond: "捨てる手札" }, { k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: { type: "クリーチャー", dyn: { key: "max", cnt: ["movedCost"], add: -1 } }, tapf: null, cond: "捨てた手札よりコストが小さいクリーチャー", text: "捨てた手札よりコストが小さい相手のクリーチャーを1体破壊する", ifPrev: true }];
  if (!opp && /^それが自分のマナゾーンの枚数以下のコストを持つディスタスまたはディスペクターなら、出す。そうでなければ、手札に加える。$/.test(body))
    return [{ k: "pick", thatPick: true, n: 1, upTo: false, may: false, to: "battle", f: { any: [{ word: "ディスタス" }, { word: "ディスペクター" }], dynMax: "mana" }, cond: "その（誘発した）カード（マナゾーンの枚数以下のコストのディスタス・ディスペクター）" }, { k: "pick", thatPick: true, n: 1, upTo: false, may: false, to: "hand", f: {}, cond: "その（誘発した）カード", elsePrev: true }];
  // 続き15：相手の出来事のクリーチャー（名前だけ分かる）を「そのクリーチャー」で指す（D2J ジェルヴィス・闘龍騎アポロヌス・ドラグーン）
  const om = opp && body.match(/^(?:(バトルゾーンに自分の[^、。]{1,20}があれば)、)?(?:次の相手のターンのはじめに、?そのクリーチャーはアンタップしない|(そのクリーチャーを破壊する))。$/);
  if (om) {
    const cs = om[1] ? parseBody(`${om[1]}、カードを1枚引く。`) : [];
    const st = { k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: om[2] ? "grave" : "frz", f: { type: "クリーチャー", oppThatName: true }, tapf: null, cond: "その（誘発した）相手のクリーチャー", text: body.replace(/。$/, "") };
    if (!om[1]) return [st];
    if (cs[0] && cs[0].k === "if") return [cs[0], { ...st, ig: cs[0].g }];
  }
  const sents = body.split(/(?<=。)/).map((x) => x.trim()).filter(Boolean);
  const out = [];
  // 464：「（条件）なら、そのクリーチャーを〜」（革命魔龍 キル・ザ・ライブ）：条件の if のあとに、出来事のカードを選ぶ手順
  const cm = !opp && sents.length ? sents[0].match(/^([^、。]{2,40}?なら)、((?:それ|そのカード|そのクリーチャー)を.+)$/) : null;
  if (cm && THAT_RE.test(cm[2])) {
    const cs = parseBody(`${cm[1]}、カードを1枚引く。`);
    const tm2 = cm[2].match(THAT_RE);
    if (cs[0] && cs[0].k === "if") {
      out.push(cs[0], { k: "pick", thatPick: true, n: 1, upTo: false, may: /もよい/.test(tm2[2] || ""), to: THAT_TO[tm2[1]], f: {}, cond: "その（誘発した）カード", ig: cs[0].g });
      sents.shift();
    }
  }
  const tm = sents.length && sents[0].match(THAT_RE);
  if (tm && !opp) {
    out.push({ k: "pick", thatPick: true, n: 1, upTo: false, may: /もよい/.test(tm[2] || ""), to: THAT_TO[tm[1]], ...(tm[1] === "山札の下に置" ? { bottom: true } : {}), f: {}, cond: "その（誘発した）カード" });
    sents.shift();
  }
  // 「破壊する」「マナゾーンに置く」だけの文は、このクリーチャーのこと
  if (sents.length && /^(?:破壊する|マナゾーンに置く|手札に戻す|アンタップする|タップする)/.test(sents[0])) sents[0] = "このクリーチャーを" + sents[0];
  if (sents.length) {
    let st = [];
    try {
      st = parseBody(sents.join("").replace(/^自分は、?/, ""));
    } catch {
      st = [];
    }
    // 「それ」「その」を使う手順は、どのカードかわからないので手で処理する
    // 続き13：選んだクリーチャー・表向きにしたカードを指す「その」「それ」は、出来事のカードではない（絶頂神話 カツムゲン・ベル・ヘル・デ・ガウル）
    const refTxt = sents.join("").replace(/(選(?:ぶ|び|んで)[^。]*。)そのクリーチャー/g, "$1").replace(/(表向きにする。)(?:それ|そのカード)(?:が|は)/g, "$1").replace(/それ以外なら/g, "");
    if (!st.length || (opp && /それ|その(?:カード|クリーチャー|呪文)/.test(refTxt)) || (opp && st.some((y) => y.k === "manual"))) st = [{ k: "manual", text: sents.join("") }];
    out.push(...st);
  }
  return out;
}

const wCache = new Map();
// 条件つきのキーワード（バラバラエティ・マナ武装など）：条件を盤面から確かめられるものは「〜あれば、」の文にして自動で処理する
// ・バラバラエティN：コストが異なる自分のエレメントがN以上（決まった条件）
// ・マナ武装・シビルカウント・レインボーナス・ラビリンス・<鬼タイム>：本文に条件（「〜あれば、」「〜なら、」）が書いてあるときだけ
export function pfxLiftS1(pfx, body) {
  const p = String(pfx || "").normalize("NFKC").trim();
  let m;
  if ((m = p.match(/^バラバラエティ\s*(\d+)$/))) return `コストが異なる自分のエレメントが${m[1]}体以上あれば、${body}`;
  if (/^(?:(?:龍)?マナ武装\s*\d+|シビルカウント\s*\d+|レインボーナス|ラビリンス|<鬼タイム>)$/.test(p) && /^[^、。「」]{2,60}?(?:あれば|なら|多ければ|少なければ)、/.test(body)) return body;
  if (/^SV$/.test(p)) return body; // 続き15：サバイバー（このクリーチャー自身には条件なしで働く。予言者ギャラシβ・戦空の伝道士バルスβ）
  if (/^ファイナル・ドロン$/.test(p) && /^このゲーム中(?:に)?、?自分が(?:まだ)?「ファイナル・ドロン」を(?:まだ)?使っていなければ、/.test(body)) return body; // 続き14
  return null;
}
// 上の文を手順にする（mk：本文を手順にする関数）。条件が読めない・手で処理が残るときは null（これまでどおり「手で処理」）
export function pfxStepsS1(pfx, body, mk) {
  const t = pfxLiftS1(pfx, body);
  if (!t) return null;
  const st = mk(t);
  if (/^SV$/.test(String(pfx || "").normalize("NFKC").trim()) && /^コストを支払ったものとして召喚する。?$/.test(body)) return [{ k: "self", to: "battle", sum: true, paid: "as" }]; // 表向きのシールドから（ギャラクシールドと同じ）
  if (/^SV$/.test(String(pfx || "").normalize("NFKC").trim()) && st && st.length && !st.some((y) => y.k === "manual")) return st; // 続き15：サバイバー
  return st && st.length && st[0].k === "if" && st[0].c && !st.some((y) => y.k === "manual") ? st : null;
}
export function s1Watchers(card) {
  if (!card || !card.e) return [];
  const key = card.e;
  if (wCache.has(key)) return wCache.get(key);
  const out = [];
  const ls = cleanText(card.e).split("\n");
  let raw = null;
  for (let li = 0; li < ls.length; li++) {
    const l0 = ls[li].replace(/^\s*[■●]\s*/, "").trim();
    if (!/時、|終わりに、/.test(l0) || /^(?:[^:：]{0,6}無月の門|ゲーム開始時)/.test(l0) || /^SC\s*[−\-ー―]/.test(l0) /* 全カード点検 fb：スペース・チャージは scAbilities が読む */ || handledElsewhere(l0)) continue;
    let l = l0;
    let pfx = "";
    let pm;
    if ((pm = l.match(PFX_COND))) (pfx = pm[1]), (l = l.slice(pm[0].length));
    else l = l.replace(PFX_FREE, "");
    let once = null;
    let turn = null;
    for (let k = 0; k < 2; k++) {
      let mm;
      if (!once && (mm = l.match(ONCE))) (once = /自分のターン/.test(mm[1]) ? "mine" : "each"), (l = l.slice(mm[0].length));
      if (!turn && (mm = l.match(TURN))) (turn = /^自分/.test(mm[1]) ? "me" : "opp"), (l = l.slice(mm[0].length));
    }
    let d = null;
    let hm = null;
    for (const [re, fn] of HEADS) {
      const m = l.match(re);
      if (!m || m.index !== 0) continue;
      const rest = l.slice(m[0].length);
      if (!/^、/.test(rest)) continue;
      d = fn(m, l);
      if (d) {
        hm = m;
        break;
      }
    }
    if (!d) continue;
    // 自分自身の離れた時・破壊された時は、ターンの条件があるもの（ほかは TRIG が読む）だけ
    if ((d.ev === "selfleave" || d.ev === "otherleave") && !turn) continue;
    if (d.first && !once) once = "each";
    // 担当 tail1：かっこ書きの「（この効果は、各ターン中1回のみ発動する）」は cleanText で消えるので、元の文から見る
    if (!once && (raw || (raw = String(card.e).normalize("NFKC").split("\n"))).some((r) => (r.replace(/\s/g, "").includes(l0.slice(0, 12).replace(/\s/g, "")) || r.replace(/\s/g, "").includes(l0.replace(/[\s。]/g, "").slice(-12))) && /各ターン中?[1一]回のみ発動/.test(r))) once = "each";
    let body = l.slice(hm[0].length + 1);
    if (d.ev === "odraw") body = body.replace(/^自分も/, "").replace(/^同じ枚数のカードを引/, "カードを1枚引"); // 続き14：サイコメトラー ヤミカバチ・アステリア（引いた1枚ごと）
    if (d.ev === "odraw" && d.nthMin == null && /^それがそのターン(?:に相手が引く)?1枚目(?:のドロー)?でなければ、/.test(body)) (d.nthMin = 2), (body = body.replace(/^それがそのターン(?:に相手が引く)?1枚目(?:のドロー)?でなければ、/, "")); // 続き14：冥土人形ヴァミリア・バレル（2枚目以降）
    if (d.ev === "disc" && /^捨てた枚数と同じ数のカードを引く/.test(body)) (d.each = true), (body = body.replace(/^捨てた枚数と同じ数のカードを引く/, "カードを1枚引く")); // 続き14：宣凶師ドロシア（捨てた1枚ごと）
    if (d.ev === "odraw") body = body.replace(/^自分も/, ""); // 続き14：ヤミカバチ
    if (d.ev === "mana") body = body.replace(/^それがこのターン(\d+)枚目以降に置いたカードなら、/, (m0, k) => ((d.nthMin = +k), "")); // 全カード点検 gc：時空の化身エボテム
    // 続く「▶」の行（選択肢）
    const opts = [];
    for (let j = li + 1; j < ls.length && /^\s*[▶►]/.test(ls[j]); j++) opts.push(ls[j].replace(/^\s*[▶►]\s*/, "").trim());
    const opp = /^o/.test(d.ev);
    let steps;
    // 「バトルの後、このクリーチャーを破壊する」：バトルが終わってから
    if (d.ev === "battle" && /^(?:これが進化クリーチャーでなければ、)?バトルの後、?(?:このクリーチャーを)?(?:破壊する|山札に加えてシャッフルする)。?$/.test(body)) {
      d.after = /山札/.test(body) ? "deck" : "grave";
      d.afterNoEvo = /進化クリーチャーでなければ/.test(body);
      steps = [];
    } else if (opts.length) {
      const mm = body.match(/次の(?:うち|中から)(?:いずれか)?([0-9]+|ひと)(?:つ|回)/);
      const head = body.replace(/、?(?:その後、)?次の(?:うち|中から)[^。]*。?$/, "");
      if (/^それがそのターンに出す1体目のクリーチャーであれば、/.test(body)) { steps = [{ k: "if", c: { entMineEq: 1, neg: false }, text: "それがそのターンに出す1体目のクリーチャーであれば", g: 98303 }, { k: "modes", ig: 98303, n: mm ? NUM(mm[1]) || 1 : 1, text: body, options: opts.map((o) => ({ text: o, steps: bodySteps(o, opp) })) }]; } else // 続き17：龍聖大河・L・デストラーデ
      steps = [...(head && head !== body ? bodySteps(head.replace(/し$/, "する") + "。", opp) : []), { k: "modes", n: mm ? NUM(mm[1]) || 1 : 1, text: body, options: opts.map((o) => ({ text: o, steps: bodySteps(o, opp) })) }];
    } else steps = bodySteps(body, opp);
    { const kb = d.ev === "disc" && body.match(/^それよりコストが小さいクリーチャーを1体選び、持ち主の手札に戻(す|してもよい)。?$/); // 続き14：龍装者 キリバイ（捨てたクリーチャーよりコストが小さい）
      if (kb) steps = [{ k: "pick", from: "battle", n: 1, upTo: kb[1] !== "す", may: kb[1] !== "す", either: true, to: "hand", bottom: false, f: { type: "クリーチャー", dyn: { key: "max", cnt: ["srcCost"], add: -1 } }, cond: "捨てたクリーチャーよりコストが小さいクリーチャー", onThat: true }]; }
    // 続き15：見たシールド・出来事のカードを動かす（「月極の番兵」・進秘の使徒ラティウス・Dの寺院 タブラサ・チャンタラム・偽りの名 ゾルゲ・珠を放つ者 シャケックラ）
    if (/^自分の他のシールドを1つ見る。そのシールドカードをすべて表向きにしてもよい。?$/.test(body)) steps = [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "view", other: true, f: {}, cond: "他のシールド" }, { k: "pick", from: "shield", n: 1, upTo: true, may: true, to: "flipup", onlyMoved: true, f: {}, cond: "見たシールド（表向きにする）" }];
    if (/^自分のシールドを1枚見る。自分の山札の上から1枚目を、裏向きのままシールドゾーンに加えてもよい。そうした場合、見たシールドを自分の山札の一番上に置く。?$/.test(body)) steps = [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "view", f: {}, cond: "シールド" }, { k: "modes", n: 1, text: "山札の上から1枚目をシールドにして、見たシールドを山札の一番上に置くか", options: [{ text: "山札の上から1枚目をシールドにして、見たシールドを山札の一番上に置く", steps: [{ k: "movedto", to: "deck", swapShTop: true, text: "見たシールドを山札の一番上へ（かわりに山札の上から1枚目をシールドに）" }] }, { text: "しない", steps: [] }] }];
    if (d.ev === "mana" && /^それを裏向きにしてもよい。?$/.test(body)) steps = [{ k: "pick", thatPick: true, n: 1, upTo: true, may: true, to: "flip", f: {}, cond: "その（置いた）カード（裏向きにする）" }];
    if (d.ev === "odraw" && /^そのカードを見せる。その後、自分の手札を2枚捨ててもよい。そうした場合、相手はそのカードを捨てる。?$/.test(body)) steps = [{ k: "pick", from: "hand", n: 2, upTo: false, may: true, to: "grave", f: {}, cond: "捨てる手札（2枚）" }, { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, ifPrev: true, steps: [{ k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "いま引いたカード（見せて捨てる）" }], f: {}, tapf: null, cond: "", text: "相手の画面で相手が：いま引いたカードを見せて捨てる" }]; // 続き17：魔流星アモン・ベルス（引いたカードは相手が選ぶ（仮））
    { const zl = d.ev === "enter" && body.match(/^この零龍星雲を自分の《滅亡の起源 零無》にリンクしてもよい。(?:そうしたら、(.+))?$/); if (zl) steps = [{ k: "zlink", may: true }, ...(zl[1] ? bodySteps(zl[1], opp).map((y) => ({ ...y, ifPrev: true })) : [])]; } // 続き17：復活の儀
    if (d.ev === "enter" && /^バトルゾーンにある他のクリーチャーを1体選んでもよい。そうした場合、その2体はバトルする。?$/.test(body)) steps = [{ k: "selThat" }, { k: "modes", n: 1, rep: false, may: true, text: "出たクリーチャーとバトルさせるクリーチャーを選んでもよい", options: [{ text: "相手のクリーチャー", steps: [{ k: "selThat" }, { k: "oact", who: "me", zone: "battle", n: 1, upTo: true, may: true, to: "battle", fighter: "moved", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "相手のクリーチャーを1体まで選び、出たクリーチャーとバトルさせる" }] }, { text: "自分のほかのクリーチャー", steps: [{ k: "pick", from: "battle", n: 1, upTo: true, may: true, to: "fight", thatFight: true, f: { type: "クリーチャー" }, cond: "自分のほかのクリーチャー（出たクリーチャーとバトルさせる）" }] }] }]; // 12-28：《偽りの名 ゾルゲ》は自分のクリーチャーも選べる（《偽りの名 ジェームズ》とのループ）
    if (d.ev === "disc" && /^NEOクリーチャー1体の下に置いてもよい。?$/.test(body)) steps = [{ k: "pick", from: "battle", n: 1, upTo: true, may: true, to: "sel", f: { type: "クリーチャー", word: "NEO" }, cond: "NEOクリーチャー（捨てたカードをこの下に置く）" }, { k: "pick", thatPick: true, n: 1, upTo: false, may: false, to: "under", hostMoved: true, f: {}, cond: "その（捨てた）カード" }];
    if (d.ev === "draw" && /^そのカードを表向きにする。それが/.test(body)) steps = [{ k: "pick", thatPick: true, n: 1, upTo: false, may: false, to: "reveal", f: {}, cond: "引いたカード（表向きにする）" }, ...parseBody(body.replace(/^そのカードを表向きにする。/, "").replace(/このクリーチャーが破壊される時/g, "このクリーチャーは破壊される時").replace(/相手のクリーチャーを1体選ぶ。そのターン、選ばれたクリーチャーのパワーは-(\d+)される。/g, "相手のクリーチャーを1体選び、このターン、そのパワーを-$1する。"))]; // 続き15：鎧亜の邪聖ギル・ダグラス
    if (d.ev === "disc" && steps.some((y) => y.k === "modes")) steps = steps.map((y) => (y.k === "modes" ? { ...y, options: y.options.map((o) => (/^それがコスト(\d+)以下の呪文なら、コストを支払わずに唱える。$/.test(o.text) ? { ...o, steps: [{ k: "pick", thatPick: true, n: 1, upTo: false, may: false, to: "cast", f: { type: "呪文", max: +o.text.match(/\d+/)[0] }, cond: `その（捨てた）カード（コスト${o.text.match(/\d+/)[0]}以下の呪文）` }] } /* 全カード点検 gc */ : /^それがコスト(\d+)以下のクリーチャーなら、出す。$/.test(o.text) ? { ...o, steps: [{ k: "pick", thatPick: true, n: 1, upTo: false, may: false, to: "battle", f: { type: "クリーチャー", max: +o.text.match(/\d+/)[0] }, cond: `その（捨てた）カード（コスト${o.text.match(/\d+/)[0]}以下のクリーチャー）` }] } : o)) } : y)); // 続き15：闘魂混成 エンペラー・アクターシャ
    if (d.ev === "enter" && /^そのクリーチャーとパワーが同じ相手のクリーチャーを1体破壊する。?$/.test(body)) steps = [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: { type: "クリーチャー", dyn: { key: "peq", srcPower: true } }, tapf: null, cond: "出たクリーチャーとパワーが同じ相手のクリーチャー", text: "出たクリーチャーとパワーが同じ相手のクリーチャーを1体破壊する", onThat: true }]; // 続き14：邪眼皇弟アウグストIII世
    if (d.ev === "enter" && /^相手のクリーチャーを1体選び、出たクリーチャーとバトルさせてもよい。?$/.test(body)) steps = [{ k: "selThat" }, { k: "oact", who: "me", zone: "battle", n: 1, upTo: true, may: true, to: "battle", fighter: "moved", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "相手のクリーチャーを1体まで選び、出たクリーチャーとバトルさせる" }]; // 続き14：ゾルゲXIII・三代目 D ソウル B
    if (d.ev === "enter" && /^そのクリーチャーよりコストが小さい、/.test(body)) steps = steps.map((y) => (y.k === "pick" && y.f && y.f.dyn && (y.f.dyn.cnt || [])[0] === "movedCost" ? { ...y, f: { ...y.f, dyn: { ...y.f.dyn, cnt: ["srcCost"] } }, onThat: true } : y)); // 続き14：出たクリーチャーよりコストが小さい（死神ギガアニマ）
    { const lt = (d.ev === "odestroy" || d.ev === "oleave") && body.match(/^それよりコストが小さいクリーチャーを1体、自分の(墓地|マナゾーン|手札)から(?:バトルゾーンに)?出(す|してもよい)。?$/); // 続き14：採菌医 ウォンド（破壊されたクリーチャーよりコストが小さい）
      if (lt) steps = [{ k: "pick", from: { 墓地: "grave", マナゾーン: "mana", 手札: "hand" }[lt[1]], n: 1, upTo: lt[2] !== "す", may: lt[2] !== "す", to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", ltThat: true }, cond: "そのクリーチャーよりコストが小さいクリーチャー" }]; }
    // 続き16：相手の呪文を唱える（アカシック・ゼット「相手が呪文を唱えた時」・ボルメテウス・サイクル「呪文が相手の墓地へ置かれた時」）：名前は出来事の呪文（s1OppUse・s1OppHits で入れる）
    { const oc = (d.ev === "ouse" || d.ev === "ograve") && body.match(/^(?:自分が)?その呪文を(?:相手の墓地から)?コストを支払わずに唱えてもよい(。そうしたら、呪文を唱えた後、墓地のかわりに相手の山札の下に置く)?。?$/);
      if (oc) steps = [{ k: "ocast", names: [], thatName: true, may: true, by: "", text: "その呪文を相手の墓地からコストを支払わずに唱える（任意）" }, ...(oc[1] ? [{ k: "fxc7", op: "ocastbot", text: "唱えた呪文を、持ち主（相手）の山札の下に置く" }] : [])]; }
    if (d.ev === "battle" && bswapLine(l)) continue; // 担当 abyssbattle：「バトルする（かわりに）〜」はバトルの前に置きかえる（src/fx/bswap.js）
    if (d.ev === "battle" && qa5FoeMinusBody(body)) continue; // 担当 qa5：相手のパワー-N はバトルの計算に入れる（src/fx/qa5.js）
    // バトルの結果を変えるもの（パワー・かわりに・勝つ）は、バトルを決めたあとでは遅いので手で処理する（仮）
    if (d.ev === "battle" && steps.length && (/パワー|かわりに|勝つ|負け/.test(body) || steps.some((y) => ["grant", "opp", "oact", "manual", "tmp"].includes(y.k) && !(y.k === "oact" && y.foe && !/パワー|かわりに|勝つ|負け/.test(body))))) steps = [{ k: "manual", text: `（バトルする時）${body}` }]; // 340：バトルした相手を動かすだけ（foe）はバトルの後で自動
    // 墓地・手札などにある時に働く能力（「このクリーチャーを自分の墓地から出してもよい」など）
    if (/^自分の山札を一番下の(\d+)枚を残してすべて引く。その後、「S・トリガー」付き呪文を好きな枚数コストを支払わずに唱え、「S・トリガー」付きクリーチャーを好きな数コストを支払わずに召喚してもよい。?$/.test(body)) steps = [{ k: "draw", n: 1, leaveDeck: +body.match(/一番下の(\d+)枚/)[1], may: false, upTo: false }, ...["呪文", "クリーチャー"].map((type) => ({ k: "pick", from: "hand", n: 99, upTo: true, may: true, to: "cast", bottom: false, tap: false, f: { kw: "S・トリガー", type }, cond: `「S・トリガー」を持つ${type}` }))]; // 続き15：聖霊王ガガ・ラスト・ミステリカ。Q&A 41286・36360：呪文をすべて唱えてから、クリーチャーを選ぶ
    if (d.ev === "shput" && /^そのプレイヤーは自分自身のシールドの中から1枚選び、墓地に置く。?$/.test(body)) steps = parseBody("自分のシールドを1つ選び、墓地に置く。"); // 続き15：海王龍聖ラスト・アヴァタール（自分のシールドに加えられた時）
    if (/^好きな数のハンター・クリーチャーを、自分の超次元ゾーンまたはマナゾーンからバトルゾーンに出す。?$/.test(body)) steps = [{ k: "pick", from: "hyper", n: 99, upTo: true, may: false, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", word: "ハンター" }, cond: "超次元ゾーンのハンター" }, { k: "pick", from: "mana", n: 99, upTo: true, may: false, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", word: "ハンター" }, cond: "マナゾーンのハンター" }]; // 続き15：バンカラ大親分 メンチ斬ルゾウ
    if (d.ev === "enter" && /^自分の山札を見る。その中から、そのクリーチャーと同じ名前のカードを好きな枚数選び、バトルゾーンに出してもよい。その後、山札をシャッフルする。?$/.test(body)) steps = [{ k: "pick", from: "deck", n: 99, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: { nameThat: true }, cond: "召喚したクリーチャーと同じ名前のカード" }, { k: "shuffle" }]; // 続き15：神羅パンゲア・ムーン
    if (/^自分の山札の上から3枚を見る。その中に「マナ爆誕」能力を持つクリーチャーがあれば1体、タップして自分のマナゾーンに置き、「マーシャル・タッチ」能力を持つクリーチャーがあれば1体、バトルゾーンに出してもよい。その後、残りを好きな順序で山札の(?:一番)?下に置く。?$/.test(body)) steps = parseBody("自分の山札の上から3枚を見る。その中から「マナ爆誕」を持つクリーチャーを1体まで選び、タップしてマナゾーンに置く。その中から「マーシャル・タッチ」を持つクリーチャーを1体まで選び、バトルゾーンに出す。その後、残りを好きな順序で山札の一番下に置く。"); // 続き15：大地竜機シロガシラ・ジュカイ
    if (/^自分のツインパクトクリーチャー1体の呪文側を、バトルゾーンに置いたままコストを支払わずに唱えてもよい。?$/.test(body)) steps = [{ k: "pick", from: "battle", n: 1, upTo: true, may: true, to: "sel", f: { type: "クリーチャー", word: "ツインパクト" }, cond: "呪文側を唱えるツインパクトクリーチャー" }, { k: "fxa", op: "a12twinCast", free: true, ifPrev: true, text: "選んだツインパクトクリーチャーの呪文側を、バトルゾーンに置いたままコストを支払わずに唱える" }]; // 続き15：アカシック・ゼノン Mk.7
    if (d.ev === "odestroy" && /^自分の墓地からランダムなコマンドを同じ数シールド化する。?$/.test(body)) steps = [{ k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "shield", rnd: true, f: { type: "クリーチャー", word: "コマンド" }, cond: "墓地のコマンド（ランダム）" }]; // 続き15：「祝誓」の頂 ウェディング・グレイス（破壊された1体につき1回）
    if (d.ev === "enter" && /^そのクリーチャーを破壊してもよい。そうしたら、自分の山札の上から1枚目を表向きにする。それが、破壊したクリーチャーと同じ文明を持つクリーチャーなら、バトルゾーンに出す。そうでなければ、自分の手札に加える。?$/.test(body)) steps = [...steps.filter((y) => y.k !== "manual"), { k: "pick", from: "look", n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", civThat: true }, cond: "破壊したクリーチャーと同じ文明のクリーチャー" }, { k: "rest", to: "hand", bottom: false, shuffle: false }]; // 続き15：ワルスラ・プリンスS
    // 続き15：相手が自分のカードを選ぶもの（相手の画面で相手が行う：oact h3。超熱血 レッド・ブルマッスル・龍魂合体 オール・オーバー・ザ・ワールド）・煉獄大帝 キング・ロマノフ
    { const h3 = (text, st) => [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: st, f: {}, tapf: null, cond: "", text: `相手の画面で相手が：${text}` }];
      if (/^相手は自身のマナゾーンからカードを(\d+)枚選び、それ以外のカードを墓地に置く。?$/.test(body)) { const kn = +body.match(/(\d+)枚/)[1]; steps = h3(`自分のマナゾーンのカードを${kn}枚残し、それ以外を墓地に置く`, [{ k: "pick", from: "mana", n: kn, upTo: true, may: false, to: "keep", rest: "grave", f: {}, cond: `残すマナゾーンのカード${kn}枚（ほかは墓地へ）` }]); }
      if (/^相手はバトルゾーン、手札、マナゾーン、シールドゾーン、墓地から自身のカードを1枚ずつ選び、自身の山札に加えてシャッフルする。?$/.test(body)) steps = h3("バトルゾーン・手札・マナゾーン・シールドゾーン・墓地から自分のカードを1枚ずつ選び、山札に加えてシャッフルする", [...[["battle", "バトルゾーン"], ["hand", "手札"], ["mana", "マナゾーン"], ["shield", "シールドゾーン"], ["grave", "墓地"]].map(([z, zn]) => ({ k: "pick", from: z, n: 1, upTo: false, may: false, to: "deck", bottom: false, tap: false, f: {}, cond: `${zn}のカード（山札へ）` })), { k: "shuffle" }]);
      if (/^各相手は、それぞれ自身のシールドを1つ選ぶ。これにより選ばれたシールドをすべてブレイクしてもよい。?$/.test(body)) steps = [{ k: "oact", who: "me", zone: "shield", n: 1, upTo: false, may: true, to: "hand", brk: true, f: {}, tapf: null, cond: "相手のシールド（相手が選ぶ1つ（仮））", text: "相手が選んだ相手のシールドを1つブレイクしてもよい" }];
    }
    // 続き15：バトルの結果が出てから処理するもの（黒神龍オドル・ニードル・フェイント・クロウラー）・バトルのパワーで読むもの（レッツ・ハンティング・カイザー＝battleMods）
    if (d.ev === "battle" && /^バトルの後、このクリーチャーと相手クリーチャーを破壊する。?$/.test(body)) steps = [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: true, may: false, to: "grave", f: { type: "クリーチャー" }, tapf: null, foe: true, cond: "バトルした相手のクリーチャー", text: "バトルした相手のクリーチャーを破壊する" }, { k: "self", to: "grave", eotChk: true, may: false }];
    if (d.ev === "battle" && /^バトルの後、勝ったクリーチャーを持ち主の手札に戻す。?$/.test(body)) steps = [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: true, may: false, to: "hand", f: { type: "クリーチャー" }, tapf: null, foe: true, cond: "バトルに勝った相手のクリーチャー", text: "バトルに勝った相手のクリーチャーを持ち主の手札に戻す" }, { k: "self", to: "hand", eotChk: true, may: false }];
    if (d.ev === "battle" && /^そのクリーチャーが「ハンティング」を持っていなければ、そのターン中、「ハンティング」を得る。?$/.test(body)) continue;
    const zm = body.match(/このクリーチャーを(?:自分の)?(墓地|手札|マナゾーン|超次元ゾーン)から/) || l.match(/このクリーチャーが自分の(墓地|手札|マナゾーン)にあれば/);
    if (zm) d.zone = { 墓地: "grave", 手札: "hand", マナゾーン: "mana", 超次元ゾーン: "hyper" }[zm[1]];
    if (/【GOLFOUND】/.test(body)) d.zone = "hand"; // 続き17：ゴルファウンデーション（手札で働く）
    if (pfx) steps = pfxStepsS1(pfx, body, (t) => bodySteps(t, opp)) || [{ k: "manual", text: `${pfx}：条件を満たしていれば、${body}` }];
    if (d.manualOnly) steps = [{ k: "manual", text: `（召喚する時の能力。コストを減らす分などは手で直す）${body}` }];
    if (!steps.length && !d.after) continue;
    const f = d.what != null && d.what !== "" ? parseFilter(String(d.what).replace(/^自分の、?|^、/, "")) : null;
    out.push({ ...d, f, once, turn, pfx, text: l0, steps });
  }
  let out2 = modesA15(card, out); // 担当 a15：▶ の選択肢をつなぐ
  if (out2.some((d) => d.ev === "gleave") && graveLeaveB3(card).length) out2 = out2.filter((d) => d.ev !== "gleave"); // 全カード点検 gc：ナーガの海黒環（fx/b3.js と2回働いていた）
  wCache.set(key, out2);
  return out2;
}

// ---------- 自分の盤面の変化から ----------
const tkOf = (n, ctx) => `${n.turn}:${ctx.oppTurn ? "o" : "m"}`;
const turnOk = (d, ctx) => !d.turn || (d.turn === "me" ? !ctx.oppTurn : ctx.oppTurn);
// 手順に、出来事のカード（that）と、それを選ぶ手順を入れる
function bind(steps, w, that, s) {
  return steps.map((y) => {
    if (y.k === "modes" && that != null && (y.options || []).some((o) => (o.steps || []).some((z) => z.thatPick || z.thatFight))) y = { ...y, options: y.options.map((o) => ({ ...o, steps: bind(o.steps || [], w, that, s) })) }; // 続き15：選ぶ効果の中の「それ」
    if (y.thatPick) {
      const z = that != null && s ? zoneIn(s, that) : null;
      const nm = that != null && s && s.cards[that] ? s.cards[that].n : "カード";
      return { ...y, thatPick: undefined, from: z || "battle", only: that != null ? [that] : [], cond: `《${nm}》`, src: w, that };
    }
    if (y.k === "borrow" && y.ref === "prev" && that != null) return { ...y, ref: "list", ids: [that], src: w, that }; // 担当 tail1：「その〜の出た時の能力」＝出来事のカード（滝水仙人）
    if (y.thatFight && that != null) return { ...y, thatFight: undefined, notId: that, withId: that, src: w, that }; // 出たクリーチャーと、自分のほかのクリーチャーをバトルさせる
    if (y.k === "selThat") return that != null ? { k: "selid", id: that, src: w, that } : { k: "note", text: "（出たクリーチャーがわからないので飛ばします）", src: w }; // 続き14：出たクリーチャーを選んだことにする（このあと fighter: moved）
    // 公式Q&A 45465・45463：捨てたツインパクトは、どちらか片方のコストだけを見る（解決する直前に決める）
    if (y.onThat && that != null && y.f && y.f.dyn && y.f.dyn.key === "eq" && (y.f.dyn.cnt || [])[0] === "srcCost" && s && s.cards[that] && s.cards[that].c && zoneIn(s, that) !== "battle") {
      const c = s.cards[that].c, ks = [...new Set([c, ...(c.b || [])].map((f) => parseInt(f && f.k, 10)).filter((k) => k >= 0))];
      if (ks.length > 1) return { k: "modes", n: 1, text: `捨てた《${s.cards[that].n}》の、どちらのコストを見るか選ぶ`, options: ks.map((k) => ({ text: `コスト${k}：相手のコスト${k}のエレメントをすべて手札に戻す`, steps: [{ ...y, onThat: undefined, src: w, f: { min: k, max: k }, cond: `コスト${k}のエレメント` }] })), src: w, that };
    }
    if (y.onThat && that != null) return { ...y, onThat: undefined, src: that, that, thatSrc: true }; // 続き13：出来事のカードを src に（srcCost で比べる）
    return { ...y, src: w, ...(that != null ? { that } : {}) };
  });
}
const live = (s, w) => {
  const c = s.cards[w];
  return c && c.up !== false && c.c && !(c.seal || []).length;
};

// ctx：{ mem（このゲームの記録）, oppTurn, vs }
export function s1Hits(prev, n, ctx) {
  const out = [];
  if (!prev || !n || !prev.z || !n.z) return out;
  const tk = tkOf(n, ctx);
  const mem = ctx.mem;
  const moved = (from, to) => (prev.z[from] || []).filter((id) => (n.z[to] || []).includes(id) && !(prev.z[to] || []).includes(id));
  const into = (to) => (n.z[to] || []).filter((id) => !(prev.z[to] || []).includes(id));
  const outOf = (from) => (prev.z[from] || []).filter((id) => !(n.z[from] || []).includes(id));
  const entered = into("battle").filter((id) => n.cards[id] && !n.cards[id].noEnt && n.cards[id].up !== false && !((n.cards[id].seal || []).length && isCr(n.cards[id].c)));
  const drawn = moved("deck", "hand");
  const disc = moved("hand", "grave");
  const manaIn = into("mana");
  const manaOut = outOf("mana");
  const shOut = outOf("shield");
  const shIn = into("shield");
  const gIn = into("grave");
  const gOut = outOf("grave");
  const leftB = outOf("battle");
  const tapped = (n.z.battle || []).filter((id) => (prev.z.battle || []).includes(id) && prev.cards[id] && !prev.cards[id].tap && n.cards[id].tap && !(n.glTap !== prev.glTap && (n.glTap || []).includes(id))); // 43589
  const untapped = (n.z.battle || []).filter((id) => (prev.z.battle || []).includes(id) && prev.cards[id] && prev.cards[id].tap && !n.cards[id].tap);
  const manaTapped = (n.z.mana || []).filter((id) => (prev.z.mana || []).includes(id) && prev.cards[id] && !prev.cards[id].tap && n.cards[id].tap);
  const flipped = (n.z.battle || []).filter((id) => (prev.z.battle || []).includes(id) && prev.cards[id] && n.cards[id] && prev.cards[id].n !== n.cards[id].n && n.cards[id].flipFrom && !n.cards[id].noAwk);
  const underOut = [];
  (prev.z.battle || []).forEach((w) => {
    const pu = (prev.cards[w] && prev.cards[w].under) || [];
    const nu = (n.cards[w] && n.cards[w].under) || [];
    const whole = !(n.z.battle || []).includes(w); // 46870：元ごと離れた時は「下を離れた」にならない。「進化クリーチャーの下にあるカードが墓地に置かれた時」（ドリッピー・アルト・コロニス）は1枚ずつ働く（35939）
    pu.forEach((u) => (whole || !nu.includes(u)) && !(n.z.battle || []).includes(u) && underOut.push({ w, u, whole }));
  });
  const sealOut = [];
  (prev.z.battle || []).forEach((w) => ((prev.cards[w] && prev.cards[w].seal) || []).forEach((u) => (n.z.grave || []).includes(u) && !((n.cards[w] && n.cards[w].seal) || []).includes(u) && sealOut.push(u)));
  // 引いた枚数（このターンの何枚目か）
  mem.draws = mem.draws || {};
  const d0 = mem.draws[tk] || 0;
  if (drawn.length) mem.draws[tk] = d0 + drawn.length;
  mem.manas = mem.manas || {};
  const m0 = mem.manas[tk] || 0;
  mem.gls = mem.gls || {}; // このターンに自分の墓地から離れた枚数
  const gl0 = mem.gls[tk] || 0;
  if (gOut.length) mem.gls[tk] = gl0 + gOut.length;
  if (manaIn.length) mem.manas[tk] = m0 + manaIn.length;
  const any = entered.length || drawn.length || disc.length || manaIn.length || manaOut.length || shOut.length || shIn.length || gIn.length || gOut.length || leftB.length || tapped.length || untapped.length || manaTapped.length || flipped.length || underOut.length || sealOut.length;
  if (!any) return out;
  const push = (w, d, i, that, keyx, s = n) => {
    if (!turnOk(d, ctx)) return;
    const oK = onceGo(d, w, i, "", n.turn, ctx, mem);
    if (!oK) return;
    void keyx;
    const c = s.cards[w];
    out.push({ w, oK, name: c ? c.n : "カード", steps: bind(d.steps, w, that, s), that, d });
  };
  // バトルゾーンにある自分のカードの能力
  const watchers = (n.z.battle || []).filter((w) => live(n, w)).map((w) => ({ w, ds: s1Watchers(n.cards[w].c).map((d) => (d.zone ? null : d)) }));
  // 墓地・手札・マナゾーンで働く能力（d.zone）
  // このカード自身が表向きでシールドゾーンに置かれた時・このクリーチャーを召喚した時（召喚する時の知らせ）
  shIn.forEach((x) => {
    const c = n.cards[x];
    if (c && c.up && c.c) s1Watchers(c.c).forEach((d, i) => d.ev === "selfsh" && push(x, d, i, null));
  });
  entered.forEach((x) => {
    const c = n.cards[x];
    if (c && c.c && zoneIn(prev, x) === "use") s1Watchers(c.c).forEach((d, i) => d.ev === "summoning" && push(x, d, i, null));
  });
  // G城（表向きでシールドゾーンにある時に働く）
  (n.z.shield || []).forEach((w) => {
    const c = n.cards[w];
    if (c && c.up && c.c && /G城/.test(c.c.t || "") && (prev.z.shield || []).includes(w)) watchers.push({ w, ds: s1Watchers(c.c).map((d) => (d.zone ? null : d)) });
  });
  ["grave", "hand", "mana", "hyper"].forEach((z) => (n.z[z] || []).forEach((w) => n.cards[w] && n.cards[w].c && watchers.push({ w, ds: s1Watchers(n.cards[w].c).map((d) => (d.zone === z && (prev.z[z] || []).includes(w) ? d : null)) })));
  // バトルゾーンを離れたカード自身の能力（自分のターン中に破壊された時など）は、離れる前の盤面で
  leftB.forEach((w) => {
    const pc = prev.cards[w];
    if (!pc || pc.up === false || !pc.c) return;
    s1Watchers(pc.c).forEach((d, i) => {
      if (d.ev === "bounce" && d.self && (n.z.hand || []).includes(w)) return push(w, d, i, w, "", prev); // 担当 tail1：このクリーチャー自身が手札に戻された
      if (d.ev !== "selfleave") return;
      if (d.destroy && !(n.z.grave || []).includes(w)) return;
      push(w, d, i, null, "", prev);
    });
  });
  watchers.forEach(({ w, ds }) =>
    ds.forEach((d, i) => {
      if (!d) return;
      switch (d.ev) {
        case "enter":
          entered.forEach((x) => {
            if (x === w && !d.self && !d.selfOnly) return;
            if (x !== w && d.selfOnly) return;
            if (x === w && d.other && !d.self) return;
            if (x !== w && entered.indexOf(w) > entered.indexOf(x)) return; // Q&A 34916・36512：1体ずつ出るので、後から出たクリーチャーは、先に出た分では誘発しない
            if (x !== w && !fOk(d.f, ctx && ctx.fitC && d.f && d.f.kw ? ctx.fitC(d.f, x, n) : n.cards[x].c)) return;
            if (x !== w && d.f && !Object.keys(d.f).length && /クリーチャー/.test(d.what || "") && !isCr(n.cards[x].c)) return;
            const from = zoneIn(prev, x);
            if (d.how === "召喚して" && from !== "use" && !n.cards[x].sumd) return; // 担当 tsweep（12-24）：手札から召喚したクリーチャーは use を通らないので、召喚の印 sumd で見る（前は「自分の〜を召喚した時」が働かなかった）
            // Q&A 40221：《戦霊混成 ウルボランス》は、そのターン最初に出たクリーチャーが召喚によって出た時だけ（先に召喚以外で出ていたら、その後の召喚では働かない）
            if (ordNgGC(d, "entN", entNthGC(n, entered, x, isCr))) return; // Q&A 36023：「それがそのターンに出した2体目のクリーチャーであれば」（アクア・ジェスタールーペ）
            if (d.how === "召喚して" && /自分の最初のクリーチャーが召喚によって/.test(String((n.cards[w].c || {}).e || ""))) { const cr = entered.filter((y) => isCr(n.cards[y].c)); if (((n.entCnt && n.entCnt.n) || 0) - (cr.length - 1 - cr.indexOf(x)) !== 1) return; }
            if (/各ターン、自分が最初のクリーチャーを召喚した時、/.test(String((n.cards[w].c || {}).e || "")) && n.sumN && n.sumN.t === n.turn && n.sumN.n !== 1) return; // Q&A 39109：わらしべドリームメイカー（自身を先に召喚していたら、次のクリーチャーは最初ではない）
            if (d.how === "自分の手札から" && from !== "hand" && !(from === "use" && n.cards[x].uFrom === "hand")) return;
            if (d.how === "自分の墓地から" && from !== "grave") return;
            if (d.how === "手札以外のゾーンから" && (from === "hand" || (from === "use" && n.cards[x].uFrom === "hand"))) return;
            const FZ = { マナゾーン: "mana", 手札: "hand", 超次元ゾーン: "hyper", 墓地: "grave" };
            if (d.from && from !== FZ[d.from] && !(from === "use" && n.cards[x].uFrom === FZ[d.from])) return;
            push(w, d, i, x, `:${x}`);
          });
          break;
        case "draw":
          drawn.forEach((x, k) => {
            const nth = d0 + k + 1;
            if (d.nth != null && nth !== d.nth) return;
            if (d.nthMin && nth < d.nthMin) return; // 全カード点検 fc
            push(w, d, i, x, d.once ? "" : `:${x}`);
          });
          break;
        case "disc": {
          const hit = disc.filter((x) => fOk(d.f, n.cards[x].c));
          if (d.each || (d.n == null && !d.first)) hit.forEach( /* Q&A 45463・39439：「手札を捨てた時」は、1枚捨てるたびに1回トリガーする */ (x) => push(w, d, i, x, `:${x}`));
          else if (d.n != null ? hit.length >= d.n : hit.length) push(w, d, i, hit[0], `:${hit[0]}`);
          break;
        }
        case "mana":
          manaIn.forEach((x, k) => {
            if (d.nth != null && m0 + k + 1 !== d.nth) return;
            if (d.nthMin != null && m0 + k + 1 < d.nthMin) return; // 全カード点検 gc：時空の化身エボテム
            if (d.notHand && (prev.z.hand || []).includes(x)) return; // 464：手札以外から
            if (d.what === "多色カード" && !(n.cards[x].c && isMultiCard(n.cards[x].c))) return; // 担当 twin：ツインパクトは両方の面の文明
            if (d.what === "ツインパクトカード" && !(n.cards[x].c && (n.cards[x].c.b || []).length)) return;
            push(w, d, i, x, `:${x}`);
          });
          break;
        case "manaleave":
          if (d.toG) { const g = manaOut.filter((x) => n.z.grave.includes(x)); if (g.length) push(w, d, i, g[0], `:${g[0]}`); break; } // 全カード点検 fc
          if (manaOut.length) push(w, d, i, manaOut[0], `:${manaOut[0]}`);
          break;
        case "manatap":
          manaTapped.forEach((x) => push(w, d, i, x, `:${x}`));
          break;
        case "brk": {
          // 相手のターンに、自分のシールドがブレイクされた。効果で手札に加わった物・かわりの効果で動いた物は数えない（12-28：place の brkL。701.14b・36950）
          const cnt = (z, x) => (z.brkL || []).filter((y) => y === x).length;
          const br = moved("shield", "hand").filter((x) => cnt(n, x) > cnt(prev, x) && (!d.fu || (prev.cards[x] && prev.cards[x].up))); // 並列 G：fu＝表向きのシールドだけ
          if (ctx.vs && ctx.oppTurn && br.length) push(w, d, i, null, `:${br[0]}`);
          break;
        }
        case "shleave": {
          const hit = shOut.filter((x) => (d.to === "grave" ? (n.z.grave || []).includes(x) : d.to === "handgrave" ? (n.z.grave || []).includes(x) || (n.z.hand || []).includes(x) : true));
          hit.forEach((x) => push(w, d, i, x, `:${x}`));
          break;
        }
        case "shput":
          shIn.forEach((x) => (d.what !== "城" || /城/.test((n.cards[x].c && n.cards[x].c.t) || "")) && push(w, d, i, x, `:${x}`));
          // 12-24 tsweep：城はバトルゾーンに置いたまま fort（要塞化したシールド）を持つ形なので、新しく要塞化した城も「城をシールドゾーンに置いた時」（T2・オガプー）
          (n.z.battle || []).forEach((x) => { const c = n.cards[x]; if (!shIn.includes(x) && c && c.fort != null && /城/.test((c.c && c.c.t) || "") && !(prev.cards[x] && prev.cards[x].fort != null && (prev.z.battle || []).includes(x))) push(w, d, i, x, `:${x}`); });
          break;
        case "seal":
          sealOut.forEach((x) => push(w, d, i, x, `:${x}`));
          break;
        case "grave":
          gIn.forEach((x) => {
            if (d.other && x === w) return;
            if (!fOk(d.f, n.cards[x].c)) return;
            if (d.f && /クリーチャー/.test(d.what || "") && !isCr(n.cards[x].c)) return;
            push(w, d, i, x, `:${x}`);
          });
          break;
        case "gleave": {
          if (/はじめて自分の墓地からカードが離れた時/.test(d.text || "") && (gl0 > 0 || !(prev.z.battle || []).includes(w))) break; // Q&A 43059：このターンはじめて離れた時に、もうバトルゾーンにあったカードだけ（グ：ルナグーシ）
          const hit = gOut.filter((x) => fOk(d.f, n.cards[x].c)); // 担当 tail1：「自分の墓地からXが離れた時」
          if (hit.length) push(w, d, i, hit[0], `:${hit[0]}`);
          break;
        }
        case "bounce": // 担当 tail1：自分の（他の）クリーチャーがバトルゾーンから手札に戻された
          leftB.forEach((x) => {
            if (x === w || d.onlySelf || !(n.z.hand || []).includes(x)) return;
            const pc = prev.cards[x];
            if (!pc || pc.up === false || !pc.c || !isCr(pc.c) || !fOk(d.f, pc.c)) return;
            push(w, d, i, x, `:${x}`);
          });
          break;
        case "xgrave": // 担当 tail1：クロスギアがバトルゾーンから墓地に置かれた（自分のもの）
          leftB.forEach((x) => {
            const pc = prev.cards[x];
            if (x === w || !(n.z.grave || []).includes(x) || !pc || !pc.c || !/クロスギア/.test(pc.c.t || "")) return;
            push(w, d, i, null, `:${x}`);
          });
          break;
        case "under":
          underOut.forEach(({ w: h, u, whole }) => {
            if (whole && !d.evoHost) return;
            if (d.selfOnly && h !== w) return;
            if (d.toGrave && !(n.z.grave || []).includes(u)) return;
            if (d.evoHost && !/進化/.test((prev.cards[h] && prev.cards[h].c && prev.cards[h].c.t) || "")) return; // 担当 tail1
            push(w, d, i, u, `:${u}`);
          });
          break;
        case "tap":
          tapped.forEach((x) => {
            if (d.selfOnly ? x !== w : (d.other && x === w) || !isCr(n.cards[x].c) || !fOk(d.f, n.cards[x].c)) return;
            push(w, d, i, x, d.once ? "" : `:${x}`);
          });
          break;
        case "untap":
          if (d.atStart && (n.turn === prev.turn || ctx.oppTurn)) break; // 全カード点検 fa：自分のターンのはじめのアンタップだけ
          untapped.forEach((x) => {
            if (d.selfOnly ? x !== w : (d.other && x === w) || !isCr(n.cards[x].c)) return;
            push(w, d, i, x, `:${x}`);
          });
          break;
        case "otherleave":
          leftB.forEach((x) => x !== w && prev.cards[x] && prev.cards[x].up !== false && push(w, d, i, null, `:${x}`));
          break;
        case "flip":
          if (d.what) flipped.forEach((x) => n.cards[x].c && matchFilter(d.f || {}, n.cards[x].c, "battle") && push(w, d, i, x, `:${x}`)); // 全カード点検 gc
          else if (flipped.includes(w)) push(w, d, i, null);
          break;
        default:
          break;
      }
    })
  );
  return out;
}

// ---------- 相手の盤面（対戦のスナップショット）の変化から ----------
// a・b：相手のスナップショット（前・今）。mv：SoloPlay の oppMoves の結果 [{ n, from, to }]
export function s1OppHits(s0, a, b, mv, ctx) {
  const out = [];
  if (!s0 || !a || !b) return out;
  const tk = `${s0.turn}:${ctx.oppTurn ? "o" : "m"}`;
  const mem = ctx.mem;
  const toGrave = (mv || []).filter((x) => x.to === "grave");
  const fromBattle = (mv || []).filter((x) => x.from === "battle");
  const destroyed = toGrave.filter((x) => x.from === "battle");
  const shA = (a.shield || []).length;
  const shB = (b.shield || []).length;
  const dHand = (b.hand || 0) - (a.hand || 0);
  const dDeck = (a.deck || 0) - (b.deck || 0);
  const drew = dHand > 0 && dDeck > 0 ? Math.min(dHand, dDeck) : 0;
  mem.odraws = mem.odraws || {};
  const od0 = mem.odraws[tk] || 0;
  if (drew) mem.odraws[tk] = od0 + drew;
  const tapNames = (b.battle || []).filter((x, i) => x && x.tap && a.battle && a.battle[i] && a.battle[i].n === x.n && !a.battle[i].tap).map((x) => x.n);
  const tapN = tapNames.length;
  (s0.z.battle || []).forEach((w) => {
    if (!live(s0, w)) return;
    s1Watchers(s0.cards[w].c).forEach((d, i) => {
      if (!(/^o/.test(d.ev) || d.ev === "xgrave") || !turnOk(d, ctx)) return;
      let times = 0;
      let nm = null;
      if (d.ev === "ograve") {
        const hit = toGrave.filter((x) => !d.fromZ || d.fromZ.includes(x.from)).filter((x) => d.what === "カード" || (ctx.findCard && (() => { const oc = ctx.findCard(x.n); return oc ? (d.what === "呪文" ? /呪文/.test(oc.t || "") : isCr(oc)) : false; })()));
        times = hit.length;
        nm = hit[0] && hit[0].n;
      } else if (d.ev === "xgrave") {
        const hit = destroyed.filter((x) => ctx.findCard && (() => { const oc = ctx.findCard(x.n); return !!oc && /クロスギア/.test(oc.t || ""); })()); // 担当 tail1：相手のクロスギア
        times = hit.length;
        nm = hit[0] && hit[0].n;
      } else if (d.ev === "omanadeck") times = (mv || []).filter((x) => x.to === "mana" && x.from === "deck").length ? 1 : 0; // 担当 tail1：山札からマナへ（1回の置き方で1回（仮））
      else if (d.ev === "oshleave") times = 0; // 12-24 tsweep：fx/fa.js の oppShLeaveFa が数える（前はここと二重に誘発した：頂上混成 BAKUONSOOO8th）
      else if (d.ev === "oshput") times = b && a && (b.shp != null || a.shp != null) ? Math.max(0, (b.shp || 0) - (a.shp || 0)) : Math.max(0, shB - shA);
      else if (d.ev === "oleave") (times = fromBattle.length), (nm = fromBattle[0] && fromBattle[0].n);
      else if (d.ev === "odestroy") (times = destroyed.length), (nm = destroyed[0] && destroyed[0].n);
      else if (d.ev === "odraw") {
        if (d.firstOpp) times = ctx.oppTurn && od0 === 0 && drew > 0 ? 1 : 0;
        else for (let k = 0; k < drew; k++) if ((d.nthMin == null || od0 + k + 1 >= d.nthMin) && !(d.noStart && ctx.oppTurn && od0 + k === 0)) times++; // noStart：相手のターンのはじめのドローは数えない
        if (/そのターンに相手が引く1枚目でなければ/.test(d.text)) times = 0;
        if (/そのターンに相手が引く1枚目でなければ/.test(d.text)) for (let k = 0; k < drew; k++) if (od0 + k + 1 >= 2) times++;
      } else if (d.ev === "otap") (times = tapN), (nm = tapNames[0] || null);
      for (let k = 0; k < Math.min(times, 10); k++) {
        const oK = onceGo(d, w, i, "", s0.turn, ctx, mem);
        if (!oK) break;
        const steps = bind(d.steps, w, null, s0).map((y) => (y.k === "ocast" && y.thatName ? { ...y, names: nm ? [nm] : [], thatName: undefined, by: s0.cards[w].n, text: `相手の《${nm || "呪文"}》を、相手の墓地からコストを支払わずに唱える（任意）` } /* 続き16 */ : y.k === "manual" && nm ? { ...y, text: `（相手の《${nm}》）${y.text}` } : y.f && y.f.ltThat ? { ...y, f: { ...y.f, ltThat: undefined, ltName: nm || "" } } : y.f && y.f.oppThatName ? { ...y, noSel: 1, f: { ...y.f, oppThatName: undefined, nameEq: nm || "\u0000" }, cond: nm ? `《${nm}》` : y.cond } : y));
        out.push({ w, oK, name: s0.cards[w].n, steps, d, oppName: nm });
      }
    });
  });
  return out;
}

// ---------- 相手の効果で自分のクリーチャーが選ばれた時 ----------
export function s1Chosen(s0, ids, ctx) {
  const out = [];
  if (!s0 || !ids || !ids.length) return out;
  const mine = ids.filter((id) => (s0.z.battle || []).includes(id));
  if (!mine.length) return out;
  (s0.z.battle || []).forEach((w) => {
    if (!live(s0, w)) return;
    s1Watchers(s0.cards[w].c).forEach((d, i) => {
      if (d.ev !== "chosen" || !turnOk(d, ctx)) return;
      if (d.selfOnly && !mine.includes(w)) return;
      if (!d.selfOnly && (d.f || d.other) && !mine.some((x) => !(d.other && x === w) && s0.cards[x] && isCr(s0.cards[x].c) && fOk(d.f, s0.cards[x].c))) return; // 担当 tail1
      const oK = onceGo(d, w, i, "", s0.turn, ctx, ctx.mem);
      if (!oK) return;
      out.push({ w, oK, name: s0.cards[w].n, steps: bind(d.steps, w, null, s0), d });
    });
  });
  return out;
}

// ---------- バトルする時 ----------
// → { effs: [{ w, name, steps }], after: "grave" | "deck" | null }
export function s1Battle(s0, id, ctx) {
  const res = { effs: [], after: null };
  if (!s0 || id == null || !s0.cards[id]) return res;
  const card = s0.cards[id];
  (s0.z.battle || []).concat((s0.z.battle || []).includes(id) ? [] : [id]).forEach((w) => {
    const c = s0.cards[w];
    if (!c || !c.c || (w !== id && !live(s0, w))) return;
    s1Watchers(c.c).forEach((d, i) => {
      if (d.ev !== "battle" || !turnOk(d, ctx)) return;
      if (d.selfOnly && w !== id) return;
      if (!d.selfOnly && (!isCr(card.c) || !fOk(d.f, card.c))) return;
      if (d.vsWhat) return; // 相手のクリーチャーの種類を見るものは手で
      if (d.after) {
        if (w === id && !(d.afterNoEvo && (/進化/.test(card.c.t || "") || (card.under || []).length))) res.after = d.after;
        return;
      }
      const oK = onceGo(d, w, i, "", s0.turn, ctx, ctx.mem);
      if (!oK) return;
      res.effs.push({ w, oK, name: c.n, steps: bind(d.steps, w, id, s0), d });
    });
  });
  return res;
}

// ---------- 自分のクリーチャーの攻撃の終わりに ----------
// id：攻撃した自分のクリーチャー（離れていても見る）→ [{ w, name, steps }]
export function s1AtkEnd(s0, id, ctx) {
  const out = [];
  if (!s0 || id == null || !s0.cards[id] || !s0.cards[id].c) return out;
  const ac = s0.cards[id].c;
  (s0.z.battle || []).forEach((w) => {
    if (!live(s0, w)) return;
    s1Watchers(s0.cards[w].c).forEach((d, i) => {
      if (d.ev !== "atkend" || !turnOk(d, ctx) || !isCr(ac) || !fOk(d.f, ac)) return;
      const oK = onceGo(d, w, i, "", s0.turn, ctx, ctx.mem);
      if (!oK) return;
      out.push({ w, oK, name: s0.cards[w].n, steps: bind(d.steps, w, id, s0), d });
    });
  });
  return out;
}

// ---------- ほかのカードの「〜を自分のマナゾーン（墓地）から召喚してもよい（唱えてもよい）」 ----------
// バトルゾーンにあるカードの能力で、マナゾーン・墓地のカードを使えるようにする（SoloPlay の使い方の一覧に出す）
// → [{ zones, f, spell（唱える）, any（実行：どちらでも）, once（"each"|"mine"）, myTurn, entryTurn（出たターンの間だけ）, cond, after（"deckbottom"）, text }]
const ZU_RE = /^(?:(.{2,40}?(?:あれば|なら|なければ))、)?(自分のターン(?:中)?に[1一]度、|自分のターン中(?:に)?、?|各ターン(?:に[1一]度)?、|このクリーチャーが出たターンの間、)?(?:(.{2,40}?(?:あれば|なら|なければ))、)?(?:自分の(マナゾーン|墓地)から)?(.{1,30}?)を(?:[0-9]+(?:体|枚)、?)?(?:自分の(マナゾーン(?:または墓地)?|墓地(?:またはマナゾーン)?)から)?、?(召喚|唱え|実行)(?:し)?てもよい。?(.*)$/; // 担当 s5：「唱えてもよい」も読む
const zuCache = new Map();
export function zoneUseS1(card) {
  if (!card || !card.e) return [];
  if (zuCache.has(card.e)) return zuCache.get(card.e);
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.replace(/^\s*[■●]\s*/, "").trim();
    // 「各ターンに1度、クリーチャーを自分のマナゾーン（墓地）から召喚してもよい」は SoloPlay がもとから読む
    if (/^(?:各ターンに1度、)?クリーチャーを自分の(?:マナゾーン|墓地)から召喚してもよい/.test(l)) continue;
    const m = l.match(ZU_RE);
    if (!m) continue;
    const [, c1, when, c2, z1, what0, z2, verb, rest] = m;
    const zw = z1 || z2;
    if (!zw || /^この|^その|それ|相手/.test(what0)) continue;
    const zones = /または/.test(zw) ? ["mana", "grave"] : [zw === "墓地" ? "grave" : "mana"];
    const what = what0.replace(/^自分の/, "").replace(/[0-9]+(?:体|枚)$/, "").replace(/・?カード$/, "");
    const f = what ? parseFilter(what) : {};
    if (f.loose) continue;
    out.push({
      zones,
      f,
      spell: verb === "唱え",
      any: verb === "実行",
      once: when && /各ターン/.test(when) ? "each" : (when && /度/.test(when)) || /[1一](?:体|枚|つ)、?自分の(?:マナゾーン|墓地)(?:または(?:マナゾーン|墓地))?から/.test(l) ? "mine" : null, // 「1体、〜から召喚してもよい」は1ターンに1体だけ（Q&A 43467・ユーザーの決まり 12-24）
      myTurn: !!when && /自分のターン/.test(when),
      entryTurn: !!when && /出たターンの間/.test(when),
      cond: c1 || c2 || "",
      after: /山札の(?:一番)?下に置/.test(rest || "") ? "deckbottom" : null,
      text: l,
    });
  }
  zuCache.set(card.e, out);
  return out;
}

// ---------- 進化元の種族・文明を問わない（「このクリーチャーの上に、どの種族の進化クリーチャーを置いてもよい」） ----------
// → { race, civ }（問わないもの）か null。effects.js の evoMatch が使う
export function evoAnyS1(c) {
  if (!c) return null;
  if (c._evoAny) return c._evoAny; // 中途半端の点検 21：ほかのカードが与える（クロスギア・オーラ・KUMPU-外套膝92。SoloPlay の evoAnyApply）
  const e = [c, ...(c.b || [])].map((f) => String((f && f.e) || "")).join("\n").normalize("NFKC");
  const m = e.match(/(?:^|\n)\s*(?:[A-Z]{2}\s*[−\-―]\s*)?(?:この(?:クリーチャー|タマシード)の上に、?(?:自分の)?(?:どの|どんな|好きな)(種族|文明)の(?:NEOクリーチャーまたは)?進化クリーチャーを置いてもよい|(?:どの|どんな|好きな)(種族|文明)の進化クリーチャーを、?この(?:クリーチャー|タマシード)の上に置いてもよい)/);
  if (!m) return null;
  const k = m[1] || m[2];
  return { race: k === "種族", civ: k === "文明" };
}
// 続き5：「自分の名前に《X》とある進化クリーチャーを、このクリーチャーの上に置いてもよい」→ X
export function evoNameS1(c) {
  if (!c) return null;
  const e = [c, ...(c.b || [])].map((f) => String((f && f.e) || "")).join("\n").normalize("NFKC");
  const m = e.match(/(?:^|\n)\s*自分の名前に《([^》]+)》とある進化クリーチャーを、?この(?:クリーチャー|タマシード)の上に置いてもよい/);
  return m ? m[1] : null;
}
// 進化元の条件から、問わないもの（種族の言葉・文明）を外す
export function evoRelaxS1(f, any) {
  if (!f || !any) return f;
  const g = { ...f };
  if (any.race) delete g.word;
  if (any.civ) delete g.civ;
  if (g.any) g.any = g.any.map((x) => evoRelaxS1(x, any));
  return g;
}

// ---------- 相手がカードを使った時（対戦） ----------
// used：[{ n, oc（カードの情報。なければ null）, spell }] → [{ w, name, steps, oppName }]
export function s1OppUse(s0, used, ctx) {
  const out = [];
  if (!s0 || !used || !used.length) return out;
  (s0.z.battle || []).forEach((w) => {
    if (!live(s0, w)) return;
    s1Watchers(s0.cards[w].c).forEach((d, i) => {
      if (d.ev !== "ouse" || !turnOk(d, ctx)) return;
      used.forEach((u) => {
        const sp = u.spell || (!!u.oc && /呪文/.test(u.oc.t || "") && !isCr(u.oc));
        if (sp ? !d.spell : !d.creature) return;
        if (d.f && Object.keys(d.f).length && !(u.oc && fOk(d.f, u.oc))) return;
        const oK = onceGo(d, w, i, "", s0.turn, ctx, ctx.mem);
        if (!oK) return;
        const steps = bind(d.steps, w, null, s0).map((y) => (y.k === "manual" ? { ...y, text: `（相手の《${u.n}》）${y.text}` } : y.k === "ocast" && y.thatName ? { ...y, names: [u.n], thatName: undefined, by: s0.cards[w].n, text: `相手の《${u.n}》を、相手の墓地からコストを支払わずに唱える（任意）` } : y.f && y.f.oppThatName ? { ...y, noSel: 1, f: { ...y.f, oppThatName: undefined, nameEq: u.n } } : y)); // 続き16：ocast の thatName
        out.push({ w, oK, name: s0.cards[w].n, steps, oppName: u.n });
      });
    });
  });
  return out;
}
// 点検用（tools/sweep/datacheck.mjs）：その文をほかの読み方で処理しているか
export const handledElsewhereS1 = (l) => handledElsewhere(l);
