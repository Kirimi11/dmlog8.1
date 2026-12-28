// CPU対戦（実験）：メタカード（相手の動きを止める・咎めるカード）の読み取りと、「今の相手に刺さるか」の判断。
// ①classifyMeta：効果文から、何を止めるカードかを分ける（呪文・踏み倒し・手札以外から出す・出た時・墓地・マナから・ドロー・
//   手札に加える・S・トリガー・召喚・攻撃・スピードアタッカー・ブロック・多色/文明・GR・超次元）
// ②oppUsage：相手のデッキ（見えたカード・デッキの読み predictType の記録のデッキリスト）から、相手が各カテゴリの動きをどれくらい使うか（0〜1）
// ③metaCtx：CPUのデッキのメタカードごとに「刺さり度」＝メタの強さ×相手の使用度。pickUse（早めに出す）・rankCharge（マナに置かない）・
//   makePlan（予定に入れる）に効く。強さは控えめ〜中くらい。教えた方針・覚えた例があるカードには効かせない（metaTaught）
// ④説明：ログ「CPUの判断：相手は呪文が多いので《X》を先に出す」・チャットの「なぜ《X》を出した？」「このメタは刺さる？」（metaAnswer）・
//   チャットの「デッキ」のメタカードの欄（deckMetaList）。CPUの画面が dmlog_cpu_meta に今の判断を残す（一時データ。書き出しには入れない）
import { cardTags } from "./cpuPolicy.js";
export const META_KEY = "dmlog_cpu_meta";
// カテゴリ：l＝メタの名前、u＝相手の動き（「相手は〜が多い」）、sc＝デッキのこの割合で使用度1
export const META = {
  spell: { l: "呪文メタ", u: "呪文", sc: 0.35 },
  free: { l: "踏み倒しメタ", u: "コストを支払わずに出すカード（踏み倒し）", sc: 0.45 },
  nonhand: { l: "手札以外から出すメタ", u: "山札・墓地・マナ・超次元などから出すカード", sc: 0.3 },
  cip: { l: "出た時メタ", u: "出た時の能力を持つクリーチャー", sc: 0.45 },
  grave: { l: "墓地メタ", u: "墓地を使うカード", sc: 0.2 },
  mana: { l: "マナからのメタ", u: "マナゾーンから使うカード", sc: 0.12 },
  draw: { l: "ドローメタ", u: "カードを引くカード", sc: 0.3 },
  hand: { l: "手札に加えるメタ", u: "手札に加えるカード", sc: 0.3 },
  shield: { l: "S・トリガーメタ", u: "S・トリガー", sc: 0.25 },
  summon: { l: "召喚メタ", u: "クリーチャー", sc: 0.7 },
  atk: { l: "攻撃制限", u: "攻撃するクリーチャー", sc: 0.6 },
  sa: { l: "速攻メタ（出たターンの攻撃）", u: "スピードアタッカー・進化など出てすぐ攻撃するカード", sc: 0.22 },
  blocker: { l: "ブロッカー対策", u: "ブロッカー", sc: 0.2 },
  multi: { l: "多色メタ", u: "多色カード", sc: 0.4 },
  mono: { l: "単色メタ", u: "多色ではないカード", sc: 0.6 },
  civ: { l: "文明メタ", u: "その文明のカード", sc: 0.4 },
  gr: { l: "GRメタ", u: "GR召喚", sc: 0.12 },
  psy: { l: "超次元メタ", u: "超次元ゾーンから出すカード", sc: 0.1 },
};
export const HIT_ON = 0.35; // これ以上なら「刺さる」
export const HIT_LOW = 0.15; // これ未満なら「刺さらない」（ふつうのカード扱い）
const CIVS = ["光", "水", "闇", "火", "自然"];
const short = (n) => `《${String(n).split("／")[0]}》`;
const faces = (c) => (c ? [c, ...(c.b || [])] : []);
const textOf = (c) =>
  faces(c)
    .map((f) => [(f.a || []).join(" "), f.e || "", f.xe || ""].join("\n"))
    .join("\n")
    .replace(/（[^（）]*）|\([^()]*\)/g, "");
const typeOf = (c) => faces(c).map((f) => f.t || "").join(" ");
const civOf = (c) => [...new Set(faces(c).flatMap((f) => (Array.isArray(f.c) ? f.c : f.c ? [f.c] : [])))].filter((x) => CIVS.includes(x));
const num = (v) => {
  const k = parseInt(String(v == null ? "" : v), 10);
  return Number.isNaN(k) ? null : k;
};

