// 12-25：公開・回収されたカードを見せる画面。ブレイクされたシールドの画面と同じ見せ方で、中央に大きく並べ、能力の文を横（縦画面は下）に出す。
// 相手が見せたカードの確認・自分が見るカード（相手の手札・シールドなど）・ガチンコ・ジャッジなどで使う。何を見せるか・押した後の処理は SoloPlay が決める
import React, { useState } from "react";
import { CardImage } from "./cards.jsx";
import { ChooseBar } from "./DuelBoard.jsx";
import KwText from "./KwText.jsx";

// 並べる1枚の幅。n 枚が W×H に、下の字（26px）も入れて送らずに収まる一番大きい幅。小さくても low まで
export const showW = (n, W, H, max, low = 76) => {
  for (let w = max; w > low; w -= 2) { const per = Math.floor((W + 14) / (w + 14)); if (per >= 1 && Math.ceil(n / per) * (w * 1.4 + 38) <= H) return w; }
  return low;
};

// cards：{ k, c, n, img, tag 下の字, good 字の色（true＝緑・false＝赤） }（c が無い時は裏向き）
// btns：下のボタン。関数なら、いま見ているカードを渡す。log：カードの下に出す「相手がした処理」。help：「？」で出す説明
export function ShowTray({ cards, title, sub = "", help = "", log = null, tall, vp, info, back, btns, onZoom, style, name = "show" }) {
  const [at, setAt] = useState(null), [q, setQ] = useState(false);
  const f = cards.find((x) => x.k === at) || cards.find((x) => x.c) || cards[0], inf = f && f.c ? info(f.c) : null, many = cards.length > 1;
  const w = showW(cards.length, tall ? vp.w - 40 : vp.w * (inf ? 0.56 : 0.86) - 60, tall ? vp.h * (vp.h < 620 ? 0.36 : 0.46) : vp.h - 150, tall ? 250 : 208, tall ? 96 : 84);
  const zoom = (x) => x.c && onZoom({ c: x.c, n: x.n, img: x.img });
  return (
    <div data-showtray={cards.length} data-showname={name} style={{ position: "fixed", inset: 0, zIndex: 46, display: "flex", flexDirection: "column", gap: 8, boxSizing: "border-box", background: "rgba(6,9,20,.97)", color: "#fff", ...style }}>
      <div style={{ flexShrink: 0, position: "relative", textAlign: "center", padding: help ? "4px 48px 0" : "4px 10px 0", minHeight: 30 }}>
        <b style={{ color: "#ffd34d", fontSize: tall ? 15.5 : 17, lineHeight: 1.35 }}>{title}</b>
        {help && <button aria-label="説明" aria-expanded={q} onClick={() => setQ(!q)} style={{ position: "absolute", right: 8, top: 0, width: 34, height: 34, padding: 0, borderRadius: 17, border: "1px solid #6d7ba6", background: q ? "#2a3b78" : "transparent", color: "#cfd8f5", fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>？</button>}
        {(sub || (help && q)) && <div style={{ fontSize: 12, color: "#b9c6ea", lineHeight: 1.45 }}>{help && q ? help : sub}</div>}
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: tall ? "column" : "row", justifyContent: "center", gap: tall ? 10 : 16, padding: "0 8px" }}>
        <div style={{ flex: tall ? "0 1 auto" : many ? "1 1 0" : "0 0 auto", minWidth: 0, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", display: "flex", ...(tall ? { maxHeight: "62%" } : {}) }}>
          <div style={{ margin: "auto", padding: 6, display: "flex", flexWrap: "wrap", gap: 14, justifyContent: "center", alignItems: "flex-start" }}>
            {cards.map((x) => (
              <div key={x.k} style={{ width: w, textAlign: "center" }}>
                <button data-showcard={x.k} aria-pressed={many && f === x} aria-label={x.n || "裏向きのカード"} onClick={() => (many && f !== x ? setAt(x.k) : zoom(x))} style={{ display: "block", padding: 0, border: "none", background: "transparent", borderRadius: 6, cursor: "pointer", boxShadow: many && f === x ? "0 0 0 3px #ffd34d, 0 0 16px 3px rgba(255,211,77,.5)" : "0 0 0 1px rgba(159,176,220,.5)" }}>{x.c ? <CardImage card={x.c} name={x.n} img={x.img} width={w} /> : back(w)}</button>
                {x.tag && <div data-showtag={x.k} style={{ marginTop: 6, fontSize: 12, fontWeight: 700, lineHeight: 1.3, color: x.good === true ? "#8fe3a8" : x.good === false ? "#ffb0a0" : "#cfd8f5" }}>{x.tag}</div>}
              </div>
            ))}
          </div>
        </div>
        {(inf || (log && log.length > 0)) && (
          <div data-showtext={f && f.n} style={{ boxSizing: "border-box", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "9px 12px", borderRadius: 11, border: "1.5px solid #6f86cf", background: "#0f1838", fontSize: 13, lineHeight: 1.55, ...(tall ? { flex: "0 1 auto" } : { width: "36%", alignSelf: "center", maxHeight: "100%" }) }}>
            {log && log.length > 0 && <div data-rvlog="1" style={{ marginBottom: inf ? 8 : 0, paddingBottom: inf ? 7 : 0, borderBottom: inf ? "1px solid #33416e" : "none", fontSize: 12 }}><b style={{ color: "#ffb9a6" }}>相手がした処理</b>{log.map((l, i) => <div key={i}>・{l}</div>)}</div>}
            {inf && <><b style={{ fontSize: 15 }}>{f.n}</b> <button onClick={() => zoom(f)} style={{ marginLeft: 6, minHeight: 30, padding: "0 10px", borderRadius: 7, border: "1px solid #6d7ba6", background: "transparent", color: "#cfd8f5", fontSize: 11.5, fontFamily: "inherit" }}>大きく見る</button>
            <div style={{ fontSize: 11.5, color: "#b9c6ea" }}>{inf.sub}</div>
            <KwText key={f.n} text={inf.text || "能力はありません"} style={{ marginTop: 3 }} /></>}
          </div>
        )}
      </div>
      <ChooseBar btns={typeof btns === "function" ? btns(f) : btns} style={{ position: "relative", flexShrink: 0 }} />
    </div>
  );
}
