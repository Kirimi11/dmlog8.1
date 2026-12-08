// CPU対戦（実験）：見えないところで開くCPUの画面。localStorage の dmlog_cpu_job に置いた内容（合言葉・デッキ・プロフィール）で対戦に入る
import React from "react";
import SoloPlay from "./SoloPlay.jsx";
import { useCards, findCard } from "./cards.jsx";
import { loadProfiles } from "./cpu.js";

export default function CpuHost() {
  const { db } = useCards(true);
  const job = React.useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("dmlog_cpu_job") || "null");
    } catch {
      return null;
    }
  }, []);
  if (!job) return <div>CPU：内容がありません</div>;
  if (!db) return <div>CPU：カードを読み込み中…</div>;
  const rows = (job.cards || []).map((x) => ({ n: x.n, q: x.q, c: findCard(db, x.n) })).filter((x) => x.c);
  const prof = (job.prof && loadProfiles()[job.prof]) || {};
  return <SoloPlay rows={rows} onZoom={() => {}} vsAuto={job.pass} deckName={job.deckName || "CPU"} cpu={prof} />;
}
