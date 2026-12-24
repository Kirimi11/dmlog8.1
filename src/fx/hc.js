// 全カード点検（12-24・担当 hc）：読み取りの後始末と、残っていたカードの判断（純粋な関数だけ）

const CR = { type: "クリーチャー" };
const Z = { 手札: "hand", シールド: "shield" };

// ---------- 文の言いかえ（できるだけ狭い形） ----------
const RULES_HC = [
  // ボンバ・ドール：「相手のパワー2000以下を1体、または、相手のタップされているパワー5000以下を1体、破壊する」→「〜するか、〜する」
  [/(相手のパワー\d+以下のクリーチャーを1体)、または、(相手のタップされているパワー\d+以下のクリーチャーを1体)、破壊する。/g, "$1破壊するか、$2破壊する。"],
  // 聖帝カシオペア・ストーリー：各文明1体まで
  [/その中から、各文明1体までクリーチャーを選び、手札に加えてもよい。/g, "【HCEACH】。"],
  // 放出のゲッチェル
  [/自分の手札を1枚、自分のマナゾーンか自分のシールドゾーンに置いてもよい。/g, "【HCHMS】。"],
  // 天動の化身
  [/自分のマナゾーンにあるカードをすべて自分の手札に戻し、同時に、自分の手札をすべて自分のマナゾーンにタップして置く。/g, "【HCSWAP】。"],
  // 腐敗勇騎ドルマークス：後半の「自身のマナゾーン」も相手の
  [/相手は自身のクリーチャーを1体破壊し、自身のマナゾーンからカードを1枚選んで墓地に置く。/g, "相手は自身のクリーチャーを1体破壊する。相手は自身のマナゾーンからカードを1枚選んで墓地に置く。"],
];
export function normHC(t0) {
  let t = String(t0 || "");
  for (const [a, b] of RULES_HC) t = t.replace(a, b);
  return t;
}
export function stepHC(s0) {
  const s = String(s0 || "").trim().replace(/。$/, "");
  if (s === "【HCEACH】") return [{ k: "pick", from: "look", n: 5, upTo: true, may: true, to: "hand", bottom: false, tap: false, difCiv: true, f: { ...CR }, cond: "クリーチャー（各文明1体まで）" }];
  if (s === "【HCHMS】") return [{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "mana", alt: "shield", f: {}, cond: "マナゾーンかシールドゾーンに置く手札" }];
  if (s === "【HCSWAP】") return [{ k: "swapmh", tap: true, text: "自分のマナゾーンのカードをすべて手札に戻し、同時に、手札をすべてタップしてマナゾーンに置く" }];
  // 地震と火事の雷親父：OD のシールドの枚数を相手が0枚まで選べた → 相手がマナを2枚置いた時に、ちょうど2枚
  if (s === "【KAMINARI】")
    return [{ k: "modes", n: 1, text: "相手がどちらかを選ぶ【OCH:0】", options: [
      { text: "相手がマナゾーンのカードを2枚墓地に置く", steps: [
        { k: "oact", who: "opp", zone: "mana", n: 2, upTo: false, may: false, to: "grave", f: {}, tapf: null, cond: "カード", text: "相手は、自分自身のマナゾーンからカードを2枚選んで墓地に置く" },
        { k: "if", c: { hc: { k: "odPaid" } }, text: "O・ドライブを支払っていれば", g: 98901 },
        { k: "oact", who: "opp", zone: "shield", n: 2, upTo: false, may: false, to: "grave", f: {}, tapf: null, cond: "シールド", text: "相手は、墓地に置いたマナのカード1枚につき自分自身のシールドを1枚選び、墓地に置く", ig: 98901 },
      ] },
      { text: "相手は置かない（相手のクリーチャーを1体破壊する）", steps: [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: { ...CR }, tapf: null, cond: "クリーチャー", text: "バトルゾーンにある相手のクリーチャーを1体破壊する" }] },
    ] }];
  if (/^相手は、このようにして墓地に置かれたカード1枚につき自分自身のシールドを1枚選び、墓地に置く$/.test(s)) return [{ k: "note", text: "相手がマナゾーンのカードを墓地に置いていれば、同じ数のシールドも相手が選んで墓地に置く" }];
  return null;
}

// ボルシャック・モモキングNEX：「レクスターズまたは、火のクリーチャー」の「火」を種族として読んでいた
export function filterHC(p, parse) {
  const m = String(p || "").match(/^([ァ-ヶー・]{3,})または、?(光|水|闇|火|自然)の(クリーチャー)$/);
  const a = m && parse(m[1]);
  return a && a.word === m[1] ? { anyF: [a, { civ: [m[2]], ...CR }] } : null;
}

