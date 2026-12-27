import { useEffect, useRef } from "react";
// 案17：今週の記録がない時は、最後に記録した週を最初に出す（読み込んだ時と、集計画面を変えた時に1回だけ）
const weekStart = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};
export function useLastWeek(matches, board, setters) {
  const done = useRef(null);
  useEffect(() => {
    if (!matches) return void (done.current = null); // 読み込み中（集計画面を切り替えた時も通る）
    if (!matches.length || done.current === board) return;
    done.current = board;
    let last = "";
    for (const m of matches) if (m.date > last) last = m.date;
    const off = Math.round((weekStart(last) - weekStart(new Date())) / (7 * 86400000));
    setters.forEach((f) => f(off < 0 ? off : 0));
  }, [matches, board]);
}
