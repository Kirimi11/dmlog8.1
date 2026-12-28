import React from "react";
import { OnBack } from "../PageBox.jsx";
import { createPortal } from "react-dom";
import { monthSum } from "./monthSum.js";
// 案42：月のまとめを1枚の絵にする。出す先（X など）は本人が選ぶ。相手の名前は入れない
const FONT = "'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP','Yu Gothic',sans-serif";
const C = { bg: "#0b1330", card: "#142150", gold: "#f0c64a", text: "#ffffff", sub: "#a9b8e0", good: "#5b93ff", bar: "#2a3a72" };
function draw(s) {
  const W = 1080, P = 64, cv = document.createElement("canvas"), g = cv.getContext("2d");
  const rows = Math.max(1, s.mine.length) + Math.max(1, s.opp.length), medal = s.medals.some((m) => m[1]);
  const H = 490 + (medal ? 150 : 0) + rows * 78 + 2 * 96 + 60;
  cv.width = W; cv.height = H;
  const t = (x, y, v, px, col = C.text, al = "left", b = true, max) => { g.font = `${b ? "bold " : ""}${px}px ${FONT}`; g.fillStyle = col; g.textAlign = al; g.fillText(v, x, y, max); };
  const box = (x, y, w, h, col, r = 18) => { g.fillStyle = col; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); };
  const fit = (v, px, w) => { g.font = `bold ${px}px ${FONT}`; let x = String(v); if (g.measureText(x).width <= w) return x; while (x && g.measureText(x + "…").width > w) x = x.slice(0, -1); return x + "…"; };
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  g.fillStyle = C.gold; g.fillRect(0, 0, W, 10);
  t(P, 104, `${s.y}年${s.mo + 1}月のまとめ`, 56);
  t(W - P, 104, "DmLog", 36, C.gold, "right");
  box(P, 150, W - 2 * P, 300, C.card);
  t(P + 44, 210, "勝率", 32, C.sub);
  t(P + 44, 366, s.r == null ? "−" : `${s.r}%`, 150, C.gold);
  t(W - P - 44, 250, `${s.w}勝 ${s.l}敗${s.d ? ` ${s.d}分` : ""}`, 64, C.text, "right");
  t(W - P - 44, 312, `${s.n}戦・大会 ${s.events}回`, 34, C.sub, "right");
  const tr = (x) => (x.r == null ? "−" : `${x.r}%`);
  t(W - P - 44, 376, `先手 ${tr(s.first)}　後手 ${tr(s.second)}`, 34, C.sub, "right");
  box(P + 44, 404, W - 2 * P - 88, 14, C.bar, 7);
  if (s.r) box(P + 44, 404, Math.max(14, ((W - 2 * P - 88) * s.r) / 100), 14, C.good, 7);
  let y = 480;
  if (medal) {
    const w = (W - 2 * P - 3 * 18) / 4;
    s.medals.forEach(([n, c], i) => { const x = P + i * (w + 18); box(x, y, w, 128, C.card); t(x + w / 2, y + 44, n, 28, C.sub, "center"); t(x + w / 2, y + 104, c ? `${c}回` : "−", 48, c ? C.gold : C.sub, "center"); });
    y += 150;
  }
  const list = (title, l) => {
    y += 70; t(P, y, title, 34, C.sub); y += 26;
    if (!l.length) { t(P, y + 46, "記録なし", 32, C.sub); y += 78; }
    const mx = Math.max(1, ...l.map((x) => x.n));
    for (const x of l) {
      box(P, y + 62, W - 2 * P, 6, C.bar, 3); box(P, y + 62, Math.max(6, ((W - 2 * P) * x.n) / mx), 6, C.good, 3);
      t(P, y + 46, fit(x.name, 36, 560), 36);
      t(W - P - 130, y + 46, `${x.w}勝${x.l}敗${x.d ? `${x.d}分` : ""}`, 32, C.sub, "right");
      t(W - P, y + 46, x.r == null ? "−" : `${x.r}%`, 40, C.text, "right");
      y += 78;
    }
  };
  list("よく使ったデッキ", s.mine);
  list("よく当たったデッキ", s.opp);
  return new Promise((ok) => cv.toBlob(ok, "image/png"));
}
export function MonthCard({ month, matches, points, styles }) {
  const y = month.getFullYear(), mo = month.getMonth();
  const s = React.useMemo(() => monthSum(matches, points, y, mo), [matches, points, y, mo]);
  const [out, setOut] = React.useState(null);
  const [err, setErr] = React.useState(false);
  React.useEffect(() => () => { if (out) URL.revokeObjectURL(out.url); }, [out]);
  if (!s.n) return null;
  const make = async () => {
    setErr(false);
    try {
      const b = await draw(s), name = `DmLog_${y}-${String(mo + 1).padStart(2, "0")}.png`;
      setOut({ url: URL.createObjectURL(b), file: new File([b], name, { type: "image/png" }), name });
    } catch { setErr(true); }
  };
  const share = out && navigator.canShare && navigator.canShare({ files: [out.file] });
  const btn = { flex: 1, minHeight: 46, borderRadius: 8, border: "none", fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" };
  return (
    <>
      <button onClick={make} style={{ ...styles.addMatchToTournamentBtn, minHeight: 44, margin: "10px 0" }}>{mo + 1}月のまとめを絵にする</button>
      {err && <div role="alert" style={styles.hintText}>絵を作れませんでした。もう一度押してください。</div>}
      {out && createPortal(
        <div role="dialog" aria-label="月のまとめの絵" onClick={() => setOut(null)} style={{ position: "fixed", inset: 0, zIndex: 300, background: "#070a14", display: "flex", flexDirection: "column", gap: 10, padding: "calc(env(safe-area-inset-top) + 12px) calc(env(safe-area-inset-right) + 12px) calc(env(safe-area-inset-bottom) + 12px) calc(env(safe-area-inset-left) + 12px)" }}>
          <OnBack f={() => setOut(null)} />
          <div style={{ flex: 1, minHeight: 0, display: "flex", justifyContent: "center", alignItems: "center" }}>
            <img src={out.url} alt={`${y}年${mo + 1}月のまとめ`} onClick={(e) => e.stopPropagation()} style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 6 }} />
          </div>
          <div style={{ color: "#ddd", fontSize: 12, textAlign: "center" }}>相手の名前は入っていません。長押しでも保存できます</div>
          <div onClick={(e) => e.stopPropagation()} style={{ display: "flex", gap: 8, width: "100%", maxWidth: 540, margin: "0 auto" }}>
            {share ? <button onClick={() => navigator.share({ files: [out.file] }).catch(() => {})} style={{ ...btn, background: "#4277e0", color: "#fff" }}>保存・共有</button> : <a href={out.url} download={out.name} style={{ ...btn, background: "#4277e0", color: "#fff" }}>保存する</a>}
            <button onClick={() => setOut(null)} style={{ ...btn, background: "#fff", color: "#333" }}>閉じる</button>
          </div>
        </div>, document.body)}
    </>
  );
}
