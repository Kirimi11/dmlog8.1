// CPU対戦（実験）：チャットで教えてもらった「プレーの基本的な考え方」（方針）を読み取って、CPUの判断に使う
// 方針（policy）＝ { id, text, cond: [{ k, op, v }], act: { k, v, n?, tag? }, w, loose?, at }
//   cond の k：turn（ターン）・hand / ohand（自分 / 相手の手札）・mana（自分のマナ）・shield / oshield（シールド）・
//              board / oboard（クリーチャーの数）・oblk（相手のブロッカーの数）・lethal（打点が足りる：1 / 0）・
//              otype（相手のデッキのタイプ：op "has"、v の言葉を含む）
//   act の k：charge（more / stop）・chargeKind（multi / big / dup / spell / creature）・use（tag を優先 v=pre / 使わない v=avoid）・
//             removal（big / hold）・fin（keep / rush）・hand（keep / dump）・atk（more / all / less / no / def）・lethal・extra・
//             keepBlk・aim（cr / pl）・order（atkFirst / useFirst / chargeLater）・blk（more / less）・
//             card（n の カードを use：使う / hold：使わない / mana：マナに置く / nomana：マナに置かない）・
//             plan（more：先を読んで計画どおりに動く。cpuPlan.js の計画を強く守る）・
//             attr（カード名のないカードの条件 f＝{ civ（文明）, race（種族の言葉）, cmin / cmax（コスト）, type（creature / spell）, tag（効果の種類） } の
//             カードを v＝pre：優先して使う / avoid：使わない / mana：マナに置く / nomana：マナに置かない）・
//             tgt（効果で選ぶ相手のクリーチャー：v＝blocker / big / small / evo を先に）
// ふだんの言い方・あいまいな言い方（「焦らないで」「手札を大事に」「先を考えて」など）は cpuVague.js で読む
import { fixWords, FILLER, ALWAYS, readSure, guessKeys, optItems, defaultConds, vagueKey } from "./cpuVague.js";

// 全角数字・漢数字を半角に
const KANJI = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
export function normText(s) {
  return String(s || "")
    .replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0))
    .replace(/[一二三四五六七八九十](?=[枚体ターンマナつ個点])/g, (d) => String(KANJI[d]))
    .replace(/[ 　]+/g, "");
}

