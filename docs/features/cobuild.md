# CPUと構築する（試作・2026-12-20〜）

実験機能（CPU対戦）を開いた端末だけ。解放は設定の「実験機能」と同じ場所の「CPUと構築する」の行（BattleRecord.jsx の unlockBox("build")。開いたら行ごと出さない）か、デッキの入口のタイルから。入口はデッキのタイル「CPUと構築する」（BattleRecord.jsx の deckHub "cobuild" → src/build/BuildScreen.jsx を遅れて読む）。
- 解放：デッキ機能・実験機能と同じ流れ（2026-12-20 ユーザー指示）。CPUと構築する専用のパスワード（実験機能とは別。2026-12-20 ユーザー指示）＋実験機能の券（dmlog_unlock_lab）をサーバーで確かめてから持ち主の LINE に6桁のコード。パスワードはどこにも保存せず、サーバーの鍵から作る（api/unlock.js の buildPass。鍵か PASS_VER を変えると変わる）。パスワード（2026-12-20〜）：デッキ機能・実験機能・CPUと構築するの3つとも、サーバーの鍵から作る「身近な単語3つ＋2桁の数字」（api/unlock.js の derivePass・単語は api/_words.js。どこにも保存しない・3つとも別・入力は大文字小文字と区切りを問わない）。前のパスワード（UNLOCK_DECK_HASH・UNLOCK_LAB_HASH）では開けず、「まとめて受け取る」の確かめにだけ使える。開いた端末の券はそのまま。受け取りは設定の「パスワードを受け取る」（src/build/PassSend.jsx・op sendall）：開いた端末から今のパスワードのどれか1つが合ったときだけ、3つを1通にして持ち主の LINE へ（全体で1日1回）。新しいパスワードにした最初の1回だけ、起動時の確かめ（op check）のついでに自動で LINE へ送る（KV の dmun:passauto:v1。送れたら二度と送らない）。どの解放もパスワードが合う前に LINE に送る口はない（unlock-test で確かめる）。回数の制限（接続元15分10回・LINE 送信1時間6回・1つのコード5回）もほかと共通 → 券 dmlog_unlock_build・印 dmlog_build_on（api/unlock.js の feature "build"・cpuLock.js の startBuildUnlock / finishBuildUnlock / buildOn）。起動時の checkUnlocks で実験機能の券ごと確かめる。サーバーの準備がまだなら開けない（パスワードがサーバーにしかないため）。書き出しには入れない。
- 流れ：①聞き取り（buildHear.js：軸・レギュレーション・捨ててよい対面・入れたい/使いたくない・好み。読めない答えは端末の Gemini キーで読む）②案（buildGen.js：定番型・王道・速攻・受け重視・ランプ・踏み倒し・環境メタ・新案から型のちがう5〜10個）③選ぶ ④CPUの試合（buildTest.js：src/cpuSim.js の簡単な対戦を読むだけで使い、環境の各デッキに40試合。侵略・メクレイドなどで早く出せるカードはコストを直して cardCache に入れる）⑤直す（抜く/入れる＋一言）→ 試し直す。
- カードの理解（buildCards.js）：役わり（初動・加速・ドロー・除去・受け・軽減・墓地肥やし・踏み倒し・切り札など）、出し方（侵略・革命チェンジ・D・D・D・キリフダッシュ・J・O・E・シンパシー・G・ゼロ・墓地から・進化）、ほかのカードにしてあげられること（メクレイド・手札/山札から踏み倒し・墓地から出す・軽減・墓地肥やし）、つながり（linkOf）と実際に出せるターン（landTurn）。
- 安定感（buildSolo.js）：一人回しで初動ターン・事故率（2・3ターン目に何も使えない）・切り札の着地ターンの分布と出し方、起点のカードを1枚増減したときの変化（enablerNeeds）。
- 環境（buildEnv.js）：public/tier-lists.json（DUEL HUB の CS 結果・オリジナル）。重み＝使用率（rate と、4週以内の取りこんだ使用率の平均）×強さ（入賞率の数が公開されていないので、優勝÷入賞を 25% に寄せた値）。捨ててよい対面は重み0、「おまかせ」は重みの低いほうから合計6%まで。
- 学習（buildLearn.js）：localStorage dmlog_build_learn（直し・選んだ案・試した結果・判断の理由 codes を構造化して残す。書き出し・引き継ぎコードに入る。まとめは mergeBuildLearn）、持っているカード dmlog_build_owned。精度＝採用率・試した案の平均勝率・1案あたりの直した枚数。
- 自動で処理できないカード（buildAuto.js）：tools/auto-count.mjs と同じ数え方で、案に出たカードだけ調べる。
- テスト：node tools/cobuild-test.mjs、解放は tools/unlock-test.mjs。
- 限り（試作）：試合は簡単な対戦なので、ループ・こまかい効果の強さは出ない。環境のデッキはオリジナルだけ（アドバンスを選んでも相手はオリジナルのリスト）。新案の探索は軽め（共起0でつながりの強いカードを多めに入れた1案を、少ない試合でふるう）。
- おまかせ（2026-12-20 ユーザー指示）：聞き取りの軸で「おまかせ」。環境のデッキどうしを少ない試合（1対面6試合）で戦わせた重みつき勝率と、強さ（優勝÷入賞）・使用率から軸を3つ、サンプルにも自分のデッキにもない切り札で環境のカードと効果文でつながるものを新案の軸に1つ選び（buildGen.js の autoAxes / generateAuto）、型のちがう案にする。案には「軸に〜を選んだ理由」（axisWhy）と codes の auto-axis。

## 構築意図の形（CPU のプレイ側が読むだけで使う）
CPUと構築するで保存したデッキは deck_lists のデッキに intent を持つ。ふつうのデッキは src/build/buildIntent.js の intentOf(deck, lookup)（保存があり中身が同じならそれ、なければ deckIntent で読み取る）。lookup(n) は効果文つきのカード。
- v：1（形の版）・src："cobuild"（構築で決めた）/"auto"（読み取った）・at・sig（中身の署名。変わったら読み直す）
- type：速攻 / 中速 / コントロール / ランプ / 踏み倒し / メタビート。kind：構築の型の id（sample・core・aggro・control・ramp・cheat・meta・novel）
- plan：勝ち筋の一文。aim：構築の狙い（案の説明）。axisWhy：おまかせで軸を選んだ理由
- fins：[{ n, turn（出せる見込みのターン）, how（手札から・侵略・革命チェンジ・D・D・D・メクレイド（《X》）・踏み倒し（《X》）・墓地から（《X》）・軽減（《X》）など）, q }]。finTurn：一人回しの切り札の平均ターン
- keep：温存するカード（切り札と、その出し方の元・踏み倒し・軽減のカード。マナに置かない・早く使いすぎない）。enablers：[{ n, k（meclaid・cheatHand・cheatDeck・reanim・reduce・source） }]
- defense：受け（S・トリガー・ブロッカー）の枚数、low：3コスト以下の動き、boost：マナ加速の枚数
- roles：{ カード名: [役わり] }（early・boost・draw・removal・handes・trigger・blocker・reduce・mill・reanim・cheat・lock・fin・speed）
- stance：attack（先に攻める）/ balanced / defend（切り札まで受ける）。stable：{ firstPlay, accident, finBy5 }
