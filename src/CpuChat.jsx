// CPU対戦（実験）：CPUの質問にチャットで答える・質問がなくてもこちらから教える。対戦中は上のバー、待合画面は右上の「チャット」ボタンから開く
import React, { useEffect, useRef, useState } from "react";
import { askBox } from "./askBox.jsx";
import { palette } from "./cards.jsx";
import { foldSkips, SkipFold } from "./ideas/SkipFold.jsx"; // 案25
import { loadChat, answerCpu, skipChat, skipAllChat, clearChat, optsOf, listTaught, forgetTaught, loadWords, addWords, dropWord, muteSimilar, listMuted, unmuteAsk, isCpuQuestion, askAboutCpu, recallButtons, isAskOrder, orderCpu, stockOpenChat, listLater, answerLater, dropLater, isAskOff, setAskOff, ASK_MODE_EV, planAnswer } from "./cpu.js";
import { metaAnswer } from "./cpuMeta.js"; // 担当 cpumeta
import { DeckView, PrincView, DemoList, ComboList } from "./CpuLearn.jsx"; // 担当 お手本：デッキの理解・考え方・お手本・コンボ
import { understandDeck } from "./cpuDeck.js";
import { dropAllLater, dropManyLater, bringLater } from "./cpu.js";
import { useCards, findCard } from "./cards.jsx";
import { OldLater } from "./ideas/OldLater.jsx"; // 案29
import { trainOn } from "./cpuLock.js";
import { propose } from "./cpuPropose.js";
import { isPlanText } from "./cpuDeckPlan.js"; // デッキの方針の文を見分ける
import { listNick, learnNick, dropNick, oneCard, nickPend, warmNick, loadNickEnv, NICK_EV, NOT_CARD } from "./cardNick.js"; // カードの呼び名（略称）
import { talkCpu, talkAnswer, nickGate, sayInChat, HOLD_SAY } from "./cpuTalk.js"; // 担当 cpurl：Gemini が主役で考える会話
import { HoldNote, useTalkWait } from "./TalkHold.jsx"; // Gemini が答えられない時の返事待ち
import { ChatSheet, Bubble, Chips, InputNote, ChatInput, Empty, pill, reply as replyBtn } from "./ChatKit.jsx"; // CPUと構築すると同じ形
import { loadRecheck, runRecheck, runReach, recheckAsks, recheckLater, recheckSetLater, recheckDrop, recheckAnswer, RECHECK_EV } from "./cpuRecheck.js"; // 前に教わったことの見直し

export function useCpuChat() {
  const [items, setItems] = useState(() => loadChat());
  useEffect(() => {
    const up = () => setItems(loadChat());
    window.addEventListener("dmlog-cpu-chat", up);
    window.addEventListener("storage", up);
    return () => {
      window.removeEventListener("dmlog-cpu-chat", up);
      window.removeEventListener("storage", up);
    };
  }, []);
  return items;
}

// 質問モードのスイッチ（チャット上部・CPUと対戦の準備画面。どちらも同じ設定：cpu.js の isAskOff・setAskOff）
// オフ：CPUからは質問しない（教える・覚えていることを聞く・CPUへの指示・「あとで答える」は使える）
export function useAskOff() {
  const [off, setOff] = useState(() => isAskOff());
  useEffect(() => {
    const up = () => setOff(isAskOff());
    [ASK_MODE_EV, "dmlog-cpu-chat", "storage"].forEach((e) => window.addEventListener(e, up));
    return () => [ASK_MODE_EV, "dmlog-cpu-chat", "storage"].forEach((e) => window.removeEventListener(e, up));
  }, []);
  return off;
}
export function AskModeSwitch({ style = {}, compact = false }) {
  const P = palette();
  const off = useAskOff();
  const on = !off;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, ...style }}>
      <div style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
        <div style={{ fontSize: 13, fontWeight: 700 }}>CPUからの質問：{on ? "オン" : "オフ"}</div>
        {!compact || off ? <div style={{ fontSize: 11, color: P.sub }}>{on ? "対戦中・対戦後に、CPUがわからなかった所を聞きます" : "CPUからは質問しません（教える・覚えていることを聞く・あとで答えるは使えます）"}</div> : null}
      </div>
      <button
        role="switch"
        aria-checked={on}
        aria-label="CPUからの質問（質問モード）"
        onClick={() => setAskOff(on)}
        style={{ flexShrink: 0, position: "relative", width: 52, height: 30, borderRadius: 15, border: "none", padding: 0, background: on ? P.accent : P.line, transition: "background .15s", cursor: "pointer" }}
      >
        <span style={{ position: "absolute", top: 3, left: on ? 25 : 3, width: 24, height: 24, borderRadius: 12, background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.3)", transition: "left .15s" }} />
      </button>
    </div>
  );
}

// 開くボタン（まだ答えていない質問の数つき）。compact：上のバーに入れる小さいボタン（質問がなくても出す）
export function CpuChatButton({ onOpen, style = {}, compact = false }) {
  const items = useCpuChat();
  const P = palette();
  const n = items.filter((x) => !x.a && !x.skip).length;
  if (!items.length && !compact) return null;
  const badge = n > 0 && <span style={{ minWidth: 16, height: 16, borderRadius: 8, background: P.accent, color: "#fff", fontSize: 10.5, lineHeight: "16px", textAlign: "center", padding: "0 4px", ...(compact ? { position: "absolute", top: -6, right: -6 } : {}) }}>{n}</span>;
  if (compact)
    return (
      <button onClick={onOpen} aria-label="CPUとのチャットを開く" style={{ position: "relative", ...style, ...(n ? { border: `1px solid ${P.accent}`, color: P.accent } : {}) /* 担当 ui6：borderColor だと質問がなくなった時に枠が濃い色になる */ }}>
        チャット
        {badge}
      </button>
    );
  return (
    <button
      onClick={onOpen}
      aria-label="CPUとのチャットを開く"
      style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 5, padding: "7px 12px", borderRadius: 18, border: `1.5px solid ${n ? P.accent : P.line}`, background: P.card, color: n ? P.accent : P.sub, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", boxShadow: "0 2px 8px rgba(0,0,0,.15)", cursor: "pointer", ...style }}
    >
      CPUの質問
      {badge}
    </button>
  );
}

