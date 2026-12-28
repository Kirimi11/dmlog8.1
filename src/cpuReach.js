// 教えた言葉を、その場面の動きに正しくつなげる（2026-12-27。Gemini が使えない時の読み方と、もう覚えた教えの読み直しに使う。計算だけで、保存はしない）
// ①言葉の説明（「走るは攻撃するって意味ね」）は決まりにせず、言葉として覚える ②「なんで〜しなかったの？」＝その場面では〜してほしかった
// ③短い返事（「4ターン目ね」「ちがう」）は、直前の話の続き ④「損より得が大きいから、やった方がいい」は、直前に話していた動きの理由
// ⑤「このターン」「この場合」の話は、そのターンの前後だけにする（いつもの決まりにしない）
import { dissect, readLocal } from "./cpuThink.js";
import { condsIn } from "./cpuPolicy.js";
import { findCardsIn } from "./cpuAnswer.js";
import { termOf } from "./termBook.js"; // プレイの用語集

const z = (s) => String(s || "").normalize("NFKC").trim();
const HERE = /このターン|この場面|この場合|この時|このとき|今回|ここ(?:は|で|の)/;
export const isHere = (t) => HERE.test(String(t || ""));
// その場面の前後1ターンだけ
export const nearTurn = (n) => (n > 0 ? [{ k: "turn", op: ">=", v: Math.max(1, n - 1) }, { k: "turn", op: "<=", v: n + 1 }] : []);

// ---- ① 言葉の説明 ----
const DO = /^(?:攻撃|ブロック|召喚|使用|温存|除去|破壊|ブレイク|チャージ)(?:する)?$/;
// → { w, to } か null。カードの呼び名（「旅路は《…》のこと」）は nickGate が先に読む
export function wordSay(text) {
  const m = /^[「『]?([^「」『』《》、。]{1,10}?)[」』]?(?:(?:って(?:いう)?の|っていうの|という?の)(?:は|が)|って|は)[、]?[「『]?([^「」『』《》、。]{2,16}?)[」』]?(?:(?:って|という|っていう|の)?意味|(?:って|の)こと)(?:だよ|です|だ|ね|な|だね)*[。！!]?$/.exec(z(text));
  if (!m) return null;
  const w = m[1].trim();
  if (/^(?:この|その|あの|さっき|今|それ|これ|あれ|ここ|まず|序盤|終盤|\d)|の$|(?:時|とき|場合|相手|自分|ターン|大事|目的|狙い|理由)/.test(w)) return null;
  return { w, to: m[2].trim() };
}
const GODAN = { く: "かきけこいい", ぐ: "がぎげごいい", す: "さしせそしし", む: "まみめもんん", ぶ: "ばびべぼんん", ぬ: "なにねのんん", つ: "たちてとっっ", る: "らりれろっっ", う: "わいえおっっ" };
const re = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// 覚えた言葉を、CPUが読める言葉に置きかえる（活用も合わせる：走って→攻撃して、走らなかった→攻撃しなかった）
export function useWords(text, words) {
  let t = String(text || "");
  (words || []).forEach(({ w, to }) => {
    if (!w || !to || !t) return;
    const last = w.slice(-1);
    const stem = w.slice(0, -1);
    const suru = DO.test(to) ? to.replace(/する$/, "") : "";
    if (suru && stem && GODAN[last]) {
      const [a, i, e, o, te] = GODAN[last];
      const dk = /[ぐむぶぬ]/.test(last) ? ["で", "だ"] : ["て", "た"];
      [[last, "する"], [te + dk[0], "して"], [te + dk[1], "した"], [a + "せ", "させ"], [a, "し"], [i, "し"], [e + "ば", "すれば"], [e, "しろ"], [o + "う", "しよう"]].forEach(([x, y]) => (t = t.replace(new RegExp(re(stem + x) + (x === a || x === i ? "(?=な|ま|た|、|。|$|に|つ|す)" : ""), "g"), suru + y)));
    } else {
      if (/[うくぐすつぬぶむる]$/.test(to)) t = t.replace(new RegExp(re(w) + "(?:したら|すれば|すると|した時|したとき)", "g"), to + "時"); // 「〜したら」に動詞の意味を入れても、文がくずれないように
      t = t.replace(new RegExp(re(w), "g"), to);
    }
  });
  return t;
}

