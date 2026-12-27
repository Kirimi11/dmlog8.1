# CPUの質問・チャット・指示

<!-- もとは CLAUDE.md の「DmLog メモ」。2026-12-19 に分けた。新しい仕組みを足したら、ここに1項目（1〜3行）で追記する。 -->
CPUが質問する・チャットで教える・指示を読む部分。関係するファイル：src/CpuChat.jsx・src/cpuAsk*.js・src/cpuAnswer.js・src/cpuPolicy.js・src/cpuVague.js・src/cpuPlan.js・src/cpuRecall.js・src/cpuLater.js・src/cpuOrder.js。

- CPUの質問（実験）：CPU対戦中・対戦後、CPUがわからなかった所（はじめて使ったカードの役わり・いつも使うカードをマナに置いた理由・攻撃しなかった理由・CPUが手で処理した効果・デッキのタイプ・CPUの動きの感想）と、CPU自身のプレー（マナに置いたカード・使ったタイミング・攻撃・相手のデッキの読み）を質問し、上のバー（待合画面は右上）の「チャット」で答える。
  質問がなくても、チャットからCPUに動き方を教えられる（cpu.js の teachCpu：文の中のカード名と言葉から、マナに置く・早めに使う・切り札・守り・攻め方などを覚える）。
  同じ質問は一度だけで、数の制限はないが、似た質問（同じ種類。マナの質問はカードの特徴ごと）を続けて聞きすぎたら・同じような答えや「さっきと一緒」「他の手札次第」が続いたら（CPUが「もうわかったからしばらく聞かないね」と言う）・質問の「似た質問はしばらく聞かない」を押したら、その種類を何回かの対戦のあいだ聞かず、そのあとは1回の対戦に1つだけ聞く（src/cpuAskLimit.js。
  プロフィールの notes.ask に置き、読み込みは終わりが遅いほうを残す。「覚えたこと」の「しばらく聞かない質問」の「また聞く」で戻す。
  テストは tools/cpu-ask-limit-test.mjs）（src/CpuChat.jsx、質問と答えの反映は cpu.js の askCpu・answerCpu、プロフィールの notes）。
  答えは pickUse・pickCharge・aggression に効く。覚えたことで答えられる質問は聞かない（src/cpuAskKnown.js の askKnown：マナの質問は覚えた例 exFx で候補が決まる・「どれでもいい」と答えた候補・同じ答えが2回、役わりは答えたカードと同じ特徴のカード、タイミング・攻撃は例か条件に合う方針、デッキの読みは「合ってる」と言われた読み。
  答えは notes.ask.k に残す。聞かなかったときは1回の対戦に1回だけチャットに kind "info" の「前に教えてもらったから、今回は聞かずに動いたよ」。
  マナの質問は新しいカードの場面でなければ1回の対戦に1つまで＝askGate の ASK_ONCE。止める・上限の設定のほうが先に効く）。
  カード名のない考え方（「序盤はマナを伸ばす」「相手のシールドが2枚以下なら全員で攻撃」など）は src/cpuPolicy.js の parsePolicy で条件（ターン・手札・マナ・シールド・ブロッカー・打点など）と行動に分けて notes.policy に覚え（読めない文は notes.memo）、cpuTick の cpuCtx の盤面で条件を満たすときだけ policyFx で効く。
  答えの文は src/cpuAnswer.js の readAnswer でカード名・理由（色が必要・使わない・同じカードが多い・残す・組み合わせ・切り札・守り・早め/あとで）・条件（ターン・相手のデッキのタイプ otype など）・強さ（いつも・ときどき・なるべく）に分け、カードの話は「覚えた例」（notes.ex：場面 sit・カードの特徴 card〔文明・コスト・種類・種族・役わり〕・判断 v・元の文。
  gen で「マナにない文明のカード」「重なっているカード」「除去カード全部」などに広げる）に、ほかは方針にして、CPUは「わかった：〜」「似たカードにも広げるね：〜」と返す（読めない所は正直に言ってメモ）。
  pickCharge・pickUse・aggression は exFx で、候補のカードと今の盤面が例に似ているほど強く効かせる（同じカードがいちばん強く、似ていないカードには効かない）。
  CPUがマナに置いたときは、考えた候補（rankCharge の上位4枚。CPUの画面が dmlog_cpu_cand に残す）を「この中から選んだよ。
  どれが正しかった？」と聞き、候補のボタン・「どれでもいい」・文で答える（optsOf）。自分のマナの質問にも、CPUならどれを置いたかを出す。
  チャットの「覚えたこと」で一覧・消す（listTaught・forgetTaught。覚えた例も）。ふだんの言い方・あいまいな言い方（「焦らないで」「ガンガン」「手札を大事に」「ブロッカー残して」「とどめは確実に」「ビートダウンだから」、ひらがな・打ちまちがい・いくつもまぜた文も）は src/cpuVague.js（fixWords でゆれをそろえ、SURE で方針に。
  条件がなければ決まりの条件：マナを伸ばす＝序盤、全員で攻撃＝とどめをさせる時・相手のシールド2枚以下。「いつも」ならつけない）で parsePolicy が先に読み、まだあいまいな文は GUESS で2〜3個の読み方を出して、チャットに kind "guess" の「こういう意味かな？」（ボタン＋「どれでもない」。
  cpu.js の answerGuess）で選んでもらう。選んだ読み方は「すべての対戦」の notes.vlearn に覚え、同じ文は次から聞かない（何もわからない文だけメモ）。
  返事は「わかった！こうするね：・序盤（3ターン目まで）なら、マナを伸ばす」のように使う決まりを出す。先読みの計画は src/cpuPlan.js の makePlan（手札・マナの数と文明から2〜3ターン先まで、どのターンに何を使うか・何をマナに置くか。
  切り札・組み合わせ combo を見て、前の計画に近いものを選ぶ）：cpuTick がターンのはじめと手札が変わった時に立て、ログに「CPUの計画：…」、dmlog_cpu_plan に残し（チャットの「どう動く予定？」＝ planAnswer）、rankCharge・pickUse に ctx.plan で効く。
  ふだんは中くらいの強さで、「先を考えて」「計画的に」などの方針 plan で強める。テストは node tools/cpu-policy-test.mjs（tools/cpu-answer-test.mjs・cpu-vague-test.mjs・cpu-plan-test.mjs も動かす）。
  チャットで「？」「どう」「何」などがある文はCPUへの質問として、覚えていること（前の答え notes.free を日付つきで引用・覚えた例・考え方・役わり・マナに置いた数/使った数）から答え（src/cpuRecall.js の isCpuQuestion・recallAnswer、cpu.js の askAboutCpu。
  チャットに kind "query" で残す。「覚えていることを聞く」のボタンは recallButtons）、ほかは teachCpu で教える。
  答えなかった質問（飛ばした・似た質問を止めた・チャットを閉じた・次の質問が来た）はチャットの「あとで答える」にためる（src/cpuLater.js。
  記録の notes.later。答えた・消したものは done をつけて残し、読み込みは importMerge.js の mergeCpuProfile で mergeLater：質問の id ごとに1つ。
  同じ質問 qk はためたものとも一度だけ。しばらく聞かない種類は印をつけて残す。cpu.js の stockLater・listLater・answerLater・dropLater。
  テストは tools/cpu-recall-test.mjs）。CPUと対戦を始めるまでは、うしろに一人回しの盤面を出さず無地の背景（SoloPlay.jsx の cpuStart && !vs）。
  チャットの下の「CPUへの指示」（教える・覚えていることを聞く・CPUへの指示の切りかえ）では、質問の設定（「この質問はもう聞かないで」＝その種類をずっと止める by "off"・「マナの質問はしばらくいい」・「質問は1回の対戦で3つまで」＝notes.ask.cap・「質問の数の制限はなし」・「質問をまた聞いて」）を src/cpuOrder.js の parseAskOrder で読み（質問に答えるときに打っても指示として読む）、ほかの文（動き方・カード）は teachCpu で読んで、「わかった：〜」と読めなかった所を返す（cpu.js の orderCpu・isAskOrder。
  質問の設定はすべての記録に置き、askCpu は「すべての対戦」の記録の設定も見る）。指示は「すべての対戦」の notes.order に残し、「覚えたこと」の「CPUへの指示（質問の設定）」で消すと設定も元にもどす（forgetTaught）。
  読み込みは mergeTaught（id ごと）と mergeAsk（cap は新しいほう）。テストは tools/cpu-ask-limit-test.mjs。
  質問モード（オン・オフ）：チャット上部と準備画面の①に同じスイッチ（CpuChat.jsx の AskModeSwitch）。
  設定は notes.ask.off（{ v, at }。cpuAskLimit.js の askIsOff・askSetOff、cpu.js の isAskOff・setAskOff。
  読み込みは mergeAsk で新しいほう）。オフのとき askCpu は何も聞かず「あとで答える」にもためず「聞かずに動いたよ」も出さない、お手本の「どうして？」とまとめも出さない（教える・覚えていることを聞く・CPUへの指示・あとで答えるは使える）。
  チャットの「質問モードオフ／オン」「質問しないで」（前は上限0だった）でも切りかわり、「質問をまた聞いて」でオンにもどる。
