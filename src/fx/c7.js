import { costNum } from "../numSet.js";
// 追加の文の読み取り（担当 c・6回目）
// normC7：cleanText の中（normC6 のはじめ）で、読める書き方に言いかえる（まとめて印にする）
// extra_c7：本体で「手で処理」になった文を手順にする（extra_c6 から呼ぶ）
// fxc7Run：{ k: "fxc7", op } の手順を一人回し・対戦で実行する（SoloPlay.jsx の runStep から呼ぶ）
// fxc7Recv：対戦で、相手のカードの効果を受ける側で動かす（SoloPlay.jsx の vsApply から呼ぶ。special: "c7"）
//   相手のカードを選ぶ効果のうち、「その持ち主が〜する」もの（山札をめくる・上か下かを選ぶなど）は、選ばれた側の画面で処理する
import { castAdd, useAdd } from "../turnCount.js"; // 12-25：唱えた数・使った記録
import { gaRun } from "./ga.js"; // 全カード点検（2回目）ga
import { ordRecvHD } from "./hd.js"; // 全カード点検 hd
import { faRun, faAnsRecv, deckAtRecv, faShowRecv, faDiscRecv } from "./fa.js"; // 全カード点検 fa
import { parseFace } from "../effects.js";
import { normC8, extra_c8 } from "./c8.js";
import { qa6UndIds } from "./qa6.js";

const body = (t) => parseFace(t.endsWith("。") ? t : t + "。", "spell").steps || [];
const nm = (s0, id) => `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`;
const nameOf = (o) => (o && typeof o === "object" ? o.n : o) || "";
const costN = (c) => parseInt(String((c && c.k) || "0").replace(/[^\d]/g, ""), 10) || 0;
const words = (c) => [c, ...((c && c.b) || [])].filter(Boolean).map((f) => `${(f.r || []).join(" ")} ${f.t || ""} ${f.n || ""}`).join(" ");
const isEvo = (c) => /進化/.test((c && c.t) || "") && !/進化ではない/.test((c && c.t) || "");

// ---------- 言いかえ ----------
export function normC7(t) {
  let s = normC8(String(t || "")); // 担当 c（7回目）の言いかえ
  //   「その後、自分のマナゾーンにあるスノーフェアリー4枚につき、ゲーム外から《X》1枚をバトルゾーンに出す」（超開拓妖精アジサイ！）
  s = s.replace(/(?:その後、)?自分のマナゾーンにある([^、。\n]{1,12}?)(\d+)枚につき、ゲーム外から《([^》]+)》1枚をバトルゾーンに出す。/g, "【C7:OUT:battle:$3:per:$1/$2】。");
  s = s.replace(/このようにして捨てた手札1枚につき、相手のクリーチャーを1体選び、相手はそれを自身の山札の上または下に置く。/g, "【C7:TOPBOTN】。"); // 315：頻波羅 ビリヤ棒ドッド
  s = s.replace(/その中から、コスト(\d+)以下で、自分のどのクリーチャーともコストが異なるクリーチャーを好きな数、出してもよい。/g, "【C7:DIFOWN:$1】。"); // 315：魔誕の邪将クエイクス
  // 333：相手の墓地にある呪文を唱える（その後、持ち主の山札の下へ）
  s = s.replace(/相手の墓地にある呪文を1枚、?(?:自分が)?コストを支払わずに唱えてもよい。(?:そうした場合、その後、相手はそのカードを自身の山札の一番下に置く|そうしたら、唱えた後、相手はそれを墓地のかわりに山札の下に置く|その後、そのカードを持ち主の山札の一番下に置く|そうしたら、その呪文を相手の山札の一番下に置く)。/g, "【C7:OCASTG:1:bot】。");
  s = s.replace(/相手の墓地にある呪文を(\d+)枚まで、自分がコストを支払わずに唱える。それらの呪文をすべて唱えた後、相手は好きな順序で山札の下に置く。/g, "【C7:OCASTG:$1:bot】。");
  // 318：「こうして見せた（墓地に置いた）カード1枚につき、そのカードのコスト以下の〜を1体」：1枚ずつ、そのコストを上限にして選ぶ
  s = s.replace(/こうして見せた手札1枚につき、その手札それぞれのコスト以下の相手のクリーチャーをバトルゾーンから1体選び、持ち主の手札に戻す。/g, "【C7:EACHCOST:jet】。");
  s = s.replace(/こうして墓地に置いたカード1枚につき、そのカードのコスト以下のサイキック・クリーチャーを1体、自分の超次元ゾーンから出してもよい。/g, "【C7:EACHCOST:psy】。");
  // 312：「自分のクリーチャー1体につき同じコストのクリーチャーを1体、自分の手札から出す」（Dの悪意 ワルスラー研究所・Dの実験 ぷにスラー研究所）・「それと同じ名前のクリーチャーを1体、山札から出してもよい」（JK大バクチ）
  s = s.replace(/(?:バトルゾーンにある)?自分のクリーチャー1体につき(?:、)?同じコストのクリーチャーを1(?:体|枚)、自分の手札からバトルゾーンに出(す|してもよい)。/g, (m0, v) => `【C7:SAMECOST:${v === "す" ? 0 : 1}】。`);
  s = s.replace(/自分の山札を見る。バトルゾーンにある自分のクリーチャー1体につき、それと同じ名前のクリーチャーを1体、山札からバトルゾーンに出してもよい。(?:その後、山札をシャッフルする。)?/g, "【C7:SAMENAME】。");
  // ゲーム外からカードを出す（アクア・クラウンルーペ・アクア・レガトゥス・νアダムスキー・超電星クリスタル・ドライランサー）
  s = s.replace(/ゲーム外から((?:《[^》]+》、?)+)(?:を)?(?:それぞれ)?1枚(?:ずつ)?を?バトルゾーンに出す。/g, (m0, ns) => `【C7:OUT:battle:${ns.match(/《[^》]+》/g).map((x) => x.slice(1, -1)).join("|")}::】。`);
  //   「自分の墓地に《X》がなければ、ゲーム外から《X》を1枚自分の墓地に置く」（魔光大帝ネロ・グリフィスIII世）
  s = s.replace(/自分の墓地に《([^》]+)》がなければ、ゲーム外から《\1》を1枚自分の墓地に置く。/g, "【C7:OUT:grave:$1:none:】。");
  // ゲキトツ汽車 アイアン：スマッシュ・バーストの説明の「こ」が抜けている
  s = s.replace(/、のカードの呪文側を、?バトルゾーンに置いたまま/g, "、このカードの呪文側を、バトルゾーンに置いたまま");
  // 「バトルゾーンにある自分のツインパクト・クリーチャー1体の呪文側を、バトルゾーンに置いたままコストを支払わずに唱えてもよい」（D-Jealousy-灰撫・大虹帝 ミノガミ）
  s = s.replace(/(?:バトルゾーンにある)?自分のツインパクト・クリーチャー1体の呪文側を、?バトルゾーンに置いたままコストを支払わずに唱えてもよい。/g, "【C7:TWINCAST】。");
  // グレート・リンク・テクノロジー
  s = s.replace(/(?:バトルゾーンにある)?クリーチャーを1体選ぶ。そのクリーチャーのコストと同じ枚数のカードを引く。/g, "【C7:COSTDRAW】。");
  // 急所狙いのドン・バット：「コスト3以下のA、B、C、Dの中から1体を破壊してもよい」
  s = s.replace(/コスト(\d+)以下の((?:[^、。\n]{1,12}?、)+[^、。\n]{1,12}?)の中から1体を破壊してもよい。/g, (m0, k, ws) => `【C7:KILLW:${k}:${ws.split("、").join("|")}】。`);
  // 白騎士の精霊HEAVEN・キッド：「バトルゾーンにある他の、コスト3以下のカードを1枚選び、シールド化してもよい」
  s = s.replace(/(?:バトルゾーンにある)?他の、?コスト(\d+)以下のカードを1枚選び、シールド化してもよい。/g, "【C7:SHOTHER:$1】。");
  // 新空のコスモ アンタッチャブル・パワード
  s = s.replace(/エレメントを1つまたは自分の手札を1枚選び、シールド化してもよい。/g, "【C7:ELHANDSH】。");
  // 捜索甲冑ゴロンガー・処罰の精霊ウラルス：シールドを表向きにする（どちらのプレイヤーのシールドでもよい）
  s = s.replace(/(?<!相手の)シールドを(\d+)(?:枚|つ)選び、表向きにする。/g, "【C7:FLIP:$1:0】。");
  s = s.replace(/(?:バトルゾーンにある)?自分のクリーチャー1体につき、?シールドを1つ選び、表向きにしてもよい。/g, "【C7:FLIP:per:1】。");
  // 漆黒の深淵 ジャシン帝：「自分の墓地にあるカードの枚数以下のコストの相手の、クリーチャー1体またはタマシードを1枚選び、破壊する」
  s = s.replace(/(?:その後、)?自分の墓地にあるカードの枚数以下のコストの相手の、クリーチャー1体またはタマシードを1枚選び、破壊する。/g, "【C7:GRKILL】。");
  // 双龍覇王 モルトVERSUS：「その後、自分のマナゾーンにあるドラゴン・カードの枚数以下のコストを持つエレメントを1つ、自分の超次元ゾーンから出してもよい。それがウエポンなら、このクリーチャーに装備する」
  s = s.replace(/(?:その後、)?自分のマナゾーンにある([^、。\n]{1,12}?)・?カードの枚数以下のコストを持つエレメントを1つ、自分の超次元ゾーンから出してもよい。(?:それがウエポンなら、このクリーチャーに装備する。)?/g, "【C7:HYPMAX:$1】。");
  // 爆流奥義 紅蓮NEXTREME・邪魂の王道 ジャシン帝：「コストの合計が〜以下になるよう、相手のクリーチャーを2体まで選び、破壊する」
  s = s.replace(/(?:その後、)?コストの合計が、?自分のマナゾーンにある([^、。\n]{1,12}?)の数以下になるよう、相手のクリーチャーを(\d+)体まで選び、破壊する。/g, "【C7:SUMKILL:mana:$1:$2】。");
  s = s.replace(/(?:その後、)?コストの合計が、?自分の墓地にあるカードの枚数以下になるよう、相手のクリーチャーを(\d+)体まで選び、破壊する。/g, "【C7:SUMKILL:grave::$1】。");
  // 零獄接続王 ロマノグリラ0世：「コストの合計が、自分のマナゾーンにあるカードの枚数以下になるよう、自分のマナゾーンと墓地からクリーチャーを最大1体ずつ選び、出す」
  s = s.replace(/コストの合計が、?自分のマナゾーンにあるカードの枚数以下になるよう、自分のマナゾーンと墓地からクリーチャーを最大1体ずつ選び、出す。/g, "【C7:ROMANO】。");
  // 殴神兵ブロンクス
  s = s.replace(/(?:バトルゾーンにある)?パワーの一番小さいクリーチャーを1体破壊する。/g, "【C7:MINKILL】。");
  // リバース・トーン
  s = s.replace(/(?:バトルゾーンにある)?進化クリーチャーを1体選ぶ。そのクリーチャーの下にあるカードをすべて、持ち主の手札に戻す。/g, "【C7:UNDERHAND】。");
  // パラダイム・パラダイスLab.
  s = s.replace(/クリーチャー1体またはオーラを1枚選び、持ち主の手札に戻す。/g, "【C7:CRAURA】。");
  // クローン・スパイラル
  s = s.replace(/(?:バトルゾーンにある)?クリーチャーを1体選ぶ。その後、すべての墓地にある《([^》]+)》1枚につき、(?:バトルゾーンにある)?他のクリーチャーを1体選んでもよい。選んだクリーチャーをすべて、持ち主の手札に戻す。/g, "【C7:CLONE:$1】。");
  // 溶岩流の手
  s = s.replace(/(?:バトルゾーンにある)?相手のクリーチャーを1体選ぶ。バトルゾーンに自分の((?:光|水|闇|火|自然)(?:または(?:光|水|闇|火|自然))*)のクリーチャーがあれば、このターン、選んだクリーチャーのパワーは-(\d+)される。なければ、そのパワーは-(\d+)される。/g, "【C7:LAVA:$1:$2:$3】。");
  // 電磁王機ウェービィ
  s = s.replace(/相手のクリーチャー1体を選んでもよい。マナゾーンに([^、。\n]{1,30}?)が(\d+)枚以上あるなら、それを山札に加えてシャッフルさせる。ないなら、手札に戻す。/g, "【C7:WAVY:$1:$2】。");
  // トゥルー・ヘブンズ
  s = s.replace(/(?:バトルゾーンにある)?相手の進化ではないクリーチャーを1体選ぶ。バトルゾーンに自分の([^、。\n]{1,20}?)が(\d+)体以上あれば、(?:バトルゾーンにある)?進化ではないクリーチャーをかわりに(\d+)体まで選ぶ。相手はその選ばれたクリーチャーを新しいシールドとして持ち主のシールドゾーンに裏向きにして加える。/g, "【C7:THEAVEN:$1:$2:$3】。");
  // ホワイトアウト
  s = s.replace(/(?:バトルゾーンにある)?進化でも(光|水|闇|火|自然)でもないクリーチャーをすべて、新しいシールドとして持ち主のシールドゾーンに裏向きにして置く。その後、このようにしてシールドゾーンに置いたクリーチャー1体につき、自分の山札の上から1枚目を裏向きのまま、新しいシールドとして自分のシールドゾーンに置く。/g, "【C7:WHITEOUT:$1】。");
  // 悪魔神バロム・ロッソ：「その後、各プレイヤーは自身の手札を表向きにし、その中から闇ではないカードをすべて捨てる」
  s = s.replace(/(?:その後、)?各プレイヤーは自身の手札を表向きにし、その中から(光|水|闇|火|自然)ではないカードをすべて捨てる。/g, "【C7:EACHDISC:$1】。");
  // 自分の手札を、相手に見ないで選ばせる（黒ひげ危機一発・邪偽縫合 デスネークニア・運 命）
  s = s.replace(/(?:その後、)?自分の手札を1枚、相手に見ないで選ばせ、それを見せる。相手がこのカードを選んだ場合、バトルゾーンに出す。/g, "【C7:RHAND:self】。");
  s = s.replace(/(?:その後、)?自分の手札を1枚、相手に見ないで選ばせる。自分はそれをコストを支払わずに使ってもよい。/g, "【C7:RHAND:use】。");
  s = s.replace(/(?:その後、)?自分の手札を(\d+)枚、相手に見ないで選ばせ、それを表向きにする。その中から好きな枚数の([^、。\n]{1,12}?)を出してもよい。/g, "【C7:RHAND:put:$1:$2】。");
  // 創世と終焉のゼニスパーク
  s = s.replace(/(?:その後、)?自分の手札を1枚表向きにする。そのカードのコスト以下の相手のクリーチャーをすべてタップする。見せたカードが([^、。\n]{1,20}?)なら、タップしたクリーチャーは次の相手のターンのはじめにアンタップしない。/g, "【C7:ZPARK:$1】。");
  // ルード・ザーナ＜音が鳴いてる＞
  s = s.replace(/(?:その後、)?自分の手札から([^、。\n]{1,12}?)カードを1枚表向きにしてもよい。そうしたら、次の自分のターンのはじめまで、こうして表向きにしたカード以下のコストの相手のクリーチャーは攻撃できない。/g, "【C7:RUDE:$1】。");
  // Vチャロン
  s = s.replace(/プレイヤーを1人選ぶ。そのプレイヤーは自身の手札をすべて好きな順序で山札の下に置き、同じ枚数のカードを引く。その後、そのプレイヤーは自身のシールドゾーンにあるカードをすべて好きな順序で山札の下に置き、同じ枚数のカードを、自身の山札の上からシールド化する。/g, "【C7:VCHARON】。");
  // ワープ・ライフル
  s = s.replace(/(?:バトルゾーンにある)?クロスギアを1枚選び、持ち主の手札に戻す。そのクロスギアをクロスしていたクリーチャーも持ち主の手札に戻す。/g, "【C7:WARP】。");
  // Uta-Awase選手宣誓のスピーチ：「エレメントを1つ選ぶ。その持ち主は、それを山札の上または下に置く」
  s = s.replace(/エレメントを1つ選ぶ。その持ち主は、それを山札の上または下に置く。/g, "【C7:TOPBOT】。");
  // 双光の使徒カリュート：「バトルゾーンに《X》が他に1体でもあれば、このクリーチャーを墓地に置くかわりに自分の手札に戻す」
  s = s.replace(/バトルゾーンに《([^》]+)》が他に1体でもあれば、このクリーチャーを墓地に置くかわりに自分の手札に戻す。/g, "【C7:TWINLIGHT:$1】。");
  // ファイナル・アンサー
  s = s.replace(/相手の手札を見て、その中から1枚選ぶ。相手はそのカードを捨ててもよい。もしそのカードを捨てない場合、残りの手札をすべて捨てさせる。/g, "【C7:FANSWER】。");
  // キングダム・オウ禍武斗（呪文側）：「その後、相手はクリーチャーを1体、自分のマナゾーンからバトルゾーンに出す」
  s = s.replace(/その後、相手はクリーチャーを1体、自分のマナゾーンからバトルゾーンに出す。/g, "【C7:OPPMANAPUT】。");
  // 禁断竜秘伝エターナルプレミアムズ
  s = s.replace(/コスト(\d+)以下のクリーチャーを1体いずれかのマナゾーンから選ぶ。そのプレイヤーはそのクリーチャーを出し、その後、自身の山札の上から1枚目をマナゾーンに置く。/g, "【C7:ANYMANA:$1】。");
  // 転生スイッチ
  s = s.replace(/クリーチャーを1体選び、持ち主の手札に戻す。その後、そのプレイヤーは、選ばれたクリーチャーよりコストが小さいクリーチャーを1体、自身の手札から出してもよい。/g, "【C7:TENSEI】。");
  // イセカイ・プログラム・幻影 ミスキュー・水晶転生：選んだカードの持ち主が山札をめくる
  s = s.replace(/クリーチャーを1体選び、破壊する。その後、その持ち主は、選ばれたクリーチャーよりコストが小さいクリーチャーが出るまで、自身の山札の上からカードを表向きにする。その持ち主は、そのクリーチャーを出し、山札をシャッフルする。/g, "【C7:OWNREV:isekai】。");
  s = s.replace(/クリーチャーを1体選び、持ち主のマナゾーンに置く。その後、そのプレイヤーは自身の山札をシャッフルし、上から1枚を表向きにする。それがクリーチャーなら、そのプレイヤーはそれを出してもよい。/g, "【C7:OWNREV:miskew】。");
  s = s.replace(/エレメントを1つ選ぶ。その持ち主はそれを山札に加えてシャッフルし、その後、自身の山札の上から1枚目を表向きにする。それがエレメントなら出し、そうでなければ山札の下に置く。/g, "【C7:OWNREV:suisho】。");
  // お清めシャラップ：「カードを1枚以上、プレイヤー1人の墓地から選んでもよい。そのプレイヤーは、それらを自身の山札に加えてシャッフルする」
  s = s.replace(/カードを1枚以上、プレイヤー1人の墓地から選んでもよい。そのプレイヤーは、それらを自身の山札に加えてシャッフルする。/g, "【C7:GRAVEDECK】。");
  // 自分の山札をめくる（ヒラメキ・プログラム・メガ・メイキング・ドラゴン・龍素開放・レッツ・デュエル兄弟）
  s = s.replace(/自分のサイキックではないクリーチャーを1体破壊する。その後、自分の山札の上から、その破壊されたクリーチャーよりコストが1多いクリーチャーが出るまで、カードをすべてのプレイヤーに見せる。そのクリーチャーをバトルゾーンに出してもよい。その後、山札をシャッフルする。/g, "【C7:HIRAMEKI】。");
  s = s.replace(/自分の、([^、。\n]{1,12}?)ではないクリーチャーをすべて破壊する。その後、自分の山札の上から、こうして破壊したクリーチャーと同じ数の、進化ではない\1が出るまで表向きにする。こうして表向きにした進化ではない\1をすべて出し、残りを墓地に置く。/g, "【C7:MEGAMAKE:$1】。");
  s = s.replace(/自分の([^、。\n]{1,12}?)をすべて破壊する。その後、山札の上から、進化ではない([^、。\n]{1,20}?)が、破壊した\1と同じ枚数出るまでカードをすべてのプレイヤーに見せる。こうして見せた進化ではない\2をすべてバトルゾーンに出し、その後、山札をシャッフルする。/g, "【C7:RYUSO:$1:$2】。");
  s = s.replace(/(?:バトルゾーンにある)?自分の([^、。\n]{1,12}?)をすべて、好きな順序で自分の山札の一番下に置く。その後、その枚数の進化ではない([^、。\n]{1,20}?)が出るまで、山札の上からカードをすべてのプレイヤーに見せる。こうして見せた進化ではない\2をすべてバトルゾーンに出し、残りを自分の墓地に置く。/g, "【C7:LETSDUEL:$1:$2】。");
  // マザーブレイン：「その後、バトルゾーンにある自分のオーラを好きな枚数選び、このクリーチャーに付けてもよい」
  s = s.replace(/(?:その後、)?(?:バトルゾーンにある)?自分のオーラを好きな枚数選び、このクリーチャーに付けてもよい。/g, "【C7:AURAME】。");
  // 魔光蟲ヴィルジニア卿：「それがこのクリーチャーと同じ種族を持つ進化クリーチャーなら、自分の手札から出してもよい」
  s = s.replace(/それがこのクリーチャーと同じ種族を持つ進化クリーチャーなら、自分の手札から出してもよい。/g, "【C7:SAMERACEEVO】。");
  return s;
}

