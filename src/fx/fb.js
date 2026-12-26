import { costNum } from "../numSet.js";
// 全カード点検（担当 fb・2026-12-24）：条件の読み（parseIf／condEval の前に見る）と、使うコストの軽減で読めていなかったもの
// ・condPreFB(t)      … parseIf の前に見る。前は語がまるごと1つの「条件の言葉」になって、いつも満たす（または、いつも満たさない）扱いだったもの
// ・condOkFB(fb, v)   … { fb: {...} } の条件を盤面で確かめる（true／false／わからなければ null）
// ・condEvalFB(t, v)  … condEval だけで使う条件（使う前に確かめるもの）。読まない文は undefined
// ・costRowsFB(ctx)   … 支払いの画面の軽減の行（カード自身・バトルゾーンのカード）
import { cameIn } from "../upCards.js"; // 12-25：再構築で残ったカードは「出た」ではない
import { castNow, usedOf } from "../turnCount.js"; // 12-25：このターンの回数
import { parseFilter, matchFilter, parseIf, parseBody } from "../effects.js";
import { fxgbCan, fxgbRun } from "./gb.js"; // 全カード点検 gb

const N = (s) => String(s || "").normalize("NFKC");
const CV = "(?:光|水|闇|火|自然)";
const CIVS5 = ["光", "水", "闇", "火", "自然"];
const civList = (s) => (s.match(/光|水|闇|火|自然/g) || []);
const typesOf = (c) => /* カードタイプ（「進化クリーチャー」なども「クリーチャー」と数える） */ [c, ...((c && c.b) || [])].flatMap((f) => {
  const t = N(f && f.t);
  return ["クリーチャー", "呪文", "クロスギア", "城", "フィールド", "ウエポン", "フォートレス", "オーラ", "タマシード", "Artifact", "セル", "鼓動", "コア", "ルール・プラス", "儀", "星雲", "土地"].filter((w) => t.includes(w));
});
export const cardTypeN = (cs) => new Set((cs || []).filter(Boolean).flatMap(typesOf)).size;

// シンカパワー・KZ能力・スペース・チャージ・サイレントスキル・オシオキムーンの文で「手で処理」「覚えておく」だけになっていたものの手順
export function stepsFB(text, body) {
  const t = N(text).replace(/[(（][^()（）]*[)）]/g, "").replace(/[–‐]/g, "-").trim();
  const B = (x) => body(x);
  const modes = (tx, options, o = {}) => [{ k: "modes", n: 1, rep: false, text: tx, options, ...o }];
  const grantSelf = (until, tx, kws = []) => ({ k: "grant", target: "self", f: null, until, text: tx, power: 0, kws, bplus: 0 });
  let m;
  // 紫電の炎霊
  if (/^このターン、このクリーチャーがはじめて攻撃する時、その攻撃の後アンタップする。?$/.test(t)) return [{ k: "afteratk", to: "untap", tOnly: true, text: "このターン最初の攻撃の後、このクリーチャーをアンタップする" }];
  // ドラヴィ圧鬼の巻・王来英雄 モモキングRX
  if (/^次の自分のターンのはじめまで、このクリーチャーが各ターンはじめてバトルに勝った時、アンタップする。?$/.test(t)) return [grantSelf("mystart", t.replace(/。$/, ""), ["このクリーチャーがバトルに勝った時、【各ターン1度】このクリーチャーをアンタップする。"])];
  if (/^このターン、このクリーチャーがバトルに勝つたびアンタップする。?$/.test(t)) return [grantSelf("turn", t.replace(/。$/, ""), ["このクリーチャーがバトルに勝った時、このクリーチャーをアンタップする。"])];
  // ジョバートの心絵
  if ((m = t.match(/^(次の自分のターンのはじめまで、このクリーチャーは「[^」]+」を得)、このターンの終わりにアンタップする。?$/))) return [...B(m[1] + "る。"), ...B("このターンの終わりに、このクリーチャーをアンタップする。")];
  // U・S・A・BOX（バトル中のパワーは SoloPlay の battleMods が文で見る）
  if ((m = t.match(/^このターン、(バトル中、このクリーチャーのパワーを\+\d+する)。?$/))) return [grantSelf("turn", m[1])];
  // 未来王龍 モモキングJO（前は進化した時にすぐアンタップして1枚引いていた）
  if (/^このターン、このクリーチャーの攻撃の終わりに、このクリーチャーの一番上のカードを墓地に置いてもよい。そうしたら、このクリーチャーをアンタップし、カードを1枚引く。?$/.test(t)) {
    return [{ k: "fxd8", op: "hqJoMark", text: "このターン、このクリーチャーの攻撃の終わりに、一番上のカードを墓地に置いてもよい（そうしたらアンタップして1枚引く）" }]; // 攻撃のたびに使える（src/fx/hq.js・ユーザー 12-24）
  }
  // KZ・SC などの言いかえ
  const RW = [
    [/^自分の手札を捨て、その後、カードを(\d+)枚引く。?$/, "自分の手札をすべて捨てる。その後、カードを$1枚引く。"], // バング“BNG”ドンゴ
    [/^自分の山札の上から1枚目をマナゾーンに置く。その後、マナゾーンからクリーチャー1枚を手札に加えてもよい。?$/, "自分の山札の上から1枚目をマナゾーンに置く。その後、クリーチャーを1体、自分のマナゾーンから手札に戻してもよい。"], // ぶろっこりー
    [/^(自分のクリーチャーを1体選ぶ。)そのクリーチャーは、次の自分のターンのはじめまで破壊されない。?$/, "$1次の自分のターンのはじめまで、そのクリーチャーは破壊されない。"], // 超越の使い 蒼転
    [/^自分のクリーチャー1体を選ぶ。このターン終了時、そのクリーチャーをアンタップする。?$/, "自分のクリーチャーを1体選ぶ。このターンの終わりに、そのクリーチャーをアンタップする。"], // 音石 フォスフィ
    [/^このターン、次に自分が呪文を唱える時、その呪文を唱えるコストを最大(\d+)少なくしてもよい。.*$/, "このターン、次に唱える自分の呪文のコストを最大$1少なくする。"], // スペル・セブ・パーロック
    [/^このターン、次に自分が唱える呪文のコストを最大(\d+)少なくする。?$/, "このターン、次に唱える自分の呪文のコストを最大$1少なくする。"], // 音愛楽団 ブリーチ
    [/^このターン、次にクリーチャーを召喚する時、そのクリーチャーの召喚コストを(\d+)少なくしてもよい。.*$/, "このターン、次に召喚する自分のクリーチャーのコストを$1少なくする。"], // 悟りの精霊ガガ・シャウラ
    [/^パワー(\d+)以下の、「ブロッカー」を持つ相手のクリーチャーを1体破壊する。?$/, "相手の、パワー$1以下の「ブロッカー」を持つクリーチャーを1体破壊する。"], // 火銃秘宝ザビ・グリーゼ
    [/^このターン、バトルゾーンにある自分のクリーチャー1体は「(パワーアタッカー\+\d+)」を得、シールドをさらに1枚ブレイクする。?$/, "自分のクリーチャーを1体選ぶ。このターン、そのクリーチャーに「$1」を与え、シールドをさらに1つブレイクする。"], // 爆双ブルカノ・フドウ
    [/^(自分のシールドを1つマナゾーンに置いてもよい。)この能力は、各ターン1度しか使えない。?$/, "$1"], // 鎧亜寄生パラス・マジシャン（1度だけは SoloPlay で見る）
  ];
  for (const [re, to] of RW) if (re.test(t)) return B(t.replace(re, to));
  if (/^自分のクリーチャーを1体選ぶ。そのクリーチャーのこのターン最初の攻撃の終わりに、それをアンタップする。?$/.test(t)) return [...B("自分のクリーチャーを1体選ぶ。"), { k: "afteratk", to: "untap", target: "last", text: "そのクリーチャーのこのターン最初の攻撃の終わりにアンタップする" }]; // ラッシュ“ATK”ワイルド
  if (/^このターンの終わりに、自分のクリーチャーを好きな数、タップまたはアンタップする。?$/.test(t)) return [...B("このターンの終わりに、自分のクリーチャーを好きな数アンタップする。"), ...B("このターンの終わりに、自分のクリーチャーを好きな数タップする。")]; // 奇石 ブルーナ
  if ((m = t.match(/^他のクリーチャーを1体選ぶ。次の自分のターンのはじめまで、そのクリーチャーはパワーを\+(\d+)され、相手プレイヤーを攻撃できない。?$/))) // コッツナ（前は自分のクリーチャーしか選べず、攻撃できないのも抜けていた）
    return modes("どちらのクリーチャーを選ぶか", [
      { text: "相手のクリーチャー（自分を攻撃できない）", steps: [{ ...B("相手のクリーチャーを1体選ぶ。次の自分のターンのはじめまで、そのクリーチャーは攻撃できない。")[0], power: +m[1], note: "相手プレイヤーを攻撃できない", text: `相手のクリーチャーを1体選び、次の自分のターンのはじめまで、パワーを+${m[1]}し、相手プレイヤーを攻撃できない` }] },
      { text: "自分の他のクリーチャー", steps: B(`自分の他のクリーチャーを1体選ぶ。次の自分のターンのはじめまで、そのクリーチャーのパワーを+${m[1]}する。`) },
    ]);
  if ((m = t.match(/^いずれかの墓地から、コスト(\d+)以下の呪文を1枚、コストを支払わずに唱えてもよい。唱えた後、その呪文を墓地に置くかわりに、持ち主の山札の一番下に置く。?$/))) // 偉大なる魔術師 コギリーザ
    return modes("どちらの墓地の呪文を唱えるか", [
      { text: "自分の墓地から唱える", steps: B(`コスト${m[1]}以下の呪文を1枚、自分の墓地からコストを支払わずに唱えてもよい。唱えた後、墓地に置くかわりに山札の下に置く。`) },
      { text: "相手の墓地から唱える", steps: [{ k: "fxc7", op: "ocastg", n: 1, bot: true, kmax: +m[1], text: `相手の墓地にあるコスト${m[1]}以下の呪文を1枚、コストを支払わずに唱える（その後、持ち主の山札の下へ）` }] },
      { text: "唱えない", steps: [] },
    ]);
  if ((m = t.match(/^相手の墓地から、カードをコストの大きい順に(\d+)枚、山札に戻しシャッフルする。?$/))) { const o = B("相手は自身の墓地から、コストが一番大きいカードを1枚、山札に加えてシャッフルする。"); return Array.from({ length: +m[1] }, () => o.map((y) => ({ ...y }))).flat(); } // 遺跡採掘員 ゼーハー
  if (/^バトルゾーンにある、進化ではないクリーチャーを1体選ぶ。それを破壊するか、持ち主の手札に戻すか、新しいシールドとして持ち主のシールドゾーンに裏向きにして加える。?$/.test(t)) // ケロディス・三郎
    return modes("進化ではないクリーチャーを1体選んで、どうするか", [["破壊する", "破壊する"], ["持ち主の手札に戻す", "持ち主の手札に戻す"], ["シールド化する", "シールド化する"]].map(([a, b]) => ({ text: a, steps: B(`進化ではないクリーチャーを1体選び、${b}。`) })));
  if (/^このターン、マナゾーンとバトルゾーンにある自分のカードを、すべての文明として扱う。?$/.test(t)) return [grantSelf("turn", "このターン、マナゾーンとバトルゾーンにある自分のカードを、すべての文明として扱う")]; // 極みの香！イタダキマツタケ（SoloPlay の mCivs）
  if (/^バトルゾーンか、どちらかのプレイヤーのマナゾーンからカードを1枚選び、持ち主の手札に戻す。?$/.test(t)) // ルナ・ウイング
    return modes("どこのカードを手札に戻すか", [["バトルゾーンから", "カードを1枚選び、持ち主の手札に戻す。"], ["自分のマナゾーンから", "カードを1枚、自分のマナゾーンから手札に戻す。"], ["相手のマナゾーンから", "相手のマナゾーンからカードを1枚選び、持ち主の手札に戻す。"]].map(([a, b]) => ({ text: a, steps: a === "バトルゾーンから" ? B("クリーチャーを1体選び、持ち主の手札に戻す。") : B(b) })));
  if (/^次の自分のターンのはじめまで/.test(t)) return null;
  return null;
}
// ▶ の選択肢の中の手順：「プレイヤーを1人選ぶ。そのプレイヤーは自分の墓地を山札に加えてシャッフルする」（魂の絆 すて～る＆タイザイ）・「相手のクリーチャーを2体まで選ぶ。次の相手のターン中…可能なら攻撃する」（シェイク＆“S-駆”）
export function fixModesFB(list, body) {
  for (const w of list || []) for (const st of w.steps || []) if (st.k === "modes")
    st.options = (st.options || []).map((o) => {
      const t = N(o.text);
      if (/^プレイヤーを1人選ぶ。そのプレイヤーは自分の墓地を山札に加えてシャッフルする/.test(t)) return { ...o, steps: [{ k: "modes", n: 1, rep: false, text: "どちらのプレイヤーを選ぶか", options: [{ text: "自分の墓地を山札に加えてシャッフルする", steps: body("自分の墓地にあるカードをすべて山札に加えてシャッフルする。") }, { text: "相手の墓地を山札に加えてシャッフルする", steps: body("相手は自身の墓地にあるカードをすべて山札に加えてシャッフルする。") }] }] };
      const m = t.match(/^相手のクリーチャーを(\d+)体まで選ぶ。次の相手のターン中、?それらのクリーチャーは可能なら攻撃する/);
      if (m) return { ...o, steps: body("相手のクリーチャーを1体選ぶ。このターン、そのクリーチャーは可能なら攻撃する。").map((y) => ({ ...y, n: +m[1], upTo: true, text: `相手のクリーチャーを${m[1]}体まで選び、次の相手のターン、それらは可能なら攻撃する` })) };
      return o;
    });
  return list;
}

