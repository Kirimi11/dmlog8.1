// CPU対戦のリプレイの画面（2026-12-24）：覚えた対戦の一覧と、止める・1つ進む・1つ戻る・早送り。データは src/cpuReplay.js
// 見せるだけ：効果の処理は動かさず、書いてある盤面を順に並べる。記録・途中の対戦には触らない
import React, { useEffect, useMemo, useRef, useState } from "react";
import { OnBack } from "./PageBox.jsx";
import { askBox } from "./askBox.jsx";
import { createPortal } from "react-dom";
import { palette, useCards, findCard, CardImage, CardZoom } from "./cards.jsx";
import { loadReplay, openReplay, favReplay, dropReplay, cardOf, thinkText, effOpen, MAX_KEEP, MAX_FAV } from "./cpuReplay.js";
import { plEffects } from "./plEff.js";
import { EffTags, EffDetail } from "./EffTags.jsx";
import { sceneFromReplay, seenNames, deckFit, turnsPoints } from "./startScene.js";
import { askStart, openScene } from "./sceneGo.js";
import DeckPick, { PickPage } from "./DeckPick.jsx";
import { labOn } from "./cpuLock.js";
import { loadOdd, canOdd, markOdd, unmarkOdd, exportOdd } from "./cpuOdd.js";