// ---------- 読んだ手順の後始末 ----------
export function postHC(text, steps) {
  if (!Array.isArray(steps)) return steps;
  const s = String(text || "");
  const wz = (f) => f && Z[f.word]; // 「手札」「シールド」を種族として読んでいたもの
  return steps.map((x, i) => {
    if (!x) return x;
    let y = x;
    // 「自分のシールド1枚につき」：バトルゾーンの「シールドクリーチャー」を数えていた（ソウル・アドバンテージ：いつも0）
    if (y.dynN && y.dynN.zone === "battle" && wz(y.dynN.f)) y = { ...y, dynN: { ...y.dynN, zone: Z[y.dynN.f.word], f: {}, w: y.dynN.f.word } };
    // 「自分のシールドを好きな数、マナゾーンに置く」（逆転のオーロラ）・「各プレイヤーは自身の手札を1枚」（パルプ・フィクション）
    if (y.k === "pick" && y.from === "battle" && wz(y.f)) y = { ...y, from: Z[y.f.word], f: {} };
    // 「〜を持つ、相手のクリーチャー」の「相手」を種族として読んでいた（床弾坊：何も選べなかった）
    if (y.k === "oact" && y.f && y.f.word === "相手") { const { word, ...f } = y.f; if (f.dynMax === "grave" && /相手の墓地にあるカードの枚数以下/.test(s)) (f.dynMax = { d7: "oppGrave" }); y = { ...y, f, cond: String(y.cond || "").replace(/^墓地/, "相手の墓地") }; } // eslint-disable-line no-unused-vars
    // 「N枚（体）〜する（してもよい）。そうしなければ」：N枚に足りなければできない（ブレイカブル・ドラゴン、鎧亜の深淵パラドックス、ギガベロス、ビシャモンス）
    const nx = steps[i + 1];
    if (y.k === "pick" && !y.upTo && !y.exact && y.n >= 2 && y.n < 99 && !y.dynN && !y.nMoved && nx && nx.elsePrev) y = { ...y, exact: true };
    // 「その中から（闇の）呪文をすべて捨てさせる」：好きな数だけにできた（レイン・アロー、レインボー・アロー）
    if (y.k === "oact" && y.zone === "hand" && y.look && y.n >= 99 && y.upTo && /を99枚まで選び、捨てさせる/.test(s)) y = { ...y, upTo: false, may: false };
    // 「自分のシールドを3枚まで見る。その中から」：見ていないシールドからも出せた（機動要塞ピラミリオン）
    if (y.k === "pick" && y.from === "shield" && !y.onlyMoved && i && steps[i - 1] && steps[i - 1].k === "pick" && steps[i - 1].from === "shield" && steps[i - 1].to === "view" && steps[i - 1].n < 99 && /シールドを\d+(?:枚|つ)まで見る。その中から/.test(s)) y = { ...y, onlyMoved: true };
    // マナのカードをタップする：タップされていないものだけ（三連の炎棍）
    if (y.k === "pick" && y.from === "mana" && y.to === "tap" && !y.tapf) y = { ...y, tapf: "untapped" };
    // ペテルギウス・ファイナルキャノン：6枚置かなくてもマナがすべて戻った
    if (y.k === "oact" && !y.ifPrev && i && steps[i - 1] && steps[i - 1].ifPrev && y.zone === "mana" && y.text === "相手のマナゾーンのカードをすべて手札に戻す") y = { ...y, ifPrev: true };
    return y;
  });
}

// ---------- 条件 ----------
export function ifHC(c0) {
  const c = String(c0 || "").replace(/(?:なら|であれば)$/, "");
  // 究極銀河ユニバース：置いたカードが最後の1枚で、フェニックス・カード（前はその文そのものを種族として探していて、勝てなかった）
  if (/^それがこのクリーチャーの下にあった最後の1枚でフェニックス・カード$/.test(c)) return { hc: { k: "lastUnder", w: "フェニックス" } };
  return null;
}
// c：条件、s0：盤面、src：このカード、ctx：{ moved }、o：{ od：支払った O・ドライブ }
export function condHC(c, s0, src, ctx, o = {}) {
  if (c.k === "odPaid") return !!(o.od && o.od.length);
  if (c.k === "lastUnder") {
    const mv = (ctx && ctx.moved) || [];
    const sc = s0.cards[src];
    if (mv.length !== 1 || !sc || (sc.under || []).filter((u) => !mv.includes(u)).length) return false;
    const mc = s0.cards[mv[0]] && s0.cards[mv[0]].c;
    return !!mc && (mc.r || []).some((r) => String(r).includes(c.w));
  }
  return false;
}

// 「AまたはB」（f.any）の1つずつは、種類・種族・コストだけを見ていて、文明・名前・「進化ではない」・パワーなどを見ていなかった（ラゴン・NEX、天頂と停滞と水晶の決断、ブリタニア、バトライ武神、スクスク・パニャ）
const ANY_ONE = ["type", "word", "min", "max"];
export const anyFullHC = (g) => !!g && typeof g === "object" && Object.keys(g).some((k) => !ANY_ONE.includes(k) && g[k] != null && g[k] !== false);

// 無双恐皇ガラムタ「そのターン中、誰も「S・トリガー」を使えない」：自分の S・トリガーも使えない（前は相手だけ）
export const noTrigAllHC = (s0) => (s0.tmp || []).some((t) => (t.kws || []).includes("このターン、相手は「S・トリガー」を使えない") && s0.cards[t.id] && s0.cards[t.id].c && /ターン中、誰も「S・トリガー」を使えない/.test(String(s0.cards[t.id].c.e || "").normalize("NFKC").replace(/｢/g, "「").replace(/｣/g, "」")));
