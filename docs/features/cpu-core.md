# CPU対戦のしくみ（記録・準備画面・始め直し・書き出し）

<!-- もとは CLAUDE.md の「DmLog メモ」。2026-12-19 に分けた。新しい仕組みを足したら、ここに1項目（1〜3行）で追記する。 -->
CPU対戦（実験・自分だけ用）の土台。関係するファイル：src/cpu.js・src/CpuHost.jsx・src/versus.js・SoloPlay.jsx の cpuTick / cpuStart / cpuSel / cpuGo。

- CPU対戦（実験・自分だけ用）：CPUと対戦は、デッキの一覧を出さずにすぐ準備画面（前にCPU対戦で使ったデッキ dmlog_cpu_mydeck、なければ一覧の最初で開く。
  DeckBuilder mode="cpu" の cpuAuto。閉じたら onExit でデッキの画面のはじめへ）。準備画面にCPUを選ぶ所はない（2026-12-24。対戦するCPUは統合した1つだけ：cpu.js の buildCpuProfile(ALL_ME)・mergePolicies・mergeEx が、保存している全部の記録の教え・例・お手本・役わりを読む時だけまとめる。保存の形は変えない。相手の記録は、自分の記録にないカードの使い方だけ足す。tools/cpu-one-test.mjs）→「このCPUと対戦する」で待合画面へ進み、自分のデッキ（「デッキを変える」）とCPUのデッキ（CPU欄の「デッキを変える」→ 自分のデッキと同じカードの絵つきの一覧＝src/DeckPickList.jsx。
  上にランダム・CPU用に直したデッキ・自分と同じデッキを足す。押したらすぐ変わり、部屋と戦績はそのまま：SoloPlay.jsx の cpuTake が cpuPrep で中身を置き、CpuHost.jsx の __dmlogCpuSwap で入れかえる）は待合画面で選ぶ。
  全体の設定（BattleRecord.jsx の設定画面「実験機能」）でコード（パスワード＋LINEのコード。api/unlock.js）を入れた端末だけ、デッキの画面の「デッキ作成」の下に「CPUと対戦」が出る（DeckBuilder mode="cpu" → SoloPlay cpuStart で対戦の画面のCPU欄を開く）。
  デッキは名前ではなく採用カードで見分け（resolveMeKey・resolveOppKey。似ているデッキは同じ記録）、自分のプレー（一人回し・対戦）は「自分：《多く入っているカード》型」と「自分：すべての対戦」（ALL_ME。
  どのデッキでも全部の対戦のプレー。動きのくせはここから）の両方に覚え、レベル・成長度で表示。CPUは似ているデッキの記録も重み付きで足し（buildCpuProfile）、カードの組み合わせ（combo）・相手のデッキタイプ予測（predictType：マナ・墓地・バトルゾーンから）と相手タイプ別の動き（vs）で手を変える。
  相手のプレーの記録と手の選び方は src/cpu.js、CPUの画面は src/CpuHost.jsx（?cpu=1 の見えない iframe）、CPUの操作は SoloPlay.jsx の cpuTick、端末内の部屋は src/versus.js（合言葉 cpu:〜）。
  CPUのデッキは「編集」「リストを編集」で DeckEditorScreen を開いて直せる（localStorage dmlog_cpu_deck に「CPU用に直したデッキ」として覚える。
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
- 学習のバックアップと復元（12-27。src/learnBackup.js・画面は CpuAi.jsx）：「学習をリセット」が消すのは強化学習のモデル（dmlog_cpu_rl）だけ。先に自動でしまい、入らなければリセットしない。「バックアップを取る」は学習を全部。置き場は IndexedDB「dmlog-learn-backup」（この端末だけ・自動5・手動5）。
  【学習を覚えるキーを足したら src/learnKeys.js の LEARN（学習でなければ NOT_LEARN）へ】漏れると tools/learn-backup-test.mjs が NG。モデルの ep＝リセット・復元の時刻で、端末どうしのまとめは ep の新しいほうが先（importMerge.js）。saveRL は ep の古いモデルを捨てる（止めた練習が後から書くのを防ぐ）。
