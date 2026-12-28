// CPUに教える：教えを「目的・理由・当てはまる場面・例外」として持ち、場面ごとに効き目を決める（担当 cpurl。2026-12-24〜）
// ユーザー「aiにプレイを教える際aiが型にはまった考え方しかしないからもっと柔軟に」「今ここで話してるあなたくらい柔軟に考えられるようにしたい」
// ここは計算だけ（保存・チャットは cpuTalk.js、Gemini を呼ぶのも cpuTalk.js）。
//
// 教え（lesson）＝ { id, at, src（教えた文）, say（覚えたことを一言で）, goal, why, when, except,
//   cond:[場面], not:[例外の場面], lean:[寄せ方], hard（「絶対」と言われた）, sure（false＝まだ自信がない）, deck:[作戦のデッキ], from:"plan"… }
//   場面   { k, op, v, ex }   ex:1 は「例として出た数」：ぴったりでなくてもよい
//   寄せ方 { a: charge|use|atk|cr|blk, v: -2〜2, f: { names, like, tags, type, cmin, cmax, civ, role } }
//          charge＝マナに置く・use＝使う（−は持っておく）・atk＝プレイヤーを攻撃・cr＝クリーチャーを攻撃・blk＝ブロック・hyper＝ハイパー化する
//   pos＝教えた時の盤面（cpuReach.js の posOf）
// 手を選ぶ時は、教えを絶対の決まりにせず「寄せる点」にして、先読みの勝率と足して比べる（TEACH_W）。
import { termText } from "./termBook.js"; // プレイの用語（歩く・刻む など）の意味
import { ideaList, ideaOf } from "./cpuIdeas.js"; // 考え方の教え
import { attrMatch, TAG_LABEL, condLabel } from "./cpuPolicy.js";

// 教えた時の盤面を1行で（pos は cpuReach.js の posOf）
export const posText = (p) => {
  if (!p) return "";
  const l = (a) => a.map((n) => `《${sn(n)}》`).join("") || "なし";
  return [`${p.t}ターン目`, p.hand ? `手札${l(p.hand)}` : "", p.mana != null ? `マナ${p.mana}` : "", p.bz ? `自分の場${l(p.bz)}` : "", p.ob ? `相手の場${l(p.ob)}` : ""].filter(Boolean).join("・");
};

// 「マナを伸ばし（てから）」→「マナを伸ばす」。返事の文に使う
export const dictForm = (w) => (/(?:[ばやらかとお]|出|倒|残|減|回|探)し$/.test(w) ? w.replace(/し$/, "す") : /し$/.test(w) ? w.replace(/し$/, "する") : /(?:そろ|揃|使|払)っ$/.test(w) ? w.replace(/っ$/, "う") : /っ$/.test(w) ? w.replace(/っ$/, "る") : /い$/.test(w) ? w.replace(/い$/, "く") : /ん$/.test(w) ? w.replace(/ん$/, "む") : w + "る");
export const HARD = /絶対|必ず|何があっても|どんな時も|禁止/;
export const TEACH_W = 0.1; // 寄せる点 1 が、試し打ちの勝率いくつ分か（いちばん強い教え 2 で 20%：先読みがはっきり反対の時だけ教えと違う手にする）

// ---- 場面 ----
// 数の場面：はみ出した分をどれだけ許すか（大きいほどゆるい）
const NUM = { turn: 1.5, hand: 1.5, ohand: 1.5, mana: 1.5, shield: 1, oshield: 1, board: 1, oboard: 1, oblk: 0.8, omax: 2000, deckN: 4, ready: 1 };
const BOOL = ["lethal", "obig", "oLeth", "cheat", "first"];
const TEXT = ["otype", "mytype"];
export const COND_KEYS = [...Object.keys(NUM), ...BOOL, ...TEXT];
const valOf = (k, ctx) => {
  if (!ctx) return undefined;
  if (k === "cheat") return ctx.meta && ctx.meta.usage ? (ctx.meta.usage.free || 0) >= 0.75 : undefined;
  if (k === "oLeth") return ctx.oLeth != null ? ctx.oLeth : ctx.olethal;
  if (k === "mytype") return (ctx.deck && ctx.deck.type) || "";
  return ctx[k];
};
// その場面にどれくらい当てはまるか（0〜1）
export function condDeg(c, ctx, unknown = 0.5) {
  const x = valOf(c.k, ctx);
  let d;
  if (TEXT.includes(c.k)) d = !x ? 0.4 : String(x).includes(c.v) ? 1 : 0.1;
  else if (x == null || (typeof x !== "boolean" && Number.isNaN(+x))) d = unknown; // わからない：半分だけ（例外のほうは、わからなければ当てはめない）
  else if (BOOL.includes(c.k)) d = !!x === !!+c.v ? 1 : 0.15;
  else {
    const off = c.op === "<=" ? Math.max(0, +x - c.v) : c.op === ">=" ? Math.max(0, c.v - +x) : Math.abs(+x - c.v);
    const z = off / (NUM[c.k] || 1);
    d = Math.exp(-z * z);
  }
  return c.ex ? 0.6 + 0.4 * d : d;
}
export function matchOf(l, ctx) {
  let m = (l.cond || []).reduce((a, c) => a * condDeg(c, ctx), 1);
  if ((l.not || []).length) m *= 1 - l.not.reduce((a, c) => a * condDeg({ ...c, ex: 0 }, ctx, 0), 1);
  return m * (l.sure === false ? 0.5 : 1);
}

// ---- どのカード・どの攻撃の話か ----
const sn = (n) => String(n || "").split("／")[0];
const featHit = (f, c, ctx, roleOf) => {
  if (f.role && !(roleOf && roleOf(c.n) === f.role)) return false;
  const tags = f.tags || [];
  if (!tags.every((t) => (t === "big" ? (c.cost || 0) >= 6 : t === "small" ? (c.cost || 0) <= 3 : t === "meta" ? ((((ctx && ctx.meta && ctx.meta.cards) || {})[c.n] || {}).hit || 0) >= 0.35 : t === "dup" ? c.dup > 0 : (c.tags || {})[t]))) return false;
  return attrMatch({ ...(f.type ? { type: f.type } : {}), ...(f.civ ? { civ: f.civ } : {}), ...(f.cmin != null ? { cmin: f.cmin } : {}), ...(f.cmax != null ? { cmax: f.cmax } : {}) }, c);
};
const hasFeat = (f) => !!(f.role || (f.tags || []).length || f.type || f.civ || f.cmin != null || f.cmax != null);
// 1＝その話のカード・0.5＝名前はちがうが同じ働きのカード（like）・0＝関係ない
export function fitOf(f, c, ctx, roleOf) {
  if (!f) return 1;
  const names = f.names || [];
  if (names.length) {
    if (c && names.some((n) => sn(n) === sn(c.n))) return 1;
    return c && f.like && hasFeat(f) && featHit(f, c, ctx, roleOf) ? 0.5 : 0;
  }
  if (!hasFeat(f)) return 1;
  return c && featHit(f, c, ctx, roleOf) ? 1 : 0;
}

