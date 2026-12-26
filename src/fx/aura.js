// オーラ（GRクリーチャーなどに「付ける」カード）の読み取り（総合ルール 310）
//
// 盤面での持ち方（SoloPlay.jsx）：オーラはバトルゾーン（z.battle）に置き、カードに aura: 付いているクリーチャーのid を持たせる。
//   付いているクリーチャーがバトルゾーンを離れたら、オーラも同じゾーンへ行く（310.8）。GRクリーチャーはその後で超GRの下へ（310.8a）。
//   オーラは単独ではバトルゾーンにいられない（310.5）。付ける前に付け先がいなくなったら、オーラは使ったゾーンに残る（310.2a）。
//
//   isAura(card)            … オーラか
//   auraKind(card)          … "giga"（ギガ・オレガ・オーラ）／"orega"（オレガ・オーラ）／"plain"（付け方の指定がないオーラ）
//   auraPower(card)         … 付いているクリーチャーのパワーに足す数（左下の「+2000」：310.4）
//   auraBuffs(card)         … 「これを付けたクリーチャーに「〜」を与える（は「〜」を得る・はブロックされない）」
//                              → staticBuffs と同じ形（target: "equip"）。SoloPlay.jsx の boardStats で付いているクリーチャーに足す
//   auraTrig(card, kind, ctx) … 「これをクリーチャーに付けた時」（kind "attach"）・「これを付けたクリーチャーが攻撃する時」（"attack"）など
//                              → [{ text, steps, self }]。self：「そのクリーチャー」（付いているクリーチャー）への効果（src を付いているクリーチャーにする）
//                              ctx.n：付いているクリーチャーに付いているオーラの数（「オーラ1枚につき」「オーラが2枚以上付いていたら」）
//   auraAttachWatchers(card) … 「オーラを自分のクリーチャーに付けた時」（scope "any"）・「そのクリーチャーに他のオーラを付けた時」（scope "host"）
//   auraHandAtk(card)        … 「オーラが2枚以上付いた自分のGRクリーチャーが攻撃する時、これを自分の手札からそのクリーチャーに付けてもよい」→ { n, gr } か null
import { cleanText, parseFace, parseFilter } from "../effects.js";

const facesOf = (c) => (c ? [c, ...(c.b || [])] : []);
export const isAura = (c) => facesOf(c).some((f) => /オーラ/.test(f.t || ""));
export function auraKind(c) {
  const f = facesOf(c).find((x) => /オーラ/.test(x.t || ""));
  if (!f) return null;
  const t = `${f.t || ""}\n${String(f.e || "").normalize("NFKC")}`;
  if (/ギガ・オレガ・オーラ/.test(t)) return "giga";
  if (/オレガ・オーラ/.test(t)) return "orega";
  return "plain";
}
export function auraPower(c) {
  const f = facesOf(c).find((x) => /オーラ/.test(x.t || ""));
  if (!f) return 0;
  const m = String(f.p || "").match(/^\s*\+\s*(\d+)/) || String(f.t || "").match(/\+\s*(\d+)\s*$/);
  return m ? +m[1] : 0;
}

const linesOf = (c) => {
  const f = facesOf(c).find((x) => /オーラ/.test(x.t || "") && x.e);
  return f
    ? cleanText(f.e)
        .split("\n")
        .map((l) => l.normalize("NFKC").replace(/^\s*[■●]\s*/, "").trim())
        .filter(Boolean)
    : [];
};

// ---------- 付いているクリーチャーが持つ能力（常在） ----------
const KW_GIVE = /^これを付けたクリーチャー(?:に((?:「[^」]+」(?:と|、)?)+)を与える|は((?:「[^」]+」(?:と|、)?)+)を得(?:る|、.+?)|は、?(ブロックされない))。?$/;
export function auraBuffs(c) {
  if (!isAura(c)) return [];
  const out = [];
  linesOf(c).forEach((l) => {
    const m = l.match(KW_GIVE);
    if (!m) return;
    const kws = m[3] ? ["ブロックされない"] : [...(m[1] || m[2]).matchAll(/「([^」]+)」/g)].map((q) => q[1].replace(/\s+/g, ""));
    if (!kws.length) return;
    out.push({ label: "", cond: null, condText: "", neg: false, unknown: false, target: "equip", f: {}, power: 0, kws, per: null, text: l, aura: true });
  });
  return out;
}

