// カードの行き先（12-28）。見たカード（や選んだカード）を手札・マナ・墓地などに分ける時に、「どれがどこへ行くか」を決める前に全部見せる。
// 画面に頼らない計算だけを置く。効果の手順（effects.js の pick・rest）はそのままで、続く手順の行き先を先に読むだけ
const Z = { hand: "手札", mana: "マナゾーン", grave: "墓地", shield: "シールドゾーン", battle: "バトルゾーン", under: "このカードの下", hyper: "超次元ゾーン", gr: "超GRゾーン" };
const COL = { hand: "#2f6fd6", mana: "#2c8a48", grave: "#7a4fb0", shield: "#a97a10", battle: "#c04a30", cast: "#b0407f", deck: "#56648a", under: "#1f8587", hyper: "#4b55c4", gr: "#4b55c4" };
// 行き先 { k, t：名前, v：「〜カードを選んでください」につなぐ言葉, c：色 }。ゾーンへ動かさない手順（タップ・相手に見せるなど）は null
export function destOf(x, { gr = false } = {}) {
  if (!x) return null;
  if (x.to === "deckbottom") x = { ...x, to: "deck", bottom: true }; // 「山札の上か下に置く」の下（alt）
  const k = x.to || "deck", w = (t, v) => ({ k, t, v, c: COL[k] || "#56648a", key: `${k}${x.bottom ? "b" : ""}` });
  if (k === "deck") { const n = gr ? "超GR" : "山札"; return x.shuffle && !x.bottom ? w(n, `${n}に戻す`) : w(`${n}の${x.bottom ? "下" : "上"}`, `${n}の${x.bottom ? "下" : "上"}に置く`); }
  if (k === "cast") return w("使う", "コストを支払わずに使う");
  if (k === "hand") return w("手札", ["battle", "mana", "grave", "under"].includes(x.from) ? "手札に戻す" : "手札に加える");
  if (k === "grave") return w("墓地", x.from === "hand" ? "捨てる" : "墓地に置く");
  if (k === "battle") return w("バトルゾーン", "バトルゾーンに出す");
  if (k === "shield") return w("シールド", "シールドゾーンに置く");
  return Z[k] ? w(Z[k], `${Z[k]}に置く`) : null;
}
const isPick = (x, from) => !!x && x.k === "pick" && x.from === from && !x.from2;
// いまの手順の後に続く行き先：{ next：同じ場所から選ぶ後の手順, rest：残りの行き先の手順, cut：間に別の処理がはさまる }
export function aheadOf(steps, i) {
  const x = steps[i], from = x && x.k === "pick" ? x.from : "look", next = [];
  let cut = false;
  for (let j = i + 1; j < steps.length; j++) {
    const y = steps[j];
    if (!y) continue;
    if (y.k === "look") break; // 次に見るカードの話
    if (isPick(y, from)) { next.push({ i: j, x: y, cut }); continue; }
    if (from === "look" && y.k === "rest") return { next, rest: { i: j, x: y } };
    if (from !== "look") break;
    cut = true;
  }
  return { next, rest: null };
}
// 先にまとめて分けられる手順か：1枚ずつ動かすだけで、選び方の決まりが条件（f）だけの物
const OK_KEY = new Set(["k", "from", "n", "to", "f", "cond", "may", "upTo", "must", "force", "bottom", "tap", "text", "src", "g"]);
const OK_TO = new Set(["hand", "mana", "grave", "shield", "deck", "under", "hyper"]);
const plain = (x, first) => OK_TO.has(x.to) && x.n >= 1 && x.n < 90 && !(x.n > 1 && (x.may || x.upTo)) && Object.keys(x).every((k) => OK_KEY.has(k) || x[k] === undefined || x[k] === false || (first && (k === "ifPrev" || k === "elsePrev")));
const same = (a, b) => JSON.stringify(a.f || {}) === JSON.stringify(b.f || {});
// まとめて分ける枠の並び（手順の順＝カードの文の順）。2か所以上に分ける物だけ。分けられなければ null（1つずつ選ぶ）
export function planOf(steps, i) {
  const x = steps[i];
  if (!x || x.k !== "pick" || !["look", "mana", "grave", "hand"].includes(x.from) || x.from2 || !plain(x, true)) return null;
  const A = aheadOf(steps, i);
  if (!A.next.length || A.next.some((y, k) => y.cut || y.i !== i + 1 + k || !plain(y.x)) || (A.rest && A.rest.i !== i + 1 + A.next.length)) return null;
  const L = [x, ...A.next.map((y) => y.x)];
  if (x.from !== "look" && (!L.every((y) => same(y, x) && !y.may && !y.upTo) || new Set(L.map((y) => `${y.to}${y.bottom ? 1 : 0}`)).size < 2)) return null;
  return { slots: L.map((y, k) => ({ i: i + k, x: y })), rest: A.rest ? A.rest.x : null };
}
// 分け方 m（カード → 枠の番号）が決めてよい形か。slots：[{ n, can:Set, must }]（手順の順）。{ ok, need：枠ごとの枚数, left：残り }
export function checkPlan(slots, pool, m) {
  let rest = pool.slice(), ok = true;
  const need = slots.map((s, k) => {
    const mine = rest.filter((id) => m[id] === k), can = rest.filter((id) => s.can.has(id)), full = Math.min(s.n, can.length);
    if (mine.length > s.n || mine.some((id) => !s.can.has(id)) || (s.must ? mine.length !== full : false)) ok = false;
    rest = rest.filter((id) => m[id] !== k);
    return full;
  });
  return { ok, need, left: rest };
}
const room = (slots, m, k) => slots[k].n - Object.values(m).filter((v) => v === k).length;
// 次に入れる枠（at：押して選んだ枠）。id を渡すと、そのカードを置ける枠だけ
export function nextSlot(slots, pool, m, at = null, id = null) {
  const fit = (k) => room(slots, m, k) > 0 && (id != null ? slots[k].can.has(id) : pool.some((y) => m[y] == null && slots[k].can.has(y)));
  if (at != null && fit(at)) return at;
  const k = slots.findIndex((_, j) => fit(j));
  return k < 0 ? null : k;
}
// カードを押した時。s＝{ m, up：持ち上げているカード, at：選んだ枠 }。返り値：新しい s（置けない時は ng に理由）
export function tapCard(slots, pool, hasRest, s, id) {
  const m = { ...s.m }, cur = m[id] ?? null, fits = (y, k) => (k == null ? true : slots[k].can.has(y));
  if (s.up != null && s.up !== id) { // 入れ替え
    const a = s.up, ka = m[a] ?? null;
    if (ka === cur) return ka == null ? tapCard(slots, pool, hasRest, { ...s, up: null }, id) /* どちらもまだ置いていない：押したカードをふつうに置く */ : { m, up: id, at: null };
    if (!fits(a, cur) || !fits(id, ka)) return { ...s, ng: "そのカードは、その行き先を選べません" };
    for (const [y, k] of [[a, cur], [id, ka]]) if (k == null) delete m[y]; else m[y] = k;
    return { m, up: null, at: null };
  }
  if (s.up === id) { delete m[id]; return { m, up: null, at: cur }; } // もう一度押すと戻す
  if (cur != null) return { m, up: id, at: null };
  const k = nextSlot(slots, pool, m, s.at, id);
  if (k == null) return Object.keys(m).length ? { m, up: id, at: null } : { ...s, ng: "" };
  m[id] = k;
  // 残りの行き先が1つに決まったら、入れておく（2枚を1枚ずつ分ける時の2枚目など）
  const U = pool.filter((y) => m[y] == null), open = slots.map((_, j) => j).filter((j) => room(slots, m, j) > 0 && U.some((y) => slots[j].can.has(y)));
  if (!hasRest && U.length && open.length === 1 && slots[open[0]].must && U.length <= room(slots, m, open[0]) && U.every((y) => slots[open[0]].can.has(y))) U.forEach((y) => (m[y] = open[0]));
  return { m, up: null, at: null };
}
// 枠を押した時（k＝null は「残り」の枠）
export function tapSlot(slots, pool, s, k) {
  const m = { ...s.m };
  if (s.up == null) return { ...s, at: k };
  const a = s.up, ka = m[a] ?? null;
  if (ka === k) return { m, up: null, at: null };
  if (k == null) { delete m[a]; return { m, up: null, at: ka }; }
  if (!slots[k].can.has(a)) return { ...s, ng: "そのカードは、その行き先を選べません" };
  if (room(slots, m, k) > 0) { m[a] = k; return { m, up: null, at: null }; }
  const b = Object.keys(m).find((y) => m[y] === k), id = pool.find((y) => String(y) === b);
  return id == null ? s : tapCard(slots, pool, true, s, id);
}
// 「1枚を手札、1枚をマナゾーン、残りを墓地」
export const planText = (L, rest, gr) => [...L.map((x) => { const d = destOf(x, { gr }); return d ? `${x.n >= 90 ? "好きな数" : `${x.n}枚${x.upTo ? "まで" : ""}`}を${d.t}` : ""; }), rest ? restText(rest, gr) : ""].filter(Boolean).join("、");
export const restText = (r, gr) => { const d = destOf(r, { gr }); return `${r.elsePrev ? "選ばなければ" : "残りを"}${d ? d.t : ""}`; };