// ---- 教えどうしを場面で使い分けて、寄せる点にする ----
// → { v（-2〜2）, by:[{ l, v }] }。向きが反対の教えがあれば、いまの場面により当てはまるほう（くわしい場面のあるほう・新しいほう）を主にする
export function leanOf(les, a, c, ctx, roleOf) {
  const hits = [];
  const flex = (les || []).some((l) => l && (l.ideas || []).includes("flex")); // 「決めつけで動かず、その場で一番いい手を」と教わっている
  (les || []).forEach((l, i) => {
    if (!l || !(l.lean || []).length) return;
    const m = matchOf(l, ctx);
    if (m < 0.1) return;
    let v = 0;
    l.lean.forEach((x) => x.a === a && (v += x.v * fitOf(x.f, c, ctx, roleOf)));
    if (flex && !l.hard && !(l.ideas || []).length && !(l.cond || []).length && !(l.not || []).length) v *= 0.5; // 場面の書かれていない「いつも」の教えは半分にして、その場の試し打ちの勝率を優先する
    if (v) hits.push({ l, v: v * m, m, rank: m * (1 + 0.15 * ((l.cond || []).length + (l.not || []).length)) + i * 1e-6 }); // 同じくらい当てはまるなら、あとから教わったほう
  });
  if (!hits.length) return { v: 0, by: [] };
  hits.sort((x, y) => y.rank - x.rank);
  const dir = Math.sign(hits[0].v);
  const v = hits.reduce((s, h) => s + (Math.sign(h.v) === dir ? h.v : h.v * 0.3), 0);
  return { v: Math.max(-2, Math.min(2, v)), by: hits.filter((h) => Math.sign(h.v) === Math.sign(v)).sort((x, y) => Math.abs(y.v) - Math.abs(x.v)).map((h) => ({ l: h.l, v: h.v })) };
}
export const deckFits = (l, names) => {
  if (!(l.deck || []).length) return true;
  const s = new Set((names || []).map(sn));
  return s.size > 0 && l.deck.filter((n) => s.has(sn(n))).length >= l.deck.length * 0.6;
};
// 前の形（振り返りの「A を B より先に」）も同じ形にして使う
export const fromOld = (o) => ({ id: "old:" + o.prefer + ">" + o.over, at: 0, src: "", say: `《${sn(o.prefer)}》を《${sn(o.over)}》より先に`, cond: o.when === "cheat" ? [{ k: "cheat", op: "==", v: 1 }] : [], not: [], lean: [{ a: "use", v: 1.5, f: { names: [o.prefer] } }, { a: "use", v: -0.7, f: { names: [o.over] } }] });

// ---- 表示 ----
export const cLabel = (c) => {
  if (c.k === "cheat") return +c.v ? "相手が踏み倒してくる" : "相手が踏み倒してこない";
  if (c.k === "obig") return +c.v ? "相手に大きいクリーチャーがいる" : "相手に大きいクリーチャーがいない";
  if (c.k === "oLeth") return +c.v ? "次のターンにやられそう" : "すぐにはやられない";
  if (c.k === "first") return +c.v ? "先攻" : "後攻";
  if (c.k === "mytype") return `自分のデッキが「${c.v}」`;
  if (c.k === "omax") return `相手のいちばん大きいパワーが${c.v}${c.op === "<=" ? "以下" : "以上"}`;
  if (c.k === "deckN") return `山札が${c.v}枚${c.op === "<=" ? "以下" : "以上"}`;
  if (c.k === "ready") return `攻撃できるクリーチャーが${c.v}体${c.op === "<=" ? "以下" : "以上"}`;
  return condLabel(c) + (c.ex ? "ごろ" : "");
};
const targetText = (f) => {
  if (!f) return "";
  if ((f.names || []).length) return f.names.slice(0, 3).map((n) => `《${sn(n)}》`).join("・") + (f.like ? "や同じ働きのカード" : "");
  const t = (f.tags || []).map((x) => (x === "meta" ? "今の相手に刺さるカード" : x === "dup" ? "かぶったカード" : (TAG_LABEL[x] || x).replace(/（.*）/, "")));
  if (f.cmax != null) t.push(`${f.cmax}コスト以下`);
  if (f.cmin != null) t.push(`${f.cmin}コスト以上`);
  if (f.civ) t.push(f.civ + "文明");
  if (f.type) t.push(f.type === "spell" ? "呪文" : "クリーチャー");
  if (f.role) t.push({ fin: "切り札", early: "序盤のカード", def: "守りのカード", draw: "手札やマナを増やすカード" }[f.role] || f.role);
  return t.join("の");
};
export const leanText = (x) => {
  const t = targetText(x.f);
  const s = Math.abs(x.v) >= 1.5 ? "" : "どちらかというと";
  if (x.a === "charge") return `${t || "カード"}は${s}${x.v > 0 ? "マナに置く" : "マナに置かず残す"}`;
  if (x.a === "use") return `${t || "カード"}は${s}${x.v > 0 ? "先に使う" : "まだ使わず持っておく"}`;
  if (x.a === "atk") return x.v > 0 ? `${t ? t + "で" : ""}${s}攻撃する` : `${t ? t + "での" : ""}攻撃は${s}控える`;
  if (x.a === "hyper") return `${t || "クリーチャー"}は${s}${x.v > 0 ? "ハイパー化する" : "ハイパー化しない"}`;
  if (x.a === "cr") return `相手のクリーチャーへの攻撃は${s}${x.v > 0 ? "する" : "控える"}`;
  return `ブロックは${s}${x.v > 0 ? "する" : "控える"}`;
};
export function lessonLabel(l) {
  if (!l.say && (l.ideas || []).length) return l.ideas.map((k) => (ideaOf(k) || {}).got).filter(Boolean).join("／");
  if (l.say) return l.say;
  const cs = l.cond || [];
  const near = cs.length === 2 && cs[0].k === "turn" && cs[1].k === "turn" && cs[0].op === ">=" && cs[1].op === "<=" ? `${cs[0].v}〜${cs[1].v}ターン目` : "";
  const w = l.when || near || cs.map(cLabel).join("・");
  return `${w ? w + (/(?:時|とき|場合|うち)$/.test(w) ? "は、" : /(?:なら|たら|から|まで)$/.test(w) ? "、" : "なら、") : ""}${(l.lean || []).map(leanText).join("、") || l.src || ""}`;
}
export const lessonSub = (l) =>
  [(l.ideas || []).length ? l.ideas.map(ideaOf).filter(Boolean).map((k) => `${k.st === "on" ? "もうしている" : k.st === "none" ? "まだできない" : "変わる動き"}：${k.act}`).join("　") : "", l.goal ? `目的：${l.goal}` : "", l.why ? `理由：${l.why}` : "", l.when || (l.cond || []).length ? `場面：${l.when || l.cond.map(cLabel).join("・")}` : "", l.except || (l.not || []).length ? `例外：${l.except || l.not.map(cLabel).join("・")}` : "", l.unread ? "まだ動きに結びついていない（次に話す時に考え直す）" : "", l.src ? `教えた文：${l.src}` : "", l.pos ? `教えた時の盤面：${posText(l.pos)}` : ""].filter(Boolean).join("　");

