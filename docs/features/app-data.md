# データの書き出し・読み込み、デッキ機能のロック、デッキ作成画面、スクショからデッキ

<!-- もとは CLAUDE.md の「DmLog メモ」。2026-12-19 に分けた。新しい仕組みを足したら、ここに1項目（1〜3行）で追記する。 -->
関係するファイル：src/BattleRecord.jsx・src/importMerge.js・src/cards.jsx（DeckEditorScreen）・src/deckrules.js・src/scan.jsx・src/cardscan.js・api/scan.js・src/gemini.js。

- データの書き出し・読み込み（BattleRecord.jsx）：CPUの記録・CPU用デッキ・CPUの質問・一人回しの設定・合言葉・よく使う順・絵柄（LOCAL_EXTRA_KEYS）と入力履歴（carriedSuggestions）も入れる。
  読み込みはファイルを選んだら「いまのデータにまとめる（どちらも残す）」か「ファイルの内容で置きかえる」を選ぶ（まとめ方は src/importMerge.js の mergeBoardData：同じ id・同じ中身は1つ。
  CPUの記録は mergeCpuAll でプレーの数を足し、uid と mrg で同じ分を二重に足さない。LOCAL_EXTRA_KEYS のほかのデータは mergeLocalExtra：試合のまとめ・デッキの理解・考え方の直し〔at の新しいほう〕・チャット〔時間の順〕・よく使う順〔多いほう〕・絵柄・合言葉は両方、設定はこの端末のまま。
  テストは node tools/import-merge-test.mjs）。入れないもの（対戦の再開 dmlog_vs_resume・端末の見分け dmlog_vs_pid・いまの対戦の dmlog_cpu_plan/cand/job/demo・APIキー・プレイマットの画像など）は入れない（一時的・端末ごと・秘密・大きい画像）。
  保存のキーを足したら LOCAL_EXTRA_KEYS に入れるか決めること。
- デッキ機能・実験機能のロック（2026-12-20〜）：設定の「デッキ機能」「実験機能」でパスワードを入れると、持ち主の LINE に6桁のコード（5分・使い捨て）が届き、それを入れると開く。
  判定はサーバー（api/unlock.js）、端末には署名つきの券（localStorage dmlog_unlock_deck / dmlog_unlock_lab）を置き、起動時に checkUnlocks()（src/cpuLock.js）で確かめる。
  券のない端末は、端末の記録（dmlog_deck_on・dmlog_lab）を書きかえても閉じる。デッキの入ったデータを読み込んでも開かない（書き出しにも入れない）。
  実験機能を開いた端末はデッキ機能も開く。一度開いたら閉じられない（閉じるボタン・#lab-off はなし）。開いたあとは設定の「デッキ機能」「実験機能」の項目ごと出さない。
  設定の「実験機能」の行はデッキ機能を開いた後だけ、下の「サイコロ」タブは実験機能を開いた端末だけ（BattleRecord.jsx の labOk）。
  - パスワードの機能を増やす時（2026-12-24 ユーザーの決まり）：src/unlockList.js の一番下に1行足す（derived: true）。持ち主だけの画面（届いた報告・パスワードを変える）は、一覧の機能を全部開いた端末だけに出る（2026-12-27〜。画面 `ownerOn()`・サーバー `ownerOk(tokens)` が全部の券を確かめる。実験機能の券はデッキ機能を兼ねる）。足すとパスワードが持ち主に1回届き、設定に開く欄が出て、「パスワードを変える」にも入る。持ち主の条件に機能の名前を直に書かない。テスト owner-latest。
  - 自分で決めるパスワード（2026-12-24〜。CPUと構築する・自己対戦で鍛えるCPU だけ）：設定の「パスワードを変える」（src/PassChange.jsx。持ち主の端末だけ）→ api/unlock.js の passstart / passset（前のパスワードは聞かず、6桁のコード1通で1つか2つを変える）。置き場の `dmun:pass:機能` に scrypt のハッシュだけを置く。決めたあとは自動のパスワード（derivePass）は通らない。忘れた時も、開いている持ち主の端末から決め直せる。テスト passchange。
  - コードの送り先（2026-12-24〜）：環境変数 DISCORD_CODE_WEBHOOK_URL、なければ DISCORD_WEBHOOK_URL の Discord、どちらもない・送れない時は LINE（api/_notify.js。テスト notify）。LINE の環境変数は消さない（予備・UNLOCK_SECRET がない時は券の鍵にも使う）。
  - Vercel の環境変数：LINE_NOTIFY_URL・LINE_NOTIFY_SECRET（DayLog の /api/notify に送ってもらう。
    LINE の鍵は DayLog だけが持つ。2026-12-20〜これを使用）または LINE_CHANNEL_ACCESS_TOKEN・LINE_USER_ID（直接）、UNLOCK_DECK_HASH・UNLOCK_LAB_HASH（2026-12-20〜は前のパスワードの確かめ用。今のパスワードは鍵から作る：docs/features/cobuild.md の「パスワード」。値は `printf "dmlog-deck:パスワードの大文字" | sha256sum`。
    lab は dmlog-lab:）、UNLOCK_SECRET（長いランダムな文字。変えると全端末が閉じる）、KV_REST_API_URL・KV_REST_API_TOKEN（対戦と共用）。
    UNLOCK_SECRET 以外のどれかが欠けると、両方とも前の端末だけの判定のまま。回数制限：同じ接続元から15分に10回、LINE への送信は1時間に6回、1つのコードは5回まで。
    テストは tools/unlock-test.mjs。
