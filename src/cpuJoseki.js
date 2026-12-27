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
// 手放すかどうか・探すかどうかの数え方は、ループの導入（cpuIntro.js の introHold・introWant）と同じ物を使う。
// 教えてもらった事・とどめ・ループの最中は、いつも定石より先（SoloPlay.jsx の joNow）。次の番に負けそうな時（ctx.olethal）は、待つ・攻めない をやめる
import { introHold, introWant } from "./cpuIntro.js";
import { fitDeck } from "./cpuFix.js";

export const JO_KEY = "dmlog_cpu_joseki"; // 「改善の提案」で入れた定石 { list:[定石], at }
export const KEEP_T = 6, MANA_T = 5;
const n1 = (n) => String(n || "").split("／")[0];
export const partKey = (p) => [p.k, p.n || "", p.m || "", p.t || ""].join("|");
// 同じ所を決める部品どうし（keep・mana・go・wait・after は同じカード、race・hold は攻め方）
const slot = (p) => (p.k === "race" || p.k === "hold" ? "atk" : p.k === "stop" ? "stop" : p.k === "first" ? "first:" + p.n : (p.k === "wait" || p.k === "after" ? "w:" : p.k === "mana" ? "m:" : "h:") + p.n);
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
export const pickJoseki = (list, names) => (list || []).find((j) => j && j.c && fitDeck(j.d, names)) || null;

// 盤面 st：{ t, hand, mana, battle, grave：名前の配列, used：この番までに使ったカードの Set }。introHold・introWant の形にする
const done = (st, n) => st.battle.includes(n) || st.grave.includes(n) || (st.used && st.used.has(n));
const defOf = (ps, st) => ({ key: "", parts: st.t > KEEP_T ? [] : [...new Set(ps.filter((p) => p.k === "keep" || p.k === "go").map((p) => p.n))].filter((n) => !done(st, n)).map((n) => ({ n, need: 1, zone: ["hand"] })) });
export const joHold = (ps, st, n, to = "grave") => introHold(defOf(ps, st), st, n, to);
export const joWant = (ps, st, n) => introWant(defOf(ps, st), st, n);
// マナ：names＝今の考えの順の候補（先頭が選んだ物）。→ 置く物の番号。-1＝置かない
export function joCharge(ps, st, names) {
  if (ps.some((p) => p.k === "stop" && st.mana.length >= p.t)) return -1;
  const h = (n) => joHold(ps, st, n, "mana");
  const m = st.t <= MANA_T ? names.findIndex((n) => ps.some((p) => p.k === "mana" && p.n === n) && !h(n)) : -1;
  if (m >= 0) return m;
  if (!names.length || !h(names[0])) return 0;
  const o = names.findIndex((n) => !h(n));
  return o < 0 ? 0 : o;
}
const held = (ps, st, n) => ps.some((p) => p.n === n && ((p.k === "wait" && st.t <= p.t) || (p.k === "after" && st.t <= 7 && !done(st, p.m))));
// 使うカード：names＝使えるカード、cur＝今の考え（"" は使わない）。→ 使うカードの名前、"" ＝使わない
export function joUse(ps, st, names, cur, risk = false) {
  if (st.t <= KEEP_T + 1) for (const p of ps) if (p.k === "go" && names.includes(p.n) && !done(st, p.n)) return p.n;
  if (!risk && cur && held(ps, st, cur)) return names.find((n) => !held(ps, st, n)) || "";
  return cur;
}
// 攻め方：1＝プレイヤーを攻撃、-1＝プレイヤーは攻撃しない、0＝決めない
export function joAtk(ps, t, risk = false) {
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
  return p.k === "keep" ? `${n}は1枚目を使うまで手札に残す` : p.k === "mana" ? `${n}は先にマナに置く` : p.k === "go" ? `${n}を使えるようになったらすぐ使う` : p.k === "wait" ? `${n}は${p.t}ターン目まで使わない` : p.k === "after" ? `《${n1(p.m)}》を使ってから${n}を使う` : p.k === "race" ? (p.t >= 20 ? "シールドをどんどん攻撃する" : `${p.t}ターン目まではシールドをどんどん攻撃する`) : p.k === "stop" ? `マナは${p.t}枚で止めて、手札を残す` : p.k === "hold" ? `${p.t}ターン目まではシールドを攻撃しない（とどめは別）` : `相手の${n}を先にどかす`;
}
export const joText = (c) => c.map(partText).join("／");
