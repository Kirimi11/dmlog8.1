// 案1：記録の検索。相手の名前だけでなく、デッキ名・大会名・メモ・相手が使ったカードでも探す
const norm = (t) =>
  String(t || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60)); // ひらがなをカタカナに

export function matchHit(m, query) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = norm([m.opponent, m.opponentDeck, m.myDeck, m.tournament, m.note, ...(Array.isArray(m.keyCards) ? m.keyCards : [])].join("\n"));
  return words.every((w) => text.includes(w)); // 空白で区切ると、全部に合う物だけ
}
