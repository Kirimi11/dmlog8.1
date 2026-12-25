// CPU対戦（実験）：お手本モードの画面の部品（CPUの画面＝見えない iframe を、お手本中だけ前に出す）。
// ・上の帯「お手本中：CPUのかわりに操作しています」と「お手本をやめる」
// ・大事な判断のあとの「どうして？」（理由のボタン・自由な文・あとで）。1ターンに2つまで、ほかはターンの終わりにまとめて
// ・ターンの終わりのまとめ（理由を聞いていない判断の一覧・次のターンもお手本／お手本をやめる）
import React, { useEffect, useRef, useState } from "react";
import { palette } from "./cards.jsx";
import { answerDemo, findDemo } from "./cpu.js";
import { DEMO_FLAG, reasonOpts, demoLabel, QUESTION } from "./cpuDemo.js";

// お手本モードのオン・オフ（localStorage の dmlog_cpu_demo。自分の画面とCPUの画面で同じものを見る）
export function readDemoFlag() {
  try {
    return localStorage.getItem(DEMO_FLAG) === "1";
  } catch {
    return false;
  }
}
export function setDemoFlag(on) {
  try {
    localStorage.setItem(DEMO_FLAG, on ? "1" : "0");
  } catch {
    // ignore
  }
  try {
    window.dispatchEvent(new Event("dmlog-cpu-demo"));
  } catch {
    // ignore
  }
}
export function useDemoFlag() {
  const [on, setOn] = useState(readDemoFlag);
  useEffect(() => {
    const up = () => setOn(readDemoFlag());
    window.addEventListener("storage", up);
    window.addEventListener("dmlog-cpu-demo", up);
    return () => {
      window.removeEventListener("storage", up);
      window.removeEventListener("dmlog-cpu-demo", up);
    };
  }, []);
  return on;
}

const btn = (P, main) => ({ padding: "8px 12px", borderRadius: 18, border: `1.5px solid ${main ? P.accent : P.line}`, background: main ? P.accent : P.card, color: main ? "#fff" : P.text, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" });

// 上の帯
export function DemoBanner({ onStop }) {
  // 帯の高さを --dmDemoH に入れて、CPUの画面の上のバー（ターン・ログなど）が帯の下にかくれないようにする
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const root = document.documentElement;
    if (!el) return;
    const upd = () => root.style.setProperty("--dmDemoH", `${Math.round(el.getBoundingClientRect().height)}px`);
    upd();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(upd) : null;
    if (ro) ro.observe(el);
    return () => {
      if (ro) ro.disconnect();
      root.style.removeProperty("--dmDemoH");
    };
  }, []);
  return (
    <div ref={ref} role="status" style={{ position: "fixed", left: 0, right: 0, top: 0, zIndex: 9000, display: "flex", alignItems: "center", gap: 8, padding: "7px max(10px, var(--sa-right, env(safe-area-inset-right, 0px))) 7px max(10px, var(--sa-left, env(safe-area-inset-left, 0px)))", background: "#c25b00", color: "#fff", fontSize: 13, fontWeight: 700, boxShadow: "0 2px 8px rgba(0,0,0,.3)" }}>
      <span style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>お手本中：CPUのかわりに操作しています</span>
      <button onClick={onStop} style={{ flexShrink: 0, padding: "5px 10px", borderRadius: 14, border: "1.5px solid #fff", background: "transparent", color: "#fff", fontSize: 12.5, fontWeight: 700, fontFamily: "inherit" }}>
        お手本をやめる
      </button>
    </div>
  );
}