// 文の言いかえ（effects.js の cleanText のはじめ）：1つの文に2つの常在が書かれているものを分ける
export function normFB(t) {
  // 楽識の夜 フミビロム（前は「パワード・ブレイカー」がつかず、パワーも手札の数にかかわらず+1000だけだった）
  t = t.replace(/(^|\n)(自分のターン中、)(自分の他のクリーチャーすべて)に(「[^」]+」)を与え、(自分の手札1枚につき)、それらのパワーを\+(\d+)する。?/g, "$1$2$3に$4を与える。\n$2$5、$3のパワーを+$6する。");
  // ニンジャ・パンプキン・炎舞闘士サピエント・アーク：WS−で「パワー」と「ブロックされない／攻撃できる」を分ける（後ろの分も、ほかにウェーブストライカーが2体以上の時だけ）
  t = t.replace(/(^|\n)(「ウェーブストライカー」を持つクリーチャーが他に2体以上あれば、)このクリーチャーのパワーは\+(\d+)され、([^\n。]+)。?/g, "$1$2このクリーチャーのパワーを+$3する。\n$2このクリーチャーは$4。");
  // 赤翼の精霊エルラ・ルージュ（前は「ブロッカー」を持たないクリーチャーにもパワーとブレイカーがついた）
  t = t.replace(/(^|\n)(\s*シビルカウント\d+[:：])([^\n、]+あれば、)(自分の「ブロッカー」を持つクリーチャー)は、(そのクリーチャーが持つ相手プレイヤーを攻撃できない能力を無視する。)また、それらのクリーチャーのパワーを\+(\d+)し、/g, "$1$2$3$4は、$5\n$2$3$4すべてのパワーを+$6し、");
  // そのウサギ、クセ者につき（前は「パワード・ブレイカー」がなく、文明の数にかかわらず+2000だけだった）
  t = t.replace(/(^|\n)(これがNEO進化クリーチャーなら、)(このクリーチャーに「[^」]+」を与え)、(バトルゾーンにある自分の文明1つにつき、このクリーチャーのパワーを\+\d+する。)/g, "$1$2$3る。\n$2$4");
  // “DLB” メガヒット（前はいつでも+5000だった）
  t = t.replace(/(^|\n)このクリーチャーは、(「ブロッカー」を持つクリーチャー)とバトル中、パワーを[+＋](\d+)される。?/g, "$1$2とのバトル中、このクリーチャーのパワーを+$3する。");
  // 審絆の勇み 陽彩（前は「ブロッカー」がつかなかった。攻撃できないほうは p1.js の teamAtkBanP1）
  t = t.replace(/(^|\n)(自分のコスト\d+以下のクリーチャー)は「ブロッカー」を得、(相手プレイヤーを攻撃できない。?)/g, "$1$2すべてに「ブロッカー」を与える。\n$2は$3");
  // バラバラエティN（前は条件を見ず、いつでも使えた）
  t = t.replace(/(^|\n)\s*バラバラエティ(\d+)[:：]\s*([^\n]+)/g, (m0, a, n, l) => {
    const cond = `コストが異なる自分のエレメントが${n}体以上あれば、`;
    const body = l.replace(/[（(][^（）()]*[)）]\s*$/, "").trim();
    if (/^「?[ァ-ヶー・WTQ]+」?。?$/.test(body)) return `${a}${cond}このクリーチャーに「${body.replace(/[「」。]/g, "")}」を与える。`;
    const h = body.match(/^((?:自分の他の[^、。]{1,20}|この|各|自分の|相手の)[^、。]{0,24}?(?:時|はじめに|終わりに))、(.+)$/);
    if (h) return `${a}${h[1]}、${cond}${h[2]}`;
    if (/(?:時|はじめに|終わりに)、/.test(body)) return m0; // ほかの読み取り（s5 など）が「バラバラエティN：」のまま読む
    const tn = body.match(/^((?:相手|自分)のターン中)、(.+)$/);
    return tn ? `${a}${tn[1]}で、${cond}${tn[2]}` : a + cond + body;
  });
  // ファイナル・ドラグアーマー（ブレイク数が抜けていた）
  t = t.replace(/(これをクロスしたクリーチャー)は「(パワーアタッカー[^」]+)」を得、シールドをもう1枚ブレイクし、種族に[^。\n]+を追加する。?/g, "$1は「$2」を得、シールドをさらに1枚ブレイクする。");
  // 「秘福」の極 ライオネル・グロリア（「ブロッカー」がつかず、相手のターン中の+12000も効かなかった）
  t = t.replace(/これをクロスしているクリーチャーに「([^」]+)」「相手のターン中、パワーを\+(\d+)する。?」を与える。?/g, "これをクロスしたクリーチャーに「$1」を与える。\n相手のターン中、これをクロスしたクリーチャーのパワーを+$2する。");
  // 剛力の翼 スタンディグナ・頼むぜ！カツドン・七転八討 タント（前は「、」がないだけで、パワーが足りなくてもブレイカーがついた）
  t = t.replace(/(^|\n)(このクリーチャーは、パワーが?\d+以上の)(?:時|とき)、?(「[WTQ]・ブレイカー」を得る)/g, "$1$2時、$3");
  // 超竜キング・ボルシャック（前は墓地の火のカードの数にかかわらず+1000だけだった）
  t = t.replace(/(^|\n)(自分のクリーチャーすべて)に、(自分の墓地にある[^、。\n]{1,12}?のカード1枚につき)「パワーアタッカー\s*[+＋](\d+)」を与える。?/g, "$1攻撃中、$3、$2のパワーを+$4する。");
  // 司令官の覚醒者 コンボイ（前は「スピードアタッカー」がつかず、パワーがいつでも+8000だった）
  t = t.replace(/(^|\n)(自分の[^、。\n]{1,24}?すべて)に(「[^」]+」)を与え、バトル中のパワーを[+＋](\d+)する。?/g, "$1$2に$3を与える。\nバトル中、$2のパワーを+$4する。");
  // 装刃 レオ・インパクト・炎水剣オンセン・サバキ（出した時に、コストを支払わずにクロスする）
  t = t.replace(/(^|\n)このカードをバトルゾーンに置いた時、(コストを支払わずに[^\n。]*クロスしてもよい)/g, "$1このクロスギアをバトルゾーンに出した時、$2");
  t = t.replace(/(^|\n)フリー・クロス[:：]\s*このカードをバトルゾーンに置く。このクロスギアを、コストを支払わずにクリーチャー1体にクロスしてもよい。[^\n]*/g, "$1このクロスギアをバトルゾーンに出した時、自分のクリーチャー1体にこれをクロスしてもよい。");
  return t;
}

