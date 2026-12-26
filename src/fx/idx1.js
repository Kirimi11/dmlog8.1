// 仕分け表の「読み取りの疑い」から見つけた違い（担当 card-index・12-27）。純粋な関数だけ
const N = (s) => String(s || "").normalize("NFKC").replace(/\([^()]*\)/g, "").trim();

// 「自分が勝ったら（〜があれば）、A し、B」：後ろの B に条件の印が付いていない物へ、A と同じ印を付ける
// （前は、ジャンケンやガチンコ・ジャッジに負けても、B だけが働いていた：ウルトラ・ミラクルッピー、鬼無双・カイザー「真剣」、終断β ドルドレイン）
// 見るのは、最後の1文が条件の文で、条件（if・ジャンケン・ガチンコ）が1つだけの時
const TAIL_K = new Set(["oact", "grant", "draw", "top"]);
function tailCond(t, steps) {
  // 鬼無双・カイザー「真剣」：1文だったものが2つに分けて読まれている（どちらも勝った時だけ）
  if (/^相手とガチンコ・ジャッジする。自分が勝ったら、このターン、このクリーチャーはブロックされない。このターン、このクリーチャーに「このクリーチャーがシールドをブレイクする時/.test(t) && steps.length === 3 && steps[1].gg != null && steps[2].gg == null) return [steps[0], steps[1], { ...steps[2], gg: steps[1].gg }];
  // ウルトラ・ミラクルッピー：1文だったものが2つに分けて読まれている（どちらも勝った時だけ）
  if (/^相手プレイヤーとジャンケンしてもよい。自分が勝ったら、/.test(t) && steps[0].k === "janken" && steps[0].g != null) return steps.map((x, i) => (i ? { ...x, gg: x.gg != null ? x.gg : steps[0].g } : x));
  const last = t.split(/(?<=。)/).map((s) => s.trim()).filter(Boolean).pop() || "";
  if (!/^(?:自分が勝ったら|自分が勝った場合|[^。]{2,40}(?:があれば|がいれば))、/.test(last)) return steps;
  const h = steps.findIndex((x) => x && /^(?:if|janken|gachi)$/.test(x.k)), a = steps[h + 1];
  if (h < 0 || steps.some((x, i) => i !== h && x && /^(?:if|ask|janken|gachi|look|modes)$/.test(x.k)) || !a) return steps;
  const key = a.gg != null && a.gg === steps[h].g ? "gg" : a.ig != null && a.ig === steps[h].g ? "ig" : null;
  if (!key) return steps;
  const rest = steps.slice(h + 1);
  if (!rest.every((x) => TAIL_K.has(x.k)) || rest.every((x) => x[key] === a[key])) return steps;
  return steps.map((x, i) => (i > h && x[key] == null && !x.ifPrev && x.ig == null && x.gg == null && x.gl == null ? { ...x, [key]: a[key] } : x));
}
// 「相手とジャンケンしてもよい」「下にあるカードを見せてもよい」：するかを先に聞く（前は、聞かずに必ずしていた）
function askFirst(t, steps) {
  const jk = /ジャンケン(?:で勝敗を決め|をし|し)てもよい/.test(t) && steps[0] && steps[0].k === "janken" && !steps[0].may;
  const un = !jk && /^このクリーチャーの下にドラゴンがあれば、(?:相手のアンタップしているクリーチャーを1体破壊する。|【BGJ】)/.test(t) /* 九龍騎神ドラン・ギレオス・超竜騎神ボルガウルジャック（effects.js と a5.js で、「見せてもよい」が先に「〜があれば」へ直されている） */ && steps[0] && steps[0].k === "if" && steps[0].c && steps[0].c.underF;
  if (!jk && !un) return steps;
  const what = jk ? "相手とジャンケンする" : "このクリーチャーの下にあるカードを見せて、相手のクリーチャーを1体破壊する";
  return [{ k: "modes", n: 1, rep: false, text: `${jk ? "相手とジャンケンする" : "下にあるカードを見せる"}か選ぶ`, options: [{ text: what, steps }, { text: "しない", steps: [] }] }];
}
export function idxFix(text, steps) {
  if (!Array.isArray(steps) || !steps.length) return steps;
  const t = N(text);
  return askFirst(t, tailCond(t, steps));
}

// 書き方のゆれ：「攻撃する事ができない」（呪木人形ピノキル）→「攻撃することができない」。カードの文を読み込む時に直す
export const typoFix = (e) => String(e || "").replace(/(攻撃|ブロック)する事が/g, "$1することが");

// 《飢えと乾き ケローラ》「自分のマナゾーンに〇のカードがなければ、このクリーチャーを破壊する」（きっかけがなく、いつも見る）
// 盤面 n で条件に合うクリーチャーの番号。civs(id)＝マナゾーンのそのカードの文明、ig(card)＝能力を無視されているか
export function noManaCiv(n, civs, ig) {
  return (n.z.battle || []).filter((id) => {
    const x = n.cards[id];
    if (!x || x.up === false || !x.c || ig(x)) return false;
    const m = String(x.c.e || "").normalize("NFKC").match(/(?:^|\n)自分のマナゾーンに(光|水|闇|火|自然)のカードがなければ、このクリーチャーを破壊する/);
    return !!m && !(n.z.mana || []).some((i) => n.cards[i] && n.cards[i].up !== false && civs(i).includes(m[1]));
  });
}

// 《夢幻界廊 ヴァリアント》「離れる時、自分の山札の上から1枚目を墓地に置いてもよい。そのカードがアウトレイジであれば、離れるかわりにとどまる」
export const millStay = (c) => /このクリーチャーがバトルゾーンを離れる時、自分の山札の上から1枚目を墓地に置いてもよい。そのカードがアウトレイジであれば、このクリーチャーはバトルゾーンを離れるかわりにとどまる/.test(N(c && c.e).replace(/\s+/g, ""));
export const millOk = (x) => !!x && [x.c, ...((x.c && x.c.b) || [])].some((f) => ((f && f.r) || []).some((r) => /アウトレイジ/.test(r)));
