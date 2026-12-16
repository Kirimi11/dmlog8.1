// CPU対戦（実験）：CPUの質問への答え（自由な文）を読み取る
// 1つの答えから、カード名・理由（色が必要・この対戦では使わない・同じカードが多い・あとで使う・組み合わせ・切り札・守り・序盤に使う…）・
// 条件（ターン・相手のデッキのタイプ・手札・シールドなど。cpuPolicy.js の condsIn）・強さの言葉（いつも・ときどき・なるべく）を取り出す。
// カードの話でない所は parsePolicy で考え方（方針）として読み、読めなかった所は unknown に残す。
import { normText, condsIn, parsePolicy, cardTags, condOk, TAG_LABEL } from "./cpuPolicy.js";
import { civsOf } from "./deckrules.js";

// ---- カード名を文の中から見つける ----
const HEAD_STOP = /^(ドラゴン|クリーチャー|スペル|シールド|ブロッカー|カード|デッキ|マナ|スーパー|ハイパー|ザ|ミラクル)$/;
export const aliasOf = (n) => {
  const out = new Set();
  String(n)
    .split("／")
    .forEach((f) => {
      const t = f.trim();
      if (t.length >= 2) out.add(t);
      const sp = t.split(/[\s　]+/).pop();
      if (sp && sp.length >= 3) out.add(sp);
      // 「アクア・ハルカス」→「ハルカス」
      const dot = t.split("・").pop();
      if (dot && dot.length >= 3) out.add(dot);
      // 「ハンプティ・ルピア」→「ハンプティ」（名前の前の部分だけで呼ぶことも多い。「ドラゴン」などのふつうの言葉は除く）
      [t, sp].forEach((x) => {
        const head = x && x.includes("・") ? x.split("・")[0].trim() : "";
        if (head.length >= 3 && !/\s/.test(head) && !HEAD_STOP.test(head)) out.add(head);
      });
    });
  return [...out];
};
export function findCardsIn(text, cards) {
  const t = String(text || "");
  const hit = [];
  const cs = [...new Set(cards || [])].filter(Boolean);
  // 長い呼び名から順に文に当てて、当たった所は使ったことにする
  // （「アリスの突撃インタビュー」の中の「アリス」や、《アリス・ルピア》の中の「ルピア」で、別のカードを拾わない）
  const pairs = cs.flatMap((n) => aliasOf(n).map((a) => [n, a])).sort((x, y) => y[1].length - x[1].length);
  const used = new Array(t.length).fill(false);
  const spans = [];
  pairs.forEach(([n, a]) => {
    for (let i = t.indexOf(a); i >= 0; i = t.indexOf(a, i + 1)) {
      // 同じ呼び名がほかのカードにもある（「ルピア」だけ書いた）ときは、同じ所で両方を拾う
      const same = spans.some((x) => x[0] === i && x[1] === i + a.length);
      if (!same && used.slice(i, i + a.length).some(Boolean)) continue;
      if (!hit.includes(n)) hit.push(n);
      if (!same) spans.push([i, i + a.length]);
      for (let k = i; k < i + a.length; k++) used[k] = true;
    }
  });
  return cs.filter((n) => hit.includes(n));
}