// ---------- 付いているオーラの数で文を読みかえる ----------
// 「それにオーラが2枚以上付いていたら、X」：数が足りなければ null（何もしない）、足りれば X。数がわからなければそのまま
// 「そのクリーチャーに付いているオーラ1枚につき、〜をN枚（体・回）」：N×数 に
const withCount = (body, ctx) => {
  let b = body;
  const n = ctx && ctx.n != null ? ctx.n : null;
  const cm = b.match(/^(?:それ|そのクリーチャー|これを付けたクリーチャー)に(?:他の)?オーラが(\d+)(?:枚|つ)以上付いていたら、(.+)$/);
  if (cm) {
    if (n == null) return b;
    if (n < +cm[1]) return null;
    b = cm[2];
  }
  const pm = b.match(/^(.*?)(?:それ|その|この|これを付けた)(?:クリーチャー)?に付いて(?:いる|いた)(他の)?オーラ(?:1枚|1つ)につき(?:1回)?、?(.+)$/); // 並列 G：「付いていた」（罪修羅ジェリ奪カギュラ）も
  if (pm) {
    if (n == null) return b;
    const k = Math.max(0, n - (pm[2] ? 1 : 0));
    if (!k) return pm[1] || null;
    let rest = pm[3];
    // 「GR召喚する」（1回）→「GR召喚をk回する」
    if (/^GR召喚する。?$/.test(rest)) rest = `GR召喚を${k}回する。`;
    else if (/^自分はカードを1枚引き、相手は自身の手札を1枚選んで捨てる。?$/.test(rest)) rest = `カードを${k}枚引く。相手は自身の手札を${k}枚選んで捨てる。`; // 並列 G：罪修羅ジェリ奪カギュラ（両方の数をかける）
    else rest = rest.replace(/([-+]?)(\d+)(枚|体|回|つ)/, (_, s, d, u) => `${s}${+d * k}${u}`);
    b = `${pm[1]}${rest}`;
  }
  return b;
};

// 「コストN以下のオーラを1枚、自分の墓地から選び、そのクリーチャーに付ける」→ 選んで付ける手順（pick の to: "auraon"）
const ATTACH_FROM = /^(?:自分の(墓地|マナゾーン)にある)?((?:コスト\d+以下の)?オーラ)を(\d+)(?:枚|つ)(まで)?、?(?:自分の(墓地|マナゾーン)から)?(?:選び、)?(?:そのクリーチャー|このクリーチャー|これを付けたクリーチャー)に付け(る|てもよい)。?$/;
const attachFrom = (s) => {
  const m = s.match(ATTACH_FROM);
  if (!m) return null;
  const from = { 墓地: "grave", マナゾーン: "mana" }[m[1] || m[5]];
  if (!from) return null;
  const may = m[6] === "てもよい";
  return [{ k: "pick", from, n: +m[3], upTo: !!m[4] || may, may, to: "auraon", f: parseFilter(m[2]), cond: `${m[2]}（このクリーチャーに付ける）`, text: s }];
};

const parseAura = (body, opts) => {
  const sents = body.split(/(?<=。)/).map((x) => x.trim()).filter(Boolean);
  const steps = [];
  let rest = [];
  const flush = () => {
    if (!rest.length && !opts.length) return;
    const r = parseFace([rest.join(""), ...opts].join("\n"), "spell");
    steps.push(...((r && r.steps) || []).filter((y) => y.k !== "finish"));
    rest = [];
    opts = [];
  };
  sents.forEach((s) => {
    const a = attachFrom(s);
    if (a) {
      flush();
      steps.push(...a);
    } else rest.push(s);
  });
  flush();
  return steps;
};