// ---- ①メタの読み取り ----
// 相手を止める文か（「相手プレイヤーを攻撃できない」はこのクリーチャーの制限なので数えない）
const OPP = /相手(?!プレイヤー)|各プレイヤー|すべてのプレイヤー|プレイヤーを1人選|そのプレイヤーは/;
const STOP = /山札に加え|ゲームから除外|できない|られない|できず|出せない|使えない|離れない|多く(?:なる|する)|かわりに|山札の(?:一番)?下に置|手札に戻|破壊|墓地に置|バトルさせ|タップして出る|までしか|トリガーしない|無視/;
const ONCE = /このターン|そのターン|次の自分のターンのはじめまで|相手のターンの終わりまで/;
// 1つの文からメタを読む → [{ k, w, f? }]（f：文明・多色の絞り込み）
function metaOfLine(s) {
  const out = [];
  const opp = OPP.test(s);
  const tax = /唱えるコスト|呪文のコスト/.test(s) && /多く/.test(s) && !/自分の呪文/.test(s); // 「呪文を唱えるコストは2多くなる」（ゴーゴンシャック：全員）
  if (!opp && !tax) return out;
  if (!STOP.test(s) && !/(?:引いた|引く)時|加え(?:た|る)時|唱えた時|出た時/.test(s)) return out;
  // 自分の能力の説明（このクリーチャーが出た時、相手のクリーチャーを1体選び…）は、相手の動きを止めるメタではない
  const pick = /選(?:び|んで|ぶ)/.test(s) && !/プレイヤーを1人選/.test(s) && !/選んだ数字|数字を1つ選/.test(s);
  let w = ONCE.test(s) ? 0.55 : 1;
  if (/までしか/.test(s)) w *= 0.45;
  const lim = s.match(/コスト(\d+)以下/);
  if (lim) w *= +lim[1] >= 6 ? 0.9 : +lim[1] >= 4 ? 0.75 : 0.5;
  if (/数字を1つ選|選んだ数字|同じコストの/.test(s)) w *= 0.45;
  const civF = () => {
    const not = s.match(/(光|水|闇|火|自然)ではない/);
    if (not) return { civNot: not[1] };
    const is = s.match(/相手の(光|水|闇|火|自然)の/);
    return is ? { civ: is[1] } : null;
  };
  const add = (k, ww = w, f = null) => {
    const o = out.find((x) => x.k === k);
    if (o) o.w = Math.max(o.w, ww);
    else out.push({ k, w: Math.round(ww * 100) / 100, ...(f ? { f } : {}) });
  };
  const restr = /できない|られない|できず|出せない|使えない|離れない|多く|かわりに|山札の(?:一番)?下に置|手札に戻|破壊|墓地に置|バトルさせ|トリガーしない|無視/;
  // 呪文
  if (/呪文/.test(s) && !/S・トリガー|シールド/.test(s) && (/唱えられない|唱えることができず|唱えることはできない|唱えることができない|実行できない|までしか唱え/.test(s) || tax || (/唱えた時/.test(s) && /相手が/.test(s) && restr.test(s)))) {
    if (/多色ではない/.test(s)) add("mono", w);
    else if (/多色/.test(s)) add("multi", w);
    else add("spell", tax ? w * 0.6 : w, civF());
  }
  if (pick) return out; // 「選び」「選んで」：その場の除去・止める効果（いつも効くメタではない）
  // 踏み倒し・手札以外
  if (/コストを支払わずに|召喚以外の方法|マナゾーン(?:にある|の)(?:カードの)?枚数より[^。]*大きい/.test(s) && /出(?:た|る)時|出せない|かわりに|出した時/.test(s)) add("free");
  if (/手札以外|召喚以外の方法|(?:墓地|マナゾーン|山札|シールドゾーン)(?:また|か)?[^。]{0,12}から[^。]{0,12}(?:出せない|出る時|召喚できない|出た時)/.test(s) && opp) add("nonhand");
  // 出た時
  if (/「出た時」|出た時(?:に)?トリガーする能力|出た時の能力|出た時」で始まる/.test(s) && restr.test(s)) add("cip");
  // 墓地・マナ
  if (/墓地/.test(s) && !/自分の(?:マナゾーン|墓地|クリーチャー|シールド)/.test(s) && (/(?:墓地|マナゾーン)を離れない|墓地(?:また|か)?[^。]{0,12}から[^。]{0,20}(?:出せない|唱えられない|召喚できない|出る時|使えない)|墓地にある(?:カードを)?すべて[^。]*(?:山札|除外|超次元|シールド)|墓地に置かれるかわりに|墓地のカード[^。]*(?:除外|山札の下)/.test(s))) add("grave");
  if (/マナゾーン(?:から|を離れない)/.test(s) && /できない|られない|離れない|出せない|出る時|使えない/.test(s)) add("mana");
  // ドロー・手札
  if (/相手[^。]*(?:2枚目|二枚目|カードを引いた時|カードを引く時|引けない|引くかわり|以外でカードを引)/.test(s)) add("draw");
  if (/相手[^。]*手札に(?:カードを)?加え(?:た時|る時|られない)/.test(s) && !/S・トリガー/.test(s)) add("hand");
  // S・トリガー・シールド
  if (/(?:S・トリガー|G・ストライク|シールド・トリガー|S・バック)」?[^。]*(?:使えない|できない)|シールドゾーン[^。]*(?:使えない|唱えられない|召喚できない)/.test(s)) add("shield");
  // 召喚・攻撃
  if (/自分のターン[^。]*相手のクリーチャーが出る時/.test(s)) add("nonhand", w * 0.7); // 自分のターンに出る相手のクリーチャー（S・トリガー・ニンジャ・ストライクなど）
  if (/召喚できない|クリーチャーを[^。]{0,6}までしか出せない|召喚するコスト[^。]*多く|クリーチャーを出せない/.test(s) && !/超次元|多色|召喚以外|手札以外|手札からしか/.test(s)) add("summon", w, civF());
  if (/相手の[^。]*クリーチャー[^。]*(?:攻撃できない|攻撃もブロックもできない)/.test(s) && !/出たターン|自分のクリーチャーを攻撃できない|このクリーチャーを攻撃/.test(s)) add("atk", w * 0.8);
  if (/タップして出る|出たターン[^。]*攻撃できない|スピードアタッカー[^。]*失|召喚酔い/.test(s) && opp) add("sa");
  if (/相手の[^。]*(?:ブロッカー[^。]*(?:失|できない)|ブロックできない)/.test(s)) add("blocker", w * 0.8);
  // 多色・文明
  if (/多色/.test(s) && /唱えられない|召喚できない|出せない|多く|使えない/.test(s) && !/呪文を唱えられない/.test(s)) add(/多色ではない/.test(s) ? "mono" : "multi");
  if (!/呪文|召喚/.test(s) && civF() && /出せない|多く|使えない|攻撃できない/.test(s)) add("civ", w, civF());
  // GR・超次元
  if (/GR/.test(s) && /できない|出せない|かわりに/.test(s)) add("gr");
  if (/超次元ゾーンから/.test(s) && /できない|出せない|かわりに/.test(s)) add("psy");
  if (/超次元ゾーン以外/.test(s)) add("nonhand");
  return out;
}
// 2枚出すと効果が重なる（コストを増やす・パワーを下げる）：2枚目も意味がある
const STACK = /多く(?:する|なる)|パワーを-\d|-\d+される/;
// カードのメタ → [{ k, w, f?, s（もとの文）, stack? }]。メタでなければ []
export function classifyMeta(c) {
  if (!c) return [];
  const e = textOf(c);
  const out = [];
  e.split(/[。\n]/).forEach((s0) => {
    const s = s0.trim();
    if (!s) return;
    metaOfLine(s).forEach((m) => {
      const o = out.find((x) => x.k === m.k);
      if (o) {
        if (m.w > o.w) Object.assign(o, m, { s });
        if (STACK.test(s)) o.stack = 1;
      } else out.push({ ...m, s, ...(STACK.test(s) ? { stack: 1 } : {}) });
    });
  });
  return out.sort((a, b) => b.w - a.w);
}
export const metaLabel = (k) => (META[k] && META[k].l) || k;
const fLabel = (f) => (f ? (f.civNot ? `（${f.civNot}以外）` : f.civ ? `（${f.civ}）` : "") : "");

