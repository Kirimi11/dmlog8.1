// 担当 a（3回目）の追加の読み取りと実行
//   A4_TRIG / trigA4(T)  … 新しいきっかけ（effectsOf の種類）
//       tograveu：このカードが墓地に置かれた時、それが墓地に置かれる直前に進化クリーチャーの下にあった場合
//       togravee：このクリーチャーが墓地に置かれた時、それが墓地に置かれる直前に進化クリーチャーだったら（バトルゾーンから）
//   graveKindsA4(prev, id, from) … SoloPlay.jsx の graveCheck で、上の2つのきっかけを足す
//   normA4(t)      … cleanText の途中で書き方をそろえる
//   condA4(c)      … parseIf の条件（{ a4: "atking" | "cast1" }）。condA4Ok で盤面を見て確かめる
//   preA4(s, ctx)  … parseSentence の最初に見る文（数字を選ぶ・このターン〜する時・Jトルネードを N 回）
//   fxa4Run(x, api)… { k: "fxa", op: "a4tw" } の実行（a_run.js の fxaRun から呼ぶ）
//   twA4(s0, on, id, oppNow) … 「このターン、そのクリーチャーが攻撃する時（バトルに勝った時・破壊された時）」の予約を探す
//   perA4(p, s0, src, cur)   … 数える（dynN の { a4: "movedCivs" }：選んだ（捨てた）カードの文明の数）
import { parseBody, parseFilter, matchFilter } from "../effects.js";

// ---------- きっかけ ----------
export const A4_TRIG = {
  tograveu: /^この(?:クリーチャー|カード)が墓地に置かれた時、それが墓地に置かれる直前に進化クリーチャーの下にあった場合、/,
  togravee: /^この(?:クリーチャー|カード)が墓地に置かれた時、それが墓地に置かれる直前に進化クリーチャーだったら、/,
};
let trigDone = false;
export function trigA4(T) {
  if (trigDone) return;
  trigDone = true;
  for (const [k, v] of Object.entries(A4_TRIG)) if (!T[k]) T[k] = v;
}
const isEvo = (cd) => !!cd && (/進化/.test((cd.c && cd.c.t) || "") || (cd.under || []).length > 0);
// 墓地に置かれたカードの、置かれる前の場所で足すきっかけ
export function graveKindsA4(prev, id, from) {
  if (!prev || !prev.cards) return [];
  if (from === "under") {
    // 進化クリーチャー（バトルゾーン）の下にあった
    const par = (prev.z.battle || []).find((p) => prev.cards[p] && (prev.cards[p].under || []).includes(id));
    return par != null && /進化/.test((prev.cards[par].c && prev.cards[par].c.t) || "進化") ? ["tograveu"] : [];
  }
  if (from === "battle" && isEvo(prev.cards[id])) return ["togravee"];
  return [];
}

