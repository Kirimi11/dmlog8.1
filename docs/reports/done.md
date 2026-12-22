# 終わった作業のまとめ（新しい順・1件1〜2行）
作業を始める時はまずここを読む。過去のログ・deploy-history・古いメモは、ここで分からない時だけ開く。
古い行は短くまとめ直してよい。

## これまでのまとめ（くわしくは git log）
- 12-22 自己対戦で鍛えるCPU（branch claude/cpu-selfplay・未本番・持ち主だけ）：形勢の判断 src/cpuValue.js（特徴24→隠れ32→1 の小さなニューラルネット、自己対戦の局面に勝ち負けで学ぶ）。先読み evalCands の value/depth（数ターン先で止めて点）。2万局で鍛えた public/cpu-value.json は勝つ側70%当たり、同じ時間で今のCPUと互角（400戦 70.9% 対 70.4%）。端末の学習 cpuSelfWorker.js／cpuSelfBg.js／CpuTrainSelf.jsx（同じ配りで席を入れかえ、200局以上・53%以上で端末のCPUが使う）。開き方 api/unlock.js の feature train（実験機能の券＋専用パスワード→LINEのコード。パスワードの自動送信は v3 で1回）。Node の学び直し tools/cpu-rl/value-train.mjs、比べる look-eval の VALUE・DEPTH。テスト tools/cpu-value-test.mjs。
- 12-22 対戦後の振り返り（12-22 本番）：CPUの画面の trace がターンごとの盤面（手札・マナ・場・シールド・相手の場）とした事を src/cpuReview.js（dmlog_cpu_review、8対戦）に残し、あなたの画面が対戦の終わりに CpuReview.jsx を出す（オンオフ dmlog_cpu_review_on）。ターンごとに「なぜ？」は考え（狙い・候補と勝率）を答え、アドバイスは teachCpu（cpu.js discussTurn）。チャットとは別の「振り返り」画面（ReviewScreen。デッキの画面のタイル、オンオフ・あとで＝stock・選んでまとめて答える／消す・全部消す）。チャットの「あとで答える」にも、まとめて答える・選んで消す・全部消す。テスト tools/cpu-review-test.mjs。
- 12-22 CPUへの教えの意図を汲み取る（12-22 本番）：判断の教え（状況を見て・リスクとメリット・意味もなく・不用意に）は atk judge 1つ（cpu.js atkMerit で殴る得と損をその場の材料（速攻・とどめの見え方・相手の盤面と手札と型・倒される・守りのブロッカー）で比べ、くせでは攻撃しない・先読みも止めない）。「2ターン目など」は例・理由は条件にしない・1つの教えで食いちがう決まりを作らない・言い直しで直前の同じ種類の決まりを置きかえる。Gemini に会話の流れと今の決まりを渡して意味を読み直す（aiUnderstandChat。自信がなければ決まりを作らず聞き返す）・覚えていることを聞くで見つからない時も Gemini で答える（aiRecallChat）。何も読めない教えは聞き返す。デッキの画面に「CPUとチャット」（CPU機能を開いた端末）。テスト tools/cpu-teach3-test.mjs、全テストは cobuild・hunt6 だけ NG（以前から）、CPU対戦1戦OK。
- 本番済み：main 19ab1c4（12-21・常在の自動化 12〜87回目まで）。手札を読むCPU、iPhone修正、次に使う候補・環境デッキCPU対戦も本番済み。
- 本番待ち（利用者の「本番」待ち）：誘発の順番・ジャストダイバー・至高の魂、公開確認の止まり、ポイントタブ（サイコロなし）。
- claude/jozai-13 にたまっている分（未反映）：88〜703回目。常在・相手に頼む・条件・読めない文の型を広く自動化（制限・とどまる・予約・ランダム・相手の画面での処理 peek/pairTuck・割り込み・覚醒・条件判定・追加ブレイク など）。文字だけで効いていなかった付与・禁止の効果も効くように直した（126〜128・430〜431回目）。未自動 1267 → 360（97.1%）。
- CPU対戦の確認：88〜221回目の各区切りで2戦ずつ 止まり0・エラー0。全テストは cobuild-test だけ以前から NG。
- 止めている作業：TopTier の動画読み（59本・デッキ解説17件は未反映）。