- デッキ作成画面（cards.jsx の DeckEditorScreen）：「並べ替え」ボタンで各カードに↑↓（同じゾーンの中で1つずつ。
  moveInOrder）を出し、動かすと並べる順が「自分で並べた順」（DECK_SORTS の mine）になる。並びはデッキの order（カード名の配列。
  cleanOrder で整理）に保存し、デッキ一覧から開く・コピー・対戦記録用の修正・CPUのデッキの「中を見る・編集」（dmlog_cpu_deck にも order）でも引きつぐ。
  書き出しの「まとめる」では新しく保存したほうの並びが残る（import-merge-test）。並べ替え中は「×枚数でまとめる」表示で↑↓は36px。
  デッキのカードは上・右フリックで1枚増やす、下・左フリックで1枚減らす（横は速くはっきり横のときだけ）。カード検索の並べ替えは、何も入れていなくても「一致度順」以外を選べばすべてのカードをその順に出す（deckrules.js の searchMode。
  前は候補のままで効かなかった）。テストは tools/deckorder-test.mjs。
- スクショ・写真からデッキを作る（src/scan.jsx）：まず端末の中で絵柄照合（cardscan.js・cards-hash.json）し、自動ではサーバーの api/scan.js だけを試す（Gemini は遅いので、自動では使わない。
  「AIで読む」ボタンを押したときだけ。runAI の manual）。ボタンのときのAIは端末の Gemini キー（src/gemini.js の readGeminiKey・callGemini。
  使用率OCRと共通・無料枠の回数も共通）→ なければサーバーの api/scan.js（Anthropic。使えるときだけ）の順。
  キーなし・無料枠切れ（429・回数の目安に達した）・通信エラーは絵柄照合の結果のまま理由を出し（FALLBACK）、「Gemini APIキーを登録する」は dmlog-open-gemini-key で設定のキー欄を開く。
  テストは scratchpad の Playwright（Gemini をモック）。
