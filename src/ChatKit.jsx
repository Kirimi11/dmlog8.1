// CPUとのチャットの共通の形（2026-12-26 画面の整理）：「CPUとチャット」「CPUと構築する」「振り返り」で見た目と操作をそろえる。
// 会話と入力欄を主役にし、毎回は使わない物は右上の「…」のメニューへ、入力の例は入力欄の左の「例」へまとめる。
import React, { useEffect, useRef, useState } from "react";
import { MoreHorizontal, X, Send, Lightbulb } from "lucide-react";

export const pill = (P, on = false, extra = {}) => ({ minHeight: 34, padding: "6px 12px", borderRadius: 17, border: `1px solid ${on ? P.accent : P.line}`, background: on ? P.accent : "transparent", color: on ? "#fff" : P.text, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", ...extra });
// 会話の中の返事のボタン
export const reply = (P, extra = {}) => ({ maxWidth: "100%", minHeight: 36, whiteSpace: "normal", textAlign: "left", padding: "7px 12px", borderRadius: 18, border: `1.5px solid ${P.accent}`, background: P.bg, color: P.accent, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", ...extra });
const round = (P) => ({ flexShrink: 0, width: 40, height: 40, borderRadius: 20, border: "none", background: "transparent", color: P.text, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: 0, cursor: "pointer" });

// 下から出る画面。tabs：[[id, 名前, 数]]、menu：[{ label, desc, on（あればスイッチ）, onClick, danger, disabled }]
export function ChatSheet({ P, title, sub, onClose, tabs, tab, onTab, menu = [], height = 92, zIndex = 120, foot, children, scrollKey, bodyStyle = {} }) {
  const [open, setOpen] = useState(false);
  const body = useRef(null);
  // 会話が増えたら、いちばん下（新しいほう）を見せる
  useEffect(() => {
    if (scrollKey == null || !body.current) return;
    const e = body.current;
    const go = () => (e.scrollTop = e.scrollHeight);
    go();
    const t = setTimeout(go, 60); // 絵などで高さが変わったあと
    return () => clearTimeout(t);
  }, [scrollKey]);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex, background: "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div role="dialog" aria-label={typeof title === "string" ? title : undefined} onClick={(e) => e.stopPropagation()} style={{ position: "relative", width: "100%", maxWidth: 520, height: `calc(var(--vh, 1vh) * ${height})`, background: P.bg, color: P.text, borderRadius: "16px 16px 0 0", display: "flex", flexDirection: "column", paddingBottom: "var(--sa-bottom, env(safe-area-inset-bottom, 0px))", overflow: "hidden" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 2, padding: "6px 6px 4px 16px" }}>
          <div style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
            <b style={{ fontSize: 15.5, overflowWrap: "anywhere" }}>{title}</b>
            {sub ? <div style={{ fontSize: 11, color: P.sub }}>{sub}</div> : null}
          </div>
          {menu.length > 0 && (
            <button onClick={() => setOpen(!open)} aria-label="メニュー" aria-expanded={open} style={round(P)}>
              <MoreHorizontal size={21} />
            </button>
          )}
          <button onClick={onClose} aria-label="閉じる" style={round(P)}>
            <X size={21} />
          </button>
        </div>
        {open && (
          <>
            <div onClick={() => setOpen(false)} style={{ position: "absolute", inset: 0, zIndex: 5 }} />
            <div role="menu" style={{ position: "absolute", right: 10, top: 48, zIndex: 6, width: 290, maxWidth: "calc(100% - 20px)", maxHeight: "70%", overflowY: "auto", background: P.card, border: `1px solid ${P.line}`, borderRadius: 14, boxShadow: "0 8px 28px rgba(0,0,0,.35)", padding: "4px 0" }}>
              {menu.filter(Boolean).map((m, i) => (
                <button
                  key={m.label + i}
                  role={m.on == null ? "menuitem" : "switch"}
                  aria-checked={m.on == null ? undefined : m.on}
                  disabled={m.disabled}
                  onClick={() => {
                    if (m.on == null) setOpen(false);
                    m.onClick && m.onClick();
                  }}
                  style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", minHeight: 46, padding: "8px 14px", border: "none", borderTop: i ? `1px solid ${P.line}` : "none", background: "transparent", color: m.danger ? "#d0533b" : P.text, textAlign: "left", fontFamily: "inherit", opacity: m.disabled ? 0.45 : 1, cursor: "pointer" }}
                >
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 14, fontWeight: 600 }}>{m.label}</span>
                    {m.desc && <span style={{ display: "block", fontSize: 11, color: P.sub, lineHeight: 1.4 }}>{m.desc}</span>}
                  </span>
                  {m.on != null && <Toggle P={P} on={m.on} />}
                </button>
              ))}
            </div>
          </>
        )}
        {tabs && (
          <div role="tablist" style={{ display: "flex", padding: "0 10px", borderBottom: `1px solid ${P.line}` }}>
            {tabs.map(([k, l, n]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => onTab(k)} style={{ flex: "1 1 auto", minHeight: 38, padding: "0 4px", border: "none", borderBottom: `2.5px solid ${tab === k ? P.accent : "transparent"}`, background: "transparent", color: tab === k ? P.text : P.sub, fontSize: 13, fontWeight: 700, fontFamily: "inherit", whiteSpace: "nowrap", cursor: "pointer" }}>
                {l}
                {n > 0 && <Count P={P} n={n} />}
              </button>
            ))}
          </div>
        )}
        <div ref={body} style={{ flex: 1, minHeight: 0, overflowY: "auto", WebkitOverflowScrolling: "touch", padding: "12px 12px 10px", display: "flex", flexDirection: "column", gap: 8, ...bodyStyle }}>
          {children}
        </div>
        {foot && <div style={{ flexShrink: 0, padding: "8px 10px 10px", borderTop: `1px solid ${P.line}`, background: P.card }}>{foot}</div>}
      </div>
    </div>
  );
}
export const Count = ({ P, n, style = {} }) => <span style={{ marginLeft: 5, minWidth: 17, height: 17, borderRadius: 9, background: P.accent, color: "#fff", fontSize: 10.5, fontWeight: 700, lineHeight: "17px", padding: "0 5px", display: "inline-block", textAlign: "center", boxSizing: "border-box", ...style }}>{n}</span>;
export const Toggle = ({ P, on }) => (
  <span aria-hidden="true" style={{ display: "inline-block", flexShrink: 0, position: "relative", width: 44, height: 26, borderRadius: 13, background: on ? P.accent : P.line, transition: "background .15s" }}>
    <span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 20, height: 20, borderRadius: 10, background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.3)", transition: "left .15s" }} />
  </span>
);

