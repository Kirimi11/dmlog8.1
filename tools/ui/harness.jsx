import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import SoloPlay from "../../src/SoloPlay.jsx";
export async function run({ rows, log }) {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => { root.render(<SoloPlay rows={rows} onZoom={() => {}} deckName="t" />); });
  return { root, el };
}
export { act };
