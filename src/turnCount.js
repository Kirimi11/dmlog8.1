// このターンの回数（2026-12-25）：《次元の嵐 スコーラー》の「このターン中に自分の呪文を5枚以上唱えていれば」のように、このターンの回数を条件にするカードを読み、いまの回数を並べる
// 数えるのは対戦の処理が使っている記録そのもの（castT・drawT・b7T など）。ここでは数え直さない
// - turnNeeds(card)：カードの文 → [{ key, need, per, neg, why, line, red }]
// - tallyOf(s0, x)：いまの記録 → { key: 数 }（わからない数は null）。SoloPlay の条件の判定も、ここにある数を使う
import { matchFilter, parseFilter } from "./effects.js";

const N = (t) => String(t || "").normalize("NFKC");
export const flat = (l) => N(l).replace(/\s+/g, "").replace(/^(マスターG・O・D・S)\((.*)\)$/, "$1。$2").replace(/\([^()]*\)/g, "").replace(/[−‐―]/g, "-"); // マスターG・O・D・S は、かっこの中に条件が書いてある
// 数の名前と単位。opp：相手の側の数（場に見えている物だけ。相手の手札の中身などは入れない）
export const COUNTS = {
  cast: ["唱えた呪文", "枚"], useNC: ["使ったクリーチャー以外のカード", "枚"], useST: ["使った呪文・タマシード", "枚"], useCS: ["召喚したクリーチャーと唱えた呪文", "枚"],
  sum: ["召喚したクリーチャー", "体"], ent: ["出たクリーチャー", "体"], entNat: ["出た自然のクリーチャー・タマシード", "枚"], elm: ["出たエレメント", "つ"],
  draw: ["引いたカード", "枚"], disc: ["捨てた手札", "枚"], untap: ["アンタップしたクリーチャー", "体"], mana: ["マナゾーンに置いたカード", "枚"],
  big5: ["使ったコスト5以上の呪文・タマシード", ""], grAny: ["どちらかの墓地に置かれたカード", ""], shAll: ["離れたシールド（お互い）", "つ"],
  atk: ["攻撃した回数", "回"], atkCr: ["攻撃したクリーチャー", "体"], brk: ["相手のシールドをブレイクした数", "つ"],
  shHand: ["手札に加わったシールド（お互い）", "つ"], shMe: ["手札に加わった自分のシールド", "つ"], shOut: ["離れた自分のシールド", "つ"], shIn: ["置かれた自分のシールド", "つ"],
  left: ["離れた自分のクリーチャー", "体"], des: ["破壊された自分のクリーチャー", "体"], desAll: ["破壊されたクリーチャー（お互い）", "体"],
  oCast: ["相手が唱えた呪文", "枚"], oEnt: ["相手の出たクリーチャー", "体"], oDraw: ["相手が引いたカード", "枚"], oDisc: ["相手が捨てた手札", "枚"], oLeft: ["離れた相手のクリーチャー", "体"], oDes: ["破壊された相手のクリーチャー", "体"], oMana: ["相手がマナゾーンに置いたカード", "枚"], oGrave: ["相手の墓地に置かれたカード", "枚"], oAtk: ["相手の攻撃した回数", "回"], oFree: ["コストを支払わずに出た相手のクリーチャー", ""], oHy: ["超次元ゾーンから出た相手のクリーチャー", "体"],
};
const T0 = "(?:この|その|各)ターン(?:の間|中)?(?:に|は)?、?(?:すでに|自分は)?";
const YET = "てい?(?:れば|たら|るなら|なければ|ない場合|た場合|て)";
// 「〜していれば」の形：[正規表現, 数の名前]。1つ目のかっこが必要な数（なければ1）
const COND = [
  [`相手の(?:カードが(\\d+)枚以上どこからでも墓地|墓地にカードが(\\d+)枚以上)に?置かれ${YET}`, "oGrave"],
  [`相手が、?(?:自身の)?カードを(\\d+)枚以上引い${YET}`, "oDraw"],
  [`相手のクリーチャーが(?:相手のマナゾーンのカードをタップせずに|コストを支払わずに)出${YET}`, "oFree"],
  [`相手がコストを支払わずにクリーチャーを(?:バトルゾーンに)?出し${YET}`, "oFree"],
  [`相手のクリーチャーが超次元ゾーンから出${YET}`, "oHy"],
  [`相手のクリーチャーが(?:(\\d+)体以上)?破壊され${YET}`, "oDes"],
  [`相手のクリーチャーが(\\d+)体以上離れ${YET}`, "oLeft"],
  [`相手が、?(?:自身の)?(?:他の)?クリーチャーを(\\d+)体以上(?:召喚し|出し|バトルゾーンに出し)${YET}`, "oEnt"],
  [`相手の他のクリーチャーが(\\d+)体以上出${YET}`, "oEnt"],
  [`クリーチャーが(\\d+)体以上出${YET}`, "oEnt"],
  [`クリーチャーが1体も攻撃し${YET}`, "oAtk"],
  [`自分がタマシードを使うか呪文を唱え${YET}`, "useST"],
  [`(?:自分[がの])?呪文を(?:(\\d+)枚以上)?唱え${YET}`, "cast"],
  [`自分がクリーチャーではないカードを(?:(\\d+)枚以上)?実行し${YET}`, "useNC"],
  [`コスト5以上の呪文またはコスト5以上のタマシードを使っ${YET}`, "big5"],
  [`自分の(光|水|闇|火|自然)の、?クリーチャーまたは呪文を合計(\\d+)枚以上実行し${YET}`, "useCS", 1],
  [`(?:自分が)?カードを(\\d+)枚以上引い${YET}`, "draw"],
  [`自分のエレメントが(\\d+)つ以上出${YET}`, "elm"],
  [`自分の?他の(火)のクリーチャーを召喚し${YET}`, "sum", 1],
  [`自分の(コスト\\d+以上)の、?サイキックではないクリーチャーを召喚し${YET}`, "sum", 1],
  [`自分(?:の|が)クリーチャーを(\\d+)体以上召喚し${YET}`, "sum"],
  [`自分の(?:他の)?クリーチャー(?:が|を)(?:(\\d+)体以上)?(?:バトルゾーンに)?(?:出|出し)${YET}`, "ent"],
  [`クリーチャーが(\\d+)回以上攻撃し${YET}`, "atk"],
  [`自分の(パワー\\d+以上)のクリーチャーが攻撃し${YET}`, "atkCr", 1],
  [`他の(火)のクリーチャーが攻撃し${YET}`, "atkCr", 1],
  [`(?:自分の)?他のクリーチャーが(?:(\\d+)体以上)?攻撃し${YET}`, "atkCr"],
  [`クリーチャーが攻撃し${YET}`, "atk"],
  [`シールドが(\\d+)つ以上(?:手札に加えられ|ブレイクされ)${YET}`, "shHand"],
  [`(\\d+)つ以上自分のシールドがブレイクされ${YET}`, "shMe"],
  [`自分のシールドが(\\d+)(?:つ|枚)(?:以上|でも)ブレイクされ${YET}`, "shMe"],
  [`(?:自分のクリーチャーが)?相手のシールドを(\\d+)(?:つ|枚)以上ブレイクし${YET}`, "brk"],
  [`(?:カードが自分のシールドゾーン|自分のシールドがシールドゾーン)を離れ${YET}`, "shOut"],
  [`シールドが(?:(\\d+)つ以上)?離れ${YET}`, "shAll"],
  [`(?:カードが自分のシールドゾーンに|自分のシールドゾーンにカードが)(?:(\\d+)枚以上)?置かれ${YET}`, "shIn"],
  [`自分のクリーチャーが(\\d+)体(?:以上|でも)離れ${YET}`, "left"],
  [`自分のクリーチャーが破壊され${YET}`, "des"],
  [`(?:クリーチャー|エレメント)が(?:(\\d+)(?:体|つ)以上)?破壊され${YET}`, "desAll"],
  [`いずれかのプレイヤーの墓地に置かれ${YET}`, "grAny"],
  [`自分のマナゾーンにカードを(\\d+)枚以上置い${YET}`, "mana"],
].map(([r, k, f]) => [new RegExp(`${T0}[^。]{0,14}?${r}`), k, f]);
// ターンの言葉が後ろにある物
const COND2 = [[/自分の([^、。]{2,12}?)がこのターン攻撃していなければ/, "atkCr", 1], [/相手がそのターン、カードを(\d+)枚以上引いていた場合/, "oDraw"], [/相手がそのターン、クリーチャーを(\d+)体以上バトルゾーンに出していた場合/, "oEnt"]];
// 「1枚につき」の形
const PER = [
  [/このターン(?:中)?(?:に)?、?(?:に)?自分が引いたカード1枚につき/, "draw"], [/このターン中に捨てた自分の手札1枚につき/, "disc"], [/このターンアンタップしたクリーチャー1体につき/, "untap"],
  [/このターンに使った自分の呪文またはタマシード1枚につき/, "useST"], [/このターンに自分が召喚したクリーチャー1体または唱えた呪文1枚につき/, "useCS"], [/このターン攻撃したクリーチャー1体につき/, "atkCr"],
  [/このターン中に出した自分の、自然のクリーチャー1体または自然のタマシード1つにつき/, "entNat"], [/このターンにブレイクされたシールド1つにつき/, "brk"], [/このターンに自分のクリーチャーがブレイクした相手のシールド1枚につき/, "brk"],
  [/このターンに自分が唱えた(?:他の)?呪文1枚につき/, "cast"], [/このターン中に攻撃したクリーチャー1体につき/, "atkCr"], [/そのターン自分が手札に加えたシールド1枚につき/, "shMe"], [/このターンにアンタップした自分のクリーチャー1体につき/, "untap"],
];
// 「N枚目」「はじめて」の形：何番目か（はじめて＝1）を、文の中の動きから決める
const NTH = [
  [/相手が[^。]{0,24}カード(?:を引|が)|相手が引く/, "oDraw"], [/相手が[^。]{0,24}(?:手札を[^。]{0,8}捨て)/, "oDisc"], [/相手[^。]{0,40}マナゾーンに置/, "oMana"], [/相手が[^。]{0,16}呪文を唱え/, "oCast"], [/相手の[^。]{0,12}クリーチャーが[^。]{0,16}攻撃/, "oAtk"], [/相手[のが][^。]{0,20}(?:クリーチャー|エレメント)[^。]{0,16}出|相手がこのターン出した/, "oEnt"],
  [/呪文/, "cast"], [/カードを引|のカードを引|ドロー|引いた時/, "draw"], [/攻撃/, "atk"], [/マナゾーンに置/, "mana"], [/召喚/, "sum"], [/(?:クリーチャー|エレメント)[^。]{0,40}出|出[^。]{0,30}クリーチャー/, "ent"], [/シールドゾーンに置/, "shIn"], [/破壊/, "des"],
];
const cache = new WeakMap();
const facesOf = (card) => [card, ...((card && card.b) || [])].filter(Boolean);
// 1つの文 → 必要な数（読めなければ null）
export function needOf(s, line = s) {
  if (!/ターン/.test(s)) return null;
  const why = /^G・ゼロ/.test(line) ? "gz" : /攻撃できない/.test(s) ? "atk" : /召喚できない/.test(s) ? "sum" : /コスト/.test(s) && /少な|下げ/.test(s) ? "red" : /(?:手札|墓地|マナゾーン)(?:から|にあり|に戻す)|コストを支払わずに(?:召喚|唱え)|この(?:クリーチャー|呪文)[^。]{0,12}「S・トリガー」/.test(s) ? "in" : /^(?:覚醒|龍解)/.test(line) ? "wake" : "oth";
  { const m = s.match(/このターン中に捨てた自分の([^、。手]+?)1枚につき/); if (m) return { key: "disc", per: true, f: m[1].replace(/のカード$/, ""), red: +(s.match(/(\d+)少なく/) || [0, 0])[1], why, text: s }; }
  for (const [re, key] of PER) if (re.test(s)) { const r = s.match(/(\d+)少なく/); return { key, per: true, red: r ? +r[1] : 0, why, text: s }; }
  for (const [re, key, f] of [...COND2, ...COND]) {
    const m = s.match(re);
    // f：「火の」「パワー12000以上」など、数えるカードの条件
    if (m) return { key, need: +((f ? m[2] : m[1] || m[2]) || 1), ...(f ? { f: m[1] } : {}), neg: /な(?:ければ|い場合)/.test(m[0]), why, text: s };
  }
  if (!/シールド[^。]{0,6}\d+つ目|山札の上から\d+枚目[^。]*$/.test(s) || /はじめて|最初/.test(s)) {
    const t = s.replace(/山札の(?:上|下)から\d+枚目/g, "山札"), m = t.match(/(\d+)(?:枚|体|回|度|つ)目/) || (/(?:この|その|各)ターン[^。]*(?:はじめて|最初)|(?:はじめて|最初)[^。]*ターン/.test(t) ? [0, 1] : null);
    if (m && /このクリーチャーが[^。]{0,8}(?:はじめて|最初)|(?:はじめて|最初)[^。]{0,4}このクリーチャーが|(?:その(?:クリーチャー|ドラゴン)|このクリーチャー)の(?:このターン)?最初の攻撃|このクリーチャーは、(?:この|その|各)ターン[^。]{0,4}はじめて/.test(t)) return { once: true, why: "nth", text: s }; // そのカードだけの「はじめて」（全体の回数ではない）
    if (m) for (const [re, key] of NTH) if (re.test(t)) return { key, need: +m[1], nth: true, why: why === "red" ? "red" : "nth", text: s };
  }
  return null;
}
// 「呪文を唱え、クリーチャーを召喚していれば」のように2つ並ぶ文は2つに分ける
export function needsOf(s, line = s) {
  if (/ターン(?:中)?に?、?自分が呪文を唱え、クリーチャーを召喚していれば/.test(s)) return ["cast", "sum"].map((key) => ({ key, need: 1, why: "oth", text: s }));
  const n = needOf(s, line);
  return n ? [n] : [];
}
export function turnNeeds(card) {
  if (!card) return [];
  if (cache.has(card)) return cache.get(card);
  const out = [];
  for (const f of facesOf(card)) for (const l of String(f.e || "").split("\n")) {
    const line = flat(l).replace(/^[■◆・►]+/, "");
    if (!/ターン/.test(line)) continue;
    for (const s of line.split("。")) { for (const n of needsOf(s, line)) if (!n.once && !out.some((o) => o.key === n.key && o.text === n.text)) out.push(n); }
  }
  cache.set(card, out);
  return out;
}
// 使ったカードの記録（S・トリガー・効果で使った分も。as：呪文として使ったか、クリーチャーとして召喚したか）。s.useK = { k: ターンの印, l: [{ id, as }] }
export function useAdd(s, key, id, as) {
  s.useK = { k: key, l: [...(s.useK && s.useK.k === key ? s.useK.l : []), { id, as }] };
}
export const usedOf = (s0, key, src) => (s0.useK && s0.useK.k === key ? s0.useK.l : []).filter((u) => u.id !== src && s0.cards[u.id] && s0.cards[u.id].c);
// 唱えた呪文の数（番ごとに数え直す）
export function castAdd(s, key) {
  s.castT = { t: s.turn, n: (s.castT && s.castT.t === s.turn && s.castK === key ? s.castT.n : 0) + 1 };
  s.castK = key;
}
export const castNow = (s0, key) => (s0.castT && s0.castT.t === s0.turn && s0.castK === key ? s0.castT.n || 0 : 0);
const CIV = /^(光|水|闇|火|自然)$/;
// 数えるカードの条件：文明・「コスト6以上」・「パワー12000以上」・種族
const fits = (f, c, id, x) => { let m; return CIV.test(f) ? (c.c || []).includes(f) : (m = f.match(/^コスト(\d+)以上$/)) ? (x.costOf ? x.costOf(c) : +c.k || 0) >= +m[1] : (m = f.match(/^パワー(\d+)以上$/)) ? !!x.pow && x.pow(id) >= +m[1] : matchFilter(parseFilter(f), c, "battle"); };
// x：{ key（このターンの印）, opT（相手のターンか）, vs, isCr, rec（b7 の自分の記録）, os（b7 の相手の記録か null）, src, pow, oEnt, oLeft, oDes, oFree, dT }
export function tallyOf(s0, x = {}) {
  const c = (id) => s0.cards[id] && s0.cards[id].c, ty = (id, re) => re.test(N(c(id).t)), r = x.rec || {}, opT = !!x.opT;
  const used = usedOf(s0, x.key, x.src), is = (...a) => (u) => a.includes(u.as);
  const n = (l) => (l || []).length, at = (o, k = x.key) => (o && o.k === k ? o : null);
  const des = (at(s0.destNT) || { n: 0 }).n, oDes = x.vs ? x.oDes || 0 : null, os = x.os || (x.vs ? {} : null), atkL = opT ? [] : (s0.atkL || []).filter((id) => c(id));
  const T = {
    cast: castNow(s0, x.key),
    useNC: used.filter((u) => u.as !== "クリーチャー").length, useST: used.filter(is("呪文", "タマシード")).length, useCS: used.filter(is("呪文", "クリーチャー")).length,
    sum: used.filter(is("クリーチャー")).length, ent: n(r.ent), elm: (at(s0.entElm) || { n: 0 }).n, big5: s0.big5 && s0.big5 === `${s0.turn}:${opT ? "o" : "m"}` ? 1 : 0, grAny: s0.grT === s0.turn ? 1 : 0,
    entNat: opT ? null : (s0.entT || []).filter((id) => id !== x.src && c(id) && (c(id).c || []).includes("自然") && ty(id, /クリーチャー|タマシード/)).length,
    draw: s0.drawT || 0, disc: opT ? r.dc || 0 : s0.discT || 0, untap: n((at(s0.utT) || {}).ids), mana: (at(s0.mInT) || { n: 0 }).n,
    atk: atkL.length, atkCr: new Set(atkL.filter((id) => id !== x.src)).size, brk: r.cb || 0,
    shHand: (r.sh || 0) + (x.vs ? (os && os.sh) || 0 : r.osh || 0), shMe: r.sh || 0, shOut: r.so || 0, shAll: (r.so || 0) + (x.vs ? (os && os.so) || 0 : r.oso || 0), shIn: r.si || 0,
    left: r.cl || 0, des, desAll: Math.max(des + (oDes || 0), x.dT ? 1 : 0),
    oCast: null, oEnt: x.vs ? x.oEnt || 0 : null, oDraw: os ? os.dw || 0 : null, oDisc: os ? os.dc || 0 : null, oLeft: x.vs ? x.oLeft || 0 : null, oDes, oMana: null, oGrave: null, oAtk: null, oFree: x.vs ? (x.oFree ? 1 : 0) : null, oHy: os ? os.hy || 0 : null,
  };
  // 条件つきの数（火のクリーチャーを召喚した数など）
  T.of = (nd) => {
    if (!nd.f) return T[nd.key];
    if (nd.key === "disc") return (s0.discL && s0.discL.t === s0.turn ? s0.discL.ids : []).filter((id) => c(id) && fits(nd.f, c(id), id, x)).length;
    if (nd.key === "atkCr") return new Set(atkL.filter((id) => (id !== x.src || !/他の/.test(nd.text)) && fits(nd.f, c(id), id, x))).size;
    return used.filter((u) => (nd.key === "sum" ? u.as === "クリーチャー" : /^(?:呪文|クリーチャー)$/.test(u.as)) && fits(nd.f, c(u.id), u.id, x)).length;
  };
  return T;
}
// 1つの条件を1行に：「このターンに唱えた呪文 3/5（あと2）」。ok：対戦の処理での判定（わかる時だけ）
export function needLine(nd, T, ok) {
  const v = T.of ? T.of(nd) : T[nd.key], [l0, u] = COUNTS[nd.key];
  if (v == null) return null;
  const l = !nd.f ? l0 : /クリーチャー/.test(l0) ? l0.replace("クリーチャー", `${nd.f}のクリーチャー`) : `${l0}（${nd.f}）`, h = `このターンに${l}`;
  if (nd.per) return { t: `${h} ${v}${u}`, d: nd.red ? (v ? `コスト${v * nd.red}少ない（1${u}につき${nd.red}）` : `1${u}につきコスト${nd.red}少ない`) : "", ok: v > 0 };
  if (nd.nth) return { t: `${h} ${v}${u}`, d: "", ok: false };
  if (!u && !nd.per) return { t: `${h}：${v ? "あり" : "まだ"}`, d: "", ok: v > 0 };
  if (nd.neg && !/^(?:atk|sum)$/.test(nd.why)) return { t: `${h} ${v}${u}`, d: "", ok: false }; // 「していなければ」は、数だけ見せる
  const met = v >= nd.need, can = nd.why === "gz" ? "コストを支払わずに出せます" : nd.why === "atk" ? "攻撃できます" : nd.why === "sum" ? "召喚できます" : "条件を満たしています";
  return { t: `${h} ${v}/${nd.need}${u}`, d: met ? (ok === false ? "回数は足りています。ほかの条件がまだです" : can) : `あと${nd.need - v}`, ok: met && ok !== false };
}
