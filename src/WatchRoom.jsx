// 観戦する人の画面（12-26）。対戦している2人が許可すると、お互いの手札も見える。見るだけで、対戦には何も送らない。盤面の見せ方はリプレイ（CpuReplay.jsx）と同じ
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { OnBack } from "./PageBox.jsx";
import { createPortal } from "react-dom";
import { palette, useCards, findCard, CardZoom } from "./cards.jsx";
import { Half, Pile, btnOf, REASON } from "./CpuReplay.jsx";
import { moved, effOpen } from "./cpuReplay.js";
import { plEffects } from "./plEff.js";
import { EffDetail } from "./EffTags.jsx";
import { DOING } from "./zoneView.js";
import { roomKey, vsWatch, vsLook, vsWatchLeave, VS_ERR } from "./versus.js";
const KEY = "dmlog_watch", NAME = "dmlog_watch_name";
const GAP = 3000, SLOW = 6000, STILL = 60000; // 見に行く間隔。1分変わらなければゆっくりにする（データ置き場の無料の枠のため）
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };
const save = (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* 覚えられなくても見られる */ } };
const MIRROR = /^相手の処理：|^相手のターンの終わり|^相手の《[^》]+》(?:が|の攻撃：)|^宣言：/; // 相手がした事の写し（相手の側の文で出る）
// 2人の操作の文を、届いた順に足していく。戻した時は、その人の先の分を消す
export function addLog(prev, v, who) {
  if (!v || v.ph !== "game" || !v.log.length) return prev;
  const lg = v.log.filter((x) => x && x.l && (x.t || 0) >= 0), lo = Math.min(...lg.map((x) => x.i)), hi = Math.max(...lg.map((x) => x.i));
  const at = new Map(lg.map((x) => [x.i, x.l]));
  const keep = prev.filter((x) => x.g === v.g && (x.who !== who || x.i < lo || (x.i <= hi && at.get(x.i) === x.l))), has = new Set(keep.filter((x) => x.who === who).map((x) => x.i));
  const add = lg.filter((x) => !has.has(x.i)).map((x) => ({ who, g: v.g, i: x.i, l: String(x.l), t: x.t, at: x.at || 0 }));
  return add.length || keep.length !== prev.length ? [...keep, ...add] : prev;
}
export default function WatchRoom({ pass, onClose }) {
  const P = palette(), { db } = useCards(true);
  const [name, setName] = useState(() => { try { return localStorage.getItem(NAME) || ""; } catch { return ""; } });
  const [me, setMe] = useState(null); // { room, wid, key }
  const [st, setSt] = useState({ st: "name" }); // name・wait・on・off
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), [still, setStill] = useState(false);
  const [log, setLog] = useState([]), [mv, setMv] = useState({ a: [], b: [] });
  const was = useRef({}), room = useRef("");
  useEffect(() => { let on = true; roomKey(pass).then((r) => { if (!on) return; room.current = r; const s = load(); if (s && s.room === r) { setMe(s); setSt({ st: "back" }); } }); return () => { on = false; }; }, [pass]);
  const ask = async () => {
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true); setMsg("");
    try {
      try { localStorage.setItem(NAME, n); } catch { /* なくてもよい */ }
      const r = await vsWatch(room.current || (room.current = await roomKey(pass)), n), s = { room: room.current, wid: r.wid, key: r.key };
      save(s); setMe(s); setLog([]); setSt({ st: "wait" });
    } catch (e) { setMsg(VS_ERR[e.code] || VS_ERR[e.message] || "頼めませんでした。通信を確かめてください"); }
    setBusy(false);
  };
  const take = useCallback((r) => {
    const w = was.current, j = JSON.stringify([r.a, r.b, r.p1, r.p2, r.st]);
    if (j === w.j) return false;
    if (r.st === "on") {
      setMv({ a: w.a && r.a && w.a.g === r.a.g ? moved(w.a.s, r.a.s, true) : [], b: w.b && r.b && w.b.g === r.b.g ? moved(w.b.s, r.b.s, true) : [] });
      const g = Math.max(r.a ? r.a.g : 0, r.b ? r.b.g : 0);
      setLog((l) => [["a", r.a], ["b", r.b]].sort((x, y) => ((x[1] && x[1].log.at(-1)) || {}).at - ((y[1] && y[1].log.at(-1)) || {}).at || 0).reduce((q, [k, v]) => addLog(q, v, k), l).filter((x) => x.g === g).slice(-400));
    }
    was.current = { j, a: r.a, b: r.b };
    setSt(r);
    return true;
  }, []);
  useEffect(() => {
    if (!me) return;
    let stop = false, t = null, at = Date.now(), fails = 0, seenV = "";
    const tick = async () => {
      if (stop) return;
      if (typeof document === "undefined" || document.visibilityState !== "hidden") {
        try {
          const r = await vsLook(me.room, me.wid, me.key, seenV);
          if (stop) return;
          fails = 0; setMsg("");
          if (!r.same) { if (take(r)) at = Date.now(); seenV = r.v || ""; }
          setStill(Date.now() - at > 300000);
        } catch (e) {
          if (stop) return;
          if (e.code === "watch_off") { save(null); was.current = {}; setMe(null); setSt((s) => ({ st: s.st === "back" ? "name" : "off" })); return; }
          if (++fails > 1) setMsg("つながりにくくなっています（再接続中）");
        }
      }
      t = setTimeout(tick, fails ? Math.min(12000, GAP * 2 ** fails) : Date.now() - at > STILL ? SLOW : GAP);
    };
    tick();
    const vis = () => { if (document.visibilityState === "visible") { clearTimeout(t); at = Date.now(); tick(); } };
    document.addEventListener("visibilitychange", vis);
    return () => { stop = true; clearTimeout(t); document.removeEventListener("visibilitychange", vis); };
  }, [me, take]);
  const leave = () => { if (me) vsWatchLeave(me.room, me.wid, me.key).catch(() => {}); save(null); onClose(); };
  const safe = "env(safe-area-inset-", on = st.st === "on";
  return createPortal(
    <div data-watch="screen" style={{ position: "fixed", inset: 0, zIndex: 320, fontFamily: "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', sans-serif", background: P.bg, color: P.text, display: "flex", flexDirection: "column", boxSizing: "border-box", padding: `${safe}top, 0px) ${safe}right, 0px) ${safe}bottom, 0px) ${safe}left, 0px)` }}>
      <OnBack f={st.st === "wait" ? leave : onClose} />
      {!on && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", flexShrink: 0 }}>
          <button onClick={st.st === "wait" ? leave : onClose} style={btnOf(P)}>{st.st === "wait" ? "やめる" : "もどる"}</button>
          <b style={{ flex: 1, textAlign: "center", fontSize: 17 }}>観戦</b><span style={{ width: 60 }} />
        </div>
      )}
      {msg && <div role="alert" style={{ fontSize: 12.5, color: P.accent, textAlign: "center", padding: "4px 12px" }}>{msg}</div>}
      {on ? (db ? <Board st={st} log={log} mv={mv} P={P} db={db} still={still} onLeave={leave} /> : <div style={{ margin: "auto", color: P.sub }}>読み込み中…</div>) : (
        <div style={{ maxWidth: 440, width: "100%", margin: "0 auto", padding: "10px 16px", boxSizing: "border-box", lineHeight: 1.7, fontSize: 14 }}>
          {st.st === "wait" || st.st === "back" ? (
            <div data-watch="wait" style={{ textAlign: "center", marginTop: 40 }}>
              <b style={{ fontSize: 17 }}>{st.st === "back" ? "つないでいます…" : "2人の許可を待っています"}</b>
              {st.st === "wait" && <div style={{ marginTop: 10, color: P.sub, fontSize: 13 }}>対戦している2人の画面に「{name.trim()}」さんの希望が出ています。{st.p1 || st.p2 ? <><br /><b style={{ color: P.text }}>1人が許可しました。あと1人です。</b></> : null}</div>}
            </div>
          ) : (
            <>
              {st.st === "off" && <div role="alert" style={{ padding: "10px 12px", borderRadius: 10, border: `1px solid ${P.accent}`, marginBottom: 12 }}>観戦は断られたか、止められました。</div>}
              <div>合言葉「{pass}」の対戦を観戦します。対戦している2人とも許可すると、お互いの手札と盤面が見えます。</div>
              <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask()} maxLength={12} placeholder="あなたの名前（2人に見えます）" aria-label="あなたの名前" style={{ width: "100%", boxSizing: "border-box", margin: "12px 0 10px", padding: "11px 12px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 16, fontFamily: "inherit" }} />
              <button data-watch="go" disabled={!name.trim() || busy} onClick={ask} style={btnOf(P, true, { width: "100%", fontSize: 15, opacity: name.trim() && !busy ? 1 : 0.45 })}>{busy ? "頼んでいます…" : "観戦を頼む"}</button>
            </>
          )}
        </div>
      )}
    </div>,
    document.body
  );
}
const D0 = { ...DOING, fx: "効果を処理しています", think: "" };
function Board({ st, log, mv, P, db, still, onLeave }) {
  const [flip, setFlip] = useState(false), [zoom, setZoom] = useState(null), [pile, setPile] = useState(null), [effAt, setEffAt] = useState(null);
  const [size, setSize] = useState([window.innerWidth, window.innerHeight]);
  useEffect(() => { const f = () => setSize([window.innerWidth, window.innerHeight]); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  const effs = useMemo(() => plEffects(effOpen(st.a && st.a.s.e), effOpen(st.b && st.b.s.e)), [st.a, st.b]);
  const land = size[0] > size[1], W = land ? size[0] * 0.62 : size[0], card = (n) => findCard(db, n);
  const nm = { a: st.a ? (st.a.f ? "先攻" : "後攻") : st.b ? (st.b.f ? "後攻" : "先攻") : "1人目" };
  nm.b = nm.a === "先攻" ? "後攻" : nm.a === "後攻" ? "先攻" : "2人目";
  const turn = st.a && st.a.me ? "a" : st.b && st.b.me ? "b" : "", V = { a: st.a, b: st.b };
  const who = { me: nm.a + "に", opp: nm.b + "に" };
  const ctx = (k) => ({ P, me: nm.a, foe: nm.b, names: V[k] ? V[k].N : [], card, mv: new Set((mv[k] || []).map((id) => `${k}:${id}`)), W, sh: !land && size[1] < 760, ...(land ? { bw: Math.max(40, Math.floor((size[1] / 2 - 134) / 1.4)) } : {}), hw: !land && size[1] >= 760 ? 50 : 38 /* 手札を見るのが目的なので、リプレイより大きく */, zoom: setZoom, effs, effGo: setEffAt, who, pile: (side, key) => setPile({ side, k: key }) });
  const up = flip ? "a" : "b", lo = flip ? "b" : "a";
  const half = (k, low) => <Half ctx={ctx(k)} side={k} s={V[k] && V[k].s} act={turn === k} name={nm[k]} low={low} />;
  const end = (st.a && st.a.r) || (st.b && st.b.r ? { ...st.b.r, win: !st.b.r.win } : null), live = (st.a && st.a.ph === "game") || (st.b && st.b.ph === "game");
  const doing = ["a", "b"].map((k) => { const d = V[k] && V[k].d; if (!d || !live) return null; const t = d.n ? `《${d.n}》の効果を処理しています` : D0[d.s] || ""; return t ? { k, t: `${nm[k]}：${t}${d.q ? `（あと${d.q}つ待っています）` : ""}` } : null; }).filter(Boolean);
  const top = end ? `${end.draw ? "両方負け" : `${end.win ? nm.a : nm.b}の勝ち`}${REASON[end.reason] ? `（${REASON[end.reason].replace(/^相手の/, "")}）` : ""}` : !live ? "次の対戦を待っています" : turn ? `${nm[turn]}の${V[turn].t}ターン目` : "";
  const box = useRef(null);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [log.length]);
  const lines = log.filter((x) => !MIRROR.test(x.l));
  const text = (
    <div data-watch="log" ref={box} style={{ flex: land ? 1 : "0 0 19%", minHeight: 0, overflowY: "auto", padding: "6px 12px", borderTop: land ? "none" : `1px solid ${P.line}`, background: P.card, fontSize: 13, lineHeight: 1.55 }}>
      {lines.map((x) => <div key={`${x.who}${x.i}${x.l}`} style={/^\d+ターン目へ/.test(x.l) ? { marginTop: 6, fontWeight: 800 } : undefined}><b style={{ color: x.who === "a" ? P.accent : "#4f7bb8" }}>{nm[x.who]}</b> {x.l.replace(/相手/g, nm[x.who === "a" ? "b" : "a"])}</div>)}
      {still && <div style={{ color: P.sub }}>しばらく動きがありません</div>}
    </div>
  );
  const mid = (
    <div data-watch="now" style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "2px 10px", minHeight: 24, borderTop: `1px solid ${P.line}`, borderBottom: `1px solid ${P.line}`, fontSize: 12.5, fontWeight: 700 }}>
      <span style={{ color: end ? P.accent : P.text, whiteSpace: "nowrap" }}>{top}</span>
      <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 400, color: P.sub }}>{doing.map((x) => x.t).join("　")}</span>
    </div>
  );
  const head = (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 10px", flexShrink: 0 }}>
      <button data-watch="leave" onClick={onLeave} style={btnOf(P, false, { minHeight: 38 })}>やめる</button>
      <div style={{ flex: 1, minWidth: 0, fontSize: 11.5, lineHeight: 1.4 }}>{["a", "b"].map((k) => <div key={k} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><b>{nm[k]}</b> {V[k] ? V[k].dn : "つないでいます…"}</div>)}</div>
      <button onClick={() => setFlip(!flip)} style={btnOf(P, false, { minHeight: 38, fontSize: 12 })}>上下を入れかえ</button>
    </div>
  );
  const board = <div style={{ flex: 1, minHeight: 0, minWidth: 0, display: "flex", flexDirection: "column" }}>{half(up, false)}{mid}{half(lo, true)}</div>;
  return (
    <>
      {land ? <div style={{ flex: 1, minHeight: 0, display: "flex" }}>{board}<div style={{ width: "38%", display: "flex", flexDirection: "column", minHeight: 0, borderLeft: `1px solid ${P.line}` }}>{head}{text}</div></div> : <>{head}{board}{text}</>}
      {effAt && (
        <div onClick={() => setEffAt(null)} style={{ position: "fixed", inset: 0, zIndex: 150, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "flex-end" }}>
          <OnBack f={() => setEffAt(null)} />
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: "72%", overflowY: "auto", background: P.bg, borderRadius: "16px 16px 0 0", padding: "12px 14px 20px", boxSizing: "border-box" }}>
            <EffDetail rows={effs} at={effAt} cardOf={card} onZoom={(x) => setZoom({ n: x.n })} onAll={() => setEffAt(true)} P={P} sbtn={(o, x) => btnOf(P, o, x)} who={who} />
            <button onClick={() => setEffAt(null)} style={{ ...btnOf(P), marginTop: 10 }}>閉じる</button>
          </div>
        </div>
      )}
      {pile && V[pile.side] && <Pile ctx={ctx(pile.side)} s={V[pile.side].s} k={pile.k} side={pile.side} onClose={() => setPile(null)} />}
      {zoom && <CardZoom card={card(zoom.n)} name={zoom.n} img={zoom.art || undefined} onClose={() => setZoom(null)} />}
    </>
  );
}
