# 終わった作業のまとめ（新しい順・1件1〜2行）
作業を始める時はまずここを読む。過去のログ・deploy-history・古いメモは、ここで分からない時だけ開く。
古い行は短くまとめ直してよい。

## リリース前確認（カード自動化）
- 12-23 本番：claude/jozai-14 を main に入れた（改善の提案とぶつからず、マージ後の全テストも cobuild・hunt6 だけ NG・build OK）。
- 12-23 claude/jozai-14（91baf09）：全テスト 96本中 NG は cobuild・hunt6 の2本だけ（以前から）。build OK。CPU対戦2戦（@sparticuz/chromium）：決着2/2・止まり0・エラー0・手で処理の依頼0。
- 前回の本番（12-22 21:09・未自動176）から未自動 176→27（自動 99.8%・全12478枚）。残りは冗談・パック・会場のカードだけ（わざと残す）。
- 気になる点：2戦目（クローシスアビス 対 青黒アビス）の先読みが6回とも答えなし・平均4秒（1戦目は15回答え・平均0.2秒）。止まりにはなっていない。カード画像（公式サイト）はこの環境から読めなかった（対戦には影響なし）。


## これまでのまとめ（くわしくは git log）
- 12-23 CPU対戦AIのさらなる強化（branch claude/cpu-ai-plus・未本番・入れるかは持ち主の「改善の提案」）：20項目＋αを look-eval（同じ配り・1000戦・ふつうのCPU相手・基準 AIM=1 N=16 70.5%±2.8）で測定。効いた：①相手のデッキを読む（わからない時 66.0→重なりで読む 69.3%。SoloPlay の lookView・スイッチ infer）、⑳手札のトリック（cpuSim の trap：ニンジャ・ストライク・逆転撃・革命0・ターンの終わりに出る。G.opt.traps。入ったデッキ相手 69.4→71.3%・誤差内。スイッチ traps）。差なし・やめた：②とどめの読み切り 70.3・⑤時間の配分 71.0・⑥⑮相手の予測 70.5・⑦勝ち筋 70.0・⑨大きいネット（H64、72.1→71.4）・⑫とどめ警戒 70.5・⑭ブロックの先読み 70.3・半分ずつ残す（Sequential Halving）70.0・候補6つ 70.7。逆効果：③あなたのくせ 66.5。④は以前に差なし。⑧ tools/cpu-rl/matchups.mjs（苦手：相手バード28%・自分デモニオ3%）。⑩ 振り返りの「見直すとよいターン」（turningPoints・スイッチ review）。⑪ は既にある（デッキリストから見えたカードを引く）。⑰ 計画の使い回しと並べ替えの速さ（1回 3.90→3.27ms・判断は同じ・全員）。⑬⑯⑱⑲は作らず。提案のもと src/cpuOfflineProps.js、スイッチ src/cpuFlags.js（dmlog_cpu_flags、lookDecide の q.flags）。
- 12-23 CPUの理解の直し（同じ branch）：振り返りの「このターン《A》をマナに置いて《B》を出すほうがよくない？」を別の手として読み（src/cpuLesson.js altLine・altAnswer）、効果と相手の動きで比べて理由つきで答える。マナに置くカードも失う物と比べる（「置いていい」のタグにしない）。あなたの手がよい時は場面にしぼった教え（lesson）を提案へ→入れると pickUse の lessonUseFx。踏み倒しメタの読み：キャディ・ビートル（「マナゾーンのカードの枚数より」）・Dr.富士山ッピング（手札にあれば〜出す）・マナより重いクリーチャーを見たら踏み倒しメタが刺さる（cpuMeta cheatSeen）。使えるからといって使わない：cpu.js useMerit（除去は倒す価値のある相手がいる時だけ・HAND_PAY の手札が減るほど得なデッキは別）。CPUに教える「無駄撃ちしないで」「使えるからって使わないで」→ useJudge 1つ。スイッチ usejudge（1000戦 70.5→70.5）。テスト tools/cpu-lesson-test.mjs。
- ネットで使った情報：Sequential Halving（Karnin・Koren・Somekh 2013、ICML）、dmwiki（《キャディ・ビートル》は踏み倒しメタ・《真気楼と誠偽感の決断》（パーフェクト・ペテンシー）の効果。カードの文はアプリのカードデータを優先）。
- 12-23 CPUの改善の提案（branch claude/cpu-propose・未本番・持ち主だけ）：src/cpuPropose.js（propose／decide。入れないものは key で二度と出さない）・CpuTrainSelf.jsx の Proposals（デッキの画面のタイル「自己対戦・改善の提案」）。自己対戦の勝ち越し（cpuSelfBg.js）は自動で使わず提案に、対戦の記録の負け方のくせ（analyzeReviews：序盤に1体で遠いシールドを割って負ける）も提案。テスト tools/cpu-propose-test.mjs。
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