// ---- Gemini に考えてもらう文 ----
const cut = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
const cardLine = (n, c) => {
  if (!c) return `《${sn(n)}》`;
  const faces = [c, ...(c.b || [])];
  return `《${sn(n)}》コスト${c.k || "?"}・${(c.c || []).join("/") || "無色"}・${cut(c.t, 30)}${c.p ? `・パワー${c.p}` : ""}：${cut(faces.map((f) => [(f.a || []).join(" "), f.e || ""].join(" ")).join(" ／ ").replace(/（[^（）]*）/g, ""), 260)}`;
};
export const FORM = [
  "教えの中身（lessons）の書き方：",
  '{"say":"覚えたことを自分の言葉で一言","goal":"何のためか","why":"理由","when":"当てはまる場面（言葉で）","except":"例外（なければ空）","cond":[場面],"not":[例外の場面],"lean":[寄せ方],"sure":true か false,"idea":false}',
  `場面：{"k":"…","op":"<=|>=|==","v":数,"ex":1か0}。k は turn（ターン）・hand・mana・shield・board（自分の手札・マナ・シールド・クリーチャーの数）・ohand・oshield・oboard・oblk（相手の手札・シールド・クリーチャー・起きているブロッカーの数）・omax（相手のいちばん大きいパワー）・ready（攻撃できる自分のクリーチャーの数）・deckN（自分の山札）。0か1の k：lethal（とどめをさせる）・obig（相手に大きいクリーチャー）・oLeth（次のターンにやられそう）・cheat（相手がコストを踏み倒す）・first（先攻）。言葉の k：otype（相手のデッキの型。op は has、v は言葉）・mytype（自分のデッキの型）。例として出ただけの数は ex を 1 にする。ここに書けない場面は when に言葉で書き、cond には近いものだけ入れる。`,
  '寄せ方：{"a":"charge|use|atk|cr|blk|hyper","v":-2〜2,"f":{"names":[カード名],"like":true か false,"tags":[…],"type":"creature|spell","cmin":数,"cmax":数,"civ":"火|水|自然|光|闇","role":"fin|early|def|draw"}}。charge＝マナに置く、use＝使う（マイナスは持っておく）、atk＝プレイヤーを攻撃、cr＝相手のクリーチャーを攻撃、blk＝ブロック、hyper＝ハイパー化する（ハイパーモードを持つクリーチャーだけ）。v は強さ（1＝どちらかというと、2＝強く）。f はどのカードの話か（攻撃全体の話なら省く）。tags は draw・removal・boost・handes・blocker・trigger・big・small・meta（今の相手の動きを止めるカード）・dup（手札にかぶっている）。カード名で教わったことが、そのカードの働きの話なら like を true にして働き（tags など）も書き、似たカードにも応用する。そのカードだけの話なら false。「AよりB」は A をマイナス、B をプラスの2つにする。',
  `考え方："think":["id"]。カード1枚の扱い・手札やマナの枚数ではなく、何を見てどう考えて決めるか（相手の手札・返しのターン・S・トリガーへの備え・盤面の取り方・割り切りなど）を教わった時に、合う id を入れる。lean は空でよい。合う id がなければ think も lean も空のまま、say に考え方をそのまま書く。id の一覧：\n${ideaList()}`,
].join("\n");

// これまでに本人が頼んだCPUの考え方と裁定（2026-12 の会話・docs/reports/done.md から）。話すAIが変わっても引き継ぐために、毎回渡す。
// 手選びのプログラム（cpu.js・cpuHandes.js・cpuAim.js・cpuMeta.js・cpuLoopKit.js）にも同じ決まりが入っている。ここを変えても、そちらは変わらない
export const HOUSE = [
  "カードは、使えるからといって使わない。使う得が、持っておく得を上回る時だけ使う（手札が減るほど得なデッキ・とどめの時は別）。",
  "除去は無駄撃ちしない。倒す価値のある相手（大きい・ブロッカー・次のターンにやられそう）がいる時に使う。",
  "相手に捨てさせる手札の枚数を選べる時は、理由がなければいちばん多く捨てさせる。",
  "マナに置くカードは、置くと失う物（その場面で効くカード・あとで使う切り札やコンボの部品）と比べて、場面ごとに決める。「一度マナに置いたからいつも置いていい」とは考えない。",
  "攻撃は、その場で殴る得と損（相手の手札とS・トリガーが増える・返しに倒される・とどめまでの近さ）を比べて決める。",
  "毎ターン、どう勝つかの狙いと計画を持って動く。",
  "相手がコストを踏み倒してくる時は、踏み倒しを止めるカードを大事にする。",
];
export const RULINGS = [
  "「自分の」「相手の」と書いていないクリーチャーは、お互いのクリーチャーを指す。",
  "「ターンに1回」は、そのクリーチャー1体ごとに数える。上に進化したり出し直したりしたら、また使える。",
  "ツインパクトは、クリーチャー面と呪文面がそれぞれ独立している。",
  "効果の途中で唱えた呪文はすぐ解決する。効果の途中で出たクリーチャーの「出た時」は、もとの効果が終わってから解決する。",
  "効果でブレイクした時も、書いていない限りS・トリガーは使える。",
  "証明できたループは、何回くり返すのも省略できる。",
];
export const RULE_CARD = [[/創世竜/, "《創世竜》がAとBの2体いる時、Aがタマシードを自分の下に入れたら、対象がなくなるので、そのタマシードの分のBの効果は何もせずに終わる（公式Q&A 48038）。"], [/ヴァイプシュ/, "《ヴァイプシュ》は、呪文を唱えた時にもう墓地にある時だけ戻る。"]];
const houseText = (names) =>
  [
    `プレイヤーが前から頼んでいる考え方（いつも守る。今の言葉で直された所だけ、今の言葉を優先する）：\n${HOUSE.map((x) => "・" + x).join("\n")}`,
    `ルールの裁定（自分の知識とちがっても、カードの文とこの裁定を優先する）：\n${[...RULINGS, ...RULE_CARD.filter(([re]) => (names || []).some((n) => re.test(n))).map((x) => x[1])].map((x) => "・" + x).join("\n")}`,
  ].join("\n\n");

