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
import { forge, judge } from "./buildBase.js";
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
// 案と編集履歴（版）を端末に残す。同期はしない（いちばん新しい1回ぶん）
const HIST_KEY = "dmlog_build_hist";
function loadHist() {
  try {
    const j = JSON.parse(localStorage.getItem(HIST_KEY) || "null");
    return j && Array.isArray(j.cands) ? j : null;
  } catch {
    return null;
  }
}
function saveHist(g) {
  try {
    if (!g) return localStorage.removeItem(HIST_KEY);
    const keep = (c) => ({ id: c.id, root: c.root, parent: c.parent, ver: c.ver || 0, edits: c.edits || [], label: c.label, cards: c.cards, why: c.why, aim: c.aim, civ: c.civ, solo: c.solo, swaps: c.swaps, judge: c.judge, refName: c.refName, axisName: c.axisName, axisWhy: c.axisWhy, novel: c.novel, wr: c.wr });
    localStorage.setItem(HIST_KEY, JSON.stringify({ at: Date.now(), sid: g.sid, ax: { names: g.ax.names || [], sample: null, races: g.ax.races || [] }, cands: g.cands.map(keep), held: (g.held || []).slice(0, 20) }));
  } catch {
    /* 端末の容量がいっぱいのときは残さない */
  }
}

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
function CandCard({ P, c, picked, onPick, res, unauto, onEdit, onSave, testing, versions = [], onShowVer, onEditFrom, onDelVer }) {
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
        {res && !res.error && onEdit && (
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
  const [saved, setSaved] = useState(() => loadHist());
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
    // ① 比べる基準：同じ型のCS入賞リスト（今週のサンプル）を同じ相手・同じ試合数で戦わせる
    const refRes = {};
    for (const r of g.refs) {
      setBusy(`比べるCS入賞リスト（${r.name}）を試合させています…`);
      refRes[r.key] = await testCandidate({ cards: r.cards }, env1, { lookup: look, model, games: 12 });
    }
    // ② 案ごとに、役わりの枚数・自動で処理できるか・試合で入賞リストをはっきり上回るかを見る。上回ったものだけ試合数を増やしてもう一度
    const pass = [];
    const held = [];
    const res2 = {};
    const refRes2 = {};
    for (let i = 0; i < g.cands.length; i++) {
      const c = g.cands[i];
      const ref = g.refs.find((r) => r.key === c.ref) || { cards: [], name: "" };
      c.refName = ref.name;
      setBusy(`案を入賞リストとくらべています（${i + 1}/${g.cands.length}）…`);
      let j = judge(c, null, refRes[c.ref], un, ref.cards);
      let res = null;
      if (j.need) {
        res = await testCandidate(c, env1, { lookup: look, model, games: 12 });
        j = judge(c, res, refRes[c.ref], un, ref.cards);
        if (j.ok) {
          setBusy(`入賞リストを上回ったので、試合数を増やして確かめています（${c.label}）…`);
          if (!refRes2[c.ref]) refRes2[c.ref] = await testCandidate({ cards: ref.cards }, env1, { lookup: look, model, games: 30, seed: 777 });
          res = await testCandidate(c, env1, { lookup: look, model, games: 30, seed: 777 });
          j = judge(c, res, refRes2[c.ref], un, ref.cards);
        }
      }
      c.judge = j;
      c.wr = res && !res.error ? res.wwr : null;
      if (j.ok) {
        c.root = c.id;
        c.ver = 0;
        pass.push(c);
        res2[c.id] = res;
      } else held.push({ label: c.label, why: j.why, wr: c.wr, unreliable: !!j.unreliable, cards: c.cards, refName: ref.name });
    }
    const st = startSession(learnRef.current, p, pass);
    commitLearn(st.learn);
    setUnauto(un);
    const ng = { ...g, cands: pass, held, refRes, env: env1, sid: st.sid, ctx: ctx1 };
    setGen(ng);
    saveHist(ng);
    setShown({});
    setPicked([]);
    setResults(res2);
    setBusy("");
    const refNames = g.refs.map((r) => r.name).join("・");
    const bad = [...new Set(held.filter((h) => h.unreliable).map((h) => h.refName))];
    say(
      "cpu",
      pass.length
        ? `CS入賞リスト（${refNames}）とくらべて、はっきり上回った案が${pass.length}個あります。入れ替えたカードごとの理由と数字は各案に書いています。`
        : `今回は、CS入賞リスト（${refNames}）をはっきり上回る案は見つかりませんでした。弱くなるかもしれない案は出していません。試した${held.length}案と結果は「出さなかった案」にあります。${bad.length ? `\n${bad.join("・")}は、自動で処理できないカードがあるなどで、いまの試合の仕組みでは強さを正しく測れません。` : ""}`
    );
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
    setPicked((p) => [...p, id]);
    await runTests([id], [nc]);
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
  const openSaved = () => {
    if (!saved) return;
    const env1 = envDecks(tier, metaShares, discardList(prefs, envDecks(tier, metaShares, [])));
    setGen({ ax: saved.ax, cands: saved.cands, held: saved.held || [], refs: [], pool: [], env: env1, sid: saved.sid, ctx });
    setResults({});
    setSaved(null);
    say("cpu", `前回の案と編集履歴を開きました（${saved.cands.length}版）。`);
  };
  const roots = gen ? gen.cands.filter((c) => !c.ver) : [];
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
        {saved && !gen && !busy && (
          <button onClick={openSaved} style={btn(P, false, { alignSelf: "flex-start", fontSize: 12 })}>
            前回の案と編集履歴を開く（{saved.cands.length}版）
          </button>
        )}
        {busy && <div style={{ fontSize: 12.5, color: P.sub }}>{busy}</div>}
        <div ref={endRef} />
        <div style={{ display: "flex", gap: 6 }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && send(input)} placeholder="答えを入力" aria-label="答え" style={{ flex: 1, minWidth: 0, padding: "9px 10px", borderRadius: 10, border: `1px solid ${P.line}`, fontSize: 16, background: P.bg, color: P.text }} />
          <button disabled={!!busy || !input.trim()} onClick={() => send(input)} style={btn(P, true)}>
            送る
          </button>
        </div>
        <div style={{ fontSize: 11, color: P.sub }}>
          レギュレーション：{regLabel(regId)}
          {env && env.format === "original" && regId !== "original" ? "（環境のデッキはオリジナルのCS結果で見ています）" : ""}・環境：{env ? `${env.period || env.week}（${env.decks.length}デッキ）` : "—"}
        </div>
      </div>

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
                onPick={results[c.id] ? null : () => setPicked((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id]))}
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
          <div style={{ position: "sticky", bottom: 8, display: "flex", gap: 6 }}>
            {progress ? (
              <>
                <div style={{ ...card(P), flex: 1, fontSize: 12.5 }}>
                  {progress.label}を試しています（{progress.i + 1}/{progress.n}）… {Math.round((progress.done / Math.max(1, progress.total)) * 100)}%
                </div>
                <button onClick={() => abortRef.current && (abortRef.current.aborted = true)} style={btn(P)}>
                  止める
                </button>
              </>
            ) : (
              <button disabled={!picked.filter((id) => !results[id]).length} onClick={() => runTests(picked.filter((id) => !results[id]))} style={btn(P, true, { flex: 1, padding: "12px 0", borderRadius: 10 })}>
                選んだ案をCPUで試す（{picked.filter((id) => !results[id]).length}個）
              </button>
            )}
          </div>
          <div style={{ fontSize: 11, color: P.sub }}>
            案は、同じ型のCS入賞リスト（今週のサンプル）と同じ相手・同じ試合数で戦わせ、役わりの枚数が崩れず、勝率がはっきり上回り、苦手な相手を増やさないものだけ出しています。試合はCPUの練習用の簡単な対戦（効果はおおまかにしか読まない）で、確かめは1つの相手に30試合ずつ。侵略・メクレイドなどは「実際に出せるターン」に直して入れています。{gen.env.note}。
          </div>
        </>
      )}
    </div>
  );
}