// 数え方：9つまでは「つ」、10からは「個」（「13つ」にならないように）
const tsu = (n) => (n <= 9 ? `${n}つ` : `${n}個`);

// 教えるときの例（押すと入力欄に入る）
// 考え方（いつ・何をする）の例と、カードの例
// CPUへの指示の例（質問の設定・動き方・カード）
const ORDER_EX = ["この質問はもう聞かないで", "マナの質問はしばらくいい", "質問は1回の対戦で3つまで", "質問の数の制限はなし", "質問をまた聞いて", "もっと攻めて", "守りを固めて", "序盤はマナを伸ばして", "《》は切り札だから残して"];
const TEACH_EX = ["序盤はマナを伸ばす", "手札が少ない時はドローを優先", "相手のシールドが2枚以下なら全員で攻撃", "相手にブロッカーがいる時は無理に攻めない", "切り札は温存", "多色カードはマナに置く", "もっと攻めて", "攻撃は慎重に", "《》はマナに置いていい", "《》は早めに使って", "《》は切り札だから残して"];

// 覚えたこと（教えた考え方・カードの役わり・メモ）の一覧。消すボタンつき
function Taught({ keys, P, du, seqs, db, cards }) {
  useCpuChat(); // 教えた・消したら読み直す
  const [, setN] = useState(0);
  const del = (id) => {
    forgetTaught(id);
    setN((n) => n + 1);
  };
  const row = (id, main, sub) => (
    <div key={id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}` }}>
      <div style={{ flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: 1.45 }}>
        {main}
        {sub ? <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>{sub}</div> : null}
      </div>
      <button onClick={() => del(id)} aria-label="これを忘れさせる" style={{ flexShrink: 0, padding: "5px 10px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.sub, fontSize: 12, fontFamily: "inherit" }}>
        消す
      </button>
    </div>
  );
  const head = (t, n) => <div style={{ fontSize: 12, fontWeight: 700, color: P.sub, margin: "6px 2px 0" }}>{t}（{n}）</div>;
  const { policies, roles, memos, examples, orders, lessons: les0 } = listTaught(keys);
  const lessons = les0.filter((x) => !String(x.id).startsWith("w:")); // 言葉の意味は「あなたの言葉」に出す
  const muted = listMuted();
  const BY = { user: "あなたが止めた", ans: "同じような答えが続いたので", many: "続けて聞きすぎたので", off: "「もう聞かないで」と言われたので" };
  const mutedRows = muted.length > 0 && (
    <>
      {head("しばらく聞かない質問", muted.length)}
      {muted.map((x) => (
        <div key={"m:" + x.key} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}` }}>
          <div style={{ flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: 1.45 }}>
            {x.label}
            <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>
              {BY[x.by] || ""}・{x.by === "off" ? "ずっと聞きません（「また聞く」で戻せます）" : `あと${x.left}回の対戦（長くても${x.days}日）は聞かない。そのあとは、ときどき聞きます`}
            </div>
          </div>
          <button
            onClick={() => {
              unmuteAsk(x.key);
              setN((n) => n + 1);
            }}
            aria-label="この質問をまた聞くようにする"
            style={{ flexShrink: 0, padding: "5px 10px", borderRadius: 14, border: `1px solid ${P.accent}`, background: "transparent", color: P.accent, fontSize: 12, fontFamily: "inherit" }}
          >
            また聞く
          </button>
        </div>
      ))}
    </>
  );
  const orderRows = orders.length > 0 && (
    <>
      {head("CPUへの指示（質問の設定）", orders.length)}
      {orders.map((x) => row(x.id, x.label, `指示した文：${x.text}・消すと元にもどします`))}
    </>
  );
  const extra = (
    <>
      <Nicks P={P} db={db} cards={cards} />
      <Words P={P} />
      <DemoList P={P} keys={keys} />
      {du && <div style={{ fontSize: 12, fontWeight: 700, color: P.sub, margin: "6px 2px 0" }}>コンボ（ゴールとルート。「デッキ」でも見られます）</div>}
      {du && <ComboList P={P} du={du} seqs={seqs} />}
    </>
  );
  if (!policies.length && !roles.length && !memos.length && !examples.length && !lessons.length)
    return (
      <>
        {orderRows}
        {mutedRows}
        {extra}
        <div style={{ color: P.sub, fontSize: 13, textAlign: "center", marginTop: 30, lineHeight: 1.7 }}>まだ何も覚えていません。<br />「CPUに教える」から、考え方やカードの使い方を教えてね。</div>
      </>
    );
  return (
    <>
      {orderRows}
      {mutedRows}
      {extra}
      {lessons.length > 0 && head("教えてもらった考え（目的と場面から、使うかをその場で決める）", lessons.length)}
      {lessons.map((x) => row(x.id, x.label, x.sub))}
      {policies.length > 0 && head("考え方（この時は、こうする）", policies.length)}
      {policies.map((x) => row(x.id, x.label, `教えた文：${x.text}${x.src && x.src.endsWith("すべての対戦") ? "（すべてのCPU）" : ""}`))}
      {roles.length > 0 && head("カードの役わり", roles.length)}
      {roles.map((x) => row(x.id, x.label))}
      {examples.length > 0 && head("覚えた例（似たカード・似た場面にも効く）", examples.length)}
      {examples.map((x) => row(x.id, x.label, x.sub))}
      {memos.length > 0 && head("メモ（まだ動きには使えない）", memos.length)}
      {memos.map((x) => row(x.id, x.text))}
    </>
  );
}

