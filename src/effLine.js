// 処理中の画面に出す「いま処理している能力の文」を、カードの文から選ぶ（12-29 に SoloPlay から出した）
// 前は、はじめの手順の「クリーチャー」のような短い言葉が入っている最初の行を出していて、《邪龍 ジャジーブラッド》の「出た時」にG-NEO進化の行が出ていた。
// 今は、きっかけの言葉（出た時・攻撃する時など）と、すべての手順の文がいちばん合う行を出す
export const EFF_KEY = { creature: /出た時|出した時|召喚した時/, attack: /攻撃(?:する|した)時|攻撃または[^。]*時/, block: /ブロックした時/, start: /ターンのはじめ/, end: /ターンの終わり/, brk: /ブレイクした時/, atkend: /攻撃の終わり/, destroyo: /破壊された時/, leave: /離れた時|離れる時/, discard: /捨てた時|捨てられた時/, castme: /唱えた時/ };
const nz = (v) => String(v || "").normalize("NFKC").replace(/[。、\s]/g, "");
const flat = (l) => (l || []).flatMap((x) => (x ? [x, ...flat(x.steps), ...(x.options || []).flatMap((o) => [{ text: o.text }, ...flat(o.steps)])] : []));
export const effLines = (c) => [c, ...((c && c.b) || [])].flatMap((f) => String((f && f.e) || "").normalize("NFKC").split("\n")).map((l) => l.replace(/[(（][^)）]*[)）]/g, "").trim()).filter((l) => l && !/^進化[:−-]|^(?:W・|T・|Q・)?ブレイカー$|^ブロッカー$|^スピードアタッカー$/.test(l));
export function effLine(c, e) {
  if (!c || !e) return null;
  const ls = effLines(c);
  if (!ls.length) return null;
  if (e.kind === "spell") return ls.length === 1 ? ls[0] : null;
  const ks = flat(e.steps).filter((x) => x.k !== "finish"), kr = EFF_KEY[e.kind];
  const keys = [...new Set(ks.flatMap((x) => [x.text, x.cond]).map(nz).filter((t) => t.length > 1))];
  const score = (l) => { const n = nz(l); return (kr && kr.test(l) ? (/この(?:クリーチャー|カード|タマシード|城)/.test(l.split(kr)[0]) ? 8 : 6) : 0) + keys.reduce((a, k) => a + (n.includes(k) ? k.length < 7 ? 1 : Math.min(12, k.length) / 2 : k.length > 8 && n.includes(k.slice(0, 8)) ? 2 : 0), 0); };
  let hit = null, top = 2.5; // 弱い合い方だけなら出さない（まちがった行を出すより、出さないほうがよい）
  for (const l of ls) { const v = score(l); if (v > top) [hit, top] = [l, v]; }
  return hit ? (hit.length > 90 ? hit.slice(0, 90) + "…" : hit) : null;
}
