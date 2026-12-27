// 案1：記録の検索。相手の名前だけでなく、デッキ名・大会名・メモ・相手が使ったカードでも探す
import { nickNames } from "../cardNick.js"; // カードの呼び名（略称）でも、正式名で残した記録が見つかる

const norm = (t) =>
  String(t || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60)); // ひらがなをカタカナに

// 呼び名 → 正式名（検索のことばごとに1回だけ引く。記録の数だけ引き直さない）
let last = { q: null, by: [] };
export function matchHit(m, query, book) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  if (last.q !== query || last.book !== book) last = { q: query, book, by: words.map((w) => nickNames(w).map(norm)) };
  const text = norm([m.opponent, m.opponentDeck, m.myDeck, m.tournament, m.note, ...(Array.isArray(m.keyCards) ? m.keyCards : [])].join("\n"));
  return words.every((w, i) => text.includes(w) || last.by[i].some((n) => text.includes(n))); // 空白で区切ると、全部に合う物だけ
}
