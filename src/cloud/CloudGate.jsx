// クラウド保存が設定されているときの入口：ログインしていなければ「Googleでログイン」の画面、
// ログインしたらクラウドとそろえてからアプリを出す。別の端末の変更が届いたら上に「画面に反映」の帯
import React, { useEffect, useState } from "react";
import { startCloud, signIn, reflect } from "./sync.js";
import { useCloud } from "./state.js";

const C = { bg: "#f4efe3", ink: "#2b2620", sub: "#8a7a5c", line: "#d9cfb8", red: "#b5432e", card: "#fffdf8" };
const page = {
  minHeight: "100vh",
  backgroundColor: C.bg,
  backgroundImage: "radial-gradient(circle at 1px 1px, rgba(120,100,70,0.07) 1px, transparent 0)",
  backgroundSize: "16px 16px",
  fontFamily: "'Zen Kaku Gothic New', sans-serif",
  color: C.ink,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  padding: "24px 20px",
  boxSizing: "border-box",
};

const ERR = {
  "auth/unauthorized-domain": "このサイトのアドレスが Firebase に登録されていません（設定の「承認済みドメイン」）。",
  "auth/network-request-failed": "通信できませんでした。電波のよい所でもう一度お試しください。",
  "auth/popup-blocked": "ログインの画面が開けませんでした。もう一度お試しください。",
  "auth/operation-not-allowed": "Firebase で Google ログインが有効になっていません。",
};
const errText = (e) => (e ? ERR[e] || `ログインできませんでした（${e}）。もう一度お試しください。` : "");

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function LoginScreen({ error }) {
  const [busy, setBusy] = useState(false);
  return (
    <div style={page}>
      <div style={{ width: "100%", maxWidth: 360, textAlign: "center" }}>
        <img src="/apple-touch-icon.png" alt="" width="72" height="72" style={{ borderRadius: 16, boxShadow: "0 2px 10px rgba(0,0,0,0.12)" }} />
        <h1 style={{ fontFamily: "'Shippori Mincho', serif", fontSize: 32, fontWeight: 700, letterSpacing: "0.04em", margin: "16px 0 4px" }}>DmLog</h1>
        <div style={{ fontSize: 13, color: C.sub, marginBottom: 28 }}>デュエマの対戦記録</div>
        <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: "20px 16px", textAlign: "left" }}>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>ログインして使う</div>
          <div style={{ fontSize: 12.5, color: C.sub, lineHeight: 1.7, marginBottom: 16 }}>
            記録はクラウドに保存されます。ほかのスマホやパソコンでも、同じアカウントでログインすれば同じデータが使えます。
          </div>
          <button
            onClick={async () => {
              setBusy(true);
              try {
                await signIn();
              } finally {
                setBusy(false);
              }
            }}
            disabled={busy}
            style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, padding: "13px 0", borderRadius: 10, border: `1px solid ${C.line}`, background: "#fff", color: C.ink, fontSize: 15, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", opacity: busy ? 0.6 : 1 }}
          >
            <GoogleMark />
            {busy ? "ログイン中…" : "Googleでログイン"}
          </button>
          {error && <div style={{ marginTop: 12, fontSize: 12.5, color: C.red, lineHeight: 1.6 }}>{errText(error)}</div>}
        </div>
        <div style={{ fontSize: 11.5, color: C.sub, marginTop: 16, lineHeight: 1.7 }}>
          この端末にあるデータは、はじめてログインした時にクラウドのデータとまとめます（消えません）。
        </div>
      </div>
    </div>
  );
}

function Loading({ text }) {
  return (
    <div style={page}>
      <div style={{ fontFamily: "'Shippori Mincho', serif", fontSize: 26, fontWeight: 700, marginBottom: 10 }}>DmLog</div>
      <div style={{ fontSize: 13, color: C.sub }}>{text}</div>
    </div>
  );
}

export default function CloudGate({ children }) {
  const s = useCloud();
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    startCloud();
  }, []);
  if (!s.ready) return <Loading text="読み込み中…" />;
  if (!s.user) return <LoginScreen error={s.error} />;
  if (s.phase !== "ready") return <Loading text="クラウドのデータとそろえています…" />;
  return (
    <>
      {s.remoteNew > 0 && (
        <div style={{ position: "fixed", top: "calc(env(safe-area-inset-top, 0px) + 8px)", left: 12, right: 12, zIndex: 9999, display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 10, background: C.ink, color: "#fff", fontFamily: "'Zen Kaku Gothic New', sans-serif", fontSize: 13, boxShadow: "0 4px 14px rgba(0,0,0,0.25)" }}>
          <span style={{ flex: 1 }}>別の端末の変更が届きました</span>
          <button
            onClick={() => {
              reflect();
              setEpoch((e) => e + 1);
            }}
            style={{ padding: "6px 12px", border: "none", borderRadius: 16, background: C.red, color: "#fff", fontWeight: 700, fontSize: 12.5, fontFamily: "inherit" }}
          >
            画面に反映
          </button>
        </div>
      )}
      {children(epoch)}
    </>
  );
}
