// 「各ターンに1度」の能力を使ったか（12-28）。覚えは SoloPlay の onceRef 1か所：バトルゾーンを離れると消え（出し直したら別のカード：400.5・公式Q&A 41157）、一手戻す・続きからでも戻る。
// ・使うと決めて処理を始めた時に「使った」とする。誘発しただけ・「使わない」を選んだだけでは使っていない（公式Q&A 41155・44212）
// ・「各ターン、はじめて〜した時」は、出来事の1回目だけの能力なので、ここでは扱わない（出し直しても、出来事は2回目のまま）
const HEAD = /はじめて|初めて|最初|[1一](?:体|枚|つ|回)目/;
export const onceUse = (d) => !!d && !!d.once && !d.fst && !!d.text && !HEAD.test(String(d.text).normalize("NFKC").split("時、")[0]) && !d.first && !d.firstOpp;
export const onceKeyOf = (w, d, turn, opp) => `${w}:${turn}:${opp ? "o" : "m"}:u:${String(d.text).replace(/[:\s]/g, "").slice(0, 60)}`;
// 使った印の鍵 k が、カード id の物か（「id:…」「種類:id:…」「b<id>_…」の形）。「id:ターン:…」のターンの数字を、別のカードの id と取り違えない。離れたカードの印は全部消す（onceDrop。盤面に入っている印 zsOnce・redOnce 用）
export const onceOf = (k, id) => { const a = String(k).split(":"); return a[0] === String(id) || (!/^-?\d+$/.test(a[0]) && a[1] === String(id)) || String(k).startsWith(`b${id}_`); };
export const onceDrop = (m, id) => (m && Object.keys(m).some((k) => onceOf(k, id)) ? Object.fromEntries(Object.entries(m).filter(([k]) => !onceOf(k, id))) : m);
// 使わなかったか：手順を1つも行っていない（条件・聞くだけの手順は数えない）
const IDLE = { if: 1, note: 1, ask: 1, finish: 1, castend: 1 };
export const onceIdle = (steps) => (steps || []).every((y) => !y || y.skipped || IDLE[y.k]);
// 誘発を見る所（s1.js・s5.js）で使う。ctx.used（使ったか）がなければ、mem に印をつける（部品だけのテスト）
export function onceGo(d, w, i, pre, turn, ctx, mem) {
  if (!d.once) return true;
  if (onceUse(d) && ctx.used) {
    const k = onceKeyOf(w, d, turn, ctx.oppTurn), seen = (ctx.seen = ctx.seen || new Set());
    if (ctx.used(k) || seen.has(k)) return false;
    seen.add(k); // 1つの出来事では1つだけ
    if (d.defer && ctx.use) ctx.use(k);
    return k; // 使えるなら鍵（誘発した効果に付ける）
  }
  mem.once = mem.once || {};
  const k = `${pre}${w}:${i}:${turn}:${ctx.oppTurn ? "o" : "m"}`;
  if (mem.once[k]) return false;
  mem.once[k] = 1;
  return true;
}
