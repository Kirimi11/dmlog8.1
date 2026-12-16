// CPU対戦（実験）：チャットで教えてもらった「プレーの基本的な考え方」（方針）を読み取って、CPUの判断に使う
// 方針（policy）＝ { id, text, cond: [{ k, op, v }], act: { k, v, n?, tag? }, w, loose?, at }
//   cond の k：turn（ターン）・hand / ohand（自分 / 相手の手札）・mana（自分のマナ）・shield / oshield（シールド）・
//              board / oboard（クリーチャーの数）・oblk（相手のブロッカーの数）・lethal（打点が足りる：1 / 0）・
//              otype（相手のデッキのタイプ：op "has"、v の言葉を含む）
//   act の k：charge（more / stop）・chargeKind（multi / big / dup / spell / creature）・use（tag を優先 v=pre / 使わない v=avoid）・
//             removal（big / hold）・fin（keep / rush）・hand（keep / dump）・atk（more / all / less / no / def）・lethal・extra・
//             keepBlk・aim（cr / pl）・order（atkFirst / useFirst / chargeLater）・blk（more / less）・
//             card（n の カードを use：使う / hold：使わない / mana：マナに置く / nomana：マナに置かない）・
//             plan（more：先を読んで計画どおりに動く。cpuPlan.js の計画を強く守る）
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
const ERASE = (s, i, len) => s.slice(0, i) + "□".repeat(len) + s.slice(i + len);
// 文（節）から条件を取り出す → { conds, rest（条件の部分を消した文） }
function readConds(s) {
  let rest = s;
  const conds = [];
  COND_FIX.forEach(([re, f]) => {
    const m = re.exec(rest);
    if (!m) return;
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
export const policyKey = (x) => sig(x) + "|" + x.act.k + ":" + (x.act.k === "use" ? x.act.tag : x.act.k === "card" ? x.act.n : x.act.k === "order" ? (x.act.v === "chargeLater" ? "c" : "a") : GROUP[x.act.k] || x.act.v || "");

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

// 文を読んで方針にする → { items: [方針], unknown: [読めなかった部分], loose: [見分けられない条件], guesses: [あいまいな文と読み方の候補] }
// opts.noDefault：決まりの条件をつけない（カードの話か見分けるとき）。opts.learned：前に「こういう意味かな？」で選んでもらった読み方 { 文のキー: items（null は「どれでもない」） }
export function parsePolicy(text, opts = {}) {
  const items = [];
  const unknown = [];
  const loose = [];
  const guesses = [];
  const learned = opts.learned || {};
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
      const { acts, rest: rest2 } = readActs(rest);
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
  return { items, unknown, loose, guesses };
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
      return { more: "強気に攻める", all: "全員で攻撃する", less: "攻撃は慎重にする", no: "攻撃しない", def: "守りを固める" }[a.v];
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
  return (pol || []).filter((x) => x && x.act && (x.cond || []).every((c) => condOk(c, ctx))).map((x) => ({ ...x, w: (+x.w || 1) * (x.loose ? 0.5 : 1) }));
}
// 効いている方針をまとめる
export function policyFx(pol, ctx) {
  const A = activePolicies(pol, ctx);
  const fx = { plan: 0, charge: null, chargeKind: {}, pre: {}, avoid: {}, removal: null, fin: null, hand: null, atk: 0, all: false, no: false, lethal: false, extra: 0, keepBlk: false, aim: null, order: {}, blk: 0, card: {}, n: A.length };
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
    } else if (a.k === "lethal") fx.lethal = true;
    else if (a.k === "extra") fx.extra = Math.max(fx.extra, a.n || 1);
    else if (a.k === "keepBlk") fx.keepBlk = true;
    else if (a.k === "aim") fx.aim = a.v;
    else if (a.k === "order") fx.order[a.v === "chargeLater" ? "charge" : "atk"] = a.v;
    else if (a.k === "blk") fx.blk += (a.v === "more" ? 0.4 : -0.4) * w;
    else if (a.k === "card") fx.card[a.n] = a.v;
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