const cache = new Map();
export function condPreFB(t0) {
  const k = String(t0 || "");
  if (cache.has(k)) return cache.get(k);
  const r = /自分の、カードに能力が/.test(k) ? parseIf(k.replace("自分の、カードに", "自分のカードに")) : pre0(k); // 零次龍程式 トライグラマ
  cache.set(k, r);
  return r;
}
function pre0(t0) {
  let t = N(t0).trim().replace(/^(?:もし)?/, "").replace(/^<[^>]+>\s*/, "").replace(/[、。]$/, "");
  t = t.replace(/^(?:革命\d+(?:トリガー)?[―−\-])/, "").replace(/(が)(?:あれば|あるなら|ある時|ある|あれ|いれば|いる|そろっていれば|揃っていれば)$/, "$1");
  let m;
  // 「自分の超次元ゾーンに呪文があれば」「〜カードが30枚以上」：前はバトルゾーンの「超次元ゾーンに呪文」を数えていた
  if ((m = t.match(/^自分の超次元ゾーンに(.{1,20}?)が(?:(\d+)(?:枚|体)以上)?$/))) return { zone: "hyper", ...(m[1] === "カード" ? {} : { w: m[1] }), n: +(m[2] || 1), op: "以上" };
  if ((m = t.match(/^相手の超次元ゾーンにカードが(?:(\d+)枚以上)?$/))) return { fb: { k: "oppHy", n: +(m[1] || 1) } };
  // 「自分の墓地に5枚以上カードがあれば」
  if ((m = t.match(/^自分の(墓地|マナゾーン|手札)に(\d+)枚以上(?:の)?カードが$/))) return { zone: { 墓地: "grave", マナゾーン: "mana", 手札: "hand" }[m[1]], n: +m[2], op: "以上" };
  // 「自分のマナゾーンに火文明があれば」「闇と火文明」「光、水、自然の各文明」「すべての文明」「闇のカードと火のカードがそれぞれ1枚以上」
  if ((m = t.match(new RegExp(`^自分のマナゾーンに(${CV}(?:の?文明)?(?:(?:、|と|および|、および)${CV})*)(?:の各|の|)文明(?:のカード)?が(?:すべて|それぞれ)?$`)))) return { fb: { k: "manaCivs", civs: civList(m[1]) } };
  if ((m = t.match(new RegExp(`^自分のマナゾーンに(${CV})のカードと(${CV})のカードが(?:それぞれ1枚以上)?$`)))) return { fb: { k: "manaCivs", civs: [m[1], m[2]] } };
  if ((m = t.match(/^(相手|自分)のターン中で、(.+)$/))) { const b = parseIf(m[2]); return b && !b.fbPre ? { ...b, fbPre: [m[1] === "相手" ? { oppTurn: true } : { myTurn: true }] } : null; }
  if ((m = t.match(/^バトルゾーンに自分の5文明すべてのクリーチャー(?:が(?:ある)?)?$/))) return { fb: { k: "bzCivs" } }; // 五元の精霊プラチナム
  if (/^自分のマナゾーンにすべての文明が$/.test(t)) return { fb: { k: "manaCivs", civs: CIVS5 } };
  // 「自分の《A》と《B》があれば」：両方
  if ((m = t.match(/^(?:バトルゾーンに)?自分の(《[^》]+》)と(?:自分の)?(《[^》]+》)が$/))) return { fb: { k: "names", ns: [m[1], m[2]].map((x) => x.slice(1, -1)) } };
  // 「バトルゾーンに自分の進化クリーチャーまたはリンクしているゴッドがあれば」
  if (/^バトルゾーンに自分の進化クリーチャーまたはリンクしているゴッドが$/.test(t)) return { fb: { k: "evoLink" } };
  // コストが異なるクリーチャーが〜体以上
  if ((m = t.match(/^自分の墓地にコストが(?:違う|異なる)クリーチャーが(\d+)体以上$/))) return { fb: { k: "dist", zone: "grave", cr: true, n: +m[1] } };
  if ((m = t.match(/^コストが異なる自分の(クリーチャー|エレメント)が(\d+)(?:体|つ)以上$/))) return { fb: { k: "dist", zone: "battle", cr: m[1] === "クリーチャー", n: +m[2] } };
  if ((m = t.match(/^自分の(.{1,12}?フィールド)と、自分の同じ名前のクリーチャーが(\d+)体以上$/))) return { fb: { k: "fieldSame", w: m[1], n: +m[2] } };
  // 下にカードがあれば（黒哀剣 シンナグニルなど：前は読めず、置きかえが働かなかった）
  if ((m = t.match(/^カードが(?:このクリーチャー|これ|このカード)の下に(?:あれば|ある|あるなら)?$/) || t.match(/^(?:このクリーチャー|これ|このカード)の下に(?:(\d+)枚以上)?カードが$/))) return { underN: +(m[1] || 1) };
  if ((m = t.match(/^(自分の.{1,8}?に)名前が(《[^》]+》とある.{1,12})が$/))) return parseIf(`${m[1]}名前に${m[2]}が`);
  if ((m = t.match(/^(?:バトルゾーンに)?自分の、?名前に《([^》]+)》とあるクリーチャーと《([^》]+)》とあるクリーチャーが(?:1体ずつ以上)?$/))) return { fb: { k: "nameHas2", ns: [m[1], m[2]] } };
  if ((m = t.match(/^(?:バトルゾーンに)?自分のVICを持つ(.{2,20}?)が$/))) return { fb: { k: "vic", w: m[1] } };
  if (/^相手のマナゾーンにあるカードの枚数よりコストが大きい相手のクリーチャーが$/.test(t) || /^バトルゾーンに、相手のマナゾーンにあるカードの枚数よりコストが大きい相手のクリーチャーが$/.test(t)) return { fb: { k: "oppBig" } };
  if ((m = t.match(/^(自分のマナゾーンに)種族にドラゴンとあるクリーチャーが(1体でも)?$/))) return { zone: "mana", w: "ドラゴン・クリーチャー", n: 1, op: "以上" };
  if (/^自分のマナゾーンにあるカードのコストがすべて同じ(?:なら)?$/.test(t)) return { fb: { k: "manaSameK" } };
  if (/^自分のマナゾーンにあるカードがすべて多色(?:なら)?$/.test(t)) return { fb: { k: "manaAllMulti" } };
  if ((m = t.match(/^自分のマナゾーンと墓地に合計(\d+)枚以上カードが$/))) return { fb: { k: "zoneSum", zs: ["mana", "grave"], n: +m[1] } };
  if ((m = t.match(/^バトルゾーンまたはマナゾーンに自分の(.{1,14}?)が(\d+)枚以上$/))) return { zone: "bm", w: m[1], n: +m[2], op: "以上" };
  if ((m = t.match(/^バトルゾーンに自分の\?\?\?かジ・アンサーが合計(\d+)体以上$/))) return { fb: { k: "raceAny", rs: ["???", "ジ・アンサー"], n: +m[1] } };
  // 「〜が4体以上あり、自分の《X》がなければ」：前は2つの条件がひとつの言葉になっていた。前の条件は fbPre、打ち消し（neg）は後の条件だけにかかる
  if ((m = t.match(/^(.{4,40}?(?:以上|以下)?)(あり|なく)、((?:バトルゾーンに)?自分の[^、]{2,40})$/)) && /が(?:\d+(?:体|枚|つ)以上|1(?:枚|つ|体)も)?$/.test(m[1])) {
    const a = parseIf(m[1]);
    const b = parseIf(m[3]);
    if (a && b) return { ...b, fbPre: [m[2] === "なく" ? { ...a, neg: true } : a] };
  }
  return null;
}

// v：{ s0, src, vs, os（相手の盤面）, opp(name)→カード, civs(s0,id)（マナの文明）, isCr, linked(id), evo(card), pow(id), costOf, useIds, sub(text) }
export function condOkFB(fb, v) {
  const { s0, os } = v;
  const B = s0.z.battle.filter((id) => s0.cards[id] && s0.cards[id].up !== false && s0.cards[id].c);
  const cr = (id) => v.isCr(s0.cards[id].c);
  const theirs = v.vs && os && Array.isArray(os.battle) ? os.battle.filter((b) => b && b.n && !(b.sl > 0) && v.opp(b.n)) : null;
  const has = (id, n) => [s0.cards[id].c, ...(s0.cards[id].c.b || [])].some((f) => N(f && f.n).replace(/\s/g, "") === N(n).replace(/\s/g, ""));
  if (fb.k === "oppHy") return !v.vs || !os || typeof os.hz !== "number" ? null : os.hz >= fb.n;
  if (fb.k === "bzCivs") return CIVS5.every((c) => s0.z.battle.some((id) => s0.cards[id].up !== false && s0.cards[id].c && v.isCr(s0.cards[id].c) && (s0.cards[id].c.c || []).includes(c)));
  if (fb.k === "manaCivs") return fb.civs.every((c) => s0.z.mana.some((id) => v.civs(s0, id).includes(c)));
  if (fb.k === "names") return fb.ns.every((n) => B.some((id) => has(id, n)));
  if (fb.k === "nameHas2") { const h = (n) => B.filter((id) => cr(id) && N(s0.cards[id].c.n).includes(n)); const a = h(fb.ns[0]), b = h(fb.ns[1]); return a.length > 0 && b.length > 0 && new Set([...a, ...b]).size >= 2; }
  if (fb.k === "evoLink") return B.some((id) => (cr(id) && v.evo(s0.cards[id])) || v.linked(id));
  if (fb.k === "dist") { const ids = fb.zone === "battle" ? B : s0.z[fb.zone]; return new Set(ids.filter((id) => s0.cards[id].c && (!fb.cr || cr(id))).map((id) => v.costOf(s0.cards[id].c) || 0)).size >= fb.n; }
  if (fb.k === "fieldSame") { const f = parseFilter(fb.w); const cnt = {}; B.filter(cr).forEach((id) => (cnt[s0.cards[id].n] = (cnt[s0.cards[id].n] || 0) + 1)); return B.some((id) => matchFilter(f, s0.cards[id].c, "battle")) && Object.values(cnt).some((x) => x >= fb.n); }
  if (fb.k === "raceAny") return B.filter((id) => (s0.cards[id].c.r || []).some((r) => fb.rs.includes(N(r)))).length >= fb.n;
  if (fb.k === "vic") { const f = parseFilter(fb.w); return B.some((id) => s0.cards[id].c.x === "VIC" && matchFilter(f, s0.cards[id].c, "battle")); }
  if (fb.k === "oppBig") return !theirs || !Array.isArray(os.mana) ? null : theirs.some((b) => v.isCr(v.opp(b.n)) && (v.costOf(v.opp(b.n)) || 0) > os.mana.length);
  if (fb.k === "manaSameK") return s0.z.mana.length > 0 && new Set(s0.z.mana.map((id) => v.costOf(s0.cards[id].c))).size === 1;
  if (fb.k === "manaAllMulti") return s0.z.mana.length > 0 && s0.z.mana.every((id) => (s0.cards[id].c.c || []).length > 1);
  if (fb.k === "zoneSum") return fb.zs.reduce((a, z) => a + (s0.z[z] || []).length, 0) >= fb.n;
  return null;
}
// このターンに使ったカード [{ id, as }]。記録（useK）があればそれを、なければ使った順の一覧からカードの種類で決める
const usedList = (s0, v, skip) => (s0.useK && s0.useK.k === v.turnKey ? usedOf(s0, v.turnKey, skip) : (v.useIds || []).filter((x) => x !== skip && s0.cards[x] && s0.cards[x].c).map((id) => ({ id, as: v.isCr(s0.cards[id].c) ? "クリーチャー" : /呪文/.test(N(s0.cards[id].c.t)) ? "呪文" : /タマシード/.test(N(s0.cards[id].c.t)) ? "タマシード" : "ほか" })));
// condEval だけで見る条件（使う前に確かめる）。undefined＝ここでは読まない
export function condEvalFB(t0, v) {
  const t = N(t0).trim().replace(/[、。]$/, "");
  const { s0, os } = v;
  const B = s0.z.battle.filter((id) => s0.cards[id] && s0.cards[id].up !== false && s0.cards[id].c);
  const theirs = v.vs && os && Array.isArray(os.battle) ? os.battle.filter((b) => b && b.n && !(b.sl > 0) && v.opp(b.n)) : null;
  let m;
  if (/^(?:その|このクリーチャーの)パワーが0より大きければ$/.test(t)) return v.src != null && s0.cards[v.src] ? (v.pow(v.src) || 0) > 0 : null;
  if (/^バトルゾーンに自分のクリーチャーが他に1体もなければ$/.test(t)) return !B.some((id) => id !== v.src && v.isCr(s0.cards[id].c));
  if ((m = t.match(/^相手のシールドが自分のより(\d+)(?:つ|枚)以上多ければ$/))) return !v.vs ? (s0.opp != null ? s0.opp - s0.z.shield.length >= +m[1] : null) : os && Array.isArray(os.shield) ? os.shield.length - s0.z.shield.length >= +m[1] : null;
  if (/^クリーチャーが1体もないプレイヤーがいれば$/.test(t)) return !B.some((id) => v.isCr(s0.cards[id].c)) || (theirs ? !theirs.some((b) => v.isCr(v.opp(b.n))) : null);
  if ((m = t.match(/^(?:(\d+)枚以上手札を持つプレイヤー|手札が(\d+)枚以上あるプレイヤー)がいれば$/))) return s0.z.hand.length >= +(m[1] || m[2]) || (v.vs && os && typeof os.hand === "number" ? os.hand >= +(m[1] || m[2]) : null);
  if ((m = t.match(/^このターン、自分がクリーチャーではないカードを(\d+)枚以上実行していれば$/))) return usedList(s0, v, v.src).filter((u) => u.as !== "クリーチャー").length >= +m[1]; // 12-25：ツインパクトの呪文側で使った分も数える
  if (/^バトルゾーンに5文明すべてのカードが(?:そろ|揃)っていれば$/.test(t)) { const cs = new Set([...B.flatMap((id) => s0.cards[id].c.c || []), ...(theirs || []).flatMap((b) => v.opp(b.n).c || [])]); const ok = CIVS5.every((c) => cs.has(c)); return ok || (v.vs && theirs) ? ok : null; }
  if ((m = t.match(/^カードタイプに(.{1,8}?)または(.{1,8}?)とあるエレメントがあれば$/))) { const h = (c) => [c, ...((c && c.b) || [])].some((f) => N(f && f.t).includes(m[1]) || N(f && f.t).includes(m[2])); return B.some((id) => h(s0.cards[id].c)) || (theirs ? theirs.some((b) => h(v.opp(b.n))) : null); }
  if (/^自分のマナゾーンにあるカードの枚数が相手以下なら$/.test(t)) return v.vs && os && Array.isArray(os.mana) ? s0.z.mana.length <= os.mana.length : null;
  if ((m = t.match(/^(このターン、.+?ていて)、(自分の.+)$/))) { const a = v.sub(m[1].replace(/ていて$/, "ていれば")), b = v.sub(m[2]); return a === false || b === false ? false : a == null || b == null ? null : true; }
  if (/^バトルゾーンにこのクリーチャーがリンクできる、カードが5枚リンクしている自分のゴッドがあれば$/.test(t)) return B.some((id) => v.linkN(id) === 5);
  if (/^バトルゾーンにリンクしているゴッドがあれば$/.test(t)) return B.some((id) => v.linked(id)) || (theirs ? theirs.some((b) => b.gl) : null);
  // 「バトルゾーンに（持ち主の書かれていない）Xが〜体以上あれば」「クリーチャーが7体以上あれば」「Xがあれば」：両方のプレイヤーの分を数える
  if ((m = t.match(/^(?:バトルゾーンに、?)?(?!自分|相手|この|手札|カード|マナ|墓地)([^、がに]{2,24}?)が(?:(\d+)体(?:以上|でも))?あれば$/)) && !/ゾーン|プレイヤー|呪文|リンク|ウエポン|クロス/.test(m[1])) {
    const nm = m[1].match(/^《([^》]+)》$/);
    const f = nm ? { nameEq: nm[1] } : parseFilter(m[1]);
    if (f.loose) return undefined;
    const n = +(m[2] || 1);
    const mine = B.filter((id) => id !== v.src && matchFilter(f, s0.cards[id].c, "battle")).length;
    if (mine >= n) return true;
    return theirs ? mine + theirs.filter((b) => matchFilter(f, v.opp(b.n), "battle")).length >= n : null;
  }
  return undefined;
}

