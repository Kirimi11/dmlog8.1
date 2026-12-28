// 相手から見て、もう中身が分かっている自分の手札・山札（2026-12-28）。
// 対戦を見ている人なら覚えていられる事だけを、盤面の動きの前後（prev → n）から数える：
//   場・マナ・墓地・表向きのシールド・公開した山札から手札に入ったカード（革命チェンジ・バウンス・回収）、手札に加える時に見せたカード、効果で見られた手札、
//   山札の上や下に、見える所から置いたカード（そのあと引いたら手札にあると分かる）。
// 忘れる時：使う・捨てる・マナに置くなど、見える所へ出た（名前で数える。同じ名前の別の1枚が出ても、1枚減らす）。
//   裏向きのまま手札から出た（シールドに置く・山札に戻す）時は、どれが出たかは相手には分からない。いま手札にない物だけを消すと、非公開の事が漏れるので、
//   残っている見込みに落とす（p：0〜1）。手札が0枚になったら全部忘れる。山札を切り直したら、山札の分も忘れる。
// 形：st.kh = [{ i（カードの番号。この端末の中だけ）, n, p? }]、st.kd = [{ i, n, w: "t"|"b", g? }]。相手に送るのは pubSnap の名前と見込みだけ
const HIDE = new Set(["deck", "hand"]);
const zoneAt = (s, id) => { for (const z in s.z) if ((s.z[z] || []).includes(id)) return z; return ""; };
// その場所のカードが、相手に見えているか
const seen = (s, id) => {
  const z = zoneAt(s, id), c = s.cards[id];
  if (!c || HIDE.has(z)) return false;
  if (z === "shield") return !!c.up;
  if (z === "look") return !!s.reveal;
  if (z === "mana") return c.up !== false;
  return c.up !== false; // 場・墓地・使っている所・超次元・重ねたカードの下
};
const P1 = (x) => (x.p == null ? 1 : x.p);
export function pubTrack(prev, n, o = {}) {
  const rv = n.khIn || [];
  if (n.khIn) delete n.khIn;
  const a = prev.z.hand, b = n.z.hand;
  let kh = (n.kh || []).slice(), kd = (n.kd || []).slice();
  if (a === b && !rv.length && !kh.length && !kd.length) return;
  const inA = new Set(a), inB = new Set(b), dB = new Set(n.z.deck);
  // ---- 手札から出た ----
  const out = a.filter((id) => !inB.has(id));
  let hid = 0;
  const all = !!o.byOpp && a.length > 0 && a.every((id) => kh.some((x) => x.i === id && P1(x) === 1)); // 手札を全部見た相手が選んで動かした：どれが出たか分かる
  out.forEach((id) => {
    const nm = (prev.cards[id] || {}).n;
    if (seen(n, id) || all) {
      const l = kh.filter((x) => x.n === nm).sort((x, y) => (y.i === id) - (x.i === id) || P1(y) - P1(x));
      if (l[0]) kh.splice(kh.indexOf(l[0]), 1);
      if (all && !seen(n, id) && dB.has(id)) kd.push({ i: id, n: nm, w: n.z.deck.indexOf(id) < out.length ? "t" : "b", new: 1 }); // 見られた手札から山札へ
    } else hid++;
  });
  if (hid) kh = kh.map((x) => ({ ...x, p: P1(x) * Math.max(0, (a.length - hid) / a.length) })).filter((x) => x.p > 0.05);
  // ---- 手札に入った ----
  const ids = new Set(kh.map((x) => x.i)), gone = prev.z.deck.filter((id) => !dB.has(id)).length;
  const add = (id, p) => { if (ids.has(id) || !n.cards[id]) return; ids.add(id); kh.push({ i: id, n: n.cards[id].n, ...(p < 1 ? { p } : {}) }); };
  b.forEach((id) => {
    if (inA.has(id) || !prev.cards[id]) return;
    const k = kd.find((x) => x.i === id);
    if (seen(prev, id)) add(id, 1);
    else if (k && k.w === "t" && prev.z.deck.indexOf(id) < gone) add(id, k.g > 1 ? 1 / k.g : 1);
  });
  // 見せたカード：もう手札にあれば今、これから入るなら入った時に
  const wait = rv.filter((id) => (inB.has(id) ? (add(id, 1), false) : ["deck", "look", "shield"].includes(zoneAt(n, id))));
  if (wait.length) n.khIn = wait;
  // ---- 山札 ----
  if (n.z.deck !== prev.z.deck || kd.length) {
    const da = prev.z.deck.filter((id) => dB.has(id)), sa = new Set(prev.z.deck), db = n.z.deck.filter((id) => sa.has(id));
    const shuf = da.length > 1 && da.some((id, i) => id !== db[i]);
    if (shuf) kd = []; // 切り直した
    kd = kd.filter((x) => dB.has(x.i)).map(({ new: _n, ...x }) => x);
    const put = n.z.deck.filter((id) => !sa.has(id) && prev.cards[id] && !kd.some((x) => x.i === id) && seen(prev, id));
    if (put.length && !shuf) {
      const mix = n.z.deck.filter((id) => !sa.has(id)).length; // 裏向きの物と一緒に置いたら、並びは分からない
      const top = n.z.deck.slice(0, mix), bot = n.z.deck.slice(-mix);
      put.forEach((id) => { const w = top.includes(id) ? "t" : bot.includes(id) ? "b" : ""; if (w) kd.push({ i: id, n: n.cards[id].n, w, ...(mix > 1 ? { g: mix } : {}) }); });
    }
  }
  if (!b.length) kh = [];
  if (kh.length) n.kh = kh.slice(-40); else delete n.kh;
  if (kd.length) n.kd = kd.slice(-40); else delete n.kd;
}
// 効果で手札（山札の上）を見られた
export function pubPeek(s, zone, k) {
  if (zone === "deck") {
    const ids = s.z.deck.slice(0, k || undefined);
    s.kd = [...(s.kd || []).filter((x) => !ids.includes(x.i)), ...ids.map((i) => ({ i, n: s.cards[i].n, w: "t" }))].slice(-40);
  } else s.kh = s.z.hand.map((i) => ({ i, n: s.cards[i].n }));
}
// 相手に送る形（公開の情報だけ）：kh＝手札にあると分かっている名前、km＝残っている見込みのある名前、kt＝山札のいちばん上から続けて分かっている名前、kb＝山札の中にあると分かっている名前
export function pubSnap(st) {
  const kh = st.kh || [], kd = st.kd || [], out = {};
  const sure = kh.filter((x) => P1(x) === 1).map((x) => x.n), may = kh.filter((x) => P1(x) < 1).map((x) => [x.n, Math.round(P1(x) * 100) / 100]);
  if (sure.length) out.kh = sure;
  if (may.length) out.km = may;
  if (kd.length) {
    const by = new Map(kd.map((x) => [x.i, x])), t = [];
    for (const id of st.z.deck) { const x = by.get(id); if (!x || x.w !== "t" || x.g > 1) break; t.push(x.n), by.delete(id); }
    if (t.length) out.kt = t;
    if (by.size) out.kb = [...by.values()].map((x) => x.n);
  }
  return out;
}
