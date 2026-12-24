// 全カード点検（担当 gb・2026-12-24）：常在・コスト・置換の束（B2）で、読み取りはあっても実行側が使っていなかったもの
import { matchFilter, parseFilter } from "../effects.js";

const N = (s) => String(s || "").normalize("NFKC");
const TX = (c) => N(c && c.e).replace(/[(（][^()（）]*[)）]/g, "");

// 「ドラゴンまたはコスト7以上のクリーチャー」（龍拳撃破オニコブシ・偽りの名 ヤバスギル・スキル）：前は「コスト7以上」が両方にかかっていた → anyF か null
export function filterGB(phrase, parse) {
  const m = String(phrase || "").match(/^(?:自分の)?((?:(?!コスト|パワー)[^、。《》\d]){1,20}?)または(?:自分の)?((?:コスト|パワー)\d+(?:以上|以下)の[^、。または]{1,16})$/);
  if (!m) return null;
  const a = parse(m[1]), b = parse(m[2]);
  return a.loose || b.loose ? null : { anyF: [a, b] };
}

// 場のカードの軽減で「各ターンに1度」「各ターン、〜1体目」：このターンにもう使った（1体目がもう出た）か。r＝reducersOf の1つ
export function onceUsedGB(r, key, s0, id, isCr) {
  if (!r.once || r.shCost) return false;
  if ((s0.redOnce || {})[key] === s0.turn) return true;
  if (!/1体目|1枚目/.test(r.text || "")) return false;
  const ids = s0.useLog && s0.useLog.t === s0.turn ? s0.useLog.ids || [] : [];
  return ids.some((u) => { const c = u !== id && s0.cards[u] && s0.cards[u].c; return !!c && (r.kind !== "creature" || (isCr(c) && (s0.cards[u].sumT === s0.turn || ![c, ...(c.b || [])].some((f) => /呪文/.test((f && f.t) || ""))))) && (r.f.loose || matchFilter(r.f, c)); });
}

// 相手のカードが与える常在の強化・弱体の条件（b＝s3OppBuffs の1つ。前はターンの条件だけを見て、ほかは効かせていなかった）→ true / false / null（わからない）
// ob：相手の盤面のそのカード、onSh：表向きのシールドにある、view：相手から見た盤面、condAll：s7CondAll
export function oppBuffOnGB(b, ob, onSh, view, condAll) {
  const c = b.cond || {};
  if (c.selfShUp) return !!onSh;
  if (onSh) return false;
  if (c.notCrossed) return !(ob && ob.xc);
  if (c.selfIn) return c.selfIn === "battle";
  const t = String(b.condText || "").replace(/の、/g, "の");
  for (const x of [t, t + "あれば", t + "なら"]) { const r = condAll(x, view); if (r != null) return b.neg ? !r : r; }
  return null;
}

// 見出しの付いた能力の「ブロックされない」：TR（ほかのクリーチャーがシールドをブレイクした）・AC（クロスギアがクロスされている）・SV（サバイバーすべて）・SF（選んだシールドがある）・WS
// → "all"（ブロックされない）・"small"（それよりパワーの小さいクリーチャーに）・null。ctx：{ sIg, ws(id) }
export function lblNoBlkGB(s0, id, ctx = {}) {
  const me = s0.cards[id];
  if (!me || !me.c || (ctx.sIg && ctx.sIg(me))) return null;
  const sfOn = (c) => c.sf != null && s0.z.shield.includes(c.sf);
  const has = (c, re) => re.test(TX(c.c));
  const P = "\\s*[−\\-ー―:]\\s*このクリーチャーは、?ブロックされ(?:ない|ず)";
  const L = (k) => new RegExp(`(?:^|\\n)\\s*${k}${P}`);
  if (has(me, L("TR")) && (s0.brk || []).some((x) => x !== id)) return "all";
  if (has(me, L("AC")) && s0.z.battle.some((g) => s0.cards[g] && s0.cards[g].cross === id)) return "all";
  if (has(me, L("SF")) && sfOn(me)) return "all";
  if (has(me, L("WS")) && ctx.ws && ctx.ws(id)) return "all";
  const live = s0.z.battle.map((b) => s0.cards[b]).filter((c) => c && c.up !== false && c.c && !(ctx.sIg && ctx.sIg(c)));
  if (matchFilter({ word: "サバイバー" }, me.c, "battle") && live.some((c) => has(c, L("SV")))) return "all";
  if (live.some((c) => sfOn(c) && has(c, /(?:^|\n)\s*SF\s*[−\-ー―:]\s*自分のクリーチャーは、?それよりパワーの?が?小さいクリーチャーにブロックされない/))) return "small";
  return null;
}

