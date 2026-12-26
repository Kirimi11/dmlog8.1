// 追加の文の読み取り（担当 b：山札・手札・超次元ゾーン・シールドなど、カードを動かす文）
// parseSentence が「手で処理」にした文を、ここで手順にできれば返す（できなければ null）
// 方針：① 言い回しを本体（effects.js）が読める形に直して読み直す　② 本体にない形は、ここで手順を作る
import { parseSentence2, parseFilter } from "../effects.js";

const ZONE = { 墓地: "grave", マナゾーン: "mana", 手札: "hand", 山札: "deck", バトルゾーン: "battle", シールドゾーン: "shield", シールド: "shield", 超次元ゾーン: "hyper" };
const NUM = { 一: 1, 二: 2, 三: 3 };
const num = (w) => (w == null ? 1 : /^(?:好きな数|好きな枚数|すべて)$/.test(w) ? 99 : NUM[w] || +w || 1);
const may = (s) => /てもよい|でもよい|てよい/.test(s);
const MOVED = { moved: true, w: "" };

// 条件の言葉を parseFilter が読める形に直す（「水、闇、または火の、コスト7以下の」「《X》ではない」「無色」など）
export function flt(w0) {
  let w = String(w0 || "")
    .replace(/^(?:自分の|その中から|その中の)/, "")
    .replace(/、または|、あるいは|あるいは/g, "または")
    .replace(/(光|水|闇|火|自然)、(?=光|水|闇|火|自然)/g, "$1・")
    .replace(/の、/g, "の")
    .replace(/^(光|水|闇|火|自然)の(.+?)または\1の/, "$1の$2または")
    .replace(/^、/, "")
    .replace(/名前が異なる、?/, "")
    .replace(/^進化クリーチャー以外のクリーチャー$/, "進化ではないクリーチャー")
    .replace(/コストが(\d+)(以下|以上)の/, "コスト$1$2の")
    .replace(/(?:^|、)?(?<!名前が)《([^》]+)》ではない、?/, (m0, n) => `名前が《${n}》ではない`)
    .trim();
  let colorless = false;
  // 「アウトレイジと無色呪文」「アウトレイジまたは無色呪文」：部分ごとに読んで「どれか」にする
  if (/無色/.test(w) && /(?:と|または)/.test(w)) {
    const parts = w.split(/と|または/).filter(Boolean);
    if (parts.length >= 2 && parts.every((x) => x.length >= 2)) {
      const fs = parts.map((x) => flt(x));
      if (fs.some((x) => x.loose)) return { loose: true };
      return { any: fs };
    }
  }
  if (/無色/.test(w)) {
    colorless = true;
    w = w.replace(/無色(?:の)?/, "");
  }
  const f = parseFilter(w || "カード");
  if (colorless && (f.any || f.type === undefined && /と|または/.test(w))) return { loose: true };
  if (colorless) f.civ = ["無色"];
  return f;
}
const cardOf = (s) => s.replace(/(?:・カード|カード)$/, "");

let depth = 0;
export function extra_b(s0, ctx) {
  if (depth > 3) return null;
  depth++;
  try {
    return run(String(s0 || "").replace(/[︎️]/g, "").trim(), ctx || {});
  } catch (e) {
    if (globalThis.BDBG) console.error(e);
    return null;
  } finally {
    depth--;
  }
}

// 本体で読み直す（手で処理が残ったら使わない）
function re(t, ctx) {
  const c2 = { ...ctx };
  const r = parseSentence2(t, c2);
  if (!r || !r.length || r.some((x) => x.k === "manual")) {
    // 「自分の山札を見る」など、手順が0個でも見る先だけ決まる文
    if (r && !r.length && c2.src && c2.src !== ctx.src) {
      Object.assign(ctx, c2);
      return [{ k: "note", text: t.replace(/。$/, "") }];
    }
    return null;
  }
  Object.assign(ctx, c2);
  return r;
}

// 言い回しを本体の読める形にそろえる
function norm(s) {
  let t = s;
  for (let k = 0; k < 3; k++) {
    const t0 = t;
    t = t
      .replace(/^(?:KM|MM)\s*[−\-―]\s*/, "")
      .replace(/^(?:その後、)?自分が(カードを)/, "$1")
      .replace(/^(自分の山札の上から\d+枚(?:目)?を)自分の(墓地|マナゾーン|手札)に/, "$1$2に")
      .replace(/^次の自分のターン開始時、/, "次の自分のターンのはじめに、")
      .replace(/^(?:その後、)?自分の山札を上から(\d+)枚、?(表向きにする|見る)/, "自分の山札の上から$1枚を$2")
      .replace(/^(そのうちの1枚を.+?)、もう1枚を/, "$1、残りを")
      .replace(/^(?:■\s*)?(?:その後|そうした場合|そうしたら|そうしたなら|さらに|次に)、?/, "")
      .replace(/^(?:その後、)?自分は、?/, "")
      .replace(/^自身の/, "自分の")
      .replace(/、?(?:相手に|すべてのプレイヤーに)見せ(?:てから|、)/g, "、")
      .replace(/^、/, "")
      .replace(/(?:好きな|ランダムな)(?:順序|順番)で、?/g, "")
      .replace(/(\d+)枚(?:を)?、(?=山札の)/g, "$1枚を")
      .replace(/山札の(一番)?(上|下)に戻(す|し)/g, (m0, a, b, c) => `山札の${a || ""}${b}に置${c === "す" ? "く" : "き"}`)
      .replace(/墓地に戻(す|し)/g, (m0, c) => `墓地に置${c === "す" ? "く" : "き"}`)
      .replace(/においてもよい/g, "に置いてもよい")
      .replace(/加えてよい/g, "加えてもよい")
      .replace(/支払わず(?=唱え|実行|使|召喚)/g, "支払わずに")
      .replace(/自分の山札(?:を|のカードを、?)上から/g, "自分の山札の上から")
      .replace(/^山札の上から/, "自分の山札の上から")
      .replace(/自分の山札から(\d+)枚目/g, "自分の山札の上から$1枚目")
      .replace(/自分の山札の一番上のカード/g, "自分の山札の上から1枚目")
      .replace(/自分の山札の上から(\d+)枚(見|公開)/g, "自分の山札の上から$1枚を$2")
      .replace(/山札の上から(\d+)枚(?:目)?を(?:すべてのプレイヤーに見せ|公開|相手に見せ)(る|て|し)/g, (m0, n, e) => `山札の上から${n}枚を${e === "る" ? "表向きにする" : "表向きにし"}`)
      .replace(/山札の上から(\d+)枚(?:目)?を公開(する|して|し、)/g, (m0, n, e) => `山札の上から${n}枚を${e === "する" ? "表向きにする" : "表向きにし、"}`)
      .replace(/^自分の山札から(\d+)枚(?:目)?を(見る|表向きにする)/, "自分の山札の上から$1枚を$2")
      .replace(/^(自分の山札の上から)1枚目を(見る|表向きにする|表向きにしてもよい|見てもよい|見せる)。?$/, (m0, a, v) => `${a}1枚を${v === "見せる" ? "表向きにする" : v}。`)
      .replace(/^(自分の山札の上から\d+)枚(?:目)?を見せる。?$/, "$1枚を表向きにする。")
      .replace(/マナゾーンに加え(る|てもよい)/g, "マナゾーンに置$1")
      .replace(/マナゾーンに置る/g, "マナゾーンに置く")
      .replace(/マナゾーンに置てもよい/g, "マナゾーンに置いてもよい")
      .replace(/、?(?:それぞれ(?:別の)?)?(?:裏向きのまま|裏向きにして|裏向きで)?、?(?:それぞれ)?(?:別の)?(?:新しい)?(?:シールドとして)?、?(?:自分の)?シールド(?:ゾーン)?に(?:裏向きにして|裏向きのまま)?(?:加え|置)(る|く|てもよい|いてもよい)/g, (m0, e) => `シールドゾーンに置${/よい/.test(e) ? "いてもよい" : "く"}`)
      .replace(/を表向きにシールド化/g, "を表向きでシールド化")
      .replace(/自分のシールド(?:・)?カード/g, "自分のシールド")
      .replace(/シールドを(\d+)枚/g, "シールドを$1つ")
      .replace(/その中(?:の|にある)(すべての)?/g, (m0, a) => (a ? "その中から【ALL】" : "その中から"))
      .replace(/を(\d+)枚表向きにし、/g, "を$1枚、")
      .replace(/^自分の手札(\d+)枚を/, "自分の手札を$1枚")
      .replace(/^手札を/, "自分の手札を")
      .replace(/ないで選ばせ/g, "ないで選ばせ")
      .replace(/ひとつ/g, "1つ")
      .trim();
    // 「その中からすべてのXを手札に加え」→「その中からXをすべて手札に加え」
    t = t.replace(/その中から【ALL】(.+?)を/, "その中から$1をすべて").replace(/【ALL】/g, "");
    if (t === t0) break;
  }
  return t;
}

function run(s, ctx) {
  let r = special(s, ctx);
  if (r) return r;
  const t = norm(s);
  if (t !== s) {
    r = special(t, ctx) || re(t, ctx);
    if (r) return r;
  }
  return null;
}

// ---- このクリーチャー自身を動かす ----
function selfMove(s) {
  const m = s.match(/^この(?:クリーチャー|カード|オーラ|タマシード|クロスギア)を(?:自分の|持ち主の)?(?:(墓地|マナゾーン|手札|シールドゾーン|超次元ゾーン)から)?、?(?:自分の|持ち主の)?(タップして)?(?:(マナゾーン|手札|墓地|超次元ゾーン|山札の(?:一番)?上|山札の(?:一番)?下)に(タップして)?(?:置|戻|加え)|(?:バトルゾーンに)?(タップして)?出)(?:く|す|る|いてもよい|してもよい|えてもよい)。?$/);
  if (!m) return null;
  const d = m[3];
  const to = !d ? "battle" : /山札/.test(d) ? "deck" : ZONE[d];
  return [{ k: "self", to, bottom: /下/.test(d || ""), tap: !!(m[2] || m[4] || m[5]), may: may(s) }];
}

// ---- 超次元ゾーンから出す／唱える ----
function hyper(s) {
  let m;
  // 「水のコスト7以下のサイキック・クリーチャーを1体、または、コストの合計が5以下になるようにサイキック・クリーチャーを好きな数、自分の超次元ゾーンから出す」
  if ((m = s.match(/^(.+?)を(\d+)(?:体|枚|つ)、または、?コストの合計が(\d+)以下になるように(.+?)を好きな数、?自分の超次元ゾーンから(?:バトルゾーンに)?出(す|してもよい)。?$/))) {
    const mv = m[5] !== "す";
    return [
      {
        k: "modes",
        n: 1,
        rep: false,
        text: "どちらかを選ぶ",
        options: [
          { text: `${m[1]}を${m[2]}体出す`, steps: [{ k: "pick", from: "hyper", n: +m[2], upTo: false, may: mv, to: "battle", f: flt(m[1]), cond: m[1] }] },
          { text: `コストの合計が${m[3]}以下になるように${m[4]}を好きな数出す`, steps: [{ k: "pick", from: "hyper", n: 99, upTo: true, may: true, to: "battle", f: flt(m[4]), sumMax: +m[3], cond: `${m[4]}（コストの合計${m[3]}以下）` }] },
        ],
      },
    ];
  }
  // 「〜を、コストの合計がN以下になるように好きな数、自分の超次元ゾーンから出す」「自分の超次元ゾーンから〜を、コストの合計が6以下になるように2体まで選び、出す」
  if ((m = s.match(/^(?:コストの合計が(\d+)以下になるように、?)?(.+?)を、?(?:コストの合計が(\d+)以下になるように、?)?(\d+|好きな数)(?:体|枚|つ)?(まで)?、?(?:自分の)?超次元ゾーンから(?:コストを支払わずに)?(?:バトルゾーンに)?(?:選び、)?出(?:し、(?:このクリーチャー|その(?:選んだ)?クリーチャー)に装備(?:またはクロス)?(?:する|してもよい)|す|してもよい)。?$/)) ||
    (m = s.match(/^(?:コストの合計が(\d+)以下になるように、?)?自分の超次元ゾーンから、?(.+?)を、?(?:コストの合計が(\d+)以下になるように、?)?(\d+|好きな数)(?:体|枚|つ)(まで)?(?:選び、)?出(?:す|してもよい)。?$/))) {
    const sum = +(m[1] || m[3] || 0);
    let w = m[2];
    if (/枚数以下|と同じ|より/.test(w.replace(/自分のマナゾーンにあるカードと同じ文明を持つ、?/, "")) && !/自分の手札の枚数以下|マナゾーンにあるカードの枚数以下/.test(w)) return null;
    const civMana = /自分のマナゾーンにあるカード(?:と|を)同じ文明を持つ、?/.test(w);
    w = w.replace(/自分のマナゾーンにあるカード(?:と|を)同じ文明を持つ、?/, "");
    const f = flt(w);
    if (f.loose) return null;
    if (civMana) f.civMana = true;
    const n = num(m[4]);
    return [{ k: "pick", from: "hyper", n, upTo: !!m[5] || n >= 99 || !!sum, may: may(s) || !!m[5] || n >= 99, to: "battle", f, cond: w + (sum ? `（コストの合計${sum}以下）` : ""), ...(sum ? { sumMax: sum } : {}) }];
  }
  return null;
}

// ---- コストを支払わずに使う（手札・墓地・マナ・超次元ゾーンから） ----
function castFrom(s) {
  let m;
  const VERB = "(?:唱え|実行し|使|召喚し|ジェネレートし)(?:る|う|す|ってもよい|てもよい)";
  if ((m = s.match(new RegExp(`^(?:自分の)?(?:(手札|墓地|マナゾーン|超次元ゾーン)にある、?)?(.+?)を(\\d+|好きな数)(?:枚|体|つ)(まで)?、?(?:自分の)?(?:(手札|墓地|マナゾーン|超次元ゾーン)(?:または(?:自分の)?(手札|墓地))?から、?)?(?:コストを支払わずに)(?:自分の(手札|墓地)から)?${VERB}。?$`))) ||
    (m = s.match(new RegExp(`^(?:自分の)?(手札|墓地|マナゾーン|超次元ゾーン)から(?:コストを支払わずに)?、?()(.+?)を(\\d+)(?:枚|体|つ)(まで)?(?:選び、)?、?コストを支払わずに${VERB}。?$`)))) {
    let z1, w, n, upTo, z2, z3;
    if (m.length === 6 && /^\d+$/.test(m[3])) return null;
    if (m.length === 8 && m[2] !== "") [, z1, w, n, upTo, z2, z3] = m;
    else [, z1, , w, n, upTo] = m;
    const zs = [...new Set([z1, z2, z3, m[7]].filter(Boolean))];
    if (!zs.length) return null;
    if (/相手|いずれか|両プレイヤー|それ|その/.test(w)) return null;
    w = w.replace(/^自分の/, "");
    if (/タマシードを1枚使うか/.test(w)) return null;
    const f = flt(w);
    if (f.loose) return null;
    const nn = num(n);
    return [{ k: "pick", from: ZONE[zs[0]], ...(zs[1] ? { from2: ZONE[zs[1]] } : {}), n: nn, upTo: !!upTo || nn >= 99, may: may(s) || !!upTo || nn >= 99, to: "cast", f, cond: w }];
  }
  return null;
}

