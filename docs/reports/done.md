# 終わった作業のまとめ（新しい順・1件1〜2行）
作業を始める時はまずここを読む。過去のログ・deploy-history・古いメモは、ここで分からない時だけ開く。
古い行は短くまとめ直してよい。

## 急ぎの直し：ツインパクトの片面だけが条件に合うカード（2027-01-02・枝 claude/wozrek-twin＝main 7c9b443d の上・wozrek-twin.md）
- ユーザー報告：《ウォズレックの審問》で呪文側だけがコスト3以下のツインパクトを捨てさせられない。相手の手札を選ぶ画面が matchFilter にゾーンを渡さず、上の面のコストだけを見ていた
- バトルゾーン以外のカードを条件で見る時は matchOff(f, c, ゾーン)（effects.js）を使う。どちらかの面が合えばよく、種類と文明・コストが両方ある時は1つの面で全部満たす（Q&A 40408・39423）。《チェンジザ》《コアゲ》《シウバ》《究極・チャージャー》なども直した。場面 s-wozrek
- 場面の「end: () => true」は何も確かめていない。s-cst9 の 40408 はカード名も違っていて、この不具合を見のがしていた
- 残り：自分の墓地・マナから「闇のクリーチャーを手札に」などは、文明が呪文側だけでも選べてしまう（出す時は面ごとに見ている。SoloPlay の pick の ok）

## 見回り6回目：S・トリガー・プラスの条件・進化Ω・文と処理のくらべ（12-30 夜・枝 claude/patrol-1231）
- S・トリガー・プラスの条件は宣言した時に決まる（43058）。相手のターンに待つ能力は、相手側の新しい「破壊された時」などを先に終える（49151）。進化Ωなどで《ヨミノ晴明R》がいる時、CPUの場の進化元は相手が選ぶ（43336）
- 文と処理の食い違い6枚：《アクミ団の悪獄Go！》《偽りの星夜 ジューン・ブライド》《タイフン＝フインタ》《破線の悪魔龍 キルビリー》《勇者ベッカムZ》《死神戦鬼ベル・ヘル・デ・バラン》
- 新しい道具：tools/qa の outcome・silent・decline・textnum・watch。使用量の節約で途中で止めた。残りと再開の場所は patrol-1231.md の終わり

## 見回り5回目：かわりの効果が2つ重なる時・場面のなかったカード（12-30 朝・枝 claude/patrol-1230b＝main b6fc3953 の上・まだ公開していない・patrol-1230b.md）
- 「かわりに破壊する」（シールド・セイバーなど）で破壊したクリーチャーには、もう別の「かわりに」を働かせない：place に noRepl・noMeta・noExl・noRedir を全部渡す。「離れない・破壊されない」は置き換えではないので身代わりに選べない（s7Never・noDie。s-once）
- 番を渡す知らせ（turn）は、最後の盤面を送ってから（snapLate）。前は「相手のターンの終わりに」が1つ前の盤面を見ていた（42946）
- boardStats の覚えの鍵に、無視されている名前・相手のマナのタップ・表裏を足した（40608）
- 「すべてを1回ずつ使う」は選び直さずに全部使う（45918）。入賞デッキの136種類は、どれも場面が1つ以上ある（s-top5）

## 見回り4回目：同じデッキの呼び名をつなぐ・今週多いデッキのカード（12-29 夜・枝 claude/patrol-1230＝main 6863946a の上・まだ公開していない・patrol-1230.md）
- 「アビス」と「クローシスアビス」、DUEL HUB と田園補完計画の名前のちがい（創世竜ループ・レッドゾーンなど）を、全部の画面で同じ決まりでつなぐ。決まりは src/deckNames.js、試験 decknames。記録は書きかえない
- 「離れない」が働いていなかった物（インビンシブル・ギャラクシー・御代紅海・キンキラ・シャン・メリー）、与えられたスレイヤーが相手の効果のバトルで働かない、など7つを直した。場面 s-top1〜4・s-stay2（177件）
- 場面の道具：ステイ・バーストなど場のカードを押す能力は "act 名 > 能力"（useAny では使えない）

## 見回り3回目：能力の文の残りと、時々落ちる試験（12-29・枝 claude/patrol-1229c＝main 30bc3809 の上・本番 6863946a・patrol-1229c.md）
- 処理中の画面の能力の文：ちがう行 13 → 0、文が出ない 165 → 5。「ヨビニオン」などの言葉だけの能力は説明ごと出す（src/effLine.js）
- tsweep が時々落ちる原因は試験の待ち方（前のカードの盤面を見ていた・3秒で打ち切り・待合画面のまま点検）。アプリの不具合ではない。tools/sweep/vs-sweep.mjs を直した

## 見回り2回目：環境デッキの対戦の記録から（12-29・枝 claude/patrol-1229b＝65831ba9 の上・まだ公開していない・patrol-1229b.md）
- 460試合で、支払い6,571回・効果302種類を文とくらべた。食いちがい・エラー・止まりは0
- 「パワーN以下の相手を選ぶ」は今のパワーで見る（強化された相手だけの時に止まっていた。oppLegalC・s-pow）
- 処理中の画面の能力の文が、ちがう行になるカードを直した（126 → 13。src/effLine.js・effline-test）
- CPUのむだ2つ（止まった攻撃をまた止める・出す物がないのに自分を破壊）
- 効果の見せ方の案5つは effect-show-ideas.md（作っていない）

## 手の空いた時間の見回り（12-29・枝 claude/patrol-1229＝main 19b37486 の上・12-29 夜の版に入れる・patrol-1229.md）
- 選ぶ物がないのに続きが動く形を直した（《邪爪の魔法陣》《斬隠オロチ》《転生プログラム》《母なる大地》《アゲアゲ・マイコー》など）。「選ぶ。その相手は〜」の続きは ifPrev（そうしたら）で止める。場面 s-noobj
- CPUの係の r.same（同じ画面が続いた回数）は、待っている間は 0 にもどす（oppwait・h2wait・settle）。もどさないと、選ぶ番に6回をこえていて何も選ばず、効果をやめる（《ハンプティ・ルピア》）。待つ手順を足す時は、CPUの「待っている間は何もしない」の行にも足す
- 自己対戦の間は、環境デッキどうしの相性を自己対戦の側が1組に1試合ずつ進める（envLeague.js の selfLeagueGame・setLeagueHook）。BattleRecord 側は動かない（__dmlogSelfOn）
- 払い方の見回りの道具 tools/qa/scan-pay.mjs（base・self・ally・alt）。与えられたムゲンクライムの文明（41548）と、両面が呪文のツインパクトの下の面のコスト（payInfo）を直した。支払いや軽減をさわったら base と alt を流す

## ループの手順書とCPU（12-28・枝 claude/loop-cpu＝loops-web-2 79817290 の上・公開待ち・loop-cpu.md）
- ループの場面（tools/loops-web）87個のうち84個を、同じ形の手順書 public/cpu-loops.json に自動で書き出す（tools/loops-web/book.mjs → cpu-run.mjs の CHECK=1）。盤面がそろうとCPUが記録・判定・「行う」まで自分で回す（src/cpuBook.js、SoloPlay の bookStep）
- CPUだけで回し切れるのは、部品だけの盤面で71/83、関係ないカードもある盤面で65/83。回し切れない12個は印（ng）を付けて使わせない。「回すだけ」では環境デッキの勝ち負けは変わらない（創世竜ループ64試合で同じ）
- 部品があと1〜2枚の時に集めにいく動き（src/cpuBookPlan.js。提案が入るまで止めてある）と、自己対戦の1割までの練習（cpuBookLearn.js・cpuBookBg.js・tools/selfplay/book-lib.mjs、デッキは public/cpu-loop-decks.json の63個＋部品を持つ環境・本人のデッキ）。測った所：アビス80組で差なし、創世竜80組で+3.8%±10.1、練習用デッキ189組で+2.1%±3.6＝勝ちが増えたとは言えないので、提案はまだない
- 直し：手順書にない選びや侵略などの宣言を聞かれても、部品を守って続ける。マナの中身が条件のループは、その名前も条件に入れた
## 公開 release-1229c（12-29 朝の定時分・戻し先 74aa4103・release-1229c.md）
- loops-web-2・no-auto-advance・empty-grave・that-creature（summon-flags 込み）・plan-open を合わせた。ループの試験の道具は6個ずつ別の係で回す（落ちた係は NG）
## カードの移動は選ぶ画面の後ろ・相手の知らせを短く（12-28・枝 claude/move-behind＝claude/no-auto-advance 5fbeaed の上・12-29 夜の版に入れる・move-behind.md）
- ユーザー12-28：サガのループなどで、蘇生する相手を選ぶ画面の前にカードの移動が見える／相手の動きの知らせが長い
- 重なりの順番は src/noticeTime.js の1か所：盤面 ＜ Z_MOVE（動き）＜ Z_CAND（選べるカード）＜ Z_NOTE（知らせ）＜ 9〜（選ぶ画面）。動きを足す時は behind() で包み、選ぶ画面は9以上にする
- 知らせは useNotice（1枚1.95秒・長くて4.75秒、薄くなって消える、入れ替わりでためない、選ぶ画面の間は待つ＝noteHold）。新しい選ぶ窓を足したら noteHold にも足す
- 試験：tools/notice-test.mjs・tools/pvp/behind.mjs（本物のブラウザ・縦横。手前に出たコマが 0 で合格）

## 人の選択は、押すまで進まない（12-28・枝 claude/no-auto-advance＝claude/release-1229b の上・公開待ち・no-auto-advance.md）
- ユーザー12-28：カードの処理中に急に進む・ブレイクするシールドが勝手に選ばれる（CPUとの対戦）。原因は3つ：①前の画面を押した指が、急に出た次の画面に当たる ②break-auto の「必要な数を選んだら0.5秒で進む」 ③CPUが5分で「返事が来ない」と思い、左のシールドから割る（shTaken・brkWait・bgAsk）
- 直し：①src/tapGuard.js（tapKey＝いま何を聞かれているか。変わって0.25〜0.45秒の指・押している間に変わった指・同じ所の連打を受けない。新しい窓や問いを足したら tapKey にも足す）②一部だけ割る時は「ブレイクする」を押すまで待つ（全部割れる時は今までどおり自動）③oppLive：CPU対戦でも、人が選んでいる間（bz）は待ち続ける。見張り（vsFreeRef）は自分が選んでいる間は動かない
- 自動で決める所を足す時は tapG.auto("種類") を呼ぶ。不具合の報告の「選択を決めた物」（why）に出る
- 試験：tools/tap-guard-test.mjs・tools/pvp/tap.mjs（本物のブラウザで連打・放置・向き・裏・ふつうの速さ）・場面 s-brkauto 1〜3・30・31・40・41・QA_IDLE=330 QA_CPU=1（選ぶ所で待つ）
## 墓地が空なら墓地リセットの待機を自動で消す（12-28・枝 claude/empty-grave＝claude/release-1229b の上・12-29 朝7時の版に入る・empty-grave.md）
- 《パーリ騎士の心絵》など：お互いの墓地が空で、待機中がそれだけになったら聞かずに片づけ、記録に1行（src/fx/emptyGrave.js、SoloPlay の graveAsk・graveDrop）。《ポクチンちん》などシャッフルする物は消さない。一人回しで相手を選ぶと自分の山札をシャッフルしていたのも直した。場面 s-egrave
## 超次元の面・マナの支払い・宣言の取りやめ（12-29・枝 claude/drag-pay＝that-creature 0bed3ca8＋empty-grave 199d914 の上・公開待ち・drag-pay.md）
- 超次元から効果で出す物は、面ごとに条件（コスト・文明・種類）を全部見て、合う面だけ出せる（`hyperFits`・`hyperFacesOf`。37744・41290）。合う面が2つある時だけ面を選ぶ。手で動かす時は今までどおり。
- 使う前に `payPlan`→`payStop` で払えるか見る。払えないカードは使えず、理由を出す（`payWhy`）。ツインパクトは使う面の文明だけ（43087）、代わりのコストは書かれた文明（33323）。一人回しで人が手で軽減するカードと、「タップするマナを選ぶ」を切っている時は止めない。対戦では「マナを使わずに出す」を出さない。
- 宣言（D・D・D・革命チェンジ・侵略・キリフダッシュ）は、払えなくても待機に残り、ほかの待機がなくなったら自動で取りやめる（`dcNo`・`dcHope`・`dcCancel`・`kiriNo`）。最後に1つ残った侵略などは使うか聞く（`dcLast`）。攻撃の始まりに攻撃クリーチャーの条件を満たさない侵略・革命チェンジは、公式どおり宣言できない（46398・48946）。
- いっしょに直した：G・ゼロは増えたコストを受けない（37600）、《ジョラゴン》はコスト0まで（31693）、《アクア・ジャック》のシンパシー（parseCond のソウル）、リンクしたゴッドでのフシギバース（40172）、ペダンティックの書かれたコストは使い方で選ぶ（49556・alt.apl）、軽減でマナに置いたカードで払える（44189）、《極楽鳥》だけの支払いは「マナをタップせず」（42136）。使わないと払えない軽減ははじめから選ぶ（`payPre`）。
- 場面：tools/qa/s-drag（10）・s-pay（35）。payMana の場面は、払えないと使えない（記録に「払えない：理由」が出る）。支払いを見ない場面は `nopay: "理由"`。1つの係に多く流すとメモリが足りないので、1本25件くらいに分ける。関連888件＋CPU など132件OK。全部のテスト・組み立て・CPU の対戦は未。

## 召喚で出たかどうかの印（12-28・枝 claude/summon-flags＝release-1229b の上・12-29 朝7時の版に入れる・summon-flags.md）
- ユーザーの報告：《我竜塔第七層 ハッスル・キャッスル》「召喚以外の方法で出る時」に、ウラ・ニンジャ・ストライクの《蒼斬丸》が当たっていた。ニンジャ・ストライクの place に summon の印がなかった。
- いっしょに直した：跳次元召喚21枚・「コストを支払わずに召喚」と書いてあるのに「出す」と読んでいた約16枚（effects.js の sumMark）・《流星のガイアッシュ・カイザー》・《悪魔神バロム・クエイク》（S・トリガーなどの free）・《モモキング -旅丸-》（entryMetas の noTap）・《死海竜ガロウズ・デビルドラゴン》（支払った召喚まで止めていた）・侵略ZERO の数え方
- 印は sumd のビット（fx/magnum.js の sumBits：8召喚・2支払っていない・4タップしていない）。相手の画面へも sm で送り、c4.js の enterHowC4 は記録の文より先に使う（前の版の相手は今までどおり文で読む）。place で召喚を出す時は { summon, free } を必ず渡す
- 場面：tools/qa/s-sumflag（33の出し方×5枚）・s-sumflag2（6枚とCPU）。1つの node で多く流すとメモリが足りないので、W=1,2 のように分ける（all.mjs は8件ずつなので大丈夫）
- 直していない：「そのクリーチャーを破壊する」（《魔誕音像スカルテット》など）が、「相手に選ばれない」クリーチャーを破壊しない（選ぶ手順で作ってあるため）
## 墓地が空なら墓地リセットの待機を自動で消す（12-28・枝 claude/empty-grave＝claude/release-1229b の上・12-29 朝7時の版に入る・empty-grave.md）
- 《パーリ騎士の心絵》など：お互いの墓地が空で、待機中がそれだけになったら聞かずに片づけ、記録に1行（src/fx/emptyGrave.js、SoloPlay の graveAsk・graveDrop）。《ポクチンちん》などシャッフルする物は消さない。一人回しで相手を選ぶと自分の山札をシャッフルしていたのも直した。場面 s-egrave

## 公開 release-1229b（12-28 夜の定時分・main に公開。戻し先 03776e1f・release-1229b.md）
- loops-web（ネットのループ58個）＋ loops-web-fix。公開の前の確かめで、版をまたいだ「続きから」が使えなくなる所（状態は1行に1つ書く。keep-names.mjs）と、前の並べ方の窓で別の出し方を押すと落ちる所を直した

## ネットのループを本物の処理で回す（12-28・枝 claude/loops-web＝main 03776e1 の上・12-29 朝7時の版に入る・loops-web.md）
- 集めた168個のうち今組める119個を調べ、58個が1周・判定・「行う」・結果の見出しまで動く（場面 tools/loops-web、`node tools/loops-web/run.mjs`、約7分）。残りの理由は loops-web.md。1周の途中から始める効果・選び直し・払うマナ・相手のターンのループ・輪廻などのメニューの能力も自動で進む。
- カードの処理の直し：能力でブレイクした時の「ブレイクした時」、墓地からまとめて出した時の「出た時」、《チェシャ・ルピア》、マナがすべての文明になるカード、《氷駆の妖精》、バズレンダ、《ゾルゲ》、攻撃中に離れて戻ったカード、束を山札の下に置く順番（《最終兵ッキー》・公式Q&A 43765）ほか。場面 s-loopfix。

## 公開 release-1229a（12-28 夜・main に公開。戻し先 e8ccf5bb・release-1229a.md）
- one-of-two（ループ・match-ui 込み）・loop-look・recast-fix を合わせた。点検の道具 tools/sweep の「各ターンに1度」は、1回目を本当に使ってから2回目を見る

## 「各ターンに1度」の決まり・長いループの重さ（12-28・枝 claude/recast-fix＝one-of-two 85d15144 の上・1229a で公開・recast-fix.md）
- 「各ターンに1度」を使った印は src/fx/once.js（onceKeyOf・onceOf・onceDrop）。出直したら別のカード（Q&A 41157）、使わなければ使っていない（41155・44212）、一手戻すと印も戻る。「はじめて」の能力は別（fst）。もう一度唱えるのはツインパクトの呪文の面だけ
- 1手ごとに操作の記録を全部読み直していた（loopFind.js の findCycle）のを、続きだけ読む形にした。長いターン（40操作から）と重い端末では自己対戦の裏方を閉じる（cpuQuiet.js の longTurn）。テスト recast・self-fast

## 創世竜のループ・ループの判定と見せ方（12-28・枝 claude/one-of-two＝main e8ccf5bb の上、match-ui 込み・1229a で公開・one-of-two.md）
- 判定は src/loopProve.js の nextLap だけ（次の1周が使う物を見る。山札の知っている並びは deckSee）。始まりの盤面・結果・相手への共有は loopShow.js の explainOf と LoopShowUI.jsx。サガの選び方は手順の印 any と macGo の pol・stopAt、山札の並べかえは deckArr.js、貯めた呪文の数字まとめは castBulk
- 創世竜2体目の「下に置く」は、何もできない時だけ自動で消える（tuckDead）。手順は下のカード（役割）で同じ名前の2体を見分ける（refOf の u）

## ループの帯・タップ中のカード・山札を見る古い窓（12-28・枝 claude/match-ui＝main e8ccf5bb の上・公開前）
- ループの帯は盤面のまん中の区切りに細く（src/LoopPill.jsx。文は loopDoRow から渡す）。ループの窓や帯を足す時は、上の列をふさがないように top は BAR_T（--dmTopB の下）
- 選ぶ画面（ChooseTray）の items に tap を渡すと横向き・暗め。並べ替えは tray.tapSort（untap／tap）
- 「山札から見ているカード」の窓は、人の画面から消した（CPUが裏で押す画面だけ）。原因は相手の確認待ち（oppwait）の間に出ること。手で戻す時だけ lookUi。ほかの事を選ぶ間は lookStrip で見たカードを並べる
- 新しい「見る」効果を足したら `node tools/look-all.mjs 0/4`〜`3/4`（落ちた物0）。テスト match-ui。くわしくは match-ui.md

## まとめて公開 release-1228d（12-28 夕方・戻す版 bc07a38d）
- 入れた物：self-meta（自己対戦を環境デッキ中心に・どの画面でも続ける）・must-choose・1228c の残りの小さな直し（下の各項目）。くわしくは release-1228d.md
- 道具：`SELF=1 node tools/pvp/run.mjs` で、裏の自己対戦を動かしたまま2人対戦を打つ。screens-test の「ボタンなし 戻る」は混んでいる時だけ出る（1つで流し直す）

## 自己対戦を環境デッキ中心に・どの画面でも続ける（12-28・枝 claude/self-meta・release-1228d）
- ユーザー12-28「CPU の自己対戦は主に環境デッキを使うようにして」：定石の対戦が、本人のデッキを全部終えるまでずっと本人のデッキだった（全部の6割）。環境デッキどうし8割・本人 対 環境2割にそろえた（cpuSelfDecks.js・nextJo・josekiGame）。使用率の少ないデッキも平均の4割までは当たる。一覧は始めた時と6時間ごとに読み直す
- 「ページ開かなくても DM ログ開いてる最中は自動的に…対戦開始をしている時だけ」：始めたままなら、どの画面でも・開き直した時も続ける。CPUが考える間と触っている間は止まる（cpuSelfGentle.js）。小さな印に「止める」。くわしくは self-meta.md と cpu-core.md

## 「可能ならこれを選ぶ・攻撃する」（12-28・枝 claude/must-choose＝claude/release-1228c 608f1143 の上・release-1228d）
- 《同期の妖精》など9枚：G・ストライクだけ、ほかも選べていた。自分のでも相手のでもよい効果（《伝説の逆転撃》など約50枚）で、自分のだけを選べていたのも直した
- 《ドンジャングルS7》など誘導53枚：CPUが誘導を知らず負けるだけの攻撃をしていた、攻撃されない誘導役がいるとどこも攻撃できなかった、アロー・ワームとマッハファイター
- 決まりは src/fx/mustpick.js に集めた（攻撃は atkRule）。場面 s-must・s-lure、テスト mustpick。くわしくは must-choose.md


## まとめて公開 release-1228c（12-28 午後・戻す版 2b56842e）
- 入れた物：break-auto・self-fast・split-zones・review-detail・effect-choice・hand-read（下の各項目）。合わせた時に、destOf の deckbottom（山札の上か下に置く4枚で選ぶ画面が落ちる）を直した。くわしくは release-1228c.md
- 道具：wip/release-1228c/ の scn.mjs（攻撃・選択のからむ場面＋ほかは6件に1件）・brkui.mjs（分ける画面とブレイクの画面）・rvlive.mjs（続きから→決着→振り返り）。画面のボタンの言葉を変えたら、tools/qa/lib.mjs と tools/pvp/run.mjs の言葉も足す

## 選ぶ物がない時は、押さなくてもブレイクまで進む（12-28・枝 claude/break-auto＝main 2b56842e の上・release-1228c）
- ユーザー12-28：効果の処理が終わっているのに、ボタンを押さないとブレイクが通らない。どのブレイカーでも全部割れるなら聞かない
- 攻撃する側：①侵略・革命チェンジ・バイオ・T などの後（atkGoKey・atkFreeRef）②シールドを必要な数だけ選んだ時（→ no-auto-advance で、押すまで待つ形に戻した）③ブレイカー能力（src/brkAsk.js の brkAsk。割れる数か、ブレイクの前後に起きる事がちがう時だけ聞く）
- 受ける側：④ブロックできない攻撃なのに、ブロッカーがいるだけで止まっていた（defLeft）⑤「かわりに」を使い終わった後（shSaveLeft）。逆に、ガードマンなどを選ぶ前に自動で受けていたのを直した
- 相手の効果が残っている間に待つ所（break-wait・attack-order）は変えていない。場面 tools/qa/s-brkauto.mjs。くわしくは break-auto.md

## 見えた相手の手札で、メタを出す番をずらす（12-28・枝 claude/hand-read＝main 2b56842e の上・release-1228c）
- 試し打ち（cpuSim）の相手が、J・O・E・手札からの踏み倒しをせず、メタも何も止めていなかったので、いつ出しても同じに見えていた。src/cpuTiming.js で効果文の形から読んで足し、メタ・除去・ハンデス・守りを「いま・次の番・出さない」で毎回比べる。「改善の提案」flag:timing（ohand も入る）
- 作った場面では選び方が分かれた。対戦ではジョーカーズ相手240試合で160→161勝、全デッキ359試合で175勝（48.9%±3.3）＝勝率の差なし。テスト cpu-timing。くわしくは hand-read.md
- 測る時の注意：画面なしの対戦は trainOn が閉じているので、先読みに渡る q.flags は cpuFlags をそのまま見ない（timing だけ別に渡している）。halving・danger・lethal・traps は bench の --test に書いても効かない
## CPUが効果の中の選択を考えて決める・裏向きのシールドを見ない（12-28・枝 claude/effect-choice＝claude/review-detail deb8676b の上・release-1228c・release-1228c）
- 強化のスイッチ choice（提案 flag:choice。既定は切）：src/cpuChoice.js（カードの名前は見ない）。chKind で種類（chD 行き先・chM マナに置く・chB 場に出す）→ rankChoice（選んだ後の手札とマナを makePlan で点に）→ 上の4つを先読み（cpuLook.js の kind "fx"）→ decide。操作は SoloPlay の cpuTick の chStep。chH 手札に加える物・chG 捨てる物は、測ると良くならず、まとめた分には入れていない
- みんなに効く直し：**CPUは自分の裏向きのシールドの中身を見ない**（hidOf。前に手札などで見てからシールドに入った物だけ知っている＝cpuCaesar.js の see を使う r.kn）。ループの部品が山札かシールドかも見分けない（kit2Next の hid・コンボの deckLeft）。新しくシールドを選ぶ所を足す時も hidOf を通す
- 振り返りの理由は why("next", …)。337組 175→185勝（+10±14）。場面 tools/qa/s-choice（6件）、試験 cpu-choice。くわしくは reports/effect-choice.md

## CPUの振り返りで、効果で選んだ物・理由・くわしい盤面を見る（12-28・枝 claude/review-detail＝claude/page-open fd29af0c の上・未公開）
- 記録：src/cpuPick.js（pickRec・pickReason）。SoloPlay の pkKeep が効果の手順を決めるたびに keep.pk へ、リプレイの書き手が pk として残す（1戦約1KB・ループで7KBまで）。盤面はリプレイの物を使う（src/reviewDetail.js の loadDetail）。画面は src/ReviewBoard.jsx（PageBox）
- **CPUが効果で何かを選ぶ所を足したら、比べた候補と点を why(by, 候補, { note }) で渡す**（渡さないと「比べずに選びました」と出る。あとから考えた理由は作らない）。教えるチャット用の文は detailText。テスト review-detail、画面 tools/ui/review-detail-walk.mjs。くわしくは review-detail.md

## カードの行き先が見える選ぶ画面（12-28・枝 claude/split-zones＝claude/release-1228b の上・release-1228c）
- デドダムなど、見たカードを2か所以上に分ける66枚は、手札・マナ・墓地などの枠に入れてから1回で決める（入れ替え・戻すもできる）。1つずつ選ぶ物も、行き先・決めた分・残りの行き先を出す（見て選ぶ767枚）。src/splitPlan.js・src/SplitView.jsx、SoloPlay の splOf・splRun。手順と動かす順は前のまま。テスト split-test、全カードを動かす道具 split-all。くわしくは split-zones.md
- **「後の手順」を覚える時は、前からの番号でなく、後ろから数えた番号で**（相手に見せる手順などが間に入る）

## まとめて公開 release-1228b（12-28 昼・戻す版 3ffc9cc3）
- 入れた物：page-split・samples-sync・attack-order（break-wait 込み）・cpu-all-moves・deck-plan-2 の 94bede24・break-count・teach-concepts（teach-concepts-2 e19a936 込み）・page-open（下の各項目）
- 合わせた時：「攻撃の終わりを待つ数」が break-wait と cpu-all-moves に別々にあった → atkEndLater・atkEndSoonRef の1つに（「続きから」には残さない）。kiriT も matchClear で消す
- 直した道具：試験用の React（src/headless/react.js）は、片づけた画面を後から描いて、いない画面が対戦に混ざることがあった（cpu-resume が時々止まる）。場面の自動の答え（tools/qa/lib.mjs）は、シールドが決まった後だけ「攻撃を受ける」を先に押す
- 道具：ブレイクの前後で控えた「続きから」wip/release-1228b/brk-resume.mjs、シールドを選ぶ画面 shsel.mjs、全部を順に流す round.sh（場面は4つ同時で1時間あまり）

## ブレイクされなかったシールドを、ブレイクした数に入れない（12-28・枝 claude/break-count＝claude/release-1228b f0dbdfac の上・release-1228b）
- ユーザー報告：表向きの《ハッスル・キャッスル》（G城）が身代わりで墓地へ行ったのに、《宇宙妖精エリンギ》の S・トリガー・プラスが使えた。公式（Q&A 49036・43587・33466・34314）どおり、かわりの効果で置きかわったシールドは「ブレイクした／された」に数えない。数えるのは place の1か所（brokenMe・brkL）、攻撃側へは atkres の broke（本当の数）と rep（置きかわった数）。
- 一緒に直した：《P・サファイア》の攻撃で何も起きない、《バラディオス》が攻撃のブレイクで働かない、「ブレイクされた時」が効果で手札に加わっただけで働く。くわしくは break-count.md

## 待合画面などのうしろで盤面を動かさない（12-28・枝 claude/page-split＝release-1228a e4b465e の上・release-1228b）
- 原因：裏の自己対戦ではなく、待合画面のうしろに置いてあった自分の盤面。相手の《滅亡の起源 零無》の「ゲーム開始時、もう1枚引く」が始まる前に働き、引いたカードが待合画面の上を飛んだ
- 直し：SoloPlay の cover（待合画面・始める前の画面・決めた盤面の用意待ち）の間は、盤面のページとその窓を作らない。零無の1枚は、お互いにこの対戦に入ってから（読み直しの後にもう1回引くのも直した）。裏のCPUの画面は src/bgMute.js で振動・音・画面の点けたまま・確認の窓を止める。待合画面のCPUのデッキの枚数はメインだけ数える
- **新しい窓や演出を SoloPlay に足す時は「盤面のページ」の囲み（!cover）の中に置く**。テスト page-split、全部のページをブラウザで見る道具 tools/ui/page-bg.mjs（tab・deck・match を同時に流せる）
## 部分的な窓をやめて、1つのページで開く（12-28・枝 claude/page-open＝claude/release-1228b 6a3924b8 の上・release-1228b）
- 機能の画面は src/PageBox.jsx（画面いっぱい・題名・戻る）。端末の「戻る」は src/pageBack.js の useBack／OnBack（開いているページを履歴に積み、上から1つずつ閉じる）
- **新しい機能の画面は PageBox で開く**。窓でよいのは、短い確認と、盤面を見ながら使う窓だけ。テスト page-open が数える。ブラウザで見る道具 tools/ui/page-open.mjs（a・b・c・d を同時に流せる）。くわしくは page-open.md

