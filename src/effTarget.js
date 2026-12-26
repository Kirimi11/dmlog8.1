// 12-26：同じ効果がいくつものカードに対して働く時（マーチ・ルピアと、同時に破壊されたファイアー・バード3体。ウルトラ・セイバーと、同時に破壊される3体など）の「どのカードの分か」
// 効果の処理のしかたは変えない。見せ方と、続けて聞く順の道具だけ

// どのカードの分か：{ id } 自分のカード／{ n, opp } 相手のカード。self＝その効果を持つカード自身の分
export const whoOf = (e) => {
  if (!e) return null;
  if (e.pdId != null) return { id: e.pdId, self: e.pdId === e.src };
  const b = e.by;
  if (!b) return null;
  if (b.id != null) return { id: b.id, self: b.id === e.src };
  return b.name ? { n: b.name, opp: !!b.opp } : null;
};
export const tgtKey = (e) => { const t = whoOf(e); return !t ? "" : t.id != null ? `i${t.id}` : `n${t.n}`; };

// 続けて聞く組の名前：離れるかわりの置き換えは、同時に離れる物を1つの組にする。ほかは同じカードの同じ能力（sk＝待機の見分け）
export const serKey = (e, sk) => (!e || !whoOf(e) || e.cnt > 1 ? "" : (e.kind === "s4repl" || e.kind === "escape") && e.pdId != null ? "s4" : sk(e));

// 組の記録：いま処理している物と、待っている物。はじめに何体いたかを覚えておき、「3体中の2体目」を出す
// prev：前の記録 { sk, items: [{ k: 効果の番号, t }] }、f：処理中の効果（待機つき）
export function serNext(prev, f, sk) {
  if (!f || !f.steps || !f.steps.length) return prev || null;
  const s = serKey(f, sk);
  if (!s) return prev || null;
  const l = [f, ...(f.wait || [])].filter((e) => serKey(e, sk) === s).map((e) => ({ k: e.key, t: whoOf(e) }));
  if (prev && prev.sk === s && l.some((x) => prev.items.some((y) => y.k === x.k))) {
    const add = l.filter((x) => !prev.items.some((y) => y.k === x.k));
    return add.length ? { sk: s, items: [...prev.items, ...add] } : prev;
  }
  return { sk: s, items: l };
}
// 画面に出す形：[{ k, t, no: 何体目, st: "now"（いま）・"wait"（まだ）・"done"（済み） }]。1体だけなら空
export function serView(ser, f, sk) {
  if (!ser || !f || !f.steps || !f.steps.length || serKey(f, sk) !== ser.sk || ser.items.length < 2) return [];
  const w = new Set((f.wait || []).map((e) => e.key));
  return ser.items.map((x, i) => ({ ...x, no: i + 1, st: x.k === f.key ? "now" : w.has(x.k) ? "wait" : "done" }));
}
// 待っている物が全部同じ組で、対象が2つ以上：順番を選ぶ一覧を出さずに、1つ目から続けて聞く（順番は、並んだ絵を押して変えられる）
export const isSer = (l, sk) => { if (l.length < 2) return false; const s = serKey(l[0], sk); return !!s && l.every((e) => serKey(e, sk) === s) && new Set(l.map(tgtKey)).size > 1; };

// 一覧の行の見分け：同じ効果でも、対象が違えば行を分ける。多すぎる時（ループなど）は今までどおり「×n」にまとめる
export const ROW_MAX = 8;
export function rowKeyer(wait, sk) {
  const g = new Map();
  for (const e of wait || []) { const s = sk(e), o = g.get(s) || { n: 0, t: new Set() }; o.n += e.cnt > 1 ? e.cnt : 1; o.t.add(tgtKey(e)); g.set(s, o); }
  return (e) => { const s = sk(e), o = g.get(s); return o && o.n <= ROW_MAX && o.t.size > 1 ? `${s}@${tgtKey(e)}` : s; };
}

// 「使わない」にあたる選択肢の番号（なければ -1）。カードに書いてある「次の中から選ぶ」には無い
const NO = /^(?:使わない|使わず|そのまま|何もしない|しない|いいえ|.{0,8}(?:出さない|出し直さない|クロスしない|唱えない|引かない|戻さない|見せない|使わない)(?:$|（))|（そのまま/;
export function declineAt(x) {
  if (!x || x.k !== "modes" || (x.n || 1) !== 1 || x.rep || !(x.options || []).length) return -1;
  const o = x.options, i = o.length - 1;
  return NO.test(String(o[i].text || "")) ? i : -1;
}
// 使える物が1つも残っていない置き換え（セイバー役が先にいなくなった時など）：聞かずに「使わない」で進める
export const onlyDecline = (x) => !!x && x.k === "modes" && !(x.options || []).some((o) => (o.steps || []).length);

// 「しない」にあたるボタンの字。続けて押した時の、次の別の質問への押し間違いを防ぐのに使う（SoloPlay の tapGuard）
export const NO_BTN = /^(?:使わない|選ばない|しない|次へ|破棄)/;
export const GUARD = { near: 160, other: 450, chain: 1200 }; // ミリ秒：同じ組の次まで／別の質問が出てから／「続けて押している」と見る時間
