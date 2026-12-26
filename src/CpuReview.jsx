// 対戦後の振り返り（担当 cpurl。2026-12-22〜）：ターンごとに、その時の盤面（CPUの手札・マナ・場・シールド、相手の場）をスクショのように並べ、
// CPUの考え（狙い・計画・候補と試し打ちの勝率・した事）を出す。ターンごとにアドバイスや「なぜ？」を送って話し合える（cpu.js の discussTurn）。
// 「あとでにする」でためて、チャットとは別の「振り返り」の画面（ReviewScreen）で答える。データは cpuReview.js。
import React, { useEffect, useRef, useState } from "react";
import { askBox } from "./askBox.jsx";
import { palette, useCards, findCard } from "./cards.jsx";
import { cpuFlags } from "./cpuFlags.js";
import { trainOn } from "./cpuLock.js";
import { propose } from "./cpuPropose.js";
import { turningPoints, reviewOf, latestReview, thinkOf, actText, reviewOn, setReviewOn, loadReviews, markReview, dropReviews, dropAllReviews, reviewTitle } from "./cpuReview.js";
import { stockReview } from "./cpu.js";
import { loadNickEnv } from "./cardNick.js"; // カードの呼び名（略称）
import { talkTurn, talkCpu, thinkPlan } from "./cpuTalk.js"; // 担当 cpurl：Gemini が主役で考える会話・作戦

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
        <div style={{ fontSize: 11, color: P.sub }}>{on ? "CPUと対戦が終わったら、ターンごとのCPUの考えと盤面を出します" : "対戦後に振り返りを出しません（この画面からは見られます）"}</div>
      </div>
      <button role="switch" aria-checked={on} aria-label="対戦後の振り返り" onClick={() => setOn(setReviewOn(!on))} style={{ flexShrink: 0, position: "relative", width: 52, height: 30, borderRadius: 15, border: "none", padding: 0, background: on ? P.accent : P.line, cursor: "pointer" }}>
        <span style={{ position: "absolute", top: 3, left: on ? 25 : 3, width: 24, height: 24, borderRadius: 12, background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.3)" }} />
      </button>
    </div>
  );
}