- 今週の Tier1〜2 のサンプル（デッキ機能を開いた端末ぜんぶ＝12-25〜。Gemini で回し方を学ぶ・改善の提案・図鑑へ入れるのは実験機能の端末だけ。src/tierSamples.js）：田園補完計画の週間使用率のグラフ（火曜か水曜の 19:41 に枝 meta-data へ）に合わせて、数字が枝に送られるとすぐ（その枝の on-graph.yml が動かす。控えの予定は火・水 20:47）GitHub Actions（.github/workflows/update-tierlists.yml。いつ動くかは update.py の decide()。新しい週のグラフがなければ何もしない・木・金 20:47 はグラフがなくても取り込む控え）が tools/tierlists/update.py で DUEL HUB の「CS 結果」（オリジナル・直近2週の入賞率。
  Tier1＝10%以上・Tier2＝4%以上・入賞3件以上）から各タイプの主流の形の40枚のリストを、グラフと同じ週（statsWeek・月〜日）の大会から取り（少なければ前の週も）、カード名を cards.json の名前にそろえて public/tier-lists.json に書く（週も中身も同じなら書きかえない）。
  アプリは起動時に週が新しければ localStorage dmlog_tier_samples に取り込み（同じタイプは id tier_<key> のまま置きかえ・外れたタイプは消す。
  自分のデッキ deck_lists は変えない。書き出しには入れない＝取り直せる）、「今週のTier1〜2のサンプルを○件取り込みました」。
  デッキ作成の一覧の下に「サンプル」のまとまり（TierSampleSection。「今すぐ取り込み直す」）、直すときは「自分のデッキとして保存」でコピー（sampleToDeck）。
  一人回し・対戦・CPU対戦のデッキ選び（DeckBuilder の allLists・SoloPlay の cpuSel）とCPUのデッキタイプの読み（cpu.js の knownDecks）にも入る。
  テストは node tools/tierlists-test.mjs。超次元・超GRゾーン：DUEL HUB のデッキの形には zone（main / gr / hyperspatial）があり、入っていれば update.py が数える（アプリはカードの種類からゾーンを決める）。
  ただし CS 結果のリストは X の画像を読んだもので、DUEL HUB 自身が「超次元・超GR ゾーンは読んでいません」としているため、2026-12-20 の時点ではどのリストもメイン40枚だけ（超次元・GR・特殊カード〔specialCardId〕は入っていない）。
  使うデッキは「自分のデッキとして保存」して足す。
- 引き継ぎコードのクラウド保存（ログインなし。src/cloud/・api/sync.js）：はじめて開いた時に16文字のコード（80ビット。
  syncCore.js の makeCode）を自動で作り（localStorage dmlog_sync_code）、データをサーバーにも置く。
  置き場は対戦の部屋と同じ Upstash Redis（KV_REST_API_*）。コードは送らず SHA-256 の id を送り、サーバーはさらに SHA-256 した名前で置く。
  キーごとに置き（範囲は書き出しと同じ：isSyncedKey。EXTRA_KEYS は LOCAL_EXTRA_KEYS と同じ＝テストで確かめる）、30万字をこえる値は分けて送る。
  送る時は「クラウドが前にそろえた値（dmlog_sync_base:id）のままなら書く」、ちがえば 409 → まとめて送り直す（decide・mergeValue。
  書き出しの「まとめる」と同じ決まり）。送るのは変わってから15秒〜2分に1回まで＋画面を閉じる・裏に回す時、ほかの端末の変更は開いた時・もどった時・3分ごと（無料枠の回数を使いすぎないため）。
  設定の「データの引き継ぎ」（SyncSection.jsx）：コードのコピー・別の端末のコードを入れる（その端末のデータとまとめ、以後そのコード）・作り直す・保存の状態。
  画面に出ているデータが古くなったら上に「画面に反映」（さわる前ならすぐ作り直す。SyncGate.jsx）。サーバーが使えない時（KV なし・手元の開発）は欄も出さず今までどおり。
  テストは tools/cloud-sync-test.mjs・tools/sync-api-test.mjs、つないだ動きは scratchpad の Playwright（メモリの置き場のテスト用サーバーと、試し用 dmlog8-0 の本物の置き場。
  テストで作ったコードは op "wipe" で消す）。Upstash の無料枠：月50万回・250MB（Vercel API の billingPlan で確認）、1回の送りは 10MB まで（試して確認）。
