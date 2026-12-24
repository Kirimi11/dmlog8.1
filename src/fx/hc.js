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
  // アゲアゲ実況DJ・ショー：手札に戻した時のジャンケン
  [/このクリーチャーをバトルゾーンから自分の手札に戻した(?:とき|時)、相手プレイヤーとジャンケンで勝敗を決める。自分が勝った場合、《([^》]+)》を自分の手札からバトルゾーンに出してもよい。/g, "このクリーチャーがバトルゾーンから自分の手札に戻された時、相手とジャンケンする。自分が勝ったら、《$1》を1体、自分の手札から出してもよい。"],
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
    // キッカー[火(9)]：火のマナを1枚以上ふくめて支払う（ウルザの激怒：前は確かめていなかった）
    if (y.kick && !y.kickCiv) { const k = String(y.cond || "").match(/キッカー\[(光|水|闇|火|自然)\(/); if (k) y = { ...y, kickCiv: k[1] }; }
    // 「カードを1枚引いてもよい。それが水の呪文であれば」：引いたカードを見ていなかった（龍素記号Ea パーレンチャン：引けばいつでもアンタップできた）
    if (y.k === "if" && y.c && y.c.ref === "it" && y.c.w && i && steps[i - 1] && steps[i - 1].k === "draw" && steps[i - 1].n === 1 && /^それが/.test(y.text || "")) y = { ...y, c: { hc: { k: "drew", w: y.c.w }, ...(y.c.neg ? { neg: true } : {}) } };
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
// c：条件、s0：盤面、src：このカード、ctx：{ moved }、o：{ od：支払った O・ドライブ、drawn：いま引いたカード、fit(語, カード) }
export function condHC(c, s0, src, ctx, o = {}) {
  if (c.k === "drew") return (o.drawn || []).length === 1 && !!s0.cards[o.drawn[0]] && !!s0.cards[o.drawn[0]].c && !!o.fit && o.fit(c.w, s0.cards[o.drawn[0]].c);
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

// サイバー・K・ウォズレック「コスト3以下の呪文を合計2枚まで、両プレイヤーの墓地から選ぶ。それらを唱え、その後、持ち主の山札の下に置く」：前は自分の墓地からだけ
export function wozHC() {
  const me = (n) => [
    { k: "pick", from: "grave", n, upTo: true, may: false, to: "cast", f: { type: "呪文", max: 3 }, cond: "自分の墓地のコスト3以下の呪文" },
    { k: "spellto", to: "deck", bottom: true, target: "it", now: true, text: "唱えた呪文を持ち主の山札の下に置く" },
  ];
  const op = (n) => [{ k: "fxc7", op: "ocastg", n, bot: true, kmax: 3, text: `相手の墓地にあるコスト3以下の呪文を${n}枚まで、コストを支払わずに唱える（その後、持ち主の山札の下へ）` }];
  return [{ k: "modes", n: 1, text: "どちらの墓地の呪文を唱えるか（合計2枚まで）", options: [
    { text: "自分の墓地から2枚まで", steps: me(2) },
    { text: "自分の墓地と相手の墓地から1枚ずつ", steps: [...me(1), ...op(1)] },
    { text: "相手の墓地から2枚まで", steps: op(2) },
    { text: "唱えない", steps: [] },
  ] }];
}

// 相手の盤面の変化（a → b、mv：動いたカード）から：相手のクリーチャーが進化した・アンタップした時（シャムシャム・カブキリ、鎧輪双翔ボルシャック・スカイ。前は自分のクリーチャーの分だけ）
// w1・w5：s1Watchers・s5Watchers → [{ w, name, steps, oppName }]
export function oppExtraHC(s0, a, b, mv, w1, w5) {
  const out = [];
  if (!s0 || !a || !b) return out;
  const A = a.battle || [];
  const B = b.battle || [];
  const evo = (mv || []).find((x) => x && x.to === "battle" && B.some((e) => e && e.n === x.n && e.u > 0 && !e.nc) && B.filter((e) => e && e.n === x.n && e.u > 0).length > A.filter((e) => e && e.n === x.n && e.u > 0).length);
  const unt = B.find((e, i) => e && e.n && !e.nc && !e.tap && A[i] && A[i].n === e.n && A[i].tap);
  if (!evo && !unt) return out;
  (s0.z.battle || []).forEach((w) => {
    const c = s0.cards[w];
    if (!c || c.up === false || !c.c || (c.seal || []).length) return;
    const add = (d, n) => out.push({ w, name: c.n, steps: d.steps.map((y) => ({ ...y, src: w })), oppName: n });
    if (evo) w5(c.c).filter((d) => d.ev === "evolved" && !d.mine && d.what === "クリーチャー").forEach((d) => add(d, evo.n));
    if (unt && c.tap) w1(c.c).filter((d) => d.ev === "untap" && d.other && /^他のクリーチャーがアンタップした時/.test(d.text || "")).forEach((d) => add(d, unt.n));
  });
  return out;
}
// 王道ダチ モンキッド「相手のターン中、相手のマナゾーンにあるカードの枚数よりコストが大きいクリーチャーが出た時、そのクリーチャーをマナゾーンに置く」の、自分のクリーチャーが出た分（相手の分は c4）
export function allyEnterHC(card, ent, oppMana) {
  if (!/(?:^|\n)\s*相手のターン中、相手のマナゾーンにあるカードの枚数よりコストが大きいクリーチャーが出た時、そのクリーチャーをマナゾーンに置く/.test(String((card && card.e) || "").normalize("NFKC"))) return [];
  if (!ent || !((parseInt(String(ent.k || ""), 10) || 0) > oppMana)) return [];
  return [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "mana", f: {}, onlyThat: true, cond: "出たクリーチャー（マナゾーンに置く）" }];
}

// 樹食の超人「召喚する時、自分のマナゾーンまたは手札から、好きな枚数の他のカードを選んでもよい。選んだカード1枚につき召喚コストを1少なく」：支払いの画面で選ぶ（出た時に墓地へ）
export const pickRedHC = (c) => (/(?:^|\n)\s*このクリーチャーを召喚する時、自分のマナゾーンまたは手札から、好きな枚数の他のカードを選んでもよい。このようにして選んだカード1枚につき、このクリーチャーの召喚コストを1少なくする/.test(String((c && c.e) || "").normalize("NFKC"))
  ? { key: "hcpick", type: "act", a: { k: "act", act: "show", from: "hand", from2: "mana", f: {}, n: 99, perSel: true, per: 1, red: 1, what: "カード", zl: "手札かマナゾーンから" }, red: 1, label: "カードを選んで軽減", note: "選んだカード1枚につきコスト-1（出た時に、選んだカードを墓地に置く）" }
  : null);

// 返討ちの化身「相手のターン中、タップされていて、そのターンまだ攻撃されていない場合、これを攻撃できるクリーチャーは、自分を攻撃できない」：相手の画面の「自分は攻撃されない」（pg）に、これの位置 hb を入れて送る
export const kaeriGuardHC = (c, turn, idx) => (c.tap && c.atkdT !== turn && /相手のターン中、このクリーチャーがタップされていて、このクリーチャーがそのターンまだ一度も攻撃されていない場合、このクリーチャーを攻撃できるクリーチャーは、自分を攻撃できない/.test(String((c.c && c.c.e) || "").normalize("NFKC")) ? { s: c.n, hb: idx } : null);
// 相手に攻撃されたクリーチャーに、このターン攻撃された印を付ける（target：自分のバトルゾーンの位置）
export function markAtkdHC(s, target) {
  const id = Number.isInteger(target) ? s.z.battle[target] : null;
  if (id != null && s.cards[id]) s.cards[id] = { ...s.cards[id], atkdT: s.turn };
}
