// 「考え中・・・」の点（12-27）：CSS の動きで点を変えると、待っている間ずっと画面を描き続ける（電池）。0.4秒に1回だけ字を変える
import React, { useEffect, useRef } from "react";
const D = ["・", "・・", "・・・"];
export default function Dots() {
  const r = useRef(null);
  useEffect(() => { let n = 0; const t = setInterval(() => { if (r.current && document.visibilityState !== "hidden") r.current.textContent = D[++n % 3]; }, 400); return () => clearInterval(t); }, []);
  return <span ref={r} className="dmDots" aria-hidden="true">・</span>;
}
