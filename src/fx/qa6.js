// 公式Q&Aとの照合（6回目）で足したしくみ（担当 qa6）
// - 相手の場の「自分のクリーチャーがバトルする時、バトルしている相手クリーチャーのパワーを-N」（相手のバトルゾーン・表向きのG城 我竜塔最高層 ローズ・キャッスル）を、効果によるバトルでも見る
// - 「このターン、バトルしている相手クリーチャーのパワーを-N」（ジャリ ＜デスマ.Star＞）：バトルのあとも、そのターンの間は残す
import { qa5FoeMinus } from "./qa5.js";
import { cardLv, sealOk } from "../upCards.js";

// 相手の見えている盤面（snap）から、相手のクリーチャーがバトルする時に、こちらのクリーチャーのパワーから引く数のうち、
// そのクリーチャー自身ではないもの（相手のほかのクリーチャー・表向きのG城が与える「自分のクリーチャーがバトルする時」）。
// oIdx：バトルする相手のクリーチャーの位置（自分自身の「このクリーチャー」の分は qa5CardMinus で別に数える）
export function qa6OppTeamMinus(snap, oppCard, oIdx = -1, onlyTurn = false) {
  if (!snap || typeof oppCard !== "function") return 0;
  let n = 0;
  const add = (c, selfOk) =>
    qa5FoeMinus(c).forEach((d) => {
      if (onlyTurn && !d.turn) return;
      if (!d.self || selfOk) n += d.n;
    });
  (Array.isArray(snap.battle) ? snap.battle : []).forEach((o, i) => {
    if (!o || typeof o !== "object" || !o.n || o.sl || i === oIdx) return;
    const c = oppCard(o.n);
    if (c) add(c, false);
  });
  (Array.isArray(snap.shield) ? snap.shield : []).forEach((nm) => {
    if (!nm || typeof nm !== "string") return;
    const c = oppCard(nm);
    if (c && /G城/.test(c.t || "")) add(c, false);
  });
  return n;
}

// 「このターン、パワーを-N」の一時効果（SoloPlay.jsx の tmp の形）。until は自分のターンなら "turn"、相手のターンなら "mystart"
export function qa6TurnMinusTmp(id, n, by, until) {
  return { id, text: `このターン、パワー-${n}（${by}とのバトル）`, until, power: -n, kws: [], bplus: 0, ref: null, srcName: by || "", n: 1 };
}

// ---------- 相手のクリーチャーの下にあるカードも選べる（堕呪 エアヴォなど。公式Q&A 2021.7.16・2019.9.30） ----------
// 「バトルゾーンにある（コストN以下の）カードを1枚選び」を相手のカードから選ぶとき（step の und）：相手の盤面の un（下のカードの名前）から候補を作る。
// 候補のキーは "u:クリーチャーの位置:下の何枚目"（data-ocand は付けない：CPUは選ばない（仮））
export function qa6UndCands(x, list, oppCard, fit) {
  if (!x || !(x.und || cardLv(x)) || x.zone !== "battle" || !Array.isArray(list)) return []; // 12-25：「カード」を選ぶ効果すべて
  const out = [];
  list.forEach((o, i) => {
    if (!o || typeof o !== "object") return;
    // 封印そのものは、特性のないコスト0のカードとして選べる（41189・45574）。番号は下のカードの続き
    if (o.sl && !o.ig && sealOk(x.f)) for (let k = 0; k < o.sl; k++) out.push({ key: `u:${i}:${(o.un || []).length + k}`, i, j: (o.un || []).length + k, n: "封印", c: { n: "封印", k: "0", c: [], r: [], t: "", e: "" }, seal: 1 });
    if (!Array.isArray(o.un) || o.sl || o.n === "零龍") return; // 封印・《零龍》の下は選べない（41575・41459）
    o.un.forEach((n, j) => {
      const c = n ? oppCard(n) : null;
      if (!n && !c && sealOk(x.f)) return void out.push({ key: `u:${i}:${j}`, i, j, n: "裏向きのカード", c: { n: "裏向きのカード", k: "0", c: [], r: [], t: "", e: "" }, dn: 1 }); // 40419：裏向きのカードは、表がクリーチャーでも特性のないカード
      if (c && (!fit || [c, ...(c.b || [])] /* 47474・42057：下にあるWDフィールド・ツインパクトは、両側の特性を見る */.some((f) => fit(f)))) out.push({ key: `u:${i}:${j}`, i, j, n, c });
    });
  });
  return out;
}
export const qa6IsUnd = (k) => typeof k === "string" && /^u:\d+:\d+$/.test(k);
// 送る側：選んだもの（数字＝クリーチャーの位置、"u:i:j"＝下のカード）を分ける
export function qa6SplitUnd(idx, list) {
  if (!Array.isArray(idx) || !idx.some(qa6IsUnd)) return null;
  const und = idx.filter(qa6IsUnd).map((k) => {
    const [, i, j] = k.split(":").map(Number);
    const o = list && list[i];
    return { i, j, n: (o && Array.isArray(o.un) && o.un[j]) || null, ...(o && o.sl && !o.ig && j >= (o.un || []).length ? { sl: j - (o.un || []).length } : {}) };
  });
  return { idx: idx.filter((k) => !qa6IsUnd(k)), und };
}
// 受ける側：下のカードの id（名前がずれていたら、そのクリーチャーの下から同じ名前を探す。封印は選ばない）
export function qa6UndIds(s0, und) {
  if (!s0 || !Array.isArray(und)) return [];
  return und
    .map((u) => {
      const top = s0.z.battle[u.i];
      const c = top != null && s0.cards[top];
      if (!c) return null;
      if (u.sl != null) return (c.seal || [])[u.sl] || null;
      const list = (c.under || []).filter((v) => !(c.seal || []).includes(v));
      const at = (c.under || [])[u.j];
      if (at != null && list.includes(at) && (!u.n || (s0.cards[at] && s0.cards[at].n === u.n))) return at;
      return list.find((v) => s0.cards[v] && s0.cards[v].n === u.n) || null;
    })
    .filter((v) => v != null);
}