## サンプルリストの更新を、使用率のグラフと同じ時・同じ週に（12-28・枝 claude/samples-sync＝claude/release-1228a e4b465e の上・release-1228b）
- update-tierlists.yml：月曜 4:41 をやめ、使用率の数字が枝 meta-data に送られた時（その枝の on-graph.yml）と、控えの火・水 20:47（枝 meta-data に前の週のグラフがあり、サンプルがまだその週でない時だけ）と木・金 20:47（グラフなしでも）。tools/tierlists/update.py の decide()・week_days()、tier-lists.json に statsWeek・statsPeriod。サンプルリストのタブに週を出す。Tier の入賞率は直近2週のまま。レポート samples-sync.md
## シールドを選ぶのを、相手の効果とブロックのあとにした（12-28・枝 claude/attack-order＝claude/break-wait 8e6aebda の上・release-1228b）
- 前は攻撃側が選んだ後に、相手の「攻撃する時」・ニンジャ・ストライク・ブロックをしていた。公式（総合ルール 507〜509、Q&A 37325）どおり、ブロックされないと決まってから選ぶ（知らせ shq→sha、印 sq。古い版の相手とは前の順番）。
- claude/break-wait で入った「自己対戦の2試合目が1ターン目で止まる」も直した（src/versus.js の vsJoin）。break-wait だけ出す時も一緒に入れる。くわしくは attack-order.md

## 効果の処理が全部終わってから、シールドを選べるようにした（12-28・枝 claude/break-wait＝claude/release-1228a e4b465e の上・release-1228b）
- 原因：自分の盤面が動いてから、相手の画面に届いて相手の効果（ハッター・ルピアなど）が始まるまでの1〜2秒、「残っている効果はない」と見えていた → 相手の場に、こちらの動きを見ている能力がある時だけ、相手に聞いて（stq・盤面の印 sq → actack）、片づくまで次へ進まない。src/fx/stepgate.js、SoloPlay の stlNeed・stlTick・stqWatch。**「次へ進んでよいか」は atkOppBusy・actGateNow・turnOppWait を通す**（シールド選び・攻撃を通す・次の攻撃・ターンの終わり・はじめのドロー）。見ている能力がなければ何も送らず、すぐ開く。返事がなければ6秒で待つのをやめる
- 同じ種類：バトルの結果で相手の「破壊された時」「バトルに勝った時」が残っている間（atkres の bz → trigdone）、「攻撃の終わりに」の前の0.1秒（atkEndSoon）、攻撃の中止・終わりを知らせた後（force）、まだ待機に入れていない効果があるのにターンを渡す（lateHold）。「処理し終えた」の知らせは、最後の盤面を送ってから出す（snapLate）
- 待っている間に押した攻撃・ターン終了は覚えておき、何も起きなければそのまま続ける（stlLater）。CPUの支払いの画面が出ている間も聞く（聞かないとCPUが止まる。cpu-resume2 で分かる）
- useRef・useState は1行に1つ（keep-names が名前を読めず「続きから」ができなくなる）。試験：場面 tools/qa/s-wait、早く開いた所を数える道具 tools/qa/flash.mjs（OFF でずらす）、tools/stepgate-test.mjs。くわしくは reports/break-wait.md

## デッキの方針の部品を増やす・山札切れの自滅を直す（12-28・枝 claude/deck-plan-2＝release-1228a の上・release-1228b）
## CPUが自分でデッキの方針に気づく（12-28・枝 claude/plan-self＝claude/deck-plan-3 の上・公開はまだ）
- src/cpuPlanDraft.js：カードの文・環境デッキ・試合の記録から案を作る（狙い＝まとまった形、足す物＝相手の性質ごと・2〜3枚の組み合わせ・負けた試合の分かれ目）。人に教わった方針は使わない
- tools/selfplay/plan-lib.mjs：練習の段階 look（負けは分かれ目に戻る tp-one.mjs）→ aim（狙いの勝ち抜き。同じ配り）→ try（足す物）→ check・sure（別の配り）→ good なら改善の提案。run.mjs（1日4回・1回75分に延ばした）から1デッキずつ。手で回すのは plan-learn.mjs
- 部品に2つ足した：if（相手の性質 TRAITS の時だけ。毎回見直すので外れたら切り替わる。meta・rem を追加）、o:1（候補＝組み合わせ。小さい点 OPT_V で先読みと比べ、殴れば勝てる・次に負けそう・要る札がもう無い時は使わない）
- 分かったこと：部品を1つずつ選ぶ形は0。まとまった狙いにすると創世竜ループ800組で354→380（+3.3%±4.0、まだはっきりしない）。途中の形勢で試合数を減らすのはだめ（ループデッキを低く見る）。くらべる「なし」を少ない試合で決めると、全部の案が良く見える
- claude/deck-plan-3：カードの呼び名を3つ追加（src/cardNick.js）。確かめ tools/cpu-plan-self-test.mjs

## デッキの方針の部品を増やす・山札切れの自滅を直す（12-28・枝 claude/deck-plan-2＝release-1228a の上・12-28 22時の候補）
- 方針の部品（cpuJoseki.js）：seek（足りないカードを、少ないマナで山札を多く見られるカードから探す）・cover・burst・press・cheap・toss・pull・strip（相手の手札を見て捨てさせる物。「その中が N 枚以下の時だけ」が書ける）と、相手ごとの《相手：名前》。効果で場に出すカードも方針の好みで選ぶ（joPut）。中身はコードに書かない
- 全部のCPU：①相手の山札が0枚で「負けない」効果だけで残っている時は、何もせずにターンを終える（使い続けて先に自分が山札切れで負けていた）②山札が必ず減る枚数（deckDrain）に EXライフ と「上から1枚目を」を足した ③山札が少ない時は、シンカパワーで山札が減るタマシードを下に置かない
- 方針は先読みを消さず、「寄せる点」（教えと同じ重み）で合わせて決める（SoloPlay の joPri・joU。window.__dmlogJoV=0 で前の形）。測る時は先読みあり（newPair の look: true）で比べる。先読みなしだけで測ると、効き目が大きく出すぎた
- 画面なしの測定で相手ごとの部品を使うには、dmlog_tier_samples（知っているデッキの一覧）を席の保存データに入れる
- テスト：cpu-deck-plan・cpu-joseki・cpu-quality・cpu-resume2・loop-test。全部の試験・画面の確認はまだ
## 「CPUと構築する」のチャットも Gemini だけで考える・返事待ち（12-28・枝 claude/teach-concepts-2＝claude/teach-concepts f0a850a の上・release-1228b）
- buildTalk.js：答えられない時は返事も覚えもせず dmlog_build_wait に残し、この画面を開いている時に、送った順に5つまでまとめて1回で聞く（pumpBuild・onDone）。部品は会話と共通（askThink・holdDue・watchHold・HoldNote）。覚えた事の一覧（「何を覚えてる？」）と取り消しは、Gemini なしのまま
- 聞き取り（buildHear.js の parseGemini）もモデルを切り替え、読めなければ理由を出してボタンで選んでもらう（読めたことにして進まない）
- 前の読み方は tools/local-build-talk.mjs（テスト用）。テスト：teach-build。画面で確認。**本物の Gemini では試していない**
## CPUとの会話は Gemini だけで考える・返事待ち／見えた相手の手札を覚える（12-28・枝 claude/teach-concepts＝claude/deck-plan-2 94bede24 の上・release-1228b）
- **控えの読み方（型の読み取り）の返事は、アプリからやめた**（ユーザー12-28）。Gemini が答えられない時は返事を作らず、何も覚えず、チャットの行に hold（返事待ち）を残す。答えられる時に、送った順に5つまでまとめて1回で聞く（cpuTalk.js の drain・watchTalk、画面は TalkHold.jsx、アプリ全体は talkWait.js）。前の読み方は tools/local-talk.mjs（部品のテスト用。アプリでは使わない）
- 答えが来なかった原因：会話で使うモデルが、無料で1日20回ほどの3つだけ。失敗の理由も捨てていた。→ GEMINI_THINK_MODELS を7つに・形のくずれた答えは次のモデルへ（opts.accept）・使い切ったモデルは端末に覚えて飛ばす・出力の枠を広げる・切れた JSON も読む（jsonOf）。**本物の Gemini では試していない**
- 頼み方：質問・不満を教えにしない（kind）、大きな考え方を固定の決まりに変えない（think の id。cpuIdeas.js の13個）、食いちがう前の決まりは doubt →「改善の提案」でやめる案。Gemini が読んだ教えは by:"ai"。印のない物は cpuRecheck.js（v2）が Gemini で読み直して提案に出す
- 見えた相手の手札（強化のスイッチ ohand・提案 flag:ohand・「相手の手札を覚えて」と教わった時）：pubHand.js が記録、cpuKnown.js が使い道。のぞき見なし。720試合で353勝（49%±2.4）＝勝率は変わらない
- テスト：cpu-hold・cpu-ideas・pub-hand・場面 tools/qa/s-pubhand。くわしくは reports/teach-concepts.md

## CPUが使えるのに使っていなかった動き（12-28・枝 claude/cpu-all-moves＝main 0a69700c の上・release-1228b）
- 強化のスイッチ moves（提案 flag:moves。既定は切）。使いどころは src/cpuMoves.js（カードの名前は見ない）、操作は SoloPlay の cpuTick の「12-28」：相手の攻撃の時（defDcItems → defPick。宣言を見せてから ninja・逆転撃。逆転撃は次の番に払えるマナがある時だけ）／自分の攻撃の時（cpuDdd → cpuDcl で宣言、キリフダッシュは kiriGo）／keepStep（攻撃の時に使うマナを残して先に攻撃）／redsFor の「少なくしてもよい」（mvR）／zoneCan → zonePick（マナゾーン・墓地から。mub は manaUseStep のまま）／hyperFree（教えた時だけの hyperStep とは別）。1つだけ試す時は mvN・mvD・mvK・mvR・mvZ・mvH
- 931組で 470→516勝（+46±23）。数字と例は reports/cpu-all-moves.md。場面 tools/qa/s-cpumoves（12件）
- みんなに効く直し：キリフダッシュの窓が次の攻撃・次の番に残っていた → 攻撃の終わりの処理（atkEndLater・atkEndSoonRef）が済むまで番を終えない。場面 s-kiri。44346《衒影鎧 ロストメモリ》：ターンの終わりに入った後に捨てられた物は出せない（知らせの印 en・endGrRef）

## まとめて公開 release-1228a（12-28 朝7時・戻す版 473449f2）
- 入れた物：trigger-face・block-screen・joseki-2・term-book・learn-backup・deck-plan（teach-reach 込み）（下の各項目）
- 合わせた後に直した物：CPUの相手の読み（cpuMeta.js の metaHits）に関数が入っていて、CPU対戦の「続きから」が写せなかった → ただの数字（traits）に。**状態・ref に関数を入れない（tools/run-tests.mjs cpu-resume2 で分かる）**。strigAsRef を次の対戦の前に消す。方針を貼る欄が横画面でつぶれる
- 直した試験：場面 38579（面を聞かなくなった）・mera。画面の道具は共有の dmlog/wip/release-tools（resume・tw・srch・plan）、全部を順に流すのは wip/release-1228a/round.sh

## ツインパクトのS・トリガーは、いまS・トリガーを持つ面だけ使える（12-27・枝 claude/trigger-face＝main 473449f2 の上・release-1228a）
- 面ごとに、書かれている・与えられている・止められているを見る（SoloPlay の twFacesOf・strigFacesOf・strigOpen）。1つだけなら面は聞かない。シールドを離れる前に調べて宣言の手順（fc）に写すので、途中でライオネルなどが離れても変わらない。タマシードと呪文・両面とも呪文・CPUも同じ
- 与える条件は面ごと（Q&A 40662・33716・46251・47922）。「〜のシールドカード」だけカード全体で見る（38015）。「「S・トリガー」を持つカード（呪文）を使う」効果も同じ面だけ（46518）。場面 tools/qa/s-face.mjs。くわしくは reports/trigger-face.md
## プレイの用語とカードの俗称を、ネットの用語集から入れた（12-27・枝 claude/term-book＝main 473449f2 の上・release-1228a）
- src/termBook.js（用語152語。意味だけで、手の決まりにしない）を talkPrompt などに1行で渡す。src/nickWeb.js（俗称146個）は cardNick.js が、本人の呼び名・手の表・いまのデッキの後ろで使う。Gemini の回数は同じ
- 用語と同じ言葉は、デッキにそのカードがなければカードと読まない（ピーピング・プリンなど）。確かめ：tools/term-book-test.mjs。くわしくは docs/features/term-book.md
## デッキの方針を貼って、CPUの目標にできる（12-27・枝 claude/deck-plan＝claude/joseki-2 の上・release-1228a）
- デッキ → CPUに教える → デッキの方針（DeckPlans.jsx）。貼った文を cpuDeckPlan.js が読み、「入れる」で使う。直す・止める・消す・書き出し・引き継ぎ（サーバーへは鍵つき、syncCore.js の SEALED）。**方針の中身はコードにもリポジトリにも書かない**（使う人の保存データだけ）
- 使うのは全部の機能を開放した端末の画面の対戦だけ（ownerOn・cpuFast では見ない）。試験 tools/cpu-deck-plan-test.mjs
- 部品（cpuJoseki.js）：stand・spare・grow・feed・meta・until・pref（相手のデッキの性質＝cpuMeta.js の foeTraits）と、出したいカードの文明をそろえるマナの置き方（civFit）

## 「学習をリセット」を元に戻せる・学習のバックアップ（12-27・枝 claude/learn-backup＝473449f2 の上・未公開・release-1228a）
- 「学習をリセット」で消えるのは強化学習のモデルだけだった（教えたこと・呼び名などは前から消えない。画面にも書いた）。リセットの前に自動でバックアップ→同じ所に「元に戻す」（30日出す。その後も一覧から戻せる）。「バックアップを取る」は学習を全部しまい、戻す時は先に今の状態もしまう。保存できない時はリセットも復元もしない
- 学習の置き場の一覧は src/learnKeys.js の1か所。新しいキーは必ずここへ（漏れは tools/learn-backup-test.mjs が NG にする）。本体は src/learnBackup.js、画面は CpuAi.jsx
- 見つけて直した：練習中にリセットすると、止まる直前の練習の保存が後から届いて学習が戻っていた／リセットした学習が、ほかの端末や古い書き出しとまとめた時に「対戦の多いほう」で戻っていた（モデルに ep＝リセット・復元の時刻を付け、新しいほうを先に）

## まとめて公開 release-1227d（12-27 夜10時・戻す版 a5a31ed8）
- 入れた物：chain-stop・gyakuten-mana・self-review-2・cs-me・battery・lupia-swap・final-stay・old-windows・nick-search（下の各項目）
- 合わせた後に直したのは試験だけ：cpu-resume（閉じた時の保存を待つ）・order-wait（届くまで長めに待つ）・screens（持ち主は全部の券）
- 場面を全部流す道具 tools/qa/all.mjs（続きから流せる。4つ同時で約65分）

## 覚えた呼び名（略称）で、カードを探す所ぜんぶを引ける（12-27・枝 claude/nick-search＝claude/old-windows 0dd21659 の上・release-1227d）
- 入れた言葉がまるごと呼び名（fold でそろえて一致）の時だけ、そのカードを一番上に全部。今までの結果は消さず、順番もそのまま後ろ。文明・コストなどの条件も効く。覚えた物 → なければ表（cardNick.js の nickNames）。cards.jsx の nickCards・nickOne（1枚に決まる時だけ正式名に）・useNickBook（変わったら描き直す。useMemo の条件に入れる）
- 使う所：searchCards（図鑑・デッキ作成・CardPicker）・保存したデッキ・DeckPick・BoardEdit・build/DeckCard・記録の検索（matchSearch.js）・まとめ貼り・対戦の「カード名を言う」（SoloPlay modeFind）。カードを探す欄を足す時もこれを通す。テスト tools/nick-search-test.mjs

## ブロックするかを選ぶ画面を、盤面で選んで下の2つのボタンで決める形にした（12-27・枝 claude/block-screen＝claude/old-windows 0dd21659 の上・release-1228a）
- 暗い盤面に、ブロックできるクリーチャーと攻撃しているクリーチャー（赤い枠 GLOW.foe）と矢印だけ残す。カードは押しても選ぶだけ（大きくなり、文の窓が出る）、「ブロックする」で決める。見た目は src/BlockView.jsx、窓の置き場所は src/blockPlace.js、つなぎは SoloPlay の blkOn・blkDark・blkSel・blkTap。縦・横・CPU対戦で同じ
- ガードマン・シールド・セイバーなどがある時も暗い画面（前は細い帯だった）。「ほかの能力を使う」で帯へ、「ブロックの画面へ」で戻る（帯に出るボタンの数は cmp.ex。数えるのは data-oapanel の中だけ）
- 必ずブロックする時は「ブロックしない」を押せない。それが1体だけなら、はじめから選んである。2体以上は「2体以上で使う」で、押した順の番号が付く
- 出ている間は、相手のカードの動きの知らせを隠して待たせる（mvHold）。テスト blockview

## 残っていた昔の窓（▼ たたんで盤面を見る）を、今の形にそろえた（12-27・枝 claude/old-windows＝claude/release-1227d 0dba5b91 の上・release-1227d）
- 人が見る画面（SoloPlay の hum＝!cpuMode || demoShow）では、処理パネルは4つの形だけ：細い帯 barOn・中央の窓 fxBig・winOn（winDim＝暗い中央／それ以外＝盤面の上に浮かべる。見ているカード・手で処理する依頼）・出さない（winHide）。下から出る前の形は、見えないCPUの画面だけ
- Sheet の peek は win={hum} で同じ窓（枠 winBox・小さいボタン winBtn）。「盤面を見る」で隠すと「選ぶ画面へ」。新しい窓を足す時はこれを使う
- 待つだけの枠は出さず、相手の欄の小さい字だけ。15秒たった時の「待たずに進める」は出る。お手本中（自分の画面・前に出したCPUの画面）も同じ見せ方
- 「手札を重ねて1列にする」は、シンプル表示では効かないので設定に出さない

## 「離れない」が横のクリーチャーに付いたか見えるようにした（12-27・枝 claude/final-stay＝claude/release-1227d 0dba5b91 の上・release-1227d）
- ドギラゴン逆の極限ファイナル革命は、公開中の版でも横のクリーチャーに効いていた（革命チェンジ・S・トリガー・CPU・2画面と、相手の場を動かすカードの総当たり約5,100通り＋S・トリガー約950枚＋相手の場のクリーチャー約1,150枚で、相手の効果で離れた物はなし）。見えていなかった所を直した：①「離れない」の印（markDefs の stay。自分・相手の場、marksFor・stTag・oppMarks、相手には snap の os・sy）②効果でするバトルに負けた時の記録に「バトルに負けて破壊」と書く（前は「効果で墓地へ」で、離れない効果が抜けたように見えた）③パワー0以下の破壊（place の pw0）は「残ります」と出さずに1回で破壊（49028）
- 同じ種類の違い：インビンシブル・アポカリプス（エレメント）でタマシードなどが守られなかった・ダウンフォース・サーキュラー／ワンダー・タートル／閃光の決闘 が、あとから出た物にも付いていた → stayT をやめて、その時いる物に1体ずつ tmp で付ける（名前で決まるオンセン・無敵タイムだけ stayT）。ドギラゴールデンの「攻撃できない」は使った時に場にいた物だけ（37915。pg.on）
- 場面 tools/qa/s-stay.mjs（9件）、総当たり tools/qa/combo.mjs stay（--ev sum,atk,end｜keep｜st）。くわしくは共有の reports/final-stay.md

## いっしょに破壊される1体を「かわりに破壊する」に選べる（12-27・枝 claude/lupia-swap＝claude/release-1227d 0dba5b91 の上・release-1227d）
- バルピアレスクで5体を選ぶ時、クイーン・ルピアを最後に選び、ほかにファイアー・バードが残らないと、聞かずに破壊していた。1枚ずつ動かす時に、先に動いたカードを「選べる物」に数えていなかった（lupia-fix より前の版でも同じ）→ この変更でいっしょに離れたカードも数える（SoloPlay の s4Gone・s4With。公式46825・46824、「そうしたら」は満たす 37046）
- 置き換えを持つカード自身・セイバーが先に動いた時も同じ（ジンナイ・インコッピ・ハラギャティ・モルナルクなど）。クイーンの攻撃でメクレイドする時に聞かないのはそのまま。場面 tools/qa/s-swap

## 対戦が途中で止まる（12-27・枝 claude/chain-stop＝claude/gyakuten-mana＋main a5a31ed8 の上・release-1227d）
- 《幽幻人形キヨ＆ヨン＆シー》（墓地・手札）と《チェンジの海幻》（墓地）が条件を満たさない時、ターンのはじめで例外になり、引けずに止まっていた（release-1227a から。hzTag が null の効果を見ていた）。ほかの51枚は止まらない
- 支払いの画面を出したままの側と、効果の返事を待つ側が、お互いに待って止まっていた → 待っている間の支払いの画面は「処理中」に数えない（payBusy）。支払い中のカードが元の場所からなくなったら、支払いをやめる
- CPU：《にやにYAH》2体で《Jビッグ1》を使い直し続けて終わらない → 同じ効果で5回目からは使い直しを選ばない。逆転撃を支払えない時に止まる（gyakuten-mana だけ）→ 負けにする
- CPU対戦の見張り（vsFreeRef・vsLocalSee）：相手を待っているのに、相手が何もしていないまま約15秒たったら、待つのをやめて先へ進む。CPUの例外が10回続いたら、いまの効果をやめる。報告の「バンデとランブルの連鎖」そのものは再現できていない
- 場面 tools/qa/s-chain・s-chaincpu

## 電池の減りを少なくした（12-27・枝 claude/battery＝main a5a31ed8 の上・release-1227d）
- 光の点滅（選べるカード・使える物・マナ）は5〜8秒で止め、光ったままにする（SoloPlay の GLOW。infinite に戻さない：tools/battery-test.mjs が見る）。考え中の点は src/Dots.jsx（0.4秒に1回）
- 見えないCPUの画面：動きを全部止め、飛ぶ演出の場所・手札の高さも測らない（お手本で前に出す時だけ動く）
- 何も動いていない時の盤面の描き直しを、約1秒に1回 → 10秒に1回（vsStillRef・vsBeatRef）。前は setOppLog が毎回新しい並びを入れて、両方の盤面を丸ごと描き直し、続きからの保存も毎回していた。何か待っている間は前のまま（描き直しで続きを始める useEffect があるため。印の一覧は vsStillRef。印を足したらここにも足す）
- 続きからの保存（cpuKeep.js）：0.1秒おきの見張りは、まだ覚えていない変化がある間だけ（控えの poke で起こす）
- 画面を点けたまま（wake.js）：CPU対戦・一人回しは10分触らなければ離す。人との対戦は離さない
- 自己対戦（cpuSelfBg.js）：スマホでは1試合ごとに同じ長さ（5〜60秒）休み、30分で自動で止まって印に出す。パソコンは前のまま
- 測る道具 tools/perf/battery.mjs（画面ごと・--prof・--eval）。数字は reports/battery.md。CPUの考え方は変えていない

## CSシミュの「大会のルール」と、自分でプレイして参加（12-27・枝 claude/cs-me・release-1227d）
- ルールは cs.rule に、初めの設定とちがう所だけ（csRules.js の RULE0・cleanRule・ruleOf・ruleErr）。何も変えなければ前と同じ乱数で同じ結果。計算（runCs）と参加する大会は、組み合わせ・順位・決勝の並びの同じ関数（swissPairs・swissRank・advance・seedBracket）を使う。画面 CsRules.jsx
- 参加：csPlay.js（進み方。端末の dmlog_cs_play に毎回残す）・CsPlay.jsx（試合の間のページ）・csMatch.jsx（SoloPlay との受け渡しと時計）。試合は、決めた盤面からの対戦（scene）の入れ物に scene.cs を付けた物で、盤面はふつうに並べる。結果は番号つきで置くので、勝った直後に閉じても残る。途中で閉じたら CpuResume が聞かずに続きから
- CPUのデッキ名は job.rand で伏せる。記録・CPUの学習・相性には入らない（scene と同じ）。時間切れは予選＝両者負け、決勝＝シールド→予選の上位。テスト csplay・cssim

## CSシミュに、自分のデッキを持った1人だけを混ぜる（12-27・枝 claude/cs-me・release-1227d）
- 分布（cs.decks）は書きかえず、計算のたびに withMe で入れ替える（同じ種類がいれば1人と交代、いなければ1人足す）。外せばそのまま戻る。同じ種類の人には公開リストを先に当てる（pickList・pickOwn。前のリストは was に残す）
- 自分の組を先に6試合まで測る（mePer）。結果は meCoverage・meSummary、画面は src/CsMe.jsx。テスト cssim
## プレイの用語とカードの俗称を、ネットの用語集から入れた（12-27・枝 claude/term-book＝main 473449f2 の上・release-1228a）
- src/termBook.js（用語152語。意味だけで、手の決まりにしない）を talkPrompt などに1行で渡す。src/nickWeb.js（俗称146個）は cardNick.js が、本人の呼び名・手の表・いまのデッキの後ろで使う。Gemini の回数は同じ
- 用語と同じ言葉は、デッキにそのカードがなければカードと読まない（ピーピング・プリンなど）。確かめ：tools/term-book-test.mjs。くわしくは docs/features/term-book.md

## 教えた言葉を、CPUの動きに正しくつなげる（12-27・枝 claude/teach-reach＝claude/joseki-2 の上・release-1228a）
- 普段の言葉：知らない用語は「◯◯ってどういう意味？」と1つだけ聞き、答えを覚えて元の話を読み直す（cpuTalk.js の askWord・wordAsked、cpuReach.js の meaningOf・strangeWord、Gemini は同じ1回の中の unknown）。一覧は「覚えたこと」の「あなたの言葉」（CpuChat.jsx の Words）。用語集（term-book）もつないだ。Gemini の回数は同じ
- 「なんで〜しなかったの？」・短い返事・損得の比べ・言葉の説明を、その場面の教えにする（src/cpuReach.js・cpuTalk.js）。教えた時の盤面も残す。前の教えの読みちがいは「改善の提案」へ（cpuRecheck.js の runReach）
- 動きの側の穴：CPUはハイパー化を選べなかった → 教えた時だけする（SoloPlay の hyperStep）。「《カード》で攻撃する」の教えが攻撃の判断に効いていなかった → 名前を渡す（attackEdge）。詳しくは teach-reach.md

## CPUが新しい手順を自分で見つける（12-27・枝 claude/joseki-2＝claude/joseki の上・release-1228a）
- 1枚ずつ枝を広げて、くり返せる手順を探す道具（tools/selfplay/hunt.mjs・hunt-lib.mjs、SoloPlay の drv、src/cpuSeq.js。アプリでは動かない）。創世竜は5盤面のうち4つで見つけたが、対戦は3つの形とも差なし（創世竜 47→44/160・ジョーカーズ 92→88/160・生徒会 103→106/160）。勝ち切る動きがないのと、1ターンの使い方に大きな伸びしろがないのが理由（見込み）。詳しくは joseki-2.md
- 直した物：攻撃したので終わりに破壊する札で、ターン終了が途中で止まる（endTurn の eotOf）。ジョーカーズの止まり28試合は claude/chain-stop で全部決着

## CPUがデッキごとの定石（ベース＋相手ごとの対処）を自動で学ぶ（12-27・枝 claude/joseki＝claude/self-review-2 の上・release-1228a）
- 何ターンもの進め方を部品の組で持つ（cpuJoseki.js・cpuJosekiLearn.js・cpuJosekiBg.js・tools/selfplay/joseki*.mjs、SoloPlay の joPs）。見る→試す→確かめる→数え直す、を通った物だけ「改善の提案」。対処は見えたカードから相手を見分けた時だけ
- 約7,400試合：3デッキのベースも6つの対処も差なし（1つは +7.1% で1回通ったが、数え直すと +3.0%±3.7）。順番を替えるだけでは勝ち負けが変わる組が2〜19%しかない。次に強くするなら、CPUが今できない手順（ループの導入のような）を足すほう。くわしくは reports/joseki.md

## 自己対戦の振り返りを、たくさん試せる形に作り直した（12-27・枝 claude/self-review-2・main de992e5c の上・release-1227d）
- マナ・使う・攻撃の全部の判断を対象に（SoloPlay revPick）、3ターン先の形勢で比べ（realValue.js）、結果を何試合分もためて決める（cpuSelfReview.js の pool・views・syncFixes）。教えに逆らう向きは試さない。直しあり・なし 547勝529敗（50.8%±1.1）＝差なし。3つ試して止めた。1手の替えでは頭打ち、次は進め方（ループの導入のような）を測る。くわしくは共有の reports/self-review.md

