// カードの行き先の枠（12-28）。選ぶ画面（DuelBoard の ChooseTray）の横（縦画面では上）に並べる。決まりは splitPlan.js
import React from "react";
import { CardImage } from "./cards.jsx";
// 題名の中で、行き先を大きく見せる札
export const DestWord = ({ d, children }) => <span data-destword={d.key} style={{ display: "inline-block", padding: "1px 9px", margin: "0 3px 0 0", borderRadius: 7, background: d.c, color: "#fff", fontSize: 17, lineHeight: "25px" }}>{children || d.t}</span>;
// F：[{ k, d：行き先, head：枚数など, cards:[{ k, c, n, img, up }], on：いまここ, done：決まった, act：押した時, say：空の時の字 }]
export function SplitFrames({ F, tall, hint }) {
  const many = F.length > 3, w = tall ? (many ? 38 : 46) : F.length > 4 ? 24 : F.length > 3 ? 34 : 42, h = Math.round(w * 1.4);
  return (
    <div data-split={F.length} style={{ display: "flex", flexDirection: "column", gap: 6, ...(tall ? {} : { minHeight: "100%", justifyContent: "center" }) }}>
      <div style={{ display: "flex", flexDirection: tall ? "row" : "column", gap: 6 }}>
        {F.map((f) => (
          <div key={f.k} data-slot={f.k} data-slotto={f.d.key} aria-current={f.on ? "step" : undefined} onClick={f.act} role={f.act ? "button" : undefined}
            style={{ flex: tall ? "1 1 0" : undefined, minWidth: 0, display: "flex", flexDirection: tall ? "column" : "row", alignItems: "center", gap: tall ? 5 : 8, padding: 5, borderRadius: 10, boxSizing: "border-box", cursor: f.act ? "pointer" : "default", background: f.on ? "rgba(255,211,77,.14)" : "rgba(24,31,56,.92)", border: f.on ? "2px solid #ffd34d" : `2px solid ${f.d.c}`, opacity: f.off ? 0.6 : 1 }}>
            <div style={{ ...(tall ? { width: "100%" } : { width: 112, flexShrink: 0 }), textAlign: "center" }}>
              <b style={{ display: "block", padding: "2px 4px", borderRadius: 6, background: f.d.c, color: "#fff", fontSize: (tall && many) || f.d.t.length > 6 ? (tall && many && f.d.t.length > 6 ? 9 : 11) : 13.5, lineHeight: "18px", ...(tall && many ? { padding: "2px 0", letterSpacing: "-.04em" } : {}) }}>{f.d.t}</b>
              <span style={{ display: "block", marginTop: 2, color: f.on ? "#ffd34d" : "#c9d4f2", fontSize: 11, lineHeight: "14px", fontWeight: f.on ? 800 : 400 }}>{f.head}</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, justifyContent: "center", alignItems: "center", minHeight: h, ...(tall ? { width: "100%" } : { flex: 1 }) }}>
              {f.cards.slice(0, 8).map((x) => (
                <span key={x.k} data-slotcard={x.k} onClick={f.tap ? (e) => { e.stopPropagation(); f.tap(x.k); } : undefined} style={{ position: "relative", display: "block", width: f.cards.length > 2 ? Math.round(w * 0.72) : w, borderRadius: 4, cursor: f.tap ? "pointer" : "default", ...(x.up ? { boxShadow: "0 0 0 3px #ff6a3d, 0 0 14px #ff6a3d", transform: "translateY(-3px)" } : {}) }}>
                  <CardImage card={x.c} name={x.n} img={x.img} width={f.cards.length > 2 ? Math.round(w * 0.72) : w} />
                </span>
              ))}
              {f.cards.length > 8 && <span style={{ color: "#c9d4f2", fontSize: 11 }}>ほか{f.cards.length - 8}枚</span>}
              {!f.cards.length && <span style={{ width: tall ? "100%" : 96, minHeight: h, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", borderRadius: 5, border: `1.5px dashed ${f.on ? "#ffd34d" : "#6d7ba6"}`, color: f.on ? "#ffd34d" : "#9fb0dc", fontSize: 10.5, lineHeight: 1.3, boxSizing: "border-box", padding: 2 }}>{f.say}</span>}
            </div>
          </div>
        ))}
      </div>
      {hint && <div data-splithint="1" style={{ textAlign: "center", color: "#dfe6fb", fontSize: 11.5, lineHeight: 1.4 }}>{hint}</div>}
    </div>
  );
}
