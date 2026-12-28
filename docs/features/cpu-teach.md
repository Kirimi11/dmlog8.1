# CPUに教える（お手本・こみいった文・デッキの理解・コンボ・考え方・デッキごとの教え・メタ判断）

<!-- もとは CLAUDE.md の「DmLog メモ」。2026-12-19 に分けた。新しい仕組みを足したら、ここに1項目（1〜3行）で追記する。 -->
関係するファイル：src/cpuDemo.js・src/CpuDemo.jsx・src/cpuReason.js・src/cpuDeck.js・src/cpuCombo.js・src/cpuPrinciples.js・src/CpuLearn.jsx・src/cpuDeckTeach.js・src/CpuDeckTeach.jsx・src/cpuMeta.js。

- CPUに教える（実験）：①お手本モード：CPU対戦の上のバーの「お手本」で、CPUの番とブロックを人がCPUのかわりに操作する（CPUの iframe を前に出す。
  帯「お手本中」と「お手本をやめる」）。マナ・使う順・攻撃（相手）・攻撃しない・ブロックをログから読んで notes.demo に覚え（src/cpuDemo.js の classifyDemo・demoExOf。
  ふつうの例より強い w=2）、大事な判断は「どうして？」（理由のボタン・文・あとで。1ターン2つまで、残りはターンの終わりのまとめ）を聞く（src/CpuDemo.jsx、cpu.js の recordDemo・answerDemo・listDemos）。
  ②こみいった文（から・ので・なら・てから・次のターン）は src/cpuReason.js の readReason で節に分けて、予定・色・2枚目・切り札・条件つきのカード・方針・コンボ・考え方にし（cpu.js の learnReason。
  チャットで教える・質問の答え・お手本の理由で使う。isComplexReason）、読めない所は正直に言う。③デッキの理解：src/cpuDeck.js の analyzeDeck・understandDeck（役わり・マナカーブ・文明のターン・動き方・切り札のターン。
  直した所は dmlog_cpu_deckinfo にデッキの中身ごと）。チャットの「デッキ」で見る・直す。④コンボ：src/cpuCombo.js（ゴールと役わりのルート。
  記録の seq・お手本・教えた文・効果文の見込みから。手札で pickRoute がルートを選び、ログに「CPUのコンボ：…」）。
  ⑤ゲームの考え方：src/cpuPrinciples.js（試合のまとめ dmlog_cpu_games から考え方の強さを学ぶ。
  相手のタイプ別。チャットの「考え方」で見る・直す）。画面は src/CpuLearn.jsx。ふつうの考え方の直し（大事な1枚をマナに置かない・足りない文明を先に・負けるだけの攻撃をしない・ブロックの判断）は cpu.js の baseCharge・suicideAtk・blockEdge。
  テストは tools/cpu-demo-test.mjs・cpu-reason-test.mjs・cpu-deck-test.mjs・cpu-combo-test.mjs・cpu-princ-test.mjs（cpu-policy-test.mjs から動く）。
- デッキごとのCPUへの動き方（実験）：デッキ一覧の各デッキの「CPUへの動き方（このデッキ用）」（実験機能を開いた端末だけ。
  src/CpuDeckTeach.jsx。CPU対戦のチャットの「デッキ」にも同じ欄）で文を足す・見る・消す。文は src/cpuDeckTeach.js の teachDeck が一時の記録 TMP_KEY で teachCpu／learnReason（こみいった文）に読ませ、方針 pol・覚えた例 ex・役わり・使う予定のターン want・コンボを記録ではなく dmlog_cpu_deckinfo のそのデッキの teach に置く（消した id は teachDel。
  mergeDeckInfo でまとめる）。cpuDeck.js の deckTeachOf が中身6割以上同じデッキの teach を集め（CPU用に直したデッキでも効く）、understandDeck → deckCtx の pol・ex を cpu.js の polOf・exOf が足すので、CPUがそのデッキを使う時だけ効く。
  予定どおり使った時はCPUのログに「CPU：デッキに教えてもらったとおり、3ターン目に《A》を使う」。あいまいな文は欄の中で「こういう意味かな？」（answerDeckGuess、選んだ読み方は vlearn に）。
  デッキ欄で書いた考え方の文（「序盤はマナを伸ばすのが大事」など）は全体の考え方 dmlog_cpu_princ を変えず（teachDeck が前後で元にもどす）、teach の princ（{ k: { d, off } }）→ deckCtx の princ を cpuPrinciples.js の princFx が足す（このデッキだけ。
  チャットで書いた考え方は今までどおり全体）。予定のターンがあるカードは「マナに置いてもよいカード」に入れない。テストは tools/cpudeckteach-test.mjs。
