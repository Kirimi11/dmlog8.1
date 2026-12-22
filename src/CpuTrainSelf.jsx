// 自己対戦で鍛えるCPU（担当 cpurl。持ち主だけ。2026-12-22〜）の画面：学習の開始・停止、何周したか、形勢の判断の当たり具合、今のCPUとの勝率。
// 今のCPUに勝ち越した時だけ、この端末のCPUの先読みで使う（cpuSelfBg.js）。
import React, { useEffect, useState } from "react";
import { palette } from "./cards.jsx";
import { startSelf, stopSelf, selfState, savedValue, setValueOn, SELF_EV, USE_MIN, USE_WIN } from "./cpuSelfBg.js";

export default function CpuTrainSelf({ onClose }) {
  const P = palette();
  const [s, setS] = useState(() => selfState());
  const [sv, setSv] = useState(() => savedValue());
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const up = () => (setS(selfState()), setSv(savedValue()));
    window.addEventListener(SELF_EV, up);
    return () => window.removeEventListener(SELF_EV, up);
  }, []);
  const pct = (x) => `${Math.round((x || 0) * 1000) / 10}%`;
  const start = async () => {
    const r = await startSelf();
    if (r === "nodeck") setMsg("デッキがありません。デッキを作るか、CPUと対戦してから始めてください。");
  };
  const box = { padding: "10px 12px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}`, fontSize: 13, lineHeight: 1.7 };
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 120, background: "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 520, height: "80vh", background: P.bg, color: P.text, borderRadius: "16px 16px 0 0", display: "flex", flexDirection: "column", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", borderBottom: `1px solid ${P.line}` }}>
          <b style={{ flex: 1, fontSize: 15 }}>自己対戦で鍛える</b>
          <button onClick={onClose} style={{ padding: "5px 12px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.text, fontSize: 12, fontFamily: "inherit" }}>閉じる</button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "12px", display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 12, color: P.sub, lineHeight: 1.6 }}>
            CPU同士を何度も戦わせ、勝ち負けから「盤面のどちらが有利か」を答える小さなニューラルネットを鍛えます。CPUの先読みは、最後まで打たずに数ターン先でこの判断を使うので、同じ時間で多く読めます。今のCPUと同じ配りで席を入れかえて戦わせ、{USE_MIN}局以上で勝率{Math.round(USE_WIN * 100)}%を超えた時だけ、この端末のCPUで使います。学習はこの画面を閉じても、アプリを開いている間は続きます。
          </div>
          <div style={box}>
            <div>状態：<b>{s.run ? (s.why === "stopping" ? "止めています…" : "学習中") : "止まっています"}</b></div>
            <div>周回：{s.round}・集めた局面：{s.pos.toLocaleString()}</div>
            <div>勝つ側を当てた割合：{pct(s.acc)}</div>
            <div>今のCPUとの勝率：<b>{s.n ? `${pct(s.win)}（${s.n}局）` : "まだ測っていません"}</b></div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {!s.run ? (
              <button onClick={start} style={{ flex: 1, padding: "10px", borderRadius: 20, border: "none", background: P.accent, color: "#fff", fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>学習を始める</button>
            ) : (
              <button onClick={() => stopSelf()} style={{ flex: 1, padding: "10px", borderRadius: 20, border: `1.5px solid ${P.accent}`, background: "transparent", color: P.accent, fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>学習を止める</button>
            )}
          </div>
          {msg && <div style={{ fontSize: 12.5, color: P.accent }}>{msg}</div>}
          {sv && (
            <div style={box}>
              <div>保存した形勢の判断：{sv.n ? `今のCPUに${pct(sv.win)}（${sv.n}局）` : "まだ測っていません"}</div>
              <div>この端末のCPUで：<b>{sv.on ? "使っている" : "使っていない"}</b></div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                <input type="checkbox" checked={!!sv.on} onChange={(e) => (setValueOn(e.target.checked), setSv(savedValue()))} />
                <span style={{ fontSize: 12.5 }}>勝ち越していなくても試しに使う／使うのをやめる</span>
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
