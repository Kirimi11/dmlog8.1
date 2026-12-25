// 追加の文の読み取り（担当 d・5回目）
// normD6：cleanText の最後で、読める書き方に言いかえる
// extra_d6：本体で「手で処理」になった文を手順にする（effects.js の parseSentence から呼ぶ）
// fxd6Run：{ k: "fxd6", op } の手順を一人回し・対戦で実行する（SoloPlay.jsx の runStep から呼ぶ）
import { parseFace, parseFilter } from "../effects.js";

// 裏向きのシールド・山札・手札のカードは、ログ（対戦では相手にも見える）に名前を出さない（a_run.js と同じ）
const hiddenAt = (s0, id) => !!s0.z && ((s0.z.shield || []).includes(id) ? !(s0.cards[id] && s0.cards[id].up) : (s0.z.deck || []).includes(id) || (s0.z.hand || []).includes(id));
const nm = (s0, id) => (hiddenAt(s0, id) ? ((s0.z.shield || []).includes(id) ? "裏向きのシールド" : "カード") : `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`);

// ---------- 言いかえ ----------
const REPS = []; // 【D6:REP:N:k】の k 番目の文（くり返す能力。文の中の「相手の〜」で本体が別の読み方をしないように、印には番号だけ書く）
export function normD6(t) {
  let s = String(t || "");
  // 「このクリーチャーが出た時、次のターンのはじめまで、自分のクリーチャーは破壊されない」（魔法カオスマントラ）
  // → 自分のターンに出たなら、次のターン＝相手のターン（仮：相手のターンのはじめまで）
  s = s.replace(/(出た時、)次のターンのはじめまで、自分のクリーチャーは破壊されない。/g, "$1次の相手のターンのはじめまで、自分のクリーチャーは破壊されない。");
  // 「そのクリーチャーが破壊される時、墓地に置くかわりにバトルゾーンにとどまる」（不滅ノ裁キ）→ 破壊されない（仮）
  s = s.replace(/そのクリーチャーが破壊される時、墓地に置くかわりにバトルゾーンにとどまる。/g, "そのクリーチャーは破壊されない。");
  // 「山札の上から1枚目を表向きにして、このクリーチャーの下に重ねてもよい」（燃える侵略 レッドギラゴン）
  s = s.replace(/自分の山札の上から1枚目を表向きにして、このクリーチャーの下に重ねてもよい。/g, "自分の山札の上から1枚目を表向きにして、このクリーチャーの下に置いてもよい。");
  // 「自分のマナゾーンにあるクリーチャーを1体、このクリーチャーの下に重ねてもよい」（獣軍隊 パインJr.）
  s = s.replace(/自分のマナゾーンにある(クリーチャー)を1体、このクリーチャーの下に重ねてもよい。/g, "$1を1体、自分のマナゾーンからこのクリーチャーの下に置いてもよい。");
  // 探索：「自分のマナゾーンからコスト2以下のファイアー・バードを探索し、1枚をバトルゾーンに出す」（緑神龍ジオドラン）・「超探索」（赤攻銀 アーラク）
  s = s.replace(/超探索し、/g, "探索し、");
  s = s.replace(/自分のマナゾーンから([^、。\n]{1,30}?)を探索し、1枚をバトルゾーンに出(す|してもよい)。/g, "$1を1枚、自分のマナゾーンからバトルゾーンに出$2。");
  // 「このクリーチャーが攻撃する時、攻撃の後、〜」（ゴウ・ブレイクドラゴン・絶対音 カーン）→ 攻撃の終わりに（仮）
  s = s.replace(/(^|\n)(\s*)このクリーチャーが攻撃する時、攻撃の後、(バトルゾーンにある自分の[^、。\n]{1,20}?を1体タップしてもよい。そうした場合、このクリーチャーをアンタップする。|各プレイヤーは自身の手札をすべて捨ててもよい。そうしたプレイヤーはカードを\d+枚引く。)/g, "$1$2このクリーチャーの攻撃の終わりに、$3");
  // 「自分のシールドが2つ以下なら、次の能力を10回行う。」と次の行の「►〜」（コジロー）：その能力を10回続けて書く
  s = s.replace(/(^|\n)([^\n]*?(?:なら|あれば)、)次の能力を(\d+)回行う。\n\s*[►▶■]\s*([^\n]+)/g, (m0, a, pre, n, body) => {
    const b = body.trim().replace(/。?$/, "。").replace(/^(相手のクリーチャーを\d+体選ぶ。(?:このターン、)?)そのパワー/, "$1そのクリーチャーのパワー");
    let k = REPS.indexOf(b);
    if (k < 0) k = REPS.push(b) - 1;
    return a + pre + `【D6:REP:${Math.min(+n, 20)}:${k}】。`;
  });
  // 「自分の山札から好きな枚数のカードを引いてよい。ただし、その枚数は、バトルゾーンにある自分の他の水のクリーチャーの数までであること」（混沌魚）
  s = s.replace(/自分の山札から好きな枚数のカードを引いて(?:も)?よい。ただし、その枚数は、バトルゾーンにある自分の他の([^、。\n]{1,20}?)の数までであること。/g, "【D6:DRAWOTHER:$1】。");
  s = s.replace(/各プレイヤーは自身の手札をすべて捨ててもよい。そうしたプレイヤーはカードを(\d+)枚引く。/g, "【D6:DISCDRAW:$1】。");
  // 「次のうちのいずれかを行ってもよい。A。または、B。または、C。」（霊菌樹ニョキタリス）→ 選択肢の行に
  s = s.replace(/(^|\n)([^\n]*?時、)次のうちのいずれかを行ってもよい。([^\n]+)/g, (m0, a, pre, rest) => {
    const opts = rest.split(/。または、/).map((x) => x.replace(/。$/, "").trim());
    if (opts.length < 2) return m0;
    const fix = (o) =>
      o
        .replace(/^バトルゾーンにある相手のクリーチャーを(\d+)体まで持ち主の手札に戻す$/, "相手のクリーチャーを$1体まで選び、持ち主の手札に戻す")
        .replace(/^バトルゾーンにある相手のクリーチャーを(\d+)体まで選んでタップする$/, "相手のクリーチャーを$1体まで選び、タップする")
        .replace(/^自分の山札からコストが(\d+)以下のクリーチャーを(\d+)体まで選んで相手に見せてから手札に加え、その後、山札をシャッフルする$/, "コスト$1以下のクリーチャーを$2体まで、自分の山札から手札に加える。その後、山札をシャッフルする");
    return a + pre + "次のうちいずれか1つを選ぶ。" + opts.map((o) => "\n▶" + fix(o) + "。").join("");
  });
  // 「種族を1つ選び、その後、〜」（カート・ビートル）・「山札の上から5枚を見て、文明を1つ選ぶ」（邪帝類五龍目 プラドックス）：先に選ぶ文にする
  s = s.replace(/種族を1つ選び、その後、/g, "種族を1つ選ぶ。");
  s = s.replace(/自分の山札の上から(\d+)枚を見て、文明を1つ選ぶ。/g, "文明を1つ選ぶ。自分の山札の上から$1枚を見る。");
  // 「残りの中から選ばなかった各文明を持つコスト10以下のクリーチャーを1体ずつ出してもよい」（プラドックス）→ 文明ごとに1体まで（文明の重なりは手で確かめる）
  s = s.replace(/残りの中から選ばなかった各文明を持つコスト(\d+)以下のクリーチャーを1体ずつ出してもよい。/g, "【D6:EACHCIV:$1】。");
  // 「自分の手札を1枚捨て、次の中から1回選ぶ」（轟速 ザ・ダラー）→ 2つの文に
  s = s.replace(/(^|\n)(\s*)自分の手札を1枚捨て、(次の中から\d+回選ぶ。)/g, "$1$2自分の手札を1枚捨てる。$3");
  // 「自分の山札の下から3枚を表向きにする。その中から〜。残りを好きな順序で山札の上に置く」（キング・ザ・ベスト）
  s = s.replace(/自分の山札の下から(\d+)枚を表向きにする。/g, "【D6:BOT2TOP:$1】。自分の山札の上から$1枚を表向きにする。");
  // 「自分のマナゾーンにあるカードを1枚裏向きにし、その後、自分の山札の上から1枚を表向きにする」（水晶のサトリ アマラシキ）→ 2つの文に
  s = s.replace(/自分のマナゾーンにあるカードを(\d+)枚裏向きにし、その後、(自分の山札の上から)/g, "自分のマナゾーンにあるカードを$1枚裏向きにする。$2");
  // 「自分の山札の上からカードを2枚表向きにする。そのうちの1枚をマナゾーンに置く。もう1枚がクリーチャーなら手札に加え、それ以外なら墓地に置く」（腐頼 ルマウス-2）
  s = s.replace(/自分の山札の上からカードを2枚表向きにする。そのうちの1枚をマナゾーンに置く。もう1枚がクリーチャーなら手札に加え、それ以外なら墓地に置く。/g, "自分の山札の上から2枚を表向きにする。その中から1枚をマナゾーンに置く。【D6:RESTCR】。");
  // 光陰のリバイバー・スパイラル：相手のクリーチャーを選ぶのは、行き先が決まってから（どちらでも同じ1体を選ぶ）
  s = s.replace(/バトルゾーンにある相手のクリーチャーを1体選ぶ。バトルゾーンに自分の光または闇のクリーチャーがあれば、選んだクリーチャーを持ち主の山札の一番上に置く。なければ、それを持ち主の手札に戻す。/g, "【D6:RVS】。");
  return s;
}