## 逆転撃の支払いで、タップするマナを自分で選ぶ（12-27・枝 claude/gyakuten-mana＝claude/lupia-fix 2d61ea48 の上・release-1227d）
- 次の自分のターンのはじめ（ドローの前）に、暗い画面でマナを選んで支払う（前は自動で選んでいた）。手順 gyakupay → payCiv つきの pick（SoloPlay の advance・payStep、決まりは src/manaPay.js）。要る文明がそろわなくなるマナは選べない。2回使ったら1つにまとめる。選ぶ余地がなければ聞かない。足りない時だけ「支払えません」の画面
- クロスギアのクロスも、タップするマナを選ぶ。ルナティック進化は書いてある文明をふくめないと払えないように。手札から召喚する時の[文明(N)]と殿堂王来空間の[無色(2)]は、枚数が足りないまま払えたのを直した
- CPUは、次に使えるカードの文明を残して支払う（前はCPUに支払う処理がなかった）。相手の画面には「コストに使うマナを選んでいます」（zoneView の DOING.pay）。テスト manapay・場面 tools/qa/s-gymana

## マジシャン・ルピアの引く枚数と、クイーン・ルピアの余計な確認（12-27・枝 claude/lupia-fix・release-1227c）
- 「捨てたカードが〜なら」で、手札0枚・捨てるかわりに出した時も満たしたことになっていた → 満たさない（SoloPlay の itPick・itNone）。同じ形：U・S・A・SHOGI、魔誕妖蟲エキサイト・ワーム、「それが〜なら」で選ぶ物がなかった時の全部
- 自分の効果で自分の1体を選んで破壊した時、身代わりにできる物が全部はじめから選べた物なら聞かない（s4Same。続きが破壊した物を見る時は聞く）。身代わりにEXライフや「離れるかわりに〜」が付いている時も聞く（37748・35845・35980）。聞く時は、続き（引く・メクレイド）より先に聞く（change の s4Pend の own）
- ブレイン・スラッシュ：「1つ選ぶ」で条件なしに両方選べた。条件の見方は正しく、効果を選ぶ画面の「くわしく」と一人回しの形にだけ、選べる数の上限がなかった（SoloPlay の modes の表示の tap）。すべての「N個選ぶ」に効く。封印されたクリーチャーも条件に数えていた（modeAltOk）。決断3種の「選ばない」も出さない（mand.js の modesMin）
- 場面 tools/qa/s-both（くわしくの形も）・s-both2（「条件を満たせば両方」の37枚を、満たす・満たさないの両方で）
- 場面 tools/qa/s-lupia・s-lupia2。s-rep1 の 43296・46514 は、聞く順番が変わったので答えの並びだけ直した

## パスワードを変える・届いた報告は、全部の機能を開いた端末だけ（12-27・枝 claude/pw-visible）
- 前は「自己対戦で鍛えるCPU」だけで出ていた（「CPUと構築する」がまだでも出た）。条件を unlockList.js の allOpen 1つにし、画面 ownerOn・サーバー ownerOk(tokens) が全部の券を確かめる。開き方の16通りを owner-latest で確かめる
- 開いたままの前の版の画面は、読み込み直すまでこの2つが断られる（送る券が1つだけのため）
## 入力回数の制限を10分だけ外した（12-27・main 84cef9b6）
- api/unlock.js の FREE_UNTIL（15:16 まで）。過ぎると自動で元の15分10回に戻る。戻す公開はいらない。テスト trywindow

## 自己対戦を、1戦ごとに振り返って直す形にした・相手は環境デッキ中心（12-27・枝 claude/self-review＝claude/cpu-same の上）
- 1戦ごとに負けた側の迷った場面を打ち直し、差がはっきりした手を次の試合から使う（cpuSelfReview.js・cpuFix.js・cpuSelfDecks.js・cpuSelfBg.js）。勝ち越して、確かめでも勝ち越したら「改善の提案」へ。普段のCPUには自動で入れない
- アプリを閉じている間（tools/selfplay/run.mjs）も時間の6割を同じ形に（tools/selfplay/review.mjs・環境デッキだけ）。しくみは cpu-core.md の最後、測った結果は reports/self-review.md
## 人との対戦の通信を減らした（12-27・枝 claude/less-poll＝claude/release-1227b d2ebfdbf の上・release-1227b）
- 置き場の回数が約2.4分の1（25分の1戦で約7,000 → 約2,900回）。版だけを1回で見て、動きがない間は見に行く間を2秒まで延ばす（src/vsPace.js・api/room.js・versus.js）。フレンドと観戦も減らした。くわしくは reports/less-poll.md。テスト room-poll・vs-pace

## CPUのデッキも自分のデッキと同じ一覧で選ぶ（12-27・枝 claude/cpu-deck-pick・release-1227b）
- カードの絵つきの一覧を src/DeckPickList.jsx 1つにして、自分とCPUの両方で使う。押したらすぐ変わり、部屋の戦績は消えない（cpuTake・cpuPrep）。待合画面のCPU欄にもカードの絵と「リストを編集」。テストは cpu-random-test に足した

## 裏の試合のCPUを普段のCPUにそろえた（12-27・枝 claude/cpu-same＝claude/release-1227b の上・release-1227b）
- 自己対戦・CSシミュ・CPUと構築する・環境デッキどうしにも、対戦の記録から覚えた動きのくせ（prof）を渡す。裏の試合は端末の保存に書かない。相性は BENCH_VER で数え直し（前の分は _old）。くわしくは cpu-core.md の最後と reports/cpu-same.md

## release-1227b：夜10時の分をまとめて公開（12-27。main 9c5c9efd の上）
- 改善の案 41件（ideas-1227 aa30715a）、メモの取り込みと順位・ポイント（memo-import 8b08edf6）、もう聞かない・似た働きのカード・CPUの止め方（index-ideas-2 eba8e18e）、人との対戦で効果の自動を切れない・手で軽減は臨時だけ（move-limit-2 e4f9e25f）、よくある質問の残り（qa-sweep-9 3e4951cb）
- 足した物：CPUのデッキ選び（cpu-deck-pick b9abfbae）、裏の試合のCPUを普段と同じに（cpu-same 1febb1f5）、対戦の通信を減らす（less-poll 5e278ec5）、自己対戦の振り返り（self-review d4a6529c）
- 相打ちの結果と盤面が1度に届くと、同時に破壊された自分のクリーチャーの「相手のクリーチャーが破壊された時」が働くことがあった（47483）→ 結果を先に処理する（SoloPlay の tick）
- 人との対戦で、2人が見に行く時刻のずれ方しだいで結果が変わる所（前の版からあった）：36037・36039（攻撃中の裏返り→atkFlNowRef と自動で受ける所）、41119・45062（同時に負ける時の待ちを3秒に）、47491・47492（攻撃先の答えだけ先に届くと攻撃が消えた→mzgo が待つ）
- 場面は OFF=300 のように渡すと、2人目の見に行く時刻をずらして流せる（tools/qa/lib.mjs）。**全部の場面を OFF を変えて流すのは、まだ**（手の空いた時の見回りの候補）
- 44346《衒影鎧 ロストメモリ》は 12-28 に直した（claude/cpu-all-moves）
- 合わせた後の直し：「このターンは、もう聞かない」が、もう一戦の同じターンに残っていた（matchClear に nioOffRef・ocAskRef）。rematch-test に足した

## 改善の案（12-27・枝 claude/ideas-1227・本人が選んだ物だけ・release-1227b）
- 1〜38（23・34 は外した）と、40 CPUと練習・41 版ごとの成績・42 月のまとめの絵・44 まとめて直す・48 大会前のまとめ。題に「案N」のコミットが1つの案。新しい物は src/ideas/、本体には短い呼び出しだけ。計算のテスト tools/ideas-test.mjs。一覧と絵は共有の reports/ideas-1227.md。
- 案41 は端末に版の履歴（dmlog_deck_vers）を残す。書き出しと引き継ぎにも入る。案44 は大会名を直すとポイントと写真も動き、1回分だけ元に戻せる（dmlog_bulk_undo）。
- 入れない番号：23・34・39・43・45・46・47・53（また提案しない）。

## 人との対戦は「効果を自動で処理」を切れない・「手で軽減」は臨時の間だけ（12-27・枝 claude/move-limit-2＝claude/qa-sweep-9 3e4951cb の上・release-1227b）
- 設定は optIn（本人の設定）と opt（実際に使う方）に分けた。人との対戦中は opt.auto がいつも true。保存は optIn だけ
- 「手で軽減」は redHandOk() の時だけ（臨時の間、一人回し、《松本大大大先生》がいる間）。必ず効くシンパシーは handSymp で支払いに入る。軽減4枚を自動にした。くわしくは reports/move-limit.md の「2回目」

## よくある質問：残っていた違い（12-27・枝 claude/qa-sweep-8＝main a62594e8 の上・release-1227b）
- 可能なら攻撃するクリーチャーは、攻撃するまでターンを終われない（対戦だけ。mustOf・lureForce・atkTriedRef）。「攻撃する時、可能なら」は攻撃しなくてよい
- 《振舞の超人》《パラディーンS》（battleLoseTo の mek8・mek8h）、《ヨミノ晴明R》（ocMax・faOc）、《ストラトバッグ》（rpLeave の part）、《テック団》（unNo）、《ラトリエ》（difCost）は、選べるようにした
- 場面 s-rd27。くわしくは reports/qa-sweep.md の「12-27」

## もう聞かない・似た働きのカード・CPUの止め方（12-27・枝 claude/index-ideas-2＝qa-sweep-9 の 3e4951cb の上。ユーザーが選んだ 49〜52・release-1227b）
- 「使わない（このターンは、もう聞かない）」：消王ケシカスなど、使うかどうかだけの問い合わせに出す（`nioCanOff`。必ず1つ選ぶ問い合わせには出さない）。ターンが変わるとまた聞く
- 似た働きのカード：カードの詳細のボタン。`src/similar.js` が効果文だけで比べる（別のデータは要らない）
- CPU が消王ケシカス・王来文具ケシキング・超神星マーキュリー・ギガブリザード・オラマッハ・ザ・ジョニーを使うかを、効果の重さで決める（`denyPick`、src/cpuModes.js。前はコスト5以上なら必ず使った）。864試合で前と同じ強さ（432勝432敗）。前の決め方は、測る時だけ `xnoon` で出せる
- 仕分け表の「文は強制・読みは任意」は、強制の印（force）が付いた行を入れない

## メモの大会記録をまとめて入れる・順位とポイントを1つずつ入れる（12-27・枝 claude/memo-import＝main a62594e8 から・release-1227b）
- 記録を入れる画面の「メモの文を貼って、まとめて入れる」。1大会ずつ続けて貼ると足されていき、閉じても残る。読み取りは src/memoParse.js（決まりだけ・無料。デッキと相手の名前は、記録・図鑑・別名と一番長く合う所で分ける。直した書き方は端末に覚える）、画面は src/MemoImport.jsx、入力済みの印・まとめて元に戻す・自分のデッキのまとめ選びつき。「本戦」などの見出しは読み飛ばす（ユーザー「分けなくていい」）
- 2段目「順位とポイント」（ポイントの画面からも開く）：まだの大会だけを1つずつ。入れる・飛ばす（印だけ dmlog_rank_skip に残し、記録は作らない）。順位のページの文を貼って入れる補助は src/rankPaste.js（スガツールの規約で大量の自動取得は禁止なので、自動では取りに行かない）。テスト：tools/memo-import-test.mjs

## release-1227a：朝7時の分をまとめて公開（12-27・本番。戻す版 11f12f35）
- フレンド（friends 1364283b）、「使わない」1回・どのカードの分か・選べない手順のスキップ（quick-decline 5a5224fc）、よくある質問と組み合わせの直し（combo-sweep df007e19＝qa-sweep-6 入り）、読み違い20枚（index-gaps a469004b）、カードの仕分け表（card-index edf5d41）、対戦中は手で直接動かせない（move-limit 7a67dc02）。合わせた後の直しと残り：release-1227a.md
- 続けて押した時の守り（SoloPlay の tapGuard）は、相手からの問い合わせ（nioQ）と askBox の窓にも効く（askBox.jsx の askTap）。新しい聞く窓は askBox か fx で出せば守られる

## 対戦中は、カードを手で直接動かせない（12-27・枝 claude/move-limit＝qa-sweep-6 c7f59529 の上・release-1227a で本番）
- 人との対戦とCPU対戦で、手札からシールド・墓地など決まりにない動かし方、手でのドロー・めくる・シャッフル・GR召喚・重ねる・裏返すを止めた。決まりは src/moveRule.js（handFree・moveStop）、入口は SoloPlay.jsx の handOk・handNo・moveGate。一人回し、「臨時で動かす」、手で処理する文の間は今までどおり
- 手で処理するカードは20枚だけ（tools/hand-left.mjs）。自動なのに「（手で処理）」と出ていた11枚のお知らせ、引けば攻撃できた「出たターン攻撃できない」、後攻が相手の1ターン目にできたマナチャージも直した。くわしくは reports/move-limit.md

## よくある質問：「読んだだけ」の質問を場面で動かした＋3つの担当の直しを1つに（12-27・枝 claude/qa-sweep-6＝main 11f12f35 の上・release-1227a で本番）
- qa-trigger-replace（c90e4ac5）と qa-fuse-evo（00b7c515）を合わせずみ。この枝だけを入れればよい。場面 s-rd1〜26（約600）、読んだ時の判断が違っていた71件・約80か所を直した
- 主な物：リベンジ・チャンスを手札に持つとターンを終われない、ボルバルザークの負け、相手の呪文のチャージャー、ダイナモで渡る能力、GR召喚の数、自分のシールドを見る・唱える時の「離れた」
- 場面196組・5,245場面、道具のテスト、CPU24試合を確認。くわしくは reports/qa-sweep.md の「12-26 夜」
- 注意：`HENREIJ`（地獄返霊）と殲滅返霊の印は別。`s1Watchers` の under は、進化元ごと離れた時（whole）は evoHost の物だけ働く

## よくある質問の確認：S・トリガー・置き換え・同時の順番・山札切れ（12-26・枝 claude/qa-trigger-replace・release-1227a で本番）
- 公式の質問 805件を見終えた（場面 431件、残りは読んで確かめた物。tools/qa の s-trg・s-rep4〜10・s-sim・s-los）。前半（2d88fd38）は公開に渡し済み。
- 後半の主な直し：エターナル・Ω（与えられた物も）、ターンの残りをとばした時の待機中の効果、メテオバーンの支払い、ガチンコ・ジャッジ（山札を見られない時）、逆転撃の支払い、ドルマゲドンXの禁断コアで止まるのを直す、攻撃した側の「かわりにこのクリーチャーにバトルさせる」（約20枚）、同時に負ける時の順番。一覧と残り5件は qa-trigger-replace.md
- main 11f12f35（release-1226c）を取り込み済み。合わせた時に直した物：はじめて呪文を唱えた時（唱えた時の枚数で見る。43799）、ドルマゲドンXの禁断コア（39113）。tools/cpu-resume-test の「自分の操作が抜けない」は main でもたまに NG（8回に1回ほど）。

## 「使わない」を1回で・どのクリーチャーの分か（12-26・枝 claude/quick-decline＝main 11f12f35 の上・release-1227a で本番）
- 同時に離れる物の「かわりに」（セイバー・エスケープなど）と「使う／使わない」だけの選択は、1回押すと決まる下の窓（QuickAsk.jsx。「使わない」はいつも同じ場所）。同じ組が続く時は順番の一覧を出さず、絵を押すと順番を変えられる（serSwap）。続けて押した時の押し間違い防止は tapGuard。セイバー役がもういない分は聞かない
- 同じ効果が何体分も続く時（マーチ・ルピアなど）は、対象の絵・名前・何体目かを選ぶ画面・一覧・盤面・記録・相手の画面に出す（effTarget.js の whoOf・serNext、SoloPlay の tgtView・tgtTell）。新しい誘発を足す時は mkEff の by に { id } を入れると出る。CPUの画面は前のまま
- 選べるカードが1枚もない手順は、画面を出さずに次へ進む（SoloPlay の emptyRef・emptyHide、advance の h2CostOk。記録に「選べるカードがないので、次へ進む」の1行）。捨てたカードと同じコストなど、前の手順で決まる条件も見る。人との対戦の手札は、無いことが相手に伝わるので今までどおり「次へ」を待つ。山札・公開の画面は残す。場面 s-emp1（15件）
- 場面 s-ser1（8件）、テスト efftarget。レポート quick-decline.md

## カードの仕分け表と、探す手順のスキル（12-27・枝 claude/card-index＝main 11f12f35 の上・release-1227a で本番）
- 似た効果のカードは、まず `node tools/find-card.mjs`（全カードの行に約130種類の札。枚数と代表だけ出る）。足し方・作り直し方はスキル card-find。表は tools/cardidx/（アプリの中身には入らない。src は変えていない）
- **行ごとに読む道具（line-view）は、「スペース・チャージ：闇」の次の「SC―〜」のような行を、前の行といっしょにしないと読めない**（仕分け表では合わせて読む）