- CPUのAI（つづき）：①先に攻撃するクリーチャー（rlRank "ord"）・除去の相手（"tgt"）もAIが選ぶ。
  ②あなたのプレーをまねる（src/cpuImitate.js）：一人回し・対戦・CPU対戦で、あなたのマナ・使ったカード・攻撃した/しなかった・狙い・ブロックを同じ特徴で記録し、ターンの終わりに小さな学習率（BC_LR）で寄せる（SoloPlay の bcNote・bcBlock。
  回数はモデルの bc）。③「学習する」は Web Worker（src/cpuTrainWorker.js・cpuLearnBg.js）で、ほかの画面でも続く（アプリが見えないあいだは休む。
  1回に2000戦まで）。④Gemini は、迷うとどめ（hardLethal → consultLethal。「はい」ならそのターン全員で攻撃）と、自動で処理できない効果（consultManual。
  引く・マナに置く・何もしない）にも使う。回数は1回の対戦で全部あわせて GEM_PER_GAME 回（gemBook）。
  キーがなければ呼ばない。
- 見えた相手の手札（12-28）：src/pubHand.js の pubTrack が change0 の最後で、公開の動きだけから st.kh（手札にあると分かるカード）・st.kd（山札の上下）を作る。裏向きで手札から出た時は「見込み」に落とし、0枚・シャッフルで忘れる。相手には pubSnap だけを送る。cpuKnown.js の knownOf → cpuLook の dealHidden が手札に固定して配る。スイッチは ohOn("ohand")（flag か、教えの ideas）
- 出す番の読み（12-28。flag:timing、入れると ohand も入る）：src/cpuTiming.js が効果文の形だけから、止めるメタ（gate）・J・O・E・手札などから出す（put）・捨てたカードの出た時を使う（copy）・除去の届く範囲・ターンの終わりの増え方を読み、simCard の tm に入れる。cpuSim.js は G.opt.tm の時だけそれで動く（オフなら前と同じ）。cpuLook.js の lookDecide が、メタ・除去・ハンデス・守りのカードについて「次の番に出す」「出さない」を候補に足して、いま出す手と同じ配りで比べる（makeAgent の A.tm）。選んだ手の番号は元の候補に戻して返し、r.time に見えている枚数と番ごとの勝率を残す。**簡単な対戦に新しい動きを足す時は、tm の中に足す**。テスト cpu-timing
- CPUの先読み（担当 cpurl。src/cpuLook.js・cpuLookWorker.js・cpuLookBg.js）：マナ・使うカード・攻撃で、候補（ふつうの手＋ほか。マナは点が上から5点以内・コンボのパーツは入れない）ごとに、簡単な対戦（cpuSim.js。newGame/playTurn/runGame に分けた）をその場から最後まで試しに打ち（見えないカードは混ぜなおす。相手の分は待合画面で見えたデッキリスト→読んだデッキタイプ→見えたカード）、いちばん勝てた手を選ぶ。Web Worker で1判断 LOOK_MS（0.45秒）まで・候補ごと LOOK_N（16）回まで。待つあいだは r.wait（Gemini と同じ）。答えは候補の印（カードの id・"pl"・-1）で今の候補から探す。教えたこと（rlGate）・計画を強めた時・とどめ・全員で攻撃では使わない。答えが3回続けてなければその対戦は使わない。設定「先を読む」（rlOpt().look、既定オン）。ログ「CPU（先読み）：…（試しに打った勝率 A%→B%）」。勝率の測り方は tools/cpu-rl/look-eval.mjs、テストは tools/cpu-look-test.mjs。
- CPUの狙い（担当 cpurl。src/cpuAim.js）：デッキのタイプ・盤面・切り札（役割 fin）・コンボ・教えた方針（atk・plan）から勝ち筋（殴り切る／切り札／コンボ・ループ／耐える／準備）と数ターンの計画を決め、ターンごと・盤面が大きく変わった時に決め直す（ログ「CPUの狙い：…。計画：…」）。先読みは候補ごとに「そのターンの終わりに計画がどれだけ進んだか」を AIM_LAM（0.05）だけ足して比べる（同じくらいの手なら狙いに合う手）。判断ごとの狙い・計画・候補と試し打ちの勝率は端末の dmlog_cpu_think に新しい200件まで残す（あとで会話で読むため。recordThink）。先読みの学び直し（distill）は正解率が変わらず見送り、候補を6手に増やすのは勝率が下がり見送り。構築意図（src/build/buildIntent.js の intentOf。CPUと構築するで組んだデッキは保存した意図、ふつうのデッキは読み取る。SoloPlay が遅れて読み r.dctx.intent に入れる）を狙いの出発点にする：型・構え（stance）・切り札とその出し方と出せるターン・温存するカード（計画とログに出る）。温存するカードは、ほかに置けるカードがあればマナに置きにくくする（cpu.js baseCharge の KEEP_W）。勝率の比べ方は look-eval.mjs の INTENT=1。テストは tools/cpu-aim-test.mjs。
- 解説記事から回し方を学ぶ（担当 cpurl。src/cpuGuide.js）：CPUがサンプルリスト（Tier）のデッキを使う時（cpuGo）と、デッキ一覧の「CPUへの動き方」の「学ぶ」で、Gemini の Google 検索で回し方の記事を探して読ませ、JSON（タイプ・初手に残す・ターンごとの動き・役わり・どかす相手・勝ち方・ループの手順）に要約。役わり・使う予定のターン・タイプ・ループの手順（コンボのルート）を「CPUへの動き方」（src="guide"）に入れる。記事の文は保存しない（題名・リンクと Google 検索の候補だけ。候補は Google の決まりで見せる）。デッキ1つにつき1回（dmlog_cpu_guide）、無料枠を GUIDE_KEEP 回残す。テストは tools/cpu-guide-test.mjs。
- CPUのループ（担当 cpurl。src/cpuLoop.js。根拠は docs/engine-spec/02-rules-model.md §4.25＝競技イベント運営ルール §4.3・4.5①）：①保存したループ（dmlog_loops）で1周に使ったカードの6割以上がCPUのデッキにあれば、そのカードをコンボのルート（src "demo"）にして部品をそろえる（cpuTick の comboBook）。解説記事の要約のループの手順も同じ（cpuGuide.js）。②CPUが自分の効果で同じ1周を2回くり返した（loopHit）とき、1周の結果が相手にだけ効く（相手のシールドが減る・相手への効果）なら cpuLoopTimes の回数（シールドを0にする周数／相手への効果は ACT_CAP）でループを宣言し（loopDeclare。相手の画面には人の宣言と同じく届く）、くり返していた効果を終える。自分のストックが増えるループは宣言しない（前と同じく効果をやめる）。1回の対戦で3回まで。テストは tools/cpu-loop-test.mjs。
- TopTier の動画から学んだ考え方（担当 cpurl。src/cpuTopTier.js）：先ドロー・テンポ（勝つまでのターン数の比べ）・ターンを渡すと負けるなら攻める・後攻で自分のシールドを減らすカードを出さない。PRINC に入れてあるので「考え方」の画面で強さを直せる。くわしくは cpu-toptier.md。
- CPUの手読み（担当 cpurl。src/cpuLook.js の readWeight・dealHidden・readOf。2026-12-21。デュエチューブ「状況から手札を完全予測！手札推測クイズ」の考え方）：先読みで相手の見えないカードを混ぜなおす時、①前のターンの終わりからある手札（こちらのターンのはじめの枚数 r.oh0。ブレイクで増えた分は読まない）は「あいていたマナで使えたカード」を READ_EPS（練習）／READ_EPS_REAL 0.3（本物）倍に下げる（ニンジャ・ストライク・革命0トリガー・侵略・革命チェンジ＝simCard の hold は下げない）②前のターンにマナに置いたカードの2枚目（r.oDup。かぶりを埋める）と手札に加える時に見せたカード（rva）は上げる（本物の対戦だけ）③相手のカードは「デッキリスト−見えたカード」から重ならないように配る（枚数読み。前は重なりあり）。ログ「CPUの手読み：…」をターンに1回、判断の記録 dmlog_cpu_think に read を入れる。練習の対戦では相手のCPUがマナを使い切るので差は小さい（手札が全部見えても +2.2pt）。測り方は look-eval.mjs の READ=1・PEEKH=1、テストは tools/cpu-read-test.mjs。
- （12-27 から端末の自己対戦は、提案を1つずつ試す形ではなく、下の「自己対戦の振り返り」）自己対戦で鍛えるCPU（2026-12-22。担当 cpurl。持ち主だけ）：src/cpuValue.js（形勢の判断の小さなニューラルネット・selfPlaySamples・trainValue）、cpuLook.js の look.value／depth、端末の自己対戦 cpuSelfBg.js・cpuSelfReal.js（**12-24 から本物のカード処理**＝build/buildReal.js の realGame。「今のCPU」対「改善の提案をまだ入れていない考え方を足したCPU」を端末のデッキで席を入れかえて戦わせ、逐次検定で勝ち越し・差なしを決めて、提案に結果をつける。アプリを閉じている間は GitHub Actions（self-play.yml・tools/selfplay/run.mjs・枝 self-data・cpuSelfCloud.js）が環境デッキで続ける。端末の分は保存に書かない（cpuQuiet.js。job は window.__dmlogCpuJobs で渡す）。席ごとのスイッチは job.flags → CpuHost.jsx の window.__dmlogFlags。記録 dmlog_cpu_selfreal。デッキ・対戦の画面の間と画面が隠れている間は休む。テスト tools/cpu-selfreal-test.mjs。前の簡単な対戦の学習 cpuSelfWorker.js は消した。相性の記録は強化を入れると cpuFlags.js の benchFresh が測り直しにする）（activeValue：今のCPUに200局以上・53%以上で勝ち越した時だけ SoloPlay の先読みで使う。n 64・depth 2）、画面 CpuTrainSelf.jsx（デッキの画面のタイル「自己対戦で鍛える」）、開き方 api/unlock.js feature train・cpuLock.js trainOn。Node：tools/cpu-rl/value-train.mjs（LOOK=1 で先読みどうしの自己対戦）、look-eval.mjs の VALUE・DEPTH。
- 裏の試合のCPUは普段のCPU対戦と同じ（2026-12-27 ユーザー「同じCPUにそろえて」）：build/buildReal.js の seatJob が、自己対戦・CSシミュレーター・CPUと構築する・環境デッキどうし の全部に prof＝「自分：すべての対戦」（buildCpuProfile。対戦の記録から覚えた動きのくせ・役わり）を渡す。どの裏の試合も window.top.__dmlogCpuJobs で中身を渡し、quietStorage でその画面のメモリだけに書く（結果が本人の記録・CPUの学習・試合のまとめに混ざらない。前は自己対戦だけだった）。CPUのしくみを変えて相性を測り直す時は cpuFlags.js の BENCH_VER を変える（前の分は「_old」に残る）。アプリを閉じている間の自己対戦（tools/selfplay）だけは、本人のデータを外に出さないので基本のCPUのまま
- 定石（2026-12-27 ユーザー「自動的に定石を学べたりできない？」「ベースとなる戦い方を覚えてその後対面ごとの対処を」。src/cpuJoseki.js＝形と使い方・cpuJosekiLearn.js＝見つけ方・cpuJosekiBg.js＝アプリ・tools/selfplay/joseki*.mjs＝画面なし）：
  1デッキに1つ、何ターンもの進め方＝部品（残す・先にマナ・すぐ使う・まだ使わない・順番・攻め方・マナを止める・先にどかす相手）の組と、その上に足す相手ごとの対処（vs）。残す・探すの数え方はループの導入（cpuIntro.js の introHold・introWant）を使う。使う所は SoloPlay.jsx の joPs（マナ・使う・攻撃・手札やサーチの選択）。とどめ・「絶対」の教え・ループの最中は定石より先で、教えに逆らう向きへは替えない。
  対処は、相手の見えたカードだけから見分けた時（readFoe。2種類以上合い、2番目よりはっきり合う）だけ使う。分からなければベースだけ。測る時も同じ（seatJo が vs の形で渡す）。
  見つけ方：①ふつうの試合の記録（__dmlogRv）から、勝ちに多い動きを候補に（mine。同じ相手・先攻後攻の勝率からのずれで比べる）②候補をくじで組み合わせて打ち、部品ごとの効き目を見積もる（blr）③決めた組を新しい配りで、あり・なしを比べる（画面なしは同じ配りの組）。勝ち越した物だけ「改善の提案」（kind joseki → adoptJoseki・スイッチ joseki）。ベースと対処は別々の提案。
  アプリ（振り返り2戦ごとに2戦）は環境デッキどうしが8割・本人のデッキ 対 環境デッキが2割（cpuSelfDecks.js の MINE。本人の分は端末の中だけ。12-28 までは本人のデッキを先に全部終える形で、全部の試合の6割がそちらになっていた）。環境デッキは使用率の高い2つを同時に（FOCUS）。数え方：tools/selfplay/deck-share.mjs（--real 分 で本物の対戦）、閉じている間（run.mjs。時間の約半分）は環境デッキだけ。結果は self-play.json の joWon。測った結果は共有の reports/joseki.md。