// s7 の文のそろえ（空白なしの1行）：「パワーは+Nされ、〜」の後ろだけを読める形に
export function s7LineFB(l) {
  return l
    .replace(/^([^、。]{4,40}?あれば、)このクリーチャーのパワーは[+＋]\d+され、「[^」]+」を得、(パワー\d+以下のクリーチャーにブロックされない)/, "$1このクリーチャーは$2") // クラウド・メイフライ
    .replace(/^WS[−\-―]このクリーチャーのパワーは\+\d+され、(パワー\d+以下のクリーチャーにブロックされない)/, "ウェーブストライカーが他に2体以上あれば、このクリーチャーは$1") // ニンジャ・パンプキン
    .replace(/^(?:シビルカウント\d+[:：])?([^、。]{4,40}?合計\d+つ以上あれば、)このクリーチャーのパワーは[+＋]\d+され、「[^」]+」を得、(相手に選ばれない)/, "$1このクリーチャーは$2"); // 蒼き熱剣 デカベッタ
}
// s7（制限・離れない）の条件：undefined＝ここでは読まない。前は読めず、《サッヴァーク 〜正義ノ裁キ〜》などの「離れない」が働かなかった
export function s7CondFB(t, v) {
  let m;
  if ((m = t.match(/^(?:「ウェーブストライカー」を持つクリーチャー|ウェーブストライカー)が他に(\d+)体以上あれば$/))) { const ws = (y) => /(?:^|\n)\s*ウェーブストライカー/.test(N(y && y.c && y.c.e)); const me = v.self && v.self.c; return (v.battle || []).filter(ws).length + (v.oppBattle || []).filter(ws).length - (me && ws({ c: me }) ? 1 : 0) >= +m[1]; }
  const num = (x, n) => (typeof x === "number" ? x >= n : null);
  if ((m = t.match(/^自分のシールドゾーンに表向きのカードが(?:(\d+)枚以上)?あれば$/))) return num(v.upSh, +(m[1] || 1));
  if ((m = t.match(/^自分のマナゾーンがすべて(光|水|闇|火|自然)のカードであれば$/))) return Array.isArray(v.mana) ? v.mana.length > 0 && v.mana.every((y) => y.c && (y.c.c || []).includes(m[1])) : null;
  if ((m = t.match(/^自分のマナゾーンに裏向きのカードが(\d+)枚以上あれば$/))) return num(v.downM, +m[1]);
  if ((m = t.match(/^このクリーチャーの下に(\d+)枚以上カードがあれば$/))) return v.self ? num(v.self.u, +m[1]) : null;
  if ((m = t.match(/^このクリーチャーにクロスギアが(\d+)つ以上クロスされていれば$/))) return v.self ? num(v.self.xn, +m[1]) : null;
  if (/^封印が付いていれば$/.test(t)) return v.self ? num(v.self.sl, 1) : null;
  if (/^このターンにシールドが離れていなければ$/.test(t)) return v.shLeft == null ? null : !v.shLeft;
  return undefined;
}

