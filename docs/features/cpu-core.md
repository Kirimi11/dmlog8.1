# CPU対戦のしくみ（記録・準備画面・始め直し・書き出し）

<!-- もとは CLAUDE.md の「DmLog メモ」。2026-12-19 に分けた。新しい仕組みを足したら、ここに1項目（1〜3行）で追記する。 -->
CPU対戦（実験・自分だけ用）の土台。関係するファイル：src/cpu.js・src/CpuHost.jsx・src/versus.js・SoloPlay.jsx の cpuTick / cpuStart / cpuSel / cpuGo。

- CPU対戦（実験・自分だけ用）：CPUと対戦は、デッキの一覧を出さずにすぐ準備画面（前にCPU対戦で使ったデッキ dmlog_cpu_mydeck、なければ一覧の最初で開く。
  DeckBuilder mode="cpu" の cpuAuto。閉じたら onExit でデッキの画面のはじめへ）。準備画面は「①CPUを選ぶ（まねする記録）」→「このCPUと対戦する」で待合画面へ進み、自分のデッキ（「デッキを変える」）とCPUのデッキ（CPU欄の「デッキを変える」→ CPUのデッキを選ぶシート。
  「中を見る・編集」もここ。「このデッキにする」でCPUの部屋を作り直す：SoloPlay.jsx の cpuSel・cpuGo）は待合画面で選ぶ。
  全体の設定（BattleRecord.jsx の設定画面「実験機能」）でコード（パスワード＋LINEのコード。api/unlock.js）を入れた端末だけ、デッキの画面の「デッキ作成」の下に「CPUと対戦」が出る（DeckBuilder mode="cpu" → SoloPlay cpuStart で対戦の画面のCPU欄を開く）。
  デッキは名前ではなく採用カードで見分け（resolveMeKey・resolveOppKey。似ているデッキは同じ記録）、自分のプレー（一人回し・対戦）は「自分：《多く入っているカード》型」と「自分：すべての対戦」（ALL_ME。
  どのデッキでも全部の対戦のプレー。動きのくせはここから）の両方に覚え、レベル・成長度で表示。CPUは似ているデッキの記録も重み付きで足し（buildCpuProfile）、カードの組み合わせ（combo）・相手のデッキタイプ予測（predictType：マナ・墓地・バトルゾーンから）と相手タイプ別の動き（vs）で手を変える。
  相手のプレーの記録と手の選び方は src/cpu.js、CPUの画面は src/CpuHost.jsx（?cpu=1 の見えない iframe）、CPUの操作は SoloPlay.jsx の cpuTick、端末内の部屋は src/versus.js（合言葉 cpu:〜）。
  CPUのデッキは「中を見る・編集」で DeckEditorScreen を開いて直せる（localStorage dmlog_cpu_deck に「CPU用に直したデッキ」として覚える。
  元のデッキは変えない）。
- CPU対戦の始め直し・投了・先攻後攻：待合画面で「あなたは 先攻／後攻／ランダム」を選ぶ（dmlog_cpu_first。
  書き出しに入れ、読み込みはこの端末のまま。p1 の vsRestart に first を渡す）。設定の「先攻／後攻で始め直す」「最初から」は、CPU対戦では cpuRedo で部屋に redo 付きの start を出し（versus.js の restart。
  前の盤面 snap も消す）、両方が redoClear（処理中の効果・CPUの計画/候補・お手本の途中を片づけ、始め直した回数 rk を進める。
  rk の違う前の対戦のメッセージは捨てる）→ vsBegin でデッキから作り直す（勝ち負けの記録には入れない）。2人対戦では始め直しを出さない。
  投了は「対戦」の画面と設定の両方から（vsResign）。テストは tools/cpureset-test.mjs。
- 育てているCPUだけの書き出し・読み込み：CPUと対戦の準備画面の①に「CPUを書き出す」「CPUを読み込む」（cpu.js の exportCpuData・importCpuData。type "dmlog-cpu" のJSON。同じ名前の記録はプレーの数を足す（importMerge.js の mergeCpuAll）。CPU用のデッキはこの端末にないときだけ入れる。デッキの理解・試合のまとめ・考え方の直しも入れる。全体の書き出しファイルのCPU部分も読める）。
- CPUのAI（強化学習・実験。担当 cpurl）：判断（マナ・使う順・攻撃する/しない・クリーチャーを狙う・ブロック）ごとに候補の特徴（src/cpuRL.js の featCharge・featUse・featAtk・featAim・featBlk）を小さな線形モデルで点にし、ふつうの考え方の点・確率に上限つき（RL_CAP×tanh）で足す（cpu.js の rankCharge・pickUse の rlAdd、rlAtk・rlAim・rlBlk）。
  教えたこと（方針・カードの指示・覚えた例/お手本・答えた役わり・デッキごとの教え/使う予定のターン・メタ）が候補に関係する判断と、計画で決まったマナ・今使うカード、とどめ・必ずブロック・勝てるブロック・負けるだけの攻撃では足さない（rlGate）。
  モデルは端末の dmlog_cpu_rl（なければ public/cpu-model.json を読む：ensureRL。
  書き出しに入れ、まとめは学習した対戦の多いほう）、設定 dmlog_cpu_rl_opt（AIを使う・Gemini）。学習：①Node で簡単な対戦（src/cpuSim.js。
  マナ・召喚・呪文・攻撃・ブロック・ブレイク・S・トリガーと効果のおおまかな種類だけ。手の選び方は本物の cpu.js）を自己対戦して public/cpu-model.json を作る（node tools/cpu-rl/train.mjs。
  ES か ALG=rf で REINFORCE。デッキは tools/cpu-rl/decks.jsonon）②準備画面①の「CPUのAI」（src/CpuAi.jsx）の「学習する」（画面を開いているあいだ1戦ずつ。
  cpuTrain.js の makeLearner）③あなたとの対戦の判断（cpuCtx の rl・rlRec）と勝ち負けで vsFinish が rlLearnGame（方策勾配）。
  ログはAIがふつうと違う手を選んだ時だけ「CPU（AI）：…（自信 N%）」。迷った時（自信 GEM_CONF 未満）は「迷ったときは Gemini に聞く」がオンでキーがあれば、マナ・使うカードを Gemini に聞く（src/cpuGemini.js。
  1回の対戦で3回まで・無料枠を5回残す・6秒で AI の判断に戻る）。テストは tools/cpu-rl-test.mjs。
- CPUのAI（つづき）：①先に攻撃するクリーチャー（rlRank "ord"）・除去の相手（"tgt"）もAIが選ぶ。
  ②あなたのプレーをまねる（src/cpuImitate.js）：一人回し・対戦・CPU対戦で、あなたのマナ・使ったカード・攻撃した/しなかった・狙い・ブロックを同じ特徴で記録し、ターンの終わりに小さな学習率（BC_LR）で寄せる（SoloPlay の bcNote・bcBlock。
  回数はモデルの bc）。③「学習する」は Web Worker（src/cpuTrainWorker.js・cpuLearnBg.js）で、ほかの画面でも続く（アプリが見えないあいだは休む。
  1回に2000戦まで）。④Gemini は、迷うとどめ（hardLethal → consultLethal。「はい」ならそのターン全員で攻撃）と、自動で処理できない効果（consultManual。
  引く・マナに置く・何もしない）にも使う。回数は1回の対戦で全部あわせて GEM_PER_GAME 回（gemBook）。
  キーがなければ呼ばない。
