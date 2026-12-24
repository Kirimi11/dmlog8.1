// パスワードを変える（持ち主だけ。サーバーがパスワードを作った機能が対象）：変えたいほうだけ新しいパスワードを2回 → 届いた6桁のコード（1通で両方）→ 変わる。前のパスワードは聞かない
import React, { useState } from "react";
import { palette } from "./cards.jsx";
import { UNLOCKS, ownerKey, unlockOf } from "./unlockList.js";
import { startPassChange, finishPassChange } from "./cpuLock.js";

const NAMES = UNLOCKS.filter((x) => x.derived).map((x) => [x.key, x.name]); // 一覧に足した機能は自動で入る
const EMPTY = () => Object.fromEntries(NAMES.map(([k]) => [k, ["", ""]]));
const ERR = {
  short: "6文字以上にしてください。",
  long: "100文字までにしてください。",
  need: `この端末では変えられません。「${unlockOf(ownerKey()).name}」を開いた端末で変えてください。`,
  limit: "試す回数が多すぎます。しばらくしてからやり直してください。",
  line: "コードを送れませんでした。しばらくしてからやり直してください。",
  otp: "コードが違います。",
  expired: "コードの期限が切れました。もう一度「コードを送る」を押してください。",
  off: "いまは変えられません。",
  net: "通信できませんでした。もう一度押してください。",
};

export default function PassChange({ onClose }) {
  const P = palette();
  const [v, setV] = useState(EMPTY); // 機能ごとに [新しいもの, もう一度]
  const [step, setStep] = useState(null); // { rid, to }
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState("");
  const want = NAMES.filter(([k]) => v[k][0] || v[k][1]); // 空のほうは変えない
  const name = want.map((x) => `「${x[1]}」`).join("と");
  const send = async () => {
    if (busy || !want.length) return;
    for (const [k, l] of want) {
      if ([...v[k][0].normalize("NFKC").trim()].length < 6) return setMsg(`「${l}」は${ERR.short}`);
      if (v[k][0] !== v[k][1]) return setMsg(`「${l}」の2つの欄が同じではありません。`);
    }
    setBusy(true);
    setMsg("");
    const r = await startPassChange(Object.fromEntries(want.map(([k]) => [k, v[k][0]])));
    setBusy(false);
    if (r.error) return setMsg(ERR[r.error] || ERR.net);
    setOtp("");
    setStep(r);
  };
  const fix = async () => {
    if (busy || otp.length !== 6) return;
    setBusy(true);
    setMsg("");
    const r = await finishPassChange(step.rid, otp);
    setBusy(false);
    if (r.ok) {
      setDone(name);
      return setV(EMPTY());
    }
    if (r.error === "expired" || r.error === "limit") setStep(null);
    setMsg(ERR[r.error] || ERR.net);
  };
  const input = { width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 16, fontFamily: "inherit" };
  const main = (on) => ({ width: "100%", minHeight: 48, marginTop: 14, borderRadius: 12, border: "none", background: P.accent, color: "#fff", fontSize: 16, fontWeight: 800, fontFamily: "inherit", opacity: on ? 1 : 0.5, cursor: "pointer" });
  const plain = { padding: "7px 12px", minHeight: 36, borderRadius: 16, border: `1px solid ${P.line}`, background: "transparent", color: P.text, fontSize: 12.5, fontFamily: "inherit", cursor: "pointer" };
  const head = { fontSize: 13.5, fontWeight: 800, margin: "16px 0 7px" };
  const sub = { fontSize: 12, color: P.sub, lineHeight: 1.6 };
  return (
    <div onClick={busy ? undefined : onClose} style={{ position: "fixed", inset: 0, zIndex: 120, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-label="パスワードを変える" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 520, maxHeight: "88dvh", overflowY: "auto", background: P.bg, color: P.text, borderRadius: "16px 16px 0 0", padding: "14px 16px calc(env(safe-area-inset-bottom, 0px) + 18px)", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <b style={{ flex: 1, fontSize: 17 }}>パスワードを変える</b>
          <button onClick={onClose} disabled={busy} style={plain}>閉じる</button>
        </div>
        {done ? (
          <div style={{ padding: "24px 0 8px", textAlign: "center" }}>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{done}のパスワードを変えました</div>
            <div style={{ ...sub, marginTop: 6 }}>前のパスワードは使えません。もう開いている端末は、そのまま使えます。</div>
          </div>
        ) : step ? (
          <>
            <div style={head}>{step.to}に届いた6桁のコード</div>
            <input value={otp} onChange={(e) => setOtp(e.target.value.normalize("NFKC").replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="6桁の数字" aria-label="届いたコード" style={input} />
            <div style={{ ...sub, marginTop: 5 }}>{name}のパスワードを変えます。コードは5分間使えます。</div>
            {msg && <div role="status" style={{ marginTop: 10, fontSize: 13, color: P.accent, fontWeight: 700 }}>{msg}</div>}
            <button onClick={fix} disabled={busy || otp.length !== 6} style={main(!busy && otp.length === 6)}>{busy ? "確かめています…" : "パスワードを変える"}</button>
            <button onClick={() => (setStep(null), setMsg(""))} disabled={busy} style={{ ...plain, marginTop: 10 }}>前にもどる</button>
          </>
        ) : (
          <>
            <div style={{ ...sub, marginTop: 8 }}>変えたいほうだけ入れてください。いっしょに変えても、届くコードは1通です。前のパスワードは忘れていても大丈夫です。</div>
            {NAMES.map(([k, l]) => (
              <div key={k}>
                <div style={head}>{l}</div>
                {["新しいパスワード（6文字以上）", "もう一度"].map((p, i) => (
                  <input key={i} type="password" autoComplete="off" value={v[k][i]} onChange={(e) => { const x = e.target.value; setV((o) => ({ ...o, [k]: i ? [o[k][0], x] : [x, o[k][1]] })); }} placeholder={p} aria-label={`${l}：${p}`} style={{ ...input, marginTop: i ? 7 : 0 }} />
                ))}
              </div>
            ))}
            <div style={{ ...sub, marginTop: 7 }}>大文字と小文字は区別しません。</div>
            {msg && <div role="status" style={{ marginTop: 10, fontSize: 13, color: P.accent, fontWeight: 700 }}>{msg}</div>}
            <button onClick={send} disabled={busy || !want.length} style={main(!busy && want.length > 0)}>{busy ? "送っています…" : "コードを送る"}</button>
          </>
        )}
      </div>
    </div>
  );
}
