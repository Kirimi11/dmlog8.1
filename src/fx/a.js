// 追加の文の読み取り（担当 a：バトル・パワーの変化・能力を与える・タップ／アンタップ・条件つきの破壊・ターンの終わりの予約など）
// parseSentence が「手で処理」にした文を、ここで手順にできれば返す（できなければ null）。
// prejoin_a は joinFix の前に本文全体を整える（文をまたぐ「選ぶ。その2体をバトルさせる。」などを1つの印の文にする）。
// 新しい手順 { k: "fxa", op, ... } と pick の to: "sel"（選ぶだけ）／"fight"（自分のクリーチャー2体をバトル）は src/fx/a_run.js で処理する。
import { parseFilter, fxParse, fxOppAct } from "../effects.js";

const CIV = ["光", "水", "闇", "火", "自然"];
const PRE = /^(?:その後、|そうしたら、|そうした場合、|そうしたなら、|そしたら、|次に、|さらに、)/;
const NO_M = (r) => Array.isArray(r) && r.length && r.every((x) => x.k !== "manual");

// ---------- 本文全体の下ごしらえ ----------
export function prejoin_a(text) {
  let t = String(text || "");
  if (!/[。]/.test(t)) return t;
  // いつまで続くかの言い方をそろえる（文の頭）
  t = t
    .replace(/(^|。|、)(?:そのターン|このターンの終わりまで|そのターンの終わりまで|このターンが終わるまで|そのターンが終わるまで)、/g, "$1このターン、")
    .replace(/(^|。)(?:次の自分のターン開始時まで|次の自分のターンが始まるまで|自分の次のターンが始まるまで)、/g, "$1次の自分のターンのはじめまで、")
    // 「そのクリーチャーのパワーは-3000される」→「パワーを-3000する」
    .replace(/(その選んだクリーチャー|選んだクリーチャー|そのクリーチャー|それ)のパワーは、?([+\-−]\d+)され(?:る)?。/g, (m0, a, n) => `${a}のパワーを${n.replace("−", "-")}する。`)
    // 「バトルゾーンにある相手の〜を1体選ぶ。」の「バトルゾーンにある」は選ぶ文では意味がない
    .replace(/(^|。|、)バトルゾーンにある相手の([^。]{0,30}?を\d+体(?:まで)?選)/g, "$1相手の$2")
    // 「相手の〜クリーチャーを1体選ぶ。このターン、そのクリーチャーのパワーを、〜1枚につき-1000する」→ 1文に（深淵隠密 ニンジャ＝マントラ）
    .replace(/(相手の[^。]{0,30}?クリーチャーを1体)選ぶ。(このターン、そのクリーチャーのパワーを、?[^。]{1,30}?1(?:枚|体|つ)につき-\d+する。)/g, "$1選び、$2")
    // 「自分のマナゾーンにあるカードを3枚アンタップする」：マナゾーンのカード（バトルゾーンと読み違えない。邪廻 ナマハゲ＝スラム）
    .replace(/(?<!につき、)自分のマナゾーンにあるカードを(\d+)枚(まで)?アンタップする/g, "自分のマナゾーンのカードを$1枚$2アンタップする")
    // 「このクリーチャーは相手のシールドを1つブレイクする」：ブレイクするのはこのクリーチャー（邪輪 ヨンク＝ドメチアーレ）
    .replace(/(^|。|、)このクリーチャーは(相手のシールドを\d+つブレイク)/g, "$1$2");
  // 相手のクリーチャーを選んで、このクリーチャーとバトルさせる
  t = t.replace(
    /(相手の[^。]{0,40}?クリーチャーを1体)選(ぶ|んでもよい)。(?:このクリーチャーとその(?:選んだ)?クリーチャー|このクリーチャーと選んだクリーチャー|(?:その)?選んだクリーチャーとこのクリーチャー)をバトルさせる。/g,
    (m0, a, b) => `${a}${b === "ぶ" ? "" : "まで"}選び、このクリーチャーとその選んだクリーチャーをバトルさせる。`
  );
  // 自分のクリーチャーと相手のクリーチャーを選んで、その2体をバトルさせる
  t = t.replace(/(?:バトルゾーンにある)?(自分のクリーチャーを1体と、?相手のクリーチャーを1体)、?(選(?:ぶ|んでもよい)。)/g, "$1$2"); // 担当 常在2：熱血龍 バトルネード
  t = t.replace(/(?:バトルゾーンにある)?自分の([^。、]{0,30}?)クリーチャーと(?:、)?相手の([^。、]{0,20}?)クリーチャーを(?:1体ずつ|1体)選(ぶ|んでもよい)。(?:選んだ(?:クリーチャー)?2体|その2体|この2体)(?:を|に)バトルさせる。/g, (m0, a, b, c) => `【AFIGHT:own:${a}:${b}:${c === "ぶ" ? "" : "may"}】。`);
  t = t.replace(/(?:バトルゾーンにある)?自分の([^。、]{0,30}?)(?:を1体と、?|1体と、?)相手の([^。、]{0,20}?)クリーチャーを(?:1体)?選(ぶ|んでもよい)。(?:選んだ(?:クリーチャー)?2体|その2体|この2体)(?:を|に)バトルさせる。/g, (m0, a, b, c) => `【AFIGHT:own:${a}:${b}:${c === "ぶ" ? "" : "may"}】。`);
  // 担当 常在2：「〜を1体ずつ選び、その2体を」（選び、）・「自分のX1体と、相手のクリーチャー1体を選び、」・「その選んだクリーチャー（2体）をバトルさせる」
  t = t.replace(/(?:バトルゾーンにある)?自分の([^。、]{0,30}?)クリーチャーと(?:、)?相手の([^。、]{0,20}?)クリーチャーを1体ずつ選(び、|んで)(?:その2体|この2体|選んだ2体)(?:を|に)バトルさせる。/g, (m0, a, b) => `【AFIGHT:own:${a}:${b}:】。`);
  t = t.replace(/(?:バトルゾーンにある)?自分の([^。、]{1,30}?)1体と、?相手の([^。、]{0,20}?)クリーチャー1体を選(び、|んで)(?:その2体|この2体)(?:を|に)バトルさせる。/g, (m0, a, b) => `【AFIGHT:own:${a}:${b}:】。`);
  t = t.replace(/(?:バトルゾーンにある)?自分のクリーチャーと相手のクリーチャーを1体ずつ選(ぶ。|んでもよい。)その選んだクリーチャー(?:2体)?(?:を|に|同士を)バトルさせる。/g, (m0, c) => `【AFIGHT:own:クリーチャー::${c === "んでもよい。" ? "may" : ""}】。`);
  t = t.replace(/(?:バトルゾーンにある)?(?:相手と自分|自分と相手)のクリーチャーを1体ずつ選(ぶ。|んでもよい。)その選んだクリーチャー(?:2体)?(?:を|に|同士を)バトルさせる。/g, (m0, c) => `【AFIGHT:own:クリーチャー::${c === "んでもよい。" ? "may" : ""}】。`);
  // 「自分と相手のクリーチャーを1体ずつ選び、その2体をバトルさせる」の語順・つなぎ方のちがいも（照合4：キンチョーラー・パクパク・ライフなど約30枚）
  t = t.replace(/(?:バトルゾーンにある)?(?:相手と自分|自分と相手)のクリーチャーを1体ずつ選(ぶ。|んでもよい。|び、)その2体(?:を|に)バトルさせる。/g, (m0, c) => `【AFIGHT:own:クリーチャー::${c === "んでもよい。" ? "may" : ""}】。`);
  // こうして出した自分のクリーチャーと、相手のクリーチャーをバトルさせる
  t = t.replace(/(出してもよい。)(そうしたら、|そうした場合、)相手の([^。、]{0,20}?)クリーチャーを1体選(?:び、|んで)(?:この|その)2体(?:を|に)バトルさせる。/g, (m0, a, b, c) => `${a}${b}【AFIGHT:moved::${c}:】。`); // 担当 常在2：秘拳カツドン破
  t = t.replace(/(出|戻)し、相手の([^。、]{0,20}?)クリーチャーを1体選(ぶ|んでもよい)。その2体(?:を|に)バトルさせる。/g, (m0, v, b, c) => `${v}す。【AFIGHT:moved::${b}:${c === "ぶ" ? "" : "may"}】。`);
  t = t.replace(/(?:バトルゾーンにある)?相手の([^。、]{0,20}?)クリーチャーを1体選(ぶ|んでもよい)。その2体(?:を|に)バトルさせる。/g, (m0, b, c) => `【AFIGHT:moved::${b}:${c === "ぶ" ? "" : "may"}】。`);
  // どちらのクリーチャーでもよい2体をバトルさせる
  t = t.replace(/(?:バトルゾーンにある)?クリーチャーを2体選(ぶ|んでもよい|び、タップする)。(?:そうした場合、)?(?:その2体|この2体|そのクリーチャー同士|選んだクリーチャー同士)(?:を|で|に)バトルさせる。/g, (m0, c) => `【AFIGHT:any:::${c === "んでもよい" ? "may" : c === "び、タップする" ? "tap" : ""}】。`);
  t = t.replace(/(^|。|▶)クリーチャーを2体選び、バトルさせる。/g, "$1【AFIGHT:any:::】。");
  // 自分のクリーチャーを選ぶ文に、それを指す文が続く：選ぶ手順にする
  t = t.replace(/(^|。)(?:バトルゾーンにある)?自分の(他の)?([^。、]{0,20}?)クリーチャーを(\d+)体(まで)?選(ぶ|んでもよい)。(?=(?:このターン(?:の攻撃中)?、|次の[^、。]{1,16}まで、)?(?:その|それ|選んだ|選ばれた))/g, (m0, h, o, w, n, u, c) => `${h}【ASEL:${n}:${u ? 1 : ""}:${o ? 1 : ""}:${w}:${c === "ぶ" ? "" : 1}】。`);
  t = prejoin_a2(t);
  // 「〜を1体、自分のマナゾーンから選んでもよい。それをバトルゾーンに出す。」
  t = t.replace(/を1体、自分の(マナゾーン|墓地|手札)から選んでもよい。それをバトルゾーンに出す。/g, "を1体、自分の$1から出してもよい。");
  return t;
}

// ---------- 小さな道具 ----------
// いつまで：文の頭の言い方 → until
const UNT = [
  [/^(?:この|その)ターン(?:の終わりまで|が終わるまで|中)?、?/, "turn"],
  [/^次の自分のターン(?:のはじめ|の開始時|開始時|が始まる)まで、?/, "mystart"],
  [/^自分の次のターンが始まるまで、?/, "mystart"],
  [/^次の相手のターンのはじめまで、?/, "oppstart"],
];
function untilOf(s) {
  for (const [re, u] of UNT) {
    const m = s.match(re);
    if (m) return { until: u, rest: s.slice(m[0].length) };
  }
  return null;
}
const UL = { perm: "バトルゾーンを離れるまで" /* 568 */,  turn: "このターン", mystart: "次の自分のターンのはじめまで", oppstart: "次の相手のターンのはじめまで" };

// 「パワーは+3000され、「W・ブレイカー」を得る」など、与える効果の本体 → { power, kws, bplus, extra } か null
function grantBody(b0) {
  let b = String(b0 || "").replace(/。$/, "").replace(/^、/, "");
  let power = 0;
  let bplus = 0;
  const kws = [];
  const notes = [];
  let m;
  const eat = (re, fn) => {
    const x = b.match(re);
    if (!x) return false;
    fn(x);
    b = (b.slice(0, x.index) + b.slice(x.index + x[0].length)).replace(/^、+|、+$/g, "").replace(/、、+/g, "、");
    return true;
  };
  for (let k = 0; k < 6 && b; k++) {
    const before = b;
    eat(/(?:^|、)(?:このクリーチャーは|そのクリーチャーは)?(?:パワー(?:は|を|が)?、?)([+\-−]\d+)(?:される|され|する|し)?/, (x) => (power += +x[1].replace("−", "-")));
    eat(/(?:^|、)(?:このターン、)?シールドを(?:さらに|もう)(\d+)(?:つ|枚)ブレイク(?:する|し)/, (x) => (bplus += +x[1]));
    eat(/(?:^|、)((?:「[^」]+」(?:と|、)?)+)を(?:得る|得て|得、|与える|与え)(?:てもよい)?/, (x) => {
      for (const q of x[1].matchAll(/「([^」]+)」/g)) kws.push(q[1].replace(/\s+/g, ""));
    });
    eat(/(?:^|、)(ブロックされない|ブロックされず)/, () => notes.push("ブロックされない"));
    eat(/^(?:は|に)、?/, () => {});
    if (b === before) break;
  }
  if ((m = b.match(/^(?:は|に)$/))) b = "";
  if (b) return null;
  if (!power && !kws.length && !bplus && !notes.length) return null;
  return { power, kws, bplus, notes };
}
function grantText(g, who) {
  const pa = g.kws.find((k) => /^パワーアタッカー/.test(k));
  const parts = [];
  if (g.power) parts.push(`パワー${g.power > 0 ? "+" : ""}${g.power}`);
  if (g.kws.length) parts.push(g.kws.map((k) => `「${k}」`).join(""));
  if (g.bplus) parts.push(`シールドをさらに${g.bplus}つブレイク`);
  if (g.notes.length) parts.push(...g.notes);
  // 「パワーアタッカー+N」はバトル中の処理（battleMods）が文の頭で読むので、頭に置く
  return pa ? `${pa}（${who}：${parts.join("・")}）` : `${who}に${parts.join("・")}`;
}
const mkGrant = (target, until, g, who, f = null, extra = {}) => ({ k: "grant", target, f, until, text: (until === "turn" || until === "perm") && /^パワーアタッカー/.test(grantText(g, who)) ? grantText(g, who) : `${UL[until] || "このターン"}、${grantText(g, who)}`, power: g.power, kws: g.kws, bplus: g.bplus, ...extra });