## フレンドとフレンド対戦（12-27・枝 claude/friends・release-1227a で本番）
- 設定の「フレンド」：フレンドコード（10字）で申請→承認、一覧、対戦への招待（90秒・合言葉なし）。合言葉の対戦の相手にも、メニューと終わった画面から申請。サーバーは api/friend.js（置き場は部屋と同じ Redis）、画面は src/friend/。
- 本人の印は引き継ぎコードから作る（client.js の keyOf。サーバーには印のハッシュだけ）。引き継ぎコードを変える所は noteMove（src/friend/move.js）を必ず通す。招待の部屋の合言葉は「fr-」で始まり、画面に出さない（isFrPass）。テスト friend-api、画面を通す試験 tools/pvp/friend.mjs（--part 1〜3）。レポート friends.md
- **SoloPlay に useState・useRef を足す時は、1行に1つだけ「  const [名前, set名前] = useState(」の形で**（ほかの宣言と同じ行に書くと、名前の並びが作れず、CPU対戦の「続きから」が新しい版で使えなくなる。cpu-resume のテストで分かる）

## release-1226c：夕方の分をまとめて公開（12-26・本番。戻す版 e452c78b）
- 相手の手札・かかっている効果の札・ループのボタン・マナチャージ1回・臨時で動かす・もう一戦・相手のターンのまとめ・観戦（opp-hand）、好きな場面から（start-from-scene）、マットの位置と大きさ（mat-adjust）、よくある質問と組み合わせの直し（qa-sweep-5 2d771b04・qa-trigger-replace 2d88fd38・qa-fuse-evo 4260342・combo 94d735ef・qa-battle-seal fbd9c99）。合わせた後の直しと残り：release-1226c.md
- **対戦の間だけ覚える useRef を足したら matchClear にも足す**（もう一戦で前の対戦の分が残る）。枝を合わせる時の道具：wip/release-tools の tok.py（語の単位の3つ合わせ）・jm.py（done.json）・qa.sh（場面を組ごとに）・pw.mjs（パワーを足すカードの数字）・scene.mjs（場面から決着まで）・z.mjs（重なり）

## 仕分け表の「読み取りの疑い」506枚の見直し（12-27・枝 claude/index-gaps＝main 11f12f35 の上・release-1227a で本番）
- 見た物：「文は任意・読みは強制」174枚、「文は強制・読みは任意」75枚、「読み取りなし」257枚。本当に違ったのは10枚で、残りは正しい（見た印は card-index の枝の `tools/cardidx/seen.json`）
- 直した物（14枚。点検 `tools/qa/s-idx1.mjs`）：JKパーネイチャー・ウルトラ・ミラクルッピー（ジャンケンをするか聞く。負けたら後ろも働かない）、九龍騎神ドラン・ギレオス・超竜騎神ボルガウルジャック（下を見せるか聞く）、恋葉ココア（出すかは相手が決める）、カクラリコ、飢えと乾き ケローラ、呪木人形ピノキル、罪英雄 クロノパギャラ、夢幻界廊 ヴァリアント（前は何も働いていなかった）、独走状態！鬼無双・カイザー「真剣」・終断β ドルドレイン（条件に合わない時も後ろが働いていた）、頂天聖 レオザワルド・アウルーリー-T8（シールドがあっても離れなかった）
- 選ぶ物をアプリが決めていた2枚を、本人が選ぶ形にした：ワンダーチューン・MOTORS（2枚引いてから、捨てる1枚を選ぶ）、囚われのパコネコ（かわりにバトルする物を選ぶ）。バトルの前に「1つ選ぶ」を聞く時は `batPick`（`batYes` と同じ流れ。窓は askBox の opts）。CPU は前と同じ決め方
- 使うかを相手に聞くようにした物（4枚）：消王ケシカス・王来文具ケシキング・超神星マーキュリー・ギガブリザード・オラマッハ・ザ・ジョニー（前は、アプリが勝手に使う・使わないを決めていた）。CPU の決め方は前と同じ（コスト5以上なら使う）
- **「相手が〜してもよい」で効果を止める物は、`rpAsk`（使うかを相手に聞く）を通す。「相手の画面に聞けないので」と決め打ちしない**

## 好きな場面からCPUと対戦（12-26・枝 claude/start-from-scene＝opp-hand 54587d9 を合わせ済み・release-1226c で本番）
- リプレイの「ここからCPUと対戦」「分かれ目」、デッキの画面の「好きな盤面で練習」。場面→盤面は startScene.js（buildSide）、SoloPlay の prop scene。練習は記録・学習に入れない（CPUの画面は quietStorage）。盤面に新しい状態を足した時は、そのままリプレイに残る（cpuReplay.js の QNO・XNO だけ外す）。テスト start-scene。レポート start-scene.md

## 自分のマットの画像の位置と大きさ（12-26・枝 claude/mat-adjust・release-1226c で本番）
- 画像を足した直後と、一覧の「位置と大きさ」で開く（MatAdjust.jsx）。1本指・2本指・つまみ、縦と横の画面は別々、決めていない方は自動（ちょうど埋まる大きさでまん中）。マットの範囲より小さくはできず、余りのぼかしは公式のマットだけ。絵は対戦と同じ matDraw（playmat.js）。保存は端末の dmlog_mat_adj（画像の割合 x・y と大きさ z）、枠の形は最後の対戦の dmlog_mat_zone。SoloPlay は触っていない

## よくある質問の確認：S・トリガー等と置き換え（12-26・枝 claude/qa-trigger-replace・release-1226c で本番）
- 公式の質問を実際の対戦の仕組みで動かし、S・トリガー等224件と置き換え約100件を見終えて約55件の違いを直した（場面 s-trg1〜3・s-rep4〜6）。G・ストライクの扱い、D2フィールドの入れ替わり、「シールドをブレイクした時」はシールド1つごと、鬼S-MAX進化など。一覧と残りは qa-trigger-replace.md
- 続き（置き換えの残り、同時の誘発の順番、山札切れ）は同じ枝で進めている。

## カードの組み合わせの点検（12-26・枝 claude/combo-sweep・qa-sweep-5 の上・release-1226c で本番）
- 道具 tools/qa/combo.mjs（pair・wide・fuzz・ign・dup・one）と tools/qa/rnddeck.mjs。「無能」の写しと比べて、消えた誘発・2重の誘発・止まる所を機械で見つける。場面 s-mix1。
- 直した物：能力を無視されたカードの「かわりに」・離れない・コストの類がまだ働いていた（sIg・oppLv・cNow で全体に）、両者の「かわりに」が重なる時は番のプレイヤーが先（609.8）、手札の《急襲魚》でターンを終えられない、《獄鬼夜城》2枚で1回しか誘発しない、ブロックした側が先に離れた時の表示。
- 1226c のあと（まだ公開していない）：《ミカドレオ》など11枚が、条件がそろった瞬間に勝っていた。効果のバトルで相手の「かわりにバトルさせてもよい」（約25枚）が使えなかった。スレイヤーのバトルの後に待ち合って止まる。《ベル・ヘル・デ・ガウル》など3枚が2回働いていた。《完全熱血革命》。行き先の違う「出る時、かわりに」が2つある時は持ち主が選ぶ。
- 12-27：claude/qa-sweep-6 c7f59529 を取り込んだ（この枝1つで足りる）。くわしくは共有の reports/combo-sweep.md。

## release-1226b：昼の分をまとめて公開（12-26・本番。戻す版 ecfae4b）
- 攻撃の宣言と画面（attack-window）、組み方を教える・デッキ一覧（teach-build）、攻撃の流れとコストの直し（qa-sweep-3 b96269f1 まで）。合わせた後に、CPUが数字・種族の新しい画面を押せず止まるのを直した。確かめと残り：release-1226b.md
- **画面のボタンの字や形を変えたら**、SoloPlay のCPUの自動操作（press の字・data-*）も合わせる。wip/release-tools/cpusw.mjs で、CPUが止まらないかを手順の種類ごとに見られる

## 攻撃まわりの宣言・選ぶ画面・盤面の広さ（12-26・枝 claude/attack-window・release-1226b で本番）
- 攻撃する時・受ける時に使う物をまとめて宣言 → 順番 → 処理（strigOrder.js・SoloPlay の openDc/dcDecide_/atkdecl、場面 s-dcl1）。盤面の広さを固定。公式マットは1つの一覧・自分の画像は何枚でも（playmat.js・MatSettings.jsx）。数字と種族は画面のボタン（NumPad.jsx）。選んだモードなどを相手に見せる（pickTell.js・PickShow）。昔の選ぶ画面17か所を今の形に（ownSel・cardTray・optOne）。画面を点けたまま（wake.js）。window.confirm はアプリの中の窓（askBox.jsx。試験は window.__dmAsk）
- バトルの前の確認は batQs/batAsk（場面 s-bat1）。ターンの終わりの選択中に読み直しても番を渡す（VS_RESUME の pa）。くわしくは共有の reports/attack-window.md
## CPUに組み方を教える・チャット2つの整理・空のデッキ・CPUの候補・消したデッキを戻す・固定（12-26・枝 claude/teach-build・release-1226b で本番）
- 「CPUと構築する」のチャットで組み方を教えられる（buildTeach・buildTeachUse・buildTalk、覚えたことの画面、引き継ぎに入る）。チャット2つと振り返りは同じ形（ChatKit.jsx）。新しい空のデッキは保存しない。CPUの使用デッキに「《X》《Y》型」（記録からの予測）を出さない。テスト teach-build。「最近消したデッキ」（30日・元に戻す）とデッキの「上に固定」（deckKeep.js）。レポート teach-build.md

## release-1226a：朝の分をまとめて公開（12-26・本番。戻す版 a5ac370）
- 本物のマット36枚、攻撃・ブレイク中の細い帯（「相手が効果を処理しています」の枠も出さない）、公式の決まりとの違い（rule-gaps）、よくある質問 約1,320場面（qa-sweep、cbcc3ebe まで）、鬼エンド、創世竜の下のタマシード（48038）、CPU対戦の「続きから」。確かめと残り：release-1226a.md
- tools/sweep/vs-sweep.mjs：侵略の場面は、始める前に1.5秒待つ（場面作りで誘発した効果を相手が片づけるまで。101.4 の待ちに止められていた）

## 公式の決まりとの違いを直す（12-25・枝 claude/rule-gaps＝atk-bar の上・release-1226a で本番）
- 効果によるバトルの勝ち負けとスレイヤーの順番（fx/fight.js）、「ブロックされなかった時」はブレイクの前（fx/unblk.js）、相手の攻撃の中止、効果でタップした時、同時に離れた時（603.5c）、断れない効果、3段以上のS・トリガー、動かしていなかった30枚。テスト fight・rulegap。レポート rule-gaps.md（残りの一覧も）

## 攻撃とブレイクの間の表示・プレイマット（12-25・枝 claude/atk-bar＝oniend-under の上・release-1226a で本番）
- 報告だけの枠をやめ、押す物だけの細い帯に（BAR_CSS・barOn、「くわしく」で前のパネル）。マットは自分側だけ、相手のマットは向こう側に（番号だけ送る。自分の画像は送らない）、公式のラバーマット5枚、四隅の白の切り取り、選ぶ所は「デッキ」のタブだけ。src/playmat.js・officialMats.js・MatSettings.jsx、テスト playmat。レポート atk-bar.md
- 12-26 追加：本物のマットを36枚に（src/officialMats.js の EVENT_MATS＋vercel.json に画像1枚ずつの読み込み先 /matimg/）。組ごとのボタンで選ぶ（24枚をこえたら）。「SAMPLE」の文字が入った絵は入れない（ユーザー）。お店の写真も使わない。DMPランキングの「いちばん新しい期」は同じ住所で絵が変わる。公開したら /matimg/ の26枚が本番で出るか見る（手元の通信では公式の画像を読めないので、写しで確かめた）

## release-1225e：夜の分をまとめて公開（12-25・本番。戻す版 80668b7）
- S・トリガーの同時宣言と公式の順番・進化とメテオバーンの直しと進化元の画面・効果を選ぶウィンドウと「する」だけの確認の廃止を1つに。合わせて足したテスト：宣言したS・トリガーが進化クリーチャーの時（trigger-declare の「進化」の場面）。テストの打ち手に「1枚引く」「次へ」を足した。レポート release-1225e.md

## 進化とメテオバーンの不具合4つ（12-25・枝 claude/evo-fix-1225・release-1225e で本番）
- 進化元はクリーチャーだけ（evozone.js の evoSrcOk）・条件は種族で見る（evoMatch）・S-MAX進化はどこにも重ねられない・CPUの S-NEO進化（墓地）は墓地を先に・離れたクリーチャーのメテオバーンは自動で消える（src/fx/mbgone.js）。evo-fix-1225.md、tools/evo-src-test.mjs
- 追加：「進化元なしで出す」は手で動かす時だけ（召喚・効果では出せず元のゾーンに残る）・まとめて出す時に進化元を選ぶと残りのカードが出なかったのも直した
- 追加2：《炎氷渦と鎮魂禍の決断》から出すジャシン帝は本番の版でも再現せず（約1,500回）。「すべて出す」カードと2体のヨビニオンが進化元を聞いていなかったのを直した（evoAskAny・pick の allGo）
- 追加3：進化元を選ぶ画面は、墓地などを先に見出しつきで分けて出す（前は場のカードが先で、墓地が後ろに混ざっていた。ChooseTray の sec）

## release-1225c：午後の分をまとめて公開（12-25・本番。戻す版 2fd8eb0）
- 強制の効果・出る代わりの処理と同時誘発・サイクルペディア・シーザーのCPU・効果を選ぶ画面とメニュー・縦⇔横の切り替え・ループ一式を1つに。合わせて直した物：CPU対戦の「続きから」が覚えられない（nioFnsRef に NK）、「どれか1つ」の大きい画面で断れた（modesMin）、ループの窓が上のカメラに重なる（SAFE_T）。テスト loop-atk-real（攻撃から始まる逆転龍神）。レポート release-1225c.md

## 唱えた後の呪文の行き先（サイクルペディアなど）（12-25・枝 claude/entry-replace-2・release-1225c で本番）
- 場のカードによる「唱えた後、墓地のかわりに〜」（サイクルペディア・ブロッケン・ヴォーン・ダイシャリン・バイラス・ゲイル・クランヴィア・卍 新世壊 卍）は、唱え終わって置く時に場にいるかで決める（公式Q&A 42927。前は唱え始めで固定）。効果・S・トリガーで唱えた呪文にも効く。候補が2つなら選ぶ。決まりは src/fx/castdest.js、手順は finish の castO／castend。テスト castdest。レポート spell-destination.md
- 効果で墓地から唱えた呪文で「自分の手札から呪文を唱えた時」が働いていたのも直した（useTrigger で uFrom を覚える）

## 出る代わりに別のゾーンへ行くカード・同時に誘発した効果の順番（12-25・枝 claude/entry-replace-2・release-1225c で本番）
- 《単騎連射 マグナム》などで出なかったクリーチャーは、S・トリガー・スーパーS・ニンジャ・超次元・GR・革命0・Jチェンジ・無月の門・手札／マナ進化・オーラでも「出た時」などを使えない（useTrigger が noEnterRef を見ていなかった。cipOff）。テスト entry-replace
- 同時に誘発した効果は、全部そろってから順番を選ぶ（後から待機に入る物は setTimeout でなく late() で入れる。ターン側が先）。テスト same-time。レポート entry-replacement-2.md
- 小さい残り（12-25）：《ア：ニーオ：マクア》は出す前に持ち主へ使うか聞く（nioGate／nioq・nioa。CPUは一番コストの大きい物に使う）。「このクリーチャーが出た時」で始まる能力を持つかは文で決める（src/fx/cipstart.js）。ゾロ・ア・スタートは手札進化などの進化元もいっしょに超次元へ、戻る時に進化元がなければ残る。テスト nio・cipstart。tsweep は8分以上かかるので時間切れに注意

## 強制の効果から「しない」ボタンを外す（12-25・枝 claude/mandatory-effects・release-1225c で本番）
- 《カンゴク入道》など、「してもよい」「まで」「好きな数」と書いていない効果は断るボタンを出さず、できる数まで選ぶ（3,628枚。決まりは src/fx/mand.js の isMand / modesMin、印は must / free）。見えないゾーンから条件つきで選ぶ時は公式Q&Aどおり断れる。テスト mand-ui。レポート mandatory-effects.md
- 「〜してもよい。そうしたら、このカードを出す」は、前の部分を決めたら「する」を聞かずに続ける（《Dr.富士山ッピング》など38枚。mand.js の isFollow。前の部分をしたか分からない時は聞く＝askPrev）

## シーザーのCPU（12-25）
- 12-25（release-1225c で本番）：シーザーを、CPUが盤面をまねて先まで試しながら回す（src/cpuCaesar.js・スイッチ cz。252試合ずつで26勝→95勝）。「改善の提案」に足した。《コラプス・ウェーブ》でCPUがいつも自分のマナを戻していたのを、ふだんは相手のマナにし、シーザーでは自分に使う手も比べて得な時だけ選ぶようにした（loop-more.md）

## 効果をためるループ（12-25・枝 claude/loop-stock。claude/choose-effect の上・release-1225c で本番）
- 1周を証明すると「どのクリーチャーの効果をいくつためるか」を選べる。ためた効果は「まとめて使う」「止める」「全部破棄」。2回本物で使って同じ結果の時だけ残りをかけ算（src/loopStock.js・LoopStockUI.jsx、SoloPlay の bulk・nextWait の hold）。ターン1回・離れた時・相手の誘発はルールどおり。テスト loop-stock。詳しくは loop-stock.md
- 本物のカードで、逆転龍神・ヒバナ・フォース・アゲイン（イエス・ザナドゥ）の3つのループで効果がたまるのを確かめた。《アトランティスの海幻》《魔龍バベルギヌス》など、当て直せるカードも選べる。スーパー・S・トリガーのS能力を「使った時のシールドの枚数」で決めるように直した（54枚）。確認は node tools/loop-stock-real-test.mjs。
- 数字のまとめ宣言（「0〜999と∞を全部」）を、ループで何度も使えると証明した時だけ出す（src/numSet.js）。∞は1つの数字として選べ、コスト∞のカードだけに効く。ゆうたの創世竜ループ（ドギラゴン逆・山札0枚）を本物のカードで1周回して確認。ループでためた効果の残りは、強制でも破棄でき、戻すボタンで取り消せる。確認は node tools/num-bulk-test.mjs。

## 毎週のサンプルリストをデッキ機能の全員に（12-25・枝 claude/samples-all・release-1225b で本番）
- サンプル（tierSamples.js）の取り込みと「サンプルリスト」のタブを labOn → deckOn に。Gemini・提案・図鑑への自動追加は実験機能だけのまま（noLearn の印）。図鑑で自分のリスト（deckListId）を付けたデッキは上書きしない。テスト samples-all。画面・ビルドは公開前に。レポート samples-all.md

## 本番公開 release-1225（12-25）
- 12-25 **選んでいる間は番を進めない・見ているカードは山札・確認中に順番を先に決める**（パッチ wip/deck-look。release-1225b で本番）：7777777（s7do）・封印（seal）にも返事待ちの番号。まとめ中の「好きな順序で山札の下」（ordBot）も処理中に数える。人との対戦は、相手がつながって選んでいる間（api/room.js の bz／live）は15秒・5分で先へ進まない。山札の枚数の表示・相手に送る枚数は見ているカードも数える。rest の順番は相手の確認中に先に決められる（ordOk）。点検 tools/order-wait-test.mjs（土台 tools/pvp/two.mjs）
- まとめて1回で公開：CPU対戦の続きから・リプレイ・本物の処理のCPU（提案は「入れる」まで切）・横画面とマーク解説・略称のチャット・使用率の予想の作り直し・CPUに教えるの入口・閉じている間の自己対戦・カードの直し（パッチ 0010〜0027）。戻し先 d850421。
- 合わせてから直した物：リプレイの画面が対戦の画面の後ろに隠れて押せない（重なりの順）・リプレイの字の形・小さい画面で場のカードが切れる・CPU対戦の上のボタンが2行になる・長押しと効果の箱のタイマーで「続きから」の保存が待たされる。
- 確かめ：全テスト160本中159本OK（NG は前からの cobuild）・build・render-test（描画は本物のブラウザで代わりに確かめた）・CPUどうし39試合すべて決着、エラー0・ブラウザで閉じて続きから→決着。
- 12-25 リプレイと続きからの追加4つ（wip/morning/replay-1〜4.patch・release-1225 で本番。先に release-1225/0001-1.patch）：①続きからが閉じる直前まで（届いていない知らせごと覚える）・戻った時にCPUが効果を中止しない ②リプレイの「これは変」（src/cpuOdd.js。盤面ごと端末に残し「あとで答える」へ。答えるまで覚えない）③人との対戦のリプレイ（cpuReplay.js の SnapSide。見えないカードは書かない。テスト vs-replay）④公開のあとも途中のCPU対戦を続けられる（状態を名前で覚える：tools/keep-names.mjs・KEEP_FMT）。reports/cpu-replay.md
- 12-25 人どうしの対戦の自動テスト tools/pvp/run.mjs（画面2つ・この機械の中だけの部屋・始めから決着とリプレイまで）。公開の手順 dm-release に入れた。3組のデッキで通過。

## CPU対戦のリプレイ（claude/cpu-replay・release-1225 で本番 12-24）
- 12-24 終わったCPU対戦を1手ずつ見返す（branch claude/cpu-replay・claude/cpu-resume から・release-1225 で本番）：両方の画面の操作の記録（hist）を1秒ごとに読み、違いだけを IndexedDB に書く（src/cpuReplay.js・画面 CpuReplay.jsx・ボタン CpuReplayBtn.jsx）。新しい50戦＋お気に入り30。CPUの計画・先読みの勝率も手ごとに出す。人との対戦・自己対戦では残さない。テスト cpu-replay・cpu-resume。見た目は未確認（写す画面の一覧は reports/cpu-replay.md）

## AIとのチャットの略称（claude/card-nick・release-1225 で本番 12-24）
- 12-24 AIとのチャットのカードの呼び名（略称）（branch claude/card-nick・claude/cpu-resume から・release-1225 で本番）：src/cardNick.js が、送った文の呼び名を手元のカードデータだけで正式名に直す（Gemini の回数は増えない。記号・長音・全角半角・ひらがなカタカナ・小さいッ・読みのちがいを無視、名前の一部、頭どうしをつないだ形、ツインパクトの片面、呼び名の表 NICKS）。順番は 覚えた呼び名 → 表 → いまのデッキ・場面 → さっき話したカード → 環境デッキ → 全カード。ふつうの言葉はカードを扱う言い方の時だけ。迷う時は3枚まで見せて聞き返し、端末に覚える（dmlog_cpu_nick。「覚えたこと」で直す・消す、「旅路は《…》のこと」でも直せる）。入口は cpuTalk.js の nickGate（チャット・振り返り・デッキの動き方）。確認は tools/card-nick-test.mjs。reports/card-nick.md
## CPU対戦の「続きから」（claude/cpu-resume・release-1225 で本番 12-24）
- 12-24 夜 CPUとの対戦だけ：触らなくても解散しない（前は10分）・5分待ちでCPUが先に進まない・閉じても離れても「続きから／新しく始める」を選べる。状態を丸ごと写す src/cpuKeep.js（useState・useRef・タイマーを控える。人との対戦と一人回しは素通し）、選ぶ画面 src/CpuResume.jsx、SoloPlay は控えの入口・見張りの印・待ち時間の時計。置き場所は IndexedDB（記録とは別）。版が変わった保存・こわれた保存は「新しく」だけ。土台は cpu-real 74a0edc＋パッチ 0010〜0025。人との対戦の道は直す前と8試合のやりとりが一致。残り：ビルドのやり直し・全テスト・試し対戦・iPhone。くわしくは reports/cpu-resume.md
## 入口の移動（claude/cpu-teach-entries・cpu-real の上・release-1225 で本番 12-24）
- 12-24 CPUの自己対戦（改善の提案）と CSシミュレーターの入口を、設定の「持ち主だけ」からデッキの「CPUに教える」へ移した（見える条件は trainOk のまま。設定からは消した）。デッキの画面では裏の自己対戦が休む決まりなので、この2つを開いている間だけ bgScreen="decktool" にして休ませない（閉じてデッキの画面にいる間は、前と同じく休む）。確認：tools/screens の3役・screens/cssim/selfnow/owner-latest/unlock。残り：公開前のビルド・全テスト・iPhone の見た目。

## CPUが創世竜ループの導入を目指す（claude/self-bg・release-1225 で本番 12-24）
改善の提案 flag:intro（自動では入らない）。創世竜ループの勝ち 128試合で31→55、提案を全部入れた状態で192試合21→38。「クリーチャーを1体までしか出せない」がタマシードも止めていたのを直した。詳しくは loop-intro.md
- 12-25 ループの番の待ち時間を短くした（166→36秒・159→52秒、勝ちは同じ）。動画の回し方の提案は創世竜ループでは今の入れ方のまま（187→156勝に減っていた）。ブランドで破壊できる相手がいない時は手札を捨てない。ジョーカーズの部品を残す形は勝ちが増えず入れない。提案を全部入れたCPUは今のCPUに576試合で368勝208敗。番の長さは tools/headless/turntime.mjs で測れる

## CPUが捨てたカードの「出た時」を使わない（claude/self-bg・release-1225 で本番 12-24）
- 12-24 《旅路》で《メラベンチャー》を捨てても出さない（ユーザー報告）：処理は正しく、CPUの押すボタンの形が「この能力を使う：〜」に合わず必ず「使わない」だった。手順 borrow の全カードで、得になる能力を使うように直した（cpuModes.js の borrowVal・テスト cpu-borrow）。何を捨てるかも考えるのは提案（flag bdisc。640試合で338勝302敗）。くわしくは reports/cpu-borrow.md

## 自己対戦をアプリを閉じていても（claude/self-bg・release-1225 で本番 12-24）
- 12-24 .github/workflows/self-play.yml（1日4回30分・無料）→ tools/selfplay/run.mjs → 枝 self-data の self-play.json（勝ち負けの数だけ）→ src/cpuSelfCloud.js（自己対戦の画面を開いた時だけ読む）。端末の自己対戦は src/cpuQuiet.js で保存に何も書かず、画面を触る間は休む。テスト cpu-selfcloud・cpu-quiet。くわしくは reports/self-bg.md

## 対戦AIを本物の処理で（claude/cpu-real・release-1225 で本番 12-24）
- 12-24 夜 提案3件（flag cost/swap/first/fxsel・decl・guide）。3つとも入れて今のCPUに288試合184勝104敗。自己対戦（cpuSelfReal.js）を本物の処理に。相性の記録は提案を入れると測り直し（benchFresh）。先読み・学習・デッキ別調整・相手の番に考えるは効果なしで不採用。main d850421・cpu-proposal-1・fix-queen-lupia を取りこみずみ。残り：ビルド・全テスト・画面。
- 12-24 画面なしで本物の対戦を回す道具（src/headless・tools/headless/bench.mjs・scenes.mjs・tune.mjs）と、提案1件「カードの決まりをきちんと使う」（flag cost・swap・first・fxsel。src/cpuSwap.js・cpuModes.js。288試合で161勝126敗）。《クイーン・ルピア》の身代わりが終わらない不具合も直した。くわしくは reports/cpu-real.md
## 画面の整理（claude/screen-tidy・本番済み 12-24）
- 12-24 下のタブは6つのまま、長い画面を短くした（ユーザー「変えない」）。ホーム：使用候補は2行・記録は2行ずつで30件、押すと中身と編集・削除。分析：小さなタブを上へ折り返し、表とグラフは1行にたたむ（開け閉めは dmlog_folds に覚える。src/Fold.jsx）。デッキ：対戦する／デッキ／CPUに教える。デッキの一覧は「一人回し・分析」「直す」と「…」。チャットの上は3つ（デッキ・考え方は「覚えたこと」の中）。設定：保存は1行、引き継ぎ・自動の控え・書き出しは1項目、外のサイトはリンク集、AIのキーは別項目、自己対戦・CSシミュレーター・届いた報告・パスワードは「持ち主だけ」。青い字を明るく（thA・GAME.link）、カレンダーの色の説明、集計画面の削除に確認。機能は消していない。
  ・見た目の確認（同じ枝）：iPhone の幅（390・360）で6画面と中の34画面を、記録あり・0件・長い名前で撮って確かめた。直し：暗い背景で読めない茶色と緑の字、編集・削除の薄い絵、先手/後手の折り返し、大会別の絞り込みのはみ出し、予想のグラフの名前切れ、つぶれた絵、短い画面の下の余白、たたむ箱の下のすき間、ポイントとデッキの一覧の上の線。絵 screen-tidy-after.png。
- 確認：tools/screens（ブラウザも react もなしで画面を押して回る道具・テスト screens）。残り：ビルド・全テスト・試し対戦・iPhone の見た目は公開前に。

## 持ち主の条件（claude/owner-latest・本番済み 12-24）
- 12-24 CPUが待っている間に効果をやめていた直し（branch claude/fix-darkmasters・本番済み 12-24）：《悪魔龍 ダークマスターズ》で相手の手札が届くのを待つ間を「同じ画面が続いた」に数え、届いた時に「選ばない」で1枚も捨てさせずに終わっていた（裏の対戦で多い）。《7777777》の山札の上を待つ間も同じ。裏の対戦（cpufast）は見張りの回数を 14→60（同じ約10秒）。
- 12-24 持ち主だけの画面（届いた報告・パスワードを変える）は、いつもいちばん新しいパスワード機能を開いた端末だけに出す。機能の一覧を src/unlockList.js の1か所にまとめた（足すだけで条件が移る。テスト owner-latest）。

## 不具合の報告（claude/bug-reports・本番済み 12-24）
- 12-24 **CPUの苦手な相手・山札切れ・自己対戦中の表示・CPUの統合・読み込み**（claude/improve7・本番済み 12-24。くわしくは reports/improve7.md）：
  ・苦手な相手：バード28%・デモニオ3%は簡単な練習用の対戦だけの数字。本物の対戦のCPUどうしなら 29勝19敗（60%）・22勝20敗（52%）で、苦手ではなかった。先読みの直し3案も試したが差が出ず、入れていない（攻撃の先読みは0番が「ふつうの手」ではなく「プレイヤーを攻撃」なので、答えの差が小さい時はふつうの判断に戻す案：51/112）。
  ・山札切れ：自分の山札を減らす使い方・選び方を、残りが少ない時は避ける（cpu.js deckRisk・SoloPlay useStep/ownPickVal）。山札切れの出る9組で負け 9→2、ふだんの45組は 46勝44敗で弱くなっていない。
  ・自己対戦中の表示（selfNow.js・SelfNow.jsx・テスト selfnow）。対戦するCPUは統合した1つだけ（cpu.js buildCpuProfile(ALL_ME)・テスト cpu-one）。
  ・読み込み（docs/features/loading.md）：起動 302→279KB、デッキの「分析」902→6KB、小さい更新のあとの読み直し 1194→118KB。
- 12-24 **公開前の試し対戦の道具**（claude/improve7・本番済み 12-24）：tools/cpumatch（CPUどうしをブラウザなしで戦わせ、止まり・例外を同じ形で再現。docs/features/cpumatch.md）。220試合ほどで、ドローが消える例外（12-24 の本番で別に直っていた）と、両方の画面に効果が出た時にCPUどうしが待ち合って止まる不具合を見つけ、後のほうを直した（cpuTick の myFx）。
- 12-24 AIに教えたプレイを柔軟に考える（branch claude/teach-flex・improve7 から＋cs-sim-read2 を取りこみ・本番済み 12-24）：教える会話は Gemini が主役（src/cpuTalk.js・cpuThink.js。場面の盤面・カードの文・候補と勝率・会話・教え・前からの頼みごと HOUSE と裁定 RULINGS を毎回渡す。1つの言葉に1回。モデルは GEMINI_THINK_MODELS＝helium→4-hydrogen→3.8-flash、無料だけ）。教えは目的・理由・場面・例外（notes.les）。教えが関係すると先読みを止めていた（rlGate）のをやめ、寄せる点を勝率に足して比べる（teachPrior・weighTaught。「絶対・必ず」だけ teachHard）。控えの読み方が逆の意味に読むのを直した（readLocal）。作戦（thinkPlan）と前に教わったことの見直し（cpuRecheck.js。1回だけ・残りだけ聞く）は「改善の提案」を通す。ふつうの教え4つを入れた時の勝率：前43.5%（先読み0回）→後61.2%、教えなし69.5%。未確認：本物のGemini・本物の画面・ビルド。レポート teach-flex.md、テスト tools/cpu-think-test.mjs。
- 12-24 **公開前の試し対戦の道具**（claude/improve7・本番済み 12-24）：tools/cpumatch（CPUどうしをブラウザなしで戦わせ、止まり・例外を同じ形で再現。docs/features/cpumatch.md）。180試合ほどで、ドローが消える例外（12-24 の本番で別に直っていた）と、両方の画面に効果が出た時にCPUどうしが待ち合って止まる不具合を見つけ、後のほうを直した（cpuTick の myFx）。
- 12-24 **見やすさの3つ**（claude/improve7・本番済み 12-24。案3〜5）：ログの「自動で選んだ」の印と候補（autoNote → 履歴の auto）・バトルゾーンのカードに「ターン1回／使用済み／午後6時から／木曜の能力」（markText.js markOf）・「かわりに」の効果をカードの絵つきの帯で知らせる（flash と相手のログから replOf）。
- 12-24 「CPUと構築する」「自己対戦で鍛えるCPU」のパスワードを、設定の「パスワードを変える」で自分で決められる（持ち主の端末＋6桁のコード。置くのは scrypt のハッシュだけ。テスト passchange）。
- 12-24 解放の6けたのコードと報告の知らせは Discord へ（報告は DISCORD_WEBHOOK_URL、コードは DISCORD_CODE_WEBHOOK_URL、コード用がなければ同じ所。なければ・送れなければ LINE。api/_notify.js・テスト notify）。
- 12-24 デッキ機能を開いた端末から上は、DmLog の中から不具合を送れる（盤面・直前の操作・処理の途中つき）→ 持ち主の「届いた報告」と、非公開リポジトリ dmlog-reports の Issue に出る。src/report・api/report.js・api/_oidc.js・tools/report-*.mjs・tools/reports-repo。SoloPlay は報告のボタンと boot（報告の盤面から始める）だけ。くわしくは docs/features/reports.md。テスト report。残り：非公開リポジトリを作る・ビルドと実機の確認。

## 手が空いた時の点検（claude/idle-fixes・本番済み 12-24）
- 12-24 **全カードの誘発の点検**（claude/trigger-sweep2・本番済み 12-24）：12,145枚を実際のエンジンで動かし、7,419枚（18,807通り）を試した。直した4つ：効果の途中の手順が待機に入って例外（14か所）・ターンのはじめのドローで例外・効果で手札から出すと「手札から出た時」が誘発しない（出た番号が ent を上書き→ entK に分けた）・レオの革命2の条件を見ずに S・トリガーを与える。共通の仕組み：S・トリガーで出したクリーチャーの出た時が2つあると1つにまとまる（19枚・未対応）。道具 tools/sweep/・テスト tsweep。レポート reports/trigger-sweep.md
- 12-24 午後 **誘発の点検の続き**（同じ枝・本番済み 12-24）：S・トリガーで出したクリーチャーの出た時2つを別々の効果に（19枚）。ほかのクリーチャー・引いた時・墓地・タップ・召喚によって出た時などの型を足して317枚を流し、次元の嵐 スコーラーの例外を直した。試せた枚数 7,619。詳しくは reports/trigger-sweep.md。
- 12-24 夕方 **相手がいる時の誘発と回数の決まり**（claude/trigger-sweep3・本番済み 12-24）：2つの画面で対戦させる点検の道具を作り727枚を流した。直した6つ：攻撃の返事を待つ表示を閉じると攻撃の続きが働かない／「それと同じ名前」で固まる／「〜を持つクリーチャー」で例外／各ターンに一度の離れた・破壊された時が何度も働く／各ターンに一度の攻撃する時が2度目の攻撃で使えない／ギーガ・マスクド・ギガタックの「1枚」。詳しくは reports/trigger-sweep.md。
- **全カード共通の決まり（ユーザー 12-24）**：カードの文に「自分の」「相手の」などの制限や書き方がない場合は、お互いのクリーチャー（カード）を指す。
- 12-24 **全カードの点検が終わった**（claude/full-card-audit・本番済み 12-24）：紙の12,145枚の文を全部読み、本番と比べて1,056枚の読み取りを直した。質問3〜6の答えも入れた（src/fx/hq.js）。くわしくは docs/reports/full-audit.md。手動ボタンはまだ消していない（ユーザーが報告を見てから）。
- 12-24 **一部だけ自動だった十数枚（同じ作りを含めて約70枚）を本文どおりに直し、手動で能力を始めるボタンを14枚だけに残して消した**（claude/full-card-audit・本番済み 12-24。src/fx/hd.js・tools/hd-test.mjs）。相手に選ばせる処理は faAsk（相手が相手待ちの間でも先に答えられる：answerFirstHD）。くわしくは docs/reports/full-audit.md。
- 残り：CPU対戦・2台対戦の画面で確かめる。本番入りは fix-1224c の後の最新 main に合わせてから（ユーザーの返事待ち）。
- 12-24 紙のデュエマにないカード（デュエプレ・家庭用ゲームだけ）531枚をカードデータから外した（claude/full-card-audit・本番済み 12-24）。一覧と根拠は tools/carddata/non_paper.json・docs/reports/non-paper-cards.md。取り込みは build_cards.py → non_paper.py（公式の番号が付いたら自動で戻る）。
- 方針（ユーザー 12-24）：能力を手で始めるボタンは、自動で処理できないカードのための応急処置。全部自動で処理できるようになったら消す（今は消さない）。
- 12-24 決めてほしいこと7：「唱えたのが〜の呪文なら」（【SPF】13枚）は、このターンに唱えた呪文の記録（lastCastRef＋lastCastAtRef）がなければ満たさない・履歴に理由。ほかのターンの古い記録は使わない。
- 12-24 ユーザーの答え6：「相手の〜を1体選んで破壊し、カードを1枚引いてもよい」は破壊しなくても引ける（effects.js：draw を may・ifPrev なし。ザーディクリカ・アカシック・B）。
- 12-24 ユーザーの答え（決めてほしいこと1〜5）：①ダイヤモン星が J・O・E・B・A・D・B・A・D・S・シンパシー・無月の大罪・マスターB・A・D・ガイアール型・マスターG・O・D・S も止める ②名前を選んで能力を無視（ハードコアなど）：能力の確かめ `!(x.seal||[]).length` を全部 `!sIg(x)` に（バトルゾーンの印 bz・相手には sl+ig で「能力無視」）、使う時の無視もバトルゾーンだけ ③キャディ・ビートルは相手のクリーチャーだけ（確認のみ） ④ドッコイ：手札に戻してから1体ずつ「マナに置く」を選ぶ（a15Q の modes・fxa dokkoiMana） ⑤超魂X：読み込む時に見出しを外し自分の能力に・下の分は f.sx、change() の soulSync で上のクリーチャーの文に足す（前の soulX/soulSteps/soulCardPJ の足し方は二重になるので外した）。tools/p24-test.mjs。claude/merge-check-imgevo も更新。
- 12-24 朝 続き4：ユーザーのデッキ29個の未点検191枚 idle-K（src/fx/pK.js・tools/pK-test.mjs）：シビルカウントのS・トリガー（邪侵入ほか4枚）、超鯱城（G城の相手が出た時）、ブラックXENARCH、マッド・デーモン閣下、「各ターン、はじめて攻撃する時」をターン1回（ジャオウガほか4枚）、王道の革命 ドギラゴンの革命0。決めてほしい：ザーディクリカの引く・【SPF】の記録なし。全テスト108本中NGは cobuild・hunt6 だけ。
- 12-24 朝 続き3：Tier3以下（TopTier デッキ解説41種の142枚・DUEL HUB はこの環境から開けない）の点検 idle-J（src/fx/pJ.js・tools/pJ-test.mjs）：16件（ゲンムエンペラーの墓地ムゲンクライム、カイザー・ルピア、ハイパー・ザ・ジョニー、メリッサ超魂X、ボン・キゴマイム、[水(3)]召喚の戻す10枚、ボルメテウス・リバースのハイパーモード、フミガルド、王道ジョリー、ラスト・バースト9枚、ゴルギーオージャー下限、G・G・G/G・ゼロ条件、Q.E.D.、黒像、ソンクン、マーダン＝ダイロウほか）。決めてほしい：ドッコイの置換・超魂Xの残り7枚。全テスト107本中NGは cobuild・hunt6 だけ。
- 12-24 朝 続き2：ラグーン・マーメイドの自分の山札の上も表に。環境デッキ81枚の点検（idle-I・src/fx/pI.js・tools/pI-test.mjs）：三眼槍の封の負けるかわり、武将利の2倍、ダイヤモン星が s6/qa4 の軽減も止める、条件「マナ武装 N:」「〜より多ければ」、インビンシブル・ギャラクシーの表/裏。決めてほしい3件（J・O・E／エモーショナル・ハードコア／キャディ・ビートル）は morning-review.md。img-evo と合わせた形は claude/merge-check-imgevo（6か所）。全テスト106本中NGは cobuild・hunt6 だけ。
- 12-24 朝 続き：ミッチー（daytext.js nightOf/nightNow・対戦で時計）、サイバー・S・マリン（s6 drawTAll・盤面に dT）、スペル・デル・フィン／ラグーン・マーメイド（src/fx/openinfo.js・盤面に ho/dt・相手の画面の手札/山札から一覧）、ロックマンは dayFix 済みで一覧から外す。残り7行は冗談6枚。tools/p24-test.mjs。全テスト105本中NGは cobuild・hunt6 だけ・build OK。
- 12-24 朝：処理漏れ一覧を 高4・中0・要確認9（残り13行：冗談8・相手の見えない情報3ほか）まで。8回分（相手の攻撃に反応・別コスト/置きかえ・付与・進化/離れる・コストバトル・ブロック/マナ・呪文/フィールド・ゾーン）で約200枚。全体の変更：付与パワーアタッカーをバトルに足す、キング/ディメンションの超クリーチャーは始めから超次元ゾーン、相手が出た時の二重発動（12枚）、playerGuards、c4「。その後、」。全テスト104本中NGは cobuild・hunt6 だけ・build OK。朝の確認 /mnt/project-files/dmlog/reports/morning-review.md（変更前/後の画像つき）。本番待ち。
- 12-23 夜 2回目：墓地の儀・インテリエイル・八叉ノ蛇神・カツキング・ゲンム-MAX・ドラマチック息子（s5.js・p1.js）。
- 12-23 場が与える「シールドゾーンの〜に G・ストライク」を効かせた（p1.js gsGrantP1）。効果の処理の画面に「能力の文」と「直前の処理」を1行ずつ出す案。報告 docs/reports/idle-proposals.md。
## 12-23 カード画像・ゾーン進化（ブランチ claude/img-evo＝img-art＋evo-more・まだ main に入れていない・朝にユーザーが確認）
- 全テスト 102本中 NG は cobuild・hunt6 だけ（以前から）。JSX は typescript の変換で構文OK。CPU対戦・画面での動きは未確認。まとめ /mnt/project-files/dmlog/reports/morning-review-images.md
- 手元点検 tools/carddata/image_dupes.py（別のカードと同じ画像・両面の表裏の取り違え）：今のデータは0件。update.py：探し直した画像（missing.py）も check_images.py で確かめる・名前の確認を最低15分。テスト tools/imgart-test.mjs。
- 画面：別のカードの画像IDは表示しない（cards.jsx pickArt）。デッキの行の1枚ずつの絵柄（a）を一人回し・対戦の盤面（場のカードの art）・拡大表示・初手の確認・相手のバトルゾーンにも出す。
- 12-24 続き（同じブランチ）：ソウル「(K)(K・ソウル)クリーチャー」を【SL-K】に読んで soul フィルタ（effects.js soulTok・soulsOf・parseFilter・matchFilter。進化元・選ぶ・数える・常在の約25枚、前はどれでも合っていた）・超無限GR進化（a14 deckEvoA14 kind gr、SoloPlay GR_EVO：上から何枚かを裏向きで）・まとめて出す途中の進化元なしは出さない（fxDo の pick）・Mデッキ進化を効果・手で出す時も（evoDeckAsk・evoGo の a14rest）。テスト tools/evo-rare-test.mjs。
- 一覧：tools/evo-scan.mjs（進化の書き方ごとの読み取り）。進化の能力を持つカード（面）842。墓地進化30・マナ進化23・手札進化10・シールド進化2・山札進化12・Ω5・超無限22 ほか。
- 直した：超無限進化・Ω（3つのゾーンから1体以上：シャングリラ・イギー・ダイヤモンド・クレバス）／進化GV・Ω（墓地・マナ・バトルゾーンから1体ずつ：シャングリラ・エデン・アルキング）／コストの合計（バロXGXディアス・ストームG・XX）／文明が揃う（ハカイ・デストロイヤー・オルトロス・オーケストラ）／進化元のカードが2枚以上（ライジングNEX）／「ドラゴン3体以上」（アガペリオス）／「〜いずれかのクリーチャー」（バルカディア・NEX など5枚）／進化クロスギア（バトルゾーンのクロスギアに重ね、クロスを引きつぐ）／効果・S・トリガーで出す進化は進化元がなければ出さない（801.1）。CPU も同じ決まりで出せるかを見る。
- 残り：ソウル（(M)(M・ソウル)）進化の条件・超無限GR進化（ガチャロボ）・オレ進化／パック進化（ジョーク）は手で処理。テスト tools/evozone2-test.mjs。

## 12-23 環境デッキ・CSシミュレーター
- 12-24 CPU のハンデスの枚数（branch claude/mana-untap-loop・本番済み 12-24・担当 handes3）：《悪魔龍 ダークマスターズ》（相手の手札を見て3枚まで選び、捨てさせる）で1枚だけだった原因＝相手の手札を見て選ぶ画面に CPU の選び方がなく、ふつうの「決定（N）」と同じに1枚選んだらすぐ決定していた（効果の読み方・相手の手札の枚数ではない）。直し：src/cpuHandes.js handesNext（理由がなければ最大まで・強いものから、マッドネス・手札から捨てられた時のカードは「まで」なら選ばない）、相手の手札を見て山札に戻すものも同じ。同じ穴：自分のカードの「N枚まで手札・バトルゾーンへ」も1枚で決定していた→ pickMore で選べる限り選ぶ（墓地・山札・マナ・自分のバトルゾーンを手札へ・相手の効果は今までどおり）。「相手の手札を見てN枚」でNが2以上は ダークマスターズ・ダークネス・ロマノフの2枚。テスト tools/handes3-test.mjs。レポート reports/handes3.md
- 12-24 スコーピオン＋アトランティスのマナアンタップのループ（branch claude/mana-untap-loop・本番済み 12-24・担当 untaploop）：タップの違いだけで同じ盤面に戻る周で、アンタップしているマナが増えるのを「増えた」に数えていなかったので、ループとして見つからなかった（loopFind findCycle が増えなしとして飛ばしていた）。見つけたら「最後にタップで残すマナを1枚選んでください」（1周の最後に手札へ戻ったカード＝アトランティスの文明を出せるマナだけ。画面の data-untapkeep）→ 選んだマナだけタップ・ほかのマナはアンタップの盤面にして宣言（周の数は残りのタップしたマナ÷1周で増える枚数）。手で区切った1周でも同じ。CPU（kit2）はスコーピオン＋アトランティスだけの周を1周見せたら、青マナ（タップしているもの）を自分で選んで同じ盤面にする。前の組（スコーピオン2枚＋トラップの地版をマナから何度も実行・kitNext）は「創世竜1体につき各ターン1つまで」では1周も回せないので、CPU は狙わない（allowRepeat のときだけ。テスト用）。テスト tools/untaploop-test.mjs（ユーザーの盤面：証明→青マナを選ぶ→最終盤面）・cpu-loop-kit。レポート reports/untaploop.md
- 12-24 創世竜2体の「下に置いてもよい」の2つ目：置くカードがもうAの下にあれば、Aごと（下のカードも）Bの下へ（ユーザーに教わった処理。src/fx/tuckMove.js・tools/tuckmove-test.mjs、branch claude/cs-sim-read・本番済み 12-24）。
- 環境のループデッキの手順（branch claude/cs-sim-read・本番済み 12-24・担当 looprec）：src/data/loopRecipes.js（創世竜＝ユーザーの証明・ヒバナ＝CPUにも、逆転龍神・フィオナ・ジョーカーズ・シーザーは見せるだけ）。Tier サンプルに部品と手順、そのデッキのリストならCPUがいつもループを狙う。テスト looprecipes。レポート reports/loop-recipes.md
- 創世竜ループの省略（branch claude/cs-sim-read・本番済み 12-24・担当 sousei3）：CPU が1周（スパーク→…→スパークが手札に戻る）を見せて同じ形に戻ったら、残り（相手の山札＋クリーチャーの数）を回数で宣言（loopApply＝人のループ宣言と同じ記録・相手の画面に「loop」で送り相手が引く）。自分の山札が減る周・選べない相手のクリーチャーがいる時は省略しない。src/cpuLoopKit.js kit2Snap/kit2Proven/kit2Times、テスト cpu-loop-kit2。ループ中のアンタップは水・自然がなければその文明を先に（前は水がなくて止まっていた）。STAGE=2（ターンのはじめに並べる・OPP で相手を絞る）3試合：3戦とも2回目のスパークのあと宣言→相手の山札切れで勝ち・78〜88秒（前は1回で641秒）。本物の56試合×3：19勝37敗（宣言2試合・2勝）／22勝34敗（宣言1・1勝）／21勝35敗（宣言0）＝後の2回で43勝69敗（38%。前の28試合 13勝15敗・ループなし 11勝17敗）。ユーザーの手順のループに入れる試合が少ない（56試合で0〜4）。自分の山札切れの負けが56試合で4〜9（蒼斬丸の「2枚まで引く」・ジャスミン・ハッスル・キャッスルなどで山札が減る）。「山札10枚以下・手札3枚以上なら引かない」は 15勝41敗で戻した。tools/cssim-run.mjs に DECKLOG（山札切れの試合のログ）・OPP。
- 創世竜ループをユーザーの証明の手順に（branch claude/cs-sim-read・本番済み 12-24・担当 sousei2）：src/cpuLoopKit.js kit2Next（スパーク→スコーピオン→同じ創世竜の下にアトランティス→シンカパワーでその創世竜を手札へ→心絵で墓地のスパークを山札の下・海幻で探す）。STAGE=2 の盤面で1ターンにスパーク24回・相手の山札切れで勝ち。直した所：スパークは相手に選べるクリーチャーがいなくても相手が引く（手順を飛ばしていた）。本物の28試合：13勝15敗（ループ2試合・うち1勝は相手の山札切れ）。部品・スパークをマナに置かない等の準備の癖は 7〜9勝に下がったので入れない。創世竜2体の「下に置く」2つ目で同じカードを置き直せる（シンカパワー2回）のはルール確認待ちで元のまま。
- 創世竜2体：タマシードがすべて1で実行でき、1周ごとに相手を1つ戻してマナも増える（cpu-loop-kit テスト）。CPU が2体目を目指す（手札の創世竜をマナに置かない）のは測ると 5勝23敗に下がったので戻した。2体そろった時は軽減4のコストで回る（kitNext の cost）。
- 創世竜ループを CPU が回す（branch claude/cs-sim-read・担当 sousei。※12-24：「創世竜1体につき各ターン1つまで」では成り立たないので、CPU はもう狙わない）：src/cpuLoopKit.js（kitNext：スコーピオン2→アトランティス→トラップで創世竜の下のカードをマナへ。1周でタップしたマナ1枚がアンタップに変わり、3周ほどでアトランティス1回＝相手のカードを何回でも戻せる。周のはじめに「やめるか」：12周・相手のカードが減らずマナも増えない・戻す相手がいない）。SoloPlay：manaUseStep の kit、待機は「下に置く」を先、下に置く画面に data-tuckhost（シンカパワーのタマシードはふだんも G-NEO の下へ）、トラップは自分の創世竜・アトランティスは相手を戻し破壊しない・ブーストしない、くり返しの見張りで止めない、ループ中は手早く、部品をマナに置く、パーリ騎士の心絵は山札15枚以下なら自分の墓地を戻す。「タマシード/クリーチャー」もマナから実行できる（前はスコーピオンが実行できなかった）。ダイヤモン星で軽減なしなら回さない。数：window.top.__dmlogCpuLoopKit（cycles・bounces・act。buildReal の止まりの見張りも act を見る）。確かめる用 STAGE=1（tools/cssim-run.mjs）。本物の対戦28試合×2：10勝18敗・9勝19敗（前 11勝17敗）。ループしたのは7試合・4試合（その中で3勝・2勝）。部品がそろう前に負ける試合が多い。tools/cpu-loop-kit-test.mjs。
- 創世竜ループ・ループ学習（branch claude/cs-sim-read・本番済み 12-24）：裏の試合（realGame）でも TopTier のまとめ（ループの手順つき）を入れる。山札6枚以下はマナからタマシードを実行しない。サンプルにループを付けて表示（tierSamples attachLoops / learnTierLoops）。リストがちがっても部品がそろえばループ（cpuGuide loopFor、改善の提案 looproute を入れた時だけ）。創世竜の組28試合：11勝17敗、ループ勝ちは0。→ その後、スコーピオン＋トラップの地版＋アトランティスのループ（ユーザーの指摘）を CPU が回す処理を作った（下の行）。tools/looplearn-test.mjs。
- CSシミュレーターの画像読み（branch claude/cs-sim-read・本番済み 12-24）：FULLPOWER CS 型（上位5＋2列のその他・決勝の印）に対応。Gemini を考える枠なし＋JSONの形指定に、切れた答えも拾う。外で回す道具 tools/cssim-run.mjs（GitHub Actions で本物のCPU対戦48試合、平均57秒、全部決着）。相手のデッキ読み 43%→92%（3枚）。
- CSシミュレーター（12-23 main に入れた・ユーザー「いいよ」。Vercel が1日の上限で公開を断った→次のデプロイで公開）：自己対戦・改善の提案と同じコードの場所に「CSシミュレーター」。分布の画像（Gemini）→リスト（サンプル・自分のデッキ・DUEL HUB〔api/dhub.js〕・AIの仮）→本物のCPU対戦で相性（dmlog_cs_bench、人数の多い組から、画面を開いている間だけ）→スイス式＋決勝トーナメントを何百回→優勝回数順。集めたリストを「相手のデッキを読む」に入れる案を改善の提案に（cpu.js knownDecks は入れた時だけ読む）。src/csSim.js・src/CsSim.jsx・tools/cssim-test.mjs。
- 12-23 環境デッキ（Tier1〜2のサンプル）のバイク：レッドゾーン＝バイクの型でたまたま1位のデアリ型リストが入っていた。tools/tierlists/update.py の選び方を「その型の主流の形に近い入賞リスト」に変更（テスト付き）、branch claude/env-deck-bike で取り込み直し→レッドゾーンはリースバイク（12/21 ブックオフ枚方CS 優勝）に。12-23 本番（ユーザー「本番に入れて」）。

## 中途半端なカードの点検（claude/partial-cards・12-23 本番）
- 12-23 15:0x JST 本番：133d391 を main に（ユーザー「本番に入れて」）。main を取りこんだ後の全テスト 100本中 NG は cobuild・hunt6 だけ（前から）・build OK・dmlog8-1 の公開は完了（上限で止まらず）。同じ公開で待っていたCSシミュレーターも出た。CPU対戦はブラウザのダウンロード先がこの環境で閉じていて未実施。
- 12-23 点検 29（3つ目のセッション）：高93→89・中12→8・要確認138→123（この回で44行）。新しい仕組み：唱えた呪文をもう一度墓地から（サイクルペディア・チュレンテンホウ・ロビン・チャンプ）、山札の上を見る・山札の上から使う（オロチリュウセイなど6枚）、超次元から唱える（ギーガ）、墓地から手札へ・下から墓地へ・山札の下へ・いずれかの墓地へ・捨てた呪文を唱える（チェンジザ）などのきっかけ（s5.js）、墓地からD・D・D（デンジャラス＝ジャック）、鬼エンドのタマシード・クリーチャー、クロスギアのブレイク・バトルする時、ガイアール・ブランド型の軽減、マナから召喚（ヨー・サーク）。部品の外で isCreature を使っていた行（このブランチの前の回）も直した。
- 12-23 全テスト 99本中 NG は cobuild・hunt6 だけ（以前から）。CPU対戦はこの環境にビルドの道具（node_modules）がなく未実施。流星アーシュのシンパシーはこのブランチで効いている（本番待ち）。
- 12-23 一覧 docs/reports/partial-cards.md（tools/partial-scan.mjs：silent-check と verb-check の結果を、SoloPlay が直接見る文・ソースの正規表現で絞る）。最初は 600枚・高 325行。直した：表示だけで止めていなかった制限 49→0（src/fx/p1.js：アンタップの数・攻撃中だけの制限・G・ストライク禁止・数で決まる呪文の制限・追加ターン・TT能力・シールド化・山札を見る・マナの呪文のアンタップ・スケルハンター など）、数で上がるパワー（s6 perPower）、自分の場が与える「すべてのバトルに勝つ」（前は書いたカードだけ勝っていた）、「勝っても破壊される」。テスト tools/p1-test.mjs。
- 12-23 同じブランチ：対戦の山札の公開は見せた側が待たずに処理し、相手の確認の画面にカードの今の場所と処理を出す（回収したカードを見せるだけの時は今までどおり待つ。src/fx/rvwait.js rvWhere・rvLog）。

## リリース前確認（カード自動化）
- 12-23 本番：claude/jozai-14 を main に入れた（改善の提案とぶつからず、マージ後の全テストも cobuild・hunt6 だけ NG・build OK）。
- 12-23 claude/jozai-14（91baf09）：全テスト 96本中 NG は cobuild・hunt6 の2本だけ（以前から）。build OK。CPU対戦2戦（@sparticuz/chromium）：決着2/2・止まり0・エラー0・手で処理の依頼0。
- 前回の本番（12-22 21:09・未自動176）から未自動 176→27（自動 99.8%・全12478枚）。残りは冗談・パック・会場のカードだけ（わざと残す）。
- 気になる点：2戦目（クローシスアビス 対 青黒アビス）の先読みが6回とも答えなし・平均4秒（1戦目は15回答え・平均0.2秒）。止まりにはなっていない。カード画像（公式サイト）はこの環境から読めなかった（対戦には影響なし）。

## これまでのまとめ（くわしくは git log）
- 12-23 CPU対戦AIのさらなる強化（branch claude/cpu-ai-plus・本番済み 12-24・入れるかは持ち主の「改善の提案」）：20項目＋αを look-eval（同じ配り・1000戦・ふつうのCPU相手・基準 AIM=1 N=16 70.5%±2.8）で測定。効いた：①相手のデッキを読む（わからない時 66.0→重なりで読む 69.3%。SoloPlay の lookView・スイッチ infer）、⑳手札のトリック（cpuSim の trap：ニンジャ・ストライク・逆転撃・革命0・ターンの終わりに出る。G.opt.traps。入ったデッキ相手 69.4→71.3%・誤差内。スイッチ traps）。差なし・やめた：②とどめの読み切り 70.3・⑤時間の配分 71.0・⑥⑮相手の予測 70.5・⑦勝ち筋 70.0・⑨大きいネット（H64、72.1→71.4）・⑫とどめ警戒 70.5・⑭ブロックの先読み 70.3・半分ずつ残す（Sequential Halving）70.0・候補6つ 70.7。逆効果：③あなたのくせ 66.5。④は以前に差なし。⑧ tools/cpu-rl/matchups.mjs（苦手：相手バード28%・自分デモニオ3%）。⑩ 振り返りの「見直すとよいターン」（turningPoints・スイッチ review）。⑪ は既にある（デッキリストから見えたカードを引く）。⑰ 計画の使い回しと並べ替えの速さ（1回 3.90→3.27ms・判断は同じ・全員）。⑬⑯⑱⑲は作らず。提案のもと src/cpuOfflineProps.js、スイッチ src/cpuFlags.js（dmlog_cpu_flags、lookDecide の q.flags）。
- 12-23 CPUの理解の直し（同じ branch）：振り返りの「このターン《A》をマナに置いて《B》を出すほうがよくない？」を別の手として読み（src/cpuLesson.js altLine・altAnswer）、効果と相手の動きで比べて理由つきで答える。マナに置くカードも失う物と比べる（「置いていい」のタグにしない）。あなたの手がよい時は場面にしぼった教え（lesson）を提案へ→入れると pickUse の lessonUseFx。踏み倒しメタの読み：キャディ・ビートル（「マナゾーンのカードの枚数より」）・Dr.富士山ッピング（手札にあれば〜出す）・マナより重いクリーチャーを見たら踏み倒しメタが刺さる（cpuMeta cheatSeen）。使えるからといって使わない：cpu.js useMerit（除去は倒す価値のある相手がいる時だけ・HAND_PAY の手札が減るほど得なデッキは別）。CPUに教える「無駄撃ちしないで」「使えるからって使わないで」→ useJudge 1つ。スイッチ usejudge（1000戦 70.5→70.5）。テスト tools/cpu-lesson-test.mjs。
- ネットで使った情報：Sequential Halving（Karnin・Koren・Somekh 2013、ICML）、dmwiki（《キャディ・ビートル》は踏み倒しメタ・《真気楼と誠偽感の決断》（パーフェクト・ペテンシー）の効果。カードの文はアプリのカードデータを優先）。
- 12-23 CPUの改善の提案（branch claude/cpu-propose・本番済み 12-24・持ち主だけ）：src/cpuPropose.js（propose／decide。入れないものは key で二度と出さない）・CpuTrainSelf.jsx の Proposals（デッキの画面のタイル「自己対戦・改善の提案」）。自己対戦の勝ち越し（cpuSelfBg.js）は自動で使わず提案に、対戦の記録の負け方のくせ（analyzeReviews：序盤に1体で遠いシールドを割って負ける）も提案。テスト tools/cpu-propose-test.mjs。
- 12-22 自己対戦で鍛えるCPU（12-23 本番・持ち主だけ）：形勢の判断 src/cpuValue.js（特徴24→隠れ32→1 の小さなニューラルネット、自己対戦の局面に勝ち負けで学ぶ）。先読み evalCands の value/depth（数ターン先で止めて点）。2万局で鍛えた public/cpu-value.json は勝つ側70%当たり、同じ時間で今のCPUと互角（400戦 70.9% 対 70.4%）。端末の学習 cpuSelfWorker.js／cpuSelfBg.js／CpuTrainSelf.jsx（同じ配りで席を入れかえ、200局以上・53%以上で端末のCPUが使う）。開き方 api/unlock.js の feature train（実験機能の券＋専用パスワード→LINEのコード。パスワードの自動送信は v3 で1回）。Node の学び直し tools/cpu-rl/value-train.mjs、比べる look-eval の VALUE・DEPTH。テスト tools/cpu-value-test.mjs。
- 12-22 対戦後の振り返り（12-22 本番）：CPUの画面の trace がターンごとの盤面（手札・マナ・場・シールド・相手の場）とした事を src/cpuReview.js（dmlog_cpu_review、8対戦）に残し、あなたの画面が対戦の終わりに CpuReview.jsx を出す（オンオフ dmlog_cpu_review_on）。ターンごとに「なぜ？」は考え（狙い・候補と勝率）を答え、アドバイスは teachCpu（cpu.js discussTurn）。チャットとは別の「振り返り」画面（ReviewScreen。デッキの画面のタイル、オンオフ・あとで＝stock・選んでまとめて答える／消す・全部消す）。チャットの「あとで答える」にも、まとめて答える・選んで消す・全部消す。テスト tools/cpu-review-test.mjs。
- 12-22 CPUへの教えの意図を汲み取る（12-22 本番）：判断の教え（状況を見て・リスクとメリット・意味もなく・不用意に）は atk judge 1つ（cpu.js atkMerit で殴る得と損をその場の材料（速攻・とどめの見え方・相手の盤面と手札と型・倒される・守りのブロッカー）で比べ、くせでは攻撃しない・先読みも止めない）。「2ターン目など」は例・理由は条件にしない・1つの教えで食いちがう決まりを作らない・言い直しで直前の同じ種類の決まりを置きかえる。Gemini に会話の流れと今の決まりを渡して意味を読み直す（aiUnderstandChat。自信がなければ決まりを作らず聞き返す）・覚えていることを聞くで見つからない時も Gemini で答える（aiRecallChat）。何も読めない教えは聞き返す。デッキの画面に「CPUとチャット」（CPU機能を開いた端末）。テスト tools/cpu-teach3-test.mjs、全テストは cobuild・hunt6 だけ NG（以前から）、CPU対戦1戦OK。
- 本番済み：main 19ab1c4（12-21・常在の自動化 12〜87回目まで）。手札を読むCPU、iPhone修正、次に使う候補・環境デッキCPU対戦も本番済み。
- 本番待ち（利用者の「本番」待ち）：誘発の順番・ジャストダイバー・至高の魂、公開確認の止まり、ポイントタブ（サイコロなし）。
- claude/jozai-13 にたまっている分（未反映）：88〜703回目。常在・相手に頼む・条件・読めない文の型を広く自動化（制限・とどまる・予約・ランダム・相手の画面での処理 peek/pairTuck・割り込み・覚醒・条件判定・追加ブレイク など）。文字だけで効いていなかった付与・禁止の効果も効くように直した（126〜128・430〜431回目）。未自動 1267 → 360（97.1%）。
- CPU対戦の確認：88〜221回目の各区切りで2戦ずつ 止まり0・エラー0。全テストは cobuild-test だけ以前から NG。
- 止めている作業：TopTier の動画読み（59本・デッキ解説17件は未反映）。

## 最近の回
- 987-989（12-22・続き20・claude/jozai-14）：常在の読めない条件 16→7種（残りは会場の2枚と、s6PowGate で効くパワーN以上の表示だけ）。「このターン、〜」の1回きりの文（呪文・JG/TT/SC能力・▶の選択肢）を常在に入れない。「このクリーチャーのパワーがN以上なら「W・ブレイカー」を与える」（フーセンの寅さん・ドルツヴァイ）も s6PowGate で効かせる。フーセンの寅さん「パワー12000以上なら破壊」（src/fx/c20.js powDieAt・SoloPlay の状況起因処理の所）。スーパー・S・バック（ザ＝デッドブラッキオ：altAbilities の sback superMana。手札でマナ5枚以上・全文明で、どのシールドでも）。幽忍 ハンゾウ・零幻ノギューゾの[闇(2)]をマナを選んでタップして支払う（cleanText0 で数を残す・fx/d8）。ピッピーP'Sの「自分の《ガイアール・カイザーP'S》が出た時」も覚醒リンク（enterWatchers）。ディアス Z の進化を召喚として扱う（flipself etb：ディアボロス Z の出た時を使う）。道具：tools/unk-scan.mjs・s1manual-scan.mjs、テスト tools/c20-test.mjs。対象のテスト・build OK。
- 984-985（12-22・続き19・claude/jozai-14）：常在の読めない条件 56→16種（残りは「このターン」の呪文の文・パワーN以上（s6PowGate で効く）・会場・スーパー・S・バック）。src/fx/c19.js（ifVariant19：鬼タイム・3枚または4枚・シールド2つ以下のプレイヤー・相手のアンタップ／サイキック／多色・数と文明の数くらべ・「または」「と」「1体ずつ」・同じ種族・下に裏向き・EXライフ・クロス先・マナがすべてタップ・表向きのシールド selfShUp（SoloPlay の強化の元に表向きのシールドを足す）・このターンマナが離れた s5StatHas・火を3体出したターン・相手の攻撃中のブロッカー）。ブロック中・攻撃中・バトル中だけの文は s3BattleBuffs へ（ゼルビア・ワダツミ・K・ラーゲ・ど・真ん中太郎・バブバブ・グレンモルト「魂」・カツムゲン）。ターンの条件と別の条件は「かつ」（雪花の妖精）。シールドで得るS・トリガー（星騎士5枚・ピュアザル・オラシオン・フンボルト・正義帝）。中央G・リンクでリンクを外す（glink centralUnlink／unlinkOne、G・リンクの画面に「外す」ボタン）。ごっつぁん・ホールのバトルで相手の「ブロックされた時」を起こさない（atkres の gottsu）。テスト tools/c19-test.mjs。対象のテスト・eslint・build OK（hunt6 は以前から NG）
- 977-983（12-22・続き18・claude/jozai-14）：未自動 35→27（残りは冗談・パック・会場・「〜事がある」の昔の文だけ。数に出ない穴は冗談の1枚だけ）。G・リンクを3枚・4枚に広げた（src/fx/glink.js：linkGrp／isLinked でまとまりを見る・中央G・リンクは出る時に1体、トライ・G・リンクは両側・中央のまとまりには中央の横・パワーはまとまり全部の合計）。「黒幕」（3枚でリンクした時に各プレイヤーのシールドをすべてブレイク）・破壊神デス（2体とリンクした時・ワールド・ブレイカーと選ばれないは2体とリンクしている時だけ。前は常にワールド・ブレイカーだった）・神王マクベス（4体神）・龍神メタル（デスが離れた時にヘヴィとリンクし直す）。バイオレンス・フュージョン（k vfusion：マナと墓地から名前の違うゴッドをランダムに出してリンク。上限7体（仮））・オヴ・シディア†（攻撃する時：シールドを1つ選び、束の表向きのカードを1枚ずつ使うか聞く ovsidia／ovuse）・超次元ごっつぁん・ホール（手札から捨てて、横綱を+3000して攻撃していたクリーチャーとバトル：gottsuBattle。相手の画面には「ブロックされてバトルした」で返す（仮）・一人回しは手で）・《守護水龍 ハイドランジア》（c7 の OUT_EXTRA：一覧にないカードの中身。相手の画面の oppCard も読む）。説明のない「左G・リンク」「右G・リンク」も読む。常在の条件：「〜ていれば」が条件として読めず常に効いていた（BUCKET-化決闘372 など）・WS−／MM−／NC−・「〜が1枚もない」・マナがすべて〜の文明（manaAllCiv）・バトルゾーンにある間（selfIn）・クロスされていない（notCrossed）・オーラが付いている（auraOn）・シールド・ゴー（sgUp）・自分だけ など約50枚が効くように（effects の ifVariant）。「バトルゾーンにあるすべてのデーモン・コマンドは」が全クリーチャーに効いていたのを直した（s3 bodyOf）。用語のページ（《カード名》になる など2件）がカードとして入っていたのを外した（cards.json・build_cards.py）。道具：tools/glink18-test.mjs・manual-scan.mjs（effectsOf の手で処理）・ask-scan.mjs（条件を聞く）・s3cond-scan.mjs・sb-dump.mjs（staticBuffs の前後比較）。関係テスト・build OK。画面での動き・CPU対戦は未確認
- 969-976（12-22・続き17・claude/jozai-14）：数に出ない穴 7→1（残りは冗談の「結婚してくれやぁ!!」）、未自動 53→35（残りは冗談・パック・会場・あいまいな昔の文と、下の「残り」）。ゴルファウンデーション（このターンに出た自分のエレメントの数 s.entElm・条件 entElm）・エンデザーク（墓地から：ラベルを外す）・復活の儀（s1 の zlink）・真悠（seqmode＝順にひとつ。Iは grant の kws を盤面 gk で相手に送り、相手の画面の entryMetas が読む）・アモン・ベルス（相手が引いたカードを相手の画面で捨てる（選ぶのは相手（仮）））・デストラーデ（条件 entMineEq）・サスペンス（手札から2枚（シールドからは（仮）なし）・ocast all で呪文をすべて）・Law儿-怪Hawk（fxb4 tamaCre：tamaCreFix がこのターンだけクリーチャー・W・パワー8000）・寄成ギョウ（出る側で出た時の能力を消し、相手に h3 で borrow を送る）・リベルラ（oact の fits：useLog の1枚目の効果では選べない）・暗雲タル漆黒ノ魔剣（条件 selfName・soulN）・希望のジョー星（一覧の残りを消しただけ。qa5 で処理済み）・マスターG（stay の coin：半々（仮））・振舞の超人（battleLoseTo＝mek8：相手は破壊されずジャイアント・メクレイド8。いつも使う（仮））・フォルス・リュード（fxb4 forsuRace：相手の場で一番多い種族を相手が選んだことに（仮）・battleMods で+6000）・ミノガミ＆オウ禍武斗（自分のマナの分＋spellto。相手のマナの分は手で（仮））・アクロスラピュタズ（modes：相手の分は h3 の maxSel で相手が選ぶ（仮））・オラマッハ・ザ・ジョニー（盤面 jkc＝手札のジョーカーズのコスト。唱える側が見て止め、相手に捨てさせる。いつも使う（仮））・ジギー／ダンリモス（atk の jg・dnm：言うのは相手のデッキリストで一番多いコスト・カード（仮）。受ける側で墓地／手札）・水神 ミヅハノメノカミ（相手の画面で墓地に置き fxb4 backBorrow で名前を返す・攻撃先を自分のタップしているクリーチャーに変えられる）・メガ・スクラッパー大暴走（fxc7 outsideName）・チェレンコ（shieldstack の stackT → fxb4 cherenko／stackTop）。テスト tools/holes17-test.mjs、カード1枚の s1／s5 を見る道具 tools/watch-of.mjs。関係テスト・build OK。画面での動き・CPU対戦は未確認
- 959-968（12-22・続き16・claude/jozai-14）：数に出ない穴 47→7（未自動 53 のまま）。召喚する時の軽減：いくつかのゾーンから1つずつ（act の groups：テラ・スザーク・ウコン大丸）・墓地の呪文を山札に加えてシャッフル（act deckShuf：リンシャンカイホ）・軽減の後の手順（selfReductions の k after→支払いで redafter：サンブレード・NEX）。バトルする時（src/fx/btime.js＋SoloPlay の battleMods・preBattle）：ジャンケン（チョッキー・DJ・ショー）・切札一家なう・レインバレル・ブラッキー・ボルシャック・フレア（btFirstRef）・ケーキ・カット（cakeUse）・ワンダーチューン・MOTORS（wonderUse。捨てるのは手札のいちばん軽いクリーチャー（仮）・tmp の btEnd はバトルの後で消す）・アカシック・サード（thirdUse・cp）・ベジタバッタ（bswap の neo）・マガツカゼ（【MAGATSU】fxb4 magatsu）。相手の攻撃：アムシオン（atk の nbbo）・ポチョムキン（【AFTERKILL】→相手の画面の afterkill で「攻撃の後」に破壊）・ミラダンテ（skipturn afterAtk。Q&A 49864）・肝っ玉メリー（atkres でブロックしたクリーチャーを nameEq で破壊）・クリスタル・ファランクス（s5 の atked／oatk の atkstop→oppAtkStop）。そのほか：イズモ・フリップル（【COIN】で自分か相手か半々（仮））・ボラッピ（faceup の stGrave）・ウェイヨウ（選ばれない）・獄鬼夜城（atkT＋「自分は、」で brk）・サイバー・O・ホーリー（drawNowRef）・クォーク（change で数える shHandT・perCount shHandT）・ザ＝デッドマン（dhflipall＝dhFlipAll）・バーサス＝ザ＝デッドマン（【WEAPONEQ】）・ディアス Z（flipself）・オール・オーバー・ザ・ワールド（【AOTW】＋相手は h3）・メテオバーン覚醒（レッドゾーンX・ストームG・XX）・ナゾまる・ランスロッド（【FDORON5】）・P'S覚醒リンク／合体龍解（AWLINK を広げた）・アカシック・ゼット／ボルメテウス・サイクル（ocast の thatName・ocastbot）・スペルサイケデリカ（【PSYCHE】相手が選んだ呪文を人が選ぶ（仮））。テスト tools/holes16-test.mjs、効果文だけ読ませる道具 tools/fxtext.mjs。関係テスト・build OK。画面での動き・CPU対戦は未確認
- 951-957（12-22・続き15・claude/jozai-14）：数に出ない穴 91→47（未自動 54→53）。相手のタップしたクリーチャーを名前で指す（s1 の oppThatName→nameEq：D2J ジェルヴィス・アポロヌス・ドラグーン）・見たシールド（「月極の番兵」・ラティウス＝movedto の swapShTop）・置いたマナを裏向き（タブラサ）・偽りの名 ゾルゲ・シャケックラ（NEOの下へ）・ギル・ダグラス（引いたカードを見せて光／闇）・アクターシャ（modes の中の thatPick を bind）・ヘル・オア・ヘル／ミストジアス（「〜時、または〜時、」を2行に）・オドル・ニードル／フェイント・クロウラー（バトルの後：foe と self の eotChk）・レッツ・ハンティング（battleMods でハンティング）・パドマ・ロマサ（各ターンの終わり）・ガガ・ラスト・ミステリカ（draw の leaveDeck）・ラスト・アヴァタール・スーパー・ウイニング・スター（VIC＝rarity）・カンゼンクライム／エルサル・バルティス（ostrig）・ガロウズ（nameThat）・友情の誓い（このDMフィールドを出す）・SV（pfx を条件なしで）・バイオ・K 5枚（s5Atk が手札の unblk も見る・zone hand・selThat）・メンチ斬ルゾウ・パンゲア・ムーン・シロガシラ・ジュカイ・相手が選ぶもの（oact h3：ブルマッスル・オール・オーバー・ザ・ワールド・タクヤ）・キング・ロマノフ（相手が選ぶ1つ（仮））・アカシック・ゼノン（a12twinCast の free）・ウェディング・グレイス・ジャジーガイスト（s5 stat graveIn。自分のターンだけ（仮））・ブルー・ポセイドン（indra の draw）・ルナ・フォートレス（nMoved 0.5）・ワルスラ（f.civThat）・下町のナポレたん（盤面の印 ua：すべてのクリーチャーがアンタップを攻撃でき、可能ならクリーチャーを攻撃）。テスト tools/holes15-test.mjs、穴の数え方 tools/hole-count.mjs。関係テスト・build OK・parse:diff は意図したカードだけ。画面での動きは未確認
- 933-949（12-22・続き14 後半・claude/jozai-14）：未自動 54枚・数に出ない穴（s1／s5 の manual・opp）149→91。召喚する時の軽減を広げた（見せる・そうした場合・マナに置く・手札に加える・3枚まで捨てる max・サイバー／ゴッドを見せる・下限 min・捨てたカードのコストだけ redCost・ナテハ[闇(2)]）・オリジン／ゴッド／ドラゴンのマナの数字（originTwo）・バトルする時のパワー（s3 battleTimeBuff：ギャノバズガ・ゴリオ2倍・帝哲人など）・ブロックしてもバトルしない（チーキ・クーレ・ピーカプ・チョイヤ）・かわりにバトル（グレンモルト・KENJI・ムーンベル）・相手が引いた時（ヤミカバチ・アステリア）・捨てた枚数引く（ドロシア）・ベイB・ウイングアイ・モス・ヨミノ晴明・パルタン・リンクしている時（ガナストラ・リキ・ニュートロン）・相手よりコストが小さい（仁義の超刃・採菌医 ウォンド）・攻撃しているクリーチャーを破壊（スクリーム・ナーグル）・ファイナル・ドロン（ゲーム中1回）・出たクリーチャーとバトル（ゾルゲXIII・三代目Dソウル）・死神ギガアニマ・アウグストIII世・ラブリー・ハート・ハッポウマントラ・フィオナ・ザ・ハート・ルツパーフェ・キリバイ・ルベル・ゴルギーニ・メビウス。画面での動きは未確認
- 899-932（12-22・続き14・claude/jozai-14）：未自動 89→55枚。手札・マナで働く攻撃時（バルチュリス＝攻撃の後・C・T・7・ダーク・ジオス・バロムレイズ：fx/zoneatk.js）・ルナティック進化（fx/lunatic.js、カードのメニュー）・ゴルドラン・スーパー龍解・オーラ（ユリアンラウド aurasplit・ミラダゲンム auraself／leave）・イツァヤナ（useetb all）・STARSCREAM・原死殻（oppFreeCr のS・トリガー）・エクスプロード（h3 loserName）・ブラックダイヤ・タブラサ（DSW＋tapall downOnly）・ガイアール（bmSum・flipself soul・crossto nameHas）・イノセント（stackEvo）・「そのクリーチャーになる」become／cp（アカシック・謎の存在／秘王邪伏メモッタ・模倣の炎 needSel）・横向き sw（Q.Q.QX.・極楽轟破・G.R.QX.：decksw・zonetop・swOff）・フォック raceadd・ゲーム外ランダム（outsideRnd／outsideSearch・exileTag）・アクア・パリン polyall／polyset・デジロン blkswap・フミビロムの書き方・悪・即・斬（twA4 ctx godLoser）・ドライランサー outevo・MAX-Gジョラゴン giveabil。テスト tools/zoneatk・lunatic・aura14-test.mjs。画面での動きは未確認（本番前の CPU 対戦で見る）。
- 822-898（12-22・続き13・claude/jozai-14）：あたりポンの助（c8 の declName＋declKeep→s4IgnoreBy）・ギョウテン・キョウテイ（【GYOTEN】好きなゾーンから探す）・ヴァルカン・アンチャンス（相手の出た時を外し c8 rop mbUnder で下のカードを墓地へ）・マーキュリー・ギガブリザード／ケシキング（useCard：相手の呪文を（仮）コスト5以上で無視）・ブシドー＋カミカゼ・スピリット。数に出ない穴を3つ見つけて直した：①自分のクリーチャーが攻撃する時（allyAtk・eq：auto-count の WATCH に足した。atkSpecial13・【ATKO】・onceX・「その攻撃クリーチャー」の言いかえ・選択肢の中の atk の src）②s1 の見張り（THAT_RE に「する」、相手の出来事でも選んだ・表向きにしたものを指す「その」は通す、bodySteps の言いかえ）③s5（ブロック時のブレイク・onThat）。読めなかった言い方（【OTOPCAST】相手の山札の上を墓地→唱える・相手のマナを全部墓地・パワー以下を全部破壊・オガプー・カッチカチ・プロキオン・コットン【COTTONUSE】など）。886-898：デュエランド（movedMin「こうしてN枚すべてを実行した」）・ケンスケ・フミビロム・パラダイス（s1 の onThat）・デッドダムド・ターンのはじめの覚醒リンク（「−」も【AWLINK】、s5 の二重を出さない）・ゼン／ブラッディ・バレンタイン（c.linked）・ガガ・シリウス（《X》のほうに裏返す name）・s5 bodySteps も選んだクリーチャーの「その」を通す。未自動 89（数え方を広げた上で）。関係テスト・build OK。全テスト・CPU対戦は未実施
- 812-821（12-22・続き12・claude/jozai-14）：リベンジ・チャンスを手札で働くように（trigZone。熱血龍 バトリベンジ＝b7 oppHy・ベニジシ＝oppDw・カプリコン＝oppDsh・クマっ太＝oppEn・カンクロウ・地雷冥土。自分のターンの終わりにも）・頭の言葉つきのターンの終わり（タイガニトロ・マリア）・宣凶師ベトラーレ／ガルベリアス／バルスβ のアンタップ・運命の境界線（dynMax thatCostLt）・邪眼皇アレクサンドルIII世（s5 fromHG＋nameThat）・幽幻人形キヨ＆ヨン＆シー（trigZone handgrave・b7 entName・am all）・ジョリー・ザ・ジョルネード（sumMin）・アル・バビロン（シールド・プラスの後に見せる）・ミノガミ ＜サガ.Star＞（rev0 の word）・シェケダン（与える攻撃の能力を分ける）・ジャストアイデア（noEnt：相手は noCip、自分は ignEntRef）・エモーショナル・ハードコア（declN と盤面の dn → s4IgnoreBy）。手札・墓地の条件つきは満たさない時は誘発させない。未自動 100→90（99.3%）。関係テスト・build OK。全テスト・CPU対戦は未実施
- 801-811（12-22・続き10・claude/jozai-14）：ジェスター・ブレイン（perCount の oppShGone）・刻解人形ジェニー・ジェーン（oact の hiLo：相手の手札の一番大きい／小さいコストから選ぶ）・勝利のアパッチ・ウララー（randPick の show＋f の civOppSel）・エクストリーム・ブレイン（c6 の redoWin：勝つたびくり返し）・オロチム／ここ掘れガウガウ（pick の rnd。相手側は h3）・飛びかかるジャガー（if の btPrev）・ナインエッジ・夜叉（c6 rep の cnt "bzW:種族"）・賢者の紋章（c8 の oppAtkStop → 相手の画面の rop atkstop で相手の攻撃を中止）・魔王ザダン（note の sstPrev → sstAsRef で「シールドがないものとして」）・闇の花カオスヒマワリ（oppSelN）。未自動 111→100（99.2%）。関係テスト・eslint・build OK。全テスト・CPU対戦は未実施
- 733-794（12-22・続き9・claude/jozai-14）：零幻ノギューゾ・AQ NETWORK（シビルカウントの置換）・アアルカイト・ジェイルハウスロック（tapCrStack）・ザトー（if の underCnt・bsToDeck）・Joe／切札ジョー（JOESUM・sumMaxMoved の look／Lt）・ソファ・バニャーニャ・アクア警備員ラスト・ビダダ魔ン・ポップコーン7（costOppSel）・新世界秩序・ボルベルグ（difName）・バザガベルグ・サッヴァーク-MAX・不明な不透明メモッタ（sealmine の onMoved）・シルヴァー・グローリー（shieldstack の that）・ミロク（xgOnPrev・dynMax movedCostLt）・NXワールド・オウマ武斗ン・東大センセー・恋葉ココア・レオルド（askAuto）・ギュウジン丸・ガンザン・断罪スル雷面・天地ヲ別ツ（呪文の本文からきっかけの文を除く）・ロストメモリ・ストームG・XX・王家の秘宝（keepOppSel・oppHyOut）・キンコング・プロジェクト・ゴッド・ヨミとイズモ・ジョーカーズの心絵（heartKeep・heartRest）・テライグニス（tapExceptMoved）・シデン・ギャラクシー・アルカイザム（underShMv）・ガガ・ナオス・魔弾ロマノフ（if の castFrom・notOppSel）・亜堕無・手札の儀・十尾の頂・ドンドン選べナウ・キタロウ・ゴブレット・キング・モモキング（exlOppSel）・シューゲイザー（declHandBattle・costNot）・英知の防壁・雷親父・Disミン・ミラクルとミステリーの扉・スペルギア・イザハヤテ・ブレイズブレス（pltTapManaW）・桃天守閣・ゼッキョウ・バサラ・心転地・アポロヌス（oppShCount）・ルナ・ミステリーマンション（dynMax manaW:）・大地 コンダマ-2（効果で得たササゲール）・アクア・マイスター・チェーン・デスマッチ（chainDM）・スペル・サモニオン（if の scmp）。相手の答えが要るものは「相手に選んでもらう」＋人が選ぶ形（東大センセーと同じ）。未自動 176→111（99.1%）。関係テスト・eslint・build は OK。全テストと CPU 対戦は未実施
- 706-732（12-22・続き8）：悪夢卍 ミガワリ／無敵剣 プロト・ギガハート（s4 の cross。相手の効果で離れる時は byOpp）・アーク・リンク・スパーク（相手の画面で種族を選ぶ：memoNotRace・ownFirst）・ガンヴィー龍樹（h3 の perMvF）・鬼無双 カイザー「勝」（oniRep rep）・カレーパン（altCosts の言いかえ）・剣聖ジゲン（pick の flipface）・イザナミテラス（evoOnSrc）・ウシミツ童子（evoOnThat）・キング・アルカディアスP'S（entryMetas の onceName）・師よ（SHIYO）・禁断 ～解放せしX～（sealGoneA18 に鼓動）・烈王“轟怒”飛流投（look の zone gr）・～脅威の盾～（墓地で誘発・onlySrc）・～海獣戦車～（UNDERMOVE）・運命の決闘（フェニックス1体ずつ2体まで（仮））・センジュオー2枚（grant の perK dynamo）・本能寺カレン（powPer movedPlusW）・ドラグハリケーン・エナジー（movedNames）・戦術の天才 マロク（XGOUTCROSS）・鬼姫ローリエ（matchFilter の rarity）・バインド・EVOチャージャー（grant の exceptMoved）・魔法カオスマントラ（untapT・h3 の perK）・アクア・ギャクテンポインター・ミラクル・ポータル（plIgn の movedOnly）・光源の使徒ラーサ（いまいる HF クリーチャーだけ（仮））。未自動 203→176（98.6%）。全テストは cobuild・hunt6 だけ NG（以前から）。parse:diff は意図したカードだけ。CPU対戦はブラウザがなく未実施
- 669-705（12-22・続き7）：～その怪物、害悪なり～（dblArm）・SC龍飛→SC風流（finish で出す）・仁義無き戦い（【JINGI】相手の画面で相手が選んでバトル）・スイムチャッピー（TT・文明のスレイヤーを両者に）・ゴゴゴ“Z-滅”ドライブ（G・G・G）・パペット・ナイト（1体ずつバトル（仮））・減れば増える（効果で得た「ブレイクした時」）・ジョラゴン・ビッグ100（fxaOact が fight を覚える）・ジェニー・ジェーン（who rand の shield）・バリバリ・ミラックル・土隠雲の超人・極上神プロディジー（s4）・マトリクス／インドラ／バルマンティス・アルティマキャノン（afteratk ultima）・セイント・シャン・メリー（tapAllIds）・パーロック（notVanilla）・罪・獄・殺・バロメアレディ（osealsel）・フューチャー・ハンド／トリプリカ（処理なし）・♪立ち上がる（宣言の後に読み直す。auto-count も）・キラーメガネ（peekdraw）・ザビ・リゲル（差分と tmp）・維新の超人／デビルベッカム（leaveCheck）・ブータン（oppDiscFx で数える）・魔導の剣聖／シデンズ・ソウル（flipcross）・鬼時計（oniClk）・死刀露（selfrecast）・ランブル・C-boy・地震・アイス・メデューサ（place の xGids）・ルベル（to frz）。未自動 203（98.4%）。全テストは cobuild・hunt6 だけ NG（どちらも作業前から）。CPU対戦はこの環境にブラウザがなく未実施
- 659-664（12-22・続き6）：天聖王儀 アルカディア・グローリー（redsFor：相手の一番大きいコストで軽減）・邪竜 フレイム＝グレイス（fgraceRef：相手の攻撃を受けた時に相手に破壊を頼む）・デシブコ・グーチーパ（【JKALL:N】と janken の rounds・負けを勝ちに各ターン1回）・S・マネーキ（vsBattle：バトルのかわりにジャンケン）・消王ケシカス（dblEffs：（仮）コスト5以上が出た時に使う）。安土の超人／パコネコは人には window.confirm で聞く（CPU はパワーで決める）。現実の条件（読めたら・会場・天気・点数）は auto-count で数えない・真聖霊王ネオ・アルカディアス（nasp：ブレイクの受け取りで止める）・芸魔龍馬 バルバトチェス（mgDraw：useLog の差分）・勝熱龍主 モモキング（kdRed：キリフダッシュの支払いの軽減）・幸運の精霊ファイブスター（parseFilter の p3：パワーの最後の三桁）。未自動 240（98.1%）。parse:diff は意図したカードだけ変化
- 642-658（12-22・続き6）：エンペラー・マロル（vsBattle：ブロックされたらバトルせず手札へ）・安土の超人／囚われのパコネコ（s7Guard：「〜してもよい」はかわりのほうがパワーが大きい時に使う）・メロッペ／「古の守護者」／アル・バビロン（shSelfPick：守る側がシールドを選ぶ＝束・表向きから）・ファビュラス一番ドリップ（brCntRef）・パラディーンS（battleLoseTo の handmay：破壊された時の能力があれば手札へ）・Q.E.D.（redsFor の qed）・ブラック・スレイヤー（bslay→攻撃の送りに bsl）・ポゼスト・マフラー／ミナゴロッセオ（【OPPMUSTATK】）・デコローズ（【OPPH3:相手から見た本文】＝相手の画面で相手が行う手順。今後も使える）・帝哲人（loserCost）・ワールド・ストップ（wst）・ワルドバロム（mz0：人の支払いだけ。CPU の支払いは未対応）。未自動 256
- 425-641（12-21〜22・続き1〜5）：相手の攻撃を受ける側の置換・特殊文を1枚ずつ・ランダム・超次元・ガチャ・覚醒リンク・s4 の置換を広げる など。未自動 420→271。くわしくは git log
- メモ：s1Watchers・s5Watchers の opp／manual は auto-count に出ない（続き13の後で約220枚：s1 manual 123（うち「召喚する時の能力」51・「バトルする時」26）・s1 opp 13・s5 manual 71（多くは覚醒リンク・バイオ・K など条件の印）。s1Watchers／s5Watchers を全カードに当てて k が manual・opp のものを数える）。a15list の文は自動にしたら消す（s7Handled か一覧から削除）

## 常に使う道具
- 未自動の数：`node tools/auto-count.mjs`（`--kind 常在`・`--names 文の一部`）。対戦確認：`tools/bot-cpuvs.mjs`。

## 引き継ぎ（2026-12-22・カード自動化・続き20の終わり：残りなし）
- ブランチ claude/jozai-14（main 未反映）。最後のコミット 989。未自動 27枚（冗談・パック・会場・現実の条件だけ）・手で処理の手順が残るのも冗談15枚とロックマンエグゼ（QRコード）だけ。カードの自動化で意味のある残りはなし。
- コードの（仮）は、相手の画面の見えない情報（相手の山札・墓地・相手が選ぶ）やランダムでの近似で、今の対戦の作りでは直せないもの。相手のマナの呪文を唱える（ミノガミ）だけは作りが大きいので手のまま。
- 本番前に：全テスト1回（既知のNG：cobuild・hunt6）・CPU対戦1回。続き19・20で触った対戦の処理（表向きのシールドの強化・ブロック中のパワー・S・トリガーの条件・中央G・リンクの外す画面・ごっつぁん・ホール・スーパー・S・バック・フーセンの破壊・ハンゾウの支払い・ピッピーP'Sの覚醒リンク・ディアス Z）を CPU対戦と画面で一度見る。

## 引き継ぎ（2026-12-22・カード自動化・続き19の終わり）
- ブランチ claude/jozai-14（main 未反映）。最後のコミット 986。未自動 27枚（冗談・パック・会場・現実の条件だけ）・数に出ない穴 1（冗談）。カードの自動化はほぼ終わり。
- 残っている（仮）：常在の「このターン」（呪文の文）・パワーN以上の unknown 表示は害なし。スーパー・S・バック（ザ＝デッドブラッキオ）は未対応。バイオレンス・フュージョンの7体はデュエプレの上限で正しい。
- 本番前に：全テスト1回（既知のNG：cobuild・hunt6）・CPU対戦1回。続き19で触った対戦の処理（表向きのシールドからの強化・ブロック中のパワー・シールドのS・トリガーの条件・中央G・リンクの外す画面・ごっつぁん・ホール）も CPU対戦と画面で一度見る。

## 引き継ぎ（2026-12-22 21:40Z・カード自動化・続き18の終わり）
- ブランチ claude/jozai-14（main 未反映）。最後のコミット 983。未自動 27枚・数に出ない穴 1・effectsOf の手で処理 15・条件を聞く（自動で答えられないもの）7：どれも冗談・パック・会場・現実の条件。カードの文の自動化はここで一区切り。
- 残っている（仮）：中央G・リンクの「リンクを外してもよい」は未対応・ごっつぁん・ホールのバトルは相手の「ブロックされた時」が起きる・バイオレンス・フュージョンの上限7体・常在で読めない条件はあと約60（「このターン」は呪文の文で害なし、パワーN以上は s6PowGate で効いている）。
- 本番前に：全テスト1回（既知のNG：cobuild・hunt6）・CPU対戦1回。続き18で触った対戦の処理（3枚のリンク・ごっつぁん・ホールのバトル・オヴ・シディアの束から使う・常在の条件が増えたこと）は CPU対戦と画面で一度見る。

## 引き継ぎ（2026-12-22 21:15Z・カード自動化・続き17の終わり）
- ブランチ claude/jozai-14（main 未反映）。最後のコミット 976。未自動 35枚・数に出ない穴 1（冗談）。
- 残りで本物のカード（どれも新しい仕組みが要る）：超次元ごっつぁん・ホール（守る側からバトルを始める仕組みがない）・「黒幕」（3枚のリンクを扱っていない）・オヴ・シディア†（シールドに重ねた表向きのカードを使う）・バイオレンス・フュージョン（ゴッドをリンクした状態で出す）・龍神メタル・神王マクベス（昔のゴッド）・超開拓妖精アジサイ！（《守護水龍 ハイドランジア》がカードの一覧にない）。ほかは冗談・パック・会場・「〜事がある」の昔の文。
- 本番前に：全テスト1回（既知のNG：cobuild・hunt6）・CPU対戦1回。続き17で触った対戦の処理（バトルの結果 mek8・攻撃の jg／dnm・寄成ギョウ・ジョニー・水神の攻撃先）は CPU対戦で一度見る。

## 引き継ぎ（2026-12-22 20:25Z・カード自動化・続き16の終わり）
- ブランチ claude/jozai-14（main 未反映）。最後のコミット 968。未自動 53枚（冗談・パック・会場の条件が中心）。数に出ない穴 7（`node tools/hole-count.mjs x`）：ゴルファウンデーション（手札から出る誘発）・エンデザーク（墓地からオーラ）・復活の儀（零龍星雲のリンク）・真悠（カードのデータが別の面とまざっている）・アモン・ベルス（相手が引いたカード）・デストラーデ（1体目＋► の選択肢が複数行）・結婚してくれやぁ（冗談）。
- 新しく使える道具：SoloPlay の preBattle（バトルの前の処理：cakeUse・wonderUse・thirdUse）・btFirstRef・tmp の btEnd・change の shHandT・dhFlipAll／手順 dhflipall・fxb4 の magatsu／afterKill（相手の画面へ afterkill）・act の groups／deckShuf・selfReductions の k after・oact faceup の stGrave・s1 の ocast thatName（名前は出来事のカード）・bswap の neo・tools/fxtext.mjs（文だけ読ませる）。
- （仮）のもの：ジャンケンは五分五分・フリップルは自分か相手か半々・ワンダーチューンの捨てるカードはアプリが選ぶ・ケーキ・カットはプレイヤーへの攻撃がブロックされた時は使えない・ピッピーP'Sの「出た時」の覚醒リンクは手で。
- 本番前に：全テスト1回（既知のNG：cobuild・hunt6）・CPU対戦1回。

## 引き継ぎ（2026-12-22 21:15Z・カード自動化・続き15の終わり）
- ブランチ claude/jozai-14（main 未反映）。最後のコミット 958。未自動 53枚（冗談・パック・あいまいな古い文が中心）。数に出ない穴 47（`node tools/hole-count.mjs x` で一覧）。
- 新しく使える道具：s1 の oppThatName（相手の出来事のクリーチャーを名前で）・movedto の swapShTop・draw の leaveDeck・f.civThat・fxa uaT（盤面の印 ua）・s5Atk の手札（unblk）・s5 stat graveIn・indra の draw・a12twinCast の free・pick の nMoved（小数可）。
- 残りの穴：バトルする時にパワー・勝ちを変えるもの（ジャンケン・ケーキ・カット・ボルシャック・フレア・ワンダーチューン など：バトルを決める前に処理する仕組みが要る）・召喚する時のコスト（ウコン大丸・テラ・スザーク・リンシャンカイホ・サンブレード）・相手のカードを唱える（アカシック・ゼット・ボルメテウス・サイクル）・覚醒・龍解の条件の印（メテオバーン覚醒・P'S覚醒リンク・合体龍解・罪・無月・ミノまじかる）・肝っ玉メリー（ブロックされたバトルかが分からない）・クォーク（手札に加えたシールドの数）。
- 本番前に：全テスト1回（既知のNG：cobuild・hunt6）・CPU対戦1回。

## 引き継ぎ（2026-12-22 18:50Z・カード自動化・続き14の終わり）
- ブランチ claude/jozai-14（main 未反映）。最後のコミット 949。未自動 54枚（残りは冗談・パック・あいまいな古い文がほとんど）。数に出ない穴 91（数え方は上のメモ。/tmp の数える台本は消えるので作り直す）。
- 新しく使える道具：pick の nMoved（直前に動かした枚数）・f.ltName（相手のカード名よりコストが小さい）・if の gameOnce（ゲーム中1回）・s1 の selThat（出たクリーチャーを選んだことに→fighter moved）・bind の thatSrc（onThat の dyn を出来事のカードで計算。前は効果の持ち主で計算していた）・fxaDyn の key peq・act の max／min／redCost・s3 battleTimeBuff。
- 見送ったもの：ポチョムキン（攻撃の後）・ブルマッスル（相手が残すマナを選ぶ）・ランスロッド・バイオ・K（手札で「ブロックされなかった時」）・SV・ジャンケン系・ベジタバッタ・ケーキ・カット（バトルする時に勝つ）・ワルスラ・ウェイヨウ。
- 本番前に：全テスト1回（既知のNG：cobuild・hunt6）・CPU対戦1回。

## 引き継ぎ（2026-12-22 16:55Z・カード自動化・続き13の終わり）
- ブランチ claude/jozai-14（main 未反映。最新の main を取りこみ済み）。未自動 89枚（auto-count に allyAtk・eq の見張りを足した数）。最後のコミット 898。
- 数に出ない穴（s1Watchers・s5Watchers の manual／opp）は約190枚残り：s1 manual 123（「召喚する時の能力」51・「バトルする時」26 は意図して手で）・s1 opp 11・s5 manual 45（バイオ・K・メテオバーン覚醒・リンクの条件など）。数え方：s1Watchers／s5Watchers を全カードに当てて k が manual・opp のもの。
- 新しく使える道具：allyAtk の atkSpecial13・【ATKO】（攻撃クリーチャー以外の「他の」）・onceX、s1／s5 bind の onThat（出来事のカードを src に＝srcCost で比べる）、s5 の thatPick（from を書く）、c8 rop mbUnder、if の movedMin（実行した）、flipself の name（《X》のほうに）。
- 見送ったもの：獣軍隊 フォック（種族を足す仕組みがない）・下町のナポレたん・Law儿-怪Hawk・オラマッハ（相手の呪文を後から消す）・手札・マナゾーンで働く攻撃時の誘発（C・T・7・バルチュリス・バロムレイズ・ダーク・ジオス）。
- 本番前に：全テスト1回・CPU対戦（chromium が要る）1回。

## 引き継ぎ（2026-12-22 15:55Z・カード自動化・続き12の終わり）
- ブランチ claude/jozai-14（main 未反映）。未自動 90枚（99.3%）。最後のコミット 821。
- 新しく使える道具：b7 の oppHy／oppDw／oppDsh／oppEn／entName（相手の記録 b7Snap に hy・dw・dsh・en）、trigZone の "handgrave"（SoloPlay の tzIs）、f の dynMax "thatCostLt"、s5 の fromHG（s5Use に from）、rev0 の word、oact の noEnt、fxa declName の keep／modes の declNot・declKeep（cards[id].declN・盤面の dn）。
- 見つけ方：数に出ない穴がある（手順が0個で数えない）。/tmp/hole.mjs のように「行の形はあるのに effectsOf が空」を探すと見つかる（ターンのはじめ・終わりは残り0〜1）。
- 見送ったもの：フォルス・リュード（相手の選んだ種族を自分の側に戻す手段がない）・神王マクベス／「黒幕」（リンクが2体までの仕組み）・振舞の超人／水神ミヅハノメノカミ・リベルラ（相手の画面の処理）。eslint は設定ファイルがないので vite build で確かめた。
- 本番前に：全テスト1回・CPU対戦（chromium が要る）1回。

## 引き継ぎ（2026-12-22 14:40Z・続き11）
- claude/jozai-14 に最新の main（CPUの教え方・振り返り）を取りこんで push しただけ（ぶつかりなし）。カードは触っていない。未自動 100枚のまま。次は続き10の引き継ぎから。

## 引き継ぎ（2026-12-22 14:35Z・カード自動化・続き10の終わり）
- ブランチ claude/jozai-14（main 未反映）。未自動 100枚（99.2%）。最後のコミットは 811 の done.md。
- 新しく使える道具：perCount の oppShGone、oact の hiLo、f の civOppSel、c6 の redoWin・rep の cnt "bzW:"、if の btPrev、c8 の oppAtkStop（受け手は rop atkstop）、note の sstPrev（sstAsRef）。
- 見送ったもの：無法秘伝 悪・即・斬（負けた相手がゴッドかが bwin で分からない）・チェレンコ（束の中から選ぶ手段がない）・コピー系（アカシック・パラレル、謎の存在 メモッタ、模倣の炎：「そのクリーチャーになる」の仕組みがない）・十四番龍・ガイアールの伝説・真悠。
- 残りは冗談・パック・会場の条件（処理しない）と、コピー・名前で能力を無視・相手の誘発の横取りなど大きな仕組みが要るものが中心。
- 本番前に：全テスト1回・CPU対戦（chromium が要る）1回。

## 引き継ぎ（2026-12-22 13:55Z・カード自動化・続き9の終わり）
- ブランチ claude/jozai-14（main 未反映。main a4a60a3 から）。未自動 111枚（99.1%）。最後のコミット 800。
- 新しく使える道具：fxa の tapCrStack・bsToDeck・keepOppSel／oppHyOut・heartKeep／heartRest・tapExceptMoved・underShMv・exlOppSel／exlGraveOf・declHandBattle（宣言した数字＝cur.declNum）・oppShCount・chainDM・fumiTuck／rndHandUnder。if の underCnt・castFrom・scmp。pick の xgOnPrev。f の costOppSel・pltTapManaW・costNot・dynMax "manaW:〜"／"movedCostLt"。sumMaxMoved の look／Lt。sealmine の onMoved。shieldstack の what:"that"。
- 新しい読み方はほとんど effects.js の parseSentence の先頭（続き9）と cleanText0 の【トークン】。新しい誘発前の gate（SoloPlay の「x.f.qa7Atk」の行）に f の新しい印を足すこと。
- 残り：フミビロムのハイパーモードの行は cleanText を通らない（parseBody 直）。次の候補：エクストリーム・ブレイン（勝った数だけくり返す）・十四番龍（入れ替え）・ガイアールの伝説・静謐の啓き 真悠（順に使う）。相手の答えが要るものは「相手に選んでもらう」note＋modes で人が選ぶ。
- 本番前に：全テスト1回・CPU対戦（chromium が要る）1回。

## 引き継ぎ（2026-12-22 12:00Z・カード自動化・続き8の終わり）
- ブランチ claude/jozai-13（main 未反映）。未自動 176枚（98.6%）。最後のコミット 732。
- 新しく使える道具：h3 の手順に perK（こちらで数えた数で n を決める）・perMvF、grant の perK／exceptMoved、pick の flipface／evoOnThat／onlySrc、look の zone gr、filter の rarity・movedNames・memoNotRace。
- 次の候補：Dの隠家 ザトー（下に重ねる＋Dスイッチの条件）・ボルベルグ（自分のクロスギアを無料でクロス＝常在）・あたりポンの助（名前で能力を無視）・獣軍隊 フォック（種族の追加）。冗談・紙のパック・会場の条件は処理しない。
- 調べ方：/tmp の小道具は作り直し（pb.mjs＝s4Repl と effectsOf を出す）。parse:diff は作業の前のコミットを git worktree に出して save してから比べる。
- CPU対戦（tools/bot-cpuvs.mjs）は chromium が要る。入れるにはユーザーの確認が要る（レポートで聞いた）。

## CPU対戦AIのさらなる強化（12-23 済み・上のまとめ）
- 測り方：`AIM=1 N=16 J=4 node tools/cpu-rl/look-eval.mjs 1000 700000`（追加の環境変数 TRAPS・TRAPLOOK・HALV・DANGER・KINDS=…,blk・UJ・OPPD）。1000戦の誤差は±2.8%。
- 12-24 本番の直し：シールドをブレイクされた時の S・トリガーの判定（trigDecl）で、stBanAtk を作る前に使っていてエラー → S・トリガーを宣言できない・CPU対戦が止まる。宣言の順を直した（tools/p1224d-test.mjs）。CPUどうしの対戦は @sparticuz/chromium（/tmp に入れる）で DMLOG_CHROME_MOD を使えば動く。
- 12-24 決まり（ユーザー・全カード）：効果の途中で呪文を唱えたら、その呪文が割り込んで先に最後まで。効果の途中でクリーチャー（タマシードなども）を出したら、出るまでが処理で「出た時」は割り込まず、元の効果の残りのあとに待機として処理。
- 12-24 決まり：ツインパクトの面はそれぞれ独立。ステイ・バースト・輪廻∞は下の面の呪文を唱えた扱いで「呪文を唱えた時」が誘発する（《堕魔 ヴァイプシュ》は唱えた時に墓地にあった場合だけ戻せる。呪文の処理中に捨てた分は戻せない）。
- 12-24 決まり：持ち主の書いていない「シールドを1つブレイクする」は自分か相手のシールドを選ぶ。効果のブレイクも、本文に書いていなければ S・トリガーを使える。
- 12-24 決まり：《うららかもも＆ミノマル -献身のヒロイン-》などの「かわりにマナゾーンに置く」は、バトルゾーンから唱えた呪文（ステイ・バースト・輪廻∞）ならクリーチャーごとマナゾーンへ（呪文の効果は処理しない）。各ターン1度は能力を持つカード1枚ごと。
- 12-24 決まり：誘発した能力でも、処理する時に対象がもう元のゾーンにいなければ何も起きない（《創世竜 Drache der'Zen》の「下に置く」は、タマシードが先にマナゾーンへ行っていたら置けない）。
- 12-24 決まり：「1つ・1枚・1体〜してもよい」と数のある許可はそのターンにその数まで、数のないものは何度でも。数えるのはその能力を持つクリーチャー（一番上のカード）1体ごと。上に別のカードを進化で重ねたら新しく使える。出直したら別のクリーチャー。
- 12-24 直し（claude/fix-1224c）：ド：スモンマーなど「出た時、次のうちいずれか1つ」のクリーチャーを効果で出すと出た時が2回（面を選ぶ選択と取り違えていた）。
- 12-24 決まり：強制のコスト軽減（「してもよい」がない）は外せない。決まった時（ターンの終わりなど）にだけ誘発する「出す」能力（Dr.富士山ッピング）は、ふつうに使う時の選び方に出さない。
- 12-24 決まり：相手の攻撃で、ブロックできるクリーチャーも攻撃中に使える能力もなければ、聞かずにそのまま攻撃を受ける。
- 12-24 決まり：攻撃する時の効果と革命チェンジ・侵略は、どちらを先に処理するか選べる（効果を先にしても、そのあと革命チェンジを宣言できる）。
- 12-24：相手のG・ストライクが発動したら画面の中央に絵と短い説明を出し、止められたクリーチャーに「攻撃不可」の印。一手戻すで、盤面と一緒に処理の途中（選ぶ画面・待機中の効果）にも戻る（2台の対戦とCPU対戦では今までどおり盤面だけ）。
- 12-24 本番の束（claude/release-1224c）：hotfix-stban・fix-1224c・mana-untap-loop・full-card-audit を1回で。戻す時は 8ef954b。
- 12-24：一手戻すは、対戦（CPU・2台）でも自分のターンで、その操作のあと相手に何も送っていなければ処理の途中まで戻す。「各ターンに1度」の使った記録も戻る。バトルゾーンを離れたクリーチャーは、出直したら「各ターンに1度」をまた使える。
- 12-24：「自分のターン中、クリーチャーを1体、自分のマナゾーン（墓地）から召喚してもよい」（ドマンモ龍樹・バングリッドX7など）も読み、数のある分はそのターン1回（能力を持つクリーチャー1体ごと）。相手のS・バック・サバキZも相手の画面で大きく出す。
- 12-24 設定：vercel.json に "**": false（claude/〜 の枝への push を公開しない）。
- 12-24：手札以外から使うボタンの「マナが足りるか」も、強制の軽減を引いた後のコストで見る。《サッヴァーク-MAX》は相手のクリーチャーが攻撃する時に、攻撃を受ける画面から出せる（光のタマシードを1枚含むタマシード3枚をタップ）。ふつうに使う時の選び方には出さない。
- 12-24（枝 claude/meta-auto。本番済み 12-24）：田園補完計画の週間使用率を、貼り付けなしで毎週入れる（src/metaAuto.js。アプリが枝 meta-data を直に読むので毎週の公開はいらない）。8/24〜9/27・11/2〜11/8・11/23〜12/20 の10週を入れた。CSシミュレーターに「この使用率で始める」（画像がない時）。名前寄せ：図鑑の別名があれば「統合しない」より先に寄せる・「トリーヴァ◯◯入り」もトリーヴァとして数える（創世竜→トリーヴァ創世竜）。手順は docs/features/app-data.md。
- 12-24（枝 claude/cs-sim-read2。本番済み 12-24）：CSシミュレーターの画像読み取り。読めなかった原因は Gemini の混雑（503）で、1回で諦めていた。src/gemini.js を、間をあけて3回→次のモデル（3.8-flash→3.6-flash→3.5-flash-lite）の形に作り直し、Gemini を使う全部の所に効く。英語のエラー文は出さず、理由と次にすることを日本語で。「もう一度読む」で画像を選び直さない。読むのはデッキ名と使用人数だけ（「実際の決勝」は消した）。無料の Google 検索つきは 2.5-flash-lite に切り替え、だめでも今日の回数の印を付けない。本物の Gemini では未確認。
- 12-24 本番の束 release-1224d：improve7・teach-flex・meta-auto（cs-sim-read2 を含む）・owner-latest・誘発の点検の追加パッチ6つ（wip/trigger-sweep-2）を1回で。done.md の「本番済み 12-24」はすべて本番済みに直した。
- 12-24 本番の束 release-1224e：画面の整理（screen-tidy）・裏の対戦のダークマスターズの直し（fix-darkmasters）・誘発の点検の追加パッチ 0007・0008 を1回で。
- 12-24 夜（パッチ wip/trigger-sweep-2 の 0010・0011。release-1225 で本番）：データだけで確かめていたカードを盤面で動かした。563枚のうち動かして確かめた 351枚・まだ動かせていない 212枚（理由つきの一覧は reports/trigger-sweep-untested.md）。直し：禁断 ～解放せしX～ の封印が外れた時の効果、神王オセロー のゴッドとリンクした時。0011 は公開されていなかった前の 0009（点検の道具）を最新の main に合わせて作り直したもの
- 12-24 夜 tsweep 続き6：残り212枚のうち64枚を盤面で確かめ、漏れ5件を直した（ミルメルなどのドロー・メメント守神宮・オガプー・ドゥメンゴ・ザハ・エルハ）。パッチ 0013〜0014。
- 12-24 夜 tsweep 続き7：メメント守神宮を相手のターンのドローでも働くように直し、相手のターンのはじめ28枚・能力を使う流れ・覚醒や禁断解放など14枚を盤面で確かめた。試し対戦20試合で前の版と同じ。パッチ 0016〜0017。残り106枚。
- 12-24 夜 tsweep 続き8：残り106枚を読み比べ・盤面で確かめ、563枚すべて終わり。《獣軍隊 シュパック》を直した。パッチ 0018〜0019。
- 12-24 夜 出るかわりの置き換え：《キャディ・ビートル》などで出なかったカードは一度も出ていない扱いに（召喚の印・数・相手の「召喚した時」・進化・シンカパワー・侵略）。40枚を洗い出し30枚を盤面で確かめた。パッチ 0020〜0021。reports/entry-replacement.md
- 12-24 夜 7777777：山札の下に置かれる側が、除去されるクリーチャーと表向きの3枚の順番を選べるように（CPUでも止まらない）。相手の効果で「好きな順序で山札の下」の形も同じ。パッチ 0022〜0023。reports/7777777-order.md
- 12-24 夜 「相手は好きな順序で山札の下」25枚：分けて送る形・読みかえで言葉が落ちた形・相手が自分で置く形も、置かれる側が順番を選べるように。パッチ 0024〜0025。reports/7777777-order.md
- 12-24 夜 PP-「P」（相手のタップしているクリーチャーの確かめでタップの状態を見ていなかった：12-21 から。2枚）とザゼ・ゼーン（アンタップしない能力がマナゾーンでも効いていた：14枚）を直した。main だけにも当たる。パッチ 0026〜0027。reports/pp-p-zazezeen.md
- 12-24（枝 claude/forecast-learn。release-1225 で本番）：使用率の予想を作り直し（src/metaForecast.js）。先週のグラフを土台に、前の週までの差から毎週直す。後ろの12週の的中度 前69.9%→76.2%（先週と同じ75.9%。差は誤差の中）。画面に週ごとの的中度・外れ・直していること。「急に増えそう」→「急に増えたデッキ」。reports/forecast-learn.md
- 12-24 夜 tsweep 続き6：残り212枚のうち64枚を盤面で確かめ、漏れ5件を直した（ミルメルなどのドロー・メメント守神宮・オガプー・ドゥメンゴ・ザハ・エルハ）。パッチ 0013〜0014。
- 12-24 夜 tsweep 続き7：メメント守神宮を相手のターンのドローでも働くように直し、相手のターンのはじめ28枚・能力を使う流れ・覚醒や禁断解放など14枚を盤面で確かめた。試し対戦20試合で前の版と同じ。パッチ 0016〜0017。残り106枚。
- 12-24 夜 tsweep 続き8：残り106枚を読み比べ・盤面で確かめ、563枚すべて終わり。《獣軍隊 シュパック》を直した。パッチ 0018〜0019。
- 12-24 夜 出るかわりの置き換え：《キャディ・ビートル》などで出なかったカードは一度も出ていない扱いに（召喚の印・数・相手の「召喚した時」・進化・シンカパワー・侵略）。40枚を洗い出し30枚を盤面で確かめた。パッチ 0020〜0021。reports/entry-replacement.md
- 12-24 夜 7777777：山札の下に置かれる側が、除去されるクリーチャーと表向きの3枚の順番を選べるように（CPUでも止まらない）。相手の効果で「好きな順序で山札の下」の形も同じ。パッチ 0022〜0023。reports/7777777-order.md
- 12-24 夜 「相手は好きな順序で山札の下」25枚：分けて送る形・読みかえで言葉が落ちた形・相手が自分で置く形も、置かれる側が順番を選べるように。パッチ 0024〜0025。reports/7777777-order.md
- 12-24（枝 claude/battle-two-rows。release-1225 で本番）：バトルゾーンが多い時は小さくせず2段（15体以上は3段）。印が2つ以上のカードは短い印にまとめ、絵・名前・パワーを隠さない。中身はカードを押すと出る。誘発の点検のパッチ 0010〜0025 もこの枝に入れた（重ねて当てない）。reports/battle-two-rows.md。
- 12-24（枝 claude/battle-two-rows。release-1225 で本番）：横画面をデュエプレと同じ並びに作り直し、1画面に収めた（ボタンのはみ出しなし。長押しで拡大・上へ動かすと使う）。「マーク解説」を対戦画面から開ける。印の色・名前・意味は src/markDefs.js の1か所（足す時はここ。点検は tools/marks-test.mjs）。iPhone 17 Pro Max のカメラ・下のバーをよける。reports/landscape.md。
- 12-24（枝 claude/battle-two-rows。release-1225 で本番）：横画面で、矢印で攻撃・暗い画面で選ぶ／ブロック・効果の小さい箱・緑の枠（src/DuelBoard.jsx）。縦とルールの処理は変えていない。reports/landscape.md。
- 12-24（枝 claude/battle-two-rows。release-1225 で本番）：2本目の録画から、横画面に表向きのシールドの絵と枚数・墓地とマナの光・全部受けた時の囲み線。場のカードはカード全体・タップは横向きのまま（絵だけ・暗いタップ・白い輪・フィールドの枠は本人が不要とした）。reports/landscape.md。
- 12-25（land-1〜3。release-1225 で本番）：横画面の手札を押した場所で大小に、マナ・墓地・手札・山札などから選ぶ時も暗い画面に大きく並べる（landscape.md）
- 12-25（同じく。release-1225 で本番）：《次元の嵐 スコーラー》など、このターンの回数を条件にするカードで条件と今の回数を出し、場の上に「ターンの回数」。数えまちがい6つも直した（turn-count.md）
- 12-24 夜 アトランティスの海幻＋トラップの地版で対戦が止まる：相手のタマシードを選べず、選ばれないモモキングダムXを数えて回り続けていた。31枚直した。パッチ 0028〜0029。reports/either-tamaseed-hang.md
- 12-25 朝 データだけで確かめていた残り105枚のうち75枚を動かした（73枚は正しい）。直した：ヤッタレ総長が2回引いていた・真価と代価のチェストでバトルで破壊されたクリーチャーが戻らなかった。30枚は理由つきで残り。パッチ 0030〜0032。reports/data-only-run.md
- 12-25（枝 claude/mana-pay。release-1225b で本番）：マナを払う画面を大きくし、ボタンがいつも見えるように（横は暗い画面に大きく、縦はボタンを下に固定）。使い方を選ぶ画面も横で切れないように（landscape.md）
- 12-25（枝 claude/mana-pay。release-1225b で本番）：縦画面の対戦も横と同じ見せ方に（場のカードを大きく、相手の数字を押しやすく、矢印・光・暗い画面で選ぶ）。進化元などを選ぶ画面に、タップの向きと「攻撃できる／できない＋理由」（landscape.md）
- 12-25（枝 claude/mana-pay。release-1225b で本番）：マナの文明の印を大きく（色の丸の中に枚数、闇は紫。自分・相手・縦横）（landscape.md）
- 12-25（枝 claude/mana-pay。release-1225b で本番）：マナの文明の印を、自作のしるし（星・しずく・月・炎・葉）と枚数に。3案のうちのおすすめで、返事待ち（landscape.md）
- 12-25（枝 claude/mana-pay。release-1225b で本番）：マナの文明の印は、本人が選んだ「帯」に決定。縦・横・ほかの表示もそろえた（landscape.md）
- 12-25（パッチ wip/loop-more。release-1225b で本番）：表向きのG城《覇王の前線基地 ブラック・エクスプロード》《我竜塔第二層 ダルマンディ》の「自分のクリーチャーが出た時」が働くように。逆転龍神ループの手順を確かめ、「改善の提案」に足した（「入れる」まで今と同じ。スイッチ gy）（loop-more.md）
- 12-25 本番の束 release-1225b：mana-pay・samples-all・deck-look・loop-more を1回で。順番を決めた後の画面で、番号のないカードを「選べないカード」に分けない。tools/pvp の打ち手を縦の暗い画面に合わせた
- 12-25 点検のメモ：cpu-resume-test の「自分の操作が抜けない」は、試合が短い配りだと落ちることがある（前の版 a02bf1b でも同じ。操作の時刻が20種類以上あるかで見ているため）。落ちたら何回か流して、中身の数を見る
- 12-25（枝 claude/choose-effect。release-1225c で本番）：効果を選ぶ窓を画面いっぱいに（全部読める・選んだ数・増やす減らす・決定はいつも下）。矢印は窓の下。「ループ開始」は画面の端へ。「ループにしますか」は、登録したループと同じ動きの時だけ（landscape.md、tools/chooseopt-test.mjs）
- 12-25（枝 claude/choose-effect。release-1225c で本番）：シールドの欄を押すと状態の画面。設定を「メニュー」にして、あまり使わないボタンを移した。場のカードを押すと、横（縦は上か下）の小さい窓から、ハイパー化・ステイ・バースト・輪廻∞などをその場で使える（landscape.md）
- 12-25（枝 claude/choose-effect。release-1225c で本番）：墓地・マナなどの窓を1つに（自分・相手を札で切り替え、押すと大きく見る）。ブレイクされたシールドと S・トリガーを大きく。相手がしていることの字。マナの置き忘れの光。選ぶ途中で墓地・マナを見る（landscape.md）
- 12-25（同じ枝）：ブレイクされたシールドの画面・S・トリガーの画面・墓地やマナの窓の上に、飛ぶカードと光の輪を重ねない
- 12-25（同じ枝）：対戦中に縦画面と横画面を切り替えるボタン（メニューの右どなり、src/rotate.js）。#root ごと90度回す。選びは端末に覚える。対戦が終わったら端末の向きに戻る。位置の計算は vw() vh() at() rectIn() elAt() を通す（tools/rotate-test.mjs が直の使用を見つける）
- 12-25（同じ枝・release-1228a）：CPU対戦の準備画面が開かない不具合を直した（メニューの整理で読み込みが消えていた）。tools/undef-test.mjs が、読み込み忘れを全部の画面で探す（6秒）

- 12-25（枝 claude/loop-stock。release-1225c で本番）：証明ずみのループをすぐ回す（「ループ」ボタン）・登録ずみは1周を自動で・途中まで進める・マクロ（めくりしだいの1周）・途中でやめる・ハンデスとシールドのブレイクは1回ずつ。「〜なら、A。そうでなければ、B」のBが飛ぶまちがいなど3つも直した（loop-stock.md、tools/loop-macro-test.mjs）
- 12-25（枝 claude/loop-stock。release-1225c で本番）：攻撃から始まるループでも、《奇天烈 シャッフ》《シュトラ》などの効果をためられるように（ハンデスとブレイクは1周ずつのまま）（loop-stock.md）
- 12-25（枝 claude/reveal-view。release-1225d で本番）：見せ方。公開・回収されたカード、相手の手札などを大きく（ShowView.jsx）／コスト軽減は手札と支払いの画面に「4→2」と理由（costShow.js）／ブレイクするシールドを大きい画面で番号つきに選ぶ・割れる欠片・相手が選ぶ間に光る・捨てたカードを中央に約1秒・とどめ・ツインパクトの上下を見くらべる（BattleFx.jsx）／攻撃中だけ上がるパワーは「2000+」・受けている効果をカード名つきで（相手の分は盤面の rf・pa で送る）／能力の言葉を押すと説明（KwText.jsx）。直し：能力の文に、処理用に書きかえた字（【ONCE:atk】など）が出ていた。テストは battlefx・kwtext・showview
- 12-25（枝 claude/cpu-random-deck。release-1225d で本番）：CPUのデッキに「ランダムな環境デッキ」。対戦開始を押した時に決め、始まるまで名前もカードも出さない。src/cpuRandom.js、tools/cpu-random-test.mjs（cpu-random-deck.md）
- 12-25（release-1225d で本番）：決着の直後に「リプレイを見る」が出ないことがあるのを直す（書き終わる前に一覧を読んでいた。CpuReplayBtn.jsx で少し後にもう一度読む）。2画面の対戦の打ち手は、自分の効果が残っている時に先に「次へ」を押す（tools/pvp/run.mjs）
- 12-25（枝 claude/trigger-declare。release-1225e で本番）：S・トリガー・G・ストライク・S・バックを2つ以上使う時は、まとめて1回で宣言し、自分と相手の画面に全部のカードを並べて1回だけ見せる。そのあと好きな順で1つずつ使う（処理の順は変えていない）。前は相手の画面に1枚ずつしか出なかった。CPUも同じ形で宣言し、相手が見る間（2.4秒）をとってから使う。直し：スーパー・S・トリガーの「シールドが1つもない」を、使った時でなく宣言した時に決める（Q&A 42645）。記録の字と見せ方は src/strigOrder.js の declText・declCut、画面は BreakView.jsx。tools/trigger-declare-test.mjs（trigger-declare.md）
- 12-25（同じ枝・release-1225e で本番）：S・トリガーの順番を公式どおりに（ユーザー「公式通りの正しい処理にして」）。処理の途中で新しく割れた分が必ず先 → 止めていた効果の続き → 前に宣言した残り → 「出た時」（Q&A 49146・49147・40961・40962）。相手のシールドを割った時も、相手のS・トリガーが終わるまで自分の効果の続き・待機中の効果を進めない（42667）。直し：CPUが自分の効果で自分のシールドを割った時、S・トリガーを使わずに消えていた。ツインパクト・進化のS・トリガーが、ほかのS・トリガーのあとまで出ないことがあった。waitPri・cutNow・cutIn（strigOrder.js）
- 12-25（枝 claude/fx-window。release-1225e で本番）：効果を選ぶウィンドウを見やすく。攻撃した時の効果も大きい画面で選べるように（下の攻撃中のパネルのボタンを数えて、小さい窓になっていた）。する／しない等の窓は中央に大きく、決定は下に残す（landscape.md の最後）
- 12-25（枝 claude/fx-window。release-1225e で本番）：選んで決めた後の「する」だけの確認をなくした（《マクスハト》のメクレイドなど、全カード）。手順の長い一覧は「ほか」の中へ。tools/mand-ui-test.mjs に確かめを追加
- 12-25（枝 claude/render-test-fix。道具だけ・release-1225e で本番）：render-test の「描く所」を今の操作に合わせる（手札は1回目で大きく、2回目で選ぶ。ログはメニューの中。墓地・マナは大きい窓）。カードが見つからない時も通っていたのを、落ちるようにした（tools/ui/steps.mjs。要 jsdom）

- 12-25（枝 claude/trigger-declare。公開前）：S・トリガー・G・ストライク・S・バックを2つ以上使う時は、まとめて1回で宣言し、自分と相手の画面に全部のカードを並べて1回だけ見せる。そのあと好きな順で1つずつ使う（処理の順は変えていない）。前は相手の画面に1枚ずつしか出なかった。CPUも同じ形で宣言し、相手が見る間（2.4秒）をとってから使う。直し：スーパー・S・トリガーの「シールドが1つもない」を、使った時でなく宣言した時に決める（Q&A 42645）。記録の字と見せ方は src/strigOrder.js の declText・declCut、画面は BreakView.jsx。tools/trigger-declare-test.mjs（trigger-declare.md）
- 12-25（同じ枝・release-1228a）：S・トリガーの順番を公式どおりに（ユーザー「公式通りの正しい処理にして」）。処理の途中で新しく割れた分が必ず先 → 止めていた効果の続き → 前に宣言した残り → 「出た時」（Q&A 49146・49147・40961・40962）。相手のシールドを割った時も、相手のS・トリガーが終わるまで自分の効果の続き・待機中の効果を進めない（42667）。直し：CPUが自分の効果で自分のシールドを割った時、S・トリガーを使わずに消えていた。ツインパクト・進化のS・トリガーが、ほかのS・トリガーのあとまで出ないことがあった。waitPri・cutNow・cutIn（strigOrder.js）
- 12-25（枝 claude/oniend-under。公開前）：①鬼エンド（一王二命三眼槍の封・邪王門など）は、宣言＝攻撃した時、条件＝処理する時（src/oniEnd.js）。攻撃を通す前に late の誘発がそろうのを待つ（前はブレイクのあとに出ていた）②「表向きのカードを3枚破壊」（ジャオウガなど）は下のカードも1枚ずつ（src/upCards.js の upPool・killUp、手順の印は up1）③S-MAX進化が2体以上なら、途中でも割り込んで先に1体に（smaxCheck）④離れる置き換えで残ったクリーチャーは向きと出たターンがそのまま。tools/oniend-test.mjs（oniend-under.md）
- 12-25（同じ枝・公開前。main c97a9fb4 の上）：「カード」を選ぶ・すべて動かす効果（約90枚）は、下のカードも1枚ずつ（src/upCards.js の cardLv・moveSel、place の top1、相手へは cl と und）。再構築で残ったカードは「出た」に数えない（cameIn）。「クリーチャーではないカード」を選べなかったのを直した。守る側が攻撃の処理の途中に「出た時」で引いた鬼エンドは使えない（42933）。テスト tools/cardlv-test.mjs、場面の共通部品 tools/pvp/scene.mjs。くわしくは oniend-under.md
- 12-26（枝 claude/qa-sweep。土台 claude/rule-gaps。公開前）：公式の「よくある質問」6,775件のうち、環境デッキのカードの281件を対戦の画面2つで動かし、ちがった約105か所を直した。道具は tools/qa/（sort・run・場面 s-*.mjs）。くわしくは reports/qa-sweep.md。残り：複雑な処理 約2,080件、残り 約3,780件
- 12-26（枝 claude/qa-sweep。公開前）：よくある質問の「複雑な処理」の一巡目。進化・置き換え・S・トリガー・同時の順番・封印・敗北と山札切れの667場面を動かし、ちがった約215か所を直した。くわしくは qa-sweep.md
- 12-26（枝 claude/qa-sweep。公開前）：よくある質問の「攻撃とブレイク」「行動の制限」「コストと使い方」の途中まで。約330場面を動かし、60か所以上を直した（攻撃中に入れ替わった時・キリフダッシュの宣言のタイミング・侵略などは攻撃した時にあったカードだけ・J・O・E などの最小コスト・メルキウス・ツインパクトは使う面だけを見る・ルビの名前 src/fx/ruby.js ほか）（qa-sweep.md）
- 12-26（同じ枝・release-1228a）：創世竜2体の「下に置いてもよい」の2つ目は、公式Q&A 48038 に合わせて何も起きない（ユーザー「公式に合わせる」。12-24 の「Aごと」の決まりは置き換わった。src/fx/tuckMove.js、場面 s-sou1）
- 12-26（同じ枝）：《善悪》で相手のツインパクトの呪文を唱えた時、クリーチャー面が相手の場に出るのは「バトルゾーンに出す」と書いてあるカードだけ。ほかは相手の墓地に置かれるだけ（ユーザーの確認。もとから正しかった。場面 s-sou1）
- 12-26（同じ枝）：この枝の途中で、CPU対戦の「続きから」が覚えられなくなり（写せない関数を覚えていた）、続けた試合が止まることもあった（相手の先の効果を待つ数を2重に足していた）。公開前に見つけて直した（cpu-resume・cpu-resume2 が全部 OK）
- 12-26（枝 claude/qa-sweep-2・release-1228a）：革命チェンジ・S/P革命チェンジ・Jチェンジ・Jクライム・ニンジャ・チェンジ・《ジライヤ齋》の「入れ替える」では、「離れるかわりに〜してもよい」（アビスガルド、エターナル・Kなど）を聞かない。強制の置き換え（《ドキンダムエリア》《バンキッシュ》・解除・リンク解除・パラレル解除・リンク中のゴッドなど）なら、何も払わずに入れ替えが失敗して攻撃が続く（ユーザーの報告 12-26。公式 45513・48140・39036〜39038・総合ルール701.26b。`revOutWhy`・`swOut`、場面 s-rchg 16件）。残り：《アクロスラピュタズ》で相手のエレメントを入れ替える時は未対応
- 12-26（枝 claude/qa-sweep-3・release-1228a）：攻撃の宣言から攻撃の終わりまでを、総合ルールと段ごとに比べた（表は /mnt/project-files/dmlog/reports/attack-flow.md、場面 s-flow1〜6・s-btl1〜2 の262場面）。直した主な物：ブロックした時の効果で攻撃クリーチャーが離れたらバトルなし／スレイヤーの働く時（先に離れても・破壊されるかわりに残っても）／相手の常在でパワー0になったらすぐ破壊（SBA の useEffect に oppSnap）／条件の「パワーN以上」はいまのパワー（boardStats は変わらなくなるまで計算し直す：BS_NOW）／ワールド・ブレイカーとシールド・セイバー／「自分の他の〜」は自分に足さない（27枚）／ミヅハノメノカミの攻撃先／「可能なら攻撃」でターンを終われるか／《アクロスラピュタズ》。宣言（侵略・ニンジャ・ストライクなど）の仕組みは別の担当
- 12-26（枝 claude/qa-sweep-3・release-1228a）：よくある質問の「コストと使い方」3〜10回目（場面 s-cst3〜11 の352場面）と、攻撃の流れの残り6つのうち5つ（ブロッカーを2体以上使う・守るシールドを選ぶ・スレイヤー2つ・ラブリー・ハートとトッパ・ルピアを聞く・CPUのブロック）。直した主な物：12枚の軽減が2回分効いていた（fc.js の fieldRedFC を消し fb.js の teamRedFB だけ）／チェンジザが1体で2回唱えられた／〜の伝説・〜の決闘がマナでアンタップしない（tapself の mz）／ギャラクシールドは「コストを支払ったものとして召喚」（self の sum・paid:"as"）／離れないゾーンからの召喚（place の zoneLockOf）／呪文のムゲンクライム／MAXジョーカーズの「出た時」／極限のゴッドのリンク／新世界秩序／キング・セルのまとめての移動。くわしくは共有の reports/qa-sweep.md と attack-flow.md
- 12-26（同じ枝）：鬼槍の一撃の鬼タイムでは「離れるかわりに」（エスケープ・セイバーなど）も使えない（34212・34214・34215、s-cst12 の23場面）。墓地から唱えられない時はムゲンクライムのコストも支払えない（40656）。場面の道具を全部通して、残りは《カビパン男》36562だけ。
- 12-26（同じ枝）：装備する相手がもういなくて超次元ゾーンへ戻ったドラグハート・ウエポンも、「出た時」は使える（48117。途中でこわれていたのを直した）。
- 12-26（枝 claude/opp-hand・release-1226c で本番）：対戦画面。相手の手札を裏向きのカードの並び＋枚数に、お互いのプレイヤーにかかっている効果を短い札に（押すと元のカードと文・多い時は「ほかN」・リプレイにも）、ループしそうな間だけ「ループ開始」を出し、押すと保存したループを使える順に明るく並べる。部品は src/plEff.js・src/EffTags.jsx・src/loopNear.js、まとめは reports/opp-hand.md。
- 12-26（枝 claude/opp-hand・release-1226c で本番）：①プレイマットを使う時は案内の文字・丸い線・真ん中の線を出さず、枚数と番の字は下地つきの小さい札に（マットなしでも、一度3ターン目まで進んだ人は次の対戦から案内を出さない）②マナチャージは1ターンに1回（決まりは src/manaCharge.js、増やす効果は addChargeMax か場の文で足せる）③「臨時で動かす」：メニューと、エラー・中止・「手で処理してください」の時の帯から入る。その番の間だけ手で動かす決まりを外し、記録・リプレイ・相手の画面に「臨時：」と出す。手で動かす入口は全部 handMove → moveGate の1か所を通る（手札をシールド・墓地へ直接置けなくする時もここに足す）。試験は tools/mana-charge-test.mjs。
- 12-26（枝 claude/opp-hand・release-1226c で本番）：①「もう一戦」（終わった画面と待合画面。同じデッキ・同じ相手。CPUはすぐ、人どうしは2人が押したら）。前の対戦の覚えは matchClear() で全部消す：カードの番号が毎回同じため、同じ部屋の2戦目で「各ターンに1度」の能力が使えないことなどがあった。対戦ごとの状態を増やしたら tools/rematch-test.mjs で確かめる ②自分の番の始めに相手のターンのまとめ（src/oppTurnSum.js、設定で消せる）。
- 12-26（枝 claude/opp-hand・release-1226c で本番）：①人との対戦の**観戦**（合言葉を入れて「観戦する」→ 2人とも許可した人だけ、お互いの手札つきで見える。1部屋3人まで）。手札は相手には読めない別の置き場（api/room.js の wv）へ、許可した人がいる間だけ送る。決まりは api/room.js の頭、盤面は src/watchView.js、画面は src/WatchRoom.jsx、許可の側は src/WatchBar.jsx。確かめ：tools/room-watch-test.mjs・watch-test.mjs・pvp/run.mjs --watch 1 ②CPU対戦のログは、対戦の間はCPUの手札が分かる行を出さない（cpuSecret）③リプレイの画面の、上下左右の余白の書き方が間違っていて効いていなかったのを直した。

- 12-26（枝 claude/qa-sweep-4・release-1226c で本番）：よくある質問の「コストと使い方」11〜13回目（場面 s-cst12〜15）。バズレンダのくり返し・W・シンパシー・裁きの紋章のS・トリガー・「1回しか召喚できない」の数え方などを直した。日付のある質問はこれで終わり。くわしくは qa-sweep.md。
- 12-26（枝 claude/qa-sweep-5・release-1226c で本番）：よくある質問の「その他」1〜10回目（場面 s-oth1〜10）、《パンサーベア》の数え方、《ミヅハノメノカミ》で攻撃先を変える時（攻撃する時の能力より前。47491）、「デュエリスト」のカード。
- 12-26（同じ枝・release-1228a）：残りの質問「その他」16〜17・「選び方」1〜3・「常在の効果」1〜2・「コストと使い方」（s-cos1〜3）・環境デッキの残り（s-env13）。見つけて直した物：もう一度唱える（《…》を唱えた数・「唱えた時」に数える。recastEff）、「このターン」の効果はターンの終わりの誘発の後に切れる、《煌ノ裁徒 ダイヤモン星》がいる間に使った軽減は続く能力ごと無効（nrOff）、《ゲンムエンペラー》はツインパクトの呪文側が残した効果も無視（tmp の sp）、能力を無視されたクリーチャーは「選ばれない」もEXライフも働かない（oppIgn）、出た時のマナの枚数で決める（enM/em：ミクセル）、効果で2枚以上唱える時は1枚ずつ（カリヤドネ）、《極楽鳥》だけで払った召喚は「マナをタップせずに」、「一番小さい」相手のカードは画面でも一番小さい物だけ（extKeepC）、同じ数だけ戻す（exN）、「召喚によって出た時」は借りられない（クリス＝タブラ＝ラーサ）、「それが〜なら、A。その後、B」はBも条件つき（gateMidGA）、「同じ名前を持つ」「選んだ名前を持つ」はルビも見る（src/nameSame.js の nameHas）など
- 12-26（同じ枝）：**合体**（キング・セル／ディメンジョン・セル）は、メインデッキにセルがそろっていれば、合体後のカードを入れなくても出せる。合体後のカードはセルの裏面なので、超次元ゾーンの枚数には数えない（隠しゾーン z.mg）。前の版でデッキに入れてあるカードもそのまま動き、二重には出ない。セルに「合体」の印と、使うと「合体して《…》を召喚」。セル1枚だけでは出せない（40619）。CPUも使う。場面 s-cell（25）
- 12-26（同じ枝）：**進行不能**（ユーザー「無効試合にしないで、進行不能になるからできませんみたいにテロップ出してその挙動をできなくして」）。src/stuckLoop.js：同じ盤面で同じ効果（または決まった攻撃）が4回始まり、その間お互いに選ぶ所が1つもなければ、カードを出す効果を次の回から使わず先へ進める。攻撃は、そのターンもう攻撃できない印を付ける。src/ignoreRule.js：能力の無視が輪になる動き（7の宣言・ゲンムエンペラーを出す・名前を選ぶ）は、する前に止める（45929）。お互いの画面にテロップ。何ターンもかかる物（コーライルの出し合い）と、選べる所のあるループは止めない。場面 s-void（13）
- 12-26（同じ枝）：効果で付ける「能力をすべて無視する」（♪立ち上がる 悪魔に天使 堕ちるかな・勝熱と弾丸と自由の決断・闇鎧亜グランド・アルカディアス など）が、ほとんど働いていなかった（W・ブレイカーなどがそのまま使えた）のを直した。お互いに無視しあう時は先に出た方が働く（総合ルール 608.5、49544・49545）。場面 s-ign2
- 12-26（同じ枝）：お互いの山札が同時に0枚になったら両方負け（42372）。記録は「引き分け」で付く。
- 12-26（同じ枝）：その他11〜15回目（場面 s-oth11〜15・85件）。「引く」が「使ったカードを選ばせる」効果の強制（42653）、シールド0での墓地の数え（46062）、《ベルファーレ》はタップしていた時だけ（37848）、「シールドゾーンにあるカード」は重ねた分と城も数える（37458）、シールドがなければ城は使えない（37454）、「そうしたら、山札を見る」をしなかった時はシャッフルしない（36819）、《光器セイント・マリア》（36333）、「自分の山札を…、その後、相手は…」で自分の山札が先になくなったらそこで負け（36030）、《超電磁トワイライトΣ》はタマシードも戻せるが出せる数には入れない（47064）。
- 12-26（同じ枝）の確かめ：場面 90組・約2,300件（残りは 36562 カビパン男だけ）、テスト201本（前からの cobuild だけ NG）、CPUどうし72試合（main と結果が全部同じ・例外0）、render-test（jsdom あり）OK。
- 12-26（枝 claude/qa-fuse-evo・release-1226c で本番）：よくある質問の「合体・裏返し」1〜4組目（場面 s-fuse1〜4 の191件）。リンクしたゴッドは1体として見る（コストの合計・名前・「このターンに出た」・選ばれた時の「同じ名前」「同じコスト」）、1枚ずつリンクしながら出す効果、「墓地の〇〇1枚につきこのクリーチャーのパワーを+N」が2回足されていた38枚（p1.js の teamStaticP1）、名前だけちがう「出せない」制限のまとめ（groupRestrictions）、「コストNのカードを出せない」はクロスギアなども。くわしくは /mnt/project-files/dmlog/reports/qa-fuse-evo.md

- 12-26（枝 claude/qa-battle-seal。release-1226c で本番）：よくある質問の「攻撃とブレイク」「バトルとパワー」「封印・禁断」を一巡（471場面：s-brk1〜9・s-btl3〜4・s-seal3〜5）。直した主な物：《ドキンダムエリア》《ドルマゲドンX》が離れる時に止まる、パワーの足す・引く・倍の順、攻撃中に封印されたら攻撃は中止、封印から墓地に置かれた時の置き換え。
- 12-26（同じ枝）：残りは 37268・34848・46806・45126・37963。くわしくは reports/qa-battle-seal.md。
- 12-26（枝 claude/qa-fuse-evo の続き・main 11f12f35 を取り込みずみ・release-1228a）：よくある質問の「合体・裏返し」5〜7組目と「進化・下のカード」1〜15組目（場面 s-fuse5〜7・s-evo1〜15）。受け持ちの組の残りは0。直した主な物：リンクしたゴッドは攻撃する時などの能力を全部のカードの分使い「すべて+N」は1回だけ、パワーを固定する効果（tmp の pfix）、爆進ダブル、ギガジョーカー、めくったカードからの EXライフ、相手のクリーチャーが破壊された時の二重、進化元のない進化。くわしくは reports/qa-fuse-evo.md。
- 12-27（枝 claude/qa-sweep-9・release-1228a）：残りの仕上げ3つ（場面 s-rd28）。自分どうし・相手どうしのバトルでも「かわりにバトルさせてもよい」を聞く（「相手クリーチャーと」の物は聞かない）。効果のバトルの身代わりは、ターン・プレイヤーが先で、1回のバトルに1度だけ。《オラマッハ・ザ・ジョニー》は、捨てられるカードがなくても唱えた側には同じ待ちの窓を出す。《ヨミノ晴明R》がいる時の進化GV・Ω／超無限進化・Ω は、場の進化元を相手が選ぶ。くわしくは reports/qa-sweep.md。
- 12-28（枝 claude/self-fast・公開待ち）：アプリの自己対戦を、画面なしの係（src/selfSim.js・src/headless/selfWorker.js・tools/self-sim-build.mjs）で待ち時間なしに打つ形にした。1試合55秒→1.8秒、10分で約3→約210試合。画面を開いている間は休まず（「休みながら」と切り替え）、途中で閉じても続きから（src/cpuSelfMark.js）。環境デッキどうしの裏の対戦は、その間ゆずる。cpuPlan.js の計算を減らした（答えは同じ）。実物の iPhone は未確認。くわしくは self-fast.md
- 12-28（枝 claude/loop-look・one-of-two 85d15144 の上・公開待ち）：ループの説明の画面の見た目だけの直し。横では左に始まりの盤面・右に結果とボタン（`LoopCols`）、得られる結果は金の枠、ボタンの列と「閉じる」「ループにしない」はスクロールしてもいつも見える（`loopFoot`）。一覧・数字の宣言・ためる画面も、上の列（メニュー）をふさがない所から出す。マナを選ぶ所のタップ中は横向き。絵は reports/loop-look.png。
- 12-28（枝 claude/loops-web-2・aac41aca と 5a1fdda7 の続き・公開待ち）：ネットで見つけたループの2回目。今組める119個のうち91個が最後まで動く（回した87個、うち自分で組み立てた手順13個。場面は tools/loops-web の l-g・l-h、`mine: 1` が自分で組み立てた物）。残り28個は理由つきで reports/loops-web.md。終わりがある物・ターンをまたぐ物は、手で進むことを s-webhand（12件）で見る。直した主な物：「自分の〜が破壊された時」は、自分もその条件に合う時だけ（オーラは付いているクリーチャーで見る）。解除で残った攻撃は続く（`atkStay`）。「すべて出す」は進化を後から重ねる（31611）。《オンセン・ガロウズ》は効果で使った時も（41291）。相手の場が空の「クリーチャー1体」も進行不能の数えに入れる。相手のカードを選ぶだけのループは「最後まで行う」で1周ずつ進む。
- 12-28（枝 claude/that-creature・summon-flags c857df38 の上・公開待ち）：「そのクリーチャーを破壊する」など、選ばずに決まった1体へ働く効果が、選ばれないクリーチャー（《異端流し オニカマス》など）にも効くようにした（約60枚：《魔誕音像スカルテット》《カクラリコ》《ポクチンちん》《制御の翼 オリオティス》《特攻秘宝カースガイ》《勝利の覇闘 ガイラオウ》など。破壊・手札・マナ・山札・シールド化・タップ・バトル・パワーを下げる）。印は手順の `noSel`（そのクリーチャーの名前を入れる所で付ける）と `atkNow`・`atkTgt`、見るのは `extNoSelC`（src/fx/leftoverC.js）。選んでいないので、相手の「選んだ時」の能力も働かない（`noCh`）。何体かから決める効果（「相手のクリーチャーを1体破壊する」など）は、「選ぶ」と書いていなくても選んでいるので、今までどおり効かない（公式Q&A 36247）。いっしょに《切札連結 バロムレイズ》（相手のクリーチャーの攻撃の終わりの破壊）と《革命龍 スターリースカイ》（革命2のタップ）が何も起きなかったのを直した。場面 s-thatcre（85件）。くわしくは reports/that-creature.md。
- 12-28（枝 claude/plan-open・1229a の上・公開待ち。claude/plan-self をふくむ）：方針の新しい部品 `open`（先に見てから決める）と `last`（ほかに良い手がなければ止める札を張る。弱い重み joSoft）。マナの色の逆算（src/cpuCiv.js・flag civ）、先読みで場のタマシード・城と革命チェンジ止めを数える（flag field）、余るマナで見るカードを使う（flag dig）、ループの1枚だけの部品を守る（flag lp・partKeep）。前の3つは1つの提案 flag:civ、lp は flag:lp。相手1つだけの練習の段階 foe（tools/selfplay/plan-lib.mjs・plan-learn の --foe）。創世竜ループの宣言のあと相手の山札が残ったら、待ってからもう1周（kit2Step の K.redo）。画面なしの対戦は、同じ種なら完全に同じ試合になった（cpuLookBg.js の resetLook。先読みの係は使い回す。作り直すと1試合25MBずつ増える）。テスト tools/cpu-civ-test.mjs
- 12-28（枝 claude/plan-open の続き・公開待ち）：マナの置き順（src/cpuCurve.js・flag curve）＝今の番から3つ先の番まで「置く・使う」を並べ、マナ加速を早く使えるようになる時だけ置く札を替える。448組で232→242（+2.2%±2.5）。全部の番に広げた形は232→222、いちばん良い札を先読みから守る形は108→100で、どちらも外した。早い番に加速を使わずに終える手は、試し打ちではっきり良い時だけ。空撃ち（src/cpuEmpty.js・flag empty）＝相手の場に選べるカードがない破壊などだけの呪文を、使えるカードに数えない（ツインパクトは呪文面だけ外す。唱えた時に働くカード・墓地を数えるカードがあれば今までどおり）。112試合で13回→1回、勝率は同じ。測る時は tools/selfplay/run.mjs の WEAK に新しい提案を入れてから（入れないと、くらべる側にも入る）。テスト tools/cpu-curve-test.mjs
- 12-29（枝 claude/release-1229d・公開待ち）：move-behind・drag-pay・loop-cpu・plan-open をまとめた版。確かめで直した物：CPUが手順書のループを回している時、お互いの待機で止まる（macStep の obAt）／ループの自動の支払いが多色の文明を数えていない（macExec の pay）／使い始めた宣言は取りやめない（dcNo、46958・46959）／払うと続かない手順書2つに ng。くわしくは reports/release-1229d.md。
- 12-29（枝 claude/release-1229e・公開待ち）：見回り2回ぶん（patrol-1229・patrol-1229b）だけの版。確かめで直したのは turnwait-test の書き方だけ。くわしくは reports/release-1229e.md。
- 12-29（枝 claude/plan-self-check・1229e 30bc3809 の上・本番 6863946a）：自分で方針に気づく練習（plan-self）の残りの確かめ。中身は 1229d で公開ずみ。直した物：相手1つだけの練習で見つけた「止める札」の結果が、先に見る札のない時（案805のうち91）アプリの受け取り（cpuJosekiLearn.js の okP）で捨てられていた／確かめは200組ずつ3回まで続け、合格の線を2.5に（plan-lib.mjs）／GitHub の自己対戦は1日4回と書いてあるが実際は2回なので、1回75分→150分。くわしくは共有の reports/plan-self.md
- 12-29（枝 claude/plan-self-check・本番 6863946a）：調整の精度と練習の質。貼った方針の「残す・先に使う」が、回し方の自動の「使う予定のターン」に負けて効いていなかった（SoloPlay の ctxJo）／安くする使い方（J・O・E など）のカードも方針と振り返りの記録に入る（先読みの候補には入れない）。どちらも方針・定石がある時だけ手が変わる。plan-lib の勝ち抜きと確かめの組数を増やした（LINES）。先読みで比べる場面を広げる形は834戦で勝ちが減りぎみ：入れない。測り方のこつ＝項目を半分ずつくじで入れ、同じ配りで裏返して打つと、全部の項目の効き目が一度に出る。Q&A の場面 s-rul1。くわしくは共有の reports/plan-precision.md
- 12-29（枝 claude/release-1229f・本番 6863946a）：patrol-1229c と plan-self-check をまとめた版。公開後に looprecipes-test だけ直した（今週のサンプルにデモニオがない。枝にだけある）。くわしくは reports/release-1229f.md。
- 12-30（枝 claude/release-1230・公開待ち）：patrol-1230 に、シールド・セイバーで破壊される時は「かわりにとどまる」を使えない直し（40375）を足した版。くわしくは reports/release-1230.md。
- 12-30（枝 claude/plan-next・3c692729 の上）：先読みの正しさ。同じ場面から何度も最後まで打って、先読みの答えを確かめた。①ふつうの先読みは、差がわずか（16回中2回以下）で手を替えた時に -12%±6.5（40場面）②差がはっきりした時だけ替えるスイッチ sure（src/cpu.js の sureLook・測る用。提案には出していない）は 1,164組で583→596勝（+1.1%±1.8）③先読みを外すと 583→601（+1.5%±2.5）＝先読みは勝ちに効いていない④マナに置く札を1枚ごとの値で覚える形は 407場面で -1.9%±2.9 ⑤本物の処理で候補を4回ずつ打って選ぶと1回の判断で +2.8%±1.9（238場面）だが、1手1分以上。1つ先の番で止めて src/realValue.js の形勢で選ぶ形は、コンボの計画より先にすると 101戦44勝。⑥計画は残し、マナと使うカードだけ2つ先の番まで見る形（tools/headless/hook-real.mjs の rv）は 562戦303勝（53.9%±4.1）だったが、別の配りで確かめると 837戦429勝（51.3%±3.4）。先に決めた線（450勝）に届かず、やめた。1戦で手が替わるのは0.5回だけ。①〜⑥は次に試さない。先読み（何手先まで打つ・回数・差の線）を変える案は、もう試さない：1戦で手が替わるのは0.5回だけで、何度測っても勝ちに出ないため。道具とくわしい数は project-files の reports/plan-precision-2.md
- 12-30（枝 claude/plan-next・b6fc3953 を取り込み済み）：CPUのはっきりした失敗を数えて直した（考え方は変えていない。全デッキに効く）。①この番に使えるカードをマナに置いてマナを余らせる・文明のせいで何も使えない置き方は、置く直前にほかの札へ替える（src/cpuWaste.js。教え・方針・コンボで残す札は置かない。「置かずに使う」はマナ7枚以上か、手札が1枚でマナ5枚以上の時だけ）②先読みのわずかな差で「今はカードを使わない」を選んで番を終えない（src/cpu.js の NOUSE_GAP＝0.3）③自分で山札をなくして負ける動きを止めた：「〜し、その後、〜してもよい」の前半は必ず起きると読む・とどめの攻撃でも効果が先に解決して負けるなら攻撃しない・見たカードを全部取らない・山札が減るシンカパワーに重ねない・使うと山札がなくなるS・トリガーは使わない。同じ配りの前後（5デッキ×7相手、1,050戦ずつ）で ①403→250回 ②③の「出せる札を残して終える」228→111回、自分で山札切れ 21→8回。勝ちは、片方だけ直した対戦を席を入れかえて 2,100戦し、直した側 1,084勝（51.6%、z=2.65）。前後を比べる時は相手のCPUも直っていないか必ず見る（1回目はそこを間違えた）。試験 tools/cpu-waste-test.mjs
- 12-30（枝 claude/release-1230b・本番 b6fc3953 の上）：patrol-1230b と plan-next（5470c167）をまとめた版。確かめで直したのは、観戦の番の印（番を渡す前に盤面を送る形にしたので、番だけが変わった時は、見ている人へ送り直す。盤面を送る所の key に番を足した）と、場面 s-chaincpu 3 の答え（見終わる時のずれ）。くわしくは reports/release-1230b.md。
- 12-30（枝 claude/plan-next-2）：方針を教わっていない4デッキ（フィオナアカシック・生徒会・アトム・デモニオ）で失敗を数えて直した。全デッキに効く。①コストが0まで下がった札を「使える」に数えていなかった：《完全水中要塞 アカシック3》などでタダになった呪文を一度も唱えなかった（336戦で46→263回）②ツインパクトの呪文側・3コスト以下のマナ加速を「コンボのゴール」として手札に抱えたまま番を終えない（アトムで出せる札を残す 84戦27→8回）③自分のシールドを全部なくす札（src/cpu.js の shieldAll）を、相手のクリーチャーを止めきれない番に使わない。同じ配りの2,000戦（席入れかえ）で直した側 1,008勝（+8、z=1.64。減っていないが、増えたとは言えない）。やめた案：マナから出せる重い札を先にマナへ置く＝2,000戦992勝。1番目のマナを悪くした（創世竜・デモニオ）ので、次に試さない。フィオナアカシックは直しても84戦8勝で、タダで唱える大きい番の組み立てが残り。試験 tools/cpu-waste-test.mjs
- 12-30（枝 claude/plan-next-3）：①呪文がタダになるカードが場にある番の組み立て（src/cpuFree.js、スイッチ fturn＝「改善の提案」。入れるまで動かない）：引く・落とす・拾うの順番を、残りの手札と山札から何通りも試して、ループの部品がそろう見込みの高い呪文から唱える。タダにするカードを先にマナに1枚置き、マナから出せるクリーチャーを優先。同じ配りの210戦で26勝→45勝（z=2.56）。ループの手順書 gakko-hd2 を足した（計85）②種族を選ぶ時、いつも1つ目を選んでいたのを、拾える枚数の多い種族に③ループの導入で、部品が全部見えていて足りないのがマナだけなら、山札を2枚まで使って決め切る（cpuIntro.js の last。210戦で118勝→116勝、変わったのは6組＝減っていない、増えたとは言えない）④貼りつける方針の文に、動きの種類 under を足した。関係する試験77本とビルドはOK。画面・iPhoneは見ていない。試験 tools/cpu-free-test.mjs
- 12-30（枝 claude/release-1230c・本番 d1cce34b の上）：plan-next-3 04a9b101（plan-next-2 込み）だけの版。新しい不具合なし。fturn は「改善の提案」で入れるまで動かない（同じ配りの24戦で確かめた）。くわしくは reports/release-1230c.md。
- 12-30（枝 claude/plan-next-4・本番 9679f3f1 の上）：①呪文がタダになるカードが出るまでの集め方と、そろわない番の守り方（src/cpuFree.js の freeKeep・wipeOf、スイッチ fturn2＝「改善の提案」。入れるまで動かない）：同じ配りの420戦で100勝→128勝（z=2.51）②全デッキ：何体か同時に離れる時、シールドなどが足りないのに「かわりに払って残る」を聞いていた（払っても残らない）のを、足りない時は出さない（src/fx/qa8.js の qa8Payable、場面 s-staypay）③全デッキ：CPUの「墓地1枚につき-1000」の数え方（cpuModes.js）。効かずに入れなかった物：エバーラストの払い方（325→325/420）、そろわない番に部品を残す（39→38/126）。くわしくは reports/free-turn-2.md。
- 12-31（枝 claude/release-1231・本番 9679f3f1 の上）：patrol-1231 と plan-next-4 をまとめた版。直したのはループの場面 javaranga の答えだけ（進化元がなければ聞かなくなった）。fturn2 は「改善の提案」で入れるまで動かない。くわしくは reports/release-1231.md。
