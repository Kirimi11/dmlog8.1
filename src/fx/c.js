// 追加の文の読み取り（担当 c）：parseSentence が「手で処理」にした文を、ここで手順にできれば返す（できなければ null）
// effects.js の関数（parseFilter・parseBody など）は import して使ってよい
import { parseFilter, matchFilter } from "../effects.js";

// ---------- 言い回しの違いをそろえる（cleanText の最後に通す） ----------
// 「〜とき、」「自分のターン終了時、」などの書き方の違いで、能力のきっかけが読み取れず黙って無視されていたもの
// 【ONCE:種類】【SPF:呪文の条件】は parseFace で条件（if）の手順にする印（cWrap）
const NOT_CRE = /(?:クリーチャー|エレメント|タマシード|カード|シールド|呪文|オーラ|クロスギア|ウエポン|フィールド|城|これ|プレイヤー)$/;
export function normC(t) {
  return String(t || "")
    .replace(/(た|る)とき、/g, "$1時、")
    .replace(/(^|\n)(\s*)自分のターン(?:の)?終了時、/g, "$1$2自分のターンの終わりに、")
    .replace(/(^|\n)(\s*)自分のターンが終わる時、/g, "$1$2自分のターンの終わりに、")
    .replace(/(^|\n)(\s*)自分のターン(?:の)?開始時、/g, "$1$2自分のターンのはじめに、")
    .replace(/(^|\n)(\s*)相手のターン(?:の)?終了時、/g, "$1$2相手のターンの終わりに、")
    .replace(/このクリーチャーがバトルゾーンから自分の墓地に置かれる時、墓地に置くかわりに/g, "このクリーチャーが破壊される時、墓地に置くかわりに")
    .replace(/このクリーチャーをバトルゾーンに出した時、/g, "このクリーチャーが出た時、")
    // 各ターン、はじめて〜した時：そのターンに1度だけ
    .replace(/(^|\n)(\s*)各ターン、このクリーチャーが(?:はじめて|最初に)攻撃する時、/g, "$1$2このクリーチャーが攻撃する時、【ONCE:atk】")
    .replace(/(^|\n)(\s*)各ターン、このクリーチャーが(?:はじめて|最初に)タップ(?:し|され)た時、/g, "$1$2このクリーチャーがタップした時、【ONCE:tap】")
    .replace(/(^|\n)(\s*)各ターン、このクリーチャーの最初の攻撃の終わりに、/g, "$1$2このクリーチャーの攻撃の終わりに、【ONCE:atkend】")
    .replace(/(^|\n)(\s*)各ターン、自分が(?:はじめて|最初に)呪文を唱えた時、/g, "$1$2自分が呪文を唱えた時、【ONCE:cast】")
    // 自分が〇〇の呪文を唱えた時：唱えた呪文が条件に合うときだけ
    .replace(/(^|\n)(\s*(?:相手のターン中に、)?)自分が(?:自分の手札から)?([^、。\n]{1,20}?の)呪文を唱えた時、/g, (m0, a, b, w) => (/はじめて|手札から/.test(w) ? m0 : `${a}${b}自分が呪文を唱えた時、【SPF:${w}呪文】`))
    .replace(/(^|\n)(\s*)自分の手札から呪文を唱えた時、/g, "$1$2自分が呪文を唱えた時、")
    // 「自分のドラゴンが攻撃する時」→「自分のドラゴン・クリーチャーが攻撃する時」（allyAtkWatchers で読む）
    .replace(/(^|\n)(\s*)(各ターン、)?(はじめて)?自分の(他の)?([^\s、。「」\n]{1,14}?)が攻撃する時、/g, (m0, a, b, e, f, o, w) => (NOT_CRE.test(w) || /この/.test(w) ? m0 : `${a}${b}${e || ""}${f || ""}自分の${o || ""}${w}・クリーチャーが攻撃する時、`));
}

// ---------- 新しいきっかけ（effects.js の TRIG に足す） ----------
export const C_TRIG = {
  // このクリーチャーがバトルに勝った時／負けた時（対戦で自動のバトルの結果が出たとき）
  bwin: /このクリーチャーがバトルに勝った時、/,
  blose: /このクリーチャーがバトルに負けた時、/,
  // このクリーチャーがタップした時（攻撃した・TT能力を使ったとき）
  tapped: /このクリーチャーがタップ(?:し|され)た時、/,
  // 自分が呪文を唱えた時（バトルゾーンのカードの能力）
  castme: /自分が呪文を唱えた時、/,
  // このクリーチャーが攻撃された時（対戦で相手に攻撃されたとき）・ブロックされた時・シールドをブレイクした時
  attacked: /このクリーチャーが攻撃された時、/,
  blocked: /このクリーチャーがブロックされた時、/,
  brk: /このクリーチャーが(?:相手の)?シールドをブレイクした時、/,
  // 自分の（他の）クリーチャーがバトルに勝った時（allyWinOk で条件を確かめる）
  allybwin: /^(?:[^:：、。]{1,14}[:：]\s*)?自分の(?:他の)?[^、。]{0,16}?クリーチャーがバトルに勝った時、/,
  // 相手のターンのはじめに（対戦で、自分のターンを相手に渡した時）
  oppstart: /^(?:[^:：、。]{1,14}[:：]\s*)?相手のターンのはじめに、/,
  // TT 能力（ttAbility で使えるか確かめてから、この手順を処理する）
  tt: /^TT\s*[−\-―ー]\s*/,
};

