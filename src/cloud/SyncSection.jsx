// 設定の「データの引き継ぎ」欄：この端末のコード（コピー）・保存の状態・別の端末のコードを入れる・コードを作り直す。
// サーバーの置き場が使えない時（手元の開発など）は何も出さない
import React, { useState } from "react";
import { useCloud } from "./state.js";
import { enterCode, renewCode, syncNow } from "./sync.js";
import { showCode } from "./syncCore.js";

const STATUS = { saved: ["保存済み", "#3f7d4e"], pending: ["保存待ち（少ししたら保存します）", "#b07a18"], saving: ["保存中…", "#b07a18"], offline: ["オフライン（つながったら保存します）", "#8a7a5c"], error: ["保存できませんでした", "#b5432e"] };
const ERR = { format: "コードは16文字です（例：ABCD-EFGH-JKMN-PQRS）。", same: "この端末のコードと同じです。", notfound: "そのコードのデータが見つかりませんでした。", net: "通信できませんでした。電波のよい所でもう一度お試しください。", server: "いまは使えません。少ししてからお試しください。" };
const hm = (t) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export default function SyncSection({ th = (x) => x, styles = {} }) {
  const s = useCloud();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!s.enabled || !s.code) return null;
  const [label, color] = s.error === "full" ? ["容量がいっぱいで保存できません（写真を減らしてください）", "#b5432e"] : STATUS[s.status] || STATUS.saved;
  const btn = { padding: "7px 14px", border: `1px solid ${th("#b5432e")}`, borderRadius: 16, background: "transparent", color: th("#b5432e"), fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
  const copy = async () => {
    const t = showCode(s.code);
    try {
      await navigator.clipboard.writeText(t);
    } catch {
      const a = document.createElement("textarea");
      a.value = t;
      document.body.appendChild(a);
      a.select();
      document.execCommand("copy");
      a.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div style={{ ...styles.backupCard, marginTop: 10 }} data-testid="sync-section">
      <div style={styles.settingsItemLabel}>データの引き継ぎ</div>
      <div style={{ ...styles.settingsItemDesc, lineHeight: 1.6 }}>データは自動でクラウドにも保存されます。別の端末でこのコードを入れると、同じデータとフレンドが使えます。</div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
        <div data-testid="sync-code" style={{ flex: 1, padding: "9px 10px", background: th("#fdfaf4"), color: th("#2b2620"), border: `1px solid ${th("#e0c9be")}`, borderRadius: 8, fontFamily: "ui-monospace, Menlo, monospace", fontSize: 15.5, fontWeight: 700, letterSpacing: "0.04em", textAlign: "center", userSelect: "all" }}>
          {showCode(s.code)}
        </div>
        <button onClick={copy} style={btn}>
          {copied ? "コピーした" : "コピー"}
        </button>
      </div>
      <div style={{ ...styles.settingsItemDesc, marginTop: 6 }}>コードは人に教えないでください。知っている人は、データを見たり、あなたのフレンドをそのまま使ったりできます（人に見せてよいのは「フレンド」のコードの方です）。</div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10, fontSize: 12.5, flexWrap: "wrap" }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, flexShrink: 0 }} />
        <span style={{ fontWeight: 700, color }} data-testid="sync-status">{label}</span>
        {s.lastSyncAt ? <span style={{ color: th("#8a7a5c") }}>（最後に保存：{hm(s.lastSyncAt)}）</span> : null}
        {s.status === "pending" && (
          <button onClick={() => syncNow()} style={{ ...btn, padding: "3px 10px", fontSize: 11.5 }}>
            いま保存
          </button>
        )}
      </div>
      <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px dashed ${th("#e0c9be")}` }}>
        {!open ? (
          <button onClick={() => setOpen(true)} style={btn}>
            別の端末のコードを入れる
          </button>
        ) : (
          <>
            <div style={{ ...styles.settingsItemDesc, lineHeight: 1.6, marginBottom: 6 }}>
              前に使っていた端末の「データの引き継ぎ」のコードを入れてください。この端末のデータとまとめます（どちらも残ります）。このあとは、この端末もそのコードを使います。
            </div>
            <input
              value={input}
              onChange={(e) => (setInput(e.target.value), setMsg(""))}
              placeholder="ABCD-EFGH-JKMN-PQRS"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              aria-label="引き継ぎコード"
              style={{ width: "100%", boxSizing: "border-box", padding: "9px 10px", border: `1px solid ${th("#d9cfb8")}`, borderRadius: 8, fontFamily: "ui-monospace, Menlo, monospace", letterSpacing: "0.04em", background: th("#fdfaf4"), color: th("#2b2620"), fontSize: 16 }}
            />
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setMsg("");
                  const r = await enterCode(input).catch(() => ({ ok: false, error: "server" }));
                  setBusy(false);
                  if (!r.ok) setMsg(ERR[r.error] || ERR.server);
                }}
                style={{ ...btn, background: th("#b5432e"), color: "#fff", opacity: busy ? 0.6 : 1 }}
              >
                {busy ? "まとめています…" : "このコードにする"}
              </button>
              <button onClick={() => (setOpen(false), setMsg(""), setInput(""))} style={{ ...btn, border: "none", color: th("#8a7a5c") }}>
                やめる
              </button>
            </div>
            {msg && <div style={{ marginTop: 8, fontSize: 12.5, color: th("#b5432e") }}>{msg}</div>}
          </>
        )}
        <div style={{ marginTop: 10 }}>
          <button
            onClick={async () => {
              if (!window.confirm("新しいコードにしますか？\n前のコードを入れた端末には、これからの変更が届かなくなります（データは消えません）。\nフレンドコードとフレンドは、この端末にそのまま残ります。前のコードの端末では使えなくなります。")) return;
              await renewCode();
            }}
            style={{ background: "none", border: "none", padding: 0, color: th("#8a7a5c"), fontSize: 12, textDecoration: "underline", fontFamily: "inherit", cursor: "pointer" }}
          >
            コードを作り直す
          </button>
        </div>
      </div>
    </div>
  );
}