// 吹き出し。children（ボタンや札）は吹き出しの下に置く
export function Bubble({ P, me, sub, children, below, bare /* 吹き出しのかわりに出す物（返事待ちなど） */, wide /* 下に置く札を横いっぱいに */ }) {
  return (
    <div style={{ alignSelf: me ? "flex-end" : "flex-start", maxWidth: wide ? "100%" : "88%", width: wide ? "100%" : undefined, minWidth: 0 }}>
      {bare || <div style={{ padding: "8px 12px", borderRadius: 16, borderBottomRightRadius: me ? 5 : 16, borderBottomLeftRadius: me ? 16 : 5, background: me ? P.accent : P.card, color: me ? "#fff" : P.text, border: me ? "none" : `1px solid ${P.line}`, fontSize: 14, lineHeight: 1.55, whiteSpace: "pre-wrap", overflowWrap: "anywhere", width: "fit-content", maxWidth: wide ? "88%" : undefined, boxSizing: "border-box", marginLeft: me ? "auto" : 0 }}>
        {children}
        {sub ? <div style={{ fontSize: 11, color: me ? "rgba(255,255,255,.8)" : P.sub, marginTop: 3 }}>{sub}</div> : null}
      </div>}
      {below}
    </div>
  );
}
export const Chips = ({ children, style = {} }) => <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6, ...style }}>{children}</div>;

// 入力欄の上の1行：いま何に答えているか（右のボタンで切りかえ）
export function InputNote({ P, children, action, onAction }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "0 4px 6px", fontSize: 12, color: P.sub, lineHeight: 1.35 }}>
      <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{children}</span>
      {action && (
        <button type="button" onClick={onAction} style={{ flexShrink: 0, minHeight: 28, padding: "2px 10px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.accent, fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>
          {action}
        </button>
      )}
    </div>
  );
}
// 入力欄。examples：[{ title, items:[{ t（見せる言葉）, on }] }]（「例」を押すと上に開く）
export function ChatInput({ P, value, onChange, onSend, placeholder, label, examples = [], disabled, inputRef }) {
  const [ex, setEx] = useState(false);
  const has = examples.some((g) => g.items.length);
  const ok = !!String(value || "").trim() && !disabled;
  return (
    <div>
      {ex && has && (
        <div style={{ maxHeight: "calc(var(--vh, 1vh) * 34)", overflowY: "auto", margin: "0 0 8px" }}>
          {examples
            .filter((g) => g.items.length)
            .map((g) => (
              <div key={g.title} style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: P.sub, margin: "0 4px 4px" }}>{g.title}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {g.items.map((x) => (
                    <button key={x.t} type="button" onClick={() => (setEx(false), x.on())} style={pill(P, false, { fontWeight: 500, textAlign: "left" })}>
                      {x.t}
                    </button>
                  ))}
                </div>
              </div>
            ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) {
            setEx(false);
            onSend(value);
          }
        }}
        style={{ display: "flex", gap: 6, alignItems: "center" }}
      >
        {has && (
          <button type="button" onClick={() => setEx(!ex)} aria-label="入力の例" aria-expanded={ex} style={{ ...round(P), color: ex ? P.accent : P.sub, flexDirection: "column", fontSize: 9.5, fontWeight: 700, fontFamily: "inherit" }}>
            <Lightbulb size={19} />例
          </button>
        )}
        <input ref={inputRef} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} style={{ flex: 1, minWidth: 0, height: 42, boxSizing: "border-box", padding: "0 14px", borderRadius: 21, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 16, fontFamily: "inherit" }} />
        <button type="submit" disabled={!ok} aria-label="送る" style={{ ...round(P), background: ok ? P.accent : P.line, color: "#fff" }}>
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}
// まだ何もない時の一言
export const Empty = ({ P, children }) => <div style={{ color: P.sub, fontSize: 13, textAlign: "center", margin: "auto 12px", lineHeight: 1.7 }}>{children}</div>;