// ---------- 文の読み取り ----------
// ゲーム外から出すカードのうち、カードの一覧（cards.json）にないもの
const OUT_MISSING = [];
// 続き18：一覧にないが、カードの中身がわかるもの（DMwiki）。ゲーム外から出す時はこれを使う
export const OUT_EXTRA = {
  "宇宙 タコチュ": { n: "宇宙 タコチュ", x: "P", c: ["水"], k: "3", t: "クリーチャー", r: ["ソニック・コマンド", "侵略者"], p: "2000", e: "このクリーチャーがバトルゾーンに出た時、カードを1枚引く。" }, // 全カード点検 fa：デュエプレの同じ名前のカードの中身
  "守護水龍 ハイドランジア": { n: "守護水龍 ハイドランジア", x: "P", c: ["水", "自然"], k: "4", t: "クリーチャー", r: ["スノーフェアリー", "アース・ドラゴン"], p: "2000+", e: "マッハファイター\nパワーアタッカー+3000\nこのクリーチャーはブロックされない。" },
};
let busy = false;
export function extra_c7(s0, ctx) {
  if (busy) return null;
  busy = true;
  try {
    return extraC7(String(s0 || "").trim().replace(/。$/, "").replace(/^その後、/, ""), ctx || {});
  } finally {
    busy = false;
  }
}
// eslint-disable-next-line no-unused-vars
function extraC7(s, ctx) {
  let m;
  if ((m = s.match(/^【C7:OUT:(battle|grave):([^:】]+):(none|per)?:([^】]*)】$/))) {
    const names = m[2].split("|");
    // カードの一覧にない（デュエプレだけの）クリーチャーは、パワーなどがわからないので手で出す
    if (m[1] === "battle" && names.some((n) => OUT_MISSING.includes(n))) return [{ k: "manual", text: `ゲーム外から${names.map((n) => `《${n}》`).join("")}をバトルゾーンに出す（カードの一覧にないので手で）` }];
    const per = m[3] === "per" ? { w: m[4].split("/")[0], n: +m[4].split("/")[1] } : null;
    const where = m[1] === "grave" ? "自分の墓地に置く" : "バトルゾーンに出す";
    return [{ k: "fxc7", op: "outside", to: m[1], names, ifNone: m[3] === "none", per, text: `${per ? `マナゾーンの${per.w}${per.n}枚につき、` : ""}ゲーム外から${names.map((n) => `《${n}》`).join("")}を${where}` }];
  }
  if ((m = s.match(/^《([^》]+)》1[〜~～]3体をバトルゾーンに出す$/)) && !OUT_MISSING.includes(m[1])) { // 続き14：ブラックダイヤ・パニック！（ゲーム外から1〜3体）
    const nm = m[1];
    return [{ k: "modes", n: 1, text: `ゲーム外から出す《${nm}》の数を選ぶ`, options: [1, 2, 3].map((k) => ({ text: `${k}体`, steps: [{ k: "fxc7", op: "outside", to: "battle", names: Array(k).fill(nm), ifNone: false, per: null, text: `ゲーム外から《${nm}》を${k}体バトルゾーンに出す` }] })) }];
  }
  if (s === "ゲーム外からランダムなアンノウン/ゼニス3枚をシールド化する") return [{ k: "fxc7", op: "outsideRnd", to: "shield", n: 3, words: ["アンノウン", "ゼニス"], text: "ゲーム外からランダムなアンノウン・ゼニス3枚をシールド化する" }]; // 続き14：「獅福」の頂 ライオネル・クローネ
  if ((m = s.match(/^ゲーム外からランダムな([^、。]+?)呪文を探索し、その中から1枚をコストを支払わずに唱える$/))) return [{ k: "fxc7", op: "outsideSearch", type: "呪文", words: [m[1]], exile: true, text: `ゲーム外からランダムな${m[1]}呪文を探索し、1枚をコストを支払わずに唱える（その後ゲームから除外）` }]; // 続き14：魔光大帝ネロ・グリフィス・ルドルフ
  if (s === "その呪文をゲームから除外する") return [{ k: "note", text: "（探索の手順で、唱えた後にゲームから除外する）" }];
  if (s === "【C7:TWINCAST】") return [{ k: "fxc7", op: "twincast", text: "自分のツインパクト・クリーチャー1体の呪文側を、バトルゾーンに置いたまま唱える（任意）" }];
  if (s === "【C7:COSTDRAW】") return [{ k: "fxc7", op: "costdraw", text: "クリーチャーを1体選び、そのコストと同じ枚数のカードを引く" }];
  if ((m = s.match(/^【C7:KILLW:(\d+):([^】]+)】$/))) {
    const ws = m[2].split("|");
    return [{ k: "pick", from: "battle", n: 1, upTo: false, may: true, either: true, to: "grave", bottom: false, f: { type: "クリーチャー", max: +m[1], any: ws.map((w) => ({ word: w })) }, cond: `コスト${m[1]}以下の${ws.join("・")}` }];
  }
  if ((m = s.match(/^【C7:SHOTHER:(\d+)】$/))) return [{ k: "fxc7", op: "shother", max: +m[1], text: `バトルゾーンにある他のコスト${m[1]}以下のカードを1枚、シールド化する（任意）` }];
  if (s === "【C7:ELHANDSH】")
    return [{ k: "modes", n: 1, text: "エレメントを1つ、または自分の手札を1枚選んでシールド化する（任意）", options: [
      { text: "エレメントを選ぶ", steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: true, either: true, to: "shield", f: {}, cond: "エレメント" }] },
      { text: "自分の手札を選ぶ", steps: [{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "shield", bottom: false, tap: false, f: {}, cond: "シールド化するカード" }] },
      { text: "シールド化しない", steps: [] },
    ] }];
  if ((m = s.match(/^【C7:FLIP:(per|\d+):(0|1)】$/))) return [{ k: "fxc7", op: "flip", n: m[1] === "per" ? "per" : +m[1], may: m[2] === "1", text: `${m[1] === "per" ? "自分のクリーチャー1体につき" : ""}シールドを${m[1] === "per" ? 1 : m[1]}つ選び、表向きにする${m[2] === "1" ? "（任意）" : ""}` }];
  if ((m = s.match(/^【C7:SAMECOST:(0|1)】$/))) return [{ k: "fxc7", op: "samecost", may: m[1] === "1", text: "自分のクリーチャー1体につき、同じコストのクリーチャーを1体、手札から出す" }]; // 312
  if (s === "【C7:SAMENAME】") return [{ k: "fxc7", op: "samename", text: "自分のクリーチャー1体につき、それと同じ名前のクリーチャーを1体、山札から出してもよい" }]; // 312
  if (s === "【C7:GRKILL】") return [{ k: "fxc7", op: "grkill", text: "墓地の枚数以下のコストの相手のクリーチャーかタマシードを1つ破壊する" }];
  if ((m = s.match(/^【C7:HYPMAX:([^】]+)】$/))) return [{ k: "fxc7", op: "hypmax", w: m[1], text: `マナゾーンの${m[1]}の枚数以下のコストのエレメントを1つ、超次元ゾーンから出す（任意）` }];
  if ((m = s.match(/^【C7:SUMKILL:(mana|grave):([^:】]*):(\d+)】$/))) return [{ k: "fxc7", op: "sumkill", by: m[1], w: m[2], n: +m[3], text: `コストの合計が${m[1] === "mana" ? `マナゾーンの${m[2]}の数` : "墓地の枚数"}以下になるよう、相手のクリーチャーを${m[3]}体まで破壊する` }];
  if (s === "【C7:ROMANO】") return [{ k: "fxc7", op: "romano", text: "コストの合計がマナゾーンの枚数以下になるよう、マナゾーンと墓地からクリーチャーを1体ずつまで出す" }];
  if (s === "【C7:MINKILL】") return [{ k: "fxc7", op: "minkill", text: "バトルゾーンでパワーが一番小さいクリーチャーを1体破壊する" }];
  if (s === "【C7:UNDERHAND】") return [{ k: "fxc7", op: "underhand", text: "進化クリーチャーを1体選び、その下のカードをすべて持ち主の手札に戻す" }];
  if (s === "【C7:CRAURA】") return [{ k: "fxc7", op: "craura", text: "クリーチャー1体かオーラ1枚を選び、持ち主の手札に戻す" }];
  if ((m = s.match(/^【C7:CLONE:([^】]+)】$/))) return [{ k: "fxc7", op: "clone", name: m[1], text: `クリーチャーを1体と、墓地の《${m[1]}》1枚につき他のクリーチャーを1体まで選び、持ち主の手札に戻す` }];
  if ((m = s.match(/^【C7:LAVA:([^:】]+):(\d+):(\d+)】$/))) return [{ k: "fxc7", op: "lava", civs: m[1].split("または"), big: +m[2], small: +m[3], text: `相手のクリーチャーを1体選び、このターン、パワーを-${m[2]}（自分の${m[1]}のクリーチャーがなければ-${m[3]}）` }];
  if ((m = s.match(/^【C7:WAVY:([^:】]+):(\d+)】$/))) return [{ k: "fxc7", op: "wavy", w: m[1], n: +m[2], text: `相手のクリーチャーを1体選び、マナゾーンに${m[1]}が${m[2]}枚以上なら山札に加えてシャッフル、なければ手札に戻す（任意）` }];
  if ((m = s.match(/^【C7:THEAVEN:([^:】]+):(\d+):(\d+)】$/))) return [{ k: "fxc7", op: "theaven", w: m[1], need: +m[2], n: +m[3], text: `相手の進化ではないクリーチャーを1体（自分の${m[1]}が${m[2]}体以上なら${m[3]}体まで）選び、裏向きのシールドにする` }];
  if ((m = s.match(/^【C7:WHITEOUT:(光|水|闇|火|自然)】$/))) return [{ k: "fxc7", op: "whiteout", civ: m[1], text: `進化でも${m[1]}でもないクリーチャーをすべて裏向きのシールドにし、その数だけ自分の山札の上からシールドを足す` }];
  if ((m = s.match(/^【C7:EACHDISC:(光|水|闇|火|自然)】$/))) return [{ k: "fxc7", op: "eachdisc", civ: m[1], text: `各プレイヤーは手札を見せ、${m[1]}ではないカードをすべて捨てる` }];
  if (s === "【C7:RHAND:self】") return [{ k: "fxc7", op: "rhand", how: "self", n: 1, text: "自分の手札を1枚、相手に見ないで選ばせて見せる（このカードならバトルゾーンへ）" }];
  if (s === "【C7:RHAND:use】") return [{ k: "fxc7", op: "rhand", how: "use", n: 1, text: "自分の手札を1枚、相手に見ないで選ばせる（それをコストを支払わずに使ってもよい）" }];
  if ((m = s.match(/^【C7:RHAND:put:(\d+):([^】]+)】$/))) return [{ k: "fxc7", op: "rhand", how: "put", n: +m[1], w: m[2], text: `自分の手札を${m[1]}枚、相手に見ないで選ばせて表向きにする（その中の${m[2]}を好きな数出してもよい）` }];
  if ((m = s.match(/^【C7:ZPARK:([^】]+)】$/)))
    return [
      { k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "sel", f: {}, cond: "表向きにする手札" },
      { k: "fxc7", op: "zpark", w: m[1], text: `そのカードのコスト以下の相手のクリーチャーをすべてタップする（${m[1]}なら次の相手のターンのはじめにアンタップしない）` },
    ];
  if ((m = s.match(/^【C7:RUDE:([^】]+)】$/)))
    return [
      { k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "sel", f: { word: m[1] }, cond: `表向きにする${m[1]}カード` },
      { k: "fxc7", op: "rude", ifPrev: true, text: "次の自分のターンのはじめまで、そのカード以下のコストの相手のクリーチャーは攻撃できない" },
    ];
  if (s === "【C7:VCHARON】") return [{ k: "fxc7", op: "vcharon", text: "プレイヤーを1人選ぶ。そのプレイヤーは手札とシールドを入れ直す" }];
  if (s === "【C7:WARP】") return [{ k: "fxc7", op: "warp", text: "クロスギアを1枚選び、それとクロスしていたクリーチャーを持ち主の手札に戻す" }];
  { const cm = s.match(/^【C7:CHOOSE2:(\w+):(\w+)】$/); if (cm) return [pickC7("battle", 1, "choose2", {}, "カード", `相手のカードを1枚選ぶ。相手はそれを${cm[1] === "mana" ? "マナゾーン" : cm[1]}か${cm[2] === "hand" ? "手札" : cm[2]}に置く`, { tos: [cm[1], cm[2]] })]; } // 283：ウェイブの伝説
  if (s === "【C7:REVPUT】") return [{ k: "fxc7", op: "opprevput", text: "相手は山札の上から進化ではないクリーチャーが出るまで表向きにし、それを出す（残りは山札の下）" }]; // 282：コマンダー・ラッキーロトファイブ
  if (s === "【C7:DISCMIN】" || s === "【C7:DISCMAX】") { const mx = s === "【C7:DISCMAX】"; return [{ k: "fxc7", op: mx ? "oppdiscmax" : "oppdiscmin", text: `相手の手札から最もコストの${mx ? "大きい" : "小さい"}カード1枚を捨てさせる（同じならランダム）` }]; } // 292：ジェニー・ダーツ
  if (s === "【C7:MILLALL2】") return [{ k: "fxc7", op: "oppmill2", text: "相手は自身の山札を一番下の2枚を残してすべて墓地に置く" }]; // 281：絶対絶命 ガロウズ・ゴクドラゴン
  if (s === "【C7:BOTPUT】") return [{ k: "fxc7", op: "oppbotput", text: "相手は山札の一番下を表向きにし、進化ではないクリーチャーなら出してもよい" }]; // 281：サイバーX・ザナドゥ
  if (s === "【C7:MANACMP】") return [{ k: "fxc7", op: "oppmanacmp", text: "相手は、自身のマナゾーンのカードの枚数より大きいコストのクリーチャーをすべて手札に戻す" }]; // 280：得波!ウェイブMAX
  if (s === "【C7:OPPKEEP1MANA】") return [{ k: "fxc7", op: "oppkeep1", text: "相手は自身のクリーチャーを1体選び、それ以外の自身のクリーチャーをすべてマナゾーンに置く" }]; // 278：大宇宙シンラ
  if (s === "【C7:SPLIT3】") return [{ ...pickC7("battle", 3, "split3", { type: "クリーチャー" }, "クリーチャー", "相手のクリーチャーを3体まで選ぶ。相手はその中から1体をシールド化し、1体をマナゾーンに置き、1体を手札に戻す"), upTo: true }]; // 285：プリンセス・パーティ
  if (s === "【C7:SPLIT2M】") return [pickC7("mana", 2, "split2m", {}, "マナゾーンのカード", "相手のマナゾーンからカードを2枚選ぶ。相手はその中から1枚を手札に戻し、もう1枚を墓地に置く")]; // 277：英知と追撃の宝剣
  if (s === "【C7:SPLIT2】") return [pickC7("battle", 2, "split2", { type: "クリーチャー" }, "クリーチャー", "相手のクリーチャーを2体選ぶ。相手はその中から1体を破壊し、もう1体を手札に戻す")]; // 277：トートロットの深像・英知と追撃の宝剣
  if (s === "【C7:DESTTOP】") return [pickC7("battle", 1, "destTop", { type: "クリーチャー" }, "クリーチャー", "相手のクリーチャーを1体選ぶ。相手はそれを破壊するか山札の上に置く")]; // 276：蛇王のL ナーガ
  if ((m = s.match(/^【C7:DIFOWN:(\d+)】$/))) return [{ k: "fxc7", op: "difown", max: +m[1], text: `その中から、コスト${m[1]}以下で、自分のどのクリーチャーともコストが異なるクリーチャーを好きな数、出してもよい` }]; // 315
  if ((m = s.match(/^【C7:EACHCOST:(jet|psy)】$/))) return [{ k: "fxc7", op: "eachcost", tpl: m[1], text: m[1] === "jet" ? "見せた手札1枚につき、そのコスト以下の相手のクリーチャーを1体、持ち主の手札に戻す" : "墓地に置いたカード1枚につき、そのコスト以下のサイキック・クリーチャーを1体、超次元ゾーンから出してもよい" }]; // 318
  if ((m = s.match(/^【C7:OCASTG:(\d+):(bot)?】$/))) return [{ k: "fxc7", op: "ocastg", n: +m[1], bot: !!m[2], text: `相手の墓地にある呪文を${m[1] === "1" ? "1枚" : `${m[1]}枚まで`}、コストを支払わずに唱える（その後、持ち主の山札の下へ）` }]; // 333
  if (s === "【C7:TOPBOTN】") return [{ ...pickC7("battle", 1, "topbot", { type: "クリーチャー" }, "クリーチャー", "捨てた手札1枚につき、相手のクリーチャーを1体選ぶ（持ち主が山札の上か下に置く）"), dynN: "movedN" }]; // 315
  if (s === "【C7:TOPBOT】") return [{ k: "fxc7", op: "topbot", text: "エレメントを1つ選ぶ。その持ち主が、山札の上か下に置く" }];
  if ((m = s.match(/^【C7:TWINLIGHT:([^】]+)】$/))) return [{ k: "fxc7", op: "twinlight", name: m[1], text: `バトルゾーンに他の《${m[1]}》があれば、墓地のかわりに手札に戻す` }];
  if (s === "【C7:FANSWER】") return [{ k: "fxc7", op: "fanswer", text: "相手の手札を見て1枚選ぶ。相手はそれを捨てるか、残りの手札をすべて捨てる" }];
  if (s === "【C7:OPPMANAPUT】") return [{ k: "fxc7", op: "oppmanaput", text: "相手はクリーチャーを1体、自分のマナゾーンからバトルゾーンに出す" }];
  if ((m = s.match(/^【C7:ANYMANA:(\d+)】$/))) return [{ k: "fxc7", op: "anymana", max: +m[1], text: `コスト${m[1]}以下のクリーチャーを1体いずれかのマナゾーンから選び、その持ち主が出して、山札の上から1枚をマナゾーンに置く` }];
  if (s === "【C7:TENSEI】") return [{ k: "fxc7", op: "tensei", text: "クリーチャーを1体選び、持ち主の手札に戻す。その持ち主は、それよりコストが小さいクリーチャーを1体、手札から出してもよい" }];
  if ((m = s.match(/^【C7:OWNREV:(isekai|miskew|suisho)】$/))) {
    const T = { isekai: "クリーチャーを1体選び、破壊する。その持ち主は、それよりコストが小さいクリーチャーが出るまで山札をめくって出す", miskew: "クリーチャーを1体選び、持ち主のマナゾーンに置く。その持ち主は山札をシャッフルして上から1枚をめくり、クリーチャーなら出してもよい", suisho: "エレメントを1つ選ぶ。その持ち主はそれを山札に加えてシャッフルし、上から1枚をめくってエレメントなら出す（でなければ山札の下）" };
    return [{ k: "fxc7", op: "ownrev", how: m[1], text: T[m[1]] }];
  }
  if (s === "【C7:GRAVEDECK】") return [{ k: "fxc7", op: "gravedeck", text: "プレイヤー1人の墓地からカードを選び、その持ち主の山札に加えてシャッフルする（任意）" }];
  if (s === "【C7:HIRAMEKI】") return [{ k: "fxc7", op: "hirameki", text: "自分のサイキックではないクリーチャーを1体破壊し、それよりコストが1多いクリーチャーが出るまで山札をめくる" }];
  if ((m = s.match(/^【C7:MEGAMAKE:([^】]+)】$/))) return [{ k: "fxc7", op: "megamake", w: m[1], text: `自分の${m[1]}ではないクリーチャーをすべて破壊し、その数の進化ではない${m[1]}が出るまで山札をめくって出す（残りは墓地）` }];
  if ((m = s.match(/^【C7:RYUSO:([^:】]+):([^】]+)】$/))) return [{ k: "fxc7", op: "ryuso", w: m[1], w2: m[2], text: `自分の${m[1]}をすべて破壊し、その数の進化ではない${m[2]}が出るまで山札をめくって出す（その後シャッフル）` }];
  if ((m = s.match(/^【C7:LETSDUEL:([^:】]+):([^】]+)】$/))) return [{ k: "fxc7", op: "letsduel", w: m[1], w2: m[2], text: `自分の${m[1]}をすべて山札の下に置き、その数の進化ではない${m[2]}が出るまで山札をめくって出す（残りは墓地）` }];
  if (s === "【C7:AURAME】") return [{ k: "fxc7", op: "aurame", text: "自分のオーラを好きな数選び、このクリーチャーに付ける（任意）" }];
  if (s === "【C7:SAMERACEEVO】") return [{ k: "fxc7", op: "sameraceevo", text: "それがこのクリーチャーと同じ種族を持つ進化クリーチャーなら、手札から出してもよい" }];
  // 鬼面のコード デトロイト・テクノの呪文側：「それ以外なら、裏向きにしてマナゾーンに置く」（めくったカード）
  if (/^それ以外なら、裏向きにしてマナゾーンに置く$/.test(s)) return [{ k: "fxc7", op: "lookdown", text: "めくったカードを裏向きにしてマナゾーンに置く" }];
  return extra_c8(s, ctx); // 担当 c（7回目）
}

