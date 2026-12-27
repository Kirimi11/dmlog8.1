// CPUの定石（2026-12-27 ユーザー「これで自動的に定石を学べたりできない？」「ベースとなる戦い方を覚えてその後対面ごとの対処を覚えられるようにしたい」）
// 1手ずつの直し（cpuFix.js）ではなく、何ターンもの進め方をデッキごとに1つ持つ。形は2段：
//   { id, dn:"デッキの名前", d:[デッキのカード名], c:[部品], vs:[{ d:[相手のデッキのカード名], dn, c:[部品] }] }
//   c＝ベース（どの相手にも）、vs＝相手のデッキごとの対処（ベースの上に足す。同じ所で食いちがえば vs を使う）
// 部品：
//   { k:"keep", n }        1枚目の n が場に出る（使う）まで、マナに置かない・捨てない・先に探す（KEEP_T ターン目まで）
//   { k:"mana", n }        n は先にマナに置く
//   { k:"go", n }          1枚目の n は、使えるようになったら何より先に使う（手放さないのも同じ）
//   { k:"wait", n, t }     t ターン目までは n を使わない　{ k:"after", n, m }  m を場に出す（使う）まで n を使わない
//   { k:"race", t }        t ターン目までは、できるだけ相手プレイヤーを攻撃　{ k:"hold", t }  t ターン目までは、とどめ以外で相手プレイヤーを攻撃しない
//   { k:"stop", t }        マナが t 枚になったら、もう置かない（手札を残す）
//   { k:"first", n }       相手の n を先にどかす（vs だけ）
// デッキの方針（cpuDeckPlan.js。中身はコードに書かず、使う人の保存データだけに置く）の部品。カードの順番ではなく、保ちたい形を書く：
//   { k:"stand", n, t }    自分の場に n が t 体いない間は、n を使えるなら何より先に使う（倒されて減った時も、また立て直す）
//   { k:"spare", n, t }    場と手札を合わせて n が t 枚になるまで、マナに置かない・捨てない・先に取る（倒された時の代わり）
//   { k:"grow", n, t }     n が場にいて、マナが t 枚になるまでは、マナを増やすカードを先に使う
//   { k:"feed", n }        n が場にいる間は、シールドを増やすカードを先に使う
//   { k:"meta", t }        t ターン目までは、今の相手にいちばん刺さるカード（cpuMeta.js。見えたカードと推定から）を先に使い、マナに置かない
//   { k:"pref", n, m, t }  t ターン目までは、相手のデッキの性質 m（cpuMeta.js の TRAITS）が強い時に、n を先に使い、マナに置かない。いくつもあれば、いちばん合う物から
//   { k:"until", l }       l のどれかが場に出るまで、とどめ以外で相手プレイヤーを攻撃しない
// 手放すかどうか・探すかどうかの数え方は、ループの導入（cpuIntro.js の introHold・introWant）と同じ物を使う。
// 教えてもらった事・とどめ・ループの最中は、いつも定石より先（SoloPlay.jsx の joNow）。次の番に負けそうな時（ctx.olethal）は、待つ・攻めない をやめる
import { introHold, introWant } from "./cpuIntro.js";
import { fitDeck } from "./cpuFix.js";
import { TRAITS } from "./cpuMeta.js";

export const JO_KEY = "dmlog_cpu_joseki"; // 「改善の提案」で入れた定石 { list:[定石], at }
export const KEEP_T = 6, MANA_T = 5;
const n1 = (n) => String(n || "").split("／")[0];
export const partKey = (p) => [p.k, p.n || "", p.m || "", p.t || ""].join("|");
// 同じ所を決める部品どうし（keep・mana・go・wait・after は同じカード、race・hold は攻め方）
const slot = (p) => (["stand", "spare", "grow", "feed", "meta", "until", "pref"].includes(p.k) ? p.k + ":" + (p.n || "") : p.k === "race" || p.k === "hold" ? "atk" : p.k === "stop" ? "stop" : p.k === "first" ? "first:" + p.n : (p.k === "wait" || p.k === "after" ? "w:" : p.k === "mana" ? "m:" : "h:") + p.n);
const clash = (a, b) => slot(a) === slot(b) || (a.n && a.n === b.n && ((a.k === "mana" && (b.k === "keep" || b.k === "go")) || (b.k === "mana" && (a.k === "keep" || a.k === "go")) || (a.k === "go" && (b.k === "wait" || b.k === "after")) || (b.k === "go" && (a.k === "wait" || a.k === "after"))));
// 先に書いた物を優先して、食いちがう部品を落とす
export const tidy = (l) => l.reduce((o, p) => (o.some((q) => clash(p, q)) ? o : [...o, p]), []);

