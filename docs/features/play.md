# 一人回し・対戦の盤面と効果処理の個別メモ

<!-- もとは CLAUDE.md の「DmLog メモ」。2026-12-19 に分けた。新しい仕組みを足したら、ここに1項目（1〜3行）で追記する。 -->
盤面の操作と、個別の効果処理（オーラ・各ブレイクの前に・サーチの公開・攻撃の流れ・革命チェンジ・マグナム・メラベンチャー）。ルールそのものは docs/rules-notes.md。関係するファイル：src/SoloPlay.jsx・src/effects.js・src/fx/。

- 一人回し・対戦の盤面：「使う」欄は置かない（使用中のカードがあるときだけ出す）。手札・マナ・墓地・シールドのカードをバトルゾーンへ動かすと「使う」と同じ（useAny：召喚・詠唱・ツインパクトは選ぶ）。動かしているカードは指の位置にそのまま出す。
- オーラ（総合ルール 310）：オーラはバトルゾーンに置き、カードの aura に付いているクリーチャーのidを持つ（付いているクリーチャーの右に小さく重ねて表示。対戦の送りは au）。使うと付ける手順（fx の k:"aura"：GRクリーチャーに付ける・GR召喚して付ける・ギガ）。付いたオーラのパワー・能力・「これを付けた（クリーチャーに付けた）時」の読み取りは src/fx/aura.js、離れた時の行き先（310.8）は SoloPlay.jsx の place。メモは docs/rules-notes.md の「オーラ」。
- 「各ブレイクの前に」（芸魔王将 カクメイジンの呪文・ボルシャック・ライダーのメクレイド・ドラゴン/マスター・ブレイカーなど）：ブレイクするシールドを決めてから能力をすべて解決し、そのあと決めたシールドをブレイク（src/fx/breakcast.js、読み取りは fx/s4.js の s4PreBreak）。対戦は守る側がブロックしないと決めたら brkq（シールドを決めた）→ 攻撃側が解決して brkgo → 守る側がブレイク。決めたシールドがすべてなくなったら攻撃は中止。テストは tools/breakcast-test.mjs。メモは docs/rules-notes.md。
- サーチで手札に加えるカードを見せる：山札など非公開のゾーンから条件つき（種族・文明・コストなど）で手札に加える時と、文に「相手に見せてから」とある時は、相手に見せる（src/fx/reveal.js の revealToHand。
  条件なしの《クリスタル・メモリー》などは見せない。公式Q&A 44099）。fxDo の pick・runStep の all でログに「（相手に見せた）」、盤面の rv（hand: 1）で相手の画面に「相手が《〇〇》で手札に加えたカード（公開）」（山札の公開と同じ「確認した」の画面）。
  見せたカードは rva で送り、CPUの見えたカード（predictType・seenOfSnap）にも入れる（CPUのログに「CPUが見たカード：相手が《〇〇》で手札に加えた《X》」、確かめる用 window.__dmlogCpuRv）。
  見せたカードはログで名前を隠さない（vsMask）。手で処理の文でも条件つきのサーチなら「相手に見せて手札へ」ボタン（manualShows）。
  テストは tools/reveal-test.mjs。メモは docs/rules-notes.md。
- 見せたカードの「確認した」は処理中（2026-12-21 ユーザーの依頼。src/fx/rvwait.js・tools/rvwait-test.mjs）：見せられた側は処理パネルがあっても確認の画面を先に出し、押すまで自分の効果の続き（oppwait の sq「rvo:番号」）と次の行動（actLocalBusy）を止める。
- 12-23 ユーザーの依頼：見せた側が確認を待つのは、回収したカードを見せるだけ（markHandRv の rv.hand。ジョジョジョ・ジョーカーズなど）の時だけ。山札の上を表向きにして処理が続くもの（markReveal。キング・ザ・スロットン7 など、山札の公開はすべてこちら）は待たずに処理し、相手の確認の画面にカードごとの今の場所（rvWhere）と公開後の処理（rvLog）を出す。
  確認した番号は盤面の rvs で送り、見せた側は rvs が届くまで効果の続き（「rvm:番号」）と次の行動（actOppBusy）を止める。rvs を送らない古い画面には待たない。5分で打ち切り。CPU は data-rvok を最初に押す。