// ================= コストの軽減 =================
// このターンにアンタップした自分のクリーチャー（アクア・ツヴァイソードなど）：動きの前後の盤面から { k, ids }
export function untapLogFB(prev, n, k, isCr) {
  const old = n.utT && n.utT.k === k ? n.utT.ids : [];
  const now = n.z.battle.filter((id) => prev.cards[id] && prev.cards[id].tap && prev.z.battle.includes(id) && n.cards[id] && !n.cards[id].tap && n.cards[id].c && isCr(n.cards[id].c) && !old.includes(id));
  return now.length || !(n.utT && n.utT.k === k) ? { k, ids: [...old, ...now] } : n.utT;
}
// カード自身：「〜1つにつき、このクリーチャーの召喚コストをN少なくする」で、このターンの記録・カードタイプなどを数えるもの → [{ what, per: 数え方, red, min, opt }]
const SELF = [
  [/^このターン中に捨てた自分の手札1枚につき、このクリーチャーの召喚コストを(\d+)少なくする/, "disc", "このターンに捨てた手札"],
  [/^このターンアンタップしたクリーチャー1体につき、このクリーチャーの召喚コストを(\d+)少なくする/, "untap", "このターンにアンタップしたクリーチャー"],
  [/^このターンに使った自分の呪文またはタマシード1枚につき、このクリーチャーの召喚コストを(\d+)少なくする/, "useST", "このターンに使った呪文・タマシード"],
  [/^このターンに自分が召喚したクリーチャー1体または唱えた呪文1枚につき、このクリーチャーの召喚コストを(\d+)少なくする/, "useCS", "このターンに召喚したクリーチャー・唱えた呪文"],
  [/^バトルゾーンにある、自分のカードが持つカードタイプ1つにつき、このクリーチャーの召喚コストを(\d+)少なくする/, "typeB", "自分のカードのカードタイプ"],
  [/^このクリーチャーの召喚コストを、自分のマナゾーンにあるカードタイプ1つにつき(\d+)少なくする/, "typeM", "マナゾーンのカードタイプ"],
  [/^このターン中に出した自分の、自然のクリーチャー1体または自然のタマシード1つにつき、このクリーチャーの召喚コストを(\d+)少なくする/, "entNat", "このターンに出した自然のクリーチャー・タマシード"],
  [/^このクリーチャーと同じ種族を1つでも持つ自分のクリーチャー1体につき、このクリーチャーの召喚コストを(\d+)少なくする/, "race", "同じ種族を持つ自分のクリーチャー"],
  [/^リンクしている自分のゴッド1体につき、このクリーチャーの召喚コストを(\d+)少なくする/, "link", "リンクしている自分のゴッド"],
  [/^このターン数だけ、召喚コストを(\d+)少なくする/, "turn", "ターン数"],
  [/^このクリーチャーの召喚コストを、進化元クリーチャー1体につき(\d+)少なくする/, "evoG", "進化元にするクリーチャー（墓地のクリーチャーの数まで。この数だけ進化元に選ぶ）"], // 超神星DOOM・ドラゲリオン
];
const linesOf = (card) => N(card && card.e).split("\n").map((l) => l.replace(/[(（][^()（）]*[)）]/g, "").trim());
const minOf = (l) => { let m = l.match(/コストは(\d+)以下に(?:は)?ならない/) || l.match(/、(\d+)以下に(?:は)?ならない/); if (m) return +m[1] + 1; m = l.match(/(?:コストは)?(\d+)より少なくなら/); return m ? Math.max(1, +m[1]) : 1; };
export function selfRedFB(card) {
  const out = [];
  for (const l of linesOf(card)) {
    for (const [re, per, what] of SELF) { const m = l.match(re); if (m) out.push({ per, what, red: +m[1], min: minOf(l) }); }
    let m = l.match(/^このターン、自分が呪文を唱えていれば、このクリーチャーを召喚するコストは(\d+)少なくなる/);
    if (m) out.push({ per: "cast1", what: "このターン、自分が呪文を唱えている", red: +m[1], min: minOf(l) });
    m = l.match(/^(バトルゾーンに自分の.+?が\d+体以上あれば)、このクリーチャーの召喚コストを最大(\d+)少なくしてもよい/);
    if (m) out.push({ per: "cond", cond: m[1], what: m[1], red: +m[2], min: minOf(l), opt: true });
  }
  for (const l of linesOf(card)) {
    const m = l.match(/^このクリーチャーの召喚コストを、バトルゾーンにある自分のドラゴン・クリーチャー1体につき(\d+)、マナゾーンにある自分のドラゴン・クリーチャー1体につき(\d+)、少なくする/); // 切札勝舞＆ボルメテウス -決闘の物語-
    if (m) out.push({ per: "drB", what: "バトルゾーンのドラゴン・クリーチャー", red: +m[1], min: minOf(l) }, { per: "drM", what: "マナゾーンのドラゴン・クリーチャー", red: +m[2], min: minOf(l) });
  }
  return out;
}
// 攻撃できない能力を無視する：赤翼の精霊エルラ・ルージュ（シビルカウント3：「ブロッカー」を持つクリーチャーの、相手プレイヤーを攻撃できない能力）
export function atkIgnFB(src, card, team, kws) {
  const m = N(src && src.e).match(/シビルカウント(\d+)[:：]自分の(光|水|闇|火|自然)のクリーチャーまたは(?:光|水|闇|火|自然)のタマシードが合計\d+つ以上あれば、自分の「ブロッカー」を持つクリーチャーは、そのクリーチャーが持つ相手プレイヤーを攻撃できない能力を無視する/);
  if (!m) return false;
  if (!(kws && kws.has("ブロッカー")) && !matchFilter({ kw: "ブロッカー", type: "クリーチャー" }, card)) return false;
  return (team || []).filter((c) => (c.c || []).includes(m[2]) && /クリーチャー|タマシード/.test(N(c.t))).length >= +m[1];
}
// 結晶龍 プロタゴニスト：「自分の「ビビッドロー」能力のコストを最大2少なくする」（1より少なくならない）
export const vividRedFB = (team) => (team || []).reduce((a, c) => a + +((N(c && c.e).match(/自分の「ビビッドロー」能力のコストを最大(\d+)少なくする/) || [])[1] || 0), 0);
export function selfRedN(per, { s0, id, card, v, turnN }) {
  const used = usedList(s0, v, id);
  const B = s0.z.battle.filter((b) => b !== id && s0.cards[b] && s0.cards[b].up !== false && s0.cards[b].c);
  const ty = (x, re) => re.test(N(s0.cards[x].c.t));
  const dr = (x, z) => s0.cards[x].c && v.isCr(s0.cards[x].c) && matchFilter({ word: "ドラゴン", type: "クリーチャー" }, s0.cards[x].c, z);
  if (per === "drB") return B.filter((x) => dr(x, "battle")).length;
  if (per === "drM") return s0.z.mana.filter((x) => s0.cards[x].up !== false && dr(x, "mana")).length;
  if (per === "disc") return s0.discT || 0;
  if (per === "untap") return ((s0.utT && s0.utT.k === v.turnKey && s0.utT.ids) || []).length;
  if (per === "useST") return used.filter((u) => u.as === "呪文" || u.as === "タマシード").length;
  if (per === "useCS") return used.filter((u) => u.as === "呪文" || u.as === "クリーチャー").length;
  if (per === "typeB") return cardTypeN(B.map((b) => s0.cards[b].c));
  if (per === "typeM") return cardTypeN(s0.z.mana.filter((x) => s0.cards[x].up !== false).map((x) => s0.cards[x].c));
  if (per === "entNat") return (s0.entT || []).filter((x) => x !== id && s0.cards[x] && s0.cards[x].c && (s0.cards[x].c.c || []).includes("自然") && ty(x, /クリーチャー|タマシード/)).length;
  if (per === "race") { const rs = (card.r || []); return B.filter((b) => v.isCr(s0.cards[b].c) && (s0.cards[b].c.r || []).some((r) => rs.includes(r))).length; }
  if (per === "link") return Math.round(B.filter((b) => v.linked(b)).reduce((a, b) => a + 1 / v.linkN(b), 0)); // リンクしたゴッドは何枚でも1体
  if (per === "turn") return turnN || 0;
  if (per === "evoG") return s0.z.grave.filter((x) => s0.cards[x].c && v.isCr(s0.cards[x].c)).length;
  if (per === "cast1") return s0.castT && s0.castT.t === s0.turn && s0.castT.n > 0 ? 1 : 0;
  return 0;
}
// バトルゾーンのカード：「各ターンに1度〜」「〜2体目に召喚する」など → [{ red, kind, test(card), opt, once, nth, when, cond, min, civ, killSrc }]
const teamCache = new Map();
export function teamRedFB(card) {
  const k = (card && card.e) || "";
  if (!k) return [];
  if (teamCache.has(k)) return teamCache.get(k);
  const out = [];
  const typ = (c) => N([c, ...((c && c.b) || [])].map((f) => f && f.t).join("/"));
  const race = (c, w) => [c, ...((c && c.b) || [])].some((f) => ((f && f.r) || []).some((r) => r.includes(w)));
  for (const l of linesOf(card)) {
    let m;
    if ((m = l.match(/^各ターンに1度、自身のコスト(\d+)以上のクリーチャーの召喚コストを(\d+)下げてもよい/))) out.push({ red: +m[2], kind: "creature", f: { min: +m[1] }, once: true, opt: true, min: 1 });
    if ((m = l.match(/^各ターンに1度、自分の(.+?)または(.+?)のクリーチャー、あるいは呪文を実行するコストを(\d+)少なくしてもよい/))) { const a = m[1], b = m[2]; out.push({ red: +m[3], kind: "any", test: (c, mode) => mode === "spell" || race(c, a) || race(c, b), once: true, opt: true, min: 1 }); }
    if ((m = l.match(/^(自分のマナゾーンにあるカードのコストがすべて同じなら)、自分の《([^》]+)》以外の、コスト(\d+)以上のクリーチャーの召喚コストを(\d+)少なくする/))) { const nm = m[2]; out.push({ red: +m[4], kind: "creature", f: { min: +m[3] }, test: (c) => N(c.n) !== nm, cond: m[1], min: 1, civ: /文明の数/.test(l) }); }
    if ((m = l.match(/^このカードがどのクリーチャーにもクロスされていない時、自分のクリーチャーを召喚する時支払うコストは(\d+)少なくなる/))) out.push({ red: +m[1], kind: "creature", nocross: true, min: 1 });
    if ((m = l.match(/^各ターン、はじめて使う自分のクリーチャー以外のカードのコストを(\d+)少なくしてもよい/))) out.push({ red: +m[1], kind: "any", test: (c, mode) => mode !== "creature", opt: true, min: 1, nth: "nonCr", nthN: 1 });
    if ((m = l.match(/^自分が各ターン(\d+)体目に召喚するクリーチャーのコストを最大(\d+)少なくしてもよい/) || l.match(/^各ターン、(\d+)番目に召喚する自分のクリーチャーのコストを最大(\d+)少なくしてもよい/))) out.push({ red: +m[2], kind: "creature", opt: true, min: 1, nth: "cr", nthN: +m[1] });
    if ((m = l.match(/^自分のターン中、初めて召喚する自分の「ブロッカー」を持つクリーチャーのコストを(\d+)少なくする。それがNEOクリーチャーなら、さらに(\d+)少なくする/))) out.push({ red: +m[1], kind: "creature", f: { kw: "ブロッカー", type: "クリーチャー" }, neo: +m[2], own: true, min: 1, nth: "blk", nthN: 1 });
    if ((m = l.match(/^自分のターン中、初めて実行する自分の水の、コマンド、禁断クリーチャーまたはフィールドのコストを(\d+)少なくする/))) out.push({ red: +m[1], kind: "any", test: (c) => (c.c || []).includes("水") && (race(c, "コマンド") || (/禁断/.test(typ(c)) && /クリーチャー/.test(typ(c))) || /フィールド/.test(typ(c))), own: true, min: 1, nth: "ins", nthN: 1 });
    if ((m = l.match(/^コスト(\d+)以上で、カードに能力が書かれていないクリーチャーの召喚コストを(\d+)少なくしてもよい/))) out.push({ red: +m[2], kind: "creature", f: { min: +m[1], vanilla: true, type: "クリーチャー" }, opt: true, min: 1 });
    if ((m = l.match(/^水晶武装\d+[:：](自分のマナゾーンに裏向きのカードが\d+枚以上あれば)、自分の呪文を唱える時、自分のマナゾーンにある無色カードをすべての文明のカードとして扱い、自分の呪文を唱えるコストを(\d+)少なくする/))) out.push({ red: +m[2], kind: "spell", cond: m[1], min: 1 });
  }
  for (const l of linesOf(card)) {
    const m = l.match(/^各ターン、自分の2(?:体|枚)目以降の(クリーチャーの召喚|呪文を唱える)コストを(\d+)少なくする/); // 芸達者 ネタナラク
    if (m) out.push({ red: +m[2], kind: /呪文/.test(m[1]) ? "spell" : "creature", min: 1, nth: /呪文/.test(m[1]) ? "sp" : "cr", nthN: 2, ge: true });
  }
  for (const l of linesOf(card)) {
    let m;
    if ((m = l.match(/^自分の([^、。]+?)の召喚コストを、バトルゾーンにある自分の([^、。]+?)1体につき(\d+)少なくしてもよい/))) { const f = parseFilter(m[1]), pf = parseFilter(m[2]); if (!f.loose && !pf.loose) out.push({ red: +m[3], kind: "creature", f, per: pf, opt: true, min: minOf(l) }); } // ラブ・ドラッチ
    if ((m = l.match(/^マナゾーンにある自分の、?「マナ爆誕」を持つクリーチャーを召喚するコストを最大(\d+)少なくしてもよい/))) out.push({ red: +m[1], kind: "creature", inMana: true, test: (c) => [c, ...((c && c.b) || [])].some((f) => /(?:^|\n)\s*マナ爆誕/.test(N(f && f.e))), opt: true, min: minOf(l) }); // 大地幻獣ガガマル
    if ((m = l.match(/^このクリーチャーの下に重ねたカード1枚につき、自分の呪文を唱えるコストを(\d+)少なくする/))) out.push({ red: +m[1], kind: "spell", under: true, min: minOf(l) }); // 「魔力」の極 ダークマター
    if ((m = l.match(/^自分のカードを使うコストを、そのカードが持つ文明1つにつき(\d+)少なくする/))) out.push({ red: +m[1], kind: "any", perCiv: true, min: minOf(l) }); // 邪帝縫合王 ザ＝デッドルナ
    if ((m = l.match(/^自分のクロスギアをジェネレート(?:またはクロス)?する(?:時、支払う)?コスト(?:は|を)(\d+)少なく/) || l.match(/^自分のクロスギアをジェネレートしたりクロスするコストは(\d+)少なく/))) out.push({ red: +m[1], kind: "any", test: (c) => /クロスギア/.test(typ(c)), civ: /文明の数より/.test(l), min: minOf(l) }); // ヨイチ・シャリオン・ゴウソク・タキオンアーマー
    if ((m = l.match(/^自分の手札のオリジン・NEOクリーチャーに「NEO進化クリーチャーとして召喚する場合、コストを(\d+)少なくする/))) out.push({ red: +m[1], kind: "creature", inHand: true, neoEvo: true, f: { word: "オリジン" }, test: (c) => /NEO/.test(typ(c)), opt: true, min: 1 }); // 光器ワカヒルメ
    if ((m = l.match(/^自分の城を要塞化するコストを(\d+)少なくする/))) out.push({ red: +m[1], kind: "any", test: (c) => /城/.test(typ(c)), civ: /文明の数より/.test(l), min: minOf(l) }); // 城門の精霊ルレーヴァ
  }
  teamCache.set(k, out);
  return out;
}
export const teamHitFB = (r, card, mode) => (r.kind === "any" || r.kind === mode) && (!r.f || matchFilter(r.f, card)) && (!r.test || r.test(card, mode));
// 支払いの画面の軽減の行。ctx：{ id, card, mode, s0, v, base, mine:[{id,c,cross}], myTurn, turnN, sub }
export function costRowsFB(ctx) {
  const { id, card, mode, s0, v, base, mine } = ctx;
  const out = [];
  const cap = (red, min) => Math.max(0, Math.min(red, base - Math.max(1, min)));
  if (mode === "creature")
    selfRedFB(card).forEach((r, i) => {
      const n = r.per === "cond" ? (v.sub(r.cond) === true ? 1 : 0) : selfRedN(r.per, ctx);
      const red = cap(n * r.red, r.min);
      out.push({ key: `fbs${i}`, type: "toggle", red, floor: 1, label: `${r.what}：コストを${r.red}少なく`, note: `${r.opt ? "使うか選べる" : "強制"}・いま${n}・コストは${r.min}より少なくならない`, on: red > 0, src: null });
    });
  const nthOf = { cr: (c) => v.isCr(c), nonCr: (c) => !v.isCr(c), sp: (c) => /呪文/.test(N(c.t)), blk: (c) => matchFilter({ kw: "ブロッカー", type: "クリーチャー" }, c), ins: null };
  mine.forEach((b) =>
    teamRedFB(b.c).forEach((r, i) => {
      if (!teamHitFB(r, card, mode)) return;
      const key = `fb${b.id}_${i}`;
      if (r.once && (s0.redOnce || {})[key] === s0.turn) return;
      if (r.own && !ctx.myTurn) return;
      if (r.nocross && b.cross != null && s0.z.battle.includes(b.cross)) return;
      if (r.cond && v.sub(r.cond) !== true) return;
      if (r.nth) {
        const t = r.nth === "ins" ? (c) => r.test(c, "") : nthOf[r.nth];
        const n = v.useIds.filter((x) => x !== id && s0.cards[x] && s0.cards[x].c && t(s0.cards[x].c)).length;
        if (r.ge ? n < r.nthN - 1 : n !== r.nthN - 1) return;
      }
      if (r.inHand && !s0.z.hand.includes(id)) return;
      if (r.inMana && !s0.z.mana.includes(id)) return;
      const num = r.per ? s0.z.battle.filter((x) => x !== id && s0.cards[x] && s0.cards[x].up !== false && s0.cards[x].c && matchFilter(r.per, s0.cards[x].c, "battle")).length : r.under ? ((s0.cards[b.id] || {}).under || []).length : r.perCiv ? (card.c || []).length : 1;
      if (!num) return;
      const red0 = r.red * num + (r.neo && /NEO/.test(N(card.t)) ? r.neo : 0);
      const min = Math.max(r.min || 1, r.civ ? (card.c || []).length : 1);
      out.push({ key, type: "toggle", red: cap(red0, min), floor: 1, s6: true, once: !!r.once, src: b.id, label: `《${b.c.n || ""}》：コストを${red0}少なく`, note: `${r.once ? "各ターンに1度・" : ""}${r.opt ? "使うか選べる" : "強制"}・コストは${min}より少なくならない`, on: true });
    })
  );
  return out;
}