// S：{ now（いまの場面の説明）, cards:{名前:カード}, cands:[文], chat:[{who,t}], rules:[{id,label}], unread:[文], about（場面がこの教えの場面か）, note（この言葉についてのメモ） }
const sceneText = (S) => (S.now ? `${S.about ? "話している場面" : "さっきの対戦の場面（この話のこととは限らない。関係がなければ使わない）"}：\n${cut(S.now, 900)}` : "場面の記録はない（一般の話として考える）。");
const candText = (S) => ((S.cands || []).length ? `その時に考えた候補と、簡単な対戦を何回か試した勝率（目安。効果の細かい所は入っていないので、10%くらいの差はあてにならない）：\n${S.cands.join("\n")}` : "");
const cardsText = (S, n = 18) => {
  const names = Object.keys(S.cards || {}).slice(0, n);
  return names.length ? `関係するカードの文（ルールはこの文のとおり。書いていない効果を作らない）：\n${names.map((x) => cardLine(x, S.cards[x])).join("\n")}` : "";
};
const pastText = (S, text) => [
  (S.chat || []).length ? `これまでの会話：\n${S.chat.slice(-10).map((x) => `${x.who === "user" ? "プレイヤー" : "CPU"}：${cut(x.t, 220)}`).join("\n")}` : "",
  (S.rules || []).length ? `今までに教わって覚えていること（id：内容）：\n${S.rules.slice(-30).map((r) => `${r.id}：${cut(r.label, 170)}`).join("\n")}` : "",
  (S.unread || []).length ? `前に教わったけれど、まだ意味を決められていない文（今ならわかるものは lessons に入れる）：\n${S.unread.slice(-3).map((x) => "・" + cut(x, 120)).join("\n")}` : "",
  (S.words || []).length ? `プレイヤーの言葉づかい（意味がおかしい物は、前の自分の聞きちがい。使わない）：${S.words.slice(-20).map((x) => `${x.w}＝${x.to}`).join("、")}` : "",
  houseText(Object.keys(S.cards || {})),
  termText(text, S.words),
];
const HEAD = "あなたはデュエル・マスターズの対戦をするCPU自身です。いま、一緒に強くなろうとしているプレイヤーと話しています。プレイヤーの言葉を自分の頭で考えて、返事をしてください。";
const HOW = [
  "考え方：",
  "・まず、この言葉が何かを決める。①教え（こう動いてほしい・こう考えてほしい）②質問（なんで？ どう思う？）③不満・念押し（「前にも言ったのに」「また同じ事してる」）④前の質問への返事 ⑤ただの感想。lessons に入れるのは①だけ（③でも、中に考え方が入っていれば think の id で入れる）。1つの文に①と②がまざっていたら、理由に答えたうえで教えも受け取り、kind は teach にする。",
  "・②の質問には、まず理由を自分の言葉で答える。「なんで〜しなかったの？」は、記録の候補と勝率・手札・計画から理由を言い、いま見てまちがいだったと思えばそう認める。質問された動きを「いつも〜する」という決まりに変えて覚えない（その場面ではそうしてほしかったのだと読める時だけ、その場面の cond をつけ、idea を true にして入れてよい）。",
  "・③は、これまでの会話と、今までに覚えたことの続きとして読む。何を何度も言われているのかを会話から見つけて言い、それと食いちがう、前に覚えた固定の決まりの id を doubt に入れる。「どの動きを変えればよかった？」のように、もう言われた事を聞き返さない。",
  "・まず、何のためにそう言っているのかを考える。言葉どおりの決まりにせず、目的・理由・当てはまる場面・例外に分けて受け取る。例に出たターン数やカードは例として扱う。",
  "・「その場で一番いい手を選ぶ」「決めつけで動かない」「先のターンまで考える」のような大きな考え方は、think の id で受け取る。「3ターン目までは必ず〜する」「手札が何枚以下なら〜する」のような、本人が言っていない固定の決まり（ターン・枚数・カードの種類で決める物）に変えて lean に書かない。",
  "・だれの話か（相手の手札か自分の手札か、相手のターンか自分のターンか）を先に決める。「相手の手札」「相手の次の動き」の話を、自分の手札の枚数やマナの話に置きかえない。",
  "・カードや枚数の話でなければ、考え方の教えとして think に入れる。返事では、何を覚えたか・どの動きが変わるかを短く言う。「もうしている」物はそう伝え、「まだ動きにできない」物・一覧にない物は、できるふりをせず、まだ動きにできないと正直に言う。「全部のデッキで」と言われた教えは、デッキやターンの場面をつけない。",
  "・次に、その場面の盤面・カードの文・候補の勝率と突き合わせて、自分はどう思うかを決める。賛成ならどこがよいか、気になる所があれば反対の理由や別の手を具体的に言う。気をつかって何でも賛成しない。反対でも、教わったことは捨てずに、合う場面をしぼって覚える。",
  "・前に覚えたことと食いちがう時は、どちらかを消す前に、場面で使い分けられないか考える。言い直し・取り消しの時だけ、合わなくなった id を replace に入れる。",
  "・似た別の場面にも同じ考えが使えるなら応用する。ただし、1つの場面の話から「このカードはいつもマナに置いていい」のような広い決まりを作らない。使えるからといって使うのがよいとも限らない。",
  "・「4ターン目ね」「ちがう」「やった方がいい」のような短い返事は、これまでの会話の直前の話の続き。何の話かを会話から読み取り、直前の話と合わせて1つの教えにする。「ちがう」なら、直前に覚えた id を replace に入れる。「どっちでもない」「ちがう」は、あなたの前の質問や受け取り方への返事。それ自体を教えとして lessons に入れない。",
  "・前の会話で出した選択肢や質問を、もう一度出さない。受け取り方が外れたら、相手の話か自分の話か、のように大きく聞き直す。",
  "・「損より得が大きい」のような損得の比べは、why に入れ、どの動きをしてほしいのかを lean に書く。動きが書かれていなければ、直前に話していた動きのこと。",
  "・言葉の意味の説明（「走るは攻撃するという意味」）は、動きの教えではない。lessons に入れず、words に入れる。文の途中で切れた動詞（「サーチするか」の「サーチす」など）を、知らない言葉として聞かない。",
  "・プレイヤーの言葉づかい・用語の意味・カード名のどれにもなく、あなたも意味に自信がない用語があって、その意味で受け取り方が変わる時だけ、その言葉を1つ unknown に入れ、lessons は空にする。知っている言葉・前後から読み取れる言葉は入れない。",
  "・意味が2通り以上に読めて、答えで動きが変わる時だけ、最後に短く1つ聞く（ask）。聞き返しばかりにしない。わかる分は先に答える。",
  "・返事（reply）は、友だちと話すような自然な日本語で2〜5文。決まり文句（「わかった！こうするね」「〜ということだね」など）で始めず、毎回ちがう言い方にする。箇条書き・記号の飾り・JSONやプログラムの言葉は使わない。カード名は《》で書く。確かめていないことは言い切らない。",
].join("\n");
const ANS = '"reply":"返事","kind":"teach|question|complaint|answer|talk","view":"agree|partly|disagree|ask","lessons":[教えの中身（0〜3個）],"replace":["やめる id"],"doubt":["今の言葉と食いちがうので、やめたほうがよさそうな id（消すかは本人が決める）"],"words":[{"w":"言葉","to":"その意味"}],"ask":"聞き返し（なければ空）","unknown":"意味のわからない用語（なければ空）"';
const ANS2 = "プレイヤーが教えたことではなく、あなたが思いついた手や、プレイヤーが「どう思う？」と聞いただけのことを lessons に入れる時は idea を true にする。質問・不満・動きに関係のない話なら lessons は空にする。";
export function talkPrompt(text, S = {}) {
  return [HEAD, sceneText(S), cardsText(S), candText(S), ...pastText(S, text), S.note ? `この言葉についてのメモ：\n${cut2(S.note, 900)}` : "", `プレイヤーの言葉：「${cut(text, 700)}」`, HOW, FORM, `答えは JSON だけ：{${ANS}}。${ANS2}`].filter(Boolean).join("\n\n");
}
const cut2 = (s, n) => String(s || "").trim().slice(0, n);
// たまっていた言葉を、1回でまとめて考える（回数の節約）。items：[{ text, now, about, cands, note }]（送った順）
export function talkManyPrompt(items, S = {}) {
  return [
    HEAD,
    `プレイヤーの言葉が${items.length}個たまっています（番号は送った順）。1つずつ別に考え、それぞれに返事をします。あとの言葉が前の言葉の続き・言い直しなら、つなげて読みます。`,
    cardsText(S, 24),
    ...pastText(S, items.map((x) => x.text).join("\n")),
    ...items.map((x, i) => [`【${i + 1}】プレイヤーの言葉：「${cut(x.text, 700)}」`, sceneText(x), candText(x), x.note ? `メモ：${cut2(x.note, 600)}` : ""].filter(Boolean).join("\n")),
    HOW,
    FORM,
    `答えは JSON だけ：{"items":[{"no":1,${ANS}}]}。全部の番号に1つずつ答える。同じ教えは、いちばん合う番号の lessons に1回だけ入れる。${ANS2}`,
  ].filter(Boolean).join("\n\n");
}
// 作戦：デッキと教えから、次の対戦の考え方を1回だけ考える
export function planPrompt(S = {}) {
  return [
    "あなたはデュエル・マスターズの対戦をするCPU自身です。次の対戦の前に、自分のデッキとプレイヤーから教わったことから、作戦を考えてください。",
    `自分のデッキ：\n${(S.deck || []).map((x) => `${x.q}枚 ${cardLine(x.n, x.c)}`).join("\n")}`,
    (S.rules || []).length ? `教わって覚えていること：\n${S.rules.slice(-30).map((r) => "・" + cut(r.label, 140)).join("\n")}` : "教わったことはまだない。",
    houseText((S.deck || []).map((x) => x.n)),
    S.last ? `さっきの対戦（${S.win ? "勝ち" : "負け"}）：\n${cut(S.last, 2500)}` : "",
    "考え方：カードの文から勝ち方を決め、序盤・中盤・とどめで何を優先するか、どんな時に作戦を変えるかを考える。教わったことと食いちがわないようにする。さっきの対戦でよくなかった所があれば直す。どのデッキにも言える当たり前のことは書かない。カードの文にない効果を作らない。",
    FORM,
    '答えは JSON だけ：{"reply":"作戦を3〜4文で（自然な日本語）","lessons":[4個まで]}。lean のない lessons は書かない。',
  ].filter(Boolean).join("\n\n");
}

