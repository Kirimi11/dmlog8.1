// 相手のターンのまとめの窓（12-26）。自分の番の始めに数行出て、しばらくすると（か、ほかの所を押すと）小さい札になる。押すと全部見える
import React, { useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
const SHOW = 8000, WAIT = 1300; // 「あなたのターン」の帯が消えてから出す
export default function OppTurnSum({ sum, k, P, yoko, busy, onOpen }) {
  const [big, setBig] = useState(0); // 0：まだ・1：窓・2：小さい札
  const box = useRef(null);
  useEffect(() => {
    setBig(0);
    const t = [setTimeout(() => setBig((b) => b || 1), WAIT), setTimeout(() => setBig(2), WAIT + SHOW)];
    const f = (e) => { if (!(box.current && box.current.contains(e.target))) setBig(2); };
    document.addEventListener("pointerdown", f, true);
    return () => { t.forEach(clearTimeout); document.removeEventListener("pointerdown", f, true); };
  }, [k]);
  if (!sum.lines.length || !big) return null;
  const open = () => { setBig(2); onOpen(); };
  const base = { fontFamily: "inherit", cursor: "pointer", pointerEvents: "auto", background: P.card, color: P.text, border: `1px solid ${P.accent}` };
  if (big === 2 || busy) return (
    <button data-oppsum="min" onClick={open} aria-label="相手のターンのまとめを見る" style={{ ...base, position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", zIndex: 5, display: "flex", alignItems: "center", gap: 1, height: 22, padding: "0 4px 0 8px", borderRadius: 11, fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>
      <span aria-hidden="true" style={{ position: "absolute", inset: "-9px -6px" }} />
      相手がした事<ChevronRight size={12} />
    </button>
  );
  const max = yoko ? 3 : 4, more = sum.lines.length - max; // 横は、上のボタンにかからない高さまで
  return (
    <button ref={box} data-oppsum="big" onClick={open} style={{ ...base, position: "absolute", bottom: "calc(100% + 4px)", zIndex: 7, display: "block", textAlign: "left", padding: "8px 12px 9px", borderRadius: 12, boxShadow: "0 6px 18px rgba(0,0,0,.28)", ...(yoko ? { left: "50%", transform: "translateX(-50%)", width: "min(560px, 92%)" } : { left: 0, right: 0 }) }}>
      <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 11, fontWeight: 800, color: P.accent, marginBottom: 3 }}>相手のターンのまとめ<span style={{ display: "flex", alignItems: "center", color: P.sub, fontWeight: 600 }}>{more > 0 ? `ほか${more}つ・` : ""}全部見る<ChevronRight size={12} /></span></span>
      {sum.lines.slice(0, max).map((x, i) => (
        <span key={i} style={{ display: "-webkit-box", WebkitLineClamp: i || yoko ? 1 : 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 13, lineHeight: 1.5, fontWeight: x.w >= 90 ? 700 : 400 }}>{x.t}</span>
      ))}
          </button>
  );
}
export function OppTurnAll({ sum, P }) {
  return (
    <div data-oppsum="all">
      <b style={{ fontSize: 15 }}>相手のターンのまとめ</b>
      <ul style={{ margin: "8px 0 12px", padding: "8px 10px 8px 26px", borderRadius: 10, background: P.tray, fontSize: 14, lineHeight: 1.65 }}>{sum.lines.map((x, i) => <li key={i} style={{ fontWeight: x.w >= 90 ? 700 : 400 }}>{x.t}</li>)}</ul>
      <div style={{ fontSize: 12, fontWeight: 700, color: P.sub, marginBottom: 4 }}>した事を順番に</div>
      <ol style={{ margin: 0, paddingLeft: 26, fontSize: 13, lineHeight: 1.6 }}>{sum.all.map((t, i) => <li key={i} style={{ paddingBottom: 3 }}>{t}</li>)}</ol>
      <div style={{ fontSize: 11.5, color: P.sub, marginTop: 10 }}>この表示は、メニューの設定「相手のターンのまとめ」で消せます。</div>
    </div>
  );
}
