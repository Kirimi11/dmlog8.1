// CPUとの会話の「返事待ち」（2026-12-28）：Gemini が答えられない時に、作った返事のかわりに出す短い知らせ。
// 押すと理由の説明と「いま試す」「取り消す」。答えられるようになったら自動で返事が入る（cpuTalk.js の watchTalk）
import React, { useEffect, useRef, useState } from "react";
import { HOLD_SAY, holdWhy, pumpTalk, watchTalk, dropHeld } from "./cpuTalk.js";

// 画面を開いている間、返事待ちを進める。o：talkCpu に渡す物と同じ
export function useTalkWait(o) {
  const ref = useRef(o);
  ref.current = o;
  useEffect(() => watchTalk(() => ref.current), []);
}
const link = (P) => ({ border: "none", background: "transparent", color: P.accent, fontSize: 12.5, fontWeight: 700, minHeight: 34, padding: "4px 2px", textDecoration: "underline", textUnderlineOffset: 3, fontFamily: "inherit", cursor: "pointer" });
// q：チャットの行。last：いちばん新しい返事待ちか（前の物は「返事待ち」だけ出す）。onTry・onDrop：「CPUと構築する」用
export function HoldNote({ P, q, last = true, opts = {}, onTry = () => pumpTalk(opts, "all"), onDrop = () => dropHeld(q.id) }) {
  const [open, setOpen] = useState(false);
  const [short, long] = holdWhy(q.hold && q.hold.why);
  if (!last)
    return (
      <div data-hold="1" style={{ alignSelf: "flex-end", fontSize: 11.5, color: P.sub, marginTop: -4 }}>
        返事待ち
        <button onClick={onDrop} aria-label="この言葉を取り消す" style={{ ...link(P), color: P.sub, fontWeight: 400, fontSize: 11.5, marginLeft: 8 }}>取り消す</button>
      </div>
    );
  return (
    <div data-hold="1" role="status" style={{ alignSelf: "flex-start", maxWidth: "88%", boxSizing: "border-box", padding: "8px 12px", borderRadius: 12, border: `1px dashed ${P.line}`, color: P.sub, fontSize: 12.5, lineHeight: 1.55 }}>
      {HOLD_SAY}
      <div>理由：{short}</div>
      {open && <div style={{ marginTop: 4, color: P.text }}>{long}送った言葉は残してあります。まだ何も覚えていません。</div>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0 14px" }}>
        <button onClick={onTry} style={link(P)}>いま試す</button>
        <button onClick={() => setOpen(!open)} aria-expanded={open} style={link(P)}>{open ? "とじる" : "くわしく"}</button>
        <button onClick={onDrop} style={{ ...link(P), color: P.sub, fontWeight: 400 }}>取り消す</button>
      </div>
    </div>
  );
}
