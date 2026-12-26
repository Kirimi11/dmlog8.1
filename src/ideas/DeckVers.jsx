import React from "react";
import { versionRows } from "./deckVers.js";
// 案41：デッキの一覧の「版ごとの成績」
const day = (at) => { const d = new Date(at); return `${d.getFullYear() === new Date().getFullYear() ? "" : d.getFullYear() + "/"}${d.getMonth() + 1}/${d.getDate()}`; };
export function DeckVers({ list, matches, T, style }) {
  const [open, setOpen] = React.useState(false);
  const rows = React.useMemo(() => versionRows(list, matches), [list, matches]);
  if (!rows.some((r) => r.w + r.l + r.d)) return null;
  const sub = T("#7a6f5d"), line = `1px solid ${T("#ece3cf")}`;
  return (
    <div style={style}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ minHeight: 36, padding: 0, border: "none", background: "transparent", color: T("#b5432e"), fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>
        {open ? "▾" : "▸"} 版ごとの成績{rows.length > 1 ? `（${rows.length}つ）` : ""}
      </button>
      {open && (rows.length < 2
        ? <div style={{ fontSize: 12, color: sub, lineHeight: 1.6 }}>カードを入れ替えて保存すると、ここで入れ替えの前と後の勝率を比べられます。</div>
        : rows.map((r, i) => (
          <div key={r.at + "_" + i} style={{ padding: "7px 0", borderTop: line, fontSize: 12.5, color: T("#2b2620") }}>
            <div style={{ display: "flex", gap: 8 }}>
              <b style={{ flex: 1, minWidth: 0 }}>{r.at ? `${day(r.at)}から` : "最初のリスト"}{r.now ? "（今のリスト）" : ""}</b>
              <span style={{ color: sub }}>{r.w + r.l + r.d ? `${r.w}勝${r.l}敗${r.d ? `${r.d}分` : ""}` : "まだ記録なし"}</span>
              {r.r != null && <b style={{ width: 40, textAlign: "right" }}>{r.r}%</b>}
            </div>
            {r.diff.length > 0 && <div style={{ fontSize: 11.5, color: sub, lineHeight: 1.6, marginTop: 2 }}>{r.diff.slice(0, 8).map((x) => `《${x.n.split("／")[0]}》${x.d > 0 ? "+" : "−"}${Math.abs(x.d)}`).join("　")}{r.diff.length > 8 ? `　ほか${r.diff.length - 8}種類` : ""}</div>}
          </div>
        )))}
    </div>
  );
}