// ---- 条件 ----
// 主語（どの数か）と、そのあとの量の言い方
const SMALL = { hand: 2, ohand: 1, shield: 2, oshield: 2, mana: 3, board: 1, oboard: 1 };
const BIG = { hand: 5, ohand: 5, shield: 4, oshield: 4, mana: 6, board: 3, oboard: 3 };
const SUBJ = [
  ["oshield", /相手(?:の)?シールド(?:の(?:数|枚数))?(?:が|は|も)?/],
  ["ohand", /相手(?:の)?手札(?:の(?:数|枚数))?(?:が|は|も)?/],
  ["oboard", /相手(?:の)?(?:場|盤面|バトルゾーン|クリーチャー)(?:の(?:数|クリーチャー))?(?:が|は|も)?/],
  ["shield", /(?:自分の|こっちの|こちらの|自分|僕の|私の|俺の)?シールド(?:の(?:数|枚数))?(?:が|は|も)/],
  ["hand", /(?:自分の|こっちの|こちらの|僕の|私の|俺の)?手札(?:の(?:数|枚数))?(?:が|は|も)/],
  ["mana", /(?:自分の|こっちの|こちらの)?マナ(?:の(?:数|枚数))?(?:が|は|も)/],
  ["board", /(?:自分の|こっちの|こちらの)?(?:場|盤面|クリーチャー)(?:の(?:数|クリーチャー))?(?:が|は|も)/],
];
const Q_NUM = /^(?:残り|あと)?(\d+)(?:枚|体|つ|個|マナ)?(以下|まで|しか|未満|以上|より少な|より多|を?超え|も?ある|あれば|ある|たま|溜ま|並|ない|)/;
const Q_ZERO = /^(?:0|ゼロ|ない|無い|なく|いない|なし|空)/;
const Q_SMALL = /^(?:少な|わずか|へっ|減っ|ピンチ|やば|危な|足りな|残り少)/;
const Q_BIG = /^(?:多|たくさん|いっぱい|余|あまっ|たま|溜ま|十分|じゅうぶん|伸び|並ん|増え|ある|そろ|揃)/;
function qtyCond(k, rest) {
  let m = Q_NUM.exec(rest);
  if (m) {
    const n = +m[1];
    const w = m[2] || "";
    if (/^(以下|まで|しか)$/.test(w)) return { k, op: "<=", v: n, len: m[0].length };
    if (w === "未満" || w === "より少な") return { k, op: "<=", v: n - 1, len: m[0].length };
    if (/超え|より多/.test(w)) return { k, op: ">=", v: n + 1, len: m[0].length };
    if (/以上|ある|あれば|たま|溜ま|並/.test(w)) return { k, op: ">=", v: n, len: m[0].length };
    if (w === "ない") return { k, op: "<=", v: n - 1, len: m[0].length };
    // 数だけ：シールド・手札は「〜枚になったら（以下）」、マナ・クリーチャーは「〜あれば（以上）」と読む
    return { k, op: /shield|hand/.test(k) ? "<=" : ">=", v: n, len: m[0].length };
  }
  if ((m = Q_ZERO.exec(rest))) return { k, op: "<=", v: 0, len: m[0].length };
  if ((m = Q_SMALL.exec(rest))) return { k, op: "<=", v: SMALL[k], len: m[0].length };
  if ((m = Q_BIG.exec(rest))) return { k, op: ">=", v: BIG[k], len: m[0].length };
  return null;
}
// 主語のない条件
const COND_FIX = [
  // 相手のデッキのタイプ（CPUの読み predictType と、答えてもらったデッキのタイプ arch で見分ける）
  [/相手(?:が|は|の(?:デッキ)?(?:が|は)?)?「?(速攻|ビートダウン|ビート|コントロール|コンボ|ループ|ミッドレンジ|ランプ|[^「」、。□]{1,10}?型)」?(?:デッキ)?(?:の)?(?:時|とき|なら|だったら|だと|だから|なので|だし|には|の場合|相手|戦)/, (m) => ({ k: "otype", op: "has", v: m[1] })],
  [/序盤|はじめのうち|最初のうち|ゲームの最初|立ち上がり|序盤戦/, () => ({ k: "turn", op: "<=", v: 3 })],
  [/中盤/, () => [{ k: "turn", op: ">=", v: 4 }, { k: "turn", op: "<=", v: 6 }]],
  [/終盤|後半|ゲームの終わり|ゲーム終盤|長引い/, () => ({ k: "turn", op: ">=", v: 7 })],
  [/(\d+)ターン目?(?:まで|以前|以内|より前)/, (m) => ({ k: "turn", op: "<=", v: +m[1] })],
  [/(\d+)ターン目?(?:以降|から|より後|を過ぎ|すぎ)/, (m) => ({ k: "turn", op: ">=", v: +m[1] })],
  [/(\d+)ターン目/, (m) => ({ k: "turn", op: "==", v: +m[1] })],
  [/(\d+)マナ(?:以上|ある|あれば|たま|溜ま|になっ)/, (m) => ({ k: "mana", op: ">=", v: +m[1] })],
  [/相手(?:に|が|の場に|の)?ブロッカー(?:が|を)(?:いない|いなけれ|いなく|居ない|ない|なし|0|持っていな|持ってな)|ブロッカーがいない/, () => ({ k: "oblk", op: "<=", v: 0 })],
  [/相手(?:に|が|の場に|の)?ブロッカー(?:が|は|を)?(?:いる|いた|居る|出て|ある|並ん|多|持っている|持ってる)|ブロッカーがいる|ブロッカーが出て/, () => ({ k: "oblk", op: ">=", v: 1 })],
  [/打点(?:が|は)?(?:足りな|たりな|足らな)|とどめ(?:を)?(?:さ|刺)せな/, () => ({ k: "lethal", op: "==", v: 0 })],
  [/打点(?:が|は)?(?:足り|たり|そろ|揃|十分)|とどめ(?:を)?(?:さ|刺)せ(?:る|そう)|リーサル(?:が|に)?(?:ある|見え|入)|勝てる(?:時|とき|なら|場合)|倒しきれ|削りきれ|押し切れ/, () => ({ k: "lethal", op: "==", v: 1 })],
];
const EXAMPLE = /^(?:に)?(?:など|なんか|とか|みたいな|みたいに|あたり|辺り|ならとか|でとか|じゃなく|ではなく)/;
const ERASE = (s, i, len) => s.slice(0, i) + "□".repeat(len) + s.slice(i + len);
// 文（節）から条件を取り出す → { conds, rest（条件の部分を消した文） }
function readConds(s) {
  let rest = s;
  const conds = [];
  COND_FIX.forEach(([re, f]) => {
    const m = re.exec(rest);
    if (!m) return;
    // 「2ターン目など」「2ターン目とか」「2ターン目ならとかじゃなくて」は例・打ち消し：条件にしない
    if (EXAMPLE.test(rest.slice(m.index + m[0].length))) return void (rest = ERASE(rest, m.index, m[0].length));
    const c = f(m);
    (Array.isArray(c) ? c : [c]).forEach((x) => conds.push(x));
    rest = ERASE(rest, m.index, m[0].length);
  });
  SUBJ.forEach(([k, re]) => {
    const g = new RegExp(re.source, "g");
    let m;
    while ((m = g.exec(rest))) {
      // 「相手の」がついているものは、自分の主語では読まない
      if (!/^o/.test(k) && /相手の?$/.test(rest.slice(Math.max(0, m.index - 3), m.index))) continue;
      const after = rest.slice(m.index + m[0].length);
      const q = qtyCond(k, after);
      if (!q) continue;
      conds.push({ k, op: q.op, v: q.v });
      rest = ERASE(rest, m.index, m[0].length + q.len);
      break;
    }
  });
  return { conds, rest };
}

// 文の中の条件だけを読む（カードの教え「《A》は相手のシールドが2枚以下なら使う」用）
export const condsIn = (text) => readConds(normText(text)).conds;

