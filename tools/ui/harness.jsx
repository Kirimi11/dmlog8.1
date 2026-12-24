import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import SoloPlay from "../../src/SoloPlay.jsx";
export async function run({ rows, log, boot = null }) { // boot：報告の盤面から始める（tools/report-replay.mjs）
  const el = document.createElement("div");
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => { root.render(<SoloPlay rows={rows} onZoom={() => {}} deckName="t" boot={boot} />); });
  return { root, el };
}
export { act };
// 担当 tsweep（12-24）：同じ画面に2つ並べて、端末の中だけの部屋（cpu:〜）で対戦させる（相手のいるきっかけの点検）
export async function run2({ rowsA, rowsB, pass }) {
  const out = [];
  for (const [nm, rows] of [["A", rowsA], ["B", rowsB]]) { if (window.__vsLog) window.__vsLog("m" + nm);
    localStorage.setItem("dmlog_vs_pid", "pid" + nm);
    const el = document.createElement("div");
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () => { root.render(<SoloPlay rows={rows} onZoom={() => {}} deckName={nm} vsAuto={pass} />); });
    await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
    out.push({ root, el });
  }
  return out;
}
