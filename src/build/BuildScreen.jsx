// CPUと構築する（試作。2026-12-20〜）：チャットで聞き取り → 型のちがう案を5〜10個 → 選んだ案をCPUの試合で確かめる → 直して試し直す。
// 実験機能（CPU対戦）を開いた端末だけが、LINE のコードで開ける（cpuLock.js の startBuildUnlock）。
// しくみ：buildCards（カードの理解）・buildEnv（環境の重み）・buildGen（案）・buildSolo（一人回し）・buildTest（CPUの試合）・buildLearn（直しの記録）・buildHear（聞き取り）
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useCards, useCardText, useRegulation, findCard, maxCopies, palette, parseDeckText, CivDots, DeckListView, CardImage } from "../cards.jsx";
import { labOn } from "../cpuLock.js";
import { buildOn, startBuildUnlock, finishBuildUnlock } from "../cpuLock.js";
import { cleanModel } from "../cpuRL.js";
import { envDecks, lowWeight } from "./buildEnv.js";
import { makeCtx, swapCards, resolveName, nameCands } from "./buildGen.js";
import { forge, preCheck } from "./buildBase.js";
import { realGame, loadBench, saveBench, addRec, benchOpps, benchWr, realVerdict, nextJob } from "./buildReal.js";
import { testCandidate } from "./buildTest.js";
import { cardInfo, ROLE_LABEL, short } from "./buildCards.js";
import { emptyPrefs, question, nextSlot, parseLocal, parseGemini, prefsSummary, regLabel } from "./buildHear.js";
import { loadLearn, saveLearn, startSession, recordPick, recordTest, recordEdit, accuracy, loadOwned, saveOwned } from "./buildLearn.js";
import { unautoOf } from "./buildAuto.js";
import { intentOfCand, intentSig } from "./buildIntent.js";

