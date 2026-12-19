// 設定の「アカウント」欄：ログイン中のアカウント・保存の状態・ログアウト（クラウド保存の設定があるときだけ出る）
import React, { useState } from "react";
import { useCloud, cloudActions } from "./state.js";

const STATUS = { saved: ["保存済み", "#3f7d4e"], saving: ["保存中…", "#b07a18"], offline: ["オフライン（つながったら保存します）", "#8a7a5c"], error: ["保存できませんでした", "#b5432e"] };
const hm = (t) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export default function CloudAccount({ th = (x) => x, styles = {} }) {
  const s = useCloud();
  const [busy, setBusy] = useState(false);
  if (!s.enabled || !s.user) return null;
  const [label, color] = STATUS[s.status] || STATUS.saved;
  return (
    <div style={{ ...styles.backupCard, marginTop: 10 }} data-testid="cloud-account">
      <div style={styles.settingsItemLabel}>アカウント</div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8 }}>
        {s.user.photo ? (
          <img src={s.user.photo} alt="" width="34" height="34" referrerPolicy="no-referrer" style={{ borderRadius: "50%" }} />
        ) : (
          <div style={{ width: 34, height: 34, borderRadius: "50%", background: th("#b5432e"), color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>
            {(s.user.name || s.user.email || "?").slice(0, 1).toUpperCase()}
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          {s.user.name && <div style={{ fontSize: 14, fontWeight: 700 }}>{s.user.name}</div>}
          <div style={{ fontSize: 12, color: th("#8a7a5c"), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.user.email}</div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10, fontSize: 12.5 }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, flexShrink: 0 }} />
        <span style={{ fontWeight: 700, color }} data-testid="cloud-status">{label}</span>
        {s.lastSyncAt ? <span style={{ color: th("#8a7a5c") }}>（最後に保存：{hm(s.lastSyncAt)}）</span> : null}
      </div>
      <div style={{ ...styles.settingsItemDesc, marginTop: 8, lineHeight: 1.6 }}>
        データはクラウド（Google のサーバー）に自動で保存されます。ほかの端末でも同じアカウントでログインすると、同じデータが使えます。
      </div>
      <button
        onClick={async () => {
          if (!window.confirm("ログアウトしますか？（この端末のデータは消えません）")) return;
          setBusy(true);
          try {
            await cloudActions.logout?.();
          } finally {
            setBusy(false);
          }
        }}
        disabled={busy}
        style={{ marginTop: 10, padding: "8px 16px", border: `1px solid ${th("#b5432e")}`, borderRadius: 16, background: "transparent", color: th("#b5432e"), fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
      >
        {busy ? "ログアウト中…" : "ログアウト"}
      </button>
    </div>
  );
}
