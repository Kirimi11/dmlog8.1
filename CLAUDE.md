# CLAUDE.md（dmlog8.1）

<!-- このファイルは毎回のセッションと、ほとんどのサブエージェントで最初に丸ごと読み込まれる。
     長いほど毎回のトークンが増えるので、ここには「いつも必要な決まり」と「地図」だけを書く。
     機能ごとの詳しいメモは docs/features/、反映の記録は docs/deploy-history.md と PROGRESS.md に書く。
     目安：200行・8KB 以内。2026-12-19 に 43KB から分けた（内容は消さずに移しただけ）。 -->

## いちばん大事な決まり（本番）
- 【2026-12-19 のユーザー指示】ユーザーにしてもらう作業は限りなく0にする。Claude ができる方法があればそちらを選び、ユーザーの作業が要る案は、ほかに方法がないときだけ（そのときも手順を最小にし、理由を添える）。
- 【2026-12-20 のユーザー指示】「支払い以外の全ての権限を付与」「許可や確認は基本的に行わなくていいよう最善の判断を」。支払い以外は確認を取らずに進める。本番（main への push＝dmlog8-1 への公開）も、テスト・ビルド（対戦・CPU・効果の変更は回帰確認も）が通れば自分の判断で反映し、何を入れたかを報告する（手順は .claude/skills/dm-release）。PR は不要。
- それでも聞くのは：お金がかかる・利用者のデータが消える・ルールの解釈や方針が大きく分かれて dm-rules でも決まらないとき。
- main への push は、そのまま本番 dmlog8-1 への公開になる（Vercel の自動デプロイが動いている。設定は変えない）。手動の本番デプロイはしない。本番を壊さないことを優先し、変更前後の確認を丁寧に。
- 試しのデプロイは、Vercel の dmlog 系のうち dmlog8-1・dmlog6-0 以外（dmlog, dmlog2.0, dmlog3-0〜dmlog8-0, dmlog8-0-2hth, dmlog-links など）を自由に使ってよい。dmlog8-1（公開中）と dmlog6-0（ほかの人が見ている）には触れない。Vercel API（api.vercel.com）はこの環境から認証済みで使える。
- 自動モードの安全チェックで push などが止められたら、理由と必要な許可を短く伝えてユーザーに判断してもらう。

## 対戦エンジンを触る前に（必読）
- **対戦・一人回し・CPU・効果の処理（src/SoloPlay.jsx・src/effects.js・src/fx・src/versus.js・src/cpu*.js）に触る前に、必ず docs/engine-spec/README.md を読む**。直したら `npm test`、読み取りを変えた時は `npm run parse:save`（変更前）／`npm run parse:diff`（変更後）。

## ユーザーへの伝え方
- 説明・報告・質問はすべて日本語。途中の一言・進捗の一覧・スクショの説明にも英語の文を1つもまぜない（何度も注意されている）。エラーや英語の資料は日本語に直して伝える（コマンド名・ファイル名はそのまま）。
- プログラミングはほぼ初心者。専門用語は避けるか一言で意味を添え、「何ができたか・どう使うか」を中心に。
- 主にスマホ（iPhone）で読む。結論だけ短く、短い行・箇条書き中心。横に長い表やコードブロックは避ける。長い説明は求められたときだけ。
- 見た目が変わる変更は、報告に毎回スクリーンショットをつける。
- 複数の依頼があるときは、依頼ごとにタスクリスト（TaskCreate / TaskUpdate）に登録し、返信のたびに「[完了/進行中/未着手] 依頼名 — 進捗% / 残り約○分」と全体の% と残り時間を示す。見込みが大きく変わったら理由を一言。

## 進め方
- 迷ったら自分で最善を選んで進め、選んだ理由を報告に一言書く（2026-12-20）。ルールの解釈が分かれるときは dm-rules で根拠を探し、それでも決まらないときだけ選択肢つきで質問する。ユーザーにしか用意できないもの（APIキーなど）は最初にまとめて聞く。
- 作業中に見つけた「まだ直していないこと」は、報告だけで終わらせず続けて直す（2026-12-18 の指示）。
- ユーザーから「今後は〜して」という継続的なルールを受けたら、kirimi11/mindjob と kirimi11/dmlog8.1 の両方の CLAUDE.md（設定なら .claude/settings.json）に追記して push する。
- mogulog は細かい判断をすべて Claude が行い、コード変更も確認なしで main まで push してよい（2026-12-19。詳しくは kirimi11/mogulog の CLAUDE.md）。
- mindjob（あたまの整理帳）は本人だけが使う個人用アプリで、開発スピード優先。

## トークンを節約する決まり（質は落とさない。優先順位は 質 > トークン > 時間）
- 1つの依頼（不具合1件・機能1つ）ごとに新しいセッションで始めるのが基本。同じセッションで続けるほど、毎回の返事で過去のやりとり全部を読み直す。区切りでは PROGRESS.md の「引きつぎ」に次の人が読む3〜5行を書き、push する。
- 巨大ファイルは丸ごと読まない（SoloPlay.jsx 約1.8万行、BattleRecord.jsx 約1.3万行、effects.js、cards.jsx、docs/rules-notes.md は全部で数十万トークン）。先に場所を決めて、Read の offset/limit で 200〜400 行ずつ読む。
  - 場所を探す：`node tools/codemap.mjs src/SoloPlay.jsx <ことば>`（定義と行番号）、`grep -n`。
  - ファイルの大きさ：`node tools/codemap.mjs --sizes`。
