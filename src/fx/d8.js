// 追加の文の読み取り（担当 d・7回目）
// normD8：cleanText の最後のほうで、読める書き方に言いかえる
// extra_d8：本体で「手で処理」になった文を手順にする（effects.js の parseSentence から呼ぶ）
// perD8：dynN の { d8 } を数える（SoloPlay.jsx の perCount から呼ぶ）
// fxd8Run：{ k: "fxd8", op } の手順を一人回し・対戦で実行する（SoloPlay.jsx の runStep から呼ぶ）
import { qa5ExlOf } from "./qa5.js";
import { hdRun } from "./hd.js"; // 全カード点検 hd
import { hqRun } from "./hq.js"; // 全カード点検（質問3〜6）
import { unsealAnyHB } from "./hb.js"; // 全カード点検 hb

const CIVS = ["光", "水", "闇", "火", "自然"];
const isCr = (c) => !!c && [c, ...(c.b || [])].some((f) => /クリーチャー/.test(f.t || ""));

// ---------- 言いかえ ----------
export function normD8(t) {
  let s = String(t || "");
  // 「自分の手札を1枚表向きにする」（運命の選択）：見せるのと同じ（続く「それが〜なら」で使う）
  s = s.replace(/(^|\n)自分の手札を1枚表向きにする。/g, "$1自分の手札を1枚見せる。");
  // 「自分のクリーチャーが持つ文明を数える。その後、それと同じ数のカードを自分の山札の上からタップしてマナゾーンに置く」（邪悪の面 ナム＝デッドマン）
  s = s.replace(/自分のクリーチャーが持つ文明を数える。その後、それと同じ数のカードを自分の山札の上からタップしてマナゾーンに置く。/g, "自分のクリーチャーが持つ文明の数だけ、自分の山札の上からカードをタップしてマナゾーンに置く。");
  // 「そうした場合、そのターンの終わりにそのファンキー・ナイトメアを破壊する」（隠密の悪魔龍 フドウガマオウ）
  s = s.replace(/そうした場合、そのターンの終わりにその[^、。]{1,20}?を破壊する。/g, "そうした場合、そのターンの終わりにそのクリーチャーを破壊する。");
  // 「自分の山札の上から3枚を見て、そのうちの1枚を見せる」（東大センセー）：2つの文に
  s = s.replace(/自分の山札の上から(\d+)枚を見て、そのうちの1枚を見せる。/g, "自分の山札の上から$1枚を見る。そのうちの1枚を見せる。");
  return s;
}

