// 「自己対戦中」の表示（2026-12-24）：自己対戦の画面のカード（SelfNowCard）と、ほかの画面の小さな印（SelfNowChip）。中身は selfNow.js
import React, { useEffect, useState } from "react";
import { selfNow, selfNowSet, selfNowView, SELF_NOW_EV } from "./selfNow.js";

const useNow = () => {
  const [, setN] = useState(0);
  useEffect(() => {
    const up = () => setN((n) => n + 1);
    window.addEventListener(SELF_NOW_EV, up);
    const t = setInterval(up, 5000); // 知らせが来ない（止まった）ことにも気づくように
    return () => (window.removeEventListener(SELF_NOW_EV, up), clearInterval(t));
  }, []);
  return [selfNow(), selfNowView()];
};
const css = "@keyframes dmSelfPulse{0%,100%{opacity:1}50%{opacity:.4}}@media (prefers-reduced-motion:reduce){.dm-self-dot{animation:none!important}}";
const Dot = ({ on, c }) => <span className="dm-self-dot" style={{ width: 9, height: 9, borderRadius: 5, background: on ? c : "#9a9a9a", flexShrink: 0, animation: on ? "dmSelfPulse 1.6s steps(1) infinite" : "none" }} />;
const hm = (t) => (t ? new Date(t).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "まだありません");

export function SelfNowCard({ P }) {
  const [s, v] = useNow();
  return (
    <div data-selfnow={v.run ? "run" : "stop"} style={{ padding: "12px 14px", borderRadius: 12, background: P.card, border: `1.5px solid ${v.run ? "#23914f" : P.line}`, fontSize: 13, lineHeight: 1.7 }}>
      <style>{css}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Dot on={v.run} c="#23914f" />
        <b style={{ fontSize: 15, flex: 1 }}>{v.label}</b>
        {s.on && s.game > 0 && <span style={{ fontSize: 12.5, color: P.sub }}>{s.game.toLocaleString()}試合目{s.total ? ` / ${s.total.toLocaleString()}` : ""}</span>}
      </div>
      {!v.run && v.why && <div style={{ color: P.sub }}>理由：{v.why}</div>}
      {s.on && s.a && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "6px 0 4px" }}>
          <b style={{ flex: 1, textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.a}</b>
          <span style={{ fontSize: 11, color: P.sub }}>対</span>
          <b style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.b}</b>
        </div>
      )}
      {s.phase && s.on && <div style={{ color: P.sub, fontSize: 12 }}>{s.phase}</div>}
      {s.w + s.l > 0 && (
        <div>
          {s.wl || "今の勝ち負け"}：<b>{Math.floor(s.w)}勝{Math.floor(s.l)}敗</b>
        </div>
      )}
      {s.last && <div>前の試合：{s.last}</div>}
      {s.found && <div data-selffound="1">振り返り：{s.found}</div>}
      <div style={{ fontSize: 12, color: P.sub }}>最後に終わった時刻：{hm(s.endAt)}</div>
    </div>
  );
}

// ほかの画面の小さな印。動いている間（と、始めたのに止まっている間）だけ出す。文字を押すと自己対戦の画面へ、「止める」ですぐ止まる
export function SelfNowChip({ onOpen, bottom = 84 }) {
  const [s, v] = useNow();
  const done = !s.on && (s.why === "time" || s.why === "crash") && !s.seen; // 自動で止まった・始めなかった：押すまで知らせておく
  if (!s.on && !done) return null;
  const label = !done ? v.label : s.why === "time" ? "自己対戦は30分で自動で止まりました" : "自己対戦は止まっています";
  const btn = { minHeight: 36, border: "none", background: "transparent", color: "#fff", fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" };
  const stop = () => { selfNowSet({ why: "stopping" }); import("./cpuSelfBg.js").then((m) => m.stopSelf()).catch(() => {}); };
  return (
    <div data-selfchip={v.run ? "run" : "stop"} style={{ position: "fixed", left: "max(10px, env(safe-area-inset-left, 0px))", bottom: `calc(${bottom}px + env(safe-area-inset-bottom, 0px))`, zIndex: 41, display: "flex", alignItems: "center", borderRadius: 18, border: "1px solid rgba(255,255,255,.35)", background: v.run ? "rgba(24,74,46,.94)" : "rgba(70,70,76,.94)", color: "#fff", boxShadow: "0 2px 8px rgba(0,0,0,.25)" }}>
      <style>{css}</style>
      <button onClick={() => { if (done) selfNowSet({ seen: 1 }); onOpen(); }} aria-label={`${label}。押すと自己対戦の画面を開く`} style={{ ...btn, display: "flex", alignItems: "center", gap: 6, padding: done ? "4px 12px" : "4px 8px 4px 12px" }}>
        <Dot on={v.run} c="#5fe08f" />
        {label}
      </button>
      {!done && s.why !== "stopping" && <button data-selfstop="1" onClick={stop} aria-label="自己対戦を止める" style={{ ...btn, padding: "4px 12px 4px 10px", borderLeft: "1px solid rgba(255,255,255,.35)" }}>止める</button>}
    </div>
  );
}
