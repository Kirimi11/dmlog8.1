// CPU対戦（実験）：見えないところで開くCPUの画面。localStorage の dmlog_cpu_job に置いた内容（合言葉・デッキ・プロフィール）で対戦に入る
import React from "react";
import SoloPlay from "./SoloPlay.jsx";
import { useCards, useCardText, findCard } from "./cards.jsx";
import { buildCpuProfile } from "./cpu.js";
import { unpack } from "./cpuKeep.js";
import { quietStorage } from "./cpuQuiet.js";
import { muteBg } from "./bgMute.js";

// 裏の試合（自己対戦・CSシミュレーター・CPUと構築する・環境デッキどうし）の中身は localStorage を通さずに受け取る（本人が始めた対戦の内容と混ざらない。build/buildReal.js の quiet）
const quietJob = () => {
  try {
    const pid = new URLSearchParams(location.search).get("cpupid");
    return (window.top.__dmlogCpuJobs || {})[pid] || null;
  } catch {
    return null;
  }
};

export default function CpuHost() {
  const { db } = useCards(true);
  const first = React.useMemo(() => {
    muteBg();
    try {
      const q = quietJob();
      if (q) {
        quietStorage();
        if (q.hold) window.__dmlogHold = 1; // 自己対戦：画面を触っている間は休む
        localStorage.setItem("dmlog_cpu_job", JSON.stringify(q)); // この画面のメモリだけに入る
      }
      const j = q || JSON.parse(localStorage.getItem("dmlog_cpu_job") || "null");
      if (j && j.scene) quietStorage(window, ["dmlog_cpu_think", "dmlog_cpu_plan", "dmlog_cpu_cand"]); // 練習：CPUの学習などを端末に残さない（リプレイに出す考えと、続きからに要る物だけ残す）
      if (j && j.fixes) window.__dmlogFix = j.fixes; // 自己対戦：この席だけが使う直し（cpuFix.js）
      if (j && j.jo) window.__dmlogJo = j.jo; // 自己対戦：この席だけが使う定石（cpuJoseki.js）
      if (j && j.rec) window.__dmlogRv = []; // 自己対戦：振り返り用に、比べた場面を残す
      if (j && j.flags) window.__dmlogFlags = j.flags; // 自己対戦：席ごとに違う考え方で戦わせる（cpuSelfReal.js）
      return j;
    } catch {
      return null;
    }
  }, []);
  // ランダムな環境デッキ（cpuRandom.js）：待合画面で「対戦開始」を押した時に、自分の画面がデッキを入れかえる
  const [swap, setSwap] = React.useState(null); // { job, n }
  const job = swap ? swap.job : first;
  React.useEffect(() => {
    window.__dmlogCpuSwap = (j) => setSwap((v) => ({ job: j, n: v ? v.n + 1 : 1 }));
    return () => { delete window.__dmlogCpuSwap; };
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
  const text = useCardText(!!boot || !!(job && job.scene));
  // 裏の試合：デッキの回し方（TopTier のまとめ）も、この画面の中だけで覚える
  const [ready, setReady] = React.useState(!(job && job.guides));
  React.useEffect(() => {
    if (ready) return;
    import("./cpuGuide.js").then((g) => Promise.all(job.guides.map((d) => g.learnGuide(d, { builtinOnly: true })))).catch(() => {}).then(() => setReady(true));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!job) return <div>CPU：内容がありません</div>;
  if (!db || !ready) return <div>CPU：カードを読み込み中…</div>;
  if ((boot || job.scene) && !text.ready) return <div>CPU：カードを読み込み中…</div>; // 効果文がそろってから続きを始める
  const rows = (job.cards || []).map((x) => ({ n: x.n, q: x.q, c: findCard(db, x.n) })).filter((x) => x.c);
  // 選んだ記録に、似ているデッキの記録も足したもの（なければふつうのCPU）
  const prof = (job.prof && buildCpuProfile(job.prof, job.cards)) || {};
  return <SoloPlay rows={rows} onZoom={() => {}} vsAuto={job.pass} deckName={job.deckName || "CPU"} cpu={prof} keepBoot={boot} scene={job.scene || null} deckVer={swap ? `swap${swap.n}` : ""} />;
}
