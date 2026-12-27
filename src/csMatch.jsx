// 自分で参加するCS（csPlay.js・CsPlay.jsx）と、対戦の画面（SoloPlay.jsx）の受け渡しだけ（12-27）。対戦の画面が読むので小さく保つ
// scene.cs = { id：試合の番号, kind："swiss"|"final"|"third", limit：制限時間（分）, hi：予選の順位が相手より上 }
import React, { useEffect, useRef, useState } from "react";
const KEY = "dmlog_cs_match", CLOCK = "dmlog_cs_clock";
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
const write = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch { /* 容量いっぱい */ } };
// 勝ち負けが決まった時に対戦の画面が置き、大会の画面が受け取る（決まった直後に閉じても残る）
export const csPut = (cs, r) => write(KEY, { id: cs.id, win: !!r.win, draw: !!r.draw, reason: r.reason || "", turn: r.turn || 0 });
export const csResult = (id) => { const r = read(KEY); return r && r.id === id ? r : null; };
export const csTake = () => write(KEY, null);
// 時間切れの勝ち負け：予選は両者負け（null）。決勝はシールドの多い方、同じなら予選の上位
export const csTimeUp = (cs, a, b) => (cs.kind === "swiss" ? null : a !== b ? a > b : !!cs.hi);
// 残り時間。番号（m：何本目でも同じ）ごとに、画面が見えている間だけ進む
export function CsClock({ cs, onEnd }) {
  const m = String(cs.id).split("#")[0];
  const used = () => { const c = read(CLOCK); return c && c.m === m ? c.s : 0; };
  const [s, setS] = useState(used);
  const end = useRef(onEnd);
  end.current = onEnd;
  const left = Math.max(0, cs.limit * 60 - s);
  useEffect(() => {
    let last = Date.now(), acc = used(), done = false;
    const t = setInterval(() => {
      const n = Date.now(), d = n - last;
      last = n;
      if (document.visibilityState !== "visible" || d > 5000 || done) return;
      acc += d / 1000;
      write(CLOCK, { m, s: acc });
      setS(acc);
      if (acc >= cs.limit * 60) (done = true), end.current();
    }, 1000);
    return () => clearInterval(t);
  }, [m]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = (x) => String(Math.floor(x)).padStart(2, "0");
  return (
    <div data-csclock="1" aria-label="残り時間" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", top: "calc(var(--sa-top, env(safe-area-inset-top, 0px)) + 4px)", zIndex: 45, pointerEvents: "none", padding: "2px 10px", borderRadius: 10, background: left < 180 ? "#b5432e" : "rgba(20,16,12,.72)", color: "#fff", fontSize: 12.5, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
      {p(left / 60)}:{p(left % 60)}
    </div>
  );
}
