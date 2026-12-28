// CPU対戦（実験）：チャットの「デッキ」「考え方」画面と、「覚えたこと」のお手本・コンボの一覧
// デッキ：CPUのデッキの理解（cpuDeck.js）。カードの役わり・動き方・切り札のターンをタップで直す・文で教える（learnReason）
// コンボ：ゴールとルート（cpuCombo.js の comboBook）。消す・優先する（教えたコンボにする）
// 考え方：CPUが学んだゲームの考え方（cpuPrinciples.js）。そう思う・弱める・消す・文で教える。デッキのタイプごとの勝ち方
import React, { useState } from "react";
import { askBox } from "./askBox.jsx";
import { useCpuChat } from "./CpuChat.jsx";
import { understandDeck, editDeckInfo, resetDeckInfo, deckPlanText, DROLE, DROLE_ORDER, DTYPES } from "./cpuDeck.js";
import { comboBook, goalLabel, routeLabel, SRC_LABEL } from "./cpuCombo.js";
import { learnPrinciples, strengthLabel, editPrinciple, winPatterns, loadGames } from "./cpuPrinciples.js";
import { listDemos, forgetTaught } from "./cpu.js";
import { talkCpu, talkDeck, HOLD_SAY } from "./cpuTalk.js"; // 文で教える欄も、Gemini が考える（12-28）
import { trainOn } from "./cpuLock.js";
import { propose } from "./cpuPropose.js";
import { findCard } from "./cards.jsx";
import CpuDeckTeach from "./CpuDeckTeach.jsx"; // デッキごとの「CPUへの動き方」（デッキ一覧と同じ欄）
import { deckMetaList } from "./cpuMeta.js"; // 担当 cpumeta