export const REASON = { direct: "とどめ", deckout: "山札切れ", bothdeck: "お互いの山札が同時になくなった", time: "時間切れ", oppdeckout: "相手の山札切れ", resign: "投了", oppresign: "相手の投了", effect: "カードの効果", oppeffect: "相手のカードの効果", efflose: "カードの効果", oppefflose: "相手のカードの効果" };
const day = (at) => { const d = new Date(at), p = (x) => String(x).padStart(2, "0"); return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const foe = (m) => (m.vs ? "相手" : "CPU");
const SPEED = [1300, 400]; // 1手を見せる長さ（ふつう・早送り）
const HOT = "#f0a020";
export const btnOf = (P, on, o) => ({ minHeight: 44, padding: "0 12px", borderRadius: 10, fontSize: 13, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", border: `1px solid ${on ? P.accent : P.line}`, background: on ? P.accent : P.card, color: on ? "#fff" : P.text, ...o });
const safe = "env(safe-area-inset-";

export default function CpuReplay({ list, onList, onClose, start = null /* 開いた時に見せる手 { id, i } */ }) {
  const P = palette();
  const { db } = useCards(true);
  const [on, setOn] = useState(null); // 見ている対戦 { m, R }
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [odd, setOdd] = useState([]); // 「これは変」にした手
  const [oddView, setOddView] = useState(false);
  useEffect(() => { let alive = true; loadOdd().then((l) => alive && setOdd(l)); return () => { alive = false; }; }, []);
  useEffect(() => { const m = start && list.find((x) => x.id === start.id); if (m) open(m, start.i); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const back = () => (on ? setOn(null) : oddView ? setOddView(false) : onClose());
  const open = async (m, i = 0) => {
    setBusy(m.id);
    setMsg("");
    try {
      const R = openReplay(await loadReplay(m.id));
      if (!R.steps.length) throw new Error("空");
      setOn({ m, R, i });
    } catch {
      setMsg("このリプレイは開けませんでした");
    }
    setBusy("");
  };
  const fav = async (m) => {
    try { const l = await favReplay(m.id, !m.fav); onList((x) => x.map((y) => ({ ...y, fav: (l.find((z) => z.id === y.id) || y).fav }))); } catch (e) { setMsg(e.message === "full" ? `お気に入りは${MAX_FAV}個までです` : "お気に入りを変えられませんでした"); }
  };
  const drop = async (m) => {
    if (!(await askBox("このリプレイを消しますか？"))) return;
    try { await dropReplay(m.id); onList((x) => x.filter((y) => y.id !== m.id)); } catch { setMsg("消せませんでした"); }
  };
  const rows = [...list].sort((a, b) => (b.fav || 0) - (a.fav || 0) || b.at - a.at);
  return createPortal(
    <div data-replay="screen" style={{ position: "fixed", inset: 0, zIndex: 320 /* 対戦の画面（300）より上 */, fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif", background: P.bg, color: P.text, display: "flex", flexDirection: "column", boxSizing: "border-box", padding: `${safe}top, 0px) ${safe}right, 0px) ${safe}bottom, 0px) ${safe}left, 0px)` }}>
      <OnBack f={back} />
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", flexShrink: 0 }}>
        <button onClick={back} style={btnOf(P)}>{on ? "一覧" : "もどる"}</button>
        <b style={{ flex: 1, minWidth: 0, textAlign: "center", fontSize: on ? 12.5 : 17, lineHeight: 1.35, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{on ? `${on.m.me || "あなた"} 対 ${on.m.cpu || foe(on.m)}` : oddView ? "これは変にした手" : "リプレイ"}</b>
        {on ? <Star P={P} on={(list.find((x) => x.id === on.m.id) || {}).fav} onClick={() => fav(list.find((x) => x.id === on.m.id) || on.m)} /> : <span style={{ width: 60 }} />}
      </div>
      {msg && <div role="alert" style={{ fontSize: 12.5, color: P.accent, textAlign: "center", padding: "2px 12px 6px" }}>{msg}</div>}
      {on ? (
        db ? <Player key={on.m.id} m={on.m} R={on.R} at={on.i} db={db} P={P} odd={odd} onOdd={setOdd} /> : <div style={{ margin: "auto", color: P.sub }}>読み込み中…</div>
      ) : oddView ? (
        <OddList P={P} odd={odd} onOdd={setOdd} onMsg={setMsg} busy={busy} onOpen={(x) => { const m = list.find((y) => y.id === x.rid); if (m) open(m, x.i); }} has={(x) => list.some((y) => y.id === x.rid)} />
      ) : (
        <div style={{ flex: 1, overflowY: "auto", padding: "4px 12px 20px" }}>
          <div style={{ maxWidth: 560, margin: "0 auto" }}>
            {odd.length > 0 && <button data-replay="odds" onClick={() => setOddView(true)} style={btnOf(P, false, { width: "100%", marginBottom: 8 })}>これは変にした手（{odd.length}）</button>}
            {rows.map((m) => (
              <div key={m.id} style={{ display: "flex", alignItems: "stretch", gap: 4, marginBottom: 8, border: `1px solid ${P.line}`, borderRadius: 12, background: P.card, overflow: "hidden" }}>
                <button data-replay="row" onClick={() => open(m)} disabled={!!busy} style={{ flex: 1, minWidth: 0, textAlign: "left", padding: "10px 12px", border: "none", background: "transparent", color: P.text, fontFamily: "inherit", cursor: "pointer", opacity: busy && busy !== m.id ? 0.5 : 1 }}>
                  <span style={{ display: "flex", gap: 8, alignItems: "baseline", fontSize: 12, color: P.sub }}>
                    <b style={{ fontSize: 14, whiteSpace: "nowrap", flexShrink: 0, color: m.end && m.end.win ? P.accent : P.text }}>{m.end ? (m.end.draw ? "両方負け" : m.end.win ? "勝ち" : "負け") : "途中まで"}</b>
                    <span>{m.prac ? "練習・" : m.vs ? "人との対戦・" : "CPU対戦・"}{day(m.at)}・{(m.end && m.end.turn) || m.turn}ターン目{m.end && REASON[m.end.reason] ? `・${REASON[m.end.reason]}` : ""}</span>
                  </span>
                  <span style={{ display: "block", fontSize: 13, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.me || "あなた"}</span>
                  <span style={{ display: "block", fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><span style={{ color: P.sub }}>対 </span>{m.cpu || foe(m)}</span>
                </button>
                <Star P={P} on={m.fav} onClick={() => fav(m)} />
                <button aria-label="このリプレイを消す" onClick={() => drop(m)} style={{ width: 48, border: "none", background: "transparent", color: P.sub, fontSize: 12, fontFamily: "inherit", cursor: "pointer" }}>消す</button>
              </div>
            ))}
            <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.6 }}>この端末に、CPUとの対戦と人との対戦が、それぞれ新しい{MAX_KEEP}戦まで残ります。星を付けた対戦は消えません。</div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
const Star = ({ P, on, onClick }) => (
  <button aria-label={on ? "お気に入りから外す" : "お気に入りに入れる"} aria-pressed={!!on} onClick={onClick} style={{ width: 48, minHeight: 44, flexShrink: 0, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}>
    <svg viewBox="0 0 24 24" width="24" height="24" style={{ display: "block", margin: "auto" }}><path d="M12 3l2.8 5.8 6.2.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.2-.8z" fill={on ? HOT : "none"} stroke={on ? HOT : P.sub} strokeWidth="1.6" strokeLinejoin="round" /></svg>
  </button>
);
const Icon = ({ d }) => <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" style={{ display: "block", margin: "auto" }}><path d={d} fill="currentColor" /></svg>;
const IC = { back: "M6 5h2.6v14H6zM19 5v14L9.6 12z", fwd: "M15.4 5H18v14h-2.6zM5 5v14l9.4-7z", play: "M7 4.5v15L20 12z", stop: "M6 5h4.2v14H6zM13.8 5H18v14h-4.2z", fast: "M3 5v14l9-7zM12 5v14l9-7z" };

// CPUの手に印を付ける：盤面ごと取っておき、「あとで答える」に質問を入れる（src/cpuOdd.js）
function OddBox({ P, m, R, i, odd, onOdd, onStop, draft }) {
  const x = odd.find((y) => y.id === `${m.id}:${i}`);
  // 書きかけは上の画面（draft）が持つ：スマホの向きを変えると、この箱は作り直される
  const [edit, setEdit0] = useState(!!(draft.current && draft.current.i === i));
  const [note, setNote0] = useState(edit ? draft.current.note : "");
  const setNote = (v) => { draft.current = { i, note: v }; setNote0(v); };
  const setEdit = (v) => { if (!v) draft.current = null; setEdit0(v); };
  const [err, setErr] = useState("");
  const save = async () => { try { onOdd(await markOdd(R, m, i, note)); setEdit(false); setErr(""); } catch { setErr("この端末に保存できませんでした"); } };
  const off = async () => { try { onOdd(await unmarkOdd(x.id)); setErr(""); } catch { setErr("取り消せませんでした"); } };
  const open = () => { onStop(); setNote((x && x.sc.note) || ""); setEdit(true); };
  return (
    <div data-replay="odd" style={{ marginTop: 8 }}>
      {edit ? (
        <form onSubmit={(e) => (e.preventDefault(), save())}>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} aria-label="どうすればよかったか" placeholder="どうすればよかった？（なくてもよい）" style={{ width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 16, fontFamily: "inherit" }} />
          <div style={{ display: "flex", gap: 8, marginTop: 6 }}><button type="button" onClick={save} style={btnOf(P, true, { flex: 1 })}>残す</button><button type="button" onClick={() => setEdit(false)} style={btnOf(P)}>やめる</button></div>
        </form>
      ) : x ? (
        <div style={{ fontSize: 12.5, lineHeight: 1.6 }}>
          <b>「これは変」にしました。</b>チャットの「あとで答える」で教えられます。{x.sc.note && <div>メモ：{x.sc.note}</div>}
          <div style={{ display: "flex", gap: 8, marginTop: 4 }}><button onClick={open} style={btnOf(P)}>メモを書く</button><button onClick={off} style={btnOf(P)}>取り消す</button></div>
        </div>
      ) : <button onClick={open} style={btnOf(P)}>これは変</button>}
      {err && <div role="alert" style={{ fontSize: 12, color: P.accent, marginTop: 4 }}>{err}</div>}
    </div>
  );
}
function OddList({ P, odd, onOdd, onMsg, onOpen, has, busy }) {
  const out = async () => {
    const name = `dmlog-odd-${new Date().toISOString().slice(0, 10)}.json`, blob = new Blob([exportOdd(odd)], { type: "application/json" }), file = new File([blob], name, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { return await navigator.share({ files: [file], title: "これは変にした手" }); } catch (e) { if (e && e.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  const off = async (x) => { if (!(await askBox("この印を消しますか？"))) return; try { onOdd(await unmarkOdd(x.id)); } catch { onMsg("消せませんでした"); } };
  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "4px 12px 20px" }}>
      <div style={{ maxWidth: 560, margin: "0 auto" }}>
        {[...odd].sort((a, b) => b.at - a.at).map((x) => (
          <div key={x.id} data-replay="oddrow" style={{ marginBottom: 8, padding: "10px 12px", border: `1px solid ${P.line}`, borderRadius: 12, background: P.card }}>
            <div style={{ fontSize: 12, color: P.sub }}>{day(x.at)}・{x.cpu}・{x.sc.turn}ターン目</div>
            <div style={{ fontSize: 14, lineHeight: 1.5, marginTop: 2 }}>{x.sc.did}</div>
            {x.sc.note && <div style={{ fontSize: 13, marginTop: 2 }}>メモ：{x.sc.note}</div>}
            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>{has(x) && <button disabled={!!busy} onClick={() => onOpen(x)} style={btnOf(P)}>この場面を見る</button>}<button onClick={() => off(x)} style={btnOf(P)}>消す</button></div>
          </div>
        ))}
        <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.6 }}>この端末だけに、盤面ごと残っています。答えるまで、CPUの動きは変わりません。</div>
        {odd.length > 0 && <button onClick={out} style={btnOf(P, false, { width: "100%", marginTop: 8 })}>練習問題として書き出す</button>}
      </div>
    </div>
  );
}

function Player({ m, R, at = 0, db, P, odd, onOdd }) {
  const { steps, names } = R, max = steps.length - 1;
  const [i, setI] = useState(Math.min(max, at));
  const [run, setRun] = useState(0); // 0＝止まっている・1＝ふつう・2＝早送り
  const [zoom, setZoom] = useState(null);
  const [pile, setPile] = useState(null); // 開いている置き場 { side, k }
  const [size, setSize] = useState([window.innerWidth, window.innerHeight]);
  useEffect(() => { const f = () => setSize([window.innerWidth, window.innerHeight]); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  useEffect(() => {
    if (!run) return;
    if (i >= max) return setRun(0);
    const t = setTimeout(() => setI((x) => Math.min(max, x + 1)), SPEED[run - 1] + (run === 1 ? Math.min(1700, String(steps[i].l).length * 14) : 0)); // 長い文は少し長く
    return () => clearTimeout(t);
  }, [run, i, max, steps]);
  const go = (n) => { setRun(0); setI(Math.max(0, Math.min(max, n))); };
  const goRef = useRef(null);
  const draft = useRef(null); // 「これは変」の書きかけ { i, note }
  goRef.current = (d) => go(i + d);
  useEffect(() => { const f = (e) => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== "range") return; if (e.key === "ArrowRight") goRef.current(1); else if (e.key === "ArrowLeft") goRef.current(-1); }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, []);
  const [effAt, setEffAt] = useState(null); // 12-26：押した「かかっている効果」の札
  const effs = useMemo(() => { const x = steps[i]; return plEffects(effOpen(x.a && x.a.e), effOpen(x.b && x.b.e)); }, [steps, i]);
  const turns = useMemo(() => steps.map((x, j) => (x.ts ? j : -1)).filter((j) => j >= 0), [steps]);
  const pts = useMemo(() => turnsPoints(R), [R]); // 分かれ目
  const [ptsOn, setPtsOn] = useState(false);
  const [need, setNeed] = useState(null); // デッキを選ぶ { me, cpu, k, got }
  const [from, setFrom] = useState(""); // 始められない理由
  // この手から、CPUと対戦する（startScene.js）
  const play = async (got = {}) => {
    setRun(0);
    const x = sceneFromReplay(R, m, i, got);
    if (!x) return setFrom("ここより前に、始められる場面がありません");
    if (x.need) return setNeed({ ...x.need, k: x.k, got });
    const t = steps[x.k], w = x.sc.who === "me" ? "あなた" : "CPU", n = x.sc[x.sc.who].turn + (x.sc.begin ? 1 : 0);
    const l = [`${w}の${n}ターン目${x.sc.begin ? "の始め" : ""}から始めます。`, x.k < i ? `効果や攻撃の途中なので、${i - x.k}手前の「${String(t.l || "始まり").slice(0, 40)}」のあとからです。` : "", "山札の並びは、新しく混ぜます。", x.sc.guess ? "相手の手札など、見えていなかった所は予想です。" : ""].filter(Boolean);
    if (await askStart(`この場面からCPUと対戦しますか？\n${l.join("\n")}`)) openScene(x.sc);
  };
  const s = steps[i], mv = new Set(s.mv), cpu = s.who === "cpu";
  const card = (n) => findCard(db, n);
  const land = size[0] > size[1], W = land ? size[0] * 0.62 : size[0];
  const ctx = { P, foe: foe(m), names, card, mv, W, sh: !land && size[1] < 760, zoom: setZoom, effs, effGo: setEffAt, pile: (side, k) => setPile({ side, k }) };
  const say = [...s.say.map((x) => ({ h: x.replace(/^CPU(?:：|の)/, ""), l: [] })), ...thinkText(s.th).filter((x) => !(x.h.startsWith("狙いを決めた") && s.say.some((y) => /狙い/.test(y))))];
  const text = (
    <div data-replay="text" style={{ flex: land ? 1 : "0 0 25%", minHeight: 0, overflowY: "auto", padding: "8px 12px", borderTop: land ? "none" : `1px solid ${P.line}`, background: P.card }}>
      <div style={{ display: "flex", gap: 8, alignItems: "baseline", fontSize: 12, color: P.sub }}>
        <b style={{ padding: "1px 8px", borderRadius: 8, background: cpu ? "#3b5b8c" : P.accent, color: "#fff" }}>{cpu ? foe(m) : "あなた"}</b>
        <span>{s.tn ? `${s.tw === "cpu" ? foe(m) : "あなた"}の${s.tn}ターン目` : "始まり"}</span>
        <span style={{ marginLeft: "auto" }}>{i + 1}／{max + 1}</span>
      </div>
      <div style={{ fontSize: 15, lineHeight: 1.55, marginTop: 4 }}>{s.l}</div>
      {(labOn() || pts.length > 0) && (
        <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
          {labOn() && !(i === max && m.end) && <button data-replay="play" onClick={() => play()} style={btnOf(P)}>ここからCPUと対戦</button>}
          {pts.length > 0 && <button data-replay="points" onClick={() => (setRun(0), setPtsOn(true))} style={btnOf(P)}>分かれ目（{pts.length}）</button>}
        </div>
      )}
      {from && <div role="alert" style={{ fontSize: 12, color: P.accent, marginTop: 4 }}>{from}</div>}
      {say.length > 0 && (
        <div data-replay="think" style={{ marginTop: 8, paddingTop: 6, borderTop: `1px dashed ${P.line}` }}>
          <div style={{ fontSize: 11.5, color: P.sub, fontWeight: 700 }}>この手の前にCPUが考えたこと</div>
          {say.map((x, j) => (
            <div key={j} style={{ fontSize: 13, lineHeight: 1.55, marginTop: 3 }}>
              {x.h}{x.ch ? "（先読みで変えた）" : ""}
              {x.aim && <div style={{ fontSize: 12, color: P.sub }}>狙い：{x.aim}</div>}
              {x.l.map((y, q) => (
                <div key={q} style={{ display: "flex", gap: 8, fontSize: 12.5, fontWeight: y.on ? 800 : 400, color: y.on ? P.text : P.sub }}>
                  <span style={{ width: 40, flexShrink: 0, whiteSpace: "nowrap" }}>{y.on ? "選んだ" : ""}</span><span style={{ flex: 1, minWidth: 0 }}>{y.t}</span><span>勝率{y.r}%</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {!m.vs && canOdd(s) && <OddBox key={i} P={P} m={m} R={R} i={i} odd={odd} onOdd={onOdd} onStop={() => setRun(0)} draft={draft} />}
      {i === max && <div style={{ marginTop: 8, fontSize: 13, fontWeight: 800 }}>{m.end ? `ここで${m.end.draw ? "両方負け" : m.end.win ? "あなたの勝ち" : `${foe(m)}の勝ち`}${REASON[m.end.reason] ? `（${REASON[m.end.reason]}）` : ""}` : m.cut ? "長い対戦なので、ここまでしか残っていません" : "ここで対戦をやめました"}</div>}
    </div>
  );
  const b = btnOf(P, false, { padding: 0, flex: 1 });
  const ctl = (
    <div style={{ flexShrink: 0, padding: "4px 12px 8px", background: P.card, borderTop: `1px solid ${P.line}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <button onClick={() => go([...turns].reverse().find((j) => j < i) ?? 0)} disabled={i === 0} style={btnOf(P, false, { minHeight: 36, padding: "0 8px", fontSize: 12, opacity: i ? 1 : 0.4 })}>前の番</button>
        <input type="range" aria-label="見る所" min={0} max={max} value={i} onChange={(e) => go(+e.target.value)} style={{ flex: 1, minWidth: 0, accentColor: P.accent, height: 36 }} />
        <button onClick={() => go(turns.find((j) => j > i) ?? max)} disabled={i === max} style={btnOf(P, false, { minHeight: 36, padding: "0 8px", fontSize: 12, opacity: i < max ? 1 : 0.4 })}>次の番</button>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
        <button aria-label="1つ戻る" onClick={() => go(i - 1)} disabled={i === 0} style={{ ...b, opacity: i ? 1 : 0.4 }}><Icon d={IC.back} /></button>
        <button aria-label={run === 1 ? "止める" : "流す"} onClick={() => (run === 1 ? setRun(0) : (i >= max && setI(0), setRun(1)))} style={{ ...b, ...(run === 1 ? { background: P.accent, color: "#fff", borderColor: P.accent } : {}) }}><Icon d={run === 1 ? IC.stop : IC.play} /></button>
        <button aria-label={run === 2 ? "早送りを止める" : "早送り"} onClick={() => (run === 2 ? setRun(0) : (i >= max && setI(0), setRun(2)))} style={{ ...b, ...(run === 2 ? { background: P.accent, color: "#fff", borderColor: P.accent } : {}) }}><Icon d={run === 2 ? IC.stop : IC.fast} /></button>
        <button aria-label="1つ進む" onClick={() => go(i + 1)} disabled={i === max} style={{ ...b, opacity: i < max ? 1 : 0.4 }}><Icon d={IC.fwd} /></button>
      </div>
    </div>
  );
  const board = (
    <div style={{ flex: 1, minHeight: 0, minWidth: 0, display: "flex", flexDirection: "column" }}>
      <Half ctx={ctx} side="b" s={s.b} act={cpu} name={foe(m)} />
      <div style={{ height: 1, background: P.line, flexShrink: 0 }} />
      <Half ctx={ctx} side="a" s={s.a} act={!cpu} name="あなた" low />
    </div>
  );
  return (
    <>
      {land ? <div style={{ flex: 1, minHeight: 0, display: "flex" }}>{board}<div style={{ width: "38%", display: "flex", flexDirection: "column", minHeight: 0, borderLeft: `1px solid ${P.line}` }}>{text}{ctl}</div></div> : <>{board}{text}{ctl}</>}
      {effAt && (
        <div onClick={() => setEffAt(null)} style={{ position: "fixed", inset: 0, zIndex: 150, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "flex-end" }}>
          <OnBack f={() => setEffAt(null)} />
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: "72%", overflowY: "auto", background: P.bg, borderRadius: "16px 16px 0 0", padding: `12px 14px calc(${safe}bottom, 0px) + 16px)`, boxSizing: "border-box" }}>
            <EffDetail rows={effs} at={effAt} cardOf={card} onZoom={(x) => setZoom({ n: x.n })} onAll={() => setEffAt(true)} P={P} sbtn={(o, x) => btnOf(P, o, x)} />
            <button onClick={() => setEffAt(null)} style={{ ...btnOf(P), marginTop: 10 }}>閉じる</button>
          </div>
        </div>
      )}
      {ptsOn && (
        <PickPage P={P} title="勝率の見込みが大きく動いた手" onClose={() => setPtsOn(false)}>
          <div style={{ fontSize: 12.5, color: P.sub, lineHeight: 1.6, marginBottom: 8 }}>数字は、対戦中のCPUが見込んだ「CPUが勝つ割合」です。</div>
          {pts.map((x) => (
            <button key={x.i} data-replay="point" onClick={() => { go(x.i); setPtsOn(false); }} style={{ display: "block", width: "100%", minHeight: 58, padding: "8px 12px", marginBottom: 8, borderRadius: 12, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>
              <span style={{ display: "flex", alignItems: "baseline", gap: 8 }}><span style={{ fontSize: 12.5, color: P.sub }}>CPUの{x.t}ターン目</span><b style={{ marginLeft: "auto", fontSize: 16, color: x.to > x.from ? "#3f8f55" : P.accent }}>{x.from}%→{x.to}%</b></span>
              <span style={{ display: "block", fontSize: 13.5, marginTop: 2 }}>{x.pick || steps[x.i].l}</span>
            </button>
          ))}
        </PickPage>
      )}
      {need && (() => {
        const w = need.me ? "me" : "cpu", seen = seenNames(R, m, w === "me" ? steps.length - 1 : need.k, w);
        return <DeckPick key={w} P={P} db={db} title={w === "me" ? "あなたのデッキ" : "相手のデッキ"} note={w === "me" ? "このリプレイには、あなたのデッキが残っていません。使ったデッキを選んでください。" : "相手のデッキは残っていません。近いデッキを選ぶと、見えていなかった所をそこから入れます。"} fit={(c) => deckFit(c, seen)} onClose={() => setNeed(null)} onPick={(d) => { const got = { ...need.got, [w]: { id: d.id, name: d.name, cards: d.cards } }; setNeed(null); play(got); }} />;
      })()}
      {pile && <Pile ctx={ctx} s={pile.side === "a" ? s.a : s.b} k={pile.k} side={pile.side} onClose={() => setPile(null)} />}
      {zoom && <CardZoom card={card(zoom.n)} name={zoom.n} img={zoom.art || undefined} onClose={() => setZoom(null)} />}
    </>
  );
}
const PN = { shield: "シールド", mana: "マナ", grave: "墓地", hyper: "超次元", gr: "超GR", abyss: "アビス", look: "見ている" };

function Card({ ctx, s, side, id, w, bz }) {
  const { P } = ctx, c = cardOf(s, id, ctx.names), h = Math.round(w * 1.4), hot = ctx.mv.has(`${side}:${id}`), atk = bz && s.k === id, tap = bz && c.tap;
  return (
    <button data-rc={id} aria-label={`${c.n === "？" ? "裏向きのカード" : c.n}${tap ? "（タップ）" : ""}`} onClick={() => c.n !== "？" && ctx.zoom(c)} style={{ position: "relative", width: tap ? h : w, height: h, padding: 0, border: "none", background: "transparent", cursor: "pointer", flexShrink: 0, fontFamily: "inherit" }}>
      <span style={{ position: "absolute", left: tap ? (h - w) / 2 : 0, top: 0, width: w, height: h, transform: tap ? "rotate(90deg)" : "none", borderRadius: Math.max(3, w / 16), boxShadow: atk ? "0 0 0 3px #e5484d" : hot ? `0 0 0 3px ${HOT}` : "0 1px 3px rgba(0,0,0,.35)", opacity: bz && !c.up ? 0.6 : 1 }}>
        {c.n === "？" ? <span style={{ display: "block", width: w, height: h, boxSizing: "border-box", borderRadius: Math.max(3, w / 16), background: "linear-gradient(135deg, #2c3e66, #16203a)", border: "2px solid #6f86b8" }} /> : <CardImage card={ctx.card(c.n)} name={c.n} img={c.art || undefined} width={w} />}
      </span>
      {bz && c.p != null && <b style={{ position: "absolute", left: "50%", bottom: 1, transform: "translateX(-50%)", padding: "0 5px", borderRadius: 6, background: "rgba(0,0,0,.78)", color: "#fff", fontSize: Math.max(10, w * 0.2), lineHeight: 1.4 }}>{c.p}</b>}
      {bz && (c.un.length > 0 || c.sl > 0) && <span style={{ position: "absolute", right: 0, top: 0, padding: "0 4px", borderRadius: 6, background: P.accent, color: "#fff", fontSize: 10, lineHeight: 1.5 }}>{c.un.length ? `下${c.un.length}` : ""}{c.sl ? `封${c.sl}` : ""}</span>}
    </button>
  );
}
export function Half({ ctx, side, s, act, name, low }) {
  const { P, W } = ctx;
  if (!s) return <div style={{ flex: 1 }} />;
  const n = s.z.battle.length, w = Math.max(38, Math.min(ctx.bw || 99, ctx.sh ? 44 : W < 420 ? 58 : 70, Math.floor((W - 24) / Math.max(4, Math.min(7, n))) - 6)), hw = ctx.hw || 34;
  const chip = (k) => {
    const l = s.z[k], hot = l.some((id) => ctx.mv.has(`${side}:${id}`)), free = k === "mana" ? l.filter((id) => !cardOf(s, id, ctx.names).tap).length : 0;
    return (
      <button key={k} data-rz={side + k} onClick={() => l.length && ctx.pile(side, k)} style={{ padding: "5px 7px", borderRadius: 8, border: `1px solid ${hot ? HOT : P.line}`, boxShadow: hot ? `0 0 0 1px ${HOT}` : "none", background: P.card, color: P.text, fontSize: 11.5, fontFamily: "inherit", whiteSpace: "nowrap", cursor: "pointer" }}>
        {PN[k]} <b>{k === "mana" ? `${free}/${l.length}` : l.length}</b>
      </button>
    );
  };
  const head = (
    <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "3px 8px", overflowX: "auto", flexShrink: 0 }}>
      <b style={{ fontSize: 12, padding: "1px 6px", borderRadius: 6, whiteSpace: "nowrap", background: act ? (side === "b" ? "#3b5b8c" : P.accent) : "transparent", color: act ? "#fff" : P.sub }}>{name}</b>
      {["shield", "mana", "grave"].map(chip)}
      <span style={{ fontSize: 11.5, whiteSpace: "nowrap", padding: "0 3px" }}>山札 <b>{s.d}</b></span>
      {["hyper", "gr", "abyss"].filter((k) => s.z[k].length).map(chip)}
    </div>
  );
  const mid = [...s.z.use, ...s.z.look];
  const hand = (
    <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "3px 8px", overflowX: "auto", flexShrink: 0, minHeight: hw * 1.4 }}>
      <span style={{ fontSize: 11, color: P.sub, whiteSpace: "nowrap" }}>手札<br /><b style={{ color: P.text }}>{s.z.hand.length}</b></span>
      {s.z.hand.map((id) => <Card key={id} ctx={ctx} s={s} side={side} id={id} w={hw} />)}
    </div>
  );
  const bz = (
    <div data-rz={side + "battle"} style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column" }}>
      {/* 下に寄せる時も、入りきらない分は上へ動かして見える */}
      <div style={{ marginTop: low ? 0 : "auto", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 6, padding: "5px 8px" }}>
      {s.z.battle.map((id) => <Card key={id} ctx={ctx} s={s} side={side} id={id} w={w} bz />)}
      {mid.length > 0 && (
        <span style={{ display: "flex", gap: 4, alignItems: "center", padding: 4, borderRadius: 8, border: `1px dashed ${HOT}`, flexWrap: "wrap" }}>
          <span style={{ fontSize: 10.5, color: P.sub }}>{s.z.use.length ? "使用中" : "見ている"}</span>
          {mid.map((id) => <Card key={id} ctx={ctx} s={s} side={side} id={id} w={Math.min(w, ctx.sh ? 32 : 46)} />)}
        </span>
      )}
      </div>
    </div>
  );
  const es = side === "a" ? "me" : "opp", eff = ctx.effs.some((r) => r.side === es) && <EffTags rows={ctx.effs} side={es} mode="row" w={W - 16} still who={ctx.who} onOpen={ctx.effGo} style={{ position: "relative", flexShrink: 0, margin: "2px 8px" }} />; // 12-26：かかっている効果
  return <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>{low ? <>{eff}{bz}{hand}{head}</> : <>{head}{hand}{bz}{eff}</>}</div>;
}
export function Pile({ ctx, s, side, k, onClose }) {
  const { P } = ctx;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 150, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "flex-end" }}>
      <OnBack f={onClose} />
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: "72%", overflowY: "auto", background: P.bg, borderRadius: "16px 16px 0 0", padding: `12px 12px calc(${safe}bottom, 0px) + 16px)`, boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}><b style={{ flex: 1, fontSize: 15 }}>{side === "a" ? ctx.me || "あなた" : ctx.foe}の{PN[k]}（{s.z[k].length}）</b><button onClick={onClose} style={btnOf(P)}>閉じる</button></div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{s.z[k].map((id) => <Card key={id} ctx={ctx} s={s} side={side} id={id} w={62} />)}</div>
      </div>
    </div>
  );
}