const pct = (x) => (x == null ? "—" : `${Math.round(x * 100)}%`);
const btn = (P, on = false, extra = {}) => ({ padding: "7px 12px", borderRadius: 16, border: `1px solid ${on ? P.accent : P.line}`, background: on ? P.accent : "transparent", color: on ? "#fff" : P.text, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", ...extra });
const card = (P) => ({ padding: "10px 12px", borderRadius: 12, background: P.card, border: `1px solid ${P.line}`, fontSize: 13.5, lineHeight: 1.55, color: P.text });
const tag = (bg, fg = "#fff") => ({ display: "inline-block", padding: "1px 7px", borderRadius: 8, background: bg, color: fg, fontSize: 11, fontWeight: 700, marginRight: 4 });

// ---- 解放（LINE のコード） ----
// 案と編集履歴（版）を端末に残す。同期はしない。作成履歴として新しい順に最大 HIST_MAX 回ぶん
const HIST_KEY = "dmlog_build_hist";
const HIST_MAX = 10;
function loadHists() {
  try {
    const j = JSON.parse(localStorage.getItem(HIST_KEY) || "null");
    if (Array.isArray(j)) return j.filter((h) => h && Array.isArray(h.cands));
    return j && Array.isArray(j.cands) ? [j] : []; // 前の形（1回ぶんだけ）
  } catch {
    return [];
  }
}
function writeHists(list) {
  // 端末の容量がいっぱいのときは古いものから捨てて入れなおす
  for (let l = list.slice(0, HIST_MAX); l.length; l = l.slice(0, -1)) {
    try {
      localStorage.setItem(HIST_KEY, JSON.stringify(l));
      return l;
    } catch {
      /* 次は1つ少なくして試す */
    }
  }
  try {
    localStorage.removeItem(HIST_KEY);
  } catch {
    /* 何もしない */
  }
  return [];
}
const histId = (h) => String(h.sid || h.at);
function saveHist(g) {
  if (!g) return;
  const keep = (c) => ({ ref: c.ref, check: c.check, id: c.id, root: c.root, parent: c.parent, ver: c.ver || 0, edits: c.edits || [], label: c.label, cards: c.cards, why: c.why, aim: c.aim, civ: c.civ, solo: c.solo, swaps: c.swaps, judge: c.judge, refName: c.refName, axisName: c.axisName, axisWhy: c.axisWhy, novel: c.novel, wr: c.wr });
  const h = { at: Date.now(), sid: g.sid, ax: { names: g.ax.names || [], sample: null, races: g.ax.races || [] }, cands: g.cands.map(keep), pend: (g.pend || []).map((c) => ({ ...keep(c), ref: c.ref })), refs: (g.refs || []).map((r) => ({ key: r.key, name: r.name, cards: r.cards })), held: (g.held || []).slice(0, 20) };
  const old = loadHists();
  const prev = old.find((x) => histId(x) === histId(h));
  if (prev && prev.first) h.first = prev.first;
  else h.first = h.at;
  writeHists([h, ...old.filter((x) => histId(x) !== histId(h))]);
}
function delHist(id) {
  return writeHists(loadHists().filter((x) => histId(x) !== id));
}
const histTitle = (h) => {
  const ax = (h.ax && (h.ax.names || []).length ? h.ax.names.map(short).join("・") : "") || (h.cands[0] && (h.cands[0].axisName || h.cands[0].label)) || (h.held && h.held[0] && h.held[0].label) || "おまかせ";
  return ax;
};
const histWhen = (t) => {
  const d = new Date(t || 0);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function UnlockPanel({ P, onOpen }) {
  // デッキ機能・実験機能と同じ流れ：CPUと構築するのパスワード（実験機能とは別。CPU機能のパスワードが合うと持ち主の LINE に届く）→ LINE に届く6桁のコード
  const [rid, setRid] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const ERR = { off: "まだ準備中です。しばらくしてから試してください。", code: "パスワードが違います。", need: "先に実験機能（CPU対戦）を開いてください。", limit: "試す回数が多すぎます。しばらくしてからやり直してください。", line: "LINE に送れませんでした。しばらくしてからやり直してください。", net: "つながりませんでした。電波のよい所でやり直してください。", otp: "コードが違います。", expired: "コードの期限が切れました。パスワードからやり直してください。" };
  const go = async () => {
    if (busy || !code.trim()) return;
    setBusy(true);
    try {
      if (!rid) {
        const r = await startBuildUnlock(code);
        if (r.ok) return onOpen();
        if (r.step === "otp") {
          setCode("");
          setRid(r.rid);
          setMsg("LINE に6桁のコードを送りました。5分以内に入れてください。");
        } else setMsg(ERR[r.error] || ERR.net);
      } else {
        const r = await finishBuildUnlock(rid, code);
        if (r.ok) return onOpen();
        if (r.error === "expired" || r.error === "limit") {
          setRid("");
          setCode("");
        }
        setMsg(ERR[r.error] || ERR.net);
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={card(P)}>
      <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>CPUと構築する（試作）</div>
      <div style={{ fontSize: 13, color: P.sub }}>専用のパスワードを入れると、持ち主の LINE に届くコードで使えます。パスワードは持ち主の LINE に届いています。</div>
      <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
        <input
          value={code}
          onChange={(e) => setCode(rid ? e.target.value.replace(/\D/g, "").slice(0, 6) : e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && go()}
          placeholder={rid ? "LINEに届いた6桁" : "パスワード"}
          aria-label={rid ? "LINE に届いたコード" : "パスワード"}
          autoCapitalize={rid ? "off" : "characters"}
          inputMode={rid ? "numeric" : undefined}
          autoComplete={rid ? "one-time-code" : "off"}
          style={{ flex: 1, minWidth: 0, padding: "9px 10px", borderRadius: 10, border: `1px solid ${P.line}`, fontSize: 16, background: P.bg, color: P.text }}
        />
        <button disabled={busy || !code.trim()} onClick={go} style={btn(P, true)}>
          {rid ? "開く" : "入れる"}
        </button>
      </div>
      {msg && <div style={{ marginTop: 8, fontSize: 12.5, color: P.sub }}>{msg}</div>}
    </div>
  );
}

// ---- 案1つ ----
const realLine = (v) =>
  v.state === "stronger"
    ? `本物のCPU対戦：入賞リスト${pct(v.b.wr)}に対して${pct(v.a.wr)}（${v.a.games}試合）で上回った`
    : v.state === "notStronger"
      ? `本物のCPU対戦：入賞リスト${pct(v.b.wr)}に対して${pct(v.a.wr)}（${v.a.games}試合）で、はっきり上回らない`
      : `本物のCPU対戦で確かめ中（${v.a.games}試合${v.a.wr != null ? `・いま${pct(v.a.wr)}、入賞リスト${pct(v.b.wr)}` : ""}）`;

function CandCard({ P, c, picked, onPick, res, unauto, onEdit, onSave, testing, versions = [], onShowVer, onEditFrom, onDelVer, real }) {
  const [open, setOpen] = useState(false);
  const [hist, setHist] = useState(false);
  const s = c.solo || {};
  const un = Object.keys(unauto || {}).filter((n) => c.cards.some((x) => x.n === n));
  return (
    <div style={{ ...card(P), borderColor: picked ? P.accent : P.line }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <b style={{ fontSize: 15 }}>{c.label}</b>
        <CivDots civs={c.civ} />
        {c.novel && <span style={tag("#7a4fd1")}>新案</span>}
        {c.novel && un.length > 0 && <span style={tag("#9a9a9a")}>未検証</span>}
        {un.length > 0 && <span style={tag("#c98a1a")}>自動でない {un.length}種</span>}
        {c.missing && c.missing.length > 0 && <span style={tag("#b5432e")}>持っていない {c.missing.length}種</span>}
      </div>
      {c.axisWhy && <div style={{ fontSize: 12, marginTop: 4, color: P.sub }}>{c.axisWhy}</div>}
      {c.judge && c.judge.ok && <div style={{ fontSize: 12.5, marginTop: 4, color: "#2f7fd8" }}>{c.refName ? `CS入賞リスト（${c.refName}）とくらべて：` : ""}{c.judge.why}</div>}
      {real && <div style={{ fontSize: 12, marginTop: 4, color: real.state === "stronger" ? "#2f7fd8" : real.state === "notStronger" ? "#b5432e" : P.sub }}>{realLine(real)}</div>}
      {c.swaps && c.swaps.length > 0 && (
        <div style={{ marginTop: 4, fontSize: 12 }}>
          <div style={{ color: P.sub }}>入れ替え（入賞リストから）</div>
          {c.swaps.map((w, i) => (
            <div key={i} style={{ borderTop: `1px solid ${P.line}`, paddingTop: 2 }}>
              <b>
                −{short(w.out)}×{w.q} ＋{short(w.in)}×{w.q}
              </b>
              <div style={{ color: P.sub, fontSize: 11.5 }}>
                {w.why}
                {w.num ? `（${w.num}）` : ""}
              </div>
            </div>
          ))}
        </div>
      )}
      <div style={{ fontSize: 12.5, marginTop: 4 }}>{c.aim}</div>
      <div style={{ fontSize: 12, color: P.sub, marginTop: 4 }}>
        一人回し：初動{s.firstPlay ?? "—"}ターン・事故{pct(s.accident)}・切り札{s.finAvg ?? "—"}ターン目（5ターン目までに{pct(s.finBy && s.finBy[5])}）
      </div>
      {res && !res.error && (
        <div style={{ marginTop: 6, padding: "6px 8px", borderRadius: 8, background: P.tray, fontSize: 12.5 }}>
          <div>
            環境への勝率（重みつき）<b style={{ fontSize: 15 }}>{pct(res.wwr)}</b>・ゲームレンジ {res.range || "—"}（勝ちは平均{res.avgWin ?? "—"}ターン）
          </div>
          {res.good.length > 0 && <div>得意：{res.good.join("・")}</div>}
          {res.bad.length > 0 && <div>苦手：{res.bad.join("・")}</div>}
          <div style={{ marginTop: 4, display: "grid", gridTemplateColumns: "1fr auto auto", gap: "0 10px", fontSize: 12 }}>
            {res.per.map((p) => (
              <React.Fragment key={p.key}>
                <span>{p.name}</span>
                <span style={{ color: P.sub }}>重み{Math.round(p.weight * 100)}%</span>
                <b style={{ color: p.wr >= 0.6 ? "#2f7fd8" : p.wr <= 0.4 ? "#b5432e" : P.text }}>{pct(p.wr)}</b>
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
      {res && res.error && <div style={{ fontSize: 12, color: "#b5432e" }}>{res.error}</div>}
      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
        {onPick && (
          <button onClick={onPick} style={btn(P, picked)}>
            {picked ? "✓ 試す" : "これを試す"}
          </button>
        )}
        <button onClick={() => setOpen(!open)} style={btn(P)}>
          {open ? "理由を閉じる" : "カードごとの理由"}
        </button>
        {versions.length > 1 && (
          <button onClick={() => setHist(!hist)} style={btn(P, hist)}>
            編集履歴（{versions.length}版）
          </button>
        )}
        {onEdit && (
          <button disabled={testing} onClick={onEdit} style={btn(P)}>
            直す
          </button>
        )}
        {onSave && (
          <button onClick={onSave} style={btn(P)}>
            デッキとして保存
          </button>
        )}
      </div>
      <div style={{ marginTop: 8 }}>
        <DeckListView list={c.cards} label="リストを画像で見る" title={c.label} />
      </div>
      {hist && versions.length > 1 && (
        <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
          {versions.map((v) => (
            <div key={v.id} style={{ borderTop: `1px solid ${P.line}`, paddingTop: 4, fontSize: 12 }}>
              <b style={{ color: v.id === c.id ? P.accent : P.text }}>{v.ver ? `版${v.ver}` : "元の案"}</b>
              {v.edits && v.edits.length > 0 && <span style={{ marginLeft: 6 }}>{v.edits.map((e) => [...e.out.map((n) => "−" + short(n)), ...e.in.map((n) => "＋" + short(n))].join("") + (e.why ? `（${e.why}）` : "")).join("、")}</span>}
              {v.wr != null && <span style={{ marginLeft: 6, color: P.sub }}>勝率{pct(v.wr)}</span>}
              <div style={{ display: "flex", gap: 4, marginTop: 3, flexWrap: "wrap" }}>
                {v.id !== c.id && (
                  <button onClick={() => onShowVer(v.id)} style={btn(P, false, { padding: "3px 8px", fontSize: 11.5 })}>
                    この版を見る
                  </button>
                )}
                <button disabled={testing} onClick={() => onEditFrom(v.id)} style={btn(P, false, { padding: "3px 8px", fontSize: 11.5 })}>
                  この版から直す
                </button>
                {v.ver > 0 && (
                  <button disabled={testing} onClick={() => window.confirm(`版${v.ver}を消しますか？`) && onDelVer(v.id)} style={btn(P, false, { padding: "3px 8px", fontSize: 11.5 })}>
                    消す
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {open && (
        <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 3 }}>
          {c.cards.map((x) => {
            const m = (c.missing || []).find((y) => y.n === x.n);
            return (
              <div key={x.n} style={{ fontSize: 12.5, borderTop: `1px solid ${P.line}`, paddingTop: 3 }}>
                <b>
                  {short(x.n)}×{x.q}
                </b>
                {unauto && unauto[x.n] && <span style={{ ...tag("#c98a1a"), marginLeft: 4 }}>自動でない</span>}
                {m && <span style={{ ...tag("#b5432e"), marginLeft: 4 }}>持っていない（{m.have}/{m.need}）</span>}
                <div style={{ color: P.sub, fontSize: 11.5 }}>{(c.why[x.n] || []).join("／")}</div>
                {m && m.subs.length > 0 && <div style={{ fontSize: 11.5 }}>代わり：{m.subs.map(short).join("・")}</div>}
                {unauto && unauto[x.n] && <div style={{ fontSize: 11, color: "#c98a1a" }}>手で処理：{unauto[x.n][0]}</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---- 直す ----
function EditPanel({ P, c, ctx, pool, onDone, onCancel }) {
  const [outN, setOutN] = useState("");
  const [q, setQ] = useState("");
  const [inN, setInN] = useState("");
  const [why, setWhy] = useState("");
  const [edits, setEdits] = useState([]);
  const [cards, setCards] = useState(c.cards);
  const sugg = useMemo(() => {
    const k = q.trim();
    const inDeck = new Set(cards.map((x) => x.n));
    const fromPool = (pool || []).filter((x) => !inDeck.has(x.n) && (!k || x.n.includes(k))).sort((a, b) => b.syn + b.cooc - (a.syn + a.cooc)).slice(0, 8).map((x) => x.n);
    if (k.length >= 2 && fromPool.length < 3) {
      const n = resolveName(ctx, k);
      if (n && !fromPool.includes(n)) fromPool.unshift(n);
    }
    return fromPool;
  }, [q, cards, pool, ctx]);
  const apply = () => {
    if (!outN && !inN) return;
    const next = swapCards(cards, outN || null, inN || null);
    setEdits([...edits, { out: outN ? [outN] : [], in: inN ? [inN] : [], why }]);
    setCards(next);
    setOutN("");
    setInN("");
    setQ("");
    setWhy("");
  };
  const total = cards.reduce((a, x) => a + x.q, 0);
  return (
    <div style={card(P)}>
      <b>「{c.label}」を直す</b>
      <div style={{ fontSize: 12, color: P.sub, margin: "2px 0 6px" }}>抜くカードをタップ → 入れるカードを選ぶ → 理由を一言（次の構築に覚えます）</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
        {cards.map((x) => (
          <button key={x.n} onClick={() => setOutN(outN === x.n ? "" : x.n)} style={btn(P, outN === x.n, { padding: "4px 8px", fontSize: 12 })}>
            {short(x.n)}×{x.q}
          </button>
        ))}
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="入れるカード（名前の一部）" style={{ width: "100%", boxSizing: "border-box", marginTop: 8, padding: "8px 10px", borderRadius: 10, border: `1px solid ${P.line}`, fontSize: 16, background: P.bg, color: P.text }} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
        {sugg.map((n) => (
          <button key={n} onClick={() => setInN(inN === n ? "" : n)} style={btn(P, inN === n, { padding: "4px 8px", fontSize: 12 })}>
            {short(n)}
          </button>
        ))}
      </div>
      <input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="理由を一言（例：重い・受けが足りない・刺さらない）" style={{ width: "100%", boxSizing: "border-box", marginTop: 8, padding: "8px 10px", borderRadius: 10, border: `1px solid ${P.line}`, fontSize: 16, background: P.bg, color: P.text }} />
      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
        <button disabled={!outN && !inN} onClick={apply} style={btn(P, true)}>
          {outN && inN ? `${short(outN)}→${short(inN)}` : outN ? `${short(outN)}を抜く` : inN ? `${short(inN)}を入れる` : "入れかえる"}
        </button>
        <button disabled={!edits.length} onClick={() => onDone(cards, edits)} style={btn(P, true)}>
          {total}枚で試し直す
        </button>
        <button onClick={onCancel} style={btn(P)}>
          やめる
        </button>
      </div>
      {edits.length > 0 && <div style={{ fontSize: 12, color: P.sub, marginTop: 6 }}>直し：{edits.map((e) => [...e.out.map((n) => "−" + short(n)), ...e.in.map((n) => "＋" + short(n))].join("")).join("、")}</div>}
    </div>
  );
}

// ---- 画面 ----
export default function BuildScreen({ lists = [], onSave, metaShares = [], deckProfiles = [] }) {
  const P = palette();
  const [open, setOpen] = useState(() => buildOn());
  const { db } = useCards(open);
  const text = useCardText(open);
  const reg = useRegulation();
  const [tier, setTier] = useState(null);
  const [model, setModel] = useState(null);
  const [learn, setLearn] = useState(() => loadLearn());
  const [owned, setOwned] = useState(() => loadOwned());
  const [chat, setChat] = useState([]);
  const [prefs, setPrefs] = useState(emptyPrefs());
  const [slot, setSlot] = useState("axis");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState("");
  const [gen, setGen] = useState(null); // { cands, pool, ax, env, sid }
  const [picked, setPicked] = useState([]);
  const [results, setResults] = useState({});
  const [unauto, setUnauto] = useState({});
  const [progress, setProgress] = useState(null);
  const [editing, setEditing] = useState(null);
  const [showAcc, setShowAcc] = useState(false);
  const [showOwned, setShowOwned] = useState(false);
  const [ownedText, setOwnedText] = useState("");
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState(null); // お題のカード名の確認：{ prefs, items:[{ raw, n, cands }], i }
  const [shown, setShown] = useState({}); // 元の案の id → 表示している版の id
  const [showHeld, setShowHeld] = useState(false);
  const [hists, setHists] = useState(() => loadHists()); // 作成履歴
  const [showHists, setShowHists] = useState(false);
  const [bench, setBench] = useState(() => loadBench()); // 本物の対戦の成績（端末に残す）
  const [benchOn, setBenchOn] = useState(false);
  const [benchNow, setBenchNow] = useState("");
  const benchRef = useRef({ stop: false, running: false });
  const genRef = useRef(null);
  genRef.current = gen;
  useEffect(
    () => () => {
      benchRef.current.stop = true;
      benchRef.current.aborted = true;
    },
    []
  );
  const abortRef = useRef(null);
  const learnRef = useRef(learn);
  // 学習はいくつもの処理が続けて書くので、いつも最新を ref から読む
  const commitLearn = (L) => {
    const v = saveLearn(L);
    learnRef.current = v;
    setLearn(v);
    return v;
  };
  const endRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    fetch(`${import.meta.env.BASE_URL || "/"}tier-lists.json`, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setTier(j && Array.isArray(j.decks) ? j : { decks: [] }))
      .catch(() => setTier({ decks: [] }));
    fetch(`${import.meta.env.BASE_URL || "/"}cpu-model.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setModel(cleanModel(j)))
      .catch(() => {});
  }, [open]);
  const ready = open && db && text.ready && tier;
  const discardList = (p, env0) => (p.discard === "auto" ? lowWeight(env0) : Array.isArray(p.discard) ? p.discard : []);
  const env = useMemo(() => (tier ? envDecks(tier, metaShares, discardList(prefs, envDecks(tier, metaShares, []))) : null), [tier, metaShares, prefs.discard]); // eslint-disable-line react-hooks/exhaustive-deps
  const regId = prefs.reg || "original";
  const ctx = useMemo(() => {
    if (!ready) return null;
    void reg;
    return makeCtx({
      list: db.list,
      find: (n) => findCard(db, n),
      races: db.races,
      tier,
      lists,
      learn,
      owned,
      maxCopies: (n, r) => maxCopies(n, { reg: r !== "zero" }),
      env,
    });
  }, [ready, db, tier, lists, learn, owned, env, reg]);
  const say = (from, t, chips = []) => setChat((c) => [...c, { from, t, chips, at: Date.now() + Math.random() }]);
  useEffect(() => {
    if (ready && !chat.length) {
      const q = question("axis", env);
      say("cpu", `一緒にデッキを組みましょう。\n${q.text}`, q.chips);
    }
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (endRef.current && endRef.current.scrollIntoView) endRef.current.scrollIntoView({ block: "nearest" });
  }, [chat.length]);

  // 作成履歴：案が変わるたび（端末に残したあと）読みなおす
  useEffect(() => setHists(loadHists()), [gen]);
  // 入力中のカード名の候補（最後の言葉が名前の一部なら、正式名称を出して選べるようにする）
  const sugg = useMemo(() => {
    if (!ctx || busy || confirm || slot === "reg" || slot === "discard") return null;
    const m = input.match(/《?([^、,，\s《》「」『』]+)$/);
    if (!m) return null;
    const tok = m[1].replace(/(?:を|が|は|で|に|と|も)$/, "");
    if (tok.length < 2) return null;
    const r = nameCands(ctx, tok, 4);
    if (r.sure || !r.cands.length) return null;
    return { start: input.length - m[0].length, cands: r.cands };
  }, [ctx, input, busy, confirm, slot]);
  const pickSugg = (n) => setInput(input.slice(0, sugg.start) + `《${n}》`);

  if (!labOn()) return <div style={card(P)}>CPUと構築するは、実験機能（CPU対戦）を開いた端末だけで使えます。</div>;
  if (!open) return <UnlockPanel P={P} onOpen={() => setOpen(true)} />;
  if (!ready) return <div style={card(P)}>カードの情報と環境のデッキを読み込んでいます…</div>;

  const ask = (p) => {
    const s = nextSlot(p);
    setSlot(s);
    if (s) {
      const q = question(s, env);
      say("cpu", q.text, q.chips);
    } else say("cpu", `この内容で案を出します。\n${prefsSummary(p, env)}`, ["この内容で案を出す", "最初からやり直す"]);
  };
  const send = async (t0) => {
    const t = String(t0 || "").trim();
    if (!t || busy) return;
    setInput("");
    say("me", t);
    if (t === "最初からやり直す") {
      const p = emptyPrefs();
      setPrefs(p);
      setGen(null);
      setPicked([]);
      setResults({});
      return ask(p);
    }
    if (t === "この内容で案を出す" || (!slot && /^(?:はい|ok|お願い|出して)/i.test(t))) return runGen(prefs);
    const cur = slot || "wants";
    let r = parseLocal(cur === "discard" && /おまかせ/.test(t) ? "おまかせ" : cur === "reg" && /^殿堂ゼロ$/.test(t) ? "殿堂ゼロ" : t, cur, prefs, ctx, env, [...lists.map((l) => l.name), ...deckProfiles.map((d) => d.deckType)]);
    if (!r.understood || (cur === "wants" && /っぽ|感じ|みたいな|ような/.test(t))) {
      setBusy("読んでいます…");
      const g = await parseGemini(t, cur, prefs, env, ctx);
      setBusy("");
      if (g) r = { prefs: g.prefs, understood: true, summary: g.summary };
    }
    if (!r.understood) {
      say("cpu", cur === "axis" ? "カード名かデッキタイプが読めませんでした。《》でカード名をかこむか、デッキタイプ（例：レッドゾーン）を書いてください。" : "うまく読めませんでした。下のボタンからも選べます。", question(cur, env).chips);
      return;
    }
    if (cur === "axis" && !r.prefs.axis.auto) {
      // 正式名称でない入力は、候補（正式名称と画像）で確かめてから組む
      const raws = (r.found && r.found.raw) || r.raw || [];
      const items = raws
        .map((x) => {
          const nc = nameCands(ctx, x.raw);
          if (nc.sure && !x.ai) return null;
          return { raw: x.raw, n: x.n, cands: [x.n, ...nc.cands.filter((n) => n !== x.n)].slice(0, 4) };
        })
        .filter(Boolean);
      if (items.length) {
        setConfirm({ prefs: r.prefs, items, i: 0 });
        say("cpu", `「${items[0].raw}」は、どのカードですか？（入力が正式名称ではなかったので確かめます）`);
        return;
      }
    }
    if (cur === "axis") {
      const a = r.prefs.axis;
      say("cpu", a.auto ? "軸はおまかせですね。案を出すときに、環境に強そうな軸を既存の型と新しい組み合わせの両方から選びます。" : `軸：${[...a.cards.map(short), a.deck, ...a.races].filter(Boolean).join("・")}${r.summary ? `（${r.summary}）` : ""}`);
    }
    setPrefs(r.prefs);
    ask(r.prefs);
  };
  const pickName = (n) => {
    const cf = confirm;
    if (!cf) return;
    const it = cf.items[cf.i];
    let cards = cf.prefs.axis.cards.filter((x) => x !== it.n);
    if (n) cards = [...new Set([...cards, n])];
    const p = { ...cf.prefs, axis: { ...cf.prefs.axis, cards } };
    say("me", n ? n : "どれでもない");
    if (cf.i + 1 < cf.items.length) {
      setConfirm({ ...cf, prefs: p, i: cf.i + 1 });
      say("cpu", `「${cf.items[cf.i + 1].raw}」は、どのカードですか？`);
      return;
    }
    setConfirm(null);
    if (!cards.length && !p.axis.deck && !p.axis.races.length) {
      const q = question("axis", env);
      say("cpu", `わかりました。軸のカードを、正式名称か別の書き方でもう一度教えてください。\n${q.text}`, q.chips);
      return;
    }
    say("cpu", `軸：${[...cards.map((x) => `《${x}》`), p.axis.deck, ...p.axis.races].filter(Boolean).join("・")}。このカードで組みます。`);
    setPrefs(p);
    ask(p);
  };
  const runGen = async (p) => {
    setBusy("案を組んでいます…");
    await new Promise((res) => setTimeout(res, 30));
    const env1 = envDecks(tier, metaShares, discardList(p, envDecks(tier, metaShares, [])));
    const ctx1 = makeCtx({ list: db.list, find: (n) => findCard(db, n), races: db.races, tier, lists, learn: learnRef.current, owned, maxCopies: (n, r) => maxCopies(n, { reg: r !== "zero" }), env: env1 });
    // おまかせ：環境のデッキどうしを少ない試合数で戦わせ、強そうな軸を選ぶ材料にする
    let simWr = null;
    if (p.axis && p.axis.auto) {
      simWr = {};
      const live = env1.decks.filter((d) => !d.dropped && d.weight > 0);
      for (let i = 0; i < live.length; i++) {
        setBusy(`環境に強そうな軸を探しています（${i + 1}/${live.length}）…`);
        const r = await testCandidate({ cards: live[i].cards }, env1, { lookup: (n) => findCard(db, n), model, games: 6 });
        if (!r.error) simWr[live[i].key] = r.wwr;
      }
      setBusy("案を組んでいます…");
      await new Promise((res) => setTimeout(res, 30));
    }
    const g = forge(p, ctx1, env1, simWr ? { simWr } : {});
    if (!g.cands.length) {
      setBusy("");
      say("cpu", g.error || "案を組めませんでした。軸を変えてもう一度どうぞ。", ["最初からやり直す"]);
      return;
    }
    const look = (n) => findCard(db, n);
    setBusy("自動で処理できるかを調べています…");
    const un = await unautoOf([...new Set([...g.cands, ...g.refs].flatMap((c) => c.cards.map((x) => x.n)))], look).catch(() => ({}));
    // 簡単な対戦では強さを測れないので、ここでは役わりの枚数と自動で処理できるかだけでふるい、
    // 残った案は本物の対戦（CPU本体）で、同じ型のCS入賞リストと同じ相手・同じ数だけ戦わせて比べる（下の runBench）
    const pend = [];
    const held = [];
    g.cands.forEach((c) => {
      const ref = g.refs.find((r) => r.key === c.ref) || { cards: [], name: "" };
      c.refName = ref.name;
      const pc = preCheck(c, ref.cards, un);
      if (pc.ok) {
        c.root = c.id;
        c.ver = 0;
        pend.push(c);
      } else held.push({ label: c.label, why: pc.why, cards: c.cards, refName: ref.name });
    });
    const st = startSession(learnRef.current, p, pend);
    commitLearn(st.learn);
    setUnauto(un);
    const ng = { ...g, cands: [], pend, held, env: env1, sid: st.sid, ctx: ctx1 };
    setGen(ng);
    saveHist(ng);
    setShown({});
    setPicked([]);
    setResults({});
    setBusy("");
    const refNames = g.refs.map((r) => r.name).join("・");
    if (!pend.length) {
      say("cpu", `組んだ${held.length}案は、役わりの枚数が崩れるなどで弱くなるおそれがあったので出していません。理由は「出さなかった案」にあります。`);
      return;
    }
    say("cpu", `${pend.length}案を、CS入賞リスト（${refNames}）と本物のCPU対戦で比べます。はっきり上回ったものだけ案として出します。画面を開いている間に少しずつ進み、途中で閉じても次に続きから測れます。`);
    runBench(ng);
  };
  // 本物の対戦で少しずつ測る。案ごとに、比べる入賞リストと同じ相手（環境の重みの大きい3つ）・同じ試合数
  const runBench = async (g0) => {
    if (benchRef.current.running) return;
    benchRef.current = { stop: false, running: true };
    setBenchOn(true);
    let B = loadBench();
    try {
      for (let k = 0; k < 400; k++) {
        if (benchRef.current.stop) break;
        await new Promise((r) => setTimeout(r, 0));
        const g = genRef.current || g0;
        if (!g || !g.env) break;
        const opps = benchOpps(g.env, 3);
        const list = [...(g.refs || []).map((r) => ({ id: r.key, name: r.name, cards: r.cards })), ...[...(g.pend || []), ...g.cands.filter((c) => c.ver > 0)].map((c) => ({ id: c.id, name: c.label, cards: c.cards }))];
        const job = list.length > (g.refs || []).length ? nextJob(B, list, opps) : null;
        if (!job) break;
        setBenchNow(`${job.d.name} 対 ${job.o.name}（本物のCPU対戦）`);
        const r = await realGame({ name: job.d.name, cards: job.d.cards }, { name: job.o.name, cards: job.o.cards }, { signal: benchRef.current });
        B = saveBench(addRec(loadBench(), job.d.cards, job.o.key, r));
        setBench({ ...B });
        // 決まった案を動かす：上回った→案として出す、上回らない→出さなかった案へ
        setGen((x) => {
          if (!x) return x;
          const pend = [];
          const cands = [...x.cands];
          const held = [...(x.held || [])];
          (x.pend || []).forEach((c) => {
            const ref = (x.refs || []).find((rf) => rf.key === c.ref);
            const v = ref ? realVerdict(B, c.cards, ref.cards, opps) : { state: "notStronger", a: { wr: null, games: 0 }, b: { wr: null, games: 0 } };
            if (v.state === "stronger") cands.push({ ...c, wr: v.a.wr, judge: { ok: true, why: `本物のCPU対戦で、入賞リスト${pct(v.b.wr)}に対して${pct(v.a.wr)}（${v.a.games}試合）` } });
            else if (v.state === "notStronger") held.push({ label: c.label, why: `本物のCPU対戦で、入賞リスト${pct(v.b.wr)}に対して${pct(v.a.wr)}（${v.a.games}試合）で、はっきり上回らない`, wr: v.a.wr, cards: c.cards, refName: c.refName });
            else pend.push(c);
          });
          const ng = { ...x, pend, cands, held };
          saveHist(ng);
          return ng;
        });
      }
    } catch (e) {
      if (!benchRef.current.stop) say("cpu", `本物の対戦で測るのが止まりました（${String((e && e.message) || e).slice(0, 60)}）。「続きを測る」で再開できます。`);
    }
    benchRef.current.running = false;
    setBenchOn(false);
    setBenchNow("");
  };
  const runTests = async (ids, extra = []) => {
    const ac = { aborted: false };
    abortRef.current = ac;
    let L = recordPick(learnRef.current, gen.sid, ids);
    const list = [...gen.cands, ...extra].filter((c) => ids.includes(c.id));
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      setProgress({ i, n: list.length, done: 0, total: 1, label: c.label });
      const res = await testCandidate(c, gen.env, { lookup: (n) => findCard(db, n), model, games: 40, signal: ac, onProgress: (d, t) => setProgress({ i, n: list.length, done: d, total: t, label: c.label }) });
      setResults((r) => ({ ...r, [c.id]: res }));
      if (!res.error)
        setGen((g) => {
          const ng = { ...g, cands: g.cands.map((x) => (x.id === c.id ? { ...x, wr: res.wwr } : x)) };
          saveHist(ng);
          return ng;
        });
      if (!res.error) L = recordTest(L, gen.sid, c.id, res, c.cards);
      if (ac.aborted) break;
    }
    commitLearn(L);
    setProgress(null);
  };
  const saveDeck = (c) => {
    const ax = c.axisName ? c.axisName.replace(/[《》]/g, "") : gen.ax.names[0] ? short(gen.ax.names[0]).replace(/[《》]/g, "") : gen.ax.sample ? gen.ax.sample.name : "";
    const name = `${ax} ${c.label}（CPUと構築）`.trim();
    // 構築意図（型・勝ち筋・切り札と出し方・温存するカード・受けの枚数）をデッキに残す。CPU のプレイが読む（buildIntent.js の intentOf）
    let intent = null;
    try {
      intent = { ...intentOfCand(c, (n) => findCard(db, n), gen.ax.names || []), sig: intentSig(c.cards) };
    } catch {
      intent = null;
    }
    const deck = { id: `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, name, cards: c.cards, format: regId === "zero" ? "zero" : regId, fmtManual: true, starters: [], partner: "", updatedAt: new Date().toISOString(), ...(intent ? { intent } : {}) };
    if (onSave) onSave([...lists, deck]);
    setNote(`「${name}」をデッキ作成の一覧に保存しました。`);
  };
  const doneEdit = async (c, cards, edits) => {
    let L = learnRef.current;
    edits.forEach((e) => {
      const oi = e.out[0] && findCard(db, e.out[0]);
      const ii = e.in[0] && findCard(db, e.in[0]);
      L = recordEdit(L, { sid: gen.sid, cid: c.id, out: e.out, in: e.in, why: e.why, outInfo: oi && cardInfo(oi), inInfo: ii && cardInfo(ii) });
    });
    const id = `${c.id}e${Date.now().toString(36)}`;
    const root = c.root || c.id;
    const ver = Math.max(0, ...gen.cands.filter((x) => (x.root || x.id) === root).map((x) => x.ver || 0)) + 1;
    const baseLabel = (gen.cands.find((x) => x.id === root) || c).label;
    const nc = { ...c, axisWhy: c.axisWhy, id, root, parent: c.id, ver, edits, label: `${baseLabel}（版${ver}）`, cards, why: { ...c.why }, missing: [], judge: null, swaps: c.swaps, wr: null };
    edits.forEach((e) => e.in.forEach((n) => (nc.why[n] = [`直しで入れた${e.why ? "：" + e.why : ""}`])));
    commitLearn(L);
    setEditing(null);
    setGen((g) => {
      const ng = { ...g, cands: [...g.cands, nc] };
      saveHist(ng);
      return ng;
    });
    setShown((s) => ({ ...s, [root]: id }));
    const un = await unautoOf(cards.map((x) => x.n), (n) => findCard(db, n)).catch(() => ({}));
    setUnauto((u) => ({ ...u, ...un }));
    // 直した版も、本物の対戦で入賞リストと比べる（決まるまでは「確かめ中」に出る）
    setTimeout(() => runBench(null), 0);
  };
  const delVer = (id) => {
    setGen((g) => {
      const v = g.cands.find((x) => x.id === id);
      if (!v || !v.ver) return g;
      const ng = { ...g, cands: g.cands.filter((x) => x.id !== id).map((x) => (x.parent === id ? { ...x, parent: v.parent } : x)) };
      saveHist(ng);
      return ng;
    });
    setShown((s) => {
      const out = { ...s };
      Object.keys(out).forEach((k) => out[k] === id && delete out[k]);
      return out;
    });
  };
  const openSaved = (saved) => {
    if (!saved) return;
    const env1 = envDecks(tier, metaShares, discardList(prefs, envDecks(tier, metaShares, [])));
    setGen({ ax: saved.ax, cands: saved.cands, pend: saved.pend || [], held: saved.held || [], refs: saved.refs || [], pool: [], env: env1, sid: saved.sid, ctx });
    setResults({});
    setShown({});
    setPicked([]);
    say("cpu", `${histWhen(saved.first || saved.at)}の作成履歴（${histTitle(saved)}）を開きました（案${saved.cands.length}版・出さなかった案${(saved.held || []).length}）。`);
  };
  const roots = gen ? gen.cands.filter((c) => !c.ver) : [];
  const realOf = (c) => {
    const ref = gen && (gen.refs || []).find((r) => r.key === c.ref);
    return ref ? realVerdict(bench, c.cards, ref.cards, benchOpps(gen.env, 3)) : null;
  };
  const versionsOf = (root) => gen.cands.filter((x) => (x.root || x.id) === root.id).sort((a, b) => (a.ver || 0) - (b.ver || 0));
  const acc = accuracy(learn);
  const ownedN = Object.keys(owned).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingBottom: 30 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <b style={{ fontSize: 17, color: P.text }}>CPUと構築する</b>
        <span style={tag("#7a4fd1")}>試作</span>
        <span style={{ flex: 1 }} />
        <button onClick={() => setShowAcc(!showAcc)} style={btn(P, showAcc, { padding: "4px 10px", fontSize: 12 })}>
          精度
        </button>
        <button onClick={() => setShowOwned(!showOwned)} style={btn(P, showOwned, { padding: "4px 10px", fontSize: 12 })}>
          持っているカード{ownedN ? ` ${ownedN}種` : ""}
        </button>
      </div>
      {showAcc && (
        <div style={card(P)}>
          <b>構築の精度（直しから学んだこと）</b>
          <div style={{ fontSize: 12.5, marginTop: 4 }}>
            聞き取り{acc.sessions}回・出した案{acc.shown}個・選ばれた{acc.picked}個（採用率{pct(acc.pickRate)}）
            <br />
            試した案の平均勝率 {pct(acc.avgWr)}（最近5回 {pct(acc.recentWr)}）
            <br />
            選んだ案1つあたりの直した枚数 {acc.editPer ?? "—"}（最近5回 {acc.recentEditPer ?? "—"}。少ないほど最初から合っている）
          </div>
          {acc.rules.length > 0 && <div style={{ fontSize: 12, color: P.sub, marginTop: 4 }}>覚えたこと：{acc.rules.join("・")}</div>}
        </div>
      )}
      {showOwned && (
        <div style={card(P)}>
          <b>持っているカード</b>
          <div style={{ fontSize: 12, color: P.sub }}>「カード名 ×枚数」を1行ずつ貼り付け（デッキリストのコピーでも可）。少しずつ足せます。登録すると案に「持っていない」印と代わりの候補が出ます。</div>
          <textarea value={ownedText} onChange={(e) => setOwnedText(e.target.value)} rows={4} style={{ width: "100%", boxSizing: "border-box", marginTop: 6, padding: 8, borderRadius: 10, border: `1px solid ${P.line}`, fontSize: 14, background: P.bg, color: P.text }} />
          <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
            <button
              onClick={() => {
                const rows = parseDeckText(ownedText);
                const next = { ...owned };
                let n = 0;
                rows.forEach((r) => {
                  const c = findCard(db, r.n);
                  if (!c) return;
                  next[c.n] = Math.max(next[c.n] || 0, r.q);
                  n++;
                });
                setOwned(saveOwned(next));
                setOwnedText("");
                setNote(`${n}種を登録しました。`);
              }}
              style={btn(P, true)}
            >
              足す
            </button>
            {ownedN > 0 && (
              <button onClick={() => window.confirm("持っているカードの登録をすべて消しますか？") && setOwned(saveOwned({}))} style={btn(P)}>
                全部消す
              </button>
            )}
          </div>
        </div>
      )}
      {note && <div style={{ ...card(P), fontSize: 12.5 }}>{note}</div>}

      {/* 聞き取り */}
      <div style={{ ...card(P), display: "flex", flexDirection: "column", gap: 6 }}>
        {chat.map((m, i) => (
          <div key={m.at} style={{ alignSelf: m.from === "me" ? "flex-end" : "flex-start", maxWidth: "92%" }}>
            <div style={{ whiteSpace: "pre-wrap", padding: "7px 10px", borderRadius: 12, background: m.from === "me" ? P.accent : P.tray, color: m.from === "me" ? "#fff" : P.text, fontSize: 13.5 }}>{m.t}</div>
            {m.chips && m.chips.length > 0 && i === chat.length - 1 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
                {m.chips.map((ch) => (
                  <button key={ch} onClick={() => send(ch)} style={btn(P, false, { padding: "4px 10px", fontSize: 12 })}>
                    {ch}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {confirm && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {confirm.items[confirm.i].cands.map((n) => (
              <button key={n} onClick={() => pickName(n)} style={{ ...btn(P), display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: 104, padding: 6, borderRadius: 10 }}>
                <CardImage card={findCard(db, n)} name={n} width={72} />
                <span style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.3 }}>{n}</span>
              </button>
            ))}
            <button onClick={() => pickName(null)} style={btn(P, false, { alignSelf: "center" })}>
              どれでもない
            </button>
          </div>
        )}
        {busy && <div style={{ fontSize: 12.5, color: P.sub }}>{busy}</div>}
        <div ref={endRef} />
        <div style={{ display: "flex", gap: 6 }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && send(input)} placeholder="答えを入力" aria-label="答え" style={{ flex: 1, minWidth: 0, padding: "9px 10px", borderRadius: 10, border: `1px solid ${P.line}`, fontSize: 16, background: P.bg, color: P.text }} />
          <button disabled={!!busy || !input.trim()} onClick={() => send(input)} style={btn(P, true)}>
            送る
          </button>
        </div>
        {sugg && (
          <div>
            <div style={{ fontSize: 11.5, color: P.sub }}>このカードですか？（押すと入ります）</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
              {sugg.cands.map((n) => (
                <button key={n} onClick={() => pickSugg(n)} style={{ ...btn(P), display: "flex", alignItems: "center", gap: 6, padding: "4px 8px 4px 4px", borderRadius: 10, maxWidth: "100%", textAlign: "left" }}>
                  <CardImage card={findCard(db, n)} name={n} width={34} />
                  <span style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.3 }}>{n}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div style={{ fontSize: 11, color: P.sub }}>
          レギュレーション：{regLabel(regId)}
          {env && env.format === "original" && regId !== "original" ? "（環境のデッキはオリジナルのCS結果で見ています）" : ""}・環境：{env ? `${env.period || env.week}（${env.decks.length}デッキ）` : "—"}
        </div>
      </div>

      {/* 作成履歴 */}
      {hists.length > 0 && (
        <div style={card(P)}>
          <button onClick={() => setShowHists(!showHists)} style={btn(P, showHists)}>
            作成履歴（{hists.length}）
          </button>
          {showHists && (
            <>
              <div style={{ fontSize: 11.5, color: P.sub, marginTop: 4 }}>この端末に新しい順で{HIST_MAX}回ぶんまで残ります。開くと、そのときの案と出さなかった案を見られます。</div>
              {hists.map((h) => {
                const id = histId(h);
                const now = gen && String(gen.sid || "") === id;
                return (
                  <div key={id} style={{ display: "flex", alignItems: "center", gap: 6, borderTop: `1px solid ${P.line}`, paddingTop: 6, marginTop: 6, fontSize: 12.5 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b style={{ wordBreak: "break-all" }}>{histTitle(h)}</b>
                      <div style={{ color: P.sub, fontSize: 11.5 }}>
                        {histWhen(h.first || h.at)}・案{h.cands.filter((c) => !c.ver).length}・出さなかった案{(h.held || []).length}
                        {(h.pend || []).length ? `・確かめ中${h.pend.length}` : ""}
                        {now ? "・表示中" : ""}
                      </div>
                    </div>
                    <button disabled={!!busy || now} onClick={() => openSaved(h)} style={btn(P, false, { padding: "4px 10px", fontSize: 12 })}>
                      開く
                    </button>
                    <button
                      onClick={() => {
                        if (!window.confirm(`「${histTitle(h)}」の作成履歴を削除しますか？`)) return;
                        setHists(delHist(id));
                        if (now) setGen(null);
                      }}
                      style={btn(P, false, { padding: "4px 10px", fontSize: 12, color: "#b5432e", borderColor: "#b5432e" })}
                    >
                      削除
                    </button>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}

      {/* 案 */}
      {gen && (
        <>
          {roots.map((r) => {
            const vs = versionsOf(r);
            const c = vs.find((x) => x.id === shown[r.id]) || vs[vs.length - 1];
            return editing === c.id ? (
              <EditPanel key={c.id} P={P} c={c} ctx={gen.ctx} pool={gen.pool} onDone={(cards, edits) => doneEdit(c, cards, edits)} onCancel={() => setEditing(null)} />
            ) : (
              <CandCard
                key={c.id}
                P={P}
                c={c}
                picked={picked.includes(c.id)}
                onPick={null}
                real={realOf(c)}
                res={results[c.id]}
                unauto={unauto}
                testing={!!progress}
                onEdit={() => setEditing(c.id)}
                onSave={() => saveDeck(c)}
                versions={vs}
                onShowVer={(id) => setShown((s) => ({ ...s, [r.id]: id }))}
                onEditFrom={(id) => {
                  setShown((s) => ({ ...s, [r.id]: id }));
                  setEditing(id);
                }}
                onDelVer={delVer}
              />
            );
          })}
          {gen.held && gen.held.length > 0 && (
            <div style={card(P)}>
              <button onClick={() => setShowHeld(!showHeld)} style={btn(P, showHeld)}>
                出さなかった案（{gen.held.length}）
              </button>
              {showHeld &&
                gen.held.map((h, i) => (
                  <div key={i} style={{ borderTop: `1px solid ${P.line}`, paddingTop: 4, marginTop: 6, fontSize: 12 }}>
                    <b>{h.label}</b>
                    {h.wr != null && <span style={{ marginLeft: 6, color: P.sub }}>簡単な対戦で{pct(h.wr)}</span>}
                    <div style={{ color: P.sub }}>{h.why}</div>
                    {h.cards && h.cards.length > 0 && <DeckListView list={h.cards} label="この案の構築を見る" title={`${h.label}（出さなかった案）`} />}
                  </div>
                ))}
              {showHeld && gen.refs && gen.refs.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  {gen.refs.map((r) => (
                    <div key={r.key} style={{ marginTop: 4 }}>
                      <div style={{ fontSize: 12, color: P.sub }}>
                        比べたCS入賞リスト：{r.name}
                        {gen.refRes && gen.refRes[r.key] && !gen.refRes[r.key].error ? `（簡単な対戦で${pct(gen.refRes[r.key].wwr)}）` : ""}
                      </div>
                      <DeckListView list={r.cards} label={`${r.name}の入賞リストを画像で見る`} title={r.name} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {((gen.pend || []).length > 0 || benchOn) && (
            <div style={{ ...card(P), position: "sticky", bottom: 8, fontSize: 12.5 }}>
              <b>本物のCPU対戦で確かめ中（{(gen.pend || []).length}案）</b>
              {(gen.pend || []).map((c) => {
                const v = realOf(c);
                return (
                  <div key={c.id} style={{ marginTop: 3, color: P.sub }}>
                    {c.label}：{v ? realLine(v).replace("本物のCPU対戦で確かめ中", "") : "—"}
                  </div>
                );
              })}
              {benchNow && <div style={{ marginTop: 4 }}>いま：{benchNow}</div>}
              <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                {benchOn ? (
                  <button onClick={() => (benchRef.current.stop = true, (benchRef.current.aborted = true))} style={btn(P)}>
                    止める
                  </button>
                ) : (
                  <button onClick={() => runBench(gen)} style={btn(P, true)}>
                    続きを測る
                  </button>
                )}
              </div>
            </div>
          )}
          <div style={{ fontSize: 11, color: P.sub }}>
            案は、同じ型のCS入賞リスト（今週のサンプル）と、環境で多い3つの相手に同じ数だけ本物のCPU対戦（CPU本体・見えない画面で速く回す）をさせて比べ、役わりの枚数が崩れず、勝率がはっきり上回ったものだけ出しています（1案あたり12〜36試合）。{gen.env.note}。
          </div>
        </>
      )}
    </div>
  );
}