- 2026-12-19 見た目の作り直し：標準の配色（id は classic のまま「スタンダード」）をカードの裏の紺と金にし、前のクリーム色は「クリーム（前の標準）」（id cream）に残した。ダークも紺と青・金に。上の見出しは紺の帯（色の役割 headerBg・headerText）。字体は端末の標準（Google Fonts の読み込みをやめた）。設定は区切り線の一覧、デッキの入口は「対戦」の大きな札と2つのタイル。
- 2026-12-20 標準の配色を「デュエル（標準）」（id duel・game: true）に。game のテーマは色だけでなく形も変える：ページの背景は深い青のグラデーション、Card で終わる枠は半透明の紺に金の細いふち（角は斜め）、ホームの成績は勝率の輪（WinRing）、＋とタブの選択は光る青と金、デッキの入口は角を切ったタイル。
  数字の字体だけ Rajdhani を読み込む（game のときだけ）。勝ち負けの色は game のとき 勝ち＝水色・負け＝赤（rCol・rBg）。
  前の標準（classic）・ダーク・クリームを使っていた端末は一度だけ duel に切り替える（localStorage dmlog_theme_v3）。
  公式の絵・ロゴ・部品は使っていない。
- 2026-12-20 フォーマットの自動分類（deckrules.js の autoFormat・cards.jsx の autoFormatOf）：デッキ作成画面のフォーマット欄の既定は「自動」。
  保存の時に ①殿堂違反（プレミアム殿堂・殿堂入り2枚以上・プレミアム殿堂コンビ）→殿堂ゼロ ②超次元・超GR・ゲーム開始時に置くカード（禁断・零龍。
  オリジナルでは使えない）→アドバンス ③どれもない→オリジナル。殿堂は公式の1つのリスト（オリジナル専用のリストは公式に無い）。
  自分で選んだら fmtManual の印で次も自動にしない。デュエパーティーは自動にしない。既存デッキは初回だけ BattleRecord.jsx で「正しいものに変更しますか」（変わる件数つき）を聞き、答えを dmlog_fmt_reclass に残す（書き出し・引き継ぎコードにも入る。
  変わるものが無ければ聞かない）。テストは deck-tools-test。
- 2026-12-20 サンプルリストのタブ：デッキ作成の一覧の上に「自分のデッキ／サンプルリスト」のタブ。Tier1〜2 のサンプルは自分のデッキの下ではなくタブで見る（データは今までどおり dmlog_tier_samples）。
- 2026-12-20 サンプルを相手デッキ図鑑へ（tierSamples.js の syncTierProfiles。
  BattleRecord.jsx が起動時と取り込みのたびに動かす）：同じデッキは tierKey（tier_<key>）で見分け、無ければ名前が同じでカードの無い図鑑のデッキを使い、それも無ければ tierAuto の印で作る。
  中身が変わったら置きかえ。Tier外に落ちたら tierOut（自動で作ったものは図鑑に出さない・消さない。「Tier外に落ちたサンプルも見る」で出せる）。
  週の区切りは tier-lists.json の更新（火〜木の夜に週1回）。テストは tierlists-test。
- 2026-12-20 使用率の貼り付け取り込み（src/metaPaste.js・BattleRecord.jsx の applyMetaPaste）：外部の使用率データに「田園補完計画の記事を貼り付けて読み込む」。
  記事「オリジナルCS入賞数ランキング」の「入賞数N位(件、%) ・デッキ(内訳)」を読み、期間の月曜の週に登録（何週分でも・母数1のデッキは入れない・件数と母数で割合を確かめる）。
  デッキ名は guessDeckName で今の名前に寄せ（図鑑の別名→前に取り込んだ記事名 src→内訳の型をつけた名前→頭・終わりの一致）、行に src（記事の名前）を残して次から同じ名前に。
  円グラフ画像の読み込みも同じ寄せ方。ブログ（FC2）はサーバーからのアクセスを断るので自動取得はしない。テストは metapaste-test。
