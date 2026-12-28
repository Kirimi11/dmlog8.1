// 相手の手札で、もう中身が分かっているカード（2026-12-28。数えるのは pubHand.js＝見えた情報だけ。のぞき見はしない）を、CPUの読みに使う。
// 使う時：「改善の提案」の flag:ohand を入れた時か、「相手の手札を覚えて」と教わった時（cpuIdeas.js の ohand）。計算だけ

// 攻撃中の入れ替え（革命チェンジ・侵略）の条件：「火または自然のコスト5以上のドラゴン」→ { k, civ, min, race }
export function swapOf(ab) {
  const m = ab.match(/(革命チェンジ|侵略)(?!ZERO)[^:：\n（(]*[:：]([^（(\n]+)/);
  if (!m) return null;
  let t = m[2].normalize("NFKC");
  if (/超次元ゾーン|攻撃する時/.test(t)) return null; // 手札から使わない・くわしい条件の物は読まない
  const cs = t.match(/コスト(\d+)以上/), pw = t.match(/パワー(\d+)以上/), nm = t.match(/《([^》]+)》/);
  t = t.replace(/名前に《[^》]+》とある|(?:コスト|パワー)\d+以[上下]の?/g, "");
  const race = t.split(/、|または|の/).map((x) => x.trim().replace(/^(?:多色|進化)(?=.)/, "")).filter((x) => x && !/^(?:光|水|闇|火|自然|無色|多色|クリーチャー)$/.test(x) && !/クリーチャー$/.test(x));
  return { k: m[1] === "侵略" ? "inv" : "rev", civ: [...new Set(t.match(/光|水|闇|火|自然/g) || [])], min: cs ? +cs[1] : 0, pmin: pw ? +pw[1] : 0, race, ...(nm ? { nm: nm[1] } : {}) };
}
const num = (x) => +(String(x == null ? "" : x).match(/\d+/) || [0])[0];
// 打点を数えるのに要る分だけ（cpuSim.js を画面のプログラムに入れないため、ここで読む）。c：cards.json の形、b：ブレイク数（盤面にいる時）
const mini = (c, b) => {
  const t = String(c.t || ""), ab = (c.a || []).join("\n"), tx = [ab, c.e || ""].join("\n"), cr = /クリーチャー/.test(t);
  return { n: c.n, power: /∞/.test(c.p || "") ? 999999 : num(c.p), creature: cr, cost: num(c.k) || 99, civ: c.c || [], race: (c.r || []).join("/"), brk: b || (/ワールド・ブレイカー/.test(tx) ? 5 : /Q・ブレイカー/.test(tx) ? 4 : /T・ブレイカー/.test(tx) ? 3 : /W・ブレイカー|パワード・ブレイカー/.test(tx) ? 2 : 1), fast: cr && /スピードアタッカー/.test(tx) && !/進化|GR|サイキック|ドラグハート/.test(t) && !/このクリーチャーは攻撃できない|プレイヤーを攻撃できない/.test(tx), swap: cr ? swapOf(tx) : null };
};

// 相手の盤面 → { sure:[名前], may:[[名前, 見込み]], top:[山札の上から続けて分かっている名前], bot:[山札の中にある名前] } か null
export function knownOf(snap) {
  if (!snap) return null;
  const n = typeof snap.hand === "number" ? snap.hand : 0;
  const sure = (Array.isArray(snap.ho) ? snap.ho : snap.kh || []).filter(Boolean).slice(0, n);
  const may = Array.isArray(snap.ho) ? [] : (snap.km || []).filter((x) => x && x[0]);
  const top = (snap.kt || []).filter(Boolean), bot = (snap.kb || []).filter(Boolean);
  return sure.length || may.length || top.length || bot.length ? { sure, may, top, bot } : null;
}
// 次の相手のターンに、分かっている手札から増える打点：すぐ攻撃できるカード（払える時）と、攻撃中の入れ替え（革命チェンジ・侵略）。
// o：{ mana:[{ c（カード）}], board:[{ c, b（ブレイク数） }]（攻撃してきそうなクリーチャー）, card(名前) } → 相手のクリーチャーのブレイク数の並び（元の分も入る）
export function nextBreaks(k, o) {
  const b5 = (x) => Math.max(1, Math.min(5, x || 1));
  const bs = (o.board || []).map((x) => ({ c: x.c ? mini(x.c, b5(x.b)) : null, b: b5(x.b) }));
  if (!k) return bs.map((x) => x.b);
  const cs = k.sure.map((n) => o.card(n)).filter(Boolean).map((c) => mini(c));
  let left = (o.mana || []).length + 1; // 次のターンに1枚置く
  const civ = new Set((o.mana || []).flatMap((m) => (m.c && m.c.c) || []));
  cs.filter((c) => c.fast && c.civ.every((v) => civ.has(v))).sort((x, y) => y.brk - x.brk || x.cost - y.cost).forEach((c) => { if (c.cost <= left) (left -= c.cost), bs.push({ c, b: c.brk }); });
  cs.filter((c) => c.swap).sort((x, y) => y.brk - x.brk).forEach((c) => {
    const w = bs.filter((x) => x.c && !x.sw && swapOk(c.swap, x.c) && x.b < c.brk).sort((x, y) => x.b - y.b)[0];
    if (w) (w.b = c.brk), (w.sw = 1);
  });
  return bs.map((x) => x.b);
}
export const swapOk = (s, c) => !!(s && c && c.creature && (!s.civ.length || s.civ.some((v) => (c.civ || []).includes(v))) && (c.cost || 0) >= s.min && (c.power || 0) >= s.pmin && (!s.nm || String(c.n || "").includes(s.nm)) && (!s.race.length || s.race.some((r) => (c.race || "").includes(r))));