// ---- 山札の上から「〜が出るまで」表向きにする ----
function until(s, ctx) {
  let m =
    s.match(/^(?:自分の)?山札の上から、?(?:カードを)?(.+?)が(\d+)?(?:体|枚)?出るまで、?(?:1枚ずつ)?(?:カードを)?(?:すべてのプレイヤーに見せる|表向きにする|表向きにし、(.+))。?$/) ||
    s.match(/^(.+?)が(\d+)?(?:体|枚)?出るまで、?(?:自分の)?山札の上から(?:カードを)?(?:1枚ずつ)?(?:すべてのプレイヤーに見せる|表向きにする|表向きにし、(.+))。?$/);
  if (!m) return null;
  let w = m[1].replace(/^(?:自分の)?/, "");
  if (/同じ名前|コストが同じ|選んだ|相手|より|能力が書かれ|その枚数|その数|以外のカードまたは/.test(w)) return null;
  const n = +(m[2] || 1);
  const f = flt(w);
  if (f.loose) return null;
  ctx.src = "look";
  ctx.until = { n, w };
  const out = [{ k: "until", n, f, cond: w }];
  if (m[3]) {
    const r = afterUntil(m[3], ctx);
    if (!r) return null;
    out.push(...r);
  }
  return out;
}
// 出るまで表向きにした続き：「そのクリーチャーを出し、残りを〜」「その3体を出す」「それをこのクリーチャーの下に置く」
function afterUntil(s, ctx) {
  let m;
  const u = ctx.until;
  if (!u) return null;
  const parts = s.replace(/。$/, "").split(/、(?=残り|こうして|その後|山札を|それ以外)/);
  const out = [];
  for (let p of parts) {
    p = p.replace(/^その後、/, "");
    if ((m = p.match(/^(?:その(?:\d+)?(?:体|枚)?(?:の)?(?:クリーチャー|カード|クロスギア|呪文)?|それら?|最後に表向きにしたカード|そのカード|そのクロスギア)(?:を|は)、?(?:自分の)?(手札に加え|バトルゾーンに出|出|このクリーチャーの下に置|墓地に置|マナゾーンに置)(?:る|す|く|し|き|てもよい|してもよい|いてもよい)?(?:、山札をシャッフルする)?$/))) {
      const to = /手札/.test(m[1]) ? "hand" : /下に置/.test(m[1]) ? "under" : /墓地/.test(m[1]) ? "grave" : /マナ/.test(m[1]) ? "mana" : "battle";
      out.push({ k: "pick", from: "look", n: u.n, upTo: false, may: may(p), to, f: {}, cond: u.w, onlyMoved: true, ...(to === "under" ? { host: "self" } : {}) });
      if (/シャッフル/.test(p)) out.push({ k: "rest", to: "deck", bottom: false, shuffle: true }, { k: "shuffle" });
      continue;
    }
    p = p.replace(/(?:好きな|ランダムな)(?:順序|順番)で、?/g, "");
    if ((m = p.match(/^(?:こうして)?(?:表向きにした)?(?:残り(?:の(?:カード)?)?|それ以外のカード)を(?:すべて)?(シャッフルし(?:て|、))?(?:自分の)?(墓地に置|山札に(?:加え|戻)|山札の(?:一番)?下に置|手札に加え|マナゾーンに置)(?:く|き|え|る|す|し)?(?:、?(?:その後、)?(?:山札を)?シャッフルする)?$/))) {
      const d = m[2];
      if (/山札に/.test(d)) out.push({ k: "rest", to: "deck", bottom: false, shuffle: false }, { k: "shuffle" });
      else out.push({ k: "rest", to: /墓地/.test(d) ? "grave" : /手札/.test(d) ? "hand" : /マナ/.test(d) ? "mana" : "deck", bottom: /下/.test(d), shuffle: !!m[1] });
      continue;
    }
    if (/^(?:その後、)?(?:自分の)?山札をシャッフルする$/.test(p)) {
      out.push({ k: "rest", to: "deck", bottom: false, shuffle: true }, { k: "shuffle" });
      continue;
    }
    return null;
  }
  return out.length ? out : null;
}

// ---- 「同じ枚数」「その枚数より1枚多く」など、直前に動かした枚数・盤面の枚数を使う ----
const PERZ = (zone, w) => ({ zone, f: w ? flt(w) : {}, w: w || "", tapf: null, other: false });
function countOf(w0, ctx) {
  const w = String(w0 || "").replace(/^(?:その後、)?/, "").replace(/^そ$/, "その").replace(/^その文明$/, "その文明の数");
  let m;
  if (ctx.cnt && /^(?:その(?:数|枚数|文明の数)?|それ)$/.test(w)) return ctx.cnt;
  if (/^(?:それ|その|その(?:枚)?数|それら|その見せた(?:枚数|カード)|(?:このようにして|こうして)?見せた(?:カード|呪文|クリーチャー|手札)|こうして[^、]*?(?:の枚数|カード|手札|シールド)|選んだカード|捨てたカード|見せたカード|戻したカード|置いたカード|動かしたカード)(?:の枚数|の数)?$/.test(w)) return MOVED;
  if (ctx.cnt && /^(?:その(?:数|枚数|文明の数)|それ)$/.test(w)) return ctx.cnt;
  if (/^このクリーチャーに含まれるカード(?:の枚数)?$/.test(w)) return "cards";
  if (/^このクリーチャーの下にある(?:カード)?(?:の枚数)?$/.test(w)) return "under";
  if (/^自分のマナゾーンにある文明(?:の数)?$/.test(w)) return "civ";
  let r = null;
  if ((m = w.match(/^自分の(マナゾーン|墓地|手札|シールド|シールドゾーン)(?:にある|の)?(.*?)(?:カード)?(?:の(?:枚)?数)?$/)) && !/相手|につき|以下|以上|より|[をは、]/.test(m[2])) r = PERZ(ZONE[m[1]], m[2].replace(/^カード$/, ""));
  else if ((m = w.match(/^自分の(.*?)(クリーチャー|エレメント|タマシード)(?:の数)?$/)) && !/相手|手札|墓地|マナ|山札|シールド|につき|以下|以上|より|[をは、]/.test(m[1])) r = PERZ("battle", m[1] + m[2]);
  if (r && r.f && r.f.loose) return null;
  return r;
}

function counted(s, ctx) {
  let m;
  // 「自分のマナゾーンにあるカードを数える」「自分の手札の枚数を数え、」（続く文で「その数」を使う）
  if ((m = s.match(/^(.+?)を数える。?$/))) {
    const p = countOf(m[1], ctx);
    if (!p || p === MOVED) return null;
    ctx.cnt = p;
    return [{ k: "note", text: `${m[1]}を数える（続く効果で使う）` }];
  }
  // 「その枚数より1枚多くカードを引く」「こうして捨てた手札の枚数に1枚加えて、カードを引く」「その枚数に2を足した数、カードを引く」
  if ((m = s.match(/^(.+?)の?(?:枚数|数)?(?:より(\d+)枚多く|に(\d+)枚加えて、?|に(\d+)を足した数、?)(?:カードを|、カードを)?(?:カードを)?引(く|いてもよい)。?$/))) {
    const p = countOf(m[1].replace(/の(?:枚数|数)$/, ""), ctx);
    const plus = +(m[2] || m[3] || m[4]);
    if (!p) return null;
    return [{ k: "draw", n: 1, per: p, may: may(s) }, { k: "draw", n: plus, may: false }];
  }
  // 「それと同じ枚数のカードを引く」「同じ枚数のカードを引く」「自分のマナゾーンにあるカードの数と同じ枚数のカードを引く」
  if ((m = s.match(/^(?:(.+?)と)?同じ(?:枚数|数)(?:の|、)?カードを引(く|いてもよい)。?$/)) || (m = s.match(/^(.+?)(?:と同じ(?:枚数|数)|の(?:枚数|数)だけ)、?カードを引(く|いてもよい)。?$/))) {
    const p = m[1] ? countOf(m[1].replace(/の(?:枚数|数)$/, ""), ctx) : MOVED;
    if (!p) return null;
    return [{ k: "draw", n: 1, per: p, may: may(s) }];
  }
  // 「〜1枚につき、カードを1枚引く」（本体で読めない数え方）
  if ((m = s.match(/^(.+?)(?:1枚|1体|1つ)につき、(?:自分は)?カードを(\d+)枚引(く|いてもよい)。?$/))) {
    const p = countOf(m[1].replace(/^こうして捨てられたカード$/, "それ"), ctx);
    if (!p) return null;
    return [{ k: "draw", n: +m[2], per: p, may: may(s) }];
  }
  s = s.replace(/、?タップして(マナゾーン)に置/, "$1にタップして置");
  // 「こうして墓地に置いたカードの数だけ、闇のクリーチャーを自分の墓地から手札に戻してもよい」
  if ((m = s.match(/^(.+?)(?:の(?:枚)?数だけ|と同じ(?:枚数|数)の?)、?(.+?)を、?自分の(墓地|マナゾーン)から(?:自分の)?(手札に(?:戻|加え)|マナゾーンに置)(す|る|く|してもよい|てもよい|えてもよい|いてもよい)。?$/))) {
    const p = countOf(m[1].replace(/の(?:枚数|数)$/, ""), ctx);
    const f = flt(m[2]);
    if (!p || f.loose) return null;
    return [{ k: "pick", from: ZONE[m[3]], n: 1, dynN: p, upTo: true, may: true, to: /手札/.test(m[4]) ? "hand" : "mana", f, cond: m[2] }];
  }
  // 「〜と同じ枚数（だけ）、自分の山札の上から〈ゾーン〉に置く」「〜1つにつき、自分の山札の上から1枚目を見る」
  if ((m = s.match(/^(?:(.+?)(?:と同じ(?:枚数|数)の?|の(?:枚)?数だけ|1(?:枚|体|つ)につき)、?)(?:カードを、?)?自分の山札の上から、?(?:(\d+)枚(?:目)?(?:を|ずつ、?)?)?、?(?:(.+?)(?:と同じ(?:枚数|数)の?|の(?:枚)?数だけ)、?)?(?:カードを、?)?(裏向きのまま、?)?(?:自分の)?(マナゾーン|墓地|シールドゾーン|手札)に(タップして)?(?:置|加え)(?:く|る|いてもよい|えてもよい)。?$/)) ||
    (m = s.match(/^自分の山札の上から、?()()(.+?)(?:と同じ(?:枚数|数)の?|の(?:枚)?数だけ)、?(?:カードを、?)?(裏向きのまま、?)?(?:自分の)?(マナゾーン|墓地|シールドゾーン|手札)に(タップして)?(?:置|加え)(?:く|る|いてもよい|えてもよい)。?$/))) {
    const p = countOf(((m[1] || m[3]) || "").replace(/の(?:枚数|数)$/, ""), ctx);
    if (!p) return null;
    return [{ k: "top", n: +(m[2] || 1), per: p, up: m[5] === "墓地", tap: !!m[6], to: ZONE[m[5]], may: may(s) }];
  }
  if ((m = s.match(/^(.+?)(?:1(?:枚|体|つ)につき|と同じ枚数)、?自分の山札の上から(?:1枚目|カードを1枚)?を?、?(見る|見てもよい|表向きにする)。?$/)) || (m = s.match(/^自分の山札の上から、?(.+?)(?:と同じ枚数|の(?:枚)?数だけ)、?(見る|表向きにする)。?$/))) {
    const p = countOf(m[1].replace(/の(?:枚数|数)$/, ""), ctx);
    if (!p) return null;
    ctx.src = "look";
    return [{ k: "look", n: 1, per: p, may: may(s), ...(/表向き/.test(s) ? { open: true } : {}) }];
  }
  // 「同じ枚数のカードを山札の上から取り、裏向きのままシールドに加える」
  if ((m = s.match(/^(?:(.+?)と)?同じ(?:枚数|数)の?(?:カードを)?、?(?:自分の)?山札の上から(?:取り、)?(?:カードを)?(?:自分の)?(マナゾーン|墓地|シールドゾーン|手札)に(タップして)?置(く|いてもよい)。?$/))) {
    const p = m[1] ? countOf(m[1], ctx) : MOVED;
    if (!p) return null;
    return [{ k: "top", n: 1, per: p, up: m[2] === "墓地", tap: !!m[3], to: ZONE[m[2]], may: may(s) }];
  }
  // 「自分のシールドから同じ枚数のカードを裏向きのまま選び、手札に加える」
  if (/^自分のシールドから同じ(?:枚数|数)のカードを(?:裏向きのまま)?選び、(?:自分の)?手札に加える。?$/.test(s)) return [{ k: "pick", from: "shield", n: 1, dynN: MOVED, may: false, to: "hand", f: {}, cond: "同じ枚数のシールド" }];
  // 「同じ数の自分のシールドをブレイクする」「同じ枚数の自分のシールドを選び、手札に加える」「それと同じ枚数のカードを自分のマナゾーンから手札に戻す」
  if ((m = s.match(/^(?:(.+?)と)?同じ(?:枚数|数)の(?:カードを)?、?自分の(シールド|マナゾーン|墓地|手札)(?:から|を)?(?:選び、)?(?:カードを)?(?:自分の)?(手札に(?:加え|戻)|墓地に置|ブレイク|マナゾーンに置|山札の(?:一番)?(?:上|下)に置)(?:る|す|く|する)。?$/)) || (m = s.match(/^(?:(.+?)と)?同じ(?:枚数|数)の(?:カードを)?(?:自分の)?(マナゾーン|墓地|手札|シールド)から(手札に(?:加え|戻)|墓地に置|マナゾーンに置)(?:る|す|く)。?$/)) || (m = s.match(/^このクリーチャーは(?:(.+?)と)?同じ(?:枚数|数)の(?:自分の)?(シールド)を(ブレイク)する。?$/))) {
    const p = m[1] ? countOf(m[1], ctx) : MOVED;
    if (!p) return null;
    const from = ZONE[m[2]];
    const d = m[3];
    const to = /手札|ブレイク/.test(d) ? "hand" : /墓地/.test(d) ? "grave" : /マナ/.test(d) ? "mana" : "deck";
    return [{ k: "pick", from, n: 1, dynN: p, upTo: false, may: false, to, bottom: /下/.test(d), brk: /ブレイク/.test(d), f: {}, cond: "", text: s.replace(/。$/, "") }];
  }
  // 「引いたカードの数と同じ枚数の手札を山札の上に置く」：直前に引いた枚数（ctx.drew）
  return null;
}

