// 3つのパスワード（デッキ機能・実験機能・CPUと構築する）をまとめて持ち主の LINE で受け取る欄。
// 開いた端末から、今のパスワードのどれか1つを入れて合ったときだけ送る（全体で1日1回）。無条件で押せて LINE が鳴る形にはしない（2026-12-20 ユーザー指示）
import React, { useState } from "react";
import { sendAllPasses } from "../cpuLock.js";

const ERR = { code: "パスワードが違います", passlimit: "パスワードは1日1回まで送れます。前に届いたLINEを見てください", need: "デッキ機能か実験機能を開いた端末で使えます", off: "まだ準備中です。しばらくしてから試してください", limit: "試した回数が多すぎます。しばらくしてからやり直してください", line: "LINEに送れませんでした。しばらくしてからやり直してください", net: "通信できませんでした。電波のある所でやり直してください" };

export default function PassSend({ color = "#b5432e", inputStyle = {}, startOpen = false }) {
  const [open, setOpen] = useState(startOpen);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (busy || !code.trim()) return;
    setBusy(true);
    try {
      const r = await sendAllPasses(code);
      setCode("");
      setMsg(r.ok ? "LINEに3つのパスワードを送りました" : ERR[r.error] || ERR.net);
    } finally {
      setBusy(false);
    }
  };
  if (!open)
    return (
      <button onClick={() => setOpen(true)} style={{ marginTop: 6, padding: 0, border: "none", background: "transparent", color, fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", textDecoration: "underline" }}>
        パスワードをまとめてLINEで受け取る（今のパスワードが要ります）
      </button>
    );
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: "flex", gap: 6 }}>
        <input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} placeholder="今のパスワード（どれか1つ）" aria-label="今のパスワード" autoCapitalize="off" autoComplete="off" style={{ flex: 1, minWidth: 0, fontSize: 16, ...inputStyle }} />
        <button onClick={go} disabled={busy || !code.trim()} style={{ padding: "8px 12px", border: `1px solid ${color}`, borderRadius: 10, background: "transparent", color, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", opacity: busy || !code.trim() ? 0.6 : 1 }}>
          LINEに送る
        </button>
      </div>
      {msg && <div style={{ fontSize: 12, color, marginTop: 4 }}>{msg}</div>}
    </div>
  );
}