// ---------- 文の読み取り ----------
export function extra_d8(s0, ctx) {
  const s = String(s0 || "").trim().replace(/。$/, "");
  let m;
  // 封印：「これに封印を6つ付け、その後、カードを1枚引く」「封印を3つ付ける」（禁断の鼓動・禁断クリーチャー・タマシード）
  if ((m = s.match(/^(?:(?:これ|このクリーチャー|このタマシード|この鼓動)に)?封印を(\d+)つ付け(る|、その後、カードを1枚引く)$/))) return [{ k: "sealself", n: +m[1], text: s.replace(/^封印を/, "このカードに封印を").replace(/、その後、カードを1枚引く$/, "る") }, ...(m[2] !== "る" ? [{ k: "draw", n: 1 }] : [])];
  // 「自分のターンのはじめに、このタマシードの封印を1つ墓地に置く」（覇王の頭蓋 髑髏魔城）
  if (/^このArtifactに付けた封印を1つ、自分の山札の下に置く$/.test(s)) return [{ k: "fxd8", op: "unsealSelf", bot: true, text: "このArtifactに付けた封印を1つ、自分の山札の下に置く" }]; // 全カード点検 fb：Black Lotus
  if (/^このタマシードの封印を1つ墓地に置く$/.test(s)) return [{ k: "fxd8", op: "unsealSelf", text: "このタマシードの封印を1つ墓地に置く" }];
  // このカード自身を動かす
  if (/^これを自分の墓地から山札の上に置いてもよい$/.test(s)) return [{ k: "self", to: "deck", bottom: false, tap: false, may: true }];
  if (/^このG城を墓地に置いてもよい$/.test(s)) return [{ k: "self", to: "grave", bottom: false, tap: false, may: true }];
  if (/^このクリーチャーをコストを支払わずに召喚してもよい$/.test(s)) return [{ k: "self", to: "battle", etb: true, may: true, sum: true /* 担当 twin：召喚 */ }];
  // 「[闇(2)]支払って、手札にあるこのカードを捨ててもよい」（幽忍 ハンゾウ）：続き20 マナを選んでタップして支払う（その文明を1枚＋ほかを1枚）
  if ((m = s.match(/^\[([^\]]*)\](?:を)?支払って、手札にあるこのカードを捨ててもよい$/))) {
    const pc = m[1].match(/^(光|水|闇|火|自然)(?:[:(](\d+)\)?)?$/);
    if (!pc) return [{ k: "note", text: `捨てるなら、先に[${m[1]}]をマナを手でタップして支払う` }, { k: "self", to: "grave", bottom: false, tap: false, may: true }];
    const n = +(pc[2] || 1);
    return [{ k: "pick", from: "mana", n: 1, upTo: true, may: true, to: "tap", tapf: "untapped", f: { civ: [pc[1]] }, cond: `支払う[${pc[1]}(${n})]：${pc[1]}のマナを1枚タップ（支払わなければ捨てない）` }, ...(n > 1 ? [{ k: "pick", from: "mana", n: n - 1, upTo: false, may: false, to: "tap", tapf: "untapped", f: {}, cond: `支払う[${pc[1]}(${n})]：残りのマナを${n - 1}枚タップ`, ifPrev: true }] : []), { k: "self", to: "grave", bottom: false, tap: false, may: false, ifPrev: true }];
  }
  // 「このクリーチャーの「EXライフ」シールドを墓地に置いてもよい」（覚醒連結 XXDDZ）
  if (/^このクリーチャーの「EXライフ」シールドを墓地に置いてもよい$/.test(s)) return [{ k: "fxd8m", op: "exlGrave", may: true, text: "このクリーチャーの「EXライフ」シールドを墓地に置く" }];
  // 「これに付いていたオーラをすべて、自分の手札に戻す」（離脱 DL-20：離れた時）
  if (/^これに付いていたオーラをすべて、?自分の手札に戻す$/.test(s)) return [{ k: "fxd8", op: "auraHand", text: "これに付いていたオーラをすべて手札に戻す" }];
  // 「バトルゾーンにあるクリーチャー1体またはクロスギア1枚を選び、持ち主の手札に戻す」（魔弾ストリーム・サークル）
  if (/^バトルゾーンにあるクリーチャー1体またはクロスギア1枚を選び、持ち主の手札に戻す$/.test(s)) return [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, either: true, to: "hand", bottom: false, f: { any: [{ type: "クリーチャー" }, { word: "クロスギア" }] }, cond: "クリーチャーまたはクロスギア" }];
  // 「自分の墓地またはマナゾーンにあるクリーチャーを1体選ぶ。このターン、そのクリーチャーをそのゾーンから召喚してもよい」（巨打傘打）：選ぶのは召喚する時（手で動かして召喚）
  if ((m = s.match(/^【ASEL:(\d+):(1?):(1?):([^:]*(?:墓地|マナゾーン)[^:]*):(1?)】$/))) return [{ k: "note", text: `自分の${m[4]}クリーチャーを${m[1]}体選ぶ（このターン、そのクリーチャーはそのゾーンから召喚できる：カードをバトルゾーンへ動かして召喚）`, memo: true }];
  // ゴッドのリンクを外す（神撃の カツドン DASH・破壊神サガ）
  if (/^すべてのゴッドのリンクを外す$/.test(s)) return [{ k: "fxd8", op: "godUnlink", all: true, text: "すべてのゴッドのリンクを外す" }];
  if ((m = s.match(/^バトルゾーンにある自分の、名前に《([^》]+)》と《([^》]+)》とあるゴッド1体のリンクを外してもよい$/))) return [{ k: "fxd8m", op: "godUnlink", names: [m[1], m[2]], may: true, text: `名前に《${m[1]}》と《${m[2]}》とある自分のゴッド1体のリンクを外す` }];
  // 唱えるコストを少なくする文（使う時にマナを数えて払うので、処理の時は何もしない：表示だけ）
  if (!/^この(?:呪文|カード)を唱えるコストを\d+少なくする$/.test(s) && /この呪文を唱えるコスト(?:を|は)/.test(s) && /少なく(?:する|なる)$/.test(s) && !/[▶►]/.test(s) && !/(?:ば|なら|たら|場合)、この呪文を唱える/.test(s)) return [{ k: "note", text: `${s}（コストは使う時に手で調整）` }];
  // 「この呪文を唱える時、自分の手札を1枚、超次元ゾーンに置いてもよい」（鬼修羅と跳次元の決断）：唱えた後に置く（仮）
  if (/^この呪文を唱える時、自分の手札を1枚、超次元ゾーンに置いてもよい$/.test(s)) return [{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "hyper", f: {}, cond: "超次元ゾーンに置く手札（コストを下げる）" }];
  // 「自分の手札から進化でない、コスト10以下のムートピア1枚を、コストを支払わずに召喚する」（魔導書院 クラムノウレッジ）
  if ((m = s.match(/^自分の手札から進化でない、コスト(\d+)以下の([^、。0-9]{1,12})1枚を、コストを支払わずに召喚する$/))) return [{ k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: { noEvo: true, max: +m[1], type: "クリーチャー", word: m[2] }, cond: `進化でないコスト${m[1]}以下の${m[2]}` }];
  // 「自分のマナゾーンにある（タップされていない）光、水、闇、火、自然のカードをそれぞれ1枚ずつタップしてもよい」（晶鎧亜スペクトライト・闘具の精トリエール）
  if ((m = s.match(/^自分のマナゾーンにある(?:タップされていない)?((?:光|水|闇|火|自然)(?:、(?:光|水|闇|火|自然))*)のカードを(?:それぞれ)?1枚ずつタップしてもよい$/))) {
    const cs = m[1].split("、");
    return cs.map((c, i) => ({ k: "pick", from: "mana", n: 1, upTo: false, may: i === 0, ...(i ? { ifPrev: true } : {}), to: "tap", tapf: "untapped", f: { civ: [c] }, cond: i === 0 ? `マナゾーンの${cs.join("・")}のカードを1枚ずつタップする：まず${c}のカード` : `${c}のカード` }));
  }
  if (/^そうした場合、バトルゾーンにある相手のクリーチャーをすべてタップし、相手のシールドを1枚選んで墓地に置く$/.test(s))
    return [
      { k: "oact", who: "all", zone: "battle", n: 99, may: false, to: "tap", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "相手のクリーチャーをすべてタップする", ifPrev: true },
      { k: "oact", who: "me", zone: "shield", n: 1, upTo: false, may: false, to: "grave", f: {}, tapf: null, cond: "シールド", text: "相手のシールドを1つ選んで墓地に置く", ifPrev: true },
    ];
  // ガチンコ・ジャッジで見せたカード（山札の一番下）を出す（炎龍宣言 鬼丸「爛武」・熱血の名 修羅丸）
  if (ctx && ctx.gachi && (m = s.match(/^自分が勝(?:ち、見せたカードがクリーチャーなら|ったら、こうして自分が表向きにしたクリーチャーを)、?山札の下に置くかわりに(バトルゾーンに出す|コストを支払わずに召喚してもよい)$/)))
    return [{ k: /もよい$/.test(s) ? "fxd8m" : "fxd8", op: "gachiPut", may: /もよい$/.test(s), gg: ctx.gachi.g, text: "ガチンコ・ジャッジで見せたクリーチャーを、山札の下に置くかわりにバトルゾーンに出す" }];
  // 「各プレイヤーは、サイキックでもドラグハートでもないクリーチャーをすべて、超次元ゾーンから出す」（生ける屍）
  if (/^各プレイヤーは、サイキックでもドラグハートでもないクリーチャーをすべて、超次元ゾーンから出す$/.test(s))
  {
    const a = { k: "all", from: "hyper", to: "battle", bottom: false, tap: false, may: false, f: { type: "クリーチャー", notWords: ["サイキック", "ドラグハート"] }, cond: "サイキックでもドラグハートでもないクリーチャー" };
    return [a, { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [a], f: {}, tapf: null, cond: "", text: "相手も同じく：サイキックでもドラグハートでもないクリーチャーをすべて、超次元ゾーンから出す" }]; // 担当 常在2：相手の画面で同じ手順
  }
  // 「プレイヤーを1人選び、そのプレイヤーの墓地を持ち主の超次元ゾーンに置いてもよい」（芸魔紅虎 カラクレナイゴ）
  if (/^プレイヤーを1人選び、そのプレイヤーの墓地を持ち主の超次元ゾーンに置いてもよい$/.test(s))
    return [
      {
        k: "modes", ifPrev: false, n: 1, rep: false, text: "プレイヤーを1人選び、そのプレイヤーの墓地を超次元ゾーンに置いてもよい",
        options: [
          { text: "自分の墓地を超次元ゾーンに置く", steps: [{ k: "all", from: "grave", to: "hyper", bottom: false, tap: false, may: false, f: {}, cond: "墓地のカード" }] },
          { text: "相手の墓地を超次元ゾーンに置く", steps: [{ k: "oact", who: "all", zone: "grave", n: 99, upTo: false, may: false, f: {}, tapf: null, cond: "墓地のカード", to: "hyper", text: "相手の墓地のカードをすべて、相手の超次元ゾーンに置く" }] /* 常在2：相手の画面で動かす */ },
          { text: "置かない", steps: [] },
        ],
      },
    ];
  // 「この攻撃を中止し、自分はこのターンもう攻撃されない」（賢者の紋章）
  if (/^この攻撃を中止し、自分はこのターンもう攻撃されない$/.test(s)) return [{ k: "fxc8", op: "oppAtkStop", text: "この攻撃を中止する（攻撃しているクリーチャーは攻撃をやめる）" }, { k: "restrict", who: "opp", until: "turn", text: "このターン、自分は攻撃されない", pg: {} }];
  // ターンをまたいで覚えておく効果（誘発・置換）：メモに出す（仮：自動ではしない）
  if (/^次の自分のターンのはじめまで、自分を攻撃するクリーチャーをすべて、攻撃の後、破壊する$/.test(s)) return [{ k: "fxa", op: "eyeKill", text: "次の自分のターンのはじめまで、自分を攻撃するクリーチャーをすべて、攻撃の後、破壊する" }]; // 464：目玉坊ちゃんズ（SoloPlay の攻撃の受け取りで破壊）
  if (/^次の自分のターンのはじめまで、(?:相手のクリーチャーが自分のシールドをブレイクした時、相手のシールドを1つ選んで墓地に置く|自分を攻撃するクリーチャーをすべて、攻撃の後、破壊する)$/.test(s) || /^そのターン中、それらのクリーチャーが破壊される時、墓地に置くかわりに自分のマナゾーンに置く$/.test(s))
    return [{ k: "note", text: `覚えておく効果：${s.replace(/^そのターン中、/, "このターン、")}。`, memo: true }];
  // このターン（場にある間）だけ続く、あとで起こる効果：メモに出す（仮：自動ではしない）
  if (/^(?:革命0:)?このターン、(?:その)?クリーチャーが攻撃する時、(?:その攻撃の終わりにそのクリーチャーを破壊する|自分のシールドが1つもなければ、そのクリーチャーをアンタップする)$/.test(s) || /^そのクリーチャーがこのターン、?はじめて(?:バトルに勝った時、そのクリーチャーをアンタップしてもよい|タップされた時、アンタップする)$/.test(s) || /^このクリーチャーがバトルゾーンにある間、そのクリーチャーはアンタップしない$/.test(s))
    return [{ k: "note", text: `覚えておく効果：${s.replace(/^革命0:/, "")}。`, memo: true }];
  // 「自分のシールドの数が相手より多ければ、次の自分のターンまで、自分のクリーチャーはバトルゾーンを離れない」（大迷宮亀 ワンダー・タートル）
  if ((m = s.match(/^(自分のシールドの数が相手より多ければ)、(次の自分のターンまで、自分のクリーチャーはバトルゾーンを離れない)$/))) {
    const g = 7.9e8 + Math.floor(Math.random() * 1e6);
    return [{ k: "ask", neg: false, text: m[1], g }, { k: "note", text: `覚えておく効果：${m[2]}。`, memo: true, ig: g }];
  }
  // 「このターン中に、カードがいずれかのプレイヤーの墓地に置かれていたら、この呪文を唱えるコストを2少なくする」（邪杯と魔術の決断）
  if (/^このターン中に、カードがいずれかのプレイヤーの墓地に置かれていたら、この呪文を唱えるコストを\d+少なくする$/.test(s)) return [{ k: "note", text: `${s}（コストは使う時に手で調整）` }];
  // 「自分のディスタスまたはディスペクターを1体選ぶ」（零獄王秘伝 ZERO×STRIKE）
  if ((m = s.match(/^自分の([^、。]{1,10})または([^、。]{1,10})を1体選ぶ$/)) && !/クリーチャー/.test(m[1] + m[2])) return [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: { type: "クリーチャー", any: [{ word: m[1] }, { word: m[2] }] }, cond: `自分の${m[1]}または${m[2]}` }];
  // 「自分の進化ではないクリーチャーをすべてと、手札と墓地を山札に加えてシャッフルする」（神歌の悪夢 ナイトメア・キリコ）
  if (/^自分の進化ではないクリーチャーをすべてと、手札と墓地を山札に加えてシャッフルする$/.test(s))
    return [
      { k: "all", from: "battle", to: "deck", bottom: false, tap: false, may: false, f: { type: "クリーチャー", noEvo: true }, cond: "進化ではないクリーチャー" },
      { k: "all", from: "hand", to: "deck", bottom: false, tap: false, may: false, f: {}, cond: "手札" },
      { k: "all", from: "grave", to: "deck", bottom: false, tap: false, may: false, f: {}, cond: "墓地のカード" },
      { k: "shuffle" },
    ];
  // 「その中から好きなカードを1枚選び、「このカード、気にいったぜ！」と言ってもよい。そうしたら、そのカードを手札に加える」（斬札ウィン＆ジャシン）
  if (/^その中から好きなカードを1枚選び、「このカード、気にいったぜ[!！]」と言ってもよい$/.test(s)) return [{ k: "pick", from: "grave", n: 1, upTo: false, may: true, onlyMoved: true, to: "hand", f: {}, cond: "墓地に置いたカード（「このカード、気にいったぜ！」と言って手札に加える）" }];
  if (/^そうしたら、そのカードを手札に加える$/.test(s) && ctx && ctx.steps && ctx.steps.length && ctx.steps[ctx.steps.length - 1].onlyMoved && ctx.steps[ctx.steps.length - 1].to === "hand") return [];
  // 「そのうちの1枚を見せる。見せた1枚か見せなかった2枚のどちらかを相手に選ばせる。選ばれた方を自分の手札に加え、残りを墓地に置く」（東大センセー）
  if (/^そのうちの1枚を見せる$/.test(s)) return [{ k: "note", text: "見ているカードのうち1枚を相手に見せる" }];
  if (/^選ばれた方を自分の手札に加え、残りを墓地に置く$/.test(s))
    return [
      {
        k: "modes", ifPrev: false, n: 1, rep: false, text: "相手が選んだ方を手札に加え、残りを墓地に置く",
        options: [
          { text: "見せた1枚が選ばれた", steps: [{ k: "pick", from: "look", n: 1, upTo: false, may: false, to: "hand", f: {}, cond: "見せた1枚" }, { k: "rest", to: "grave" }] },
          { text: "見せなかった2枚が選ばれた", steps: [{ k: "pick", from: "look", n: 2, upTo: false, may: false, to: "hand", f: {}, cond: "見せなかった2枚" }, { k: "rest", to: "grave" }] },
        ],
      },
    ];
  // 「（条件）なら、1体ではなくすべての自分のクリーチャーに与える」（神羅奥義 ルナティック・ギャラクシー）：同じ効果を自分のクリーチャーすべてに
  if (/^1体ではなくすべての自分のクリーチャーに与える$/.test(s) && ctx && ctx.steps) {
    const g0 = ctx.steps.filter((x) => x && x.k === "grant" && x.target === "last").pop();
    if (g0) return [{ ...g0, target: "all", f: {}, text: g0.text.replace(/選んだクリーチャーに|そのクリーチャーに/, "自分のクリーチャーすべてに"), ig: undefined }];
  }
  // 「タップしたグランド・デビルのいずれかよりパワーが小さい相手のクリーチャーを1体、バトルゾーンから選ぶ。そのクリーチャーを持ち主の手札に戻す」（封魔ゾルファス）（仮：パワーは自分で確かめる）
  if ((m = s.match(/^タップした([^、。]{1,12})のいずれかよりパワーが小さい相手のクリーチャーを1体、?バトルゾーンから選ぶ$/))) return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "hand", f: { type: "クリーチャー" }, tapf: null, cond: `タップした${m[1]}のいずれかよりパワーが小さいクリーチャー（パワーは確かめて選ぶ）`, text: `タップした${m[1]}のいずれかよりパワーが小さい相手のクリーチャーを1体選び、持ち主の手札に戻す` }];
  if (/^そのクリーチャーを持ち主の手札に戻す$/.test(s) && ctx && ctx.steps && ctx.steps.length && /^タップした.*持ち主の手札に戻す$/.test(ctx.steps[ctx.steps.length - 1].text || "")) return [];
  // 「見せた呪文1枚につきカードを1枚、各プレイヤーは引いてもよい」（氷牙バブル・ヘルマー公）
  if (/^見せた呪文1枚につきカードを1枚、各プレイヤーは引いてもよい$/.test(s)) return [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [{ k: "draw", n: 1, may: true, upTo: false, perMv: true }], f: {}, tapf: null, cond: "", text: "相手も、見せた呪文1枚につきカードを1枚引いてもよい", h3may: true /* 502 */ }, { k: "draw", n: 1, per: { moved: true, w: "" }, may: true }];
  // 「自分のアンタップしているクリーチャーを1体、このクリーチャーの下に重ねてもよい」（音速 ライドン）
  if (/^自分のアンタップしているクリーチャーを1体、このクリーチャーの下に重ねてもよい$/.test(s)) return [{ k: "pick", from: "battle", n: 1, upTo: false, may: true, other: true, to: "under", host: "self", tapf: "untapped", f: { type: "クリーチャー", other: true }, cond: "自分のアンタップしている他のクリーチャー" }];
  if (/^そうしたら、このターンにこのクリーチャーがする最初の攻撃の終わりに、このクリーチャーをアンタップする$/.test(s)) return [{ k: "afteratk", to: "untap", text: "このターン最初の攻撃の終わりに、このクリーチャーをアンタップする", ifPrev: true }];
  // 「そうした場合、(?:その|この)ターン、こうして墓地に置いたカード1枚につき、バトルゾーンにあるクリーチャーすべてのパワーは-3000される」（超神星 DEATH・ドラゲリオン）
  if ((m = s.match(/^そうした場合、(?:その|この)ターン、こうして墓地に置いたカード1枚につき、バトルゾーンにあるクリーチャーすべてのパワーは-(\d+)される$/))) {
    const g = 7.8e8 + Math.floor(Math.random() * 1e6);
    return [
      { k: "rep", by: "moved", g, arg: "1", ifPrev: true, text: "墓地に置いたカード1枚につき、次の効果を1回" },
      { k: "grant", target: "all", f: {}, until: "turn", text: `このターン、自分のクリーチャーすべてのパワーを-${m[1]}する`, power: -m[1], kws: [], bplus: 0, rg: g },
      { k: "oact", who: "all", zone: "battle", n: 99, may: false, to: "tmp", power: -m[1], until: "turn", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: `このターン、相手のクリーチャーすべてのパワーを-${m[1]}する`, rg: g },
    ];
  }
  // 「自分の墓地にあるカードを13枚、シャッフルして山札の下に置いてもよい」（深淵の襲傘 アンブレラ＝イザベラ）：選んだ順で置く（仮：順番は見ないので同じ）
  if ((m = s.match(/^自分の墓地にあるカードを(\d+)枚、シャッフルして山札の下に置いてもよい$/))) return [{ k: "pick", from: "grave", n: +m[1], upTo: false, may: true, to: "deck", bottom: true, f: {}, cond: "カード" }];
  // 「＜鬼タイム＞…なら、この能力を2回のかわりに4回行う」（鬼札ヶ島 百鬼夜城）：残りの2回
  if (/^この能力を2回のかわりに4回行う$/.test(s)) {
    const one = { k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "相手のクリーチャーを1体選び、このターン、そのクリーチャーのパワーを-4000する", to: "tmp", power: -4000, until: "turn" };
    return [{ ...one }, { ...one }]; // この文は《鬼札ヶ島 百鬼夜城》だけ（その能力＝-4000をあと2回）
  }
  // 「そのクリーチャーはこのターン、バトル中パワーを+4000され、「スピードアタッカー」を得る」（熱線と照射の決断）
  if ((m = s.match(/^そのクリーチャーはこのターン、バトル中パワーを\+(\d+)され、「([^」]+)」を得る$/)))
    return [
      { k: "grant", target: "last", f: null, until: "turn", text: `このターン、そのクリーチャーに「${m[2]}」を与える`, power: 0, kws: [m[2]], bplus: 0 },
      { k: "grant", target: "last", f: null, until: "turn", text: `バトル中、このクリーチャーのパワーを+${m[1]}する（このターン）`, power: 0, kws: [], bplus: 0 },
    ];
  // 邪悪の面 ナム＝デッドマン（normD8 で1文に）
  if (/^自分のクリーチャーが持つ文明の数だけ、自分の山札の上からカードをタップしてマナゾーンに置く$/.test(s)) return [{ k: "top", n: 1, up: false, tap: true, to: "mana", may: false, dynN: { d8: "myCivs" } }];
  // 「選んだカードを墓地に置く」（樹食の超人：召喚する時に選んだカード。全カード点検 hc：選んだものを覚えておく）
  if (/^選んだカードを墓地に置く$/.test(s)) return [{ k: "shieldpick", hc: true, text: "召喚する時に選んだカードを墓地に置く" }];
  return null;
}