// ================= クロスギアをクロスするコスト =================
// クロスギア g を自分のクリーチャー t にクロスする時：{ cost, civs, free }。前は「クロスする」ボタンがいつもコストなしだった。
// g・t：{ id, c }、team：バトルゾーンの自分のカード [{ id, c, cross }]、linked：t がリンクしているか
const nameList = (s) => [...s.matchAll(/《([^》]+)》/g)].map((x) => x[1]);
function tgtOkFB(w, t, linked) {
  if (/リンクしているゴッド/.test(w)) return (matchFilter({ evo: true, type: "進化" }, t.c, "battle") || !!linked);
  const ns = nameList(w);
  if (ns.length) return ns.some((n) => (/とある/.test(w) ? matchFilter({ name: N(n) }, t.c, "battle") : N(t.c.n) === N(n) || matchFilter({ name: N(n) }, t.c, "battle")));
  if (/^(?:自分の)?クリーチャー(?:\d+体)?$/.test(w)) return true;
  const f = parseFilter(w.replace(/^自分の/, ""));
  return !f.loose && matchFilter(f, t.c, "battle");
}
export function crossCostFB(g, t, team, linked, noRed) {
  const gl = linesOf(g.c), tl = linesOf(t.c);
  const up = (team || []).filter((x) => x.c);
  const r = { cost: costNum(g.c.k), civs: [...(g.c.c || [])], free: false };
  for (const l of gl) {
    let m;
    if ((m = l.match(/^(?:このクロスギアを|このカードは)、?コストを支払わずに、?(.+?)にクロスしてもよい/) || l.match(/^このカードをコストを支払わずに、?(.+?)にクロスしてもよい/) || l.match(/^(.+?)に、このカードをコストを支払わずにクロスしてもよい/)) && tgtOkFB(m[1], t, linked)) return { ...r, cost: 0, free: true };
  }
  { const m = N(g.c.e).match(/(?:^|\n)\[(光|水|闇|火|自然)\((\d+)\)\]を支払って、このクロスギアをクリーチャーにクロスしてもよい/); if (m && +m[2] < r.cost) (r.cost = +m[2]), (r.civs = [m[1]]); } // 次元の超銀河弓 ANOTHER
  if (tl.some((l) => /^自分のクロスギアを、?コストを支払わずにこのクリーチャーにクロスしてもよい/.test(l) || (linked && /^このクリーチャーがリンクしている時、このクリーチャーにクロスギアをコストを支払わずにクロスしてもよい/.test(l)))) return { ...r, cost: 0, free: true };
  if (up.some((x) => linesOf(x.c).some((l) => /^自分のクロスギアを、?コストを支払わずに自分のクリーチャーにクロスしてもよい/.test(l) || (x.cross === t.id && x.id !== g.id && /^これをクロスしたクリーチャーに、コストを支払わずにクロスギアをクロスしてもよい/.test(l))))) return { ...r, cost: 0, free: true };
  if (noRed) return r;
  let red = 0;
  const add = (ls, re, ok = true) => ls.forEach((l) => { const m = l.match(re); if (m && ok) red += +m[1]; });
  add(gl, /^このカードをサムライ・クリーチャーにクロスする時、そのコストを(?:最大)?(\d+)少なくしてもよい/, matchFilter({ word: "サムライ" }, t.c, "battle"));
  add(tl, /^(?:このクリーチャーにクロスギアを|クロスギアをこのクリーチャーに)クロスする時、支払うコストは(?:最大)?(\d+)少なくなる/);
  up.forEach((x) => add(linesOf(x.c), /^自分のクロスギアをジェネレート(?:または|したり)クロスする(?:時、支払う)?コストは(\d+)少なくなる/));
  return { ...r, cost: r.cost > 0 ? Math.max(1, r.cost - red) : 0 };
}
// 支払いに使うマナを選ぶ：mana [{ id, civs }]（アンタップしているもの）から n 枚。文明 civs をそれぞれ別のカードで払えなければ null
export function payPickFB(mana, n, civs) {
  if ((mana || []).length < n || (civs || []).length > n) return null;
  const left = [...mana].sort((a, b) => a.civs.length - b.civs.length);
  const go = (i, used) => {
    if (i >= civs.length) return used;
    for (const m of left) { if (used.includes(m.id) || !m.civs.includes(civs[i])) continue; const r = go(i + 1, [...used, m.id]); if (r) return r; }
    return null;
  };
  const got = go(0, []);
  if (!got) return null;
  while (got.length < n) { // 残りは、文明が少なく、同じ文明が多く残っているカードから
    const rest = left.filter((m) => !got.includes(m.id));
    const num = (m) => Math.min(...(m.civs.length ? m.civs.map((c) => rest.filter((x) => x.civs.includes(c)).length) : [99]));
    rest.sort((a, b) => a.civs.length - b.civs.length || num(b) - num(a));
    got.push(rest[0].id);
  }
  return got;
}