// 相手のデッキの見分け：見えたカードだけから。知っているデッキ（names）の中で、いちばん合うデッキが2種類以上合い、2番目よりはっきり合う時だけ決める。分からなければ null（ベースだけで戦う）
export function readFoe(seen, decks) {
  const S = [...new Set((seen || []).filter(Boolean))];
  if (S.length < 2) return null;
  const r = (decks || []).map((d) => ({ d, h: S.filter((n) => d.names.has(n)).length })).sort((a, b) => b.h - a.h);
  if (!r[0] || r[0].h < 2 || r[0].h / S.length < 0.7 || (r[1] && r[1].h >= r[0].h)) return null;
  return r[0].d;
}
// 今使う部品：ベース＋見分けた相手への対処。foe：readFoe の答え
export function partsNow(jo, foe) {
  const v = foe && (jo.vs || []).find((x) => fitDeck(x.d, [...foe.names]));
  return v ? tidy([...v.c, ...jo.c]) : jo.c;
}
// 貼った方針（plan）は、毎週の入れ替えで少し変わったデッキにも合わせる：半分以上が同じで、方針の軸のカードが全部入っているか
const CORE = ["stand", "spare", "grow", "feed"];
export function fitPlan(j, names) {
  const b = new Set(names || []), a = [...new Set(j.d || [])], k = a.filter((n) => b.has(n)).length;
  return a.length > 0 && b.size > 0 && k / Math.min(a.length, b.size) >= 0.55 && j.c.every((p) => !CORE.includes(p.k) || b.has(p.n));
}
export const pickJoseki = (list, names) => (list || []).find((j) => j && j.c && (j.plan ? fitPlan(j, names) : fitDeck(j.d, names))) || null;

