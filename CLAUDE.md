# DmLog メモ

- デュエマのルールや用語（ハンデス・cip・pig など）は docs/rules-notes.md を参照。用語判定は src/cards.jsx の CARD_TERMS。
- DECK MAKER（deck-maker.com のデュエマ部分）の機能のまとめは docs/deckmaker-notes.md。
- DUEL HUB（www.duel-hub.com）の一人回しのまとめは docs/duelhub-notes.md。一人回しは src/SoloPlay.jsx、効果自動処理（効果文を手順にする）は src/effects.js。
- CPU対戦（実験・自分だけ用）：CPUと対戦の準備画面は「①デッキを選ぶ」「②CPUがまねする記録」「CPUと対戦する」の順。全体の設定（BattleRecord.jsx の設定画面「実験機能」）でコード（DMLOG-CPU。cpu.js には SHA-256 だけ置く）を入れた端末だけ、デッキの画面の「デッキ作成」の下に「CPUと対戦」が出る（DeckBuilder mode="cpu" → SoloPlay cpuStart で対戦の画面のCPU欄を開く）。デッキは名前ではなく採用カードで見分け（resolveMeKey・resolveOppKey。似ているデッキは同じ記録）、自分のプレー（一人回し・対戦）は「自分：《多く入っているカード》型」と「自分：すべての対戦」（ALL_ME。どのデッキでも全部の対戦のプレー。動きのくせはここから）の両方に覚え、レベル・成長度で表示。CPUは似ているデッキの記録も重み付きで足し（buildCpuProfile）、カードの組み合わせ（combo）・相手のデッキタイプ予測（predictType：マナ・墓地・バトルゾーンから）と相手タイプ別の動き（vs）で手を変える。相手のプレーの記録と手の選び方は src/cpu.js、CPUの画面は src/CpuHost.jsx（?cpu=1 の見えない iframe）、CPUの操作は SoloPlay.jsx の cpuTick、端末内の部屋は src/versus.js（合言葉 cpu:〜）。CPUのデッキは「中を見る・編集」で DeckEditorScreen を開いて直せる（localStorage dmlog_cpu_deck に「CPU用に直したデッキ」として覚える。元のデッキは変えない）。
- 一人回し・対戦の盤面：「使う」欄は置かない（使用中のカードがあるときだけ出す）。手札・マナ・墓地・シールドのカードをバトルゾーンへ動かすと「使う」と同じ（useAny：召喚・詠唱・ツインパクトは選ぶ）。動かしているカードは指の位置にそのまま出す。
- CPUの質問（実験）：CPU対戦中・対戦後、CPUがわからなかった所（はじめて使ったカードの役わり・いつも使うカードをマナに置いた理由・攻撃しなかった理由・CPUが手で処理した効果・デッキのタイプ・CPUの動きの感想）と、CPU自身のプレー（マナに置いたカード・使ったタイミング・攻撃・相手のデッキの読み）を質問し、上のバー（待合画面は右上）の「チャット」で答える。質問がなくても、チャットからCPUに動き方を教えられる（cpu.js の teachCpu：文の中のカード名と言葉から、マナに置く・早めに使う・切り札・守り・攻め方などを覚える）。同じ質問は一度だけで、数の制限はない（src/CpuChat.jsx、質問と答えの反映は cpu.js の askCpu・answerCpu、プロフィールの notes）。答えは pickUse・pickCharge・aggression に効く。
- データの書き出し・読み込み（BattleRecord.jsx）：CPUの記録・CPU用デッキ・CPUの質問・一人回しの設定・合言葉・よく使う順・絵柄（LOCAL_EXTRA_KEYS）と入力履歴（carriedSuggestions）も入れる。
- 対戦の攻撃：守る側はブレイク後、S・トリガーなどの処理が終わったら trigdone を送り、攻撃側の「攻撃の終わり」（atkEnd）はそれを待つ（atkres の trig）。勝負がついたら処理中・待機中の効果は片づける（vsFinish）。ログは「画像で保存」（logVideo.js の renderLogImages。長いと何枚かに分ける）。
- 育てているCPUだけの書き出し・読み込み：CPUと対戦の準備画面の②に「CPUを書き出す」「CPUを読み込む」（cpu.js の exportCpuData・importCpuData。type "dmlog-cpu" のJSON。同じ名前の記録は行数の多い方を残す。全体の書き出しファイルのCPU部分も読める）。