// ---- ②相手の動き ----
// カード1枚が各カテゴリの動きをどれくらい使うか（0〜1）
export function usesOf(c) {
  if (!c) return {};
  const e = textOf(c);
  const t = typeOf(c);
  const u = {};
  const cre = /クリーチャー/.test(t);
  const sp = /呪文/.test(t);
  const civ = civOf(c);
  const set = (k, v) => (u[k] = Math.max(u[k] || 0, v));
  if (sp) set("spell", cre ? 0.7 : 1);
  // 自分の動き：相手を止める文（メタ）は数えない
  const own = e
    .split(/[。\n]/)
    .filter((s) => !(OPP.test(s) && STOP.test(s) && !/自分の/.test(s)))
    .join("。");
  if (/コストを支払わずに[^。]{0,30}(?:出|召喚)|革命チェンジ|侵略|ニンジャ・ストライク|ドロン・ゴー|メクレイド|J・O・E|マジボンバー|ガチンコ・ジャッジ[^。]*出|(?:手札|山札|墓地|マナゾーン)から[^。]{0,40}(?:バトルゾーンに)?出(?:す|してもよい)|手札にあれば[^。]*このクリーチャーを(?:バトルゾーンに)?出す|ジャストダイバー[^。]*出す/.test(own) || /手札にあれば/.test(e) && /このクリーチャーを(?:バトルゾーンに)?出す/.test(e)) set("free", 1); // 2026-12-23：《Dr.富士山ッピング》（手札にあれば〜このクリーチャーを出す）も踏み倒し
  if (/(?:山札|墓地|マナゾーン|超次元ゾーン|シールドゾーン)[^。]{0,10}(?:から|の上から)[^。]{0,50}(?:出す|出してもよい|召喚|バトルゾーンに出)|GR召喚/.test(own)) set("nonhand", 1);
  if (cre && /出た時/.test(own)) set("cip", 1);
  if (/墓地(?:から|にある)[^。]{0,40}(?:出|手札に|唱え|召喚|戻)|墓地進化|墓地ソース|墓地に[^。]{0,10}枚以上/.test(own)) set("grave", 1);
  else if (/自分の山札の上から\d+枚を墓地/.test(own)) set("grave", 0.5);
  if (/マナゾーンから[^。]{0,30}(?:召喚|出|唱え)/.test(own)) set("mana", 1);
  if (/カードを(?:\d+|[一二三])?枚?引|カードを引く/.test(own)) set("draw", 1);
  if (/手札に加え/.test(own)) set("hand", 0.7);
  if (/S・トリガー|G・ストライク|S・バック/.test(e)) set("shield", 1);
  if (cre) {
    set("summon", 1);
    set("atk", /攻撃できない/.test(own) && !/出たターン/.test(own) ? 0.2 : 1);
  }
  if (/スピードアタッカー|マッハファイター|召喚酔いしない|侵略|革命チェンジ/.test(own) || /進化/.test(t)) set("sa", 1);
  if (/ブロッカー/.test(own.replace(/相手の[^。]*ブロッカー/g, ""))) set("blocker", 1);
  if (civ.length > 1) set("multi", 1);
  else if (civ.length === 1) set("mono", 1);
  if (/GR召喚|超GR/.test(own)) set("gr", 1);
  if (/超次元ゾーン/.test(own)) set("psy", 1);
  return u;
}
// 絞り込み（文明・多色）に合うか
const fitF = (f, c) => {
  if (!f) return true;
  const cv = civOf(c);
  if (f.civNot) return !cv.includes(f.civNot);
  if (f.civ) return cv.includes(f.civ);
  return true;
};
// 相手のカード一覧 [{ n, q, c }] から、メタ1つ（{k, f}）に対する使用度（0〜1）と、合うカードの名前
export function usageFor(m, opp) {
  const list = (opp || []).filter((x) => x && x.c);
  const total = list.reduce((a, x) => a + (x.q || 1), 0);
  if (!total) return { u: 0, cards: [] };
  let sum = 0;
  const cards = [];
  list.forEach((x) => {
    let v = m.k === "civ" ? 1 : (x.uses || (x.uses = usesOf(x.c)))[m.k] || 0;
    if (v && !fitF(m.f, x.c)) v = 0;
    if (v) {
      sum += v * (x.q || 1);
      cards.push(x.n);
    }
  });
  const sc = (META[m.k] && META[m.k].sc) || 0.3;
  return { u: Math.min(1, sum / total / sc), cards };
}
// カテゴリごとの使用度 { k: 0〜1 }
export function oppUsage(opp) {
  const out = {};
  Object.keys(META).forEach((k) => (out[k] = Math.round(usageFor({ k }, opp).u * 100) / 100));
  return out;
}
// 相手のカード一覧をつくる：見えたカード（1枚ずつ）と、デッキの読み（記録のデッキリスト。確からしさ conf で重み）
// seen：名前の配列、deck：[{ n, q }]、lookup(n)：カードのデータ
export function oppCardsOf(seen, deck, conf, lookup) {
  const m = new Map();
  const put = (n, q) => {
    if (!n) return;
    const o = m.get(n);
    if (o) o.q += q;
    else {
      const c = lookup ? lookup(n) : null;
      if (c) m.set(n, { n, q, c });
    }
  };
  const sn = (seen || []).filter(Boolean);
  const dk = (deck || []).filter((x) => x && x.n);
  const dw = dk.length ? Math.max(0, Math.min(1, conf || 0)) : 0;
  const dq = dk.reduce((a, x) => a + (+x.q || 1), 0) || 1;
  // 見えたカードの重み：見えた枚数が多いほど強く（デッキの読みと合わせて、合計がデッキ40枚ぶん）
  const sw = sn.length ? Math.max(0.5, 1 - dw * 0.5) * (40 / Math.max(sn.length, 8)) : 0;
  sn.forEach((n) => put(n, sw));
  dk.forEach((x) => put(x.n, ((+x.q || 1) * dw * 40) / dq));
  return [...m.values()];
}