// 前に教わったことの見直し（cpuRecheck.js）：何件かをまとめて1回で読み直す。items：[{ id, text, q（その時の質問）, card, now:[今の受け取り方] }]
export function recheckPrompt(items, S = {}) {
  const names = Object.keys(S.cards || {}).slice(0, 30);
  return [
    "あなたはデュエル・マスターズの対戦をするCPU自身です。前にプレイヤーから教わった言葉を、読みちがいがないか読み直しています。前の自分は言葉の型だけで受け取っていたので、意味を取りちがえたり、広く取りすぎたり、メモしただけで終わったりしています。",
    names.length ? `関係するカードの文：\n${names.map((n) => cardLine(n, S.cards[n])).join("\n")}` : "",
    houseText(names),
    (S.known || []).length ? `もう読み直して理解したこと（同じ意味なら same にこの id を書く）：\n${S.known.map((x) => `${x.id}：${cut(x.label, 100)}`).join("\n")}` : "",
    `読み直す言葉：\n${items.map((x) => `[${x.id}]${x.q ? `（聞いたこと：${cut(x.q, 60)}）` : ""}「${cut(x.text, 200)}」${x.ctx ? `（その時：${cut(x.ctx, 420)}）` : ""} 前の受け取り方：${(x.now || []).map((y) => cut(y, 60)).join("／") || "決まりにできずメモだけ"}`).join("\n")}`,
    [
      "読み直し方：",
      "・まず自分で考えて理解する。カードの文や、ほかの言葉と合わせればわかるものは聞かない。",
      "・同じ意味のものは1つにまとめる（あとのほうを same にする）。",
      "・前の受け取り方で合っていれば ok。ちがう・広すぎる・決まりになっていないなら fix にして、正しい中身を lesson に書く。前の決まりが広すぎるなら、場面をしぼる。",
      "・どの場面のことか、どう動いてほしいかが2通り以上に読めて、動きが変わる時だけ ask。聞くのは1つだけ、短く、前の言葉をどう受け取ったかも mean に書く。",
      "・大きな考え方（その場で一番いい手を選ぶ・決めつけで動かない・先のターンまで考える など）を、「3ターン目までは必ず〜する」のような固定の決まりに変えて受け取っていたら fix にし、think の id で書き直す。質問（なんで？）や不満・念押しを決まりにしていたら none。",
      "・動きに関係のない感想・質問・その時だけの返事は none（前の受け取り方で決まりになっていれば、その決まりはやめる）。",
    ].join("\n"),
    FORM,
    '答えは JSON だけ：{"items":[{"id":"…","st":"ok|fix|same|ask|none","same":"同じ意味の id（same の時）","mean":"どう受け取ったか（一言）","lesson":教えの中身（fix の時）,"ask":"聞くこと1つ（ask の時）"}]}。読み直す言葉の全部に1つずつ答える。',
  ].filter(Boolean).join("\n\n");
}

