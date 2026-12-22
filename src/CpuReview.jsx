// 対戦後の振り返り（担当 cpurl。2026-12-22〜）：ターンごとに、その時の盤面（CPUの手札・マナ・場・シールド、相手の場）をスクショのように並べ、
// CPUの考え（狙い・計画・候補と試し打ちの勝率・した事）を出す。ターンごとにアドバイスや「なぜ？」を送って話し合える（cpu.js の discussTurn）。
// 「あとでにする」で「あとで答える」にためられる（stockReview）。データは cpuReview.js。
import React, { useState } from "react";
import { palette } from "./cards.jsx";
import { reviewOf, latestReview, thinkOf, actText, reviewOn, setReviewOn } from "./cpuReview.js";
import { discussTurn, stockReview } from "./cpu.js";

const sn = (n) => String(n || "").split("／")[0];

function Chip({ P, c, dim, sub }) {
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", maxWidth: 110, padding: "4px 7px", borderRadius: 7, border: `1px solid ${P.line}`, background: dim ? "transparent" : P.bg, opacity: dim ? 0.6 : 1, fontSize: 11.5, lineHeight: 1.3 }}>
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c}</span>
      {sub ? <span style={{ fontSize: 10, color: P.sub }}>{sub}</span> : null}
    </span>
  );
}
function Row({ P, label, children }) {
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "flex-start", marginTop: 5 }}>
      <span style={{ flexShrink: 0, width: 54, fontSize: 11, color: P.sub, paddingTop: 4 }}>{label}</span>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", gap: 4 }}>{children}</div>
    </div>
  );
}
// その時の盤面（スクショのかわり）
export function Board({ P, s }) {
  if (!s) return <div style={{ fontSize: 12, color: P.sub }}>このターンの盤面は残っていません。</div>;
  const none = <span style={{ fontSize: 11.5, color: P.sub, paddingTop: 4 }}>なし</span>;
  return (
    <div style={{ padding: "8px 9px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}` }}>
      <div style={{ display: "flex", gap: 10, fontSize: 12, fontWeight: 700 }}>
        <span>シールド CPU {s.sh ?? "?"}・あなた {s.osh ?? "?"}</span>
        <span>マナ {s.mana ?? "?"}{s.free != null ? `（使える${s.free}）` : ""}</span>
      </div>
      <Row P={P} label="あなたの場">{(s.ob || []).length ? s.ob.map((b, i) => <Chip key={i} P={P} c={sn(b.n)} dim={b.tap} sub={`${b.p || 0}${b.blk ? "・ブロッカー" : ""}${b.tap ? "・タップ" : ""}`} />) : none}</Row>
      <Row P={P} label="CPUの場">{(s.bz || []).length ? s.bz.map((b, i) => <Chip key={i} P={P} c={sn(b.n)} dim={b.tap} sub={`${b.p || 0}${b.blk ? "・ブロッカー" : ""}${b.sick ? "・召喚酔い" : ""}${b.tap ? "・タップ" : ""}`} />) : none}</Row>
      <Row P={P} label="CPUの手札">{(s.hand || []).length ? s.hand.map((h, i) => <Chip key={i} P={P} c={sn(h.n)} sub={h.k != null ? `コスト${h.k}` : ""} />) : none}</Row>
    </div>
  );
}

export function ReviewSwitch({ style = {} }) {
  const P = palette();
  const [on, setOn] = useState(() => reviewOn());
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, ...style }}>
      <div style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
        <div style={{ fontSize: 13, fontWeight: 700 }}>対戦後の振り返り：{on ? "オン" : "オフ"}</div>
        <div style={{ fontSize: 11, color: P.sub }}>{on ? "CPUと対戦が終わったら、ターンごとのCPUの考えと盤面を出します" : "対戦後に振り返りを出しません（「あとで答える」からは見られます）"}</div>
      </div>
      <button role="switch" aria-checked={on} aria-label="対戦後の振り返り" onClick={() => setOn(setReviewOn(!on))} style={{ flexShrink: 0, position: "relative", width: 52, height: 30, borderRadius: 15, border: "none", padding: 0, background: on ? P.accent : P.line, cursor: "pointer" }}>
        <span style={{ position: "absolute", top: 3, left: on ? 25 : 3, width: 24, height: 24, borderRadius: 12, background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.3)" }} />
      </button>
    </div>
  );
}

