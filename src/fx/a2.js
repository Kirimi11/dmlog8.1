// 担当 a（2回目）の追加の読み取り
//   joinA2(text)       … joinFix の前に本文全体を整える（フリーズ：「選び、タップする。そのクリーチャーは次の相手のターンのはじめにアンタップしない」を1文の印に）
//   preA2(s, ctx)      … parseSentence の最初に見る（印の文だけ。ほかは null）
//   atkLineA2(l)       … allyAtkWatchers が読む前の1行（<アバレチェーン>：「それがこのターン最初の攻撃なら」→ はじめての攻撃）
//   eqAtkWatchers(card)… 「これをクロスした（装備した）クリーチャーが攻撃する時、〜」（クロスギア・ドラグハート・ウエポン）
//                         → allyAtkWatchers と同じ形。SoloPlay.jsx の allyAtk で、攻撃するクリーチャーにクロス（装備）しているカードだけ使う
import { fxParse, allyAtkWatchers, cleanText, parseBody, parseFilter } from "../effects.js";

// ---------- 本文全体の下ごしらえ ----------
// フリーズ（相手のクリーチャーをタップして、次の相手のターンのはじめにアンタップさせない）
const FRZ_RE = /(^|。|\n|▶|■)(?:バトルゾーンにある)?相手の([^。]{0,30}?)クリーチャーを(\d+)体(まで)?選(?:び|んで)、タップする。(?:次の相手のターンのはじめに、)?(?:その|それらの|選んだ)クリーチャーは、?(?:次の相手のターンのはじめに)?アンタップ(?:し|され)ない。/g;
export function joinA2(text) {
  let t = String(text || "")
    // 「このクリーチャーのパワーは+4000される」→「パワーを+4000する」（「このターン、」のあと）
    .replace(/((?:^|。|、)(?:この|その)ターン(?:の終わりまで)?、)このクリーチャーのパワーは、?([+\-−]\d+)され(?:る)?。/g, (m0, a, n) => `${a}このクリーチャーのパワーを${n.replace("−", "-")}する。`)
    // 「自分のマナゾーンにあるカードを2枚、アンタップする」：マナゾーンのカード（バトルゾーンと読み違えない）
    .replace(/(^|。|、)自分のマナゾーンにあるカードを(\d+)枚(まで)?、アンタップする/g, "$1自分のマナゾーンのカードを$2枚$3アンタップする");
  t = t
    // 「その中から光のカードと水のカードを1枚ずつ選び、手札に加える」→ 1枚ずつ2回に分けて選ぶ
    .replace(/その中から([^。、]{1,20}?)と([^。、]{1,20}?)を1枚ずつ選び、(手札に加える|墓地に置く|マナゾーンに置く)。/g, "その中から$1を1枚選び、$3。その中から$2を1枚選び、$3。")
    // 「このターン自分のアウトレイジはブロックされない」（読点なし・種族だけ）
    .replace(/(^|。)このターン、?自分の([^、。・\d]{1,20}?)はブロックされない。/g, (m0, a, w) => (/クリーチャー|体|枚|つ/.test(w) ? m0 : `${a}このターン、自分の${w}・クリーチャーはすべてブロックされない。`))
    // 「このターン、（バトルゾーンにある）相手（自分）のクリーチャーすべてのパワーは-1000される」→「パワーを-1000する」（「〜され、〜される」は2文に）
    .replace(/((?:^|。)(?:この|その)ターン(?:の終わりまで)?、)(?:バトルゾーンにある)?(自分|相手)のクリーチャーすべてのパワーは、?([+\-−]\d+)され、(?:バトルゾーンにある)?(自分|相手)のクリーチャーすべてのパワーは、?([+\-−]\d+)され(?:る)?。/g, (m0, a, w1, n1, w2, n2) => `${a}${w1}のクリーチャーすべてのパワーを${n1.replace("−", "-")}する。このターン、${w2}のクリーチャーすべてのパワーを${n2.replace("−", "-")}する。`)
    .replace(/((?:^|。)(?:この|その)ターン(?:の終わりまで)?、)(?:バトルゾーンにある)?(自分|相手)のクリーチャーすべてのパワーは、?([+\-−]\d+)され(?:る)?。/g, (m0, a, w1, n1) => `${a}${w1}のクリーチャーすべてのパワーを${n1.replace("−", "-")}する。`)
    // 「このターン、相手のクリーチャーすべてのパワーを-1000し、自分のクリーチャーすべてのパワーを+1000する」→ 2文に
    .replace(/((?:この|その)ターン、)(相手のクリーチャーすべてのパワーを-\d+)し、(自分のクリーチャーすべてのパワーを\+\d+する。)/g, "$1$2する。このターン、$3");
  if (!/アンタップ(?:し|され)ない/.test(t)) return t;
  t = t.replace(FRZ_RE, (m0, h, w, n, u) => `${h}【AFRZ】相手の${w}クリーチャーを${n}体${u || ""}選び、タップする。`);
  return t;
}

