// CPU対戦（実験）：見えないところで開くCPUの画面。localStorage の dmlog_cpu_job に置いた内容（合言葉・デッキ・プロフィール）で対戦に入る
import React from "react";
import SoloPlay from "./SoloPlay.jsx";
import { useCards, useCardText, findCard } from "./cards.jsx";
import { buildCpuProfile } from "./cpu.js";
import { unpack } from "./cpuKeep.js";

export default function CpuHost() {
  const { db } = useCards(true);
  const job = React.useMemo(() => {
    try {
      const j = JSON.parse(localStorage.getItem("dmlog_cpu_job") || "null");
      if (j && j.flags) window.__dmlogFlags = j.flags; // 自己対戦：席ごとに違う考え方で戦わせる（cpuSelfReal.js）
      return j;
    } catch {
      return null;
    }
  }, []);
  // 「続きから」：いちばん上の画面が用意した、前の対戦の途中の状態（cpuKeep.js の revive）
  const boot = React.useMemo(() => {
    try {
      const b = (window.top || window).__dmlogCpuBoot;
      return b && job && b.room === "cpu-" + String(job.pass).slice(4) ? unpack(b.cpu) : null;
    } catch {
      return null;
    }
  }, []);
  const text = useCardText(!!boot);
  if (!job) return <div>CPU：内容がありません</div>;
  if (!db) return <div>CPU：カードを読み込み中…</div>;
  if (boot && !text.ready) return <div>CPU：カードを読み込み中…</div>; // 効果文がそろってから続きを始める
  const rows = (job.cards || []).map((x) => ({ n: x.n, q: x.q, c: findCard(db, x.n) })).filter((x) => x.c);
  // 選んだ記録に、似ているデッキの記録も足したもの（なければふつうのCPU）
  const prof = (job.prof && buildCpuProfile(job.prof, job.cards)) || {};
  return <SoloPlay rows={rows} onZoom={() => {}} vsAuto={job.pass} deckName={job.deckName || "CPU"} cpu={prof} keepBoot={boot} />;
}