// ---------- 書き方をそろえる ----------
export function normA4(t0) {
  let t = String(t0 || "");
  // 「〜1体選ぶ。 このターンの攻撃中、」の余分な空白（バーニング・パワー）
  t = t.replace(/(クリーチャーを1体選ぶ。) +(?=このターン)/g, "$1");
  // 「相手は自分自身のシールドを1枚選ぶ。このクリーチャーはそのシールドをブレイクする」→ 相手が選んでブレイク（イザノミヒート・グールギヌス）
  t = t.replace(/相手は自分自身のシールドを1(?:枚|つ)選ぶ。このクリーチャーは、?そのシールドをブレイクする。/g, "相手は自身のシールドを1つ選び、ブレイクする。");
  // 「自分と相手のシールドを1つずつ選ぶ。このクリーチャーは選ばれたそれらのシールドをブレイクする」（DG 〜ヒトノ造リシモノ〜）
  t = t.replace(/自分と相手のシールドを1つずつ選ぶ。このクリーチャーは選ばれたそれらのシールドをブレイクする。/g, "自分のシールドを1つブレイクする。相手のシールドを1つブレイクする。");
  // 「このクリーチャーが（バトルゾーンに）出た時、あるいは、相手の〜によってこのクリーチャーが自分の手札から捨てられた時、」→「出た時、または〜」
  //   （出た時の能力として読む。相手の効果で捨てられた時の誘発は、ほかの「または〜捨てた時」と同じく手で）
  t = t.replace(/(このクリーチャーが(?:バトルゾーンに)?出た時)、あるいは、(相手の[^、。\n]{0,40}?自分の手札から捨てられた時、)/g, "$1、または$2");
  t = t
    // 「このクリーチャーがタップされていた場合（いたら）、」→「タップされていれば、」（光臨：ハゴロモ・鑑真）
    //   光臨の書き方（expandKw）と同じく「自分の山札を見る。」を先にして、条件はその後の文に付ける
    .replace(/(ターンの終わりに、|自分のターンのはじめに、)このクリーチャーがタップされていた(?:場合|ら)、(自分の山札を見る。)?/g, (m0, a, b) => a + (b || "") + "このクリーチャーがタップしているなら、")
    // 「〜がなければ、A。あるなら、山札の上から1枚目を墓地に置く」（邪眼銃士ディミトリ卿）→「そうでなければ、」
    .replace(/(がなければ、[^\n]*?。)あるなら、山札の上から1枚目を墓地に置く。/g, "$1そうでなければ、自分の山札の上から1枚目を墓地に置く。")
    // 「その後、相手のクリーチャーを1体選んでもよい。そうしたら、この2体をバトルさせる」→ 1文に（出した自分のクリーチャーとバトル）
    .replace(/その後、相手のクリーチャーを1体選んでもよい。そうしたら、この2体をバトルさせる。/g, "その後、相手のクリーチャーを1体選び、出したクリーチャーとバトルさせてもよい。");
  if (/攻撃してバトルに勝った時|タマシードが破壊された時|はじめて呪文を唱えた時|真上の能力をもう1度使う|数字を/.test(t) === false) return t;
  t = t
    // 「このクリーチャーが攻撃してバトルに勝った時」→ バトルに勝った時＋攻撃中なら（condA4）
    .replace(/(^|\n)(\s*)このクリーチャーが攻撃してバトルに勝った時、/g, "$1$2このクリーチャーがバトルに勝った時、このクリーチャーが攻撃中なら、")
    // 「このタマシードが破壊された時」：タマシードもバトルゾーンから墓地に置かれたら「破壊された時」を使う
    .replace(/(^|\n)(\s*)このタマシードが破壊された時、/g, "$1$2このクリーチャーが破壊された時、")
    // 「このターン、自分がはじめて呪文を唱えた時」（ひゃくよウグイス）→ 呪文を唱えた時＋このターン1つ目なら（condA4）
    .replace(/(^|\n)(\s*)このターン、自分がはじめて呪文を唱えた時、/g, "$1$2自分が呪文を唱えた時、このターン自分が唱えた呪文が1つ目なら、")
    // 数字を選ぶ2文を1文に（preA4 が読む）
    .replace(/(\d+)以下の数字をひとつ選ぶ。(?:その|選んだ)数字と同じ(パワー|コスト)を持つクリーチャーをすべて破壊する。/g, "$1以下の数字をひとつ選び、その数字と同じ$2を持つクリーチャーをすべて破壊する。")
    .replace(/1から(\d+)までの数字を1つ選ぶ。その数字と同じコストを持つ相手のクリーチャーをすべて破壊する。/g, "1から$1までの数字を1つ選び、その数字と同じコストを持つ相手のクリーチャーをすべて破壊する。")
    .replace(/(\d+)以上の数字を1つ選ぶ。自分の山札の上から(\d+)枚を表向きにし、その中から、その選んだ数字と同じコストのカードを1枚手札に加える。残りを好きな順序で山札の下に置く。/g, "$1以上の数字を1つ選び、自分の山札の上から$2枚を表向きにし、その中から、その選んだ数字と同じコストのカードを1枚手札に加え、残りを好きな順序で山札の下に置く。");
  // 「Aする。Bする。\n自分の手札を1枚超次元ゾーンに置いてもよい。そうしたら、真上の能力をもう1度使う。」→ 真上の行の文をもう一度（姫と王の不屈）
  // 真上の行が「選ぶ。このターン、そのクリーチャーの〜」の1つの効果にまとまるものだけ
  t = t.replace(/(^|\n)(相手の(?:[^。\n]{0,20}?)クリーチャーを1体選ぶ。このターン、そのクリーチャーのパワーを-\d+する。)\n(自分の手札を1枚超次元ゾーンに置いてもよい。)そうしたら、真上の能力をもう1度使う。/g, "$1$2\n$3そうしたら、$2");
  return t;
}