- カード画像の速さ（担当 imgfast・2026-12-20）：画像はふだん /cardimg/・/prodimg/（Vercel 経由。vercel.json で CDN に30日ためる）から読み、public/sw.js が一度読んだ画像を端末に保存して2回目から通信しない（画像以外の通信には手を出さない・最大4000枚）。サーバー経由で読めなければ、すぐ公式から直接読み直す（CardImage の imgretry）。一人回し・対戦を開くとデッキの画像を先に読む（warmCardImages）。テストは node tools/sw-img-test.mjs。

## 記録画面の使いやすさ（2026-12-21）
- 大会中モード：記録画面の「大会中モード」で、大会名・自分のデッキ・日付を引き継いで回戦ごとに続けて記録（相手デッキ・勝敗・先後だけ。ほかは「くわしく入れる」）。記録に `round`（回戦）を足し、日付を回戦×1分ずらして順番を残す。途中の状態は端末だけの `dmlog_live_event`（クラウド・書き出しに入れない一時データ。同じ日だけ再開）。ポイント・順位は大会別からあとで入れる。
- 勝率の横に試合数（RateN）。5戦未満は薄く。並び順は試合数で50%に寄せた値（shrunkRate）を使う。ホームと自分デッキ別に先手・後手の勝率（TurnSplitLine）。
- デッキ別勝率（分析）は円グラフをやめて試合数つきの横棒（試合数順／勝率順・上位10＋すべて表示）。
- クラウド保存（引き継ぎコード）が動いている間は「まだバックアップしていません」を出さず、保存できていない時だけ帯を出す。設定のバックアップ欄はファイルの予備として表示。
- ＋ボタンは下へスクロール中は隠す（一覧の編集・削除や分析のボタンに重ならないように）。
- index.html の cards.json の先読みをやめた（起動時に約600KBを取りにいかない。main.jsx が手の空いた時に読む）。
- iPhone 向けの直し（2026-12-21・ブランチ claude/iphone-check）：＋ボタンと記録画面の下の余白に安全領域（env(safe-area-inset-bottom)）を足した。下から出る画面は dvh で高さを決め（SHEET_MAX_H）、後ろの画面がいっしょに動かない（overscrollBehavior）。大会中モードの「○回戦を記録して次へ」は画面の下に固定。デッキ別勝率の名前は2行まで出す・50%未満の棒を見やすく。デュエル配色の背景の900px目の境目をなくした。 開いた直後に「まだバックアップしていません」が一瞬出て画面がずれるのを、クラウドの確かめ（state の checked）が終わるまで待つようにした。

## 「ポイント」タブ（ポイント計算、2026-12-21）
- 下のタブの「デッキ」と「設定」の間に「ポイント」。参加人数を入れると順位ごとのポイントを全部出す（tournamentPointTable。表は記録の自動計算と同じ BASE_POINTS・PARTICIPANT_TIERS）。ジャッジボーナスはオン／オフ（端末に dmlog_pointcalc_judge で覚える）。
- サイコロはユーザーの指示で入口を消した（「ポイント」タブにも出さない）。screen "dice" のコードは残してあり、開いていたらホームへ戻す。
- 田園補完計画の週間使用率の自動の取り込み（2026-12-24〜。src/metaAuto.js・テスト tools/metaauto-test.mjs）：アプリは起動時に枝 meta-data の meta-shares.json（だめなら一緒に公開した控え public/meta-shares.json）を読み、端末にまだない週だけを足す。手で入れた・直した週と、足したあとに消した週（dmlog_meta_auto）には触らない。母数1のデッキは入れない。
  - 毎週の手順（Claude の定期実行。公開し直しはいらない）：①記事の一覧 https://supersolenoid.jp/?tag=オリジナルCS入賞数ランキング を WebFetch で読み、まだない週の記事を開く ②「順位ごとの事実だけをJSONで。デッキ名は日本語表記のみ」で件数、もう1回「内訳」を聞く ③1週1ファイル（形は tools/metashares/push.mjs の頭）で /mnt/project-files/dmlog/meta-shares に置く ④ node /mnt/project-files/dmlog/meta-shares/tool/push.mjs /mnt/project-files/dmlog/meta-shares（形と合計を確かめて枝 meta-data へ送る。先に --dry で見られる）。
  - 件数の合計が母数と合わない週は送られない。2回読んで記事の側のずれとわかった時だけ、わけを note に書くと 3% まで通る。GitHub Actions からブログは読みに行かない（断られている）。
  - 控えは、週1の Tier のサンプルの更新（update-tierlists.yml）が、公開する回にだけ一緒に写す。枝 meta-data の vercel.json は公開を止めるためのもの（消さない）。