// 条件の言葉（「光以外の」「デーモン・コマンドでもエンジェル・コマンドでもない」「タップされている」など）を filter に
function wf(w0, kind = "クリーチャー") {
  let w = String(w0 || "").replace(/^バトルゾーンにある、?/, "").replace(/^、|、$/g, "");
  const f = {};
  let tapf = null;
  const take = (re, fn) => {
    const m = w.match(re);
    if (!m) return;
    fn(m);
    w = (w.slice(0, m.index) + w.slice(m.index + m[0].length)).replace(/^、+|、+$/g, "").replace(/、、+/g, "、");
  };
  take(/(?:アンタップしている|アンタップされている|タップされていない|タップしていない)、?/, () => (tapf = "untapped"));
  take(/(?:タップしている|タップされている)、?/, () => (tapf = "tapped"));
  take(/^他の、?/, () => (f.other = true));
  take(/パワーが(\d+)より小さい、?/, (m) => (f.pmax = +m[1] - 1));
  take(/パワーが(\d+)より大きい、?/, (m) => (f.pmin = +m[1] + 1));
  take(/「([^」]+)」(?:を持つクリーチャー)?以外の、?/, (m) => (f.notKw = m[1]));
  take(/^((?:[^、。でも]{1,16}?でも)+[^、。でも]{1,16}?)でもない、?/, (m) => {
    m[1].split("でも").forEach((x) => {
      if (x === "進化") f.noEvo = true;
      else if (CIV.includes(x)) f.notCivs = [...(f.notCivs || []), x];
      else f.notWords = [...(f.notWords || []), x];
    });
  });
  take(/^([゠-ヿー・一-鿿A-Za-z0-9]{1,16}?)以外の?、?/, (m) => {
    if (CIV.includes(m[1])) f.notCiv = m[1];
    else if (m[1] === "無色") f.notColorless = true;
    else if (m[1] !== "クリーチャー") f.notWords = [...(f.notWords || []), m[1]];
  });
  if (w === "" && kind) w = "";
  const pf = parseFilter((w || "") + (kind && !new RegExp(`${kind}$`).test(w) && !/(?:エレメント|カード)$/.test(w) ? kind : ""));
  if (pf.loose) return null;
  const out = { ...pf, ...f };
  if (f.notCivs) {
    // 「進化でも光でもない」：光でない（複数の文明なら、どれも持たない）
    delete out.notCivs;
    if (f.notCivs.length === 1) out.notCiv = f.notCivs[0];
    else return null;
  }
  return { f: out, tapf };
}

// 両方のプレイヤーのカードすべてへの処理：自分のぶん（all／tapall）＋相手のぶん（oact all）
function bothAll(w, verb, s0, may) {
  const r = wf(w, /エレメント|カード$/.test(w) ? "" : "クリーチャー");
  if (!r) return null;
  const { f, tapf } = r;
  let to = null;
  let tap = false;
  if (/マナゾーンに/.test(verb)) (to = "mana"), (tap = /タップして/.test(verb));
  else if (/^(?:タップ)/.test(verb)) to = "tap";
  else if (/^アンタップ/.test(verb)) to = "untap";
  else if (/破壊|墓地に置/.test(verb)) to = "grave";
  else if (/手札に戻/.test(verb)) to = "hand";
  else if (/マナゾーンに/.test(verb)) (to = "mana"), (tap = /タップして/.test(verb));
  else if (/シールド/.test(verb)) to = "shield";
  else if (/山札の(?:一番)?下/.test(verb)) to = "deckB";
  if (!to) return null;
  const cond = String(w || "").replace(/^バトルゾーンにある、?/, "") || "クリーチャー";
  const own =
    to === "tap" || to === "untap"
      ? { k: "tapall", zone: "battle", f, cond, tap: to === "tap", may, ...(tapf ? { tapf } : {}) }
      : { k: "all", from: "battle", to: to === "deckB" ? "deck" : to, bottom: to === "deckB", tap, f, cond, both: true, may, ...(tapf ? { tapf } : {}) };
  const opp = { k: "oact", who: "all", zone: "battle", n: 99, may, to: to === "deckB" ? "deck" : to, bottom: to === "deckB", f, tapf, cond, text: `相手の${cond}をすべて${verb.replace(/^持ち主の/, "").replace(/。$/, "")}`.replace(/(?:する|す|く|る)$/, (x) => x) };
  return [own, opp];
}

// 盤面で決まる数（「自分の墓地にあるカードの枚数」など）→ 数え方（a_run の dynCount が読む）
function countOf(w0) {
  let w = String(w0 || "").replace(/^その後、/, "");
  let m;
  if ((m = w.match(/^相手の(マナゾーン|墓地|手札|シールドゾーン)にある(?:カード)?$/))) return { opp: { mana: "mana", 墓地: "grave", 手札: "hand", シールドゾーン: "shield" }[m[1]] || "mana" };
  if ((m = w.match(/^相手のマナゾーン(?:にある)?(?:カード)?$/))) return { opp: "mana" };
  if (/^自分の(?:手札)$/.test(w)) return [{ zone: "hand" }];
  if (/^自分のシールド$/.test(w)) return [{ zone: "shield" }];
  if ((m = w.match(/^(?:バトルゾーンとマナゾーンにある)自分の(.+?)(?:の合計)?$/))) {
    const f = parseFilter(m[1]);
    return f.loose ? null : [{ zone: "battle", f }, { zone: "mana", f }];
  }
  if ((m = w.match(/^自分の(墓地|マナゾーン|手札|シールドゾーン)(?:にある|の)(.*?)(?:カード)?$/))) {
    const zone = { 墓地: "grave", マナゾーン: "mana", 手札: "hand", シールドゾーン: "shield" }[m[1]];
    const x = m[2].replace(/の$/, "");
    if (!x) return [{ zone }];
    if (/^((?:光|水|闇|火|自然)(?:または|か|、)?)+$/.test(x) || /^無色$/.test(x)) {
      const f = x === "無色" ? { civ: ["無色"] } : { civ: x.split(/または|か|、/).filter(Boolean) };
      return [{ zone, f }];
    }
    const f = parseFilter(x);
    return f.loose ? null : [{ zone, f }];
  }
  if ((m = w.match(/^(?:バトルゾーンにある)?自分の(.+?)$/)) && !/相手|手札|墓地|マナ|シールド|山札/.test(m[1])) {
    const other = /^他の/.test(m[1]);
    const r = wf(m[1].replace(/^他の/, ""), /(?:カード|エレメント)$/.test(m[1]) ? "" : "クリーチャー");
    return r ? [{ zone: "battle", f: r.f, tapf: r.tapf, other }] : null;
  }
  return null;
}
// 「〈数〉の枚数以下のコストを持つ」「〈数〉の枚数よりコストが小さい」などを先頭から取る → { dyn, rest }
function dynCostHead(s) {
  let m = s.match(/^(.+?)の(?:合計)?(?:枚数|数)(以下のコスト(?:を持つ|の)、?|よりコストが(小さい|大きい)、?|と、?コストが同じかそれ以下の、?)(.*)$/);
  if (!m) return null;
  const cnt = countOf(m[1]);
  if (!cnt) return null;
  const key = m[3] === "大きい" ? "min" : "max";
  const add = m[3] === "小さい" ? -1 : m[3] === "大きい" ? 1 : 0;
  return { dyn: { key, cnt, add }, rest: m[4] };
}

// 条件の手順の番号（文から決める：毎回同じになるように）
const gid = (s) => 7e8 + ([...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 1e8);
// 直前の手順（ctx.steps）
// 直前の選んだ対象が相手のクリーチャーか（条件の手順は飛ばして見る）
const lastIsOpp = (ctx) => {
  if (ctx && ctx.lastOpp) return true;
  const st = (ctx && ctx.steps) || [];
  for (let i = st.length - 1; i >= 0; i--) {
    const x = st[i];
    if (x.k === "note" && /相手/.test(x.text || "")) return true;
    if (x.k === "if" || x.k === "ask" || x.k === "note") continue;
    return x.k === "opp" || (x.k === "oact" && x.who === "me");
  }
  return false;
};
const lastStep = (ctx) => (ctx && ctx.steps && ctx.steps.length ? ctx.steps[ctx.steps.length - 1] : null);

// 2体をバトルさせる印の文
function fightSteps(kind, ownW, oppW, flag) {
  const may = flag === "may";
  const oppF = wf(oppW || "");
  const of = oppF ? oppF.f : { type: "クリーチャー" };
  const oppStep = (fighter, n = 1) => ({ k: "oact", who: "me", zone: "battle", n, upTo: may, may, to: "battle", fighter, f: of, tapf: oppF && oppF.tapf, cond: `${oppW || ""}クリーチャー`, text: fighter === "none" ? "相手のクリーチャーを2体選び、その2体をバトルさせる" : `相手の${oppW || ""}クリーチャーを1体選び、${fighter === "moved" ? "選んだ（出した）自分のクリーチャー" : "このクリーチャー"}とバトルさせる` });
  if (kind === "moved") return [{ ...oppStep("moved"), ...(may ? {} : {}) }];
  if (kind === "own") {
    const r = wf(ownW || "クリーチャー");
    if (!r) return null;
    return [
      { k: "pick", from: "battle", n: 1, upTo: may, may, to: "sel", f: r.f, cond: `バトルさせる自分の${ownW || "クリーチャー"}` },
      { ...oppStep("moved"), ifPrev: may || undefined },
    ];
  }
  // どちらのクリーチャーでもよい2体
  const tap = flag === "tap";
  return [
    {
      k: "modes",
      n: 1,
      rep: false,
      ...(may ? { may: true } : {}),
      text: `バトルさせる2体を選ぶ${tap ? "（選んだ2体はタップする）" : ""}`,
      options: [
        { text: "自分のクリーチャー1体と相手のクリーチャー1体", steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: { type: "クリーチャー" }, cond: "バトルさせる自分のクリーチャー", ...(tap ? { tapAlso: true } : {}) }, { ...oppStep("moved"), ...(tap ? { tapAlso: true } : {}) }] },
        { text: "相手のクリーチャー2体", steps: [{ ...oppStep("none", 2), ...(tap ? { tapAlso: true } : {}) }] },
        { text: "自分のクリーチャー2体", steps: [{ k: "pick", from: "battle", n: 2, upTo: false, may: false, to: "fight", f: { type: "クリーチャー" }, cond: "バトルさせる自分のクリーチャー", ...(tap ? { tapAlso: true } : {}) }] },
      ],
    },
  ];
}

// 「〜」の文を言い換えて本体で読み直す（言い換えで同じ文になったら止める）
function reparse(s2, s, ctx) {
  if (!s2 || s2 === s || (ctx && ctx._aDepth > 2)) return null;
  const c = ctx || {};
  c._aDepth = (c._aDepth || 0) + 1;
  try {
    const r = fxParse(s2, c);
    if (r && r.some((x) => x.k === "grant" && !x.power && !(x.kws || []).length && !x.bplus)) return null;
    if (r && r.every((x) => x.k === "note" || x.k === "opp")) return null;
    return NO_M(r) ? r : null;
  } finally {
    c._aDepth--;
  }
}

