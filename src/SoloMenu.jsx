// 一人回し・対戦の「メニュー」（12-25）：設定と、対戦中にあまり使わないボタンをまとめる。見た目だけの部品
import React from "react";

// 見出しと、その下の中身。gap：上を大きく空ける（やり直しなど、間違えて押したくない物）
export const MenuSec = ({ P, title, children, gap = false }) => (
  <section data-menusec={title} style={{ marginTop: gap ? 34 : 16, ...(gap ? { paddingTop: 12, borderTop: `1px solid ${P.line}` } : {}) }}>
    <div style={{ fontSize: 11.5, fontWeight: 700, color: P.sub, letterSpacing: ".08em", marginBottom: 5 }}>{title}</div>
    {children}
  </section>
);
// 道具のボタン：同じ大きさのます目
export const MenuGrid = ({ children, min = 104 }) => <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))`, gap: 7 }}>{children}</div>;
export const tileStyle = (P, on) => ({ position: "relative", minHeight: 46, padding: "5px 6px", boxSizing: "border-box", borderRadius: 10, border: `1px solid ${on ? P.accent : P.line}`, background: on ? P.tray : P.card, color: P.text, fontSize: 12.5, fontWeight: 700, lineHeight: 1.25, fontFamily: "inherit", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, cursor: "pointer" });
export const MenuTile = ({ P, icon = null, label, sub, on, onClick, id }) => (
  <button data-menu={id} onClick={onClick} style={{ ...tileStyle(P, on), ...(String(label).length <= 8 ? { whiteSpace: "nowrap", padding: "5px 2px", gap: icon ? 4 : 0 } : {}) }}>
    {icon}
    <span>{label}{sub != null && sub !== "" && <span style={{ marginLeft: 4, color: P.sub, fontWeight: 400 }}>{sub}</span>}</span>
  </button>
);
const box = (P) => ({ borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, overflow: "hidden" });
export const MenuList = ({ P, children }) => <div style={box(P)}>{children}</div>;
// 1項目1行：短い名前・「？」・スイッチ。長い説明は「？」を押した時だけ
export const SetRow = ({ P, id, label, help, open, onHelp, on, onToggle, right, first }) => (
  <div style={{ borderTop: first ? "none" : `1px solid ${P.line}` }}>
    <div style={{ display: "flex", alignItems: "center", minHeight: 46, padding: "0 10px 0 12px", gap: 4 }}>
      <span onClick={onToggle} style={{ fontSize: 13.5, cursor: onToggle ? "pointer" : "default" }}>{label}</span>
      {help && <button data-sethelp={id} aria-label={`${label}の説明`} aria-expanded={!!open} onClick={onHelp} style={{ width: 40, height: 44, flexShrink: 0, border: "none", background: "none", color: open ? P.accent : P.sub, fontSize: 12, fontWeight: 800, fontFamily: "inherit", cursor: "pointer" }}><span style={{ display: "inline-block", width: 19, height: 19, borderRadius: 10, border: "1.5px solid currentColor", boxSizing: "border-box", lineHeight: "16px" }}>?</span></button>}
      <span style={{ flex: 1 }} />
      {right}
      {onToggle && (
        <button role="switch" aria-checked={!!on} aria-label={label} data-setsw={id} onClick={onToggle} style={{ width: 48, height: 28, flexShrink: 0, padding: 0, border: "none", borderRadius: 14, background: on ? P.accent : P.line, position: "relative", cursor: "pointer", transition: "background .15s" }}>
          <span style={{ position: "absolute", top: 3, left: on ? 23 : 3, width: 22, height: 22, borderRadius: 11, background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.35)", transition: "left .15s" }} />
        </button>
      )}
    </div>
    {open && <div style={{ padding: "0 12px 10px", fontSize: 12, lineHeight: 1.6, color: P.sub }}>{help}</div>}
  </div>
);