- 自己対戦の振り返り（2026-12-27 ユーザー「一戦ごとに対戦を振り返って修正できるところを自己修正して改善した手で試合をするというのを繰り返す」「環境デッキを中心に」）：
  1戦 → 両方の席の「マナ・使う・攻撃」の判断を全部残す（SoloPlay の revPick → window.__dmlogRv。ふつうの判断が済んだ後の入口で、先読みで比べない判断も通る）→ 試す場面を選ぶ（cpuSelfReview.js の pickScenes。アプリ5・画面なし12）→ 同じ場面・同じ配りで、元の手と別の手を打ち比べる（アプリ：buildReal.js の opt.stage＋headless/stage.js の stageBoth。画面なし：headless/look.js の lookReal）。3ターン先で止めて形勢で比べ（opt.depth・realValue.js。最後まで打つより5倍速く、ばらつきは7分の1、平均は同じ）、直しにした物だけ最後まで打つ。
  結果は「デッキ・何ターン目・元の手→別の手」の組ごとに st.pool に何試合分もためる（addPairs）。見込みは views（同じカードの結果をほかの組・ほかのターンにも少し生かす）。良いと見えた組が「直し」（syncFixes・cpuFix.js）になり、次の試合から「直すCPU」の席だけが使う（job.fixes）。入れた後も確かめ続け、悪く見えたら取り消す。使った試合ではっきり負け越しても外す。
  教えてもらった事・動きのくせに逆らう向きへは替えない・試さない（記録の pv＝teachPrior の値）。測った結果（12-27）：2,320戦・打ち直し約1万9千組で直し14件、直しあり・なしは547勝529敗（50.8%±1.1、勝ち越したとは言えない）。1つの判断を別の手に替える直しでは、うまくいっても2%ほど。次に強くするなら、1手ではなく何ターンもの進め方（ループの導入のような形）を替えて測る。
  直すCPUが直す前のCPUに勝ち越す（verdict）→ 直しを止めて数え直す（st.chk）→ もう一度勝ち越したら「改善の提案」（kind "fix"）。入れると dmlog_cpu_fix とスイッチ fix に入り、相性は数え直し。CSシミュレーター・CPUと構築するは直しをためない。
  デッキは cpuSelfDecks.js：8割は今週の環境デッキどうし（使用率の高いデッキほど多い）・2割は本人のデッキ 対 環境デッキ。1組ごとに一覧を読む。端末の記録は dmlog_cpu_selfrev（画面に「見つけた事・直した事」）。
  速さ・続きから・休み方（2026-12-28 ユーザー「開いている最中に試合数をこなしきれない」）：1試合は、画面なしの係（src/selfSim.js → src/headless/selfWorker.js。Web Worker の中で headless/sim.js の仮の時計を使う）で打つ。前の iframe 2つ（buildReal.js の realGame）は待ち時間がほとんどだったので、およそ20倍以上速い。係のファイルは vite.config.js の selfSim が tools/self-sim-build.mjs（esbuild）で1つにまとめ、自己対戦を始めた時だけ読む。係を読めない端末では realGame に戻る。
  途中の場面は関数で渡せないので opt.sc（{ q, j, n }）で渡す（realGame 用の stage・value も並べて渡している。片方だけ直さない）。前の試合の物が残らないよう、窓に足す名前は sim.js の go の消す一覧にも足す（__dmlogSim が残って、次の試合の先読みが止まったことがある）。
  続きから：cpuSelfMark.js（dmlog_cpu_selfmark）にデッキの組・種・残りの場面だけを覚える。種が同じなら同じ試合なので、盤面は残さず打ち直す。乱数は1戦ごとの種から作る rnd を使い、Math.random を足さない（足すと続きが同じにならない）。
  休み方（12-28 ユーザー「ページ開かなくても…自動的に」）：始めると、自分で止めるまで（dmlog_cpu_selfwant）、DmLog のどの画面でも、開き直した時も続ける（BattleRecord.jsx が6秒後に autoSelf。1試合も終わらず3回落ちたら自動では始めない）。止める所は小さな印（SelfNowChip）と自己対戦の画面。画面を点けたままにするのは自己対戦の画面だけ。
  じゃまをしない止まり方は src/cpuSelfGentle.js：対戦中・一人回しは、CPUが考えている間（cpuLookBg.js の askLook が top の __dmlogThink で知らせる）と触っている間は止まり、ほかも1秒ごとに半分。画面の遅れが出る端末・対戦中に急に閉じた端末（7日）は、対戦中は休む。ほかの画面は触っている間だけ止まる。測る：tools/perf/self-side.mjs。dmlog_cpu_selfpace="calm" は前のまま（1試合ごとに休み・30分で止まる）。
  動いている間（__dmlogSelfOn）は、環境デッキどうしの裏の対戦（BattleRecord.jsx）がゆずる。一覧は6時間ごとに読み直す（freshEnv）。
  テスト tools/self-fast-test.mjs（--web で本物のブラウザ）・cpu-plan-same-test.mjs、速さは tools/perf/selfplay.mjs
  アプリを閉じている間（tools/selfplay/run.mjs）：時間の4割は今までの提案・調整の試し、6割は tools/selfplay/review.mjs で同じ振り返り（環境デッキだけ・土台は強くなった提案を全部入れたCPU）。勝ち越した直しだけ、アプリが形を確かめて提案に出す（cleanWon）。テスト tools/cpu-selfreview-test.mjs