// parseFace の本文の先頭の印（【ONCE】など）を、条件の手順にする
export function cWrap(body, nextGid) {
  const cx = {};
  const txt = [];
  let b = body;
  for (;;) {
    let m;
    if ((m = b.match(/^【ONCE:([a-z]+)】/))) (cx.once = m[1]), txt.push("このターンはじめて");
    else if ((m = b.match(/^【SPF:([^】]*)】/))) (cx.spf = m[1]), txt.push(`唱えたのが${m[1]}`);
    else break;
    b = b.slice(m[0].length);
  }
  if (!txt.length) return { body, wrap: (s) => s };
  return {
    body: b,
    wrap: (steps) => {
      if (!steps.length) return steps;
      const g = nextGid();
      return [{ k: "if", c: { cx }, text: txt.join("・"), g }, ...steps.map((x) => (x.og ? x : { ...x, og: g }))];
    },
  };
}

// ---------- 攻撃できない（このクリーチャーの常在能力） ----------
// → { player: 相手プレイヤーを攻撃できない, creature: クリーチャーを攻撃できない }（どちらも false なら null）
export function atkBan(card) {
  if (!card || !card.e) return null;
  const t = String(card.e).normalize("NFKC").replace(/\([^()]*\)|（[^（）]*）/g, "");
  const ls = t.split("\n").map((l) => l.replace(/^\s*[■●]\s*/, "").trim());
  // 「〜なら攻撃できる」などの例外がある、条件つきのものは扱わない
  if (ls.some((l) => /攻撃できる|攻撃してもよい|攻撃することができる/.test(l) && !/アンタップしている|タップされていない|クリーチャーを攻撃できる。?$/.test(l))) return null;
  let player = false;
  let creature = false;
  for (const l of ls) {
    if (/^(?:このクリーチャーは、?)?(?:相手プレイヤーを|プレイヤーを)攻撃(?:することが)?できない。?$/.test(l)) player = true;
    else if (/^このクリーチャーは、?(?:相手の)?クリーチャーを攻撃(?:することが)?できない。?$/.test(l)) creature = true;
    else if (/^このクリーチャーは、?攻撃(?:することが)?できない。?$/.test(l)) player = creature = true;
  }
  return player || creature ? { player, creature } : null;
}

// ---------- TT（タップ・トリガー）：このクリーチャーで攻撃するかわりに、タップして TT 能力を使う ----------
// → { mana: 一緒にタップするマナの枚数, text, body }（body は parseFace で読む文）
export function ttAbility(card) {
  if (!card || !card.e) return null;
  const t = String(card.e).normalize("NFKC").replace(/\([^()]*\)|（[^（）]*）/g, "");
  const h = t.match(/このクリーチャーで攻撃する(?:かわり|代わり)に、?(?:このクリーチャーと自分のマナゾーンのタップされていないカード(?:を)?(\d+)枚(?:を)?)?タップして、?(?:次の|その)TT能力を使ってもよい/);
  if (!h) return null;
  const b = t.match(/(?:^|\n)\s*TT\s*[−\-―ー]\s*([^\n]*)/);
  if (!b) return null;
  return { mana: h[1] ? +h[1] : 0, text: b[1].trim() };
}

// ---------- 「手で処理」になった文 ----------
// eslint-disable-next-line no-unused-vars
export function extra_c(s, ctx) {
  return null;
}

// ---------- ブロックされない・攻撃されない（常在能力） ----------
const linesOf = (card) =>
  String((card && card.e) || "")
    .normalize("NFKC")
    .replace(/\([^()]*\)|（[^（）]*）/g, "")
    .split("\n")
    .map((l) => l.replace(/^\s*[■●]\s*/, "").trim());
// 攻撃しているクリーチャー（ac）が、ブロッカー（bc、パワー bp）にブロックされないか。ap は攻撃しているクリーチャーのパワー
export function noBlock(ac, bc, o = {}) {
  if (!ac) return false;
  for (const l of linesOf(ac)) {
    if (/^このクリーチャーは、?ブロックされない。?$/.test(l)) return true;
    let m;
    if ((m = l.match(/^このクリーチャーは、?パワー(\d+)以下のクリーチャーにブロックされない。?$/)) && o.bp != null && o.bp <= +m[1]) return true;
    if ((m = l.match(/^このクリーチャーは、?パワー(\d+)以上のクリーチャーにブロックされない。?$/)) && o.bp != null && o.bp >= +m[1]) return true;
    if (/^このクリーチャーは、?このクリーチャーよりパワーが小さいクリーチャーにブロックされない。?$/.test(l) && o.bp != null && o.ap != null && o.bp < o.ap) return true;
    if ((m = l.match(/^このクリーチャーは、?(.{1,20}?)(?:クリーチャー)?にブロックされない。?$/)) && bc && !/パワー/.test(m[1])) {
      const f = parseFilter(m[1].replace(/の$/, "") + "クリーチャー");
      if (!f.loose && Object.keys(f).some((k) => k !== "type") && matchFilter(f, bc)) return true;
    }
  }
  return false;
}
// このクリーチャーは攻撃されない（相手はこのクリーチャーを攻撃できない）
export function unattackable(card) {
  return linesOf(card).some((l) => /^このクリーチャーは、?(?:相手に)?攻撃されない。?$/.test(l));
}

// 「自分の（他の）〇〇クリーチャーがバトルに勝った時」：勝ったクリーチャー（wc）が条件に合うか。self は能力を持つカード自身が勝ったとき
export function allyWinOk(card, self, wc) {
  const m = linesOf(card).map((l) => l.match(/自分の(他の)?([^、。]{0,16}?)クリーチャーがバトルに勝った時、/)).find(Boolean);
  if (!m) return false;
  if (self && m[1]) return false;
  const w = m[2].replace(/の$/, "");
  if (!w) return true;
  const f = parseFilter(w + "クリーチャー");
  return f.loose || !wc || matchFilter(f, wc);
}
