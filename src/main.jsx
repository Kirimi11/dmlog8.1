import React from "react";
import ReactDOM from "react-dom/client";
import BattleRecord from "./BattleRecord.jsx";
import { loadCards, loadCardText } from "./cards.jsx";
import SyncGate from "./cloud/SyncGate.jsx";
import ReportHost from "./report/ReportHost.jsx";
import { watchErrors } from "./report/source.js";

watchErrors(); // 不具合の報告に付ける、最近のエラーの記録（送るまで端末の中だけ）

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

// 担当 imgfast：カード画像を端末に保存する仕組み（public/sw.js）。画像のほかの通信には手を出さない
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));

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
      // 引き継ぎコードのクラウド保存（サーバーが使えない時は今までどおり端末だけ）
      <ReportHost>
        <SyncGate>{(epoch) => <BattleRecord key={epoch} />}</SyncGate>
      </ReportHost>
    )}
  </React.StrictMode>
);
// 読み直しの印（古い分割ファイルの読み込みに失敗したとき用）は、しばらく動いたら消す
setTimeout(() => {
  try {
    sessionStorage.removeItem("dmlog_chunk_reload");
  } catch (e) {}
}, 10000);