// ---- 答えを読む（決まりの中のものだけ受け取る） ----
const TAGS = ["draw", "removal", "boost", "handes", "blocker", "trigger", "big", "small", "creature", "spell", "meta", "dup"];
const num = (x) => (x !== "" && x != null && Number.isFinite(+x) ? +x : null);
const clean = (x, n) => String(x == null ? "" : x).replace(/[<>\\]/g, "").replace(/[ \t]+/g, " ").trim().slice(0, n);
export function cleanCond(c) {
  if (!c || !COND_KEYS.includes(c.k)) return null;
  if (TEXT.includes(c.k)) return clean(c.v, 14) ? { k: c.k, op: "has", v: clean(c.v, 14) } : null;
  const v = c.v === true ? 1 : c.v === false ? 0 : num(c.v);
  if (v == null) return null;
  if (BOOL.includes(c.k)) return { k: c.k, op: "==", v: v ? 1 : 0 };
  if (!["<=", ">=", "=="].includes(c.op)) return null;
  return { k: c.k, op: c.op, v: Math.max(0, Math.min(c.k === "omax" ? 99000 : 40, v)), ...(c.ex ? { ex: 1 } : {}) };
}
// カード名：略した名前を、知っているカードの名前にする（見つからなければ捨てる）
const findName = (x, known) => {
  const s = sn(clean(x, 60)).replace(/[《》]/g, "");
  return s ? known.find((n) => n === s || sn(n) === s) || known.find((n) => String(n).split("／").includes(s)) || known.find((n) => s.length >= 3 && sn(n).startsWith(s)) || "" : "";
};
export function cleanLean(x, known = []) {
  if (!x || !["charge", "use", "atk", "cr", "blk", "hyper"].includes(x.a) || !num(x.v)) return null;
  const g = x.f && typeof x.f === "object" ? x.f : {};
  const f = {};
  if (Array.isArray(g.names) && g.names.length) {
    f.names = [...new Set(g.names.map((n) => findName(n, known)).filter(Boolean))].slice(0, 6);
    if (!f.names.length) return null; // 知らないカードの話を、全部のカードの話に広げない
    if (g.like) f.like = true;
  }
  if (Array.isArray(g.tags)) f.tags = g.tags.filter((t) => TAGS.includes(t)).slice(0, 3);
  if (f.tags && !f.tags.length) delete f.tags;
  if (g.type === "creature" || g.type === "spell") f.type = g.type;
  if (num(g.cmin) != null) f.cmin = num(g.cmin);
  if (num(g.cmax) != null) f.cmax = num(g.cmax);
  if (["火", "水", "自然", "光", "闇"].includes(g.civ)) f.civ = g.civ;
  if (["fin", "early", "def", "draw"].includes(g.role)) f.role = g.role;
  const any = !!(f.names || hasFeat(f));
  // マナに置く・使うは、どのカードの話かがないと意味がない（「何も使わない」だけは受け取る）
  if (!any && (x.a === "charge" || x.a === "hyper" || (x.a === "use" && +x.v > 0))) return null;
  return { a: x.a, v: Math.max(-2, Math.min(2, +x.v)), ...(any ? { f } : {}) };
}
// o：{ known:[カード名], turn（振り返りのターン。1つの場面の話） }
export function cleanLesson(x, o = {}) {
  if (!x || typeof x !== "object") return null;
  const lean = (Array.isArray(x.lean) ? x.lean : []).map((y) => cleanLean(y, o.known || [])).filter(Boolean).slice(0, 5);
  const cond = (Array.isArray(x.cond) ? x.cond : []).map(cleanCond).filter(Boolean).slice(0, 4);
  const not = (Array.isArray(x.not) ? x.not : []).map(cleanCond).filter(Boolean).slice(0, 3);
  // 1つの場面の話から「このカードはマナに置いていい」のような広い決まりを作らない：場面が書かれていなければ、そのターンの前後だけにする
  const one = (y) => (y.a === "charge" && y.v > 0 && y.f && y.f.names) || (y.a === "atk" && !y.f && !not.length && !clean(x.when, 60)) || y.a === "hyper";
  if (o.turn && !cond.length && lean.some(one)) cond.push({ k: "turn", op: ">=", v: Math.max(1, o.turn - 1) }, { k: "turn", op: "<=", v: o.turn + 1 });
  const ideas = [...new Set((Array.isArray(x.think) ? x.think : []).map(String).filter((k) => ideaOf(k)))].slice(0, 3);
  ideas.map(ideaOf).forEach((k) => k.lean && !lean.length && (lean.push(...k.lean), (k.cond || []).forEach((c) => cond.push(c))));
  const l = { say: clean(x.say, 90), goal: clean(x.goal, 60), why: clean(x.why, 90), when: clean(x.when, 60), except: clean(x.except, 60), cond, not, lean, ...(x.sure === false ? { sure: false } : {}), ...(x.idea ? { idea: true } : {}), ...(ideas.length ? { ideas } : {}) };
  return l.say || l.why || lean.length || ideas.length ? l : null;
}
// 答えの文から JSON を取り出す。```の囲み・前後の文・終わりの余分なカンマ・途中で切れた分（閉じていない括弧）は直して読む
export const jsonOf = (t) => {
  if (t && typeof t === "object") return t;
  const s = String(t || "");
  const a = s.indexOf("{");
  if (a < 0) return null;
  const go = (x) => {
    try {
      const j = JSON.parse(x);
      return j && typeof j === "object" ? j : null;
    } catch {
      return null;
    }
  };
  const fix = (x) => x.replace(/,\s*([}\]])/g, "$1");
  const b = s.lastIndexOf("}");
  const whole = b > a ? go(s.slice(a, b + 1)) || go(fix(s.slice(a, b + 1))) : null;
  if (whole) return whole;
  // 最初の { から読み、全部閉じた所か、切れた所まで。切れていたら、最後に区切りのよかった所で閉じる
  const st = [];
  let str = false, esc = false, safe = null;
  for (let i = a; i < s.length; i++) {
    const c = s[i];
    if (str) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') str = false;
      continue;
    }
    if (c === '"') str = true;
    else if (c === "{" || c === "[") st.push(c === "{" ? "}" : "]");
    else if (c === "}" || c === "]") {
      st.pop();
      if (!st.length) return go(fix(s.slice(a, i + 1)));
      safe = [i + 1, st.slice()];
    } else if (c === "," && st.length) safe = [i, st.slice()];
  }
  return safe ? go(fix(s.slice(a, safe[0]) + safe[1].reverse().join(""))) : null;
};
export function parseTalk(text, o = {}) {
  const j = jsonOf(text);
  const reply = j && clean(j.reply, 700);
  if (!reply) return null; // 返事のない答えは使わない
  return {
    reply,
    view: ["agree", "partly", "disagree", "ask"].includes(j.view) ? j.view : "",
    lessons: (Array.isArray(j.lessons) ? j.lessons : []).map((x) => cleanLesson(x, o)).filter(Boolean).slice(0, 4),
    replace: (Array.isArray(j.replace) ? j.replace : []).map(String).filter((x) => (o.ids || []).includes(x)).slice(0, 8),
    doubt: (Array.isArray(j.doubt) ? j.doubt : []).map(String).filter((x) => (o.ids || []).includes(x)).slice(0, 6),
    kind: ["teach", "question", "complaint", "answer", "talk"].includes(j.kind) ? j.kind : "",
    ask: clean(j.ask, 120),
    unknown: clean(j.unknown, 12).replace(/[「」『』《》]/g, ""),
    words: (Array.isArray(j.words) ? j.words : []).map((x) => x && { w: clean(x.w, 12), to: clean(x.to, 16) }).filter((x) => x && x.w && x.to && !/[《》]/.test(x.w + x.to)).slice(0, 3),
  };
}

// 見直しの答え → { id: { st, same, mean, lesson, ask } }（知っている id だけ）
export function parseRecheck(text, o = {}) {
  const j = jsonOf(text);
  if (!j || !Array.isArray(j.items)) return null;
  const out = {};
  const ids = o.ids || [];
  j.items.forEach((x) => {
    const id = x && String(x.id);
    if (!ids.includes(id) || out[id]) return;
    const r = { st: x.st, mean: clean(x.mean, 120) };
    if (x.st === "fix") {
      r.lesson = cleanLesson(x.lesson, o);
      if (!r.lesson || !(r.lesson.lean.length || (r.lesson.ideas || []).length)) return; // 中身のない「わかった」は受け取らない（まだ読めていないまま残す）
    } else if (x.st === "same") {
      r.same = String(x.same || "");
      if (r.same === id || !(ids.includes(r.same) || (o.knownIds || []).includes(r.same))) return;
    } else if (x.st === "ask") {
      r.ask = clean(x.ask, 120);
      if (!r.ask) return;
    } else if (x.st !== "ok" && x.st !== "none") return;
    out[id] = r;
  });
  return out;
}

