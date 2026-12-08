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

// CPU対戦（実験）：?cpu=1 で開いたときは、CPUの画面だけを出す
const CpuHost = React.lazy(() => import("./CpuHost.jsx"));
const isCpu = new URLSearchParams(location.search).has("cpu");
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {isCpu ? (
      <React.Suspense fallback={null}>
        <CpuHost />
      </React.Suspense>
    ) : (
      <BattleRecord />
    )}
  </React.StrictMode>
);
// 読み直しの印（古い分割ファイルの読み込みに失敗したとき用）は、しばらく動いたら消す
setTimeout(() => {
  try {
    sessionStorage.removeItem("dmlog_chunk_reload");
  } catch (e) {}
}, 10000);
