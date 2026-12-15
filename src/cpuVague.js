// CPU対戦（実験）：ふだんの言い方・あいまいな言い方（「焦らないで」「もっとガンガン」「手札を大事に」「先を考えて」など）を、
// 方針（cpuPolicy.js の { cond, act }）に読みかえる。parsePolicy から使う（このファイルは cpuPolicy.js を読み込まない）
//   sure：はっきり読める言い方 → items（cond：言い方そのものの条件 fix、文に条件がないときの決まりの条件 def）
//   guess：まだあいまいな言い方 → 2〜3個の読み方（「こういう意味かな？」で選んでもらう）

// ---- 言葉のゆれ（ひらがな・カタカナ・打ちまちがい）をそろえる ----
const FIX = [
  [/どう言う/g, "どういう"],
  [/ー{2,}|〜+|～+/g, "ー"],
  [/[wｗ]{2,}|笑$/g, ""],
  [/ちゃーじ/g, "チャージ"],
  [/まな(?![ぶびべばんぼ])/g, "マナ"],
  [/しーるど|しるど|シルド|シ[-－]ルド|シールト/g, "シールド"],
  [/どろー|ドロ(?=[をはがも大優])/g, "ドロー"],
  [/ぶろっかー?|ブロッカ(?!ー)/g, "ブロッカー"],
  [/とりがー?|トリガ(?!ー)/g, "トリガー"],
  [/くりーちゃー?|クリーチャ(?!ー)/g, "クリーチャー"],
  [/てふだ|手ふだ/g, "手札"],
  [/じょきょ/g, "除去"],
  [/きりふだ/g, "切り札"],
  [/じょばん/g, "序盤"],
  [/ちゅうばん/g, "中盤"],
  [/しゅうばん/g, "終盤"],
  [/こうげき|攻げき/g, "攻撃"],
  [/なぐ(?=[らりるれろっ])/g, "殴"],
  [/せめ(?=[てるろなずた])/g, "攻め"],
  [/まも(?=[らりるれろっ])/g, "守"],
  [/がんがん|ばんばん|バンバン/g, "ガンガン"],
  [/ぜんいん/g, "全員"],
  [/ぜんりょく/g, "全力"],
  [/いっせいに/g, "一斉に"],
  [/かくじつ/g, "確実"],
  [/だいじ/g, "大事"],
  [/たいせつ/g, "大切"],
  [/ゆうせん/g, "優先"],
  [/のば(?=[さしすせそ])/g, "伸ば"],
  [/りーさる/g, "リーサル"],
  [/だてん/g, "打点"],
  [/けいかい/g, "警戒"],
  [/しんちょう/g, "慎重"],
  [/ようすみ|様子を見/g, "様子見"],
  [/あせ(?=[らりるれっ])/g, "焦"],
  [/びーとだうん|びーと/g, "ビートダウン"],
  [/こんとろーる/g, "コントロール"],
  [/ぷれい|ぷれー/g, "プレイ"],
  [/プレー(?!ヤー)/g, "プレイ"],
  [/けいかく/g, "計画"],
  [/みちすじ/g, "道筋"],
  [/さきよみ/g, "先読み"],
  [/ぼうぎょ/g, "防御"],
];
export function fixWords(s) {
  let t = String(s || "");
  FIX.forEach(([re, to]) => (t = t.replace(re, to)));
  return t;
}
// 条件ではない「〜の時は」（「プレイを考える時は」「対戦の時は」）：いつも、として読む
export const FILLER = /(?:プレイ|対戦|ゲーム|試合|デュエマ|デュエル)(?:を|する|中|の)?(?:考える|する|やる|して(?:いる|る)?)?(?:時|とき)(?:は|に|も)?/g;
// 「いつも」：決まりの条件（序盤など）をつけない
export const ALWAYS = /いつも|常に|毎ターン|ずっと|必ず|どんな時も|基本/;

const A = (k, v, extra) => ({ k, ...(v != null ? { v } : {}), ...(extra || {}) });
const T3 = { k: "turn", op: "<=", v: 3 };
const T7 = { k: "turn", op: ">=", v: 7 };
const L0 = { k: "lethal", op: "==", v: 0 };
const L1 = { k: "lethal", op: "==", v: 1 };
const OS2 = { k: "oshield", op: "<=", v: 2 };
// 「〜の時」「〜なら」が続くときは条件の言い方（「マナが足りない時は」）なので、ここでは読まない
const NC = "(?![^、。]{0,3}(?:時|とき|なら|場合|たら|と))";
// 自分のデッキのタイプ（「相手が〜」は相手のデッキのタイプの条件：cpuPolicy.js の COND_FIX）
const SELF = "(?<!相手(?:が|は|の)?(?:デッキ(?:が|は)?)?)";
const ARCH_END = "(?:デッキ)?(?:だから|なので|だし|です|だよ|なんだ|なの|だ$|$)";