// 「どうして？」：d はお手本1つ（id つき）。opts は answerDemo に渡す（keys・cards・attr・deck）
export function DemoAsk({ d, opts, onDone }) {
  const P = palette();
  const [txt, setTxt] = useState("");
  const [reply, setReply] = useState("");
  // onDone は親が描くたびに作り直されるので、ref で持つ（作り直しのたびにタイマーがやり直しになって、返事が消えなくならないように）
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (!reply) return;
    const t = setTimeout(() => doneRef.current("answered"), 2600);
    return () => clearTimeout(t);
  }, [reply]);
  const go = (k, text = "") => setReply(answerDemo(d.id, k, text, opts) || "ありがとう！");
  const cur = findDemo(d.id) || d;
  return (
    <div style={{ position: "fixed", left: "max(8px, var(--sa-left, env(safe-area-inset-left, 0px)))", right: "max(8px, var(--sa-right, env(safe-area-inset-right, 0px)))", bottom: "max(8px, var(--sa-bottom, env(safe-area-inset-bottom, 0px)))", zIndex: 9001, background: P.card, color: P.text, border: `2px solid #c25b00`, borderRadius: 14, padding: 12, boxShadow: "0 6px 20px rgba(0,0,0,.35)", maxHeight: "calc(var(--vh, 1vh) * 60)", overflowY: "auto" }}>
      {reply ? (
        <div onClick={() => doneRef.current("answered")} style={{ fontSize: 13.5, lineHeight: 1.55, whiteSpace: "pre-wrap", cursor: "pointer" }}>{reply}</div>
      ) : (
        <>
          <div style={{ fontSize: 14.5, fontWeight: 800 }}>{QUESTION[cur.act] || "どうして？"}</div>
          <div style={{ fontSize: 12, color: P.sub, margin: "3px 0 8px" }}>{demoLabel(cur)}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {reasonOpts(cur.act).map((o) => (
              <button key={o.k} onClick={() => go(o.k)} style={btn(P, false)}>
                {o.label}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
            <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="自由に書く（例：次のターンに《X》を出したいから）" aria-label="理由を自由に書く" style={{ flex: 1, minWidth: 0, padding: "8px 10px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.bg || "#fff", color: P.text, fontSize: 13, fontFamily: "inherit" }} />
            <button disabled={!txt.trim()} onClick={() => go("text", txt.trim())} style={btn(P, true)}>
              送る
            </button>
          </div>
          <div style={{ textAlign: "right", marginTop: 8 }}>
            <button onClick={() => onDone("later")} style={{ ...btn(P, false), fontWeight: 500, color: P.sub }}>
              あとで（ターンの終わりにまとめて）
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ターンの終わりのまとめ：ids は理由を聞いていないお手本
export function DemoSummary({ ids, opts, onClose, onStop }) {
  const P = palette();
  const [open, setOpen] = useState(null);
  const [done, setDone] = useState([]);
  const list = (ids || []).map((id) => findDemo(id)).filter(Boolean);
  if (open) return <DemoAsk d={open} opts={opts} onDone={(how) => (how === "answered" && setDone((x) => [...x, open.id]), setOpen(null))} />;
  return (
    <div style={{ position: "fixed", left: "max(8px, var(--sa-left, env(safe-area-inset-left, 0px)))", right: "max(8px, var(--sa-right, env(safe-area-inset-right, 0px)))", bottom: "max(8px, var(--sa-bottom, env(safe-area-inset-bottom, 0px)))", zIndex: 9001, background: P.card, color: P.text, border: `2px solid #c25b00`, borderRadius: 14, padding: 12, boxShadow: "0 6px 20px rgba(0,0,0,.35)", maxHeight: "calc(var(--vh, 1vh) * 65)", overflowY: "auto" }}>
      <div style={{ fontSize: 14.5, fontWeight: 800 }}>このターンのお手本を覚えたよ</div>
      <div style={{ fontSize: 12, color: P.sub, margin: "3px 0 8px" }}>理由を教えてくれると、似た場面にも使えるよ（押さなくてもOK）</div>
      <div style={{ display: "grid", gap: 6 }}>
        {list.map((d) => (
          <button key={d.id} onClick={() => setOpen(d)} disabled={done.includes(d.id)} style={{ ...btn(P, false), textAlign: "left", fontWeight: 500, opacity: done.includes(d.id) ? 0.5 : 1 }}>
            {demoLabel(d)}
            {done.includes(d.id) ? "（答えた）" : "　→ 理由を教える"}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
        <button onClick={onStop} style={btn(P, false)}>
          お手本をやめる
        </button>
        <button onClick={onClose} style={btn(P, true)}>
          次のターンもお手本
        </button>
      </div>
    </div>
  );
}