// ---------- 1文の読み取り ----------
export function extra_a(s0, ctx) {
  try {
    return extra(s0, ctx || {});
  } catch (e) {
    if (typeof process !== "undefined" && process.env && process.env.FXA_DEBUG) console.error("extra_a", s0, e);
    return null;
  }
}
function extra(s0, ctx) {
  let s = String(s0 || "").normalize("NFKC").replace(/[︎️]/g, "").replace(/−/g, "-").replace(/^KM-|^プラチナ・ドライブ-/, "").trim();
  const head = (s.match(PRE) || [""])[0];
  s = s.replace(PRE, "");
  const may = /てもよい|でもよい/.test(s);
  let m;

  // ---- 印の文（prejoin_a で作ったもの） ----
  if ((m = s.match(/^(そうしたら、|そうした場合、)?【AFIGHT:([a-z]+):([^:]*):([^:]*):([a-z]*)】。?$/))) {
    const r = fightSteps(m[2], m[3], m[4], m[5]);
    return m[1] && Array.isArray(r) && r.length ? [{ ...r[0], ifPrev: true }, ...r.slice(1)] : r; // 担当 常在2：「〜出してもよい。そうしたら、〜その2体をバトルさせる」（秘拳カツドン破）
  }
  if ((m = s.match(/^【ASEL:(\d+):(1?):(1?):([^:]*):(1?)】。?$/))) {
    const r = wf(m[4] || "");
    if (!r) return null;
    return [{ k: "pick", from: "battle", n: +m[1], upTo: !!m[2], may: !!m[5] || !!m[2], to: "sel", ...(m[3] ? { other: true } : {}), ...(r.tapf ? { tapf: r.tapf } : {}), f: r.f, cond: `自分の${m[3] ? "他の" : ""}${m[4] || ""}クリーチャー` }];
  }

  // ---- 2体のバトル（文の中で選ぶ） ----
  if (/^選んだクリーチャー同士でバトルさせる。?$|^(?:その|この)2体(?:を|に)バトルさせる。?$|^選んだ(?:クリーチャー)?2体をバトルさせる。?$/.test(s)) {
    const ls = lastStep(ctx);
    // 直前に自分のクリーチャーを出した／選んだ（相手のクリーチャーの選択は省略の手順になっている）
    if (ls && ls.k === "opp" && /^相手の.*クリーチャーを1体選/.test(ls.text || "")) {
      ctx.steps.pop();
      const mm = ls.text.match(/相手の(.*?)クリーチャーを1体選(ぶ|んでもよい)/);
      return fightSteps("moved", "", mm ? mm[1] : "", mm && mm[2] !== "ぶ" ? "may" : "");
    }
  }

  // ---- 時間の言い方をそろえて読み直す ----
  {
    let s2 = s
      .replace(/^(?:そのターン|このターンの終わりまで|そのターンの終わりまで|このターンが終わるまで)、/, "このターン、")
      .replace(/^(?:次の自分のターン開始時まで|次の自分のターンが始まるまで|自分の次のターンが始まるまで)、/, "次の自分のターンのはじめまで、")
      .replace(/をすべて、(?=持ち主の|破壊|手札|マナ|墓地|山札|バトルゾーンから)/, "をすべて")
      .replace(/を好きな数、?(?=(?:タップ|アンタップ|破壊)(?:する|してもよい))/, "を99体まで");
    const r = reparse(head + s2, s0, ctx);
    if (r && s2 !== s) return r;
  }

  // ---- 自分のクリーチャー N体に効果を与える ----
  {
    const u0 = untilOf(s);
    const s1 = u0 ? u0.rest : s;
    if ((m = s1.match(/^(?:バトルゾーンにある、?)?自分の(他の)?、?([^。]*?)クリーチャー(\d+)体(?:は|の|に)、?(.+)$/)) && !/相手|につき|手札|墓地|マナ/.test(m[2])) {
      let body = m[4];
      const u1 = untilOf(body) || (body.match(/^(.*?)、?(このターン|次の自分のターンのはじめまで|次の自分のターン(?:開始時|が始まる)まで)、?(.*)$/) ? null : null);
      let until = u0 ? u0.until : "turn";
      if (u1) (until = u1.until), (body = u1.rest);
      // 「パワーは、このターンの終わりまで+4000される」「次の自分のターンのはじめまでパワーを+5000され、このターン、〜」
      const mm = body.match(/^(パワー(?:は|を)?)、?(このターンの終わりまで|このターンが終わるまで|このターン|次の自分のターンのはじめまで|バトルゾーンを離れるまで)、?(.*)$/) || body.match(/^()(このターンの終わりまで|このターンが終わるまで|このターン|次の自分のターンのはじめまで)、?(.*)$/);
      if (mm) {
        until = /次の自分/.test(mm[2]) ? "mystart" : /離れるまで/.test(mm[2]) ? "perm" : "turn";
        body = mm[1] + mm[3];
      }
      const g = grantBody(body);
      const r = wf(m[2] || "");
      if (g && r && (until !== "perm" || (g.power && !(g.kws || []).length))) { // 568：「バトルゾーンを離れるまで」パワーだけ（離れたら s.tmp から消える：SoloPlay の place）
        return [
          { k: "pick", from: "battle", n: +m[3], upTo: false, may: false, to: "sel", ...(m[1] ? { other: true } : {}), f: r.f, cond: `効果を与える自分の${m[2] || ""}クリーチャー` },
          mkGrant("last", until, g, "選んだクリーチャー"),
        ];
      }
    }
    // 「〈数〉1枚につき、自分のクリーチャー1体のパワーを+1000する」（ボルシャック・ファイアー）
    if ((m = s.match(/^(?:このターン、)?(.+?)1(?:枚|体|つ)につき、(?:このターン、)?自分のクリーチャー1体のパワーを\+(\d+)する。?$/))) {
      const cnt = countOf(m[1]);
      if (cnt && Array.isArray(cnt) && cnt.length === 1)
        return [
          { k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: { type: "クリーチャー" }, cond: "パワーを上げる自分のクリーチャー" },
          { k: "grant", target: "last", f: null, until: "turn", text: `このターン、選んだクリーチャーのパワーを${m[1]}1枚につき+${m[2]}`, power: 0, kws: [], bplus: 0, dynPow: { per: cnt[0], n: +m[2] } },
        ];
    }
  }

  // ---- 自分のクリーチャーすべて／このクリーチャー／選んだクリーチャーに効果を与える ----
  {
    const u0 = untilOf(s);
    if (u0) {
      const b = u0.rest;
      // 自分の〈種族〉すべて
      if ((m = b.match(/^(?:バトルゾーンにある、?)?自分の(他の)?、?([^。]*?)(?:クリーチャー)?(?:は|が)?すべて(?:の)?(?:は|に|、)?(.+)$/)) && !/相手|につき|手札|墓地|マナ|シールド/.test(m[2])) {
        const g = grantBody(m[3].replace(/^パワーは/, "パワー"));
        const r = wf(m[2] || "");
        if (g && r && !/種族/.test(m[3])) return [mkGrant(m[1] ? "others" : "all", u0.until, g, `自分の${m[1] ? "他の" : ""}${m[2] || "クリーチャー"}すべて`, r.f)];
      }
      // このクリーチャー
      if ((m = b.match(/^このクリーチャー(?:は|の|に)、?(.+)$/))) {
        const g = grantBody(m[1]);
        if (g) return [mkGrant("self", u0.until, g, "このクリーチャー")];
      }
      // 選んだクリーチャー（直前に自分のクリーチャーを選んだ・出した）
      if ((m = b.match(/^(?:その(?:選んだ)?クリーチャー|それ|そのGRクリーチャー|そのドラゴン|それら(?:の(?:GR)?クリーチャー)?)(?:すべて)?(?:は|の|に)、?(.+)$/)) && !lastIsOpp(ctx)) {
        const g = grantBody(m[1]);
        if (g) return [mkGrant("last", u0.until, g, "選んだクリーチャー")];
      }
      // 〈数〉1枚につき、このクリーチャーのパワーを+N（このターン）
    }
    // 時間の言葉なしの「そのクリーチャーは「スピードアタッカー」を得る」「それらのGRクリーチャーすべてに「スピードアタッカー」を与える」
    if ((m = s.match(/^(?:その(?:選んだ)?クリーチャー|それ|そのGRクリーチャー|そのドラゴン|それら(?:の(?:GR)?クリーチャー)?)(?:すべて)?(?:は|に)、?(「[^」]+」(?:と「[^」]+」)*を(?:得る|与える))。?$/)) && !lastIsOpp(ctx)) {
      const g = grantBody(m[1]);
      if (g) return [mkGrant("last", "turn", g, "選んだクリーチャー")];
    }
    // 「そうした場合、このターンの終わりまで、このクリーチャーのパワーは+3000され、「W・ブレイカー」を得る」（上で読めなかった時の形）
    if ((m = s.match(/^このクリーチャー(?:は|の)、?(?:この|その)ターン(?:の終わりまで)?、?(.+)$/))) {
      const g = grantBody(m[1]);
      if (g) return [mkGrant("self", "turn", g, "このクリーチャー")];
    }
    // 「こうして〜したカード1枚につき、このターン、このクリーチャーのパワーを+3000する」「〜1体につき、このターン、このクリーチャーはパワー+5000され、シールドをさらに1つブレイクする」
    if ((m = s.match(/^(.+?)1(?:枚|体|つ)につき、(?:このターン|そのターン)、このクリーチャー(?:は|の)、?(.+)$/)) || (m = s.match(/^(?:このターン|そのターン)、このクリーチャーのパワーは(.+?)1(?:枚|体|つ)につき(\+\d+)され(?:る)?。?$/))) {
      let w = m[1];
      let body = m[2];
      if (/^\+/.test(body)) body = `パワー${body}`;
      const g = grantBody(body);
      let per = null;
      const mv = w.match(/^こうして(?:自分が)?(?:破壊した|捨てた|タップした|アンタップした|マナゾーンに置いた|墓地に置いた|戻した|手札に戻した|表向きにした|見せた|置いた)(.*)$/);
      if (mv) per = { moved: true, w: mv[1].replace(/^(?:カード|手札|クリーチャー)$/, "") };
      else {
        const c = countOf(w.replace(/^自分の墓地にある/, "自分の墓地にある"));
        if (c && Array.isArray(c) && c.length === 1) per = c[0];
      }
      if (g && per && !g.kws.length)
        return [{ k: "grant", target: "self", f: null, until: "turn", text: `このターン、このクリーチャーに${w}1つにつき${g.power ? `パワー+${g.power}` : ""}${g.bplus ? `・シールドをさらに${g.bplus}つブレイク` : ""}`, power: 0, kws: [], bplus: 0, dynPow: { per, n: g.power, b: g.bplus } }];
    }
  }

  // ---- 相手のクリーチャーのパワーを、数えた数だけ下げる ----
  if ((m = s.replace(/^このターン、/, "").match(/^(.+?)1(?:枚|体|つ)につき、(?:このターン、)?(?:その(?:選んだ)?クリーチャー|選んだクリーチャー)のパワーを(?:さらに)?-(\d+)する。?$/)) || (m = s.match(/^(.+?)1(?:枚|体|つ)につき、(?:選んだクリーチャー|そのクリーチャー)のパワーはさらに-(\d+)される。?$/))) {
    const cnt = countOf(m[1]);
    const ls = lastStep(ctx);
    if (cnt && Array.isArray(cnt) && cnt.length === 1 && ls) {
      // 直前に選んだ相手のクリーチャー（パワーを下げる手順）にまとめる
      if (ls.k === "oact" && ls.to === "tmp") {
        ls.dynPow = { per: cnt[0], n: -m[2] };
        ls.text = `${ls.text}（さらに${m[1]}1つにつき-${m[2]}）`;
        return [{ k: "note", text: `（${m[1]}1つにつき、さらにパワー-${m[2]}：上の手順で計算）` }];
      }
      const lt = String(ls.text || "").replace(PRE, "").replace(/^バトルゾーンにある/, "");
      if (ls.k === "opp" && /^相手の(.*?)クリーチャーを1体選/.test(lt)) {
        ctx.steps.pop();
        const mm = lt.match(/^相手の(.*?)クリーチャーを1体選/);
        const r = wf(mm[1] || "");
        return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "tmp", power: 0, until: "turn", f: r ? r.f : { type: "クリーチャー" }, tapf: r && r.tapf, cond: `${mm[1]}クリーチャー`, dynPow: { per: cnt[0], n: -m[2] }, text: `相手の${mm[1]}クリーチャーを1体選び、このターン、${m[1]}1つにつきパワー-${m[2]}` }];
      }
    }
  }
  // 「相手のクリーチャーを1体選ぶ、このターン、そのクリーチャーのパワーを、自分の墓地にあるカード1枚につき-1000する」
  if ((m = s.match(/^相手の(.*?)クリーチャーを1体選(?:ぶ|び)、このターン、そのクリーチャーのパワーを、?(.+?)1(?:枚|体|つ)につき-(\d+)する。?$/)) || (m = s.match(/^このターン、(?:そのクリーチャー|選んだクリーチャー)のパワーを、?(.+?)1(?:枚|体|つ)につき-(\d+)する。?$/))) {
    const [w, cw, n] = m.length === 4 ? [m[1], m[2], m[3]] : ["", m[1], m[2]];
    const cnt = countOf(cw);
    if (cnt && Array.isArray(cnt) && cnt.length === 1) {
      if (m.length !== 4) {
        const ls = lastStep(ctx);
        if (!(ls && ls.k === "opp" && /^相手の.*クリーチャーを1体選/.test(ls.text || ""))) return null;
        ctx.steps.pop();
      }
      const r = wf(w);
      return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "tmp", power: 0, until: "turn", f: r ? r.f : { type: "クリーチャー" }, tapf: r && r.tapf, cond: `${w}クリーチャー`, dynPow: { per: cnt[0], n: -n }, text: `相手の${w}クリーチャーを1体選び、このターン、${cw}1つにつきパワー-${n}` }];
    }
  }
  // 「このターン、自分の墓地にあるクリーチャー1体につき、相手のクリーチャーすべてのパワーを-1000する」
  if ((m = s.match(/^(?:このターン、)?(.+?)1(?:枚|体|つ)につき、(?:このターン、)?相手の(.*?)クリーチャーすべてのパワーを-(\d+)する。?$/))) {
    const cnt = countOf(m[1]);
    const r = wf(m[2] || "");
    if (cnt && Array.isArray(cnt) && cnt.length === 1 && r) return [{ k: "oact", who: "all", zone: "battle", n: 99, to: "tmp", power: 0, until: "turn", f: r.f, tapf: r.tapf, cond: `${m[2]}クリーチャー`, dynPow: { per: cnt[0], n: -m[3] }, text: `相手の${m[2]}クリーチャーすべてのパワーを、${m[1]}1つにつき-${m[3]}（このターン）` }];
  }

  // ---- クリーチャーを選び、タップまたはアンタップする ----
  if ((m = s.match(/^(?:バトルゾーンにある)?(自分の)?(他の)?([^、。]*?)クリーチャー(?:を)?(\d+)体(まで)?(?:選び、|を|、)?(?:それぞれ)?タップまたはアンタップ(?:する|してもよい)。?$/))) {
    const r = wf(m[3] || "");
    if (r) {
      const n = +m[4];
      const one = (to, i) => ({ k: "pick", from: "battle", n: 1, upTo: false, ...(i ? { pr2: 1 } : {}) /* Q&A 43918：2体目は《同期の妖精》でなくてもよい */, may: /してもよい/.test(s) /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, ...(m[1] ? {} : { either: true }), to, ...(m[2] ? { other: true } : {}), f: r.f, cond: `${m[2] ? "他の" : ""}${m[3] || ""}クリーチャー` });
      const mode = (i) => ({ k: "modes", n: 1, rep: false, text: `${m[1] ? "自分の" : ""}${m[2] ? "他の" : ""}${m[3] || ""}クリーチャーを1体選び、タップまたはアンタップする`, options: [{ text: "タップする", steps: [one("tap", i)] }, { text: "アンタップする", steps: [one("untap", i)] }] });
      return Array.from({ length: n }, (_, i) => mode(i));
    }
  }
  // 「クリーチャー1体を選んでもよい。それがアンタップしているならタップし、タップしているならアンタップする」
  if (/^(?:クリーチャー1体を|さらに1体)選んでもよい。?$/.test(s)) {
    const one = (to) => ({ k: "pick", from: "battle", n: 1, upTo: false, may: true, either: true, to, f: { type: "クリーチャー" }, cond: `クリーチャー（${to === "tap" ? "アンタップしているもの" : "タップしているもの"}）`, tapf: to === "tap" ? "untapped" : "tapped" });
    return [{ k: "modes", n: 1, rep: false, text: "クリーチャーを1体選ぶ（アンタップしているならタップ、タップしているならアンタップ）", options: [{ text: "アンタップしているクリーチャーをタップする", steps: [one("tap")] }, { text: "タップしているクリーチャーをアンタップする", steps: [one("untap")] }] }];
  }
  if (/^(?:それ|それら)がアンタップしているならタップし、タップしているならアンタップする。?$/.test(s)) return [{ k: "note", text: "（上で選んだクリーチャーのタップ・アンタップを入れ替えました）" }];
  // 「クリーチャー1体をタップしてもよい。それは次の持ち主のターン開始時にアンタップしない」
  if ((m = s.match(/^クリーチャー1体をタップしてもよい。?$/))) return [{ k: "pick", from: "battle", n: 1, upTo: false, may: true, either: true, to: "tap", f: { type: "クリーチャー" }, cond: "クリーチャー" }];
  if (/^それは次の持ち主のターン開始時にアンタップしない。?$/.test(s)) return [{ k: "fxa", op: "frz", text: "タップしたクリーチャーは、次の持ち主のターンのはじめにアンタップしない" }];

  // ---- 自分のクリーチャーを好きな数タップ ----
  if ((m = s.match(/^(?:アンタップしている)?自分の(他の)?(アンタップしている)?([^、。]*?)(?:クリーチャー)?(?:とタマシード)?を好きな数、?タップ(する|してもよい)。?$/))) {
    const tama = /とタマシード/.test(s);
    const r = tama ? { f: { any: [{ type: "クリーチャー" }, { word: "タマシード" }] } } : wf(m[3] || "");
    if (r) return [{ k: "pick", from: "battle", n: 99, upTo: true, may: true, to: "tap", tapf: "untapped", ...(m[1] ? { other: true } : {}), f: r.f, cond: `自分の${m[1] ? "他の" : ""}${m[3] || ""}${tama ? "クリーチャーとタマシード" : "クリーチャー"}（アンタップしているもの）` }];
  }
  // 自分のクリーチャーを好きな数破壊する
  if ((m = s.match(/^(?:バトルゾーンにある)?自分の(他の)?([^、。]*?)を(?:好きな数|1体以上)、?破壊(する|してもよい)。?$/))) {
    const r = wf(m[2] || "", /エレメント$/.test(m[2]) ? "" : "クリーチャー");
    if (r) return [{ k: "pick", from: "battle", n: 99, upTo: true, may: true, to: "grave", ...(m[1] ? { other: true } : {}), f: r.f, cond: `自分の${m[1] ? "他の" : ""}${m[2] || ""}` }];
  }
  // 「タップしている自分のクリーチャーを2体まで破壊してもよい」
  if ((m = s.match(/^(タップしている|アンタップしている)自分の([^、。]*?)を(\d+)体(まで)?破壊(する|してもよい)。?$/))) {
    const r = wf(m[2]);
    if (r) return [{ k: "pick", from: "battle", n: +m[3], upTo: !!m[4], may: !!m[4] || m[5] !== "する", to: "grave", tapf: /^アンタップ/.test(m[1]) ? "untapped" : "tapped", f: r.f, cond: `${m[1]}自分の${m[2]}` }];
  }

  // ---- 両方のクリーチャーすべて ----
  {
    const t1 = s.replace(/^(?:バトルゾーンにある、?)/, "");
    // 「すべてのクリーチャーをタップする」「すべてのエレメントを破壊する」
    if ((m = t1.match(/^すべての(クリーチャー|エレメント)を(タップ|破壊)(する|してもよい)。?$/))) return bothAll(m[1], m[2], ctx, m[3] !== "する");
    // 「パワー6000以下のタップされているクリーチャーすべて、または、〜すべてを破壊する」
    if ((m = t1.match(/^(.+?)すべて、または、?(.+?)すべてを(破壊)する。?$/))) {
      const a = bothAll(m[1], "破壊する", ctx, false);
      const b = bothAll(m[2], "破壊する", ctx, false);
      if (a && b) return [{ k: "modes", n: 1, rep: false, text: s.replace(/。$/, ""), options: [{ text: `${m[1]}すべてを破壊する`, steps: a }, { text: `${m[2]}すべてを破壊する`, steps: b }] }];
    }
    if ((m = t1.match(/^すべての(.+?)か、すべての(.+?)どちらかを(タップ)する。?$/))) {
      const a = bothAll(m[1].replace(/^バトルゾーンにある/, ""), "タップする", ctx, false);
      const b = bothAll(m[2], "タップする", ctx, false);
      if (a && b) return [{ k: "modes", n: 1, rep: false, text: s.replace(/。$/, ""), options: [{ text: `${m[1]}をすべてタップ`, steps: a }, { text: `${m[2]}をすべてタップ`, steps: b }] }];
    }
    if ((m = t1.match(/^([^。]*?)(?:クリーチャー|エレメント)?をすべて、?(タップする|アンタップする|破壊する|破壊してもよい|持ち主の手札に戻す|(?:バトルゾーンから)?持ち主のマナゾーンに(?:タップして)?置く|持ち主のマナゾーンに置いてもよい|タップして持ち主のマナゾーンに置(?:く|いてもよい)|持ち主の墓地に置く|バトルゾーンから持ち主の墓地に置く|新しいシールドとして持ち主のシールドゾーンに裏向きにして(?:置く|加える)|持ち主の山札の(?:一番)?下に置く)。?$/)) && !/相手|自分|そ(?:の|れ)|こうして|選ん|選ば|につき/.test((dynCostHead(t1.match(/^([^。]*?)をすべて/)[1]) || { rest: m[1] }).rest)) {
      const w = t1.match(/^([^。]*?)をすべて/)[1];
      const d = dynCostHead(w);
      if (d) {
        const r = bothAll(d.rest, m[2], ctx, /てもよい/.test(m[2]));
        if (r) return r.map((x) => ({ ...x, f: { ...x.f, dyn: d.dyn } }));
      }
      const pw = w.match(/^このクリーチャーよりパワーが小さい(.*)$/);
      if (pw) {
        const r = bothAll(pw[1] || "クリーチャー", m[2], ctx, /てもよい/.test(m[2]));
        if (r) return r.map((x) => ({ ...x, f: { ...x.f, dyn: { key: "pmax", srcPower: true, add: -1 } } }));
      }
      const r = bothAll(w, m[2], ctx, /てもよい/.test(m[2]));
      if (r) return r;
    }
    // 「ドラゴン以外をすべて破壊する」
    if ((m = t1.match(/^([゠-ヿー・一-鿿]{1,16})以外をすべて(破壊)する。?$/))) {
      const r = bothAll(`${m[1]}以外のカード`, "破壊する", ctx, false);
      if (r) return r;
    }
    // 「相手のマナゾーンにあるカードの枚数よりコストが大きい相手のクリーチャーをすべて破壊する」
    if ((m = t1.match(/^(.+?)相手の(.*?)(クリーチャー|エレメント)をすべて(.+?)。?$/))) {
      const d = dynCostHead(m[1]);
      const o = d && fxOppAct(`相手の${m[2]}${m[3]}をすべて${m[4]}。`);
      if (o) return [{ ...o, f: { ...o.f, dyn: d.dyn }, text: s.replace(/。$/, "") }];
    }
  }

  // ---- 相手のクリーチャー1体：盤面で決まるコストの上限 ----
  {
    const d = dynCostHead(s);
    if (d && /^相手の/.test(d.rest)) {
      const o = fxOppAct(d.rest.replace(/^相手の(.*?)クリーチャー(\d+)体を/, "相手の$1クリーチャーを$2体"));
      if (o) return [{ ...o, f: { ...o.f, dyn: d.dyn }, text: s.replace(/。$/, "") }];
    }
    // 「相手の、〈数〉以下のコストを持つクリーチャー」形
  }
  // 「自分のシールドの数以下のコストを持つ相手のクリーチャーをすべてタップする」は上の両方すべて／相手すべてで

  // ---- どちらのクリーチャーでもよい1体（文の形の違うもの） ----
  {
    let t1 = s
      .replace(/^(?:バトルゾーンにある、?)/, "")
      .replace(/(?:裏向きにして、?)?新しいシールドとして持ち主のシールドゾーンに裏向きにして加え(る|てもよい)/, "持ち主のシールドゾーンに置$1")
      .replace(/裏向きにして、?(?:新しいシールドとして)?持ち主のシールドゾーンに(?:新しいシールドとして)?(?:加え|置)(る|く|てもよい|いてもよい)/, "持ち主のシールドゾーンに置$1")
      .replace(/(?:持ち主の)?マナゾーンにタップして置/, "持ち主のマナゾーンに置")
      .replace(/タップして持ち主のマナゾーンに置/, "持ち主のマナゾーンに置");
    const tapM = /タップして/.test(s) && /マナゾーン/.test(s);
    if ((m = t1.match(/^(他の)?([^。]*?)(クリーチャー|エレメント|カード|クロスギア)を(\d+)(?:体|枚|つ)(まで)?(?:選び、|、)?(?:バトルゾーンから)?持ち主の(手札に戻|マナゾーンに置|墓地に置|シールドゾーンに置|山札の(?:一番)?下に(?:置|戻))(す|く|る|してもよい|いてもよい|てもよい)。?$/)) && !/相手|自分|そ(?:の|れ)|この/.test(m[2])) {
      const r = wf(m[2], m[3] === "クリーチャー" ? "クリーチャー" : m[3] === "クロスギア" ? "クロスギア" : "");
      if (r) {
        const to = /手札/.test(m[6]) ? "hand" : /マナ/.test(m[6]) ? "mana" : /墓地/.test(m[6]) ? "grave" : /シールド/.test(m[6]) ? "shield" : "deck";
        return [{ k: "pick", from: "battle", n: +m[4], upTo: !!m[5], may: /てもよい/.test(m[7]) /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, either: true, to, bottom: to === "deck", tap: tapM, ...(m[1] ? { other: true } : {}), ...(r.tapf ? { tapf: r.tapf } : {}), f: r.f, cond: `${m[1] || ""}${m[2] || ""}${m[3]}` }];
      }
    }
    // 「クリーチャーではないカードを1枚破壊する」「無色以外のエレメント1つを破壊する」「コスト3以下のクリーチャー1体、またはコスト3以下のタマシードを1枚、破壊する」
    if ((m = t1.match(/^([^。]*?)(クリーチャー|エレメント|カード|タマシード)(?:を)?(\d+)(?:体|枚|つ)(?:を)?(?:選び、|、)?(破壊)(する|してもよい)。?$/)) && !/相手|自分|そ(?:の|れ)|この/.test(m[1])) {
      let f = null;
      const alt = m[1].match(/^(.*?)(クリーチャー)1体、または(.*?)$/);
      if (alt) {
        const a = wf(alt[1], "クリーチャー");
        const b = wf(alt[3], m[2] === "タマシード" ? "タマシード" : "");
        if (a && b) f = { any: [a.f, b.f] };
      } else {
        const r = wf(m[1], m[2] === "クリーチャー" ? "クリーチャー" : m[2] === "タマシード" ? "タマシード" : "");
        if (r) f = r.f;
      }
      if (f) return [{ k: "pick", from: "battle", n: +m[3], upTo: false, may: /てもよい/.test(m[5]) /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, either: true, to: "grave", f, cond: `${m[1]}${m[2]}` }];
    }
    // 「バトルゾーンにクリーチャーが4体以上あれば、そのうちの1体を選び、持ち主のマナゾーンに置く」
    if ((m = s.match(/^バトルゾーンにクリーチャーが(\d+)体以上あれば、そのうちの1体を選び、持ち主の(マナゾーンに置|手札に戻|墓地に置)(く|す)。?$/))) {
      const g = gid(s);
      const to = /マナ/.test(m[2]) ? "mana" : /手札/.test(m[2]) ? "hand" : "grave";
      return [{ k: "ask", text: `バトルゾーンにクリーチャーが（両方のプレイヤー合わせて）${m[1]}体以上ある`, g }, { k: "pick", from: "battle", n: 1, upTo: false, may: false /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, either: true, to, f: { type: "クリーチャー" }, cond: "クリーチャー", ig: g }];
    }
  }

  // ---- このクリーチャー自身 ----
  if ((m = s.match(/^このクリーチャーをタップしてマナゾーンに置(く|いてもよい)。?$/))) return [{ k: "self", to: "mana", tap: true, bottom: false, may: m[1] !== "く" }];
  if ((m = s.match(/^このクリーチャーをアンタップし、カードを(\d+)枚引く。?$/))) return [{ k: "tapself", tap: false, may: false }, { k: "draw", n: +m[1] }];
  // 「このクリーチャーがタップしていたら破壊する」「アンタップしていたら、手札に戻す」
  if ((m = s.match(/^このクリーチャーが(タップ|アンタップ)して(?:いたら|いれば)、?(破壊する|手札に戻す|マナゾーンに置く)。?$/))) {
    const g = gid(s);
    return [{ k: "if", c: m[1] === "タップ" ? { selfTap: true, neg: false } : { selfTap: true, inv: true, neg: false }, text: `このクリーチャーが${m[1]}していれば`, g }, { k: "self", to: /破壊/.test(m[2]) ? "grave" : /手札/.test(m[2]) ? "hand" : "mana", bottom: false, may: false, ig: g }];
  }
  // 「このクリーチャーは次の自分のターンのはじめにアンタップしない」
  if (/^このクリーチャーは次の自分のターンのはじめにアンタップしない。?$/.test(s)) return [{ k: "fxa", op: "frzself", text: "このクリーチャーは次の自分のターンのはじめにアンタップしない" }];
  // 「このクリーチャーはアンタップしない」（自分のターンのはじめの能力）：アンタップしない常在能力の説明
  if (/^このクリーチャーはアンタップしない。?$/.test(s)) return [{ k: "note", text: "このクリーチャーはアンタップしない（ターンのはじめのアンタップで処理済み）" }];

  // ---- 出したクリーチャー・選んだクリーチャー（直前に動かしたカード） ----
  if ((m = s.match(/^(?:それ|そのクリーチャー)をタップ(する|してもよい)。?$/))) return [{ k: "fxa", op: "moved", to: "tap", may: m[1] !== "する", text: `出した（選んだ）クリーチャーをタップする${m[1] !== "する" ? "（任意）" : ""}` }];
  if ((m = s.match(/^(?:そのGRクリーチャー|こうして召喚したGRクリーチャー)は、?(?:バトルゾーンに)?タップして(?:バトルゾーンに)?出る。?$/))) {
    const ls = lastStep(ctx);
    if (ls && ls.k === "gr") {
      ls.tap = true;
      return [{ k: "note", text: "（GR召喚したクリーチャーはタップして出る）" }];
    }
  }
  if ((m = s.match(/^そのクリーチャーを自分の(墓地|手札|マナゾーン)からバトルゾーンに出(す|してもよい)。?$/))) return [{ k: "pick", from: { 墓地: "grave", 手札: "hand", マナゾーン: "mana" }[m[1]], n: 1, upTo: false, may: m[2] !== "す", to: "battle", f: {}, cond: "そのクリーチャー", onlyMoved: true }];
  if ((m = s.match(/^そのクリーチャーをバトルゾーンに出(す|してもよい)。?$/))) {
    const ls = lastStep(ctx);
    if (ls && ls.k === "pick" && ["hand", "grave", "mana"].includes(ls.to)) return [{ k: "pick", from: ls.to, n: ls.n || 1, upTo: false, may: m[1] !== "す", to: "battle", f: {}, cond: "そのクリーチャー", onlyMoved: true }];
  }
  // 「それがD2…なら」「それが多色カードなら、自分の山札の上からもう1枚、タップしてマナゾーンに置く」
  if ((m = s.match(/^それが(.+?)(?:なら|であれば)、自分の山札の上から(?:もう)?1枚、?(タップして)?マナゾーンに置く。?$/))) {
    const ls = lastStep(ctx);
    if (ls && ls.k === "top" && ls.to === "mana") {
      ls.mv = true;
      const g = gid(s);
      return [{ k: "if", c: { movedW: m[1].replace(/・カード$|カード$/, (x) => (x === "カード" && m[1] === "多色カード" ? "カード" : "")), neg: false }, text: `それが${m[1]}なら`, g }, { k: "top", n: 1, up: false, tap: !!m[2], to: "mana", may: false, ig: g }];
    }
  }

  // ---- 山札の上からマナへ（形の違うもの） ----
  if ((m = s.match(/^(?:自分の)?山札の上から(?:もう)?(\d+)枚(まで)?(?:を)?、?(タップして)?(?:自分の)?マナゾーンに(タップして)?置(く|いてもよい)。?$/))) return [{ k: "top", n: +m[1], up: false, tap: !!(m[3] || m[4]), to: "mana", may: !!m[2] || m[5] !== "く" }];
  if ((m = s.match(/^自分のマナゾーンにあるカードと同じ枚数のカードを、?自分の山札の上からマナゾーンにタップして置(く|いてもよい)。?$/))) return [{ k: "top", n: 1, per: { zone: "mana" }, up: false, tap: true, to: "mana", may: m[1] !== "く" }];


  // ---- そのほかの形（タップ・アンタップ・パワー・山札の上からマナ など） ----
  {
    const g = gid(s);
    let x;
    // 「クリーチャーが6体以上あれば、それらをすべて破壊する」
    if ((x = s.match(/^(?:バトルゾーンに)?クリーチャーが(\d+)体以上あれば、それらをすべて破壊する。?$/))) {
      const r = bothAll("クリーチャー", "破壊する", ctx, false);
      return [{ k: "ask", text: `バトルゾーンにクリーチャーが（両方のプレイヤー合わせて）${x[1]}体以上ある`, g }, ...r.map((y) => ({ ...y, ig: g }))];
    }
    // 「このクリーチャーよりパワーが小さいクリーチャーを1体破壊してもよい」
    if ((x = s.match(/^このクリーチャーよりパワーが小さい(相手の)?クリーチャーを1体(?:選び、)?破壊(する|してもよい)。?$/)))
      return [x[1] ? { k: "oact", who: "me", zone: "battle", n: 1, upTo: x[2] !== "する", may: x[2] !== "する", to: "grave", f: { type: "クリーチャー", dyn: { key: "pmax", srcPower: true, add: -1 } }, tapf: null, cond: "このクリーチャーよりパワーが小さいクリーチャー", text: s.replace(/。$/, "") } : { k: "pick", from: "battle", n: 1, upTo: false, may: x[2] !== "する", either: true, other: true, to: "grave", f: { type: "クリーチャー", dyn: { key: "pmax", srcPower: true, add: -1 } }, cond: "このクリーチャーよりパワーが小さいクリーチャー" }];
    // 「(アン)タップしている自分のクリーチャーを1体、手札に戻す」
    if ((x = s.match(/^(タップしている|アンタップしている)自分の([^、。]*?)を(\d+)体(まで)?、?(?:選び、)?(?:自分の)?(手札に戻|マナゾーンに置)(す|く|してもよい|いてもよい)。?$/))) {
      const r = wf(x[2]);
      if (r) return [{ k: "pick", from: "battle", n: +x[3], upTo: !!x[4], may: !!x[4] || /てもよい/.test(x[6]), to: /手札/.test(x[5]) ? "hand" : "mana", tapf: /^アンタップ/.test(x[1]) ? "untapped" : "tapped", f: r.f, cond: `${x[1]}自分の${x[2]}` }];
    }
    // 「バトルゾーンにある自分のクリーチャーを好きな数選び、自分の手札に戻す」
    if ((x = s.match(/^(?:バトルゾーンにある)?自分の([^、。]*?)を好きな数(?:選び、|、)?(?:自分の)?(手札に戻|マナゾーンに置)(す|く|してもよい|いてもよい)。?$/))) {
      const r = wf(x[1]);
      if (r) return [{ k: "pick", from: "battle", n: 99, upTo: true, may: true, to: /手札/.test(x[2]) ? "hand" : "mana", ...(r.tapf ? { tapf: r.tapf } : {}), f: r.f, cond: `自分の${x[1]}` }];
    }
    // 「自分のクリーチャーまたはタマシードを合計2つ破壊する」
    if ((x = s.match(/^自分のクリーチャーまたはタマシードを合計(\d+)つ破壊(する|してもよい)。?$/))) return [{ k: "pick", from: "battle", n: +x[1], upTo: false, may: x[2] !== "する", to: "grave", f: { any: [{ type: "クリーチャー" }, { word: "タマシード" }] }, cond: "自分のクリーチャーまたはタマシード" }];
    // 「ランダムな自分の他のクリーチャー1体を破壊する」
    if ((x = s.match(/^ランダムな自分の(他の)?クリーチャー1体を(破壊する|手札に戻す|マナゾーンに置く)。?$/))) return [{ k: "fxa", op: "rand", to: { 破壊する: "grave", 手札に戻す: "hand", マナゾーンに置く: "mana" }[x[2]], other: !!x[1], text: `ランダムな自分の${x[1] ? "他の" : ""}クリーチャー1体を${x[2]}` }]; // 担当 常在2：手札に戻す・マナゾーンに置くも
    // 「バトルゾーンにある自分のクリーチャーがこのクリーチャーだけであれば、破壊する」
    if (/^バトルゾーンにある自分のクリーチャーがこのクリーチャーだけであれば、(?:このクリーチャーを)?破壊する。?$/.test(s)) return [{ k: "fxa", op: "alone", to: "grave", text: "自分のクリーチャーがこのクリーチャーだけなら破壊する" }];
    // マナゾーンのカードをタップ／アンタップ
    if ((x = s.match(/^(?:自分の)?マナゾーン(?:の|にある)カードを(\d+)枚(まで)?アンタップする。?$/))) return [{ k: "pick", from: "mana", n: +x[1], upTo: !!x[2], may: !!x[2], to: "untap", tapf: "tapped", f: {}, cond: "マナゾーンのタップしているカード" }];
    if ((x = s.match(/^自分のマナゾーンのカードを好きな枚数タップする。?$/))) return [{ k: "pick", from: "mana", n: 99, upTo: true, may: true, to: "tap", tapf: "untapped", f: {}, cond: "マナゾーンのアンタップしているカード" }];
    if ((x = s.match(/^(?:バトルゾーンまたはマナゾーンにある)自分の(多色)カードを1枚アンタップ(する|してもよい)。?$/))) return [{ k: "pick", from: "battle", from2: "mana", n: 1, upTo: false, may: x[2] !== "する", to: "untap", tapf: "tapped", f: { multi: true }, cond: "自分の多色カード（タップしているもの）" }];
    // 「自分の墓地のカードを好きな枚数、タップしてマナゾーンに置く」「自分のシールドを1つ、タップしてマナゾーンに置いてもよい」
    if ((x = s.match(/^自分の(墓地|シールド|手札)(?:の|にある)?(カード)?を(好きな枚数|\d+(?:枚|つ))(まで)?、?(タップして)?(?:自分の)?マナゾーンに(タップして)?置(く|いてもよい)。?$/))) {
      const from = { 墓地: "grave", シールド: "shield", 手札: "hand" }[x[1]];
      const n = /好きな/.test(x[3]) ? 99 : parseInt(x[3], 10);
      return [{ k: "pick", from, n, upTo: n >= 99 || !!x[4], may: n >= 99 || !!x[4] || x[7] !== "く", to: "mana", tap: !!(x[5] || x[6]), f: {}, cond: `自分の${x[1]}のカード` }];
    }
    // 「自分のマナゾーンでタップされているカードをすべて自分の手札に戻す」
    if (/^自分のマナゾーンでタップされているカードをすべて(?:自分の)?手札に戻す。?$/.test(s)) return [{ k: "all", from: "mana", to: "hand", f: {}, tapf: "tapped", cond: "マナゾーンのタップされているカード" }];
    // 「バトルゾーンのメカを3つタップしてもよい」
    if ((x = s.match(/^(?:バトルゾーンの|自分の)([^、。]{1,16}?)を(\d+)(?:つ|体)タップ(する|してもよい)。?$/)) && !/相手|クリーチャー$/.test(x[1])) {
      const r = wf(x[1], "");
      if (r) return [{ k: "pick", from: "battle", n: +x[2], upTo: false, may: x[3] !== "する", to: "tap", tapf: "untapped", f: r.f, cond: `自分の${x[1]}（アンタップしているもの）` }];
    }
    // 「クリーチャーを1体選んでタップする」
    if ((x = s.match(/^(?:バトルゾーンにある)?(?:相手の)?クリーチャーを(\d+)体選んで(タップ|アンタップ)(する|してもよい)。?$/))) return [{ k: "pick", from: "battle", n: +x[1], upTo: false, may: true, either: !/^(?:バトルゾーンにある)?相手の/.test(s), to: x[2] === "タップ" ? "tap" : "untap", f: { type: "クリーチャー" }, cond: "クリーチャー" }];
    // 「このクリーチャーの、このターン最初の攻撃の終わりに、これをアンタップする」「バトルの後、このクリーチャーをアンタップする」
    if (/^(?:このクリーチャーの、)?このターン最初の攻撃の終わりに、(?:これ|このクリーチャー)をアンタップする。?$/.test(s) || /^(?:その)?バトルの後(?:で|、)?(?:このクリーチャーを)?アンタップする。?$/.test(s)) return [{ k: "afteratk", to: "untap", text: s.replace(/。$/, "") }];
    if (/^(?:その)?バトルの後(?:で|、)?このクリーチャーを破壊する。?$/.test(s)) return [{ k: "afteratk", to: "grave", text: s.replace(/。$/, "") }];
    // 「〈数〉1枚につき、このターン、自分のクリーチャーすべてのパワーは+N」「このターン、クリーチャーすべてのパワーは、〈数〉1枚につき-N」
    if ((x = s.replace(/^このターン(?:の攻撃中)?、/, "").match(/^(?:バトルゾーンにある)?(自分の)?クリーチャーすべてのパワーは、?(.+?)1(?:枚|体|つ)につき([+-]\d+)(?:される|する)?。?$/))) {
      const cnt = countOf(x[2]);
      if (cnt && Array.isArray(cnt) && cnt.length === 1) {
        const n = +x[3];
        const own = { k: "grant", target: "all", f: { type: "クリーチャー" }, until: "turn", text: `このターン、${x[1] ? "自分の" : ""}クリーチャーすべてのパワーを、${x[2]}1つにつき${x[3]}`, power: 0, kws: [], bplus: 0, dynPow: { per: cnt[0], n } };
        if (x[1]) return [own];
        return [own, { k: "oact", who: "all", zone: "battle", n: 99, to: "tmp", power: 0, until: "turn", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", dynPow: { per: cnt[0], n }, text: `相手のクリーチャーすべてのパワーを、${x[2]}1つにつき${x[3]}（このターン）` }];
      }
    }
    // 「このターン、自分のマナゾーンにあるドラゴン1体につき、バトルゾーンにある相手のクリーチャー1体のパワーは-1000される」
    if ((x = s.replace(/^このターン、/, "").match(/^(.+?)1(?:枚|体|つ)につき、(?:バトルゾーンにある)?相手の(.*?)クリーチャー1体のパワー(?:は|を)([+-]\d+)(?:される|する)。?$/))) {
      const cnt = countOf(x[1]);
      const r = wf(x[2] || "");
      if (cnt && Array.isArray(cnt) && cnt.length === 1 && r) return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "tmp", power: 0, until: "turn", f: r.f, tapf: r.tapf, cond: `${x[2] || ""}クリーチャー`, dynPow: { per: cnt[0], n: +x[3] }, text: `相手の${x[2] || ""}クリーチャーを1体選び、このターン、${x[1]}1つにつきパワー${x[3]}` }];
    }
    // 「そのドラゴンに「スピードアタッカー」を与え、このターンの終わりに破壊する」
    if ((x = s.match(/^(?:その(?:選んだ)?クリーチャー|そのドラゴン|それ)に((?:「[^」]+」)+)を与え、(?:この)?ターンの終わりに(?:バトルゾーンから)?(?:自分の|持ち主の)?(破壊する|手札に戻す)。?$/)) && !lastIsOpp(ctx)) {
      const gb = grantBody(`${x[1]}を与える`);
      if (gb) return [mkGrant("last", "turn", gb, "選んだクリーチャー"), { k: "fxa", op: "later", steps: [{ k: "fxa", op: "moved", to: /破壊/.test(x[2]) ? "grave" : "hand", text: `選んだ（出した）クリーチャーを${x[2]}` }], text: `ターンの終わりに：${x[2]}` }];
    }
    // 山札の上からマナ：「もう1枚」「それと同じ枚数」「相手1人につき」
    if ((x = s.match(/^(?:その後、)?(?:それと同じ(?:枚)?数の|こうして戻したのと同じ枚数の)カードを、?(?:自分の)?山札の上から(?:マナゾーンに)?タップして(?:マナゾーンに)?置(く|いてもよい)。?$/))) return [{ k: "top", n: 1, per: { moved: true }, up: false, tap: true, to: "mana", may: x[1] !== "く" }];
    if ((x = s.match(/^(?:このようにして|こうして)見せたカード1枚につき、自分の山札の上から1枚目をタップしてマナゾーンに置く。?$/))) return [{ k: "top", n: 1, per: { moved: true }, up: false, tap: true, to: "mana", may: false }];
    if (/^相手1人につき、自分の山札の上から1枚目をタップしてマナゾーンに置く。?$/.test(s)) return [{ k: "top", n: 1, up: false, tap: true, to: "mana", may: false }];
    if (/^マナゾーンのカードが自分のより多い相手1人につき1枚、自分の山札の上から1枚目をタップしてマナゾーンに置く。?$/.test(s)) return [{ k: "ask", text: "相手のマナゾーンのカードが自分より多い", g }, { k: "top", n: 1, up: false, tap: true, to: "mana", may: false, ig: g }];
  }

  // ---- ターンの終わりに（予約） ----
  if ((m = s.match(/^(?:この|その)?ターンの終わりに、?(.+)$/)) && !/^(?:この|その)?ターンの終わりまで/.test(s)) {
    const b = m[1];
    let steps = null;
    let x;
    if ((x = b.match(/^(?:その(?:選んだ)?クリーチャー|それら(?:の(?:GR)?クリーチャー)?|そのGRクリーチャー|そのドラゴン|そのビートジョッキー|それ)を(?:すべて)?(破壊する|持ち主の手札に戻す|手札に戻す|アンタップする|アンタップしてもよい)。?$/))) steps = [{ k: "fxa", op: "moved", to: /破壊/.test(x[1]) ? "grave" : /手札/.test(x[1]) ? "hand" : "untap", may: /てもよい/.test(x[1]), text: `選んだ（出した）クリーチャーを${x[1].replace(/。$/, "")}` }];
    else if ((x = b.match(/^このクリーチャーを(破壊する|アンタップする|手札に戻す)。?$/))) steps = /アンタップ/.test(x[1]) ? [{ k: "tapself", tap: false, may: false }] : [{ k: "self", to: /破壊/.test(x[1]) ? "grave" : "hand", bottom: false, auto: true }];
    else if ((x = b.match(/^バトルゾーンでタップされているクリーチャー1体につきカードを1枚引いてもよい。?$/))) steps = [{ k: "fxa", op: "drawTapped", may: true, text: "タップされているクリーチャー1体につき1枚引く（自分のぶん。対戦では相手のぶんも数える）" }];
    else {
      const c2 = { ...(ctx || {}), steps: [] };
      const r = reparse(b.replace(/^、/, ""), "", c2);
      if (r && r.every((y) => y.k !== "opp" && y.k !== "note")) steps = r;
    }
    if (steps) return [{ k: "fxa", op: "later", steps, text: `ターンの終わりに：${b.replace(/。$/, "")}` }];
  }
  // 「その攻撃の後でこのクリーチャーを破壊する」「その攻撃の終わりに、このクリーチャーをアンタップする」
  if ((m = s.match(/^(?:その|この)?攻撃の(?:後で?|終わりに)、?このクリーチャーを(破壊する|アンタップする|手札に戻す)。?$/)) || (m = s.match(/^攻撃の後、(?:自分の手札に戻す)()。?$/))) {
    const to = /破壊/.test(m[1]) ? "grave" : /アンタップ/.test(m[1]) ? "untap" : "hand";
    return [{ k: "afteratk", to, text: s.replace(/。$/, "") }];
  }
  return extra2(s, s0, ctx, head);
}