// カードの呼び名：聞き返した時や「旅路は《…》のこと」で覚えた物。直す・消す
function Nicks({ P, db, cards }) {
  const [, setN] = useState(0);
  const [edit, setEdit] = useState("");
  const [txt, setTxt] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const up = () => setN((n) => n + 1);
    [NICK_EV, "storage"].forEach((e) => window.addEventListener(e, up));
    return () => [NICK_EV, "storage"].forEach((e) => window.removeEventListener(e, up));
  }, []);
  const list = listNick();
  if (!list.length) return null;
  const b = { flexShrink: 0, padding: "5px 10px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.sub, fontSize: 12, fontFamily: "inherit" };
  const save = (x) => {
    const c = oneCard(txt, { db, deck: cards });
    if (c.length === 1) {
      learnNick(x.s, [c[0].n]);
      setEdit("");
      setMsg("");
    } else setMsg(c.length ? `どれのこと？ ${c.map((y) => `《${y.n}》`).join("・")}` : "そのカードは見つからなかった。正式名で書いてね。");
  };
  return (
    <>
      <div style={{ fontSize: 12, fontWeight: 700, color: P.sub, margin: "6px 2px 0" }}>カードの呼び名（{list.length}）</div>
      {list.map((x) => (
        <div key={x.s} style={{ padding: "8px 10px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}`, fontSize: 13.5, lineHeight: 1.45 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ flex: 1, minWidth: 0 }}>{x.s} → {(x.n || []).length ? x.n.map((n) => `《${n}》`).join("と") : "カードの話ではない"}</div>
            <button onClick={() => (setEdit(edit === x.s ? "" : x.s), setTxt(""), setMsg(""))} aria-label={`呼び名「${x.s}」を直す`} style={b}>{edit === x.s ? "やめる" : "直す"}</button>
            <button onClick={() => dropNick(x.s)} aria-label={`呼び名「${x.s}」を消す`} style={b}>消す</button>
          </div>
          {edit === x.s && (
            <form onSubmit={(e) => (e.preventDefault(), txt.trim() && save(x))} style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="正しいカード名" aria-label="正しいカード名" style={{ flex: 1, minWidth: 0, padding: "8px 11px", borderRadius: 18, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 16, fontFamily: "inherit" }} />
              <button type="submit" disabled={!txt.trim()} style={{ ...b, border: "none", background: txt.trim() ? P.accent : P.line, color: "#fff" }}>決める</button>
            </form>
          )}
          {edit === x.s && msg && <div role="status" style={{ fontSize: 12, color: P.sub, marginTop: 4 }}>{msg}</div>}
        </div>
      ))}
    </>
  );
}

// あなたの言葉：教えてもらった言葉の意味。直す・消す・足す（動きの決まりにはならない。カードの呼び名はとなりの一覧）
export function Words({ P }) {
  useCpuChat();
  const [, setN] = useState(0);
  const [ed, setEd] = useState(null); // { old, w, to }。old が空なら新しく足す
  const list = loadWords();
  const b = { flexShrink: 0, padding: "5px 10px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.sub, fontSize: 12, fontFamily: "inherit" };
  const inp = { minWidth: 0, padding: "8px 11px", borderRadius: 14, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 16, fontFamily: "inherit" };
  const ok = ed && ed.w.trim() && ed.to.trim();
  const save = (e) => {
    e.preventDefault();
    if (!ok) return;
    const w = ed.w.trim().slice(0, 12);
    if (ed.old && ed.old !== w) dropWord(ed.old);
    addWords([{ w, to: ed.to.trim().slice(0, 30) }]);
    setEd(null);
  };
  const form = (
    <form onSubmit={save} style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
      <input value={ed ? ed.w : ""} onChange={(e) => setEd({ ...ed, w: e.target.value })} placeholder="言葉" aria-label="言葉" style={{ ...inp, flex: "1 1 90px" }} />
      <input value={ed ? ed.to : ""} onChange={(e) => setEd({ ...ed, to: e.target.value })} placeholder="意味" aria-label="言葉の意味" style={{ ...inp, flex: "2 1 150px" }} />
      <button type="submit" disabled={!ok} style={{ ...b, border: "none", background: ok ? P.accent : P.line, color: "#fff" }}>決める</button>
    </form>
  );
  const box = { padding: "8px 10px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}`, fontSize: 13.5, lineHeight: 1.45 };
  return (
    <>
      <div style={{ fontSize: 12, fontWeight: 700, color: P.sub, margin: "6px 2px 0" }}>あなたの言葉（{list.length}）</div>
      {list.map((x) => (
        <div key={x.w} style={box}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ flex: 1, minWidth: 0 }}>{x.w} → {x.to}</div>
            <button onClick={() => setEd(ed && ed.old === x.w ? null : { old: x.w, w: x.w, to: x.to })} aria-label={`言葉「${x.w}」を直す`} style={b}>{ed && ed.old === x.w ? "やめる" : "直す"}</button>
            <button onClick={() => (dropWord(x.w), setN((n) => n + 1))} aria-label={`言葉「${x.w}」を消す`} style={b}>消す</button>
          </div>
          {ed && ed.old === x.w && form}
        </div>
      ))}
      {ed && !ed.old ? <div style={box}>{form}</div> : <button onClick={() => setEd({ old: "", w: "", to: "" })} style={{ ...b, alignSelf: "flex-start" }}>言葉を足す</button>}
      <div style={{ fontSize: 11, color: P.sub, margin: "0 2px" }}>よく使われる用語（刻む・ケア・盾落ち など）は、教えなくても通じます。ここで決めた意味が先です。</div>
    </>
  );
}

// 前に教わったことの見直し：読み直してもわからなかったものだけ、1件ずつ聞く（cpuRecheck.js）
function useRecheck() {
  const [j, setJ] = useState(() => loadRecheck());
  useEffect(() => {
    const up = () => setJ(loadRecheck());
    [RECHECK_EV, "storage"].forEach((e) => window.addEventListener(e, up));
    return () => [RECHECK_EV, "storage"].forEach((e) => window.removeEventListener(e, up));
  }, []);
  return j;
}
function Recheck({ P, opts }) {
  const j = useRecheck();
  const [txt, setTxt] = useState("");
  const [open, setOpen] = useState("");
  const [say, setSay] = useState("");
  if (!j) return null;
  const asks = recheckAsks(j);
  const later = recheckLater(j);
  const left = j.items.filter((x) => x.st === "todo").length;
  const x = later.find((y) => y.id === open) || asks[0];
  const n = (s) => j.items.filter((y) => y.st === s).length;
  const b = (main) => ({ padding: "6px 12px", borderRadius: 16, border: `1px solid ${main ? P.accent : P.line}`, background: main ? P.accent : "transparent", color: main ? "#fff" : P.sub, fontSize: 12.5, fontFamily: "inherit" });
  const send = () => {
    const t = txt.trim();
    if (!t || !x) return;
    setTxt("");
    setOpen("");
    setSay("考えているよ…");
    recheckAnswer(x.id, t, opts).then((r) => setSay(r || HOLD_SAY)).catch(() => setSay("うまく考えられなかった。チャットでもう一度教えてね。"));
  };
  if (!asks.length && !later.length && !left && !say) return null;
  return (
    <div style={{ padding: "10px 12px", borderRadius: 12, border: `1.5px solid ${P.accent}`, background: P.card, fontSize: 13, lineHeight: 1.6, display: "flex", flexDirection: "column", gap: 6 }}>
      <b>前に教わったことの見直し</b>
      <div style={{ fontSize: 11.5, color: P.sub }}>
        {j.items.length}件を読み直しています：わかった{n("ok") + n("fixed")}・同じ意味でまとめた{n("same")}・聞きたい{asks.length + later.length}{left ? `・まだ${left}（続きは、次にチャットを開いた時に）` : ""}
      </div>
      {say && <div role="status" style={{ whiteSpace: "pre-wrap", padding: "7px 10px", borderRadius: 10, border: `1px solid ${P.line}` }}>{say}</div>}
      {x && (
        <>
          <div>前に「<b>{x.text}</b>」と教えてくれたね。</div>
          {x.mean ? <div style={{ color: P.sub }}>どう受け取ったか：{x.mean}</div> : null}
          <div>{x.ask}</div>
          <form onSubmit={(e) => (e.preventDefault(), send())} style={{ display: "flex", gap: 6 }}>
            <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="答える" aria-label="見直しの質問に答える" style={{ flex: 1, minWidth: 0, padding: "8px 11px", borderRadius: 18, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 16, fontFamily: "inherit" }} />
            <button type="submit" disabled={!txt.trim()} style={b(!!txt.trim())}>送る</button>
          </form>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {x.st === "ask" && <button onClick={() => (recheckSetLater(x.id), setSay(""))} style={b(false)}>あとで</button>}
            <button onClick={() => (recheckDrop(x.id), setOpen(""), setSay(""))} style={b(false)}>もういらない（この教えを忘れる）</button>
          </div>
        </>
      )}
      {later.length > 0 && (
        <div style={{ fontSize: 12, color: P.sub }}>
          あとでにしたもの：
          {later.map((y) => (
            <button key={y.id} onClick={() => (setOpen(y.id), setSay(""))} style={{ ...b(false), margin: "3px 4px 0 0", maxWidth: "100%" }}>{y.text.slice(0, 18)}…</button>
          ))}
        </div>
      )}
    </div>
  );
}

// あとで答える：答えなかった質問（飛ばした・チャットを閉じた・次の質問が来た）。答える・消す
// hide：チャットでまだ答えを待っている質問の id（チャットに出ているので、ここには重ねて出さない）
function Later({ P, cards, cardAttr, hide, opts }) {
  useCpuChat(); // 答えた・ためたら読み直す
  const [, setN] = useState(0);
  const [openId, setOpenId] = useState("");
  const [txt, setTxt] = useState("");
  const [done, setDone] = useState(null); // 最後に答えた { q, a, reply }
  const [sel, setSel] = useState(() => new Set()); // まとめて答える・消す（2026-12-22 ユーザー指示）
  const [bulk, setBulk] = useState("");
  const [many, setMany] = useState(false); // まとめて選ぶ
  const list = listLater().filter((x) => !(hide && hide.has(x.id)));
  const toggle = (id) => setSel((o) => { const n = new Set(o); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const bulkAnswer = () => {
    // それぞれの質問と合わせて考える（まとめて送る。cpuTalk.js）
    const qs = [...sel].map((x) => bringLater(x)).filter(Boolean);
    const n = qs.length;
    Promise.all(qs.map((x) => talkAnswer(x, bulk, opts))).then((r) => n && setDone({ q: `${n}件にまとめて答えた`, a: bulk, reply: r.filter(Boolean).length ? r.filter(Boolean).slice(0, 3).join("\n") : HOLD_SAY }));
    setDone({ q: `${n}件にまとめて答えた`, a: bulk, reply: n ? "考えているよ…" : "振り返りはまとめて答えられないので、1つずつ開いてね。" });
    setSel(new Set());
    setBulk("");
    setN((x) => x + 1);
  };
  const answer = (x, v, t = "") => {
    const lab = (optsOf(x.q).find((o) => o[0] === v) || [])[1] || "";
    // 自由な文の答えは、考える会話へ（cpuTalk.js）
    v = v || pickOf(x.q, t);
    const q = !v && t.trim() ? bringLater(x.id) : null;
    if (q) {
      setDone({ q: x.q.q, a: t, reply: "考えているよ…" });
      talkAnswer(q, t, opts).then((reply) => setDone({ q: x.q.q, a: t, reply: reply || HOLD_SAY }));
    } else setDone({ q: x.q.q, a: t || lab, reply: answerLater(x.id, v, t, { cards, attr: cardAttr }) });
    setOpenId("");
    setTxt("");
    setN((n) => n + 1);
  };
  const md = (at) => (at ? `${new Date(at).getMonth() + 1}/${new Date(at).getDate()}` : "");
  return (
    <>
      {list.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ flex: 1, fontSize: 12, color: P.sub }}>時間がある時に答えてね（{list.length}）</span>
          <button onClick={() => (setMany(!many), setSel(new Set()))} aria-pressed={many} style={pill(P, many)}>{many ? "選ぶのをやめる" : "まとめて選ぶ"}</button>
        </div>
      )}
      <OldLater list={list} onDrop={(ids) => { dropManyLater(ids); setN((n) => n + 1); }} style={pill(P, false)} />
      {done && (
        <div style={{ padding: "8px 10px", borderRadius: 10, background: P.card, border: `1.5px solid ${P.accent}`, fontSize: 13, lineHeight: 1.5 }}>
          <div style={{ fontSize: 11, color: P.sub }}>答えました：{done.q}</div>
          <div style={{ margin: "3px 0", fontWeight: 700 }}>あなた：{done.a}</div>
          <div style={{ whiteSpace: "pre-wrap" }}>CPU：{done.reply}</div>
        </div>
      )}
      {!list.length && <div style={{ color: P.sub, fontSize: 13, textAlign: "center", marginTop: 30, lineHeight: 1.7 }}>あとで答える質問はありません。{hide && hide.size > 0 && <><br />いまの質問（{tsu(hide.size)}）は「チャット」で答えられます。</>}</div>}
      {list.length > 0 && hide && hide.size > 0 && <div style={{ fontSize: 11.5, color: P.sub }}>いまの質問（{tsu(hide.size)}）は「チャット」で答えられます。</div>}
      {many && list.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "8px 10px", borderRadius: 10, border: `1px dashed ${P.line}` }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <button onClick={() => setSel(sel.size === list.length ? new Set() : new Set(list.map((x) => x.id)))} style={{ padding: "5px 10px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.text, fontSize: 12, fontFamily: "inherit" }}>
              {sel.size === list.length ? "全部はずす" : "全部選ぶ"}
            </button>
            {sel.size > 0 && (
              <button onClick={async () => (await askBox(`選んだ${sel.size}件を消しますか？`, { ok: "消す", danger: true })) && (dropManyLater([...sel]), setSel(new Set()), setN((n) => n + 1))} style={{ padding: "5px 10px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.text, fontSize: 12, fontFamily: "inherit" }}>
                選んだ{sel.size}件を消す
              </button>
            )}
            <button onClick={async () => (await askBox(`あとで答える${list.length}件を全部消しますか？`, { ok: "消す", danger: true })) && (dropAllLater(), setSel(new Set()), setN((n) => n + 1))} style={{ padding: "5px 10px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.accent, fontSize: 12, fontFamily: "inherit" }}>
              全部消す
            </button>
          </div>
          {sel.size > 0 && (
            <form onSubmit={(e) => (e.preventDefault(), bulk.trim() && bulkAnswer())} style={{ display: "flex", gap: 6 }}>
              <input value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={`選んだ${sel.size}件にまとめて答える`} aria-label="選んだ質問にまとめて答える" style={{ flex: 1, minWidth: 0, padding: "7px 11px", borderRadius: 18, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 16, fontFamily: "inherit" }} />
              <button type="submit" disabled={!bulk.trim()} style={{ padding: "7px 14px", borderRadius: 18, border: "none", background: bulk.trim() ? P.accent : P.line, color: "#fff", fontSize: 13, fontFamily: "inherit" }}>
                まとめて答える
              </button>
            </form>
          )}
        </div>
      )}
      {list.map((x) => {
        const on = openId === x.id;
        const opts = optsOf(x.q);
        return (
          <div key={x.id} style={{ padding: "9px 10px", borderRadius: 10, background: P.card, border: `1px solid ${on ? P.accent : P.line}` }}>
            <label style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
              {many && <input type="checkbox" checked={sel.has(x.id)} onChange={() => toggle(x.id)} aria-label="この質問を選ぶ" style={{ marginTop: 3 }} />}
              <span style={{ fontSize: 13.5, lineHeight: 1.5 }}>{x.q.q}</span>
            </label>
            {x.q.t ? <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>{x.q.t}</div> : null}
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 11, color: P.sub, lineHeight: 1.5 }}>
                {md(x.at)}に聞いた質問
                {x.muted ? <span style={{ display: "block" }}>（しばらく聞かない種類。答えてもOK）</span> : null}
              </span>
              <button onClick={() => (setOpenId(on ? "" : x.id), setTxt(""))} style={{ padding: "5px 12px", borderRadius: 14, border: `1.5px solid ${P.accent}`, background: on ? P.accent : "transparent", color: on ? "#fff" : P.accent, fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>
                {on ? "やめる" : "答える"}
              </button>
              <button onClick={() => (dropLater(x.id), setN((n) => n + 1))} aria-label="この質問を消す" style={{ padding: "5px 10px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.sub, fontSize: 12, fontFamily: "inherit" }}>
                消す
              </button>
            </div>
            {on && (
              <div style={{ marginTop: 8 }}>
                {opts.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                    {opts.map(([v, l]) => (
                      <button key={v} onClick={() => answer(x, v)} style={{ maxWidth: "100%", whiteSpace: "normal", textAlign: "left", padding: "7px 11px", borderRadius: 16, border: `1.5px solid ${P.accent}`, background: P.bg, color: P.accent, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit" }}>
                        {l}
                      </button>
                    ))}
                  </div>
                )}
                <form onSubmit={(e) => (e.preventDefault(), txt.trim() && answer(x, "", txt))} style={{ display: "flex", gap: 6 }}>
                  <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="自由に答える" aria-label="あとで答える質問への答え" style={{ flex: 1, minWidth: 0, padding: "8px 12px", borderRadius: 18, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 16, fontFamily: "inherit" }} />
                  <button type="submit" disabled={!txt.trim()} style={{ padding: "7px 14px", borderRadius: 18, border: "none", background: txt.trim() ? P.accent : P.line, color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: "inherit" }}>
                    送る
                  </button>
                </form>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

// cardAttr(n)：カードの特徴（文明・コスト・種類・種族）。覚えた例を似たカードに広げるのに使う
export default function CpuChat({ onClose: onClose0, cards = [], keys = [], meKeys = [], cardAttr = null, cpuRows = [], seqs = {} }) {
  const items = useCpuChat();
  const askOff = useAskOff();
  const P = palette();
  const [text, setText] = useState("");
  const [teach, setTeach] = useState(false); // 質問があるときでも「教える」にできる
  const [view, setView] = useState("chat"); // chat：チャット・later：あとで答える・taught：覚えたこと
  let du = null;
  if (view === "taught" && cpuRows.length)
    try {
      du = understandDeck(cpuRows);
    } catch {
      du = null;
    }
  // 閉じたら、まだ答えていない質問は「あとで答える」にためる
  const onClose = () => {
    stockOpenChat();
    onClose0();
  };
  const [toast, setToast] = useState("");
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(t);
  }, [toast]);
  const skipAll = () => {
    const n = skipAllChat();
    if (n) setToast(`${n}件を「あとで答える」に移しました`);
  };
  const { db: cardDb } = useCards(true);
  const talkOpts = { keys, meKeys, cards, attr: cardAttr, card: (n) => (cardDb ? findCard(cardDb, n) : null), db: cardDb, deck: cpuRows.length ? { names: cpuRows.map((x) => x.n) } : null, ...(trainOn() ? { propose } : {}) };
  const rj = useRecheck();
  const askN = recheckAsks(rj).length;
  useTalkWait(talkOpts); // 返事待ちを、答えられる時に進める
  const lastHold = items.filter((x) => x.hold && !x.wait).slice(-1)[0];
  // カードの呼び名：環境デッキの一覧と、全カードの索引を先に用意しておく（送った時に待たせない）
  useEffect(() => {
    loadNickEnv();
    if (!cardDb) return;
    const t = setTimeout(() => warmNick(cardDb), 400);
    return () => clearTimeout(t);
  }, [!!cardDb]);
  const pend = nickPend(); // どのカードか聞き返している
  // 前に教わったことの見直し（持ち主の端末だけ・1回だけ）：チャットを開いた時に、残りがあれば続ける
  useEffect(() => {
    if (cardDb && trainOn()) {
      const ro = { cards, card: talkOpts.card, db: cardDb, propose };
      (rj && rj.done && rj.v2 ? Promise.resolve() : runRecheck(ro)).then(() => runReach(ro)); // 動きに届いていない教え・読みちがえた教えを、直した読み方つきで「改善の提案」に出す
    }
  }, [!!cardDb]);
  const inRef = useRef(null);
  const open = items.filter((x) => !x.a && !x.skip);
  // チャットで答えを待っている質問は「あとで答える」の数に入れない（同じ質問が両方に出て、数が倍に見えないように）
  const openIds = new Set(open.map((x) => x.id));
  const laterN = listLater().filter((x) => !openIds.has(x.id)).length + askN;
  // 「こういう意味かな？」（教えた文の読み方を選ぶ）は、教えている時でもすぐ出す
  const cur = open.find((x) => x.kind === "guess") || (teach ? null : open[0] || null);
  const send = (v, t = "") => {
    // デッキの方針の文は、ここでは読まない（考えるAIにも送らない）
    if (isPlanText(t)) return setToast("デッキの方針は「CPUに教える」の「デッキの方針」に貼ってね");
    let o = talkOpts;
    // カードの呼び名（略称）を正式名に直してから読む。決まらない時は、どのカードか聞き返す（cpuTalk.js の nickGate）
    if (t.trim() && !(cur && cur.kind === "guess" && !pend)) {
      const g = nickGate(t, { ...o, extra: cur && cur.card ? [cur.card] : [] });
      if (g.say) {
        sayInChat(g.said, g.say);
        setText("");
        return;
      }
      t = g.text;
      o = { ...o, cards: g.cards, nick: g };
    }
    // 質問の設定の指示（「この質問はもう聞かないで」「質問は1回の対戦で3つまで」など）は、質問に答える時でも指示として読む
    if (t.trim() && isAskOrder(t)) {
      orderCpu(t, { ...o, curId: cur ? cur.id : "" });
      setText("");
      return;
    }
    if (!cur) {
      // 教えることも質問も、考える会話へ（質問には、記録から引いた下書きを添える）。「どう動く予定？」だけは、立てた計画をそのまま答える
      if (t.trim()) t.trim().length <= 14 && planAnswer(t) ? askAboutCpu(t, { keys, cards: o.cards, nick: o.nick }) : talkCpu(t, o);
      setText("");
      return;
    }
    // 担当 cpumeta：質問に答える途中でも「このメタは刺さる？」「なぜ《X》を出した？」「どう動く予定？」はCPUへの質問として答える（今の質問はそのまま残す）
    if (!v && t.trim() && isCpuQuestion(t) && (metaAnswer(t, o.cards) || planAnswer(t))) {
      askAboutCpu(t, { keys, cards: o.cards, nick: o.nick });
      setText("");
      return;
    }
    // 自由な文の答えは、質問の場面と合わせて考える（短い答え・選択肢はこれまでどおり）
    v = v || pickOf(cur, t);
    if (!v && cur.kind !== "guess" && t.trim()) {
      talkAnswer(cur, t, o);
      setText("");
      return;
    }
    answerCpu(cur.id, v, t, { cards: o.cards, attr: cardAttr, deck: cpuRows.length ? { names: cpuRows.map((x) => x.n) } : null });
    setText("");
  };
  const exPick = (ex) => {
    // 《》の例は、デッキのカードを1枚入れておく（あとで直せる）
    const c = ex.includes("《》") && cards.length ? String(cards[0]).split("／")[0] : "";
    setText(ex.replace("《》", c ? `《${c}》` : "《カード名》"));
    setTimeout(() => inRef.current && inRef.current.focus(), 0);
  };
  const label = (q, v) => (optsOf(q).find((o) => o[0] === v) || [])[1] || "";
  // 答えを待っている質問は、いちばん下（入力欄のすぐ上）に出す
  const shown = [...items.filter((x) => (x.a || x.skip) && x !== cur).slice(-40), ...(cur ? [cur] : [])];
  const [openSkip, setOpenSkip] = useState({}); // 案25：開いたまとまり
  const mine = (q) => ["teach", "query", "order"].includes(q.kind);
  const focus = () => setTimeout(() => inRef.current && inRef.current.focus(), 0);
  const menu = [
    { label: "CPUからの質問", desc: askOff ? "オフ：CPUからは質問しません（教える・聞く・あとで答えるは使えます）" : "オン：対戦中と対戦後に、わからなかった所を聞きます", on: !askOff, onClick: () => setAskOff(!askOff) },
    open.length > 0 && { label: "すべてあとで答える", desc: `まだ答えていない質問${open.length}件を「あとで答える」へ`, onClick: skipAll },
    items.length > 0 && { label: "会話の履歴を消す", desc: open.length ? "質問に答えるか、あとで答えるにすると消せます" : "覚えたことは消えません", disabled: open.length > 0, onClick: async () => (await askBox("質問の履歴を消しますか？（覚えた答えは消えません）", { ok: "消す", danger: true })) && clearChat() },
  ].filter(Boolean);
  const recall = view === "chat" ? recallButtons(keys, cards) : { cards: [], topics: [] };
  const examples = [
    { title: "動き方を教える", items: TEACH_EX.map((t) => ({ t: t.replace("《》", "《カード》"), on: () => (setTeach(true), exPick(t)) })) },
    { title: "覚えていることを聞く（押すとすぐ聞きます）", items: [...recall.cards, ...recall.topics].map((t) => ({ t, on: () => askAboutCpu(t, { keys, cards }) })) },
    { title: "質問の数や動き方を指示する", items: ORDER_EX.map((t) => ({ t: t.replace("《》", "《カード》"), on: () => (setTeach(true), exPick(t)) })) },
  ];
  const foot = (
    <>
      {toast && (
        <div role="status" style={{ fontSize: 12, color: P.accent, fontWeight: 700, marginBottom: 6, textAlign: "center" }}>
          {toast}
        </div>
      )}
      {pend && (
        <div style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 700, margin: "0 4px 5px" }}>「{pend.src}」はどのカード？</div>
          <Chips style={{ marginTop: 0 }}>
            {[...pend.opts.map((x) => [x.n, `《${x.n}》`]), ...(pend.opts.length > 1 ? [["どれも", "どれも"]] : []), [NOT_CARD, NOT_CARD]].map(([v, l]) => (
              <button key={v} onClick={() => send("", v)} style={replyBtn(P)}>
                {l}
              </button>
            ))}
          </Chips>
        </div>
      )}
      {cur ? (
        <InputNote P={P} action={cur.kind === "guess" ? "" : "CPUに教える"} onAction={() => (setTeach(true), focus())}>
          CPUの質問に答える{open.length > 1 ? `（あと${tsu(open.length)}）` : ""}
        </InputNote>
      ) : open.length > 0 ? (
        <InputNote P={P} action={`質問に答える（${open.length}）`} onAction={() => setTeach(false)}>
          CPUに教える・聞く
        </InputNote>
      ) : null}
      <ChatInput
        P={P}
        inputRef={inRef}
        value={text}
        onChange={setText}
        onSend={(t) => send("", t)}
        examples={examples}
        label={cur ? "CPUへの答え" : "CPUに教える・聞く"}
        placeholder={pend && !cur ? "ほかのカードなら、名前を書いてね" : cur ? "自由に答える" : "教える・聞く"}
      />
    </>
  );
  const top = view === "deck" || view === "princ" ? "taught" : view;
  return (
    <ChatSheet P={P} title="CPUとチャット" onClose={onClose} menu={menu} tabs={[["chat", "チャット"], ["later", "あとで答える", laterN], ["taught", "覚えたこと"]]} tab={top} onTab={setView} foot={view === "chat" ? foot : null} scrollKey={view === "chat" ? `${items.length}:${cur ? cur.id : ""}:${(items[items.length - 1] || {}).reply || ""}` : null}>
      {/* 覚えたことの中の3つ（2026-12-24 画面の整理：上のタブを5つから3つに） */}
      {top === "taught" && (
        <div style={{ display: "flex", gap: 6 }}>
          {[["taught", "教わったこと"], ["deck", "デッキの理解"], ["princ", "考え方"]].map(([k, l]) => (
            <button key={k} onClick={() => setView(k)} aria-pressed={view === k} style={pill(P, view === k, { flex: "1 1 auto", padding: "0 6px" })}>
              {l}
            </button>
          ))}
        </div>
      )}
      {view === "later" && (
        <>
          {trainOn() && <Recheck P={P} opts={talkOpts} />}
          <Later P={P} cards={cards} cardAttr={cardAttr} hide={openIds} opts={talkOpts} />
        </>
      )}
      {view === "taught" && (
        <>
          <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.5 }}>条件に合う時だけ、CPUの動きに使います。</div>
          <Taught keys={keys} P={P} du={du} seqs={seqs} db={cardDb} cards={cards} />
        </>
      )}
      {view === "deck" && <DeckView P={P} db={cardDb} rows={cpuRows} seqs={seqs} keys={keys} cards={cards} cardAttr={cardAttr} meKeys={meKeys} />}
      {view === "princ" && <PrincView P={P} db={cardDb} keys={keys} cards={cards} cardAttr={cardAttr} meKeys={meKeys} />}
      {view === "chat" && (
        <>
          {askN > 0 && (
            <button onClick={() => setView("later")} style={{ textAlign: "left", padding: "8px 12px", borderRadius: 14, border: `1.5px solid ${P.accent}`, background: P.card, color: P.text, fontSize: 13, fontFamily: "inherit" }}>
              前に教えてくれたことを読み直したら、{askN}件だけ聞きたいことがあったよ。ここを押すと1件ずつ聞くね。
            </button>
          )}
          {!items.length && (
            <Empty P={P}>
              動き方を教えたり、「《カード》はどう使う？」と聞いたりできます。
              <br />
              {askOff ? "CPUからの質問は、右上のメニューでオンにできます。" : "対戦すると、CPUがわからなかったことを聞いてきます。"}
            </Empty>
          )}
          {foldSkips(shown, openSkip).map((q) => q.fold ? <SkipFold key={q.id} run={q.fold} P={P} onOpen={(id) => setOpenSkip((o) => ({ ...o, [id]: true }))} /> : (
            <React.Fragment key={q.id}>
              {mine(q) ? (
                <Bubble P={P} me>{q.user}</Bubble>
              ) : (
                <Bubble
                  P={P}
                  sub={q.t}
                  below={
                    q === cur ? (
                      <>
                        <Chips>
                          {optsOf(q).map(([v, l]) => (
                            <button key={v} onClick={() => send(v)} style={replyBtn(P)}>
                              {l}
                            </button>
                          ))}
                        </Chips>
                        <div style={{ display: "flex", gap: 14, margin: "4px 4px 0" }}>
                          <button onClick={() => skipChat(q.id)} style={quiet(P)}>あとで答える</button>
                          {q.kind !== "guess" && <button onClick={() => muteSimilar(q.id)} aria-label="似た質問はしばらく聞かないようにする" style={quiet(P)}>似た質問はしばらく聞かない</button>}
                        </div>
                      </>
                    ) : null
                  }
                >
                  {q.q}
                </Bubble>
              )}
              {q.a && !mine(q) && q.kind !== "info" && <Bubble P={P} me>{q.text || label(q, q.a) || q.a}</Bubble>}
              {q.skip && !q.a && <div style={{ fontSize: 11.5, color: P.sub, textAlign: "right" }}>{q.muted ? "（似た質問なので、しばらく聞かないことにしました）" : "（答えずに飛ばしました）"}</div>}
              {q.hold && !q.wait ? <HoldNote P={P} q={q} last={lastHold && lastHold.id === q.id} opts={talkOpts} /> : q.reply && <Bubble P={P}>{q.reply}</Bubble>}
            </React.Fragment>
          ))}
        </>
      )}
    </ChatSheet>
  );
}
// 書いた答えが選択肢と同じ言葉なら、その選択肢 → 選択肢の印か ""
const pickOf = (q, t) => (optsOf(q).find((o) => String(o[1]).replace(/[。！!\s]/g, "") === String(t || "").replace(/[。！!\s]/g, "")) || [])[0] || "";
const quiet = (P) => ({ border: "none", background: "transparent", color: P.sub, fontSize: 12.5, minHeight: 32, padding: "4px 2px", textDecoration: "underline", textUnderlineOffset: 3, fontFamily: "inherit", cursor: "pointer" });

// メニューのボタンに付ける点（12-25）：CPUからの質問で、まだ答えていないものがある時だけ
export function CpuChatDot() {
  const items = useCpuChat();
  const P = palette();
  const n = items.filter((x) => !x.a && !x.skip).length;
  return n > 0 ? <span data-chatdot={n} title={`CPUの質問${n}件`} style={{ position: "absolute", right: -5, top: -5, minWidth: 16, height: 16, borderRadius: 8, background: P.accent, color: "#fff", fontSize: 10.5, lineHeight: "16px", textAlign: "center", padding: "0 3px", boxSizing: "border-box" }}>{n}</span> : null;
}
