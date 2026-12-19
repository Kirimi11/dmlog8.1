// アプリの外側：引き継ぎコードのクラウド保存を始め、別の端末の変更が届いたら上に「画面に反映」の帯を出す。
// epoch が変わるとアプリを作り直す（コードを入れた時・「画面に反映」）
import React, { useEffect } from "react";
import { startSync, reflect } from "./sync.js";
import { useCloud } from "./state.js";

export default function SyncGate({ children }) {
  const s = useCloud();
  useEffect(() => {
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 800));
    idle(() => startSync().catch(() => {}), { timeout: 3000 });
  }, []);
  return (
    <>
      {s.remoteNew > 0 && (
        <div style={{ position: "fixed", top: "calc(env(safe-area-inset-top, 0px) + 8px)", left: 12, right: 12, zIndex: 9999, display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 10, background: "#2b2620", color: "#fff", fontFamily: "'Zen Kaku Gothic New', sans-serif", fontSize: 13, boxShadow: "0 4px 14px rgba(0,0,0,0.25)" }}>
          <span style={{ flex: 1 }}>別の端末の変更が届きました</span>
          <button onClick={reflect} style={{ padding: "6px 12px", border: "none", borderRadius: 16, background: "#b5432e", color: "#fff", fontWeight: 700, fontSize: 12.5, fontFamily: "inherit" }}>
            画面に反映
          </button>
        </div>
      )}
      {children(s.epoch)}
    </>
  );
}
