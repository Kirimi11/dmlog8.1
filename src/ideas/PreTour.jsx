import React from "react";
import { createPortal } from "react-dom";
import { useCards, useCardText, findCard } from "../cards.jsx";
import { preRows, totalRate, guardCards } from "./preTour.js";
// 案48：大会前の1枚まとめ（多そうな相手・使うデッキの相性・気をつけるカード）
export function PreTour({ decks, dist, matches, rate, listOf, practiceOf, onPractice, styles, colors, style }) {
  const [open, setOpen] = React.useState(false);
  if (!decks.length || !dist.length) return null;
  return (
    <>
      <button onClick={() => setOpen(true)} style={{ ...styles.chip, minHeight: 36, whiteSpace: "nowrap", ...style }}>大会前のまとめ</button>
      {open && <Sheet {...{ decks, dist, matches, rate, listOf, practiceOf, styles, colors }} onPractice={(d) => (setOpen(false), onPractice(d))} onClose={() => setOpen(false)} />}
    </>
  );
}
const wl = (r) => (r.w + r.l ? `${r.w}勝${r.l}敗` : "");
function Sheet({ decks, dist, matches, rate, listOf, practiceOf, onPractice, onClose, styles, colors }) {
  const [my, setMy] = React.useState(decks[0]);
  const { db } = useCards(true), text = useCardText(true);
  const rows = React.useMemo(() => preRows({ dist, matches, my, rate }), [dist, matches, my, rate]);
  const total = totalRate({ dist, my, rate });
  const guard = (name) => {
    const l = db && text.ready && listOf(name);
    return l ? guardCards(l, (n) => { const c = findCard(db, n); return c ? [c, ...(c.b || [])].map((f) => f.e || "").join("\n") : ""; }).slice(0, 4) : [];
  };
  const line = `1px solid ${colors.line}`, col = (r) => (r >= 50 ? colors.good : colors.bad);
  return createPortal(
    <div style={styles.modalOverlay} onClick={onClose}>
      <div role="dialog" aria-label="大会前のまとめ" style={{ ...styles.modal, color: colors.text }} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <span style={styles.modalTitle}>大会前のまとめ</span>
          <button onClick={onClose} aria-label="閉じる" style={{ ...styles.closeBtn, fontSize: 18, minWidth: 40, minHeight: 40 }}>✕</button>
        </div>
        <label style={{ ...styles.fieldLabel, marginTop: 0 }} htmlFor="pre-my">使うデッキ</label>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <select id="pre-my" value={my} onChange={(e) => setMy(e.target.value)} style={{ ...styles.input, flex: 1, minWidth: 0, fontSize: 16 }}>
            {decks.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          {total != null && <span style={{ textAlign: "right", fontSize: 11, color: colors.sub }}>勝率の見込み<b style={{ display: "block", fontSize: 24, lineHeight: 1.1, color: col(total) }}>{Math.round(total)}%</b></span>}
        </div>
        <div style={{ ...styles.fieldLabel, marginTop: 14 }}>多そうな相手</div>
        {rows.map((r) => {
          const g = guard(r.name), p = practiceOf && practiceOf(r.name), mine = wl(r);
          return (
            <div key={r.name} data-pre="row" style={{ borderTop: line, padding: "9px 0", fontSize: 12.5, lineHeight: 1.65, color: colors.sub }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <b style={{ flex: 1, minWidth: 0, fontSize: 15, color: colors.text }}>{r.name}</b>
                <span>{Math.round(r.share * 100)}%くらい</span>
                <b style={{ width: 48, textAlign: "right", fontSize: 17, color: col(r.rate) }}>{Math.round(r.rate)}%</b>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ flex: 1, minWidth: 0 }}>{mine ? `このデッキで${mine}${wl(r.first) ? `・先手${wl(r.first)}` : ""}${wl(r.second) ? `・後手${wl(r.second)}` : ""}` : "このデッキでの記録はまだありません"}</span>
                {p && <button onClick={() => onPractice(p)} style={{ ...styles.chip, minHeight: 34, whiteSpace: "nowrap" }}>CPUと練習</button>}
              </div>
              {g.length > 0 && <div>気をつけるカード：<span style={{ color: colors.text }}>{g.map((x) => `《${x.n.split("／")[0]}》${x.q}枚`).join("、")}</span></div>}
              {r.keys.length > 0 && <div>記録したカード：<span style={{ color: colors.text }}>{r.keys.map((n) => `《${n.split("／")[0]}》`).join("、")}</span></div>}
              {r.why.length > 0 && <div>負けた理由で多い物：<span style={{ color: colors.text }}>{r.why.join("、")}</span></div>}
            </div>
          );
        })}
        <div style={{ ...styles.hintText, borderTop: line, paddingTop: 8 }}>右の数字は、このデッキの勝率の見込みです。記録が少ない相手は、デッキの地力から見込みます。気をつけるカードは、今週の入賞リストにあるS・トリガーやG・ストライク、攻撃の時に出るカードです。</div>
      </div>
    </div>, document.body);
}