// 「《言葉》ってどういう意味？」と聞いた時の答え → 意味（短く）・""（答えていない）・null（言葉の話をやめた）
export function meaningOf(text, w = "") {
  let t = z(text).replace(/[。！!]+$/, "");
  if (!t || /[?？]$/.test(t)) return "";
  if (/^(?:やっぱ(?:り)?いい|もういい|いいや|気にしないで|なんでもない|何でもない|忘れて)/.test(t)) return null;
  const s = wordSay(t);
  if (s) return s.to;
  t = t.replace(/^(?:それは|それって|えっと|あー)[、]?/, "").replace(/(?:って|という|ていう)?(?:意味|こと|事|感じ)?(?:だよ|だね|です|だ|ね|よ|かな|のこと|の事)*$/, "").replace(/(?:って|という|ていう|の)$/, "").trim();
  return t && t !== w && t.length >= 2 && t.length <= 30 && !/[《》]/.test(t) ? t : "";
}
// 文の中の、意味を知らない言葉（控えの読み方で、ほかに何も読めなかった時だけ使う）：「」で囲んだ短い言葉か、知らないカタカナの言葉が1つだけの時
const COMMON = /^(?:マナ|シールド|ターン|ブロッカー|クリーチャー|トリガー|カード|デッキ|コスト|パワー|ゾーン|バトル|バトルゾーン|リソース|アタック|アタッカー|スピードアタッカー|ブロック|ブレイク|ブレイカー|チャージ|ドロー|サーチ|ループ|コンボ|タップ|アンタップ|プレイ|プレイヤー|プレイング|タイミング|リスク|メリット|デメリット|チャンス|ケース|テンポ|フィニッシュ|フィニッシャー|スタート|メイン|ステップ|エンド|ゲーム|シーン|パターン|ルート|プラン|ライン|ポイント|イメージ|スピード|コントロール|ビート|ビートダウン|チェンジ|メクレイド|ハイパー|ハイパーモード|ハイパー化|ツインパクト|タマシード|フィールド|オーラ|ドラゴン|ジョーカーズ|ダメ|ミス|ムダ|バウンス|ハンデス|ランプ|ブースト|キツい|ヤバい|バレ|ネタバレ|ケア|ハンド|ボード|メモ|ゴール|ターンエンド|エンド)$/;
export function strangeWord(text, o = {}) {
  const t = z(text).replace(/《[^《》]*》/g, " ");
  const own = (o.words || []).map((x) => x.w);
  const ok = (w) => w.length >= 2 && w.length <= 10 && !COMMON.test(w) && !own.includes(w) && !termOf(w) && !(o.cards || []).some((n) => String(n).includes(w));
  const q = [...t.matchAll(/[「『]([^「」『』、。]{2,10})[」』]/g)].map((m) => m[1]).filter(ok);
  const k = [...t.matchAll(/[ァ-ヴー]{2,}[ぁ-ん]?/g)].filter((m) => !/^[ッーンァィゥェォャュョ]/.test(m[0]) && !/^(?:ジリ貧|ターンエンド)/.test(t.slice(m.index))) /* 音声入力などで切れた言葉のかけらは聞かない */.map((m) => (/(?:る|す|く|む|ぶ|ぐ)$/.test(m[0]) ? m[0] : m[0].replace(/[ぁ-ん]$/, ""))).filter(ok);
  const l = [...new Set(q.length ? q : k)];
  return l.length === 1 ? l[0] : "";
}

// ---- ③ 短い返事 ----
// → { k: "turn", v } ・ { k: "no" } ・ { k: "neither" }（どっちでもない） か null
export function shortSay(text) {
  const t = z(text);
  const m = /^(?:いや、?|これは|それは|あれは|さっきのは|今のは)?(\d{1,2})ターン目(?:の(?:話|こと|場面|時))?(?:ね|だよ|です|だった|だ|な|の)*[。！!]?$/.exec(t);
  if (m) return { k: "turn", v: +m[1] };
  if (/^(?:いや、?|うーん、?)?(?:(?:どっち|どちら|どれ|どの)でも(?:ない|なく)|(?:どっち|どちら|両方|どれ)(?:も|とも)?(?:ちがう|違う)|そういう(?:こと|話|意味)じゃ(?:ない|なく))(?:よ|って|から|て|んだけど|です)*[。！!]?$/.test(t)) return { k: "neither" };
  if (/^(?:いや、?)?(?:全然)?(?:ちがう|違う|ちがくて|違くて|そうじゃない|そうじゃなくて|それじゃない|間違ってる|まちがってる)(?:よ|って|から)*[。！!]?$/.test(t)) return { k: "no" };
  return null;
}