// def：文に条件がないときの決まりの条件（いくつかなら、それぞれの条件で1つずつ）
// it：{ act, fix?（言い方そのものの条件） }
export const SURE = [
  // 先読み・計画
  [/先読み|先(?:の方|のほう|々)?(?:まで|を|の展開を?)?(?:読|考え|見(?:て|据)|見越)|計画(?:的|を立て|どおり|通り)?|道筋|段取り|見通し|ゲームプラン|プラン(?:を|どおり|通り)|進め方|展開を(?:考え|読)|何ターンか先|数ターン先|ターン先まで/, () => [{ act: A("plan", "more") }]],
  // 全員で攻撃：決まりの条件は「とどめをさせる」か「相手のシールドが2枚以下」
  [/(?:全員|全力|総攻撃|一斉|全軍|みんな|全部|一気)(?:で|に)?(?:攻|殴|行|いっ|突っ込|アタック)/, () => [{ act: A("atk", "all"), def: [[L1], [OS2]] }]],
  // とどめ・打点
  [/とどめ(?:は|を)?(?:確実|しっかり|慎重|ちゃんと)|確実に(?:とどめ|勝|仕留|倒)|(?:とどめ|リーサル)(?:の|を)?(?:ミス|失敗)(?:しな|せず)/, () => [{ act: A("extra", null, { n: 1 }) }, { act: A("atk", "less"), fix: [L0] }]],
  [/打点(?:を)?(?:そろえ|揃え|貯め|ため|溜め|並べ)(?:てから|るまで|まで)/, () => [{ act: A("atk", "less"), fix: [L0] }, { act: A("atk", "all"), fix: [L1] }]],
  [/リーサル(?:を|は)?(?:狙|ねら|逃さ|見逃さ|優先)|勝てる(?:時|とき)は(?:確実に)?勝|とどめ(?:を)?(?:逃さ|見逃さ)/, () => [{ act: A("lethal") }]],
  // 守り・除去
  [/ブロッカー(?:は|を)?(?:残|のこ|温存|とっておい|取っておい|守りに|攻撃に使わ|殴らせな|攻撃させな|立たせ)/, () => [{ act: A("keepBlk") }]],
  [/トリガー(?:を|に|が|は)?(?:警戒|気をつけ|注意|怖|こわ|ケア|意識)|(?:受け|逆転)(?:を|に)?(?:警戒|注意)/, () => [{ act: A("extra", null, { n: 1 }) }]],
  [/盤面(?:を|は)?(?:取|とっ|とる|とれ|制圧|せいあつ|コントロール|有利|大事|優先|支配)|場(?:を)?(?:取|とっ|制圧|支配)|相手の(?:クリーチャー|場)を(?:減らし|処理)/, () => [{ act: A("aim", "cr") }, { act: A("use", "pre", { tag: "removal" }) }]],
  [/除去(?:を|は)?(?:優先|先に|どんどん|積極|早め|多め|ちゃんと|しっかり|大事)/, () => [{ act: A("use", "pre", { tag: "removal" }) }]],
  [/守り(?:を|が|は)?(?:大事|大切|意識|固め|重視|甘|弱|ゆる)|守備的|ディフェンス|防御(?:を|が|は)?(?:大事|意識|重視|甘|弱|固め)|受け(?:を)?(?:意識|大事|重視)/, () => [{ act: A("atk", "def") }]],
  // マナ・手札・ドロー
  [new RegExp("マナ(?:を|は|が)?(?:伸ば|増や|貯め|ため|溜め|大事|しっかり|優先|足りな|足らな)" + NC + "|マナ不足|ブースト(?:を|は)?(?:優先|大事|して)|マナ加速(?:を|は)?(?:優先|大事|して)"), () => [{ act: A("charge", "more"), def: [[T3]] }]],
  [/手札(?:を|は)?(?:出し惜しみしな|ため込まな|抱えすぎ|溜めすぎ|ためすぎ)|出し惜しみ(?:しな|せず)/, () => [{ act: A("hand", "dump") }]],
  [new RegExp("手札(?:を|は|が|も)?(?:大事|大切|温存|切らさ|切らし|きらさ|なくさ|無くさ|減らさ|へらさ|使いすぎ|出しすぎ|キープ)|手札切れ|手札が(?:すぐ)?(?:なくな|無くな|尽き|切れ)" + "(?!っ?たら|る時|るとき|ると|る場合)"), (m) => [{ act: A("hand", "keep", { n: 1 }) }, ...(/切ら|切れ|なくな|無くな|尽き/.test(m[0]) ? [{ act: A("use", "pre", { tag: "draw" }), fix: [{ k: "hand", op: "<=", v: 2 }] }] : [])]],
  [/ドロー(?:は|が|を)?(?:大事|大切|重要|優先|多め|しっかり|意識|重視)|カードを引くの(?:が|は)?(?:大事|大切)|引き(?:を|が)?大事/, () => [{ act: A("use", "pre", { tag: "draw" }) }]],
  // 自分のデッキのタイプ
  [new RegExp(SELF + "(?:ビートダウン|ビート|速攻|アグロ)" + ARCH_END), () => [{ act: A("atk", "more") }, { act: A("use", "pre", { tag: "small" }), fix: [T3] }, { act: A("atk", "all"), fix: [OS2] }]],
  [new RegExp(SELF + "コントロール" + ARCH_END), () => [{ act: A("atk", "less") }, { act: A("use", "pre", { tag: "removal" }) }, { act: A("charge", "more"), fix: [T3] }]],
  [new RegExp(SELF + "(?:ランプ|ブースト)" + ARCH_END), () => [{ act: A("charge", "more"), fix: [T3] }, { act: A("use", "pre", { tag: "big" }), fix: [{ k: "mana", op: ">=", v: 6 }] }]],
  [new RegExp(SELF + "コンボ" + ARCH_END), () => [{ act: A("hand", "keep", { n: 2 }) }, { act: A("atk", "less") }, { act: A("plan", "more") }]],
  // 攻め方（強さ）
  [/攻撃(?:し)?すぎ|殴りすぎ|攻めすぎ|突っ込みすぎ|つっこみすぎ|無謀|慎重|様子見|控えめ|おとなしく|無理(?:し|せ)(?:ない|ず)|無茶(?:し|せ)(?:ない|ず)|丁寧|じっくり/, () => [{ act: A("atk", "less") }]],
  [/(?:ガンガン|どんどん|ぐいぐい|グイグイ|ガツガツ|がつがつ|積極的|強気|アグレッシブ|攻撃的)(?:に)?(?:攻|殴|行|いっ|い[っけこ]|前に)?|(?:早く|早めに|はやく|さっさと)(?:殴|攻|ブレイク|シールドを?割)|攻撃(?:し)?なさすぎ|消極的|ビビ(?:り|って)|びび(?:り|って)|もっと(?:攻|殴)|前に出て|押して(?:いこ|いけ|いって)/, () => [{ act: A("atk", "more") }]],
];

