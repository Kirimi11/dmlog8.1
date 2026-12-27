// CPUと構築する：デッキの案の見せ方（2026-12-26 画面の整理で BuildScreen.jsx から分けた）
// DeckRow：会話や一覧に出す小さい札（押すと開く）／DeckDetail：開いた中身／EditPanel：直す
import React, { useMemo, useState } from "react";
import { findCard, CivDots, DeckListView, CardImage, useNickBook } from "../cards.jsx";
import { nickNames } from "../cardNick.js"; // カードの呼び名（略称）
import { swapCards, resolveName } from "./buildGen.js";
import { short } from "./buildCards.js";
import { pill } from "../ChatKit.jsx";

export const pct = (x) => (x == null ? "—" : `${Math.round(x * 100)}%`);
export const btn = (P, on = false, extra = {}) => pill(P, on, extra);
export const card = (P) => ({ padding: "10px 12px", borderRadius: 14, background: P.card, border: `1px solid ${P.line}`, fontSize: 13.5, lineHeight: 1.55, color: P.text });
export const tag = (bg, fg = "#fff") => ({ display: "inline-block", padding: "1px 7px", borderRadius: 8, background: bg, color: fg, fontSize: 11, fontWeight: 700, marginRight: 4 });

// 教えどおりの案（c.asked）は、入賞リストより弱くても差を見せて、選ぶのはユーザーにする
export function strength(c, v, P) {
  const blue = "#4f93e6";
  const red = "#d0533b";
  if (c.same) return { t: "入賞リストが、もう教えに合っている", c: blue };
  if (c.noTest) return { t: `対戦では測れない（${c.noTest}）`, c: P.sub };
  if (!v) return { t: c.judge ? c.judge.why : "", c: P.sub };
  if (v.state === "measuring") return { t: `対戦で確かめ中 ${Math.min(v.a.games, v.b.games)}/12試合${v.a.wr != null && v.b.wr != null ? `（いま${pct(v.a.wr)}・入賞リスト${pct(v.b.wr)}）` : ""}`, c: P.sub };
  const d = Math.round((v.a.wr - v.b.wr) * 100);
  const w = `${pct(v.a.wr)}（入賞リスト${pct(v.b.wr)}・${v.a.games}試合）`;
  return v.state === "stronger" ? { t: `入賞リストより${d}ポイント強い：${w}`, c: blue } : { t: d < 0 ? `入賞リストより${-d}ポイント弱い：${w}` : `入賞リストとほぼ同じ強さ：${w}`, c: d < 0 ? red : P.sub };
}
// どの教えで何が変わったか
export function TaughtLines({ P, taught, max = 9 }) {
  if (!taught || !taught.length) return null;
  const list = [...taught].sort((a, b) => (b.items.some((x) => x.from !== x.to) ? 1 : 0) - (a.items.some((x) => x.from !== x.to) ? 1 : 0));
  return (
    <div style={{ fontSize: 12.5, lineHeight: 1.5 }}>
      {list.slice(0, max).map((r) => (
        <div key={r.id} style={{ display: "flex", gap: 6 }}>
          <span aria-hidden="true" style={{ color: r.ok ? P.accent : P.sub, fontWeight: 700 }}>{r.ok ? "✓" : "△"}</span>
          <span style={{ minWidth: 0 }}>
            {r.say}
            <span style={{ color: P.sub }}>（{r.items.map((x) => (x.nm && r.say.includes(x.nm) && r.items.length === 1 ? x.t.replace(x.nm, "").trim() : x.t)).join("・")}{r.ok ? "" : "。ここまでしか寄せられなかった"}）</span>
          </span>
        </div>
      ))}
      {list.length > max && <div style={{ color: P.sub }}>ほかに{list.length - max}個</div>}
    </div>
  );
}
// 会話の中の小さい札：代表のカード・強さ・使った教え。押すとくわしく開く
export function DeckRow({ P, c, db, real, onOpen }) {
  const st = strength(c, real, P);
  const faces = [...new Set([...(c.swaps || []).map((w) => w.in), ...(c.faces || []), ...[...c.cards].sort((a, b) => b.q - a.q).map((x) => x.n)])].slice(0, 4);
  return (
    <button onClick={onOpen} aria-label={`${c.label}をくわしく見る`} style={{ display: "block", width: "100%", textAlign: "left", fontFamily: "inherit", cursor: "pointer", ...card(P) }}>
      <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <b style={{ fontSize: 14.5, flex: 1, minWidth: 0 }}>{c.label}</b>
        <CivDots civs={c.civ} />
        <span aria-hidden="true" style={{ color: P.sub, fontSize: 18, lineHeight: 1 }}>›</span>
      </span>
      <span style={{ display: "flex", gap: 10, marginTop: 6 }}>
        <span style={{ display: "flex", gap: 3, flexShrink: 0 }}>
          {faces.map((n) => (
            <CardImage key={n} card={findCard(db, n)} name={n} width={38} />
          ))}
        </span>
        <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, lineHeight: 1.45 }}>
          <span style={{ display: "block", color: st.c, fontWeight: 600 }}>{st.t}</span>
          {(c.swaps || []).length > 0 && <span style={{ display: "block", color: P.sub }}>入賞リストから{c.swaps.reduce((a, w) => a + w.q, 0)}枚入れ替え</span>}
        </span>
      </span>
      {c.taught && c.taught.length > 0 && (
        <span style={{ display: "block", marginTop: 6, paddingTop: 6, borderTop: `1px solid ${P.line}` }}>
          <span style={{ display: "block", fontSize: 11.5, color: P.sub }}>使った教え</span>
          <TaughtLines P={P} taught={c.taught} max={2} />
        </span>
      )}
    </button>
  );
}

