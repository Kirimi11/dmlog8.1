// たたむ箱と、行の並び（2026-12-24 画面の整理）：長い画面を短くするため、見出しと答えだけを見せ、押すとすぐ下に中身を開く
import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

const KEY = "dmlog_folds";
// 開いている箱を端末に覚える。はじめは大会別の勝率だけ開く
export function loadFolds() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (v && typeof v === "object") return v;
  } catch {
    /* 読めない時は、はじめの形 */
  }
  return { trend: true };
}
export function useFolds() {
  const [folds, setFolds] = useState(loadFolds);
  const toggle = (k) =>
    setFolds((o) => {
      const n = { ...o, [k]: !o[k] };
      try {
        localStorage.setItem(KEY, JSON.stringify(n));
      } catch {
        /* 保存できなくても、開け閉めはできる */
      }
      return n;
    });
  return [folds, toggle];
}

export function FoldSection({ styles, icon: Icon, title, note, hint, hintColor, open, onToggle, children }) {
  const Chev = open ? ChevronUp : ChevronDown;
  return (
    <section style={{ ...styles.chartCard, ...(open ? { paddingBottom: 14 } : { paddingTop: 0, paddingBottom: 0 }) }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!!open}
        style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", minHeight: 50, padding: open ? "0 0 6px" : "8px 0", border: "none", background: "transparent", color: styles.chartTitle.color, fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}
      >
        {Icon && <Icon size={16} strokeWidth={2.2} style={{ flexShrink: 0 }} />}
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ ...styles.chartTitle, display: "block" }}>
            {title}
            {open && note && <span style={{ fontSize: 10, fontWeight: 400, letterSpacing: 0, marginLeft: 6 }}>{note}</span>}
          </span>
          {!open && hint && <span style={{ display: "block", marginTop: 3, fontSize: 12, color: hintColor, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{hint}</span>}
        </span>
        <Chev size={18} style={{ flexShrink: 0 }} />
      </button>
      {open && children}
    </section>
  );
}
