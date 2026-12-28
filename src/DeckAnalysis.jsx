// デッキ作成画面の「分析」：一人回し・初手ドロー（試し引き）・初動チェック（確率）・デッキ分析（コスト・文明・種類）
import React, { useEffect, useMemo, useRef, useState } from "react";
import { OnBack } from "./PageBox.jsx";
import { DrawTally } from "./ideas/DrawTally.jsx"; // 案37
import { askBox } from "./askBox.jsx";
import { X, Shuffle } from "lucide-react";
import { CardImage, CardZoom, copyArt, CivDots, CIV_COLOR, kwMatches, palette, importRetry } from "./cards.jsx";
import { deckHints } from "./deckTools.js";
import { vw, vh } from "./rotate.js";
import { cardZone, civsOf, firstMoveOdds, shuffle, turnOdds } from "./deckrules.js";
import { keepFlush, keepSaved } from "./cpuKeep.js"; // CPU対戦の途中は端末に覚えてあるので、閉じる時に確かめない
// 対戦の画面は大きいので、一人回し・対戦を開いた時だけ読む（初手ドロー・初動チェック・デッキ分析だけなら読まない）
const SoloPlay = React.lazy(() => importRetry(() => import("./SoloPlay.jsx")));
const CpuResume = React.lazy(() => importRetry(() => import("./CpuResume.jsx"))); // CPUと対戦：途中の対戦があれば「続きから」を選べる

function Tab({ on, children, onClick, P }) {
  return (
    <button
      onClick={onClick}
      style={{ flex: 1, padding: "8px 4px", border: "none", borderBottom: `3px solid ${on ? P.accent : "transparent"}`, background: "none", color: on ? P.text : P.sub, fontWeight: on ? 700 : 400, fontSize: 13, whiteSpace: "nowrap", fontFamily: "inherit", cursor: "pointer" }}
    >
      {children}
    </button>
  );
}

function Btn({ children, onClick, P, primary }) {
  return (
    <button
      onClick={onClick}
      style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "7px 12px", borderRadius: 16, border: primary ? "none" : `1px solid ${P.line}`, background: primary ? P.accent : P.card, color: primary ? "#fff" : P.text, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
    >
      {children}
    </button>
  );
}