// ---- ③刺さり度 ----
// rows：CPUのデッキ [{ n, q, c }]、opp：相手のカード一覧（oppCardsOf）
// → { cards: { 名前: { hit, k, cats, why, opp } }, usage, src, n（相手のカードの数） }
export function metaHits(rows, opp, src = "") {
  const usage = oppUsage(opp);
  const cards = {};
  const seen = new Set();
  (rows || []).forEach((x) => {
    if (!x || !x.c || seen.has(x.n)) return;
    seen.add(x.n);
    const ms = classifyMeta(x.c);
    if (!ms.length) return;
    let best = null;
    const cats = ms.map((m) => {
      const r = usageFor(m, opp);
      const h = m.w * r.u;
      const o = { k: m.k, w: m.w, ...(m.stack ? { stack: 1 } : {}), u: Math.round(r.u * 100) / 100, hit: Math.round(h * 100) / 100, f: m.f || null, ex: r.cards.slice(0, 3) };
      if (!best || h > best.hit) best = o;
      return o;
    });
    // ほかのカテゴリも少し足す（いくつも止めるカードは少し強く）
    const extra = cats.filter((o) => o !== best).reduce((a, o) => a + o.hit * 0.25, 0);
    const hit = Math.min(1, Math.round((best.hit + extra) * 100) / 100);
    // 重ねて意味がある（刺さるカテゴリで効果が重なる）：2枚とも残して出す
    const stack = cats.some((o) => o.stack && o.hit >= HIT_LOW);
    cards[x.n] = { hit, k: best.k, f: best.f, cats, why: whyOf(best), ex: best.ex, ...(stack ? { stack: 1 } : {}) };
  });
  return { cards, usage, src, n: (opp || []).length, traits: foeTraits(opp) }; // 関数は入れない：CPU対戦の「続きから」（cpuKeep.js）が写せなくなる
}
// 「相手は呪文が多い」
export function whyOf(o) {
  if (!o) return "";
  const m = META[o.k] || {};
  const u = o.k === "civ" && o.f && o.f.civ ? `${o.f.civ}のカード` : o.f && o.f.civNot ? `${o.f.civNot}以外の${m.u}` : m.u;
  return o.u >= 0.75 ? `相手は${u}が多い` : o.u >= 0.35 ? `相手は${u}を使う` : o.u > 0 ? `相手は${u}が少し` : `相手は${u}をほとんど使わない`;
}
export const hitLabel = (h) => (h >= 0.6 ? "よく刺さる" : h >= HIT_ON ? "刺さる" : h >= HIT_LOW ? "少し刺さる" : "刺さらない");

