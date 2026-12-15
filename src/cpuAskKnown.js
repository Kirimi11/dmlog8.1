// CPUの質問（実験）：覚えたことで答えられる質問は聞かない（一度教えてもらえば、似た場面ではもう聞かない）
// askKnown(ps, q) → { known: true, why, say }（聞かない）か { known: false, novel }（novel：例にないカードがある＝新しい場面）
// ps：質問の keys の記録と「すべての対戦」の記録。見るもの：notes.ex（覚えた例。exFx と同じ似かた）・notes.roles・notes.policy・notes.ask.k（答えの記録）
import { exFx, cardSim } from "./cpuAnswer.js";
import { condOk } from "./cpuPolicy.js";

// 例の点が、どれくらいなら「わかっている」とするか
export const KNOWN = { pick: 0.5, gap: 0.35, one: 0.45, use: 0.45, atk: 0.45, same: 2 };
const notesL = (ps, k) => ps.flatMap((p) => (p && p.notes && Array.isArray(p.notes[k]) ? p.notes[k] : []));
const roleIn = (ps) => (n) => {
  for (const p of ps) {
    const r = p && p.notes && p.notes.roles && p.notes.roles[n];
    if (r) return r;
  }
  return "";
};
// 質問の候補・カード → exFx に渡すカード
const candC = (x) => ({ n: x.n, ...(x.a || {}), tags: (x.a && x.a.tags) || [], ...(x.a && x.a.newCiv ? { newCiv: true } : {}), ...(x.a && x.a.dup ? { dup: x.a.dup } : {}) });
const sitOfQ = (q) => q.sit || (q.turn ? { turn: +q.turn } : null);
// 例に出てきたことのあるカードか（同じ名前、または似ている例がある）
const seenCard = (exs, ks, c, roleOf) => exs.some((e) => e && e.card && (e.card.n === c.n || cardSim(e, c, roleOf) > 0)) || ks.some((k) => (k.c || []).includes(c.n) || k.n === c.n);
// 答えの記録（notes.ask.k）
const kList = (ps, fam) => {
  const seen = new Set();
  return ps
    .flatMap((p) => (p && p.notes && p.notes.ask && Array.isArray(p.notes.ask.k) ? p.notes.ask.k : []))
    .filter((x) => x && x.f === fam && !seen.has(x.t + ":" + x.n) && seen.add(x.t + ":" + x.n))
    .sort((a, b) => (a.t || 0) - (b.t || 0));
};
// 同じ答えが N 回続いているか（f：比べる記録を選ぶ）
const sameN = (list, f) => {
  const l = list.filter(f).slice(-KNOWN.same);
  return l.length >= KNOWN.same && l.every((x) => x.v && x.v !== "text" && x.v === l[0].v) ? l[0].v : "";
};
// 方針が今の場面で効くか（条件つきで、条件をみたす。あいまいな方針は数えない）
const polHit = (pols, sit, f) => !!sit && pols.some((x) => x && x.act && !x.loose && f(x.act) && (x.cond || []).length && x.cond.every((c) => condOk(c, sit)));