// ---------- 数える（dynN の { d8 }） ----------
export function perD8(p, s0, src, o) {
  if (p.d8 === "myCardCivs") {
    // 常在2：バトルゾーンにある自分のカード（クリーチャー以外も）の文明の数（すべってコロバナナ）
    const set = new Set();
    s0.z.battle.forEach((id) => {
      const c = s0.cards[id];
      if (!c || c.up === false || !c.c) return;
      [c.c, ...(c.c.b || [])].forEach((f) => (f.c || c.c.c || []).forEach((x) => CIVS.forEach((v) => String(x).includes(v) && set.add(v))));
    });
    return set.size;
  }
  if (p.d8 === "myCivs") {
    // 自分のクリーチャーが持つ文明の数（無色は数えない）
    const set = new Set();
    s0.z.battle.forEach((id) => {
      const c = s0.cards[id];
      if (!c || c.up === false || !c.c || !o.isCreature(c.c)) return;
      [c.c, ...(c.c.b || [])].forEach((f) => (f.c || c.c.c || []).forEach((x) => CIVS.forEach((v) => String(x).includes(v) && set.add(v))));
    });
    return set.size;
  }
  return 0;
}

// ---------- 手順の実行 ----------
// api：SoloPlay.jsx の fxaApi に unsealOne を足したもの
export function fxd8Run(x, api) {
  const s0 = api.s0;
  const src = x.src != null ? x.src : api.src;
  const sc = s0.cards[src];
  if (/^hd/.test(x.op || "")) return hdRun({ ...x, src }, api); // 全カード点検 hd：src/fx/hd.js
  if (/^hq/.test(x.op || "")) return hqRun({ ...x, src }, api); // 全カード点検（質問3〜6）：src/fx/hq.js
  switch (x.op) {
    case "unsealAnyHB": // 全カード点検 hb
      return unsealAnyHB(x, api);
    case "unsealSelf": {
      if (!sc || !(sc.seal || []).length || !s0.z.battle.includes(src)) return [];
      const s1 = sc.seal[0];
      const r = api.unsealOne(src, undefined, "") || [];
      if (x.bot) api.change(`外した封印を山札の下に置く`, (s) => void (s.z.grave.includes(s1) && api.place(s, s1, "deck", { bottom: true, noExl: true }))); // 全カード点検 fb：Black Lotus
      return r;
    }
    case "exlGrave": {
      const ho = s0.z.battle.find((b) => b === src || (s0.cards[b].under || []).includes(src)), ex = (ho != null ? qa5ExlOf(s0, ho) : (sc && sc.exl) || []).filter((id) => s0.z.shield.includes(id)); // 40839：進化しても「EXライフ」シールドは引き継がれる
      if (!ex.length) return api.flash("このクリーチャーの「EXライフ」シールドがありません", 3000), [];
      api.change(`効果：《${sc.n}》の「EXライフ」シールドを墓地に置く`, (s) => ex.forEach((id) => api.place(s, id, "grave", { noExl: true })));
      api.setMoved(ex);
      return [];
    }
    case "auraHand": {
      // 離れたクリーチャーに付いていたオーラ（いっしょに動いたもの：was がこのカード）を手札へ
      const ids = Object.keys(s0.cards).filter((g) => s0.cards[g] && s0.cards[g].was === src && api.zoneOf(s0, g) && api.zoneOf(s0, g) !== "hand" && api.zoneOf(s0, g) !== "battle").map((g) => (isNaN(+g) ? g : +g));
      if (!ids.length) return api.flash("付いていたオーラはありません", 3000), [];
      api.change(`効果：付いていたオーラ${ids.map((g) => `《${s0.cards[g].n}》`).join("")}を手札に戻す`, (s) => ids.forEach((g) => api.place(s, g, "hand")));
      api.setMoved(ids);
      return [];
    }
    case "godUnlink": {
      const ids = s0.z.battle.filter((id) => {
        const c = s0.cards[id];
        if (!c || c.link == null || !s0.z.battle.includes(c.link)) return false;
        if (!x.names) return true;
        const pair = [c.n, (s0.cards[c.link] || {}).n || ""];
        return x.names.every((w) => pair.some((n) => n.includes(w)));
      });
      const one = x.names ? ids.slice(0, 1) : ids;
      if (x.all && api.oppSnap) api.flash("相手のゴッドのリンクは相手が外します（相手にお願いを送りました）", 3500);
      if (!one.length) return api.flash("リンクしている自分のゴッドはありません", 3000), [];
      api.change(`効果：${one.map((id) => `《${s0.cards[id].n}》`).join("")}のリンクを外す`, (s) =>
        one.forEach((id) => {
          const p = s.cards[id].link;
          s.cards[id] = { ...s.cards[id], link: null };
          if (p != null && s.cards[p]) s.cards[p] = { ...s.cards[p], link: null };
        })
      );
      return [];
    }
    case "gachiPut": {
      // ガチンコ・ジャッジで見せたカードは山札の一番下にある
      const d = s0.z.deck;
      const id = d[d.length - 1];
      const c = id != null && s0.cards[id];
      if (!c || !isCr(c.c) || !api.isCreature(c.c)) return api.flash("見せたカードはクリーチャーではないので、山札の下のままです", 3000), [];
      if (api.evoStuck && api.evoStuck(id)) return api.fail && api.fail(), api.flash(`《${c.n}》は進化元がないので出せません（山札の下のまま）`, 3500), []; // 48941
      if (/進化/.test(String(c.c.t || ""))) return [{ k: "pick", from: "deck", only: [id], n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: {}, cond: `見せた《${c.n}》`, src: x.src }]; // 進化元を選んで出す
      api.change(`効果：ガチンコ・ジャッジで見せた《${c.n}》をバトルゾーンに出す`, (s) => api.place(s, id, "battle", { noMeta: true })); // 担当 qa2：山札の下に置くかわりに出す置換なので、とこしえの超人などの置換はさらに当てない（公式Q&A 2026.6.12 修羅丸）
      api.setMoved([id]);
      const e = api.effFor(id, "creature");
      return e ? [e] : [];
    }
    default:
      return [];
  }
}
