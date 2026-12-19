---
paths:
  - "src/SoloPlay.jsx"
---
# src/SoloPlay.jsx を触るとき
- 約1.8万行・約40万トークンあるので丸ごと読めない。`node tools/codemap.mjs src/SoloPlay.jsx <ことば>` か `grep -n` で場所を決め、付近だけ読む。
- 1つの処理が一人回し・2人対戦（相手の画面への送り）・CPU（cpuTick / cpuCtx）・相手のターンで通る。直したら、ほかの場面でも同じ関数を通るか grep で確かめる。
- 機能ごとの決まりは docs/features/play.md（盤面・効果処理）と cpu-*.md（CPU）。
