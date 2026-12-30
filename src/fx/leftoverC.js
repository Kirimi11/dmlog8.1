import { linkFitHD } from "./hd.js"; // 全カード点検 hd
import { qa6UndCands } from "./qa6.js";
import { cardLv } from "../upCards.js";
// 担当 leftover-c：CPUが「どちらのクリーチャーでもよい」効果（either）で、誰のカードを選ぶか決める
// 例：《アクア・サーファー》「クリーチャーを1体選び、持ち主の手札に戻してもよい」で、自分のクリーチャーを意味なく戻していた。
// to：効果の行き先（hand・mana・grave・deck・shield・hyper・tap・untap）
// opp：相手のクリーチャー [{ tap, ok }]（ok＝条件に合う。省くと合う）
// own：自分のクリーチャー [{ id, tap, cip, cost, src, bad }]（cip＝出た時の能力がある、src＝効果のもとのカード、bad＝戻すと損〔GR・サイキック・進化など〕）
// free：いま使えるマナ（アンタップのマナ）、myTurn：CPUの番か
// 返り値：{ who: "opp" }（相手のクリーチャーから選ぶ）・{ who: "self", id }（自分のこのクリーチャーを選ぶ）・{ who: "skip" }（選ばない）・{ who: "any" }（決まりがない：ふつうの選び方）
export function eitherPlanC({ to, may = true, opp = [], own = [], free = 0, myTurn = false } = {}) {
  const ok = opp.filter((o) => o && o.ok !== false);
  // アンタップ：自分のタップしているクリーチャーを起こす（相手のを起こすのは損）
  if (to === "untap") {
    const mine = own.filter((o) => o && o.tap && !o.bad).sort((a, b) => (b.cost || 0) - (a.cost || 0));
    if (mine.length) return { who: "self", id: mine[0].id };
    return may ? { who: "skip" } : ok.some((o) => o.tap) ? { who: "opp" } : { who: "any" };
  }
  // タップ：相手のアンタップしているクリーチャー（ブロック・攻撃を止める）。もうタップしているものは意味がない
  if (to === "tap") {
    if (ok.some((o) => !o.tap)) return { who: "opp" };
    return may ? { who: "skip" } : ok.length ? { who: "opp" } : { who: "any" };
  }
  // 除去（手札・マナ・墓地・山札・シールド化・超次元）：相手のクリーチャーを選ぶ
  if (ok.length) return { who: "opp" };
  // 相手に選べるものがないとき：手札に戻すなら、自分の「出た時」のあるクリーチャー（効果のもと以外）を、このターンにもう一度出せるなら戻す（出た時の能力を使い直す）
  if (to === "hand" && myTurn) {
    const re = own.filter((o) => o && o.cip && !o.src && !o.bad && (o.cost || 0) > 0 && (o.cost || 0) <= free).sort((a, b) => (b.cost || 0) - (a.cost || 0));
    if (re.length) return { who: "self", id: re[0].id };
  }
  // マナに置く：相手に選べるものがない時、本体が残って下のカードだけが動くもの（stay＝その枚数。デッキの方針の under がある時だけ渡す）（12-30）
  if (to === "mana" && myTurn) {
    const g = own.filter((o) => o && o.stay >= 2).sort((a, b) => b.stay - a.stay)[0];
    if (g) return { who: "self", id: g.id };
  }
  return may ? { who: "skip" } : { who: "any" };
}

// 自分のクリーチャーの情報（戻すと損か・出た時の能力があるか）を、カードから読む
export function ownInfoC(c) {
  const t = (c && c.t) || "";
  const e = (c && c.e) || "";
  return {
    cip: /出た時|出した時/.test(e),
    bad: /GR|サイキック|ドラグハート|進化/.test(t),
  };
}