// 相手のクリーチャーのブレイクを減らす：終納 カボード＝ロウ（相手のタップしているクリーチャーは1つ少なく。攻撃しているクリーチャーはタップしている）
export const brkLessGB = (team) => (team || []).filter((c) => /(?:^|\n)\s*相手のタップしているクリーチャーは(?:すべて)?、?パワーを-\d+され、シールドを1つ少なくブレイクする/.test(TX(c))).length;

// condEval だけで使う条件。undefined＝ここでは読まない。v＝fbView
export function condEvalGB(t0, v, condEval) {
  const t = N(t0).trim().replace(/[、。]$/, "");
  const { s0, src } = v;
  const m = t.match(/^(?:マナ武装|革命|シビルカウント)\s*\d*\s*[−\-ー―]\s*(.+)$/); // 信頼の玉 ララァ
  if (m) return condEval(m[1]);
  if (/^このクリーチャーがバトルゾーンまたは自分のシールドゾーンに表向きであれば$/.test(t)) return src != null && !!s0.cards[src] && s0.cards[src].up !== false && (s0.z.battle.includes(src) || s0.z.shield.includes(src)); // 超煌ノ裁キ ダイヤモン将
  return undefined;
}
// 表向きのシールドからも働く軽減（超煌ノ裁キ ダイヤモン将）
export const shRedGB = (c) => /(?:^|\n)\s*このクリーチャーがバトルゾーンまたは自分のシールドゾーンに表向きであれば、[^\n]*コストを\d+少なく/.test(TX(c));

// 攻撃するたびに払うもの：三身の歩み 復器（他のクリーチャーを2体タップ）・憤怒の猛将ダイダロス（他のクリーチャーを1体墓地に）・金剛の超人（手札を1枚捨てる）
// atkPayOkGB(cond, neg, s0, id, isCr)：払えなければ攻撃できない（true＝攻撃できない）。読まない条件は undefined ／ atkPayGB(card)：攻撃した時に払う手順の文か null
const PAY = [
  [/^自分の他のアンタップしているクリーチャーを(\d+)体タップし$/, (s, id, cr) => s.z.battle.filter((b) => b !== id && cr(b) && !s.cards[b].tap).length, (n) => `自分の他のアンタップしているクリーチャーを${n}体タップする。`],
  [/^バトルゾーンにある、?自分の他のクリーチャー(\d+)体を自分の墓地に置か$/, (s, id, cr) => s.z.battle.filter((b) => b !== id && cr(b)).length, (n) => `自分の他のクリーチャーを${n}体、墓地に置く。`],
  [/^攻撃のたびに手札を(\d+)枚捨て$/, (s) => s.z.hand.length, (n) => `自分の手札を${n}枚捨てる。`],
];
export function atkPayOkGB(cond, neg, s0, id, isCr) {
  const t = N(cond).trim();
  if (!neg) return undefined;
  for (const [re, cnt] of PAY) { const m = t.match(re); if (m) return cnt(s0, id, (b) => s0.cards[b] && s0.cards[b].up !== false && s0.cards[b].c && isCr(s0.cards[b].c)) < +m[1]; }
  return undefined;
}
export function atkPayGB(card) {
  for (const l of TX(card).split("\n")) { const m = l.trim().match(/^(.{4,40}?)なければ、このクリーチャーは攻撃(?:することが)?できない。?$/); if (m) for (const [re, , tx] of PAY) { const q = m[1].match(re); if (q) return tx(q[1]); } }
  return null;
}