- ループの手順書（2026-12-28 ユーザー「これらのループはcpuが回せるように手順書のようにして時間ある時に学べるようにして」）：public/cpu-loops.json（手で書かない）。
  足し方：tools/loops-web の場面を増やす → node tools/loops-web/book.mjs（変わった場面だけ書き直す）→ CHECK=1 node tools/loops-web/cpu-run.mjs（CPUだけで回し切れない物に印 ng）。書き直すと印は消えるので、必ず2つ続けて打つ
  形（src/cpuBook.js）：need＝始まりの盤面（場・手札・墓地・マナ・文明・相手の場・山札の上限）、ops＝人がループを記録した時と同じ操作の列（n0 までが準備、残りが1周。カードは「#番号」で盤面の札に結ぶ。"*" は何でもよい札）、res.tag＝1周の得、by＝止められ方
  動き：bookStep（その番の計画の先頭）が、そろっている手順書を bookWorth（勝ち・相手の盾・除去・手札・ドローなどの重さ。ふつうに殴って勝てる時は0）で比べ、bookTimes の回数だけ回す。効果から始まる物（trg）は、その効果が始まった時に始める
  回している間は cpuOff() が真で、CPUの画面も人の画面と同じ自動送り・記録をする。知らない窓が出たら、任意なら断り、ほかはふつうのCPUの答え（40回まで）。止めるスイッチは dmlog_cpu_flags の book:0
  テスト tools/cpu-book-test.mjs。調べる時は cpu-run.mjs に V=1・EXTRA=1・FREE=1
