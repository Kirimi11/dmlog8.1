// 担当 a（2回目）の追加の読み取り
//   joinA2(text)       … joinFix の前に本文全体を整える（フリーズ：「選び、タップする。そのクリーチャーは次の相手のターンのはじめにアンタップしない」を1文の印に）
//   preA2(s, ctx)      … parseSentence の最初に見る（印の文だけ。ほかは null）
//   atkLineA2(l)       … allyAtkWatchers が読む前の1行（<アバレチェーン>：「それがこのターン最初の攻撃なら」→ はじめての攻撃）
//   eqAtkWatchers(card)… 「これをクロスした（装備した）クリーチャーが攻撃する時、〜」（クロスギア・ドラグハート・ウエポン）
//                         → allyAtkWatchers と同じ形。SoloPlay.jsx の allyAtk で、攻撃するクリーチャーにクロス（装備）しているカードだけ使う
import { fxParse, allyAtkWatchers, cleanText, parseBody } from "../effects.js";

// ---------- 本文全体の下ごしらえ ----------
// フリーズ（相手のクリーチャーをタップして、次の相手のターンのはじめにアンタップさせない）
const FRZ_RE = /(^|。|\n|▶|■)(?:バトルゾーンにある)?相手の([^。]{0,30}?)クリーチャーを(\d+)体(まで)?選(?:び|んで)、タップする。(?:次の相手のターンのはじめに、)?(?:その|それらの|選んだ)クリーチャーは、?(?:次の相手のターンのはじめに)?アンタップ(?:し|され)ない。/g;
export function joinA2(text) {
  let t = String(text || "")
    // 「このクリーチャーのパワーは+4000される」→「パワーを+4000する」（「このターン、」のあと）
    .replace(/((?:^|。|、)(?:この|その)ターン(?:の終わりまで)?、)このクリーチャーのパワーは、?([+\-−]\d+)され(?:る)?。/g, (m0, a, n) => `${a}このクリーチャーのパワーを${n.replace("−", "-")}する。`)
    // 「自分のマナゾーンにあるカードを2枚、アンタップする」：マナゾーンのカード（バトルゾーンと読み違えない）
    .replace(/(^|。|、)自分のマナゾーンにあるカードを(\d+)枚(まで)?、アンタップする/g, "$1自分のマナゾーンのカードを$2枚$3アンタップする");
  if (!/アンタップ(?:し|され)ない/.test(t)) return t;
  t = t.replace(FRZ_RE, (m0, h, w, n, u) => `${h}【AFRZ】相手の${w}クリーチャーを${n}体${u || ""}選び、タップする。`);
  return t;
}

// ---------- 1文の読み取り（印の文だけ） ----------
export function preA2(s0, ctx) {
  const s = String(s0 || "").trim();
  const m = s.match(/^((?:その後、|そうしたら、|そうした場合、)?)【AFRZ】(.*)$/);
  if (m) {
    const r = fxParse(m[1] + m[2], ctx || {});
    if (Array.isArray(r) && r.length === 1 && r[0].k === "oact" && r[0].to === "tap" && r[0].zone === "battle")
      return [{ ...r[0], frz: true, text: `${String(r[0].text || m[2]).replace(/。$/, "")}（次の相手のターンのはじめにアンタップしない）` }];
    return [{ k: "manual", text: `${m[1]}${m[2]}次の相手のターンのはじめに、そのクリーチャーはアンタップしない。` }];
  }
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
  if (!/攻撃する時|バトルに勝った時|バトルゾーンにある間/.test(t)) return t;
  return t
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
