// 決めた盤面から始める対戦の入れ物（2026-12-26）：好きな盤面で練習（一覧・作る画面）と、リプレイの途中からの対戦。
// 盤面の作り方は src/startScene.js、並べる画面は src/BoardEdit.jsx、対戦の画面はいつもの SoloPlay（DeckAnalysis の中）
import React, { useEffect, useMemo, useState } from "react";
import { OnBack } from "./PageBox.jsx";
import { palette, useCards, useCardText, findCard, LazyFallback, importRetry } from "./cards.jsx";
import { askBox } from "./askBox.jsx";
import { loadBoards, editBoards, listReplays } from "./cpuReplay.js";
import { splitScene, sceneFromBoard, blankBoard, deckRows } from "./startScene.js";
import { loadKeep } from "./cpuKeep.js";
import { askStart, allDecks } from "./sceneGo.js";
import { btn } from "./DeckPick.jsx";
const DeckAnalysis = React.lazy(() => importRetry(() => import("./DeckAnalysis.jsx")));
const BoardEdit = React.lazy(() => importRetry(() => import("./BoardEdit.jsx")));
const CpuReplay = React.lazy(() => importRetry(() => import("./CpuReplay.jsx")));

const placed = (b) => ["me", "cpu"].some((w) => ["hand", "battle", "mana", "shield", "grave", "abyss", "top"].some((z) => (b[w][z] || []).length));
const stamp = () => { const d = new Date(), p = (x) => String(x).padStart(2, "0"); return `盤面 ${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`; };

export default function SceneHost({ run = null, onRun, onClose }) {
  const P = palette();
  const { db } = useCards(true);
  const text = useCardText(true); // 効果文がそろってから始める（始めた時から能力が働くように）
  const [list, setList] = useState(null);
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState("");
  const [rep, setRep] = useState(null); // 終わったあとに戻るリプレイ { list, start }
  useEffect(() => { let on = true; loadBoards().then((l) => on && setList(l)); return () => { on = false; }; }, []);
  const save = async (b) => {
    if (!b.id && !placed(b)) return b; // 何も置いていない新しい盤面は残さない
    const x = { ...b, id: b.id || "bd" + Date.now().toString(36), name: (b.name || "").trim() || stamp(), at: Date.now() };
    try { setList(await editBoards((l) => [x, ...l.filter((y) => y.id !== x.id)])); setMsg(""); } catch { setMsg("この端末に保存できませんでした"); }
    return x;
  };
  const start = async (b) => {
    if (!(await askStart())) return;
    const x = await save(b);
    setEdit(x);
    onRun(sceneFromBoard(x));
  };
  const drop = async (b) => { if (await askBox(`「${b.name}」を消しますか？`, { ok: "消す", danger: true })) try { setList(await editBoards((l) => l.filter((y) => y.id !== b.id))); } catch { setMsg("消せませんでした"); } };
  const end = async () => { // 対戦を閉じた：始めた所へ戻る
    const f = run.from || {};
    onRun(null);
    if (!f.rid) return;
    const [a, k] = await Promise.all([listReplays(), loadKeep().catch(() => null)]), l = a.filter((x) => x.end || !k || k.key !== x.key); // 続きからできる対戦は出さない（一覧と同じ）
    if (l.some((m) => m.id === f.rid)) setRep({ list: l, start: { id: f.rid, i: f.i } }); else onClose();
  };
  const go = useMemo(() => (run && db ? { rows: deckRows(run.me.deck, (n) => findCard(db, n)), scene: splitScene(run) } : null), [run, db]);
  if (run) {
    if (!go || !text.ready) return <Wait P={P} t={text.error ? "カードの効果を読み込めませんでした。電波のよい所で開き直してください" : "カードを読み込んでいます…"} onClose={() => onRun(null)} />;
    return (
      <React.Suspense fallback={<LazyFallback />}>
        <DeckAnalysis rows={go.rows} initialTab="solo" cpuStart scene={go.scene} title={run.me.deck.name || "デッキ"} deckId={run.me.deck.id || ""} onClose={end} />
      </React.Suspense>
    );
  }
  if (rep) return <React.Suspense fallback={<LazyFallback />}><CpuReplay list={rep.list} onList={(f) => setRep((r) => ({ ...r, list: typeof f === "function" ? f(r.list) : f }))} start={rep.start} onClose={onClose} /></React.Suspense>;
  if (edit && db) return <React.Suspense fallback={<LazyFallback />}><BoardEdit P={P} db={db} board={edit} msg={msg} onStart={start} onBack={async (b) => { await save(b); setEdit(null); }} /></React.Suspense>;
  const decks = allDecks();
  const fresh = () => { let mine = null; try { const id = localStorage.getItem("dmlog_cpu_mydeck"); mine = decks.find((d) => d.id === id); } catch { mine = null; } const d = mine || decks[0]; setEdit(blankBoard(d, d)); };
  return (
    <div data-scene="list" style={{ color: P.text }}>
      <div style={{ fontSize: 17, fontWeight: 800, margin: "2px 4px 4px" }}>好きな盤面で練習</div>
      <div style={{ fontSize: 12.5, color: P.sub, lineHeight: 1.7, margin: "0 4px 10px" }}>お互いの場・手札・マナを並べて、そこから始めます。対戦の記録やCPUの学習には入りません。</div>
      {msg && <div role="alert" style={{ fontSize: 12.5, color: P.accent, margin: "0 4px 8px" }}>{msg}</div>}
      {decks.length ? <button data-scene="new" onClick={fresh} style={btn(P, true, { width: "100%", minHeight: 50, fontSize: 15, marginBottom: 12 })}>新しい盤面を作る</button> : <div style={{ fontSize: 13, margin: 4 }}>先に「デッキ作成」でデッキを作ってください。</div>}
      {(list || []).map((b) => (
        <div key={b.id} data-scene="row" style={{ display: "flex", alignItems: "stretch", marginBottom: 8, border: `1px solid ${P.line}`, borderRadius: 12, background: P.card, overflow: "hidden" }}>
          <button onClick={() => setEdit(b)} style={{ flex: 1, minWidth: 0, minHeight: 64, textAlign: "left", padding: "8px 12px", border: "none", background: "transparent", color: P.text, fontFamily: "inherit", cursor: "pointer" }}>
            <b style={{ display: "block", fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.name}</b>
            <span style={{ display: "block", fontSize: 12, color: P.sub, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.me.deck.name} 対 {b.cpu.deck.name}</span>
            <span style={{ display: "block", fontSize: 12, color: P.sub }}>{b.who === "me" ? "あなた" : "相手"}の{b[b.who].turn}ターン目{b.idle ? "・相手は何もしない" : ""}</span>
          </button>
          <button aria-label={`「${b.name}」を消す`} onClick={() => drop(b)} style={{ width: 56, border: "none", background: "transparent", color: P.sub, fontSize: 12.5, fontFamily: "inherit", cursor: "pointer" }}>消す</button>
        </div>
      ))}
    </div>
  );
}
const Wait = ({ P, t, onClose }) => (
  <div style={{ position: "fixed", inset: 0, zIndex: 300, background: P.bg, color: P.text, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 24, textAlign: "center" }}>
    <OnBack f={onClose} />
    <div style={{ fontSize: 14, lineHeight: 1.7 }}>{t}</div>
    <button onClick={onClose} style={btn(P)}>やめる</button>
  </div>
);
