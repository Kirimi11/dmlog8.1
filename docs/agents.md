# DmLog の係（エージェント）と使い分け

作業はメインのセッション（取りまとめ役）が受け、下の係に1件ずつ渡す。係の定義は .claude/agents/。
実装係は担当のファイルしか書きかえられない（tools/agent-guard.mjs が止める）。どの係も CLAUDE.md を読まずに始まるので、頼むときは「カード名・場面（一人回し/対戦/CPU）・起きたこと・正しい動き・関係しそうな関数名」を最初に書く。

## 係の一覧
- dm-locator（Sonnet・読むだけ）：コードの場所を行番号つきで探す
- dm-rules（Opus・読むだけ）：正しい動きをルール番号・Q&A番号つきで決める
- dm-parser（Opus・実装）：効果文 → 手順の読み取り（effects.js・src/fx）
- dm-engine（Opus・実装）：手順の実行・待機・順番・置換・対戦の通信（SoloPlay.jsx・strigOrder.js・versus.js）
- dm-cpu（Opus・実装）：CPU の判断・質問・お手本・cpuTick（src/cpu*・Cpu*.jsx）
- dm-ui（Opus・実装）：記録・設定・書き出し/読み込み・デッキ作成・分析の画面、盤面の見た目
- dm-carddata（Opus・実装）：カードデータ・Tierリストの取り込みと毎日の自動更新（tools/carddata・tierlists・workflows）
- dm-tester（Sonnet）：テスト・ビルド・parse:diff を動かし、失敗だけ報告
- dm-reviewer（Opus・読むだけ）：変更をルール・処理の順番・5つの経路の観点で確かめる
- dm-docs（Sonnet・文書だけ）：仕様書・メモ・CLAUDE.md・.claude をコードに合わせて短く保つ

## 何をどの係に
- 効果が手で処理になる・読みちがい・新しいカードを自動に → dm-parser
- 処理の順番・置換・S・トリガー・対戦だけ止まる/ずれる → dm-engine
- CPU が止まる・選び方がおかしい・CPU に〜させたい → dm-cpu
- 記録・デッキ作成・書き出し・見た目 → dm-ui
- カードが入らない・カード情報がまちがい・自動更新の失敗 → dm-carddata
- 1〜2か所の小さな直しで、ルールの確認もいらないもの → 取りまとめ役が自分で（係を呼ぶほうが高い）

## 作業の流れ（不具合1件・機能1つ）
1. 確かめる：ルールが関わるなら dm-rules。場所が分からなければ dm-locator（2つは並べて動かしてよい）。
2. 実装：担当の実装係に、dm-rules の結論をそのまま渡す。複数の分野にまたがるときは順番に（例：dm-parser → dm-engine → dm-cpu）。同じファイルを触る係は並べて動かさない。dm-parser は同時に1本だけ（parse:save の保存先が1つのため）。
3. 確かめる：dm-tester（全テスト・ビルド）。効果・対戦・CPU の変更は dm-reviewer も。直す点が出たら同じ実装係に戻す。
4. 記録：1〜3行の記録は実装係が自分で書く。仕様書の大きな直し・ずれの点検・引きつぎは dm-docs。
5. 反映：テストとビルドが通れば、取りまとめ役が .claude/skills/dm-release の手順で main に入れて報告する（2026-12-20 のユーザーの指示で確認不要）。

## 決まり
- 並列は本当に独立した作業だけ、2〜3本まで（終わるたびに取りまとめ役が全部を読み直すため）。
- 係の報告に「担当外で直したいこと」があれば、その担当の係に回す。「確認したいこと」は dm-rules で決め、それでも決まらないときだけユーザーに聞く。
- 係を足す・変えるときは、この表と .claude/agents/ と tools/agent-guard-test.mjs をいっしょに直す。
