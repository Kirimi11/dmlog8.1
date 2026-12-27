// デッキの方針の画面（デッキ → CPUに教える → デッキの方針）。全部の機能を開放した端末だけに出す（cpuDeckPlan.js）
import { useState } from "react";
import { palette } from "./cards.jsx";
import { allPlans, readPlanText, putPlan, setPlan, dropPlan, planLines, hasNum } from "./cpuDeckPlan.js";
import { partText } from "./cpuJoseki.js";

export default function DeckPlans({ onClose }) {
  const P = palette();
  const [, setN] = useState(0);
  const [txt, setTxt] = useState("");
  const [msg, setMsg] = useState("");
  const [ed, setEd] = useState(null); // 直している方針
  const [ask, setAsk] = useState(""); // 消してよいか聞いている方針
  const l = allPlans(), sub = { color: P.sub, fontSize: 12, lineHeight: 1.6 };
  const btn = (main) => ({ padding: "8px 16px", borderRadius: 16, border: main ? "none" : `1px solid ${P.line}`, background: main ? P.accent : "transparent", color: main ? "#fff" : P.text, fontSize: 13, fontFamily: "inherit" });
  const box = { padding: "10px 12px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}`, fontSize: 13, lineHeight: 1.7 };
  const inp = { width: "100%", boxSizing: "border-box", flexShrink: 0, padding: "9px 11px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontSize: 16, fontFamily: "inherit" };
  const re = () => setN((n) => n + 1);
  const r = txt.trim() ? readPlanText(txt) : null;
  const body = (p) => (
    <>
      {p.say && <div style={{ fontSize: 12.5, whiteSpace: "pre-wrap" }}>{p.say}</div>}
      <ul style={{ margin: "4px 0", paddingLeft: 18, fontSize: 12.5 }}>{planLines(p).map((t) => <li key={t}>{t}</li>)}</ul>
    </>
  );
  const add = () => {
    const had = l.some((p) => p.id === r.plan.id);
    if (!putPlan(r.plan)) return setMsg("保存できませんでした。端末の空きを確かめてください。");
    setTxt("");
    setMsg(`「${r.plan.dn}」の方針を${had ? "入れ替えました" : "入れました"}。次の対戦から使います。`);
    re();
  };
  const part = (i, f) => setEd({ ...ed, c: ed.c.flatMap((p, j) => (j === i ? f(p) : [p])) });
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 120, background: "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div data-deckplan="1" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 520, height: "80vh", background: P.bg, color: P.text, borderRadius: "16px 16px 0 0", display: "flex", flexDirection: "column", paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", borderBottom: `1px solid ${P.line}` }}>
          <b style={{ flex: 1, fontSize: 15 }}>デッキの方針</b>
          <button onClick={onClose} style={{ ...btn(false), padding: "5px 12px", fontSize: 12 }}>閉じる</button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={sub}>もらった方針の文を全部コピーして、下の欄に貼ってください。あなたとの対戦で、そのデッキを使うCPUがこの方針で動きます。ほかの人のCPUには入りません。</div>
          <textarea value={txt} onChange={(e) => (setTxt(e.target.value), setMsg(""))} rows={4} placeholder="ここに方針の文を貼る" aria-label="方針の文を貼る" style={{ ...inp, resize: "vertical" }} />
          {r && r.error && <div role="status" style={{ ...box, borderColor: P.accent }}>{r.error}</div>}
          {r && r.plan && (
            <div style={{ ...box, border: `1.5px solid ${P.accent}` }}>
              <b>{r.plan.dn}</b>
              {body(r.plan)}
              {l.some((p) => p.id === r.plan.id) && <div style={sub}>このデッキの方針はもう入っています。「入れる」を押すと、この内容に入れ替えます。</div>}
              <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                <button onClick={add} style={btn(true)}>入れる</button>
                <button onClick={() => setTxt("")} style={btn(false)}>入れない</button>
              </div>
            </div>
          )}
          {msg && <div role="status" style={box}>{msg}</div>}
          {l.map((p) => (
            <div key={p.id} style={box}>
              <div><b>{p.dn}</b><span style={sub}>　{p.st === "on" ? "使っている" : "止めている"}</span></div>
              {ed && ed.id === p.id ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
                  <textarea value={ed.say} onChange={(e) => setEd({ ...ed, say: e.target.value })} rows={3} aria-label="方針の言葉" style={{ ...inp, resize: "vertical" }} />
                  <div style={sub}>上の言葉はメモです。CPUの動きは、下の1つずつで決まります。</div>
                  {ed.c.map((c, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
                      <span style={{ flex: 1, minWidth: 0 }}>{partText(c)}</span>
                      {hasNum(c) && <button aria-label="数を減らす" disabled={c.t <= 1} onClick={() => part(i, (x) => [{ ...x, t: x.t - 1 }])} style={{ ...btn(false), padding: "5px 11px" }}>−</button>}
                      {hasNum(c) && <button aria-label="数を増やす" onClick={() => part(i, (x) => [{ ...x, t: x.t + 1 }])} style={{ ...btn(false), padding: "5px 11px" }}>＋</button>}
                      {ed.c.length > 1 && <button aria-label="この動きを消す" onClick={() => part(i, () => [])} style={{ ...btn(false), padding: "5px 10px", fontSize: 12 }}>消す</button>}
                    </div>
                  ))}
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => (putPlan(ed) ? (setEd(null), setMsg("直しました。")) : setMsg("保存できませんでした。"))} style={btn(true)}>保存</button>
                    <button onClick={() => setEd(null)} style={btn(false)}>直すのをやめる</button>
                  </div>
                </div>
              ) : (
                <>
                  {body(p)}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button onClick={() => (setPlan(p.id, p.st !== "on"), re())} style={btn(p.st !== "on")}>{p.st === "on" ? "止める" : "また使う"}</button>
                    <button onClick={() => (setEd(p), setMsg(""))} style={btn(false)}>直す</button>
                    {ask === p.id ? (
                      <button onClick={() => (dropPlan(p.id), setAsk(""), re())} style={{ ...btn(false), borderColor: P.accent, color: P.accent }}>本当に消す</button>
                    ) : (
                      <button onClick={() => setAsk(p.id)} style={btn(false)}>消す</button>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