// 相手のデッキの性質（デッキの名前では見ない）：{ big, cut, rush } それぞれ 0〜1。相手のカード一覧は、見えたカードとデッキの読みだけから
//  big＝早い番から大きいクリーチャーを出す（軽減・踏み倒し）、cut＝コストの軽減が軸、rush＝早い番から攻撃する・出てすぐ殴る
const CUT = /コストを[^。]{0,14}(?:少な|減ら)|Gゼロ|シンパシー/;
export const TRAITS = { big: "早い番から、軽減や踏み倒しで大きいクリーチャーを出す", cut: "コストの軽減を軸に動く", rush: "早い番から攻撃する・出てすぐ殴る", thin: "S・トリガーなどの受けが薄い", hard: "S・トリガーなどの受けが硬い", meta: "こちらの動きを止めるメタのクリーチャーを並べる", rem: "除去が多い" };
export function foeTraits(opp) {
  const l = (opp || []).filter((x) => x && x.c), sum = (f) => l.reduce((a, x) => a + f(x) * (x.q || 1), 0), all = sum(() => 1);
  if (!all) return { big: 0, cut: 0, rush: 0, thin: 0, hard: 0, meta: 0, rem: 0 };
  const u = (x) => x.uses || (x.uses = usesOf(x.c)), cost = (x) => +String((x.c.k ?? "").toString().split(/[／/]/)[0]) || 0, cre = (x) => /クリーチャー/.test(typeOf(x.c));
  const own = (x) => textOf(x.c).split(/[。\n]/).filter((s) => !/相手/.test(s)).join("。");
  const cut = sum((x) => (CUT.test(own(x)) ? 1 : 0)) / all, free = sum((x) => u(x).free || 0) / all, big = sum((x) => (cre(x) && cost(x) >= 5 ? 1 : 0)) / all;
  const rush = sum((x) => (u(x).sa && cost(x) <= 6 ? 1 : cre(x) && cost(x) > 0 && cost(x) <= 2 && !u(x).blocker && (u(x).atk || 0) >= 1 ? 0.5 : 0)) / all;
  // 受け：S・トリガーは1、G・ストライクだけなら0.4（1体止まるだけ）。デッキの2割で「硬い」
  const wall = sum((x) => (/S・トリガー|S・バック|ニンジャ・ストライク/.test(textOf(x.c)) ? 1 : /G・ストライク/.test(textOf(x.c)) ? 0.4 : 0)) / all;
  const c1 = (v) => Math.round(Math.min(1, v) * 100) / 100;
  return { big: c1((big / 0.25) * Math.min(1, (cut + free) / 0.4)), cut: c1(cut / 0.15), rush: c1(rush / 0.25), hard: c1(wall / 0.2), thin: c1(Math.max(0, 1 - wall / 0.2)), meta: c1(sum((x) => (cre(x) && cost(x) <= 4 && (x.mt == null ? (x.mt = classifyMeta(x.c).length) : x.mt) ? 1 : 0)) / all / 0.25), rem: c1(sum((x) => (cardTags(x.c).removal ? 1 : 0)) / all / 0.35) };
}