// ---- 強さの一言 ----
export function DeckDetail({ P, c, unauto, versions = [], onShowVer, onEditFrom, onDelVer, real }) {
  const [open, setOpen] = useState(false);
  const [hist, setHist] = useState(false);
  const s = c.solo || {};
  const un = Object.keys(unauto || {}).filter((n) => c.cards.some((x) => x.n === n));
  return (
    <div style={{ fontSize: 13.5, lineHeight: 1.55, color: P.text }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <CivDots civs={c.civ} />
        {c.novel && <span style={tag("#7a4fd1")}>新案</span>}
        {c.novel && un.length > 0 && <span style={tag("#9a9a9a")}>未検証</span>}
        {un.length > 0 && <span style={tag("#c98a1a")}>自動でない {un.length}種</span>}
        {c.missing && c.missing.length > 0 && <span style={tag("#b5432e")}>持っていない {c.missing.length}種</span>}
      </div>
      {c.axisWhy && <div style={{ fontSize: 12, marginTop: 4, color: P.sub }}>{c.axisWhy}</div>}
      <div style={{ fontSize: 14, fontWeight: 700, marginTop: 4, color: strength(c, real, P).c }}>{strength(c, real, P).t}</div>
      {c.asked && real && real.state === "notStronger" && real.a.wr < real.b.wr && <div style={{ fontSize: 12.5 }}>教わったとおりに組むと、この対戦では少し下がりました。使うかどうかは、あなたが決めてください。</div>}
      {c.taught && c.taught.length > 0 && (
        <div style={{ ...card(P), margin: "8px 0" }}>
          <div style={{ fontSize: 11.5, color: P.sub }}>使った教え（入賞リスト → この案）</div>
          <TaughtLines P={P} taught={c.taught} />
        </div>
      )}
      {c.judge && c.judge.ok && !real && <div style={{ fontSize: 12.5, marginTop: 4, color: "#2f7fd8" }}>{c.refName ? `CS入賞リスト（${c.refName}）とくらべて：` : ""}{c.judge.why}</div>}
      {c.swaps && c.swaps.length > 0 && (
        <div style={{ marginTop: 6, fontSize: 12.5 }}>
          <div style={{ color: P.sub, fontSize: 11.5 }}>入れ替え（入賞リストから）</div>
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
      <DeckListView list={c.cards} label="リスト" title={c.label} defaultOpen />
      <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
        <button onClick={() => setOpen(!open)} aria-expanded={open} style={btn(P, open)}>
          カードごとの理由
        </button>
        {versions.length > 1 && (
          <button onClick={() => setHist(!hist)} aria-expanded={hist} style={btn(P, hist)}>
            編集履歴（{versions.length}版）
          </button>
        )}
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
                <button onClick={() => onEditFrom(v.id)} style={btn(P, false, { padding: "3px 8px", fontSize: 11.5 })}>
                  この版から直す
                </button>
                {v.ver > 0 && (
                  <button onClick={() => window.confirm(`版${v.ver}を消しますか？`) && onDelVer(v.id)} style={btn(P, false, { padding: "3px 8px", fontSize: 11.5 })}>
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
export function EditPanel({ P, c, ctx, pool, onDone, onCancel, suggest }) {
  const [outN, setOutN] = useState("");
  const [q, setQ] = useState("");
  const [inN, setInN] = useState("");
  const [why, setWhy] = useState("");
  const [edits, setEdits] = useState([]);
  const [cards, setCards] = useState(c.cards);
  const book = useNickBook();
  const sugg = useMemo(() => {
    const k = q.trim();
    const inDeck = new Set(cards.map((x) => x.n));
    const fromPool = (pool || []).filter((x) => !inDeck.has(x.n) && (!k || x.n.includes(k))).sort((a, b) => b.syn + b.cooc - (a.syn + a.cooc)).slice(0, 8).map((x) => x.n);
    if (k.length >= 2 && fromPool.length < 3) {
      const n = resolveName(ctx, k);
      if (n && !fromPool.includes(n)) fromPool.unshift(n);
    }
    const nick = nickNames(k).map((n) => (ctx.find(n) || {}).n).filter((n) => n && !inDeck.has(n)); // 呼び名（略称）のカードを先に
    return [...new Set([...nick, ...fromPool])];
  }, [q, cards, pool, ctx, book]); // eslint-disable-line react-hooks/exhaustive-deps
  // 組み方の教えに合わせるなら、どれを入れ替えるか（教えと合わない所がある時だけ）
  const tip = useMemo(() => (suggest ? suggest(cards) : null), [cards, suggest]);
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
    <div style={{ fontSize: 13.5, lineHeight: 1.55, color: P.text }}>
      {tip && tip.swaps.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 12, color: P.sub, marginBottom: 4 }}>教えに合わせるなら（押すと下に入ります）</div>
          {tip.swaps.slice(0, 3).map((w) => (
            <button key={w.out + w.in} onClick={() => (setOutN(w.out), setInN(w.in), setWhy(w.why))} style={{ ...btn(P), display: "block", width: "100%", textAlign: "left", borderRadius: 12, marginBottom: 4, fontWeight: 600 }}>
              −{short(w.out)} ＋{short(w.in)}
              <span style={{ display: "block", fontSize: 11.5, fontWeight: 400, color: P.sub }}>{w.why}</span>
            </button>
          ))}
        </div>
      )}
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