// 盤面 st：{ t, hand, mana, battle, grave：名前の配列, used：この番までに使ったカードの Set }。introHold・introWant の形にする
const done = (st, n) => st.battle.includes(n) || st.grave.includes(n) || (st.used && st.used.has(n));
const cnt = (l, n) => l.filter((x) => x === n).length;
const planDef = (ps) => ps.filter((p) => p.k === "spare").map((p) => ({ n: p.n, need: p.t || 1, zone: ["battle", "hand"] }));
const defOf = (ps, st) => ({ key: "", parts: st.t > KEEP_T ? planDef(ps) : [...planDef(ps), ...[...new Set(ps.filter((p) => p.k === "keep" || p.k === "go").map((p) => p.n))].filter((n) => !done(st, n)).map((n) => ({ n, need: 1, zone: ["hand"] }))] });
export const joHold = (ps, st, n, to = "grave") => introHold(defOf(ps, st), st, n, to);
export const joWant = (ps, st, n) => introWant(defOf(ps, st), st, n);
// 文明：n を出すのに要る文明のうち、今のマナ（1枚から1つずつ）でそろう数。civ(名前)＝文明の配列
export function civFit(civ, n, mana) {
  const want = civ(n) || [], of = mana.map((m) => civ(m) || []), at = [];
  const go = (w, seen) => of.some((c, i) => c.includes(w) && !seen.has(i) && (seen.add(i), at[i] == null || go(at[i], seen)) && ((at[i] = w), true));
  return want.filter((w) => go(w, new Set())).length;
}
// 方針の「場に立てる」カードを出せる文明が、早くそろう置き方。→ 番号か -1（替えない）
function civCharge(ps, st, names) {
  const p = st.civ && ps.find((x) => x.k === "stand" && cnt(st.battle, x.n) < (x.t || 1));
  if (!p) return -1;
  const now = civFit(st.civ, p.n, st.mana);
  if (now >= (st.civ(p.n) || []).length) return -1;
  const up = names.map((n) => civFit(st.civ, p.n, [...st.mana, n]) > now);
  if (up[0] && !joHold(ps, st, names[0], "mana")) return 0;
  const i = names.findIndex((n, k) => up[k] && !joHold(ps, st, n, "mana"));
  if (i >= 0) return i;
  // ほかに文明の札がなく、もう1枚あるなら、そのカード自身を置く
  const j = names.findIndex((n, k) => up[k] && n === p.n);
  return j >= 0 && st.mana.length >= 2 && cnt(st.hand, p.n) >= 2 ? j : -1;
}
// マナ：names＝今の考えの順の候補（先頭が選んだ物）。→ 置く物の番号。-1＝置かない
export function joCharge(ps, st, names) {
  if (ps.some((p) => p.k === "stop" && st.mana.length >= p.t)) return -1;
  const bp = prefs(ps, st).find((p) => st.hand.includes(p.n) && !st.battle.includes(p.n));
  if (bp && names.length > 1 && names[0] === bp.n && cnt(st.hand, bp.n) < 2) { const o = names.findIndex((n) => n !== bp.n && !joHold(ps, st, n, "mana")); if (o > 0) return o; }
  const mt = ps.find((p) => p.k === "meta" && st.t <= p.t) && st.hit;
  if (mt && names.length > 1 && st.hit(names[0]) >= 0.35 && cnt(st.hand, names[0]) < 2) { const o = names.findIndex((n) => st.hit(n) < 0.15 && !joHold(ps, st, n, "mana")); if (o > 0) return o; }
  const cv = civCharge(ps, st, names);
  if (cv >= 0) return cv;
  const h = (n) => joHold(ps, st, n, "mana");
  const m = st.t <= MANA_T ? names.findIndex((n) => ps.some((p) => p.k === "mana" && p.n === n) && !h(n)) : -1;
  if (m >= 0) return m;
  if (!names.length || !h(names[0])) return 0;
  const o = names.findIndex((n) => !h(n));
  return o < 0 ? 0 : o;
}
const held = (ps, st, n) => ps.some((p) => p.n === n && ((p.k === "wait" && st.t <= p.t) || (p.k === "after" && st.t <= 7 && !done(st, p.m))));
// 使うカード：names＝使えるカード、cur＝今の考え（"" は使わない）。→ 使うカードの名前、"" ＝使わない
// 相手の性質に合うカードを、合う順に
const prefs = (ps, st) => (st.trait ? ps.filter((p) => p.k === "pref" && st.t <= p.t).map((p) => ({ n: p.n, v: st.trait(p.m) })).filter((p) => p.v >= 0.5).sort((a, b) => b.v - a.v) : []);
export function joUse(ps, st, names, cur, risk = false) {
  const sd = ps.find((p) => p.k === "stand" && names.includes(p.n) && cnt(st.battle, p.n) < (p.t || 1));
  if (sd) return sd.n;
  if (st.t <= KEEP_T + 1) for (const p of ps) if (p.k === "go" && names.includes(p.n) && !done(st, p.n)) return p.n;
  const pf = prefs(ps, st).filter((p) => names.includes(p.n) && !st.battle.includes(p.n));
  if (pf[0] && pf[0].n !== cur) return pf[0].n;
  if (pf[0]) return cur;
  const hit = (n) => (st.hit && st.hit(n)) || 0, mt = ps.find((p) => p.k === "meta" && st.t <= p.t);
  if (mt) { const l = names.filter((n) => hit(n) >= 0.35 && !st.battle.includes(n)).sort((a, b) => hit(b) - hit(a)); if (l[0] && hit(l[0]) > hit(cur) + 0.05) return l[0]; }
  const fd = st.shieldUp && ps.find((p) => p.k === "feed" && st.battle.includes(p.n));
  if (fd && !(cur && st.shieldUp.has(cur))) { const n = names.find((x) => st.shieldUp.has(x)); if (n) return n; }
  const g = !risk && st.boost && ps.find((p) => p.k === "grow" && st.battle.includes(p.n) && st.mana.length < p.t);
  if (g && !(cur && st.boost.has(cur))) { const n = names.find((x) => x !== g.n && st.boost.has(x)); if (n) return n; }
  if (!risk && cur && held(ps, st, cur)) return names.find((n) => !held(ps, st, n)) || "";
  return cur;
}
// 攻め方：1＝プレイヤーを攻撃、-1＝プレイヤーは攻撃しない、0＝決めない
export function joAtk(ps, t, risk = false, battle = null) {
  const u = battle && ps.find((x) => x.k === "until");
  if (u && !u.l.some((n) => battle.includes(n))) return -1;
  const p = ps.find((x) => x.k === "race" || x.k === "hold");
  return !p || t > p.t ? 0 : p.k === "race" ? 1 : risk ? 0 : -1;
}
export const joFirst = (ps, n) => ps.some((p) => p.k === "first" && p.n === n);