// 判断に渡す形（ctx.meta）。CPUの画面（SoloPlay.jsx の cpuCtx）が作る
export function metaCtx(rows, seen, deck, conf, lookup, src = "") {
  const opp = oppCardsOf(seen, deck, conf, lookup);
  if (!opp.length) return null;
  return metaHits(rows, opp, src);
}
// 教えた方針・覚えた例があるカードは、メタの判断より教えた内容を先に（効かせない）
export function metaTaught(pf, ex, n) {
  if (pf && pf.card && pf.card[n]) return true;
  return (ex || []).some((e) => e && e.card && e.card.n === n);
}
// pickUse に足す点：刺さるメタカードは早めに（序盤ほど）。刺さらないものは何もしない
export function metaUseFx(meta, c, turn, taught = false) {
  const h = meta && meta.cards && meta.cards[c.n];
  if (!h || taught || h.hit < HIT_ON) return 0;
  return 6 * h.hit + (turn <= 4 ? 2 : 0);
}
// rankCharge に足す点：刺さるメタカードはマナに置かない。刺さらないメタだけのカードは少しだけ置きやすく
// 手札に2枚以上ある刺さるメタカード：効果が重なるカード（stack）なら2枚とも残す（ふつうは重なったカードを1枚マナに置くので、その分を打ち消す）。
// 重ならないカードは今までどおり1枚はマナに置いてよい。ただしマナが2枚以下で、ほかにマナに置けるカード（刺さるメタカード以外）がないときはマナを優先
export function metaChargeFx(meta, c, role = "", taught = false, cands = null, ctx = null) {
  const h = meta && meta.cards && meta.cards[c.n];
  if (!h || taught) return 0;
  if (h.hit >= HIT_ON) {
    let s = -6 * h.hit;
    if (h.stack && c.dup > 0) {
      const mana = ctx && ctx.mana != null ? ctx.mana : 99;
      const hot = (x) => { const o = meta.cards[x.n]; return o && o.hit >= HIT_ON; };
      const other = (cands || []).some((x) => x !== c && x.n !== c.n && !hot(x));
      if (mana > 2 || other) s -= 3 + 0.5 * c.dup; // 重なったカードを置きやすくする分（baseCharge）より強く
    }
    return s;
  }
  if (h.hit < HIT_LOW && meta.n >= 4 && !["fin", "key", "combo", "early", "boost"].includes(role)) return 0.8;
  return 0;
}
// 計画（makePlan）：刺さるメタカードは役わり「大事なカード」（マナに置かない）、使う予定はこのターン
// 効果が重なるメタカードは「切り札」と同じ扱い（計画で全部残す）。ほかは「大事なカード」
export const metaRole = (meta, n) => (meta && meta.cards && meta.cards[n] && meta.cards[n].hit >= HIT_ON ? (meta.cards[n].stack ? "fin" : "key") : "");
export function metaWant(meta, want, turn) {
  if (!meta || !meta.cards) return want;
  const hot = Object.entries(meta.cards).filter(([, h]) => h.hit >= HIT_ON);
  if (!hot.length) return want;
  const w = { ...(want || {}) };
  hot.forEach(([n]) => w[n] == null && (w[n] = turn));
  return w;
}
// ログの文
export function metaLogText(meta, n, kind = "use") {
  const h = meta && meta.cards && meta.cards[n];
  if (!h || h.hit < HIT_ON) return "";
  return kind === "use" ? `CPUの判断：${h.why}ので${short(n)}を先に出す（${metaLabel(h.k)}${fLabel(h.f)}・${hitLabel(h.hit)}）` : `CPUの判断：${h.why}ので${short(n)}はマナに置かず、出せたら早めに出す（${metaLabel(h.k)}）`;
}

