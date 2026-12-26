// 「観戦する」のボタン（合言葉を入れる所に出す）。画面（WatchRoom.jsx）は押した時に読む
import React, { useState } from "react";
export default function WatchBtn({ pass, style }) {
  const [Screen, setScreen] = useState(null), [err, setErr] = useState(""), ok = String(pass || "").trim().length >= 4;
  const open = () => import("./WatchRoom.jsx").then((m) => (setErr(""), setScreen(() => m.default)), () => setErr("観戦の画面を読み込めませんでした。アプリを開き直してください"));
  return (
    <>
      <button data-watch="open" disabled={!ok} onClick={open} style={{ width: "100%", marginTop: 10, padding: "11px 0", borderRadius: 10, border: "1px solid currentColor", background: "transparent", color: "inherit", fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: ok ? "pointer" : "default", opacity: ok ? 1 : 0.45, ...style }}>この合言葉の対戦を観戦する</button>
      {err && <div role="alert" style={{ fontSize: 12, marginTop: 4 }}>{err}</div>}
      {Screen && <Screen pass={String(pass).trim()} onClose={() => setScreen(null)} />}
    </>
  );
}