// 入れた定石
let raw = null, cur = [];
export function savedJoseki() {
  try {
    const t = localStorage.getItem(JO_KEY);
    if (t !== raw) (raw = t), (cur = t ? JSON.parse(t).list || [] : []);
    return Array.isArray(cur) ? cur : [];
  } catch {
    return [];
  }
}
const slim = ({ d, dn, c }) => ({ d, dn, c });
// ベースを入れる（同じデッキの前のベースは置きかえ、対処は残す）・対処を足す（ベースが入っていない時は、ベースも一緒に）
export function adoptJoseki(data, now = Date.now()) {
  if (!data || !Array.isArray(data.d) || !Array.isArray(data.c)) return false;
  const l = savedJoseki().slice(), i = l.findIndex((j) => fitDeck(j.d, data.d)), old = i >= 0 ? l[i] : null;
  const j = old ? { ...old } : { id: data.id, ...slim(data), vs: [] };
  if (!data.foe) Object.assign(j, { id: data.id, ...slim(data) });
  else j.vs = [...(j.vs || []).filter((v) => !fitDeck(v.d, data.foe.d)), slim(data.foe)];
  if (i >= 0) l[i] = j; else l.push(j);
  try {
    localStorage.setItem(JO_KEY, JSON.stringify({ list: l.slice(-40), at: now }));
  } catch {
    return false;
  }
  return true;
}

// 普通の言葉で
export function partText(p) {
  const n = `《${n1(p.n)}》`;
  if (p.k === "feed") return `${n}が場にいる間は、シールドを増やすカードを先に使う`;
  if (p.k === "meta") return `${p.t}ターン目までは、今の相手にいちばん刺さるカードを先に使い、マナに置かない`;
  if (p.k === "pref") return `相手が「${TRAITS[p.m] || p.m}」デッキなら、${p.t}ターン目までは${n}を先に出し、マナに置かない`;
  if (p.k === "until") return `${p.l.map((x) => `《${n1(x)}》`).join("・")}のどれかが場に出るまで、とどめ以外で相手プレイヤーを攻撃しない`;
  if (p.k === "stand") return `${n}がいつも場に${p.t || 1}体いるようにする（倒されても、また出す）`;
  if (p.k === "spare") return `${n}は、場と手札を合わせて${p.t || 1}枚になるまで手放さない`;
  if (p.k === "grow") return `${n}が場にいる間は、マナ${p.t}枚まで、マナを増やすカードを先に使う`;
  return p.k === "keep" ? `${n}は1枚目を使うまで手札に残す` : p.k === "mana" ? `${n}は先にマナに置く` : p.k === "go" ? `${n}を使えるようになったらすぐ使う` : p.k === "wait" ? `${n}は${p.t}ターン目まで使わない` : p.k === "after" ? `《${n1(p.m)}》を使ってから${n}を使う` : p.k === "race" ? (p.t >= 20 ? "シールドをどんどん攻撃する" : `${p.t}ターン目まではシールドをどんどん攻撃する`) : p.k === "stop" ? `マナは${p.t}枚で止めて、手札を残す` : p.k === "hold" ? `${p.t}ターン目まではシールドを攻撃しない（とどめは別）` : `相手の${n}を先にどかす`;
}
export const joText = (c) => c.map(partText).join("／");