const TRIG = {
  attach: /^(?:これ|このオーラ)をクリーチャーに付けた時(?:、?または、?(?:これを付けたクリーチャーが攻撃する時|このオーラが(?:バトルゾーンを)?離れた時|そのクリーチャーに他のオーラを付けた時))?、(.+)$/,
  attack: /^(?:これをクリーチャーに付けた時、?または、?)?これを付けたクリーチャーが攻撃(?:またはブロック)?(?:する|した)時、(.+)$/,
  block: /^これを付けたクリーチャーが(?:攻撃または)?ブロックした時、(.+)$/,
  atkend: /^(?:[^:：、。]{1,10}[:：])?これを付けたクリーチャーの攻撃の終わりに、(.+)$/,
  unblk: /^これを付けたクリーチャーが相手プレイヤーを攻撃し、ブロックされなかった時、(.+)$/,
  tapped: /^これを付けたクリーチャーがタップした時、(.+)$/,
  bwin: /^これを付けたクリーチャーがバトルに勝った時、(.+)$/,
  destroy: /^これを付けたクリーチャーが破壊された時、(.+)$/,
  leave: /^これを付けたクリーチャーがバトルゾーンを離れた時、(.+)$/, // 続き14：時卍龍 ミラダゲンム（SoloPlay の離れた時の見張り）
};
export const AURA_KINDS = Object.keys(TRIG);
export function auraTrig(c, kind, ctx = {}) {
  const re = TRIG[kind];
  if (!re || !isAura(c)) return [];
  const ls = linesOf(c);
  const out = [];
  ls.forEach((l, i) => {
    const m = l.match(re);
    if (!m) return;
    const opts = [];
    for (let j = i + 1; j < ls.length && /^[▶►]/.test(ls[j]); j++) opts.push(ls[j]);
    // 33058：ダンゴ武者「自分の山札の上から2枚を見る。その中からオーラを1枚選び、オーラが1枚も付いていない自分のGRクリーチャー1体に付けてもよい。残りを〜」
    const dg = kind === "attach" && m[1].match(/^自分の山札の上から(\d+)枚を見る。その中からオーラを1枚選び、オーラが1枚も付いていない自分のGRクリーチャー1体に付けてもよい。残りを好きな順序で自分の山札の一番下に置く。?$/);
    if (dg) return void out.push({ text: l, steps: [{ k: "look", n: +dg[1], may: false }, { k: "pick", from: "look", n: 1, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: { text: "オーラ", type: "オーラ" }, cond: "オーラ（オーラが付いていない自分のGRクリーチャーに付ける）", auraBare: true }, { k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true }], self: false });
    // ΙΧΙ ヤマイオン「〜。その後、バトルゾーンにある自分のGRクリーチャー1体につきコスト7以下のオーラを1枚、自分のマナゾーンからバトルゾーンに出して、これを付けたクリーチャーに付けてもよい」（ctx.gr：自分のGRクリーチャーの数）
    const ym = kind === "attach" && m[1].match(/^(.+。)その後、(?:バトルゾーンにある)?自分のGRクリーチャー1体につきコスト(\d+)以下のオーラを1枚、自分のマナゾーンからバトルゾーンに出して、これを付けたクリーチャーに付けてもよい。?$/);
    if (ym) return void out.push({ text: l, steps: [...parseAura(ym[1], []), { k: "pick", from: "mana", n: ctx.gr || 1, upTo: true, may: true, to: "auraon", f: { max: +ym[2], word: "オーラ" }, cond: `コスト${ym[2]}以下のオーラ（このクリーチャーに付ける）` }], self: true });
    // 弐幻ポコピー「それがこのターンに付けた最初の《X》なら、自分の山札と手札のどちらか、あるいは両方を見る。その中から、《X》を1枚、バトルゾーンに出してもよい。こうして山札を見たら、シャッフルする」（ctx.first：このターンに付けた最初の1枚か）
    const pk = kind === "attach" && m[1].match(/^それがこのターンに付けた最初の《([^》]+)》なら、自分の山札と手札のどちらか、あるいは両方を見る。その中から、《\1》を1枚、バトルゾーンに出してもよい。こうして山札を見たら、シャッフルする。?$/);
    if (pk) return ctx.first === false ? undefined : void out.push({ text: l, steps: [{ k: "pick", from: "deck", from2: "hand", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: { name: pk[1] }, cond: `《${pk[1]}》` }, { k: "shuffle" }], self: false });
    let body = withCount(m[1], ctx);
    if (body == null) return;
    body = body.replace(/^このオーラを自身の/, "このオーラを自分の"); // 「このオーラを自身の墓地に置く」（幽鬼ブチャカティ）
    // 「そのクリーチャーに付いていたオーラをすべて、自分のマナゾーン（手札）に置く（戻す）」（破壊された時）：いっしょに離れたオーラを動かす
    const wm = kind === "destroy" && body.match(/^そのクリーチャーに付いていたオーラをすべて、?自分の(マナゾーン|手札)に(?:置く|戻す|加える)。?$/);
    if (wm) return void out.push({ text: l, steps: [{ k: "auramove", to: wm[1] === "手札" ? "hand" : "mana", text: body }], self: true });
    if (kind === "leave" && /^このオーラを自分の他のGRクリーチャーに付けてもよい。?$/.test(body)) return void out.push({ text: l, steps: [{ k: "pick", from: "battle", n: 1, upTo: true, may: true, to: "auraself", f: { type: "クリーチャー", word: "GR" }, cond: "このオーラを付ける自分の他のGRクリーチャー" }], self: false }); // 続き14：時卍龍 ミラダゲンム
    if (kind === "atkend" && /^それに付いている他のオーラ1枚につき、GR召喚を1回する。その後、こうして召喚したGRクリーチャーにそのオーラを付ける。?$/.test(m[1]) /* 33068：枚数を先に入れかえた文では当たらず、手で処理になっていた */) return void out.push({ text: l, steps: [{ k: "aurasplit", text: "付いている他のオーラ1枚につきGR召喚し、それぞれにそのオーラを付け替える" }], self: false }); // 続き14：ΦΦΝ ユリアンラウド（SoloPlay の aurasplit）
    // 並列 G：「〜。その後、このオーラを自分の他のGRクリーチャー1体に付けてもよい」（Code：1059 の DL-Sys）：前の文を読み、付け替えを足す（leave の付け替えと同じ auraself）
    if (kind === "atkend" && /。その後、このオーラを自分の他のGRクリーチャー1体に付けてもよい。?$/.test(body)) {
      const st3 = parseAura(body, opts).filter((y) => !(y.k === "manual" && /^その後、このオーラを自分の他のGRクリーチャー1体に付けてもよい。?$/.test(y.text || "")));
      if (st3.length && !st3.some((y) => y.k === "manual")) return void out.push({ text: l, steps: [...st3, { k: "pick", from: "battle", n: 1, upTo: true, may: true, to: "auraself", f: { type: "クリーチャー", word: "GR" }, cond: "このオーラを付け替える、自分の他のGRクリーチャー" }], self: false });
    }
    // 並列 G：「その攻撃中にブレイクしたシールド1つにつき、自分の山札の上から1枚目を表向きにする。その中から、コスト6以下のオーラをすべてバトルゾーンに出す。残りを〜山札の一番下に置く」（極幻星 ジュデ・ルーカ）
    if (kind === "atkend" && /^その攻撃中にブレイクしたシールド1つにつき、自分の山札の上から1枚目を表向きにする。その中から、/.test(body)) {
      const st2 = parseAura(body.replace(/^その攻撃中にブレイクしたシールド1つにつき、自分の山札の上から1枚目を表向きにする。/, "自分の山札の上から1枚目を表向きにする。"), opts);
      if (st2.length > 1 && st2[0].k === "look" && !st2.some((y) => y.k === "manual")) return void out.push({ text: l, steps: [{ k: "rep", by: "atkbrk", g: 94361, arg: "1", sum: true, text: "この攻撃中にブレイクしたシールド1つにつき1枚" }, { ...st2[0], open: true, rg: 94361 }, ...st2.slice(1)], self: false });
    }
    if (kind === "atkend" && /^その攻撃中にブレイクしたシールド1つにつきカードを1枚引く。?$/.test(body)) return void out.push({ text: l, steps: [{ k: "rep", by: "atkbrk", g: 94360, arg: "1", text: "この攻撃中にブレイクしたシールド1つにつき1回" }, { k: "draw", n: 1, may: false, upTo: false, rg: 94360 }], self: false }); // 436：極幻罪 バグ・アード（付いているクリーチャーのブレイク数）
    // 「そのクリーチャー」は付いているクリーチャー。ただし「相手の〜を選ぶ。そのクリーチャーは〜」の「そのクリーチャー」は選んだクリーチャー
    const picked = /(?:相手|自分)の[^。]*?を\d+体(?:まで)?選(?:ぶ|び)/.test(body);
    const self = /(?:その|これを付けた)クリーチャー|^それ(?=[にのがを])/.test(body) && !picked;
    if (self) body = body.replace(/これを付けたクリーチャー|そのクリーチャー/g, "このクリーチャー").replace(/^それ(?=[にのがを])/, "このクリーチャー");
    const steps = parseAura(body, opts);
    if (!steps.length || steps.every((y) => y.k === "manual")) return;
    out.push({ text: l, steps, self });
  });
  return out;
}