// ---- シールド化・シールドを動かす ----
function shields(s, ctx) {
  let m;
  // 「クリーチャーを1体選び、シールド化する」（どちらのクリーチャーでも）
  if ((m = s.match(/^(?:バトルゾーンにある)?(他の)?([^、。相自]*?)(クリーチャー|エレメント)を(\d+)(?:体|つ)(まで)?選び、?(?:持ち主の)?(表向きに)?(?:シールド化|シールドゾーンに置)(する|く|してもよい|いてもよい)。?$/))) {
    const f = m[3] === "エレメント" ? (m[2] ? flt(m[2] + "カード") : {}) : flt(m[2] + "クリーチャー");
    if (f.loose) return null;
    return [{ k: "pick", from: "battle", n: +m[4], upTo: !!m[5], may: /てもよい/.test(m[7]) /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, either: true, to: "shield", ...(m[6] ? { up: true } : {}), ...(m[1] ? { other: true } : {}), f, cond: m[2] + m[3] }];
  }
  // 「自分のマナゾーンのカードを1枚、シールド化する」「自分の手札1枚をシールド化してもよい」「光または火のカードを1枚、自分のマナゾーンから選ぶ。」は別
  if ((m = s.match(/^自分の(マナゾーン|手札|墓地)(?:の|にある)?(.*?)(?:カード)?を、?(\d+)枚(まで)?、?(表向きに(?:して|し、)?)?(?:シールド化|シールドゾーンに置)(する|く|してもよい|いてもよい)。?$/)) || (m = s.match(/^自分の(手札|マナゾーン)(?:の)?()(\d+)枚(まで)?を(表向きに(?:して|し、)?)?(?:シールド化|シールドゾーンに置)(する|く|してもよい|いてもよい)。?$/))) {
    const f = m[2] ? flt(m[2]) : {};
    if (f.loose) return null;
    return [{ k: "pick", from: ZONE[m[1]], n: +m[3], upTo: !!m[4], may: may(s) || !!m[4], to: "shield", ...(m[5] ? { up: true } : {}), f, cond: m[2] || "" }];
  }
  // 「自分の手札から好きな枚数のカードを選び、シールドゾーンに置いてもよい」
  if ((m = s.match(/^自分の手札から好きな(?:枚数|数)の(.*?)(?:カード)?を(?:選び、)?(?:シールド化|シールドゾーンに置)(する|く|してもよい|いてもよい)。?$/))) return [{ k: "pick", from: "hand", n: 99, upTo: true, may: true, to: "shield", f: m[1] ? flt(m[1]) : {}, cond: m[1] || "" }];
  // 「自分の山札の上から2枚をそれぞれシールド化してもよい」「自分の山札の上から3枚まで、シールド化する」「山札の上からもう1枚シールド化する」
  if ((m = s.match(/^(?:自分の)?山札の上から(?:もう)?(\d+)枚(?:目)?(まで)?(?:を)?、?(?:それぞれ)?(表向き(?:で|にして))?(?:シールド化|シールドゾーンに置)(する|く|してもよい|いてもよい)。?$/))) return [{ k: "top", n: +m[1], ...(m[2] ? { upTo: true } : {}), up: !!m[3], tap: false, to: "shield", may: may(s) || !!m[2] }];
  // 「自分の山札の上から1枚目を見て、シールド化する」
  if ((m = s.match(/^自分の山札の上から1枚目を見て、(?:裏向きのまま)?(?:シールド化|シールドゾーンに置)(する|く)。?$/))) return [{ k: "top", n: 1, up: false, tap: false, to: "shield", may: false }];
  // 「自分の山札の上から1枚目を、自分のシールド1つの上に表向きにして置く」
  if ((m = s.match(/^自分の山札の上から1枚目を、?(?:自分の)?シールド(?:の?いずれか)?(?:1つ)?の(?:1つ)?(上|下)に、?(表向きにして|裏向きのまま|表向きで|裏向きで)置(く|いてもよい)。?$/)) || (m = s.match(/^自分の山札の上から1枚目を、?(表向きにし|表向きにして)、?()(?:自分の)?シールド(?:の?いずれか)?(?:1つ)?の(?:1つ)?(上|下)に置(く|いてもよい)。?$/))) {
    const pos = m[1] === "上" || m[1] === "下" ? m[1] : m[3];
    const fu = m[1] === "上" || m[1] === "下" ? m[2] : m[1];
    return [{ k: "shieldstack", what: "deck", n: 1, up: !/^裏向き/.test(fu), pos: pos === "上" ? "top" : "under", may: may(s) }];
  }
  // 「自分のシールドを好きな数、墓地に置いてもよい」「自分のシールドを好きな数、自分の手札に加える」「自分のシールド1つを墓地に置いてもよい」
  if ((m = s.match(/^自分のシールド(?:ゾーンにある(?:カード)?)?を?(好きな数|\d+つ|\d+枚)(まで)?(?:を)?、?(?:選び、)?(?:自分の)?(手札に(?:加え|戻)|墓地に置|マナゾーンに置|山札の(?:一番)?下に置)(?:る|す|く|てもよい|いてもよい|してもよい)。?$/))) {
    const n = num(m[1].replace(/[つ枚]$/, ""));
    const to = /手札/.test(m[3]) ? "hand" : /墓地/.test(m[3]) ? "grave" : /マナ/.test(m[3]) ? "mana" : "deck";
    return [{ k: "pick", from: "shield", n, upTo: !!m[2] || n >= 99, may: may(s) || n >= 99, to, bottom: to === "deck", f: {}, cond: "" }];
  }
  // 「自分の、表向きのカードを含まないシールドを1つ手札に加える」
  if ((m = s.match(/^自分の、?表向きのカードを含まないシールドを(\d+)つ(?:選び、)?手札に加える。?$/))) return [{ k: "pick", from: "shield", n: +m[1], may: false, to: "hand", f: {}, downOnly: true, cond: "裏向きのシールド" }];
  // 「自分のシールドを（すべて）見る」「自分のシールドを3枚まで見る」「シールドを1つ見る」
  if ((m = s.match(/^(?:自分の)?シールドを(すべて|\d+つ)(まで)?見(る|てもよい)。?$/)) || /^自分のシールドを見る。?$/.test(s)) {
    const n = !m ? 99 : m[1] === "すべて" ? 99 : +m[1].replace(/つ$/, "");
    ctx.src = "shield";
    // 「シールドを1つ見る」（自分のと書いていない）：どちらのプレイヤーのシールドでもよい（any）
    return [{ k: "pick", from: "shield", n, upTo: n < 99 && !!(m && m[2]), may: n < 99 /* 「すべて見る」は選ばせない（Q&A 42651 アガサ） */, to: "view", f: {}, cond: "シールド", ...(m && n < 99 && !/^自分の/.test(s) ? { any: true } : {}) }];
  }
  // 「シールドを1つブレイクする」「このクリーチャーはシールドを1つブレイクしてもよい」（相手のシールド）
  if ((m = s.match(/^(?:このクリーチャーは、?)?(?:相手の)?シールドを(\d+)つ(?:選び、)?ブレイク(する|してもよい)。?$/))) return [{ k: "oact", who: "me", zone: "shield", n: +m[1], upTo: may(s), may: may(s), to: "hand", brk: true, f: {}, tapf: null, cond: "シールド", text: `相手のシールドを${m[1]}つブレイクする` }];
  // 「自分のシールドを1つ相手に選ばせ、手札に加える／墓地に置く」
  if ((m = s.match(/^自分のシールドを(\d+)つ相手に選ばせ、(?:自分の)?(手札に加え|墓地に置)(る|く)。?$/)) || (m = s.match(/^自分のシールドから(?:カードを)?(\d+)(?:枚|つ)相手に選ばせ(?:る)?()()。?$/))) {
    const to = /手札/.test(m[2]) ? "hand" : /墓地/.test(m[2]) ? "grave" : null;
    return [{ k: "pick", from: "shield", n: +m[1], may: false, to: to || "view", f: {}, cond: "相手が選ぶシールド（相手に選んでもらう）" }];
  }
  return null;
}

// ---- 見たカード（ctx.src）の続き：「それ以外なら、マナゾーンに置く」「呪文でなければ、手札に加える」 ----
const DESTW = "(手札に加え|手札に戻|マナゾーンに置|墓地に置|山札の(?:一番)?下に置|山札の(?:一番)?上に置|シールド化し|出|バトルゾーンに出)";
const dOf = (d) => (/手札/.test(d) ? { to: "hand" } : /マナ/.test(d) ? { to: "mana" } : /墓地/.test(d) ? { to: "grave" } : /下/.test(d) ? { to: "deck", bottom: true } : /山札/.test(d) ? { to: "deck", bottom: false } : /シールド/.test(d) ? { to: "shield" } : { to: "battle" });
function looked(s, ctx) {
  if (!ctx.src) return null;
  const from = ctx.src === "deck" ? "deck" : ctx.src === "shield" ? "shield" : "look";
  let m;
  // 「マナゾーンに置く」「自分の手札に加える」「山札の下に置いてもよい」（見たカード全部・残り）
  const ELSE = /^(?:それ以外(?:のカード)?(?:なら|であれば|の場合は?)|そうでなければ|そうしなければ|ないなら|なければ|アビスではない場合、または、手札に加えない場合は)、?/;
  const isElse = ELSE.test(s);
  s = s.replace(ELSE, "");
  if (from === "look" && (m = s.match(new RegExp(`^(${isElse ? "?:" : ""}それを|そのカードを|それらを|見たカードを|表向きにしたカードを|その(?:見せた)?カードを)${isElse ? "?" : ""}、?(?:すべて、?)?(?:自分の|持ち主の)?(タップして)?${DESTW}(?:る|す|く|て|てもよい|いてもよい|してもよい|えてもよい)。?$`)))) {
    const d = dOf(m[m.length - 1]);
    if (/タップして/.test(s) && d.to === "mana") d.tap = true;
    if (d.to === "battle" || d.to === "shield") {
      return [{ k: "pick", from, n: 99, upTo: true, may: may(s), to: d.to, f: {}, cond: "" }];
    }
    if (may(s)) return [{ k: "pick", from, n: 99, upTo: true, may: true, ...d, f: {}, cond: "" }];
    return [{ k: "rest", ...d, shuffle: false }];
  }
  // 「もう1枚を山札の下に置く」（2枚見て1枚動かした残り）
  if (from === "look" && (m = s.match(new RegExp(`^(?:その後、)?(?:もう|残りの)1枚を、?(?:自分の)?(タップして)?${DESTW}(?:る|す|く)。?$`)))) {
    const d = dOf(m[2]);
    if (m[1] && d.to === "mana") d.tap = true;
    return [{ k: "rest", ...d, shuffle: false }];
  }
  // 「その中にドラゴンがあれば1体手札に加え、残りを〜」
  if (from !== "shield" && (m = s.match(/^その中に(.+?)があれば、?(\d+)(?:体|枚|つ)、?(?:自分の)?(手札に加え|マナゾーンに置|墓地に置|バトルゾーンに出し|出し)(る|く|てもよい|いてもよい|、(.+?))。?$/))) {
    const f = flt(cardOf(m[1]));
    if (f.loose) return null;
    const out = [{ k: "pick", from, n: +m[2], upTo: false, may: true, ...dOf(m[3]), f, cond: m[1] }];
    if (m[5]) {
      const r = rest2(m[5], ctx);
      if (!r) return null;
      out.push(...r);
    }
    return out;
  }
  // 「そのうちの1枚をマナゾーンに、もう1枚を墓地に置く」
  if (from === "look" && (m = s.match(/^そのうちの1枚を(?:自分の)?(マナゾーン|墓地|手札|山札の(?:一番)?(?:上|下))に、もう1枚を(?:自分の)?(マナゾーン|墓地|手札|山札の(?:一番)?(?:上|下))に(?:置|加え)(く|る)。?$/))) {
    const d1 = dOf(m[1] + "置"), d2 = dOf(m[2] + "置");
    return [{ k: "pick", from, n: 1, may: false, ...d1, f: {}, cond: "" }, { k: "rest", ...d2, shuffle: false }];
  }
  // 「その中から1枚を裏向きのまま選び、自分の手札に加える」
  if ((m = s.match(/^その中から(\d+)枚を裏向きのまま選び、(?:自分の)?(手札に加え|墓地に置)(る|く)。?$/))) return [{ k: "pick", from, n: +m[1], may: false, blind: true, ...dOf(m[2]), f: {}, cond: "裏向きのまま選ぶ" }];
  // 「それがコスト5以下の呪文なら、コストを支払わずに唱えてもよい」（見たカードを使う）
  if (from === "look" && (m = s.match(/^(?:それ|そのカード|見たカード|表向きにしたカード)(?:が|は)、?(.+?)(?:なら|であれば|の場合)、?(?:その(?:呪文|クリーチャー|カード)を)?コストを支払わずに(?:すぐに)?(使|唱え|召喚し|実行し|バトルゾーンに出し)(?:ってもよい|てもよい|う|る|す)。?$/))) {
    const w = m[1].replace(/か(?=コスト|クリーチャー|呪文)/g, "または");
    const f = flt(w);
    if (f.loose || /相手|枚数|と同じ/.test(w)) return null;
    return [{ k: "pick", from, n: 1, upTo: false, may: true, to: /出し|召喚/.test(m[2]) ? "battle" : "cast", f, cond: w + "（見たカード）" }];
  }
  // 「それがXなら、A」「Xでなければ、A」「それがXなら A、そうでなければ B」
  if ((m = s.match(new RegExp(`^(?:それ|そのカード|見たカード|表向きにしたカード)?(?:が|は)?、?(.+?)(でなければ|ではない場合|以外なら|なら|であれば|の場合)、?(?:自分の|持ち主の)?(?:墓地から)?${DESTW}(る|す|く|てもよい|いてもよい|してもよい|えてもよい)(?:、(?:そうでなければ|それ以外(?:なら|であれば|の場合は)?)、?(?:自分の)?${DESTW}(?:る|す|く|てもよい|いてもよい))?。?$`)))) {
    let w = m[1].replace(/^(?:それ|そのカード)が/, "").replace(/の?(?:カード)?$/, (x) => x);
    if (/相手|枚数|コスト以下|以下のコスト|と同じ|すべて|枚以上|種族/.test(w) && !/^自分の(?:マナゾーン|手札)にあるカードの枚数以下のコストを持つ[^枚相同]+$/.test(w)) return null;
    const neg = /でなければ|ではない|以外/.test(m[2]);
    const g = String(w).replace(/^(?:クリーチャー|呪文)$/, (x) => x);
    let f;
    if (neg) {
      const base = flt(g);
      if (base.loose) return null;
      if (base.type === "クリーチャー" && Object.keys(base).length === 1) f = { notType: "クリーチャー" };
      else if (base.type === "呪文" && Object.keys(base).length === 1) f = { notType: "呪文" };
      else if (base.word && Object.keys(base).length === 1) f = { notWord: base.word };
      else return null;
    } else {
      f = flt(g);
      if (f.loose) return null;
    }
    const d = dOf(m[3]);
    const out = [{ k: "pick", from, n: 1, upTo: false, may: true, ...(!/もよい/.test(s) && d.to !== "battle" && (neg || g === "呪文") ? { force: true } : {}) /* 「クリーチャーでなければマナゾーンに置く」は必ず（ミステリー・キューブなど5枚。前は「選ばない」を押せた） */, ...d, f, cond: (neg ? `${g}ではない` : g) + (from === "deck" ? "" : "（見たカード）") }];
    if (m[5]) out.push({ k: "rest", ...dOf(m[5]), shuffle: false, elsePrev: true });
    return out;
  }
  return null;
}