## 最近の回
- 706-732（12-22・続き8）：悪夢卍 ミガワリ／無敵剣 プロト・ギガハート（s4 の cross。相手の効果で離れる時は byOpp）・アーク・リンク・スパーク（相手の画面で種族を選ぶ：memoNotRace・ownFirst）・ガンヴィー龍樹（h3 の perMvF）・鬼無双 カイザー「勝」（oniRep rep）・カレーパン（altCosts の言いかえ）・剣聖ジゲン（pick の flipface）・イザナミテラス（evoOnSrc）・ウシミツ童子（evoOnThat）・キング・アルカディアスP'S（entryMetas の onceName）・師よ（SHIYO）・禁断 ～解放せしX～（sealGoneA18 に鼓動）・烈王“轟怒”飛流投（look の zone gr）・～脅威の盾～（墓地で誘発・onlySrc）・～海獣戦車～（UNDERMOVE）・運命の決闘（フェニックス1体ずつ2体まで（仮））・センジュオー2枚（grant の perK dynamo）・本能寺カレン（powPer movedPlusW）・ドラグハリケーン・エナジー（movedNames）・戦術の天才 マロク（XGOUTCROSS）・鬼姫ローリエ（matchFilter の rarity）・バインド・EVOチャージャー（grant の exceptMoved）・魔法カオスマントラ（untapT・h3 の perK）・アクア・ギャクテンポインター・ミラクル・ポータル（plIgn の movedOnly）・光源の使徒ラーサ（いまいる HF クリーチャーだけ（仮））。未自動 203→176（98.6%）。全テストは cobuild・hunt6 だけ NG（以前から）。parse:diff は意図したカードだけ。CPU対戦はブラウザがなく未実施
- 669-705（12-22・続き7）：～その怪物、害悪なり～（dblArm）・SC龍飛→SC風流（finish で出す）・仁義無き戦い（【JINGI】相手の画面で相手が選んでバトル）・スイムチャッピー（TT・文明のスレイヤーを両者に）・ゴゴゴ“Z-滅”ドライブ（G・G・G）・パペット・ナイト（1体ずつバトル（仮））・減れば増える（効果で得た「ブレイクした時」）・ジョラゴン・ビッグ100（fxaOact が fight を覚える）・ジェニー・ジェーン（who rand の shield）・バリバリ・ミラックル・土隠雲の超人・極上神プロディジー（s4）・マトリクス／インドラ／バルマンティス・アルティマキャノン（afteratk ultima）・セイント・シャン・メリー（tapAllIds）・パーロック（notVanilla）・罪・獄・殺・バロメアレディ（osealsel）・フューチャー・ハンド／トリプリカ（処理なし）・♪立ち上がる（宣言の後に読み直す。auto-count も）・キラーメガネ（peekdraw）・ザビ・リゲル（差分と tmp）・維新の超人／デビルベッカム（leaveCheck）・ブータン（oppDiscFx で数える）・魔導の剣聖／シデンズ・ソウル（flipcross）・鬼時計（oniClk）・死刀露（selfrecast）・ランブル・C-boy・地震・アイス・メデューサ（place の xGids）・ルベル（to frz）。未自動 203（98.4%）。全テストは cobuild・hunt6 だけ NG（どちらも作業前から）。CPU対戦はこの環境にブラウザがなく未実施
- 659-664（12-22・続き6）：天聖王儀 アルカディア・グローリー（redsFor：相手の一番大きいコストで軽減）・邪竜 フレイム＝グレイス（fgraceRef：相手の攻撃を受けた時に相手に破壊を頼む）・デシブコ・グーチーパ（【JKALL:N】と janken の rounds・負けを勝ちに各ターン1回）・S・マネーキ（vsBattle：バトルのかわりにジャンケン）・消王ケシカス（dblEffs：（仮）コスト5以上が出た時に使う）。安土の超人／パコネコは人には window.confirm で聞く（CPU はパワーで決める）。現実の条件（読めたら・会場・天気・点数）は auto-count で数えない・真聖霊王ネオ・アルカディアス（nasp：ブレイクの受け取りで止める）・芸魔龍馬 バルバトチェス（mgDraw：useLog の差分）・勝熱龍主 モモキング（kdRed：キリフダッシュの支払いの軽減）・幸運の精霊ファイブスター（parseFilter の p3：パワーの最後の三桁）。未自動 240（98.1%）。parse:diff は意図したカードだけ変化
- 642-658（12-22・続き6）：エンペラー・マロル（vsBattle：ブロックされたらバトルせず手札へ）・安土の超人／囚われのパコネコ（s7Guard：「〜してもよい」はかわりのほうがパワーが大きい時に使う）・メロッペ／「古の守護者」／アル・バビロン（shSelfPick：守る側がシールドを選ぶ＝束・表向きから）・ファビュラス一番ドリップ（brCntRef）・パラディーンS（battleLoseTo の handmay：破壊された時の能力があれば手札へ）・Q.E.D.（redsFor の qed）・ブラック・スレイヤー（bslay→攻撃の送りに bsl）・ポゼスト・マフラー／ミナゴロッセオ（【OPPMUSTATK】）・デコローズ（【OPPH3:相手から見た本文】＝相手の画面で相手が行う手順。今後も使える）・帝哲人（loserCost）・ワールド・ストップ（wst）・ワルドバロム（mz0：人の支払いだけ。CPU の支払いは未対応）。未自動 256
- 425-641（12-21〜22・続き1〜5）：相手の攻撃を受ける側の置換・特殊文を1枚ずつ・ランダム・超次元・ガチャ・覚醒リンク・s4 の置換を広げる など。未自動 420→271。くわしくは git log
- メモ：s1Watchers・s5Watchers の opp／manual は auto-count に出ない（約240枚。tools にない /tmp/sc/tools/hid.mjs で数えた）。a15list の文は自動にしたら消す（s7Handled か一覧から削除）


## 常に使う道具
- 未自動の数：`node tools/auto-count.mjs`（`--kind 常在`・`--names 文の一部`）。対戦確認：`tools/bot-cpuvs.mjs`。

## 引き継ぎ（2026-12-22 12:00Z・カード自動化・続き8の終わり）
- ブランチ claude/jozai-13（main 未反映）。未自動 176枚（98.6%）。最後のコミット 732。
- 新しく使える道具：h3 の手順に perK（こちらで数えた数で n を決める）・perMvF、grant の perK／exceptMoved、pick の flipface／evoOnThat／onlySrc、look の zone gr、filter の rarity・movedNames・memoNotRace。
- 次の候補：Dの隠家 ザトー（下に重ねる＋Dスイッチの条件）・ボルベルグ（自分のクロスギアを無料でクロス＝常在）・あたりポンの助（名前で能力を無視）・獣軍隊 フォック（種族の追加）。冗談・紙のパック・会場の条件は処理しない。
- 調べ方：/tmp の小道具は作り直し（pb.mjs＝s4Repl と effectsOf を出す）。parse:diff は作業の前のコミットを git worktree に出して save してから比べる。
- CPU対戦（tools/bot-cpuvs.mjs）は chromium が要る。入れるにはユーザーの確認が要る（レポートで聞いた）。
