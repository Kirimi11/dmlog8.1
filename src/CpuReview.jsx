// 対戦後の振り返り（担当 cpurl。2026-12-22〜）：ターンごとに、その時の盤面（CPUの手札・マナ・場・シールド、相手の場）をスクショのように並べ、
// CPUの考え（狙い・計画・候補と試し打ちの勝率・した事）を出す。ターンごとにアドバイスや「なぜ？」を送って話し合える（cpu.js の discussTurn）。
// 「あとでにする」でためて、チャットとは別の「振り返り」の画面（ReviewScreen）で答える。データは cpuReview.js。
import React, { useEffect, useRef, useState } from "react";
import { askBox } from "./askBox.jsx";
import { palette, useCards, findCard, CardZoom } from "./cards.jsx";
import { cpuFlags } from "./cpuFlags.js";
import { trainOn } from "./cpuLock.js";
import { propose } from "./cpuPropose.js";
import { turningPoints, reviewOf, latestReview, thinkOf, actText, reviewOn, setReviewOn, loadReviews, markReview, dropReviews, dropAllReviews, reviewTitle } from "./cpuReview.js";
import { stockReview } from "./cpu.js";
import { loadNickEnv } from "./cardNick.js"; // カードの呼び名（略称）
import { HoldNote, useTalkWait } from "./TalkHold.jsx"; // Gemini が答えられない時の返事待ち
import { useCpuChat } from "./CpuChat.jsx";
import { loadDetail, detailText } from "./reviewDetail.js"; // 12-28：くわしい盤面・効果で選んだ物
import ReviewBoard, { PickCard } from "./ReviewBoard.jsx";
import { ChatSheet, Bubble, ChatInput, Empty, pill } from "./ChatKit.jsx"; // チャットと同じ形
import { talkTurn, talkCpu, thinkPlan, HOLD_SAY } from "./cpuTalk.js"; // 担当 cpurl：Gemini が主役で考える会話・作戦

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
  // ターンごとの話し合い：チャットの行のうち、この対戦のそのターンの物（閉じて開き直しても残る）
  const chat = useCpuChat();
  const rowsOf = (t) => (G ? chat.filter((x) => x.pos && x.pos.g === G.id && x.pos.t === t && x.user) : []);
  const lastHold = chat.filter((x) => x.hold && !x.wait).slice(-1)[0];
  const [stocked, setStocked] = useState(false);
  const [plan, setPlan] = useState(""); // 作戦（次の対戦の考え方）
  // 12-28：同じ対戦のリプレイから、1手ごとの盤面と、効果で選んだ物を読む（undefined：読んでいる、null：残っていない）
  const [D, setD] = useState(undefined);
  const [boardAt, setBoardAt] = useState(-1); // くわしい盤面のページで見せる手
  const [zoomN, setZoomN] = useState("");
  const [morePk, setMorePk] = useState(-1); // 全部見せるターン
  const alive = useRef(true);
  useEffect(() => {
    let on = true;
    const get = () => loadDetail(G).then((d) => on && setD(d));
    if (!G) return void setD(null);
    get();
    const t = G.end && Date.now() - G.end < 20000 ? setTimeout(get, 2500) : 0; // 対戦のすぐ後は、リプレイを書き終えるのが少し後
    return () => { on = false; clearTimeout(t); };
  }, [G && G.id]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const talkOpts = { keys, meKeys, cards, attr: cardAttr, card: cardOf, db: cardDb, ...(trainOn() ? { propose } : {}) };
  useTalkWait(talkOpts);
  const send = () => {
    const t = txt.trim();
    if (!t || !T) return;
    talkTurn(G, T, th[T.t] || [], t, { ...talkOpts, detail: detailText(D, T.t, cardOf), onLesson: trainOn() ? (l) => propose({ key: `lesson:${l.prefer}>${l.over}:${l.when}`, kind: "lesson", title: `${l.when === "cheat" ? "相手が踏み倒し（マナより重いクリーチャー）を使う時は、" : "同じ場面では、"}《${l.over.split("／")[0]}》より《${l.prefer.split("／")[0]}》を先に出す`, why: l.why, ev: `振り返りの${l.t}ターン目にあなたが教えてくれた手を、カードの効果と相手の動きで確かめた`, data: l }) : null }).catch(() => {});
    markReview(G.id, { done: Date.now(), stock: 0 });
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
  const dT = D && T ? D.turns[T.t] : null, pks = dT ? dT.picks : []; // このターンに効果で選んだ物
  const menu = [
    G && !stocked && { label: "あとでにする", desc: "「振り返り」の一覧に残して閉じます", onClick: stock },
    trainOn() && G && G.end && turns.length > 0 && { label: "次の作戦を考える", desc: "この対戦と教えから、次の対戦の考え方を出します", disabled: plan === "考えているよ…", onClick: () => (setTi(turns.length - 1), makePlan()) },
  ].filter(Boolean);
  return (
    <ChatSheet
      P={P}
      zIndex={zIndex}
      title="振り返り"
      sub={G && G.end ? `CPUの${G.cpuWin ? "勝ち" : "負け"}` : ""}
      onClose={onClose}
      menu={menu}
      scrollKey={T && rowsOf(T.t).length ? `${T.t}:${rowsOf(T.t).length}:${rowsOf(T.t).slice(-1)[0].reply || "hold"}` : null}
      foot={turns.length ? <ChatInput P={P} value={txt} onChange={setTxt} onSend={send} label="このターンへのアドバイス" placeholder={`${T.t}ターン目に教える・「なぜ？」`} /> : null}
    >
      {!turns.length ? (
        <Empty P={P}>この対戦のCPUの考えは残っていませんでした。</Empty>
      ) : (
        <>
          <div style={{ flexShrink: 0, display: "flex", gap: 6, overflowX: "auto", margin: "-4px -12px 0", padding: "0 12px 2px" }}>
            {turns.map((x, i) => (
              <button key={i} onClick={() => setTi(i)} aria-label={`${x.t}ターン目`} aria-pressed={i === ti} style={pill(P, i === ti, { flexShrink: 0 })}>
                {x.t}ターン目{rowsOf(x.t).length ? "・話した" : ""}{tps.some((p) => p.t === x.t) ? "・見直す" : ""}
              </button>
            ))}
          </div>
          {tps.length > 0 && <div style={{ fontSize: 12, color: P.sub }}>見直すとよいターン：{tps.map((p) => `${p.t}ターン目（勝率 ${p.from}%→${p.to}%）`).join("、")}</div>}
          <Board P={P} s={T.snap} />
          {dT ? <button data-review="board" onClick={() => setBoardAt(dT.from)} style={pill(P, false, { alignSelf: "flex-start", minHeight: 44, color: P.accent, borderColor: P.accent })}>盤面をくわしく見る</button> : D === null ? <div style={{ fontSize: 12, color: P.sub, lineHeight: 1.5 }}>くわしい盤面と効果で選んだカードは、リプレイが残っている対戦だけで見られます。</div> : null}
          <Bubble P={P} sub={`した事：${(T.acts || []).length ? T.acts.map(actText).join("、") : "なし"}`}>
            {aim ? <>狙いは<b>{aim.aim.text}</b>{aim.aim.why ? `（${aim.aim.why}）` : ""}{(aim.aim.plan || []).length ? <div style={{ fontSize: 12, color: P.sub }}>計画：{aim.aim.plan.join(" → ")}</div> : null}</> : "このターンの狙いは残っていないよ。"}
            {picks.length > 0 && (
              <details style={{ marginTop: 4, fontSize: 12.5 }}>
                <summary style={{ cursor: "pointer", color: P.accent, fontWeight: 700, minHeight: 28 }}>考えた手と勝率（{picks.length}）</summary>
                {picks.map((e, i) => (
                  <div key={i} style={{ marginTop: 4 }}>
                    {{ charge: "マナ", use: "使うカード", atk: "攻撃" }[e.kind] || e.kind}：{e.cands.map((c) => `${c.label} ${c.rate}%`).join("・")} → <b>{e.pick}</b>{e.teach ? <div style={{ fontSize: 12, color: P.sub }}>{e.teach}</div> : null}
                  </div>
                ))}
              </details>
            )}
          </Bubble>
          {pks.length > 0 && (
            <div data-review="picks" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <b style={{ fontSize: 13 }}>効果で選んだ物（{pks.length}）</b>
              {(morePk === T.t ? pks : pks.slice(0, 4)).map(({ i, p }, k) => <PickCard key={`${T.t}:${k}`} P={P} p={p} card={cardOf} onZoom={setZoomN} onBoard={() => setBoardAt(i)} />)}
              {pks.length > 4 && morePk !== T.t && <button onClick={() => setMorePk(T.t)} style={pill(P, false, { minHeight: 44 })}>ほか{pks.length - 4}件も見る</button>}
            </div>
          )}
          {ti === turns.length - 1 && plan && <Bubble P={P} sub="次の作戦">{plan}</Bubble>}
          {rowsOf(T.t).map((q) => (
            <React.Fragment key={q.id}>
              <Bubble P={P} me>{q.user}</Bubble>
              {q.hold && !q.wait ? <HoldNote P={P} q={q} last={lastHold && lastHold.id === q.id} opts={talkOpts} /> : q.reply ? <Bubble P={P}>{q.reply}</Bubble> : null}
            </React.Fragment>
          ))}
        </>
      )}
      {boardAt >= 0 && D && <ReviewBoard P={P} D={D} at={boardAt} card={cardOf} onClose={() => setBoardAt(-1)} />}
      {zoomN && <CardZoom card={cardOf(zoomN)} name={zoomN} onClose={() => setZoomN("")} />}
    </ChatSheet>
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
  const [many, setMany] = useState(false); // まとめて選ぶ
  const [on, setOn] = useState(() => reviewOn());
  const list = [...loadReviews()].filter((g) => g.turns && g.turns.length).sort((a, b) => (b.stock ? 1 : 0) - (a.stock ? 1 : 0) || (b.at || 0) - (a.at || 0));
  const re = () => setN((n) => n + 1);
  const { db: bulkDb } = useCards(true);
  // 選んだ振り返りにまとめて答える：1つの教えとして考える。選んだものは話し終えたにする
  const sendBulk = () => {
    const ids = [...sel];
    setMsg("CPU：考えているよ…");
    talkCpu(bulk, { keys, meKeys, cards, attr: cardAttr, card: (n) => (bulkDb ? findCard(bulkDb, n) : null), db: bulkDb, noAsk: true, scene: null, ...(trainOn() ? { propose } : {}) })
      .then((r) => (ids.forEach((x) => markReview(x, { done: Date.now(), stock: 0 })), setMsg(r ? `CPU：${r}` : HOLD_SAY), re()))
      .catch(() => setMsg("CPU：うまく考えられなかった。もう一度送ってみてね。"));
    setSel(new Set());
    setBulk("");
  };
  const toggle = (id) => setSel((o) => { const n = new Set(o); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const btn = (c) => ({ padding: "5px 10px", borderRadius: 14, border: `1px solid ${c || P.line}`, background: "transparent", color: c || P.text, fontSize: 12, fontFamily: "inherit" });
  return (
    <>
    <ChatSheet
      P={P}
      title="振り返り"
      onClose={onClose}
      menu={[
        { label: "対戦後の振り返り", desc: on ? "オン：CPUと対戦が終わったら、盤面と考えを出します" : "オフ：対戦後に出しません（ここからは見られます）", on, onClick: () => setOn(setReviewOn(!on)) },
        list.length > 0 && { label: many ? "選ぶのをやめる" : "まとめて選ぶ", desc: "選んだ対戦にまとめて教える・消す", onClick: () => (setMany(!many), setSel(new Set())) },
      ].filter(Boolean)}
    >
          <div style={{ fontSize: 12, color: P.sub, lineHeight: 1.5 }}>対戦を開くと、ターンごとの盤面とCPUの考えを見ながら話せます。</div>
          {msg && <div style={{ padding: "8px 10px", borderRadius: 10, border: `1.5px solid ${P.accent}`, fontSize: 13, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{msg}</div>}
          {!list.length && <div style={{ color: P.sub, fontSize: 13, textAlign: "center", marginTop: 30 }}>まだ振り返りはありません。CPUと対戦すると、ここにたまります。</div>}
          {many && list.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "8px 10px", borderRadius: 10, border: `1px dashed ${P.line}` }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button onClick={() => setSel(sel.size === list.length ? new Set() : new Set(list.map((g) => g.id)))} style={btn()}>{sel.size === list.length ? "全部はずす" : "全部選ぶ"}</button>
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
                {many && <input type="checkbox" checked={sel.has(g.id)} onChange={() => toggle(g.id)} aria-label="この振り返りを選ぶ" style={{ marginTop: 3 }} />}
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
    </ChatSheet>
    {openId && <CpuReview id={openId} zIndex={130} onClose={() => (setOpenId(""), re())} keys={keys} meKeys={meKeys} cards={cards} cardAttr={cardAttr} />}
    </>
  );
}
