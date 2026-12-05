import React from "react";
import ReactDOM from "react-dom/client";
import BattleRecord from "./BattleRecord.jsx";
import { loadCards, loadCardText } from "./cards.jsx";

// カードデータは起動してすぐ読み始め、効果文は手が空いたときに先読みする（一人回しや詳細表示がすぐ開くように）
loadCards()
  .then(() => {
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
    idle(() => loadCardText().catch(() => {}));
  })
  .catch(() => {});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BattleRecord />
  </React.StrictMode>
);