// ---------- 条件 ----------
export function condA4(c) {
  const s = String(c || "");
  if (/^このクリーチャーが攻撃中$/.test(s)) return { a4: "atking" };
  if (/^このターン自分が唱えた呪文が1つ目$/.test(s)) return { a4: "cast1" };
  return null;
}
export function condA4Ok(a, s0, src) {
  if (a === "atking") return !!src && !!s0.atk && s0.atk.id === src;
  if (a === "cast1") return !!s0.castT && s0.castT.t === s0.turn && s0.castT.n === 1;
  return false;
}

// ---------- 1文の読み取り ----------
const destroyAll = (v, key, opp) => {
  // 「（相手の）コストv（パワーv）のクリーチャーをすべて破壊する」
  if (key === "コスト") return parseBody(`${opp ? "相手の" : ""}コスト${v}のクリーチャーをすべて破壊する。`);
  return parseBody(`${opp ? "相手の" : ""}パワー${v}以下のクリーチャーをすべて破壊する。`).map((x) => (x.f ? { ...x, f: { ...x.f, pmin: v }, cond: `パワー${v}のクリーチャー`, ...(x.text ? { text: `${opp || x.who === "all" ? "相手の" : ""}パワー${v}のクリーチャーをすべて破壊する` } : {}) } : x));
};
const numModes = (s, vals, mk, lbl) => [{ k: "modes", n: 1, text: s.replace(/。$/, ""), options: vals.map((v) => ({ text: lbl(v), steps: mk(v) })) }];
const range = (a, b, d = 1) => {
  const o = [];
  for (let v = a; v <= b; v += d) o.push(v);
  return o;
};