// ---------- 1文の読み取り（印の文だけ） ----------
export function preA2(s0, ctx) {
  const s = String(s0 || "").trim();
  let m2;
  const m = s.match(/^((?:その後、|そうしたら、|そうした場合、)?)【AFRZ】(.*)$/);
  if (m) {
    const r = fxParse(m[1] + m[2], ctx || {});
    if (Array.isArray(r) && r.length === 1 && r[0].k === "oact" && r[0].to === "tap" && r[0].zone === "battle")
      return [{ ...r[0], frz: true, text: `${String(r[0].text || m[2]).replace(/。$/, "")}（次の相手のターンのはじめにアンタップしない）` }];
    return [{ k: "manual", text: `${m[1]}${m[2]}次の相手のターンのはじめに、そのクリーチャーはアンタップしない。` }];
  }
  // 「これをクロスした（装備した）クリーチャーをアンタップする（してもよい）」（a_run.js の equntap）
  if ((m2 = s.match(/^これを(?:クロス|装備)(?:した|している)クリーチャーをアンタップ(する|してもよい)。?$/))) return [{ k: "fxa", op: "equntap", may: m2[1] !== "する", text: s.replace(/。$/, "") }];
  // 「攻撃の後、破壊する」（ねじれる者ボーン・スライム）
  if ((m2 = s.match(/^攻撃の後、(破壊する|手札に戻す)。?$/))) return [{ k: "afteratk", to: m2[1] === "破壊する" ? "grave" : "hand", text: s.replace(/。$/, "") }];
  // 「このターン次に使うアーマードのコストを6少なくする」「このターン次に召喚する自分のビートジョッキーのコストを最大3少なくしてもよい」
  // 「このターン中、次に自分のクリーチャーを召喚する時、その召喚コストを1少なくしてもよい」→ 次に召喚するクリーチャーのコストを少なく（nextred）
  const nr = (w0, n) => {
    const w = String(w0 || "").replace(/・?クリーチャー$/, "");
    return [{ k: "nextred", n: +n, f: w ? parseFilter(w + "・クリーチャー") : {}, text: s }];
  };
  if ((m2 = s.match(/^このターン(?:中)?、?次に(?:使う|召喚する)(?:自分の)?([^、。]{1,20}?)のコストを(?:最大)?(\d+)少なく(?:する|してもよい)。?$/)) && !/呪文|カード|^自分の/.test(m2[1]) && !/^このターン、次に召喚する自分の/.test(s)) return nr(m2[1], m2[2]);
  if ((m2 = s.match(/^このターン(?:中)?、?次に自分の([^、。]{0,20}?)クリーチャーを召喚する時、その召喚コストを(\d+)少なくしてもよい。?$/))) return nr(m2[1], m2[2]);
  // 「このターン、このクリーチャーのパワーを2倍にし、〜を与える」：いまのパワーをもう一度足す（fxaDyn の dynPow.selfPow）
  const d = s.match(/^((?:このクリーチャーを)?アンタップし、)?(?:この|その)ターン、このクリーチャーのパワーを2倍(?:に)?(?:し、(.+?)|する)。?$/);
  if (d) {
    let g = { k: "grant", target: "self", f: null, until: "turn", power: 0, kws: [], bplus: 0 };
    if (d[2]) {
      const r = fxParse(`このターン、このクリーチャーに${d[2]}。`, ctx || {});
      if (!(Array.isArray(r) && r.length === 1 && r[0].k === "grant" && r[0].target === "self" && !r[0].power)) return null;
      g = r[0];
    }
    const grant = { ...g, text: s.replace(/。$/, "").replace(/^(?:このクリーチャーを)?アンタップし、/, "").replace(/^その/, "この"), dynPow: { selfPow: true, n: 1 } };
    return d[1] ? [{ k: "tapself", tap: false, may: false }, grant] : [grant];
  }
  return null;
}

