// 「リプレイを見る」のボタン（CPUと対戦・人との対戦の入口と待合画面）。覚えた対戦がある時だけ出す。画面（CpuReplay.jsx）は押した時に読む
import React, { useEffect, useState } from "react";
import { palette } from "./cards.jsx";
import { listReplays, VS_HOLD } from "./cpuReplay.js";
import { loadKeep } from "./cpuKeep.js";

export default function CpuReplayBtn({ n = 0, style }) {
  const [list, setList] = useState([]);
  const [Screen, setScreen] = useState(null);
  const [err, setErr] = useState("");
  const load = async () => {
    const [l, k] = await Promise.all([listReplays(), loadKeep()]);
    return l.filter((x) => x.end || (x.vs ? Date.now() - x.upd > VS_HOLD : !k || k.key !== x.key)); // まだ続けられる対戦は出さない
  };
  useEffect(() => {
    let alive = true;
    const go = () => load().then((l) => alive && setList(l)).catch(() => {});
    go();
    const ts = n ? [1500, 5000].map((ms) => setTimeout(go, ms)) : []; // 12-25：決着の直後は、まだ書き終わっていないことがある（ボタンが出ない・今の対戦が一覧にない）
    return () => { alive = false; ts.forEach(clearTimeout); };
  }, [n]);
  if (!list.length) return null;
  const P = palette();
  const open = () => import("./CpuReplay.jsx").then((m) => (setErr(""), setScreen(() => m.default)), () => setErr("リプレイの画面を読み込めませんでした。アプリを開き直してください"));
  return (
    <>
      <button data-replay="open" onClick={open} style={{ width: "100%", padding: "12px 0", borderRadius: 12, fontSize: 14, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", border: `1px solid ${P.line}`, background: P.card, color: P.text, ...style }}>リプレイを見る（{list.length}）</button>
      {err && <div style={{ fontSize: 12, color: P.accent, marginTop: 4 }}>{err}</div>}
      {Screen && <Screen list={list} onList={setList} onClose={() => setScreen(null)} />}
    </>
  );
}