// ---- 手札・墓地・マナなど自分のカードを動かす（本体にない言い回し） ----
function zones(s, ctx) {
  let m;
  // 「自分の手札を2枚、好きな順序で山札の上か下に置く」「手札を1枚、自分の山札の一番上または下に置く」
  if ((m = s.match(/^(?:その後、)?自分の手札を、?(\d+)枚(まで)?、?(?:好きな順序で、?)?(?:自分の)?山札の(?:一番)?(?:上か下|上または下|上か一番下|上または一番下)(?:、もしくはその両方)?に(?:好きな順序で)?置(く|いてもよい)。?$/))) return [{ k: "pick", from: "hand", n: +m[1], upTo: !!m[2], may: may(s) || !!m[2], to: "deck", alt: "deckbottom", bottom: false, f: {}, cond: "" }];
  // 「自分の手札を、1枚山札の上に置き、1枚捨てる」
  if ((m = s.match(/^自分の手札を、?(\d+)枚山札の(?:一番)?(上|下)に置き、(\d+)枚捨てる。?$/))) return [{ k: "pick", from: "hand", n: +m[1], may: false, to: "deck", bottom: m[2] === "下", f: {}, cond: "" }, { k: "pick", from: "hand", n: +m[3], may: false, to: "grave", f: {}, cond: "" }];
  // 「自分の手札を1枚、自分の山札の上から2枚目に置く」
  if ((m = s.match(/^自分の手札を1枚、自分の山札の上から2枚目に置く。?$/))) return [{ k: "look", n: 1 }, { k: "pick", from: "hand", n: 1, may: false, to: "deck", bottom: false, f: {}, cond: "" }, { k: "rest", to: "deck", bottom: false, shuffle: false }];
  // 「好きな数（枚数）の〜を、自分の墓地／マナゾーンから手札に戻す」「好きな枚数のカードを自分の墓地からマナゾーンに置く」
  if ((m = s.match(/^(?:その後、)?好きな(?:数|枚数)の(.+?)を、?(?:自分の)?(墓地|マナゾーン|手札)(?:と(?:自分の)?(墓地|マナゾーン))?から、?(?:自分の)?(手札に(?:戻|加え)|マナゾーンに置|墓地に置|捨て|山札の(?:一番)?下に置)(す|る|く|てもよい|してもよい|いてもよい)。?$/))) {
    const w = m[1];
    const f = flt(w.replace(/と(?=[^と]*$)/, "または"));
    if (f.loose) return null;
    const d = /手札/.test(m[4]) ? "hand" : /マナ/.test(m[4]) ? "mana" : /墓地|捨て/.test(m[4]) ? "grave" : "deck";
    return [{ k: "pick", from: ZONE[m[2]], ...(m[3] ? { from2: ZONE[m[3]] } : {}), n: 99, upTo: true, may: true, to: d, bottom: d === "deck", f, cond: w }];
  }
  // 「サムライを好きな数選び、自分のマナゾーンから手札に戻してもよい」
  if ((m = s.match(/^(.+?)を好きな(?:数|枚数)選び、?自分の(墓地|マナゾーン)から(?:自分の)?(手札に(?:戻|加え))(す|る|してもよい|てもよい|えてもよい)。?$/))) {
    const f = flt(cardOf(m[1]));
    if (f.loose) return null;
    return [{ k: "pick", from: ZONE[m[2]], n: 99, upTo: true, may: true, to: "hand", f, cond: m[1] }];
  }
  // 「水のクリーチャーと火のクリーチャーを最大1体ずつ、自分の墓地から手札に戻してもよい」
  if ((m = s.match(/^(.+?)を最大(\d+)(?:体|枚|つ)ずつ、?自分の(墓地|マナゾーン)から(?:自分の)?(手札に(?:戻|加え)|マナゾーンに置)(す|る|く|してもよい|てもよい|えてもよい|いてもよい)。?$/))) {
    const items = m[1].split(/と|、/).filter(Boolean);
    if (items.length < 2) return null;
    const out = items.map((w) => ({ k: "pick", from: ZONE[m[3]], n: +m[2], upTo: true, may: true, to: /手札/.test(m[4]) ? "hand" : "mana", f: flt(cardOf(w)), cond: w }));
    if (out.some((x) => x.f.loose)) return null;
    return out;
  }
  // 「好きな枚数の水のカードを自分の手札から捨ててもよい」「自分の闇のカードを好きな数、捨ててもよい」
  if ((m = s.match(/^(?:好きな(?:枚数|数)の(.+?)を自分の手札から|自分の(.+?)を好きな数、?)捨て(る|てもよい)。?$/))) {
    const w = m[1] || m[2];
    const f = flt(cardOf(w));
    if (f.loose) return null;
    return [{ k: "pick", from: "hand", n: 99, upTo: true, may: true, to: "grave", f, cond: w }];
  }
  // 「自分の墓地にあるドラゴンを好きな数、山札の上に置く」「自分の墓地にあるコスト1の呪文を好きな枚数、自分の手札に戻す」「自分の墓地のカードを3枚まで選び山札に加えてもよい」
  if ((m = s.match(/^自分の(墓地|マナゾーン|手札)(?:にある|の)、?(.+?)を、?(好きな数|好きな枚数|すべて|\d+(?:枚|体|つ))(まで)?、?(?:選び、?)?(?:自分の)?(手札に(?:戻|加え)|山札の(?:一番)?(?:上|下)に置|山札に加え|墓地に置|マナゾーンに置)(す|る|く|てもよい|してもよい|いてもよい|てシャッフルする)?。?$/))) {
    const w = m[2];
    const f = flt(cardOf(w));
    if (f.loose) return null;
    const n = num(m[3].replace(/[枚体つ]$/, ""));
    const d = /手札/.test(m[5]) ? { to: "hand" } : /山札に加え/.test(m[5]) ? { to: "deck", shuffle: true } : /山札/.test(m[5]) ? { to: "deck", bottom: /下/.test(m[5]) } : /墓地/.test(m[5]) ? { to: "grave" } : { to: "mana" };
    if (m[3] === "すべて") return [{ k: "all", from: ZONE[m[1]], to: d.to, bottom: !!d.bottom, may: may(s), f, cond: w }, ...(d.shuffle ? [{ k: "shuffle" }] : [])];
    return [{ k: "pick", from: ZONE[m[1]], n, upTo: !!m[4] || n >= 99, may: may(s) || !!m[4] || n >= 99, to: d.to, bottom: !!d.bottom, f, cond: w }, ...(d.shuffle ? [{ k: "shuffle" }] : [])];
  }
  // 「自分の墓地からカードを3枚まで選び山札に加えてもよい」
  if ((m = s.match(/^自分の(墓地|マナゾーン)から(.*?)を(\d+)枚(まで)?選び、?山札に加え(る|てもよい)。?$/))) return [{ k: "pick", from: ZONE[m[1]], n: +m[3], upTo: !!m[4], may: may(s) || !!m[4], to: "deck", bottom: false, f: flt(cardOf(m[2]) || "カード"), cond: m[2] }];
  // 「自分のマナゾーンにあるカードを1枚自分の手札に戻す」「マナゾーンからドラゴンを1枚手札に戻す」
  if ((m = s.match(/^(?:自分の)?マナゾーン(?:にある|から)、?(.*?)を(\d+)(?:枚|体)(まで)?、?(?:選び、)?(?:自分の)?手札に(?:戻|加え)(す|る|してもよい|てもよい)。?$/))) {
    const f = flt(cardOf(m[1]) || "カード");
    if (f.loose) return null;
    return [{ k: "pick", from: "mana", n: +m[2], upTo: !!m[3], may: may(s) || !!m[3], to: "hand", f, cond: m[1] }];
  }
  // 「自分のマナゾーンにあるスノーフェアリー・カードをすべて手札に戻す」「自分の墓地の呪文をすべて手札に戻す」「スノーフェアリーをすべて、自分の墓地とマナゾーンから手札に戻す」
  if ((m = s.match(/^(?:自分の)?(墓地|マナゾーン)(?:にある|の)(.+?)をすべて、?(?:自分の)?(手札に(?:戻|加え)|墓地に置|マナゾーンに置)(す|る|く)。?$/)) || (m = s.match(/^(.+?)をすべて、?自分の(墓地|マナゾーン)(?:と(墓地|マナゾーン))?から(?:自分の)?(手札に(?:戻|加え))(す|る)。?$/))) {
    let zs;
    let w;
    let d;
    if (ZONE[m[1]]) [zs, w, d] = [[m[1]], m[2], m[3]];
    else [zs, w, d] = [[m[2], m[3]].filter(Boolean), m[1], m[4]];
    const f = flt(cardOf(w));
    if (f.loose) return null;
    const to = /手札/.test(d) ? "hand" : /墓地/.test(d) ? "grave" : "mana";
    return zs.map((z) => ({ k: "all", from: ZONE[z], to, may: false, f, cond: w }));
  }
  // 「自分の墓地（にあるクリーチャー）をすべて山札に加えてシャッフルする」「自分の墓地と手札を山札に加えてシャッフルし、カードを5枚引く」
  if ((m = s.match(/^(?:このクリーチャーと)?自分の((?:手札|墓地|マナゾーン|シールドゾーン)(?:と(?:自分の)?(?:手札|墓地|マナゾーン))*)(?:にある|の)?(.*?)(?:カード)?(?:をすべて|を)、?山札に加えてシャッフルし?(?:てもよい)?(?:、(?:その後、)?(.+))?。?$/))) {
    const zs = [...m[1].matchAll(/手札|墓地|マナゾーン|シールドゾーン/g)].map((x) => ZONE[x[0]]);
    const w = m[2] ? cardOf(m[2]) : "";
    const f = w ? flt(w) : {};
    if (f.loose) return null;
    const out = [...(/^このクリーチャーと/.test(s) ? [{ k: "self", to: "deck", bottom: false, may: false }] : []), ...zs.map((z) => ({ k: "all", from: z, to: "deck", may: may(s), f, cond: w }))];
    out.push({ k: "shuffle" });
    if (m[3]) {
      const r = re(m[3].replace(/。?$/, "。"), ctx);
      if (!r) return null;
      out.push(...r);
    }
    return out;
  }
  if ((m = s.match(/^(?:自分の)?墓地のカードをすべて山札に加えてシャッフルする(?:してもよい)?。?$/)) || /^墓地のカードをすべて山札に加えてシャッフルしてもよい。?$/.test(s)) return [{ k: "all", from: "grave", to: "deck", may: may(s), f: {} }, { k: "shuffle" }];
  // 「自分の墓地のカードをシャッフルし、山札の下に置く」
  if (/^自分の墓地のカードを(?:裏向きにして)?シャッフルし、山札の(?:一番)?下に置く。?$/.test(s)) return [{ k: "all", from: "grave", to: "deck", bottom: true, may: false, f: {} }];
  // 「自分の手札をすべて山札に加えてシャッフルし、カードを4枚引く」（本体で読めなかったとき）
  // 「好きな枚数のカードを、自分のマナゾーンから墓地に置く」
  if ((m = s.match(/^好きな枚数の(.*?)カードを、?自分の(マナゾーン|墓地|手札)から(墓地|マナゾーン|手札)に置く。?$/))) return [{ k: "pick", from: ZONE[m[2]], n: 99, upTo: true, may: true, to: ZONE[m[3]], f: m[1] ? flt(m[1]) : {}, cond: m[1] || "" }];
  // 「自分の手札の枚数を数え、（好きな順序で）山札の下に置く」→ 手札をすべて山札の下へ（数は続く文で使う）
  if ((m = s.match(/^自分の手札の枚数を数え(?:てから|、)(?:自分の山札の一番下に|山札の(?:一番)?下に|)(?:すべて)?(?:捨てる|置く|山札の(?:一番)?下に置く)。?$/))) {
    ctx.cnt = MOVED;
    const grave = /捨てる/.test(s);
    return [{ k: "all", from: "hand", to: grave ? "grave" : "deck", bottom: !grave, may: false, f: {} }];
  }
  // 「自分の手札を好きな枚数、山札の下に置き、その後、同じ枚数のカードを引く」
  if ((m = s.match(/^自分の手札を好きな枚数、?(?:山札の(?:一番)?下に置き|捨て)、(?:その後、)?同じ枚数のカードを引く。?$/))) return [{ k: "pick", from: "hand", n: 99, upTo: true, may: true, to: /捨て/.test(s) ? "grave" : "deck", bottom: !/捨て/.test(s), f: {}, cond: "" }, { k: "draw", n: 1, per: MOVED, may: false }];
  // 「自分の手札を2枚まで捨て、その枚数より1枚多くカードを引く」
  if ((m = s.match(/^自分の手札を(\d+)枚まで捨て、(?:その後、)?その枚数より(\d+)枚多く(?:カードを)?引く。?$/))) return [{ k: "pick", from: "hand", n: +m[1], upTo: true, may: true, to: "grave", f: {}, cond: "" }, { k: "draw", n: 1, per: { ...MOVED, tried: true }, may: false }, { k: "draw", n: +m[2], may: false }];
  // 「カードを2枚引き、自分の手札2枚を山札に加えてシャッフルする」「カードを5枚引き、自分の手札3枚を山札の下に置く」
  if ((m = s.match(/^カードを(\d+)枚引き、(?:その後、)?自分の手札(?:を)?(\d+)枚(?:を)?、?(山札に加えてシャッフルする|(?:好きな順序で)?山札の(?:一番)?(?:上|下)に置く|山札の(?:一番)?(?:上か下|上または下)に置く)。?$/))) {
    const d = m[3];
    const p = /シャッフル/.test(d) ? { to: "deck", bottom: false } : /上か下|上または下/.test(d) ? { to: "deck", bottom: false, alt: "deckbottom" } : { to: "deck", bottom: /下/.test(d) };
    return [{ k: "draw", n: +m[1] }, { k: "pick", from: "hand", n: +m[2], may: false, ...p, f: {}, cond: "" }, ...(/シャッフル/.test(d) ? [{ k: "shuffle" }] : [])];
  }
  // 「自分の手札1枚をマナゾーンに置いてもよい」
  if ((m = s.match(/^自分の手札(?:から)?(.*?)(\d+)枚を(マナゾーン|墓地)に置(く|いてもよい)。?$/))) return [{ k: "pick", from: "hand", n: +m[2], may: may(s), to: ZONE[m[3]], f: m[1] ? flt(m[1]) : {}, cond: m[1] || "" }];
  // 「自分の山札の下から1枚を墓地に置く」「自分の山札の一番下のカードを手札に加える」
  if ((m = s.match(/^自分の山札の(?:一番)?下(?:から(\d+)枚(?:を)?|のカードを、?)(?:自分の)?(墓地|手札|マナゾーン)に(?:置|加え)(く|る|いてもよい|てもよい)。?$/))) return [{ k: "deckbot", n: +(m[1] || 1), to: ZONE[m[2]], may: may(s) }];
  return null;
}

