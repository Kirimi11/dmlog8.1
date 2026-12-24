// 盤面の見やすさ（2026-12-24・案3〜5）の部品：自動で決めたことの印（ログの行）・使える回数や時間の印（バトルゾーンのカード）。中身の計算は markText.js
import React, { useState } from "react";
import { markBg } from "./markDefs.js";

// ① ログの行の下に「自動で選んだ：《X》」を出す。押すと、選べた候補の一覧を開く。list：[{ w, p, c }]
export function AutoMarks({ list, P }) {
  const [open, setOpen] = useState(-1);
  const names = (a) => (a || []).map((n) => (/^左から/.test(n) ? n : `《${n}》`)).join("");
  return list.map((a, i) => (
    <span key={i} style={{ display: "block", marginTop: 3 }}>
      <button data-automark={i} onClick={() => setOpen(open === i ? -1 : i)} style={{ display: "inline-block", textAlign: "left", padding: "3px 8px", borderRadius: 7, border: "none", background: "#2f6fd6", color: "#fff", fontSize: 11.5, fontWeight: 700, fontFamily: "inherit", lineHeight: 1.45, cursor: "pointer" }}>
        自動で選んだ：{names((a.p || []).slice(0, 3))}{(a.p || []).length > 3 ? `ほか${a.p.length - 3}枚` : ""}
      </button>
      {open === i && (
        <span style={{ display: "block", margin: "3px 0 2px", padding: "3px 8px", borderLeft: "3px solid #2f6fd6", fontSize: 11.5, color: P.sub, lineHeight: 1.5 }}>
          {a.w}
          {(a.p || []).length > 3 ? <span style={{ display: "block", color: P.text }}>{names(a.p)}</span> : null}
          {(a.c || []).length > 1 ? <span style={{ display: "block", color: P.text }}>選べた候補：{names(a.c)}</span> : null}
        </span>
      )}
    </span>
  ));
}

export const UseTag = ({ m }) =>
  m ? (
    <span data-usetag={m.k} title={m.t} style={{ position: "absolute", left: "50%", bottom: -7, transform: "translateX(-50%)", zIndex: 4, padding: "0 5px", borderRadius: 8, background: markBg(m.k === "on" ? "use" : "used"), color: "#fff", fontSize: 8.5, fontWeight: 800, lineHeight: "14px", border: "1.5px solid #fff", whiteSpace: "nowrap", pointerEvents: "none" }}>
      {m.s}
    </span>
  ) : null;
