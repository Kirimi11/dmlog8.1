// 担当 abyssbattle：「このクリーチャーが（相手のクリーチャーと）バトルする時、（バトルする）かわりに〜」（バトルをしないで、かわりの処理をする置換）
//   《アビスガルド＝ジャシン帝》      … 相手のクリーチャーとバトルする時、かわりにそれを深淵送りにする
//   《恐気の覚醒者ランブル・レクター》 … バトルするかわりにその相手クリーチャーを破壊する
//   《決着のリュウセイ・ジ・エンド》   … バトルするかわりに、相手クリーチャーを持ち主の手札に戻し、このクリーチャーをアンタップする
//   《ダイコン・リーガー》            … （シビルカウント3）自分の自然のクリーチャーまたは自然のタマシードが合計3つ以上あれば、バトルするかわりにその2体を持ち主のマナゾーンに置く
//   《宇宙 ロケットマン》             … かわりに自分のクリーチャーを1体手札に戻す
// バトルは行われないので、「バトルに勝った時」「バトルする時」などは起きない。置換はターン・プレイヤーのものを先に使い、連鎖しない（公式Q&A 2021.12.17 テクノローバル）。
// bswapRule(card) → { vsOpp, foe, self, untap, ownPick, cond: { civ, n } | null, text } | null
//   foe：バトルするはずだった相手のクリーチャーの行き先（abyss・grave・hand・mana）。self：このクリーチャーの行き先。ownPick：自分のクリーチャーを1体選んで動かす行き先
const nk = (s) => String(s || "").normalize("NFKC").replace(/\s+/g, "");
const LBL = /^(?:シビルカウント\d*|マナ武装\d*)[:：―−-]/;
const cache = new Map();
export function bswapLine(line) {
  const s = nk(line).replace(/。$/, "").replace(LBL, "").replace(/^このクリーチャーがバトルする時、バトルしている相手のクリーチャーを持ち主の手札に戻してもよい$/, "このクリーチャーがバトルする時、かわりに相手クリーチャーを持ち主の手札に戻し"); // 続き14：ラブリー・ハート（戻せばバトルは行われない）
  // 続き16：ベジタバッタ・パンツァー「これがNEO進化クリーチャーなら、バトルのかわりにその2体をそれぞれの持ち主のマナゾーンに置いてもよい」（neo：下にカードがある時だけ。いつも使う（仮））
  if (/^このクリーチャーがバトルする時、これがNEO進化クリーチャーなら、バトルのかわりにその2体をそれぞれの持ち主のマナゾーンに置いてもよい$/.test(s)) return { vsOpp: false, foe: "mana", self: "mana", untap: false, ownPick: null, cond: null, neo: true, text: s };
  const m = s.match(/^このクリーチャーが(相手(?:の)?クリーチャーと)?バトルする時、(?:(自分の(?:自然|光|水|闇|火)のクリーチャーまたは(?:自然|光|水|闇|火)のタマシードが合計(\d+)つ以上あれば)、)?(?:バトルする)?かわりに、?(.+)$/);
  if (!m) return null;
  const act = m[4];
  const cond = m[2] ? { civ: m[2].match(/自分の(自然|光|水|闇|火)/)[1], n: +m[3] } : null;
  const base = { vsOpp: !!m[1], foe: null, self: null, untap: false, ownPick: null, cond, text: s };
  let a;
  if (/^(?:それ|その相手クリーチャー|相手クリーチャー|そのクリーチャー)を深淵送りにする$/.test(act)) return { ...base, foe: "abyss" };
  if (/^(?:それ|その相手クリーチャー|相手クリーチャー|そのクリーチャー)を破壊する$/.test(act)) return { ...base, foe: "grave" };
  if ((a = act.match(/^(?:それ|その相手クリーチャー|相手クリーチャー)を(?:持ち主の)?手札に戻し(?:、このクリーチャーをアンタップする)?$/))) return { ...base, foe: "hand", untap: /アンタップ/.test(act), ...(!/かわりに/.test(nk(line)) ? { trg: true } : {}) }; // trg：置換ではなく「バトルする時」の誘発（ラブリー・ハート）。スレイヤーも誘発している（Q&A 36322）
  if (/^その2体を持ち主のマナゾーンに置く$/.test(act)) return { ...base, foe: "mana", self: "mana" };
  if (/^自分のクリーチャーを1体(?:、バトルゾーンから)?手札に戻す$/.test(act)) return { ...base, ownPick: "hand" };
  return null;
}
export function bswapRule(card) {
  if (!card) return null;
  const key = (card.n || "") + "\u0000" + (card.e || "");
  if (cache.has(key)) return cache.get(key);
  let r = null;
  for (const l of String(card.e || "").split("\n")) if ((r = bswapLine(l.trim().replace(/^[■●]\s*/, "")))) break;
  cache.set(key, r);
  return r;
}
// cond を満たすか：cards は自分のバトルゾーンの表向きのカードの文（{ c }）。civOf(c) → 文明の配列
export function bswapCondOk(rule, cards, civOf) {
  if (!rule || !rule.cond) return true;
  const n = (cards || []).filter((x) => x && x.c && /クリーチャー|タマシード/.test(x.c.t || "") && (civOf ? civOf(x.c) : x.c.c || []).includes(rule.cond.civ)).length;
  return n >= rule.cond.n;
}
// どちらの置換を使うか：mine / opp は { rule, ok }（ok：能力が生きていて条件を満たす）。myTurn：自分がターン・プレイヤー。foeOpp：バトルの相手が相手のクリーチャー
// → { by: "me" | "opp", rule } | null
export function bswapPick(mine, opp, myTurn, foeOpp = true) {
  const okM = mine && mine.rule && mine.ok !== false && (!mine.rule.vsOpp || foeOpp) ? { by: "me", rule: mine.rule } : null;
  const okO = opp && opp.rule && opp.ok !== false && (!opp.rule.vsOpp || foeOpp) ? { by: "opp", rule: opp.rule } : null;
  return myTurn ? okM || okO : okO || okM;
}
const DEST = { abyss: "深淵送り", grave: "破壊", hand: "手札に戻す", mana: "マナゾーンに置く" };
// ログの文：名前は《》つき
export function bswapText(rule, srcName, foeName) {
  const parts = [];
  if (rule.foe === "mana" && rule.self === "mana") parts.push(`${srcName}と${foeName}をマナゾーンに置く`);
  else {
    if (rule.foe) parts.push(`${foeName}を${DEST[rule.foe]}`);
    if (rule.self) parts.push(`${srcName}を${DEST[rule.self]}`);
  }
  if (rule.untap) parts.push(`${srcName}をアンタップ`);
  if (rule.ownPick) parts.push("自分のクリーチャーを1体手札に戻す");
  return `${srcName}の効果：バトルするかわりに、${parts.join("、")}`;
}
// ロケットマン：自分のクリーチャーを1体手札に戻す手順
export const bswapOwnSteps = (rule) => (rule && rule.ownPick ? [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: rule.ownPick, f: { type: "クリーチャー" }, cond: "クリーチャー", text: "（バトルするかわりに）自分のクリーチャーを1体手札に戻す。" }] : []);

