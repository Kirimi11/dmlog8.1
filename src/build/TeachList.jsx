// CPUと構築する：「覚えたこと」の一覧（組み方の教え）。直す・消す・一時的に切る（2026-12-26〜）
import React, { useEffect, useState } from "react";
import { loadTeach, dropTeach, setTeachOff, teachGroup, teachLabel, scopeLabel, effsLabel, TEACH_EV } from "./buildTeach.js";
import { pill, Toggle, Empty } from "../ChatKit.jsx";

export function useTeach() {
  const [t, setT] = useState(() => loadTeach());
  useEffect(() => {
    const up = () => setT(loadTeach());
    [TEACH_EV, "storage"].forEach((e) => window.addEventListener(e, up));
    return () => [TEACH_EV, "storage"].forEach((e) => window.removeEventListener(e, up));
  }, []);
  return t;
}
const GROUPS = [
  ["base", "基本", "どのデッキを組む時も使う"],
  ["part", "場面がある教え", "文明・型・デッキ・環境が合う時だけ使う"],
  ["card", "カードの教え", "そのカードを使う時の話"],
  ["memo", "メモ", "まだ組み方に使えていない。「直す」で、何を何枚か足すと使えるようになる"],
];
export default function TeachList({ P, onEdit, used = {} }) {
  const { items } = useTeach();
  const [open, setOpen] = useState("");
  if (!items.length) return <Empty P={P}>まだ何も教わっていません。<br />「チャット」で、ふだん気をつけている組み方を話すと、ここに残ります。</Empty>;
  return GROUPS.map(([k, title, desc]) => {
    const list = items.filter((x) => teachGroup(x) === k).sort((a, b) => (b.at || 0) - (a.at || 0));
    if (!list.length) return null;
    return (
      <section key={k} style={{ marginBottom: 8 }}>
        <div style={{ margin: "2px 4px 6px" }}>
          <b style={{ fontSize: 13.5 }}>{title}（{list.length}）</b>
          <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.45 }}>{desc}</div>
        </div>
        <div style={{ borderRadius: 14, border: `1px solid ${P.line}`, background: P.card, overflow: "hidden" }}>
          {list.map((x, i) => {
            const on = open === x.id;
            const eff = effsLabel(x);
            const scope = k === "base" && !(x.not || []).length ? "" : k === "memo" ? "" : scopeLabel(x);
            return (
              <div key={x.id} style={{ borderTop: i ? `1px solid ${P.line}` : "none" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 12px" }}>
                  <button onClick={() => setOpen(on ? "" : x.id)} aria-expanded={on} style={{ flex: 1, minWidth: 0, minHeight: 46, padding: "6px 0", border: "none", background: "transparent", color: P.text, textAlign: "left", fontFamily: "inherit", opacity: x.off ? 0.5 : 1, cursor: "pointer" }}>
                    <span style={{ display: "block", fontSize: 14, fontWeight: 600, lineHeight: 1.45 }}>
                      {teachLabel(x)}
                      {x.hard && <span style={{ marginLeft: 6, padding: "1px 7px", borderRadius: 8, background: P.accent, color: "#fff", fontSize: 10.5 }}>必ず</span>}
                    </span>
                    {(scope || x.off || used[x.id]) && <span style={{ display: "block", fontSize: 11.5, color: P.sub, lineHeight: 1.45 }}>{[x.off ? "いまは使わない" : "", scope && !(k === "card") ? scope : "", !x.off && used[x.id] ? `いまの案で使用中` : ""].filter(Boolean).join("・")}</span>}
                  </button>
                  {k !== "memo" && (
                    <button role="switch" aria-checked={!x.off} aria-label={`「${teachLabel(x)}」を使う`} onClick={() => setTeachOff(x.id, !x.off)} style={{ border: "none", background: "transparent", padding: "8px 0", cursor: "pointer" }}>
                      <Toggle P={P} on={!x.off} />
                    </button>
                  )}
                </div>
                {on && (
                  <div style={{ padding: "0 12px 12px", fontSize: 12.5, lineHeight: 1.6, color: P.sub }}>
                    {eff && eff !== teachLabel(x) && <div>組み方：{eff}</div>}
                    {x.goal && <div>目的：{x.goal}</div>}
                    {x.why && <div>理由：{x.why}</div>}
                    {x.when && <div>場面：{x.when}</div>}
                    {x.except && <div>例外：{x.except}</div>}
                    <div>教わった言葉：「{x.src}」</div>
                    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                      <button onClick={() => onEdit(x)} style={pill(P)}>直す</button>
                      <button onClick={() => window.confirm(`「${teachLabel(x)}」を忘れさせますか？`) && dropTeach(x.id)} style={pill(P, false, { color: "#d0533b" })}>消す</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  });
}
