// 試し対戦（tools/cpumatch）：1人分の画面に入れるプログラムの入口。CPU対戦と同じ CpuHost をそのまま動かす
import React from "react";
import { createRoot } from "react-dom/client";
import CpuHost from "../../src/CpuHost.jsx";
import { learnGuide } from "../../src/cpuGuide.js";
import { loadCards, loadCardText } from "../../src/cards.jsx";
window.__cmStart = async (job, decks) => {
  await loadCards();
  await loadCardText().catch(() => {});
  // 本番の CPU どうしの対戦（src/build/buildReal.js の realGame）と同じく、動画のまとめに合うデッキは回し方を入れる
  for (const d of decks || []) await learnGuide(d, { builtinOnly: true }).catch(() => {});
  localStorage.setItem("dmlog_cpu_job", JSON.stringify(job));
  const el = document.createElement("div");
  el.id = "root";
  document.body.appendChild(el);
  createRoot(el).render(<CpuHost />);
};