export function preA4(s0, ctx) {
  const s = String(s0 || "").trim();
  let m;
  // ---- 数字を選ぶ ----
  // 「6以下の数字をひとつ選び、その数字と同じコスト（パワー）を持つクリーチャーをすべて破壊する」（バアル・バララーク・ドラゴン・シャウト）
  if ((m = s.match(/^(\d+)以下の数字をひとつ選び、その数字と同じ(パワー|コスト)を持つクリーチャーをすべて破壊する。?$/))) {
    const mx = +m[1];
    const vals = m[2] === "コスト" ? range(0, Math.min(mx, 20)) : range(500, Math.min(mx, 20000), 500);
    if (m[2] === "パワー" && mx > 20000) return null;
    return numModes(s, vals, (v) => destroyAll(v, m[2], false), (v) => `${v}：${m[2]}${v}のクリーチャーをすべて破壊する`);
  }
  // 「1から5までの数字を1つ選び、その数字と同じコストを持つ相手のクリーチャーをすべて破壊する」（ハヨダイス・フレア）
  if ((m = s.match(/^1から(\d+)までの数字を1つ選び、その数字と同じコストを持つ相手のクリーチャーをすべて破壊する。?$/)) && +m[1] <= 20)
    return numModes(s, range(1, +m[1]), (v) => destroyAll(v, "コスト", true), (v) => `${v}：相手のコスト${v}のクリーチャーをすべて破壊する`);
  // 「13までの数字を1つ選び、自分の山札の上からその枚数のカードを墓地に置く」（♪ハックより 一時ずらして じゅうとなな）
  if ((m = s.match(/^(\d+)までの数字を1つ選び、自分の山札の上からその枚数のカードを墓地に置く。?$/)) && +m[1] <= 20)
    return numModes(s, range(1, +m[1]), (v) => parseBody(`自分の山札の上から${v}枚を墓地に置く。`), (v) => `${v}：山札の上から${v}枚を墓地に置く`);
  // 「6以上の数字を1つ選び、自分の山札の上から3枚を表向きにし、その中から、その選んだ数字と同じコストのカードを1枚手札に加え、残りを〜」（ガチャンコ・チャージャー）
  if ((m = s.match(/^(\d+)以上の数字を1つ選び、自分の山札の上から(\d+)枚を表向きにし、その中から、その選んだ数字と同じコストのカードを1枚手札に加え、残りを好きな順序で山札の下に置く。?$/))) {
    const mk = (v) => {
      const st = parseBody(`自分の山札の上から${m[2]}枚を表向きにする。その中から、コスト${v}のカードを1枚手札に加える。残りを好きな順序で山札の下に置く。`);
      return st.some((x) => x.k === "manual") ? null : st;
    };
    const vals = range(+m[1], Math.max(+m[1], 12));
    if (vals.some((v) => !mk(v))) return null;
    return numModes(s, vals, mk, (v) => `${v}：表向きにした中からコスト${v}のカードを1枚手札に加える`);
  }
  // ---- Jトルネードを N 回 ----
  // 「Jトルネードを2回までする」「Jトルネードを最大2回する」：自分の他のジョーカーズを N 体まで手札に戻す（1回の Jトルネードと同じ選び方）
  if ((m = s.match(/^Jトルネードを(?:(\d+)回まで|最大(\d+)回)する。?$/))) {
    const n = +(m[1] || m[2]);
    return [{ k: "pick", from: "battle", n, upTo: true, may: false, to: "hand", f: parseFilter("ジョーカーズ"), cond: `自分の他のジョーカーズ（Jトルネード${n}回まで）`, other: true }];
  }
  // 続き14：「このターン、そのクリーチャーがゴッド相手のバトルに勝った時」「ゴッド以外のクリーチャー相手のバトルにこのターンはじめて勝った時」（無法秘伝 悪・即・斬）：twA4 の ctx（godLoser・firstNonGod）で調べる
  if ((m = s.match(/^(?:このターン、)?そのクリーチャーが(ゴッド|ゴッド以外のクリーチャー)相手のバトルに(このターンはじめて)?勝った時、そのクリーチャーをアンタップする。?$/))) {
    const god = m[1] === "ゴッド";
    return [{ k: "fxa", op: "a4tw", on: "bwin", who: "moved", f: null, vsGod: god, ...(m[2] ? { firstOnly: true } : {}), steps: [{ k: "tapself", tap: false, may: false, atk: true }], text: `このターン、そのクリーチャーが${m[1]}相手のバトルに${m[2] || ""}勝った時：そのクリーチャーをアンタップする` }];
  }
  // ---- このターン、そのクリーチャー（自分のクリーチャー）が攻撃する時・バトルに勝った時・破壊された時 ----
  if ((m = s.match(/^このターン、そのクリーチャーが(攻撃する|バトルに勝った|破壊された|シールドをブレイクした)時、(.+)$/)) || (m = s.match(/^このターン、自分の([^、。]{0,30}?)(?:クリーチャー)?が(攻撃する|シールドをブレイクした|ブロックされた|バトルに勝った)時、(.+)$/)) || ((m = s.match(/^このターン、自分の([^、。]{0,30}?)クリーチャーを(召喚した)時、(.+)$/)))) { // 259：召喚した時（神秘と創造の石碑）
    const mine = m.length === 4;
    const on = { 攻撃する: "attack", バトルに勝った: "bwin", 破壊された: "destroy", シールドをブレイクした: "break", ブロックされた: "blocked", 召喚した: "summon" }[mine ? m[2] : m[1]];
    const body = mine ? m[3] : m[2];
    let steps;
    if (/^攻撃の後、それを破壊する。?$/.test(body)) steps = [{ k: "afteratk", to: "grave", atk: true, text: "攻撃の後、破壊する" }];
    else {
      steps = parseBody(body.replace(/^自分は/, "").replace(/、そのクリーチャーをアンタップする。?$/, "、このクリーチャーをアンタップする。").replace(/^そのクリーチャーをアンタップする。?$/, "このクリーチャーをアンタップする。"));
      if (!steps.length || steps.some((x) => ["manual", "opp", "note", "modes"].includes(x.k) || (x.k === "if" && !(x.c && ((x.c.zone && !x.c.ref) || x.c.hb /* 全カード点検 hb：攻撃しているクリーチャーのパワー（ピーコック・ブレス） */))) /* 常在2：自分のゾーンの枚数の条件だけ（無限攻撃革命） */ || x.ifPrev || x.elsePrev)) return null;
      // 「アンタップする」（無限掌）：そのクリーチャー自身
      steps = steps.map((x) => (x.k === "tapself" ? { ...x, atk: true } : x));
    }
    let f = null;
    if (mine && m[1]) {
      const w = m[1].replace(/^(.*?)とある$/, "$1とある");
      f = parseFilter(w + "クリーチャー");
      if (!f || f.loose) return null;
    }
    const tw4 = [{ k: "fxa", op: "a4tw", on, who: mine ? "mine" : "moved", f, steps, text: `このターン、${mine ? `自分の${m[1] || ""}クリーチャー` : "そのクリーチャー"}が${mine ? m[2] : m[1]}時：${body.replace(/。$/, "")}` }];
    return tw4.map((r) => ({ ...r, text: (on === "summon" ? r.text.replace("が召喚した時", "を召喚した時").replace("【SAMENMDK】", "同じ名前のクリーチャーを山札から出してもよい") : r.text).replace(/：【[^】]+】$/, `：${(steps[0] && steps[0].text) || ""}`) }));
  }
  // 「（このクリーチャーは）自分のシールドを好きな数ブレイクしてもよい」：自分のシールドを選んでブレイク（S・トリガーは使える）
  if (/^(?:このクリーチャーは、?)?自分のシールドを好きな数ブレイクしてもよい。?$/.test(s))
    return [{ k: "pick", from: "shield", n: 99, upTo: true, may: true, to: "hand", brk: true, f: {}, cond: "ブレイクする自分のシールド（好きな数）" }];
  // 「そのカードを自分の手札またはマナゾーンに加える」（見た1枚：リュウセイ・ジ・アース）
  if (/^そのカードを自分の手札またはマナゾーンに加える。?$/.test(s))
    return [{ k: "modes", n: 1, text: "見たカードを手札に加えるか、マナゾーンに置く", options: [{ text: "手札に加える", steps: [{ k: "rest", to: "hand", bottom: false, shuffle: false }] }, { text: "マナゾーンに置く", steps: [{ k: "rest", to: "mana", bottom: false, shuffle: false }] }] }];
  // 「その後、相手のクリーチャーを1体選び、出したクリーチャーとバトルさせてもよい」（normA4 で1文にしたもの）
  if (/^その後、相手のクリーチャーを1体選び、出したクリーチャーとバトルさせてもよい。?$/.test(s))
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: true, to: "battle", fighter: "moved", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "相手のクリーチャーを1体選び、出した自分のクリーチャーとバトルさせる" }];
  // 「すべてのプレイヤーに見せてから自分の手札に加えてもよい」（ミセス・アクア：見た3枚）
  if (/^すべてのプレイヤーに見せてから自分の手札に加えてもよい。?$/.test(s)) return [{ k: "pick", from: "look", n: 99, upTo: true, may: true, to: "hand", f: {}, cond: "見たカードをすべて見せて手札に加える" }];
  // 「これを自分の山札の一番下に置いてもよい」（三代目ファン九郎：このクリーチャー）
  if (/^これを自分の山札の一番下に置いてもよい。?$/.test(s)) return [{ k: "self", to: "deck", bottom: true, tap: false, may: true }];
  // ---- パワーを数で決める ----
  // 「このターン、そのクリーチャーのパワーは、自分のマナゾーンにある文明ひとつにつき+1000される」（黄金の円盾）
  if ((m = s.match(/^(?:この|その)ターン、そのクリーチャーのパワー(?:は|を)、?自分のマナゾーンにある文明ひとつにつき\+(\d+)(?:される|する)。?$/)))
    return [{ k: "grant", target: "last", f: null, until: "turn", text: s.replace(/。$/, ""), power: 0, kws: [], bplus: 0, dynPow: { per: "civ", n: +m[1] } }];
  // 「このターンの攻撃中、そのクリーチャーのパワーを+2000する」（バーニング・パワー）→ このターン「パワーアタッカー+2000」
  if ((m = s.match(/^このターンの攻撃中、そのクリーチャーのパワー(?:を\+(\d+)する|は\+(\d+)される)。?$/)))
    return [{ k: "grant", target: "last", f: null, until: "turn", text: `このターン、そのクリーチャーに「パワーアタッカー+${m[1] || m[2]}」（攻撃中だけパワー+${m[1] || m[2]}）`, power: 0, kws: [`パワーアタッカー+${m[1] || m[2]}`], bplus: 0 }];
  // 「このターン、相手のクリーチャーすべてのパワーを、自分の墓地にあるカード1枚につき-1000する」（原死殻と宙星始の決断）
  if ((m = s.match(/^このターン、(相手|自分)のクリーチャーすべてのパワーを、自分の墓地にあるカード1枚につき([+\-]\d+)する。?$/))) {
    const b = parseBody(`このターン、${m[1]}のクリーチャーすべてのパワーを${m[2]}する。`);
    if (b.length !== 1 || b[0].power !== +m[2]) return null;
    return [{ ...b[0], power: 0, dynPow: { per: { zone: "grave" }, n: +m[2] }, text: s.replace(/。$/, "") }];
  }
  // 「次の自分のターンのはじめまで、自分のクリーチャー1体は呪文によって相手に選ばれない」（アアルカイトの電影）：覚えておく効果
  if (/^次の自分のターンのはじめまで、自分のクリーチャー1体は呪文によって相手に選ばれない。?$/.test(s)) return [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: { type: "クリーチャー" }, cond: "自分のクリーチャー" }, { k: "grant", target: "last", f: null, until: "mystart", text: "次の自分のターンのはじめまで、そのクリーチャーは呪文によって相手に選ばれない", power: 0, kws: [], bplus: 0 }]; // 常在2：選んだ1体に（vsSnapOf の nxs）
  // 「このカードをバトルゾーンに戻す」（ジャババ・ハット：墓地からバトルゾーンへ。「出た時」も使う）
  if (/^このカードをバトルゾーンに戻す。?$/.test(s)) return [{ k: "self", to: "battle", etb: true, may: false }];
  // 「そうしたら、そのカードが持つ文明の数、カードを引く」（オンセン・ディス・カイザー）：捨てたカードの文明の数
  if (/^そうしたら、そのカードが持つ文明の数、カードを引く。?$/.test(s)) return [{ k: "draw", n: 1, may: false, upTo: false, ifPrev: true, dynN: { a4: "movedCivs" }, text: "そのカードが持つ文明の数、カードを引く" }];
  return null;
}

