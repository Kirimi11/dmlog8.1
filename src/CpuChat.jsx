// CPU対戦（実験）：CPUの質問にチャットで答える。対戦中は上のバー、対戦後は待合画面の右上の「質問」ボタンから開く
import React, { useEffect, useRef, useState } from "react";
import { palette } from "./cards.jsx";
import { loadChat, answerCpu, skipChat, clearChat, QOPTS } from "./cpu.js";

export function useCpuChat() {
  const [items, setItems] = useState(() => loadChat());
  useEffect(() => {
    const up = () => setItems(loadChat());
    window.addEventListener("dmlog-cpu-chat", up);
    window.addEventListener("storage", up);
    return () => {
      window.removeEventListener("dmlog-cpu-chat", up);
      window.removeEventListener("storage", up);
    };
  }, []);
  return items;
}

// 開くボタン（まだ答えていない質問の数つき）。compact：上のバーに入れる小さいボタン（質問がなくても出す）
export function CpuChatButton({ onOpen, style = {}, compact = false }) {
  const items = useCpuChat();
  const P = palette();
  const n = items.filter((x) => !x.a && !x.skip).length;
  if (!items.length && !compact) return null;
  const badge = n > 0 && <span style={{ minWidth: 16, height: 16, borderRadius: 8, background: P.accent, color: "#fff", fontSize: 10.5, lineHeight: "16px", textAlign: "center", padding: "0 4px", ...(compact ? { position: "absolute", top: -6, right: -6 } : {}) }}>{n}</span>;
  if (compact)
    return (
      <button onClick={onOpen} aria-label="CPUの質問を開く" style={{ position: "relative", ...style, ...(n ? { borderColor: P.accent, color: P.accent } : {}) }}>
        質問
        {badge}
      </button>
    );
  return (
    <button
      onClick={onOpen}
      aria-label="CPUの質問を開く"
      style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 5, padding: "7px 12px", borderRadius: 18, border: `1.5px solid ${n ? P.accent : P.line}`, background: P.card, color: n ? P.accent : P.sub, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", boxShadow: "0 2px 8px rgba(0,0,0,.15)", cursor: "pointer", ...style }}
    >
      CPUの質問
      {badge}
    </button>
  );
}

const bubble = (P, me) => ({ maxWidth: "82%", padding: "8px 11px", borderRadius: 14, borderTopLeftRadius: me ? 14 : 4, borderTopRightRadius: me ? 4 : 14, background: me ? P.accent : P.card, color: me ? "#fff" : P.text, border: me ? "none" : `1px solid ${P.line}`, fontSize: 13.5, lineHeight: 1.5, whiteSpace: "pre-wrap", wordBreak: "break-word" });

export default function CpuChat({ onClose }) {
  const items = useCpuChat();
  const P = palette();
  const [text, setText] = useState("");
  const endRef = useRef(null);
  const open = items.filter((x) => !x.a && !x.skip);
  const cur = open[0] || null;
  useEffect(() => {
    if (endRef.current) endRef.current.scrollIntoView({ block: "end" });
  }, [items.length, cur && cur.id]);
  const send = (v, t = "") => {
    if (!cur) return;
    answerCpu(cur.id, v, t);
    setText("");
  };
  const label = (q, v) => ((QOPTS[q.kind] || []).find((o) => o[0] === v) || [])[1] || "";
  const shown = items.filter((x) => x.a || x.skip || x === cur).slice(-40);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 120, background: "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 520, height: "78vh", background: P.bg, borderRadius: "16px 16px 0 0", display: "flex", flexDirection: "column", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", borderBottom: `1px solid ${P.line}` }}>
          <b style={{ flex: 1, fontSize: 15 }}>CPUの質問{open.length ? `（あと${open.length}つ）` : ""}</b>
          {items.length > 0 && !open.length && (
            <button
              onClick={() => window.confirm("質問の履歴を消しますか？（覚えた答えは消えません）") && clearChat()}
              style={{ padding: "5px 10px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.sub, fontSize: 12, fontFamily: "inherit" }}
            >
              履歴を消す
            </button>
          )}
          <button onClick={onClose} style={{ padding: "5px 12px", borderRadius: 14, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 13, fontFamily: "inherit" }}>
            閉じる
          </button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "12px 12px 4px", display: "flex", flexDirection: "column", gap: 8 }}>
          {!items.length && <div style={{ color: P.sub, fontSize: 13, textAlign: "center", marginTop: 30 }}>CPUからの質問はまだありません。対戦すると、CPUがわからなかったことを聞いてきます。</div>}
          {shown.map((q) => (
            <React.Fragment key={q.id}>
              <div style={{ display: "flex", gap: 6, alignItems: "flex-end" }}>
                <span style={{ width: 28, height: 28, borderRadius: 14, background: P.tray, border: `1px solid ${P.line}`, fontSize: 10.5, fontWeight: 700, color: P.sub, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>CPU</span>
                <div style={bubble(P, false)}>
                  {q.q}
                  {q.t ? <div style={{ fontSize: 11, color: P.sub, marginTop: 3 }}>{q.t}</div> : null}
                </div>
              </div>
              {q.a && (
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <div style={bubble(P, true)}>{q.text || label(q, q.a) || q.a}</div>
                </div>
              )}
              {q.skip && !q.a && <div style={{ fontSize: 11.5, color: P.sub, textAlign: "right" }}>（答えずに飛ばしました）</div>}
              {q.reply && (
                <div style={{ display: "flex", gap: 6, alignItems: "flex-end" }}>
                  <span style={{ width: 28, flexShrink: 0 }} />
                  <div style={bubble(P, false)}>{q.reply}</div>
                </div>
              )}
            </React.Fragment>
          ))}
          <div ref={endRef} />
        </div>
        {cur && (
          <div style={{ padding: "8px 10px 10px", borderTop: `1px solid ${P.line}`, background: P.card }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              {(QOPTS[cur.kind] || []).map(([v, l]) => (
                <button key={v} onClick={() => send(v)} style={{ padding: "7px 11px", borderRadius: 16, border: `1.5px solid ${P.accent}`, background: P.bg, color: P.accent, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit" }}>
                  {l}
                </button>
              ))}
              <button onClick={() => skipChat(cur.id)} style={{ padding: "7px 11px", borderRadius: 16, border: `1px solid ${P.line}`, background: "transparent", color: P.sub, fontSize: 12.5, fontFamily: "inherit" }}>
                あとで・飛ばす
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (text.trim()) send("", text);
              }}
              style={{ display: "flex", gap: 6 }}
            >
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="自由に答える（例：受け札だよ）"
                aria-label="CPUへの答え"
                style={{ flex: 1, minWidth: 0, padding: "9px 12px", borderRadius: 18, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 16, fontFamily: "inherit" }}
              />
              <button type="submit" disabled={!text.trim()} style={{ padding: "8px 14px", borderRadius: 18, border: "none", background: text.trim() ? P.accent : P.line, color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: "inherit" }}>
                送る
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
