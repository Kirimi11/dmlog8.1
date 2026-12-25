// 12-25：「自分の表向きのカードを3枚破壊」（鬼S-MAX進化・CRY-S-MAX進化）。クリーチャーではなくカードを選ぶ：
// 進化元など下に重なっている表向きのカード・付いているオーラ・ウエポン・フィールドも1枚ずつ選べる（公式Q&A 41461・44315）。
// 選べない：裏向き、離れないカード（下のカードは選べる：44315）、《零龍》の構成カード（41459）、封印されているクリーチャーとその構成カード・オーラ（41575。ウエポン・クロスギアは選べる）
const sealed = (s, b) => !!(s.cards[b] && (s.cards[b].seal || []).length);
export function upPool(s, cantLeave = () => "", skip = null) {
  return s.z.battle.flatMap((b) => {
    const c = s.cards[b];
    if (!c || !c.c || b === skip || sealed(s, b) || (c.aura != null && sealed(s, c.aura))) return [];
    const under = (c.n === "零龍" ? [] : c.under || []).filter((u) => s.cards[u] && s.cards[u].c && s.cards[u].up !== false);
    return [...(c.up !== false && !cantLeave(s, b) ? [b] : []), ...under];
  });
}
export const upHost = (s, id) => (s.z.battle.includes(id) ? null : s.z.battle.find((b) => ((s.cards[b] && s.cards[b].under) || []).includes(id)));
// 選んだカードを同時に破壊する。下のカードはその1枚だけ、一番上のカードを選んだら残った中で一番上のカードがバトルゾーンに残る（再構築：49439）。
// 置き換えたあとのイベントなので、ほかの「かわりに」は使わない。kill(s, id)：1枚を墓地に置く
export function killUp(s, ids, kill) {
  const set = new Set(ids), out = [];
  for (const b of [...s.z.battle]) {
    const c = s.cards[b];
    if (!c) continue;
    const un = c.under || [], gone = un.filter((u) => set.has(u)), rest = un.filter((u) => !set.has(u));
    if (!set.has(b)) { if (gone.length) s.cards[b] = { ...c, under: rest }; out.push(...gone); continue; }
    s.cards[b] = { ...c, under: [] };
    if (rest.length) {
      const [next, ...r2] = rest;
      s.z.battle.splice(s.z.battle.indexOf(b), 1, next);
      s.cards[next] = { ...s.cards[next], under: r2, tap: !!c.tap, bt: s.cards[next].bt != null ? s.cards[next].bt : c.bt, up: true };
      s.z.battle.push(b);
      if (s.atk && s.atk.id === b) s.atk = { ...s.atk, id: next };
      for (const g of s.z.battle) for (const k of ["cross", "aura"]) if (g !== b && s.cards[g] && s.cards[g][k] === b) s.cards[g] = { ...s.cards[g], [k]: next };
    }
    out.push(b, ...gone);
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
