// CPUと対戦：途中の対戦が残っていれば「続きから」か「新しく」かを選ぶ画面（2026-12-24 ユーザーの依頼）。
// 覚え方・戻し方は src/cpuKeep.js。選んだあとは、いつもの対戦の画面（SoloPlay.jsx）
import React, { useEffect, useState } from "react";
import SoloPlay, { KEEP_VER, KEEP_NAMES } from "./SoloPlay.jsx";
import { loadCards, loadCardText, findCard, palette } from "./cards.jsx";
import { pickKeep, dropKeep, revive } from "./cpuKeep.js";
import ReplayBtn from "./CpuReplayBtn.jsx";
import { RAND_NAME } from "./cpuRandom.js";

// 続きを始めた時に画面が落ちたら、こわれた保存を消して、新しく始められるようにする
class Guard extends React.Component {
  constructor(p) { super(p); this.state = { bad: false }; }
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e) { console.error("resume", e); this.props.onBad(); }
  render() { return this.state.bad ? null : this.props.children; }
}
const when = (at) => {
  const d = new Date(at), n = new Date(), p = (x) => String(x).padStart(2, "0");
  return `${d.toDateString() === n.toDateString() ? "今日" : `${d.getMonth() + 1}月${d.getDate()}日`} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export default function CpuResume(props) {
  const [sv, setSv] = useState(undefined); // undefined＝調べている／null＝なし／途中の対戦
  const [on, setOn] = useState(null); // 続きから始めた対戦 { boot, rows, info, off：デッキを選び直した }
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    pickKeep(KEEP_VER, KEEP_NAMES).then((x) => alive && setSv(x ? { ...x.v, moved: x.moved } : null));
    return () => { alive = false; };
  }, []);
  const same = !!sv && sv.moved !== null; // 続けられる（moved：アプリが新しくなったので、少し前の落ち着いた所から）
  const bad = (t) => { dropKeep(); setOn(null); setSv(null); setNote(t); };
  const resume = async () => {
    setBusy(true);
    try {
      const db = await loadCards();
      await loadCardText();
      const rows = sv.info.rows.map((x) => ({ ...x, c: findCard(db, x.n) }));
      if (rows.some((x) => !x.c)) throw new Error("カードがありません");
      const boot = revive(sv);
      const known = (props.deckChoices || []).some((d) => d.id === sv.info.deckId);
      if (known && props.onPickDeck && props.deckId !== sv.info.deckId) props.onPickDeck(sv.info.deckId);
      if (props.onTitle) props.onTitle(sv.info.deckName || "デッキ");
      setOn({ boot, rows, info: sv.info });
    } catch (e) {
      console.error("resume", e);
      bad("前の対戦の続きを読み込めませんでした。新しく始めてください。");
    }
    setBusy(false);
  };
  // 自分で参加するCSの試合（csMatch.jsx）：同じ試合の途中が残っていれば、聞かずに続きから。なければ始める
  const cs = props.scene && props.scene.cs, mineCs = cs && sv && same && sv.info.scene && sv.info.scene.cs && sv.info.scene.cs.id === cs.id;
  useEffect(() => { if (mineCs && !on && !busy) resume(); }, [mineCs]); // eslint-disable-line react-hooks/exhaustive-deps
  // 続きから始めた対戦は、その時のデッキのまま（あとで直したデッキに入れかわらない）。待合画面でデッキを選び直したら、いつもどおり
  if (cs && !on && (sv === undefined || mineCs)) return null;
  if (props.scene && !on) return <SoloPlay {...props} />; // 決めた盤面から始める（SceneHost.jsx）：途中の対戦は、始める前に聞いてある
  let p = props;
  if (on && !on.off) {
    const back = () => (props.onTitle && props.onTitle(""), 0) || setOn((o) => (o ? { ...o, off: true } : o));
    p = { ...props, rows: on.rows, deckId: on.info.deckId, deckName: on.info.deckName, deckVer: on.info.deckVer, keepBoot: on.boot, scene: on.info.scene || null, onPickDeck: props.onPickDeck && ((id) => (back(), props.onPickDeck(id))), onEditDeck: props.onEditDeck && ((id) => (back(), props.onEditDeck(id))) };
  } else if (on) p = { ...props, keepBoot: on.boot, scene: on.info.scene || null };
  if (on) return <Guard key="keep" onBad={() => bad("前の対戦の続きを開けませんでした。新しく始めてください。")}><SoloPlay {...p} /></Guard>;
  if (sv === null && !note) return <SoloPlay {...props} />;
  const P = palette();
  const btn = (main) => ({ width: "100%", padding: "15px 0", borderRadius: 12, fontSize: 16, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", border: `1px solid ${main ? P.accent : P.line}`, background: main ? P.accent : P.card, color: main ? "#fff" : P.text });
  const fresh = () => { setSv(null); setNote(""); }; // 前の対戦は、新しい対戦が始まった時に消える（始めずに戻れば、まだ続けられる）
  const i = sv && sv.info;
  const job = (() => { try { const j = JSON.parse(sv.ls.dmlog_cpu_job); return j.rand ? RAND_NAME : j.deckName.replace(/^CPU：/, ""); } catch { return ""; } })();
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 40, background: `radial-gradient(ellipse at 50% 18%, ${P.card} 0%, ${P.bg} 70%)`, color: P.text, display: "flex", flexDirection: "column", alignItems: "center", padding: "calc(env(safe-area-inset-top, 0px) + 12px) 16px 24px", boxSizing: "border-box", overflowY: "auto" }}>
      <div style={{ width: "100%", maxWidth: 520, display: "flex", alignItems: "center", gap: 8 }}>
        <button onClick={props.onExit} style={{ ...btn(false), width: 72, padding: "9px 0", fontSize: 13 }}>もどる</button>
        <b style={{ flex: 1, textAlign: "center", fontSize: 17, letterSpacing: ".1em" }}>CPUと対戦</b>
        <span style={{ width: 72 }} />
      </div>
      {(sv || note) && (
        <div style={{ flex: 1, width: "100%", maxWidth: 360, display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
          {note ? (
            <div style={{ fontSize: 14, lineHeight: 1.7, textAlign: "center" }}>{note}</div>
          ) : (
            <>
              <b style={{ fontSize: 18, textAlign: "center" }}>途中の{i.scene ? (i.scene.cs ? "CSの試合" : "練習") : "対戦"}があります</b>
              <div style={{ background: P.card, border: `1px solid ${P.line}`, borderRadius: 12, padding: "14px 16px", fontSize: 13.5, lineHeight: 1.8 }}>
                <div>あなた：<b>{i.deckName || "デッキ"}</b></div>
                {job && <div>CPU：<b>{job}</b></div>}
                <div>{i.turn}ターン目・{i.me ? "あなたの番" : "CPUの番"}・シールド {i.sh}{i.osh != null ? ` 対 ${i.osh}` : ""}</div>
                <div style={{ color: P.sub, fontSize: 12 }}>{when(sv.at)} まで</div>
              </div>
              {!same && <div style={{ fontSize: 13, lineHeight: 1.7, textAlign: "center" }}>アプリの対戦のしくみが大きく変わったので、この対戦の続きはできません。新しく始めてください。</div>}
              {sv.moved && <div style={{ fontSize: 13, lineHeight: 1.7, textAlign: "center" }}>アプリが新しくなりました。効果や攻撃が動いていなかった、いちばん新しい所から続けます。</div>}
            </>
          )}
          {sv && same && !note && <button onClick={resume} disabled={busy} style={{ ...btn(true), opacity: busy ? 0.6 : 1 }}>{busy ? "読み込み中…" : "続きから"}</button>}
          <button onClick={fresh} disabled={busy} style={btn(!same || !!note)}>新しく始める</button>
          <ReplayBtn />
        </div>
      )}
    </div>
  );
}
