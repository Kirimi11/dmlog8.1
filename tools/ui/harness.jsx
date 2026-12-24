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
