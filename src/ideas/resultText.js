// 案18：大会の結果を、X や LINE にそのまま貼れる短い文にする（相手の名前は入れない）
const MARK = { win: "○", lose: "●", draw: "△" };
export function resultText(row, matches, entry) {
  const l = [...matches].sort((a, b) => (a.round || 0) - (b.round || 0) || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const decks = [...new Set(l.map((m) => (m.myDeck || "").trim()).filter(Boolean))];
  const [, mo, da] = row.date.split("-").map(Number);
  const head = [`${mo}/${da} ${row.name}`, entry && entry.rank != null ? `${entry.rank}位` : "", entry && entry.participants ? `（${entry.participants}人）` : ""].join(" ").replace(/ （/, "（").trim();
  return [
    head,
    `${decks.length ? `使用 ${decks.join("・")} ` : ""}${row.win}勝${row.lose}敗${row.draw ? `${row.draw}分` : ""}`,
    ...l.map((m, i) => `${i + 1}. ${MARK[m.result] || ""} ${m.opponentDeck || "不明"}${m.turnOrder ? `（${m.turnOrder === "first" ? "先" : "後"}）` : ""}`),
  ].join("\n");
}
export async function copyText(t) {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch (e) {
    const a = document.createElement("textarea");
    a.value = t;
    document.body.appendChild(a);
    a.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (x) {}
    a.remove();
    return ok;
  }
}
