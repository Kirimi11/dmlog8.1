---
paths:
  - "src/cpu*.js"
  - "src/Cpu*.jsx"
  - "tools/cpu*-test.mjs"
---
# CPU まわりを触るとき
- 決まりと関数の関係は docs/features/cpu-core.md（土台）・cpu-chat.md（質問・チャット・指示）・cpu-teach.md（お手本・コンボ・考え方・メタ）。触る機能のものだけ読む。
- CPU のテストは `node tools/run-tests.mjs cpu`。
- localStorage の保存キーを足したら、書き出しに入れるか（BattleRecord.jsx の LOCAL_EXTRA_KEYS）と、読み込みのまとめ方（src/importMerge.js）を決める。