// ---- ④今の判断を残す・チャットで答える・デッキの画面 ----
export function saveMeta(meta, turn, extra = {}) {
  try {
    const old = loadMeta();
    const used = old && old.game === extra.game ? old.used || [] : [];
    const o = { at: Date.now(), turn, game: extra.game || "", usage: meta ? meta.usage : {}, src: meta ? meta.src : "", n: meta ? meta.n : 0, cards: meta ? meta.cards : {}, used: [...used, ...(extra.used ? [extra.used] : [])].slice(-20) };
    localStorage.setItem(META_KEY, JSON.stringify(o));
  } catch {
    // 一時データ：保存できなくても対戦は続ける
  }
}
export function loadMeta() {
  try {
    const o = JSON.parse(localStorage.getItem(META_KEY) || "null");
    return o && typeof o === "object" ? o : null;
  } catch {
    return null;
  }
}
// 相手の動きの短いまとめ（使用度の高い順に3つ）
export function usageText(usage) {
  const u = Object.entries(usage || {})
    .filter(([k, v]) => v >= 0.35 && !["summon", "atk", "mono", "civ"].includes(k))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  return u.length ? u.map(([k, v]) => `${META[k].u}${v >= 0.75 ? "（多い）" : ""}`).join("・") : "";
}
// チャット：「なぜ《X》を出した？」「このメタは刺さる？」「メタカードは？」
export function metaAnswer(text, deckNames = []) {
  const t = String(text || "");
  const askMeta = /メタ|刺さ|ささる|咎め/.test(t);
  const askWhy = !/なぜなら|なんでかというと|理由は[^？?]*(?:から|ため)/.test(t) && /(?:なぜ|なんで|何で|どうして|理由)[^。]*(?:出し|使っ|召喚|唱え|早)|(?:出し|使っ|召喚)た(?:の)?(?:は|って)?(?:なぜ|なんで|どうして|理由)/.test(t);
  if (!askMeta && !askWhy) return "";
  const m = loadMeta();
  const cards = (m && m.cards) || {};
  const br = [...t.matchAll(/《([^》]+)》/g)].map((x) => x[1].trim());
  const names = [...new Set([...Object.keys(cards), ...(deckNames || [])])];
  const fit = (b) => names.find((n) => n === b || String(n).split("／").some((f) => f.trim() === b)) || names.find((n) => b.length >= 3 && String(n).includes(b));
  let ns = br.map(fit).filter(Boolean);
  if (!ns.length) ns = names.filter((n) => String(n).split("／").some((f) => f.length >= 3 && t.includes(f.split(" ").pop())));
  const n = ns[0];
  if (n) {
    const h = cards[n];
    if (!h) {
      if (!askMeta) return ""; // メタでないカードの「なぜ出した？」は、ほかの答え（覚えていること）に任せる
      return `${short(n)}はメタカード（相手の動きを止めるカード）としては見ていないよ。`;
    }
    const used = ((m && m.used) || []).filter((x) => x.n === n).pop();
    const cats = h.cats.map((o) => `${metaLabel(o.k)}${fLabel(o.f)}：${whyOf(o)}（${hitLabel(o.hit)}）`).join("\n・");
    const head = used ? `${used.turn}ターン目に${short(n)}を出したのは、${h.why}から。` : `${short(n)}は${metaLabel(h.k)}${fLabel(h.f)}で、今の相手には「${hitLabel(h.hit)}」と見ているよ。`;
    const ex = h.ex && h.ex.length ? `\n相手の${h.ex.slice(0, 3).map(short).join("")}などを止められそう。` : "";
    const act = h.hit >= HIT_ON ? "\nだからマナに置かず、出せたら早めに出すね。" : h.hit < HIT_LOW ? "\n今の相手にはあまり効かないから、ふつうのカードとして扱う（マナに置いてもいい）よ。" : "";
    return `${head}\n・${cats}${ex}${act}${src(m)}`;
  }
  if (!askMeta) return "";
  const list = Object.entries(cards).sort((a, b) => b[1].hit - a[1].hit);
  if (!m || !list.length) return m ? "今のデッキにはメタカード（相手の動きを止めるカード）は見つからなかったよ。" : "まだ相手のカードを見ていないから、メタカードが刺さるかはわからないよ。対戦が始まって相手のカードが見えたら考えるね。";
  const ut = usageText(m.usage);
  return `相手の動き：${ut || "目立つ動きはまだ見えない"}\n${list
    .slice(0, 6)
    .map(([nn, h]) => `・${short(nn)}（${metaLabel(h.k)}${fLabel(h.f)}）：${hitLabel(h.hit)}。${h.why}`)
    .join("\n")}\n刺さるものは早めに出して、マナに置かないようにするね。${src(m)}`;
}
const src = (m) => (m && m.src ? `\n（相手の読み：${m.src}）` : "");
// チャットの「デッキ」：CPUのデッキのメタカードと、今の相手への刺さり度（CPUの画面が残した判断。なければカテゴリだけ）
export function deckMetaList(rows) {
  const m = loadMeta();
  const out = [];
  const seen = new Set();
  (rows || []).forEach((x) => {
    if (!x || !x.c || seen.has(x.n)) return;
    seen.add(x.n);
    const ms = classifyMeta(x.c);
    if (!ms.length) return;
    const h = m && m.cards && m.cards[x.n];
    out.push({ n: x.n, cats: ms.map((o) => metaLabel(o.k) + fLabel(o.f)), hit: h ? h.hit : null, label: h ? hitLabel(h.hit) : "", why: h ? h.why : "" });
  });
  return { list: out.sort((a, b) => (b.hit || 0) - (a.hit || 0)), usage: m ? usageText(m.usage) : "", src: m ? m.src : "", at: m ? m.at : 0 };
}
// ---- 対戦の画面から（SoloPlay.jsx の cpuCtx） ----
// snap：相手の見える盤面（mana・battle は { n }、grave・shield は名前）、pred：predictType の読み、profiles：loadProfiles()、decks：knownDecks()
const nameOf = (x) => (typeof x === "string" ? x : x && x.n) || "";
export function seenOfSnap(snap) {
  if (!snap) return [];
  return [...(snap.mana || []), ...(snap.grave || []), ...(snap.battle || []), ...(snap.shield || []), ...(snap.rva || []) /* 担当 reveal：手札に加える時に見せたカード */].map(nameOf).filter(Boolean);
}
export function predDeckOf(pred, profiles, decks) {
  if (!pred) return [];
  const p = pred.prof && profiles ? profiles[pred.prof] : null;
  if (p) {
    const dl = (p.dl || []).map((x) => (Array.isArray(x) ? (x[2] === 0 ? null : { n: x[0], q: +x[1] || 1 }) : x && x.n ? { n: x.n, q: +x.q || 1 } : null)).filter(Boolean);
    if (dl.length) return dl;
    // デッキリストがなければ、見えたカードと使った数
    const ns = new Set([...Object.keys(p.seenCards || {}), ...Object.keys(p.use || {})]);
    return [...ns].map((n) => ({ n, q: 1 + Math.min(3, ((p.use || {})[n] || {}).c || 0) }));
  }
  const d = (decks || []).find((x) => x.type === pred.type);
  return d ? [...d.names].map((n) => ({ n, q: 1 })) : [];
}
// 見た動きから：相手のバトルゾーンに、相手のマナの枚数よりコストが大きいクリーチャーがいる＝踏み倒して出した（2026-12-23）
export function cheatSeen(snap, lookup) {
  if (!snap || !lookup) return [];
  const mana = (snap.mana || []).filter(Boolean).length;
  return (snap.battle || [])
    .map(nameOf)
    .filter((n) => {
      const c = n && lookup(n);
      const k = c ? parseInt(String(c.k || ""), 10) : NaN;
      return c && /クリーチャー/.test(typeOf(c)) && k > mana + 1; // マナ加速の1枚ぶんは見のがす
    });
}
export function metaFromGame({ rows, snap, pred, lookup, profiles, decks }) {
  const seen = seenOfSnap(snap);
  const deck = predDeckOf(pred, profiles, decks);
  const conf = deck.length ? (pred && pred.conf) || 0 : 0;
  const cheat = cheatSeen(snap, lookup);
  const src = [seen.length ? `見えたカード${seen.length}枚` : "", deck.length && conf ? `読み「${pred.type}」（確からしさ${Math.round(conf * 100)}%）` : "", cheat.length ? `マナより重い${cheat.map((n) => `《${n.split("／")[0]}》`).join("")}が出ている` : ""].filter(Boolean).join("＋");
  const m = metaCtx(rows, seen, deck, conf, lookup, src);
  // 踏み倒しを実際に見たら、踏み倒しメタはよく刺さる（文から数えた使用度より、見た動きを優先）
  if (m && cheat.length) {
    m.usage.free = 1;
    Object.values(m.cards).forEach((h) => {
      const o = (h.cats || []).find((x) => x.k === "free");
      if (!o) return;
      o.u = 1;
      o.hit = Math.round(o.w * 100) / 100;
      o.ex = cheat.slice(0, 3);
      if (o.hit > h.hit) Object.assign(h, { hit: o.hit, k: "free", f: o.f, why: "相手は踏み倒しを使う（マナより重いクリーチャーが出ている）", ex: o.ex });
    });
  }
  return m;
}