// ======================================================================
// 担当 a の追加（手で処理になっていた文の残り：プレイヤーを選ぶ効果・追加ターン・ターンの終わりの予約・攻撃しているクリーチャーなど）
// ======================================================================
// 「プレイヤーを1人選ぶ。そのプレイヤーは〜」：直前の plsel を「自分／相手」を選ぶ手順にまとめる（自分なら手順、相手なら相手に頼む）
function plModes(ctx, mine, text) {
  const st = (ctx && ctx.steps) || [];
  const ls = st[st.length - 1];
  if (!ls || ls.k !== "plsel" || !mine) return null;
  st.pop();
  const t = text.replace(/。$/, "");
  return [
    {
      k: "modes",
      n: 1,
      ...(ls.may ? { may: true } : {}),
      text: "プレイヤーを1人選ぶ",
      options: [
        { text: "自分", steps: mine },
        { text: "相手", steps: [mine.some((y, i) => y.k === "manual" || y.k === "opp" || (i === 0 && (y.ifPrev || y.elsePrev))) /* 314：2つ目からの「そうしたら」は相手の画面の手順の中でつながる */ ? { k: "opp", text: `相手のプレイヤーとして：${t.replace(/^そのプレイヤーは、?/, "")}` } : { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: mine, f: {}, tapf: null, cond: "", text: `相手のプレイヤーとして：${t.replace(/^そのプレイヤーは、?/, "")}` }] }, // 担当 常在2：相手が自分の画面で同じ手順を行う（h3）
      ],
    },
  ];
}
// 「そのプレイヤーは〜」の本文（自分が選ばれたときの手順）
function plBody(b) {
  let m;
  b = b.replace(/^そのプレイヤーは、?/, "").replace(/。$/, "");
  if ((m = b.match(/^カードを(\d+)枚引く$/))) return [{ k: "draw", n: +m[1], may: false, upTo: false }];
  if ((m = b.match(/^カードを(\d+)枚引き、自身の手札を(\d+)枚選んで捨てる$/))) return [{ k: "draw", n: +m[1], may: false, upTo: false }, { k: "pick", from: "hand", n: +m[2], upTo: false, may: false, to: "grave", f: {}, cond: "捨てる手札" }];
  if ((m = b.match(/^自身の山札の上から(\d+)枚を(タップして)?マナゾーンに置く$/))) return [{ k: "top", n: +m[1], up: false, tap: !!m[2], to: "mana", may: false }];
  if (/^自身の墓地を山札に加えてシャッフルする$/.test(b)) return [{ k: "plall", from: "grave", to: "deck", bottom: false, shuf: false, text: "墓地のカードをすべて山札に加える" }, { k: "shuffle" }];
  if (/^自身の手札と墓地にあるカードをすべて山札に加えてシャッフルし、カードを5枚引く$/.test(b))
    return [{ k: "plall", from: "hand", to: "deck", bottom: false, shuf: false, text: "手札をすべて山札に加える" }, { k: "plall", from: "grave", to: "deck", bottom: false, shuf: false, text: "墓地のカードをすべて山札に加える" }, { k: "shuffle" }, { k: "draw", n: 5, may: false, upTo: false }];
  if (/^自身の墓地にあるカードの枚数を数え、シャッフルして山札の下に置く$/.test(b)) return [{ k: "plall", from: "grave", to: "deck", bottom: true, shuf: true, text: "墓地のカードをすべてシャッフルして山札の下に置く" }];
  if ((m = b.match(/^自身の山札の上から、クリーチャーが(\d+)体出るまでカードを墓地に置く$/))) return [{ k: "until", n: +m[1], f: { type: "クリーチャー" }, cond: "クリーチャー" }, { k: "rest", to: "grave", bottom: false, shuffle: false }];
  return null;
}

