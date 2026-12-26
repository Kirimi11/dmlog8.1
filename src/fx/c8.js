import { atkAfterSwap } from "./atkSwap.js"; // 入れ替わったクリーチャーが攻撃を引き継ぐ
// 追加の文の読み取り（担当 c・7回目）
// normC8：cleanText の中（normC7 のはじめ）で、読める書き方に言いかえる（まとめて印にする）
// extra_c8：本体で「手で処理」になった文を手順にする（extra_c7 から呼ぶ）
// fxc8Run：{ k: "fxc8", op } の手順を一人回し・対戦で実行する（SoloPlay.jsx の runStep から呼ぶ）
// fxc8Recv：対戦で、相手のカードの効果を受ける側で動かす（SoloPlay.jsx の vsApply から呼ぶ。special: "c8"）

const nm = (s0, id) => `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`;
const costN = (c) => parseInt(String((c && c.k) || "0").replace(/[^\d]/g, ""), 10) || 0;
const SA = "スピードアタッカー";

// ---------- 言いかえ ----------
export function normC8(t) {
  let s = String(t || "");
  // 「カードを1枚引き、数字を1つ選ぶ」（♪立ち上がる 悪魔に天使 堕ちるかな）：数字を宣言する手順（fixDeclare）にする
  s = s.replace(/カードを(\d+)枚引き、数字を1つ選ぶ。/g, "カードを$1枚引く。数字を1つ選ぶ。");
  // 「この呪文を唱えるコストはN少なくなる」→「この呪文を唱えるコストをN少なくする」（ガンマスター・超天・マキシマム。軽減は selfReductions で読む）
  s = s.replace(/この(呪文|クリーチャー)を(唱える|召喚する)コストは(\d+)少なくなる。/g, "この$1を$2コストを$3少なくする。");
  //   「〜なら、唱えるコストを6少なくする」（インビンシブル・テクノロジー）
  s = s.replace(/(自分のマナゾーンのカードがすべて(?:光|水|闇|火|自然)なら)、唱えるコストを(\d+)少なくする。/g, "$1、この呪文を唱えるコストを$2少なくする。");
  // 「このターン、次に自分が召喚するクリーチャーのコストを1少なくする」（スクランブル・チャージャー）
  s = s.replace(/このターン、次に自分が召喚するクリーチャーのコストを(\d+)少なくする。/g, "このターン、次に召喚する自分のクリーチャー1体のコストを$1少なくする。");
  // 「水のクリーチャー1枚を自分の手札からバトルゾーンに出す」（インビンシブル・テクノロジー）→「〜を1体、」
  s = s.replace(/((?:光|水|闇|火|自然)のクリーチャー)1枚を自分の手札からバトルゾーンに出す。/g, "$1を1体、自分の手札からバトルゾーンに出す。");
  // ボルシャック・ドラゴ大王：「その中から、好きな数のドラゴンを出し、残りをタップしてマナゾーンに置く。このターン、それらのドラゴンに「スピードアタッカー」を与える」
  s = s.replace(/その中から、好きな数の([^、。\n]{1,12}?)を出し、残りをタップしてマナゾーンに置く。(このターン、それらの\1に「スピードアタッカー」を与える。)?/g, (m0, w, sa) => `【C8:LOOKOUT:${w}:${sa ? 1 : 0}】。`);
  // 種族選別：「自分の山札の上から3枚を表向きにし、その中から異なる種族を持つクリーチャーを好きな数選ぶ。それらを手札に加え、残りを好きな順序で山札の下に置く」
  s = s.replace(/自分の山札の上から(\d+)枚を表向きにし、その中から異なる種族を持つクリーチャーを好きな数選ぶ。それらを手札に加え、残りを好きな順序で山札の下に置く。/g, "【C8:DIFFRACE:$1】。");
  // キャロルの空中ライブ：持ち主が山札に加えてシャッフルし、カードを2枚まで引く
  s = s.replace(/(?:バトルゾーンにある)?クリーチャーを1体選ぶ。持ち主はそのクリーチャーを自身の山札に加えてシャッフルする。その後、そのプレイヤーはカードを(\d+)枚引いてもよい。/g, "【C8:CAROL:$1】。");
  return s;
}

