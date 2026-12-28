// 画面なしの対戦（src/headless）：1人分の部品の入口。1人分ごとに別々に読み込む（window などは読む前に決めておく）
export { default as CpuHost } from "../CpuHost.jsx";
export { resetLook } from "../cpuLookBg.js";
export { learnGuide } from "../cpuGuide.js";
export { loadCards, loadCardText, findCard, cardsNow } from "../cards.jsx";
export { createRoot, createElement, setEnv, reset, stats } from "react";