// 担当 abyssbattle（ジャシン帝のブレイク）：「〜を自分の墓地から出す（してもよい）。このターン、それ（そのクリーチャー）は相手プレイヤーを攻撃でき、このターンの終わりに山札の下に置かれる」
// 前は「このターン、〜」を覚えておくだけの効果（grant）にしていて、出たターンに相手プレイヤーを攻撃できず、ターンの終わりに山札の下にも置かれなかった。
// → 出す手順に印 abyss（アビスラッシュと同じ：そのターンは相手プレイヤーを攻撃でき、ターンの終わりに山札の下へ）を付けて、grant を消す
const RUSH_RX = /^このターン、(?:それ|そのクリーチャー|そのアビス)は相手プレイヤーを攻撃でき、このターンの終わりに山札の下に置かれる。?$/;
// よくある質問 36160：「1体選んで〜する。〜なら、1体のかわりに2体まで〜する」。満たす時は、はじめの1体の手順を行わない（合わせて3体になっていた）
export function insteadN(steps) {
  if (!Array.isArray(steps)) return steps;
  const i = steps.findIndex((x, j) => {
    const c = steps[j + 1], y = steps[j + 2];
    return x && x.k === "oact" && x.ig == null && c && c.k === "if" && c.g != null && c.c && typeof c.c.neg === "boolean" && y && y.ig === c.g && y.k === "oact" && y.to === x.to && /[1-9](?:体|枚|つ)のかわりに/.test(y.text || "");
  });
  if (i < 0) return steps;
  const [x, c, y] = steps.slice(i, i + 3), g = `${c.g}n`;
  return [...steps.slice(0, i), c, y, { ...c, c: { ...c.c, neg: !c.c.neg }, g }, { ...x, ig: g }, ...steps.slice(i + 3)];
}
export function abyssRushMark(steps) {
  if (!Array.isArray(steps)) return steps;
  const out = [];
  steps.forEach((x) => {
    const p = out[out.length - 1];
    if (x && x.k === "grant" && x.target === "last" && RUSH_RX.test(String(x.text || "").trim()) && p && p.k === "pick" && p.to === "battle" && !p.mark) {
      out[out.length - 1] = { ...p, mark: "abyss" };
      return;
    }
    out.push(x && x.k === "modes" && Array.isArray(x.options) ? { ...x, options: x.options.map((o) => (o && Array.isArray(o.steps) ? { ...o, steps: abyssRushMark(o.steps) } : o)) } : x);
  });
  return out;
}