- カード名のない教え方（担当 cpurl。cpuPolicy.js の readAttrs・attrMatch）：「火文明のカードはマナに置かない」「4コスト以下のクリーチャーを先に出す」「ジョーカーズのクリーチャーを優先」「ドローの呪文は手札が少ない時に使う」を方針 attr（f＝文明・コスト・種族・種類・効果の種類、v＝pre/avoid/mana/nomana）に、「相手のブロッカーを先に除去」を方針 tgt（効果で選ぶ相手。SoloPlay の相手を選ぶ所で +6）に読む。rankCharge・pickUse に効き、合うカードがあれば AI・先読みは使わない（rlGate）。抽象的な言い方（テンポ・リソース・展開・相手の嫌がること・相手の動きを見て）は cpuVague.js の SURE。それでも読めない文は Gemini で方針に言いかえ（cpuTeachAi.js。決まりの中の条件・行動だけ受け取る。チャットは aiFillChat、デッキの教えは aiFillDeck）、返事に「Gemini でこう読んだよ」を足す。動きに使えていない教えはデッキの欄に赤字で出す。テストは tools/cpu-teach2-test.mjs。
- 教えの意図（2026-12-22。担当 cpurl）：判断のしかたの教えは atk judge（cpu.js atkMerit：殴る得と損。aggression は judge のとき 0.1、SoloPlay の覚えた攻撃回数も使わない）。cpuPolicy.js の EXAMPLE（「など」は例）・JUDGE・CORRECT（言い直し→ teachCpu が直前の教えの同じ種類の決まりを消す）・食いちがう決まりの整理。Gemini の読み直し cpuTeachAi.js の aiUnderstand（会話・今の決まり・intent・replace・sure/ask）→ cpu.js aiUnderstandChat、覚えていることの答え aiRecall → aiRecallChat。デッキの画面のタイル「CPUとチャット」（BattleRecord.jsx の cpuchat）。
- 対戦後の振り返り（2026-12-22。担当 cpurl）：src/cpuReview.js（reviewNote は SoloPlay の trace から CPU の画面で、reviewFinish はあなたの画面で）・src/CpuReview.jsx（盤面 Board・ReviewSwitch）・cpu.js の discussTurn／explainTurn／stockReview／dropAllLater／dropManyLater／answerManyLater。振り返りはチャットとは別の画面 ReviewScreen（BattleRecord.jsx のタイル review）。cpuReview.js の markReview・dropReviews・dropAllReviews、cpu.js の answerReviews。
- チャットの画面の形（2026-12-26 ユーザー指示「ごちゃごちゃしてて使いにくい」）：src/ChatKit.jsx（ChatSheet・Bubble・Chips・InputNote・ChatInput・Toggle）が、CPUとチャット・振り返り・CPUと構築する の共通の形。上は題と「…」と×とタブだけ、下は「例」と入力欄だけ。たまにしか使わない物（質問のスイッチ・すべてあとで答える・履歴を消す・まとめて選ぶ・振り返りのオンオフ・次の作戦）は「…」、例文は「例」、答えのボタンは質問のすぐ下。新しい操作を足す時は、上や下に並べずこのどれかに入れる。「教える・聞く・指示」の切りかえはなく、文から読み分ける
- 知らない用語の聞き返し：チャットの行の `askw` に聞いた言葉を残し、次の言葉を答えとして読む（meaningOf）。覚えたら元の文を読み直す。意味は notes.words だけに置き、動きの決まりにしない
- 教えた言葉を動きに届ける（2026-12-27。src/cpuReach.js）：言葉の説明は notes.words（cpu.js の addWords・loadWords）、短い返事・「なんで〜しなかったの？」・損得の比べ・「このターンは」は readReach が、振り返りのターン（前後1ターン）の教えにする。たずねる形は「改善の提案」へ。教えには pos（教えた時の盤面）を残す。
  前の教えの読み直しは cpuRecheck.js の findReach・runReach（鍵 reach:。元の教えは「入れる」まで消さない）。寄せ方 hyper＝ハイパー化（SoloPlay の hyperStep。教えがある時だけ動く）。試験は tools/cpu-reach-test.mjs・cpu-hyper-test.mjs
