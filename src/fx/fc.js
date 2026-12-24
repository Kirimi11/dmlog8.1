// 全カード点検（12-24・担当 fc）：書き方が少し違うだけで読めていなかったカードの言いかえと、その条件の判定（純粋な関数だけ）
// fcText(t)：効果の文を、いまある読み取りに合う書き方へそろえる（expandKw と cleanText0 の先頭で呼ぶ。何度かけても同じ結果）
const FC_RULES = [
  // Dスイッチ「ゲーム中で1度」（ドルマゲドン・エリア／マッド・デッド・ウッド／ヴァイス・ヴァーチュー）
  [/ゲーム(中で|中に)1度、?上下逆さまに/g, "ゲーム$1一度上下逆さまに"],
  // <>のない「マジボンバー6（〜）」（ヴァリ-我-ラウザス／ロック・クロック・六九）、2体の「<W・マジボンバー>6」（ダイナボルト）
  [/(^|\n)(\s*)マジボンバー\s*(\d+)\s*(?=\()/g, "$1$2<マジボンバー>$3"],
  [/(^|\n)\s*[<＜]W・マジボンバー[>＞]\s*(\d+)\s*\([^()]*\)/g, "$1このクリーチャーが攻撃する時、【WMJB:$2】"],
  // 「ドラゴン・ヨビニオン」「W・ヨビニオン」（桜龍スプリング・アース／デスライガー）
  [/(^|\n)\s*ドラゴン・ヨビニオン\s*\([^\n]*/g, "$1このクリーチャーが召喚によって出た時、【ヨビニオン:ドラゴン】"],
  [/(^|\n)\s*W・ヨビニオン\s*\([^\n]*/g, "$1このクリーチャーが召喚によって出た時、【ヨビニオン:W】"],
  [/自分の手札から召喚によって出た他のドラゴン・クリーチャーすべてに、そのターン「ドラゴン・ヨビニオン」を与える/g, "自分の手札から召喚して出した他のドラゴン・クリーチャーに、そのターン「ドラゴン・ヨビニオン」を得させる"],
  // 常在のラビリンス：「多ければ、」（プラステ／岩砕／オヴ・シディアDG／ペリルドッター／アーラク）
  [/(^|\n)(\s*ラビリンス\s*[:：]\s*(?:相手のターン中、)?自分のシールド(?:の数)?が相手より)多ければ、(?=このクリーチャーのパワー|このクリーチャーに「|自分のメタリカのパワー)/g, "$1$2多いなら、"],
  // 「〜し、自分のターンの終わりにアンタップする」を2行に（サヴァクティス／ドゥルガー）、「ブロックされず、種族に〜」（ドラコン）
  [/(^|\n)((?:超天フィーバー\s*[:：]\s*)?)(自分の[^、。\n]{1,20}?があれば、|自分の[^、。\n]{1,20}?以上あれば、)(このクリーチャーのパワーを\+\d+し、[^\n。]*?)を与え、自分のターンの終わりにアンタップする。/g, "$1$2$3$4を与える。\n自分のターンの終わりに、$3このクリーチャーをアンタップする。"],
  [/(^|\n)バトルゾーンに(自分の[^、。\n]{1,12}?クリーチャーがあれば、)このクリーチャーは種族に([^、。\n]{1,20}?)を追加し、自分のターンの終わりにアンタップする。/g, "$1バトルゾーンに$2このクリーチャーは種族に$3を追加する。\n自分のターンの終わりに、バトルゾーンに$2このクリーチャーをアンタップする。"],
  [/(^|\n)バトルゾーンに(自分の[^、。\n]{1,12}?クリーチャーがあれば、)このクリーチャーはブロックされず、種族に([^、。\n]{1,20}?)を追加する。/g, "$1バトルゾーンに$2このクリーチャーはブロックされない。\nバトルゾーンに$2このクリーチャーは種族に$3を追加する。"],
  [/を得、シールドをもう1枚ブレイクする/g, "を得、シールドをさらに1枚ブレイクする"], // ファイナル・ドラグアーマー
  // 2つの対象を1文で書いているもの（後ろや前の条件が消えていた）→ 文を分ける
  [/相手は自身の手札を1枚と、バトルゾーンにある自身のクリーチャーを1体選び、マナゾーンに置く/g, "相手は自身の手札を1枚選び、マナゾーンに置く。相手は自身のクリーチャーを1体選び、マナゾーンに置く"], // ライマー・サーベラ
  [/相手のシールドを1つブレイクし、自分の他のクリーチャーを1体アンタップする/g, "相手のシールドを1つブレイクする。自分の他のクリーチャーを1体アンタップする"], // ツイン“LES”ポール
  [/カードを1枚引き、自分の山札の上から1枚目をマナゾーンに置き、自分の墓地からクリーチャーを1体手札に戻し、その後、/g, "カードを1枚引く。自分の山札の上から1枚目をマナゾーンに置く。自分の墓地からクリーチャーを1体手札に戻す。その後、"], // オール・オーバー・ザ・ワールド
  [/自分の山札の上から1枚目を墓地に置き、その後、自分の墓地から/g, "自分の山札の上から1枚目を墓地に置く。その後、自分の墓地から"], // 「アビサール」・フェアリーの闇の子祭
  [/コスト1のクリーチャー、コスト2のクリーチャー、コスト3のクリーチャーをそれぞれ1体、自分の墓地からバトルゾーンに出す/g, "コスト1のクリーチャーを1体、自分の墓地からバトルゾーンに出す。コスト2のクリーチャーを1体、自分の墓地からバトルゾーンに出す。コスト3のクリーチャーを1体、自分の墓地からバトルゾーンに出す"], // ウノドス・トレス
  [/各プレイヤーは自分自身の、ティラノ・ドレイク以外の種族のクリーチャーを1体選び、破壊する/g, "自分のティラノ・ドレイク以外のクリーチャーを1体破壊する。相手は自身のティラノ・ドレイク以外のクリーチャーを1体選び、破壊する"], // オメガ・クライシス・ドラグーン
  [/進化ではないクリーチャーを1体と、進化クリーチャーを1体、自分の墓地から手札に戻してもよい/g, "進化ではないクリーチャーを1体、自分の墓地から手札に戻してもよい。進化クリーチャーを1体、自分の墓地から手札に戻してもよい"], // 刹那の絆
  [/名前に《ボルベルグ》とあるクリーチャーを1体と進化ではないクロスギアを1枚、自分のマナゾーンからバトルゾーンに出す/g, "【BOLB】"], // 偉大なる大地
  [/「S・トリガー」を持つ、コストを支払わずに、呪文またはクリーチャーを1つ、/g, "「S・トリガー」を持つ呪文またはクリーチャーを1枚、"], // エル・ドラード
  [/エレメントを最大1つ出し、/g, "エレメントを1つまで出し、"], // プチョヘンザ斧
  [/《ドドンブブ》を合計2体まで/g, "《ドドンブブ》を2体まで"], // ブブンド・タンク
  [/、このターン、クリーチャーが3体以上破壊されていたら、クリーチャーまたはタマシードを合計2枚まで自分の墓地から手札に戻す/g, "、【PANDORA】"], // ドラゴン流鬼 ＜パンドラ.鬼＞
  [/相手の最もパワーの小さいクリーチャーを1体破壊する/g, "相手のパワーが一番小さいクリーチャーを1体破壊する"], // ゴールデン・イーグル
  [/(^|\n)コスト3以下のクリーチャーを1体、自分の墓地から出す。\n水晶武装4[:：][^\n]*?かわりにコスト8以下のクリーチャーを1体、自分の墓地から出す。/g, "$1【FC裏向き4】"], // 「我が名はツラトゥストラ！」
  [/コスト3以下のドラグハート・フォートレスを2枚まで、または、コスト5以下の火のドラグハートを1枚、自分の超次元ゾーンからバトルゾーンに出す/g, "【FCドラグハート選択】"], // グレンモルト「刃」
  [/相手のタップされているクリーチャーを1体破壊するか、このクリーチャーが相手のシールドを1枚ブレイクする/g, "【FC破壊かブレイク】"], // 闘竜炎霊パイロン
  [/(^|\n)自分のターンの終わりに、バトルゾーンにある自分のクリーチャーを1体アンタップする。それが進化クリーチャーであれば、カードを1枚引いてもよい。/g, "$1【FC終わりにアンタップ】"], // エボリュート・クロック（呪文）
  [/(^|\n)次の自分のターンのはじめに、カードを1枚、自分のシールドゾーンから手札に加えてもよい/g, "$1次の自分のターンのはじめに、自分のシールドを1つ手札に加えてもよい"], // 巡ル運命ノ裁キ
  [/下にあったクリーチャーを好きな数、自分の墓地から出す。その後、下にあった残りのカードを好きな数、自分の墓地から手札に戻す/g, "【RIRIN】"],
  [/コストの合計が5以下になるように、【RIRIN】/g, "【RIRIN】"], // リリン＝リリンカーン
  [/(^|\n)各プレイヤーのターンのはじめに、そのプレイヤーは手札またはバトルゾーンにある自身のカードを1枚選び、持ち主の墓地に置く。/g, "$1自分のターンのはじめに、【ZENTO:me】\n相手のターンのはじめに、【ZENTO:opp】"], // ゼントヨウ
  [/(^|\n)このターン、クリーチャーを1体、自分のマナゾーンから召喚してもよい。そうしたら、このターン、そのクリーチャーに「マッハファイター」を与える。/g, "$1【FCマナから召喚】"], // 蔑如と覚悟
  [/コストを支払うかわりに魔導具を2枚自分の手札から捨てて、/g, "コストを支払うかわりに、自分の手札から魔導具を2枚捨て、"], // ド・リュミーズ
  // 名前・種族の書き方
  [/《([^》]+)》と名前にある/g, "名前に《$1》とある"], // 〜漢
  [/バトルゾーンに自分の進化クリーチャーまたはゴッドを出した時/g, "自分の進化クリーチャーまたはゴッドをバトルゾーンに出した時"], // ハーゲンディ
  [/(?:このクリーチャーがバトルゾーンにある間、)?自分の他の「サイバー」と付く種族がバトルゾーンに出たとき、/g, "自分の他の、種族にサイバーとあるクリーチャーが出た時、"], // マーチング・スプライト
  [/種族に「コマンド」とある自分のクリーチャーの召喚コスト/g, "自分の、種族にコマンドとあるクリーチャーの召喚コスト"], // シンカイドーベル
  [/自分のエンジェル・コマンドとデーモン・コマンドすべての召喚コスト/g, "自分のエンジェル・コマンドまたはデーモン・コマンドの召喚コスト"], // アシュライガー
  [/自分のゴッドすべての召喚コスト/g, "自分のゴッドの召喚コスト"], // イズモ
  [/自分の光のクリーチャーと光のタマシードを使うコスト/g, "自分の光のクリーチャーまたは光のタマシードを使うコスト"], // ドメチアーレ
  [/自分の呪文を唱えるコストまたはオーラを使うコストを/g, "自分の呪文またはオーラを使うコストを"], // プロト・コア
  // サイクロン（注釈が書かれていないカードも）：直前にクリーチャーを召喚していれば手札に戻る
  [/(^|\n)\s*サイクロン\s*(?:\([^()]*\))?\s*(?=\n|$)/g, "$1この呪文を唱える直前にクリーチャーを召喚していれば、この呪文を唱えた後、墓地に置くかわりに自分の手札に戻す。"],
  // その下のカードの枚数（マニフェスト）・ブロック中のパワー（ラプソディ）・相手がコストを支払わずに出した（ザ・グナム・ゼンツー）・ほか
  [/このクリーチャーのパワーを、その下にあるカード1枚につき\+(\d+)する/g, "このクリーチャーの下にあるカード1枚につき、このクリーチャーのパワーを+$1する"],
  [/、ブロック中のこのクリーチャーのパワーを\+(\d+)する/g, "、ブロック中、このクリーチャーのパワーを+$1する"],
  [/(^|\n)相手が、自身のターン中にコストを支払わずにクリーチャーをバトルゾーンに出した時、/g, "$1相手のターン中、相手のクリーチャーがコストを支払わずに出た時、"],
  [/(^|\n)各ターンに一度、相手がコストを支払わずにエレメントを出した時、([^\n(]+)(?:\([^()]*\))?/g, "$1相手のエレメントがコストを支払わずに出た時、【ONCE:cfour】$2"],
  [/(^|\n)各ターン、自分が最初のクリーチャーを召喚した時、/g, "$1各ターンに一度、このクリーチャーまたは自分のクリーチャーを召喚した時、"], // わらしべドリームメイカー
  [/(^|\n)Dスイッチ[:：]自分のターンに、1枚目のカードを引いた時、このD2フィールドをゲーム中で一度上下逆さまにしてもよい。そうしたら、/g, "$1自分のターンに、1枚目のカードを引いた時、【DSW】"],
  [/自分のクリーチャーを全てアンタップする/g, "自分のクリーチャーをすべてアンタップする"], // メリーボーイラウンド
  [/(^|\n)攻撃を受けたとき、このクリーチャーはこのターンが終わるまで「スレイヤー」を得る/g, "$1このクリーチャーが攻撃された時、このターン、このクリーチャーに「スレイヤー」を与える"], // ポイズン・ティアラ
  [/(^|\n)このクリーチャーがバトルゾーンにある間、バトルゾーンにある光と闇のクリーチャーすべてのパワーはそれぞれ/g, "$1バトルゾーンにある光または闇のクリーチャーすべてのパワーは"], // チアフル・アビス
  [/(^|\n)バトルゾーンにある、タップされている相手のクリーチャー(?:すべて)?のパワーは-(\d+)される/g, "$1相手のタップしているクリーチャーすべてのパワーを-$2する"], // バグレン・ザンジバル
  [/(^|\n)このクリーチャーのパワーは、バトルゾーンにある自分の他の《([^》]+)》1体につき\+(\d+)され、シールドをさらに1枚ブレイクする/g, "$1自分の他の《$2》1体につき、このクリーチャーのパワーを+$3し、シールドをさらに1つブレイクする"], // 跳箱男
  [/(^|\n)「スピードアタッカー」を持つ自分のクリーチャーすべてのパワーは\+(\d+)され、シールドをさらに1枚ブレイクする/g, "$1自分の「スピードアタッカー」を持つクリーチャーすべてのパワーを+$2し、シールドをさらに1つブレイクする"], // ワッショイエクスプレス
  [/(^|\n)このクリーチャーは、リンクしていない時、相手プレイヤーを攻撃できない/g, "$1このクリーチャーはリンクしていなければ、このクリーチャーは相手プレイヤーを攻撃できない"], // 金剛神ガナストラ
  [/(^|\n)これを装備したクリーチャーが火のドラグナーなら、そのクリーチャーに/g, "$1これを装備したクリーチャーが火のドラグナーなら、これを装備したクリーチャーに"], // ガイサーガ
  [/(^|\n)これを装備したクリーチャーが水なら「ブロッカー」を、火なら「スピードアタッカー」を、自然なら「マッハファイター」を与える。/g, "$1これを装備したクリーチャーが水なら、これを装備したクリーチャーに「ブロッカー」を与える。\nこれを装備したクリーチャーが火なら、これを装備したクリーチャーに「スピードアタッカー」を与える。\nこれを装備したクリーチャーが自然なら、これを装備したクリーチャーに「マッハファイター」を与える。"], // レジェンドホーン
  [/(^|\n)これを装備したクリーチャーが光なら「ブロッカー」を、闇なら「スレイヤー」を与え、火ならバトル中のパワーを\+2000する。/g, "$1これを装備したクリーチャーが光なら、これを装備したクリーチャーに「ブロッカー」を与える。\nこれを装備したクリーチャーが闇なら、これを装備したクリーチャーに「スレイヤー」を与える。\nこれを装備したクリーチャーが火なら、バトル中、これを装備したクリーチャーのパワーを+2000する。"], // ビギニング・スタート
  [/(^|\n)クリーチャーが攻撃する時、自分のマナゾーンに闇文明と火文明があれば、自分の手札にあるこのクリーチャーを表向きにし、山札の下に置いてもよい。そうしたら、相手のパワー3000以下のクリーチャーを1体選び、破壊する。/g, "$1手札でクリーチャーの攻撃に合わせる時、【FCアンヤク】"], // アンヤク夜叉
  [/(^|\n)サイキック・チャンス[:：]自分の自然のクリーチャーが攻撃する時、このカードを自分の手札から超次元ゾーンに置いてもよい。そうしたら、このターン、そのクリーチャーのパワーを\+4000する。/g, "$1手札で自然のクリーチャーの攻撃に合わせる時、【FCヤッタレ】"], // ヤッタレ仙人
  [/(^|\n)このクリーチャーが水または闇のクリーチャーを攻撃する時、このターン、このクリーチャーのパワーは\+3000され、ターンの終わりにアンタップされる。/g, "$1このクリーチャーが攻撃する時、【FC脈動】"], // 脈動の化身
  // ハッポウマントラ
  [/自分のシノビが2つ以上あり、自分の《([^》]+)》がなければ、/g, "自分のシノビが2つ以上で自分の《$1》がないなら、"],
  [/自分のシノビがプレイヤーを攻撃する時、そのプレイヤーの手札を1枚見ないで選び、捨てさせる/g, "自分のシノビが相手プレイヤーを攻撃する時、相手の手札を1枚見ないで選び、捨てさせる"],
  // 「攻撃した時またはバトルゾーンを離れた時」を2行に（聖獣王ペガサス／英霊王スターマン）、「攻撃した時または攻撃された時」（ナイツ・オブ・コバルト）
  [/(^|\n)このクリーチャーが攻撃した時または(バトルゾーンを離れた時|攻撃された時)、([^\n]+)/g, "$1このクリーチャーが攻撃する時、$3\nこのクリーチャーが$2、$3"],
  // 表向きで（自分の）シールドゾーンにあれば（「正義全帝」「正義帝」など）
  [/(自分のターンのはじめに、このクリーチャーが表向きで)シールドゾーンにあれば、/g, "$1自分のシールドゾーンにあれば、"],
  // 「各ターン、はじめてこのクリーチャーが〜した時」（モルトDREAM／針亜）→ いまある書き方の語順に
  [/(^|\n)各ターン、?はじめてこのクリーチャーがタップした時、アンタップする/g, "$1各ターン、このクリーチャーがはじめてタップした時、このクリーチャーをアンタップする"],
  [/(^|\n)各ターン、?はじめてこのクリーチャーがブロックした時、/g, "$1このクリーチャーがブロックした時、【ONCE:blk】"],
  // 1つの能力にきっかけが2つ（ダイキリ／マオ／クリアハデス／ネロマノフ）。1度の制限は同じ名前の【ONCE】でまとめて数える
  [/(^|\n)各ターンに一度、(自分のエレメントが出た時)または(自分が呪文を唱えた時)、([^\n]+)/g, "$1$2、【ONCE:fcor】$4\n$3、【ONCE:fcor】$4"],
  [/(^|\n)カードが自分のシールドゾーンに置かれた時または離れた時、([^\n]+)/g, "$1カードが自分のシールドゾーンに置かれた時、$2\nカードが自分のシールドゾーンから離れた時、$2"],
  [/(^|\n)(マナ武装\s*\d+\s*[:：]\s*)?相手のクリーチャーがバトルゾーンに出た時またはバトルゾーンを離れた時、([^\n]+)/g, "$1$2相手のクリーチャーがバトルゾーンに出た時、$3\n$2相手のクリーチャーがバトルゾーンを離れた時、$3"],
  // 「このクリーチャー、または自分の他の〜を出した時」（待ち伏せオニゾウ／エスケープ・フィアット／エビンビー）
  [/(^|\n)このクリーチャー、または(自分の他の[^、。\n]{1,20}?クリーチャーをバトルゾーンに出した時、)/g, "$1このクリーチャーまたは$2"],
  // 《紅蓮の流派 テスタ・ロッサ》アッパー・ゴー
  [/(^|\n)アッパー・ゴー[:：]クリーチャーが破壊された時、このクリーチャーの下に裏向きのカードがなければ、自分の山札の上から1枚目を裏向きのまま、このクリーチャーの下に置く。/g, "$1クリーチャーが破壊された時、このクリーチャーの下に裏向きのカードがなければ、【FC裏向きで下に置く】。"],
  // 《灼熱連鎖 テスタ・ロッサ》灼熱ドロン・ゴー（手札で働く）
  [/(^|\n)灼熱ドロン・ゴー[:：](名前に《テスタ・ロッサ》とある自分のクリーチャーが破壊された時、このクリーチャーを自分の手札から出してもよい。そうしたら、自分の山札の上から5枚を墓地に置)き、その後、(その中から名前に《テスタ・ロッサ》とあるエグザイルではないクリーチャーをすべて出す。)それらに「スピードアタッカー」を与える。自分のターンの終わりにそれらを好きな順序で山札の下に置く。/g, "$1手札で名前に《テスタ・ロッサ》とある自分のクリーチャーが破壊された時、【FC灼熱ドロン・ゴー】。"],
  // 《不敬合成王 ロマティックダム・アルキング》
  [/(^|\n)(「EXライフ」シールドが自分のシールドゾーンを離れた時、)/g, "$1このクリーチャーの$2"],
  // 《爆勇王剣 ラッシュ・ギガハート》合体龍解（攻撃する時）
  [/(^|\n)合体龍解[:：](これを装備したクリーチャーが攻撃する時、それがドラグナー)で自分の《爆勇将龍剣\s*ガイア・オウバーン》があれば、[^\n]*?裏返しリンクさせる。裏返してリンクしたクリーチャーは、これを装備していたクリーチャーから進化する。/g, "$1$2なら、【FC合体龍解】。"],
  // 両方の面がクリーチャーのカードの進化（永久龍程式 Q.E.D.=X・双炎祭壇 アポロヌス・パトス）・WDフィールドの裏返し（欲望の邪道・自由の王道）
  [/自分がカードを引いた時、それがそのターン引く4枚目以降のカードであれば、このクリーチャーを《([^》]+)》に進化させる。(?:\(この進化は召喚として扱う\)|（この進化は召喚として扱う）)?/g, "自分がそのターン4枚目以降のカードを引いた時、【FC面を変える:$1】。"],
  [/自分のドラゴンを好きな数、このカードの下に置く。その後、このカードの下にドラゴンが3枚以上あるなら、《([^》]+)》に進化させてもよい。(?:\(この進化は召喚として扱う\)|（この進化は召喚として扱う）)?/g, "【FCドラゴンを下に:$1】。"],
  [/こうしてドラゴンを9枚以上墓地に置いた場合、相手のシールドをすべて墓地に置き、6枚以上置いた場合、相手の「ブロッカー」を持つクリーチャーをすべて破壊し、3枚以上置いた場合、相手のシールドをすべてブレイクする。/g, "【FCメテオバーン】。"],
  // このターンの間だけ種族を足す（ディーラー・ニトロエアー／リンクウッドの龍変化！／レジェンド・アタッカー／暴龍警報／ビックリ・イリュージョン）→ raceadd の手順に分ける
  [/(そのターン、このクリーチャーのパワーを\+\d+)し、種族に([^、。\n]+)を追加する。/g, "$1する。【FC種族追加:self:$2】。"],
  [/(このターン、バトルゾーンにある自分のクリーチャーすべてのパワーは\+\d+され)、種族に([^、。\n]+)を追加する。/g, "$1る。【FC種族追加:all:$2】。"],
  [/このターンが終わるまで、バトルゾーンにある自分のドラゴノイドはすべて、種族にアーマード・ドラゴンを追加し、パワーが\+4000され、「W・ブレイカー」を得る。/g, "このターン、自分のドラゴノイドすべてのパワーを+4000し、「W・ブレイカー」を与える。【FC種族追加:ドラゴノイド:アーマード・ドラゴン】。"],
  [/(このターン、そのクリーチャーは「スピードアタッカー」を得)、種族に([^、。\n]+)を追加する。/g, "$1る。【FC種族追加:last:$2】。"],
  [/このターンの終わりまで、バトルゾーンにある自分のクリーチャーはすべて、その種族を追加する。/g, "【FC種族追加:all:その種族】。"],
  // 《獣軍隊 シュパック》：1つの文にまとまっている2つの能力
  [/相手のシールドが2つ以下なら、クリーチャーを自分のマナゾーンから召喚したり、自分のターンの終わりに、進化クリーチャーを好きな数、自分のマナゾーンから手札に戻してもよい。/g, "相手のシールドが2つ以下なら、自分のクリーチャーを自分のマナゾーンから召喚してもよい。\n自分のターンの終わりに、相手のシールドが2つ以下なら、進化クリーチャーを好きな数、自分のマナゾーンから手札に戻してもよい。"],
  // アガサ・エルキュール
  [/自分のシールドをすべて見て、その中から進化ではないデーモン・コマンド・クリーチャーを1体出してもよい/g, "進化ではないデーモン・コマンド・クリーチャーを1体、自分のシールドゾーンから出してもよい"],
];
const FC_HIT = /に進化させ|こうしてドラゴンを9枚|アッパー・ゴー|灼熱ドロン・ゴー|「EXライフ」シールドが自分の|合体龍解|種族(?:に[^、。\n]+)?を追加|から召喚したり|サイキック・チャンス|自分の手札にあるこのクリーチャーを表向きに|ターンの終わりにアンタップ|サイクロン|その下にあるカード1枚につき|ブロック中のこの|自身のターン中にコスト|エレメントを出した時|最初のクリーチャーを召喚|全てアンタップ|攻撃を受けたとき|光と闇のクリーチャー|タップされている相手の|自分の他の《|「スピードアタッカー」を持つ自分の|リンクしていない時、|これを装備したクリーチャーが|支払うかわりに魔導具|マナゾーンから召喚してもよい。そうしたら|自身の手札を[12]枚|シールドを1つブレイクし、|をマナゾーンに置き、|墓地に置き、その後|それぞれ1体|自分自身の、|1体と、?進化|を持つ、コストを|最大1つ|を合計2|、このターン、クリーチャー|最もパワー|かわりにコスト8|または、コスト5|破壊するか、|それが進化クリーチャーであれば|自分のシールドゾーンから手札に加えてもよい|下にあった残り|自身のカードを1枚選び|と名前にある|またはゴッドを|「サイバー」と|「コマンド」と|すべての召喚コスト|タマシードを使うコスト|オーラを使うコスト|1度|シールドをもう1枚|マジボンバー|・ヨビニオン|ラビリンス|アンタップする|種族に|シノビ|攻撃した時または|シールドゾーンにあれば|はじめて|時または|、または自分の他の|自分のシールドをすべて見て/;
// 常在の「〜し、種族にXを追加する」「種族にXを追加し、〜」を、種族の行とほかの行に分ける（分けないと後ろや種族が読めない。アサル・ドラッチ／カッ飛びタケゾー／ムシャ・レジェンドなど）
const FIN = [[/され$/, "される"], [/を得て?$/, "を得る"], [/し$/, "する"], [/を与え$/, "を与える"]];
export function raceSplitFC(l) {
  if (!/種族に/.test(l) || /時、|(?:この|その)ターン|終わ|ゾーン、/.test(l)) return l;
  const m = l.match(/^(\s*(?:[A-Z]{2}\s*[−\-―]\s*)?(?:.+?(?:あれば|なら)、)?)(このクリーチャー|これを(?:クロス|装備)したクリーチャー|バトルゾーンにある自分の、?(?:他の)?[^、。]*?クリーチャーすべて)([^。]*)。(\([^()]*\))?\s*$/);
  if (!m) return l;
  const sub = m[2].replace(/^バトルゾーンにある自分の、?(.*)すべて$/, "バトルゾーンにある自分の$1");
  const race = (r) => `${m[1]}${sub}は${/すべて$/.test(m[2]) ? "すべて" : ""}、種族に${r}を追加する。`;
  let q;
  if ((q = m[3].match(/^(.*?(?:は、?|を\+\d+し、|、))種族に([^、。]+?)を追加し、(.+)$/))) return `${m[1]}${m[2]}${q[1]}${q[3].replace(/^バトル中破壊されない$/, "バトル中、破壊されない")}。\n${race(q[2])}`;
  if ((q = m[3].match(/^(.+)、種族に([^、。]+?)を追加する$/))) {
    const f = FIN.find(([re]) => re.test(q[1]));
    if (f) return `${m[1]}${m[2]}${q[1].replace(f[0], f[1])}。\n${race(q[2])}`;
  }
  return l;
}
export function fcText(t) {
  let x = String(t || "");
  if (!FC_HIT.test(x)) return x;
  if (/種族に/.test(x)) x = x.split("\n").map(raceSplitFC).join("\n");
  for (const [re, to] of FC_RULES) x = x.replace(re, to);
  return x;
}
const PK = (o) => ({ k: "pick", n: 1, upTo: false, may: false, bottom: false, tap: false, f: {}, cond: "カード", ...o });
const BODY_FC = {
  "【PANDORA】": () => [{ k: "if", c: { anyDestN: 3 }, text: "このターン、クリーチャーが3体以上破壊されていたら", g: 98702 }, PK({ from: "grave", n: 2, upTo: true, may: true, to: "hand", f: { any: [{ type: "クリーチャー" }, { word: "タマシード" }] }, cond: "クリーチャーまたはタマシード", og: 98702 })],
  "【FC裏向き4】": () => { const c = { zone: "mana", down: true, n: 4, op: "以上" }; const p = (max, og) => PK({ from: "grave", to: "battle", f: { max, type: "クリーチャー" }, cond: `コスト${max}以下のクリーチャー`, og }); return [{ k: "if", c, text: "自分のマナゾーンに裏向きのカードが4枚以上あれば", g: 98703 }, p(8, 98703), { k: "if", c: { ...c, neg: true }, text: "自分のマナゾーンの裏向きのカードが3枚以下なら", g: 98704 }, p(3, 98704)]; },
  "【FCドラグハート選択】": (b, F) => [{ k: "modes", ifPrev: false, n: 1, rep: false, text: "次のうちいずれか1つを選ぶ", options: [{ text: "コスト3以下のドラグハート・フォートレスを2枚まで出す", steps: [PK({ from: "hyper", n: 2, upTo: true, may: true, to: "battle", f: F("コスト3以下のドラグハート・フォートレス"), cond: "コスト3以下のドラグハート・フォートレス" })] }, { text: "コスト5以下の火のドラグハートを1枚出す", steps: [PK({ from: "hyper", to: "battle", f: F("コスト5以下の火のドラグハート"), cond: "コスト5以下の火のドラグハート" })] }] }],
  "【FC破壊かブレイク】": (b) => [{ k: "modes", ifPrev: false, n: 1, rep: false, text: "次のうちいずれか1つを選ぶ", options: ["相手のタップしているクリーチャーを1体破壊する。", "相手のシールドを1つブレイクする。"].map((w) => ({ text: w, steps: b(w) })) }],
  "【FC終わりにアンタップ】": () => [{ k: "fxa", op: "later", text: "ターンの終わりに：自分のクリーチャーを1体アンタップする。進化クリーチャーならカードを1枚引いてもよい", steps: [PK({ from: "battle", to: "untap", f: { type: "クリーチャー" }, cond: "クリーチャー" }), { k: "if", c: { ref: "it", w: "進化クリーチャー", neg: false }, text: "それが進化クリーチャーであれば", g: 98705 }, { k: "draw", n: 1, may: true, upTo: false, og: 98705 }] }],
  "【RIRIN】": () => [PK({ from: "grave", n: 99, upTo: true, may: true, to: "battle", sumMax: 5, wasU: true, f: { type: "クリーチャー" }, cond: "下にあったクリーチャー（コストの合計5以下）" }), PK({ from: "grave", n: 99, upTo: true, may: true, to: "hand", wasU: true, cond: "下にあった残りのカード" })],
  "【ZENTO:opp】": () => [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [PK({ from: "hand", from2: "battle", to: "grave", cond: "手札またはバトルゾーンの自分のカード" })], f: {}, tapf: null, cond: "", text: "相手は自身の手札またはバトルゾーンにあるカードを1枚選び、墓地に置く" }],
  "【FCマナから召喚】": () => [{ k: "fxa", op: "zsT", n: 1, mf: true, text: "このターン、クリーチャーを1体、自分のマナゾーンから召喚してもよい（そのターン「マッハファイター」）" }],
  "【FCアンヤク】": (b) => [{ k: "self", to: "deck", bottom: true, may: true, text: "手札のこのクリーチャーを表向きにし、山札の下に置く（相手のパワー3000以下のクリーチャーを1体破壊）" }, ...b("相手のパワー3000以下のクリーチャーを1体選び、破壊する。").map((x) => ({ ...x, ifPrev: true }))],
  "【FCヤッタレ】": () => [{ k: "self", to: "hyper", may: true, text: "手札のこのカードを超次元ゾーンに置く（攻撃しているクリーチャーのパワー+4000）" }, { k: "grant", target: "self", f: null, until: "turn", power: 4000, kws: [], bplus: 0, text: "このターン、そのクリーチャーのパワーを+4000する", onThat: true, ifPrev: true }],
  "【FC脈動】": () => [{ k: "if", c: { fc: { k: "atkF", w: "水または闇のクリーチャー" } }, text: "攻撃先が水または闇のクリーチャーなら", g: 98707 }, { k: "grant", target: "self", f: null, until: "turn", power: 3000, kws: [], bplus: 0, text: "このターン、このクリーチャーのパワーを+3000する", og: 98707 }, { k: "fxa", op: "later", text: "ターンの終わりに：このクリーチャーをアンタップする", steps: [{ k: "tapself", tap: false, may: false }], og: 98707 }],
  "【ZENTO:me】": () => [PK({ from: "hand", from2: "battle", to: "grave", cond: "手札またはバトルゾーンの自分のカード" })],
};
// 本文の先頭の印を手順にする（parseBodyRaw の先頭で呼ぶ。body：残りの文を読む関数）
export function bodyFC(t, body, parseFilter) {
  let m;
  if ((m = t.match(/^【ヨビニオン:(W|ドラゴン)】/))) {
    const f = { type: "クリーチャー", ltSrc: true, ...(m[1] === "W" ? {} : { word: "ドラゴン" }) };
    const w = m[1] === "W" ? "クリーチャー" : "ドラゴン・クリーチャー";
    const u = { k: "until", may: true, f, to: "battle", cond: `このクリーチャーよりコストが小さい${w}（${m[1]}・ヨビニオン）` };
    return [u, ...(m[1] === "W" ? [{ ...u, may: false, ifPrev: true }] : []), { k: "rest", to: "deck", bottom: true, shuffle: true, ifPrev: true }];
  }
  if ((m = t.match(/^【WMJB:(\d+)】/))) {
    const w = `コスト${m[1]}以下のクリーチャー`;
    return [{ k: "look", n: 2 }, { k: "pick", from: "look", from2: "hand", n: 2, upTo: true, may: true, to: "battle", mjb: true, f: parseFilter(w), cond: w }, { k: "rest", to: "deck", bottom: false, shuffle: false, ordered: true }];
  }
  const K8 = BODY_FC[t.replace(/。$/, "")];
  if (K8) return K8(body, parseFilter);
  if ((m = t.match(/^【ONCE:([a-z]+)】([\s\S]*)$/))) {
    const st = body(m[2]);
    return st.length ? [{ k: "if", c: { cx: { once: m[1] } }, text: "このターンはじめて", g: 98701 }, ...st.map((x) => (x.og ? x : { ...x, og: 98701 }))] : st;
  }
  return null;
}
// 1文の読み取り（parseSentence の先頭で呼ぶ）
const SENT_FC = {
  "【FC合体龍解】": () => [{ k: "awlink", names: ["爆勇将龍剣 ガイア・オウバーン"], evo: true, text: "合体龍解：《爆勇将龍剣 ガイア・オウバーン》とそろっていれば、裏返してリンク（装備していたクリーチャーから進化する）" }],
  "【FCメテオバーン】": () => [9, 6, 3].flatMap((n, i) => [{ k: "if", c: { movedMin: n, movedW: "ドラゴン", neg: false }, text: `こうしてドラゴンを${n}枚以上墓地に置いた場合`, g: 98721 + i },
    [{ k: "oact", who: "all", zone: "shield", n: 99, upTo: false, may: false, to: "grave", f: {}, tapf: null, cond: "相手のシールドすべて", text: "相手のシールドをすべて墓地に置く" },
      { k: "oact", who: "all", zone: "battle", n: 99, upTo: false, may: false, to: "grave", f: { kw: "ブロッカー", type: "クリーチャー" }, tapf: null, cond: "「ブロッカー」を持つクリーチャー", text: "相手の「ブロッカー」を持つクリーチャーをすべて破壊する" },
      { k: "oact", who: "all", zone: "shield", n: 99, may: false, to: "hand", brk: true, f: {}, tapf: null, cond: "", text: "相手のシールドをすべてブレイクする" }].map((y) => ({ ...y, og: 98721 + i }))[i]]),
  "【FC裏向きで下に置く】": () => [{ k: "topunder", n: 1, dn: true, text: "自分の山札の上から1枚目を裏向きのまま、このクリーチャーの下に置く" }],
  "【FC灼熱ドロン・ゴー】": () => [
    { k: "self", to: "battle", bottom: false, tap: false, may: true, text: "このクリーチャーを自分の手札から出してもよい" },
    { k: "top", n: 5, up: true, tap: false, to: "grave", may: false, ifPrev: true, text: "自分の山札の上から5枚を墓地に置く" },
    { k: "all", from: "grave", onlyMoved: true, to: "battle", bottom: false, tap: false, may: false, f: { name: "テスタ・ロッサ", notWord: "エグザイル", type: "クリーチャー" }, etb: true, cond: "名前に《テスタ・ロッサ》とあるエグザイルではないクリーチャー", text: "その中から名前に《テスタ・ロッサ》とあるエグザイルではないクリーチャーをすべて出す" },
    { k: "grant", target: "last", f: null, until: "myend", power: 0, kws: ["スピードアタッカー"], bplus: 0, text: "それらに「スピードアタッカー」を与える" }, { k: "dly", when: "myend", mvd: true, steps: [{ k: "pick", from: "battle", n: 99, upTo: false, may: false, to: "deck", bottom: true, tap: false, f: {}, cond: "こうして出したクリーチャー（好きな順序で山札の下へ）", text: "こうして出したクリーチャーを好きな順序で山札の下に置く" }], text: "自分のターンの終わりに、それらを好きな順序で山札の下に置く", body: "それらを好きな順序で山札の下に置く" }],
  "【BOLB】": () => [PK({ from: "mana", to: "battle", f: { name: "ボルベルグ", type: "クリーチャー" }, cond: "名前に《ボルベルグ》とあるクリーチャー" }), PK({ from: "mana", to: "battle", f: { noEvo: true, word: "クロスギア" }, cond: "進化ではないクロスギア" })], // 偉大なる大地
  // 《Dの終断 ドルマゲドン・エリア》《Dの機動 ヴァイス・ヴァーチュー》の Dスイッチ
  "闇または火の、コスト6以下のコマンド・クリーチャーを1体、自分の墓地または超次元ゾーンからコストを支払わずに召喚する": () => [{ k: "pick", from: "grave", from2: "hyper", n: 1, upTo: false, may: false, to: "battle", sum: true, bottom: false, tap: false, f: { type: "クリーチャー", word: "コマンド", max: 6, civ: ["闇", "火"] }, cond: "闇または火の、コスト6以下のコマンド・クリーチャー" }],
  // 《逆転兵ウインドアックス》
  "相手は自身のアンタップしているクリーチャーの中で、パワーが一番小さいクリーチャーを1体選び、破壊する": () => [{ k: "oact", who: "opp", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: { pext: "min", type: "クリーチャー" }, tapf: "untapped", cond: "アンタップしているクリーチャーの中でパワーが一番小さいクリーチャー", text: "相手は自身のアンタップしているクリーチャーの中で、パワーが一番小さいクリーチャーを1体選び、破壊する。" }],
  "コスト5以下でその文明がすべて自分のマナゾーンにある、クリーチャーではないカードを1枚、自分の手札からコストを支払わずに実行してもよい": () => [{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "cast", f: { notType: "クリーチャー", max: 5, civMana: true }, cond: "コスト5以下で文明がすべて自分のマナゾーンにある、クリーチャーではないカード" }],
};
export function sentFC(s0) {
  const s = String(s0 || "").trim().replace(/。$/, "");
  const rm = s.match(/^【FC種族追加:([^:】]+):([^】]+?)の?】$/);
  if (rm && !/^その種族/.test(rm[2])) return [{ k: "raceadd", race: rm[2], until: "turn", tg: rm[1], text: `このターン、${{ self: "このクリーチャー", last: "そのクリーチャー", all: "自分のクリーチャーすべて" }[rm[1]] || `自分の${rm[1]}すべて`}の種族に${rm[2]}を追加する` }];
  const wf = s.match(/^このフィールドを《([^》]+)》側に(する|してもよい)$/); // WDフィールド（自由の王道・欲望の邪道）
  if (wf) return [{ k: "flipself", may: wf[2] !== "する", untap: false, name: wf[1], text: s.replace(/側にする$/, "側に裏返す").replace(/側にしてもよい$/, "側に裏返してもよい") }];
  const fm = s.match(/^【FC(面を変える|面を変えてもよい|ドラゴンを下に):([^】]+)】$/);
  if (fm) {
    const flip = (g) => ({ k: "flipself", may: fm[1] !== "面を変える", untap: false, name: fm[2], etb: true, ...g, text: `このカードを《${fm[2]}》側に${fm[1] === "面を変える" ? "する" : "してもよい"}` });
    if (fm[1] !== "ドラゴンを下に") return [flip({})];
    return [PK({ from: "battle", to: "under", host: "self", n: 99, f: { word: "ドラゴン", other: true }, cond: "このカードの下に置く自分のドラゴン（好きな数）" }), { k: "if", c: { underN: 3, underF: "ドラゴン", underCnt: true }, text: "このカードの下にドラゴンが3枚以上あれば", g: 98720 }, flip({ og: 98720 })];
  }
  const y = Object.prototype.hasOwnProperty.call(SENT_FC, s) ? SENT_FC[s] : null;
  return y ? y() : null;
}
// 条件（parseIf の先頭で呼ぶ）
export function condFC(c, sub) {
  let m;
  if (/^こうして手札に加えたカードが火で、自分のマナゾーンに水文明があ?/.test(c)) return { am: { all: [{ ref: "it", w: "火" }, { zone: "mana", w: "水文明", n: 1, op: "以上", neg: false }] } }; // 爆勇王剣 ラッシュ・ギガハート
  if (/^このクリーチャーの下に裏向きのカードが(?:あ[るれ]|な[いけ])?/.test(c)) return { underDown: true, neg: /な[いけ]/.test(c) }; // 紅蓮の流派 テスタ・ロッサ
  if ((m = c.match(/^自分のシノビが2つ以上で自分の《([^》]+)》がない$/))) return { am: { all: [{ zone: "battle", w: "シノビ", n: 2, op: "以上", neg: false }, { zone: "battle", w: `《${m[1]}》`, n: 1, op: "以上", neg: true }] } };
  if ((m = c.match(/^(相手|自分)のターン中、(自分の(?:マナゾーン|シールド|墓地|手札)[^、]+)$/))) { const y = sub && sub(m[2]); return y ? { am: { all: [m[1] === "相手" ? { oppTurn: true, neg: false } : { myTurn: true, neg: false }, { ...y, neg: !!y.neg }] } } : null; } // ジャニット・腐毒の幻ハンゾウ
  if (/^相手のマナゾーンにあるカードの枚数よりコストが大きい相手のクリーチャーが/.test(c)) return { fc: { k: "oppBig" } }; // 百威と族絆の決断
  if (/^(?:この|その)ターン(?:中に|、)自分のクリーチャーが出てい?/.test(c)) return { entT: "クリーチャー" }; // 禁呪と聖句の決断
  if ((m = c.match(/^バトルゾーンとマナゾーンに、自分のクリーチャーが合計(\d+)体以上/))) return { zone: "bm", w: "クリーチャー", n: +m[1], op: "以上" }; // 皇天闘と炎天華の決断
  if ((m = c.match(/^これを装備したクリーチャーが(光|水|闇|火|自然)(?:の([^、。]+))?$/))) return { fc: { k: "equip", civ: m[1], w: m[2] || "" } }; // 熱血剣 レジェンドホーン・ガイサーガなど
  if (/^この呪文を唱える直前にクリーチャーを召喚してい/.test(c)) return { fc: { k: "prevCr" } }; // サイクロン
  if (/^ハイパーモード状態で(?:あ[るれ])?$/.test(c)) return { fc: { k: "hyper" } }; // 一神のI ガナストラ
  return null;
}
// 条件の判定（SoloPlay の ifOk から。env：civsOf・costOf・matchFilter・parseFilter・oppCard・os）
export function condFcOk(q, s0, src, env) {
  const me = src != null ? s0.cards[src] : null;
  if (q.k === "prevCr") return !!(s0.luFC && s0.luFC.k === env.turnKey && s0.luFC.prevCr);
  if (q.k === "atkF") { // 攻撃している相手のクリーチャー
    const a = s0.atk;
    const o = a && a.id === src && a.target !== "player" && env.os && (env.os.battle || [])[a.tidx];
    const c = o && o.n ? env.oppCard(o.n) : null;
    return !!c && env.matchFilter(env.parseFilter(q.w), c, "battle");
  }
  if (q.k === "hyper") return !!(me && me.hy);
  if (q.k === "equip") {
    const h = me && me.cross != null ? s0.cards[me.cross] : null;
    return !!(h && h.c) && env.civsOf(h.c).includes(q.civ) && (!q.w || env.matchFilter(env.parseFilter(q.w), h.c, "battle"));
  }
  if (q.k === "oppBig") {
    const os = env.os || {};
    const n = (os.mana || []).length;
    return (os.battle || []).some((o) => { const c = o && o.n && !o.nc ? env.oppCard(o.n) : null; return !!c && /クリーチャー/.test(c.t || "") && (env.costOf(c) || 0) > n; });
  }
  return false;
}
// 場の常在（boardStats の fx）が足す種族のうち、まだ持っていないもの
export function raceGiveFC(fx, have) {
  const add = [...new Set((fx || []).filter((e) => e && e.on === true && e.b && e.b.race).flatMap((e) => e.b.race))];
  return add.filter((r) => !(have || []).includes(r));
}
// ---------- 盤面やほかのカードと比べる条件（読めずに「何でも選べる」になっていたもの） ----------
// looseFC(x, env)：手順 x（x.f.loose）の条件の文を読み、その時の盤面で決まる条件に直す。読めない文は undefined、比べるカードがなければ null（飛ばす）
// env：that・moved・oppSel・src・atk・used（カード c）、srcPow・battle（両方の場のカード c）・link(id)（リンクできるか）・pool(x)（選ぶゾーンの [id, c]）・parseFilter・costOf・powOf
const DIR_FC = "その([^、。]{0,14}?)|(それ|これ|この(?:クリーチャー|攻撃クリーチャー))";
const REL_FC = [
  [/^よりコストが(\d+)(?:だけ)?大きいかそれ以下の/, (k, p, m) => ({ max: k + +m[1] })],
  [/^よりコストが最大(\d+)大きい/, (k, p, m) => ({ max: k + +m[1] })],
  [/^よりコストが(\d+)(?:だけ)?大きい/, (k, p, m) => ({ costAny: [k + +m[1]] })],
  [/^よりコストが(\d+)(?:だけ)?小さい/, (k, p, m) => ({ costAny: [k - +m[1]] })],
  [/^よりコストが小さい/, (k) => ({ max: k - 1 })],
  [/^と(?:同じコスト(?:を持つ|の)|コストが同じ)/, (k) => ({ costAny: [k] })],
  [/^よりパワーが小さい/, (k, p) => ({ pmax: p - 1 })],
  [/^以下のパワーを持つ/, (k, p) => ({ pmax: p })],
  [/^と同じ名前(?:を持つ|の)/, (k, p, m, c) => ({ nameEq: c.n })],
  [/^と同じ種族(?:を持つ|の)/, (k, p, m, c) => ({ anyF: (c.r && c.r.length ? c.r : ["（種族なし）"]).map((r) => ({ wordsAll: [r] })) })],
];
const typesOf = (c) => [c, ...((c && c.b) || [])].flatMap((f) => String((f && f.t) || "").match(/クリーチャー|呪文|タマシード|フィールド|クロスギア|城|オーラ|ウエポン|フォートレス/g) || []);
export function looseFC(x, env) {
  if (!x || !x.f || !x.f.loose || !x.cond) return undefined;
  const c0 = String(x.cond).normalize("NFKC").replace(/\s+/g, "");
  const { loose, ...keep } = x.f; // eslint-disable-line no-unused-vars
  const pf = (w0) => {
    const w = String(w0 || "").replace(/^[、の]+/, "").replace(/パワーが(\d+)以上で、?/, "パワー$1以上の").replace(/の、/g, "の").replace(/(クリーチャー)1体(または)/, "$1$2");
    if (!w || /^カード$/.test(w)) return {};
    const f = env.parseFilter(w);
    return f && !f.loose ? f : null;
  };
  // anyF は matchFilter でほかの条件より先に決まるので、ほかの条件を中に入れる
  const inn = (f) => { if (!f.anyF || Object.keys(f).length < 2) return f; const { anyF, ...o } = f; return { anyF: anyF.map((g) => ({ ...o, ...g })) }; };
  const done = (f, note, more) => ({ ...x, ...(more || {}), f: inn({ ...keep, ...f }), cond: note ? `${x.cond}（${note}）` : x.cond });
  let m;
  // 「ゴッドか無色クリーチャー」「Aまたは、B」
  if ((m = c0.match(/^([^、。か]{2,12})か([^、。か]{2,16})$/)) || (m = c0.match(/^(.+?)または、(.+)$/))) {
    const a = pf(m[1]), b = pf(m[2]);
    return a && b ? done({ anyF: [a, b] }) : undefined;
  }
  if ((m = c0.match(/^VIC(?:\(ビクトリー\))?を持つクリーチャー(?:を?1体)?、またはコスト(\d+)以上のクリーチャー$/))) return done({ type: "クリーチャー", vicOr: +m[1] }); // 鬼修羅
  if (/^種族にドラゴンとあるクリーチャーから進化するクリーチャー$/.test(c0)) return done({ evo: true, type: "進化" }, "", { only: env.pool(x).filter(([, c]) => /(?:^|\n)[^\n]{0,10}進化[^\n]{0,6}[-:：−―ー][^\n(（]*ドラゴン/.test(String(c.e || ""))).map(([id]) => id) }); // スピリチュアルスター・ドラゴン
  if (/^究極進化クリーチャーまたは究極進化MAXクリーチャーを好きな組み合わせで$/.test(c0)) return done({ type: "進化" }, "", { only: env.pool(x).filter(([, c]) => /(?:^|\n)\s*究極進化/.test(String(c.e || ""))).map(([id]) => id) }); // 大勇者「銀河の誘発」
  // リンクできるゴッド
  if (/^(?:バトルゾーンに出ているゴッドとリンクできるゴッド|そのゴッドにリンクできるゴッド・クリーチャー)$/.test(c0)) return done({ word: "ゴッド", type: "クリーチャー" }, "", { only: env.pool(x).filter(([id]) => env.link(id)).map(([id]) => id) });
  // 場のカードと同じ名前
  if ((m = c0.match(/^バトルゾーンにあるタマシードまたはクリーチャーと同じ名前を持つ(.+)$/))) {
    const f = pf(m[1]);
    const ns = new Set((env.battle || []).filter((c) => /クリーチャー|タマシード/.test(c.t || "")).map((c) => c.n));
    return f ? done(f, "", { only: env.pool(x).filter(([, c]) => ns.has(c.n)).map(([id]) => id) }) : undefined;
  }
  // 同じカードタイプ（相手が実行したカードと）
  if (/^同じカードタイプのカード$/.test(c0)) {
    if (!env.used) return null;
    const ts = env.usedSpell ? ["呪文"] : typesOf(env.used).filter((t, i, a) => t !== "呪文" || a.every((y) => y === "呪文"));
    return done({}, ts.join("・"), { only: env.pool(x).filter(([, c]) => typesOf(c).some((t) => ts.includes(t))).map(([id]) => id) });
  }
  if ((m = c0.match(/^こうしてマナゾーンに置いたカードのいずれかよりコストが小さい(.+)$/))) {
    const f = pf(m[1]);
    const ks = (env.moved || []).map((c) => env.costOf(c) || 0);
    if (!f) return undefined;
    return ks.length ? done({ ...f, max: Math.max(...ks) - 1 }, `コスト${Math.max(...ks) - 1}以下`) : null;
  }
  if ((m = c0.match(/^墓地に置いた(?:クリーチャー|カード)と同じ名前の(.+)$/))) {
    const f = pf(m[1]);
    if (!f) return undefined;
    return env.moved && env.moved.length ? done({ ...f, nameEq: env.moved[0].n }, `《${env.moved[0].n}》`) : null;
  }
  const refOf = (w, self) => {
    if (self && /^この/.test(self)) return env.atk && x.atk ? env.atk : env.src;
    if (/選んだ/.test(w)) return (env.oppSel && env.oppSel[0]) || (env.moved && env.moved[0]) || env.that;
    if (/破壊した|捨てた|置いた/.test(w)) return (env.moved && env.moved[0]) || env.that;
    return env.that || env.used || (env.moved && env.moved[0]) || (env.oppSel && env.oppSel[0]) || env.atk;
  };
  // コストの合計が〜のコスト以下（より少なく）なるよう
  if ((m = c0.match(new RegExp(`^コストの合計が(?:${DIR_FC})のコスト(以下に|より少なく)なるよう(?:に)?、?(.+)$`)))) {
    const f = pf(m[4]);
    if (!f) return undefined;
    const r = refOf(m[1] || "", m[2]);
    if (!r) return null;
    const k = (env.costOf(r) || 0) - (m[3] === "以下に" ? 0 : 1);
    return done(f, `コストの合計${k}以下`, { sumMax: k });
  }
  // 「そのクリーチャーよりコストが1小さい〜」「それよりパワーが小さい〜」など
  if ((m = c0.match(new RegExp(`^(.*?(?:、|の))?(?:${DIR_FC})(?=より|と同じ|とコスト|以下のパワー)(.+)$`)))) {
    const rel = REL_FC.map(([re, mk]) => [m[4].match(re), mk]).find(([q]) => q);
    if (!rel) return undefined;
    const f = pf(`${m[1] || ""}${m[4].slice(rel[0][0].length).replace(/^、/, "")}`);
    if (!f) return undefined;
    const r = refOf(m[2] || "", m[3]);
    if (!r) return null;
    const self = m[3] && /^この/.test(m[3]) && r === env.src;
    const add = rel[1](env.usedSpell && r === env.used ? env.usedCost : env.costOf(r) || 0, self && env.srcPow != null ? env.srcPow : env.powOf(r), rel[0], r);
    const note = add.costAny ? `コスト${add.costAny[0]}` : add.max != null ? `コスト${add.max}以下` : add.pmax != null ? `パワー${add.pmax}以下` : add.nameEq ? `《${add.nameEq}》` : `《${r.n}》と同じ種族`;
    return done({ ...f, ...add }, note);
  }
  return undefined;
}
// parseFilter の先頭で呼ぶ：ファイナル・ドッペル（6つのソウルをすべて持つ）の「このクリーチャーと同じソウルをひとつでも持つクリーチャー」
export function filterFC(p) {
  return /^このクリーチャーと同じソウルを(?:ひと|1)つでも持つ(?:自分の)?クリーチャー$/.test(String(p || "").normalize("NFKC")) ? { type: "クリーチャー", soul: ["H", "M", "E", "K", "W", "B"] } : null;
}
// 「革命0：このクリーチャーを自分のシールドゾーンから手札に加えた時、自分のシールドが1つもなければ、〜コストを支払わずに召喚してもよい」（俺丸「ライバック」・カンビアーレ）
export const rev0HandFC = (c) => /(?:^|\n)\s*革命0[:：]このクリーチャーを自分のシールドゾーンから手札に加えた時、自分のシールドが1つもなければ、このクリーチャーを(?:自分の)?手札からコストを支払わずに召喚してもよい/.test(String((c && c.e) || "").normalize("NFKC"));
// staticBuffs（effects.js）の読み取り out で落ちたブレイク数・能力・条件を、同じ文を s3 で読んだ結果 full で補う（合体の化身・三つ目の超人・ヘブンイレブン8210式・ペリルドッターなど）
export function mergeS3FC(out, full) {
  const tg = (b) => (b.target === "all" && b.f && b.f.other ? "others" : b.target);
  for (const s of full || []) {
    const o = out.find((b) => !b.s3 && b.text === s.text && tg(b) === tg(s) && b.power === s.power);
    if (!o) continue;
    if (s.bplus && !o.bplus) o.bplus = s.bplus;
    const add = (s.kws || []).filter((k) => !(o.kws || []).includes(k));
    if (add.length) o.kws = [...(o.kws || []), ...add];
    if (o.unknown && !s.unknown && s.cond) Object.assign(o, { cond: s.cond, neg: !!s.neg, unknown: false });
  }
}
// 自分にだけ「S・トリガー」を与える条件（ほかの読み取りから外れていた書き方：王龍ショパン・龍素記号Sg スパゲリア・新星！ベルナーレ・雪精 エリカッチュ・ウィズローザ・オロチムなど）
// → [条件の文]（どれか1つを満たせばよい）か null。shield から手札に加える時に SoloPlay の strigGrant で確かめる
const SELF_ST = /「S・トリガー」(?:を得る|を与える)。?$/;
export function strigSelfFC(card) {
  const out = [];
  for (const f of [card, ...((card && card.b) || [])]) {
    for (const l0 of String((f && f.e) || "").normalize("NFKC").split("\n")) {
      const l = l0.replace(/^\s*[■●]\s*/, "").replace(/\([^()]*\)/g, "").trim();
      if (!SELF_ST.test(l) || /時、|次の|音楽/.test(l.replace(/(?:ある|いる)時、/, ""))) continue;
      const m = l.match(/^(?:[^:：―−\-、。]{1,12}\s*[:：―−\-]\s*)?((?:相手のターン中、)?.+?)(であれば|あれば|いれば|なら|(?:ある|いる)時)、(?:.*?(?:し|得)、)?(?:(?:自分の)?シールドゾーン(?:にある|から手札に加える))?この(?:クリーチャー|カード|呪文)(?:は|に)「S・トリガー」/);
      if (m) out.push(m[1]);
    }
  }
  return out.length ? out : null;
}
// strigSelfFC の条件を盤面で確かめる（ok(条件)：SoloPlay の ifOk）
export function strigSelfOkFC(card, parseIf, ifVariant, ok) {
  return (strigSelfFC(card) || []).some((w) => { const p = parseIf(w); if (p) return ok(p); const v = ifVariant(w); return !!v && !!v.cond && ok(v.flip ? { ...v.cond, neg: !v.cond.neg } : v.cond); });
}
// ---------- ジャンケンの出した手（「相手がジャンケンで「グー」を出した時」の JK 7枚・S・マネーキ、「自分がチョキで勝った時」のスカイピース） ----------
// wins：1回ずつの勝ち負け。相手の手はランダム（あいこのやり直しは数えない）→ [{ w, n, steps }]
const HANDS = ["グー", "チョキ", "パー"];
export function jankenFC(s0, wins, { parseBody, dead, rnd = Math.random }) {
  const out = [];
  for (const win of wins || []) {
    const oh = HANDS[Math.floor(rnd() * 3) % 3];
    for (const b of s0.z.battle || []) {
      const c = s0.cards[b];
      if (!c || c.up === false || !c.c || (dead && dead(c))) continue;
      for (const l of String(c.c.e || "").normalize("NFKC").split("\n")) {
        const m = l.trim().match(/^相手がジャンケンで「?(グー|チョキ|パー)」?を出した時、(.+)$/);
        if (!m || m[1] !== oh) continue;
        const st = parseBody(m[2]);
        if (st.length) out.push({ w: b, n: c.n, steps: st.map((y) => ({ ...y, src: b })) });
      }
    }
    if (win && oh === "パー")
      for (const h of s0.z.hand || []) {
        const c = s0.cards[h];
        if (c && c.c && /カードの効果によって相手とジャンケンし、自分がチョキで勝った時、このクリーチャーをコストを支払わずに召喚してもよい/.test(String(c.c.e || "").normalize("NFKC"))) out.push({ w: h, n: c.n, steps: [{ k: "self", to: "battle", may: true, etb: true, sum: true, src: h, text: `自分がチョキで勝ったので、《${c.n}》をコストを支払わずに召喚する` }] });
      }
  }
  return out;
}
// このターンに最後に使ったのがクリーチャーの召喚か（サイクロン）。cr：いま召喚した（true）・呪文を唱えた（false）
export function lastUseFC(s, key, cr) {
  const o = s.luFC && s.luFC.k === key ? s.luFC : null;
  s.luFC = cr ? { k: key, cr: true, prevCr: false } : { k: key, cr: false, prevCr: !!(o && o.cr) };
}
// 《封魔ラベリーズ》「自分が唱える呪文はすべて「サイクロン」を得る」：唱える呪文に足す手順
export function cycloneFC(s0, dead) {
  if (!(s0.z.battle || []).some((b) => { const c = s0.cards[b]; return c && c.up !== false && c.c && !(dead && dead(c)) && /(?:^|\n)自分が唱える呪文はすべて「サイクロン」を得る/.test(String(c.c.e || "").normalize("NFKC")); })) return [];
  return [{ k: "if", c: { fc: { k: "prevCr" } }, text: "サイクロン：この呪文を唱える直前にクリーチャーを召喚していれば", g: 98706 }, { k: "spellto", to: "hand", target: "self", may: false, text: "この呪文を唱えた後、墓地に置くかわりに自分の手札に戻す", og: 98706 }];
}
// 自分の超次元ゾーンに置かれた時の能力を持つカードのうち、いま置かれたもの（パンドラ・シフトなど）
export function hyperPutFC(prev, n) {
  return ((n.z && n.z.hyper) || []).filter((id) => !((prev.z && prev.z.hyper) || []).includes(id) && n.cards[id] && n.cards[id].c && /このカードが自分の超次元ゾーンに置かれた時/.test(String(n.cards[id].c.e || "").normalize("NFKC")));
}
// 《魅惑のロイヤル・エイリアン》「自分のエイリアンが出た時、このクリーチャーを超次元ゾーンから出してもよい」：いま出たエイリアンがいて、超次元ゾーンにある（同じ名前は1枚だけ）
export function hyperEnterFC(prev, n) {
  const ent = ((n.z && n.z.battle) || []).filter((id) => !prev.z.battle.includes(id) && n.cards[id] && n.cards[id].up !== false && n.cards[id].c && [n.cards[id].c, ...(n.cards[id].c.b || [])].some((f) => (f.r || []).some((r) => r.includes("エイリアン"))));
  if (!ent.length) return [];
  const seen = new Set();
  return ((n.z && n.z.hyper) || []).filter((id) => { const c = n.cards[id]; if (!c || !c.c || seen.has(c.n) || !/(?:^|\n)自分のエイリアンが出た時、このクリーチャーを超次元ゾーンから出してもよい/.test(String(c.c.e || "").normalize("NFKC"))) return false; seen.add(c.n); return true; });
}

// 《罰打の妖精》「相手の、このターン2体目以降のクリーチャーが出た時、このクリーチャーをマナゾーンに置いてもよい。そうしたら、相手のそのクリーチャーを持ち主のマナゾーンに置く」（fx/c4.js の oppEnterC4Run）
export const BATUDA_FC = /^相手の、このターン2体目以降のクリーチャーが出た時、このクリーチャーをマナゾーンに置いてもよい。そうしたら、相手のそのクリーチャーを持ち主のマナゾーンに置く。?$/;
export const batudaFC = (name) => [
  { k: "self", to: "mana", bottom: false, tap: false, may: true, text: "このクリーチャーをマナゾーンに置いてもよい" },
  { k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "mana", f: { name }, tapf: null, cond: `《${name}》`, ifPrev: true, text: `出た《${name}》を持ち主のマナゾーンに置く` },
];

// raceadd の対象（tg：self・last・all・種族の言葉。なければ全部）
export function raceTgFC(x, id, s0, moved, fit) {
  if (!x.tg || x.tg === "all") return true;
  if (x.tg === "self") return id === x.src;
  if (x.tg === "last") return (moved || []).includes(id);
  return fit(s0.cards[id].c, x.tg);
}

// 「このクリーチャーはパワー6000以上のアンタップしているクリーチャーを攻撃できる」（熱血武闘 カツキング）：null（その文がない）・true・false
export function untapLimFC(text, b, oc) {
  const m = String(text || "").match(/(?:^|\n)このクリーチャーは、?パワー(\d+)(以上|以下)のアンタップしているクリーチャーを攻撃できる/);
  if (!m) return null;
  const p = b && b.p != null ? b.p : parseInt(String((oc && oc.p) || "0"), 10) || 0;
  return m[2] === "以上" ? p >= +m[1] : p <= +m[1];
}

// バトルの前に使う能力（SoloPlay の preBattle）。負けそうな時だけ（引き分けも負けとして扱う）
// 《トッパ・ルピア》（名前に《NEX》とある自分のクリーチャーがバトルする時、このクリーチャーを破壊してもよい。そうした場合、アンタップし、バトルに勝たせる）→ { k:"nex", w }
// 《「拳」の頂 デシブコ・グーチーパ》（自分のクリーチャーがバトルに負ける時、相手とジャンケンしてもよい。自分が勝ったら、そのバトルに勝つ）→ { k:"jk", w }
export function preBattleFC(s0, id, lose, sIg) {
  const c = s0.cards[id];
  if (!c || !c.c || !s0.z.battle.includes(id)) return null;
  const has = (re, skip) => s0.z.battle.find((b) => b !== skip && s0.cards[b] && s0.cards[b].up !== false && s0.cards[b].c && !sIg(s0.cards[b]) && re.test(String(s0.cards[b].c.e || "").normalize("NFKC")));
  if (lose) {
    const jk = has(/自分のクリーチャーがバトルに負ける時、相手とジャンケンしてもよい。自分が勝ったら、そのクリーチャーはそのバトルに勝つ/, null);
    if (jk != null) return { k: "jk", w: jk };
  }
  if (lose && String(c.n || "").includes("NEX")) {
    const w = has(/名前に《NEX》とある自分のクリーチャーがバトルする時、このクリーチャーを破壊してもよい。そうした場合、そのクリーチャーをアンタップし、バトルに勝たせる/, id);
    if (w != null) return { k: "nex", w };
  }
  return null;
}

// ---------- 両方の面がクリーチャー（またはフィールド）のカード（永久龍程式 Q.E.D.=X・大獄の封殺ディアス Z・鍛剣勇邪 ハリケーン・静謐の啓き 真悠・羅月〜・アガペリオス） ----------
// もう1つの面（呪文ではなく、名前がちがう）
export const otherFaceFC = (c) => { const f = c && !c._sw && (!String(c.n || "").includes("／") || /WDフィールド/.test(c.t || "")) && (c.b || [])[0]; return f && f.n && f.n !== c.n && !/呪文/.test(f.t || "") && !/呪文/.test(c.t || "") ? f : null; };
// もう1つの面を表にしたカード（元のカードは _sw。バトルゾーン以外へ行ったら SoloPlay の place が戻す）
export function faceCardFC(c) {
  const f = otherFaceFC(c);
  if (!f) return c;
  if (c._faceFC && c._faceFC.e === f.e) return c._faceFC;
  const o = { ...c, n: f.n, c: f.c || c.c, k: f.k, t: f.t, r: f.r || [], p: f.p, e: f.e, a: f.a, b: undefined, _sw: c, _fc2: true };
  try { Object.defineProperty(c, "_faceFC", { value: o, configurable: true, writable: true, enumerable: false }); } catch { /* 凍ったカード */ }
  return o;
}
// バトルゾーンでは出した面だけを見る（もう1つの面の能力を読まない）
export const topFaceFC = (c) => (otherFaceFC(c) ? { ...c, n: c.n.split("／")[0], b: undefined, _sw: c, _fc2: true } : c);
// 「（このカードは、《X》として召喚してもよい）」「（自分の〜がなければ、このカードを《X》として展開してもよい）」→ { n, k, not（あると使えない種類） }
export function faceUseFC(c) {
  const f = otherFaceFC(c);
  if (!f) return null;
  if (/WDフィールド/.test(c.t || "")) return { n: f.n, k: parseInt(f.k, 10) || 0, not: "" }; // 欲望の邪道／支配の邪道・自由の王道／心の王道
  const m = String(c.e || "").normalize("NFKC").match(/\((?:自分の([^()。、]+?)がなければ、)?このカード(?:は|を)、?《[^》]+》として(?:召喚|展開)してもよい\)/);
  return m ? { n: f.n, k: parseInt(f.k, 10) || 0, not: m[1] || "" } : null;
}
// 名前 nm の面にしたカード（このカードの2つの面のどちらか。ちがう名前なら null）
const nkFC = (s) => String(s || "").normalize("NFKC").replace(/\s+/g, "");
export function faceByNameFC(c, nm) {
  const base = c && c._fc2 ? c._sw : c;
  const f = otherFaceFC(base);
  if (!f || !nm) return null;
  if (nkFC(f.n) === nkFC(nm)) return faceCardFC(base);
  return nkFC(topFaceFC(base).n) === nkFC(nm) ? topFaceFC(base) : null;
}
