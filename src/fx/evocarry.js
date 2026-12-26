// 進化・再構築しても「同じクリーチャー」なので、受けていた効果を引きつぐ（総合ルール 801.4c、公式Q&A 47066・44670・44117）
//   進化した時：進化元（バトルゾーンにいたもの）→ 進化クリーチャー。一番上だけが離れた時：離れたもの → 残ったカード
//   下に置いただけ（創世竜・エンドレスなど）・無月の門（n.noInh）では引きつがない（47069・49083・49536）
const FLAGS = ["noAtkT", "noAtkOwn", "noBlkT", "lockBy", "frz", "jd", "eot", "luT", "joe", "bad", "abyss", "ninja" /* Q&A 31554・31593：B・A・D・J・O・E などで出たクリーチャーが進化しても、ターンの終わりの処理は残る */];
export function evoCarry(prev, n) {
  const pb = new Set(prev.z.battle), B = n.z.battle, out = [];
  for (const x of B) {
    // Q&A 40847：場から場へ重ねたカード（ot）には、新しく下に入ったクリーチャーの効果も引きつぐ（自分の受けていた効果もそのまま）
    if (pb.has(x) && n.cards[x] && n.cards[x].ot && prev.cards[x] && n.cards[x].ot !== prev.cards[x].ot) (n.cards[x].under || []).filter((u) => pb.has(u) && !B.includes(u)).forEach((p) => out.push([p, x, false]));
    if (pb.has(x) || !n.cards[x]) continue;
    const bases = (n.cards[x].under || []).filter((u) => pb.has(u) && !B.includes(u));
    if (bases.length) {
      if (n.noInh !== x) bases.forEach((p) => out.push([p, x, false]));
      continue;
    }
    const p = prev.z.battle.find((b) => ((prev.cards[b] && prev.cards[b].under) || []).includes(x) && (!B.includes(b) || !((n.cards[b] && n.cards[b].under) || []).includes(x))); // 上のカードが別のクリーチャーの上へ移った時も、残った方に引きつぐ
    if (p != null && !B.some((b) => ((n.cards[b] && n.cards[b].under) || []).includes(p))) out.push([p, x, true]);
  }
  for (const [p, x, left] of out) {
    const own = (n.tmp || []).filter((t) => t && t.id === p), old = (prev.tmp || []).filter((t) => t && t.id === p);
    const add = own.length ? own : left ? old.filter((t) => !(n.tmp || []).some((y) => y && y.id === x && y.text === t.text && y.ref === t.ref && y.srcName === t.srcName)) /* 41432：スター進化で残る時は、もう移してある（前は2つになった） */ : [];
    const stay = left && B.includes(p);
    if (add.length) n.tmp = [...(n.tmp || []).filter((t) => stay || !(t && t.id === p)), ...add.map((t) => ({ ...t, id: x }))];
    const pc = prev.cards[p] || {}, f = {};
    FLAGS.forEach((k) => { if (pc[k] != null && pc[k] !== false && n.cards[x][k] == null) f[k] = pc[k]; });
    // Q&A 41656：能力を与えられたクリーチャー（MAX-Gジョラゴン）の上に進化しても、与えられた能力は残る
    if (pc.cp && pc.cp.gv && n.cards[x].c && !n.cards[x].cp) { const c = n.cards[x].c, g = pc.cp.gv; n.cards[x] = { ...n.cards[x], c: { ...c, e: `${c.e || ""}\n${g.e}`, a: [...new Set([...(c.a || []), ...g.a])] }, cp: { n: n.cards[x].n, c, until: pc.cp.until, gv: g } }; }
    if (Object.keys(f).length) n.cards[x] = { ...n.cards[x], ...f };
    // Q&A 33709：「このターンの終わりに、このカードを〜」など、ターンの終わりの予約も引きつぐ（りんご娘で出したカードの上に進化）
    if ((n.later || []).some((r) => r && (r.src === p || (r.moved || []).includes(p)))) n.later = n.later.map((r) => {
      if (!r || (r.src !== p && !(r.moved || []).includes(p))) return r;
      const mv = r.moved || [], i = mv.indexOf(p);
      return { ...r, src: r.src === p ? x : r.src, moved: mv.map((id) => (id === p ? x : id)), ...(i >= 0 && r.ment ? { ment: r.ment.map((v, k) => (k === i ? n.cards[x].entK || 0 : v)) } : {}) };
    });
    if ((n.atkL || []).includes(p) && !stay) n.atkL = n.atkL.map((v) => (v === p ? x : v)); // Q&A 42363：進化しても、一番上が離れても、同じクリーチャーの攻撃として数える
    if (stay) continue;
    if (left) n.topNx = { ...(n.topNx || {}), [p]: x };
    else if (pc.hy && pc.hp && !pc.hp.zrush && n.cards[x].hp && !n.cards[x].hy) n.cards[x] = { ...n.cards[x], c: n.cards[x].hp.on, hy: 1 }; // 「ハイパー化」で解放した分は引きつぐ（49084）。Zラッシュは引きつがない（49085）
  }
  delete n.noInh;
  return out;
}
