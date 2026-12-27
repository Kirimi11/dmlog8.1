# CLAUDE.md（dmlog8.1）

<!-- 毎回のセッションで丸ごと読まれる。いつも必要な決まりと地図だけ（目安 8KB）。くわしいメモは docs/features/、記録は PROGRESS.md と docs/deploy-history.md。 -->

## いちばん大事な決まり（本番）
- 【2026-12-19 のユーザー指示】ユーザーにしてもらう作業は限りなく0にする。Claude ができる方法があればそちらを選び、ユーザーの作業が要る案は、ほかに方法がないときだけ（そのときも手順を最小にし、理由を添える）。
- 【2026-12-20 のユーザー指示】「支払い以外の全ての権限を付与」「許可や確認は基本的に行わなくていいよう最善の判断を」。支払い以外は確認を取らずに進める。本番（main への push＝dmlog8-1 への公開）も、テスト・ビルド（対戦・CPU・効果の変更は回帰確認も）が通れば自分の判断で反映し、何を入れたかを報告する（手順は .claude/skills/dm-release）。PR は不要。
- それでも聞くのは：お金がかかる・利用者のデータが消える・ルールの解釈や方針が大きく分かれて dm-rules でも決まらないとき。
- main への push は、そのまま本番 dmlog8-1 への公開になる（Vercel の自動デプロイが動いている。設定は変えない）。手動の本番デプロイはしない。本番を壊さないことを優先し、変更前後の確認を丁寧に。
- 公開の前に試し対戦を流す：`node tools/cpumatch/run.mjs`（CPUどうし24試合・ブラウザなし・2〜3分。止まり・例外があれば NG と場面を出す。同じ試合は `--replay <id>` で何度でも再現）。くわしくは docs/features/cpumatch.md。
- 枝への push は公開されない設定（vercel.json の git.deploymentEnabled：main だけ true、「*」と「**」は false。「*」だけだと claude/〜 のような「/」を含む枝が止まらず、2026-12-24 に Vercel の1日の回数の上限を使い切った）。効いているかは、その commit の Vercel の状態（gh api repos/Kirimi11/dmlog8.1/commits/<sha>/statuses）で見る。
- ためてある作業は、何かを公開する時に一緒に出し、公開（main への push）の回数をなるべく減らす（2026-12-24 ユーザーの決まり）。
- 試しのデプロイは、Vercel の dmlog 系のうち dmlog8-1・dmlog6-0 以外（dmlog, dmlog2.0, dmlog3-0〜dmlog8-0, dmlog8-0-2hth, dmlog-links など）を自由に使ってよい。dmlog8-1（公開中）と dmlog6-0（ほかの人が見ている）には触れない。Vercel API（api.vercel.com）はこの環境から認証済みで使える。
- 自動モードの安全チェックで push などが止められたら、理由と必要な許可を短く伝えてユーザーに判断してもらう。

## 持ち主だけの機能
- 持ち主だけの画面（パスワードを変える・届いた報告など）は、パスワード機能を「全部」開いた端末だけに出す（2026-12-27 ユーザーの決まり。新しい機能を足すと、それも条件に入る）。機能は src/unlockList.js の一番下に足し、条件は画面 `ownerOn()`・サーバー `ownerOk()` を使う（くわしくは docs/features/app-data.md）。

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