// ---------- 文の読み取り ----------
let busy = false;
let gidD6 = 8e8; // 「する／しない」の組の番号（本体・他の担当の番号と重ならないように大きい数から）
export function extra_d6(s0, ctx) {
  if (busy) return null;
  busy = true;
  try {
    return extraD6(String(s0 || "").trim().replace(/。$/, ""), ctx || {});
  } finally {
    busy = false;
  }
}

function extraD6(s) {
  let m;
  // 「攻撃クリーチャーを破壊し、カードを2枚引く」（絡新婦：ブロックした時）
  if ((m = s.match(/^攻撃クリーチャーを破壊し、カードを(\d+)枚引く$/))) return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: { type: "クリーチャー", oppAtkr: true }, tapf: null, cond: "攻撃しているクリーチャー", text: "ブロックされた攻撃クリーチャーを破壊する" } /* 常在2：いま攻撃している相手のクリーチャー */, { k: "draw", n: +m[1], may: false, upTo: false }];
  // 「自分のクリーチャーを2体まで選ぶ」（ソーラー・チャージャー）
  if ((m = s.match(/^自分のクリーチャーを(\d+)体まで選ぶ$/))) return [{ k: "pick", from: "battle", n: +m[1], upTo: true, may: false, to: "sel", f: { type: "クリーチャー" }, cond: "自分のクリーチャー" }];
  // 「自分のカードを1枚、マナゾーンまたはバトルゾーンから墓地に置いてもよい」（深淵の怖豪 キャッシュ＝キャラッシュ）
  if (/^自分のカードを1枚、マナゾーンまたはバトルゾーンから墓地に置いてもよい$/.test(s)) return [{ k: "pick", from: "mana", from2: "battle", n: 1, upTo: false, may: true, to: "grave", f: {}, cond: "自分のカード" }];
  // 「自分の他のクリーチャーまたは自分のシールド1つを墓地に置いてもよい」（夢幻大帝ネロ・ソムニス）
  if (/^自分の他のクリーチャーまたは自分のシールド1つを墓地に置いてもよい$/.test(s)) return [{ k: "pick", from: "battle", from2: "shield", n: 1, upTo: false, may: true, to: "grave", other: true, f: {}, cond: "自分の他のクリーチャーまたはシールド" }];
  // 「自分のマナゾーンからコスト6以下の、ミステリー・トーテムまたは自然の侵略者1枚をバトルゾーンに出してもよい」（幻影 シベワラ）
  if (/^自分のマナゾーンからコスト6以下の、ミステリー・トーテムまたは自然の侵略者1枚をバトルゾーンに出してもよい$/.test(s))
    return [{ k: "pick", from: "mana", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: { max: 6, any: [{ word: "ミステリー・トーテム" }, { civ: ["自然"], word: "侵略者" }] }, cond: "コスト6以下の、ミステリー・トーテムまたは自然の侵略者" }];
  // 探索（仮）：山札から指定のカードをすべて表向きにして、1枚を〜、残り（表向きにした他のカード）を墓地に（無頼魔獣ギガヴォル）
  if ((m = s.match(/^自分の山札から(.+?)を探索し、1枚をマナゾーンに置き、残りを墓地に置く$/))) {
    const f = parseFilter(m[1]);
    if (f.loose) return null;
    return [
      { k: "pick", from: "deck", n: 1, upTo: false, may: false, to: "mana", bottom: false, tap: false, f, cond: m[1] },
      { k: "all", from: "deck", to: "grave", bottom: false, tap: false, may: false, f, cond: m[1] },
    ];
  }
  // 「各プレイヤーは自身の手札をすべて捨ててもよい。そうしたプレイヤーはカードを3枚引く」（絶対音 カーン）
  if ((m = s.match(/^【D6:DISCDRAW:(\d+)】$/))) {
    const g = ++gidD6;
    const own = [
      { k: "ask", neg: false, text: `自分の手札をすべて捨てて、カードを${m[1]}枚引く`, g },
      { k: "all", from: "hand", to: "grave", may: false, f: {}, ig: g },
      { k: "draw", n: +m[1], may: false, upTo: false, ig: g },
    ];
    return [...own, { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: own, f: {}, tapf: null, cond: "", text: `相手も、手札をすべて捨ててもよい。そうしたら、カードを${m[1]}枚引く` }]; // 担当 常在2：相手の画面で、するか相手が決める
  }
  // 「自分の墓地から呪文を1枚選び、持ち主の山札の一番上か一番下に置いてもよい」（黒神龍アンヤク・アンヤト）
  if (/^自分の墓地から呪文を1枚選び、持ち主の山札の一番上か一番下に置いてもよい$/.test(s)) {
    const pk = (bottom) => ({ k: "pick", from: "grave", n: 1, upTo: false, may: true, to: "deck", bottom, tap: false, f: { type: "呪文" }, cond: "呪文" });
    return [{ k: "modes", ifPrev: false, n: 1, rep: false, text: "墓地の呪文を1枚、山札の一番上か一番下に置いてもよい", options: [{ text: "山札の一番上に置く", steps: [pk(false)] }, { text: "山札の一番下に置く", steps: [pk(true)] }] }];
  }
  // 「自分の墓地にある呪文を1枚手札に戻すか、バトルゾーンにある相手のクロスギアを1枚選んで持ち主の墓地に置いてもよい」（天雷の聖霊ユリウス）
  if (/^自分の墓地にある呪文を1枚手札に戻すか、バトルゾーンにある相手のクロスギアを1枚選んで持ち主の墓地に置いてもよい$/.test(s))
    return [
      {
        k: "modes", ifPrev: false, n: 1, rep: false, text: "次のうちいずれか1つを選んでもよい",
        options: [
          { text: "自分の墓地にある呪文を1枚手札に戻す", steps: [{ k: "pick", from: "grave", n: 1, upTo: false, may: true, to: "hand", bottom: false, tap: false, f: { type: "呪文" }, cond: "呪文" }] },
          { text: "相手のクロスギアを1枚選んで持ち主の墓地に置く", steps: [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: true, to: "grave", f: { word: "クロスギア" }, tapf: null, cond: "クロスギア", text: "相手のクロスギアを1枚選んで持ち主の墓地に置く" }] },
        ],
      },
    ];
  // 「自分の墓地にあるカードすべてと、自分のマナゾーンにあるカードすべてを入れ替えてもよい」（マテン龍樹）
  if (/^自分の墓地にあるカードすべてと、自分のマナゾーンにあるカードすべてを入れ替えてもよい$/.test(s)) {
    const g = ++gidD6;
    return [{ k: "ask", neg: false, text: "墓地のカードすべてとマナゾーンのカードすべてを入れ替える", g }, { k: "fxd6", op: "swapGM", text: "墓地のカードすべてとマナゾーンのカードすべてを入れ替える", ig: g }];
  }
  // 「自分の山札から好きな枚数のカードを引いてもよい」＋「ただし、その枚数は、バトルゾーンにある自分の他の水のクリーチャーの数までであること」（混沌魚）
  if ((m = s.match(/^【D6:DRAWOTHER:([^】]+)】$/))) {
    const f = parseFilter(m[1]);
    if (f.loose) return null;
    return [{ k: "draw", n: 1, dynN: { zone: "battle", other: true, f }, may: true, upTo: true }];
  }
  // 「（墓地が4枚以下なら、）5枚になるよう、自分の山札の上から墓地にカードを置いてもよい」（グ：ルナグーシ）
  if ((m = s.match(/^(\d+)枚になるよう、自分の山札の上から墓地にカードを置いてもよい$/))) {
    const g = ++gidD6;
    return [{ k: "ask", neg: false, text: `墓地が${m[1]}枚になるよう、山札の上から墓地に置く`, g }, { k: "fxd6", op: "millTo", n: +m[1], text: `墓地が${m[1]}枚になるよう、山札の上から墓地に置く`, ig: g }];
  }
  // 「自分のシールドをすべて裏向きにし、シャッフルして並べる」（冥界の手）
  if (/^自分のシールドをすべて裏向きにし、シャッフルして並べる$/.test(s)) return [{ k: "fxd6", op: "shDown", text: "自分のシールドをすべて裏向きにし、シャッフルして並べる" }];
  // 「自分のマナゾーンにあるタップされていない光のカード1枚につき、相手のクリーチャーを1体選んでタップしてもよい」（彗星の精霊リムエル）
  if ((m = s.match(/^自分のマナゾーンにあるタップされていない(.+?)1枚につき、相手のクリーチャーを1体選んでタップしてもよい$/))) {
    const f = parseFilter(m[1]);
    if (f.loose) return null;
    return [{ k: "oact", who: "me", zone: "battle", n: 1, dynN: { zone: "mana", tapf: "untapped", f }, upTo: true, may: true, to: "tap", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: `相手のクリーチャーを、マナゾーンのタップされていない${m[1]}の数まで選んでタップする` }];
  }
  // 「自分のタマシード1枚につき、自分のシールドを1つブレイクする」（シシ★シー＆サジ★ターリ＆ミズ★ガーメ）
  if (/^自分のタマシード1枚につき、自分のシールドを1つブレイクする$/.test(s)) return [{ k: "pick", from: "shield", n: 1, dynN: { zone: "battle", f: { word: "タマシード" } }, may: false, to: "hand", brk: true /* 12-24：効果のブレイクも S・トリガーを使える */, f: {}, cond: "ブレイクする自分のシールド" }];
  // 「このクリーチャーを《〜》側に裏返す」（STARSCREAM -ALT MODE-）
  if (/^このクリーチャーを《[^》]+》側に裏返す$/.test(s)) return [{ k: "flipself", may: false, untap: false, text: s }];
  // 「このクリーチャーが破壊された時、表向きのまま、新しいシールドとしてシールドゾーンに置く」（「不屈の輪」）
  if (/^表向きのまま、新しいシールドとしてシールドゾーンに置く$/.test(s)) return [{ k: "fxd6", op: "selfShield", text: "このクリーチャーを表向きのまま、新しいシールドとしてシールドゾーンに置く" }];
  // 「このクリーチャーが破壊された時、自分のシールド1つの上に表向きにして置く」（超煌ノ裁キ ダイヤモン将）
  if (/^自分のシールド1つの上に表向きにして置く$/.test(s))
    return [
      { k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "sel", f: {}, cond: "上に置く自分のシールド" },
      { k: "fxd6", op: "selfOnShield", text: "このクリーチャーを、選んだシールドの上に表向きにして置く（束は1つと数える）" },
    ];
  // 「自分のシールドゾーンにある裏向きのカード1枚を表向きにする」（紫天ノ裁キ）
  if (/^自分のシールドゾーンにある裏向きのカード1枚を表向きにする$/.test(s)) return [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "flipup", downOnly: true, f: {}, cond: "裏向きのシールド" }];
  // 「表向きにしたカードはすべて、好きな順序で自分の山札の一番上または下に置く」（ブラッキング・ザ・ジョニー）・「残りを好きな順序で山札の上か下に置く」（レーホウ・衛・デカッチ）
  if (/^(?:表向きにしたカードはすべて、好きな順序で自分の山札の一番上または下に置く|残りを好きな順序で山札の上か下に置く)$/.test(s)) {
    const r = (bottom) => ({ k: "rest", to: "deck", bottom, shuffle: false, ordered: true });
    return [{ k: "modes", ifPrev: false, n: 1, rep: false, text: "見ているカードを、好きな順序で山札の上か下に置く", options: [{ text: "山札の上に置く", steps: [r(false)] }, { text: "山札の下に置く", steps: [r(true)] }] }];
  }
  // マナゾーンのカードを裏向きにする（埋没のシダン オリーブオイル・水晶のサトリ アマラシキ・「水晶」の頂天 スタルフェシー）
  if ((m = s.match(/^自分のマナゾーン(?:の|にある)カードを(\d+)枚(まで)?、?裏向きにする$/))) return [{ k: "pick", from: "mana", n: +m[1], upTo: !!m[2], may: false, to: "flip", f: {}, cond: "" }];
  // 「自分の手札から、コストを支払わずに、コスト4以下のタマシードを1枚使うか、コスト4以下の呪文を1枚唱えてもよい」（Code：-MAX）
  if ((m = s.match(/^自分の手札からコストを支払わずに、コスト(\d+)以下のタマシードを1枚使うか、コスト(\d+)以下の呪文を1枚唱えてもよい$/)))
    return [{ k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "cast", f: { any: [{ max: +m[1], word: "タマシード" }, { max: +m[2], type: "呪文" }] }, cond: `コスト${m[1]}以下のタマシードかコスト${m[2]}以下の呪文` }];
  // 【D6:BOT2TOP:N】（normD6）：山札の下からN枚を表向きにする → 下からN枚を（順番を変えずに）山札の上へ動かして、上からN枚を表向きにする
  if ((m = s.match(/^【D6:BOT2TOP:(\d+)】$/))) return [{ k: "fxd6", op: "bot2top", n: +m[1], text: `山札の下から${m[1]}枚を山札の上へ（このあと表向きにする）` }];
  // 【D6:RESTCR】（normD6）：見ている残りのカードがクリーチャーなら手札に、それ以外なら墓地に（腐頼 ルマウス-2）
  if (/^【D6:RESTCR】$/.test(s)) return [{ k: "fxd6", op: "restCr", text: "残りのカードがクリーチャーなら手札に加え、それ以外なら墓地に置く" }];
  // 手札を相手に1枚見ないで選ばせて見せる（超速レーサー・パラリラ・鬼奥義イッキウチ・ブルー・モヒート・水晶邪龍 デスティニア）：見ないでランダムに選ぶ（仮）
  if (/^(?:自分の手札を1枚相手に選ばせ、それを見せる|自分の手札から相手に1枚見ないで選ばせ、それを見せる|自分の手札を裏向きにして相手に1枚選ばせ、それをすべてのプレイヤーに見せる)$/.test(s))
    return [{ k: "fxd6", op: "randReveal", text: "自分の手札を相手に1枚見ないで選ばせ、それを見せる（ランダムに選ぶ）" }];
  if (/^自分の手札を山札に加えてシャッフルし、カードを(\d+)枚引き、その後、相手に自分の手札を1枚見ないで選ばせてから、それを見せる$/.test(s)) {
    const n = +s.match(/(\d+)枚引き/)[1];
    return [{ k: "all", from: "hand", to: "deck", may: false, f: {}, cond: "" }, { k: "shuffle" }, { k: "draw", n, may: false, upTo: false }, { k: "fxd6", op: "randReveal", text: "自分の手札を相手に1枚見ないで選ばせ、それを見せる（ランダムに選ぶ）" }];
  }
  // 見せたカードを出す：「それがクリーチャーなら、バトルゾーンに出してもよい」（デスティニア）・「そうした場合、手札から見せたクリーチャーをバトルゾーンに出す」（ブルー・モヒート）
  if (/^それがクリーチャーなら、バトルゾーンに出してもよい$/.test(s)) return [{ k: "fxd6", op: "revBattle", may: true, text: "見せたカードがクリーチャーなら、バトルゾーンに出してもよい" }];
  if (/^そうした場合、手札から見せたクリーチャーをバトルゾーンに出す$/.test(s)) return [{ k: "fxd6", op: "revBattle", may: false, ifPrev: true, text: "手札から見せたクリーチャーをバトルゾーンに出す" }];
  // 【D6:RVS】（normD6）：光陰のリバイバー・スパイラル
  if (/^【D6:RVS】$/.test(s)) {
    const g1 = ++gidD6;
    const g2 = ++gidD6;
    const c = { zone: "battle", w: "光または闇のクリーチャー", n: 1, op: "以上" };
    const oa = (to) => ({ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to, bottom: false, f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: to === "deck" ? "相手のクリーチャーを1体選び、持ち主の山札の一番上に置く" : "相手のクリーチャーを1体選び、持ち主の手札に戻す" });
    return [{ k: "if", c: { ...c, neg: false }, text: "バトルゾーンに自分の光または闇のクリーチャーがあれば", g: g1 }, { ...oa("deck"), ig: g1 }, { k: "if", c: { ...c, neg: true }, text: "バトルゾーンに自分の光または闇のクリーチャーがなければ", g: g2 }, { ...oa("hand"), ig: g2 }];
  }
  // 「進化クリーチャーの下にあるカードをすべて、持ち主の墓地に置く」（超神星ブラックホール・サナトス）
  if (/^進化クリーチャーの下にあるカードをすべて、持ち主の墓地に置く$/.test(s)) {
    const st = { k: "fxd6", op: "evoUnder", text: "自分の進化クリーチャーの下にあるカードをすべて墓地に置く" };
    return [st, { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [st], f: {}, tapf: null, cond: "", text: "相手も、進化クリーチャーの下にあるカードをすべて墓地に置く" }]; // 担当 常在2：相手の画面で同じ手順
  }
  // カードを使う時・手札にある時の能力で、効果を処理する時には何もしないもの（呪文の文の中にある）
  if (/^(?:水晶ソウル\d+|\[[^\]]+\]を支払って、この呪文を自分の超次元ゾーンから唱えてもよい|相手が、クリーチャーによる攻撃以外の方法でゲームに勝つ時、かわりに自分の手札にあるこのカードを捨ててもよい|自分の《[^》]+》がバトルゾーンを離れる時、かわりにこのカードを自分の手札から捨ててもよい|相手の、呪文またはクリーチャーの能力によって、この呪文が自分の手札から捨てられた時、この呪文を自分の墓地からコストを支払わずに唱えてもよい|自分のコスト\d+以上のクリーチャーが召喚によって出た時、自分のマナゾーンに[^、。]+があれば、この呪文を自分の手札から、コストを支払わずに唱えてもよい)$/.test(s))
    return [{ k: "note", text: `（使う時・手札にある時の能力：${s}）` }];
  // 「相手の、このクリーチャーよりパワーが小さい無色ではないクリーチャーをすべて破壊する」（黄金龍 鬼丸「王牙」）
  if ((m = s.match(/^相手の、?このクリーチャーよりパワーが小さい(.*?クリーチャー)をすべて破壊する$/))) {
    const f = parseFilter(m[1]);
    if (f.loose) return null;
    return [{ k: "oact", who: "all", zone: "battle", n: 99, to: "grave", f: { ...f, type: "クリーチャー", dyn: { key: "pmax", srcPower: true, add: -1 } }, tapf: null, cond: `このクリーチャーよりパワーが小さい${m[1]}`, text: s }];
  }
  // 「数字を1つ言う」（イニシャッフチブ）・「文明を1つ選ぶ」
  if (/^数字を1つ言う$/.test(s)) return [{ k: "declare", text: "数字を1つ選んで言う" }];
  if (/^(?:種族|文明)を1つ選ぶ$/.test(s)) return [{ k: "choosew", what: s.slice(0, 2) }];
  // 「自分のシールドを1つ選ぶ」（銀・河・出・撃：続く「そのシールドに〜を与える」は覚えておく効果）
  if (/^自分のシールドを1つ選ぶ$/.test(s)) return [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "sel", f: {}, cond: "自分のシールド" }];
  if ((m = s.match(/^【D6:EACHCIV:(\d+)】$/))) return [{ k: "pick", from: "look", n: 4, upTo: true, may: true, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", max: +m[1] }, cond: `選ばなかった文明のコスト${m[1]}以下のクリーチャー（各文明1体まで）` }];
  if ((m = repD6(s))) return m;
  return null;
}

// 【D6:REP:N:文】（normD6）：その文の手順を N 回続ける
function repD6(s) {
  const m = s.match(/^【D6:REP:(\d+):(\d+)】$/);
  if (!m || REPS[+m[2]] == null) return null;
  const one = parseFace(REPS[+m[2]], "spell").steps || [];
  if (!one.length || JSON.stringify(one).includes('"k":"manual"')) return null;
  return Array.from({ length: +m[1] }, () => one.map((y) => ({ ...y }))).flat();
}

// ---------- 手順の実行 ----------
// api：{ s0, cur, src, change, place, flash, stackOnShield, ... }（SoloPlay.jsx の fxaApi に足したもの）
export function fxd6Run(x, api) {
  const s0 = api.s0;
  const src = x.src != null ? x.src : api.src;
  switch (x.op) {
    case "swapGM": {
      const g = s0.z.grave.slice();
      const mn = s0.z.mana.slice();
      if (!g.length && !mn.length) return [];
      api.change(`効果：墓地のカード${g.length}枚とマナゾーンのカード${mn.length}枚を入れ替える`, (s) => {
        mn.forEach((id) => api.place(s, id, "grave"));
        g.forEach((id) => api.place(s, id, "mana"));
      });
      return [];
    }
    case "millTo": {
      const k = Math.min(Math.max(0, x.n - s0.z.grave.length), s0.z.deck.length);
      if (!k) return api.flash(`墓地がすでに${x.n}枚以上あるので、置きません`, 3000), [];
      api.change(`効果：山札の上から${k}枚を墓地に置く（墓地を${x.n}枚に）`, (s) => s.z.deck.slice(0, k).forEach((id) => api.place(s, id, "grave")));
      return [];
    }
    case "shDown": {
      if (!s0.z.shield.length) return [];
      api.change("効果：自分のシールドをすべて裏向きにし、シャッフルして並べる", (s) => {
        s.z.shield = s.z.shield.slice().sort(() => Math.random() - 0.5);
        s.z.shield.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false }));
      });
      return [];
    }
    case "selfShield": {
      if (src == null || !s0.cards[src] || !["grave", "battle"].includes(api.zoneOf(s0, src))) return [];
      api.change(`効果：${nm(s0, src)}を表向きのまま、新しいシールドとしてシールドゾーンに置く`, (s) => {
        api.place(s, src, "shield", { faceUp: true });
      });
      return [];
    }
    case "selfOnShield": {
      const tg = ((api.cur && api.cur.moved) || []).find((id) => s0.z.shield.includes(id));
      if (src == null || !s0.cards[src] || !["grave", "battle"].includes(api.zoneOf(s0, src))) return [];
      if (tg == null) return api.flash("上に置くシールドがないので、置きません", 3000), [];
      const k = s0.z.shield.indexOf(tg) + 1;
      api.change(`効果：${nm(s0, src)}を自分のシールド（左から${k}つ目）の上に表向きにして置く`, (s) => api.stackOnShield(s, src, tg, "top", true));
      return [];
    }
    case "bot2top": {
      // 山札の下から n 枚を、順番を変えずに山札の上へ（このあと上から n 枚を表向きにする）
      const k = Math.min(x.n || 1, s0.z.deck.length);
      if (!k) return [];
      api.change(`効果：山札の下から${k}枚を表向きにするため、山札の上へ動かす`, (s) => {
        const bot = s.z.deck.slice(-k);
        s.z.deck = [...bot, ...s.z.deck.slice(0, -k)];
      });
      return [];
    }
    case "restCr": {
      const ids = s0.z.look.slice();
      if (!ids.length) return [];
      const cr = ids.filter((id) => api.isCreature(s0.cards[id].c));
      api.change(`効果：${ids.map((id) => `《${s0.cards[id].n}》`).join("")}を、クリーチャーなら手札、それ以外なら墓地へ`, (s) => ids.forEach((id) => api.place(s, id, cr.includes(id) ? "hand" : "grave")));
      return [];
    }
    case "randReveal": {
      const h = s0.z.hand;
      if (!h.length) return api.flash("手札がないので、見せません", 3000), [];
      const id = h[Math.floor(Math.random() * h.length)];
      // 見せたカードは、このカード（src）に覚えておく（あとの「見せたクリーチャーを出す」で使う）
      api.change(`効果：手札から見ないで選ばれた1枚を見せる：《${s0.cards[id].n}》`, (s) => {
        if (src != null && s.cards[src]) s.cards[src] = { ...s.cards[src], d6rev: { id, t: s.turn } };
      });
      api.setMoved([id]);
      return [];
    }
    case "revBattle": {
      const sc = src != null ? s0.cards[src] : null;
      const id = x.id != null ? x.id : sc && sc.d6rev && sc.d6rev.t === s0.turn ? sc.d6rev.id : null; // このターンに見せたカードだけ
      if (id == null || !s0.z.hand.includes(id) || !api.isCreature(s0.cards[id].c)) return api.flash("見せたクリーチャーが手札にないので、出しません", 3000), [];
      if (x.may) {
        // 出すかを聞いてから出す（聞く手順を別の効果にする）
        const g = ++gidD6;
        return [api.mkEff(src, (s0.cards[src] && s0.cards[src].n) || "", [{ k: "ask", neg: false, text: `見せた《${s0.cards[id].n}》をバトルゾーンに出す`, g, src }, { k: "fxd6", op: "revBattle", id, text: "見せたクリーチャーをバトルゾーンに出す", ig: g, src }], "creature")];
      }
      api.change(`効果：見せた《${s0.cards[id].n}》をバトルゾーンに出す`, (s) => api.place(s, id, "battle"));
      const e = api.effFor(id, "creature");
      return e ? [e] : [];
    }
    case "evoUnder": {
      const hs = s0.z.battle.filter((id) => s0.cards[id].up !== false && /進化/.test((s0.cards[id].c && s0.cards[id].c.t) || "") && (s0.cards[id].under || []).length);
      if (!hs.length) return [];
      api.change(`効果：${hs.map((id) => nm(s0, id)).join("")}の下のカードをすべて墓地に置く`, (s) =>
        hs.forEach((h) => {
          const u = (s.cards[h].under || []).slice();
          s.cards[h] = { ...s.cards[h], under: [] };
          u.forEach((id) => {
            s.cards[id] = { ...s.cards[id], up: true };
            s.z.grave = [...s.z.grave, id];
          });
        }),
      );
      return [];
    }
    default:
      return [];
  }
}