// ---------- 行の書き方をそろえる（cleanText の最後に通す） ----------
// 条件つきの「攻撃する時」「バトルに勝った時」を、ふつうのきっかけ＋条件（parseIf で condA2 が読む）に直す
export function normA2(t0) {
  let t = String(t0 || "");
  t = t
    // 書き方のゆれ：「バトルで勝った時」「このクリーチャーが、どこからでも墓地に」「このクリーチャーバトルゾーンに出た時」「EXライフ」シールドが自分のシールドゾーンを離れた時
    .replace(/(^|\n)(\s*)このクリーチャーがバトルで勝った時、/g, "$1$2このクリーチャーがバトルに勝った時、")
    .replace(/(^|\n)(\s*)このクリーチャーが、どこからでも(?:自分の)?墓地に置かれた時、/g, "$1$2このクリーチャーがどこからでも墓地に置かれた時、")
    .replace(/(^|\n)(\s*)このクリーチャーバトルゾーンに出た時、/g, "$1$2このクリーチャーが出た時、")
    .replace(/このクリーチャーの「EXライフ」シールドが自分のシールドゾーンを離れた時、/g, "このクリーチャーの「EXライフ」シールドが離れた時、");
  if (!/攻撃する時|バトルに勝った時|バトルゾーンにある間|他のクリーチャーが破壊された時/.test(t)) return t;
  return t
    // 「このクリーチャーまたは他のクリーチャーが破壊された時」：見える自分のクリーチャーだけ（相手のクリーチャーは手で）（leaveWatchers）
    .replace(/(^|\n)(\s*)このクリーチャーまたは他のクリーチャーが破壊された時、/g, "$1$2このクリーチャーまたは自分の他のクリーチャーが破壊された時、")
    // 「このクリーチャーがバトルゾーンにある間、自分の〜が出た時」→「自分の〜が出た時」（enterWatchers）
    .replace(/(^|\n)(\s*)このクリーチャーがバトルゾーンにある間、(自分の[^\n、。]{0,40}?が(?:バトルゾーンに)?出た時、)/g, "$1$2$3")
    // 各ターンはじめて攻撃する時（そのターン1度だけ。c.js の【ONCE:atk】）
    .replace(/(^|\n)(\s*)このクリーチャー(?:が、?|は、)各ターン、?(?:はじめて|最初に)攻撃する時、(?:アンタップする。)?/g, (m0, a, b) => `${a}${b}このクリーチャーが攻撃する時、【ONCE:atk】${/アンタップする。$/.test(m0) ? "このクリーチャーをアンタップする。" : ""}`)
    // リンクしていて（リンクしている間）攻撃する時・バトルに勝った時
    .replace(/(^|\n)(\s*)このクリーチャーがリンクしていて攻撃する時、/g, "$1$2このクリーチャーが攻撃する時、このクリーチャーがリンクしているなら、")
    .replace(/(^|\n)(\s*)このクリーチャーがリンクして(?:いて|いる間、)バトルに勝った時、/g, "$1$2このクリーチャーがバトルに勝った時、このクリーチャーがリンクしているなら、")
    // 攻撃する相手で変わるもの・出たターンだけのもの
    .replace(/(^|\n)(\s*)このクリーチャーが(相手プレイヤー|クリーチャー)を攻撃する時、/g, "$1$2このクリーチャーが攻撃する時、このクリーチャーが$3を攻撃しているなら、")
    .replace(/(^|\n)(\s*)このクリーチャーが出たターンに攻撃する時、/g, "$1$2このクリーチャーが攻撃する時、このクリーチャーが出たターンなら、");
}

// parseIf の条件（normA2 で作ったもの）
export function condA2(c) {
  let m;
  if ((m = String(c || "").match(/^このクリーチャーが(相手プレイヤー|クリーチャー)を攻撃してい(?:る)?$/))) return { atkTgt: m[1] === "クリーチャー" ? "creature" : "player" };
  if (/^このクリーチャーが出たターン$/.test(c)) return { selfNew: true };
  return null;
}

// ---------- 「自分のクリーチャーが攻撃する時」の行 ----------
export function atkLineA2(l) {
  let t = String(l || "");
  // <アバレチェーン>自分のクリーチャーが攻撃する時、それがこのターン最初の攻撃なら、〜
  if (/^<アバレチェーン>/.test(t))
    t = t.replace(/^<アバレチェーン>\s*/, "").replace(/^(自分のクリーチャーが攻撃する時、)それがこのターン最初の攻撃なら、/, "$1それがそのターンはじめての攻撃であれば、");
  // 「相手の〜を1体選ぶ。このターン、そのクリーチャーの〜」の「そのクリーチャー」は選んだクリーチャー（攻撃しているクリーチャーと読み違えない）
  t = t.replace(/((?:バトルゾーンにある)?相手の[^。]{0,30}?を\d+体)選ぶ。((?:この|その)ターン、)そのクリーチャー(?=の)/g, "$1選び、$2その選んだクリーチャー");
  // フリーズの2文（「そのクリーチャー」を攻撃しているクリーチャーと読み違えないように、先に1文にする）
  if (/アンタップ(?:し|され)ない/.test(t)) t = joinA2(t);
  return t;
}