## 【最優先】トークンを節約する決まり（質は落とさない。優先順位は 質 > トークン > 時間）
- 作業のしかたはこの節を最優先で守る。くわしくは docs/claude-code-guide.md（5章がエージェント向け）。
- 1つの依頼（不具合1件・機能1つ）＝1つの新しいセッション。区切りで PROGRESS.md の「引きつぎ」に3〜5行を書いて push。
- 巨大ファイル（SoloPlay.jsx 約1.8万行・BattleRecord.jsx 約1.4万行・effects.js・cards.jsx・docs/rules-notes.md）は丸ごと読まない。場所を決めてから Read の offset/limit で200〜400行ずつ。場所は `node tools/codemap.mjs <ファイル> <ことば>`、大きさは `--sizes`。
- 検索は Grep ツールか `rg`（.ignore でカードデータ・data/raw・古い記録を除いてある）。`grep -r` はリポジトリ全体に使わない（public/*.json は1行が数MBで、1回で1300万字返る）。
- public/*.json・data/raw は読まない（Read は設定で禁止）。カードは `node tools/card.mjs <カード名> [--fx] [--qa 5]`、名前の一部からは `--find`。
- 似た効果のカードを探す時は、文を読む前に、まず `node tools/find-card.mjs`（全カードを種類ごとに分けた表を引く。枚数と代表だけ出る。やり方はスキル card-find）。
- テストは `npm test`（全部 OK なら1行だけ。NG の本だけくわしく出る。全部の本を見るときは -v）。関係するものだけなら `node tools/run-tests.mjs mera handes2`。各テストを直接まとめて流さない（全出力は約20万字）。
- 長い出力は tail・head・grep で必要な所だけ。独立したコマンドは1回にまとめる。読んだファイル・分かった事実は読み直さない。
- 小さな確認は自分で、大量に読む調査は係に任せて結論だけ受け取る。サブエージェントは終わるたびに全部を読み直すので、並列は独立した作業だけ2〜3本まで。
- 確認の範囲は変更に関係するところに絞る（本番に反映する前の回帰確認は省かない）。
- 係に頼む時は「カード名・場面・起きたこと・正しい動き・関係しそうな関数名」を最初に渡す（調べ直しを減らす）。コード探しは dm-locator を優先。
- 毎回使うスクリプトは tools/ に保存して使い回す。関係ない作業を同じセッションで続けない。
- 大きな作業の途中で区切る時は、先に PROGRESS.md に状態を書いてから compact か新しいセッションへ（compact は早めに）。

### トークン節約の作業ルール（言われなくても常に守る）
- 並列の係は2〜3本まで。小さな回を何度も回さず、関係する型をまとめて1回で大きく直す。
- 進み具合（チェックリスト・報告）の更新は大きな区切りだけ。報告は短く。
- 変更ごとのテストは関係するものだけ。全テストと CPU 同士の対戦確認は、まとめて本番に反映する直前に1回だけ。
- カードの自動化の回ごとの確認：`node tools/auto-count.mjs`（未自動の数）・silent / rules-qa / oall / oall2 テスト・`npx eslint src/SoloPlay.jsx src/effects.js`（未定義の名前を早めに見つける）・`npx vite build`。
- 作業はブランチにためて、まとめて main へ（1日のデプロイ上限内に収める）。
- 作業の始めは docs/reports/done.md（終わった作業のまとめ）を読む。過去のログ・deploy-history・古いメモはそこで分からない時だけ開く。
- 作業が1つ終わるたびに done.md の一番上へ日付つきで1〜2行足す（何を・どこを・状態）。古い行は短くまとめ直す。
- 新しい依頼で進め方が変わる時は、まずこのルールと合っているか確かめ、合わなければ聞かずに直してから進める。

## 係と地図（必要なときだけ読む）
- 係（.claude/agents/ の10係）の使い分けと作業の流れ：docs/agents.md（作業を受けたら最初に読む）。
- 進捗・引きつぎ：PROGRESS.md。本番反映の記録：docs/deploy-history.md。全体の点検：docs/status/ の最新。
- 対戦エンジンの仕様書：docs/engine-spec/README.md（12か条。くわしい章への案内つき）。
- ルール・用語：docs/rules-notes.md（`grep -n "^## "` で見出し→該当の節だけ。索引は engine-spec/07）。総合ルールとの違い：docs/rules-diff.md。用語判定は src/cards.jsx の CARD_TERMS。
- 機能ごとのメモ：docs/features/（目次 README.md）。新しい仕組みはここに1〜3行で足す（CLAUDE.md には書かない）。
- そのほか：docs/claude-code-guide.md（使い方）、docs/deckmaker-notes.md・docs/duelhub-notes.md（他サイト）、docs/auto-cards-*.md（自動化したカード。必要なときだけ）。
- 主なファイル：盤面・対戦・CPUの操作 src/SoloPlay.jsx、効果文→手順 src/effects.js と src/fx/、記録・設定・書き出し src/BattleRecord.jsx、デッキ作成 src/cards.jsx、CPUの頭 src/cpu*.js。

## 環境
- 自動 compact は .claude/settings.json の autoCompactWindow（20万トークン）。前後で必要な状態は PROGRESS.md に。
- Vercel：mindjob → mindjob、dmlog8.1 → dmlog8-1（どちらも自動デプロイ。dmlog8-1 は main だけ公開）。
- 進捗の見せ方：①返信内の一覧 ②画面のタスクリスト ③PROGRESS.md（GitHub からスマホで見られる）。

# Compact instructions
compact するときは、次を必ず残す：今の依頼と完了条件、作業ブランチ名と最新コミット、直したファイルと関数名、まだ通っていないテスト、ユーザーに確認待ちのこと、本番反映の許可の有無。読んだファイルの中身やテストの全文は残さない。
- カードの読み方（effects.js の cleanText・parseFilter など）を変えたら、`node tools/parse-diff.mjs diff <前の保存>` で全カードの前後比較をして戻りがないか見る（作業の前に `save` しておく）。
