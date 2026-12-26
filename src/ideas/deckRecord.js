// 案21：デッキの一覧に出す対戦成績。記録に付けたリストが同じ物と、リストを付けていない記録で自分のデッキ名が同じ物を数える
export function deckRecord(list, matches) {
  const name = (list.name || "").trim();
  let w = 0, l = 0, n = 0;
  for (const m of matches || []) {
    const hit = m.myDeckList ? m.myDeckList.id === list.id : !!name && (m.myDeck || "").trim() === name;
    if (!hit) continue;
    n++;
    if (m.result === "win") w++;
    else if (m.result === "lose") l++;
  }
  return { n, w, l, r: w + l ? Math.round((w / (w + l)) * 100) : null };
}