- Gemini の呼び方は src/gemini.js の1か所だけ（geminiRequest・callGemini・callGeminiVision。直に fetch しない）。混雑（503）・短い時間の使いすぎ・通信切れは間をあけて3回まで、だめなら次のモデル（GEMINI_MODELS。回数の上限はモデルごと）。考える量はここで決めるので、呼ぶ側は thinkingConfig を渡さない（モデルごとに通る形がちがい、thinkingBudget: 0 は 400 になるものがある）。画面に出す失敗の文は geminiErrText(e)（英語の文をそのまま出さない）。Google 検索つきは GEMINI_SEARCH_MODELS。テストは tools/gemini-test.mjs。
- CSシミュレーターの分布は「デッキ名」と「使用人数」だけを読む（決勝の人数は読まない。2026-12-24 ユーザー指示）。
- CSシミュレーターの保存（この端末だけ）：dmlog_cs_sim（分布・自分の1人 me・ルール rule）、dmlog_cs_rules（名前をつけたルール）、dmlog_cs_play（参加中の大会）、dmlog_cs_match・dmlog_cs_clock（試合の結果と時計の受け渡し）。
- 2026-12-24 画面の整理：設定の項目は [キー, 名前, 説明, 絵, 開いているか, 押した時, 見出し]。見出しは7つ目で決まり、中身は togglePanel で1つだけ開く。持ち主だけの入口は見出し「持ち主だけ」に足す（CPUの自己対戦とCSシミュレーターは、デッキの「CPUに教える」の中。12-24 ユーザー指示。開いている間は bgScreen が "decktool" になり、自己対戦は休まない）。分析に箱を足す時は FoldSection（src/Fold.jsx）を使い、ふだんは答え1行だけにする。
- 空のデッキ（2026-12-26 ユーザー指示）：新しいデッキは、カードが0枚なら保存しない（deckTools.js の dropNewEmpty・deckCount。DeckBuilder の onSave はみな BattleRecord の saveDeckLists を通る）。前からあるデッキを空にした時・引き継ぎや読み込みで来た物は消さない
- CPUの使用デッキの候補（2026-12-26 ユーザー指示）：cpuRandom.js の isRealList だけ（自分で保存したデッキ・CPU用に編集したデッキ・大会の実際のリスト）。記録から自動で名前を付けた「《X》《Y》型」（dmlog_cpu_prof の dl）と AI の仮リストは出さない。CSシミュレーターの仮リストは、分布の計算に要るので「仮」の印つきのまま
- 最近消したデッキ・デッキの固定（2026-12-26 ユーザー指示。src/deckKeep.js、テスト tools/deck-keep-test.mjs）：どちらも deck_lists とは別の鍵（dmlog_deck_trash・dmlog_deck_pins。引き継ぎ・書き出しに入り、id ごとに新しいほう）。消したデッキは30日中身を残し、そのあとも「消した」印だけ残すので、古い書き出しやほかの端末とまとめても戻らない（読み込み時・保存時・まとめる時に dropDead）。消したあとに直したデッキは生かす。「置きかえる」読み込みはファイルのデッキを戻す（revive）。固定は見せる順だけ（pinSort。保存の順は変えない）で、デッキ一覧・一人回し・対戦・CPUのデッキ選びに効く