- 対戦の攻撃：守る側はブレイク後、S・トリガーなどの処理が終わったら trigdone を送り、攻撃側の「攻撃の終わり」（atkEnd）はそれを待つ（atkres の trig）。勝負がついたら処理中・待機中の効果は片づける（vsFinish）。ログは「画像で保存」（logVideo.js の renderLogImages。長いと何枚かに分ける）。
- 革命チェンジ・ファイナル革命（担当 frev）：入れ替わったクリーチャーで同じ攻撃を続ける（change の終わりで STAT_CACHE を消す：前は攻撃のパワーが送れず「バトルは手で処理」）。
  ドギラゴン逆の極限ファイナル革命は effects.js の nolose＋oppstay（tmp の oppStay＝相手のカードの効果では離れない。
  place は相手の効果の時だけ残し、バトルに負けた破壊 bl は防がない）。スレイヤーは keywordsOf で読み、攻撃のバトル（vsBattle・atkres の atkSl）と効果のバトル（fxDo の oact battle）で働く。
  ドギラゴン悪の多色が出た時のバトルは「そうしたら、」つきでも読む。相手の地封龍 ギャイアで革命チェンジが失敗した時はログに理由（qa4RevWhy）。
  使えるかの判定は src/fx/atkSwap.js（担当 revswap）：s.atk.oid＝攻撃を始めたクリーチャー、s.atk.sw＝革命チェンジ・Jチェンジで別のクリーチャーに入れ替わった印。
  入れ替わった後・攻撃を始めたクリーチャーが離れた後（自分の能力でも）は侵略・革命チェンジ・Jチェンジを出さない。条件は oid と今の攻撃クリーチャーの両方で見る。
  ブレイクするシールドは、効果の処理・相手の処理・使える宣言が残る間は選べない（「使わない」で s.atk.nodecl）。
  極限ファイナル革命は召喚して出た時も使う（doUse の frE）。負けない効果が切れた次の自分のターンのはじめに山札0枚なら負け（山札切れの確認の deps に st.turn）。
  テストは tools/finalrev-test.mjs。メモは docs/rules-notes.md の「ファイナル革命」。
- 「マナをタップせずに出した・唱えた時」のメタ（担当 magnum）：《百発人形マグナム》《早撃人形マグナム》は src/fx/magnum.js（magnumOf・magPaidOf・magnumHits・magnumSteps）。
  出した（唱えた）側の画面で処理：place が s.magIn に入れ（doUse で払ったカードは magPaidRef で除く）→ change の終わりの magEffs、呪文は castWatch。
  自分と相手（対戦の盤面）のマグナムを見て、相手のものは oppfx・forOpp（必ず選ぶ）。呪文の「〜あれば、この呪文を[水/闇/火(4)]支払って唱えてもよい」は fx/s6.js の s6AltPay（呪文にも）→ altOptions。
  CPUも安ければその代わりのコストで使う（cpuTick の cheapAlt・r.altWant）。相手のターンにS・トリガーで出した時は、相手（ターン・プレイヤー）のマグナムを「出た時」より先に（useTrigger の magHoldRef。
  公式Q&A 40280）。マナ爆誕0 だけ働く（マナ爆誕Nはマナを払う）。テストは tools/magnum-test.mjs。
- 手札を捨てる時の置き換え（マッドネス）は、「相手のターン中に」などターンの条件に合わなければ選ばせずに墓地へ（fx/handes2.js の h2TurnOk。自分のターンに炎氷渦で《メテオキャノン・ドラゴン》などを捨てると、前は選ばせて手札に残っていた）。選ぶ画面で「選ばない」でも墓地へ（h2AskSteps の最後の h2go）。メモは docs/rules-notes.md。
- 「このターンの終わりに、それらを山札の下に置き、こうして下に置いたクリーチャー1体につき引く」（メラベンチャー・ザ・ジョニーなど。
  担当 mera）：予約は各カードの eot（1体ずつの効果で、置けた時だけ引く ifPrev）。バトルゾーンを離れたら eot を消し（place。
  戻ってきても新しいカード）、ターンの終わりにもうバトルゾーンにないカードは置かず「引く」も飛ばす（runSteps の eotChk。
  前は《Dr.富士山ッピング》で手札に戻したカードを手札から山札の下へ動かして引いていた）。アビスラッシュも手札などから動かさない。
  効果で予約した「それら」（fxa の later）は出た番号 c.ent で出直したカードを除く（fxaLater の ment）。
  テストは tools/mera-test.mjs。
- 「これが進化クリーチャーなら、自分のクリーチャーすべてに「スピードアタッカー」を与え、それらはすべてブロックされない」（《邪龍 ジャジーブラッド》。
  担当 jazzy）：条件「これが（NEO）進化クリーチャーなら」はバトルゾーンのいまの状態で見る（fx/neosick.js の evoCondNow を ifOk の ref self で。
  G-NEO・NEOは下にカードがある間だけ。前は種類の文字に「進化」がないので効かなかった）。「それらはすべてブロックされない」は fx/s3.js の bodyOf が kws に入れ、攻撃の送り ak で相手のブロックを止める。
  出た時の「そのクリーチャー以下のコストの相手のクリーチャーを破壊」は effects.js の oact maxPick（fxDo が直前に選んだカードのコストを lastCost に。
  戻らなくてもそのコスト：公式Q&A 46508）。CPUは「ブロックされない」クリーチャーなら相手のブロッカーを気にせず攻撃する（cpuTick の ctxOf）。
  テストは tools/jazzy-test.mjs。