// ---------- 文の読み取り ----------
let busy = false;
export function extra_c8(s0, ctx) {
  if (busy) return null;
  busy = true;
  try {
    return extraC8(String(s0 || "").trim().replace(/。$/, ""), ctx || {});
  } finally {
    busy = false;
  }
}
// eslint-disable-next-line no-unused-vars
function extraC8(s, ctx) {
  let m;
  if ((m = s.match(/^【C8:CAROL:(\d+)】$/))) return [{ k: "fxc8", op: "carol", n: +m[1], text: `クリーチャーを1体選ぶ。持ち主はそれを山札に加えてシャッフルし、カードを${m[1]}枚まで引いてもよい` }];
  // 唱える時だけの能力（唱えるコスト・唱えられなくする効果を無視・マナの数字・チャージャーのタップ）：唱えた後の手順にはしない
  if (/^この呪文を唱える時、自分の墓地にあるカードを好きな枚数、超次元ゾーンに置いてもよい$/.test(s)) return [{ k: "note", text: `（唱える時の能力：${s}。コストの軽減は、唱える時のコストの画面で）` }]; // 続き5：ボルメテウス・ミリオン・ブレイン
  if (/^この呪文を唱えられなくする効果を無視する$/.test(s)) return [{ k: "note", text: "（この呪文は、唱えられなくする効果を受けない）" }];
  if (/^(?:[^。]*?、)?この呪文を唱えるコスト(?:を|は)、?[^。]*?少なく(?:する|なる|してもよい)(?:。ただし、?コストは\d+(?:以下に|より少なく)(?:は)?ならない)?$/.test(s) || /^この呪文を唱える時、自分のマナゾーンにある[^。]*?のマナの数字は、?1のかわりに\d+になる$/.test(s))
    return [{ k: "note", text: `（唱える時の能力：${s}。コストの軽減は、唱える時のコストの画面で）` }];
  if (/^[^。]{1,30}?を召喚する時、マナゾーンにあるこのカードをすべての文明を持つかのようにタップしてもよい$/.test(s)) return [{ k: "note", text: `（マナゾーンにある時の能力：${s}）` }];
  if ((m = s.match(/^キッカー\[([^\]]*)\]$/))) return [{ k: "note", text: `（キッカー[${m[1]}]：唱える時に追加で支払ったら、続くOD能力も使う。支払ったかどうかは手で確認）` }];
  // 「《X》以外のクリーチャーのカード名を1つ選ぶ」（あたりポンの助）
  if ((m = s.match(/^(?:《([^》]+)》以外の)?クリーチャーのカード名を1つ選ぶ$/))) return [{ k: "modes", declName: true, ...(m[1] ? { declNot: m[1] } : {}), declKeep: true, n: 1, text: "クリーチャーの名前を1つ選ぶ（その名前のクリーチャーの能力は無視される）", options: [{ text: "（名前を選ぶ）", steps: [] }] }]; // 続き13：あたりポンの助（declN と s4IgnoreBy。エモーショナル・ハードコアと同じ）
  // 「そのクリーチャーが出た時、このターン、そのクリーチャーに「スピードアタッカー」（を）与える」（スクランブル・チャージャー）：直前の「次に召喚するクリーチャーのコストを少なくする」に印を付ける
  if (/^そのクリーチャーが出た時、このターン、そのクリーチャーに「スピードアタッカー」を?与える$/.test(s)) return [{ k: "fxc8", op: "nextsa", text: "次に召喚したそのクリーチャーに、このターン「スピードアタッカー」を与える" }];
  // 「奇数または偶数を選ぶ」（ワダユメ＝縛＝ノミコト）
  if (/^奇数または偶数を選ぶ$/.test(s))
    return [{ k: "modes", n: 1, text: "奇数か偶数を選ぶ", options: ["奇数", "偶数"].map((w) => ({ text: w, steps: [{ k: "note", text: `${w}を選んだ（選んだコストの制限は手で確認）` }] })) }];
  // 「（この）攻撃を中止する」（ウェイボール＜バイロン.Star＞・パイパーパイプー）
  if ((m = s.match(/^(?:そうしなかったら、)?(?:この)?攻撃を中止する$/))) return [{ k: "fxc8", op: "atkstop", text: "この攻撃を中止する" }];
  // 「そのクリーチャーの持ち主は、自身の山札の上から1枚目をシールド化する」（アウゼスの天黒筺）
  if (/^そのクリーチャーの持ち主は、自身の山札の上から1枚目をシールド化する$/.test(s)) return [{ k: "fxc8", op: "ownshield", text: "そのクリーチャーの持ち主は、山札の上から1枚目をシールド化する" }];
  // 「そうしたら、そのクリーチャーの持ち主は、それと同じ名前のクリーチャーを1体、自身の墓地からバトルゾーンに出す」（凶鬼33号 ブスート）
  if (/^(?:そうしたら、)?そのクリーチャーの持ち主は、それと同じ名前のクリーチャーを1体、自身の墓地からバトルゾーンに出す$/.test(s)) return [{ k: "fxc8", op: "samename", text: "そのクリーチャーの持ち主は、同じ名前のクリーチャーを1体、墓地から出す" }];
  // 「その後、残りの（2枚の）中から、それと同じコストのカードをすべて手札に加える（てもよい）」（キング・ザ・スロットン・キング・ザ・セプトン）
  if ((m = s.match(/^(?:その後、)?残りの(?:\d+枚の)?中から、それと同じコストのカードをすべて手札に加え(る|てもよい)$/))) return [{ k: "fxc8", op: "samecost", may: m[1] === "てもよい", text: `残りの中から、出したクリーチャーと同じコストのカードをすべて手札に加える${m[1] === "てもよい" ? "（任意）" : ""}` }];
  // 「そのカードを手札に加えるかわりにバトルゾーンに出してもよい」（D2V2 禁断のギガトロン）
  if (/^そのカードを手札に加えるかわりにバトルゾーンに出してもよい$/.test(s)) return [{ k: "fxc8", op: "instbattle", text: "手札に加えたそのカードを、かわりにバトルゾーンに出す（任意）" }];
  // 「相手のクリーチャーをコストの合計が自分の手札の枚数以下になるよう2体まで選び、破壊する」（メテヲシャワァ＜バジュラ.Star＞）
  if ((m = s.match(/^相手のクリーチャーをコストの合計が自分の手札の枚数以下になるよう(\d+)体まで選び、破壊する$/))) return [{ k: "fxc8", op: "handsum", n: +m[1], text: `コストの合計が手札の枚数以下になるよう、相手のクリーチャーを${m[1]}体まで破壊する` }];
  // 「その後、そのクリーチャー以下のパワーを持つクリーチャーを1体選び、持ち主の手札に戻してもよい」（バシャーン a.k.a. 遮断）
  if (/^(?:その後、)?そのクリーチャー以下のパワーを持つクリーチャーを1体選び、持ち主の手札に戻してもよい$/.test(s)) return [{ k: "fxc8", op: "pwback", text: "出したクリーチャー以下のパワーのクリーチャーを1体、持ち主の手札に戻す（任意）" }];
  // 「こうして出したカードがクリーチャーなら、このターン「スピードアタッカー」を与え、タマシードならカードを1枚引く」（MAX鬼無双）
  if (/^こうして出したカードがクリーチャーなら、このターン「スピードアタッカー」を与え、タマシードならカードを1枚引く$/.test(s))
    return [
      { k: "grant", target: "last", f: null, until: "turn", text: `このターン、「${SA}」を得る`, power: 0, kws: [SA], bplus: 0 },
      { k: "fxc8", op: "tamadraw", text: "出したカードがタマシードなら、カードを1枚引く" },
    ];
  // 「クリーチャーなら出し、「スピードアタッカー」を与える」（バンキシーの魔盤）：めくったカード
  if (/^クリーチャーなら出し、「スピードアタッカー」を与える$/.test(s))
    return [
      { k: "pick", from: "look", n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー" }, cond: "クリーチャー（めくったカード）" },
      { k: "grant", target: "last", f: null, until: "turn", text: `このターン、「${SA}」を得る`, power: 0, kws: [SA], bplus: 0 },
    ];
  // 「その後、それを山札の上からバトルゾーンに戻す」（テキサス・ストーム）
  if (/^(?:その後、)?それを山札の上からバトルゾーンに戻す$/.test(s)) return [{ k: "top", n: 1, up: false, tap: false, to: "battle", may: false, mvTo: "deck" /* Q&A 31568：離れないクリーチャーを選んだら、山札の上のカードは出さない */ }];
  // 「その後、自分は、こうして表向きにした2枚を手札に加える」（切札ジョー＆ジョラゴン -自由の物語-）
  if (/^(?:その後、)?自分は、こうして表向きにした\d+枚を手札に加える$/.test(s)) return [{ k: "rest", to: "hand", bottom: false, shuffle: false }];
  // 「次の自分のターンのはじめまで、そのシールドに「S・トリガー」を与える」（豪龍の記憶）
  if (/^次の自分のターンのはじめまで、そのシールドに「S・トリガー」を与える$/.test(s)) return [{ k: "fxc8", op: "shstrig", text: "次の自分のターンのはじめまで、そのシールドに「S・トリガー」を与える" }];
  // 「そのカードよりコストの低いクロスギアをすべて、バトルゾーンから持ち主の墓地に置く」（ライオネス・ソーサー）
  if (/^そのカードよりコストの低いクロスギアをすべて、バトルゾーンから持ち主の墓地に置く$/.test(s)) return [{ k: "fxc8", op: "xglow", text: "墓地に置いたカードよりコストの低いクロスギアをすべて墓地に置く" }];
  // 「その後、こうして出した自分のクリーチャーのコストが、自分のマナゾーンにあるカードの枚数より大きければ、そのクリーチャーを破壊する」（イカリノアブラニ火ヲツケロ）
  if (/^(?:その後、)?こうして出した自分のクリーチャーのコストが、自分のマナゾーンにあるカードの枚数より大きければ、そのクリーチャーを破壊する$/.test(s)) return [{ k: "fxc8", op: "overcost", text: "出したクリーチャーのコストがマナゾーンの枚数より大きければ、破壊する" }];
  // 「自分の墓地にあるコスト8以下の進化ではないクリーチャー1体とこのクリーチャーを入れ替えてもよい」（「忍」の鬼 ジライヤ齋）
  if ((m = s.match(/^自分の墓地にあるコスト(\d+)以下の進化ではないクリーチャー1体とこのクリーチャーを入れ替えてもよい$/)))
    return [
      { k: "pick", swapSrc: "grave", from: "grave", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", max: +m[1], noEvo: true }, cond: `入れ替える墓地のコスト${m[1]}以下の進化ではないクリーチャー` },
      { k: "fxc8", op: "swapatk", ifPrev: true, text: "このクリーチャーを墓地に置く（入れ替わったクリーチャーが攻撃を続ける）" },
    ];
  // 「他のコスト5以下のクリーチャーを1体選ぶ」（ゼーロJr.＆ゲンムエンペラー）：続く「そのクリーチャーの〜」の対象
  if ((m = s.match(/^他のコスト(\d+)以下のクリーチャーを1体選ぶ$/))) return [{ k: "fxc8", op: "selx", f: { type: "クリーチャー", max: +m[1], other: true }, cond: `他のコスト${m[1]}以下のクリーチャー`, text: `他のコスト${m[1]}以下のクリーチャーを1体選ぶ` }];
  // ボルシャック・ドラゴ大王：「自分の山札の上から、相手の人数と同じ枚数、見る」（2人の対戦なので1枚：仮）
  if (/^自分の山札の上から、相手の人数と同じ枚数、見る$/.test(s)) {
    ctx.src = "look";
    return [{ k: "look", n: 1, may: false }];
  }
  if ((m = s.match(/^【C8:LOOKOUT:([^:】]+):([01])】$/)))
    return [
      { k: "pick", from: "look", n: 99, upTo: true, may: false, to: "battle", bottom: false, tap: false, f: { word: m[1] }, cond: m[1] },
      ...(m[2] === "1" ? [{ k: "grant", target: "last", f: null, until: "turn", text: `このターン、「${SA}」を得る`, power: 0, kws: [SA], bplus: 0 }] : []),
      { k: "rest", to: "mana", tap: true, bottom: false, shuffle: false, ordered: false },
    ];
  // 「自分の山札を見て、その中から、自分のタマシードの枚数以下のコストの、光または水の進化クリーチャーを1体、出してもよい」（スターマンの天海珠）
  if ((m = s.match(/^自分の山札を見て、その中から、自分のタマシードの枚数以下のコストの、((?:光|水|闇|火|自然)(?:または(?:光|水|闇|火|自然))*)の進化クリーチャーを1体、出してもよい$/))) return [{ k: "fxc8", op: "tamaevo", civ: m[1].split("または"), text: `山札から、タマシードの枚数以下のコストの${m[1]}の進化クリーチャーを1体出す（任意）` }];
  // 「自分の山札と手札から《漢》と名前にあるクリーチャーを好きな数バトルゾーンに出す」（出前百丁 チャル名人）
  if ((m = s.match(/^自分の山札と手札から《([^》]+)》と名前にあるクリーチャーを好きな数バトルゾーンに出す$/)))
    return ["hand", "deck"].map((z) => ({ k: "pick", from: z, n: 99, upTo: true, may: false, to: "battle", bottom: false, tap: false, f: { name: m[1], type: "クリーチャー" }, cond: `${z === "hand" ? "手札" : "山札"}の《${m[1]}》と名前にあるクリーチャー` }));
  // 「その中から、コストの合計が8以下になるよう、好きな枚数の超化獣を出す」（光喜の夜 エルボロム）
  if ((m = s.match(/^その中から、コストの合計が(\d+)以下になるよう、好きな枚数の([^、。]{1,12}?)を出す$/))) return [{ k: "pick", from: "look", n: 99, upTo: true, may: false, to: "battle", bottom: false, tap: false, sumMax: +m[1], f: { word: m[2] }, cond: `${m[2]}（コストの合計${m[1]}以下）` }];
  // 「各プレイヤーは、バトルゾーンにある自分自身のクリーチャーを1体ずつ選ぶ。その後、バトルゾーンにあるその他のクリーチャーをすべてタップする」（バトル・コロシアム）
  if (/^各プレイヤーは、バトルゾーンにある自分自身のクリーチャーを1体ずつ選ぶ$/.test(s)) return [{ k: "fxc8", op: "colo", text: "各プレイヤーは、自分のクリーチャーを1体ずつ選ぶ（選ばなかったクリーチャーはすべてタップ）" }];
  if (/^その後、バトルゾーンにあるその他のクリーチャーをすべてタップする$/.test(s) || /^バトルゾーンにあるその他のクリーチャーをすべてタップする$/.test(s)) return [{ k: "fxc8", op: "tapothers", text: "選ばなかった自分のクリーチャーをすべてタップする" }];
  // 「バトルゾーンにある相手のクリーチャーの数と同じ枚数、自分の山札の上からカードを表向きにしてもよい」（オヴ・シディア）
  if (/^バトルゾーンにある相手のクリーチャーの数と同じ枚数、自分の山札の上からカードを表向きにしてもよい$/.test(s)) {
    ctx.src = "look";
    return [{ k: "fxc8", op: "ocountlook", text: "相手のクリーチャーの数だけ、山札の上から表向きにする（任意）" }];
  }
  if ((m = s.match(/^その中から、コスト(\d+)以下の([^、。]{1,12}?)をすべてタップ状態でバトルゾーンに出し、残りを好きな順序で山札の一番下に置く$/)))
    return [
      { k: "all", from: "look", to: "battle", tap: true, bottom: false, f: { max: +m[1], word: m[2] }, cond: `コスト${m[1]}以下の${m[2]}` },
      { k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true },
    ];
  // 「ランダムで3000〜6000までのパワーを選び、バトルゾーンにある選ばれたパワー以上のクリーチャーを全て墓地に置く」（ゲットのスリング）
  if ((m = s.match(/^ランダムで(\d+)〜(\d+)までのパワーを選び、バトルゾーンにある選ばれたパワー以上のクリーチャーを全て墓地に置く$/))) return [{ k: "fxc8", op: "sling", lo: +m[1], hi: +m[2], text: `${m[1]}〜${m[2]}のパワーをランダムに選び、それ以上のパワーのクリーチャーをすべて墓地に置く` }];
  // 「相手の、名前の最後が「ん」の音のクリーチャーをすべて破壊する」（スーパーしりとりガー）
  if (/^相手の、名前の最後が「ん」の音のクリーチャーをすべて破壊する$/.test(s)) return [{ k: "fxc8", op: "nend", text: "相手の、名前の最後が「ん」の音のクリーチャーをすべて破壊する" }];
  // 「バトルゾーンとマナゾーンにあるベリーレアとスーパーレアのカードをすべて、持ち主の手札に戻す」（レアリティ・レジスタンス）
  if (/^バトルゾーンとマナゾーンにあるベリーレアとスーパーレアのカードをすべて、持ち主の手札に戻す$/.test(s)) return [{ k: "fxc8", op: "rare", text: "バトルゾーンとマナゾーンのベリーレア・スーパーレアのカードをすべて持ち主の手札に戻す" }];
  // 「お互いのプレイヤーの墓地から、最もコストの大きいカード1枚を持ち主の山札の下に置く」（シンカイペロ）
  if (/^お互いのプレイヤーの墓地から、最もコストの大きいカード1枚を持ち主の山札の下に置く$/.test(s)) return [{ k: "fxc8", op: "pelo", text: "各プレイヤーの墓地の一番コストの大きいカード1枚を、山札の下に置く" }];
  if (/^(?:その後、)?そのプレイヤーは山札をシャッフルする$/.test(s)) return [{ k: "fxc8", op: "pelo2", text: "各プレイヤーは山札をシャッフルする" }];
  // 「コスト4以下のオーラを1つ自分の墓地からこのクリーチャーに付ける」（リンネ 丙-三式）
  if ((m = s.match(/^(コスト\d+以下の)?オーラを1つ自分の(墓地|マナゾーン)からこのクリーチャーに付ける$/)))
    return [{ k: "pick", from: m[2] === "墓地" ? "grave" : "mana", n: 1, upTo: false, may: false, to: "auraon", f: { ...(m[1] ? { max: +m[1].replace(/\D/g, "") } : {}), word: "オーラ" }, cond: `${m[1] || ""}オーラ（このクリーチャーに付ける）` }];
  if ((m = s.match(/^【C8:DIFFRACE:(\d+)】$/)))
    return [
      { k: "look", n: +m[1], open: true },
      { k: "pick", from: "look", n: 99, upTo: true, may: false, to: "hand", difRace: true, f: { type: "クリーチャー" }, cond: "互いに異なる種族を持つクリーチャー（種族が重ならないように選ぶ）" },
      { k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true },
    ];
  // 「それがコスト5以下の進化ではないクリーチャーなら、このクリーチャーを破壊して、そのクリーチャーをバトルゾーンに出す」（ハロウェーイ）：続く「それ以外なら〜」もここで行う
  if ((m = s.match(/^それがコスト(\d+)以下の進化ではないクリーチャーなら、このクリーチャーを破壊して、そのクリーチャーをバトルゾーンに出す$/))) return [{ k: "fxc8", op: "hallo", max: +m[1], text: `それがコスト${m[1]}以下の進化ではないクリーチャーなら、このクリーチャーを破壊して、それを出す（それ以外なら、このターン、パワー+6000・「スピードアタッカー」「W・ブレイカー」）` }];
  return null;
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
const oppBattle = (api) => (api.oppSnap && Array.isArray(api.oppSnap.battle) ? api.oppSnap.battle : []);
// 相手の画面で処理してもらう（special: "c8"）
const sendC8 = (api, x, rop, extra, text) => api.vs && api.vsOact({ k: "oact", who: "none", zone: "battle", n: 0, to: "none", special: "c8", rop, f: {}, text, ...extra }, x.srcName || "");
// 相手のカードを選んで、相手の画面で処理する
const pickC8 = (zone, n, rop, f, cond, text, extra) => ({ k: "oact", who: "me", zone, n, upTo: false, may: false, to: "none", special: "c8", rop, f: f || {}, tapf: null, cond, text, ...(extra || {}) });

export function fxc8Run(x, api) {
  const s0 = api.s0;
  const cur = api.cur || {};
  const moved = (cur.moved || []).filter((id) => s0.cards[id]);
  const flash = (t) => (api.flash(t, 3500), []);
  const oNames = (cur.oNames || []).filter(Boolean);
  switch (x.op === "atkstop" && !s0.atk && s0.oppAtk ? "oppAtkStop" /* 12-25：相手の攻撃中なら、相手の攻撃を中止する（カエリバンホーム・STARSCREAM） */ : x.op) {
    case "oppAtkStop": {
      // 続き10：相手の攻撃を中止する（賢者の紋章）：攻撃している相手の画面に送る
      if (!s0.oppAtk) return flash("相手は攻撃していないので、中止するものはありません");
      if (!api.vs) return flash("相手の攻撃を中止してください（一人回しでは手で）");
      // 12-25：相手の攻撃は、こちらに届いた時には相手の画面で「通した」後なので、中止はこちらで決めて、結果として返す（前は相手に「攻撃中ではない」とされ、そのままブレイクしていた）
      api.change(`効果：相手の《${s0.oppAtk.by || "クリーチャー"}》の攻撃を中止する${x.srcName ? `（《${x.srcName}》）` : ""}`, (s) => void (s.oppAtk = false));
      api.vsSend({ t: "atkres", broke: 0, stop: x.srcName || "効果" });
      return flash("相手の攻撃を中止しました");
    }
    case "atkstop": {
      // 攻撃を中止する：攻撃中の状態を消す（ブレイク・バトルは行わない）
      if (!s0.atk || (x.src != null && s0.atk.id !== x.src && s0.atk.oid !== x.src && !((s0.cards[s0.atk.id] || {}).under || []).includes(x.src)) /* Q&A 39850：侵略で上に重なっていても中止する */) return flash("攻撃中ではないので、中止するものはありません");
      api.change(`効果：${nm(s0, s0.atk.id)}の攻撃を中止する`, (s) => (s.atk = null));
      return flash(`${nm(s0, s0.atk.id)}の攻撃は中止されました`);
    }
    case "ownshield": {
      const own = moved.filter((id) => !s0.z.battle.includes(id));
      if (own.length) {
        if (!s0.z.deck.length) return flash("山札がないので、シールド化できません");
        api.change("効果：自分の山札の上から1枚目をシールド化する", (s) => api.place(s, s.z.deck[0], "shield"));
        return [];
      }
      if (oNames.length && api.vs) {
        sendC8(api, x, "topshield", {}, "相手は、山札の上から1枚目をシールド化する");
        return [];
      }
      return [];
    }
    case "samename": {
      const own = moved.find((id) => s0.z.grave.includes(id));
      if (own != null) {
        const n = s0.cards[own].n;
        const g = s0.z.grave.filter((id) => s0.cards[id].n === n && api.isCreature(s0.cards[id].c));
        if (!g.length) return flash(`墓地に同じ名前のクリーチャー（《${n}》）がありません`);
        return api.insert([{ k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: { nameEq: n }, only: g, cond: `《${n}》（同じ名前のクリーチャー）` }]);
      }
      if (oNames.length && api.vs) sendC8(api, x, "samename", { name: oNames[0] }, `相手は、《${oNames[0]}》と同じ名前のクリーチャーを1体、墓地から出す`);
      return [];
    }
    case "samecost": {
      const id = moved.find((i) => s0.z.battle.includes(i));
      if (id == null) return [];
      const k = costN(s0.cards[id].c);
      const ids = s0.z.look.filter((l) => costN(s0.cards[l].c) === k);
      if (!ids.length) return flash(`残りにコスト${k}のカードはありません`);
      if (x.may) return api.insert([{ k: "modes", n: 1, text: `コスト${k}のカード${ids.length}枚をすべて手札に加えるか`, options: [{ text: "手札に加える", steps: [{ k: "fxc8", op: "samecost2", ids }] }, { text: "加えない", steps: [] }] }]);
      return fxc8Run({ ...x, op: "samecost2", ids }, api);
    }
    case "samecost2": {
      const ids = (x.ids || []).filter((l) => s0.z.look.includes(l));
      if (ids.length) api.change(`効果：${ids.map((l) => nm(s0, l)).join("")}を手札に加える`, (s) => ids.forEach((l) => api.place(s, l, "hand")));
      return [];
    }
    case "instbattle": {
      const id = moved.find((i) => s0.z.hand.includes(i));
      if (id == null) return [];
      return api.insert([{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: {}, only: [id], cond: `${nm(s0, id)}（手札に加えるかわりにバトルゾーンへ）` }]);
    }
    case "handsum": {
      const k = s0.z.hand.length;
      api.flash(`コストの合計${k}以下（手札の枚数）になるよう、相手のクリーチャーを${x.n}体まで選びます`, 3000);
      return api.insert([{ k: "oact", who: "me", zone: "battle", n: x.n, upTo: true, may: false, to: "grave", sumMax: k, f: { type: "クリーチャー", max: k }, tapf: null, cond: "クリーチャー", text: `コストの合計が${k}以下になるよう、相手のクリーチャーを${x.n}体まで選び、破壊する` }]);
    }
    case "pwback": {
      const id = moved.find((i) => s0.z.battle.includes(i));
      if (id == null) return flash("出したクリーチャーがバトルゾーンにいないので、何もしません");
      const bs = api.boardStats(s0);
      const p = bs[id] ? bs[id].power : costN({ k: s0.cards[id].c.p });
      const own = s0.z.battle.filter((b) => s0.cards[b].up !== false && api.isCreature(s0.cards[b].c) && (bs[b] ? bs[b].power : costN({ k: s0.cards[b].c.p })) <= p);
      const opts = [{ text: "自分のクリーチャー", steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: true, to: "hand", f: { type: "クリーチャー" }, only: own, cond: `パワー${p}以下のクリーチャー` }] }];
      if (api.vs && oppBattle(api).length) opts.push({ text: "相手のクリーチャー", steps: [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: true, may: true, to: "hand", f: { type: "クリーチャー", pmax: p }, tapf: null, cond: `パワー${p}以下のクリーチャー`, text: `パワー${p}以下の相手のクリーチャーを1体、手札に戻す` }] });
      opts.push({ text: "戻さない", steps: [] });
      return api.insert([{ k: "modes", n: 1, text: `パワー${p}以下のクリーチャーを1体、持ち主の手札に戻す（任意）`, options: opts }]);
    }
    case "tamadraw": {
      const id = moved.find((i) => s0.z.battle.includes(i));
      if (id == null || !/タマシード/.test(s0.cards[id].c.t || "") || api.isCreature(s0.cards[id].c)) return [];
      if (s0.z.deck.length) api.change("効果：カードを1枚引く", (s) => api.place(s, s.z.deck[0], "hand"));
      return [];
    }
    case "shstrig": {
      const id = moved.find((i) => s0.z.shield.includes(i));
      if (id == null) return [];
      const srcName = s0.cards[x.src] ? s0.cards[x.src].n : "";
      api.change(`効果：シールド（${s0.z.shield.indexOf(id) + 1}つ目）に「S・トリガー」を与える（次の自分のターンのはじめまで）`, (s) => {
        s.tmp = [...(s.tmp || []), { strigAll: true, sid: id, w: "", text: x.text, until: "mystart", ref: x.src, srcName, n: 1, power: 0, kws: [] }];
      });
      return [];
    }
    case "xglow": {
      const id = moved[0];
      const k = id != null ? costN(s0.cards[id].c) : 0;
      if (k <= 0) return flash(`置いたカードのコストが${k}なので、何もしません`);
      const f = { word: "クロスギア", max: k - 1 };
      const st = [{ k: "all", from: "battle", to: "grave", f, cond: `コスト${k - 1}以下のクロスギア` }];
      if (api.vs) st.push({ k: "oact", who: "all", zone: "battle", n: 99, to: "grave", f, tapf: null, cond: `コスト${k - 1}以下のクロスギア`, text: `相手のコスト${k - 1}以下のクロスギアをすべて墓地に置く` });
      return api.insert(st);
    }
    case "swapatk": { // Q&A 33625：入れ替わったクリーチャーが攻撃を引き継ぐ（Jクライムと同じ）
      const id = moved.find((i) => s0.z.battle.includes(i));
      if (id == null || !s0.z.battle.includes(x.src)) return [];
      api.change(`入れ替え：${nm(s0, x.src)}を墓地へ置き、${nm(s0, id)}と入れ替える`, (s) => {
        const tp = !!s.cards[x.src].tap, at = s.atk && s.atk.id === x.src;
        s.swOut = x.src;
        api.place(s, x.src, "grave");
        s.cards[id] = { ...s.cards[id], tap: tp };
        if (at) s.atk = atkAfterSwap(s.atk, id, { jsw: 1 });
      });
      return [];
    }
    case "across": { // 十四番龍 アクロスラピュタズ
      const bid = x.opp ? null : moved.find((i) => s0.z.battle.includes(i));
      const o = x.opp && cur.oppSelC && cur.oppSelC[0], bn = x.opp ? (cur.oppSel || [])[0] : bid != null ? s0.cards[bid].n : null, c = bid != null ? s0.cards[bid].c : bn && api.oppCard ? api.oppCard(bn) : null;
      if (!c || (x.opp && !o)) return flash("入れ替えるエレメントがわかりませんでした");
      const f = { max: costN(c) - 1, elem: true }, cond = `コスト${costN(c) - 1}以下のエレメント（《${bn}》と入れ替える）`;
      if (x.opp) return api.insert([pickC8("mana", 1, "across", f, cond, `相手の《${bn}》と、相手のマナゾーンのカードを入れ替える`, { tc: o })]);
      return api.insert([{ k: "pick", from: "mana", n: 1, upTo: false, may: false, to: "sel", f, cond }, { k: "fxc8", op: "acrossGo", bid, ifPrev: true, text: "入れ替える" }]);
    }
    case "acrossGo": {
      const mid = moved.find((i) => s0.z.mana.includes(i));
      return mid == null ? [] : api.swapEl(x.bid, mid, "") || [];
    }
    case "overcost": {
      const id = moved.find((i) => s0.z.battle.includes(i));
      if (id == null) return [];
      const k = costN(s0.cards[id].c);
      if (k <= s0.z.mana.length) return flash(`${nm(s0, id)}のコスト${k}はマナゾーンの枚数（${s0.z.mana.length}）以下なので、破壊しません`);
      api.change(`効果：${nm(s0, id)}のコスト${k}がマナゾーンの枚数（${s0.z.mana.length}）より大きいので破壊する`, (s) => api.place(s, id, "grave"));
      return [];
    }
    case "selx": {
      const own = { text: "自分のクリーチャー", steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: x.f, cond: x.cond }] };
      if (!(api.vs && oppBattle(api).length)) return api.insert(own.steps);
      return api.insert([{ k: "modes", n: 1, text: x.text, options: [own, { text: "相手のクリーチャー", steps: [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "none", f: x.f, tapf: null, cond: x.cond, text: `相手の${x.cond}を1体選ぶ` }] }] }]);
    }
    case "carol": {
      const own = { text: "自分のクリーチャー", steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "deck", bottom: false, tap: false, f: { type: "クリーチャー" }, cond: "山札に加えるクリーチャー" }, { k: "shuffle" }, { k: "draw", n: x.n, may: true, upTo: true }] };
      if (!(api.vs && oppBattle(api).length)) return api.insert(own.steps);
      return api.insert([{ k: "modes", n: 1, text: "どちらのクリーチャーを選ぶか", options: [own, { text: "相手のクリーチャー", steps: [pickC8("battle", 1, "carol", { type: "クリーチャー" }, "クリーチャー", `相手のクリーチャーを1体選ぶ。相手はそれを山札に加えてシャッフルし、カードを${x.n}枚まで引いてもよい`, { n2: x.n })] }] }]);
    }
    case "nextsa": {
      const nr = s0.nextRed || [];
      if (!nr.length) return [];
      api.change("効果：次に召喚するクリーチャーに、このターン「スピードアタッカー」を与える", (s) => {
        const a = (s.nextRed || []).slice();
        if (a.length) a[a.length - 1] = { ...a[a.length - 1], sa: true };
        s.nextRed = a;
      });
      return [];
    }
    case "tamaevo": {
      const k = s0.z.battle.filter((id) => s0.cards[id].up !== false && /タマシード/.test(s0.cards[id].c.t || "")).length;
      return api.insert([{ k: "pick", from: "deck", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: { civ: x.civ, evo: true, type: "進化", max: k }, cond: `コスト${k}以下（タマシードの枚数）の${x.civ.join("または")}の進化クリーチャー` }]);
    }
    case "colo": {
      if (api.vs) sendC8(api, x, "colo", {}, "各プレイヤーは自分のクリーチャーを1体選び、その他のクリーチャーをすべてタップする");
      return api.insert([{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: { type: "クリーチャー" }, cond: "タップしない自分のクリーチャー" }]);
    }
    case "tapothers": {
      const keep = new Set(moved);
      const ids = s0.z.battle.filter((id) => !keep.has(id) && s0.cards[id].up !== false && api.isCreature(s0.cards[id].c) && !s0.cards[id].tap);
      if (ids.length) api.change(`効果：${ids.map((id) => nm(s0, id)).join("")}をタップする`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], tap: true })));
      return [];
    }
    case "ocountlook": {
      const n = oppBattle(api).filter((o) => o && o.n && !o.nc).length;
      if (!n) return flash("相手のクリーチャーがいないので、表向きにしません");
      return api.insert([{ k: "modes", n: 1, text: `山札の上から${n}枚を表向きにするか`, options: [{ text: "表向きにする", steps: [{ k: "look", n, open: true }] }, { text: "しない", steps: [] }] }]);
    }
    case "sling": {
      const ps = [];
      for (let p = x.lo; p <= x.hi; p += 1000) ps.push(p);
      const p = ps[Math.floor(Math.random() * ps.length)];
      api.flash(`ランダムに選ばれたパワー：${p}`, 3500);
      const f = { type: "クリーチャー", pmin: p };
      const st = [{ k: "all", from: "battle", to: "grave", bottom: false, f, cond: `パワー${p}以上のクリーチャー` }];
      if (api.vs) st.push({ k: "oact", who: "all", zone: "battle", n: 99, to: "grave", f, tapf: null, cond: `パワー${p}以上のクリーチャー`, text: `パワー${p}以上の相手のクリーチャーをすべて墓地に置く` });
      api.change(`効果：ランダムに選ばれたパワー ${p}`, () => {});
      return api.insert(st);
    }
    case "nend": {
      if (!api.vs) return flash("相手のクリーチャーは、相手が処理します（一人回しでは何もしません）");
      sendC8(api, x, "nend", {}, "名前の最後が「ん」の音のクリーチャーをすべて破壊する");
      return [];
    }
    case "rare": {
      const ids = ["battle", "mana"].flatMap((z) => s0.z[z].filter((id) => RARE.includes(String((s0.cards[id].c && s0.cards[id].c.x) || ""))));
      if (ids.length) api.change(`効果：ベリーレア・スーパーレアの${ids.map((id) => nm(s0, id)).join("")}を手札に戻す`, (s) => ids.forEach((id) => api.place(s, id, "hand")));
      if (api.vs) sendC8(api, x, "rare", {}, "バトルゾーンとマナゾーンのベリーレア・スーパーレアのカードをすべて手札に戻す");
      return [];
    }
    case "pelo": {
      peloDo(s0, api, "効果");
      if (api.vs) sendC8(api, x, "pelo", {}, "墓地の一番コストの大きいカード1枚を山札の下に置き、山札をシャッフルする");
      return [];
    }
    case "pelo2": {
      if (s0.z.deck.length > 1) api.change("効果：自分の山札をシャッフルする", (s) => (s.z.deck = sh(s.z.deck)));
      return [];
    }
    case "hallo": {
      const id = moved.find((i) => s0.z.grave.includes(i));
      const c = id != null ? s0.cards[id].c : null;
      if (c && api.isCreature(c) && costN(c) <= x.max && !/進化/.test(c.t || "")) {
        return api.insert([
          ...(s0.z.battle.includes(x.src) ? [{ k: "self", to: "grave" }] : []),
          { k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: {}, only: [id], cond: `${nm(s0, id)}（墓地に置いたカード）` },
        ]);
      }
      // それ以外なら：このターン、このクリーチャーのパワーを+6000し、「スピードアタッカー」と「W・ブレイカー」を与える（続く手順は「それ以外なら」なので飛ばされる）
      if (!s0.z.battle.includes(x.src)) return [];
      const srcName = s0.cards[x.src].n;
      api.change(`効果：${nm(s0, x.src)}に「パワー+6000・スピードアタッカー・W・ブレイカー」（このターンの終わりまで）`, (s) => {
        s.tmp = [...(s.tmp || []), { id: x.src, text: "このターン、このクリーチャーのパワーを+6000し、「スピードアタッカー」と「W・ブレイカー」を与える", until: "turn", power: 6000, kws: [SA, "W・ブレイカー"], bplus: 0, ref: x.src, srcName, n: 1 }];
      });
      return [];
    }
    default:
      return [];
  }
}