// id：振り返りの id（なければいちばん新しい対戦）。keys・meKeys・cards・cardAttr は教える（teachCpu）と同じ
export default function CpuReview({ id = "", onClose, keys = [], meKeys = [], cards = [], cardAttr = null }) {
  const P = palette();
  const G = (id && reviewOf(id)) || latestReview();
  const th = thinkOf(G);
  const [ti, setTi] = useState(0);
  const [txt, setTxt] = useState("");
  const [talk, setTalk] = useState({}); // ターンごとの話し合い { t: [{ who, t }] }
  const [stocked, setStocked] = useState(false);
  const turns = (G && G.turns) || [];
  const T = turns[Math.min(ti, Math.max(0, turns.length - 1))];
  const send = () => {
    const t = txt.trim();
    if (!t || !T) return;
    const reply = discussTurn(G, T, th[T.t] || [], t, { keys, meKeys, cards, attr: cardAttr });
    setTalk((o) => ({ ...o, [T.t]: [...(o[T.t] || []), { who: "you", t }, { who: "cpu", t: reply || "考えているよ。答えはチャットにも出るね。" }] }));
    setTxt("");
  };
  const stock = () => {
    if (G && stockReview(G, keys)) setStocked(true);
    onClose && onClose();
  };
  const ths = T ? th[T.t] || [] : [];
  const aim = ths.filter((e) => e.aim).slice(-1)[0];
  const picks = ths.filter((e) => e.cands && e.cands.length > 1);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 130, background: "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 520, height: "86vh", background: P.bg, color: P.text, borderRadius: "16px 16px 0 0", display: "flex", flexDirection: "column", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", borderBottom: `1px solid ${P.line}` }}>
          <b style={{ flex: 1, fontSize: 15 }}>対戦の振り返り{G && G.end ? `（CPUの${G.cpuWin ? "勝ち" : "負け"}）` : ""}</b>
          {G && !stocked && (
            <button onClick={stock} style={{ padding: "5px 10px", borderRadius: 14, border: `1px solid ${P.accent}`, background: "transparent", color: P.accent, fontSize: 12, fontFamily: "inherit" }}>
              あとでにする
            </button>
          )}
          <button onClick={onClose} style={{ padding: "5px 12px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.text, fontSize: 12, fontFamily: "inherit" }}>
            閉じる
          </button>
        </div>
        {!turns.length ? (
          <div style={{ padding: 20, fontSize: 13, color: P.sub, lineHeight: 1.7 }}>この対戦のCPUの考えは残っていませんでした。</div>
        ) : (
          <>
            <div style={{ display: "flex", gap: 6, overflowX: "auto", padding: "8px 12px", borderBottom: `1px solid ${P.line}` }}>
              {turns.map((x, i) => (
                <button key={i} onClick={() => setTi(i)} aria-label={`${x.t}ターン目`} style={{ flexShrink: 0, padding: "5px 11px", borderRadius: 14, border: `1.5px solid ${P.accent}`, background: i === ti ? P.accent : "transparent", color: i === ti ? "#fff" : P.accent, fontSize: 12.5, fontFamily: "inherit" }}>
                  {x.t}ターン目{(talk[x.t] || []).length ? "・話した" : ""}
                </button>
              ))}
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "10px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
              <Board P={P} s={T.snap} />
              <div style={{ padding: "8px 10px", borderRadius: 10, border: `1px solid ${P.line}`, fontSize: 13, lineHeight: 1.6 }}>
                <div style={{ fontSize: 11, color: P.sub }}>CPUの考え</div>
                {aim ? <div>狙い：<b>{aim.aim.text}</b>{aim.aim.why ? `（${aim.aim.why}）` : ""}{(aim.aim.plan || []).length ? <div style={{ fontSize: 12, color: P.sub }}>計画：{aim.aim.plan.join(" → ")}</div> : null}</div> : null}
                {picks.map((e, i) => (
                  <div key={i} style={{ marginTop: 4 }}>
                    {{ charge: "マナ", use: "使うカード", atk: "攻撃" }[e.kind] || e.kind}：{e.cands.map((c) => `${c.label} ${c.rate}%`).join("・")} → <b>{e.pick}</b>
                  </div>
                ))}
                <div style={{ marginTop: 4 }}>した事：{(T.acts || []).length ? T.acts.map(actText).join("、") : "なし"}</div>
              </div>
              {(talk[T.t] || []).map((m, i) => (
                <div key={i} style={{ alignSelf: m.who === "you" ? "flex-end" : "flex-start", maxWidth: "88%", padding: "7px 10px", borderRadius: 12, background: m.who === "you" ? P.accent : P.card, color: m.who === "you" ? "#fff" : P.text, fontSize: 13, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>
                  {m.t}
                </div>
              ))}
            </div>
            <form onSubmit={(e) => (e.preventDefault(), send())} style={{ display: "flex", gap: 6, padding: "8px 12px", borderTop: `1px solid ${P.line}` }}>
              <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={`${T.t}ターン目へのアドバイス・「なぜ？」`} aria-label="このターンへのアドバイス" style={{ flex: 1, minWidth: 0, padding: "9px 12px", borderRadius: 18, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 16, fontFamily: "inherit" }} />
              <button type="submit" disabled={!txt.trim()} style={{ padding: "8px 14px", borderRadius: 18, border: "none", background: txt.trim() ? P.accent : P.line, color: "#fff", fontSize: 13, fontFamily: "inherit" }}>
                送る
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
