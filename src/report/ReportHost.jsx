// 不具合の報告の入口：どの画面からでも openReport() で報告の画面を出す。
// 報告の入口は、デッキ機能を開いた端末（実験機能などを開いた端末も）だけに出す。送る時はサーバーでも券を確かめる。
// 画面がエラーで消えた時（React の例外）は、白い画面のかわりに「開き直す・報告する」を出す。
import React, { useEffect, useState } from "react";
import { OPEN_EV, noteError, keepSource } from "./source.js";
import { deckOn } from "../cpuLock.js";
import ReportSheet from "./ReportSheet.jsx";

class Catch extends React.Component {
  constructor(p) {
    super(p);
    this.state = { bad: false };
  }
  static getDerivedStateFromError() {
    keepSource(); // 画面が片づけられる前に、いまの盤面を残す
    return { bad: true };
  }
  componentDidCatch(e, info) {
    noteError(e && e.message, `${(e && e.stack) || ""}\n${(info && info.componentStack) || ""}`);
  }
  render() {
    if (!this.state.bad) return this.props.children;
    const b = { display: "block", width: "100%", maxWidth: 320, margin: "10px auto 0", minHeight: 46, borderRadius: 10, border: "1px solid #c9a64a", fontSize: 15, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
    return (
      <div role="alert" style={{ minHeight: "100dvh", boxSizing: "border-box", padding: "28vh 20px 20px", background: "#0d1b33", color: "#f4efe0", textAlign: "center", fontFamily: "sans-serif" }}>
        <div style={{ fontSize: 18, fontWeight: 800 }}>エラーで画面を表示できなくなりました</div>
        <div style={{ fontSize: 13, lineHeight: 1.7, marginTop: 8, opacity: 0.85 }}>記録したデータは端末に残っています。</div>
        <button onClick={() => location.reload()} style={{ ...b, background: "#c9a64a", color: "#1a1a1a", marginTop: 20 }}>開き直す</button>
        {deckOn() && <button onClick={() => this.props.onReport({ kind: "error" })} style={{ ...b, background: "transparent", color: "#f4efe0" }}>不具合を報告する</button>}
      </div>
    );
  }
}

export default function ReportHost({ children }) {
  const [open, setOpenRaw] = useState(null);
  const setOpen = (p) => setOpenRaw(p && { ...p, key: Date.now() }); // 開くたびに新しい画面から
  useEffect(() => {
    const f = (e) => deckOn() && setOpen(e.detail || {});
    window.addEventListener(OPEN_EV, f);
    return () => window.removeEventListener(OPEN_EV, f);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Catch onReport={setOpen}>{children}</Catch>
      {open && <ReportSheet key={open.key} preset={open} onClose={() => setOpen(null)} />}
    </>
  );
}