- 2026-12-19 見た目の作り直し：手札は扇形をやめてまっすぐ並べる（端が切れない）。盤面の色は自分＝紺（ME_TINT）・相手＝くすんだ赤（OPP_TINT）。マナ・墓地・山札は同じ形の札（角8px）。下のボタンは高さ42px以上、ターン終了は紺に金の下線。ターンの帯は1.6秒。
- 2026-12-20 デュエル配色（isGameTheme）のとき：押すボタンは光る青のグラデーション、ターン終了・次のターンへは丸い形に金のふちと光、バトルゾーンの真ん中に薄い輪、自分の色は水色・相手は赤。
- 2026-12-20 見分けやすさ：効果でマナ・バトルのカードを選ぶ画面と、マナ・バトルの一覧では、タップ中は横向き＋暗く「タップ中」、アンタップは縦向きで緑の「アンタップ」、上に「アンタップ◯枚／タップ中◯枚」（TapWrap・TapTag・TapCount）。シールドを選ぶ画面・シールドの一覧には印（EXライフ・見た・追加・束・表向き、shieldTags）。効果で見たシールドは card.peekd（ゾーンを移ると消える）で、盤面に「見」の印、選ぶ画面では表を見せる。選べるカードは水色の点線の枠。
- 2026-12-20 バトルゾーン：カードは下限（縦画面56px・横画面50px）より小さくせず、入らない分は折り返して2段に。相手のバトルゾーンのカードは ow+8 に大きく。
- 2026-12-20 ブレイク：相手プレイヤーへの攻撃中は、相手のシールドを大きく（30px）して、ブレイクするシールドに照準と順番（選ばない分は左から）。攻撃の画面の選択は「あと◯つ」と順番の印。相手のシールドが減った瞬間に「BREAK」の演出（0.9秒）。
- 進化元のゾーン（担当 evozone・src/fx/evozone.js・tools/evozone-test.mjs）：墓地・マナ・手札・シールド進化は evoInfo の from、S-NEO進化（墓地）は froms＝バトルゾーンか墓地（アビスラブ＝ジャシン帝。公式Q&A 47944）。候補は evoPoolOf、「3体まで」は upTo。
  山札（デッキ）進化は手札から召喚＝doUse、効果・手で出す＝evoAsk→evoDeckAsk（表向きがクリーチャーでなければ出せない・「手札に戻す」なら手札へ）。CPU は進化元が足りない進化クリーチャーを使わない（801.1）。
- 見やすさの印（12-24）：計算は src/markText.js、部品は src/PlayMarks.jsx。自動で決めた所では `autoNote(何を, [選んだ名前], [候補])` を呼ぶと、次の操作のログの行に付く。「かわりに」を含む flash は帯（replN）で出る。
- CPU対戦の「続きから」（2026-12-24・src/cpuKeep.js・src/CpuResume.jsx）：SoloPlay の中の useState・useRef・useEffect・setTimeout・setInterval は、CPU対戦の画面（自分とCPU）だけ控えつき（useKeep）。
  状態を足す時は何もしなくてよい（順番で控える）。画面の大きさ・一時の知らせなど戻さない物は2つ目に NK。何かを待つ長いタイマー・見張りは3つ目に印（["名前", 中身…]。続きから始める時に同じ名前で始め直す表は SoloPlay の keep.boot の useEffect。始め直さなくてよいものは ["-"]）。印のないタイマーが残っている間は覚えない。
  相手を待つ時間は Date.now() ではなく waitNow()、長い待ちは waitLong()（CPU対戦では、触っていない間・閉じていた間を数えない）。確かめる道具：node tools/headless/resume.mjs [試合数] [種] [写す回数]（LOOK=1 先読みあり・IDLE=20 手を20分ずつ止める・W=0〜2 写す場面）。
  アプリを新しくしても続けられる（12-25）：状態は名前で覚える（tools/keep-names.mjs が SoloPlay.jsx から並びを作り、vite.config.js の __KEEP_NAMES__ で入る。形は `  const [名前, set名前] = useState(`・`  const 名前 = useRef(` を1行に1つ。崩すと名前で覚えず、版が同じ時だけ続けられる）。版が変わった時は、効果も攻撃も動いていなかった所（SAFE）から。状態の意味を変えて前の対戦が合わなくなる時だけ cpuKeep.js の KEEP_FMT を1つ増やす。テスト cpu-resume・cpu-resume2（NV=1 node tools/headless/resume.mjs で新しい版の形）。
