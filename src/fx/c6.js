// 追加の文の読み取り（担当 c・5回目）
// normC6：cleanText の最後（normC5 の中）で、読める書き方に言いかえる
// extra_c6：本体で「手で処理」になった文を手順にする（extra_c5 から呼ぶ）
// fxc6Run：{ k: "fxc6", op } の手順を一人回し・対戦で実行する（SoloPlay.jsx の runStep から呼ぶ）
import { isMultiCard } from "./twin.js"; // 担当 twin
import { parseFace } from "../effects.js";
import { normC7, extra_c7 } from "./c7.js";

const body = (t) => parseFace(t.endsWith("。") ? t : t + "。", "spell").steps || [];
const hasMan = (st) => JSON.stringify(st || []).includes('"k":"manual"');
const nm = (s0, id) => `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`;
const nameOf = (o) => (o && typeof o === "object" ? o.n : o) || "";

// ---------- 言いかえ ----------
export function normC6(t) {
  let s = normC7(String(t || "")); // 担当 c（6回目）の言いかえ
  // 「バトルゾーンにある進化ではないクリーチャー1体またはリンクしていないゴッドを1体選び、〜」（スクスク・パニャ）
  // → リンクしていないゴッドも進化ではないクリーチャーなので、進化ではないクリーチャーを1体
  s = s.replace(/(?:バトルゾーンにある)?進化ではないクリーチャー1体またはリンクしていないゴッドを1体選び、/g, "進化ではないクリーチャーを1体選び、");
  // 「タップしているクリーチャーとアンタップしているクリーチャーを最大1体ずつ選び、持ち主の手札に戻す」（♪言葉すら もう必要ない）→ 2つの文に
  s = s.replace(/タップしているクリーチャーとアンタップしているクリーチャーを最大1体ずつ選び、持ち主の手札に戻す。/g, "タップしているクリーチャーを1体まで選び、持ち主の手札に戻す。アンタップしているクリーチャーを1体まで選び、持ち主の手札に戻す。");
  // 「クリーチャーをさらに2体まで選び、持ち主の手札に戻す」（謎帥の艦隊のマナ武装）
  s = s.replace(/クリーチャーをさらに(\d+)体(まで)?選び、/g, "クリーチャーを$1体$2選び、");
  // 「それがクリーチャー、デュエリスト、または名前に《ホール》とあるカードなら、 表向きにし、手札に加えてもよい」（次元戴冠プリンプリン）
  s = s.replace(/それがクリーチャー、デュエリスト、または名前に《([^》]+)》とあるカードなら、\s*表向きにし、/g, "それがクリーチャーまたはデュエリストまたは名前に《$1》とあるカードなら、");
  // 「バトルゾーンまたはいずれかのシールドゾーンにある裏向きのカードを1枚選び、見てもよい」（黒目龍竜）→ シールドを1つ見る（バトルゾーンの裏向きのカードは手で。仮）
  s = s.replace(/バトルゾーンまたはいずれかのシールドゾーンにある裏向きのカードを1枚選び、見てもよい。/g, "シールドを1つ見てもよい。");
  // 「プレイヤー1人の山札の上から1枚目を見る。それを持ち主の墓地に置いてもよい」（禁術のカルマ カレイル）→ ホーンテッド・チョイスの書き方
  s = s.replace(/プレイヤー1人の山札の上から1枚目を見る。それを持ち主の墓地に置いてもよい。/g, "いずれかのプレイヤーの山札の上から1枚目を見る。そのカードを持ち主の墓地に置いてもよい。");
  // 「プレイヤーを2人選ぶ。それらのプレイヤーは〜」（偽衒学者の交渉）：2人対戦では両方のプレイヤー
  s = s.replace(/プレイヤーを2人選ぶ。それらのプレイヤーは/g, "各プレイヤーは");
  // 「バトルゾーンにある自分のハンターを数える。その数以下のコストを持つ相手のクリーチャーを1体破壊する」（友情の炎獄ゲット）
  s = s.replace(/バトルゾーンにある自分の([^、。\n]{1,20}?)を数える。その数以下のコストを持つ(相手の[^、。\n]{1,20}?)を(\d+)体破壊する。/g, "自分の$1の数以下のコストを持つ$2を$3体破壊する。");
  // 「バトルゾーンにある自分のクリーチャー1体は、このターン、アンタップされているクリーチャーを攻撃でき、パワーが+2000される」（スピア・ルピア）
  s = s.replace(/バトルゾーンにある自分のクリーチャー1体は、このターン、アンタップされているクリーチャーを攻撃でき、パワーが\+(\d+)される。/g, "自分のクリーチャーを1体選ぶ。このターン、そのクリーチャーのパワーを+$1し、アンタップしているクリーチャーを攻撃できる。");
  // 条件の文が先に分けられないように、まとめて印にする（extra_c6 で読む）
  //   プリズム・ブレイン：「カードを2枚引き、そのカードを見せる。その中に1枚でも多色カードがあれば、さらに1枚引く」
  s = s.replace(/カードを2枚引き、そのカードを見せる。その中に1枚でも多色カードがあれば、さらに1枚引く。/g, "【C6:PRISM】。");
  //   天使と悪魔の墳墓：「バトルゾーン（マナゾーン）に同じ名前のクリーチャー（カード）が2体（枚）以上あれば、それらをすべて破壊する（持ち主の墓地に置く）」
  s = s.replace(/(バトルゾーン|マナゾーン)に同じ名前の(?:クリーチャー|カード)が2(?:体|枚)以上あれば、それらをすべて(?:破壊する|持ち主の墓地に置く)。/g, (m0, z) => `【C6:SAME:${z === "マナゾーン" ? "mana" : "battle"}】。`);
  //   リベンギオス・ドラグーン：シールドの多いほう（同じなら両方）がシールドを1つ墓地へ
  s = s.replace(/シールドを多く持っている方のプレイヤーは自分自身のシールドを1枚選び、墓地に置く。両プレイヤーのシールドが同じ枚数であれば、それぞれが自分自身のシールドを1枚ずつ選び、持ち主の墓地に置く。/g, "【C6:SHCMP】。");
  // 「「〜。」を与える」：かぎかっこの中の「。」で文が切れないように
  s = s.replace(/。」/g, "」");
  //   神滅旋竜バルガアサルト：「そのクリーチャーに「スピードアタッカー」と「このターンの終了時、このクリーチャーを破壊する」を与える」→ 与えるのはスピードアタッカーで、ターンの終わりに破壊
  s = s.replace(/(その|この)ターン、そのクリーチャーに「スピードアタッカー」と「この(?:ターンの終了時|ターンの終わり)、このクリーチャーを破壊する」を与える。/g, "$1ターン、そのクリーチャーに「スピードアタッカー」を与える。このターンの終わりに、そのクリーチャーを破壊する。");
  //   「そのクリーチャーはこのターン、「スピードアタッカー」と「このターンの終了時、このクリーチャーを破壊する」を得る」（ライトニングエルドラゴ）
  s = s.replace(/そのクリーチャーはこのターン、「スピードアタッカー」と「この(?:ターンの終了時|ターンの終わり)、このクリーチャーを破壊する」を得る。/g, "このターン、そのクリーチャーに「スピードアタッカー」を与える。このターンの終わりに、そのクリーチャーを破壊する。");
  // どちらのプレイヤーのクリーチャーでもよい「選ぶ。〜、そのクリーチャーのパワーは+N され、相手プレイヤーを攻撃できない」（決闘準備完了・The スタミナ漢）
  //   → 【C6:SELG:数:まで:他の:期間:パワー】（extra_c6 で、自分のクリーチャー／相手のクリーチャーを選ぶ）
  s = s.replace(/(^|[。\n]|時、)(?:バトルゾーンにある)?(他の)?クリーチャー(?:を)?(\d+)体(まで)?を?選(ぶ|んでもよい)。(このターン|次の自分のターン(?:のはじめ|開始時)まで)、そのクリーチャー(?:は|の)パワー(?:は|を)\+(\d+)され、相手プレイヤーを攻撃できない。/g, (m0, a, oth, n, upto, may, until, pw) => `${a}【C6:SELG:${n}:${upto || may === "んでもよい" ? 1 : 0}:${oth ? 1 : 0}:${until === "このターン" ? "turn" : "mystart"}:${pw}】。`);
  // 「その持ち主は、カードを1枚引く」：選んだクリーチャー（タマシード）の持ち主が引く（由緒正しき独弾 パルサー・コーライルの海幻・最終兵ッキー）
  //   「クリーチャーを1体選び、持ち主の超次元ゾーンに置いてもよい。その持ち主は、カードを1枚引く」
  s = s.replace(/クリーチャーを1体選び、持ち主の超次元ゾーンに置いてもよい。その持ち主は、カードを1枚引く。/g, "【C6:OWN:hyper:0:1:クリーチャー】。【C6:ODRAW】。");
  //   「クリーチャーまたはタマシードを1つ選ぶ。その持ち主は、それを山札の下に置き、カードを1枚引く」
  s = s.replace(/クリーチャーまたはタマシードを1つ選ぶ。その持ち主は、それを山札の下に置き、カードを1枚引く。/g, "【C6:OWN:deck:1:0:クリーチャーまたはタマシード】。【C6:ODRAW】。");
  //   「バトルゾーンにある他のクリーチャーを1体選んでもよい。そうしたら、そのクリーチャーの持ち主はそれを自身の山札の一番下に置き、カードを1枚引く。その後、選んだクリーチャー以下のコストを持つクリーチャーを1体、その持ち主は自身の手札からバトルゾーンに出してもよい」
  s = s.replace(/バトルゾーンにある他のクリーチャーを1体選んでもよい。そうしたら、そのクリーチャーの持ち主はそれを自身の山札の一番下に置き、カードを1枚引く。その後、選んだクリーチャー以下のコストを持つクリーチャーを1体、その持ち主は自身の手札からバトルゾーンに出してもよい。/g, "【C6:OWN:deck:1:1:他のクリーチャー】。【C6:ODRAW】。【C6:OPUT】。");
  // 「バトルゾーンにある自分のアーク・セラフィム1体につき相手のクリーチャーを1体選んでもよい。その後、選んだクリーチャーをすべてタップする」（秘護精サルード）
  s = s.replace(/(?:バトルゾーンにある)?自分の([^、。\n]{1,20}?)1体につき、?相手のクリーチャーを1体選んでもよい。その後、選んだクリーチャーをすべてタップする。/g, "自分の$11体につき、相手のクリーチャーを1体選び、タップしてもよい。");
  // 「バトルゾーンにある自分のゴッドを数える。自分の山札の上から、その数と同じ枚数のカードを、新しいシールドとしてシールドゾーンに加える」（ゴッド・ブリンガー）
  s = s.replace(/バトルゾーンにある自分の([^、。\n]{1,20}?)を数える。自分の山札の上から、その数と同じ枚数のカードを、新しいシールドとしてシールドゾーンに加える。/g, "自分の$11体につき、自分の山札の上から1枚目を新しいシールドとしてシールドゾーンに置く。");
  //   続く「その後、自分のシールドをすべて見る。その中から好きな数のゴッドを選び、バトルゾーンに出してもよい」→ シールドからゴッドを好きな数出す
  s = s.replace(/その後、自分のシールドをすべて見る。その中から好きな数の(ゴッド)を選び、バトルゾーンに出してもよい。/g, "【C6:SHPUT:$1】。");
  // 「その後、自分のシールドゾーンに表向きである「シールド・ゴー」を持つカード1枚につき相手の手札を1枚見ないで選び、捨てさせる」（魂の道しるべ）
  s = s.replace(/(その後、)?自分のシールドゾーンに表向きである「シールド・ゴー」を持つカード1枚につき相手の手札を1枚見ないで選び、捨てさせる。/g, "【C6:SGOHAND】。");
  // 「その後、自分のコスト7以下のクリーチャーを1体選んでもよい。そうしたら、それと同じ名前のジョーカーズを1体、自分のマナゾーンからバトルゾーンに出す」（名犬機 ワンコピー）
  s = s.replace(/(その後、)?自分のコスト(\d+)以下のクリーチャーを1体選んでもよい。そうしたら、それと同じ名前の([^、。\n]{1,12}?)を1体、自分のマナゾーンからバトルゾーンに出す。/g, "【C6:SAMEMANA:$2:$3】。");
  // 各プレイヤーが同じことをするもの（自分の分は自分で、相手の分は相手に送る）
  s = s.replace(/各プレイヤーは自分自身の手札を数え、それぞれの山札に戻してシャッフルし、戻した手札と同じ枚数のカードを引く。/g, "【C6:EACH:handcycle】。");
  s = s.replace(/各プレイヤーは、バトルゾーン、手札、シールドゾーン、墓地にある自身のカードをすべて山札に加えてシャッフルする。/g, "【C6:EACH:alldeck】。");
  s = s.replace(/各プレイヤーはバトルゾーンにある([^、。\n]{1,12}?)以外のクリーチャーをすべて自身の山札に加えてシャッフルし、こうして山札に加えたクリーチャー1体につき1枚カードを引く。/g, "【C6:EACH:decknot:$1】。");
  s = s.replace(/各プレイヤーはバトルゾーンと墓地にある自身のカードをすべて超次元ゾーンに置く。/g, "【C6:EACH:hyperbg】。");
  s = s.replace(/各プレイヤーは、自身のマナゾーンにあるカードの枚数以上のコストを持つクリーチャーをすべて、好きな順序で自身の山札の下に置く。/g, "【C6:EACH:manacost】。");
  // 「各プレイヤーのシールドを最大1つずつ選び、持ち主の墓地に置いてもよい。その後、こうしてシールドを選ばれたプレイヤーは、自身の山札の上から1枚目をシールド化する」（蓄明呪文「マブシコワ・チャージャー」）
  s = s.replace(/各プレイヤーのシールドを最大1つずつ選び、持ち主の墓地に置いてもよい。その後、こうしてシールドを選ばれたプレイヤーは、自身の山札の上から1枚目をシールド化する。/g, "【C6:SHSWAP】。");
  // 「プレイヤー1人のシールドをすべて見てもよい。その後、そのシールドを元に戻す」（アクア・スパイ）
  s = s.replace(/プレイヤー1人のシールドをすべて見てもよい。その後、そのシールドを元に戻す。/g, "【C6:SHVIEWALL】。");
  // 「文明をひとつ選ぶ。それ以外の文明を持つクリーチャーをすべてタップする」（紅蓮の守護者ラ・バル・プラトーン）→ 選んだ文明で読む（cdefer）
  s = s.replace(/(文明をひとつ選ぶ。)それ以外の文明を持つクリーチャーをすべてタップする。/g, "$1その文明以外の文明を持つクリーチャーをすべてタップする。");
  // キーワードの行（ここで「手で処理」にならないように消す。使う方法は別に読む）
  //   「ビビッドロー[水(1)]」（＜＞がない書き方）→＜ビビッドロー＞の行と同じ
  s = s.replace(/(^|\n)\s*ビビッドロー\[/g, "$1<ビビッドロー>[");
  //   呪文の「<ムゲンクライム>4」・「侵略ZERO:〜この呪文を自分の手札からコストを支払わずに唱えてもよい」・「ダブル・シンパシー:〜」：手札から唱える方法なので、唱えた時の効果ではない
  s = s.replace(/(^|\n)\s*<ムゲンクライム>\s*\d+\s*(?=\n|$)/g, "$1");
  s = s.replace(/(^|\n)\s*侵略ZERO[:：][^\n]*この呪文を自分の手札からコストを支払わずに唱えてもよい。(?=\n|$)/g, "$1");
  s = s.replace(/(^|\n)\s*ダブル・シンパシー[:：][^\n]*(?=\n|$)/g, "$1");
  return s.replace(/^\n+/, "").replace(/\n{2,}/g, "\n");
}

// ---------- 文の読み取り ----------
let busy = false;
let gidC6 = 8e8; // 「する／しない」の組の番号（本体・c5 の番号と重ならないように）
export function extra_c6(s0, ctx) {
  if (busy) return null;
  busy = true;
  try {
    return extraC6(String(s0 || "").trim().replace(/。$/, ""), ctx || {});
  } finally {
    busy = false;
  }
}
// eslint-disable-next-line no-unused-vars
function extraC6(s, ctx) {
  // 「バトルゾーンにある水と自然のクリーチャーをすべてアンタップしてもよい」（樹海の守護者リニー・ラファロ）→ するかを聞いて、水または自然のクリーチャーをすべてアンタップ
  {
    const m = s.match(/^(?:バトルゾーンにある)?((?:光|水|闇|火|自然)(?:と(?:光|水|闇|火|自然))+)のクリーチャーをすべて(アンタップ|タップ)してもよい$/);
    if (m) {
      const st = body(`${m[1].split("と").join("または")}のクリーチャーをすべて${m[2]}する`);
      if (st.length && !hasMan(st)) {
        const g = ++gidC6;
        return [{ k: "ask", neg: false, text: `${m[1]}のクリーチャーをすべて${m[2]}する`, g }, ...st.map((y) => ({ ...y, ig: g }))];
      }
    }
  }
  // 呪文の「自分のターンの終わりに、バトルゾーンにある自分のクリーチャーをすべてアンタップする」（ライト・ディフェンス）→ このターンの終わりに
  if (/^(?:自分の)?ターンの終わりに、(?:バトルゾーンにある)?自分のクリーチャーをすべてアンタップする$/.test(s)) return body("このターンの終わりに、自分のクリーチャーをすべてアンタップする");
  // 「カードを1枚、自分（いずれかのプレイヤー）の墓地から選び、持ち主の山札の一番上か一番下に置いてもよい」（悪臭怪人ゴキーン）→ 上か下かを選ぶ（相手の墓地のカードは手で。仮）
  if (/^カードを1枚、(?:自分|いずれかのプレイヤー)の墓地から選び、持ち主の山札の一番上か一番下に置いてもよい$/.test(s)) {
    const pk = (bottom) => [{ k: "pick", from: "grave", n: 1, upTo: false, may: true, to: "deck", bottom, tap: false, f: {}, cond: "カード" }];
    return [{ k: "modes", n: 1, text: "墓地のカードを1枚、山札の一番上か一番下に置く（任意）", options: [{ text: "山札の一番上に置く", steps: pk(false) }, { text: "山札の一番下に置く", steps: pk(true) }] }];
  }
  // 「プレイヤー1人の墓地にあるカードを2枚選び、好きな順序で持ち主の山札の下に置いてもよい」（タイフン＝フインタ）→ どちらの墓地かを選ぶ
  {
    const m = s.match(/^プレイヤー1人の墓地にあるカードを(\d+)枚選び、(?:好きな順序で)?持ち主の山札の(?:一番)?下に置いてもよい$/);
    if (m)
      return [{ k: "modes", n: 1, text: "どちらのプレイヤーの墓地から選ぶか選ぶ", options: [
        { text: "自分の墓地", steps: [{ k: "pick", from: "grave", n: +m[1], upTo: false, may: true, to: "deck", bottom: true, tap: false, f: {}, cond: "山札の下に置くカード" }] },
        { text: "相手の墓地", steps: [{ k: "oact", who: "me", zone: "grave", n: +m[1], upTo: false, may: true, to: "deck", bottom: true, f: {}, tapf: null, cond: "相手の墓地のカード", text: `相手の墓地にあるカードを${m[1]}枚選び、持ち主の山札の下に置く（選んだ順に下へ置く）` } /* 常在2：相手の画面で動かす。12-30：順番を決めるのは能力を使う側なので、持ち主の画面では聞かない。選ばなかった時は「そうしたら」の1枚は引かない */] },
      ] }];
  }
  // 【C6:PRISM】【C6:SAME:zone】【C6:SHCMP】（normC6 の印）
  if (s === "【C6:PRISM】") return [{ k: "fxc6", op: "prism", n: 2, text: "カードを2枚引いて見せる。多色カードがあれば、さらに1枚引く" }];
  {
    const m = s.match(/^【C6:SAME:(battle|mana)】$/);
    if (m) return [{ k: "fxc6", op: "samename", zone: m[1], text: `${m[1] === "mana" ? "マナゾーンに同じ名前のカードが2枚" : "バトルゾーンに同じ名前のクリーチャーが2体"}以上あれば、それらをすべて墓地へ` }];
  }
  // 【C6:SELG:数:まで:他の:期間:パワー】：自分のクリーチャーを選ぶ／相手のクリーチャーを選ぶ（2体以上なら1体ずつも）
  {
    const m = s.match(/^【C6:SELG:(\d+):(0|1):(0|1):(turn|mystart):(\d+)】$/);
    if (m) {
      const n = +m[1];
      const upTo = m[2] === "1";
      const until = m[4];
      const pw = +m[5];
      const when = until === "turn" ? "このターン" : "次の自分のターンのはじめまで";
      const text = `${when}、そのクリーチャーのパワーを+${pw}し、相手プレイヤーを攻撃できない`;
      const mine = (k) => [
        { k: "pick", from: "battle", n: k, upTo, may: upTo, to: "sel", f: { type: "クリーチャー", ...(m[3] === "1" ? { other: true } : {}) }, cond: `自分の${m[3] === "1" ? "他の" : ""}クリーチャー` },
        { k: "grant", target: "last", f: null, until, text, power: pw, kws: [], bplus: 0 },
      ];
      const theirs = (k) => [{ k: "oact", who: "me", zone: "battle", n: k, upTo, may: upTo, f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: `相手のクリーチャーを${k}体${upTo ? "まで" : ""}選び、${text}`, to: "tmp", power: pw, until, note: "相手プレイヤーを攻撃できない" }];
      const options = [{ text: `自分のクリーチャーを選ぶ`, steps: mine(n) }, { text: `相手のクリーチャーを選ぶ`, steps: theirs(n) }];
      if (n >= 2) options.push({ text: `自分と相手のクリーチャーを1体ずつ選ぶ`, steps: [...mine(1), ...theirs(1)] });
      return [{ k: "modes", n: 1, text: `どちらのクリーチャーを選ぶか（${when}、パワー+${pw}・相手プレイヤーを攻撃できない）`, options }];
    }
  }
  // 【C6:OWN:行き先:下:任意:条件】：どちらのクリーチャーでもよい（相手のクリーチャーを選んだら、持ち主の相手が引く：odraw）
  {
    const m = s.match(/^【C6:OWN:(hyper|deck):(0|1):(0|1):([^】]+)】$/);
    if (m) {
      const other = /^他の/.test(m[4]);
      const f = /タマシード/.test(m[4]) ? { any: [{ type: "クリーチャー" }, { word: "タマシード" }] } : { type: "クリーチャー", ...(other ? { other: true } : {}) };
      return [{ k: "pick", from: "battle", n: 1, upTo: false, may: m[3] === "1" /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, either: true, to: m[1], bottom: m[2] === "1", f, cond: m[4], odraw: 1 }];
    }
  }
  if (s === "【C6:ODRAW】") return [{ k: "fxc6", op: "ownerDraw", n: 1, text: "選んだカードの持ち主がカードを1枚引く（相手のカードなら相手が引く）" }];
  if (s === "【C6:OPUT】") return [{ k: "fxc6", op: "ownerPut", text: "選んだクリーチャー以下のコストのクリーチャーを1体、その持ち主が手札から出してもよい" }];
  // ラ・バル・プラトーン（選んだ文明が入った文）：その文明以外の文明を持つクリーチャー＝ほかの4つの文明のどれかを持つクリーチャー
  {
    const m = s.match(/^(光|水|闇|火|自然)の以外の文明を持つクリーチャーをすべてタップする$/);
    if (m) return body(`${["光", "水", "闇", "火", "自然"].filter((c) => c !== m[1]).join("または")}のクリーチャーをすべてタップする`);
  }
  {
    const m = s.match(/^【C6:SHPUT:([^】]+)】$/);
    if (m) return [{ k: "pick", from: "shield", n: 99, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: { word: m[1] }, cond: `${m[1]}（自分のシールドをすべて見て選ぶ）` }];
  }
  if (s === "【C6:SGOHAND】") return [{ k: "fxc6", op: "rep", cnt: "sgo", steps: body("相手の手札を1枚見ないで選び、捨てさせる"), text: "表向きの「シールド・ゴー」を持つ自分のシールド1つにつき、相手の手札を1枚見ないで選び、捨てさせる" }];
  {
    const m = s.match(/^【C6:SAMEMANA:(\d+):([^】]+)】$/);
    if (m)
      return [
        { k: "pick", from: "battle", n: 1, upTo: false, may: true, to: "sel", f: { type: "クリーチャー", max: +m[1] }, cond: `自分のコスト${m[1]}以下のクリーチャー` },
        { k: "fxc6", op: "sameMana", word: m[2], ifPrev: true, text: `選んだクリーチャーと同じ名前の${m[2]}を1体、マナゾーンからバトルゾーンに出す` },
      ];
  }
  {
    const m = s.match(/^【C6:EACH:(handcycle|alldeck|decknot|hyperbg|manacost)(?::([^】]+))?】$/);
    if (m) {
      const T = {
        handcycle: "自分の手札を数え、山札に戻してシャッフルし、戻した枚数だけカードを引く",
        alldeck: "バトルゾーン・手札・シールドゾーン・墓地の自分のカードをすべて山札に加えてシャッフルする",
        decknot: `バトルゾーンにある${m[2] || ""}以外の自分のクリーチャーをすべて山札に加えてシャッフルし、その数だけカードを引く`,
        hyperbg: "バトルゾーンと墓地にある自分のカードをすべて超次元ゾーンに置く",
        manacost: "自分のマナゾーンの枚数以上のコストを持つ自分のクリーチャーをすべて、山札の下に置く",
      };
      const st = { k: "fxc6", op: "each", what: m[1], word: m[2] || "", text: T[m[1]] };
      return [st, { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [st], f: {}, tapf: null, cond: "", text: `相手も同じく：${T[m[1]]}` }]; // 担当 常在2：相手の画面で同じ手順
    }
  }
  if (s === "【C6:SHSWAP】") {
    const mine = [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "墓地に置く自分のシールド" }, { k: "top", n: 1, up: false, tap: false, to: "shield", may: false }];
    const theirs = [
      { k: "oact", who: "me", zone: "shield", n: 1, upTo: false, may: false, to: "grave", f: {}, tapf: null, cond: "シールド", text: "相手のシールドを1つ選び、墓地に置く" },
      { k: "oact", who: "top", zone: "deck", n: 1, to: "shield", f: {}, text: "山札の上から1枚目をシールド化する" },
    ];
    return [{ k: "modes", n: 1, text: "シールドを墓地に置くプレイヤーを選ぶ（選ばれたプレイヤーは山札の上から1枚目をシールド化する）", options: [
      { text: "自分と相手のシールドを1つずつ", steps: [...mine, ...theirs] },
      { text: "自分のシールドだけ", steps: mine },
      { text: "相手のシールドだけ", steps: theirs },
      { text: "どちらも選ばない", steps: [] },
    ] }];
  }
  if (s === "【C6:SHVIEWALL】")
    return [{ k: "modes", n: 1, text: "どちらのプレイヤーのシールドをすべて見るか選ぶ（任意。見たら元に戻す）", options: [
      { text: "自分のシールドをすべて見る", steps: [{ k: "pick", from: "shield", n: 99, upTo: false, may: false, to: "view", f: {}, cond: "シールド" }] },
      { text: "相手のシールドをすべて見る", steps: [{ k: "oact", who: "me", zone: "shield", look: true, view: true, n: 0, to: "grave", f: {}, tapf: null, cond: "", text: "相手のシールドをすべて見る（元に戻す）" }] } /* 常在2：peek でシールドを見る */,
      { text: "見ない", steps: [] },
    ] }];
  if (s === "【C6:SHCMP】") return [{ k: "fxc6", op: "shcmp", text: "シールドが多いプレイヤー（同じ数なら両方）は、自分のシールドを1つ選んで墓地に置く" }];
  // 白騎士の聖霊王 ℵHEAVEN：「光ではないクリーチャーをすべて、表向きにシールド化する」
  {
    const m = s.match(/^(?:バトルゾーンにある)?(光|水|闇|火|自然)ではないクリーチャーをすべて、表向きにシールド化する$/);
    if (m) return [{ k: "fxc6", op: "allShieldUp", f: { notCiv: m[1], type: "クリーチャー" }, text: `${m[1]}ではないクリーチャーをすべて、表向きのシールドにする` }];
  }
  // 「それがドラゴンなら、このクリーチャーをクロスギア側に裏返す」（爆剣士グレンモルト剣）：裏返す
  if (/^このクリーチャーをクロスギア側に裏返す$/.test(s)) return [{ k: "flipself", may: false, untap: false, text: "このクリーチャーをクロスギア側に裏返す" }];
  // シャドーウェーブ・サイクロン：「バトルゾーン、またはいずれかのマナゾーンからカードを1枚選び、持ち主の手札に戻す」→ どこから選ぶかを選ぶ
  if (/^バトルゾーン、またはいずれかのマナゾーンからカードを1枚選び、持ち主の手札に戻す$/.test(s))
    return [{ k: "modes", n: 1, text: "どこからカードを1枚選んで持ち主の手札に戻すか選ぶ", options: [
      { text: "バトルゾーンのクリーチャー", steps: body("クリーチャーを1体選び、持ち主の手札に戻す") },
      { text: "自分のマナゾーン", steps: [{ k: "pick", from: "mana", n: 1, upTo: false, may: false, to: "hand", f: {}, cond: "カード" }] },
      { text: "相手のマナゾーン", steps: [{ k: "oact", who: "me", zone: "mana", n: 1, upTo: false, may: false, to: "hand", f: {}, tapf: null, cond: "カード", text: "相手のマナゾーンのカードを1枚選び、持ち主の手札に戻す" }] },
    ] }];
  // 「デーモン・コマンドではないクリーチャーをすべて、持ち主の超次元ゾーンに置く」（悪夢神バロム・ナイトメア）・「サイキック・クリーチャーとドラグハートをすべて、持ち主の超次元ゾーンに戻す」（超絶の名 シャーロック）
  {
    const m = s.match(/^(.{1,30}?)をすべて、持ち主の超次元ゾーンに(?:置く|戻す)$/);
    if (m) {
      if (m[1] === "サイキック・クリーチャーとドラグハート") {
        const f = { any: [{ word: "サイキック" }, { word: "ドラグハート" }] };
        return [
          { k: "all", from: "battle", to: "hyper", bottom: false, f, cond: "サイキックとドラグハート", both: true },
          { k: "oact", who: "all", zone: "battle", n: 99, to: "hyper", f, tapf: null, cond: "サイキックとドラグハート", text: "相手のサイキックとドラグハートをすべて超次元ゾーンへ" },
        ];
      }
      const st = body(`${m[1]}をすべて破壊する`);
      if (st.length && !hasMan(st) && st.every((y) => y.k === "all" || y.k === "oact")) return st.map((y) => ({ ...y, to: "hyper", ...(y.text ? { text: y.text.replace(/破壊する。?$/, "超次元ゾーンに置く") } : {}) }));
    }
  }
  // アクシデント・アイ：「クロスギアをクロスしているクリーチャーをすべて破壊する」
  if (/^クロスギアをクロスしているクリーチャーをすべて破壊する$/.test(s)) return [{ k: "fxc6", op: "xgearKill", text: "クロスギアをクロスしているクリーチャーをすべて破壊する" }];
  // 魔后メイガス：「クリーチャーにクロスしてあるクロスギアをすべて、クリーチャーから外す」
  if (/^クリーチャーにクロスしてあるクロスギアをすべて、クリーチャーから外す$/.test(s)) return [{ k: "fxc6", op: "xgearOff", text: "クロスギアをすべてクリーチャーから外す" }];
  return extra_c7(s, ctx); // 担当 c（6回目）
}