export function askKnown(ps, q) {
  ps = (ps || []).filter(Boolean);
  if (!q || !ps.length) return { known: false, novel: true };
  const fam = String(q.kind || "");
  const exs = notesL(ps, "ex");
  const pols = notesL(ps, "policy");
  const roleOf = roleIn(ps);
  const sit = sitOfQ(q);
  const ks = kList(ps, fam);
  const nm = (n) => `《${String(n || "").split("／")[0]}》`;
  if (fam === "charge" || fam === "cpucharge") {
    const cands = (Array.isArray(q.cands) ? q.cands : []).filter((x) => x && x.n);
    const list = cands.length ? cands.map(candC) : q.card ? [{ n: q.card, ...(q.ca || {}), tags: (q.ca && q.ca.tags) || [] }] : [];
    const novel = list.some((c) => !seenCard(exs, ks, c, roleOf));
    // 自分のマナの質問：そのカードをマナに置くか、もう教えてもらった
    if (fam === "charge" && q.card) {
      const c = list.find((x) => x.n === q.card) || { n: q.card, ...(q.ca || {}) };
      if (Math.abs(exFx(exs, "charge", c, sit, roleOf)) >= KNOWN.one) return { known: true, why: "ex", novel, say: `${nm(q.card)}をマナに置く理由` };
    }
    if (list.length >= 2) {
      const sc = list.map((c) => ({ n: c.n, s: exFx(exs, "charge", c, sit, roleOf) })).sort((a, b) => b.s - a.s);
      if (sc[0].s >= KNOWN.pick && sc[0].s - sc[1].s >= KNOWN.gap) return { known: true, why: "ex", novel, pick: sc[0].n, say: `マナに置くカード（${nm(sc[0].n)}）` };
      // 「どれでもいい」と答えた候補と、ほとんど同じ候補
      const names = list.map((c) => c.n);
      if (ks.some((k) => k.v === "any" && (k.c || []).filter((n) => names.includes(n)).length >= Math.max(2, Math.ceil(names.length / 2)))) return { known: true, why: "any", novel, say: "マナに置くカード（どれでもいい）" };
    } else if (list.length === 1 && Math.abs(exFx(exs, "charge", list[0], sit, roleOf)) >= KNOWN.one) return { known: true, why: "ex", novel, say: `${nm(list[0].n)}をマナに置くか` };
    // 同じような答えが続いた（「どれでもいい」が2回など）：新しいカードがなければ聞かない
    if (!novel && sameN(ks, () => true) === "any") return { known: true, why: "same", novel, say: "マナに置くカード（どれでもいい）" };
    if (q.card && sameN(ks, (x) => x.n === q.card)) return { known: true, why: "same", novel, say: `${nm(q.card)}をマナに置くか` };
    return { known: false, novel };
  }
  if (fam === "role") {
    if (!q.card) return { known: false, novel: true };
    if (roleOf(q.card) || ks.some((k) => k.n === q.card)) return { known: true, why: "role", say: `${nm(q.card)}の役わり` };
    // 同じ特徴のカードの役わりを、もう教えてもらった（gen で広げた例・よく似た例）
    const c = { n: q.card, ...(q.ca || {}), tags: (q.ca && q.ca.tags) || [] };
    const told = (n) => !!roleOf(n) || ks.some((k) => k.n === n);
    const e = q.ca && exs.find((x) => x && x.card && x.card.n && x.card.n !== q.card && told(x.card.n) && cardSim(x, c, roleOf) >= (x.gen ? 0.01 : 0.55));
    if (e) return { known: true, why: "gen", say: `${nm(q.card)}の役わり（${nm(e.card.n)}と同じ）` };
    return { known: false, novel: true };
  }
  if (fam === "cpuuse") {
    const c = { n: q.card, ...(q.ca || {}), tags: (q.ca && q.ca.tags) || [] };
    if (q.card && Math.abs(exFx(exs, "use", c, sit, roleOf)) >= KNOWN.use) return { known: true, why: "ex", say: `${nm(q.card)}を使うタイミング` };
    const tags = c.tags || [];
    if (polHit(pols, sit, (a) => (a.k === "use" && tags.includes(a.tag)) || (a.k === "card" && a.n === q.card))) return { known: true, why: "policy", say: `${nm(q.card)}を使うタイミング` };
    if (q.card && sameN(ks, (x) => x.n === q.card)) return { known: true, why: "same", say: `${nm(q.card)}を使うタイミング` };
    return { known: false, novel: !exs.some((e) => e && e.card && e.card.n === q.card) };
  }
  if (fam === "cpuatk" || fam === "noatk") {
    if (sit && Math.abs(exFx(exs, "atk", null, sit, roleOf)) >= KNOWN.atk) return { known: true, why: "ex", say: "攻撃するか" };
    if (polHit(pols, sit, (a) => ["atk", "aim", "lethal", "keepBlk"].includes(a.k))) return { known: true, why: "policy", say: "攻撃するか" };
    if (sameN(ks, () => true)) return { known: true, why: "same", say: "攻撃するか" };
    return { known: false, novel: false };
  }
  // デッキの読み：同じ読みが「合ってる」と言われた
  if (fam === "cpupred" && q.pred && ks.some((k) => k.n === q.pred && k.v === "yes")) return { known: true, why: "same", say: "あなたのデッキの読み" };
  return { known: false, novel: true };
}

// 答えを記録する（notes.ask.k に { f, n, c, v, t }。v：選んだ答え・pick:カード名なら そのカード名）
export function askKnownNote(ps, q, v, now = Date.now()) {
  if (!q) return;
  v = v || "text";
  const fam = String(q.kind || "");
  if (!["charge", "cpucharge", "cpuuse", "cpuatk", "noatk", "role", "cpupred"].includes(fam)) return;
  const pick = String(v).startsWith("pick:") ? String(v).slice(5) : "";
  const it = { f: fam, n: q.card || q.pred || "", c: (Array.isArray(q.cands) ? q.cands : []).map((x) => x && x.n).filter(Boolean), v: pick ? "pick:" + pick : String(v), t: now };
  (ps || []).filter(Boolean).forEach((p) => {
    p.notes = p.notes || {};
    const a = (p.notes.ask = p.notes.ask && typeof p.notes.ask === "object" ? p.notes.ask : {});
    a.k = [...(Array.isArray(a.k) ? a.k : []), it].slice(-40);
  });
}