function extra2(s, s0, ctx, head) {
  let m;
  // ---- プレイヤーを選ぶ効果 ----
  if (/^そのプレイヤーは/.test(s)) {
    const r = plModes(ctx, plBody(s), s);
    if (r) return r;
  }
  // ---- この呪文を手札から唱えた後、墓地からもう一度唱える ----
  if ((m = s.match(/^この呪文を(?:自分の)?手札から唱えた後、(?:もう一度、)?(?:この呪文を)?(?:自分の)?墓地からコストを支払わずに(?:もう一度)?唱え(る|てもよい)。?$/)))
    return [{ k: "fxa", op: "recast", may: m[1] !== "る", text: "この呪文を墓地からもう一度唱える" }];
  if (/^【RECAST:([^:】]*):(\d+)】。?$/.test(s)) {
    const [, w, n] = s.match(/^【RECAST:([^:】]*):(\d+)】/);
    const f = parseFilter(w);
    if (f.loose) return null;
    return [{ k: "pick", from: "hand", n: +n, upTo: false, may: true, to: "grave", f, cond: `捨てる${w}（そうしたら、この呪文を墓地からもう一度唱える）`, recastDrop: 1 }, { k: "fxa", op: "recast", may: false, ifPrev: true, recastDrop: 1, text: "この呪文を墓地からもう一度唱える" }];
  }
  // ---- このターン、このクリーチャーが攻撃していたら破壊する／シールドをブレイクしていたら手札に戻す ----
  if ((m = s.match(/^(?:(?:この|その)ターン(?:中)?、?)?このクリーチャーが(?:このターン(?:中)?、?)?(攻撃|シールドをブレイク)して(?:いたら|いた場合|いれば)、(?:このクリーチャーを)?(?:自分の)?(破壊する|手札に戻す)。?$/))) {
    const g = gid(s);
    return [{ k: "if", c: m[1] === "攻撃" ? { atkSelf: true, neg: false } : { brkSelf: true, neg: false }, text: `このターン、このクリーチャーが${m[1]}していれば`, g }, { k: "self", to: /破壊/.test(m[2]) ? "grave" : "hand", bottom: false, may: false, og: g }];
  }
  // ---- このターンに破壊された自分のクリーチャーをすべて、墓地から出す／手札に戻す ----
  if ((m = s.match(/^(?:この|その)ターン(?:中)?に?、?破壊された自分の([^、。]{1,20}?)をすべて、?(?:自分の)?墓地から(バトルゾーンに戻|手札に戻|(?:バトルゾーンに)?出)(す|してもよい)。?$/))) {
    const w = m[1];
    const f = /^(?:クリーチャー|エレメント)$/.test(w) ? {} : parseFilter(w);
    if (!f.loose) {
      const to = /手札/.test(m[2]) ? "hand" : "battle";
      return [
        { k: "fxa", op: "desT", f, text: `このターンに破壊された自分の${w}` },
        { k: "pick", from: "grave", n: 99, upTo: true, may: m[3] !== "す", to, f: {}, onlyMoved: true, cond: `このターンに破壊された自分の${w}（${to === "hand" ? "手札に戻す" : "墓地から出す"}）` },
      ];
    }
  }
  // ---- 「（表向きにした）そのクリーチャーよりパワーの小さいクリーチャーをすべて破壊する」 ----
  if (/^そのクリーチャーよりパワー(?:の|が)小さいクリーチャーをすべて破壊する。?$/.test(s)) {
    const ls = lastStep(ctx);
    if (ls && ls.k === "until" && !ls.to) return [{ k: "fxa", op: "pwlt", to: "grave", text: "表向きにしたクリーチャーよりパワーの小さいクリーチャーをすべて破壊する" }];
  }
  // ---- 「自分の手札を2枚、山札の上または下（もしくはその両方）に好きな順序で置く」 ----
  if ((m = s.match(/^自分の手札を(\d+)枚、山札の上または下(、もしくはその両方)?に好きな順序で置く。?$/))) {
    const n = +m[1];
    const opts = [
      { text: `${n}枚とも山札の上に置く`, steps: [{ k: "pick", from: "hand", n, upTo: false, may: false, to: "deck", bottom: false, f: {}, cond: "山札の上に置く手札" }] },
      { text: `${n}枚とも山札の下に置く`, steps: [{ k: "pick", from: "hand", n, upTo: false, may: false, to: "deck", bottom: true, f: {}, cond: "山札の下に置く手札" }] },
    ];
    if (m[2] && n === 2)
      opts.push({ text: "1枚を山札の上、1枚を山札の下に置く", steps: [{ k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "deck", bottom: false, f: {}, cond: "山札の上に置く手札" }, { k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "deck", bottom: true, f: {}, cond: "山札の下に置く手札" }] });
    return [{ k: "modes", n: 1, text: `手札を${n}枚、山札の上または下に置く`, options: opts }];
  }
  // ---- いずれかのプレイヤーの山札の上を見る（印の文） ----
  if ((m = s.match(/^【ANYTOP:(\d+):([a-z]+)】。?$/))) {
    const n = +m[1];
    const mine = [{ k: "look", n }];
    if (m[2] === "grave") mine.push({ k: "pick", from: "look", n, upTo: true, may: true, to: "grave", f: {}, cond: "墓地に置くカード" }, { k: "rest", to: "deck", bottom: false, shuffle: false, ordered: n > 1 });
    else mine.push({ k: "rest", to: "deck", bottom: false, shuffle: false, ordered: true });
    const ot = m[2] === "grave" ? `相手の山札の上から${n}枚を見る。それを墓地に置いてもよい（残りは元の順に戻す）` : `相手の山札の上から${n}枚を見て、好きな順序で元に戻す`;
    const oSteps = m[2] === "grave" ? [{ k: "oact", who: "me", zone: "deck", look: true, peekN: n, n, upTo: true, may: true, to: "grave", f: {}, tapf: null, cond: "相手の山札の上のカード", text: ot }] : [{ k: "opp", text: ot }]; // 常在2：墓地に置くほうは相手の山札の上を見て選ぶ（peek）
    return [{ k: "modes", n: 1, text: "どちらのプレイヤーの山札を見るか選ぶ", options: [{ text: "自分の山札", steps: mine }, { text: "相手の山札", steps: oSteps }] }];
  }
  // ---- 呪文自身をいますぐマナゾーン／シールドへ（その後の手順でそのカードも選べる：ライト・ブーメラン、スローリー・チェーン） ----
  if (/^この呪文を、?(?:自分の墓地ではなく)?(?:自分の)?マナゾーンに置く。?$/.test(s)) return [{ k: "self", to: "mana", bottom: false, tap: false, may: false, auto: true }];
  if (/^この呪文をシールド化する。?$/.test(s)) return [{ k: "self", to: "shield", bottom: false, tap: false, may: false, auto: true }];
  // ---- 唱える場所・コストの書き方（唱えた時の効果ではない行）：使う画面で扱うので、効果では何もしない ----
  if (/^この呪文を、?(?:自分の)?(?:マナゾーン|墓地)から唱えてもよい。?$/.test(s)) return [{ k: "note", text: "（この呪文はマナゾーン・墓地からも唱えられる：使う画面で選ぶ）" }];
  if ((m = s.match(/^この呪文を、?\[([^\]]+)\](?:を)?支払(?:って|い)、?(自分のシールドを1つ墓地に置いて)?唱えてもよい。?$/))) return [{ k: "note", text: `（この呪文は[${m[1]}]${m[2] ? "を支払い、自分のシールドを1つ墓地に置いて" : "を支払って"}唱えてもよい：コストは手で調整）` }];
  // ペダンティック：「この呪文を[光(4)]支払って唱えてもよい。そうしたら、〜」→ そのコストで唱えたかを選ぶ（「選ばない」なら続きの「そうしたら」を飛ばす）
  if ((m = s.match(/^【ALTPAY:([^】]*)】。?$/))) return [{ k: "modes", n: 1, apl: true, text: `この呪文を[${m[1]}]支払って唱えましたか？（唱えていなければ「選ばない」）`, options: [{ text: `[${m[1]}]支払って唱えた`, steps: [] }] }];
  // ---- 盤面の記録で数える：このターンに捨てた手札・攻撃したクリーチャー・このクリーチャーのコスト ----
  if ((m = s.match(/^このターン中に捨てた自分の手札と同じ枚数のカードを引(く|いてもよい)。?$/))) return [{ k: "draw", n: 1, per: "discT", may: m[1] !== "く", upTo: false }];
  if (/^このターンの終わりに、このターン中に攻撃したクリーチャー1体につき1枚、カードを引く。?$/.test(s)) return [{ k: "fxa", op: "later", steps: [{ k: "draw", n: 1, per: "atkT", may: false, upTo: false }], text: "ターンの終わりに：このターン中に攻撃したクリーチャー1体につき1枚引く" }];
  if ((m = s.match(/^このクリーチャーのコストと同じ枚数、自分の山札の上から墓地に置(く|いてもよい)。?$/))) return [{ k: "top", n: 1, per: "srcCost", up: true, tap: false, to: "grave", may: m[1] !== "く" }];
  // 「（相手の）そのターン、クリーチャーが1体も攻撃していなければ、カードを1枚引く」：盤面から確かめられないので答えてもらう
  if ((m = s.match(/^(?:この|その)ターン(?:中)?、?(?:に)?クリーチャーが(?:1体も)?攻撃していなければ、(?:自分は)?カードを(\d+)枚引(く|いてもよい)。?$/))) {
    const g = gid(s);
    return [{ k: "ask", neg: false, text: "このターン、クリーチャーが1体も攻撃していない", g }, { k: "draw", n: +m[1], may: m[2] !== "く", upTo: false, ig: g }];
  }
  // ---- ターンの終わりに、そのクリーチャー（出した・選んだクリーチャー）を山札の上に／マナゾーンに置く ----
  if ((m = s.match(/^このターンの終わりに、(?:そのクリーチャー|こうしてバトルゾーンに出した自分のクリーチャー)を(山札の上|山札の(?:一番)?下|マナゾーン)に置く。?$/)) && !lastIsOpp(ctx)) {
    const to = /マナ/.test(m[1]) ? "mana" : "deck";
    return [{ k: "fxa", op: "later", steps: [{ k: "fxa", op: "moved", to, ...(to === "deck" ? { bottom: /下/.test(m[1]) } : {}), text: `選んだ（出した）クリーチャーを${m[1]}に置く` }], text: `ターンの終わりに：そのクリーチャーを${m[1]}に置く` }];
  }
  // ---- このクリーチャー（墓地にある）を手札に加える ----
  //   （墓地にあるときだけ：ターンのはじめ・終わりの能力はバトルゾーンにあるときに誘発するので、そのときは何もしない）
  if ((m = s.match(/^このクリーチャーを(?:自分の)?墓地から手札に(?:加え|戻)(る|てもよい|す|してもよい)。?$/))) {
    const g = gid(s) + 1;
    return [{ k: "if", c: { selfIn: "grave", neg: false }, text: "このクリーチャーが墓地にある", g }, { k: "self", to: "hand", bottom: false, may: /もよい/.test(m[1]), og: g }];
  }
  // ---- 見たカード（1枚）を「手札に加えるか、タップしてマナゾーンに置く」／「マナゾーンに置くか、シールドにする」 ----
  if ((m = s.match(/^そのカードを(?:自分の)?(手札に加える|(?:タップして)?(?:自分の)?マナゾーンに置く)か、(?:または)?(タップしてマナゾーンに置く|手札に加える|新しいシールドとして自分のシールドゾーンに裏向きにして置く)。?$/))) {
    const ls = lastStep(ctx);
    const opt = (w) => /手札/.test(w) ? { text: "手札に加える", steps: [{ k: "rest", to: "hand", bottom: false, shuffle: false }] } : /シールド/.test(w) ? { text: "新しいシールドにする（裏向き）", steps: [{ k: "rest", to: "shield", bottom: false, shuffle: false }] } : { text: /タップ/.test(w) ? "タップしてマナゾーンに置く" : "マナゾーンに置く", steps: [{ k: "rest", to: "mana", tap: /タップ/.test(w), bottom: false, shuffle: false }] };
    if (ls && ls.k === "look" && (ls.n || 1) === 1) return [{ k: "modes", n: 1, text: "見たカードをどうするか選ぶ", options: [opt(m[1]), opt(m[2])] }];
  }
  // ---- 「このクリーチャーに「パワーアタッカー+N」と「W・ブレイカー」を与える」（攻撃する時：そのターンのあいだ） ----
  if ((m = s.match(/^このクリーチャーに((?:「[^」]+」と?)+)を与える。?$/))) {
    const gb = grantBody(`${m[1]}を与える`);
    if (gb && (gb.kws.length || gb.power || gb.bplus)) return [mkGrant("self", "perm", gb, "このクリーチャー")]; // 39790：期限が書いていないので、バトルゾーンを離れるまで続く（2回使えば2つ）
  }
  // ---- 選んだ自分のクリーチャーに含まれるカード1枚につき ----
  if ((m = s.match(/^そのクリーチャーに含まれるカード1枚につき、(.+)$/))) {
    const ls = lastStep(ctx);
    if (ls && ls.k === "pick" && ls.to === "sel" && ls.from === "battle") {
      const b = m[1];
      let x;
      if ((x = b.match(/^カードを1枚引(く|いてもよい)。?$/))) return [{ k: "draw", n: 1, per: "movedCards", may: x[1] !== "く", upTo: false }];
      if ((x = b.match(/^自分の山札の上から1枚(?:目)?(?:を)?、?(タップして)?マナゾーンに置く。?$/))) return [{ k: "top", n: 1, per: "movedCards", up: false, tap: !!x[1], to: "mana", may: false }];
      if (/^自分の山札の上から1枚(?:目)?を裏向きのまま、新しいシールドとしてシールドゾーンに加える。?$/.test(b)) return [{ k: "top", n: 1, per: "movedCards", up: false, tap: false, to: "shield", may: false }];
    }
  }
  // ---- 見たシールドを手札に加えてもよい（ハッピーとラッキーの一撃） ----
  if (/^そのカードを自分の手札に加えてもよい。?$/.test(s)) {
    const ls = lastStep(ctx);
    if (ls && ls.k === "pick" && ls.from === "shield" && ls.to === "view") return [{ k: "pick", from: "shield", n: 1, upTo: false, may: true, to: "hand", f: {}, onlyMoved: true, cond: "見たシールド" }];
  }
  // ---- 「このクリーチャーは可能であればブロックする」：ブロックの画面で選ぶ（覚えておく） ----
  if (/^このクリーチャーは可能(?:であれ|な)らブロックする。?$|^このクリーチャーは可能であればブロックする。?$/.test(s)) return [{ k: "note", text: "このクリーチャーはブロックできるなら、ブロックする（ブロックの画面で選んでください）" }];
  // ---- 相手のクリーチャーが攻撃する時の「そのクリーチャー」（攻撃している相手のクリーチャー）：相手に頼む ----
  if (!((ctx && ctx.steps) || []).length) {
    if ((m = s.match(/^そのクリーチャーのパワーが(\d+)以下であれば破壊する。?$/))) return [{ k: "oact", who: "opp", zone: "battle", n: 1, upTo: false, may: false, tapf: null, to: "grave", f: { pmax: +m[1] }, atkNow: true, thatA: 1, cond: `攻撃している相手のクリーチャー（パワー${m[1]}以下）`, text: `攻撃している相手のクリーチャーのパワーが${m[1]}以下なら、破壊する` }]; // 担当 silent：相手に頼まず、攻撃しているクリーチャーを選んで破壊（atkNow）
    if (/^そのクリーチャーは可能であればこのクリーチャーを攻撃する。?$/.test(s)) return [{ k: "note", text: "（攻撃先はこのクリーチャー：攻撃先を決める時に自動で）" }]; // 常在2：攻撃先の誘導は lureOf（相手の画面で攻撃先を決める時に見る）が処理する（仁義類鬼流目 ブラキオヤイバ）
  }
  // ---- プレイヤーを選ぶ効果の残り（印の文・数えるもの） ----
  if (/^そのプレイヤーは自分自身の手札を数え、山札に加えてシャッフルし、その後、同じ枚数のカードを引く。?$/.test(s)) {
    const r = plModes(ctx, [{ k: "fxa", op: "reshuf", from: "hand", text: "手札をすべて山札に加えてシャッフルし、同じ枚数を引く" }], s);
    if (r) return r;
  }
  if (/^そのプレイヤーは自分自身のシールドの枚数を数え、それを山札に入れてシャッフルし、その後、山札の上から同じ枚数のカードを裏向きのまま自分自身のシールドゾーンに置く。?$/.test(s)) {
    const r = plModes(ctx, [{ k: "fxa", op: "reshuf", from: "shield", text: "シールドをすべて山札に加えてシャッフルし、同じ枚数をシールドにする" }], s);
    if (r) return r;
  }
  if (/^そのプレイヤーは、バトルゾーンまたはマナゾーンから自分自身のカードを1枚選び、持ち主の山札の一番上に置く。?$/.test(s)) {
    const r = plModes(ctx, [{ k: "pick", from: "battle", from2: "mana", n: 1, upTo: false, may: false, to: "deck", bottom: false, f: {}, cond: "バトルゾーンまたはマナゾーンの自分のカード" }], s);
    if (r) return r;
  }
  if ((m = s.match(/^【BABEL:([^】]*)】。?$/))) {
    const f = { type: "クリーチャー", noEvo: true, notName: m[1] };
    const r = plModes(ctx, [{ k: "pick", from: "battle", n: 1, upTo: false, may: true, to: "grave", f: { type: "クリーチャー" }, cond: "破壊する自分のクリーチャー" }, { k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "battle", f, cond: `《${m[1]}》以外の進化ではないクリーチャー`, ifPrev: true }], "そのプレイヤーのクリーチャーを1体破壊してもよい。そうしたら、そのプレイヤーの墓地から進化ではないクリーチャーを1体選び、バトルゾーンに出す");
    if (r) return r;
  }
  // ---- 選んだクリーチャーの持ち主が、山札の上から進化ではないクリーチャーが出るまで表向きにして出す（斬隠オロチ・転生プログラム） ----
  if ((m = s.match(/^【REVEAL:(deck|grave)】。?$/))) {
    const ls = lastStep(ctx);
    if (ls && ls.k === "pick" && ls.either) {
      const mine = [{ k: "until", to: "battle", f: { type: "クリーチャー", noEvo: true }, cond: "進化ではないクリーチャー" }, m[1] === "deck" ? { k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true } : { k: "rest", to: "grave", bottom: false, shuffle: false }];
      const ot = `山札の上から進化ではないクリーチャーが出るまで表向きにし、そのクリーチャーをバトルゾーンに出す。残りは${m[1] === "deck" ? "好きな順序で山札の下" : "墓地"}に置く`;
      return [{ k: "modes", n: 1, whoSel: 1, ifPrev: true /* 12-29：選ぶクリーチャーがいなければ「その持ち主」もいない */, text: "選んだのはどちらのクリーチャー？（その持ち主が山札から出す）", options: [{ text: "自分のクリーチャー", steps: mine }, { text: "相手のクリーチャー", steps: [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: mine, f: {}, tapf: null, cond: "", text: `相手のプレイヤーとして：${ot}` }] /* 314：相手の画面で手順として動かす */ }] }];
    }
  }
  // ---- 母なる大地：選んだクリーチャーを持ち主のマナに置いたら、そのマナから出す ----
  if (/^【MOTHER】。?$/.test(s)) {
    const ls = lastStep(ctx);
    if (ls && ls.k === "pick" && ls.either && ls.to === "mana") {
      const mine = [{ k: "pick", from: "mana", n: 1, upTo: false, may: false, to: "battle", f: { type: "クリーチャー", noEvo: true, dynMax: "mana" }, cond: "マナゾーンの枚数以下のコストの、進化ではないクリーチャー" }];
      return [{ k: "modes", n: 1, whoSel: 1, ifPrev: true /* 12-29：選ぶクリーチャーがいなければ「その持ち主」もいない */, text: "マナゾーンに置いたのはどちらのクリーチャー？（その持ち主がマナゾーンから出す）", options: [{ text: "自分のクリーチャー", steps: mine }, { text: "相手のクリーチャー", steps: [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: mine, f: {}, tapf: null, cond: "", text: "相手のプレイヤーとして：マナゾーンにあるカードの枚数以下のコストの、進化ではないクリーチャーを1体、マナゾーンから選んでバトルゾーンに出す" }] }] }];
    }
  }
  // ---- 追加ターン ----
  if (/^このターンの後(?:で|に)?、?(?:自分の)?ターンをもう一度行う。?$|^このターンの後(?:で|に)?、?もう一度自分のターンを行う。?$/.test(s)) return [{ k: "xturn", text: "このターンの後に自分のターンを追加する" }];
  // 続き14：「攻撃している（相手の）クリーチャーを破壊する」（禁断X ナーグル・血塗られた奈落 スクリーム：攻撃がブロックされなかった時）
  if (/^(?:その後、)?攻撃している(?:相手の|相手)?クリーチャーを破壊する。?$/.test(s)) return [{ k: "oact", who: "opp", zone: "battle", n: 1, upTo: false, may: false, f: {}, tapf: null, to: "grave", atkNow: true, cond: "攻撃している相手のクリーチャー", text: "攻撃している相手のクリーチャーを破壊する" }];
  // ---- 相手のクリーチャーが攻撃する時、そのクリーチャーとこのクリーチャーを破壊する（文の最初：そのクリーチャー＝攻撃しているクリーチャー） ----
  if (/^そのクリーチャーとこのクリーチャーを破壊する。?$/.test(s) && !((ctx && ctx.steps) || []).length)
    return [{ k: "oact", who: "opp", zone: "battle", n: 1, upTo: false, may: false, f: {}, tapf: null, to: "grave", atkNow: true, thatA: 1, cond: "攻撃している相手のクリーチャー", text: "攻撃している相手のクリーチャーを破壊する" }, { k: "self", to: "grave", bottom: false, may: false }]; // 担当 silent：atkNow
  // ---- 「バトルゾーンにある他のクリーチャーを1体選ぶ。そのクリーチャーとこのクリーチャーを持ち主の手札に戻す」 ----
  if ((m = s.match(/^そのクリーチャーとこのクリーチャーを(?:持ち主の)?(手札に戻す|破壊する)。?$/))) {
    const ls = lastStep(ctx);
    if (ls && ls.k === "note" && ls.memo && /^対象を選ぶ（覚えておく）：(?:バトルゾーンにある)?他のクリーチャーを1体選ぶ。?$/.test(ls.text || "")) {
      ctx.steps.pop();
      const to = /手札/.test(m[1]) ? "hand" : "grave";
      return [{ k: "pick", from: "battle", n: 1, upTo: false, may: false /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, either: true, other: true, to, f: { type: "クリーチャー", other: true }, cond: "他のクリーチャー" }, { k: "self", to, bottom: false, may: false }];
    }
  }
  // ---- ターンの終わり（「そのターンの終了時、」など言い方の違い） ----
  if ((m = s.match(/^(?:その|この)ターン(?:の)?(?:終了時、?|終わりに、?)(.+)$/))) {
    const b = m[1];
    let x;
    if ((x = b.match(/^このクリーチャーを(?:自分の)?山札の(?:一番)?(上|下)に置く。?$/))) return [{ k: "fxa", op: "later", steps: [{ k: "fxa", op: "selfz", from: "battle", to: "deck", bottom: x[1] === "下", text: `このクリーチャーを山札の${x[1]}に置く` }], text: `ターンの終わりに：このクリーチャーを山札の${x[1]}に置く` }];
    if ((x = b.match(/^このクリーチャーを(?:自分の)?墓地からバトルゾーンに出す。?$|^(?:自分の)?墓地からバトルゾーンに出す。?$/))) {
      // 「自分のターン中にこのクリーチャーが破壊された時、そのターンの終わりに〜」（書かれているカードはすべて自分のターン中だけ）
      const g = gid(s);
      return [{ k: "if", c: { oppTurn: true, neg: true, turnOnly: true }, text: "自分のターン中", g }, { k: "fxa", op: "later", steps: [{ k: "fxa", op: "selfz", from: "grave", to: "battle", etb: true, text: "このクリーチャーを墓地からバトルゾーンに出す" }], text: "ターンの終わりに：このクリーチャーを墓地からバトルゾーンに出す", og: g }];
    }
    if ((x = b.match(/^このカードをバトルゾーンから自分のマナゾーンに置く。?$/))) return [{ k: "fxa", op: "later", steps: [{ k: "fxa", op: "selfz", from: "battle", to: "mana", text: "このカードをマナゾーンに置く" }], text: "ターンの終わりに：このカードをバトルゾーンからマナゾーンに置く" }];
    if (!/^(?:この|その)ターンの終わりに、/.test(s)) {
      const r = reparse(head + "このターンの終わりに、" + b, s0, ctx);
      if (r) return r;
    }
  }
  return null;
}