// ---- Gemini が使えない時の控え：文の作りから、目的・理由・場面・例外を分ける ----
const DONE = "(?:る|い|た|だ|う|く|ぬ|む|ん)";
export function dissect(text) {
  const t = String(text || "").trim();
  const out = { goal: "", why: "", when: "", except: "", core: t, all: t, hard: HARD.test(t) };
  const take = (re, k, i = 1) => {
    const m = re.exec(out.core);
    if (!m || !m[i] || m[i].replace(/[、。\s]/g, "").length < 2) return;
    out[k] = m[i].replace(/^(?:ただし|ただ|でも|だけど|けど|とはいえ|なぜなら|だって|理由は|[、。\s])+/, "").trim();
    out.core = (out.core.slice(0, m.index) + out.core.slice(m.index + m[0].length)).replace(/^[、。\s]+/, "").replace(/([、。])[、。]+/g, "$1");
  };
  // 例外：「ただし〜の時は別」「〜以外は」「〜を除いて」
  take(new RegExp("(?:[。、]|^)(?:ただし|ただ|でも|だけど|とはいえ)[、]?([^。]+?)(?:時|とき|場合|相手|なら)(?:は|には|だけは?)?(?:別|例外|いい|良い|OK|ok|大丈夫|しなくて(?:も)?いい|気にしな)[^。]*"), "except");
  // 「でも〜の時は使っていい」「ただし〜なら攻めて」：前の文と反対のことを許す場面も例外
  if (!out.except) take(/[。、](?:ただし|ただ|でも|だけど|とはいえ)[、]?([^。]+?)(?:時|とき|場合|なら)(?:は|には|だけは?)?[^。]*/, "except");
  if (!out.except) take(/([^。、]+?)(?:の時|のとき|の場合)?(?:以外|を除い)(?:は|て(?:は)?|の時は)?、?/, "except");
  // 理由：「〜だから」「〜ので」「なぜなら〜」（「序盤から」「大きいクリーチャーから」は理由ではない）
  take(new RegExp("(?:なぜなら|だって|理由は)、?([^。]+)"), "why");
  if (!out.why) take(new RegExp("([^。]*?" + DONE + ")(?:から|ので|し)(?:ね|さ|です|だよ)?(?:[、。]|$)"), "why");
  // 目的：「〜したいから」「〜するために」「〜できるように」
  const g = /([^。、]*?(?:たい|ために|ように))(?=[、。]|$)/.exec(out.why || out.core);
  if (g && !/ない(?:ように|ために)$/.test(g[1]) && g[1].length >= 4 && !/^(?:して|する)?ほしい/.test(g[1])) out.goal = g[1].replace(/(?:ために|ように)$/, "");
  out.except = out.except.replace(/の$/, "");
  const w = /([^。、]*?(?:時|とき|場合|なら|たら|うち))(?:は|に|には)?/.exec(out.core);
  if (w) out.when = w[1].replace(/^[^は。、]{2,14}は(?=相手|自分|手札|マナ|シールド|\d)/, "");
  return out;
}

// 控えの読み方：文から「何を・どうする（しない）・どんな時」を取り出して教えの形にする。
// 前の読み方（cpuPolicy.js）は「殴るのはやめて」を「強気に攻める」、「盤面を作ってから殴って」を「いつも攻める」、「〜の時だけ使って」を「いつも使う」と読んでいた。
// → 教えの配列（読めなければ空）。D：dissect の結果、cards：文に出てくるカード名、conds(s)：文の条件（cpuPolicy.js の condsIn）
const NEG = /(?:[かがさたなばまらわあ]|し|せ|来|出)?(?:ない(?:で|よう|ほう|方)|なくて(?:いい|良い)|ずに|せず)|やめ|止め|控え|避け|ダメ|だめ|駄目|禁止|慎重|我慢|がまん|早すぎ|もったいな/;
const VERB = {
  atk: /殴|攻撃|攻め|ブレイク|(?:シールド|盾)を?割|アタック/,
  charge: /マナ(?:ゾーン)?(?:に|へ)?は?(?:置|おい|おか|おく|埋め|し)|チャージ|埋め/,
  keep: /温存|残し|残す|残して|持って(?:おい|おく)|キープ|とって(?:おい|おく)|取って(?:おい|おく)|握って/,
  use: /使|出[さしすせそ]|出て|唱え|撃[ちつっ]|打[ちつっ]|投げ|召喚/,
  blk: /ブロック/,
};
const WORDS = [
  [/除去/, { tags: ["removal"] }],
  [/ドロー|サーチ|手札(?:を|が)?増や/, { tags: ["draw"] }],
  [/ブースト|マナ加速/, { tags: ["boost"] }],
  [/ハンデス/, { tags: ["handes"] }],
  [/ブロッカー(?!(?:に|が|を(?:倒|どか|除去)))/, { tags: ["blocker"] }],
  [/切り札|フィニッシャー/, { role: "fin" }],
  [/メタ(?:カード|クリーチャー|札)?/, { tags: ["meta"] }],
  [/(?:重い|大きい|大型の?)(?:カード|クリーチャー|札)/, { tags: ["big"] }],
  [/(?:軽い|小さい|小型の?)(?:カード|クリーチャー|札)/, { tags: ["small"] }],
  [/かぶ|2枚目|同じカード/, { tags: ["dup"] }],
  [/呪文/, { type: "spell" }],
];
// 決まった言葉はないが、ねらいがわかる言い方（読みは仮。sure: false で弱めに効かせ、返事でどう受け取ったかを言う）
const GIST = [
  [/粘(?:っ|り|る|れ)|しぶとく/, { goal: "すぐ負けずに長く戦うこと", say: "とどめが見えない間は、守りを残して粘る", not: [{ k: "lethal", op: "==", v: 1 }], lean: [{ a: "blk", v: 1.5 }, { a: "atk", v: -0.7, f: { tags: ["blocker"] } }, { a: "use", v: 0.6, f: { tags: ["blocker"] } }] }],
  [/負けない(?:か|こと|よう|プレイ|動き)|勝ち急/, { goal: "勝ちを急ぐより、負けないこと", say: "とどめが見えない間は攻め急がず、やられない形を先に作る", not: [{ k: "lethal", op: "==", v: 1 }, { k: "oshield", op: "<=", v: 2 }], lean: [{ a: "atk", v: -1 }, { a: "blk", v: 1 }] }],
  [/嫌がる|いやがる|嫌な(?:こと|動き)|相手(?:を|の(?:動き|デッキ))(?:を)?(?:見て|邪魔|じゃま)/, { goal: "相手のやりたいことを止めること", say: "相手の動きに刺さるカードを残しておいて、先に使う", lean: [{ a: "use", v: 1.2, f: { tags: ["meta"] } }, { a: "charge", v: -1.2, f: { tags: ["meta"] } }] }],
];
export function readLocal(D, cards, conds) {
  const t = D.core || "";
  const only = /(?:時|とき|場合|相手|なら|デッキ)(?:に)?だけ/.test(t);
  const after = /([^。、]*?)(?:て|で)から(?=[^。]*(?:殴|攻撃|攻め|割|使|出))/.exec(t);
  // 場面：例として出た数（「3ターン目とか」）・はっきりした条件・言葉の条件
  const cond = [];
  const add = (c) => c && !cond.some((x) => x.k === c.k && x.op === c.op) && cond.push(c);
  const ex = /(\d+)ターン目?(?:とか|など|なんか|あたり|くらい|ぐらい|ごろ|みたいな)/.exec(t.normalize("NFKC"));
  if (ex) add({ k: "turn", op: "==", v: +ex[1], ex: 1 });
  conds(t).map((c) => (c.k === "otype" ? { ...c, op: "has" } : c)).forEach(add);
  if (/先[行攻]/.test(t)) add({ k: "first", op: "==", v: 1 });
  if (/後攻/.test(t)) add({ k: "first", op: "==", v: 0 });
  if (/負けそう|やられそう|とどめを(?:さ|刺)されそう/.test(t)) add({ k: "oLeth", op: "==", v: 1 });
  if (/(?:1|一)体(?:だけ)?(?:で|しか)/.test(t.normalize("NFKC"))) add({ k: "ready", op: "<=", v: 1 });
  if (/踏み倒/.test(t)) add({ k: "cheat", op: "==", v: 1 });
  const not = (D.not || []).slice();
  // どのカード
  const f = cards.length ? { names: cards } : (WORDS.find(([re]) => re.test(t)) || [])[1] || null;
  const out = [];
  const base = { goal: D.goal, why: D.why, when: D.when, except: D.except, not };
  const verbs = Object.keys(VERB).filter((k) => VERB[k].test(t));
  const a = verbs.includes("atk") && !(f && verbs.includes("use")) ? "atk" : verbs.includes("blk") ? "blk" : verbs.includes("charge") ? "charge" : verbs.includes("keep") ? "keep" : verbs.includes("use") ? "use" : "";
  // 動詞のあとの打ち消しを見る（「殴るのはやめて」「出さないで」）。「相手に何も出させない」のような動詞の前の打ち消しは見ない
  const m = a && VERB[a].exec(t);
  const neg = m ? NEG.test(t.slice(m.index)) || /慎重|むやみ|無闇/.test(t.slice(0, m.index)) : false;
  const soft = /なるべく|できれば|できるだけ|ちょっと|少し/.test(t) ? 1 : 1.6;
  let lean = null;
  if (a === "atk" || a === "blk") lean = [{ a, v: neg ? -soft : soft, ...(f && a === "atk" && f.names ? { f } : {}) }];
  else if (f && a === "charge") lean = [{ a: "charge", v: neg ? -soft : soft, f }];
  else if (f && a === "keep") lean = [{ a: "use", v: neg ? soft : -soft, f }, ...(neg ? [] : [{ a: "charge", v: -1, f }])];
  else if (f && a === "use") lean = [{ a: "use", v: neg ? -soft : soft, f }];
  if (!lean) {
    const g = GIST.find(([re]) => re.test(D.all || t));
    if (!g) return [];
    return [{ cond, ...base, ...g[1], not: [...not, ...(g[1].not || [])].slice(0, 3), sure: false, gist: true }];
  }
  if (after && a === "atk" && !neg) {
    // 「〜を作ってから殴って」：それまでは待つ、そろったら攻める
    const ready = after[1] + "てから";
    const c = cond.length ? cond : /盤面|並べ|そろえ|揃え|数/.test(after[1]) ? [{ k: "ready", op: ">=", v: 3 }] : [{ k: "board", op: ">=", v: 2 }];
    out.push({ ...base, cond: c, lean, when: ready, say: `${ready}攻める` });
    out.push({ ...base, cond: [], not: c.slice(0, 1).concat(not).slice(0, 1), lean: [{ a: "atk", v: -1.2 }], when: "そろうまで", say: `${dictForm(after[1])}まで攻めずに待つ` });
    return out;
  }
  // 言われた場面を盤面から見分けられない：弱めに寄せて、そのことを返事で言う
  const blind = !!D.when && !cond.length;
  out.push({ ...base, cond, lean, ...(blind ? { sure: false, blind: true } : {}) });
  // 「〜の時だけ」：ほかの場面では反対に寄せる
  if (only && cond.length) out.push({ ...base, cond: [], not: cond.slice(0, 3), lean: lean.map((x) => ({ ...x, v: -x.v * 0.75 })), when: "それ以外の時" });
  return out;
}