// ---- 「その中から」で始まる、見ているカードの振り分け（本体で読めない形） ----
function among(s, ctx) {
  if (!ctx.src) return null;
  const from = ctx.src === "deck" ? "deck" : ctx.src === "shield" ? "shield" : "look";
  let m;
  // 「その中から水、火、自然のカードを1枚ずつ手札に加える」「その中から光のクリーチャー、自然のクリーチャーを1体ずつ」「ドラゴン1体、ジャイアント1体、サムライ1体を選び」
  if ((m = s.match(/^その中から、?(.+?)を(?:最大)?(\d+)(?:枚|体)ずつ(?:選び、?|表向きにし、)?(?:自分の)?(手札に加え|マナゾーンに置|墓地に置)(る|く|てもよい|いてもよい)。?$/)) || (m = s.match(/^その中から、?(.+?)を(?:それぞれ)?(\d+)(?:枚|体)ずつ選(?:んで|び、)(?:自分の)?(手札に加え)(る|てもよい)。?$/))) {
    const items = m[1].replace(/のカード$|カード$/, "").split(/、|または/).map((x) => x.trim()).filter(Boolean);
    const tail = /のカード$|カード$/.test(m[1]) ? "カード" : "";
    if (items.length < 2) return null;
    const d = dOf(m[3]);
    const out = items.map((w) => ({ k: "pick", from, n: +m[2], upTo: true, may: true, ...d, f: flt(w + (/^(?:光|水|闇|火|自然)$/.test(w) ? "のカード" : tail)), cond: w }));
    if (out.some((x) => x.f.loose)) return null;
    return out;
  }
  if ((m = s.match(/^その中から、?((?:[^、]+?\d+(?:体|枚)、)+[^、]+?\d+(?:体|枚))を(?:選び、)?(?:自分の)?(手札に加え)(る|てもよい)。?$/))) {
    const items = m[1].split("、").map((x) => x.match(/^(.+?)(\d+)(?:体|枚)$/));
    if (items.some((x) => !x)) return null;
    const out = items.map((x) => ({ k: "pick", from, n: +x[2], upTo: true, may: true, to: "hand", f: flt(x[1]), cond: x[1] }));
    if (out.some((x) => x.f.loose)) return null;
    return out;
  }
  // 「その中から呪文を好きな枚数手札に加え、残りを好きな順序で山札の一番下に置く」「その中から好きな枚数の呪文を手札に加え、〜」
  if ((m = s.match(/^その中から、?(?:好きな(?:枚数|数)の)?(.*?)を?(?:、)?(好きな(?:枚数|数)|すべて)?(?:選び、)?(?:自分の)?(手札に加え|マナゾーンに置|墓地に置|山札の(?:一番)?下に置|このクリーチャーの下に置)(る|く|てもよい|いてもよい)?(?:、(.+))?。?$/))) {
    const w = m[1].replace(/を$/, "").replace(/^好きな(?:枚数|数)$/, "");
    const nm = w.match(/^(\d+)(?:枚|体|つ)$/);
    if (nm) {
      if (m[2]) return null;
      const d0 = /このクリーチャーの下/.test(m[3]) ? { to: "under", host: "self" } : dOf(m[3]);
      const out0 = [{ k: "pick", from, n: +nm[1], may: may(s), ...d0 }];
      if (m[5]) {
        const r = rest2(m[5], ctx);
        if (!r) return null;
        out0.push(...r);
      }
      return out0;
    }
    if (/\d+(?:枚|体)/.test(w)) return null;
    const f = w ? flt(cardOf(w)) : {};
    if (f.loose) return null;
    const d = /このクリーチャーの下/.test(m[3]) ? { to: "under", host: "self" } : dOf(m[3]);
    const all = m[2] === "すべて";
    const out = [{ k: "pick", from, n: 99, upTo: !all, may: !all || may(s), ...d, f, cond: w }];
    if (m[5]) {
      const r = rest2(m[5], ctx);
      if (!r) return null;
      out.push(...r);
    }
    return out;
  }
  // 「その中から1枚を墓地に置き、残りをランダムな順番で山札の下に置く」は本体＋norm で読む
  return null;
}
// 「残りを〜」の部分
function rest2(t0, ctx) {
  const t = t0.replace(/^(?:その後、)?/, "").replace(/。$/, "");
  let m;
  if ((m = t.match(/^(?:残り|残りのカード|それ以外(?:の(?:カード|\d+枚))?|他の\d+枚)を(?:すべて)?(?:、)?(シャッフルし(?:て|、))?(?:自分の)?(墓地に置|山札の(?:一番)?下に置|山札の(?:一番)?上に置|手札に加え|マナゾーンに置|山札に加え(?:て|、)シャッフル)(く|る|する)?$/))) {
    const d = m[2];
    if (/シャッフル/.test(d)) return [{ k: "rest", to: "deck", bottom: false, shuffle: true }, { k: "shuffle" }];
    return [{ k: "rest", ...dOf(d), shuffle: !!m[1], ordered: /山札/.test(d) }];
  }
  return null;
}

// ---- そのほか単発のもの ----
function misc(s, ctx) {
  let m;
  // 「その後、こうして引いた枚数と同じ数、自分の手札を捨てる」「引いた枚数より1枚少ない枚数、自分の手札を捨てる」「引いたカードの数と同じ枚数の手札を自分の山札の上に好きな順序で置く」
  if ((m = s.match(/^(?:その後、)?(?:こうして)?引いた(?:カードの数|枚数|カード|の)?(と同じ(?:枚数|数)|より1枚少ない枚数|1枚につき)、?(?:の)?(?:カードを、?)?(?:自分の)?手札(?:を1枚|を|から)?、?(?:自分の)?(?:好きな順序で)?(捨てる|山札の(?:一番)?(?:上|下)に(?:好きな順序で)?置く)。?$/))) {
    const per = { drawn: true, d: /少ない/.test(m[1]) ? -1 : 0 };
    const d = /捨て/.test(m[2]) ? { to: "grave" } : { to: "deck", bottom: /下/.test(m[2]) };
    return [{ k: "pick", from: "hand", n: 1, dynN: per, may: false, ...d, f: {}, cond: "" }];
  }
  // 手札を見せる（動かさない）：「自分の手札を2枚まで相手に見せてもよい」「自分の手札にある進化クリーチャーを好きな数見せる」「自分の手札から好きな枚数の呪文を見せてもよい」
  if ((m = s.match(/^(?:その後、)?自分の手札(?:にある|から)?、?(?:好きな(?:枚数|数)の)?(.*?)を、?(?:どれでも)?(好きな(?:枚数|数)|\d+(?:枚|体))?(まで)?(?:選び)?、?(?:相手に|すべてのプレイヤーに)?(?:見せ|表向きにし)(る|てもよい)。?$/))) {
    const w = m[1].replace(/^手札$/, "");
    if (/選ばせ|見ないで|見せず/.test(s)) return null;
    const f = w ? flt(cardOf(w)) : {};
    if (f.loose) return null;
    const n = !m[2] || /好きな/.test(m[2]) ? (/好きな/.test(s) ? 99 : 1) : parseInt(m[2], 10);
    return [{ k: "pick", from: "hand", n, upTo: n >= 99 || !!m[3], may: may(s) || n >= 99 || !!m[3] || /選び/.test(s), to: "reveal", f, cond: w }];
  }
  // 「自分の手札からサムライまたはクロスギアを1枚選び、見せる」
  if ((m = s.match(/^自分の手札から(.+?)を(\d+)枚選び、(?:相手に)?見せる。?$/))) {
    const f = flt(cardOf(m[1]));
    if (f.loose) return null;
    return [{ k: "pick", from: "hand", n: +m[2], may: true, to: "reveal", f, cond: m[1] }];
  }
  // 「そのカードのコストと同じ枚数のカードを引く」（見せたカード）
  if ((m = s.match(/^(?:そうしたら、)?その(?:見せた)?カードのコストと同じ枚数のカードを引(く|いてもよい)。?$/))) return [{ k: "draw", n: 1, per: "movedCost", may: may(s) }];
  // 「（自分のシールドが1枚でもあれば、）その中から1枚を裏向きのまま選び、自分の手札に加える」：裏向きで選べるのはシールド
  if (!ctx.src && (m = s.match(/^その中から(\d+)枚を裏向きのまま選び、(?:自分の)?手札に加える。?$/))) return [{ k: "pick", from: "shield", n: +m[1], may: false, to: "hand", f: {}, cond: "シールド" }];
  // 山札から探して選んだカードを、シャッフルしたあと山札の一番上に置く（選んだカードはいったん山札の上へ動かし、シャッフルはその下だけ）
  if ((m = s.match(/^自分の山札から、?(.+?)を探索し、1枚(?:を)?公開(してもよい|する|してから(?:自分の)?山札をシャッフルする)。?$/))) {
    const f = flt(cardOf(m[1]));
    if (f.loose) return null;
    ctx.kept = true;
    const out = [{ k: "pick", from: "deck", n: 1, upTo: false, may: true, to: "deck", bottom: false, f, cond: m[1] }];
    if (/シャッフル/.test(m[2])) out.push({ k: "shuffle", keepTop: "moved", ifPrev: true }, { k: "shuffle", elsePrev: true });
    return out;
  }
  if (ctx.src === "deck" && (m = s.match(/^その中から、?(.+?)を(\d+)(?:枚|体)(まで)?(?:選び、|選んで)?(?:表向きにし|相手に見せ)(てもよい|る)。?$/))) {
    const f = flt(cardOf(m[1]));
    if (f.loose) return null;
    ctx.kept = true;
    return [{ k: "pick", from: "deck", n: +m[2], upTo: !!m[3], may: true, to: "deck", bottom: false, f, cond: m[1] }];
  }
  if ((m = s.match(/^(?:その後、)?(?:自分の)?山札をシャッフルし(?:て)?、(?:公開した|選んだ|その|それら|もう1体)(?:カード|クリーチャー|ゴッド|呪文)?を(?:好きな順序で)?(?:山札の)?(?:一番)?上に(?:置く|戻す)。?$/))) {
    const sh = [{ k: "shuffle", keepTop: "moved", ifPrev: true }, { k: "shuffle", elsePrev: true }];
    if (ctx.kept) return sh;
    ctx.kept = true;
    const many = /それら/.test(s);
    return [{ k: "pick", from: "deck", n: many ? 99 : 1, upTo: many, may: true, to: "deck", bottom: false, f: {}, cond: "選んだカード" }, ...sh];
  }
  if (ctx.kept && /^(?:その後、)?公開したカードを(?:自分の)?山札の(?:一番)?上に置く。?$/.test(s)) return [{ k: "note", text: "公開したカードは山札の一番上にある" }];
  // 「自分の山札を見てもよい」「山札を見る」
  if (/^(?:自分の)?山札を見(る|てもよい)。?$/.test(s)) {
    ctx.src = "deck";
    return [{ k: "note", text: "自分の山札を見る" }];
  }
  // 「このようにして山札を見ていた場合、シャッフルする」「こうして山札を見たら、シャッフルする」
  if (/^(?:このようにして|こうして)(?:自分の)?山札を見(?:ていた場合|た場合|たら)、(?:山札を)?シャッフルする。?$/.test(s)) return [{ k: "shuffle" }];
  // 「自分の山札をシャッフルし、上から4枚を見る」「自分の山札をシャッフルし、その後、上から1枚目を見る」
  if ((m = s.match(/^自分の山札をシャッフルし、(?:その後、)?(?:自分の)?(?:山札の)?上から(\d+)枚(?:目)?を(?:見る|表向きにする)。?$/))) {
    ctx.src = "look";
    return [{ k: "shuffle" }, { k: "look", n: +m[1] }];
  }
  // 「自分の墓地を山札に加えてシャッフルし、その後、自分の山札の上から4枚を見る」
  if ((m = s.match(/^自分の墓地を山札に加えてシャッフルし、(?:その後、)?(?:自分の)?山札の上から(\d+)枚を見る。?$/))) {
    ctx.src = "look";
    return [{ k: "all", from: "grave", to: "deck", may: false, f: {} }, { k: "shuffle" }, { k: "look", n: +m[1] }];
  }
  // 「自分の山札の上から1枚目を見て、手札、マナゾーン、墓地のいずれかに置く」「自分の山札の上から1枚目を見て、手札に加えるかマナゾーンに置く」
  if ((m = s.match(/^自分の山札の上から1枚目を見て、(.+?)(?:のいずれかに置く|に加えるか(?:、)?(.+?)に置く)。?$/))) {
    const zs = (m[2] ? [m[1], m[2]] : m[1].split("、")).map((w) => ZONE[w.replace(/^自分の/, "")]);
    if (zs.some((z) => !z)) return null;
    ctx.src = "look";
    return [{ k: "look", n: 1 }, { k: "pick", from: "look", n: 1, may: false, to: zs[0], alt: zs[1], f: {}, cond: "" }, ...(zs[2] ? [{ k: "rest", to: zs[2], shuffle: false, elsePrev: true }] : [])];
  }
  // 「そのカードを自分の手札またはマナゾーンに加える」「そのカードを自分のマナゾーンに置くか、または新しいシールドとして〜」
  if (ctx.src && (m = s.match(/^(?:そのカード|それ)を(?:自分の)?(手札|マナゾーン)(?:または|か、?(?:または)?)(?:自分の)?(手札|マナゾーン|シールドゾーン)に(?:加え|置)(る|く)。?$/))) return [{ k: "pick", from: "look", n: 1, may: false, to: ZONE[m[1]], alt: ZONE[m[2]], f: {}, cond: "" }];
  // 「自分の手札がなければカードを1枚引く」
  if ((m = s.match(/^自分の手札がなければ、?カードを(\d+)枚引く。?$/))) return re(`自分の手札が0枚以下なら、カードを${m[1]}枚引く。`, ctx);
  // 「自分の手札が5枚より少なければ、5枚になるまでカードを引いてもよい」「5枚になるようカードを引く」「3枚になるまでカードを引いてもよい」
  if ((m = s.match(/^(?:自分の手札が(\d+)枚より少なければ、)?(\d+)枚になる(?:まで|よう(?:に)?)、?カードを引(く|いてもよい)。?$/))) return [{ k: "drawto", n: +m[2], may: may(s) }];
  // 「自分の墓地に呪文が3枚以上あればカードを1枚引いてもよい」（読点なし）
  if ((m = s.match(/^(.+?(?:あれば|なければ))(カードを.+)$/)) && !/、/.test(m[1])) return re(`${m[1]}、${m[2]}`, ctx);
  // 「カードを1枚引き、その後自分の手札を1枚捨てる」「自分の手札を1枚捨て、その後カードを1枚引く」
  if ((m = s.match(/^(.+?(?:引き|捨て))、その後、?(.+)$/))) return re(`${m[1]}、${m[2]}`, ctx);
  // 「自分の山札の上から1枚目をマナゾーンに置き、もう1枚を墓地に置く」「〜置き、その後さらにもう1枚を裏向きのまま〜シールドゾーンに置く」
  if ((m = s.match(/^自分の山札の上から1枚目を(?:自分の)?(マナゾーン|墓地|手札)に(?:置き|加え)、(?:その後)?(?:さらに)?もう1枚を(?:裏向きのまま、?)?(?:新しいシールドとして)?(?:自分の)?(マナゾーン|墓地|シールドゾーン|手札)に(?:置|加え)(く|る)。?$/))) return [{ k: "top", n: 1, up: m[1] === "墓地", tap: false, to: ZONE[m[1]], may: false }, { k: "top", n: 1, up: m[2] === "墓地", tap: false, to: ZONE[m[2]], may: false }];
  // 「自分の山札の上から、1枚目をシールド化し、次の1枚をマナゾーンに置き、さらにもう1枚を墓地に置く」
  if (/^自分の山札の上から、1枚目をシールド化し、次の1枚をマナゾーンに置き、さらにもう1枚を墓地に置く。?$/.test(s)) return [{ k: "top", n: 1, up: false, tap: false, to: "shield" }, { k: "top", n: 1, up: false, tap: false, to: "mana" }, { k: "top", n: 1, up: true, tap: false, to: "grave" }];
  // 「自分の山札の上からさらに2枚をマナゾーンに置く」「自分の山札の上からもう1枚マナゾーンに置く」「自分の山札の上からもう3枚墓地に置いてもよい」
  if ((m = s.match(/^(?:それがドラゴンなら、)?自分の山札の上から(?:さらに|もう)(?:もう)?(\d+)枚(?:を)?、?(?:自分の)?(マナゾーン|墓地)に置(く|いてもよい)。?$/))) return [{ k: "top", n: +m[1], up: m[2] === "墓地", tap: false, to: ZONE[m[2]], may: may(s) }];
  // 「自分の山札の一番下から5枚を墓地に置いてもよい」
  if ((m = s.match(/^自分の山札の一番下から(\d+)枚を墓地に置(く|いてもよい)。?$/))) return [{ k: "deckbot", n: +m[1], to: "grave", may: may(s) }];
  // 「自分の山札の上から1枚目を見せ、山札の一番下に置く」
  if (/^自分の山札の上から1枚目を(?:見せ|表向きにし)、山札の(?:一番)?下に置く。?$/.test(s)) return [{ k: "look", n: 1, open: true }, { k: "rest", to: "deck", bottom: true, shuffle: false }];
  // 「自分の山札の上から1枚目を表向きにし、それを手札に加える」
  if ((m = s.match(/^自分の山札の上から(\d+)枚(?:目)?を表向きにし、(?:それ|それら)を(?:自分の)?(手札に加え|マナゾーンに置|墓地に置)(る|く)。?$/))) return [{ k: "top", n: +m[1], up: true, tap: false, to: dOf(m[2]).to, may: false }];
  // 「自分の山札の上から3枚を墓地に置き、その後、その中から1枚を手札に戻す」
  if ((m = s.match(/^自分の山札の上から(\d+)枚を墓地に置き、(?:その後、)?その中から(.*?)(\d+)枚を手札に(?:戻|加え)(す|る|してもよい|てもよい)。?$/))) return [{ k: "look", n: +m[1] }, { k: "pick", from: "look", n: +m[3], may: may(s), to: "hand", f: m[2] ? flt(m[2]) : {}, cond: m[2] || "" }, { k: "rest", to: "grave", shuffle: false }];
  // 「自分の山札の上から2枚と、相手の山札の上から1枚を、それぞれのマナゾーンに置く」
  if ((m = s.match(/^自分の山札の上から(\d+)枚と、相手の山札の上から(\d+)枚を、それぞれのマナゾーンに置く。?$/))) return [{ k: "top", n: +m[1], up: false, tap: false, to: "mana", may: false }, { k: "oact", who: "top", zone: "deck", n: +m[2], may: false, to: "mana", f: {}, tapf: null, cond: "山札の上のカード", text: `相手は自身の山札の上から${m[2]}枚をマナゾーンに置く` }];
  // 「自分の山札の上から2枚をシールド化し、その後、自分のシールドを1つブレイクする」
  if ((m = s.match(/^自分の山札の上から(\d+)枚(?:目)?をシールド化し、(?:その後、)?(.+)$/))) {
    const r = re(m[2], ctx);
    return r ? [{ k: "top", n: +m[1], up: false, tap: false, to: "shield", may: false }, ...r] : null;
  }
  // 「自分の山札の上から1枚目を裏向きのまま自分のシールドに加え、相手のシールドを1枚見てから元の場所に戻す」は相手が絡むので本体へ
  return null;
}