const RARE = ["VR", "SR"];
// 名前の最後が「ん」の音か（記号・英数字は飛ばして、最後のかなが「ン」「ん」：仮）
const nEnd = (n) => /[ンん]$/.test(String(n || "").normalize("NFKC").replace(/[^ぁ-ゖァ-ヺー一-鿿]+$/u, ""));
// 墓地の一番コストの大きいカード1枚を山札の下に置く（同じなら、ランダムに1枚）
const peloDo = (s0, api, by) => {
  if (!s0.z.grave.length) return;
  const mx = Math.max(...s0.z.grave.map((id) => costN(s0.cards[id].c)));
  const c = s0.z.grave.filter((id) => costN(s0.cards[id].c) === mx);
  const id = c[Math.floor(Math.random() * c.length)];
  api.change(`${by}：墓地の${nm(s0, id)}（コスト${mx}）を山札の下に置く`, (s) => api.place(s, id, "deck", { bottom: true }));
};

// ---------- 対戦：相手のカードの効果を受ける側 ----------
export function fxc8Recv(m, api) {
  const s0 = api.s0;
  const by = m.by ? `相手の《${m.by}》` : "相手の効果";
  const zone = s0.z[m.zone] || [];
  const ids = (m.idx || []).map((i, j) => (m.names && m.names[j] && s0.cards[zone[i]] && s0.cards[zone[i]].n !== m.names[j] ? zone.find((id) => s0.cards[id].n === m.names[j]) : zone[i])).filter((id) => id != null && s0.cards[id]);
  const fl = (t) => api.flash(`${by}の効果：${t}`, 4000);
  switch (m.rop) {
    case "atkstop": {
      // 続き10：相手の効果で、自分の攻撃を中止する（賢者の紋章）
      if (!s0.atk) return fl("攻撃中ではないので、中止するものはありませんでした");
      api.change(`${by}の効果：${nm(s0, s0.atk.id)}の攻撃を中止する`, (s) => (s.atk = null));
      return fl("攻撃が中止されました");
    }
    case "mbUnder": {
      // 続き13：自分の《超神星ヴァルカン・アンチャンス》のメテオバーン（相手のクリーチャーが出た時の能力をトリガーさせないかわりに、下のカードを墓地へ）
      const vid = ids[0] != null ? ids[0] : zone.find((id) => s0.cards[id] && /ヴァルカン・アンチャンス/.test(s0.cards[id].n || ""));
      const un = vid != null ? s0.cards[vid].under || [] : [];
      const k = Math.min(un.length, Math.max(1, +m.cnt || 1));
      if (!k) return fl("下にカードがないので、墓地に置くカードはありませんでした");
      api.change(`メテオバーン：${nm(s0, vid)}の下のカード${k}枚を墓地に置く`, (s) => { const u0 = s.cards[vid].under || []; const out = u0.slice(-k); s.cards[vid] = { ...s.cards[vid], under: u0.slice(0, -k) }; out.forEach((u) => api.place(s, u, "grave", { noExl: true })); });
      return api.flash(`メテオバーン：${nm(s0, vid)}の下のカード${k}枚を墓地に置き、相手のクリーチャーの出た時の能力はトリガーしなかった`, 4000);
    }
    case "topshield": {
      if (!s0.z.deck.length) return fl("山札がないので、シールド化できませんでした");
      api.change(`${by}の効果：自分の山札の上から1枚目をシールド化する`, (s) => api.place(s, s.z.deck[0], "shield"));
      return fl("山札の上から1枚目がシールドになりました");
    }
    case "samename": {
      const g = s0.z.grave.filter((id) => s0.cards[id].n === m.name && api.isCreature(s0.cards[id].c));
      if (!g.length) return fl(`墓地に《${m.name}》がないので、出せませんでした`);
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: { nameEq: m.name }, only: g, cond: `《${m.name}》（同じ名前のクリーチャー）` }], "oppfx")]);
    }
    case "across": {
      const bid = s0.z.battle.find((i) => (m.tc || []).includes(i)), mid = ids.find((i) => s0.z.mana.includes(i));
      if (bid == null || mid == null) return fl("入れ替えるカードがもうないので、何も起きませんでした");
      return api.swapEl(bid, mid, `${by}の効果：`);
    }
    case "carol": {
      const id = ids.find((i) => s0.z.battle.includes(i));
      if (id == null) return fl("対象がありませんでした");
      api.change(`${by}の効果：${nm(s0, id)}を山札に加えてシャッフルする`, (s) => {
        api.place(s, id, "deck");
        s.z.deck = sh(s.z.deck);
      });
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "draw", n: m.n2 || 2, may: true, upTo: true }], "oppfx")]);
    }
    case "colo":
      return api.queue([api.mkEff(null, m.by || "相手のカード", [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: { type: "クリーチャー" }, cond: "タップしない自分のクリーチャー" }, { k: "fxc8", op: "tapothers", text: "選ばなかった自分のクリーチャーをすべてタップする" }], "oppfx")]);
    case "nend": {
      const tg = s0.z.battle.filter((id) => s0.cards[id].up !== false && api.isCreature(s0.cards[id].c) && nEnd(s0.cards[id].n));
      if (!tg.length) return fl("名前の最後が「ん」のクリーチャーはいませんでした");
      api.change(`${by}の効果：${tg.map((id) => nm(s0, id)).join("")}を破壊する`, (s) => tg.forEach((id) => api.place(s, id, "grave")));
      return fl(`${tg.length}体が破壊されました`);
    }
    case "rare": {
      const tg = ["battle", "mana"].flatMap((z) => s0.z[z].filter((id) => RARE.includes(String((s0.cards[id].c && s0.cards[id].c.x) || ""))));
      if (!tg.length) return fl("ベリーレア・スーパーレアのカードはありませんでした");
      api.change(`${by}の効果：${tg.map((id) => nm(s0, id)).join("")}を手札に戻す`, (s) => tg.forEach((id) => api.place(s, id, "hand")));
      return fl(`${tg.length}枚が手札に戻りました`);
    }
    case "pelo": {
      peloDo(s0, api, `${by}の効果`);
      if (s0.z.deck.length > 1) api.change(`${by}の効果：山札をシャッフルする`, (s) => (s.z.deck = sh(s.z.deck)));
      return fl("墓地の一番コストの大きいカードを山札に戻しました");
    }
    default:
      return fl("（この効果は手で処理してください）");
  }
}