// 読み方の候補 [表示の名前, items]
const O = (items) => items;
const OPT = {
  atkLess: O([{ act: A("atk", "less") }]),
  atkMore: O([{ act: A("atk", "more") }]),
  waitLethal: O([{ act: A("atk", "less"), fix: [L0] }, { act: A("atk", "all"), fix: [L1] }]),
  noUntilLethal: O([{ act: A("atk", "no"), fix: [L0] }]),
  manaEarly: O([{ act: A("charge", "more"), def: [[T3]] }]),
  manaStop: O([{ act: A("charge", "stop"), def: [[{ k: "mana", op: ">=", v: 6 }]] }]),
  manaDup: O([{ act: A("chargeKind", "dup") }]),
  plan: O([{ act: A("plan", "more") }]),
  sure: O([{ act: A("extra", null, { n: 1 }) }, { act: A("atk", "less"), fix: [L0] }]),
  board: O([{ act: A("aim", "cr") }, { act: A("use", "pre", { tag: "removal" }) }]),
  remBig: O([{ act: A("removal", "big") }]),
  remPre: O([{ act: A("use", "pre", { tag: "removal" }) }]),
  remHold: O([{ act: A("removal", "hold") }]),
  finKeep: O([{ act: A("fin", "keep") }]),
  finRush: O([{ act: A("fin", "rush") }]),
  lethal: O([{ act: A("lethal") }]),
  handKeep: O([{ act: A("hand", "keep", { n: 1 }) }]),
  handDump: O([{ act: A("hand", "dump") }]),
  drawLow: O([{ act: A("use", "pre", { tag: "draw" }), fix: [{ k: "hand", op: "<=", v: 2 }] }]),
  drawPre: O([{ act: A("use", "pre", { tag: "draw" }) }]),
  def: O([{ act: A("atk", "def") }]),
  keepBlk: O([{ act: A("keepBlk") }]),
  blkMore: O([{ act: A("blk", "more") }]),
  extra: O([{ act: A("extra", null, { n: 1 }) }]),
  smallEarly: O([{ act: A("use", "pre", { tag: "small" }), fix: [T3] }]),
  manaT3: O([{ act: A("charge", "more"), fix: [T3] }]),
  atkEarly: O([{ act: A("atk", "more"), fix: [T3] }]),
  finLate: O([{ act: A("fin", "rush"), fix: [T7] }]),
  extraLate: O([{ act: A("extra", null, { n: 1 }), fix: [T7] }]),
  atkLate: O([{ act: A("atk", "more"), fix: [T7] }]),
  vsBeat: O([{ act: A("atk", "def"), fix: [{ k: "otype", op: "has", v: "ビート" }] }]),
  vsCtrl: O([{ act: A("atk", "more"), fix: [{ k: "otype", op: "has", v: "コントロール" }] }]),
  blkWait: O([{ act: A("atk", "less"), fix: [{ k: "oblk", op: ">=", v: 1 }] }]),
};
// あいまいな言い方（まず言い方、なければ話題）→ 読み方の候補（キー）
export const GUESS = [
  [/焦らな|焦らず|焦んな|焦るな|落ち着い|急がな|急がず|急ぐな/, ["atkLess", "noUntilLethal", "manaEarly"]],
  [/(?:序盤|出だし|立ち上がり|最初)(?:が|は)?(?:弱|遅|もたつ|ぐだ|下手|へた|苦手)/, ["smallEarly", "manaT3", "atkEarly"]],
  [/(?:終盤|後半)(?:が|は)?(?:弱|苦手|下手|へた|負け)/, ["finLate", "extraLate", "atkLate"]],
  [/相手(?:に|を|の)?(?:合わせ|よく見|見て|次第)|相手のデッキ(?:に|を)(?:合わせ|見)/, ["vsBeat", "vsCtrl", "blkWait"]],
  [/もったいな|無駄(?:遣い|づかい|撃ち|打ち)|使いすぎ/, ["remBig", "finKeep", "handKeep"]],
  [/賢く|上手に|うまく(?:戦|やっ|プレイ|動)|ちゃんと考え|よく考え|頭を使|考えて(?:プレイ|動|戦)|強く(?:なっ|戦)|最善|ベスト|ミス(?:を)?(?:しな|減ら|なく)|無駄(?:な|に)?(?:プレイ|動き)?(?:を)?(?:しな|なく|減ら)/, ["plan", "sure", "board"]],
  // 話題だけ（向きがわからない）
  [/切り札|フィニッシャー|とどめ/, ["finKeep", "finRush", "lethal"]],
  [/トリガー/, ["extra", "atkLess"]],
  [/除去/, ["remPre", "remBig", "remHold"]],
  [/守|ブロック|ブロッカー|受け|防御/, ["def", "keepBlk", "blkMore"]],
  [/ドロー|引く|引き/, ["drawPre", "drawLow"]],
  [/手札/, ["handKeep", "handDump", "drawLow"]],
  [/マナ|チャージ/, ["manaEarly", "manaStop", "manaDup"]],
  [/攻撃|殴|攻め|アタック|打点/, ["atkMore", "atkLess", "waitLethal"]],
];
export const optItems = (key) => (OPT[key] || []).map((x) => ({ ...x, act: { ...x.act } }));