- CPU対戦のリプレイ（2026-12-24・src/cpuReplay.js・src/CpuReplay.jsx・CpuReplayBtn.jsx）：useKeep の入れ物に置いた keep.hist（操作の記録）と keep.pw（盤面→パワー）を読むだけで、対戦には何も書かない。盤面に新しい置き場を足した時は cpuReplay.js の ZN の最後に足す（途中に入れると前のリプレイがずれる）。テスト tools/cpu-replay-test.mjs
- CPUが効果で選んだ物と理由（2026-12-28・src/cpuPick.js・reviewDetail.js・ReviewBoard.jsx）：keep.pk にためてリプレイの pk に残し、振り返りで見せる。CPUの選ぶ所からは why(by, 候補と点) で渡す。テスト tools/review-detail-test.mjs
  リプレイの「これは変」（src/cpuOdd.js）：CPUの手を、その前の盤面ごと練習問題（tools/headless/scenes.json）と同じ形で端末に残し、「あとで答える」に質問を入れる。答えるまで何も覚えない。端末の外へは「書き出す」を押した時だけ。
  人との対戦のリプレイ（12-25）：相手の側は届いた盤面（vsSnapOf）と操作の文だけから書く（cpuReplay.js の SnapSide）。相手の手札・裏のシールド、自分の裏のシールドの中身は書かない。決着か3時間後まで一覧に出さない。テスト tools/vs-replay-test.mjs（SENT=1 REPO=前のソース で、送り合う内容を前の版と比べる）。
- 相手の選択待ち（12-25）：待つ種類は turnwait.js の ACK_T。人との対戦は、選んでいる側が poll に bz=1（5秒に1回・印は12秒残る）、待つ側が w=1 → 返事の live。live の間は「待たずに進める」を5分まで出さず、自動でも進まない（oppLive・ackKeep・forceMs）。
- 残りを戻す順番（rest）は、相手の確認中（rvm）に先に決められる：手順の ordOk に順番を入れ、確認が終わると見張りが戻す。CPUの側は前と同じ（oppwait）。
- 見に行く間（12-27・src/vsPace.js）：動きがある間は0.9秒、止まると2秒まで（自分の番で何もしていない時は4秒まで、対戦の外は5秒まで）。返事は版（m・v）が変わった時だけ中身を読む。止まっていた後の動きはじめは、途中の盤面を pv で付けて送り、受け取る側（versus.js の vsPoll）が順に見せる。新しく「相手に何かを送る」所を作る時は vsActed() を呼ぶ。相手が先に何かを送ってくる仕組みを、自分の番に足す時は vsPaceRef の calm を見直す。くわしくは docs/reports/less-poll.md
- 2画面の点検の土台：tools/pvp/two.mjs（仮の時計・通信を切れる）。
- 効果をためるループ（12-25）：src/loopStock.js（判定）・src/LoopStockUI.jsx（画面）・SoloPlay の bulkStart／bulkStep（2回本物で使って同じなら残りをまとめる）。確認は node tools/loop-stock-test.mjs と loop-stock-real-test.mjs（本物のカード）、数字のまとめ宣言と破棄は num-bulk-test.mjs。1周の手順を覚えて回す（すぐ回す・途中まで・マクロ・1周ずつ）は src/loopMacro.js・src/LoopMacroUI.jsx・SoloPlay の macOp／macStep、確認は loop-macro-test.mjs。
- 決めた盤面から始める対戦（12-26・src/startScene.js）：場面（名前と置き場だけの軽い形）→ buildSide が SoloPlay の盤面にして、change を通さずに置く（「出た時」などは働かない）。自分の画面は prop scene、CPUの画面は job.scene。入れ物は SceneHost.jsx（どこからでも sceneGo.js の openScene で開く）、並べる画面は BoardEdit.jsx。リプレイは「落ち着いた手」（calmAt）からだけ始める。テスト tools/start-scene-test.mjs（ONLY=番号 ALL=手の数 で広く見る）
- カードの行き先の枠（12-28・src/splitPlan.js・SplitView.jsx）：選ぶ画面に、行き先の枠とカードごとの札を出す。まとめて分けられる手順（planOf）は、決めた後に splRun が1つずつ fxDo で進める。新しい行き先を足す時は destOf に名前・題名の言葉・色を書く。
- 墓地が空だと何も起きない効果（12-28）：`src/fx/emptyGrave.js` の `graveDead` が、手順が全部「墓地のカードを動かすだけ」で墓地が空かを見る（知らない手順・続き・山札のシャッフルが1つでもあれば残す）。待機中が全部そうなったら SoloPlay の `graveAsk`→`graveDrop` が聞かずに片づけ、記録に1行。相手の墓地を見るので、対戦では0.5秒おいて盤面が届いてから。テスト emptygrave-test、場面 s-egrave。
