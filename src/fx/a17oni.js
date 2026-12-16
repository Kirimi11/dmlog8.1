// 担当 a17：＜鬼タイム＞「自分と相手のシールドの数が合計Nつ以下なら、真上の能力を無視する」（アシガル変怪・ヤモリ変怪・ガシャド髑髏・
// オオダテ入道・キリツケ入道・ゼニガタ入道・鬼札アバクと鬼札王国）。
// 条件を満たすあいだ、バトルゾーンのそのカードの効果文から真上の1行を消した「無視している形」のカードを使う（攻撃できない・ターンの終わりに破壊・
// 攻撃する時・出た時などの読み取りが、そのまま止まる）。条件を満たさなくなったら元のカードに戻す（仮：docs/rules-notes.md）。
//   oniInfo(card)        … 鬼タイムの行があれば { n: シールドの合計の上限, above: 無視する真上の行 }
//   oniFix(s, oppN)      … 盤面 s のカードを今のシールドの数に合わせて入れかえる。変わったカードの [{ n, on, above }] を返す
//   oniLabel(list)       … ログに足す短い文

const ONI = /^[<＜]鬼タイム[>＞]自分と相手のシールド(?:の数)?が(?:合計)?(\d+)つ以下なら、真上の能力を無視する。?$/;
const infoMemo = new WeakMap();
const offMemo = new WeakMap();

export function oniInfo(card) {
  if (!card || typeof card !== "object" || !card.e) return null;
  if (infoMemo.has(card)) return infoMemo.get(card);
  const ls = String(card.e).split("\n");
  let r = null;
  for (let i = 1; i < ls.length; i++) {
    const m = ls[i].trim().match(ONI);
    if (m && ls[i - 1].trim()) { r = { n: +m[1], i, above: ls[i - 1].trim() }; break; }
  }
  infoMemo.set(card, r);
  return r;
}

// 真上の行を消したカード（同じカードには同じものを返す）
function offCard(base) {
  if (offMemo.has(base)) return offMemo.get(base);
  const inf = oniInfo(base);
  const ls = String(base.e).split("\n");
  ls.splice(inf.i - 1, 1);
  const above = inf.above.replace(/（[^）]*）$/, "");
  // キーワード能力（「ブロッカー」など）が真上なら、その能力も持たない
  const c = { ...base, e: ls.join("\n"), a: (base.a || []).filter((x) => x !== above), _oniBase: base };
  offMemo.set(base, c);
  return c;
}

export function oniFix(s, oppN) {
  const out = [];
  if (!s || !s.cards || !s.z) return out;
  const own = (s.z.shield || []).length;
  const inBattle = new Set(s.z.battle || []);
  for (const id of Object.keys(s.cards)) {
    const cd = s.cards[id];
    if (!cd || !cd.c) continue;
    const base = cd.c._oniBase || cd.c;
    const inf = oniInfo(base);
    if (!inf) continue;
    const on = inBattle.has(id) && cd.up !== false && oppN != null && own + oppN <= inf.n;
    const want = on ? offCard(base) : base;
    if (cd.c !== want) {
      s.cards[id] = { ...cd, c: want };
      if (inBattle.has(id)) out.push({ n: cd.n, on, above: inf.above.replace(/（[^）]*）$/, "") });
    }
  }
  return out;
}

export function oniLabel(list) {
  return list.map((x) => `鬼タイム：《${x.n}》は「${x.above}」を${x.on ? "無視する" : "無視しなくなった"}`).join("・");
}
