# PROGRESS

最終更新: 2026-12-20

## 引きつぎ（新しいセッションは最初にここを読む。終わるときに書きかえる）
- 2026-12-21: efb0f89 を dmlog8-1 に反映： CPU に TopTier（競技勢の YouTube）の基礎動画8本から学んだ考え方を4つ（先ドロー・テンポ・ターンを渡すと負けるなら攻める・後攻で自分のシールドを減らすカードを出さない）。PRINC に入れたので「考え方」の画面で強さを直せる。CPUどうし8000戦×2組で入れない時と同じ勝率（弱くならない）。テスト76本中75本OK（cobuild の2行NGは反映前から）・ビルド（esbuild で全体を束ねる確認）OK。ブラウザでの回帰は未確認（この環境に playwright がない）。 デッキ解説11本の回し方も反映（cpuGuide の builtinGuide）。次：TopTier の残りの動画（約255本）。読み方は docs/features/cpu-toptier.md。
- 2026-12-21 iPhone の確認（担当 iphone）：ブランチ claude/iphone-check に見た目の直し6件（説明は docs/features/app-data.md の末尾）。テスト 77本中76本OK（cobuild の2行NGは前から）。ユーザーの「本番に入れる」で main に入れた。ビルドはこの環境で未確認（node_modules なし・構文は tsc で確認）で、Vercel の結果で確かめる。
- 2026-12-21 予測の作り直し（ブランチ claude/predict-rebuild・本番は未反映・ユーザーの返事待ち）：src/predict.js・docs/features/predict.md。精度は `node tools/predict-backtest.mjs <書き出しJSON> [--tune]`。CPU対戦での相性の測定はブラウザがないこの環境では未実施（端末のボタンで測る）。
<!-- 3〜5行で：いまの作業ブランチと最新コミット／本番に未反映のもの／ユーザーの返事待ちのこと／次にやること。本番に入れたものの説明は docs/features と docs/deploy-history.md に書き、ここには残さない -->
- 2026-12-21 朝 記録画面の使いやすさ7件（大会中モード・試合数・先後別・棒グラフ・保存表示・＋ボタン・先読みやめ）を main に。説明は docs/features/app-data.md の末尾。cobuild-test の2行NGは main の時点から（このブランチの変更ではない）。
- main＝本番 dmlog8-1（最新 2026-12-20）。12-20 夕方にトークン節約の2回目（.ignore・CLAUDE.md 8.4KB・テストの出力1行。数字は status の7）。全体の点検と残りの片づけは docs/status/2026-12-20.md。過去の引きつぎは docs/progress/history-2026-12.md。
- 作業中のブランチ：claude/cpu-ai-stronger（CPUの先読み・未反映）。全カード自動化は docs/auto-cards-2026-12-19-all.md（未自動 2009枚・自動 83.9%）。
- 2026-12-20 解放の二段階化（パスワード＋LINEのコード）を main に入れた。残り：dmlog8-1 の Vercel に環境変数（docs/features/app-data.md のロックの節）を入れる。入れるまでは前の判定のまま。
- 未確認：engine-spec の2つの直し（無コスト召喚の「召喚によって出た時」・S・トリガーの呪文の数え方）のブラウザでの対戦確認はまだ。
- 2026-12-20 CPUと構築する（試作）を main に：src/build/・docs/features/cobuild.md。次は試合を本物の盤面に近づける・アドバンスの環境データ・新案の探索を広げる。
- 2026-12-20 夜 動いていないカードの点検（担当 silent）：`node tools/silent-check.mjs`（--deck/--cpu で利用者のカード、--all で全カード）が「だまって無視」と「制限の一覧に出るが止めていない」を数える。直した型は docs/auto-cards-2026-12-19-all.md の「silent」。未確認：CPUどうしの自動対戦（この環境ではブラウザが localhost を開けなかった）。
- 2026-12-20 夜 CPUのAI第2弾を main に（担当 cpurl）：勝率 67.5%→70.1%（同じ配り6000戦）。狙い・計画（src/cpuAim.js）、構築意図を出発点に、カード名のない教え（cpuPolicy の attr・tgt、cpuTeachAi.js）、判断の記録 dmlog_cpu_think（あとで作るCPUとの相談で読む）。次はCPUとの相談機能。
- 2026-12-21 CPUの手読みを main に（ユーザー「本番に入れる」）。説明は docs/features/cpu-core.md の末尾。練習の対戦では差なし（1200戦 65.7%→65.4%・誤差内）。人相手での効き目とブラウザでの対戦確認は未確認。
- 返事待ち：ヴォルテックスのドロー・蘇生が再発したら、ログ画面のスクショかデッキの中身をもらう。

## 目的
- どのセッションでも共通の作業ルール・設定・経緯が共有されるようにする
- コンテキスト容量が大きくなっても作業を継続できるようにする

## 容量が大きくなったときの継続手順（2026-12-19 に見直し）
1. 基本は「1つの依頼 = 1つのセッション」。終わったら下の「引きつぎ」を書いて push し、次の依頼は新しいセッションで始める。
2. 自動 compact は .claude/settings.json の autoCompactWindow（20万トークン）で早めに起きる。compact で残すものは CLAUDE.md の「Compact instructions」。
3. 新しいセッションは「PROGRESS.md の引きつぎを読んで続きをやって」で再開できる。
4. 大量探索はサブエージェント（dm-locator など）に任せ、巨大ファイルは tools/codemap.mjs で場所を決めて必要範囲だけ読む。
5. 「prompt too long」で止まったら新しいセッション＋この引きつぎで再開する。

## 過去の記録
- 2026-12-04〜12-19 の作業の記録は docs/progress/history-2026-12.md に移した（2026-12-20）。
- 2026-12-20: CPUのAIの強化を main に（先読み：マナ・使うカード・攻撃の候補ごとに簡単な対戦を最後まで試しに打って選ぶ〔Web Worker・1判断0.1〜0.2秒〕／サンプルリストのデッキの回し方を解説記事の要約から1回だけ学ぶ〔Gemini の Google 検索〕／保存したループの部品をそろえ、相手にだけ効くループは回数を決めて宣言）。ふつうのCPU相手の勝率 54.7%→67.5%（同じ配り6000戦）。テスト71本・ビルドOK・CPUどうしの自動対戦10試合（利用者のデッキ）で止まり・エラーなし。
