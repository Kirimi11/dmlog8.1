// 処理中の画面に出す「いま処理している能力の文」を、カードの文から選ぶ（12-29 に SoloPlay から出した）
// 前は、はじめの手順の「クリーチャー」のような短い言葉が入っている最初の行を出していて、《邪龍 ジャジーブラッド》の「出た時」にG-NEO進化の行が出ていた。
// 今は、きっかけの言葉（出た時・攻撃する時など）と、すべての手順の文がいちばん合う行を出す
export const EFF_KEY = { creature: /出た時|出した時|召喚した時/, attack: /攻撃(?:する|した)時|攻撃または[^。]*時/, block: /ブロックした時/, start: /ターンのはじめ/, end: /ターンの終わり/, brk: /ブレイクした時/, atkend: /攻撃の終わり/, destroyo: /破壊された時/, leave: /離れた時|離れる時/, discard: /捨てた時|捨てられた時/, castme: /唱えた時/ };
const nz = (v) => String(v || "").normalize("NFKC").replace(/[。、\s]/g, "");
const flat = (l) => (l || []).flatMap((x) => (x ? [x, ...flat(x.steps), ...(x.options || []).flatMap((o) => [{ text: o.text }, ...flat(o.steps)])] : []));
// 言葉だけの能力（連鎖・城など）は、手順の形で見分ける
const SIG = [
  [/^連鎖/, (x) => x.k === "pick" && x.f && x.f.ltSrc], [/ヨビニオン/, (x) => x.k === "until" && x.f && x.f.ltSrc], [/^<?マジボンバー/, (x) => x.mjb], [/^キズナ/, (x) => /^kz/.test(x.k)],
  [/^城[:−―-]/, (x) => x.op === "fort"], [/タップして(?:出|バトルゾーンに出)/, (x) => x.k === "tapself"], [/^跳次元召喚/, (x) => x.k === "pick" && x.from === "hyper" && x.sum], [/^侍流ジェネレート/, (x) => x.k === "pick" && x.f && x.f.word === "クロスギア"],
  [/^ロスト・プリズム/, (x) => /ロスト・プリズム/.test(x.cond || "")], [/^超魂レイド/, (x) => x.to === "under" && x.f && x.f.evoSrc],
];
const PAR = /[(（][^)）]*[)）]/g;
const rawLines = (c) => [c, ...((c && c.b) || [])].flatMap((f) => String((f && f.e) || "").normalize("NFKC").split("\n")).map((r) => ({ r: r.trim(), l: r.replace(PAR, "").trim() })).filter(({ l }) => l && !/^進化[:−-]|^(?:W・|T・|Q・)?ブレイカー$|^ブロッカー$|^スピードアタッカー$/.test(l));
export const effLines = (c) => rawLines(c).map((x) => x.l);
export function effLine(c, e) {
  if (!c || !e) return null;
  const ls = rawLines(c);
  if (!ls.length) return null;
  if (e.kind === "spell") return ls.length === 1 ? ls[0].l : null;
  const ks = flat(e.steps).filter((x) => x.k !== "finish"), kr = EFF_KEY[e.kind];
  const keys = [...new Set(ks.flatMap((x) => [x.text, x.cond]).map(nz).filter((t) => t.length > 1))];
  const when = (l) => { // きっかけの言葉が合うか。「出た時」の効果に、ほかのクリーチャーが出た時の行は出さない（それは別の種類で待機する）
    const t = l.replace(/とき/g, "時"), m = kr && t.match(kr); if (!m) return 0;
    const head = t.slice(0, m.index), own = /この(?:クリーチャー|カード|タマシード|城)/.test(head);
    return own ? 8 : e.kind === "creature" && /自分の|相手の|各ターン|プレイヤー/.test(head) ? -20 : 6;
  };
  let hit = null, top = 2.5; // 弱い合い方だけなら出さない（まちがった行を出すより、出さないほうがよい）
  for (const { r, l } of ls) {
    const full = l.length < 16 && r !== l && when(r) > 0 && !when(l) ? r : l; // 「ヨビニオン（このクリーチャーが召喚によって出た時、…）」のような言葉は、説明ごと出す
    const n = nz(full), v = when(full) - (full === l ? 0 : 1) + (SIG.some(([re, f]) => re.test(l) && ks.some(f)) ? 14 : 0) + keys.reduce((a, k) => a + (n.includes(k) ? k.length < 7 ? 1 : Math.min(12, k.length) / 2 : k.length > 8 && n.includes(k.slice(0, 8)) ? 2 : 0), 0);
    if (v > top) [hit, top] = [full, v];
  }
  return hit ? (hit.length > 90 ? hit.slice(0, 90) + "…" : hit) : null;
}