// ---- カードについての理由 ----
// 順番に意味がある（「マナに置かない」は「マナに置く」より先に見る）
export const REASONS = [
  ["miss", /ミス|間違|まちが|うっかり|なんとなく|適当/],
  ["nomana", /マナに(?:は)?(?:置|おい|し)(?:かな|ちゃだめ|ちゃダメ|てはいけな|ないで|ない(?:ほう|方))|置かない(?:ほう|方|で)|置くべきじゃ|置いちゃだめ|もったいな/],
  ["civ", /色|文明|多色|タッチ/],
  ["dup", /2枚|二枚|かぶ|ダブ|重な|何枚も|複数|被っ/],
  ["nouse", /使わな|使えな|いらな|要らな|不要|出番がな|腐|役に立たな|刺さらな|意味がな|弱い/],
  ["combo", /コンボ|組み合わせ|一緒に|セットで|と合わせ|揃え|そろえ/],
  ["fin", /切り札|とどめ|フィニッシ|決め手|勝ち筋/],
  ["def", /受け|守|トリガー|ブロッカー|防御/],
  ["draw", /ドロー|引け|引く|ブースト|加速|増や/],
  ["early", /序盤に|早め|早く|初動|最初に|すぐ出|すぐ使/],
  ["late", /遅め|後半に|終盤に|あとで出|後で出|あとで使|後で使/],
  ["keep", /残|温存|とって|取って|大事|大切|手札に(?:置|持)/],
  ["mana", /マナ(?:に|へ)?(?:置|おい|チャージ|でいい|要員|に|へ)|(?:置く|置いて)(?:べき|ほう|方|のが|ので)/],
  ["right", /正し|正解|よかった|良かった|べき|がいい|が良い|でいい|で合って|でok/i],
  ["use", /使う|使って|使いたい|出す|出して|出したい|唱え|召喚/],
];
// マナに置くのに向いている理由・向いていない理由
export const POS = ["civ", "dup", "nouse", "mana", "right"];
export const NEG = ["nomana", "combo", "fin", "def", "draw", "early", "late", "keep", "use"];
// 強さの言葉 [正規表現, 強さ, 表示]
const DEG = [
  [/いつも|必ず|絶対|ぜったい|毎回|常に/, 1.5, "いつも"],
  [/たまに|時々|ときどき|場合による|場合も|ことも/, 0.5, "ときどき"],
  [/どちらかと|どっちかというと|なるべく|できれば|ほうがいい|方がいい|ほうが良|方が良|気味/, 0.8, "なるべく"],
];
export function degreeOf(s) {
  const d = DEG.find(([re]) => re.test(s));
  return d ? { w: d[1], deg: d[2] } : { w: 1, deg: "" };
}
export function reasonsOf(s) {
  const t = normText(s);
  const rs = REASONS.filter(([, re]) => re.test(t)).map(([k]) => k);
  // 打ち消し合うもの
  if (rs.includes("nomana")) return rs.filter((r) => r !== "mana" && r !== "right");
  if (rs.includes("nouse")) return rs.filter((r) => r !== "use");
  if (rs.includes("late")) return rs.filter((r) => r !== "use" && r !== "keep");
  return rs;
}
// 方針として読める「カードの種類の考え方」（これがあればカードの話ではなく考え方として読む）
const GEN_ACTS = ["chargeKind", "use", "removal", "fin", "keepBlk", "aim", "order", "lethal", "extra", "blk", "hand"];