// id：振り返りの id（なければいちばん新しい対戦）。keys・meKeys・cards・cardAttr は教える（teachCpu）と同じ
export default function CpuReview({ id = "", onClose, zIndex = 130, keys = [], meKeys = [], cards = [], cardAttr = null }) {
  const P = palette();
  const G = (id && reviewOf(id)) || latestReview();
  const th = thinkOf(G);
  const { db: cardDb } = useCards(true);
  const cardOf = (n) => (cardDb ? findCard(cardDb, n) : null);
  useEffect(() => {
    loadNickEnv();
  }, []);
  const [ti, setTi] = useState(0);
  const [txt, setTxt] = useState("");
  const [talk, setTalk] = useState({}); // ターンごとの話し合い { t: [{ who, t }] }
  const [stocked, setStocked] = useState(false);
  const [plan, setPlan] = useState(""); // 作戦（次の対戦の考え方）
  const alive = useRef(true);
  useEffect(() => ((alive.current = true), () => { alive.current = false; }), []);
  const makePlan = async () => {
    setPlan("考えているよ…");
    let deck = [];
    try {
      deck = ((JSON.parse(localStorage.getItem("dmlog_cpu_deck") || "null") || {}).cards || []).filter((x) => x && x.n).map((x) => ({ n: x.n, q: +x.q || 1, c: cardOf(x.n) }));
    } catch {
      deck = [];
    }
    const r = deck.length ? await thinkPlan({ deck, keys, G, propose }).catch(() => null) : null;
    if (alive.current) setPlan(r ? `${r.text}${r.n ? `\n（「改善の提案」に${r.n}つの考えとして出したよ。「入れる」を押したら、このデッキの時に使うね）` : ""}` : deck.length ? "いまは Gemini に聞けなかった。少しあとで、もう一度押してね。" : "CPUのデッキの記録が見つからなかった。");
  };
  const turns = (G && G.turns) || [];
  const T = turns[Math.min(ti, Math.max(0, turns.length - 1))];
  const send = () => {
    const t = txt.trim();
    if (!t || !T) return;
    const t0 = T.t;
    const say = (m) => alive.current && setTalk((o) => ({ ...o, [t0]: [...(o[t0] || []).filter((x) => !x.wait), { who: "cpu", t: m }] }));
    talkTurn(G, T, th[t0] || [], t, { keys, meKeys, cards, attr: cardAttr, card: cardOf, db: cardDb, ...(trainOn() ? { propose } : {}), onLesson: trainOn() ? (l) => propose({ key: `lesson:${l.prefer}>${l.over}:${l.when}`, kind: "lesson", title: `${l.when === "cheat" ? "相手が踏み倒し（マナより重いクリーチャー）を使う時は、" : "同じ場面では、"}《${l.over.split("／")[0]}》より《${l.prefer.split("／")[0]}》を先に出す`, why: l.why, ev: `振り返りの${l.t}ターン目にあなたが教えてくれた手を、カードの効果と相手の動きで確かめた`, data: l }) : null })
      .then((r) => say(r || "うまく考えられなかった。もう一度送ってみてね。"))
      .catch(() => say("うまく考えられなかった。もう一度送ってみてね。"));
    markReview(G.id, { done: Date.now(), stock: 0 });
    setTalk((o) => ({ ...o, [T.t]: [...(o[T.t] || []), { who: "you", t }, { who: "cpu", t: "考えているよ…", wait: 1 }] }));
    setTxt("");
  };
  const stock = () => {
    if (G && stockReview(G)) setStocked(true);
    onClose && onClose();
  };
  const ths = T ? th[T.t] || [] : [];
  const aim = ths.filter((e) => e.aim).slice(-1)[0];
  const picks = ths.filter((e) => e.cands && e.cands.length > 1);
  // 見直すとよいターン（持ち主が「改善の提案」で入れた時だけ）
  const tps = cpuFlags().review ? turningPoints(G, th) : [];
  return (
    <div style={{ position: "fixed", inset: 0, zIndex, background: "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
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
                  {x.t}ターン目{(talk[x.t] || []).length ? "・話した" : ""}{tps.some((p) => p.t === x.t) ? "・見直す" : ""}
                </button>
              ))}
            </div>
            {tps.length > 0 && (
              <div style={{ padding: "6px 12px", fontSize: 12, color: P.sub, borderBottom: `1px solid ${P.line}` }}>
                見直すとよいターン：{tps.map((p) => `${p.t}ターン目（勝率 ${p.from}%→${p.to}%）`).join("、")}
              </div>
            )}
            <div style={{ flex: 1, overflowY: "auto", padding: "10px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
              <Board P={P} s={T.snap} />
              <div style={{ padding: "8px 10px", borderRadius: 10, border: `1px solid ${P.line}`, fontSize: 13, lineHeight: 1.6 }}>
                <div style={{ fontSize: 11, color: P.sub }}>CPUの考え</div>
                {aim ? <div>狙い：<b>{aim.aim.text}</b>{aim.aim.why ? `（${aim.aim.why}）` : ""}{(aim.aim.plan || []).length ? <div style={{ fontSize: 12, color: P.sub }}>計画：{aim.aim.plan.join(" → ")}</div> : null}</div> : null}
                {picks.map((e, i) => (
                  <div key={i} style={{ marginTop: 4 }}>
                    {{ charge: "マナ", use: "使うカード", atk: "攻撃" }[e.kind] || e.kind}：{e.cands.map((c) => `${c.label} ${c.rate}%`).join("・")} → <b>{e.pick}</b>{e.teach ? <div style={{ fontSize: 12, color: P.sub }}>{e.teach}</div> : null}
                  </div>
                ))}
                <div style={{ marginTop: 4 }}>した事：{(T.acts || []).length ? T.acts.map(actText).join("、") : "なし"}</div>
              </div>
              {trainOn() && G.end && ti === turns.length - 1 && (
                <div style={{ fontSize: 13, lineHeight: 1.6 }}>
                  <button onClick={makePlan} disabled={plan === "考えているよ…"} style={{ padding: "6px 14px", borderRadius: 16, border: `1.5px solid ${P.accent}`, background: "transparent", color: P.accent, fontSize: 12.5, fontFamily: "inherit" }}>この対戦と教えから、次の作戦を考える</button>
                  {plan && <div role="status" style={{ marginTop: 6, padding: "8px 10px", borderRadius: 10, border: `1px solid ${P.line}`, whiteSpace: "pre-wrap" }}>{plan}</div>}
                </div>
              )}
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

// 「振り返り」の画面（CPUとチャットとは別。デッキの画面の入口から）：対戦の一覧・オンオフ・あとで振り返るもの・まとめて答える／選んで消す／全部消す
export function ReviewScreen({ onClose, keys = [], meKeys = [], cards = [], cardAttr = null }) {
  const P = palette();
  const [, setN] = useState(0);
  const [openId, setOpenId] = useState("");
  const [sel, setSel] = useState(() => new Set());
  const [bulk, setBulk] = useState("");
  const [msg, setMsg] = useState("");
  const list = [...loadReviews()].filter((g) => g.turns && g.turns.length).sort((a, b) => (b.stock ? 1 : 0) - (a.stock ? 1 : 0) || (b.at || 0) - (a.at || 0));
  const re = () => setN((n) => n + 1);
  const { db: bulkDb } = useCards(true);
  // 選んだ振り返りにまとめて答える：1つの教えとして考える。選んだものは話し終えたにする
  const sendBulk = () => {
    const ids = [...sel];
    setMsg("CPU：考えているよ…");
    talkCpu(bulk, { keys, meKeys, cards, attr: cardAttr, card: (n) => (bulkDb ? findCard(bulkDb, n) : null), db: bulkDb, noAsk: true, scene: null, ...(trainOn() ? { propose } : {}) })
      .then((r) => (ids.forEach((x) => markReview(x, { done: Date.now(), stock: 0 })), setMsg(`CPU：${r || "覚えたよ。"}`), re()))
      .catch(() => setMsg("CPU：うまく考えられなかった。もう一度送ってみてね。"));
    setSel(new Set());
    setBulk("");
  };
  const toggle = (id) => setSel((o) => { const n = new Set(o); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const btn = (c) => ({ padding: "5px 10px", borderRadius: 14, border: `1px solid ${c || P.line}`, background: "transparent", color: c || P.text, fontSize: 12, fontFamily: "inherit" });
  return (
    <>
    <div style={{ position: "fixed", inset: 0, zIndex: 120, background: "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 520, height: "82vh", background: P.bg, color: P.text, borderRadius: "16px 16px 0 0", display: "flex", flexDirection: "column", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", borderBottom: `1px solid ${P.line}` }}>
          <b style={{ flex: 1, fontSize: 15 }}>振り返り</b>
          <button onClick={onClose} style={btn()}>閉じる</button>
        </div>
        <ReviewSwitch style={{ padding: "8px 14px", borderBottom: `1px solid ${P.line}` }} />
        <div style={{ flex: 1, overflowY: "auto", padding: "10px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.5 }}>CPUと対戦した後の、ターンごとの盤面とCPUの考えです。開いてターンごとにアドバイスや「なぜ？」を送ると、CPUが答えて覚えます。「あとで」にしたものが上に出ます。</div>
          {msg && <div style={{ padding: "8px 10px", borderRadius: 10, border: `1.5px solid ${P.accent}`, fontSize: 13, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{msg}</div>}
          {!list.length && <div style={{ color: P.sub, fontSize: 13, textAlign: "center", marginTop: 30 }}>まだ振り返りはありません。CPUと対戦すると、ここにたまります。</div>}
          {list.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "8px 10px", borderRadius: 10, border: `1px dashed ${P.line}` }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button onClick={() => setSel(sel.size === list.length ? new Set() : new Set(list.map((g) => g.id)))} style={btn()}>{sel.size === list.length ? "選ぶのをやめる" : "全部選ぶ"}</button>
                {sel.size > 0 && <button onClick={async () => (await askBox(`選んだ${sel.size}件の振り返りを消しますか？`, { ok: "消す", danger: true })) && (dropReviews([...sel]), setSel(new Set()), re())} style={btn()}>選んだ{sel.size}件を消す</button>}
                <button onClick={async () => (await askBox(`振り返り${list.length}件を全部消しますか？`, { ok: "消す", danger: true })) && (dropAllReviews(), setSel(new Set()), re())} style={btn(P.accent)}>全部消す</button>
              </div>
              {sel.size > 0 && (
                <form onSubmit={(e) => (e.preventDefault(), bulk.trim() && sendBulk())} style={{ display: "flex", gap: 6 }}>
                  <input value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={`選んだ${sel.size}件にまとめて答える`} aria-label="選んだ振り返りにまとめて答える" style={{ flex: 1, minWidth: 0, padding: "7px 11px", borderRadius: 18, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 16, fontFamily: "inherit" }} />
                  <button type="submit" disabled={!bulk.trim()} style={{ padding: "7px 14px", borderRadius: 18, border: "none", background: bulk.trim() ? P.accent : P.line, color: "#fff", fontSize: 13, fontFamily: "inherit" }}>まとめて答える</button>
                </form>
              )}
            </div>
          )}
          {list.map((g) => (
            <div key={g.id} style={{ padding: "9px 10px", borderRadius: 10, background: P.card, border: `1px solid ${g.stock ? P.accent : P.line}` }}>
              <label style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                <input type="checkbox" checked={sel.has(g.id)} onChange={() => toggle(g.id)} aria-label="この振り返りを選ぶ" style={{ marginTop: 3 }} />
                <span style={{ flex: 1, fontSize: 13.5, lineHeight: 1.5 }}>
                  {reviewTitle(g)}
                  <span style={{ display: "block", fontSize: 11, color: P.sub }}>{g.stock ? "あとで振り返る" : g.done ? "話した" : "まだ話していない"}</span>
                </span>
              </label>
              <div style={{ display: "flex", gap: 6, marginTop: 6, justifyContent: "flex-end" }}>
                <button onClick={() => setOpenId(g.id)} style={{ ...btn(P.accent), borderWidth: 1.5 }}>振り返る</button>
                <button onClick={() => (dropReviews([g.id]), re())} aria-label="この振り返りを消す" style={btn()}>消す</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
    {openId && <CpuReview id={openId} zIndex={130} onClose={() => (setOpenId(""), re())} keys={keys} meKeys={meKeys} cards={cards} cardAttr={cardAttr} />}
    </>
  );
}