// ---- 行動 ----
const TAGS = [
  ["draw", "ドロー|カードを引く|引くカード|手札(?:を)?(?:増や|補充)す?(?:カード)?|手札補充|サーチ"],
  ["removal", "除去|破壊(?:する)?カード|相手のクリーチャーを(?:倒|破壊|どか)す(?:カード)?"],
  ["boost", "ブースト|マナ加速"],
  ["handes", "ハンデス|手札破壊"],
  ["blocker", "ブロッカー"],
  ["trigger", "S・トリガー|トリガー"],
  ["big", "(?:大きい|重い|大型の?|コストの(?:高い|大きい))(?:カード|クリーチャー)"],
  ["small", "(?:軽い|小さい|小型の?|安い|コストの(?:低い|小さい))(?:カード|クリーチャー)"],
  ["creature", "クリーチャー"],
  ["spell", "呪文"],
];
export const TAG_LABEL = { draw: "ドロー（手札を増やすカード）", removal: "除去", boost: "マナを増やすカード", handes: "ハンデス", blocker: "ブロッカー", trigger: "S・トリガーのカード", big: "コストの大きいカード", small: "コストの小さいカード", creature: "クリーチャー", spell: "呪文" };
const PRE = /^(?:を|は|から|が)?(?:優先|最優先|先に|先|最初に|早めに|早く|どんどん|積極的に|多めに|たくさん|すぐ|使う|使って|使い|出す|出して|唱え|並べ|展開|撃|打)/;
const AVOID = /^(?:を|は)?(?:使わな|出さな|唱えな|撃たな|後回し|あとで|後で|控え|温存|残|我慢|がまん|とっておく|取っておく)/;
const ACTS = [
  [/ブロッカー(?:は|を)(?:攻撃|殴)(?:に使わ|させ|し|に行かせ)(?:な|ず)|ブロッカーは(?:残|守り|温存|攻撃しな|攻撃せず|殴らな)/, () => ({ k: "keepBlk" })],
  [/除去(?:は|を)?[^。、]{0,12}?(?:大きい|大型|強い|重い|切り札|厄介|やっかい|危ない|フィニッシャー|大事な)/, () => ({ k: "removal", v: "big" })],
  [/除去(?:は|を)?(?:温存|残|とって|取って|我慢|がまん)/, () => ({ k: "removal", v: "hold" })],
  [/切り札(?:は|を)?(?:温存|残|とっ|取っ|最後|大事|大切|すぐ(?:に)?出さな|あとで|後で|マナに置かな)/, () => ({ k: "fin", v: "keep" })],
  [/切り札(?:は|を)?(?:すぐ|早く|早め|出せたら|出せる時|出せるとき|どんどん)/, () => ({ k: "fin", v: "rush" })],
  [/手札(?:を|は)?(?:(\d+)枚(?:は|くらい|ほど)?)?(?:使い切らな|使いきらな|全部使わな|全部出さな|残|温存|ため|貯め|少し残|キープ)/, (m) => ({ k: "hand", v: "keep", n: m[1] ? +m[1] : 1 })],
  [/手札(?:を|は)?(?:使い切|使いき|全部使|出し切|全部出|残さな)/, () => ({ k: "hand", v: "dump" })],
  [/多色(?:の)?(?:カード)?(?:は|を|から)?(?:マナ|チャージ)/, () => ({ k: "chargeKind", v: "multi" })],
  [/(?:高い|重い|コストの(?:大きい|高い)|大きい)(?:カード)?(?:は|を|から)?(?:マナ|チャージ)/, () => ({ k: "chargeKind", v: "big" })],
  [/(?:同じカード|かぶ|ダブ|重複|2枚目)[^。、]{0,10}?(?:マナ|チャージ)/, () => ({ k: "chargeKind", v: "dup" })],
  [/呪文(?:は|を|から)(?:マナ|チャージ)/, () => ({ k: "chargeKind", v: "spell" })],
  [/クリーチャー(?:は|を|から)(?:マナ|チャージ)/, () => ({ k: "chargeKind", v: "creature" })],
  [/(?:マナ|チャージ)(?:は|を|に)?(?:もう|これ以上)?(?:置かな|おかな|しな|止め|やめ|いらな|十分|伸ばさな|増やさな)|チャージしな|マナを伸ばさな/, () => ({ k: "charge", v: "stop" })],
  [/マナ(?:を|は)?(?:伸ば|増や|ため|貯め|溜め|優先|置くのを優先|置こう|しっかり)|(?:マナ)?チャージ(?:を|は)?(?:優先|忘れず|毎ターン|必ず|しっかり)|毎ターンマナ|ブースト(?:を|は)?優先|マナ加速(?:を|は)?優先/, () => ({ k: "charge", v: "more" })],
  [/(?:相手の)?クリーチャー(?:を|から)(?:攻撃|狙|倒|殴|先に倒|処理)/, () => ({ k: "aim", v: "cr" })],
  [/(?:プレイヤー|本体|顔|シールド)(?:を|から)(?:攻撃|狙|殴|割|ブレイク|削)/, () => ({ k: "aim", v: "pl" })],
  [/(?:先に|まず)攻撃(?:して|してから|する)|攻撃してから(?:召喚|出|使)|召喚より(?:先に|前に)攻撃/, () => ({ k: "order", v: "atkFirst" })],
  [/(?:召喚|出し|使っ)てから攻撃|(?:先に|まず)(?:召喚|クリーチャーを出)|攻撃より(?:先に|前に)(?:召喚|出)/, () => ({ k: "order", v: "useFirst" })],
  [/(?:召喚|使っ|出し)てから(?:マナ|チャージ)|チャージ(?:は)?(?:後|あと)/, () => ({ k: "order", v: "chargeLater" })],
  [/とどめ(?:を|は)?(?:優先|最優先|さす|刺す|狙|さして|刺して|さそう)|リーサル(?:を)?(?:優先|狙)|(?:勝ち|勝つ)(?:を|こと)?(?:優先|最優先)/, () => ({ k: "lethal" })],
  [/打点(?:を|は)?(?:多め|余分|余裕|(?:1|ひとつ)多|プラス|足して)|(?:1|一)点?多く|余裕を持って(?:攻|殴)|オーバーキル|トリガー(?:を)?ケア/, () => ({ k: "extra", n: 1 })],
  [/全力で?(?:攻|殴)|全員で?(?:攻|殴)|全部で?(?:攻|殴)|総攻撃|一斉に|全軍|一気に(?:攻|殴)|全部(?:攻撃|殴)|全員攻撃/, () => ({ k: "atk", v: "all" })],
  [/無理に(?:攻|殴)|攻撃しな|攻撃せず|攻撃せな|攻めな|攻めず|殴らな|殴りに行かな|攻撃を?(?:控え|やめ|止め|待)|攻撃は(?:し|せ)な/, () => ({ k: "atk", v: "no" })],
  [/ブロック(?:は)?(?:しな|せず|控え)/, () => ({ k: "blk", v: "less" })],
  [/ブロック(?:を)?(?:する|して|優先|積極|しよう)|ブロッカーで(?:守|止め)/, () => ({ k: "blk", v: "more" })],
  [/守り?(?:を|に)?(?:固め|優先|重視|入)|守る|守って|守備|守ろう/, () => ({ k: "atk", v: "def" })],
  [/慎重|がまん|我慢|様子見|控えめ|ゆっくり|攻めすぎな/, () => ({ k: "atk", v: "less" })],
  [/攻め|攻撃(?:する|して|しよう|しに|を優先|$)|殴|強気|積極的に攻|アグレッシブ|ガンガン|どんどん攻/, () => ({ k: "atk", v: "more" })],
];
// ---- カード名のないカードの条件（文明・種族・コスト・効果の種類）＋使う・使わない・マナに置く・置かない（担当 cpurl） ----
const CIVS = ["火", "水", "自然", "光", "闇", "ゼロ", "無色"];
const TAGW = [["draw", "ドロー"], ["removal", "除去"], ["boost", "マナ加速|ブースト"], ["handes", "ハンデス"], ["blocker", "ブロッカー"], ["trigger", "S・トリガー|トリガー"]];
const NOUN = "(?:カード|クリーチャー|呪文)";
const ATTR_RE = new RegExp(
  "(?:(" + CIVS.join("|") + ")(?:文明)?の?)?" + // 文明
    "(?:(\\d+)コスト(以下|以上|まで|未満|より上|より下)?の?|コスト(?:が)?(\\d+)(以下|以上|まで|未満)?の?)?" + // コスト
    "(?:([ァ-ヶー・＝]{2,14}|[一-龥]{1,4}[ァ-ヶー・＝]{1,12})の)?" + // 種族（カタカナの言葉）
    "(?:(" + TAGW.map((x) => x[1]).join("|") + ")の?)?" + // 効果の種類
    "(" + NOUN + ")?(?:は|を|から|も)?"
);
const ATTR_VERB = [
  ["nomana", /^(?:を|は)?(?:マナ(?:ゾーン)?に?(?:は)?(?:置かな|おかな|入れな|チャージしな)|チャージしな)/],
  ["mana", /^(?:を|は|から)?(?:マナ(?:ゾーン)?に(?:置|入れ|チャージ)|チャージ)/],
  ["avoid", /^(?:を|は)?(?:使わな|出さな|唱えな|後回し|あとで|後で|控え|温存|残|我慢|がまん|とっておく|取っておく)/],
  ["pre", /^(?:を|は|から)?(?:優先|最優先|先に|先|最初に|早めに|早く|どんどん|積極的に|多めに|使う|使って|使い|出す|出して|唱え|並べ|展開)/],
];
function readAttrs(s) {
  let rest = s;
  const acts = [];
  const g = new RegExp(ATTR_RE.source, "g");
  let m;
  while ((m = g.exec(rest))) {
    if (!m[0]) {
      g.lastIndex++;
      continue;
    }
    const [all, civ, c1, op1, c2, op2, race0, tagw, noun] = m;
    const race = race0 && !/^(?:相手|自分|切り札|大型|小型)/.test(race0) ? race0 : "";
    const cn = c1 || c2;
    const op = op1 || op2 || "";
    if (!noun && !tagw) continue; // 「カード・クリーチャー・呪文」か効果の種類（「光のブロッカー」）で終わる言い方だけ
    if (!civ && !cn && !race && !tagw) continue; // 種類だけ（「呪文は使わない」）は前からの読み方（TAGS）
    if (!civ && !cn && !race && !noun) continue; // 効果の種類だけ（「ドローを優先」）も前からの読み方
    if (race0 && !race && !civ && !cn && !tagw) continue;
    // 動詞の前の条件（読んで□にした所）と「〜時に」「〜は」は飛ばす（「ドローの呪文は手札が少ない時に使う」「6コスト以上のカードは序盤は使わない」）
    const skip = /^(?:は|を|も)?(?:[□]+(?:[^□、。]{0,3}?(?:時|とき|なら|場合|うち))?(?:に|は|には|も)?)?/.exec(rest.slice(m.index + all.length))[0];
    const after = rest.slice(m.index + all.length + skip.length);
    const vb = ATTR_VERB.find(([, re]) => re.test(after));
    if (!vb) continue;
    const f = {};
    if (civ) f.civ = civ;
    if (cn) {
      const n = +cn;
      if (/以上|より上/.test(op)) f.cmin = op === "より上" ? n + 1 : n;
      else if (/以下|まで|未満|より下/.test(op)) f.cmax = op === "未満" || op === "より下" ? n - 1 : n;
      else (f.cmin = n), (f.cmax = n);
    }
    if (race) f.race = race;
    if (tagw) f.tag = TAGW.find(([, re]) => new RegExp("^(?:" + re + ")$").test(tagw))[0];
    if (noun === "クリーチャー") f.type = "creature";
    if (noun === "呪文") f.type = "spell";
    acts.push({ k: "attr", v: vb[0], f });
    const len = all.length + skip.length + vb[1].exec(after)[0].length;
    rest = rest.slice(0, m.index) + "□".repeat(len) + rest.slice(m.index + len);
    g.lastIndex = m.index + len;
  }
  // 効果で選ぶ相手：「相手のブロッカーを先に除去」「大きいクリーチャーから倒す」
  const tm = /(?:相手の)?(ブロッカー|大きい(?:クリーチャー)?|大型(?:クリーチャー)?|強い(?:クリーチャー)?|切り札|フィニッシャー|小さい(?:クリーチャー)?|進化(?:クリーチャー)?)(?:を|から|は)(?:先に|優先して|優先的に|まず|最初に)?(?:除去|破壊|倒|どか|処理|狙)/.exec(rest);
  if (tm) {
    const w = tm[1];
    acts.push({ k: "tgt", v: /ブロッカー/.test(w) ? "blocker" : /小さい/.test(w) ? "small" : /進化/.test(w) ? "evo" : "big" });
    rest = rest.slice(0, tm.index) + "□".repeat(tm[0].length) + rest.slice(tm.index + tm[0].length);
  }
  return { acts, rest };
}
// カードがカード名のない条件 f に合うか（c：cpu.js の候補 { n, civ, cost, tags, races }）
export function attrMatch(f, c) {
  if (!f || !c) return false;
  const tg = c.tags || {};
  if (f.civ && !(c.civ || []).includes(f.civ)) return false;
  if (f.cmin != null && !((c.cost || 0) >= f.cmin)) return false;
  if (f.cmax != null && !((c.cost || 0) <= f.cmax)) return false;
  if (f.type && !tg[f.type]) return false;
  if (f.tag && !tg[f.tag]) return false;
  if (f.race && !(c.races || []).some((r) => String(r).includes(f.race) || f.race.includes(String(r)))) return false;
  return true;
}
export function attrLabel(f) {
  const p = [];
  if (f.civ) p.push(`${f.civ}文明の`);
  if (f.cmin != null && f.cmax != null && f.cmin === f.cmax) p.push(`${f.cmin}コストの`);
  else {
    if (f.cmin != null) p.push(`${f.cmin}コスト以上の`);
    if (f.cmax != null) p.push(`${f.cmax}コスト以下の`);
  }
  if (f.race) p.push(`${f.race}の`);
  if (f.tag) p.push(`${TAG_LABEL[f.tag] ? TAG_LABEL[f.tag].replace(/（.*）/, "") : f.tag}の`);
  return p.join("") + (f.type === "creature" ? "クリーチャー" : f.type === "spell" ? "呪文" : "カード");
}
function readActs(s) {
  let rest = s;
  const acts = [];
  ACTS.forEach(([re, f]) => {
    const m = re.exec(rest);
    if (!m) return;
    acts.push(f(m));
    rest = ERASE(rest, m.index, m[0].length);
  });
  // 「ドローを優先」「呪文は使わない」：カードの種類＋優先する・使わない
  TAGS.forEach(([tag, src]) => {
    const g = new RegExp(src, "g");
    let m;
    while ((m = g.exec(rest))) {
      const after = rest.slice(m.index + m[0].length);
      const a = AVOID.exec(after);
      const p = !a && PRE.exec(after);
      if (!a && !p) continue;
      acts.push({ k: "use", v: a ? "avoid" : "pre", tag });
      rest = ERASE(rest, m.index, m[0].length + (a || p)[0].length);
      break;
    }
  });
  return { acts, rest };
}

