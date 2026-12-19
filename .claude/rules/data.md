---
paths:
  - "src/BattleRecord.jsx"
  - "src/importMerge.js"
---
# 記録・書き出し・読み込みを触るとき
- BattleRecord.jsx は約1.3万行。`node tools/codemap.mjs src/BattleRecord.jsx <ことば>` で場所を決めて付近だけ読む。
- 書き出し・読み込みの決まりは docs/features/app-data.md。保存キーを足したら LOCAL_EXTRA_KEYS に入れるかを決め、`node tools/run-tests.mjs import-merge` を通す。
- 利用者のデータが消える変更（キー名の変更・形式の変更）は、読み込み側で古い形も読めるようにしてから。