// ---------- 実行（自分の画面） ----------
const sh = (a) => {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const civOf = (c) => [c, ...((c && c.b) || [])].filter(Boolean).flatMap((f) => (Array.isArray(f.c) ? f.c : f.c ? [f.c] : []));
const ocardOf = (api, o) => (o && nameOf(o) ? api.oppCard(nameOf(o)) : null);
const oppBattle = (api) => (api.oppSnap && Array.isArray(api.oppSnap.battle) ? api.oppSnap.battle : []);
const oppGrave = (api) => (api.oppSnap && Array.isArray(api.oppSnap.grave) ? api.oppSnap.grave : []);
// 相手の画面で処理してもらう（special: "c7"）
const sendC7 = (api, x, rop, extra, text) => api.vs && api.vsOact({ k: "oact", who: "none", zone: "battle", n: 0, to: "none", special: "c7", rop, f: {}, text, ...extra }, x.srcName || "");
// 相手のカードを選んで、相手の画面で処理する（idx は選んだ画面で決まる）
const pickC7 = (zone, n, rop, f, cond, text, extra) => ({ k: "oact", who: "me", zone, n, upTo: false, may: false, to: "none", special: "c7", rop, f: f || {}, tapf: null, cond, text, ...(extra || {}) });

// 山札の上から、条件に合うカードが need 枚出るまでめくる：{ hits, all }
const revealUntil = (deck, cards, pred, need) => {
  const all = [];
  const hits = [];
  for (const id of deck) {
    all.push(id);
    if (pred(cards[id])) {
      hits.push(id);
      if (hits.length >= need) break;
    }
  }
  return { hits, all };
};

export function fxc7Run(x, api) {
  const s0 = api.s0;
  const cur = api.cur || {};
  const moved = (cur.moved || []).filter((id) => s0.cards[id]);
  const mine = s0.z.battle.filter((id) => s0.cards[id].up !== false && api.isCreature(s0.cards[id].c));
  const flash = (t) => (api.flash(t, 3500), []);
  if (/^ga[A-Z]/.test(x.op || "")) { const r = gaRun(x, api, (rop, extra, text) => sendC7(api, x, rop, extra, text)); if (r) return r; } // 全カード点検 ga（src/fx/ga.js）
  if (/^fa[A-Z]/.test(x.op || "")) { const r = faRun(x, api, (rop, extra, text) => sendC7(api, x, rop, extra, text)); if (r) return r; } // 全カード点検 fa：相手に選ばせる（src/fx/fa.js）
  switch (x.op) {
    case "outside": {
      // ゲーム外からカードを出す（ゲーム外のカードは、出たあとはふつうのカードとして扱う：仮）
      const db = api.cardsNow && api.cardsNow();
      if (!db) return flash("カードの一覧を読みこめていないので、ゲーム外のカードは手で出してください");
      let k = 1;
      if (x.per) {
        k = Math.floor(s0.z.mana.filter((id) => new RegExp(x.per.w).test(words(s0.cards[id].c))).length / x.per.n);
        if (k <= 0) return flash(`マナゾーンの${x.per.w}が${x.per.n}枚未満なので、何も出しません`);
      }
      if (x.ifNone && x.names.every((n) => s0.z.grave.some((id) => s0.cards[id].n === n))) return flash(`墓地に${x.names.map((n) => `《${n}》`).join("")}があるので、何もしません`);
      const cs = [];
      // 墓地に置くだけのカードは、一覧になければ名前だけのカードにする（魔弾グローリー・フォート：デュエプレのカード）
      for (let i = 0; i < k; i++) x.names.forEach((n) => cs.push(api.findCard(db, n) || OUT_EXTRA[n] || (x.to === "grave" ? { n, t: "呪文", c: [], e: "" } : null)));
      if (cs.some((c) => !c)) return flash(`${x.names.map((n) => `《${n}》`).join("")}がカードの一覧にないので、手で出してください`);
      const base = `g${Date.now().toString(36)}`;
      const ids = cs.map((c, i) => `${base}_${i}`);
      api.change(`効果：ゲーム外から${cs.map((c) => `《${c.n}》`).join("")}を${x.to === "grave" ? "墓地に置く" : "バトルゾーンに出す"}`, (s) => {
        cs.forEach((c, i) => {
          s.cards[ids[i]] = { id: ids[i], n: c.n, c, tap: false, up: true, under: [], ext: 1 };
          api.place(s, ids[i], x.to);
        });
      });
      return x.to === "battle" ? ids.map((id) => api.effFor(id, "creature")).filter(Boolean) : [];
    }
    case "outsideRnd":
    case "outsideSearch": {
      // 続き14：ゲーム外からランダムなカード（デュエプレのカード）。outsideRnd＝n枚をそのまま置く（シールド化など）、outsideSearch＝探索（ランダムな3枚を見せて1枚選ぶ）
      const db = api.cardsNow && api.cardsNow();
      if (!db || !Array.isArray(db.list)) return flash("カードの一覧を読みこめていないので、ゲーム外のカードは手で処理してください");
      const pool = db.list.filter((c) => c && c.n && (!x.type || String(c.t || "").includes(x.type)) && (x.words || []).some((w) => (c.r || []).some((r) => String(r).includes(w))));
      if (!pool.length) return flash("当てはまるカードがカードの一覧にないので、手で処理してください");
      const k = x.op === "outsideSearch" ? Math.min(3, pool.length) : x.n || 1;
      const cs = [];
      const left = pool.slice();
      for (let i = 0; i < k && left.length; i++) cs.push(left.splice(Math.floor(Math.random() * left.length), 1)[0]);
      const base = `g${Date.now().toString(36)}`;
      const ids = cs.map((c, i) => `${base}_${i}`);
      const to = x.op === "outsideSearch" ? "look" : x.to;
      api.change(`効果：ゲーム外からランダムに${x.op === "outsideSearch" ? `探索：${cs.map((c) => `《${c.n}》`).join("")}` : `${cs.length}枚を${to === "shield" ? "シールド化" : to}`}`, (s) => {
        cs.forEach((c, i) => {
          s.cards[ids[i]] = { id: ids[i], n: c.n, c, tap: false, up: to !== "shield", under: [], ext: 1, ...(x.exile ? { exOut: base } : {}) };
          api.place(s, ids[i], to);
        });
      });
      if (x.op !== "outsideSearch") return [];
      return api.insert([
        { k: "pick", from: "look", n: 1, upTo: false, may: false, to: "cast", f: {}, only: ids, cond: "探索したカードから、コストを支払わずに唱える1枚" },
        { k: "fxc7", op: "exileTag", tag: base, text: "探索で見せた残りと、唱えた呪文をゲームから除外する" },
      ]);
    }
    case "outsideName": {
      // 続き17：ゲーム外から名前のカードを置く（メガ・スクラッパー大暴走：相手の手札に《お詫びのミニ・スクラッパー》）
      const db = api.cardsNow && api.cardsNow();
      const c = db && Array.isArray(db.list) ? db.list.find((y) => y && y.n === x.name) : null;
      if (!c) return flash(`《${x.name}》がカードの一覧にないので、手で処理してください`);
      const id = `g${Date.now().toString(36)}_n`;
      api.change(`効果：ゲーム外から《${x.name}》を${{ hand: "手札", battle: "バトルゾーン", mana: "マナゾーン", shield: "シールドゾーン" }[x.to] || x.to}に加える`, (s) => {
        s.cards[id] = { id, n: c.n, c, tap: false, up: x.to !== "shield", under: [], ext: 1 };
        api.place(s, id, x.to);
      });
      return [];
    }
    case "exileTag": {
      // 続き14：ゲーム外から持ってきたカード（exOut が同じもの）をゲームから除外する（どのゾーンにあっても）
      const ids = Object.keys(s0.cards).filter((id) => s0.cards[id] && s0.cards[id].exOut === x.tag);
      if (!ids.length) return [];
      api.change(`効果：${ids.map((id) => `《${s0.cards[id].n}》`).join("")}をゲームから除外する`, (s) => {
        ids.forEach((id) => { Object.keys(s.z).forEach((z) => Array.isArray(s.z[z]) && (s.z[z] = s.z[z].filter((y) => y !== id))); });
      });
      return [];
    }
    case "twincast": {
      const tw = s0.z.battle.filter((id) => s0.cards[id].up !== false && (s0.cards[id].c.b || []).some((f) => /呪文/.test(f.t || "")) && api.isCreature(s0.cards[id].c));
      if (!tw.length) return flash("自分のツインパクト・クリーチャーがないので、唱えられません");
      return api.insert([
        { k: "pick", from: "battle", n: 1, upTo: false, may: true, to: "sel", f: {}, only: tw, cond: "呪文側を唱えるツインパクト・クリーチャー" },
        { k: "fxc7", op: "twincast2", ifPrev: true, text: "選んだツインパクト・クリーチャーの呪文側を唱える" },
      ]);
    }
    case "twincast2": {
      const id = moved[0];
      if (id == null || !s0.z.battle.includes(id)) return [];
      const sf = (s0.cards[id].c.b || []).find((f) => /呪文/.test(f.t || ""));
      api.change(`《${(sf && sf.n) || s0.cards[id].n}》を、バトルゾーンに置いたままコストを支払わずに唱える`, (s) => (castAdd(s, api.turnKey || `${s.turn}:me`), useAdd(s, api.turnKey || `${s.turn}:me`, id, "呪文")));
      setTimeout(() => api.castWatch && api.castWatch(id), 0);
      const st = api.stepsFor(id, "spell");
      return st && st.length ? [api.mkEff(id, (sf && sf.n) || s0.cards[id].n, st, "spell")] : [];
    }
    case "costdraw": {
      const opts = [{ text: "自分のクリーチャーを選ぶ", steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: { type: "クリーチャー" }, cond: "クリーチャー" }, { k: "fxc7", op: "costdraw2", text: "そのクリーチャーのコストと同じ枚数のカードを引く" }] }];
      if (api.vs && oppBattle(api).length) opts.push({ text: "相手のクリーチャーを選ぶ", steps: [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "none", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "相手のクリーチャーを1体選ぶ（コストを数える）" }, { k: "fxc7", op: "costdraw2", opp: true, text: "そのクリーチャーのコストと同じ枚数のカードを引く" }] });
      return api.insert(opts.length > 1 ? [{ k: "modes", n: 1, text: "どちらのクリーチャーを選ぶか", options: opts }] : opts[0].steps);
    }
    case "costdraw2": {
      const c = x.opp ? ((cur.oNames || [])[0] ? api.oppCard(cur.oNames[0]) : null) : moved[0] != null ? s0.cards[moved[0]].c : null;
      if (!c) return [];
      const k = Math.min(costN(c), s0.z.deck.length);
      if (!k) return flash(`コストが${costN(c)}なので、引きません`);
      api.change(`効果：《${c.n}》のコスト${costN(c)}と同じ枚数（${k}枚）のカードを引く`, (s) => {
        for (let i = 0; i < k && s.z.deck.length; i++) api.place(s, s.z.deck[0], "hand");
      });
      return [];
    }
    case "shother": {
      const ok = s0.z.battle.filter((id) => id !== x.src && s0.cards[id].up !== false && costN(s0.cards[id].c) <= x.max);
      return api.insert([{ k: "pick", from: "battle", n: 1, upTo: false, may: true, either: true, to: "shield", f: { max: x.max }, only: ok, cond: `他のコスト${x.max}以下のカード` }]);
    }
    case "flip": {
      const n = x.n === "per" ? mine.length : x.n;
      if (!n) return flash("選べる数が0なので、何もしません");
      const down = s0.z.shield.filter((id) => s0.cards[id].up === false).length;
      const st = [{ k: "pick", from: "shield", n: Math.min(n, Math.max(down, 0)) || n, upTo: true, may: true, to: "flipup", downOnly: true, f: {}, cond: `表向きにする自分のシールド（${n}つまで。残りは相手のシールドから）` }];
      if (api.vs) st.push({ k: "fxc7", op: "flip2", n, text: "残りは相手のシールドから選んで表向きにする" });
      return api.insert(st);
    }
    case "flip2": {
      const k = x.n - (cur.movedN != null ? cur.movedN : moved.length);
      const opS = (api.oppSnap && api.oppSnap.shield) || [];
      const down = opS.filter((n) => !n).length;
      if (k <= 0 || !down) return [];
      return api.insert([pickC7("shield", Math.min(k, down), "flipup", {}, "シールド", `相手のシールドを${Math.min(k, down)}つまで選び、表向きにする`, { upTo: true, may: true })]);
    }
    case "grkill": {
      const g = s0.z.grave.length;
      return api.insert([{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: { max: g, any: [{ type: "クリーチャー" }, { word: "タマシード" }] }, tapf: null, cond: `コスト${g}以下のエレメント`, text: `コスト${g}以下（墓地の枚数）の相手のエレメント（タマシードも）を1つ破壊する` }]);
    }
    case "hypmax": {
      const k = s0.z.mana.filter((id) => new RegExp(x.w).test(words(s0.cards[id].c))).length;
      return api.insert([{ k: "pick", from: "hyper", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: { max: k }, cond: `コスト${k}以下のエレメント（マナゾーンの${x.w}の数）` }]);
    }
    case "sumkill": {
      const k = x.by === "grave" ? s0.z.grave.length : s0.z.mana.filter((id) => new RegExp(x.w).test(words(s0.cards[id].c))).length;
      api.flash(`コストの合計${k}以下になるよう、相手のクリーチャーを${x.n}体まで選びます`, 3000);
      return api.insert([{ k: "oact", who: "me", zone: "battle", n: x.n, upTo: true, may: false, to: "grave", sumMax: k, f: { type: "クリーチャー", max: k }, tapf: null, cond: "クリーチャー", text: `コストの合計が${k}以下になるよう、相手のクリーチャーを${x.n}体まで選び、破壊する` }]);
    }
    case "romano": {
      const k = s0.z.mana.length;
      return api.insert([
        { k: "pick", from: "mana", n: 1, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", max: k }, cond: `マナゾーンのクリーチャー（コストの合計${k}以下）` },
        { k: "fxc7", op: "romano2", sum: k, text: "残りのコストで、墓地からクリーチャーを1体まで出す" },
      ]);
    }
    case "romano2": {
      const used = moved.filter((id) => s0.z.battle.includes(id)).reduce((a, id) => a + costN(s0.cards[id].c), 0);
      const k = x.sum - used;
      if (k < 0) return [];
      return api.insert([{ k: "pick", from: "grave", n: 1, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", max: k }, cond: `墓地のクリーチャー（コスト${k}以下）` }]);
    }
    case "minkill": {
      const bs = api.boardStats(s0);
      const pw = (id) => (bs[id] ? bs[id].power : costN({ k: s0.cards[id].c.p }));
      const myMin = mine.length ? Math.min(...mine.map(pw)) : Infinity;
      const ob = oppBattle(api).map((o, i) => ({ o, i, c: ocardOf(api, o) })).filter((v) => v.o && v.o.n && !v.o.nc && (!v.c || api.isCreature(v.c)));
      const opw = (v) => (v.o.p != null ? v.o.p : costN({ k: v.c && v.c.p }));
      const oMin = ob.length ? Math.min(...ob.map(opw)) : Infinity;
      if (myMin === Infinity && oMin === Infinity) return flash("バトルゾーンにクリーチャーがいません");
      const st = [];
      const both = myMin === oMin;
      const myOpt = [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "grave", f: { type: "クリーチャー" }, only: mine.filter((id) => pw(id) === myMin), cond: `パワーが一番小さい自分のクリーチャー（${myMin}）` }];
      const opOpt = [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: { type: "クリーチャー", pmin: oMin, pmax: oMin }, tapf: null, cond: "クリーチャー", text: `パワーが一番小さい相手のクリーチャー（${oMin}）を1体破壊する` }];
      if (both) st.push({ k: "modes", n: 1, text: `パワーが一番小さいクリーチャー（${myMin}）が両方にいます。どちらを破壊するか`, options: [{ text: "自分のクリーチャー", steps: myOpt }, { text: "相手のクリーチャー", steps: opOpt }] });
      else st.push(...(myMin < oMin ? myOpt : opOpt));
      return api.insert(st);
    }
    case "underhand": {
      const own = s0.z.battle.filter((id) => s0.cards[id].up !== false && isEvo(s0.cards[id].c) && (s0.cards[id].under || []).length);
      const opts = [];
      if (own.length) opts.push({ text: "自分の進化クリーチャー", steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: {}, only: own, cond: "進化クリーチャー" }, { k: "fxc7", op: "underhand2", text: "その下のカードをすべて手札に戻す" }] });
      if (api.vs && oppBattle(api).some((o) => o && o.u)) opts.push({ text: "相手の進化クリーチャー", steps: [pickC7("battle", 1, "underhand", { type: "クリーチャー" }, "下にカードがある進化クリーチャー", "相手の進化クリーチャーを1体選び、その下のカードをすべて持ち主の手札に戻す")] });
      if (!opts.length) return flash("下にカードがある進化クリーチャーがいません");
      return api.insert(opts.length > 1 ? [{ k: "modes", n: 1, text: "どちらの進化クリーチャーを選ぶか", options: opts }] : opts[0].steps);
    }
    case "underhand2": {
      const id = moved[0];
      if (id == null) return [];
      const un = (s0.cards[id].under || []).slice();
      if (!un.length) return [];
      api.change(`効果：${nm(s0, id)}の下のカード${un.length}枚を手札に戻す`, (s) => un.forEach((u) => api.place(s, u, "hand")));
      return [];
    }
    case "craura": {
      const opts = [{ text: "クリーチャーを選ぶ", steps: body("クリーチャーを1体選び、持ち主の手札に戻す").map((y) => ({ ...y, may: false })) }];
      const au = s0.z.battle.filter((id) => /オーラ/.test(s0.cards[id].c.t || ""));
      if (au.length) opts.push({ text: "自分のオーラを選ぶ", steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "hand", f: {}, only: au, cond: "オーラ" }] });
      if (api.vs && oppBattle(api).some((o) => o && o.n && /オーラ/.test((api.oppCard(o.n) || {}).t || ""))) opts.push({ text: "相手のオーラを選ぶ", steps: [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "hand", f: { word: "オーラ" }, tapf: null, cond: "オーラ", text: "相手のオーラを1枚選び、持ち主の手札に戻す" }] });
      return api.insert(opts.length > 1 ? [{ k: "modes", n: 1, text: "クリーチャーかオーラかを選ぶ", options: opts }] : opts[0].steps);
    }
    case "clone": {
      const k = s0.z.grave.filter((id) => s0.cards[id].n === x.name).length + oppGrave(api).filter((n) => nameOf(n) === x.name).length;
      const one = body("クリーチャーを1体選び、持ち主の手札に戻す");
      api.flash(`墓地の《${x.name}》は${k}枚：クリーチャーを1体と、さらに${k}体まで選べます`, 3500);
      return api.insert([...one.map((y) => ({ ...y, may: false })), ...Array.from({ length: k }, () => one.map((y) => ({ ...y, may: true }))).flat()]);
    }
    case "lava": {
      const has = mine.some((id) => civOf(s0.cards[id].c).some((v) => x.civs.includes(v)));
      const p = has ? x.big : x.small;
      api.flash(`自分の${x.civs.join("か")}のクリーチャーが${has ? "いるので" : "いないので"}、パワー-${p}`, 3000);
      return api.insert([{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: `相手のクリーチャーを1体選び、このターン、そのパワーを-${p}する`, to: "tmp", power: -p, until: "turn" }]);
    }
    case "wavy": {
      const k = s0.z.mana.filter((id) => new RegExp(x.w.split("または").join("|")).test(words(s0.cards[id].c))).length;
      const deck = k >= x.n;
      return api.insert([{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: true, to: deck ? "deck" : "hand", ...(deck ? { shuf: true } : {}), f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: `相手のクリーチャーを1体選び、${deck ? "山札に加えてシャッフルさせる" : "手札に戻す"}（マナゾーンの${x.w}は${k}枚）` }]);
    }
    case "theaven": {
      const k = mine.filter((id) => new RegExp(x.w).test(words(s0.cards[id].c))).length;
      const n = k >= x.need ? x.n : 1;
      return api.insert([{ k: "oact", who: "me", zone: "battle", n, upTo: n > 1, may: false, to: "shield", f: { type: "クリーチャー", noEvo: true }, tapf: null, cond: "進化ではないクリーチャー", text: `相手の進化ではないクリーチャーを${n}体${n > 1 ? "まで" : ""}選び、裏向きのシールドにする` }]);
    }
    case "whiteout": {
      const f = { type: "クリーチャー", noEvo: true, notCiv: x.civ };
      const own = mine.filter((id) => api.matchFilter(f, s0.cards[id].c, "battle"));
      const opp = oppBattle(api).filter((o) => o && o.n && !o.nc && (() => { const c = api.oppCard(o.n); return c && api.matchFilter(f, c, "battle"); })());
      const n = own.length + opp.length;
      api.change(`効果：${own.length ? `${own.map((id) => nm(s0, id)).join("")}を裏向きのシールドにし、` : ""}シールドにしたクリーチャー${n}体の数だけ山札の上からシールドを足す`, (s) => {
        own.forEach((id) => api.place(s, id, "shield"));
        for (let i = 0; i < n && s.z.deck.length; i++) api.place(s, s.z.deck[0], "shield");
      });
      if (api.vs && opp.length) api.vsOact({ k: "oact", who: "all", zone: "battle", n: 99, to: "shield", f, tapf: null, cond: "クリーチャー", text: `進化でも${x.civ}でもないクリーチャーをすべて裏向きのシールドにする` }, x.srcName || "");
      return [];
    }
    case "eachdisc": {
      const ids = s0.z.hand.filter((id) => !civOf(s0.cards[id].c).includes(x.civ));
      api.change(`効果：手札を見せ（${s0.z.hand.map((id) => nm(s0, id)).join("") || "なし"}）、${x.civ}ではない${ids.length}枚を捨てる`, (s) => ids.forEach((id) => api.place(s, id, "grave")));
      if (api.vs) api.vsOact({ k: "oact", who: "all", zone: "hand", n: 99, to: "grave", f: { notCiv: x.civ }, tapf: null, cond: `${x.civ}ではないカード`, text: `手札を見せ、${x.civ}ではないカードをすべて捨てる` }, x.srcName || "");
      return api.discardTrig ? api.discardTrig(ids) : [];
    }
    case "rhand": {
      // 相手が見ないで選ぶ＝どれが選ばれるかわからないので、ランダムに選ぶ（仮）
      const h = sh(s0.z.hand).slice(0, x.n);
      if (!h.length) return flash("手札がありません");
      if (x.how === "self") {
        const hit = h[0] === x.src;
        api.change(`効果：手札から相手が選んだカード（ランダム）は${nm(s0, h[0])}${hit ? "。このカードなので、バトルゾーンに出す" : ""}`, (s) => {
          if (hit) api.place(s, h[0], "battle");
        });
        return hit ? [api.effFor(h[0], "creature")].filter(Boolean) : [];
      }
      api.change(`効果：手札から相手が選んだカード（ランダム）：${h.map((id) => nm(s0, id)).join("")}`, () => {});
      if (x.how === "use") return api.insert([{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "cast", f: {}, only: h, cond: `${nm(s0, h[0])}（コストを支払わずに使う）` }]);
      const ok = h.filter((id) => new RegExp(x.w).test(words(s0.cards[id].c)) && api.isCreature(s0.cards[id].c));
      if (!ok.length) return flash(`表向きにしたカードに${x.w}がないので、出せません`);
      return api.insert([{ k: "pick", from: "hand", n: ok.length, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: {}, only: ok, cond: `表向きにした${x.w}` }]);
    }
    case "zpark": {
      const id = moved[0];
      if (id == null) return [];
      const c = s0.cards[id].c;
      const k = costN(c);
      const z = new RegExp(x.w.replace(/・クリーチャー$/, "")).test(words(c)) && api.isCreature(c);
      api.flash(`見せたカードは${nm(s0, id)}（コスト${k}）${z ? `：${x.w}なので、次の相手のターンのはじめにアンタップしない` : ""}`, 3500);
      if (api.vs) api.vsOact({ k: "oact", who: "all", zone: "battle", n: 99, to: "tap", ...(z ? { frz: true } : {}), f: { type: "クリーチャー", max: k }, tapf: null, cond: "クリーチャー", text: `コスト${k}以下のクリーチャーをすべてタップする${z ? "（次のターンのはじめにアンタップしない）" : ""}` }, x.srcName || "");
      return [];
    }
    case "rude": {
      const id = moved[0];
      if (id == null) return [];
      const k = costN(s0.cards[id].c);
      api.flash(`${nm(s0, id)}（コスト${k}）を見せた：次の自分のターンのはじめまで、コスト${k}以下の相手のクリーチャーは攻撃できない`, 3500);
      if (api.vs) api.vsOact({ k: "oact", who: "all", zone: "battle", n: 99, to: "tmp", until: "mystart", power: 0, note: "攻撃できない", f: { type: "クリーチャー", max: k }, tapf: null, cond: "クリーチャー", text: "攻撃できない" }, x.srcName || "");
      return [];
    }
    case "vcharon": {
      if (!api.vs) return api.insert([{ k: "fxc7", op: "vcharon2", text: "自分の手札とシールドを入れ直す（一人回しでは自分を選ぶ）" }]);
      const opts = [{ text: "自分", steps: [{ k: "fxc7", op: "vcharon2", text: "自分の手札とシールドを入れ直す" }] }];
      if (api.vs) opts.push({ text: "相手", steps: [{ k: "fxc7", op: "vcharon3", text: "相手の手札とシールドを入れ直す" }] });
      return api.insert([{ k: "modes", n: 1, text: "プレイヤーを1人選ぶ（そのプレイヤーは手札とシールドを山札の下に置いて入れ直す）", options: opts }]);
    }
    case "vcharon2":
      vcharonDo(s0, api, "効果");
      return [];
    case "atkwatch": // 323：このターンの間、クリーチャーが攻撃するたびに使う（SoloPlay の attack）
      api.change(`効果：${x.text}`, (s) => (s.atkW = [...(s.atkW || []).filter((w) => w.t === s.turn), { t: s.turn, o: !!api.oppNow, kind: x.kind, ...(x.f ? { f: x.f } : {}), steps: x.steps || [], name: x.srcName || "効果", src: x.src != null ? x.src : null }]));
      return [];
    case "deswatch": // 322：このターンの間、相手のクリーチャーが破壊されるたびに手順を使う（SoloPlay の oppLossFx）
      api.change(`効果：${x.text}`, (s) => (s.desW = [...(s.desW || []).filter((w) => w.t === s.turn), { t: s.turn, o: !!api.oppNow, steps: x.steps || [], name: x.srcName || "効果" }]));
      return [];
    case "ocastg": { // 333：相手の墓地の呪文を選んで唱える（ocast）。唱えた呪文は相手の画面で山札の下へ
      const cap = x.maxPer ? (api.perCount ? api.perCount(x.maxPer, api.s0, api.src) : 0) : null; // 370：コストの上限（こうして破壊したエレメントのコストの合計など）
      const og = (x.selOnly ? (api.cur && api.cur.oppSel) || [] /* 380：直前に選んだ相手のカード（山札から墓地に置いたもの） */ : ((api.oppSnap && api.oppSnap.grave) || []).map((o) => (o && typeof o === "object" ? o.n : o))).filter((n) => n && api.oppCard && api.oppCard(n) && /呪文/.test(String(api.oppCard(n).t || "")) && (cap == null || (parseInt(api.oppCard(n).k, 10) || 0) <= cap) && (x.kmax == null || (parseInt((/呪文/.test(String(api.oppCard(n).t || "")) ? api.oppCard(n) : {}).k, 10) || 0) <= x.kmax)) /* 全カード点検 fb：コギリーザ */;
      if (!api.vs) return api.flash("一人回しでは、相手の墓地がわからないので省略します", 3000), [];
      if (!og.length) return api.flash("相手の墓地に呪文がありません", 3000), [];
      const uniq = [...new Set(og)];
      const st = [];
      for (let i = 0; i < Math.min(x.n || 1, og.length); i++) st.push({ k: "ocast", names: uniq, may: true, ...(x.must ? { must: true } : {}) /* 12-25：断れない */, by: x.srcName || "", text: x.must ? "相手の墓地の呪文を1枚、コストを支払わずに唱える" : `相手の墓地の呪文を1枚、コストを支払わずに唱える（任意${x.n > 1 ? `・${i + 1}枚目` : ""}）` }, ...(x.bot ? [{ k: "fxc7", op: "ocastbot", text: "唱えた呪文を、持ち主（相手）の山札の下に置く" }] : []));
      return api.insert(st);
    }
    case "omanacast": { // 全カード点検 fa：ミノガミ＆オウ禍武斗：相手のマナゾーンのツインパクト呪文（相手のマナゾーンの枚数以下のコスト）を1枚まで唱え、その後そのエレメント側を相手のバトルゾーンに出す
      const mn = ((api.oppSnap && api.oppSnap.mana) || []).map((o) => (o && typeof o === "object" ? (o.dn ? null : o.n) : o)).filter(Boolean);
      const ns = [...new Set(mn)].filter((n) => { const c = api.oppCard && api.oppCard(n); const sf = c && (c.b || []).find((b) => /呪文/.test(String((b && b.t) || ""))); return !!sf && !/呪文/.test(String(c.t || "")) && costNum(sf.k) <= mn.length; });
      if (!api.vs) return api.flash("一人回しでは、相手のマナゾーンがわからないので省略します", 3000), [];
      if (!ns.length) return api.flash("相手のマナゾーンに、選べるツインパクトの呪文がありません", 3000), [];
      return api.insert([{ k: "ocast", names: ns, may: true, by: x.srcName || "", text: "相手のマナゾーンのツインパクト呪文を1枚まで、コストを支払わずに唱える（任意）" }, { k: "fxc7", op: "omanaput", text: "唱えた相手のカードのエレメント側を、相手のバトルゾーンに出す" }]);
    }
    case "omanaput": {
      const nm3 = api.cur && api.cur.ocastName;
      if (!nm3) return [];
      sendC7(api, x, "manaput", { nm: nm3 }, `唱えた《${nm3}》のエレメント側を出す`);
      return [];
    }
    case "fldflip": { // 並列 H：相手の《殿堂王来空間》を、相手の画面で裏返す
      sendC7(api, x, "fldflip", { nm: x.nm, to: x.to }, `《${x.nm}》を《${x.to}》側に裏返す`);
      return [];
    }
    case "namehand": { // 並列 H：唱えなかった相手の呪文（ミラクルスター）を、相手の画面で墓地から手札へ
      if (!x.nm || (api.cur && api.cur.ocastName === x.nm)) return []; // 唱えた（ocast が名前を覚えている）
      sendC7(api, x, "namehand", { nm: x.nm }, `《${x.nm}》を手札に加える`);
      return [];
    }
    case "ocastbot": { // 333：直前に唱えた相手の呪文を、相手の画面で墓地から山札の下へ
      const nm2 = api.cur && api.cur.ocastName;
      if (!nm2) return [];
      sendC7(api, x, "namebot", { nm: nm2 }, `唱えた《${nm2}》を山札の下に置く`);
      return [];
    }
    case "eachcost": { // 318：動かしたカード1枚ずつ、そのコストを上限にした手順を続ける
      const mv = ((api.cur && api.cur.moved) || []).filter((id) => s0.cards[id]);
      if (!mv.length) return [];
      const st = mv.map((id) => {
        const k = costN(s0.cards[id].c);
        return x.tpl === "jet"
          ? { k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "hand", f: { type: "クリーチャー", max: k }, tapf: null, cond: `コスト${k}以下のクリーチャー`, text: `${nm(s0, id)}（コスト${k}）：コスト${k}以下の相手のクリーチャーを1体、持ち主の手札に戻す` }
          : { k: "pick", from: "hyper", n: 1, upTo: false, may: true, to: "battle", f: { type: "クリーチャー", word: "サイキック", max: k }, cond: `${nm(s0, id)}（コスト${k}）：コスト${k}以下のサイキック・クリーチャー` };
      });
      return api.insert(st);
    }
    case "difown": { // 315：見ているカードから、自分のどのクリーチャーともコストが異なるクリーチャー（選ぶものどうしは同じコストでもよい。公式Q&A 45924）
      const own = s0.z.battle.filter((id) => s0.cards[id] && api.isCreature(s0.cards[id].c)).map((id) => costN(s0.cards[id].c));
      const ok = s0.z.look.filter((id) => s0.cards[id] && api.isCreature(s0.cards[id].c) && !/進化/.test(String(s0.cards[id].c.t || "")) && costN(s0.cards[id].c) <= x.max && !own.includes(costN(s0.cards[id].c)));
      if (!ok.length) return api.flash("出せるクリーチャーがありません", 3000), [];
      return api.insert([{ k: "pick", from: "look", n: ok.length, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: {}, only: ok, cond: `コスト${x.max}以下で、自分のどのクリーチャーともコストが異なるクリーチャー` }]);
    }
    case "samecost":
    case "samename": { // 312：自分のクリーチャーと同じコスト（名前）のクリーチャーを、その数まで出す
      const own = s0.z.battle.filter((id) => s0.cards[id] && api.isCreature(s0.cards[id].c));
      const nmOf = (id) => String(s0.cards[id].n || "").replace(/\s+/g, "");
      const keys = own.map((id) => (x.op === "samecost" ? String(costN(s0.cards[id].c)) : nmOf(id)));
      const from = x.op === "samecost" ? "hand" : "deck";
      const ok = (s0.z[from] || []).filter((id) => s0.cards[id] && api.isCreature(s0.cards[id].c) && !/進化/.test(String(s0.cards[id].c.t || "")) && keys.includes(x.op === "samecost" ? String(costN(s0.cards[id].c)) : nmOf(id)));
      if (!ok.length) return api.flash(x.op === "samecost" ? "手札に同じコストのクリーチャーがありません" : "山札に同じ名前のクリーチャーがありません", 3000), [];
      return api.insert([{ k: "pick", from, n: Math.min(own.length, ok.length), upTo: true, may: x.op === "samename" || !!x.may, to: "battle", bottom: false, tap: false, f: {}, only: ok, cond: x.op === "samecost" ? "自分のクリーチャーと同じコストのクリーチャー（1体につき1体）" : "自分のクリーチャーと同じ名前のクリーチャー（1体につき1体）" }, ...(from === "deck" ? [{ k: "shuffle" }] : [])]);
    }
    case "oppchoose": { // 364：相手が選択肢を1つ選び、自分がそれを使う（once：このゲーム中まだ選んでいないもの。pre：先に自分が pre 個選ぶ）
      const used = (api.s0.ocUsed && api.s0.ocUsed[x.key || ""]) || [];
      let opts = (x.options || []).map((o, i) => ({ ...o, i })).filter((o) => !x.once || !used.includes(o.i));
      const mark = (o) => (x.once ? [{ k: "fxc7", op: "ocmark", key: x.key || "", i: o.i, text: "選んだものを覚える" }] : []);
      if (x.pre && api.vs && !x.picked) {
        if (api.cur) api.cur.ocSel = [];
        return api.insert([{ k: "modes", n: x.pre, rep: false, text: `${x.pre}つ選ぶ（相手がその中から1つ選ぶ）`, options: opts.map((o) => ({ text: o.text, steps: [{ k: "fxc7", op: "ocpick", i: o.i, text: o.text }] })) }, { ...x, picked: true }]);
      }
      if (x.picked) opts = opts.filter((o) => ((api.cur && api.cur.ocSel) || []).includes(o.i));
      if (!opts.length) return api.flash(`${x.text || "効果"}：選べるものがありません`, 3000), [];
      if (!api.vs) return api.insert([{ k: "modes", n: 1, text: `${x.text || ""}（一人回しでは自分で選ぶ）`, options: opts.map((o) => ({ text: o.text, steps: [...mark(o), ...(o.steps || [])] })) }]);
      sendC7(api, x, "steps", { steps: [{ k: "modes", n: 1, text: "相手が使うものを1つ選ぶ", options: opts.map((o) => ({ text: o.text, steps: [{ k: "fxc7", op: "oppsteps", steps: [...mark(o), ...(o.steps || [])], text: `選んだもの：${o.text}` }] })) }] }, `${x.text || ""}（相手が選ぶ）`);
      return [];
    }
    case "ocpick":
      if (api.cur) api.cur.ocSel = [...(api.cur.ocSel || []), x.i];
      return [];
    case "ocmark":
      api.change(`効果：「${x.key}」で選ばれたものを覚える`, (s) => (s.ocUsed = { ...(s.ocUsed || {}), [x.key]: [...((s.ocUsed || {})[x.key] || []), x.i] }));
      return [];
    case "oppsteps": // 311：相手が自分の盤面で選んで動かす（手順を送り、相手の画面で相手が選ぶ）
      if (!api.vs) return api.flash("一人回しでは、相手の処理は省略します", 3000), [];
      { // 313：数を送る時に決める（nPer：こうして捨てた枚数など）
        let st = x.steps || [];
        if (x.nPer && st.length) {
          const n = Math.min(x.nCap != null ? x.nCap : 99, (api.perCount ? api.perCount(x.nPer, api.s0, api.src) : 0)) * (x.nMul || 1) + (x.nAdd || 0); // 334：nCap（あれば1つ増える）
          if (n <= 0) return [];
          st = [{ ...st[0], n, cond: `${st[0].cond || ""}：${n}つ` }, ...st.slice(1)];
        }
        if (x.selName) { // 357：直前に選んだ相手のクリーチャー（名前）だけを選べるように
          const ns = ((api.cur && api.cur.oppSel) || []).slice();
          const fix = (y) => (y && typeof y === "object" ? (Array.isArray(y) ? y.map(fix) : Object.fromEntries(Object.entries(y).map(([k, v]) => (k === "f" && v && v.nameSel ? [k, { ...Object.fromEntries(Object.entries(v).filter(([kk]) => kk !== "nameSel")), nameAny: ns.length ? ns : ["（選ばれたクリーチャーなし）"] }] : [k, fix(v)])))) : y);
          st = fix(st);
          if (x.nSel) { if (!ns.length) return []; st = st.map((y) => ({ ...y, n: ns.length })); } // 全カード点検 hb：選んだ数だけ（剣聖ジゲン）
        }
        sendC7(api, x, "steps", { steps: st }, x.nPer ? `${x.text}（${st[0].n}つ）` : x.text);
      }
      return [];
    case "opprevput":
      if (!api.vs) return api.flash("一人回しでは、相手の処理は省略します", 3000), [];
      sendC7(api, x, "revput", {}, x.text);
      return [];
    case "oppdiscmin":
    case "oppdiscmax":
      if (!api.vs) return api.flash("一人回しでは、相手の処理は省略します", 3000), [];
      sendC7(api, x, x.op === "oppdiscmax" ? "discmax" : "discmin", {}, x.text);
      return [];
    case "oppmill2":
    case "oppbotput":
      if (!api.vs) return api.flash("一人回しでは、相手の処理は省略します", 3000), [];
      sendC7(api, x, x.op === "oppmill2" ? "mill2" : "botput", {}, x.text);
      return [];
    case "oppmanacmp":
      if (!api.vs) return api.flash("一人回しでは、相手の処理は省略します", 3000), [];
      sendC7(api, x, "manacmp", {}, x.text);
      return [];
    case "oppkeep1":
      if (!api.vs) return api.flash("一人回しでは、相手の処理は省略します", 3000), [];
      sendC7(api, x, "keep1mana", {}, x.text);
      return [];
    case "vcharon3":
      sendC7(api, x, "vcharon", {}, "手札をすべて山札の下に置いて同じ枚数を引き、シールドをすべて山札の下に置いて同じ枚数をシールド化する");
      return [];
    case "warp": {
      const own = s0.z.battle.filter((id) => /クロスギア/.test(s0.cards[id].c.t || ""));
      const opts = [];
      if (own.length) opts.push({ text: "自分のクロスギア", steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: {}, only: own, cond: "クロスギア" }, { k: "fxc7", op: "warp2", text: "それとクロスしていたクリーチャーを手札に戻す" }] });
      if (api.vs && oppBattle(api).some((o) => o && o.n && /クロスギア/.test((api.oppCard(o.n) || {}).t || ""))) opts.push({ text: "相手のクロスギア", steps: [pickC7("battle", 1, "warp", { word: "クロスギア" }, "クロスギア", "相手のクロスギアを1枚選び、それとクロスしていたクリーチャーを持ち主の手札に戻す")] });
      if (!opts.length) return flash("バトルゾーンにクロスギアがありません");
      return api.insert(opts.length > 1 ? [{ k: "modes", n: 1, text: "どちらのクロスギアを選ぶか", options: opts }] : opts[0].steps);
    }
    case "warp2": {
      const g = moved[0];
      if (g == null) return [];
      warpDo(s0, api, g, "効果");
      return [];
    }
    case "topbot": {
      const tb = (bottom) => [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "deck", bottom, f: {}, cond: "エレメント" }];
      const opts = [{ text: "自分のエレメントを山札の上に", steps: tb(false) }, { text: "自分のエレメントを山札の下に", steps: tb(true) }];
      if (api.vs && oppBattle(api).length) opts.push({ text: "相手のエレメント（上か下かは相手が選ぶ）", steps: [pickC7("battle", 1, "topbot", {}, "エレメント", "相手のエレメントを1つ選ぶ。相手はそれを山札の上か下に置く")] });
      return api.insert([{ k: "modes", n: 1, text: "エレメントを1つ選ぶ（その持ち主が山札の上か下に置く）", options: opts }]);
    }
    case "twinlight": {
      // 破壊された時（墓地に置かれた後）に、置き換えのかわりに墓地から手札へ戻す（仮）
      const other = s0.z.battle.some((id) => id !== x.src && s0.cards[id].n === x.name) || oppBattle(api).some((o) => nameOf(o) === x.name);
      if (!other) return [];
      if (!s0.z.grave.includes(x.src)) return [];
      api.change(`効果：バトルゾーンに他の《${x.name}》があるので、${nm(s0, x.src)}を墓地のかわりに手札に戻す`, (s) => api.place(s, x.src, "hand"));
      return [];
    }
    case "fanswer": {
      if (!api.vs) return flash("一人回しでは相手の手札がないので、飛ばします");
      return api.insert([{ k: "oact", who: "me", zone: "hand", look: true, n: 1, upTo: false, may: false, to: "none", special: "c7", rop: "fanswer", f: {}, tapf: null, cond: "カード", text: "相手の手札を見て、1枚選ぶ（相手はそれを捨てるか、残りの手札をすべて捨てる）" }]);
    }
    case "oppmanaput":
      if (api.vs) api.vsOact({ k: "oact", who: "opp", zone: "mana", n: 1, upTo: false, may: false, to: "battle", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "クリーチャーを1体、自分のマナゾーンからバトルゾーンに出す" }, x.srcName || "");
      return [];
    case "anymana": {
      const own = [{ k: "pick", from: "mana", n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", max: x.max }, cond: `コスト${x.max}以下のクリーチャー` }, { k: "top", n: 1, up: false, tap: false, to: "mana", may: false }];
      if (!api.vs) return api.insert(own);
      return api.insert([{ k: "modes", n: 1, text: "どちらのマナゾーンから選ぶか", options: [{ text: "自分のマナゾーン", steps: own }, { text: "相手のマナゾーン", steps: [pickC7("mana", 1, "anymana", { type: "クリーチャー", max: x.max }, `コスト${x.max}以下のクリーチャー`, `相手のマナゾーンからコスト${x.max}以下のクリーチャーを1体選ぶ。相手はそれを出し、山札の上から1枚をマナゾーンに置く`)] }] }]);
    }
    case "tensei": {
      const st = body("クリーチャーを1体選び、持ち主の手札に戻す").map((y) => ({ ...y, may: false }));
      return api.insert([...st, { k: "fxc7", op: "tensei2", text: "その持ち主は、それよりコストが小さいクリーチャーを1体、手札から出してもよい" }]);
    }
    case "tensei2": {
      const m0 = moved.filter((id) => s0.z.hand.includes(id));
      if (m0.length) {
        const k = costN(s0.cards[m0[0]].c);
        return api.insert([{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", max: k - 1 }, cond: `コスト${k - 1}以下のクリーチャー` }]);
      }
      const on = (cur.oNames || [])[0];
      const oc = on && api.oppCard(on);
      if (api.vs && oc) api.vsOact({ k: "oact", who: "opp", zone: "hand", n: 1, upTo: false, may: true, to: "battle", f: { type: "クリーチャー", max: costN(oc) - 1 }, tapf: null, cond: `コスト${costN(oc) - 1}以下のクリーチャー`, text: `《${on}》よりコストが小さいクリーチャーを1体、手札から出してもよい` }, x.srcName || "");
      return [];
    }
    case "ownrev": {
      const H = {
        isekai: { st: body("クリーチャーを1体選び、破壊する"), cond: "クリーチャー" },
        miskew: { st: body("クリーチャーを1体選び、持ち主のマナゾーンに置く"), cond: "クリーチャー" },
        suisho: { st: [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, either: true, to: "deck", bottom: false, f: {}, cond: "エレメント" }], cond: "エレメント" },
      }[x.how];
      return api.insert([...H.st.map((y) => ({ ...y, may: false })), { k: "fxc7", op: "ownrev2", how: x.how, text: "その持ち主が山札をめくる" }]);
    }
    case "ownrev2": {
      const own = moved.filter((id) => !s0.z.battle.includes(id))[0];
      const on = (cur.oNames || [])[0];
      if (own != null) {
        const k = costN(s0.cards[own].c);
        return ownRevDo(s0, api, x.how, k, "効果", own);
      }
      if (api.vs && on) sendC7(api, x, "ownrev", { how: x.how, cost: costN(api.oppCard(on) || {}) }, "選ばれたカードの持ち主として、山札をめくる");
      return [];
    }
    case "gravedeck": {
      const own = [{ k: "pick", from: "grave", n: 99, upTo: true, may: true, to: "deck", bottom: false, tap: false, f: {}, cond: "山札に加えるカード" }, { k: "shuffle" }];
      if (!api.vs) return api.insert(own);
      return api.insert([{ k: "modes", n: 1, text: "どちらのプレイヤーの墓地から選ぶか（任意）", options: [
        { text: "自分の墓地", steps: own },
        { text: "相手の墓地", steps: [{ k: "oact", who: "me", zone: "grave", n: 99, upTo: true, may: true, to: "deck", shuf: true, f: {}, tapf: null, cond: "カード", text: "相手の墓地のカードを好きな数選び、相手の山札に加えてシャッフルする" }] },
        { text: "選ばない", steps: [] },
      ] }]);
    }
    case "hirameki":
      return api.insert([
        { k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "grave", bottom: false, tap: false, f: { type: "クリーチャー", notWord: "サイキック" }, cond: "サイキックではないクリーチャー" },
        { k: "fxc7", op: "hirameki2", text: "それよりコストが1多いクリーチャーが出るまで山札をめくる" },
      ]);
    case "hirameki2": {
      const id = moved[0];
      if (id == null || !s0.cards[id]) return [];
      const k = costN(s0.cards[id].c) + 1;
      const { hits, all } = revealUntil(s0.z.deck, s0.cards, (c) => api.isCreature(c.c) && costN(c.c) === k, 1);
      api.change(`効果：山札の上から${all.length}枚をめくる（${all.map((i) => nm(s0, i)).join("")}）${hits.length ? "" : "。コスト" + k + "のクリーチャーは出ませんでした"}`, (s) => {
        all.forEach((i) => api.place(s, i, "look"));
        s.lookFrom = "deck";
        all.forEach((i) => (s.cards[i] = { ...s.cards[i], up: true }));
      });
      return api.insert([
        ...(hits.length ? [{ k: "pick", from: "look", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: {}, only: hits, cond: `コスト${k}のクリーチャー` }] : []),
        { k: "rest", to: "deck", bottom: false, shuffle: true },
        { k: "shuffle" },
      ]);
    }
    case "megamake":
    case "ryuso":
    case "letsduel": {
      const w = x.op === "megamake" ? x.w : x.w2;
      const gone = x.op === "megamake" ? mine.filter((id) => !new RegExp(x.w).test(words(s0.cards[id].c))) : mine.filter((id) => new RegExp(x.w).test(words(s0.cards[id].c)));
      const n = gone.length;
      if (!n) return flash(`${x.op === "megamake" ? `${x.w}ではない自分のクリーチャー` : `自分の${x.w}`}がいないので、山札はめくりません`);
      api.change(`効果：${gone.map((id) => nm(s0, id)).join("")}を${x.op === "letsduel" ? "山札の下に置く" : "破壊する"}`, (s) => gone.forEach((id) => api.place(s, id, x.op === "letsduel" ? "deck" : "grave", x.op === "letsduel" ? { bottom: true } : {})));
      const s1 = api.live();
      const { hits, all } = revealUntil(s1.z.deck, s1.cards, (c) => (api.isCreature(c.c) || !/クリーチャー/.test(w)) /* Q&A 33704：「進化ではないドラゴン」はクリーチャーとは限らない */ && !isEvo(c.c) && new RegExp(w).test(words(c.c)), n);
      const rest = all.filter((i) => !hits.includes(i));
      api.change(`効果：山札の上から${all.length}枚をめくる（${all.map((i) => nm(s1, i)).join("")}）。進化ではない${w}${hits.length}体を出し、残りを${x.op === "ryuso" ? "山札に戻してシャッフル" : "墓地に置く"}`, (s) => {
        revPut(s, all, hits, api);
        if (x.op === "ryuso") s.z.deck = sh(s.z.deck);
        else rest.forEach((i) => api.place(s, i, "grave"));
      });
      return hits.map((i) => api.effFor(i, "creature")).filter(Boolean);
    }
    case "aurame": {
      const au = s0.z.battle.filter((id) => /オーラ/.test(s0.cards[id].c.t || "") && s0.cards[id].aura !== x.src);
      if (!au.length || !s0.z.battle.includes(x.src)) return flash("付けられるオーラがありません");
      return api.insert([{ k: "pick", from: "battle", n: au.length, upTo: true, may: true, to: "sel", f: {}, only: au, cond: "このクリーチャーに付けるオーラ" }, { k: "fxc7", op: "aurame2", ifPrev: true, text: "選んだオーラをこのクリーチャーに付ける" }]);
    }
    case "aurame2": {
      const au = moved.filter((id) => s0.z.battle.includes(id));
      if (!au.length || !s0.z.battle.includes(x.src)) return [];
      api.change(`効果：${au.map((id) => nm(s0, id)).join("")}を${nm(s0, x.src)}に付ける`, (s) => au.forEach((id) => (s.cards[id] = { ...s.cards[id], aura: x.src })));
      return [];
    }
    case "sameraceevo": {
      const id = moved.find((i) => s0.z.hand.includes(i));
      if (id == null) return [];
      const c = s0.cards[id].c;
      const myR = new Set((((s0.cards[x.src] || {}).c || {}).r || []));
      const ok = isEvo(c) && api.isCreature(c) && (c.r || []).some((r) => myR.has(r));
      if (!ok) return flash(`${nm(s0, id)}はこのクリーチャーと同じ種族を持つ進化クリーチャーではないので、出せません`);
      return api.insert([{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: {}, only: [id], cond: nm(s0, id) }]);
    }
    case "lookdown": {
      const ids = s0.lookFrom === "deck" ? s0.z.look.slice() : [];
      if (!ids.length) return [];
      api.change(`効果：めくったカードを裏向きにしてマナゾーンに置く`, (s) => {
        ids.forEach((id) => api.place(s, id, "mana", { faceDown: true }));
        s.lookFrom = null;
      });
      return [];
    }
    default:
      return [];
  }
}

// Vチャロン：手札をすべて山札の下に置いて同じ枚数を引き、シールドをすべて山札の下に置いて同じ枚数をシールド化する
function vcharonDo(s0, api, by) {
  const h = s0.z.hand.slice();
  const sd = s0.z.shield.slice();
  api.change(`${by}：手札${h.length}枚を山札の下に置いて${h.length}枚引き、シールド${sd.length}つを山札の下に置いて${sd.length}枚をシールド化する`, (s) => {
    h.forEach((id) => api.place(s, id, "deck", { bottom: true }));
    for (let i = 0; i < h.length && s.z.deck.length; i++) api.place(s, s.z.deck[0], "hand");
    sd.forEach((id) => s.z.shield.includes(id) && api.place(s, id, "deck", { bottom: true }));
    for (let i = 0; i < sd.length && s.z.deck.length; i++) api.place(s, s.z.deck[0], "shield");
  });
}
// ワープ・ライフル：クロスギアと、それとクロスしていたクリーチャーを手札へ
function warpDo(s0, api, g, by) {
  const host = s0.cards[g].cross;
  const ids = [g, ...(host != null && s0.z.battle.includes(host) ? [host] : [])];
  api.change(`${by}：${ids.map((id) => nm(s0, id)).join("")}を手札に戻す`, (s) => ids.forEach((id) => s.z.battle.includes(id) && api.place(s, id, "hand")));
}
// 選ばれたカードの持ち主が山札をめくる（イセカイ・プログラム・幻影 ミスキュー・水晶転生）
function ownRevDo(s0, api, how, cost, by, movedId) {
  if (how === "isekai") {
    const { hits, all } = revealUntil(s0.z.deck, s0.cards, (c) => api.isCreature(c.c) && costN(c.c) < cost, 1);
    api.change(`${by}：コスト${cost}より小さいクリーチャーが出るまで山札をめくる（${all.map((i) => nm(s0, i)).join("")}）${hits.length ? `。${nm(s0, hits[0])}を出し、山札をシャッフル` : "。出なかったので山札をシャッフル"}`, (s) => {
      revPut(s, all, hits, api);
      s.z.deck = sh(s.z.deck);
    });
    return hits.map((i) => api.effFor(i, "creature")).filter(Boolean);
  }
  // 水晶転生：選ばれたカードを山札に加えてシャッフル（自分のカードは pick で山札の上に置いた）
  if (how === "suisho" || how === "miskew") {
    api.change(`${by}：山札をシャッフルする`, (s) => {
      if (how === "suisho" && movedId != null && s.z.deck.includes(movedId)) s.cards[movedId] = { ...s.cards[movedId], up: false };
      s.z.deck = sh(s.z.deck);
    });
  }
  const s2 = api.live();
  const top = s2.z.deck[0];
  if (top == null) return api.flash("山札がありません", 3000), [];
  const c = s2.cards[top].c;
  if (how === "suisho") {
    const el = api.isCreature(c) || /クロスギア|ウエポン|フォートレス|フィールド|タマシード|オーラ|城|ドラグハート|クリーチャー/.test(c.t || "") && !/呪文/.test(c.t || "");
    api.change(`${by}：山札の上の${nm(s2, top)}を表向きにする。${el ? "エレメントなので出す" : "エレメントではないので山札の下に置く"}`, (s) => api.place(s, top, el ? "battle" : "deck", el ? {} : { bottom: true }));
    return el ? [api.effFor(top, "creature")].filter(Boolean) : [];
  }
  // ミスキュー：クリーチャーなら出してもよい
  api.change(`${by}：山札の上の${nm(s2, top)}を表向きにする`, (s) => {
    api.place(s, top, "look");
    s.lookFrom = "deck";
    s.cards[top] = { ...s.cards[top], up: true };
  });
  return [
    api.mkEff(null, by.replace(/^相手の《|》$/g, "") || "効果", [
      ...(api.isCreature(c) ? [{ k: "pick", from: "look", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: {}, only: [top], cond: `${nm(s2, top)}（出してもよい）` }] : []),
      { k: "rest", to: "deck", bottom: false, shuffle: false },
    ], "oppfx"),
  ];
}

// ---------- 受ける側（相手のカードの効果） ----------
// api：{ s0, change, place, flash, queue, mkEff, effFor, isCreature, live }
export function fxc7Recv(m, api) {
  const s0 = api.s0;
  const by = m.by ? `相手の《${m.by}》` : "相手の効果";
  const zone = s0.z[m.zone] || [];
  const ids = (m.idx || []).map((i, j) => (m.names && m.names[j] && (!s0.cards[zone[i]] || s0.cards[zone[i]].n !== m.names[j]) ? zone.find((id) => s0.cards[id].n === m.names[j]) : zone[i])).filter((id) => id != null && s0.cards[id]).concat(m.zone === "battle" && m.und ? qa6UndIds(s0, m.und) : []); // 12-25：下のカード
  const fl = (t) => api.flash(`${by}の効果：${t}`, 4000);
  switch (m.rop) {
    case "fadeckat": deckAtRecv(m, api, ids[0], by); return []; // 全カード点検 fa：終葬 5.S.D.
    case "fashow": faShowRecv(m); return [];
    case "fadisc": faDiscRecv(m, api, by); return [];
    case "hdord": ordRecvHD(m, api); return []; // 全カード点検 hd：ガード・ビジョン
    case "faans": faAnsRecv(m); return []; // 全カード点検 fa：相手が選んだ答え
    case "flipup": {
      const tg = ids.filter((id) => s0.z.shield.includes(id) && s0.cards[id].up === false);
      if (!tg.length) return fl("表向きにするシールドがありませんでした");
      api.change(`${by}の効果：シールド${tg.map((id) => nm(s0, id)).join("")}を表向きにする`, (s) => tg.forEach((id) => (s.cards[id] = { ...s.cards[id], up: true })));
      return fl("シールドが表向きになりました");
    }
    case "underhand": {
      const id = ids.find((i) => s0.z.battle.includes(i));
      const un = id != null ? (s0.cards[id].under || []).slice() : [];
      if (!un.length) return fl("下にカードがありませんでした");
      api.change(`${by}の効果：${nm(s0, id)}の下のカード${un.length}枚を手札に戻す`, (s) => un.forEach((u) => api.place(s, u, "hand")));
      return fl(`${nm(s0, id)}の下のカードが手札に戻りました`);
    }
    case "warp": {
      const g = ids.find((i) => s0.z.battle.includes(i));
      if (g == null) return fl("対象がありませんでした");
      warpDo(s0, api, g, `${by}の効果`);
      return fl("クロスギアとクロスしていたクリーチャーが手札に戻りました");
    }
    case "vcharon":
      vcharonDo(s0, api, `${by}の効果`);
      return fl("手札とシールドを入れ直しました");
    case "topbot": {
      const tb = ids.filter((i) => s0.z.battle.includes(i));
      if (tb.length > 1) return api.queue(tb.map((id1) => api.mkEff(null, m.by || "相手のカード", [{ k: "modes", n: 1, text: `${nm(s0, id1)}を山札の上か下に置く（選ぶ）`, options: [{ text: "山札の上に置く", steps: [{ k: "all", from: "battle", to: "deck", bottom: false, may: false, f: {}, only: [id1], cond: nm(s0, id1) }] }, { text: "山札の下に置く", steps: [{ k: "all", from: "battle", to: "deck", bottom: true, may: false, f: {}, only: [id1], cond: nm(s0, id1) }] }] }], "oppfx"))); // 315：2体以上（頻波羅 ビリヤ棒ドッド）
      const id = tb[0];
      if (id == null) return fl("対象がありませんでした");
      const pk = (bottom) => [{ k: "all", from: "battle", to: "deck", bottom, may: false, f: {}, only: [id], cond: nm(s0, id) }];
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "modes", n: 1, text: `${nm(s0, id)}を山札の上か下に置く（選ぶ）`, options: [{ text: "山札の上に置く", steps: pk(false) }, { text: "山札の下に置く", steps: pk(true) }] }], "oppfx")]);
    }
    case "fldflip": { // 並列 H：自分の《殿堂王来空間》を裏返す（相手がマナゾーンにカードを置き、[無色(2)]を支払った）
      const f = s0.z.battle.find((id) => s0.cards[id] && s0.cards[id].n === m.nm);
      const nc = m.to && api.oppCard ? api.oppCard(m.to) : null;
      if (f == null || !nc) return fl(`《${m.nm}》を裏返せませんでした（手で裏返してください）`);
      api.change(`${by}の効果：《${m.nm}》を《${nc.n}》側に裏返す`, (s) => void (s.cards[f] = { ...s.cards[f], n: nc.n, c: nc, flipFrom: { n: s.cards[f].n, c: s.cards[f].c } }));
      return [];
    }
    case "namehand": { // 並列 H：名前のカードを墓地から手札へ（相手のミラクルスターが唱えなかった、自分のシールドの呪文）
      const g = s0.z.grave.find((id) => s0.cards[id] && s0.cards[id].n === m.nm);
      if (g == null) return fl(`墓地に《${m.nm}》がありませんでした`);
      api.change(`${by}の効果：唱えなかった《${m.nm}》を墓地から手札に加える`, (s) => api.place(s, g, "hand"));
      if (api.shHand) api.shHand([g]); // Q&A 34401：シールドから手札に加えるので「S・トリガー」を使える
      return [];
    }
    case "manaput": { // 全カード点検 fa：相手がマナゾーンから唱えた自分のツインパクトを、エレメント側で出す（ミノガミ＆オウ禍武斗）
      const g = s0.z.mana.find((id) => s0.cards[id] && s0.cards[id].n === m.nm);
      if (g == null) return fl(`マナゾーンに《${m.nm}》がありませんでした`);
      api.change(`${by}の効果：唱えられた《${m.nm}》のエレメント側を出す`, (s) => api.place(s, g, "battle"));
      return [api.effFor(g, "creature")].filter(Boolean);
    }
    case "namebot": { // 333：名前のカードを墓地から山札の下へ（相手が唱えた、自分の呪文）
      const g = s0.z.grave.find((id) => s0.cards[id] && s0.cards[id].n === m.nm);
      if (g == null) return fl(`墓地に《${m.nm}》がありませんでした`);
      api.change(`${by}の効果：《${m.nm}》を墓地から山札の下に置く`, (s) => api.place(s, g, "deck", { bottom: true }));
      return [];
    }
    case "steps": // 311：相手のカードの効果を、自分の盤面で自分が選んで動かす
      if (!Array.isArray(m.steps) || !m.steps.length) return fl("動かすものがありませんでした");
      return api.queue([api.mkEff(null, m.by || "相手のカード", m.steps, "oppfx")]);
    case "revput": {
      const d = s0.z.deck;
      const i = d.findIndex((id) => { const c = s0.cards[id].c || {}; return /クリーチャー/.test(c.t || "") && !/進化/.test(c.t || ""); });
      const shown = i < 0 ? d.slice() : d.slice(0, i);
      const hit = i < 0 ? null : d[i];
      api.change(`${by}の効果：山札の上から${shown.length + (hit != null ? 1 : 0)}枚を表向きにし、${hit != null ? `${nm(s0, hit)}を出す` : "クリーチャーは出なかった"}（残りは山札の下）`, (s) => {
        if (hit != null) api.place(s, hit, "battle");
        shown.forEach((id) => api.place(s, id, "deck", { bottom: true }));
      });
      return hit != null ? api.queue([api.effFor(hit, "creature")].filter(Boolean)) : [];
    } // 282
    case "discmin":
    case "discmax": {
      const h = s0.z.hand.slice();
      if (!h.length) return fl("手札がありません");
      const cs = h.map((i) => costN(s0.cards[i].c));
      const want = m.rop === "discmax" ? Math.max(...cs) : Math.min(...cs);
      const cand = h.filter((i, j) => cs[j] === want);
      const pick = cand[Math.floor(Math.random() * cand.length)];
      api.change(`${by}の効果：手札の《${s0.cards[pick].n}》（コスト${want}）を捨てる`, (s) => api.place(s, pick, "grave"));
      return fl(`《${s0.cards[pick].n}》を捨てました`);
    } // 292
    case "mill2": {
      const n = Math.max(0, s0.z.deck.length - 2);
      if (!n) return fl("山札は2枚以下なので、そのまま");
      api.change(`${by}の効果：山札の一番下の2枚を残して、${n}枚を墓地に置く`, (s) => s.z.deck.slice(0, n).forEach((i) => api.place(s, i, "grave")));
      return fl(`山札の${n}枚が墓地に置かれました`);
    } // 281
    case "botput": {
      const b = s0.z.deck[s0.z.deck.length - 1];
      if (b == null) return fl("山札がありません");
      const c = s0.cards[b].c || {};
      const ok = /クリーチャー/.test(c.t || "") && !/進化/.test(c.t || "");
      api.flash(`${by}の効果：山札の一番下は《${s0.cards[b].n}》`, 4000);
      if (!ok) return [];
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "modes", n: 1, text: `山札の一番下の《${s0.cards[b].n}》をバトルゾーンに出すか選ぶ`, options: [{ text: "出す", steps: [{ k: "all", from: "deck", to: "battle", bottom: false, may: false, f: {}, only: [b], cond: nm(s0, b) }] }, { text: "出さない", steps: [] }] }], "oppfx")]);
    } // 281
    case "manacmp": {
      const k = s0.z.mana.length;
      const tg = s0.z.battle.filter((i) => s0.cards[i].up !== false && s0.cards[i].c && /クリーチャー/.test(s0.cards[i].c.t || "") && costN(s0.cards[i].c) > k);
      if (!tg.length) return fl(`マナ${k}枚より大きいコストのクリーチャーはありませんでした`);
      api.change(`${by}の効果：マナ${k}枚より大きいコストの${tg.map((i) => nm(s0, i)).join("")}を手札に戻す`, (s) => tg.forEach((i) => api.place(s, i, "hand")));
      return fl(`${tg.length}体が手札に戻りました`);
    } // 280
    case "keep1mana": {
      const cr = s0.z.battle.filter((i) => s0.cards[i].up !== false && s0.cards[i].c && /クリーチャー/.test(s0.cards[i].c.t || ""));
      if (cr.length <= 1) return fl("クリーチャーは1体以下なので、そのまま");
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "keep", rest: "mana", only: cr, f: { type: "クリーチャー" }, cond: "残すクリーチャー（ほかはマナゾーンへ）" }], "oppfx")]);
    } // 278
    case "split3": {
      const tg = ids.filter((i) => s0.z.battle.includes(i)).slice(0, 3);
      if (!tg.length) return fl("対象がありませんでした");
      const D = [["shield", "シールド化"], ["mana", "マナゾーン"], ["hand", "手札"]];
      const perms = [];
      const rec = (i, used, acc) => { if (i === tg.length) return perms.push(acc); D.forEach((d, j) => !used.includes(j) && rec(i + 1, [...used, j], [...acc, d])); };
      rec(0, [], []);
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "modes", n: 1, text: "選ばれたクリーチャーをどこに置くか振り分ける", options: perms.map((p) => ({ text: tg.map((id, i) => `${nm(s0, id)}→${p[i][1]}`).join("・"), steps: tg.map((id, i) => ({ k: "all", from: "battle", to: p[i][0], bottom: false, may: false, f: {}, only: [id], cond: nm(s0, id) })) })) }], "oppfx")]);
    } // 285
    case "split2m": {
      const two = ids.filter((i) => s0.z.mana.includes(i)).slice(0, 2);
      if (!two.length) return fl("対象がありませんでした");
      const mv = (id, to) => ({ k: "all", from: "mana", to, bottom: false, may: false, f: {}, only: [id], cond: nm(s0, id) });
      if (two.length === 1) return api.queue([api.mkEff(null, m.by || "相手のカード", [mv(two[0], "hand")], "oppfx")]);
      const opt = (h, g) => ({ text: `${nm(s0, h)}を手札に戻し、${nm(s0, g)}を墓地に置く`, steps: [mv(h, "hand"), mv(g, "grave")] });
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "modes", n: 1, text: "選ばれたマナのカード2枚のうち、どちらを手札に戻すか選ぶ（もう1枚は墓地へ）", options: [opt(two[0], two[1]), opt(two[1], two[0])] }], "oppfx")]);
    } // 277
    case "split2": {
      const two = ids.filter((i) => s0.z.battle.includes(i)).slice(0, 2);
      if (!two.length) return fl("対象がありませんでした");
      if (two.length === 1) return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "all", from: "battle", to: "grave", bottom: false, may: false, f: {}, only: two, cond: nm(s0, two[0]) }], "oppfx")]);
      const opt = (d, h) => ({ text: `${nm(s0, d)}を破壊し、${nm(s0, h)}を手札に戻す`, steps: [{ k: "all", from: "battle", to: "grave", bottom: false, may: false, f: {}, only: [d], cond: nm(s0, d) }, { k: "all", from: "battle", to: "hand", bottom: false, may: false, f: {}, only: [h], cond: nm(s0, h) }] });
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "modes", n: 1, text: "選ばれた2体のうち、どちらを破壊するか選ぶ（もう1体は手札へ）", options: [opt(two[0], two[1]), opt(two[1], two[0])] }], "oppfx")]);
    } // 277
    case "choose2": {
      const id = ids[0]; // 12-25：クリーチャーの下のカードも（ウェイブの伝説）
      if (id == null) return fl("対象がありませんでした");
      const ZJ = { mana: "マナゾーンに置く", hand: "手札に戻す", grave: "墓地に置く", deck: "山札の上に置く" };
      const tos = m.tos || ["mana", "hand"];
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "modes", n: 1, text: `${nm(s0, id)}をどうするか選ぶ`, options: tos.map((t) => ({ text: ZJ[t] || t, steps: [{ k: "all", cl: 1, from: "battle", to: t, bottom: false, may: false, f: {}, only: [id], cond: nm(s0, id) }] })) }], "oppfx")]);
    } // 283
    case "destTop": {
      const id = ids.find((i) => s0.z.battle.includes(i));
      if (id == null) return fl("対象がありませんでした");
      const mv = (to) => [{ k: "all", from: "battle", to, bottom: false, may: false, f: {}, only: [id], cond: nm(s0, id) }];
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "modes", n: 1, text: `${nm(s0, id)}を破壊するか、山札の上に置く（選ぶ）`, options: [{ text: "破壊する", steps: mv("grave") }, { text: "山札の上に置く", steps: mv("deck") }] }], "oppfx")]);
    } // 276
    case "zput": { // 360：相手が選んだ自分のマナゾーン（墓地）のクリーチャーを出す（獰猛なる大地・父なる大地・寄成ギョウ）
      const id = ids.find((i) => s0.z.mana.includes(i) || s0.z.grave.includes(i));
      if (id == null) return fl("対象がありませんでした");
      api.change(`${by}の効果：${nm(s0, id)}を出す`, (s) => api.place(s, id, "battle", { tap: !!m.tap }));
      return;
    }
    case "anymana": {
      const id = ids.find((i) => s0.z.mana.includes(i));
      if (id == null) return fl("対象がありませんでした");
      api.change(`${by}の効果：マナゾーンの${nm(s0, id)}を出し、山札の上から1枚をマナゾーンに置く`, (s) => {
        api.place(s, id, "battle");
        if (s.z.deck.length) api.place(s, s.z.deck[0], "mana");
      });
      return api.queue([api.effFor(id, "creature")].filter(Boolean));
    }
    case "ownrev":
      return api.queue(ownRevDo(s0, api, m.how, m.cost || 0, `${by}の効果`) || []);
    case "cocoaput": { // 12-27：《恋葉ココア》相手の手札から選ばれたクリーチャーを、出すかは持ち主が決める
      const id = ids.find((i) => s0.z.hand.includes(i));
      if (id == null) return fl("選ばれたカードがありませんでした");
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: {}, only: [id], cond: nm(s0, id) }], "oppfx")]);
    }
    case "fanswer": {
      const id = ids.find((i) => s0.z.hand.includes(i));
      if (id == null) return fl("選ばれたカードがありませんでした");
      const rest = s0.z.hand.filter((i) => i !== id);
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "modes", n: 1, text: `${nm(s0, id)}を捨てるか、残りの手札${rest.length}枚をすべて捨てるか選ぶ`, options: [
        { text: `${nm(s0, id)}を捨てる`, steps: [{ k: "all", from: "hand", to: "grave", bottom: false, may: false, f: {}, only: [id], cond: nm(s0, id) }] },
        { text: `捨てずに、残りの手札${rest.length}枚を捨てる`, steps: rest.length ? [{ k: "all", from: "hand", to: "grave", bottom: false, may: false, f: {}, only: rest, cond: "残りの手札" }] : [] },
      ] }], "oppfx")]);
    }
    default:
      return fl(m.text || "");
  }
}
// Q&A 40401：表向きにした山札のカードは、出す間の「EXライフ」などでシールドに置かれない（表向きのカードは山札から分けておき、出した後に戻す）
function revPut(s, all, hits, api) {
  const rest = all.filter((i) => !hits.includes(i));
  s.z.deck = s.z.deck.filter((i) => !all.includes(i));
  hits.forEach((i) => ((s.z.deck = [i, ...s.z.deck]), api.place(s, i, "battle")));
  s.z.deck = [...rest, ...s.z.deck];
}