function special(s, ctx) {
  return selfMove(s) || hyper(s) || castFrom(s) || until(s, ctx) || (ctx.until && afterUntil(s, ctx)) || counted(s, ctx) || shields(s, ctx) || zones(s, ctx) || among(s, ctx) || looked(s, ctx) || misc(s, ctx);
}

// ==== 担当 b（2回目）：残っていた「手で処理」の文 ====
// ほかの担当（a〜e）がどれも読めなかった文だけを読む（effects.js の parseSentence で最後に呼ぶ）
export function extra_b2(s0, ctx) {
  if (depth > 3) return null;
  depth++;
  try {
    const c = ctx || {};
    const s = String(s0 || "").replace(/[︎️]/g, "").trim();
    const r = b2(s, c) || b2(norm(s), c);
    if (!r) lastFull = s;
    return r;
  } catch (e) {
    if (globalThis.BDBG) console.error(e);
    return null;
  } finally {
    depth--;
  }
}
// 読めなかった直前の文（その文を分けた一部だけ読むと「そうでなければ」が抜けるので、一部は読まない）
let lastFull = "";
const isPiece = (s) => {
  const st = s.replace(/(?:る|す|く)?。?$/, "");
  return lastFull && lastFull !== s && lastFull.startsWith(st) && /^、(?:そうでなければ|それ以外|そうしなければ)/.test(lastFull.slice(st.length).replace(/^(?:え|し|き)/, ""));
};
// 直前にカードを動かした手順（top / pick / all）の行き先：「それが〜なら」「その中から」で、動かしたカードから選ぶ
function lastMove(ctx) {
  const st = (ctx.steps || []).filter((x) => x && x.k !== "note" && x.k !== "if" && x.k !== "ask");
  const x = st[st.length - 1];
  if (!x) return null;
  if ((x.k === "top" || x.k === "deckbot") && ["grave", "mana", "hand", "shield"].includes(x.to)) return { zone: x.to, n: x.n || 1 };
  if ((x.k === "pick" || x.k === "all") && ["grave", "mana", "hand"].includes(x.to)) return { zone: x.to, n: x.n || 1 };
  if (x.k === "pick" && x.from === "shield" && x.to === "view") return { zone: "shield", n: x.n || 1 };
  return null;
}
const ZW = { 手札: "hand", 墓地: "grave", マナゾーン: "mana", 超次元ゾーン: "hyper" };
// 出す・手札に加える…：文の終わりの動詞から行き先
function destOf(v) {
  if (/このクリーチャーの下に置/.test(v)) return { to: "under", host: "self" };
  if (/唱え|実行|使/.test(v)) return { to: "cast" };
  if (/超次元ゾーン/.test(v)) return { to: "hyper" };
  if (/手札/.test(v)) return { to: "hand" };
  if (/マナ/.test(v)) return { to: "mana", tap: /タップ/.test(v) };
  if (/墓地/.test(v)) return { to: "grave" };
  if (/シールド/.test(v)) return { to: "shield" };
  if (/山札の(?:一番)?下/.test(v)) return { to: "deck", bottom: true };
  if (/山札の(?:一番)?上/.test(v)) return { to: "deck", bottom: false };
  if (/出/.test(v)) return { to: "battle", tap: /タップ/.test(v) };
  return null;
}
// 条件の言葉（「コスト5以下の、メカまたはシノビのクリーチャー」「進化ではない、ドラゴンまたはヒューマノイド」など）
function flt2(w0) {
  let w = String(w0 || "")
    .replace(/^、/, "")
    .replace(/「([^」]+)」(?:付き|を持つ)、?/g, "【$1】")
    .replace(/(コスト\d+(?:以下|以上))の、/, "$1の")
    .replace(/^進化(?:では|で)ない、?/, "進化ではない")
    .replace(/コストが(\d+)(以下|以上)の/, "コスト$1$2の")
    .replace(/、$/, "");
  const kw = [];
  w = w.replace(/【([^】]+)】/g, (m0, k) => (kw.push(k), ""));
  // 「進化ではない、ドラゴンまたはヒューマノイド」：それぞれに「進化ではない」をつける
  const pre = (w.match(/^((?:コスト\d+(?:以下|以上)の)?(?:進化ではない)?(?:(?:光|水|闇|火|自然)の)?)/) || ["", ""])[1];
  const body = w.slice(pre.length);
  let f;
  if (/^[^、]+(?:、[^、]+)+のカード$/.test(w) && !pre) {
    // 「アンノウン、ゼニス、無色のカード」：どれか
    const fs = w.replace(/のカード$/, "").split("、").map((x) => flt(x));
    if (fs.some((x) => x.loose)) return { loose: true };
    return { any: fs };
  }
  if (pre && /または|と/.test(body) && !/のクリーチャー$|クリーチャー$/.test(body.split(/または|と/)[0])) {
    const tail = /のクリーチャー$/.test(body) ? "のクリーチャー" : "";
    const parts = body.replace(/のクリーチャー$/, "").split(/または|と/).filter(Boolean);
    const fs = parts.map((x) => flt(pre + x + tail));
    if (fs.some((x) => x.loose)) return { loose: true };
    f = { any: fs };
  } else f = flt(w || "カード");
  if (f.loose) return f;
  if (kw.length) f = { ...f, kw: kw[0] };
  return f;
}
function b2(s0, ctx) {
  const s = String(s0 || "").replace(/^(?:その後、|そうしたら、|さらに、)/, "").replace(/。$/, "").trim();
  let m;
  // 担当b 3回目：短い言い回し
  // 「カードを3枚引いてよい」（「引いてもよい」と同じ）
  if ((m = s.match(/^カードを(\d+)枚(まで)?引いてよい$/))) return [{ k: "draw", n: +m[1], may: true, upTo: !!m[2] }];
  // 「（バトルの後、）（バトルゾーンにある）このクリーチャーをアンタップしてもよい」
  if ((m = s.match(/^(?:バトルの後、)?(?:バトルゾーンにある)?このクリーチャーを(アンタップ|タップ)(する|してもよい)$/))) return [{ k: "tapself", tap: m[1] === "タップ", may: m[2] !== "する" }];
  // 「バトルゾーンにある、日向草以外の自分のクリーチャーをすべてアンタップする」
  if ((m = s.match(/^(?:バトルゾーンにある、?)?([゠-ヿー・一-鿿A-Za-z0-9]{2,16})以外の自分のクリーチャーをすべて(アンタップ|タップ)する$/)) && !/相手|自分|この|クリーチャー|文明|コスト/.test(m[1])) return [{ k: "tapall", zone: "battle", f: { type: "クリーチャー", notWord: m[1] }, cond: `${m[1]}以外のクリーチャー`, tap: m[2] === "タップ", may: false }];
  // 「（山札の上から1枚目を表向きにする。）それがドラゴンなら、このクリーチャーの下に重ねる」
  if (ctx.src === "look" && (m = s.match(/^それが(.+?)(?:なら|であれば)、このクリーチャーの下に(?:重ね|置)(る|く|てもよい|いてもよい)$/))) {
    const lk = (ctx.steps || []).filter((x) => x.k === "look").pop();
    const f = flt2(m[1]);
    if (lk && lk.n === 1 && !lk.per && !f.loose && !/相手|すべて|同じ|この|コスト/.test(m[1])) return [{ k: "pick", from: "look", n: 1, upTo: false, may: /もよい/.test(m[2]), to: "under", host: "self", f, cond: `${m[1]}（見たカード）` }, { k: "rest", to: "deck", bottom: false, shuffle: false }];
  }
  // 「選んだ呪文を、コストを支払わずに唱える」：直前に墓地に置いた（選んだ）呪文をすべて唱える
  if (/^選んだ呪文を、?コストを支払わずに(?:好きな順序で)?唱える$/.test(s)) {
    const lp = (ctx.steps || []).filter((x) => x.k !== "shuffle" && x.k !== "note").pop();
    if (lp && lp.k === "pick" && lp.to === "grave" && lp.f && lp.f.type === "呪文") return [{ k: "pick", from: "grave", n: 99, upTo: false, may: false, to: "cast", f: { type: "呪文" }, onlyMoved: true, cond: "選んだ呪文（いま墓地に置いたもの）" }];
  }
  // 「コスト3以下のクリーチャーを最大1体ずつ、自分の手札と墓地から出してもよい」
  if ((m = s.match(/^コスト(\d+)以下のクリーチャーを最大1体ずつ、自分の(手札|墓地|マナゾーン)と(手札|墓地|マナゾーン)から出してもよい$/)) && m[2] !== m[3]) {
    const f = { max: +m[1], type: "クリーチャー" };
    return [m[2], m[3]].map((z, zi) => ({ k: "pick", from: ZW[z], n: 1, upTo: true, may: true, to: "battle", tap: false, f, cond: `コスト${m[1]}以下のクリーチャー（${z}から）`, ...(zi ? { addMoved: true } : {}) /* 全カード点検 gc：ボジソワカ */ }));
  }
  // 「コストの合計が4以下になるように、好きな数の進化ではないクリーチャーを自分の手札からバトルゾーンに出す」
  if ((m = s.match(/^コストの合計が(\d+)以下になるように、好きな数の(進化ではない)?クリーチャーを自分の(手札|墓地)からバトルゾーンに出(す|してもよい)$/))) {
    const f = { type: "クリーチャー", ...(m[2] ? { noEvo: true } : {}) };
    return [{ k: "pick", from: ZW[m[3]], n: 99, upTo: true, may: true, to: "battle", tap: false, f, sumMax: +m[1], cond: `${m[2] || ""}クリーチャー（コストの合計${m[1]}以下）` }];
  }
  // 「バトルゾーンにある自分の他のタップされたクリーチャー1体につき1枚、カードを引いてもよい」
  if ((m = s.match(/^バトルゾーンにある自分の(他の)?(タップされた|タップしている|アンタップしている)クリーチャー1体につき1枚、カードを引(く|いてもよい)$/))) return [{ k: "draw", n: 1, per: { zone: "battle", f: { type: "クリーチャー" }, w: "クリーチャー", tapf: /^アンタップ/.test(m[2]) ? "untapped" : "tapped", other: !!m[1] }, may: m[3] !== "く" }];
  // ドラグハート・ウエポンは、出した時に効果のクリーチャーへ装備する（SoloPlay）ので、手順はいらない
  if (/^(?:それがウエポン(?:であれば|なら)、(?:この|自分の)クリーチャーに装備する|その中のウエポンはすべてこのクリーチャーに装備する|【WEAPONEQ】)$/.test(s)) return [{ k: "note", text: "（ウエポンは、出した時にクリーチャーへ装備します）" }];
  // 「ただし1より少なくならず、〜」「ただしコストは0以下にならない」：コストを少なくする効果の補足
  if (/^ただし、?(?:コストは)?(?:\d+より少なくなら|\d+以下になら|1より少なくならず)/.test(s)) return [{ k: "note", text: s }];
  // シビルカウント：シールドゾーンにある時に「S・トリガー」を得る能力（唱えた時の手順ではない）
  if (/^シビルカウント\d+[:：]この呪文が自分のシールドゾーンにあり、.+この呪文に「S・トリガー」を与える$/.test(s)) return [{ k: "note", text: "（シビルカウント：条件を満たしていればS・トリガーとして使える。シールドから使うときに確認）" }];
  // 自分の手札を相手に見ないで選ばせる → ランダムに選ぶ（一人回し・対戦とも）
  if ((m = s.match(/^(?:カードを(\d+)枚引き、)?自分の手札を、?(?:相手に)?(\d+)?枚?、?(?:相手に)?(?:見ないで|見せずに)(\d+)?枚?選ばせ、(?:それを)?(捨てる|好きな順序で山札の(?:一番)?下に置く|山札の(?:一番)?下に置く)$/))) {
    const n = +(m[2] || m[3] || 1);
    const out = m[1] ? [{ k: "draw", n: +m[1] }] : [];
    const d = /捨てる/.test(m[4]) ? { to: "grave" } : { to: "deck", bottom: true };
    out.push({ k: "all", from: "hand", ...d, rnd: n, f: {}, may: false, cond: `手札${n}枚（相手が見ないで選ぶ：ランダム）`, text: `自分の手札を${n}枚ランダムに${d.to === "grave" ? "捨てる" : "山札の下に置く"}` });
    return out;
  }
  // 封印：「このクリーチャーに封印を3つ付ける」「クリーチャーすべてに封印を1つ付ける」（自分のぶんと相手のぶん）
  if ((m = s.match(/^このクリーチャーに封印を(\d+)つ付ける$/))) return [{ k: "sealself", n: +m[1], text: s }];
  if ((m = s.match(/^クリーチャーすべてに封印を(\d+)つ付ける$/)))
    return [
      { k: "sealmine", n: +m[1], text: `自分のクリーチャーすべてに封印を${m[1]}つ付ける` },
      { k: "oseal", n: +m[1], text: `相手のクリーチャーすべてに封印を${m[1]}つ付ける` },
    ];
  // 覚醒：「その攻撃の後、このクリーチャーをコストの大きいほうに裏返す」
  if (/^その攻撃の後、このクリーチャーをコストの大きい(?:ほう|方)に裏返す$/.test(s)) return [{ k: "afteratk", to: "flip", text: s }];
  // クロス：「バトルゾーンにある自分の（サムライ・）クロスギアを1枚、コストを支払わずにこのクリーチャーにクロスしてもよい」「そのクロスギアをこのクリーチャーに、コストを支払わずにクロスする」
  if ((m = s.match(/^(?:バトルゾーンにある)?自分の(サムライ・)?クロスギア(?:を)?1枚(?:を)?、コストを支払わずにこのクリーチャーにクロス(する|してもよい)$/)))
    return [{ k: "pick", from: "battle", n: 1, upTo: true, may: true, to: "crossme", f: m[1] ? { any: [{ word: "サムライ・クロスギア" }, { word: "サムライ" }] , word: "クロスギア" } : { word: "クロスギア" }, cond: `${m[1] || ""}クロスギア（このクリーチャーにクロスする）` }];
  // 570：「バトルゾーンにある自分のクロスギアを1枚、コストを支払わずに自分のクリーチャー1体にクロスする」（フルスロット・サージェント）：クロスギアを選び、次にクリーチャーを選ぶ
  if ((m = s.match(/^(?:バトルゾーンにある)?自分のクロスギアを1枚、コストを支払わずに自分のクリーチャー1体にクロス(する|してもよい)$/)))
    return [
      { k: "pick", from: "battle", n: 1, upTo: m[1] !== "する", may: m[1] !== "する", to: "sel", f: { word: "クロスギア" }, cond: "クロスするクロスギア" },
      { k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "crossmoved", f: { type: "クリーチャー" }, cond: "クロスギアをクロスする自分のクリーチャー" },
    ];
  // 570：「自分のクロスギアを好きな枚数これにクロスする」（試作品 クロコギア：effects の cleanText で出た時に）
  if (/^自分のクロスギアを好きな(?:枚)?数、?(?:コストを支払わずに)?このクリーチャーにクロス(?:する|してもよい)$/.test(s)) return [{ k: "pick", from: "battle", n: 99, upTo: true, may: true, to: "crossme", f: { word: "クロスギア" }, cond: "このクリーチャーにクロスするクロスギア（好きな数）" }];
  if (/^そのクロスギアをこのクリーチャーに、?コストを支払わずにクロス(?:する|してもよい)$/.test(s)) {
    const lm = (ctx.steps || []).slice(-1)[0];
    if (lm && lm.k === "pick" && lm.to === "battle") return [{ k: "pick", from: "battle", n: 1, upTo: true, may: false, to: "crossme", f: { word: "クロスギア" }, onlyMoved: true, cond: "出したクロスギア（このクリーチャーにクロスする）" }];
  }
  // 進化：「このクリーチャーから進化できるコスト5以下のクリーチャーを1体、自分の手札からこの（クリーチャーの）上に置いてもよい」
  if ((m = s.match(/^(?:その中から、?)?(?:このクリーチャーから進化できる、?(コスト\d+以下の)?クリーチャー|(?:自分の手札から)?(コスト\d+以下の進化.+?)|名前に《([^》]+)》とあるクリーチャー)(?:を)?1(?:体|枚)(?:を)?、?(?:選び、)?(?:進化条件を無視して)?(?:自分の(手札|墓地)から)?(?:この(?:クリーチャーの)?上に置)(く|いてもよい)$/))) {
    let from = m[4] ? ZW[m[4]] : /手札から/.test(s) ? "hand" : null;
    if (/^その中から/.test(s)) from = ctx.src === "look" ? "look" : ctx.src === "deck" ? "deck" : null;
    if (!from) return null;
    const w = m[2] || (m[3] ? `名前に《${m[3]}》とあるクリーチャー` : `${m[1] || ""}進化クリーチャー`);
    const f = m[3] ? { name: m[3], type: "クリーチャー" } : flt2(w);
    if (f.loose) return null;
    if (/進化できる/.test(s) && !f.type) f.type = "進化";
    return [{ k: "pick", from, n: 1, upTo: true, may: m[5] !== "く", to: "battle", evoOnSrc: true, ...(/進化条件を無視して/.test(s) ? { evoAny: true } : {}) /* 46961 */, f, cond: `${w}（このクリーチャーの上に置く${/進化できる/.test(s) ? "：進化できるものを選ぶ" : ""}）` }];
  }
  // 山札から探して手札に加えたカードを使う：「自分の山札をシャッフルし、その後、そのカードを自分の手札からコストを支払わずに使う」
  if (/^自分の山札をシャッフルし、(?:その後、)?そのカードを自分の手札からコストを支払わずに使う$/.test(s))
    return [{ k: "shuffle" }, { k: "pick", from: "hand", n: 1, upTo: true, may: false, to: "cast", f: {}, onlyMoved: true, ifPrev: true, cond: "手札に加えたカード（コストを支払わずに使う）" }];
  // 見ているカードの残り：「それ以外のカードを好きな順序で自分の山札の一番下に置く」
  if (ctx.src === "look" && (m = s.match(/^それ以外のカードを(?:好きな順序で)?(?:自分の)?(山札の(?:一番)?下に置く|墓地に置く)$/))) return [{ k: "rest", ...destOf(m[1]), shuffle: false, ordered: /山札/.test(m[1]) }];
  // 「バトルゾーンにある自分のグレートメカオーと同じ数だけ、自分の山札の上にあるカードを見る」
  if ((m = s.match(/^バトルゾーンにある自分の(.+?)と同じ数だけ、自分の山札の上にあるカードを見る$/))) {
    const f = flt(m[1]);
    if (f.loose) return null;
    ctx.src = "look";
    return [{ k: "look", n: 1, per: { zone: "battle", f, w: m[1], tapf: null, other: false } }];
  }
  // 「それがXなら、（自分の墓地から）出す／手札に加える」：直前に山札の上から動かしたカード
  if ((m = s.match(/^(?:それ|そのカード)が(.+?)(?:であれば|ならば|なら)、?(?:自分の(墓地|マナゾーン)から)?(?:バトルゾーンに)?(出(?:す|してもよい|し)|手札に(?:加え|戻)(?:る|す|てもよい|してもよい|し)?)(?:、(?:そうでなければ|それ以外なら)、?(.+))?$/))) {
    if (isPiece(s)) return null;
    const lm = lastMove(ctx);
    if (!lm || lm.n !== 1 || ctx.src === "look") return null;
    if (m[2] && ZW[m[2]] !== lm.zone) return null;
    const f = flt2(m[1]);
    if (f.loose || /すべて|同じ|この/.test(m[1])) return null;
    const d = destOf(m[3]);
    if (!d || d.to === lm.zone) return null;
    if (/(?:し|加え|戻)$/.test(m[3]) !== !!m[4]) return null;
    const out = [{ k: "pick", from: lm.zone, n: 1, upTo: true, may: /てもよい/.test(m[3]), ...d, f, onlyMoved: true, cond: `${m[1]}（いま${lm.zone === "grave" ? "墓地" : lm.zone === "mana" ? "マナゾーン" : "手札"}に置いたカード）` }];
    if (m[4]) {
      // 「そうでなければ B」：選ばなかった（条件に合わなかった）ときだけ
      const e = re(m[4].endsWith("。") ? m[4] : m[4] + "。", ctx);
      if (!e || e.some((x) => x.k === "manual" || x.k === "opp")) return null;
      out[0].elseIfNone = true;
      out.push(...e.map((x) => ({ ...x, elsePrev: true })));
    }
    return out;
  }
  // 「その3枚の中から」「そのうちの1枚を」→「その中から」
  if ((m = s.match(/^(?:その\d+枚の中から|そのうちの)(.+)$/)) && !/、(?:他|残り)の/.test(s)) {
    const r = among2("その中から" + m[1], ctx);
    if (r) return r;
  }
  // 「（自分の山札の）上から3枚を表向きにし、その中の呪文をすべて、このクリーチャーの下に置く」「上から10枚を表向きにし、その中から〜をすべて出す」
  if ((m = s.match(/^(?:自分の山札の)?上から(\d+)枚を(表向きにし|見て|すべてのプレイヤーに見せ)、(その中(?:の|から).+)$/))) {
    const c2 = { ...ctx, src: "look" };
    const r = among2(m[3].replace(/^その中の/, "その中から"), c2);
    if (r) {
      ctx.src = "look";
      return [{ k: "look", n: +m[1], ...(/見て/.test(m[2]) ? {} : { open: true }) }, ...r];
    }
  }
  // 「バトルゾーンにある自分のクリーチャーの数と同じ枚数のカードを自分の山札の上から表向きにする」
  if ((m = s.match(/^バトルゾーンにある自分の(.+?)の数と同じ枚数(?:の)?(?:カードを)?、?自分の山札の上から(?:カードを)?(表向きにする|見る)$/))) {
    const f = flt(m[1]);
    if (f.loose) return null;
    ctx.src = "look";
    return [{ k: "look", n: 1, per: { zone: "battle", f, w: m[1], tapf: null, other: false }, ...(/表向き/.test(m[2]) ? { open: true } : {}) }];
  }
  // 「その後、自分の山札の上から3枚を、このクリーチャーの下に置く」：表向きで下に置く（topunder）
  if ((m = s.match(/^自分の山札の上から(\d+)枚を、?このクリーチャーの下に置く$/))) return [{ k: "topunder", n: +m[1] }];
  // 「見ているカード（の残り）を〜」：前の文で見ているとき
  if (ctx.src === "look" && (m = s.match(/^残りを(?:シャッフルして)?(?:自分の)?(墓地に置く|マナゾーンに置く|山札の(?:一番)?下に置く)$/))) return [{ k: "rest", ...destOf(m[1]), shuffle: /シャッフル/.test(s), ordered: false }];
  // 「その中から1体選び、自分の墓地に置く」：「バトルゾーンに自分のクリーチャーが1体でもあれば、」の続き
  if (/^その中から1体選び、自分の墓地に置く$/.test(s)) {
    // この文はこのカード（いけにえの鎖）だけ。前の「〜が1体でもあれば、」は条件の手順になっている
    if (!ctx.src && !lastMove(ctx)) return [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "grave", f: { type: "クリーチャー" }, cond: "自分のクリーチャー" }];
  }
  // 「（自分のシールドが1枚でもあれば、）その中から裏向きのまま1枚選び、自分の墓地に置く」：見ないで選ぶ
  if (/^その中から裏向きのまま1枚選び、自分の墓地に置く$/.test(s)) {
    if (!ctx.src && !lastMove(ctx)) return [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "grave", downOnly: false, f: {}, cond: "シールド（裏向きのまま選ぶ）" }];
  }
  // 「その後、コスト7以下のドラゴン・クリーチャーを1体、自分の山札の上または超次元ゾーンから出してもよい」（山札の上を1枚見た後）
  if (ctx.src === "look" && (m = s.match(/^(.+?)を1体、自分の山札の上または超次元ゾーンから出(す|してもよい)$/))) {
    const f = flt2(m[1]);
    if (f.loose) return null;
    return [{ k: "pick", from: "look", from2: "hyper", n: 1, upTo: true, may: m[2] !== "す", to: "battle", f, cond: `${m[1]}（山札の上または超次元ゾーンから）` }, { k: "rest", to: "deck", bottom: false, shuffle: false }];
  }
  // 「闇のクリーチャー1体と闇の進化クリーチャー1体を墓地から手札に戻してもよい」「闇のクリーチャー1枚を手札に戻してもよい」（山札の上から墓地に置いた後）
  if ((m = s.match(/^(.+?)(\d+)(?:体|枚)(?:と(.+?)(\d+)(?:体|枚))?を(?:自分の)?(?:墓地から)?手札に戻(す|してもよい)$/)) && !/[、相そこ]/.test(m[1]) && (/墓地から/.test(s) || (lastMove(ctx) || {}).zone === "grave")) {
    const out = [{ k: "pick", from: "grave", n: +m[2], upTo: true, may: true, to: "hand", f: flt2(m[1]), cond: m[1] }];
    if (m[3]) out.push({ k: "pick", from: "grave", n: +m[4], upTo: true, may: true, to: "hand", f: flt2(m[3]), cond: m[3] });
    if (out.some((x) => x.f.loose)) return null;
    return out;
  }
  // 「バトルゾーンまたはマナゾーンにある自分の多色カード1枚をアンタップしてもよい」
  if ((m = s.match(/^バトルゾーンまたはマナゾーンにある自分の(.+?)(\d+)枚をアンタップ(する|してもよい)$/))) {
    const f = flt2(m[1]);
    if (f.loose) return null;
    return [{ k: "pick", from: "battle", from2: "mana", n: +m[2], upTo: true, may: m[3] !== "する", to: "untap", tapf: "tapped", f, cond: `${m[1]}（タップしているもの）` }];
  }
  // 「自分の手札を1枚、表向きでこのクリーチャーの下に置いてもよい」
  if ((m = s.match(/^自分の手札を(\d+)枚、?(?:表向きで)?このクリーチャーの下に置(く|いてもよい)$/))) return [{ k: "pick", from: "hand", n: +m[1], upTo: m[2] !== "く", may: m[2] !== "く", to: "under", host: "self", f: {}, cond: "" }];
  // 「自分の手札から好きな数のオリジン・クリーチャーをコストの合計が6以下になるように選び、バトルゾーンに出す」
  if ((m = s.match(/^自分の手札から好きな数の(.+?)をコストの合計が(\d+)以下になるように選び、(?:バトルゾーンに)?出(す|してもよい)$/))) {
    const f = flt2(m[1]);
    if (f.loose) return null;
    return [{ k: "pick", from: "hand", n: 99, upTo: true, may: true, to: "battle", f, sumMax: +m[2], cond: `${m[1]}（コストの合計${m[2]}以下）` }];
  }
  // 「進化ではないデーモン・コマンド・クリーチャーと進化デーモン・コマンド・クリーチャーを1体ずつ、自分のマナゾーンから出す」
  if ((m = s.match(/^(.+?)と(.+?)を1体ずつ、自分の(マナゾーン|墓地|手札)から出(す|してもよい)$/))) {
    const out = [m[1], m[2]].map((w) => ({ k: "pick", from: ZW[m[3]], n: 1, upTo: true, may: m[4] !== "す", to: "battle", f: flt2(w), cond: w }));
    if (out.some((x) => x.f.loose)) return null;
    return out;
  }
  // 「自分のマナゾーンにある呪文をその枚数まで選び、手札に戻す」（直前に動かした枚数）
  if ((m = s.match(/^自分の(マナゾーン|墓地)にある(.+?)をその枚数まで選び、手札に戻す$/))) {
    const f = flt2(m[2]);
    if (f.loose) return null;
    return [{ k: "pick", from: ZW[m[1]], n: 1, dynN: MOVED, upTo: true, may: false, to: "hand", f, cond: `${m[2]}（動かした枚数まで）` }];
  }
  // 「戻した呪文の中から「ナイト・マジック」を持つ呪文を1枚、コストを支払わずに唱えてもよい」
  if ((m = s.match(/^戻した(?:呪文|カード)の中から(.+?)を1枚、コストを支払わずに唱え(る|てもよい)$/))) {
    const f = flt2(m[1]);
    if (f.loose) return null;
    return [{ k: "pick", from: "hand", n: 1, upTo: true, may: m[2] !== "る", to: "cast", f, onlyMoved: true, cond: `${m[1]}（手札に戻したもの）` }];
  }
  if (/^その(?:中|うち)から/.test(s)) {
    const r = among2(s, ctx);
    if (r) return r;
  }
  // 各プレイヤーが山札・手札を入れ替えた後の「それぞれ（カードを）5枚引く」
  if ((m = s.match(/^それぞれ、?(?:カードを)?(\d+)枚(まで)?(?:カードを)?引(く|いてもよい)$/))) {
    const upTo = !!m[2] || m[3] !== "く";
    const dr = { k: "draw", n: +m[1], ...(upTo ? { upTo: true, may: true } : {}) };
    return [dr, { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [{ ...dr, may: !!upTo, upTo: !!upTo }], f: {}, tapf: null, cond: "", text: `相手もカードを${m[1]}枚${upTo ? "まで" : ""}引く` }]; // 担当 常在2：相手の画面で引く
  }
  return null;
}