const sig = (x) => JSON.stringify([...(x.cond || [])].sort((a, b) => (a.k + a.op).localeCompare(b.k + b.op)));
// 同じ条件で同じ種類の行動は、新しく教えたほうに置きかえる
const GROUP = { plan: "plan", atk: "stance", charge: "charge", hand: "hand", fin: "fin", removal: "removal", aim: "aim", blk: "blk" };
export const policyKey = (x) => sig(x) + "|" + x.act.k + ":" + (x.act.k === "use" ? x.act.tag : x.act.k === "card" ? x.act.n : x.act.k === "attr" ? JSON.stringify(x.act.f) : x.act.k === "tgt" ? "tgt" : x.act.k === "order" ? (x.act.v === "chargeLater" ? "c" : "a") : GROUP[x.act.k] || x.act.v || "");

// 方針の条件を決める：文の条件（cur）があればそれ、見分けられない条件（loose）ならそれ、
// どちらもなければ行動ごとの決まりの条件（「マナを伸ばして」は序盤など。「いつも」と書いてあればつけない）。fix は言い方そのものの条件
const sameC = (a, b) => a.k === b.k && a.op === b.op;
export function resolveItems(raw, ctx, text) {
  const out = [];
  const { cur = [], loose = "", always = false } = ctx || {};
  raw.forEach((x) => {
    const fix = x.fix || [];
    const mk = (cond) => out.push({ cond, act: { ...x.act }, ...(loose && !cur.length ? { loose } : {}), text });
    if (cur.length) return mk([...cur, ...fix.filter((f) => !cur.some((c) => sameC(c, f)))]);
    if (loose || always) return mk(fix.slice());
    const defs = x.def || (fix.length ? [[]] : defaultConds(x.act));
    defs.forEach((d) => mk([...fix, ...d.filter((f) => !fix.some((c) => sameC(c, f)))]));
  });
  return out;
}