// ---------- 初手ドロー ----------
function DrawSim({ main, gr, P, onZoom, starters }) {
  const pile = useMemo(() => main.flatMap((x) => Array.from({ length: x.q }, (_, i) => ({ ...x, key: `${x.n}#${i}`, ai: i }))), [main]);
  const grPile = useMemo(() => gr.flatMap((x) => Array.from({ length: x.q }, (_, i) => ({ ...x, key: `${x.n}#gr${i}`, ai: i }))), [gr]);
  const deal = () => ({ deck: shuffle(pile), drawn: 0, open: {}, gr: shuffle(grPile), grN: 0 });
  const [st, setSt] = useState(deal);
  if (pile.length < 10) return <div style={{ padding: 16, fontSize: 13, color: P.sub }}>メインデッキに10枚以上入れると試せます。</div>;
  const shields = st.deck.slice(0, 5);
  const hand = st.deck.slice(5, 10 + st.drawn);
  const left = st.deck.length - 10 - st.drawn;
  const card = (x, w = 64) => (
    <div key={x.key} style={{ flexShrink: 0 }}>
      <CardImage card={x.c} name={x.n} img={x.c ? copyArt(x.c, x, x.ai || 0) : undefined} width={w} onClick={() => onZoom({ ...x, img: x.c ? copyArt(x.c, x, x.ai || 0) : undefined })} />
    </div>
  );
  return (
    <div style={{ padding: 12 }}>
      <div style={{ fontSize: 12, color: P.sub, marginBottom: 4 }}>シールド（タップでめくる）</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {shields.map((x, i) =>
          st.open[i] ? (
            card(x)
          ) : (
            <div
              key={x.key}
              onClick={() => setSt((s) => ({ ...s, open: { ...s.open, [i]: true } }))}
              style={{ width: 64, height: 90, borderRadius: 4, background: "linear-gradient(135deg,#2a3f7a,#14204a)", border: "2px solid #c9a64a", boxSizing: "border-box", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#c9a64a", fontWeight: 700, fontSize: 12 }}
            >
              {i + 1}
            </div>
          )
        )}
      </div>
      <div style={{ fontSize: 12, color: P.sub, margin: "12px 0 4px" }}>
        手札 {hand.length}枚（山札 残り{left}枚）
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{hand.map((x) => card(x))}</div>
      <DrawTally deck={st.deck} starters={starters} P={P} />
      {st.grN > 0 && (
        <>
          <div style={{ fontSize: 12, color: P.sub, margin: "12px 0 4px" }}>GR召喚したカード</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{st.gr.slice(0, st.grN).map((x) => card(x))}</div>
        </>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
        <Btn P={P} primary onClick={() => setSt(deal())}>
          <Shuffle size={14} />
          引き直す
        </Btn>
        <Btn P={P} onClick={() => left > 0 && setSt((s) => ({ ...s, drawn: s.drawn + 1 }))}>1枚引く</Btn>
        {grPile.length > 0 && <Btn P={P} onClick={() => st.grN < st.gr.length && setSt((s) => ({ ...s, grN: s.grN + 1 }))}>GR召喚</Btn>}
      </div>
    </div>
  );
}

// 確率の表示（99.95%以上は「99.9%以上」）
const pct = (v) => (v >= 99.95 ? "99.9%以上" : `${v.toFixed(1)}%`);

// ---------- 初動チェック ----------
function FirstMove({ main, starters, setStarters, P }) {
  const N = main.reduce((s, x) => s + x.q, 0);
  const sel = new Set(starters || []);
  const K = main.filter((x) => sel.has(x.n)).reduce((s, x) => s + x.q, 0);
  const toggle = (n) => {
    const next = new Set(sel);
    if (next.has(n)) next.delete(n);
    else next.add(n);
    setStarters([...next]);
  };
  const rows = [5, 6, 7, 8, 9, 10];
  return (
    <div style={{ padding: 12 }}>
      <div style={{ fontSize: 12, color: P.sub, marginBottom: 8 }}>序盤に使いたいカード（初動）を選ぶと、手札が何枚の時点で引けている確率を出します。選んだカードはデッキと一緒に保存されます。</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(58px, 1fr))", gap: 6 }}>
        {main.map((x) => (
          <div key={x.n} onClick={() => toggle(x.n)} style={{ position: "relative", cursor: "pointer", opacity: sel.has(x.n) ? 1 : 0.45 }}>
            <CardImage card={x.c} name={x.n} img={x.c ? copyArt(x.c, x, 0) : undefined} width={58} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7", outline: sel.has(x.n) ? `3px solid ${P.accent}` : "none" }} />
            <span style={{ position: "absolute", right: 2, bottom: 2, padding: "0 5px", borderRadius: 8, background: "rgba(0,0,0,.75)", color: "#fff", fontSize: 10.5, fontWeight: 700 }}>×{x.q}</span>
          </div>
        ))}
      </div>
      <div style={{ margin: "12px 0 6px", fontSize: 13 }}>
        初動 <b>{K}枚</b> ／ メインデッキ {N}枚
      </div>
      {K === 0 || N < 5 ? (
        <div style={{ fontSize: 12.5, color: P.sub }}>上のカードをタップして初動を選んでください。</div>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr style={{ color: P.sub, textAlign: "right" }}>
              <th style={{ textAlign: "left", padding: "4px 2px", fontWeight: 400 }}>手札の枚数</th>
              <th style={{ padding: "4px 2px", fontWeight: 400 }}>1枚以上</th>
              <th style={{ padding: "4px 2px", fontWeight: 400 }}>2枚以上</th>
              <th style={{ padding: "4px 2px", fontWeight: 400 }}>平均</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((n) => {
              const o = firstMoveOdds(N, K, n);
              const turn = [n - 4 >= 1 ? `先攻${n - 4}T` : "", n - 5 >= 1 ? `後攻${n - 5}T` : ""].filter(Boolean).join("・");
              return (
                <tr key={n} style={{ borderTop: `1px solid ${P.line}`, textAlign: "right" }}>
                  <td style={{ textAlign: "left", padding: "6px 2px" }}>
                    {n}枚 <span style={{ color: P.sub, fontSize: 11 }}>（{turn}）</span>
                  </td>
                  <td style={{ padding: "6px 2px", fontWeight: 700 }}>
                    <span style={{ display: "inline-block", width: 36, height: 6, borderRadius: 3, background: P.line, marginRight: 6, verticalAlign: "middle", overflow: "hidden" }}>
                      <span style={{ display: "block", width: `${o.p}%`, height: "100%", background: P.accent }} />
                    </span>
                    {pct(o.p)}
                  </td>
                  <td style={{ padding: "6px 2px" }}>{pct(o.p2)}</td>
                  <td style={{ padding: "6px 2px", color: P.sub }}>{o.avg.toFixed(1)}枚</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div style={{ fontSize: 10.5, color: P.sub, marginTop: 8 }}>「2枚以上」は初動を2枚以上引けている確率です（2枚目で動きをつなげたいとき用）。先攻は1ターン目に引かないので、手札5枚が先攻1ターン目、6枚が後攻1ターン目・先攻2ターン目です（手札を使っていない場合）。</div>
    </div>
  );
}

// ---------- デッキ分析 ----------
function Bars({ data, P, color }) {
  const max = Math.max(1, ...data.map((d) => d.v));
  return (
    <div style={{ display: "flex", gap: 4, alignItems: "flex-end", height: 96 }}>
      {data.map((d) => (
        <div key={d.k} style={{ flex: 1, textAlign: "center", fontSize: 10.5 }}>
          <div style={{ color: P.text, fontWeight: 700 }}>{d.v || ""}</div>
          <div style={{ height: Math.round((d.v / max) * 64), background: d.color || color, borderRadius: 2 }} />
          <div style={{ color: P.sub }}>{d.k}</div>
        </div>
      ))}
    </div>
  );
}

// カードをタップすると、1〜5ターン目までにそのカードを1枚以上引ける確率（先攻・後攻）を出す。初動の選択（保存されるもの）は変えない
function CardOdds({ main, total, P }) {
  const [pick, setPick] = useState("");
  const x = main.find((r) => r.n === pick);
  return (
    <>
      <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 6 }}>カードをタップすると、何ターン目までに1枚以上引けるかを出します。</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(44px, 1fr))", gap: 4 }}>
        {main.map((r) => (
          <div key={r.n} data-odds-card={r.n} onClick={() => setPick(pick === r.n ? "" : r.n)} style={{ position: "relative", cursor: "pointer", opacity: !pick || pick === r.n ? 1 : 0.45 }}>
            <CardImage card={r.c} name={r.n} img={r.c ? copyArt(r.c, r, 0) : undefined} width={44} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7", outline: pick === r.n ? `3px solid ${P.accent}` : "none" }} />
            <span style={{ position: "absolute", right: 1, bottom: 1, padding: "0 4px", borderRadius: 7, background: "rgba(0,0,0,.75)", color: "#fff", fontSize: 9.5, fontWeight: 700 }}>×{r.q}</span>
          </div>
        ))}
      </div>
      {x && (
        <>
          <div style={{ margin: "10px 0 4px", fontSize: 12.5 }}>
            <b>{x.n}</b>
            <span style={{ color: P.sub }}>（{x.q}枚 ／ {total}枚）</span>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead>
              <tr style={{ color: P.sub, textAlign: "right" }}>
                <th style={{ textAlign: "left", padding: "4px 2px", fontWeight: 400 }}>何ターン目までに</th>
                <th style={{ padding: "4px 2px", fontWeight: 400 }}>先攻</th>
                <th style={{ padding: "4px 2px", fontWeight: 400 }}>後攻</th>
              </tr>
            </thead>
            <tbody>
              {turnOdds(total, x.q, 5).map((o) => (
                <tr key={o.t} style={{ borderTop: `1px solid ${P.line}`, textAlign: "right" }}>
                  <td style={{ textAlign: "left", padding: "5px 2px" }}>{o.t}ターン目</td>
                  <td style={{ padding: "5px 2px", fontWeight: 700 }}>{pct(o.first)}</td>
                  <td style={{ padding: "5px 2px", fontWeight: 700 }}>{pct(o.second)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ fontSize: 10.5, color: P.sub, marginTop: 4 }}>山札を見る・引く効果を使わない場合です。</div>
        </>
      )}
    </>
  );
}

function Analysis({ main, P }) {
  const [hideHints, setHideHints] = useState(false);
  const total = main.reduce((s, x) => s + x.q, 0);
  const curve = {};
  const civ = {};
  let mono = 0;
  let multi = 0;
  let colorless = 0;
  const kinds = { クリーチャー: 0, 呪文: 0, その他: 0 };
  let trig = 0;
  let twin = 0;
  main.forEach((x) => {
    const c = x.c;
    if (!c) return;
    const k = parseInt(c.k, 10); // ツインパクトは上面のコストだけを数える
    if (!isNaN(k)) {
      const key = k >= 10 ? "10+" : String(k);
      curve[key] = (curve[key] || 0) + x.q;
    }
    const cs = civsOf(c);
    cs.forEach((v) => (civ[v] = (civ[v] || 0) + x.q));
    if (!cs.length) colorless += x.q;
    else if (cs.length === 1) mono += x.q;
    else multi += x.q;
    const t = c.t || "";
    kinds[/クリーチャー/.test(t) ? "クリーチャー" : /呪文/.test(t) ? "呪文" : "その他"] += x.q;
    if ((c.b || []).length) twin += x.q;
    if (kwMatches(c, "S・トリガー")) trig += x.q;
  });
  const keys = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10+"];
  const avgCost = (() => {
    let s = 0;
    let n = 0;
    main.forEach((x) => {
      const k = parseInt(x.c && x.c.k, 10);
      if (!isNaN(k)) {
        s += k * x.q;
        n += x.q;
      }
    });
    return n ? (s / n).toFixed(2) : "-";
  })();
  const box = { background: P.card, border: `1px solid ${P.line}`, borderRadius: 8, padding: 10, marginBottom: 10 };
  const h = { fontSize: 12.5, fontWeight: 700, marginBottom: 6 };
  const low = ["0", "1", "2"].reduce((s, k) => s + (curve[k] || 0), 0);
  const hints = deckHints({ total, low, trig, avg: parseFloat(avgCost) || 0, civs: Object.values(civ).filter((v) => v >= 4).length }); // 文明の数は4枚以上入っている文明だけ（少しだけ入れた色は数えない）
  return (
    <div style={{ padding: 12 }}>
      <div style={box}>
        <div style={h}>
          コスト別の枚数 <span style={{ fontWeight: 400, color: P.sub, fontSize: 11.5 }}>平均コスト {avgCost}</span>
        </div>
        <Bars P={P} color={P.accent} data={keys.map((k) => ({ k, v: curve[k] || 0 }))} />
        <div style={{ fontSize: 10.5, color: P.sub, marginTop: 4 }}>ツインパクトは上面のコストだけで数えています。</div>
      </div>
      <div style={box}>
        <div style={h}>文明別の枚数（多色は文明ごとに数える）</div>
        <Bars P={P} data={["光", "水", "闇", "火", "自然"].map((k) => ({ k, v: civ[k] || 0, color: CIV_COLOR[k] }))} />
        <div style={{ display: "flex", gap: 12, fontSize: 12, marginTop: 8, flexWrap: "wrap" }}>
          <span>単色 {mono}枚</span>
          <span>多色 {multi}枚</span>
          {colorless > 0 && <span>無色 {colorless}枚</span>}
          <span style={{ display: "inline-flex", gap: 3, alignItems: "center" }}>
            <CivDots civs={Object.keys(civ)} />
          </span>
        </div>
      </div>
      <div style={box}>
        <div style={h}>カードの種類</div>
        <div style={{ display: "flex", gap: 12, fontSize: 12.5, flexWrap: "wrap" }}>
          {Object.entries(kinds).map(([k, v]) => (
            <span key={k}>
              {k} {v}枚
            </span>
          ))}
          <span>S・トリガー {trig}枚</span>
          {twin > 0 && <span>ツインパクト {twin}枚</span>}
        </div>
        <div style={{ fontSize: 11.5, color: P.sub, marginTop: 6 }}>
          シールド5枚のうちS・トリガーが1枚以上ある確率：{total >= 5 && trig > 0 ? `${firstMoveOdds(total, trig, 5).p.toFixed(1)}%` : "-"}
        </div>
      </div>
      {hints.length > 0 && !hideHints && (
        <div style={{ ...box, background: "transparent", borderStyle: "dashed" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
            <span style={{ flex: 1, fontSize: 12, fontWeight: 700, color: P.sub }}>ヒント（参考まで）</span>
            <button onClick={() => setHideHints(true)} aria-label="ヒントを閉じる" style={{ border: "none", background: "none", color: P.sub, cursor: "pointer", display: "flex", padding: 4 }}>
              <X size={15} />
            </button>
          </div>
          {hints.map((x) => (
            <div key={x.k} style={{ fontSize: 12, marginTop: 4, lineHeight: 1.5 }}>
              <b style={{ fontWeight: 700 }}>{x.t}</b>
              <span style={{ color: P.sub }}>：{x.why}</span>
            </div>
          ))}
          <div style={{ fontSize: 10.5, color: P.sub, marginTop: 6 }}>デッキのタイプによっては気にしなくて大丈夫です。</div>
        </div>
      )}
      {total >= 10 && (
        <div style={box}>
          <div style={h}>カードごとの引ける確率</div>
          <CardOdds main={main} total={total} P={P} />
        </div>
      )}
    </div>
  );
}

export default function DeckAnalysis({ rows, starters, setStarters, onClose, initialTab = "draw", title = "デッキの分析", vsPass = "", onRecord = null, deckId = "", deckChoices = null, onPickDeck = null, deckVer = "", onEditDeck = null, cpuStart = false, styles = null, scene = null /* 決めた盤面から（startScene.js） */ }) {
  const P = palette();
  const [tab, setTab] = useState(initialTab);
  const [zoom, setZoom] = useState(null);
  const Solo = cpuStart ? CpuResume : SoloPlay;
  const [ttl, setTtl] = useState(""); // 続きから始めた対戦のデッキ名（いま選んでいるデッキと違うことがある）
  const [vsOn, setVsOn] = useState(false); // 対戦中は一人回し用のタブを隠す
  // 一人回しは、ほかのタブ（初手ドロー・初動チェック・デッキ分析）へ移っても消さずに隠しておく（戻ると同じ盤面）。
  // 一度開くまでは作らない。閉じるときだけ、2ターン目以降まで進めていたら確かめる（盤面は残らないので、まちがえて押した時に消えないように）
  const [soloSeen, setSoloSeen] = useState(initialTab === "solo");
  const soloTurnRef = useRef(0);
  const leaveSolo = async () => !soloSeen || vsOn || soloTurnRef.current < 2 || askBox("一人回しを閉じますか？\nいまの盤面は消えます。", { ok: "閉じる" });
  const leaveAll = async () => (!vsOn || (cpuStart && (keepFlush(), keepSaved())) || (await askBox("対戦を終えて閉じますか？", { ok: "閉じる", danger: true }))) && (await leaveSolo()) && onClose();
  // 端末の「戻る」（横からのスワイプなど）：対戦中は、まちがえて閉じないように必ず確かめる
  const swipeBack = async () => {
    if (!vsOn) return leaveAll();
    const kept = cpuStart && (keepFlush(), keepSaved());
    if ((await askBox(kept ? "対戦を閉じますか？\n途中の内容は残るので、あとで続きからできます。" : "対戦を終えて閉じますか？", { ok: "閉じる", danger: !kept })) && (await leaveSolo())) onClose();
  };
  const goTab = (t) => {
    if (t === tab) return;
    if (t === "solo") setSoloSeen(true);
    setTab(t);
  };
  const main = rows.filter((x) => cardZone(x.c) === "main");
  const gr = rows.filter((x) => cardZone(x.c) === "gr");
  // 横向きのスマホなど高さが低い画面では、題名とタブを1行にまとめて盤面を広くする
  const [short, setShort] = useState(() => typeof window !== "undefined" && vh() < 500 && vw() > vh());
  useEffect(() => {
    const f = () => setShort(vh() < 500 && vw() > vh());
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  const tabs = (
    <>
      <Tab P={P} on={tab === "solo"} onClick={() => goTab("solo")}>
        一人回し
      </Tab>
      <Tab P={P} on={tab === "draw"} onClick={() => goTab("draw")}>
        初手ドロー
      </Tab>
      <Tab P={P} on={tab === "first"} onClick={() => goTab("first")}>
        初動チェック
      </Tab>
      <Tab P={P} on={tab === "stats"} onClick={() => goTab("stats")}>
        デッキ分析
      </Tab>
    </>
  );
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 300, background: P.bg, color: P.text, display: "flex", flexDirection: "column" }}>
      <OnBack f={swipeBack} />
      {/* 12-24：横向きのスマホで対戦している間は、この帯を隠して盤面を広くする（閉じるボタンは盤面の左上に出る） */}
      <div style={{ display: short && vsOn && tab === "solo" ? "none" : "flex", alignItems: "center", gap: 8, padding: short ? "calc(var(--sa-top, env(safe-area-inset-top, 0px)) + 2px) max(12px, var(--sa-right, env(safe-area-inset-right, 0px))) 0 max(12px, var(--sa-left, env(safe-area-inset-left, 0px)))" : "calc(var(--sa-top, env(safe-area-inset-top, 0px)) + 10px) 12px 0", background: P.card, borderBottom: short ? `1px solid ${P.line}` : "none" }}>
        <b style={{ flex: short ? "0 1 auto" : 1, maxWidth: short ? "32%" : "none", fontSize: short ? 13.5 : 15, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{vsOn ? `対戦中：${ttl || title}` : title}</b>
        {short && <div style={{ display: vsOn || scene ? "none" : "flex", flex: 1, minWidth: 0 }}>{tabs}</div>}
        {short && vsOn && <span style={{ flex: 1 }} />}
        <button onClick={leaveAll} aria-label="閉じる" style={{ border: "none", background: "none", color: P.sub, cursor: "pointer", display: "flex", padding: 4 }}>
          <X size={20} />
        </button>
      </div>
      <div style={{ display: vsOn || short || scene ? "none" : "flex", background: P.card, borderBottom: `1px solid ${P.line}` }}>{tabs}</div>
      <div style={{ flex: 1, overflowY: "auto" }}>
        {soloSeen && (
          <div style={{ display: tab === "solo" ? "contents" : "none" }}>
            <React.Suspense fallback={<div style={{ padding: "40px 16px", textAlign: "center", fontSize: 13, color: P.sub }}>対戦の画面を開いています…</div>}>
              <Solo onTitle={cpuStart ? setTtl : undefined} shown={tab === "solo"} rows={rows} onZoom={setZoom} vsAuto={vsPass} onVsChange={setVsOn} onSoloTurn={(n) => (soloTurnRef.current = n)} onRecord={onRecord} deckName={title} deckId={deckId} deckChoices={deckChoices} onPickDeck={onPickDeck} deckVer={deckVer} onEditDeck={onEditDeck} onExit={onClose} onLeave={leaveAll} cpuStart={cpuStart} scene={scene} deckStyles={styles} />
            </React.Suspense>
          </div>
        )}
        {tab === "draw" && <DrawSim main={main} gr={gr} P={P} onZoom={setZoom} starters={starters} />}
        {tab === "first" && <FirstMove main={main} starters={starters} setStarters={setStarters} P={P} />}
        {tab === "stats" && <Analysis main={main} P={P} />}
      </div>
      {zoom && <CardZoom card={zoom.c} name={zoom.n} img={zoom.img || (zoom.c ? copyArt(zoom.c, zoom, 0) : undefined)} note={zoom.note} onClose={() => setZoom(null)} />}
    </div>
  );
}
