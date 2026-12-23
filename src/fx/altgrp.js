// 担当 idle-B：代わりのコストを「種類ごとに1つずつ」選ぶ（ニクジール・ブッシャー・強瀾怒闘 キューブリック・DS電融 ザ＝デッドNEXT・龍覇 ザ＝デッドマン）
// groups：[{ z, f, label }]。選んだカードを、ちがう種類に1枚ずつ割り当てられるかを二部マッチング（増加道）で調べる。
// 多色のカードは、どちらの文明の1枚としても数えられるが、1枚で2つの種類にはならない。
// fits(x, gi) は「カード x が種類 gi に入れるか」。

// 割り当てられる最大の数
export function altGrpMatch(cards, groups, fits) {
  const own = new Array(groups.length).fill(-1); // 種類ごとに入っているカードの番号
  const tryCard = (ci, seen) => {
    for (let gi = 0; gi < groups.length; gi++) {
      if (seen[gi] || !fits(cards[ci], gi)) continue;
      seen[gi] = true;
      if (own[gi] < 0 || tryCard(own[gi], seen)) {
        own[gi] = ci;
        return true;
      }
    }
    return false;
  };
  let n = 0;
  for (let ci = 0; ci < cards.length; ci++) if (tryCard(ci, new Array(groups.length).fill(false))) n++;
  return n;
}
// 選んだカードがすべて、ちがう種類に割り当てられるか（足りていなくてもよい）
export const altGrpOk = (chosen, groups, fits) => altGrpMatch(chosen, groups, fits) === chosen.length;
// 選んだカードで、すべての種類がうまるか
export const altGrpFull = (chosen, groups, fits) => chosen.length === groups.length && altGrpMatch(chosen, groups, fits) === groups.length;
// 候補ぜんぶから、すべての種類をうめられるか（払えるか）
export const altGrpFeasible = (pool, groups, fits) => altGrpMatch(pool, groups, fits) >= groups.length;

// 盤面の「自分がカードを使う時、そのコストを支払うかわりに自分のマナゾーンにある水のカード、火のカード、自然のカードをそれぞれ2枚ずつタップしてもよい」
// 「コストを支払ってクリーチャーを召喚する時または呪文を唱える時、そのコストを支払うかわりに自分のマナゾーンにある光のカード、水のカード、…をそれぞれ1枚ずつタップしてもよい」
// → { civs: [...], n, kinds: "any"|"cs", text }
export function manaTapPay(card) {
  if (!card || !card.e) return null;
  const raw = String(card.e).normalize("NFKC").replace(/[ \t]+/g, "");
  const m = raw.match(/(?:^|\n)(自分がカードを使う時|コストを支払ってクリーチャーを召喚する時または呪文を唱える時)、そのコストを支払うかわりに自分のマナゾーンにある((?:[光水闇火自然]+のカード、?)+)をそれぞれ(\d+)枚ずつタップしてもよい。?/);
  if (!m) return null;
  const civs = [...m[2].matchAll(/([光水闇火]|自然)のカード/g)].map((q) => q[1]);
  if (!civs.length) return null;
  return { civs, n: +m[3], kinds: /^自分がカードを使う時/.test(m[1]) ? "any" : "cs", text: m[0].replace(/^\n/, "") };
}
// manaTapPay の結果から、代わりのコスト（startAlt に渡す形）を作る
export function manaTapAlt(p, spell, by) {
  const groups = [];
  p.civs.forEach((v) => {
    for (let i = 0; i < p.n; i++) groups.push({ z: "mana", f: { civ: [v] }, label: `${v}のカード` });
  });
  return { act: "tap", from: "mana", untapped: true, groups, n: groups.length, what: p.civs.map((v) => `${v}のカード${p.n}枚`).join("・"), spell: !!spell, text: p.text, by, zone: "hand", when: "" };
}