// ---------- 数える ----------
export function perA4(p, s0, src, cur) {
  if (p.a4 === "movedCivs") {
    const mid = [...((cur && cur.moved) || []), ...((cur && cur.triedIds) || [])].find((id) => s0.cards[id]); // Q&A 40675：手札に残っても、捨てようとしたカードの文明を見る
    if (mid == null) return 0;
    const c = s0.cards[mid].c;
    const civ = (v) => (String(v).match(/光|水|闇|火|自然/) || [""])[0];
    return new Set([c, ...((c && c.b) || [])].flatMap((f) => ((f && f.c) || []).map(civ)).filter(Boolean)).size;
  }
  return 0;
}

// ---------- 実行 ----------
const nm = (s0, id) => `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`;
export function fxa4Run(x, api) {
  const s0 = api.s0;
  if (x.op === "a4tw") {
    // このターン中だけの誘発を予約する（「そのクリーチャー」は直前に選んだ・出したクリーチャー）
    const mv0 = (api.cur && api.cur.moved) || [];
    const ids = x.who === "moved" ? (mv0.length ? mv0 : x.that != null ? [x.that] : []).filter((id) => s0.cards[id]) : []; // 260：出た時の「そのクリーチャー」（メトロ＝トロノーム）
    if (x.who === "moved" && !ids.length) return api.flash(`${x.text}：対象のクリーチャーがありません`, 3000), [];
    const who = x.who === "moved" ? ids.map((id) => nm(s0, id)).join("") : x.text.replace(/^このターン、(.*?)が.*$/, "$1");
    api.change(`効果：このターン、${who}${x.text.replace(/^このターン、.*?(?=が)/, "")}`, (s) => {
      s.tw4 = [...(s.tw4 || []).filter((r) => r.t === s.turn), { t: s.turn, ...(api.oppNow ? { opp: 1 } : {}), on: x.on, who: x.who, ids, f: x.f || null, ...(x.vsGod != null ? { vsGod: x.vsGod, firstOnly: !!x.firstOnly } : {}) /* 続き14 */, steps: x.steps, src: x.src, name: (s0.cards[x.src] && s0.cards[x.src].n) || "効果" }];
    });
    return [];
  }
  api.flash(`${x.text || "効果"}：手で処理してください`, 3000);
  return [];
}
// 予約した誘発のうち、いま起きたこと（on：attack・bwin・destroy）に合うもの → [{ src, name, steps }]
// oppNow：対戦で相手のターン中なら true（一人回しは null で、ターンだけ見る）
export function twA4(s0, on, id, oppNow, ctx = {}) {
  if (!s0 || !s0.tw4 || !s0.tw4.length || !s0.cards[id]) return [];
  return s0.tw4
    .filter((r) => r.t === s0.turn && r.on === on && (oppNow == null || !!r.opp === !!oppNow))
    .filter((r) => r.vsGod == null || (r.vsGod ? ctx.godLoser === true : ctx.godLoser === false && (!r.firstOnly || ctx.firstNonGod))) // 続き14：負けたクリーチャーがゴッドか
    .filter((r) => (r.who === "moved" ? (r.ids || []).includes(id) : !r.f || matchFilter(r.f, s0.cards[id].c)))
    .map((r) => ({ src: r.src, name: r.name, steps: r.steps.map((y) => ({ ...y, src: y.atk ? id : r.src, that: id })) }));
}
