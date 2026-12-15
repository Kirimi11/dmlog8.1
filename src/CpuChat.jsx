// CPU対戦（実験）：CPUの質問にチャットで答える・質問がなくてもこちらから教える。対戦中は上のバー、待合画面は右上の「チャット」ボタンから開く
import React, { useEffect, useRef, useState } from "react";
import { palette } from "./cards.jsx";
import { loadChat, answerCpu, skipChat, clearChat, optsOf, teachCpu, listTaught, forgetTaught, muteSimilar, listMuted, unmuteAsk } from "./cpu.js";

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

// 開くボタン（まだ答えていない質問の数つき）。compact：上のバーに入れる小さいボタン（質問がなくても出す）
export function CpuChatButton({ onOpen, style = {}, compact = false }) {
  const items = useCpuChat();
  const P = palette();
  const n = items.filter((x) => !x.a && !x.skip).length;
  if (!items.length && !compact) return null;
  const badge = n > 0 && <span style={{ minWidth: 16, height: 16, borderRadius: 8, background: P.accent, color: "#fff", fontSize: 10.5, lineHeight: "16px", textAlign: "center", padding: "0 4px", ...(compact ? { position: "absolute", top: -6, right: -6 } : {}) }}>{n}</span>;
  if (compact)
    return (
      <button onClick={onOpen} aria-label="CPUとのチャットを開く" style={{ position: "relative", ...style, ...(n ? { borderColor: P.accent, color: P.accent } : {}) }}>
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

const bubble = (P, me) => ({ maxWidth: "82%", padding: "8px 11px", borderRadius: 14, borderTopLeftRadius: me ? 14 : 4, borderTopRightRadius: me ? 4 : 14, background: me ? P.accent : P.card, color: me ? "#fff" : P.text, border: me ? "none" : `1px solid ${P.line}`, fontSize: 13.5, lineHeight: 1.5, whiteSpace: "pre-wrap", wordBreak: "break-word" });

// 教えるときの例（押すと入力欄に入る）
// 考え方（いつ・何をする）の例と、カードの例
const TEACH_EX = ["序盤はマナを伸ばす", "手札が少ない時はドローを優先", "相手のシールドが2枚以下なら全員で攻撃", "相手にブロッカーがいる時は無理に攻めない", "切り札は温存", "多色カードはマナに置く", "もっと攻めて", "攻撃は慎重に", "《》はマナに置いていい", "《》は早めに使って", "《》は切り札だから残して"];

// 覚えたこと（教えた考え方・カードの役わり・メモ）の一覧。消すボタンつき
function Taught({ keys, P }) {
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
  const { policies, roles, memos, examples } = listTaught(keys);
  const muted = listMuted();
  const BY = { user: "あなたが止めた", ans: "同じような答えが続いたので", many: "続けて聞きすぎたので" };
  const mutedRows = muted.length > 0 && (
    <>
      {head("しばらく聞かない質問", muted.length)}
      {muted.map((x) => (
        <div key={"m:" + x.key} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}` }}>
          <div style={{ flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: 1.45 }}>
            {x.label}
            <div style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>
              {BY[x.by] || ""}・あと{x.left}回の対戦（長くても{x.days}日）は聞かない。そのあとは、ときどき聞きます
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
  if (!policies.length && !roles.length && !memos.length && !examples.length)
    return (
      <>
        {mutedRows}
        <div style={{ color: P.sub, fontSize: 13, textAlign: "center", marginTop: 30, lineHeight: 1.7 }}>まだ何も覚えていません。<br />「CPUに教える」から、考え方やカードの使い方を教えてね。</div>
      </>
    );
  return (
    <>
      {mutedRows}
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

// cardAttr(n)：カードの特徴（文明・コスト・種類・種族）。覚えた例を似たカードに広げるのに使う
export default function CpuChat({ onClose, cards = [], keys = [], meKeys = [], cardAttr = null }) {
  const items = useCpuChat();
  const P = palette();
  const [text, setText] = useState("");
  const [teach, setTeach] = useState(false); // 質問があるときでも「教える」にできる
  const [showTaught, setShowTaught] = useState(false); // 覚えたことの一覧
  const inRef = useRef(null);
  const endRef = useRef(null);
  const open = items.filter((x) => !x.a && !x.skip);
  const cur = teach ? null : open[0] || null;
  useEffect(() => {
    if (endRef.current) endRef.current.scrollIntoView({ block: "end" });
  }, [items.length, cur && cur.id]);
  const send = (v, t = "") => {
    if (!cur) {
      if (t.trim()) teachCpu(t, { keys, meKeys, cards, attr: cardAttr });
      setText("");
      return;
    }
    answerCpu(cur.id, v, t, { cards, attr: cardAttr });
    setText("");
  };
  const exPick = (ex) => {
    // 《》の例は、デッキのカードを1枚入れておく（あとで直せる）
    const c = ex.includes("《》") && cards.length ? String(cards[0]).split("／")[0] : "";
    setText(ex.replace("《》", c ? `《${c}》` : "《カード名》"));
    setTimeout(() => inRef.current && inRef.current.focus(), 0);
  };
  const label = (q, v) => (optsOf(q).find((o) => o[0] === v) || [])[1] || "";
  const shown = items.filter((x) => x.a || x.skip || x === cur).slice(-40);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 120, background: "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 520, height: "78vh", background: P.bg, borderRadius: "16px 16px 0 0", display: "flex", flexDirection: "column", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", borderBottom: `1px solid ${P.line}` }}>
          <b style={{ flex: 1, minWidth: 0, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{showTaught ? "覚えたこと" : `CPUとチャット${open.length ? `（質問あと${open.length}つ）` : ""}`}</b>
          <button onClick={() => setShowTaught((v) => !v)} style={{ flexShrink: 0, padding: "5px 10px", borderRadius: 14, border: `1px solid ${showTaught ? P.accent : P.line}`, background: showTaught ? P.accent : "transparent", color: showTaught ? "#fff" : P.sub, fontSize: 12, fontFamily: "inherit" }}>
            {showTaught ? "チャットへ" : "覚えたこと"}
          </button>
          {items.length > 0 && !open.length && !showTaught && (
            <button
              onClick={() => window.confirm("質問の履歴を消しますか？（覚えた答えは消えません）") && clearChat()}
              style={{ padding: "5px 10px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.sub, fontSize: 12, fontFamily: "inherit" }}
            >
              履歴を消す
            </button>
          )}
          <button onClick={onClose} style={{ padding: "5px 12px", borderRadius: 14, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 13, fontFamily: "inherit" }}>
            閉じる
          </button>
        </div>
        {showTaught && (
          <div style={{ flex: 1, overflowY: "auto", padding: "10px 12px 14px", display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.5 }}>CPUが覚えた考え方です。条件に合うときだけ、CPUの動きに使います。いらないものは「消す」で忘れさせられます。しばらく聞かない質問は「また聞く」で元にもどせます。</div>
            <Taught keys={keys} P={P} />
          </div>
        )}
        <div style={{ flex: 1, overflowY: "auto", padding: "12px 12px 4px", display: showTaught ? "none" : "flex", flexDirection: "column", gap: 8 }}>
          {!items.length && <div style={{ color: P.sub, fontSize: 13, textAlign: "center", marginTop: 30, lineHeight: 1.7 }}>CPUからの質問はまだありません。対戦すると、CPUがわからなかったことを聞いてきます。<br />質問がなくても、下の入力欄からCPUに動き方を教えられます。</div>}
          {shown.map((q) => (
            <React.Fragment key={q.id}>
              {q.kind === "teach" ? (
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <div style={bubble(P, true)}>{q.user}</div>
                </div>
              ) : (
              <div style={{ display: "flex", gap: 6, alignItems: "flex-end" }}>
                <span style={{ width: 28, height: 28, borderRadius: 14, background: P.tray, border: `1px solid ${P.line}`, fontSize: 10.5, fontWeight: 700, color: P.sub, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>CPU</span>
                <div style={bubble(P, false)}>
                  {q.q}
                  {q.t ? <div style={{ fontSize: 11, color: P.sub, marginTop: 3 }}>{q.t}</div> : null}
                </div>
              </div>
              )}
              {q.a && q.kind !== "teach" && (
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <div style={bubble(P, true)}>{q.text || label(q, q.a) || q.a}</div>
                </div>
              )}
              {q.skip && !q.a && <div style={{ fontSize: 11.5, color: P.sub, textAlign: "right" }}>{q.muted ? "（似た質問なので、しばらく聞かないことにしました）" : "（答えずに飛ばしました）"}</div>}
              {q.reply && (
                <div style={{ display: "flex", gap: 6, alignItems: "flex-end" }}>
                  <span style={{ width: 28, flexShrink: 0 }} />
                  <div style={bubble(P, false)}>{q.reply}</div>
                </div>
              )}
            </React.Fragment>
          ))}
          <div ref={endRef} />
        </div>
        <div style={{ padding: "8px 10px 10px", borderTop: `1px solid ${P.line}`, background: P.card, display: showTaught ? "none" : "block" }}>
          {open.length > 0 && (
            <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
              {[
                [false, `質問に答える（${open.length}）`],
                [true, "CPUに教える"],
              ].map(([k, l]) => (
                <button key={String(k)} onClick={() => setTeach(k)} style={{ flex: 1, padding: "6px 8px", borderRadius: 14, border: `1.5px solid ${teach === k ? P.accent : P.line}`, background: teach === k ? P.accent : "transparent", color: teach === k ? "#fff" : P.sub, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit" }}>
                  {l}
                </button>
              ))}
            </div>
          )}
          {cur ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              {optsOf(cur).map(([v, l]) => (
                <button key={v} onClick={() => send(v)} style={{ maxWidth: "100%", whiteSpace: "normal", textAlign: "left", padding: "7px 11px", borderRadius: 16, border: `1.5px solid ${P.accent}`, background: P.bg, color: P.accent, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit" }}>
                  {l}
                </button>
              ))}
              <button onClick={() => skipChat(cur.id)} style={{ padding: "7px 11px", borderRadius: 16, border: `1px solid ${P.line}`, background: "transparent", color: P.sub, fontSize: 12.5, fontFamily: "inherit" }}>
                あとで・飛ばす
              </button>
              <button
                onClick={() => muteSimilar(cur.id)}
                aria-label="似た質問はしばらく聞かないようにする"
                style={{ padding: "7px 11px", borderRadius: 16, border: `1px dashed ${P.line}`, background: "transparent", color: P.sub, fontSize: 12.5, fontFamily: "inherit" }}
              >
                似た質問はしばらく聞かない
              </button>
            </div>
          ) : (
            <>
              <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 6 }}>CPUに動き方を教える（例を押すと入力欄に入ります）</div>
              <div style={{ display: "flex", gap: 6, marginBottom: 8, overflowX: "auto", WebkitOverflowScrolling: "touch", paddingBottom: 2 }}>
                {TEACH_EX.map((ex) => (
                  <button key={ex} onClick={() => exPick(ex)} style={{ flexShrink: 0, padding: "6px 10px", borderRadius: 16, border: `1px solid ${P.accent}`, background: P.bg, color: P.accent, fontSize: 12, fontFamily: "inherit", whiteSpace: "nowrap" }}>
                    {ex}
                  </button>
                ))}
              </div>
            </>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) send("", text);
            }}
            style={{ display: "flex", gap: 6 }}
          >
            <input
              ref={inRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={cur ? (cur.kind === "cpucharge" ? "自由に答える（例：《カード》は色が必要な時だけ）" : "自由に答える（例：受け札だよ）") : "CPUに教える（例：序盤はマナを伸ばす）"}
              aria-label={cur ? "CPUへの答え" : "CPUに教える"}
              style={{ flex: 1, minWidth: 0, padding: "9px 12px", borderRadius: 18, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 16, fontFamily: "inherit" }}
            />
            <button type="submit" disabled={!text.trim()} style={{ padding: "8px 14px", borderRadius: 18, border: "none", background: text.trim() ? P.accent : P.line, color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: "inherit" }}>
              送る
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