// ---------- 手順の実行 ----------
// api：SoloPlay.jsx の fxaApi に vs・setCur などを足したもの
export function fxc6Run(x, api) {
  const s0 = api.s0;
  const opp = api.oppSnap; // 対戦のときだけ（相手の盤面の見えている情報）
  switch (x.op) {
    case "movedSelf":
      return [];
    case "redoWin": {
      // 続き10：エクストリーム・ブレイン：ガチンコ・ジャッジに勝つたび、ひとつめの効果（相手のクリーチャーを手札に戻し、1枚引く）をもう一度使ってもよい
      const lv = (x.lv || 0) + 1;
      if (lv > 40) return [];
      const g = 98100 + lv * 2;
      api.flash(`${x.text || "ガチンコ・ジャッジに勝ったので、もう一度使ってもよい"}`, 3000);
      return api.insert([
        { k: "oact", who: "me", zone: "battle", n: 1, upTo: true, may: true, to: "hand", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "（もう一度）相手のクリーチャーを1体選び、持ち主の手札に戻してもよい" },
        { k: "draw", n: 1, may: false, upTo: false, ifPrev: true },
        { k: "gachi", g, gl: g + 1, power: false, may: false, ifPrev: true, text: "相手とガチンコ・ジャッジする" },
        { k: "fxc6", op: "redoWin", lv, gg: g, text: x.text },
      ]);
    }
    case "rep": {
      // 数えた数だけ、同じ手順をくり返す（sgo：表向きの「シールド・ゴー」を持つ自分のシールド）
      const cnt = typeof x.cnt === "string" && x.cnt.startsWith("bzW:") ? s0.z.battle.filter((id) => s0.cards[id] && s0.cards[id].up !== false && s0.cards[id].c && /クリーチャー/.test(s0.cards[id].c.t || "") && [s0.cards[id].c.n || "", ...(s0.cards[id].c.r || [])].some((r) => String(r).includes(x.cnt.slice(4)))).length /* 続き10：自分の〜1体につき（ナインエッジ・夜叉） */ : x.cnt === "sgo" ? s0.z.shield.filter((id) => s0.cards[id].up && /シールド・ゴー/.test(String(s0.cards[id].c.e || "") + ((s0.cards[id].c.a || []).join(" ")))).length : 0;
      if (!cnt) return api.flash(`数えるカードがないので、何もしません（${x.text}）`, 3000), [];
      api.flash(`${x.text}：${cnt}回`, 3000);
      return api.insert(Array.from({ length: cnt }, () => x.steps || []).flat());
    }
    case "sameMana": {
      // 選んだクリーチャーと同じ名前の〜を、マナゾーンから出す
      const cur = api.cur || {};
      const id = (cur.moved || [])[0];
      const n = id != null && s0.cards[id] ? s0.cards[id].n : null;
      if (!n) return [];
      const ok = s0.z.mana.filter((m) => s0.cards[m].n === n && api.isCreature(s0.cards[m].c) && (!x.word || new RegExp(x.word).test((s0.cards[m].c.r || []).join(" ") + (s0.cards[m].c.t || ""))));
      if (!ok.length) return api.flash(`マナゾーンに《${n}》（${x.word}）がないので、出せません`, 3000), [];
      return api.insert([{ k: "pick", from: "mana", n: 1, upTo: false, may: false, to: "battle", f: { name: n, type: "クリーチャー" }, only: ok, cond: `《${n}》` }]);
    }
    case "each": {
      // 各プレイヤー：自分の分（相手の分は次の手順で相手に送る）
      const sh = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
      if (x.what === "handcycle") {
        const h = s0.z.hand.slice();
        api.change(`効果：手札${h.length}枚を山札に戻してシャッフルし、${h.length}枚引く`, (s) => {
          h.forEach((id) => api.place(s, id, "deck"));
          s.z.deck = sh(s.z.deck);
          for (let i = 0; i < h.length && s.z.deck.length; i++) api.place(s, s.z.deck[0], "hand");
        });
        return [];
      }
      if (x.what === "alldeck") {
        // Q&A 40458：《極幻空 ザハ・エルハ》がいれば、シールドは離れない
        const stay = s0.z.battle.some((b) => s0.cards[b].up !== false && /自分のシールドが、?シールドゾーンから手札以外のゾーンに置かれる時、かわりにシールドゾーンにとどまる|(?:^|\n)\s*自分のシールドは、?手札以外のゾーンに置かれない/.test(String((s0.cards[b].c || {}).e || "").normalize("NFKC")));
        const ids = ["battle", "hand", ...(stay ? [] : ["shield"]), "grave"].flatMap((z) => s0.z[z]).filter((id) => id !== (x.src != null ? x.src : api.src)); // Q&A 39786：唱えているこの呪文は、効果を解決した後で墓地に置く
        api.change(`効果：バトルゾーン・手札・シールドゾーン・墓地の自分のカード${ids.length}枚を山札に加えてシャッフルする`, (s) => {
          ids.forEach((id) => s.cards[id] && api.zoneOf(s, id) && api.place(s, id, "deck"));
          s.z.deck = sh(s.z.deck);
          s.allDel = (s.allDel || 0) + 1; // 46622：両方のプレイヤーのカードが同時に離れる（相手の「離れた時」は誘発しない）
        });
        return [];
      }
      if (x.what === "decknot") {
        const ids = s0.z.battle.filter((id) => s0.cards[id].up && api.isCreature(s0.cards[id].c) && !new RegExp(x.word || "\u0000").test((s0.cards[id].c.r || []).join(" ")));
        if (!ids.length) return [];
        api.change(`効果：${ids.map((id) => nm(s0, id)).join("")}を山札に加えてシャッフルし、${ids.length}枚引く`, (s) => {
          ids.forEach((id) => api.zoneOf(s, id) === "battle" && api.place(s, id, "deck"));
          s.z.deck = sh(s.z.deck);
          for (let i = 0; i < ids.length && s.z.deck.length; i++) api.place(s, s.z.deck[0], "hand");
        });
        return [];
      }
      if (x.what === "hyperbg") {
        const ids = [...s0.z.battle, ...s0.z.grave];
        if (!ids.length) return [];
        api.change(`効果：バトルゾーンと墓地の自分のカード${ids.length}枚を超次元ゾーンに置く`, (s) => ids.forEach((id) => api.zoneOf(s, id) && api.place(s, id, "hyper")));
        return [];
      }
      if (x.what === "manacost") {
        const mc = s0.z.mana.length;
        const ids = s0.z.battle.filter((id) => s0.cards[id].up && api.isCreature(s0.cards[id].c) && (parseInt(String(s0.cards[id].c.k || "0").replace(/[^\d]/g, ""), 10) || 0) >= mc);
        if (!ids.length) return api.flash(`マナゾーンの枚数（${mc}）以上のコストの自分のクリーチャーはいません`, 3000), [];
        api.change(`効果：コスト${mc}以上の${ids.map((id) => nm(s0, id)).join("")}を山札の下に置く`, (s) => ids.forEach((id) => api.zoneOf(s, id) === "battle" && api.place(s, id, "deck", { bottom: true })));
        return [];
      }
      return [];
    }
    case "ownerDraw": {
      // 直前に選んだのが自分のカードなら自分が引く（相手のカードを選んだときは、相手が引く：odraw で送った）
      const cur = api.cur || {};
      const mine = (cur.moved || []).filter((id) => s0.cards[id] && !s0.z.battle.includes(id));
      if (!mine.length) return [];
      const k = Math.min(x.n || 1, s0.z.deck.length);
      if (!k) return api.flash("山札がありません"), [];
      api.change(`効果：${mine.map((id) => nm(s0, id)).join("")}の持ち主として、カードを${k}枚引く`, (s) => {
        for (let i = 0; i < k && s.z.deck.length; i++) api.place(s, s.z.deck[0], "hand");
      });
      return [];
    }
    case "ownerPut": {
      // 選んだクリーチャー以下のコストのクリーチャーを1体、その持ち主が手札から出してもよい
      const cur = api.cur || {};
      const mine = (cur.moved || []).filter((id) => s0.cards[id] && !s0.z.battle.includes(id));
      if (mine.length) {
        const k = parseInt(String(s0.cards[mine[0]].c.k || "0").replace(/[^\d]/g, ""), 10) || 0;
        return api.insert([{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "battle", f: { type: "クリーチャー", max: k }, cond: `コスト${k}以下のクリーチャー` }]);
      }
      const on = (cur.oNames || [])[0];
      const oc = on && api.oppCard(on);
      if (api.vs && oc) {
        const k = parseInt(String(oc.k || "0").replace(/[^\d]/g, ""), 10) || 0;
        api.vsOact({ k: "oact", who: "opp", zone: "hand", n: 1, upTo: false, may: true, to: "battle", f: { type: "クリーチャー", max: k }, tapf: null, cond: `コスト${k}以下のクリーチャー`, text: `コスト${k}以下のクリーチャーを1体、手札からバトルゾーンに出してもよい` }, x.srcName || "");
      }
      return [];
    }
    case "prism": {
      // カードを2枚引き、見せる。その中に多色カードがあれば、さらに1枚引く
      const got = s0.z.deck.slice(0, x.n || 2);
      if (!got.length) return api.flash("山札がありません"), [];
      const multi = got.some((id) => isMultiCard(s0.cards[id].c)); // 担当 twin：ツインパクトは両方の面の文明
      const more = multi && s0.z.deck.length > got.length;
      api.change(`効果：カードを${got.length}枚引いて見せる（${got.map((id) => nm(s0, id)).join("")}）${multi ? (more ? "。多色カードがあるので、さらに1枚引く" : "。多色カードがあるが、山札がない") : "。多色カードはない"}`, (s) => {
        got.forEach((id) => api.place(s, id, "hand"));
        if (more) api.place(s, s.z.deck[0], "hand");
      });
      return [];
    }
    case "samename": {
      // 自分の分は自分で墓地へ。相手の分は対戦なら相手に送る（名前は見えているものだけで数える）
      const z = x.zone;
      const mine = s0.z[z].filter((id) => s0.cards[id].up !== false && (z !== "battle" || api.isCreature(s0.cards[id].c)));
      const oppNames = opp && Array.isArray(opp[z]) ? opp[z].map(nameOf).filter(Boolean) : [];
      const cnt = {};
      mine.forEach((id) => (cnt[s0.cards[id].n] = (cnt[s0.cards[id].n] || 0) + 1));
      oppNames.forEach((n) => (cnt[n] = (cnt[n] || 0) + 1));
      const dup = Object.keys(cnt).filter((n) => cnt[n] >= 2);
      const ids = mine.filter((id) => dup.includes(s0.cards[id].n));
      const oppHit = oppNames.filter((n) => dup.includes(n));
      const where = z === "mana" ? "マナゾーン" : "バトルゾーン";
      if (!dup.length) return api.flash(`${where}に同じ名前の${z === "mana" ? "カードは2枚" : "クリーチャーは2体"}以上ないので、何もしません${opp ? "" : "（一人回しでは相手のカードは数えていません）"}`, 3500), [];
      if (ids.length) api.change(`効果：${where}に同じ名前のカードが2枚以上あるので、${ids.map((id) => nm(s0, id)).join("")}を${z === "mana" ? "墓地に置く" : "破壊する"}`, (s) => ids.forEach((id) => api.place(s, id, "grave")));
      if (oppHit.length && api.vs) api.vsOact({ k: "oact", who: "all", zone: z, n: 99, to: "grave", f: {}, nameIn: [...new Set(oppHit)], text: `${where}にある同じ名前の${[...new Set(oppHit)].map((n) => `《${n}》`).join("")}をすべて墓地に置く` }, x.srcName || "");
      return [];
    }
    case "shcmp": {
      // シールドの多いプレイヤー（同じなら両方）がシールドを1つ選んで墓地へ
      const me = s0.z.shield.length;
      const op = opp && Array.isArray(opp.shield) ? opp.shield.length : typeof s0.opp === "number" ? s0.opp : null;
      if (op == null) return api.flash("相手のシールドの数がわからないので、手で処理してください", 3500), [];
      const steps = [];
      if (me >= op && me > 0) steps.push({ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "墓地に置く自分のシールド" });
      if (op >= me && op > 0) steps.push({ k: "oact", who: "opp", zone: "shield", n: 1, upTo: false, may: false, to: "grave", f: {}, tapf: null, cond: "シールド", text: "相手は自身のシールドを1つ選び、墓地に置く" });
      api.flash(`シールドは自分${me}つ・相手${op}つ：${me > op ? "自分" : me < op ? "相手" : "両方"}がシールドを1つ墓地に置きます`, 3500);
      return api.insert(steps);
    }
    case "allShieldUp": {
      const bs = s0.z.battle.filter((id) => s0.cards[id].up && api.isCreature(s0.cards[id].c) && api.matchFilter(x.f, s0.cards[id].c, "battle"));
      if (bs.length) api.change(`効果：${bs.map((id) => nm(s0, id)).join("")}を表向きのシールドにする`, (s) => bs.forEach((id) => api.place(s, id, "shield", { faceUp: true })));
      if (api.vs) api.vsOact({ k: "oact", who: "all", zone: "battle", n: 99, to: "shield", faceUp: true, f: x.f, text: x.text }, x.srcName || "");
      return [];
    }
    case "xgearKill": {
      const ids = s0.z.battle.filter((id) => api.isCreature(s0.cards[id].c) && s0.z.battle.some((g) => s0.cards[g].cross === id));
      if (ids.length) api.change(`効果：クロスギアをクロスしている${ids.map((id) => nm(s0, id)).join("")}を破壊する`, (s) => ids.forEach((id) => api.place(s, id, "grave")));
      else if (!api.vs) api.flash("クロスギアをクロスしている自分のクリーチャーはいません", 3000);
      if (api.vs) api.vsOact({ k: "oact", who: "all", zone: "battle", n: 99, to: "grave", f: { type: "クリーチャー" }, crossed: true, text: x.text }, x.srcName || "");
      return [];
    }
    case "xgearOff": {
      const gs = s0.z.battle.filter((g) => s0.cards[g].cross != null);
      if (gs.length) api.change(`効果：${gs.map((id) => nm(s0, id)).join("")}をクリーチャーから外す`, (s) => gs.forEach((g) => (s.cards[g] = { ...s.cards[g], cross: null })));
      if (api.vs) api.vsOact({ k: "oact", who: "all", zone: "battle", n: 99, special: "uncross", f: {}, text: x.text }, x.srcName || "");
      return [];
    }
    default:
      return [];
  }
}