// ---------- クロスギア・ウエポン：これをクロスした（装備した）クリーチャーが攻撃する時 ----------
const EQ_ATK = /^これを(?:クロス|装備)(?:した|している)クリーチャーが攻撃する時、/;
export function eqAtkWatchers(card) {
  if (!card || !card.e || !/クロスギア|ウエポン/.test(card.t || "")) return [];
  const ls = cleanText(card.e)
    .split("\n")
    .map((x) => x.trim())
    .filter((x) => EQ_ATK.test(x));
  if (!ls.length) return [];
  const out = [];
  for (const l of ls) {
    // 「そのクリーチャー」は攻撃しているクリーチャー（allyAtkWatchers の読み方と同じ）
    const r = allyAtkWatchers({ ...card, e: l.replace(EQ_ATK, "自分のクリーチャーが攻撃する時、") });
    for (const d of r) {
      if (!d.steps.length || d.steps.every((y) => y.k === "manual")) continue;
      // 「相手の〜を選ぶ。そのクリーチャーは〜」の「そのクリーチャー」は選んだクリーチャー（攻撃しているクリーチャーではない）。相手に頼む文になった攻撃クリーチャーへの効果も使わない
      if (d.steps.some((y) => y.atk && (y.k === "opp" || /相手の[^。]*選(?:ぶ|び|んで)/.test(l)))) continue;
      out.push({ ...d, text: l, eq: true });
    }
  }
  return out;
}

// 「これをクロスした（装備した）クリーチャーが破壊された時／バトルに勝った時、〜」→ [{ text, steps, eqSelf }]
// eqSelf：「そのクリーチャー」（クロスしているクリーチャー）への効果（SoloPlay.jsx では src をそのクリーチャーにする）
function eqLines(card, re) {
  if (!card || !card.e || !/クロスギア|ウエポン/.test(card.t || "")) return [];
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.trim();
    const m = l.match(re);
    if (!m) continue;
    const body = m[1];
    const self = /そのクリーチャー/.test(body);
    if (self && /相手|それ以外|他の/.test(body)) continue;
    const steps = parseBody(self ? body.replace(/そのクリーチャー/g, "このクリーチャー") : body);
    if (!steps.length || steps.every((y) => y.k === "manual")) continue;
    out.push({ text: l, steps, eqSelf: self });
  }
  return out;
}
export const eqDestroyWatchers = (card) => eqLines(card, /^これを(?:クロス|装備)(?:した|している)クリーチャーが破壊された時、(.+)$/);
export const eqBwinWatchers = (card) => eqLines(card, /^これを(?:クロス|装備)(?:した|している)クリーチャーがバトルに勝った時、(.+)$/);

// 「このカードが自分のシールドゾーンに表向きであれば、自分のクリーチャーが攻撃する時、〜」（全力艦長 イカリなど）
// → allyAtkWatchers と同じ形。SoloPlay.jsx の allyAtk で、表向きのシールドのカードだけ使う
const SH_ATK = /^このカードが自分のシールドゾーン(?:に|で)表向きであれば、(?=自分の[^、。]*?クリーチャーが攻撃する時、)/;
export function shAtkWatchers(card) {
  if (!card || !card.e) return [];
  const ls = cleanText(card.e).split("\n").map((x) => x.trim()).filter((x) => SH_ATK.test(x));
  if (!ls.length) return [];
  return allyAtkWatchers({ ...card, e: ls.map((x) => x.replace(SH_ATK, "")).join("\n") }).filter((d) => d.steps.length && !d.steps.every((y) => y.k === "manual"));
}

// 「このクリーチャーが表向きで自分のシールドゾーンに置かれた時、〜」（ギャラクシールドなど）→ [{ text, steps }]
// SoloPlay.jsx の shieldCheck で、表向きでシールドゾーンに置かれた（表向きになった）そのカード自身が使う
export function selfShieldWatchers(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.trim();
    const m = l.match(/^この(?:クリーチャー|カード|タマシード)が表向きで(?:自分の)?シールドゾーンに置かれた時、(?:(?:または|あるいは)、?(?:バトルゾーンに)?出た時、)?(.+)$/);
    if (!m) continue;
    const steps = parseBody(m[1].replace(/(相手の[^。、]{0,30}?クリーチャーを\d+体(?:まで)?選び)タップする/g, "$1、タップする"));
    if (!steps.length || steps.every((y) => y.k === "manual")) continue;
    out.push({ text: l, steps });
  }
  return out;
}
