// 12-25：「自分の表向きのカードを3枚破壊」（鬼S-MAX進化・CRY-S-MAX進化）。クリーチャーではなくカードを選ぶ：
// 進化元など下に重なっている表向きのカード・付いているオーラ・ウエポン・フィールドも1枚ずつ選べる（公式Q&A 41461・44315）。
// 選べない：裏向き、離れないカード（下のカードは選べる：44315）、《零龍》の構成カード（41459）、封印されているクリーチャーとその構成カード・オーラ（41575。ウエポン・クロスギアは選べる）
const sealed = (s, b) => !!(s.cards[b] && (s.cards[b].seal || []).length);
export function upsOf(s, b) {
  const c = s.cards[b];
  if (!c || !c.c || c.n === "零龍" || sealed(s, b)) return [];
  return (c.under || []).filter((u) => s.cards[u] && s.cards[u].c && s.cards[u].up !== false);
}
// 封印そのもの：特性のない、コスト0のカード（Q&A 45574・42660・41189）。「カードを選ぶ・カードをすべて」で、付いているカードとは別に1枚ずつ動かせる。種族・文明・種類を求める条件には合わない（41115）
export const sealHost = (s, id) => (s.z.battle || []).find((b) => ((s.cards[b] && s.cards[b].seal) || []).includes(id));
const SEAL_F = new Set(["max", "notType", "noEvo", "notCiv", "other", "dyn", "dynMax", "loose"]);
export const sealOk = (f) => Object.keys(f || {}).every((k) => f[k] == null || f[k] === false || SEAL_F.has(k));
// 《FORBIDDEN STAR 〜世界最後の日〜》があると、自分の封印はほかの効果では動かせない（Q&A 37899・37900）
const fsHold = (s) => s.z.battle.some((b) => { const c = s.cards[b]; return c && c.up !== false && c.c && /最終禁断フィールド/.test(c.c.t || ""); });
export const sealsOf = (s, b) => (fsHold(s) ? [] : ((s.cards[b] && s.cards[b].seal) || []).filter((u) => s.cards[u]));
// 封印を付いているカードから取り除く（このあと place で動かす）
export const sealOff = (s, ids) => (s.z.battle || []).forEach((b) => { const c = s.cards[b], l = (c && c.seal) || []; if (!l.some((u) => ids.includes(u))) return; s.cards[b] = { ...c, seal: l.filter((u) => !ids.includes(u)), ...(c.cor ? { cor: c.cor.filter((_, i) => !ids.includes(l[i])) } : {}) }; });
export function upPool(s, cantLeave = () => "", skip = null) {
  return s.z.battle.flatMap((b) => {
    const c = s.cards[b];
    if (!c || !c.c || b === skip || sealed(s, b) || (c.aura != null && sealed(s, c.aura))) return [];
    return [...(c.up !== false && !cantLeave(s, b) ? [b] : []), ...upsOf(s, b)];
  });
}
export const upHost = (s, id) => (s.z.battle.includes(id) ? null : s.z.battle.find((b) => ((s.cards[b] && s.cards[b].under) || []).includes(id)));
// ---------- 「（クリーチャーではなく）カードを選ぶ・カードをすべて」共通 ----------
// 進化クリーチャーなどに含まれるカードは1枚ずつ選べる。一番上を選ぶと残りがバトルゾーンに残り（再構築）、下のカードを選ぶとクリーチャーは残る（公式Q&A 37177・37150）。
// 下のカードは、そのカード自身のコスト・文明・種類で条件を見る（45266）。x.cl：この決まりを使う印（なければ条件の文が「〜カード」で終わるもの）
const CL_TO = new Set(["grave", "hand", "mana", "deck", "shield", "hyper"]);
const noPar = (t) => { let a = String(t || ""), b; do { b = a; a = a.replace(/（[^（）]*）/g, ""); } while (a !== b); return a.trim(); };
export function cardLv(x) {
  if (!x) return false;
  if (x.cl != null) return !!x.cl;
  if (x.k === "oact" ? x.zone !== "battle" || (x.who !== "me" && x.who !== "all") || (x.special && !(x.special === "c7" && x.rop === "choose2")) || (x.to === "none" && !x.special) : x.k === "pick" ? ![x.from, x.from2, x.from3, x.from4].includes("battle") : x.k !== "all" || x.from !== "battle") return false;
  if (x.only || x.onlyMoved || x.up1 || x.look || x.fighter || x.keep || x.wasU || x.newT || x.tapf) return false;
  const f = x.f || {};
  return !/クリーチャー/.test(f.type || "") && (CL_TO.has(x.to) || x.to === "none") && /カード$/.test(noPar(x.cond));
}
// バトルゾーンのカードの並び（ids）に、それぞれの下のカードを続けて入れる
export const withUps = (s, ids) => ids.flatMap((b) => [b, ...upsOf(s, b), ...sealsOf(s, b)]);
// 「カードをすべて」：条件に合う一番上のカード（tops）と、条件に合う下のカード
// キング・クリーチャーは、構成しているキング・セルが全部当てはまれば、クリーチャーごと離れる（離れるかわりの「EXライフ」は1回だけ。Q&A 40612）
const kingAll = (s, b, tops, fit) => { const c = s.cards[b], un = upsOf(s, b); return un.length && /キング・クリーチャー/.test(String((c.c || {}).t || "")) && (tops.includes(b) || un.every(fit)) ? [b, ...un] : null; };
export const allUps = (s, tops, fit, f) => s.z.battle.flatMap((b) => kingAll(s, b, tops, fit) || [...(tops.includes(b) ? [b] : []), ...upsOf(s, b).filter(fit), ...(f && sealOk(f) ? sealsOf(s, b) : [])]);
// 選んだカードを place で動かす前に：同じクリーチャーの上と下を選んでいたら先に切り離す（全部選んだら、そのクリーチャーごと動かす）。返り値の順に place(…, { top1: true })。返り値の whole：そのまま（top1 なしで）動かすクリーチャー
export function splitSel(s, ids) {
  sealOff(s, ids);
  const set = new Set(ids), un = (b) => (s.cards[b] && s.cards[b].under) || [], whole = (b) => un(b).every((u) => set.has(u));
  const out = ids.filter((id) => { const h = upHost(s, id); return h == null || !set.has(h) || !whole(h); });
  out.whole = new Set(s.z.battle.filter((b) => set.has(b) && un(b).length && whole(b)));
  for (const b of s.z.battle) if (set.has(b) && !whole(b) && un(b).some((u) => set.has(u))) s.cards[b] = { ...s.cards[b], under: un(b).filter((u) => !set.has(u)) };
  return out;
}
// 選んだカードをまとめて動かす。put(id, o)：1枚を place で動かす。全部選んだのに置き換えなどで残った下のカード（スター進化・離れないクリーチャー）は、選ばれているので1枚ずつ動かす
export function moveSel(s, ids, put) {
  const L = splitSel(s, ids), un = {};
  for (const b of L.whole) un[b] = [...s.cards[b].under];
  const kingOf = (h) => h != null && /キング・クリーチャー/.test(String((s.cards[h].c || {}).t || ""));
  const kg = new Map(); // キング・クリーチャーと、選ばれたそのキング・セル
  for (const id of L) { const h = upHost(s, id); if (kingOf(h)) kg.set(h, [...(kg.get(h) || []), id]); }
  for (const [h, sel] of kg) { // Q&A 40618・40617：セルを動かす時も「離れるかわりに」（EXライフ）が使える。使えなければ、残りのセルも墓地に置き、クリーチャーは離れる（破壊ではない）
    const rest = (s.cards[h].under || []).filter((u) => !sel.includes(u));
    put(h, {});
    if (s.z.battle.includes(h)) continue;
    for (const u of rest) { for (const z of Object.keys(s.z)) if (z !== "grave" && Array.isArray(s.z[z]) && s.z[z].includes(u)) (s.z[z] = s.z[z].filter((y) => y !== u)), s.z.grave.push(u); }
    if (s.desGo) s.desGo = s.desGo.filter((y) => y !== h);
  }
  for (const id of L) {
    if ([...kg.values()].some((l) => l.includes(id))) continue;
    put(id, un[id] ? {} : { top1: true, ...(!s.z.battle.includes(id) && upHost(s, id) == null ? { und: true } : {}) }); // und：先に切り離した下のカード
    if (s.z.battle.includes(id) && /キング・クリーチャー/.test(String((s.cards[id].c || {}).t || ""))) continue; // Q&A 40612：かわりに残ったら、セルを動かそうとした効果はもう何もしない
    for (const u of un[id] || []) if (s.z.battle.includes(u) || upHost(s, u) != null) put(u, { top1: true });
  }
}
// 一番上のカード b だけを離す用意：すぐ下のカードを同じ場所に残す（向き・クロス・オーラ・攻撃を引きつぐ）。b は一番後ろに置き、あとで動かす
export function topOff(s, b) {
  const c = s.cards[b], [next, ...r2] = c.under || [];
  if (next == null) return null;
  s.cards[b] = { ...c, under: [] };
  s.z.battle.splice(s.z.battle.indexOf(b), 1, next);
  s.cards[next] = { ...s.cards[next], under: r2, tap: !!c.tap, bt: s.cards[next].bt != null ? s.cards[next].bt : c.bt, up: true };
  s.z.battle.push(b);
  if (s.atk && s.atk.id === b) s.atk = { ...s.atk, id: next };
  for (const g of s.z.battle) for (const k of ["cross", "aura"]) if (g !== b && s.cards[g] && s.cards[g][k] === b) s.cards[g] = { ...s.cards[g], [k]: next };
  return next;
}
// 再構築で残っただけのカード（前は離れたクリーチャーの下にあった）は「出た」ではない
export const cameIn = (prev, n, id) => !(((n.cards[id] && n.cards[id].seal) || []).length && !n.cards[id].kndn && /クリーチャー/.test((n.cards[id].c && n.cards[id].c.t) || "")) /* 封印されて出たクリーチャーは無視される */ && !prev.z.battle.includes(id) && !prev.z.battle.some((h) => !n.z.battle.includes(h) && ((prev.cards[h] && prev.cards[h].under) || []).includes(id));
// 選んだカードを同時に破壊する。下のカードはその1枚だけ、一番上のカードを選んだら残った中で一番上のカードがバトルゾーンに残る（再構築：49439）。
// 置き換えたあとのイベントなので、ほかの「かわりに」は使わない。kill(s, id)：1枚を墓地に置く
export function killUp(s, ids, kill) {
  const set = new Set(ids), out = [];
  for (const b of [...s.z.battle]) {
    const c = s.cards[b];
    if (!c) continue;
    const un = c.under || [], gone = un.filter((u) => set.has(u));
    if (gone.length) s.cards[b] = { ...c, under: un.filter((u) => !set.has(u)) };
    if (set.has(b)) topOff(s, b), out.push(b);
    out.push(...gone);
  }
  out.forEach((id) => kill(s, id));
  return out;
}
// CPU：失っても困らないカードから。下のカード →（枚数が条件のクリーチャーの下は、足りなくなる分は後）→ 弱いクリーチャー → 自分自身（敗北・離れるのを置き換えるカード）は最後
export function upCpuVal(s, id, { src, val, sel = [] }) {
  const h = upHost(s, id);
  if (h == null) return String(id) === String(src) ? -200 : -val - ((s.cards[id].under || []).length ? 5 : 0);
  const need = +((String((s.cards[h].c && s.cards[h].c.e) || "").normalize("NFKC").match(/カードが(\d+)枚以上含まれていなければ/) || [])[1] || 0);
  const left = 1 + (s.cards[h].under || []).filter((u) => !sel.map(String).includes(String(u))).length;
  return (need && left <= need ? 0 : 60) - val / 10;
}
// S-MAX進化クリーチャーが2体以上（封印されているものは無視）
export const smaxOn = (s) => s.z.battle.filter((id) => { const c = s.cards[id]; return c && c.up && c.c && !(c.seal || []).length && /S-MAX進化/.test(c.c.t || ""); });