// 盤面から見た、よい所と気になる所（控えの返事に使う）。topic：atk（攻める）・hold（攻めない）・keep（使わず残す）・use（使う）・mana・""
export function weigh(topic, s) {
  const pro = [];
  const con = [];
  if (!s) return { pro, con };
  const P = (c, t) => c && pro.push(t);
  const C = (c, t) => c && con.push(t);
  if (topic === "atk") {
    P(s.osh <= 2, `相手のシールドはあと${s.osh}枚で、押し切れそう`);
    P(!s.ob, "相手の場が空いていて、殴り返される心配が少ない");
    P(s.bz >= s.ob + 2, `クリーチャーの数で${s.bz}対${s.ob}と勝っている`);
    C(s.osh >= 4 && s.bz <= 1, `${s.bz}体だけでシールド${s.osh}枚は遠くて、相手の手札を増やすだけになりそう`);
    C(s.omax > s.pmax && s.ob, "殴ってタップすると、相手の大きいクリーチャーに倒されやすい");
    C(s.sh <= 2 && s.ob, `自分のシールドが${s.sh}枚しかなくて、守りが薄くなる`);
  } else if (topic === "hold") {
    P(s.osh >= 4 && s.bz <= 1, `${s.bz}体だけでシールド${s.osh}枚を割りに行っても、相手の手札が増えるだけになりやすい`);
    P(s.sh <= 2 && s.ob, `自分のシールドが${s.sh}枚で、今は守りも大事`);
    C(s.osh <= 2, `相手のシールドはあと${s.osh}枚なので、ここで止まると勝つ機会を逃しそう`);
    C(!s.ob, "相手の場が空いている間に殴らないと、立て直す時間をあげてしまいそう");
  } else if (topic === "keep") {
    P(s.hand <= 2, `手札が${s.hand}枚しかなくて、使うと次の手がなくなる`);
    P(!s.ob, "相手の場に狙う相手がいない");
    C(s.free > 2, `マナが${s.free}枚余るので、使わないともったいない面もある`);
    C(s.ob >= s.bz + 2, `相手のクリーチャーが${s.ob}体いて、待つと押されそう`);
  } else if (topic === "use") {
    P(s.hand >= 4, `手札が${s.hand}枚あって、使っても次の手が残る`);
    P(s.ob > s.bz, `場で${s.bz}対${s.ob}と負けていて、早く動きたい`);
    C(s.hand <= 2, `手札が${s.hand}枚しかなくて、使うと息切れしそう`);
  } else if (topic === "mana") {
    P(s.t <= 4, `${s.t}ターン目なら、マナが伸びるほど次の動きが強くなる`);
    C(s.hand <= 2, `手札が${s.hand}枚なので、マナに置くと動けなくなりそう`);
    C(s.mana >= 7, `もう${s.mana}マナあって、これ以上はカードを残すほうがよいかもしれない`);
  }
  return { pro, con };
}
// 場面の記録がない時の「気をつけたい所」
export const CAUTION = {
  atk: "ただ、1体だけで遠いシールドを割ると相手の手札を増やしてしまうので、数がそろっているかは見たい",
  hold: "ただ、待ちすぎると相手に立て直す時間をあげるので、とどめが見えた時や相手の場が空いた時は攻めたい",
  keep: "ただ、持ったまま使えずに負けるのもこわいので、やられそうな時は使いたい",
  use: "ただ、使えるからといって毎回使うと手札が切れるので、使って何が良くなるかは見たい",
  mana: "ただ、あとで使うカードまでマナに置くと困るので、その時の手札しだいで変えたい",
};
export const topicOf = (act) => {
  if (!act) return "";
  if (act.k === "atk") return { more: "atk", all: "atk", no: "hold", less: "hold", def: "hold", judge: "hold" }[act.v] || "";
  if (act.k === "lethal") return "atk";
  if (act.k === "useJudge" || act.k === "hand" || act.k === "removal" || (act.k === "fin" && act.v === "keep") || (act.k === "use" && act.v === "avoid") || (act.k === "card" && act.v === "hold") || (act.k === "attr" && act.v === "avoid")) return "keep";
  if (act.k === "use" || (act.k === "card" && act.v === "use") || act.k === "fin" || (act.k === "attr" && act.v === "pre")) return "use";
  if (act.k === "charge" || act.k === "chargeKind" || act.v === "mana") return "mana";
  return "";
};