- CPUのメタカードの判断（実験）：src/cpuMeta.js。classifyMeta で効果文から「何を止めるカードか」（呪文・踏み倒し・手札以外から出す・出た時・墓地・マナから・ドロー・手札に加える・S・トリガー・召喚・攻撃・速攻・ブロッカー・多色/単色/文明・GR・超次元）と強さ（そのターンだけ・コスト増・コストN以下は弱め）を読み、usesOf・oppUsage で相手のカード（見えたカード＋デッキの読み predictType の記録のデッキリスト。
  確からしさで重み）が各動きをどれくらい使うか（0〜1）を出し、刺さり度＝強さ×使用度（metaHits。0.35以上で刺さる）。
  SoloPlay.jsx の cpuCtx が ctx.meta を作り（metaFromGame）、pickUse（metaUseFx：早めに）・rankCharge（metaChargeFx：マナに置かない。
  刺さらないメタだけのカードは少し置きやすく）・makePlan（metaRole・metaWant）に効く。刺さるメタが手札に2枚以上：効果が重なるカード（コスト増・パワー低下。
  classifyMeta の stack）は2枚とも残して出し（metaChargeFx が重なった分を打ち消す・計画では切り札と同じ扱い）、重ならないカードは今までどおり1枚はマナでよい。
  マナ2枚以下でほかにマナに置けるカードがなければマナ優先。教えた方針・覚えた例があるカードには効かせない（metaTaught）。
  ログ「CPUの判断：相手は呪文が多いので《X》を先に出す」（1回の対戦でカードごとに1回）、今の判断は dmlog_cpu_meta（一時データ。
  書き出しに入れない）に残し、チャットの「このメタは刺さる？」「なぜ《X》を出した？」に metaAnswer が答え（cpu.js の askAboutCpu）、チャットの「デッキ」にメタカードと刺さり度（CpuLearn.jsx の MetaList）。
  テストは node tools/cpu-meta-test.mjs。
- **12-28 から：会話は Gemini だけが考える**。答えられない時は「返事待ち」（チャットの行の hold:{at,why,n,bad}）にして、返事も教えも作らない。流れ：talkCpu／talkAnswer／talkDeck → 行に wait → drain（1つずつ順番・5つまでまとめる）→ think（talkPrompt か talkManyPrompt）→ settle（覚える・やめる・提案）。だめなら hold。自動で聞き直すのは 30秒・2分・10分・30分あけて、回数切れなら回数が戻ってから。理由の文は HOLD_WHY。下の「控え」の説明は tools/local-talk.mjs（テスト用）の話
- 教えを考える会話（2026-12-24）：チャットの「教える」・質問への自由な答え・振り返り・デッキの「CPUへの動き方」は、Gemini が主役で考える（src/cpuTalk.js の talkCpu・talkAnswer・talkTurn・talkDeck。1つの言葉に1回）。
  渡すもの：場面の盤面・カードの文・候補と勝率・会話・今までの教え・本人が前から頼んでいる考え方と裁定（src/cpuThink.js の HOUSE・RULINGS。新しい頼みごとはここにも足す）。モデルは gemini.js の GEMINI_THINK_MODELS（どれも無料の枠）。
  教えは { goal, why, when, except, cond, not, lean } の形で notes.les に置き、leanOf が場面の合い具合で「寄せる点」にする。使えない時は localTalk（dissect・readLocal）、それでも読めない所だけ今までの teachCpu・learnReason。
- 教えと先読み（2026-12-24）：前は教えが関係する判断で先読みを止めていた（rlGate）。今は「絶対・必ず」と言われた教えとそのターンに使う予定のカードの時だけ止め（teachHard）、ほかは teachPrior の点×TEACH_W（0.1）を試し打ちの勝率に足して選ぶ（weighTaught。SoloPlay の lookPick）。
- 作戦：振り返りの最後のターンの「次の作戦を考える」（thinkPlan）→「改善の提案」（kind "think"）→ 入れたらそのデッキの時だけ効く（les の deck・from:"plan"）。
- 前に教わったことの見直し：src/cpuRecheck.js（dmlog_cpu_recheck。持ち主の端末でチャットを開いた時に1回だけ、20件ずつ）。わかったものは「改善の提案」、残りは「あとで答える」で1件ずつ聞く。テストは tools/cpu-think-test.mjs、教えた時の強さは TEACH=ファイル node tools/cpu-rl/look-eval.mjs（GATE=1 で前の動き）。