// 相手のバトルゾーンで、どちらでもよい効果 x の条件に合うもの（選べないもの〔ns・nx〕・クリーチャーではないカード〔nc〕は除く）
// list=true なら [{ tap, ok }] の一覧、ふだんは条件に合う数
// 12-24 夜：「クリーチャー1体またはタマシードを1枚」（《トラップの地版》）のように、クリーチャーではないカードも選べる条件か
export function ncOkC(x) {
  const f = x && x.f;
  if (!f) return false;
  if (/クリーチャー/.test(f.notType || "")) return true; // 12-25：「クリーチャーではないカード」（前は1枚も選べなかった）
  if (Array.isArray(f.any)) return f.any.some((a) => a && !/クリーチャー/.test(a.type || "") && /タマシード|クロスギア|フィールド|城|オーラ/.test(a.word || a.type || ""));
  return !/クリーチャー/.test(f.type || "") && /タマシード|クロスギア|フィールド|城|オーラ/.test(f.word || f.type || "");
}
// Q&A 42539（12-26）：条件を満たさず、いまクリーチャーではないタマシード/クリーチャー（《深淵の支配者 ジャシン》など。写しの nc）は「クリーチャーではないカード」
export const ncCard = (o, c) => (c && o && o.nc && !o.sl && /タマシード/.test(c.t || "") && /クリーチャー/.test(c.t || "") ? { ...c, t: "タマシード", p: "" } : c);
// 「パワー（コスト）が一番小さい／大きい」相手のカード：いちばんの物だけ残す（パワーは相手の画面で計算した今のパワー o.p）
// 12-28：「そのクリーチャーを破壊する」のように、決まった1体へ働く効果も選んでいない（《魔誕音像スカルテット》など。noSel は、そのクリーチャーの名前を入れる所で付ける。atkNow・atkTgt＝いま攻撃している・攻撃されているクリーチャー）
export const extNoSelC = (x) => !!(x && x.who !== "opp" && (x.noSel || ((x.atkNow || x.atkTgt || (x.f && (x.f.pext || x.f.cext))) && !/選/.test(String(x.text || "")))));
export function extKeepC(f, l, at, cost) {
  const v = l.map((i) => { const o = at(i); return f.pext ? (o && typeof o === "object" ? o.p : null) : cost(i); });
  if (!l.length || v.some((y) => y == null)) return l;
  const b = ((f.pext || f.cext) === "min" ? Math.min : Math.max)(...v);
  return l.filter((_, i) => v[i] === b);
}
// 12-29：「パワーN以下」は、カードに書かれたパワーではなく、いまのパワーで見る（ハイパーモードを解放した《世界のY チャクラ・デル・フィン》を、選べる数に入れていた）
const powOk = (f, o) => { const p = (+o.p || 0) + (o.atkg && o.pa > 0 ? o.pa : 0); return o.p == null || ((f.pmax == null || p <= f.pmax) && (f.pmin == null || p >= f.pmin)); };
export function oppLegalC(x, snap, oppCard, isCreature, matchFilter, list = false) {
  if (x && x.oppNone) return list ? [] : 0; // 12-24 夜：相手の画面で選べるものがなかった（相手の「選ばれない」など）
  const ol = ((snap && snap.battle) || []).filter((o) => o && typeof o === "object" && (!o.nc || ncOkC(x) || cardLv(x)) && ((!o.ns && !o.nx) || extNoSelC(x) || (cardLv(x) && (o.un || []).length > 0)));
  const r = ol.map((o) => {
    const c = ncCard(o, o.n ? oppCard(o.n) : null);
    const tf = x && x.tapf ? (x.tapf === "untapped" ? !o.tap : !!o.tap) : true;
    const ok = tf && (!c || ((!/クリーチャー/.test((x && x.f && x.f.type) || "") || isCreature(c)) && (!x || !x.f || x.f.loose || (powOk(x.f, o) && matchFilter(o.p != null && (x.f.pmax != null || x.f.pmin != null) ? { ...x.f, pmax: undefined, pmin: undefined } : x.f, c) && linkFitHD(x.f, c, !!o.gl, matchFilter)))));
    return { tap: !!o.tap, ok };
  });
  if (x && x.f && x.f.pext) { const ii = r.map((_, i) => i).filter((i) => r[i].ok), k = extKeepC(x.f, ii, (i) => ol[i], () => 0); ii.forEach((i) => k.includes(i) || (r[i].ok = false)); }
  qa6UndCands({ ...x, zone: "battle" } /* 12-26：前は zone がなく、下のカードだけの時に「選べない」になっていた */, (snap && snap.battle) || [], oppCard, (c) => !x.f || x.f.loose || matchFilter(x.f, c, "battle")).forEach(() => r.push({ tap: false, ok: true })); // 12-25：下のカード
  return list ? r : r.filter((o) => o.ok).length;
}

// どちらでもよい効果が「必ず選ぶ」（〜してもよい・まで でない）で、対戦中に自分か相手に選べるものがあれば、「選ばない」で飛ばせない
export function eitherMustC(x, vsOn, ownN, oppN) {
  return !!(x && x.either && !x.may && !x.upTo && vsOn && (ownN > 0 || oppN > 0));
}