// ================= 種族・名前の追加（バトルゾーンの常在） =================
// 「種族に〜を追加する」：前は一部の書き方だけで、ほかは表示だけだった → [{ who: self|all|others|equip, f, races, names, zones, cond, sf, ac }]
const raceCache = new Map();
export function raceRulesFB(card) {
  const k = N(card && card.e);
  if (!/種族に[^。\n]*追加/.test(k)) return [];
  if (raceCache.has(k)) return raceCache.get(k);
  const out = [];
  for (const l0 of linesOf(card))
    for (const s0 of l0.split("。")) {
      const m = s0.match(/種族に(.+?)を追加(?:する|し)/);
      if (!m || /(?:この|その)ターン|ターン最初|選ぶ|^[^、]*(?:バトルゾーン|マナゾーン|墓地|手札|山札)(?:、|と)(?:墓地|マナゾーン|手札|山札|バトルゾーン)[^、]*にある自分の.+?はすべて、|^すべてのゾーン/.test(s0) && !/そしてバトルゾーンにあるカードは/.test(s0)) continue;
      let s = s0.trim();
      const r = { who: null, f: null, races: m[1].replace(/[「」]+/g, "、").split(/、|と/).map((x) => x.trim()).filter(Boolean), names: [], cond: "", sf: false, ac: false, zones: null };
      const nm = s.match(/名前に《([^》]+)》を追加する/);
      if (nm) r.names = [nm[1]];
      s = s.replace(/^SF\s*[−\-ー―–]\s*/, () => ((r.sf = true), "")).replace(/^AC\s*[−\-ー―–]\s*/, () => ((r.ac = true), "")).replace(/^革命\d+\s*[−\-ー―–:：]\s*/, "");
      const c = s.match(/^(.+?(?:があれば|あれば|なら))、(.+)$/);
      if (c) (r.cond = c[1]), (s = c[2]);
      let h;
      if (/そしてバトルゾーンにあるカードは/.test(s)) (r.who = "zones"), (r.zones = ["mana", "deck", "grave", "battle"]), (r.f = {}); // ユニバース・ラピア
      else if (/^このクリーチャー/.test(s)) r.who = "self";
      else if (/^これを(?:クロス|装備)したクリーチャー/.test(s)) r.who = "equip";
      else if ((h = s.match(/^(?:バトルゾーンにある)?、?(自分の)?(他の)?、?(.*?クリーチャー|[^、。]+?)(?:すべてのパワーは|すべては|はすべて|は|すべてに)/))) {
        if (!h[1] && !/^バトルゾーンにある/.test(s)) continue;
        const f = /^クリーチャー$/.test(h[3]) ? { type: "クリーチャー" } : parseFilter(h[3]);
        if (f.loose) continue;
        r.who = h[2] ? "others" : "all";
        r.f = f;
      } else continue;
      out.push(r);
    }
  raceCache.set(k, out);
  return out;
}
// このターンだけの追加（バトルゾーンのクリーチャーに付いた「覚えておく効果」の文から）
export const tmpRacesFB = (text) => { const m = N(text).match(/種族に(.+?)を追加する/); return m ? m[1].replace(/[「」]+/g, "、").split(/、|と/).map((x) => x.trim()).filter(Boolean) : []; };
// 盤面 s（変えてよい）に種族・名前を足す。元のカードは _cvOrg に残す（civAddUndo が戻す）。env：{ isCr, ig(x), sfOn(id), cond(text, id, s) }
export function raceApplyFB(s, env) {
  const live = s.z.battle.filter((b) => s.cards[b] && s.cards[b].up !== false && s.cards[b].c && !env.ig(s.cards[b]));
  const put = (id, races, names) => {
    const x = s.cards[id];
    const have = [x.c, ...(x.c.b || [])].flatMap((f) => (f && f.r) || []);
    const addR = races.filter((r) => !have.includes(r));
    const nl = names.map((n) => `バトルゾーンにある間、このクリーチャーは名前に《${n}》を追加する`).filter((l) => !String(x.c.e || "").includes(l));
    if (!addR.length && !nl.length) return;
    s.cards[id] = { ...x, c: { ...x.c, r: [...(x.c.r || []), ...addR], ...(nl.length ? { e: [x.c.e || "", ...nl].join("\n") } : {}), _cvOrg: x.c._cvOrg || x.c, _cvAdd: x.c._cvAdd || [], _cvAddR: [...(x.c._cvAddR || []), ...addR] } };
  };
  const cr = (b) => s.cards[b] && s.cards[b].up !== false && s.cards[b].c && env.isCr(s.cards[b].c);
  const hits = [];
  for (const b of live)
    for (const r of raceRulesFB(s.cards[b].c)) {
      if (r.sf && !env.sfOn(b)) continue;
      if (r.ac && !s.z.battle.some((x) => s.cards[x] && s.cards[x].cross === b)) continue;
      if (r.cond && env.cond(r.cond, b, s) !== true) continue;
      const ids = r.who === "self" ? [b] : r.who === "equip" ? (s.cards[b].cross != null && cr(s.cards[b].cross) ? [s.cards[b].cross] : []) : r.who === "zones" ? r.zones.flatMap((z) => s.z[z] || []) : s.z.battle.filter((x) => cr(x) && (r.who !== "others" || x !== b) && matchFilter(r.f, s.cards[x].c, "battle"));
      ids.filter((id) => s.cards[id] && s.cards[id].c).forEach((id) => hits.push([id, r.races, r.names]));
    }
  (s.tmp || []).forEach((t) => { const rs = t && t.id != null && cr(t.id) && s.z.battle.includes(t.id) ? tmpRacesFB(t.text) : []; if (rs.length) hits.push([t.id, rs, []]); });
  hits.forEach((h) => put(...h));
}
// parseSentence の追加：クロスギアをコストを支払わずにクロスする（装刃 レオ・インパクト・炎水剣オンセン・サバキ・クイック・ディフェンス）
export function extraFB(s) {
  if (/^(?:コストを支払わずに、?)?(?:バトルゾーンにある)?自分の(?:他の)?クリーチャー1体に、?(?:コストを支払わずに、?)?(?:これを|このクロスギアを)?クロスしてもよい。?$/.test(s) || /^(?:これ|このクロスギア)をコストを支払わずに自分の(?:他の)?クリーチャー(?:1体)?にクロスしてもよい。?$/.test(s)) return [{ k: "crossto" }];
  if (/^このターン、次に自分が唱える呪文のコストを最大\d+少なくする。?$|^このターン、バトルゾーンにある自分のクリーチャー1体は「パワーアタッカー\+\d+」を得、シールドをさらに1枚ブレイクする。?$/.test(s)) return stepsFB(s, parseBody); // 音愛楽団 ブリーチ・爆双ブルカノ・フドウ
  { const m = s.match(/^このターン、自分のクリーチャー(?:をバトルゾーンに出した|が出た)時、そのクリーチャーは((?:「[^」]+」と?)+)を得る。?$/); if (m) return [{ k: "fxfb", op: "entGrant", kws: m[1].match(/[^「」]{2,}/g), text: `このターンに出る自分のクリーチャーに${m[1]}を与える` }]; } // 鎧亜戦隊ディス・ミュージック
  if (/^これをタップする。?$/.test(s)) return [{ k: "fxfb", op: "tapThis", text: "これをタップする" }];
  if (/^このクロスギアを外す(?:る)?。?$/.test(s)) return [{ k: "fxfb", op: "uncross", text: "このクロスギアを外す" }];
  if (/^とどまらせる。?$/.test(s)) return [{ k: "fxfb", op: "stay", text: "とどまらせる" }];
  if (/^(?:このカードの|このクリーチャーの)?下にあるカードをすべて墓地に置く。?$/.test(s)) return [{ k: "fxfb", op: "underGrave", text: "下にあるカードをすべて墓地に置く" }];
  { const m = s.match(/^自分のマナゾーンにある裏向きのカードを(\d+)枚、表向きにする。?$/); if (m) return [{ k: "fxfb", op: "manaUp", n: +m[1], text: `マナゾーンの裏向きのカードを${m[1]}枚、表向きにする` }]; }
  if (/^自分のドラグハートを1枚(?:選び)?、超次元ゾーンに戻す。?$/.test(s)) return [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "hyper", f: { word: "ドラグハート" }, cond: "ドラグハート" }];
  if (/^このクリーチャーを山札に戻し、シャッフルする。?$/.test(s)) return [{ k: "self", to: "deck", bottom: false, may: false }, { k: "shuffle" }]; // 龍炎凰インフィニティ・フェニックス
  return null;
}
// 「タップされていない〜を攻撃できる」：クロスギア・ウエポンの文（equip）・このターンの効果の文（tmp）が、相手のクリーチャー oc に効くか
export function untapAtkFB(text, oc, kind) {
  for (const l of N(text).split(/\n|。/)) {
    if (kind === "equip" && !/^これを(?:クロス|装備)した(?:クリーチャー)は/.test(l.trim())) continue;
    const m = l.match(/(?:タップされていない|アンタップしている|アンタップされている|タップしていない)([^、。]{1,24}?)を攻撃できる/);
    if (!m) continue;
    const f = parseFilter(m[1].replace(/^相手の/, ""));
    if (!f.loose && matchFilter(f, oc, "battle")) return true;
  }
  return false;
}
// 「このクリーチャーが攻撃できる時、〜してもよい」（死神戦鬼ベル・ヘル・デ・バラン）：メテオバーンの「攻撃できる時」と同じボタンで使う
export function atkAbleFB(card) {
  const l = linesOf(card).find((x) => /^このクリーチャーが攻撃できる時、/.test(x));
  return l ? { self: true, text: l.replace("攻撃できる時、", "攻撃する時、") } : null;
}
// 「相手のシールドをブレイクする時、〜見せる。その中のカード1枚よりコストが小さい〜を1体、〜から出してもよい。その後、ブレイクする」→ { from, f }
export function showBrkFB(card) {
  const m = N(card && card.e).match(/相手はかわりにそのシールドをすべてのプレイヤーに見せる。(?:そのシールドの|その)中のカード1枚よりコストが小さい、?(.+?)を1体、自分の(手札|超次元ゾーン)からバトルゾーンに出してもよい/);
  if (!m) return null;
  const f = parseFilter(m[1]);
  return f.loose ? null : { from: m[2] === "手札" ? "hand" : "hyper", f, w: m[1] };
}
// 見せたシールドごとの一番大きいコスト costs → シールド1つにつき1組の手順
export function showBrkStepsFB(card, costs) {
  const r = showBrkFB(card);
  return r ? costs.filter((k) => k > 0).map((k) => [{ k: "pick", from: r.from, n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: { ...r.f, max: k - 1 }, cond: `コスト${k - 1}以下の${r.w}（見せたシールドのカードよりコストが小さい）` }]) : [];
}
// 「離れる時、かわりに〜」の払い方の書き直し → { cost, after（残ったあとの手順） } か { dest } か null
export function s4CostFB(body) {
  const b = N(body);
  let m;
  const flip = [{ k: "flipself", may: false, untap: false, text: "裏返す" }];
  if ((m = b.match(/^(?:クロスギア側|《([^》]+)》側)に裏返す$/))) return { cost: "とどまらせる", after: m[1] ? [{ ...flip[0], name: m[1] }] : flip }; // ボルメテウス・竜装・ドラゴン・イエス・コレヨリ・ギガントレット
  if (/^(?:このカードの)?下(?:にある|の)カードをすべて墓地に置き、このクリーチャーをクロスギア側に裏返す$/.test(b)) return { cost: "下にあるカードをすべて墓地に置く", after: flip }; // 魔導竜バジュラ
  if (/^とどまらせ/.test(b)) return { cost: "とどまらせる" }; // 聖沌大忍者 ムクジュメッド
  if (/^裏向きにして(?:自分の)?マナゾーンに置く$/.test(b)) return { dest: { to: "mana", down: true } }; // 豊穣のシダン マグノリア
  if (/^裏向きにして自分のシールドゾーンに新しいシールドとして置く$/.test(b)) return { dest: { to: "shield" } };
  if (/^表向きのまま新しいシールドとして(?:自分の)?シールドゾーンに置く$/.test(b)) return { dest: { to: "shield", upf: true } };
  if ((m = b.match(/^自分の手札にあるクリーチャーを(\d+)体、このクリーチャーの下に置く$/))) return { cost: `自分の手札からクリーチャーを${m[1]}体、このクリーチャーの下に置く` };
  if ((m = b.match(/^自分のマナゾーンにあるカードを(\d+)枚、好きな順序で山札の下に置く$/))) return { cost: `自分のマナゾーンからカードを${m[1]}枚選び、好きな順序で山札の一番下に置く` };
  if ((m = b.match(/^カードを(\d+)枚、自分の墓地から山札の一番下に、好きな順序で置く$/))) return { cost: `カードを${m[1]}枚、自分の墓地から山札の一番下に好きな順序で置く` };
  if ((m = b.match(/^((?:光|水|闇|火|自然)のコスト\d+)の手札を1枚捨てる$/))) return { cost: `自分の手札から${m[1]}のカードを1枚捨てる` };
  if ((m = b.match(/^その下に重ねたカードを(\d+)枚、自分の墓地に置く$/))) return { cost: `このクリーチャーの下にあるカードを${m[1]}枚選び、墓地に置く` };
  return null;
}
// 手順 fxfb：盤面 s だけで終わる処理。fxfbCan：払えるか
export const fxfbCan = (x, s) => { if (/^gb/.test(x.op)) return fxgbCan(x, s); const w = s.cards[x.src]; if (!w) return false; if (x.op === "tapThis") return !w.tap; if (x.op === "underGrave") return (w.under || []).length > 0; if (x.op === "manaUp") return s.z.mana.filter((m) => s.cards[m].up === false).length >= x.n; if (x.op === "uncross") return w.cross != null; return true; };
export function fxfbRun(x, api) {
  if (x.op === "stay") return [];
  if (/^gb/.test(x.op)) return fxgbRun(x, api); // 全カード点検 gb（src/fx/gb.js）
  api.change(`効果：${x.text}`, (s) => {
    const w = s.cards[x.src];
    if (!w) return;
    if (x.op === "entGrant") s.entG = [...(Array.isArray(s.entG) ? s.entG : []).filter((g) => g.k === x.key), { k: x.key, kws: x.kws, ref: x.src, srcName: w.n }];
    if (x.op === "tapThis") s.cards[x.src] = { ...w, tap: true };
    if (x.op === "uncross") s.cards[x.src] = { ...w, cross: null };
    if (x.op === "underGrave") { const u = w.under || []; s.cards[x.src] = { ...w, under: [] }; s.z.grave = [...s.z.grave, ...u.filter((i) => !s.z.grave.includes(i))]; }
    if (x.op === "manaUp") s.z.mana.filter((m) => s.cards[m].up === false).slice(-x.n).forEach((m) => (s.cards[m] = { ...s.cards[m], up: true }));
  });
  return [];
}
// 「〜なければ（あれば）、このクリーチャーは攻撃できない」：parseIf で読めなかった条件。true＝攻撃できない、undefined＝ここでは読まない
// v：fbView に { id, atkL, dT, crossed, castle, rec（このターンの記録 b7T）, oppSh, link, aura } を足したもの
export function atkCondFB(cond0, neg, v) {
  const t = N(cond0).replace(/^G・G・G[:：]/, "").trim();
  const { s0, id } = v;
  const me = s0.cards[id];
  const cr = (b) => s0.cards[b] && s0.cards[b].up !== false && s0.cards[b].c && v.isCr(s0.cards[b].c);
  const own = s0.z.battle.filter(cr);
  const ob = v.vs && v.os && Array.isArray(v.os.battle) ? v.os.battle.filter((o) => o && o.n && !o.nc) : null;
  const rec = v.rec || {};
  const other = [...new Set((v.atkL || []).filter((x) => x !== id && s0.cards[x]))]; // 12-25：「2体以上」は、同じクリーチャーの2回の攻撃を2体と数えない
  const used = usedList(s0, v, null);
  let m, r;
  const yes = (b) => (b == null ? undefined : neg ? !b : !!b);
  if ((m = t.match(/^バトルゾーンに自分のパワー(\d+)以上のクリーチャーがい$/))) return yes(own.some((b) => v.pow(b) >= +m[1]));
  if (/^自分の手札が相手より多く$/.test(t)) return v.oppHand == null ? undefined : yes(s0.z.hand.length > v.oppHand);
  if ((m = t.match(/^自分の手札が(\d+)枚以下で$/))) return yes(s0.z.hand.length <= +m[1]);
  if ((m = t.match(new RegExp(`^自分のマナゾーンに(${CV})のカードと(${CV})の(?:文明|カード)が$`)))) return yes([m[1], m[2]].every((c) => s0.z.mana.some((x) => v.civs(s0, x).includes(c))));
  if (/^相手にシールドが1枚も$/.test(t)) return v.oppSh == null ? undefined : yes(v.oppSh > 0);
  if ((m = t.match(/^このターン(?:中)?に?、?自分のクリーチャー(?:が(\d+)体以上バトルゾーンに出てい|をバトルゾーンに出してい)$/))) return yes((rec.ent || []).length >= +(m[1] || 1));
  if ((m = t.match(/^このターン(?:中)?に?、?自分の([^、。]+?クリーチャー)をバトルゾーンに出してい$/)) && !(r = parseFilter(m[1])).loose) return yes((s0.entT || []).some((x) => s0.cards[x] && s0.cards[x].c && matchFilter(r, s0.cards[x].c, "battle"))); // Q&A 35806：白騎士の精霊アルドラ
  if (/^このターン(?:中)?に?、?(?:カードが自分のシールドゾーンに|自分のシールドゾーンにカードが)置かれてい$/.test(t)) return yes((rec.si || 0) > 0);
  if (/^このターン(?:中)?に?、?カードが自分のシールドゾーンを離れてい$/.test(t)) return yes((rec.so || 0) > 0);
  if ((m = t.match(/^このターン(?:中)?に?、?他のクリーチャーが(\d+)体以上攻撃してい$/))) return yes(other.length >= +m[1]);
  if ((m = t.match(/^自分の(.+?)がこのターン攻撃してい$/)) && !(r = parseFilter(m[1])).loose) return yes((v.atkL || []).some((x) => s0.cards[x] && s0.cards[x].c && matchFilter(r, s0.cards[x].c, "battle")));
  if (/^ハイパーモード状態で$/.test(t)) return yes(!!(me && me.hy));
  if ((m = t.match(/^自分の墓地にあるカードが(\d+)枚より少(?:な)?$/))) return s0.z.grave.length < +m[1];
  if (/^自分のシールドゾーンに城が$/.test(t)) return v.castle == null ? undefined : yes(v.castle > 0);
  if (/^相手のクリーチャーの数が自分より多$/.test(t)) return ob ? ob.length > own.length : undefined;
  if (/^他に自分のクリーチャーが$/.test(t)) return yes(own.some((b) => b !== id));
  if ((m = t.match(/^カードが(\d+)枚以上含まれてい$/))) return yes(1 + ((me && me.under) || []).length >= +m[1]);
  if (/^このクリーチャーにクロスギアが1枚もクロスされてい$/.test(t)) return yes(!!v.crossed);
  if (/^バトルゾーンにタップされていないクリーチャーが他に1体でも$/.test(t)) return yes(own.some((b) => b !== id && !s0.cards[b].tap) || (ob || []).some((o) => !o.tap));
  if (/^バトルゾーンにタップされていない自分のクリーチャーが他に1体でも$/.test(t)) return yes(own.some((b) => b !== id && !s0.cards[b].tap));
  if ((m = t.match(/^(?:自分の)?アビスが(\d+)つ以上$/))) return yes(s0.z.battle.filter((b) => s0.cards[b].up !== false && s0.cards[b].c && matchFilter({ word: "アビス" }, s0.cards[b].c, "battle")).length >= +m[1]);
  if ((m = t.match(/^このターン(?:中)?に?、?自分が呪文を(\d+)枚以上唱えてい$/))) return yes((v.turnKey ? castNow(s0, v.turnKey) : s0.castT && s0.castT.t === s0.turn ? s0.castT.n : 0) >= +m[1]);
  if ((m = t.match(/^このターン(?:中)?に?、?自分がカードを(\d+)枚以上引いてい$/))) return yes((s0.drawT || 0) >= +m[1]);
  if (/^このターン(?:中)?に?、?自分がクリーチャーではないカードを実行してい$/.test(t)) return yes(used.some((u) => u.as !== "クリーチャー"));
  if (/^このターン、自分がタマシードを使うか呪文を唱えてい$/.test(t)) return yes(used.some((u) => u.as === "呪文" || u.as === "タマシード"));
  if (/^このターン(?:中)?に?、?(?:クリーチャー|エレメント)が破壊されてい$/.test(t)) return v.dT == null ? undefined : yes(v.dT);
  if (/^(?:このクリーチャーは、?)?リンクしてい$/.test(t)) return yes(!!v.link);
  if (/^オーラが付いてい$/.test(t)) return yes(!!v.aura);
  return undefined;
}
// 自分の墓地のカードに「ナイトラッシュ[文明(N)]」を与えるカード（ハネ＝バーシー）→ { civ, n } か null
export function nightGrantFB(team, card) {
  for (const c of team || []) { const m = N(c && c.e).match(/自分の墓地にある([^。\n]+?)すべてに「ナイトラッシュ\[([^\]()（）]*?)[（(](\d+)[)）]\]」を与える/); if (m) { const f = parseFilter(m[1]); if (!f.loose && matchFilter(f, card, "grave")) return { civ: m[2], n: +m[3] }; } }
  return null;
}
// 相手のクリーチャーのブレイクを減らす：邪嵐 ワニュウ＝インワン（シビルカウント3：相手のタップしているクリーチャーは1つ少なくブレイク）。team：そのカードを持つプレイヤーのカード
export const brkLessFB = (team) => (team || []).reduce((a, c) => { const m = N(c && c.e).match(/シビルカウント(\d+)[:：]自分の(光|水|闇|火|自然)の、?クリーチャーまたはタマシードが合計\d+つ以上あれば、相手のタップされているクリーチャーのパワーを-\d+し、それらはシールドを1つ少なくブレイクする/); return a + (m && team.filter((x) => x && (x.c || []).includes(m[2]) && /クリーチャー|タマシード/.test(N(x.t))).length >= +m[1] ? 1 : 0); }, 0);
// 「このターン、自分のクリーチャーが出た時、そのクリーチャーは〜を得る」（fxfb の entGrant）：このターンの記録 s.entG を、新しく出たクリーチャーに付ける
export function entGrantFB(prev, n, key, isCr) {
  const gs = (Array.isArray(n.entG) ? n.entG : []).filter((g) => g.k === key);
  if (!gs.length) return;
  const ids = n.z.battle.filter((b) => cameIn(prev, n, b) && n.cards[b] && n.cards[b].up !== false && n.cards[b].c && isCr(n.cards[b].c));
  if (ids.length) n.tmp = [...(n.tmp || []), ...ids.flatMap((id) => gs.map((g) => ({ id, text: `このターン、${g.kws.map((k) => `「${k}」`).join("と")}を与える`, until: "turn", power: 0, kws: g.kws, bplus: 0, ref: g.ref, srcName: g.srcName, n: 1 })))];
}
// ブレイクするシールドの中の呪文を、攻撃した側が唱える：ブルー・メルキス・光器マリアンナ（S・トリガーを持つ呪文："strig"）・ハカイ・デストロイヤー（すべての呪文："all"）
export const brkSpellFB = (card) => { const t = N(card && card.e); return /相手はそのシールドを手札に加えるかわりに見せる。その中の「S・トリガー」を持つ呪文をすべて、自分がコストを支払わずに唱え/.test(t) ? "strig" : /そのシールドの中の呪文をすべて、自分がコストを支払わずに唱え/.test(t) ? "all" : null; };