// 文に条件がないとき、行動ごとの決まりの条件（「マナを伸ばして」は序盤、「全員で攻撃」はとどめをさせる時・相手のシールドが少ない時）
export function defaultConds(act) {
  if (act.k === "charge" && act.v === "more") return [[T3]];
  if (act.k === "charge" && act.v === "stop") return [[{ k: "mana", op: ">=", v: 6 }]];
  if (act.k === "atk" && act.v === "all") return [[L1], [OS2]];
  return [[]];
}

// 1つの節を読む（cl：ゆれをそろえた節）→ { hits: [{ items }], rest（読んだ所を消した節） }
export function readSure(cl) {
  let rest = cl;
  const hits = [];
  SURE.forEach(([re, f]) => {
    const m = re.exec(rest);
    if (!m) return;
    hits.push(...f(m));
    // 同じ言い方が何回あっても1つ（ほかの所も消す）
    const g = new RegExp(re.source, "g");
    rest = rest.replace(g, (x) => "□".repeat(x.length));
  });
  return { items: hits, rest };
}
// あいまいな言い方の読み方の候補（キー）。なければ null
// phrase：言い方の候補だけ（「序盤が弱い」など、条件の言葉ごと読む。はじめの6つ）
export function guessKeys(cl, phrase = false) {
  const g = (phrase ? GUESS.slice(0, 6) : GUESS).find(([re]) => re.test(cl));
  return g ? g[1] : null;
}
// 教えた文をまとめて覚えるときのキー（同じ文なら、次からは聞かずにその読み方にする）
export const vagueKey = (s) =>
  fixWords(String(s || ""))
    .replace(/[\s　、。,，！!？?・「」]/g, "")
    .replace(/(?:ね|よ|な|ー|です|ください|ほしい|欲しい)+$/g, "");