// text を読む。opts.cards：カード名の候補、opts.card：質問のカード（カード名がない文はこのカードの話として読む。なければ読まない）
// → { parts: [{ n, rs, w, deg, cond, text }], policies: [parsePolicy の items], unknown: [読めなかった文], loose: [見分けられない条件], any: 「どれでもいい」 }
export function readAnswer(text, opts = {}) {
  const t = String(text || "").trim().slice(0, 300);
  const cards = opts.cards || [];
  const def = opts.card || "";
  const out = { parts: [], policies: [], unknown: [], loose: [], any: /どれでも|どっちでも|なんでも|何でも|どれも同じ|気にしな/.test(t) };
  if (!t) return out;
  const seg = new Map(); // カード名 → { texts: [] }
  const addSeg = (n, s) => {
    const x = seg.get(n) || { texts: [] };
    x.texts.push(s);
    seg.set(n, x);
  };
  const general = []; // 方針として読む文（文ごとに、残った節をつなぐ）
  t.split(/[。！!？?\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((sent) => {
      const clauses = sent.split(/[、,，]|(?:けど|ので|から)(?=.)/).filter((c) => c.trim());
      let last = null; // 直前のカード
      let prefix = ""; // カードの前にある条件だけの節（「相手が速攻なら、《A》を早めに」）
      const gen = [];
      clauses.forEach((cl) => {
        const cs = findCardsIn(cl, cards);
        if (cs.length) {
          cs.forEach((n) => addSeg(n, prefix + cl));
          prefix = "";
          last = cs;
          return;
        }
        const P = parsePolicy(cl, { noDefault: true });
        const rs = reasonsOf(cl);
        const condOnly = !P.items.length && condsIn(cl).length && !rs.filter((r) => r !== "early" && r !== "late").length;
        if (condOnly) {
          prefix += cl + "、";
          return;
        }
        const isGen = P.items.some((x) => (x.cond || []).length || GEN_ACTS.includes(x.act.k));
        const to = last || (def ? [def] : null);
        // 理由の言葉があるか、方針として読めない節（「除去だから」の「除去だ」など）は、そのカードの話として読む
        if (!isGen && to && (rs.length || !P.items.length)) {
          to.forEach((n) => addSeg(n, cl));
          return;
        }
        gen.push(cl);
      });
      if (prefix) gen.push(prefix.replace(/、$/, ""));
      if (gen.length) general.push(gen.join("、"));
    });
  seg.forEach((x, n) => {
    // カード名を消してから理由を読む（カード名の中の「守」「切り札」などに引っかからないように）
    let s = x.texts.join("、");
    findCardsIn(s, cards).forEach((m) => [...aliasOf(m)].sort((a, b) => b.length - a.length).forEach((a) => (s = s.split(a).join("□"))));
    const rs = reasonsOf(s);
    const { w, deg } = degreeOf(s);
    out.parts.push({ n, rs, w, deg, cond: condsIn(s), text: x.texts.join("、") });
  });
  if (general.length) {
    const P = parsePolicy(general.join("。"));
    out.policies = P.items;
    out.unknown = P.unknown;
    out.loose = P.loose;
  }
  return out;
}

// カードの理由の表示（「《A》は〜」の〜の部分）
export const REASON_LABEL = {
  civ: "色（文明）が必要なときにマナへ",
  nouse: "使わないからマナに置いていい",
  mana: "マナに置いていい",
  right: "マナに置いていい",
  dup: "同じカードが手札にあるときはマナへ",
  keep: "マナに置かずに残す",
  nomana: "マナに置かずに残す",
  combo: "組み合わせのパーツだから残す",
  fin: "切り札（あとで使う）",
  def: "守り（受け）のカード",
  draw: "手札やマナを増やすカード",
  early: "早めに使う",
  late: "あとで使う",
  use: "マナに置かずに使う",
};
// ターンの区切り（序盤・中盤・終盤）の条件
export function phaseCond(turn) {
  const t = Math.max(1, +turn || 1);
  if (t <= 3) return [{ k: "turn", op: "<=", v: 3 }];
  if (t <= 6) return [{ k: "turn", op: ">=", v: 4 }, { k: "turn", op: "<=", v: 6 }];
  return [{ k: "turn", op: ">=", v: 7 }];
}

// ---- 覚えた例（似たカード・似た場面にも効かせる） ----
// 例（notes.ex）＝ { id, at, text, act: "charge" | "use" | "atk", v: +1（そうする）/ -1（しない）, w（強さ）, why: [理由],
//                  card: { n, civ: [], cost, tags: [], races: [], role }（atk はなし）, sit: { turn, mana, hand, shield, oshield, oblk, otype }（なければいつも）,
//                  cond: [条件]（あれば条件を満たすときだけ）, gen: ""（"civNeed"：マナにない文明のカード / "dup"：手札で重なっているカード / "tag:除去など"：その種類のカード全部） }
// 判断のとき、候補のカードと今の盤面が例にどれだけ似ているかで点を足す（同じカード・同じ場面ほど強く、似ていないほど弱く、関係ないカードには効かない）

// カードのデータ（cards の1枚）から、似ているかを見る特徴を取り出す
export function cardAttrs(c, n) {
  if (!c) return n ? { n } : null;
  const faces = [c, ...(c.b || [])];
  const k = parseInt(c.k, 10);
  const tg = cardTags(c);
  return { n: n || c.n, civ: civsOf(c), cost: Number.isNaN(k) ? null : k, tags: Object.keys(tg), races: [...new Set(faces.flatMap((f) => f.r || []))].slice(0, 6) };
}
// 盤面（cpuCtx）から、例に残す場面
export const sitOf = (ctx) => (ctx ? Object.fromEntries(["turn", "mana", "hand", "shield", "oshield", "oblk", "otype"].filter((k) => ctx[k] != null && ctx[k] !== "").map((k) => [k, ctx[k]])) : null);
const tagsOf = (c) => (Array.isArray(c.tags) ? c.tags : Object.keys(c.tags || {}).filter((k) => c.tags[k]));
const overlap = (a, b) => {
  const A = new Set(a || []);
  const B = [...new Set(b || [])];
  if (!A.size && !B.length) return 1;
  if (!A.size || !B.length) return 0;
  const i = B.filter((x) => A.has(x)).length;
  return i / (A.size + B.length - i);
};
// 大事な種類（これが同じなら「似た役わり」）
const KEY_TAGS = ["removal", "draw", "boost", "handes", "blocker", "trigger"];
// カードがどれだけ似ているか（0〜1）。同じカードは 1
export function cardSim(e, c, roleOf = () => "") {
  const a = e.card || {};
  if (!c) return 0;
  if (e.gen === "civNeed") return c.newCiv ? (overlap(a.civ, c.civ) > 0 ? 1 : 0.6) : a.n === c.n ? 0.2 : 0;
  if (e.gen === "dup") return c.dup > 0 ? (a.n === c.n ? 1 : 0.8) : 0;
  if (e.gen && e.gen.startsWith("tag:")) return tagsOf(c).includes(e.gen.slice(4)) ? (a.n === c.n ? 1 : 0.85) : 0;
  if (a.n && a.n === c.n) return 1;
  if (!a.civ && !a.tags && a.cost == null) return 0; // 特徴がわからないカードの例は、そのカードだけ
  const ta = a.tags || [];
  const tc = tagsOf(c);
  const keyA = ta.filter((t) => KEY_TAGS.includes(t));
  const keyC = tc.filter((t) => KEY_TAGS.includes(t));
  const sameKey = keyA.length && keyA.some((t) => keyC.includes(t)) ? 1 : !keyA.length && !keyC.length ? 0.5 : 0;
  const type = (ta.includes("creature") === tc.includes("creature") && ta.includes("spell") === tc.includes("spell")) ? 1 : 0;
  const cost = a.cost != null && c.cost != null ? Math.max(0, 1 - Math.abs(a.cost - c.cost) / 3) : 0.3;
  const civ = overlap(a.civ, c.civ);
  const race = (a.races || []).length && (c.races || []).length ? overlap(a.races, c.races) : 0;
  const role = a.role && a.role === roleOf(c.n) ? 1 : 0;
  const s = 0.35 * sameKey + 0.15 * type + 0.2 * cost + 0.1 * civ + 0.1 * race + 0.1 * role;
  // 似ていないカード（同じ役わりでもなく、ほかも少し）には効かせない。似ているカードでも同じカードより弱く
  return s < 0.45 ? 0 : Math.min(0.7, s);
}
// 場面がどれだけ似ているか（0〜1）
export function sitSim(e, ctx) {
  if (e.cond && e.cond.length) return e.cond.every((c) => condOk(c, ctx)) ? 1 : 0;
  const a = e.sit;
  if (!a) return 1;
  if (!ctx) return 0.7;
  let s = 1;
  if (a.turn != null && ctx.turn != null) s *= 0.45 + 0.55 * Math.exp(-Math.abs(a.turn - ctx.turn) / 2.5);
  const atkL = e.act === "atk" || e.act === "aim";
  if (a.oshield != null && ctx.oshield != null && atkL) s *= 0.5 + 0.5 * Math.exp(-Math.abs(a.oshield - ctx.oshield) / 1.5);
  if (a.oblk != null && ctx.oblk != null && atkL) s *= (a.oblk > 0) === (ctx.oblk > 0) ? 1 : 0.6;
  if (a.lethal != null && ctx.lethal != null && atkL) s *= !!a.lethal === !!ctx.lethal ? 1 : 0.5;
  if (a.oboard != null && ctx.oboard != null && atkL) s *= (a.oboard > 0) === (ctx.oboard > 0) ? 1 : 0.6;
  // ブロック：自分のシールドの枚数が近いほど
  if (a.shield != null && ctx.shield != null && e.act === "blk") s *= 0.4 + 0.6 * Math.exp(-Math.abs(a.shield - ctx.shield) / 1.5);
  if (a.mana != null && ctx.mana != null && !atkL && e.act !== "blk") s *= 0.75 + 0.25 * Math.exp(-Math.abs(a.mana - ctx.mana) / 3);
  if (a.otype && ctx.otype) s *= String(ctx.otype).includes(a.otype) || String(a.otype).includes(ctx.otype) ? 1 : 0.6;
  return s;
}
// 候補のカード c（攻撃は c なし）への、例からの点（＋ならそうする・−ならしない）
export function exFx(exs, act, c, ctx, roleOf) {
  let s = 0;
  (exs || []).forEach((e) => {
    if (!e || e.act !== act) return;
    const cs = act === "atk" || act === "aim" || act === "blk" ? 1 : cardSim(e, c, roleOf);
    if (!cs) return;
    let ss = sitSim(e, ctx);
    // 使う順番（お手本の seq）：同じカードのあとなら強く、そうでなければ弱く
    if (act === "use" && e.seq != null && ctx && Array.isArray(ctx.used)) ss *= ctx.used.length ? (e.seq && ctx.used.includes(e.seq) ? 1.3 : 0.5) : e.seq === "" ? 1.1 : 0.5;
    if (ss) s += (e.v || 0) * (e.w || 1) * cs * ss;
  });
  return s;
}
// 例の「広げ方」の説明（「《X》だけでなく、似た役わりの除去カードにも」）
const KEY_NAME = { removal: "除去カード", draw: "ドローカード", boost: "マナを増やすカード", handes: "ハンデスのカード", blocker: "ブロッカー", trigger: "S・トリガーのカード", creature: "クリーチャー", spell: "呪文" };
export function spreadLabel(e) {
  const a = e.card || {};
  const nm = `《${String(a.n || "").split("／")[0]}》`;
  const verb = { charge: e.v < 0 ? "マナに置かずに残す" : "マナに置きやすくする", use: e.v < 0 ? "急いで使わない" : "早めに使う" }[e.act] || "そうする";
  if (e.gen === "civNeed") return `${nm}に限らず、マナにない文明のカードは${verb}`;
  if (e.gen === "dup") return `${nm}に限らず、手札で重なっているカードは${verb}`;
  if (e.gen && e.gen.startsWith("tag:")) return `${nm}だけでなく、${KEY_NAME[e.gen.slice(4)] || "同じ種類のカード"}はみんな${verb}`;
  if (!a.civ && !a.tags && a.cost == null) return "";
  const key = (a.tags || []).find((t) => KEY_TAGS.includes(t));
  const kind = (a.tags || []).includes("spell") ? "呪文" : (a.tags || []).includes("creature") ? "クリーチャー" : "カード";
  const what = key ? `似た役わりの${KEY_NAME[key]}` : `コスト${a.cost != null ? a.cost : "?"}前後の${(a.civ || []).length ? (a.civ || []).join("・") + "の" : ""}${kind}`;
  return `${nm}だけでなく、${what}も少し${verb}`;
}
const SIT_L = (s) => (s && s.turn != null ? (s.turn <= 3 ? "序盤" : s.turn <= 6 ? "中盤" : "終盤") : "");
// 例の説明（「覚えたこと」の一覧・返事に使う）
export function exLabel(e) {
  const nm = e.card && e.card.n ? `《${String(e.card.n).split("／")[0]}》` : "";
  const doIt = {
    charge: e.v > 0 ? "をマナに置く" : "はマナに置かない",
    use: e.v > 0 ? "を早めに使う" : "は急いで使わない",
    atk: e.v > 0 ? "攻撃する" : "攻撃をがまんする",
    aim: e.v > 0 ? "相手のクリーチャーを攻撃する" : "シールドを攻撃する",
    blk: e.v > 0 ? "ブロックする" : "ブロックしない",
  }[e.act];
  const when = e.cond && e.cond.length ? "" : SIT_L(e.sit) ? `${SIT_L(e.sit)}（${e.sit.turn}ターン目くらい）${e.sit.otype ? `・相手が「${e.sit.otype}」` : ""}は` : "";
  const atkWhen = (e.act === "atk" || e.act === "aim") && e.sit ? `相手のシールド${e.sit.oshield != null ? e.sit.oshield + "枚" : ""}${e.sit.oblk ? "・ブロッカーあり" : ""}の場面に近いときは` : "";
  if (e.act === "blk") return `${e.sit && e.sit.shield != null ? `自分のシールド${e.sit.shield}枚くらいのときは` : ""}${doIt}`;
  return `${e.act === "atk" || e.act === "aim" ? atkWhen : when}${e.seq ? `《${String(e.seq).split("／")[0]}》のあとに` : ""}${nm}${doIt}${e.deg ? `（${e.deg}）` : ""}`;
}
