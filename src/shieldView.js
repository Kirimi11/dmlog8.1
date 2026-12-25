// シールドの状態を見る画面（12-25）：何番目・向き・重なり（上から順）・付いている城・かかっている効果をまとめる
// 裏向きのカードの名前は、自分のでも相手のでも入れない（n: null）。効果で見たシールドも、見た印だけ（中身はその時だけ見られる）
// 1つのシールド：{ stack: [{ n, c, art } か { n: null }]（上から順）, castles: [{ n, c, art }], ex: 名前, exk: 色の番号, added, seen }
const face = (x) => (x && x.up === true && x.c ? { n: x.n, c: x.c, ...(x.art ? { art: x.art } : {}) } : { n: null });

export function ownShields(st, exOwn = {}) {
  const C = st.cards;
  return st.z.shield.map((id) => {
    const t = C[id], ex = exOwn[id];
    return {
      id,
      stack: [t, ...((t.under || []).map((u) => C[u]))].map(face),
      castles: st.z.battle.filter((b) => C[b].fort != null && C[b].fort === id).map((b) => face(C[b])).filter((x) => x.n),
      ...(ex ? { ex: (C[ex.owner] || {}).n || "", exk: ex.k } : {}),
      added: !t.up && !t.sh0 && !ex,
      seen: !!t.peekd && !t.up,
    };
  });
}
// 相手に送る分：重なりの中の表向きのカード（だれでも見える物）と、城がどのシールドに付いているかだけ。何もなければ送らない
export function shieldSnap(st) {
  const C = st.cards, sh = st.z.shield;
  const su = sh.map((id) => (C[id].under || []).map((u) => face(C[u]).n)), sc = st.z.battle.map((b, i) => [i, sh.indexOf(C[b].fort)]).filter(([i, k]) => k >= 0 && C[st.z.battle[i]].up === true);
  const sw = tmpLines(st);
  return { ...(su.some((l) => l.some(Boolean)) ? { su } : {}), ...(sc.length ? { sc } : {}), ...(sw.length ? { sw } : {}) };
}
// 相手の画面から届いた盤面 o から。card：名前 → カード
export function oppShields(o, card) {
  return (o.shield || []).map((n, i) => {
    const sx = Array.isArray(o.sx) ? o.sx[i] || 0 : 0, k = Array.isArray(o.sb) ? o.sb[i] || 0 : 0, su = (Array.isArray(o.su) && o.su[i]) || [];
    const one = (m) => (m && card(m) ? { n: m, c: card(m) } : { n: null });
    const w = sx >= 2 ? (o.battle || []).find((b) => b && b.ex === sx - 2) : null;
    return {
      stack: [one(n), ...Array.from({ length: k }, (_, j) => one(su[j]))],
      castles: (o.sc || []).filter((x) => x[1] === i).map((x) => (o.battle || [])[x[0]]).filter((b) => b && b.n && card(b.n)).map((b) => ({ n: b.n, c: card(b.n), ...(b.art ? { art: b.art } : {}) })),
      ...(sx >= 2 ? { ex: (w && w.n) || "", exk: sx - 2 } : {}),
      added: sx === 1 && !n,
      seen: false,
    };
  });
}
// 「このターン、自分のシールドゾーンにあるカードすべてに「S・トリガー」を与える」など、期間つきでかかっている効果
export const tmpLines = (st) => (st.tmp || []).filter((t) => t && t.strigAll && !t.sid && t.text).map((t) => ({ n: t.srcName || "", t: String(t.text).slice(0, 120) }));
// カードの文のうち、シールド全体にかかり続ける効果の行。side："me" そのカードの持ち主のシールド、"opp" 相手のシールド、"both" 両方。ちがえば null
export function shieldRule(line) {
  const l = String(line || "").normalize("NFKC").replace(/\([^()]*\)/g, "").trim();
  if (!/シールド/.test(l) || /時、|たび|ターンの(?:はじめ|終わり)/.test(l)) return null;
  const hit = /シールドゾーン(?:にある|から手札に加える)(?!この)[^。]{0,40}すべてに、?「|シールド(?:ゾーン)?(?:にある|から手札に加える)(?!この)[^、。]*(?:に|は)、?[^。]*(?:与える|得る)|手札に加える[^、。]*シールドカード[^。]*(?:与える|得る)|「EXライフ」シールド[^、。]*に[^。]*与える|シールド(?:すべて|カード)?(?:は|を)[^、。]{0,14}(?:ブレイクされない|離れない|選べない)/.test(l);
  if (!hit) return null;
  return /お互い|すべてのプレイヤー|各プレイヤー/.test(l) ? "both" : /相手の(?:シールド|手札に加える)/.test(l) ? "opp" : "me";
}
// 場の表向きのカード list（[{ n, c }]）から、who（"me" 持ち主側・"opp" その相手側）のシールドにかかる行
export const shieldRules = (list, who, clean = (x) => x) =>
  list.flatMap((x) => [x.c, ...((x.c && x.c.b) || [])].filter(Boolean).flatMap((f) => clean(f.e || "").split("\n").map((t) => t.trim()).filter((t) => { const s = shieldRule(t); return s === who || s === "both"; }).map((t) => ({ n: x.n, t }))));