// 「オーラを自分のクリーチャーに付けた時、〜」（極幻空 ザハ・エルハ）・「このオーラをクリーチャーに付けた時、または、そのクリーチャーに他のオーラを付けた時」（水中怪物 テンタコル）
export function auraAttachWatchers(c) {
  if (!c || !c.e) return [];
  const out = [];
  linesOf(c).forEach((l) => {
    let m = l.match(/^(?:自分の)?オーラを自分のクリーチャーに付けた時、(.+)$/);
    if (m) {
      const steps = parseAura(m[1], []);
      if (steps.length && !steps.every((y) => y.k === "manual")) out.push({ scope: "any", text: l, steps, self: false });
      return;
    }
    if (/^自分の他のオーラをクリーチャーに付けた時、このオーラを、?これが付いているクリーチャーからそのクリーチャーに付けてもよい。?$/.test(l)) return void out.push({ scope: "move", text: l, steps: [], self: false }); // 続き14：時卍龍 ミラダゲンム（SoloPlay の auraAttachFx）
    m = l.match(/^(?:これ|このオーラ)をクリーチャーに付けた時、?または、?そのクリーチャーに他のオーラを付けた時、(.+)$/);
    if (m) {
      const steps = parseAura(m[1].replace(/そのクリーチャー/g, "このクリーチャー"), []);
      if (steps.length && !steps.every((y) => y.k === "manual")) out.push({ scope: "host", text: l, steps, self: true });
    }
  });
  return out;
}

// 「オーラが2枚以上付いた自分のGRクリーチャーが攻撃する時、これを自分の手札からそのクリーチャーに付けてもよい」
export function auraHandAtk(c) {
  if (!isAura(c)) return null;
  for (const l of linesOf(c)) {
    const m = l.match(/^オーラが(\d+)枚以上付いた自分の(GR)?クリーチャーが攻撃する時、これを自分の手札からそのクリーチャーに付けてもよい。?$/);
    if (m) return { n: +m[1], gr: !!m[2] };
  }
  return null;
}