// 「残りを〜」（rest2 の前に言い回しをそろえる）
function rest3(t, ctx) {
  const u = String(t || "")
    .replace(/(?:好きな|ランダムな)(?:順序|順番)で、?/g, "")
    .replace(/山札の(一番)?(上|下)に戻(す|し)/g, (m0, a, b) => `山札の${a || ""}${b}に置く`)
    .replace(/^(?:その後、)?(?:残りの(?:カード|\d+枚)|それ以外の(?:カード|\d+枚)?)(?:を)?/, "残りを")
    .replace(/^残りをすべて/, "残りを")
    .replace(/墓地に戻す/, "墓地に置く");
  return rest2(u, ctx);
}
// 「その中から〜」：見ているカード（または直前に動かしたカード）から選ぶ
function among2(s, ctx) {
  let from = ctx.src === "deck" ? "deck" : ctx.src === "shield" ? "shield" : ctx.src === "look" ? "look" : null;
  let only = false;
  if (!from) {
    const lm = lastMove(ctx);
    if (!lm) return null;
    from = lm.zone;
    only = true;
  }
  const base = { k: "pick", from, ...(only ? { onlyMoved: true } : {}) };
  let m;
  // 「その中から《A》《B》いずれか、あるいは両方を1枚ずつ、バトルゾーンに出してもよい」「その中から《A》、《B》、《C》のいずれかを1体選び、バトルゾーンに出してもよい」
  if ((m = s.match(/^その中から((?:《[^》]+》、?)+)(?:いずれか、あるいは両方を1枚ずつ|のいずれかを1(?:体|枚)選び)、?(?:バトルゾーンに)?(出(?:す|してもよい)|手札に加え(?:る|てもよい))$/))) {
    const names = [...m[1].matchAll(/《([^》]+)》/g)].map((x) => x[1]);
    const d = destOf(m[2]);
    if (/両方/.test(s)) return names.map((n) => ({ ...base, n: 1, upTo: true, may: true, ...d, f: { name: n }, cond: `《${n}》` }));
    return [{ ...base, n: 1, upTo: true, may: true, ...d, f: { any: names.map((n) => ({ name: n })) }, cond: names.map((n) => `《${n}》`).join("・") }];
  }
  // 「その中から1枚をタップしてマナゾーンに、もう1枚を墓地に置く」「その中から2枚をマナゾーンに、残りを墓地に置く」「1枚をマナゾーンに、1枚を山札の一番上に置き、残りを〜」
  if ((m = s.match(/^その中から(\d+)枚を(タップして)?(マナゾーン|手札|墓地|山札の(?:一番)?上|山札の(?:一番)?下)に、(?:(もう|他の)?(\d+)枚|(残り))を(タップして)?(マナゾーン|手札|墓地|山札の(?:一番)?上|山札の(?:一番)?下)に(?:置|加え)(?:く|る|き|え)(?:、(.+))?$/))) {
    const d1 = destOf(m[3] + (m[2] ? "タップ" : "") + "に置く");
    const d2 = destOf(m[8] + (m[7] ? "タップ" : "") + "に置く");
    if (!d1 || !d2) return null;
    const out = [{ ...base, n: +m[1], upTo: false, may: false, ...d1, f: {}, cond: "" }];
    if (m[6]) out.push({ k: "rest", ...d2, shuffle: false, ordered: d2.to === "deck" });
    else {
      out.push({ ...base, n: +m[5], upTo: false, may: false, ...d2, f: {}, cond: "" });
      if (m[9]) {
        const r = rest3(m[9], ctx);
        if (!r) return null;
        out.push(...r);
      }
    }
    if (from !== "look" && out.some((x) => x.k === "rest")) return null;
    return out;
  }
  // 「その中から好きな枚数を山札の上に戻し、残りを山札の下に戻す」
  if ((m = s.match(/^その中から好きな(?:枚数|数)を(?:好きな順序で)?山札の上に戻し、残りを(?:好きな順序で)?山札の(?:一番)?下に戻す$/)) && from === "look")
    return [{ ...base, n: 99, upTo: true, may: true, to: "deck", bottom: false, f: {}, cond: "山札の上に戻すカード（残りは下へ）" }, { k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true }];
  // 「その中から、クリーチャーを1体、呪文を1枚、クロスギアを1枚、城を1枚、手札に加えてもよい」
  if ((m = s.match(/^その中から、?((?:[^、を]+を\d+(?:体|枚|つ)、)+)(手札に加え)(る|てもよい)$/))) {
    const items = m[1].split("、").filter(Boolean).map((x) => x.match(/^(.+?)を(\d+)(?:体|枚|つ)$/));
    if (items.some((x) => !x)) return null;
    const out = items.map((x) => ({ ...base, n: +x[2], upTo: true, may: true, to: "hand", f: flt2(x[1]), cond: x[1] }));
    if (out.some((x) => x.f.loose)) return null;
    return out;
  }
  // 「その中からパワー6000以上のクリーチャーを1体と、パワー5000以下のクリーチャーを1体手札に加え、残りを〜」
  if ((m = s.match(/^その中から(.+?)を(\d+)(?:体|枚)と、(.+?)を(\d+)(?:体|枚)、?(手札に加え)(?:る|、(.+))$/))) {
    const out = [
      { ...base, n: +m[2], upTo: true, may: false, to: "hand", f: flt2(m[1]), cond: m[1] },
      { ...base, n: +m[4], upTo: true, may: false, to: "hand", f: flt2(m[3]), cond: m[3] },
    ];
    if (out.some((x) => x.f.loose)) return null;
    if (m[6]) {
      const r = rest3(m[6], ctx);
      if (!r) return null;
      out.push(...r);
    }
    return out;
  }
  // 「その中からドラゴン、ドラゴン以外のクリーチャー、または呪文をそれぞれ1枚ずつ、好きな組み合わせで自分の手札に加えてもよい」
  if ((m = s.match(/^その中から、?(.+?)を(?:それぞれ)?(\d+)(?:枚|体)ずつ、?(?:好きな組み合わせで)?(?:選び、)?(?:自分の)?(手札に加え|バトルゾーンに出|出)(る|てもよい|す|してもよい|し(?=、))(?:、(.+))?$/))) {
    const items = m[1].split(/、または|、|または/).map((x) => x.trim().replace(/以外の/, "ではない")).filter(Boolean);
    if (items.length < 2) return null;
    const pre = (items[0].match(/^((?:進化(?:では|で)ない)?(?:コスト\d+(?:以下|以上)の)?)/) || ["", ""])[1];
    const d = destOf(m[3]);
    const w2 = (w, i) => (i && pre && !w.startsWith(pre) ? pre + w : w);
    const out = items.map((w, i) => ({ ...base, n: +m[2], upTo: true, may: true, ...d, f: flt2(w2(w, i)), cond: w2(w, i) }));
    if (out.some((x) => x.f.loose)) return null;
    if (m[5]) {
      const r = rest3(m[5], ctx);
      if (!r) return null;
      out.push(...r);
    }
    return out;
  }
  // 「その中から好きな枚数の多色クリーチャーをコストを支払わずに出し、好きな枚数の多色呪文をコストを支払わずに唱える」
  if ((m = s.match(/^その中から好きな(?:枚数|数)の(.+?)を(?:コストを支払わずに)?出し、好きな(?:枚数|数)の(.+?)を(?:コストを支払わずに)?唱え(る|てもよい)$/))) {
    const out = [
      { ...base, n: 99, upTo: true, may: true, to: "battle", f: flt2(m[1]), cond: m[1] },
      { ...base, n: 99, upTo: true, may: true, to: "cast", f: flt2(m[2]), cond: m[2] },
    ];
    if (out.some((x) => x.f.loose)) return null;
    return out;
  }
  // 「その中から（「S・トリガー」付き）呪文を1枚選び、山札をシャッフルした後（してから）、その呪文をコストを支払わずに唱える」：選んだカードをいったん見ているカードへ、シャッフルしてから使う
  if (from === "deck" && (m = s.match(/^その中から、?(.+?)を1枚選び、山札をシャッフル(?:した後|してから)、?(?:その(?:呪文|クロスギア)を)?コストを支払わずに(?:その(?:呪文|クロスギア)を)?(唱え|ジェネレートし)(る|てもよい)$/))) {
    const f = flt2(m[1]);
    if (f.loose) return null;
    const mv = m[3] === "てもよい";
    return [
      { k: "pick", from: "deck", n: 1, upTo: true, may: mv, to: "look", f, cond: `${m[1]}（シャッフルしてからコストを支払わずに使う）` },
      { k: "shuffle" },
      { k: "pick", from: "look", n: 1, upTo: true, may: false, to: "cast", f: {}, ifPrev: true, cond: `選んだ${m[1]}（コストを支払わずに使う）` },
    ];
  }
  // 「その中から、コストの合計が4以下になるよう、好きな数の光または闇の呪文を選び、自分の墓地に置いてもよい」
  if ((m = s.match(/^その中から、?コストの合計が(\d+)以下になる(?:よう|ように)、?好きな(?:数|枚数)の(.+?)を選び、(?:自分の)?(墓地に置|手札に加え|出)(く|る|す|いてもよい|てもよい|してもよい)$/))) {
    const f = flt2(m[2]);
    if (f.loose) return null;
    return [{ ...base, n: 99, upTo: true, may: true, ...destOf(m[3]), f, sumMax: +m[1], cond: `${m[2]}（コストの合計${m[1]}以下）` }];
  }
  // 一般形：「その中から（条件）を N体（まで／好きな数／すべて）、（コストの合計がS以下になるように）〜に出す／手札に加える／唱える」
  m = null;
  {
    // 「その中から、光または水のコスト5以下の呪文1枚をコストを支払わずに唱えてもよい」「その中から名前に《ルピア》とある〜クリーチャー1枚を出してもよい」
    const m2 = s.match(/^その中から、?(.+?)(\d+)(体|枚|つ)を、?(?:自分の)?(コストを支払わずに(?:唱え|実行し|使)|(?:タップして)?(?:バトルゾーンに)?出|手札に(?:加え|戻))(る|す|てもよい|してもよい|う|ってもよい)(?:、(.+))?$/);
    if (m2) m = [m2[0], m2[1], null, m2[2] + m2[3], null, m2[4], m2[5], m2[6]];
  }
  if (!m) m = s.match(/^その中から、?(?:好きな(?:枚数|数)の、?)?(.+?)を、?(?:コストの合計が(\d+)以下になる(?:よう|ように)、?)?((?:\d+(?:体|枚|つ)(?:まで)?)|好きな(?:枚数|数)|すべて)?、?(?:コストの合計が(\d+)以下になる(?:よう|ように)(?:に)?、?)?(?:選び、|選んで|選んで相手に見せ、|表向きにし、)?(?:自分の)?(コストを支払わずに(?:唱え|実行し|召喚し|使)|(?:タップして|タップ状態で)?(?:バトルゾーンに)?出|手札に(?:加え|戻)|墓地に置|超次元ゾーンに置|このクリーチャーの下に置)(る|す|く|てもよい|してもよい|いてもよい|う|ってもよい|(?:し|き|え|)(?=、))(?:、(.+))?$/);
  if (m) {
    let w = m[1].replace(/、$/, "");
    const wn = w.match(/^(\d+)(?:枚|体)$/);
    if (wn && !m[3]) {
      w = "カード";
      m = [...m];
      m[3] = wn[1] + "枚";
    }
    if (/相手|それと同じ|この(?:クリーチャー|呪文)|召喚した|選んだ|異なる|最大マナ|リンク|ソウル|ずつ|と同じ|各文明|\d+(?:体|枚)/.test(w)) return null;
    const sum = +(m[2] || m[4] || 0);
    const q = m[3] || "";
    const all = q === "すべて";
    const many = all || /好きな/.test(q) || /好きな(?:枚数|数)の/.test(s.slice(0, 12));
    const nm = q.match(/^(\d+)/);
    const n = many ? 99 : nm ? +nm[1] : sum ? 99 : 1;
    const upTo = !all && (many || /まで/.test(q) || !!sum || /てもよい|ってもよい/.test(m[6]));
    const mayv = /てもよい|ってもよい/.test(m[6]) || (many && !all);
    const d = destOf(m[5] + (/タップ/.test(m[5]) ? "タップ" : ""));
    if (!d) return null;
    const f = flt2(w.replace(/^好きな(?:枚数|数)の、?/, ""));
    if (f.loose) return null;
    const out =
      all && !mayv && !sum && d.to !== "cast"
        ? [{ k: "all", from, ...(only ? { onlyMoved: true } : {}), ...d, f, may: false, cond: w, ...(d.to === "battle" ? { etb: true } : {}) }]
        : [{ ...base, n, upTo: upTo || all, may: mayv, ...d, f, cond: w + (sum ? `（コストの合計${sum}以下）` : ""), ...(sum ? { sumMax: sum } : {}) }];
    if (m[7]) {
      const r = rest3(m[7], ctx);
      if (!r) return null;
      out.push(...r);
    }
    if (from !== "look" && out.some((x) => x.k === "rest")) return null;
    return out;
  }
  return null;
}