// 担当 a の追加の下ごしらえ（本文全体）
function prejoin_a2(t) {
  // 「この呪文を自分の手札から唱えた時、闇のカードを2枚、自分の手札から捨ててもよい。そうしたら、この呪文を自分の墓地からコストを支払わずに唱える。」（連殺の卍月ハンド）
  // 「いずれかのプレイヤーの山札の上から3枚を見る。その後、それを好きな順序で元に戻す。」（ガード・ビジョン）／「〜1枚目を見る。そのカードを持ち主の墓地に置いてもよい。」（ホーンテッド・チョイス）
  t = t
    .replace(/いずれかのプレイヤーの山札の上から(\d+)枚を見る。その後、それを好きな順序で元に戻す。/g, "【ANYTOP:$1:back】。")
    .replace(/いずれかのプレイヤーの山札の上から1枚目を見る。そのカードを持ち主の墓地に置いてもよい。/g, "【ANYTOP:1:grave】。");
  // プレイヤーを選ぶ・選んだクリーチャーの持ち主が出す（2文以上にまたがるもの）を、1つの印の文に
  t = t
    .replace(/そのプレイヤーのクリーチャーを1体破壊してもよい。そうしたら、そのプレイヤーの墓地から、《([^》]+)》以外の進化ではないクリーチャーを1体選び、バトルゾーンに出す。/g, "【BABEL:$1】。")
    .replace(/(持ち主の山札の下に置く。)そのプレイヤーは、自身の山札の上から進化ではないクリーチャーが出るまでカードを表向きにし、出たクリーチャーを出して、残りのカードを好きな順序で山札の下に戻す。/g, "$1【REVEAL:deck】。")
    .replace(/(破壊する。)そうした場合、そのクリーチャーの持ち主は、自身の山札の上から進化ではないクリーチャーが出るまでカードをすべてのプレイヤーに見せる。そのプレイヤーは、出たクリーチャーをバトルゾーンに出し、表向きにしたそれ以外のカードを持ち主の墓地に置く。/g, "$1そうした場合、【REVEAL:grave】。")
    .replace(/(持ち主のマナゾーンに置いてもよい。)そうした場合、そのマナゾーンにあるカードの枚数とコストが同じかそれ以下の、進化クリーチャーではないクリーチャーを1体、そのマナゾーンから選ぶ。そのプレイヤーはそのクリーチャーをバトルゾーンに出す。/g, "$1そうした場合、【MOTHER】。");
  // 担当 magnum：「自分の墓地にカードが6枚以上あれば、この呪文を[水/闇/火(4)]支払って唱えてもよい。」（炎氷渦と鎮魂禍の決断）は唱える時のコストの書き方：
  // 使う画面（src/fx/s6.js の s6AltPay）で扱うので、効果の文から消す（前は「あれば」が残って、続く効果の条件になっていた）
  t = t.replace(/(^|\n)[^。\n「」]{1,40}?(?:あれば|なら)、この呪文を、?\[[^\]]+\](?:を)?支払(?:って|い)、?唱えてもよい。(?=\n|$)/g, "$1");
  t = t.replace(/(^|。|\n)この呪文を\[([^\]]+)\]支払って唱えてもよい。そうしたら、([^。]+。)/g, (m0, h, c, b) => `${h}【ALTPAY:${c}】。そうしたら、${b}`);
  t = t.replace(/この呪文を(?:自分の)?手札から唱えた時、([^。、]{1,20}?)を(\d+)枚、?自分の手札から捨ててもよい。そうしたら、この呪文を(?:自分の)?墓地からコストを支払わずに唱える。/g, (m0, w, n) => `【RECAST:${w}:${n}】。`);
  return t;
}