- ループの盤面を作る所まで（2026-12-28。提案が入るまで動かない＝cpuFlags().bookin）：src/cpuBookPlan.js の bookPlan が、足りない部品の少ない手順書を1つ選び（あと near 枚まで。集め方＝KNOBS）、定石の部品（stand・spare・toss・mana）にして joPs に足す。
  だから残す・取る・立てる・先読みの寄せ方は cpuJoseki.js のまま。教わった方針が先。とどめの見える番・負けそうな番は、いつも通り
- その練習：src/cpuBookLearn.js（計算だけ）。同じ配りで「集めない」と4つの集め方を8回 → 良い物を1つ選び、新しい配り80組で確かめ、はっきり勝ち越した時だけ提案 kind "book"。相手は「いつも同じ1つ」と「いろいろ」を半分ずつ。そろった番・そろわない訳も残す
  デッキ：部品が全部ある環境デッキ（env-…）・本人のデッキ（my-…。端末の中だけ）・public/cpu-loop-decks.json（tools/selfplay/book-decks.mjs が部品を軸に作る。手順書を足したら打ち直す）
  アプリ：cpuBookBg.js の bookGame（自己対戦1組につき1試合。1回＝5試合の途中で閉じても続きから）。閉じている間：tools/selfplay/book-lib.mjs の learnBook（時間の1割）→ self-play.json の bookWon。テスト tools/book-learn-test.mjs