const JUDGE = /状況(?:を|に)?(?:見|応じ|よって|次第|しだい)|リスク|メリット|デメリット|損得|天秤|有効(?:に)?なりそう|有効な(?:方|ほう)|考え(?:無し|なし)|意味(?:も)?な[くい]|無闇|むやみ|不用意|なんとなく|何となく|やみくも|ケースバイケース|場合によって|場面によって|判断して/;
const ATKW = /攻撃|殴|ブレイク|攻め|アタック|突っ込|割り/;
// 使う判断の教え：「無駄撃ち」「使えるからって」「意味もなく」など＋「除去・使う・撃つ・出す」
const UJ_W = /無駄撃ち|無駄打ち|むだ撃ち|空撃ち|空打ち|使えるから(?:って|と言って|といって)?|出せるから(?:って)?|安易に|考え(?:無し|なし)に|意味(?:も)?な[くい]|無闇|むやみ|なんとなく|やみくも|対象(?:が)?(?:いない|ない)のに/;
const UJ_U = /除去|使[わいうえ]|撃|打[つた]|出[すさし]|唱え|プレイ|手札/;
// 言い直し（前の教えの直し）：「〜じゃなくて」「〜ってこと」「そういう意味じゃない」
export const CORRECT = /じゃなく|ではなく|そうじゃな|違くて|ちがくて|違う|ちがう|って意味|ということ|ってこと|のことを言って/;
// 文を読んで方針にする → { items: [方針], unknown: [読めなかった部分], loose: [見分けられない条件], guesses: [あいまいな文と読み方の候補] }
// opts.noDefault：決まりの条件をつけない（カードの話か見分けるとき）。opts.learned：前に「こういう意味かな？」で選んでもらった読み方 { 文のキー: items（null は「どれでもない」） }
export function parsePolicy(text, opts = {}) {
  const items = [];
  const unknown = [];
  const loose = [];
  const guesses = [];
  const learned = opts.learned || {};
  let correct = false;
  const mkGuess = (s, keys, ctx) => ({ text: s, key: vagueKey(s), opts: keys.map((k) => ({ key: k, items: resolveItems(optItems(k), ctx, s) })) });
  const sents = normText(fixWords(text).replace(FILLER, ""))
    .split(/[。！!？?\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  sents.forEach((sent) => {
    // 前に選んでもらった読み方
    const lk = vagueKey(sent);
    if (lk && Object.prototype.hasOwnProperty.call(learned, lk)) {
      if (learned[lk]) learned[lk].forEach((x) => items.push({ ...x, text: sent }));
      else unknown.push(sent);
      return;
    }
    // 判断のしかたの教え（「状況を見て殴るリスクとメリットを比べて」「意味もなく攻撃しないで」「不用意にブレイクしないで」）：
    // 決まったターンの決まりにせず、その場で比べる方針（atk judge）1つにする。「2ターン目など」は例なので条件にしない
    if (JUDGE.test(sent) && ATKW.test(sent)) {
      // 理由の言い方（「相手の手札が増えるから」）を条件と取りちがえないよう、条件はつけない（その場の盤面で比べるので）
      items.push({ cond: [], act: { k: "atk", v: "judge" }, text: sent });
      if (CORRECT.test(sent)) correct = true;
      return;
    }
    // 「使えるからって使わないで」「除去を意味もなく無駄撃ちしないで」（2026-12-23）：使う得と持っておく得をその場で比べる方針（useJudge）1つにする
    if (UJ_W.test(sent) && UJ_U.test(sent) && !ATKW.test(sent)) {
      items.push({ cond: [], act: { k: "useJudge", v: 1 }, text: sent });
      if (CORRECT.test(sent)) correct = true;
      return;
    }
    if (CORRECT.test(sent)) correct = true;
    const always = opts.noDefault || ALWAYS.test(sent);
    let cur = [];
    let curLoose = "";
    let any = false;
    const clauses = sent.split(/[、,，]|(?:けど|が、)/).filter(Boolean);
    const pending = [];
    clauses.forEach((cl) => {
      // ふだんの言い方（「手札を大事に」「ガンガン」）を先に読む
      const S = readSure(cl);
      const { conds, rest } = readConds(S.rest);
      const ra = readAttrs(rest); // 担当 cpurl：カード名のないカードの条件・効果で選ぶ相手を先に読む（「火文明のカードはマナに置かない」が「マナを置かない」にならないように）
      const rd = readActs(ra.rest);
      const acts = [...ra.acts, ...rd.acts];
      const rest2 = rd.rest;
      // 条件らしい言い方なのに読めなかった（「〜の時は」「〜なら」）
      const lc = !conds.length && /(?:時|とき|なら|場合|たら|うちは|れば)/.exec(rest);
      if (conds.length) (cur = conds), (curLoose = "");
      else if (lc) {
        const lt = rest.slice(0, lc.index + lc[0].length).replace(/[□]/g, "").replace(/^(?:もし|あと|それと|でも)/, "");
        if (lt.length >= 2) (curLoose = lt), (cur = []);
      }
      const raw = [...S.items, ...acts.map((act) => ({ act }))];
      if (!raw.length) {
        const left = rest2.replace(/[□\s]/g, "").replace(/(?:は|が|を|に|で|の|と|て|も|よ|ね|な|だ|です|ます|こと|する|して|ように|ください|ほしい|よう)+$/g, "");
        if (!conds.length && !lc && left.length >= 3) pending.push({ cl, cur: cur.slice(), loose: curLoose });
        return;
      }
      any = true;
      resolveItems(raw, { cur, loose: curLoose, always }, sent).forEach((x) => items.push(x));
      if (curLoose && !loose.includes(curLoose)) loose.push(curLoose);
    });
    if (!any) {
      // 何も読めなかった文：あいまいな言い方なら「こういう意味かな？」の候補を出す。何もわからなければ自由メモに
      const pk = guessKeys(sent, true);
      const { conds, rest } = readConds(readSure(sent).rest);
      const keys = pk || guessKeys(rest);
      if (keys) guesses.push(mkGuess(sent, keys, { cur: pk ? [] : conds, always }));
      else unknown.push(sent);
    } else
      pending.forEach((p) => {
        const keys = guessKeys(p.cl);
        if (keys) guesses.push(mkGuess(p.cl, keys, { cur: p.cur, loose: p.loose, always }));
        else unknown.push(p.cl);
      });
  });
  // 1つの教えから、同じ条件で食いちがう決まり（「攻撃しない」と「強気に攻める」）を作らない：判断の方針があればそれ、なければ後の文のほう
  const seen = new Map();
  items.forEach((x, i) => {
    const g = sig(x) + "|" + (GROUP[x.act.k] || x.act.k + ":" + (x.act.tag || x.act.n || ""));
    if (!GROUP[x.act.k]) return;
    const j = seen.get(g);
    if (j == null) return void seen.set(g, i);
    const keepOld = items[j].act.v === "judge" && x.act.v !== "judge";
    if (keepOld) items[i] = null;
    else (items[j] = null), seen.set(g, i);
  });
  // 判断の方針が1つでもあれば、同じ文の決まった攻め・守り（「攻撃しない」など）は作らない
  const hasJudge = items.some((x) => x && x.act.k === "atk" && x.act.v === "judge");
  const out = items.filter((x) => x && !(hasJudge && x.act.k === "atk" && x.act.v !== "judge" && items.some((y) => y && y.act.v === "judge" && y.text === x.text)));
  return { items: out, unknown, loose, guesses: hasJudge ? guesses.filter((g) => !ATKW.test(g.text)) : guesses, correct };
}

// ---- 表示 ----
const OPL = { "<=": "以下", ">=": "以上", "==": "" };
const CL = { hand: "自分の手札", ohand: "相手の手札", shield: "自分のシールド", oshield: "相手のシールド", mana: "自分のマナ", board: "自分のクリーチャー", oboard: "相手のクリーチャー" };
const UNIT = { hand: "枚", ohand: "枚", shield: "枚", oshield: "枚", mana: "枚", board: "体", oboard: "体" };
export function condLabel(c) {
  if (c.k === "otype") return `相手が「${c.v}」`;
  if (c.k === "turn" && c.op === "<=" && c.v === 3) return "序盤（3ターン目まで）";
  if (c.k === "turn" && c.op === ">=" && c.v === 7) return "終盤（7ターン目から）";
  if (c.k === "turn") return c.op === "==" ? `${c.v}ターン目` : `${c.v}ターン目${c.op === "<=" ? "まで" : "から"}`;
  if (c.k === "oblk") return c.op === "<=" ? "相手にブロッカーがいない" : "相手にブロッカーがいる";
  if (c.k === "lethal") return c.v ? "打点が足りる（とどめをさせる）" : "打点が足りない";
  if (c.op === "<=" && c.v <= 0) return `${CL[c.k]}が0`;
  return `${CL[c.k]}が${c.v}${UNIT[c.k] || ""}${OPL[c.op]}`;
}
export function actLabel(a) {
  switch (a.k) {
    case "charge":
      return a.v === "stop" ? "マナを置かない" : "マナを伸ばす（毎ターン置く）";
    case "chargeKind":
      return { multi: "多色カードをマナに置く", big: "コストの大きいカードをマナに置く", dup: "同じカードが多いものをマナに置く", spell: "呪文をマナに置く", creature: "クリーチャーをマナに置く" }[a.v];
    case "use":
      return `${TAG_LABEL[a.tag]}${a.v === "avoid" ? "は使わない" : "を優先して使う"}`;
    case "removal":
      return a.v === "big" ? "除去は大きいクリーチャーに使う" : "除去は温存する";
    case "fin":
      return a.v === "keep" ? "切り札は温存する" : "切り札は出せたらすぐ出す";
    case "hand":
      return a.v === "keep" ? `手札を${a.n || 1}枚は残す` : "手札を使い切る";
    case "atk":
      return { more: "強気に攻める", all: "全員で攻撃する", less: "攻撃は慎重にする", no: "攻撃しない", def: "守りを固める", judge: "攻撃するかは、その場で殴るリスクとメリットを比べて決める（とどめが見える・速攻で殴り合い・相手の盤面が空や手札が少ない時は攻撃。1体だけでとどめが遠い・タップすると倒される・守りに要る時は控える）" }[a.v];
    case "useJudge":
      return "カードは使えるからといって使わない：使う得が持っておく得を上回る時だけ使う。除去は倒す価値のある相手（パワー6000以上・ブロッカー・パワー3000以上・次のターンにとどめを刺されそう）がいる時だけ。ドロー・マナ加速・クリーチャー・とどめの時・手札が少ないほど得なデッキは別";
    case "lethal":
      return "とどめを優先する";
    case "plan":
      return a.v === "less" ? "先の計画より、その場の判断を優先する" : "先を読んで、計画どおりに動く（手札とマナから2〜3ターン先まで考える）";
    case "extra":
      return "打点を多めにそろえてから攻める";
    case "keepBlk":
      return "ブロッカーは攻撃に使わず残す";
    case "aim":
      return a.v === "cr" ? "クリーチャーを狙って攻撃する" : "シールド（プレイヤー）を狙う";
    case "order":
      return { atkFirst: "召喚より先に攻撃する", useFirst: "召喚してから攻撃する", chargeLater: "召喚してからマナに置く" }[a.v];
    case "blk":
      return a.v === "more" ? "ブロックを多めにする" : "ブロックはしない";
    case "card":
      return `《${String(a.n).split("／")[0]}》${{ hold: "は使わない", mana: "をマナに置く", nomana: "はマナに置かない" }[a.v] || "を使う"}`;
    case "attr":
      return `${attrLabel(a.f || {})}${{ avoid: "は使わない", mana: "をマナに置く", nomana: "はマナに置かない" }[a.v] || "を優先して使う"}`;
    case "tgt":
      return `効果で選ぶ相手は${{ blocker: "ブロッカー", small: "小さいクリーチャー", evo: "進化クリーチャー" }[a.v] || "大きいクリーチャー"}を先に`;
    default:
      return "";
  }
}
export function policyLabel(x) {
  const c = (x.cond || []).map(condLabel);
  if (x.loose) c.push(`「${x.loose}」（まだ見分けられない）`);
  return (c.length ? c.join("・") + "なら、" : "いつも：") + actLabel(x.act);
}

// ---- 判断に使う ----
export function condOk(c, ctx) {
  if (c.k === "otype") return !!ctx && !!ctx.otype && String(ctx.otype).includes(c.v);
  if (c.k === "lethal") return !!ctx && ctx.lethal != null && !!ctx.lethal === !!c.v;
  const x = ctx ? ctx[c.k] : undefined;
  if (x == null || Number.isNaN(+x)) return false;
  return c.op === "<=" ? +x <= c.v : c.op === ">=" ? +x >= c.v : +x === c.v;
}
// 今の盤面で効いている方針（見分けられない条件のものは、いつも半分の強さで）
export function activePolicies(pol, ctx) {
  return (pol || []).filter((x) => x && x.act && (x.cond || []).every((c) => condOk(c, ctx)) && !((x.exc || []).length && x.exc.every((c) => condOk(c, ctx))) /* exc：「ただし〜の時は別」（cpuTalk.js） */).map((x) => ({ ...x, w: (+x.w || 1) * (x.loose ? 0.5 : 1) }));
}
// 効いている方針をまとめる
export function policyFx(pol, ctx) {
  const A = activePolicies(pol, ctx);
  const fx = { plan: 0, charge: null, chargeKind: {}, pre: {}, avoid: {}, removal: null, fin: null, hand: null, atk: 0, all: false, no: false, lethal: false, extra: 0, keepBlk: false, aim: null, order: {}, blk: 0, card: {}, attr: [], tgt: {}, judge: 0, n: A.length };
  // 条件つきの方針を、いつもの方針より強く（後で上書き）
  A.sort((a, b) => (a.cond || []).length - (b.cond || []).length || (a.at || 0) - (b.at || 0)).forEach((x) => {
    const a = x.act;
    const w = x.w;
    if (a.k === "charge") fx.charge = a.v;
    else if (a.k === "chargeKind") fx.chargeKind[a.v] = (fx.chargeKind[a.v] || 0) + w;
    else if (a.k === "use") {
      if (a.v === "avoid") fx.avoid[a.tag] = (fx.avoid[a.tag] || 0) + w;
      else fx.pre[a.tag] = (fx.pre[a.tag] || 0) + w;
    } else if (a.k === "removal") fx.removal = a.v;
    else if (a.k === "fin") fx.fin = a.v;
    else if (a.k === "hand") fx.hand = a.v === "keep" ? { keep: a.n || 1 } : { dump: true };
    else if (a.k === "atk") {
      if (a.v === "all") (fx.all = true), (fx.no = false), (fx.atk += 0.4 * w);
      else if (a.v === "no") (fx.no = true), (fx.all = false), (fx.atk -= 0.5 * w);
      else if (a.v === "more") fx.atk += 0.25 * w;
      else if (a.v === "less") fx.atk -= 0.25 * w;
      else if (a.v === "def") (fx.atk -= 0.2 * w), (fx.blk += 0.3 * w);
      else if (a.v === "judge") fx.judge = (fx.judge || 0) + w;
    } else if (a.k === "useJudge") fx.useJudge = true;
    else if (a.k === "lethal") fx.lethal = true;
    else if (a.k === "extra") fx.extra = Math.max(fx.extra, a.n || 1);
    else if (a.k === "keepBlk") fx.keepBlk = true;
    else if (a.k === "aim") fx.aim = a.v;
    else if (a.k === "order") fx.order[a.v === "chargeLater" ? "charge" : "atk"] = a.v;
    else if (a.k === "blk") fx.blk += (a.v === "more" ? 0.4 : -0.4) * w;
    else if (a.k === "card") fx.card[a.n] = a.v;
    else if (a.k === "attr" && a.f) fx.attr.push({ v: a.v, f: a.f, w });
    else if (a.k === "tgt") fx.tgt[a.v] = (fx.tgt[a.v] || 0) + w;
    else if (a.k === "plan") fx.plan += (a.v === "less" ? -1 : 1) * w;
  });
  return fx;
}

// カードの種類（効果文から）：draw / removal / boost / handes / blocker / trigger / creature / spell
export function cardTags(c) {
  const out = {};
  if (!c) return out;
  const faces = [c, ...(c.b || [])];
  const t = faces.map((f) => f.t || "").join(" ");
  // （）の中は能力の説明（S・トリガーの「シールドゾーンから手札に加える時」など）：ドロー・除去などに数えない
  const e = faces.map((f) => [(f.a || []).join(" "), f.e || "", f.xe || ""].join("\n")).join("\n").replace(/（[^（）]*）|\([^()]*\)/g, "");
  if (/クリーチャー/.test(t)) out.creature = 1;
  if (/呪文/.test(t)) out.spell = 1;
  if (/カードを\d*枚?引|カードを引く|引いてもよい|手札に加え/.test(e)) out.draw = 1;
  if (/山札の上から[^。]{0,20}マナゾーンに置|マナゾーンに置いてもよい|マナ加速/.test(e)) out.boost = 1;
  if (/相手の[^。]{0,40}クリーチャー[^。]{0,50}(?:破壊|手札に戻|マナゾーンに置|山札の(?:上|下)に|墓地に置|シールド化)/.test(e) || /(?:^|[。\n])クリーチャーを\d+体(?:まで)?選び[^。]{0,30}(?:破壊|手札に戻|マナゾーンに置|山札の(?:上|下)に)/.test(e)) out.removal = 1;
  if (/相手の手札[^。]{0,30}(?:捨て|墓地)/.test(e)) out.handes = 1;
  if (/ブロッカー/.test(e.replace(/相手の[^。]*ブロッカー/g, ""))) out.blocker = 1;
  if (/S・トリガー|Ｓ・トリガー/.test(e)) out.trigger = 1;
  return out;
}