// ---- ②④⑤ その場面の動き ----
const WHY = /^(?:なんで|何で|なぜ|どうして)、?/;
const HYPER = /ハイパー(?:化|モード)/;
const DOIT = /(?:やった|した|いった|行った|そうした)(?:方|ほう)が(?:いい|良い|よい|得|強い|まし)|やるべき|するべき/;
const DONT = /(?:やらない|しない|いかない|行かない)(?:方|ほう)が(?:いい|良い|よい|得|まし)|(?:やる|する|行く)べきじゃない/;
const WEIGH = /より|リターン|リスク|メリット|デメリット|価値|損|得(?!意)|見合/;
const hyperLean = (cards, v) => ({ a: "hyper", v, ...(cards.length ? { f: { names: cards } } : {}) });
// 「《A》をマナに置けば《B》につながる」：動きの言葉より前に出たカードだけが、その動きのカード（理由の中のカードを混ぜない）
export function cardsOf(text, cards) {
  const all = findCardsIn(text, cards || []);
  if (all.length < 2) return all;
  const v = /マナ(?:ゾーン)?(?:に|へ)?は?(?:置|埋め)|チャージ|使(?:う|って|った|わ)|出(?:す|し)|攻撃|殴/.exec(text);
  if (!v) return all;
  const head = text.slice(0, v.index);
  const near = findCardsIn(head, all);
  return near.length ? near : all;
}
// o：{ cards, turn（話している場面のターン）, words, prev:[{ text, turn }]（前に言った事。新しい順） }
// → { lessons:[教え], idea（たずねる形：覚えずに「改善の提案」へ）, from（続きとして読んだ前の言葉） } か null（ここでは読めない）
export function readReach(text, o = {}) {
  const raw = String(text || "").trim();
  const t = useWords(raw, o.words);
  const turn = o.turn || 0;
  const why = WHY.test(z(t));
  if (why) {
    // 「なんで〜しなかったの？」→「〜する」、「なんで〜したの？」→「〜しない」
    const body = t.replace(/^\s*(?:なんで|何で|なぜ|どうして)、?/, "").replace(/[?？。！!\s]+$/, "");
    const m = /^(.*?)(?:なかった|ないで|なく|ない|んかった|ん)(?:の|んだ|んですか|のか|わけ)?$/.exec(body);
    const core = m ? m[1] : body.replace(/(?:の|んだ|のか|わけ)$/, "");
    const cards = cardsOf(core, o.cards);
    const v = m ? 1.6 : -1.6;
    const lean = [];
    if (HYPER.test(core)) lean.push(hyperLean(cards, v));
    const rest = core.replace(/ハイパー(?:化|モード)(?:に)?(?:させ|さ|し|する)?(?:て)?/, "");
    const les = readLocal(dissect(rest.replace(/(?:し|さ)$/, "する")), cards, condsIn);
    if (les[0]) lean.push(...les[0].lean.map((x) => ({ ...x, v: Math.sign(x.v) * Math.sign(v) * Math.abs(x.v), ...(x.a === "atk" && !x.f && cards.length ? { f: { names: cards } } : {}) })));
    if (!lean.length) return null;
    return { idea: true, lessons: [{ goal: "", why: "", when: "", except: "", cond: (les[0] && les[0].cond.length ? les[0].cond : nearTurn(turn)), not: [], lean }] };
  }
  // 損得の比べ：動きが文の中になければ、直前に話していた動きのこと
  const dir = DONT.test(t) ? -1 : DOIT.test(t) ? 1 : 0;
  if (dir && WEIGH.test(t)) {
    const act = t.replace(DONT, "").replace(DOIT, "");
    const tail = act.split(/から|ので|[、。]/).pop() || "";
    const own = readLocal(dissect(tail + (dir > 0 ? "する" : "しない")), cardsOf(tail, o.cards), condsIn);
    let lean = own[0] && own[0].lean;
    let from = "";
    if (!lean) for (const p of (o.prev || []).filter((x) => !turn || !x.turn || x.turn === turn)) {
      const r = readReach(p.text, { ...o, prev: [], turn: p.turn || turn });
      if (r && r.lessons[0]) { lean = r.lessons[0].lean.map((x) => ({ ...x, v: dir * Math.abs(x.v) })); from = p.text; break; }
    }
    if (!lean) return null;
    const reason = raw.replace(/^(?:この場合|この場面|このターン|ここ)(?:は|では?|だと)?、?/, "").replace(/(?:から|ので)、?[^、。]{0,12}(?:方|ほう)が[^、。]*$/, "").replace(/(?:から|ので)?、?(?:やった|した|やらない|しない|いった|行った|そうした)(?:方|ほう)が.*$/, "").slice(0, 90);
    return { from, lessons: [{ goal: "", why: reason, when: "", except: "", cond: nearTurn(turn), not: [], lean }] };
  }
  // その場面の話：いつもの決まりにしない。理由の中のカードを混ぜない
  if (isHere(t)) {
    const D = dissect(t);
    const cards = cardsOf(D.core, o.cards);
    const les = readLocal(D, cards, condsIn);
    if (!les.length || !turn) return null;
    return { idea: /[?？]\s*$|よくない|良くない/.test(t), lessons: les.map(({ gist: _g, blind: _b, ...l }) => ({ ...l, when: isHere(l.when) ? "" : l.when, cond: l.cond.length ? l.cond : nearTurn(turn) })) };
  }
  return null;
}

// ---- 教えた時の盤面 ----
export function posOf(scene) {
  const T = scene && scene.about && scene.T;
  const s = T && T.snap;
  if (!T) return null;
  const nm = (a) => (a || []).map((x) => (x && x.n) || x).filter(Boolean).slice(0, 14);
  return { t: T.t, ...(scene.G && scene.G.id ? { g: scene.G.id } : {}), ...(s ? { hand: nm(s.hand), mana: +s.mana || 0, bz: nm(s.bz), ob: nm(s.ob), sh: s.sh, osh: s.osh } : {}), acts: (T.acts || []).slice(0, 12).map((x) => [x.a, x.n].filter(Boolean).join(":")) };
}
