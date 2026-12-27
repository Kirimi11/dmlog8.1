import React from "react";
// 案10：記録を消したあと、8秒のあいだ「元に戻す」を出す
export function UndoToast({ item, onUndo, onEnd }) {
  const end = React.useRef(onEnd);
  end.current = onEnd;
  React.useEffect(() => {
    if (!item) return;
    const t = setTimeout(() => end.current(), 8000);
    return () => clearTimeout(t);
  }, [item]);
  if (!item) return null;
  return (
    <div role="status" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: 150, zIndex: 43, display: "flex", alignItems: "center", gap: 12, padding: "8px 8px 8px 16px", borderRadius: 24, background: "#101a33", color: "#fff", border: "1px solid #6d86c4", fontSize: 13, fontWeight: 700, boxShadow: "0 4px 12px rgba(0,0,0,.35)", whiteSpace: "nowrap" }}>
      記録を消しました
      <button onClick={onUndo} style={{ minHeight: 36, padding: "0 16px", borderRadius: 18, border: "none", background: "#4277e0", color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>元に戻す</button>
    </div>
  );
}