// ---------- 希望のジョー星と「すべての文明を持つ」（公式Q&A 2020.7.17 リリン・ゴルドノフV世、2021.7.16 イメン＝ボアロ） ----------
// あとからバトルゾーンに出たカードの効果が上書きする。自分のバトルゾーンの並び（出た順）で、ジョー星より後に出たものだけ効く。
// 相手のジョー星がいるときは、いつ出たかわからないので、ジョー星が勝つ（仮）。特性定義能力（「このクリーチャーは、すべての文明を持つ」）はいつも文明を失う（Q&A 2020.7.17 ザ・ヴェルデ）
export function qa6OverJoe(s0, src, joeOn, oppJoe) {
  if (!joeOn) return true;
  if (oppJoe) return false;
  const b = (s0 && s0.z && s0.z.battle) || [];
  const at = b.indexOf(src);
  if (at < 0) return false;
  const last = b.reduce((m, id, i) => (s0.cards[id] && s0.cards[id].up && s0.cards[id].n === "希望のジョー星" ? i : m), -1);
  return at > last;
}

// ---------- 文の読み取り（effects.js の parseSentence から） ----------
export function extra_qa6(t0) {
  const t = String(t0 || "").trim().replace(/^[▶■►]/, "");
  // 「バトルゾーンにある相手のカードを1枚選び、表向きで持ち主のシールド1つの上に置く」（煌龍 サッヴァーク）：
  // 相手の画面で、選んだカードを表向きにしてシールドの束の一番上に置く（シールドが1つもなければ何もしない。公式Q&A 2019.7.2 の考え方）
  if (/^バトルゾーンにある相手のカードを1枚選び、表向きで持ち主のシールド1つの上に置く。?$/.test(t))
    return [{ k: "oact", who: "me", zone: "battle", n: 1, to: "shield", faceUp: true, shtop: 1, cond: "カード", f: {}, text: t }];
  // 320：「相手の進化ではないクリーチャーを1体選び、表向きにして持ち主のシールド1つの上に置く」（A.Q.C）・「相手のコスト8以下の、進化ではないクリーチャーを1体選び、持ち主のシールド1つの上に表向きにして置く」（魂穿ツ煌世ノ正裁Z）
  { const m = t.match(/^相手の((?:コスト\d+以下の、?)?進化ではない)クリーチャーを1体選び、(?:表向きにして持ち主のシールド1つの上に置く|持ち主のシールド1つの上に表向きにして置く)。?$/); if (m) { const mx = m[1].match(/コスト(\d+)以下/); return [{ k: "oact", who: "me", zone: "battle", n: 1, to: "shield", faceUp: true, shtop: 1, cond: "進化ではないクリーチャー", f: { type: "クリーチャー", noEvo: true, ...(mx ? { max: +mx[1] } : {}) }, tapf: null, text: t }]; } }
  return null;
}