- public/*.json・data/raw は読まない・grep しない（1行が数MB。Read は設定で禁止している）。カードは `node tools/card.mjs <カード名> [--fx] [--qa 5]`（効果文・アプリの読み取り・公式Q&A）、名前の一部からは `--find`。
- テストは `npm test`（= `node tools/run-tests.mjs`。1本1行で結果を出し、NG の行だけくわしく出す。テストの全出力は約20万字あるので、各テストを直接まとめて流さない）。関係するテストだけなら `node tools/run-tests.mjs mera handes2`。
- 長いログや出力は tail・head・grep で必要な所だけ。独立したコマンドは1回にまとめる。一度読んだファイルや分かっている事実は読み直さない。
- 調べ物の分担：grep や1〜2ファイルで済む小さな確認は自分で。大量のファイル・ページを読む調査は係に任せ、結論だけ受け取る（下の「係」）。
- バックグラウンドのサブエージェントは、終わるたびにメインのセッションが起こされて全部を読み直す。並列は本当に独立した作業だけ、2〜3本まで。
- 確認の範囲は変更に関係するところに絞る（ただし本番に反映する前の回帰確認は省かない）。

## 係（サブエージェント・.claude/agents/）
- 係は役割を固定している。何をどの係に渡すか・作業の流れは docs/agents.md（作業を受けたら最初に読む）。
- 確かめる係：dm-rules（正しい動きと根拠）・dm-locator（場所）・dm-tester（テスト）・dm-reviewer（変更の確認）
- 実装係（担当のファイルしか書きかえられない）：dm-parser（効果文の読み取り）・dm-engine（実行・順番・置換・対戦の通信）・dm-cpu（CPU）・dm-ui（画面と記録）・dm-carddata（カードデータの取り込み）
- 文書の係：dm-docs（仕様書・メモ・CLAUDE.md を今のコードに合わせて短く保つ）

## 地図（必要なときだけ読む）
- 進捗・引きつぎ：PROGRESS.md（新しいセッションはまずここの「引きつぎ」）。本番反映の記録：docs/deploy-history.md。全体の点検（ブランチ・テスト・ムダ）：docs/status/ の最新の日付。
- デュエマのルール・用語（ハンデス・cip・pig など）：docs/rules-notes.md（約12万字・担当ごとの記録。`grep -n "^## " docs/rules-notes.md` で見出しを出し、該当の節だけ読む）。総合ルールとアプリの違い：docs/rules-diff.md。用語判定は src/cards.jsx の CARD_TERMS。
- 機能ごとのメモ：docs/features/（目次は docs/features/README.md。CPU対戦の土台・CPUの質問とチャット・お手本・盤面・データ）。
- 他サイトの調査：docs/deckmaker-notes.md（DECK MAKER）、docs/duelhub-notes.md（DUEL HUB の一人回し）。
- 自動化したカードの一覧：docs/auto-cards-*.md（必要なときだけ grep）。
- Claude Code の使い方（トークン節約・エージェント）：docs/claude-code-guide.md。
- 対戦エンジンの仕様書：docs/engine-spec/README.md（短い必読ページ・12か条。くわしい章：構造・公式ルールの番号つきの根拠 02-rules-model.md・実装の約束・過去の不具合・未解決・テストケース）。効果の読み取りを変えたら `npm run parse:save`（変更前）→ `npm run parse:diff`（変更後）で全カードの差分を確かめる。
- 主なファイル：一人回し・対戦・CPUの操作は src/SoloPlay.jsx、効果文を手順にするのは src/effects.js と src/fx/、記録・設定・書き出しは src/BattleRecord.jsx、デッキ作成は src/cards.jsx、CPUの頭は src/cpu*.js。
- 新しい仕組みを足したら、該当する docs/features/*.md に1〜3行で追記する（CLAUDE.md には書かない）。

## 環境
- 自動 compact は .claude/settings.json の autoCompactWindow（20万トークン）で早めに行う。compact の前後で必要な状態は PROGRESS.md に残す。
- Vercel との対応：リポジトリ mindjob → プロジェクト mindjob（自動デプロイ有効）、dmlog8.1 → dmlog8-1（自動デプロイ有効・main への push で公開）。
- 進捗の見せ方：①返信内の一覧 ②画面のタスクリスト ③PROGRESS.md（GitHub からスマホで見られる）。

# Compact instructions
compact するときは、次を必ず残す：今の依頼と完了条件、作業ブランチ名と最新コミット、直したファイルと関数名、まだ通っていないテスト、ユーザーに確認待ちのこと、本番反映の許可の有無。読んだファイルの中身やテストの全文は残さない。
