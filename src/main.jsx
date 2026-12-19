import React from "react";
import ReactDOM from "react-dom/client";
import BattleRecord from "./BattleRecord.jsx";
import { loadCards, loadCardText } from "./cards.jsx";
import { cloudEnabled } from "./cloud/config.js";

// カードデータは、最初の画面を出したあと手が空いたときに読み始める（スマホの起動を軽くするため。先に必要な画面は useCards が自分で読む）。
// 効果文（cards-text.json・大きい）は、デッキの画面を開いたとき（cards.jsx の DeckBuilder）か、カードの詳細・検索を開いたときに読む
// CPUの画面（?cpu=1）は前と同じく、すぐにカードデータと効果文を読む（CPUの動きに使うため）
{
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
  if (new URLSearchParams(location.search).has("cpu"))
    loadCards()
      .then(() => idle(() => loadCardText().catch(() => {})))
      .catch(() => {});
  else idle(() => loadCards().catch(() => {}), { timeout: 2000 });
}

// CPU対戦（実験）：?cpu=1 で開いたときは、CPUの画面だけを出す
const CpuHost = React.lazy(() => import("./CpuHost.jsx"));
const isCpu = new URLSearchParams(location.search).has("cpu");
// クラウド保存（Googleログイン）：Firebase の設定（VITE_FIREBASE_*）がある時だけ、ログインしてから使う。ない時は今までどおり
const CloudGate = cloudEnabled && !isCpu ? React.lazy(() => import("./cloud/CloudGate.jsx")) : null;
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {isCpu ? (
      <React.Suspense fallback={null}>
        <CpuHost />
      </React.Suspense>
    ) : CloudGate ? (
      <React.Suspense fallback={null}>
        <CloudGate>{(epoch) => <BattleRecord key={epoch} />}</CloudGate>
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