const short = (n) => `《${String(n).split("／")[0]}》`;
const btn = (P, on = false) => ({ flexShrink: 0, padding: "5px 10px", borderRadius: 14, border: `1px solid ${on ? P.accent : P.line}`, background: on ? P.accent : "transparent", color: on ? "#fff" : P.sub, fontSize: 12, fontFamily: "inherit" });
const box = (P) => ({ padding: "8px 10px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}`, fontSize: 13.5, lineHeight: 1.5 });
const Head = ({ P, children }) => <div style={{ fontSize: 12, fontWeight: 700, color: P.sub, margin: "8px 2px 0" }}>{children}</div>;

// 文で教える欄（返事を下に出す）
function TeachBox({ P, ph, onSend }) {
  const [t, setT] = useState("");
  const [reply, setReply] = useState("");
  const go = () => {
    if (!t.trim()) return;
    const r = onSend(t.trim());
    if (r && r.then) setReply("考えているよ…"), r.then((x) => setReply(x || HOLD_SAY));
    else setReply(r || "");
    setT("");
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", gap: 6 }}>
        <input value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} placeholder={ph} style={{ flex: 1, minWidth: 0, padding: "8px 10px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 14, fontFamily: "inherit" }} />
        <button onClick={go} style={btn(P, true)}>教える</button>
      </div>
      {reply ? <div style={{ ...box(P), whiteSpace: "pre-wrap", fontSize: 12.5 }}>{reply}</div> : null}
    </div>
  );
}

// コンボの一覧（ゴールごとにルート）。消す・優先する
export function ComboList({ P, du, seqs }) {
  useCpuChat();
  const [, setN] = useState(0);
  if (!du) return null;
  const book = comboBook(du, seqs || {}).filter((g) => g.routes.length);
  const re = () => setN((n) => n + 1);
  const drop = (g, r) => {
    if (r.cid) editDeckInfo(du.names, { dropCombo: r.cid });
    editDeckInfo(du.names, { hide: r.key });
    re();
  };
  const top = (g, r) => {
    editDeckInfo(du.names, { unhide: r.key, combos: [{ id: "taught:" + r.key, goal: g.goal, src: "taught", routes: [{ key: r.key, steps: r.steps, src: "taught", ex: r.ex || {}, c: r.c || 0, win: r.win || 0, at: Date.now() }] }] });
    re();
  };
  if (!book.length) return <div style={{ ...box(P), color: P.sub, fontSize: 12.5 }}>まだコンボは見つかっていません。「《A》→《B》の順で使う」のように教えるか、お手本で見せてね。</div>;
  return (
    <>
      {book.slice(0, 6).map((g) => (
        <div key={g.id} style={{ ...box(P), display: "flex", flexDirection: "column", gap: 4 }}>
          <b style={{ fontSize: 13 }}>{goalLabel(g, du)}</b>
          {g.routes.slice(0, 4).map((r, i) => (
            <div key={r.key} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{ flex: 1, minWidth: 0, fontSize: 12.5 }}>
                ・ルート{i + 1}：{routeLabel(r, du)}
                <div style={{ fontSize: 11, color: P.sub }}>
                  {SRC_LABEL[r.src] || r.src}
                  {r.c ? `・${Math.round(r.c)}回使った・そのあと勝った${Math.round(r.win || 0)}回` : ""}
                </div>
              </div>
              {i > 0 && (
                <button onClick={() => top(g, r)} aria-label="このルートを優先する" style={btn(P)}>
                  優先
                </button>
              )}
              <button onClick={() => drop(g, r)} aria-label="このルートを消す" style={btn(P)}>
                消す
              </button>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

// お手本の一覧（覚えたこと）
export function DemoList({ P, keys }) {
  useCpuChat();
  const [, setN] = useState(0);
  const ds = listDemos(keys);
  if (!ds.length) return null;
  return (
    <>
      <Head P={P}>お手本（あなたが見せた動き・ふつうの例より強く効く）（{ds.length}）</Head>
      {ds.slice(0, 40).map((x) => (
        <div key={x.id} style={{ ...box(P), display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            {x.label}
            <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>{x.sub}</div>
          </div>
          <button
            onClick={() => {
              forgetTaught(x.id);
              setN((n) => n + 1);
            }}
            aria-label="このお手本を忘れさせる"
            style={btn(P)}
          >
            消す
          </button>
        </div>
      ))}
    </>
  );
}

// CPUのデッキの理解
export function DeckView({ P, rows, seqs, keys, cards, cardAttr, meKeys, db = null }) {
  useCpuChat();
  const [, setN] = useState(0);
  const [openN, setOpenN] = useState("");
  const re = () => setN((n) => n + 1);
  if (!rows || !rows.length) return <div style={{ color: P.sub, fontSize: 13, textAlign: "center", marginTop: 30 }}>CPUのデッキを選ぶと、ここにCPUのデッキの理解が出ます。</div>;
  let du = null;
  try {
    du = understandDeck(rows);
  } catch {
    du = null;
  }
  if (!du) return null;
  const names = du.names;
  const uniq = [...new Set(names)];
  const order = (n) => DROLE_ORDER.indexOf(du.roles[n] || "");
  return (
    <>
      <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.5 }}>CPUが自分のデッキをどう考えているかです。役わりや動き方はタップで直せます。直した所は、自動の分析より先に効きます。</div>
      <div style={{ ...box(P), whiteSpace: "pre-wrap" }}>{deckPlanText(du)}</div>
      <Head P={P}>CPUへの動き方（このデッキを使う時）</Head>
      <CpuDeckTeach P={P} names={names} attr={cardAttr} db={db} compact />
      <Head P={P}>デッキの動き方{du.type !== du.autoType ? "（直した）" : ""}</Head>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {DTYPES.map((t) => (
          <button
            key={t}
            onClick={() => {
              editDeckInfo(names, { type: t === du.autoType ? "" : t });
              re();
            }}
            style={btn(P, du.type === t)}
          >
            {t}
          </button>
        ))}
      </div>
      <Head P={P}>切り札を出したいターン</Head>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {[3, 4, 5, 6, 7, 8].map((t) => (
          <button
            key={t}
            onClick={() => {
              editDeckInfo(names, { finTurn: t });
              re();
            }}
            style={btn(P, du.finTurn === t)}
          >
            {t}ターン目
          </button>
        ))}
      </div>
      <Head P={P}>コンボ（ゴールと、手札に合わせて選ぶルート）</Head>
      <ComboList P={P} du={du} seqs={seqs} />
      <MetaList P={P} rows={rows} />
      <Head P={P}>カードの役わり（タップで直す）</Head>
      {uniq
        .slice()
        .sort((a, b) => order(a) - order(b))
        .map((n) => {
          const r = du.roles[n] || "";
          const edited = (du.auto[n] || "") !== r;
          return (
            <div key={n} style={{ ...box(P), padding: "6px 10px" }}>
              <div onClick={() => setOpenN(openN === n ? "" : n)} style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{short(n)}</span>
                <span style={{ fontSize: 12, color: r ? P.accent : P.sub, flexShrink: 0 }}>
                  {DROLE[r] || "ふつう"}
                  {edited ? "（直した）" : ""}
                  {du.want[n] ? `・${du.want[n]}ターン目` : ""}
                </span>
              </div>
              {openN === n && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 6 }}>
                  {DROLE_ORDER.map((k) => (
                    <button
                      key={k || "none"}
                      onClick={() => {
                        editDeckInfo(names, { roles: { [n]: k } });
                        setOpenN("");
                      }}
                      style={btn(P, r === k)}
                    >
                      {DROLE[k]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      <Head P={P}>文で教える</Head>
      <TeachBox P={P} ph="例：《A》を4ターン目に出して《B》でとどめ" onSend={(t) => talkDeck(names, t, { attr: cardAttr, card: (n) => (db ? findCard(db, n) : null), db, ...(trainOn() ? { propose } : {}) }).then((g) => (g && g.reply) || "")} />
      {du.edited && (
        <button
          onClick={async () => {
            if (!(await askBox("このデッキで直した所をすべて元にもどしますか？"))) return;
            resetDeckInfo(names);
            re();
          }}
          style={{ ...btn(P), alignSelf: "flex-start", marginTop: 6 }}
        >
          直した所を元にもどす
        </button>
      )}
    </>
  );
}

// 担当 cpumeta：CPUのデッキのメタカード（相手の動きを止めるカード）と、今の相手への刺さり度（CPUの画面が残した判断 dmlog_cpu_meta）
function MetaList({ P, rows }) {
  let d = null;
  try {
    d = deckMetaList(rows);
  } catch {
    d = null;
  }
  if (!d || !d.list.length) return null;
  const col = (h) => (h == null ? P.sub : h >= 0.35 ? P.accent : P.sub);
  return (
    <>
      <Head P={P}>メタカード（相手の動きを止めるカード）</Head>
      <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.5 }}>
        {d.at ? `今の相手の動き：${d.usage || "目立つ動きはまだ見えない"}${d.src ? `（${d.src}）` : ""}。刺さるものは早めに出して、マナに置きません。` : "対戦で相手のカードが見えると、今の相手への刺さり度が出ます。"}
      </div>
      {d.list.map((x) => (
        <div key={x.n} style={{ ...box(P), padding: "6px 10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{short(x.n)}</span>
            <span style={{ fontSize: 12, color: col(x.hit), flexShrink: 0, fontWeight: x.hit >= 0.35 ? 700 : 400 }}>{x.label || "相手しだい"}</span>
          </div>
          <div style={{ fontSize: 11.5, color: P.sub }}>
            {x.cats.join("・")}
            {x.why ? `／${x.why}` : ""}
          </div>
        </div>
      ))}
    </>
  );
}

// CPUが学んだゲームの考え方
export function PrincView({ P, keys, cards, cardAttr, meKeys, db = null }) {
  useCpuChat();
  const [, setN] = useState(0);
  const re = () => setN((n) => n + 1);
  const list = learnPrinciples();
  const pats = winPatterns();
  const n = loadGames().length;
  return (
    <>
      <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.5 }}>いろんな対戦の勝ち方から、CPUが大事だと思ったことです（{n}試合から）。強さは試合の結果で変わります。「そう思う」で強く、「弱める」で弱くできます。</div>
      {list
        .slice()
        .sort((a, b) => b.w - a.w)
        .map((p) => (
          <div key={p.k} style={{ ...box(P), opacity: p.off ? 0.55 : 1 }}>
            <div>
              {p.label}
              <b style={{ marginLeft: 6, fontSize: 12, color: P.accent }}>（強さ：{p.off ? "消した" : strengthLabel(p.w)}）</b>
            </div>
            <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>
              {p.ev}
              {Object.keys(p.byType).length ? `・相手別：${Object.entries(p.byType).map(([t, w]) => `${t}は${strengthLabel(w)}`).join("・")}` : ""}
              {p.ok ? `・「そう思う」${p.ok}回` : ""}
            </div>
            <div style={{ display: "flex", gap: 6, marginTop: 5 }}>
              {p.off ? (
                <button onClick={() => (editPrinciple(p.k, "on"), re())} style={btn(P)}>
                  もどす
                </button>
              ) : (
                <>
                  <button onClick={() => (editPrinciple(p.k, "ok"), re())} style={btn(P)}>
                    そう思う
                  </button>
                  <button onClick={() => (editPrinciple(p.k, "weak"), re())} style={btn(P)}>
                    弱める
                  </button>
                  <button onClick={() => (editPrinciple(p.k, "off"), re())} style={btn(P)}>
                    消す
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      <Head P={P}>デッキのタイプごとの勝ち方</Head>
      {pats.length ? pats.slice(0, 6).map((x) => <div key={x.type} style={{ ...box(P), fontSize: 12.5 }}>{x.text}</div>) : <div style={{ ...box(P), color: P.sub, fontSize: 12.5 }}>まだ対戦の記録がありません。CPUと対戦すると、勝ち方を集めます。</div>}
      <Head P={P}>文で教える</Head>
      <TeachBox
        P={P}
        ph="例：コントロール相手にはむやみにシールドを割らない"
        onSend={(t) => {
          return talkCpu(t, { keys, cards, attr: cardAttr, meKeys, card: (n) => (db ? findCard(db, n) : null), db, scene: null, ...(trainOn() ? { propose } : {}) });
        }}
      />
    </>
  );
}
