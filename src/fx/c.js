// 追加の文の読み取り（担当 c）：parseSentence が「手で処理」にした文を、ここで手順にできれば返す（できなければ null）
// effects.js の関数（parseFilter・parseBody など）は import して使ってよい
import { parseFilter, matchFilter, parseFace, altCosts, eachOppSteps } from "../effects.js";
import { normPK } from "./pK.js"; // 12-24 ユーザーデッキ：手が空いた時の点検 K
import { normC3, extra_c3 } from "./c3.js";
import { atkBanS2, noBlockS2, unattackS2 } from "./s2.js"; // 担当 s2
import { teamAtkBanP1, xgAtkBanP1 } from "./p1.js"; // 中途半端の点検 1

// ---------- 言い回しの違いをそろえる（cleanText の最後に通す） ----------
// 「〜とき、」「自分のターン終了時、」などの書き方の違いで、能力のきっかけが読み取れず黙って無視されていたもの
// 【ONCE:種類】【SPF:呪文の条件】は parseFace で条件（if）の手順にする印（cWrap）
const NOT_CRE = /(?:クリーチャー|エレメント|タマシード|カード|シールド|呪文|オーラ|クロスギア|ウエポン|フィールド|城|これ|プレイヤー)$/;
export function normC(t) {
  return normC3(normC2(aboveAgain(normPK(String(t || ""))))) // 12-24 ユーザーデッキ：マッド・デーモン閣下（《ハンド》の呪文を唱えた時）・鬼ヶ覇覇覇 ジャオウガ（各ターン、はじめて攻撃する時）
    .replace(/(た|る)とき、/g, "$1時、")
    .replace(/(^|\n)(\s*)自分のターン(?:の)?終了時、/g, "$1$2自分のターンの終わりに、")
    .replace(/(^|\n)(\s*)自分のターンが終わる時、/g, "$1$2自分のターンの終わりに、")
    .replace(/(^|\n)(\s*)自分のターン(?:の)?開始時、/g, "$1$2自分のターンのはじめに、")
    .replace(/(^|\n)(\s*)相手のターン(?:の)?終了時、/g, "$1$2相手のターンの終わりに、")
    .replace(/次の(自分|相手)のターン(?:の)?開始時まで/g, "次の$1のターンのはじめまで")
    .replace(/このクリーチャーがバトルゾーンから自分の墓地に置かれる時、墓地に置くかわりに/g, "このクリーチャーが破壊される時、墓地に置くかわりに")
    .replace(/このクリーチャーをバトルゾーンに出した時、/g, "このクリーチャーが出た時、")
    // 各ターン、はじめて〜した時：そのターンに1度だけ
    .replace(/(^|\n)(\s*)各ターン、このクリーチャーが(?:はじめて|最初に)攻撃する時、/g, "$1$2このクリーチャーが攻撃する時、【ONCE:atk】")
    .replace(/(^|\n)(\s*)各ターン、このクリーチャーが(?:はじめて|最初に)タップ(?:し|され)た時、/g, "$1$2このクリーチャーがタップした時、【ONCE:tap】")
    .replace(/(^|\n)(\s*)各ターン、このクリーチャーの最初の攻撃の終わりに、/g, "$1$2このクリーチャーの攻撃の終わりに、【ONCE:atkend】")
    .replace(/(^|\n)(\s*)各ターン、自分が(?:はじめて|最初に)呪文を唱えた時、/g, "$1$2自分が呪文を唱えた時、【ONCE:cast】")
    // 自分が〇〇の呪文を唱えた時：唱えた呪文が条件に合うときだけ
    .replace(/(^|\n)(\s*(?:相手のターン中に、)?)自分が(?:自分の手札から)?([^、。\n]{1,20}?の)呪文を唱えた時、/g, (m0, a, b, w) => (/はじめて|手札から/.test(w) ? m0 : `${a}${b}自分が呪文を唱えた時、【SPF:${w}呪文】`))
    .replace(/(^|\n)(\s*)自分の手札から呪文を唱えた時、/g, "$1$2自分が呪文を唱えた時、")
    // 「自分のドラゴンが攻撃する時」→「自分のドラゴン・クリーチャーが攻撃する時」（allyAtkWatchers で読む）
    .replace(/(^|\n)(\s*)(各ターン、)?(はじめて)?自分の(他の)?([^\s、。「」\n]{1,14}?)が攻撃する時、/g, (m0, a, b, e, f, o, w) => (NOT_CRE.test(w) || /この/.test(w) ? m0 : `${a}${b}${e || ""}${f || ""}自分の${o || ""}${w}・クリーチャーが攻撃する時、`));
}

// 追加のそろえ（2回目）
function normC2(t) {
  return (
    t
      // 攻撃誘導「相手のクリーチャーが攻撃する時、可能ならこのクリーチャーを攻撃する」は常在能力（lureOf で読む）。攻撃する時の誘発にはしない
      .replace(/(^|\n)(\s*)相手の(?:クリーチャーが攻撃する時|クリーチャーは)、可能(?:なら|であれば)、?このクリーチャーを攻撃する。/g, "$1$2相手のクリーチャーは、可能ならこのクリーチャーを攻撃する。")
      // 「このクリーチャーが〜時、破壊する／墓地から手札に戻す／山札に加えてシャッフルする」：目的語（このクリーチャー）が省かれている書き方
      // 「この呪文が表向きでシールドゾーンにあれば」→「表向きで自分のシールドゾーンにあれば」（trigZone がシールドゾーンで誘発すると読めるように）
      .replace(/この呪文が表向きでシールドゾーンにあれば/g, "この呪文が表向きで自分のシールドゾーンにあれば")
      .replace(/(このクリーチャーがバトルに勝った時、)(?=破壊する。)/g, "$1このクリーチャーを")
      .replace(/(このクリーチャーが(?:破壊された|召喚以外の方法で出た|召喚されずに(?:バトルゾーンに)?出た)時、(?:【召喚以外】)?)(?=(?:自分の)?墓地から(?:自分の)?(?:手札に戻|山札の(?:一番)?下に置|タップして出)|(?:自分の)?山札に加えてシャッフルする|裏向きにして、新しいシールドとして)/g, "$1このクリーチャーを")
  );
}

// 「そうしたら、真上の能力をもう1度使う」（姫と〇〇の盾など）：真上の行（1文だけのとき）をもう一度書く
function aboveAgain(t) {
  if (!/真上の能力をもう1度使う/.test(t)) return t;
  const ls = t.split("\n");
  for (let i = 1; i < ls.length; i++) {
    const prev = ls[i - 1].trim();
    if (/真上の能力をもう1度使う。?$/.test(ls[i]) && prev && prev.split(/(?<=。)/).filter((x) => x.trim()).length === 1) ls[i] = ls[i].replace(/真上の能力をもう1度使う。?$/, prev);
  }
  return ls.join("\n");
}

// ---------- 新しいきっかけ（effects.js の TRIG に足す） ----------
export const C_TRIG = {
  // このクリーチャーがバトルに勝った時／負けた時（対戦で自動のバトルの結果が出たとき）
  bwin: /このクリーチャーがバトルに勝った時、/,
  blose: /このクリーチャーがバトルに負けた時、/,
  // このクリーチャーがタップした時（攻撃した・TT能力を使ったとき）
  tapped: /このクリーチャーがタップ(?:し|され)た時、/,
  // 自分が呪文を唱えた時（バトルゾーンのカードの能力）
  castme: /自分が呪文を唱えた時、/,
  // このクリーチャーが攻撃された時（対戦で相手に攻撃されたとき）・ブロックされた時・シールドをブレイクした時
  attacked: /このクリーチャーが攻撃された時、/,
  blocked: /このクリーチャーがブロックされた時、/,
  brk: /このクリーチャーが(?:相手の)?シールドをブレイクした時、/,
  // 自分の（他の）クリーチャーがバトルに勝った時（allyWinOk で条件を確かめる）
  allybwin: /^(?:[^:：、。]{1,14}[:：]\s*)?自分の(?:他の)?[^、。]{0,16}?クリーチャーがバトルに勝った時、/,
  // 相手のターンのはじめに（対戦で、自分のターンを相手に渡した時）
  oppstart: /^(?:[^:：、。]{1,14}[:：]\s*)?相手のターンのはじめに、/,
  // TT 能力（ttAbility で使えるか確かめてから、この手順を処理する）
  tt: /^TT\s*[−\-―ー]\s*/,
};

// parseFace の本文の先頭の印（【ONCE】など）を、条件の手順にする
export function cWrap(body, nextGid) {
  const cx = {};
  const txt = [];
  let b = body;
  for (;;) {
    let m;
    if ((m = b.match(/^【ONCE:([a-z]+)】/))) (cx.once = m[1]), txt.push("このターンはじめて");
    else if ((m = b.match(/^【SPF:([^】]*)】/))) (cx.spf = m[1]), txt.push(`唱えたのが${m[1]}`);
    else if ((m = b.match(/^【MYT】/))) (cx.myt = 1), txt.push("自分のターン中");
    else break;
    b = b.slice(m[0].length);
  }
  if (!txt.length) return { body, wrap: (s) => s };
  return {
    body: b,
    wrap: (steps) => {
      if (!steps.length) return steps;
      const g = nextGid();
      return [{ k: "if", c: { cx }, text: txt.join("・"), g }, ...steps.map((x) => (x.og ? x : { ...x, og: g }))];
    },
  };
}

// ---------- 攻撃できない（このクリーチャーの常在能力） ----------
// → { player: 相手プレイヤーを攻撃できない, creature: クリーチャーを攻撃できない }（どちらも false なら null）
// ctx.dT：このターンにエレメントが破壊されたか（true / false。わからなければ undefined）
export function atkBan(card, ctx = {}) {
  if (ctx.ignP && !ctx.ign) { const r = atkBan(card, { ...ctx, ignP: false }); return r && r.creature ? { ...r, player: false } : null; } // Q&A 35022
  if (!card || !card.e || ctx.ign) return null; // ign：「攻撃できない能力を無効にする」（担当 s2）
  // Q&A 35806・36153：「〜した後でしか、攻撃できない」「〜があれば、相手プレイヤーを攻撃できる」（奇跡の予言者ラッキー・クルト）は、「〜していなければ（なければ）攻撃できない」と同じ
  if (/後でしか、?このクリーチャーは|このクリーチャーは、?バトルゾーンに[^。]*があれば、?相手プレイヤーを攻撃できる/.test(card.e)) card = { ...card, e: String(card.e).replace(/バトルゾーンに出した後でしか、?/g, "バトルゾーンに出していなければ、").replace(/バトルに勝った後でしか、?/g, "バトルに勝っていなければ、").replace(/このクリーチャーは、?(バトルゾーンに[^。、]*)があれば、?相手プレイヤーを攻撃できる/g, "$1がなければ、このクリーチャーは相手プレイヤーを攻撃できない") };
  const t = String(card.e).normalize("NFKC").replace(/\([^()]*\)|（[^（）]*）/g, "");
  const ls = t.split("\n").map((l) => l.replace(/^\s*[■●]\s*/, "").trim());
  // 「このターンにエレメントが破壊されていなければ、このクリーチャーは攻撃できない」（マタン＝マルピア）：わかるときだけ止める
  if (ls.some((l) => /^このターンに(?:エレメント|クリーチャー)が破壊されていなければ、このクリーチャーは攻撃できない。?$/.test(l)) && ctx.dT === false) return { player: true, creature: true };
  // 「〜なら攻撃できる」などの例外がある、条件つきのものは扱わない
  if (ls.some((l) => /攻撃できる|攻撃してもよい|攻撃することができる/.test(l) && !/アンタップ(?:して|されて)いる|タップされていない|クリーチャー(?:だけ)?を攻撃できる。?$/.test(l))) return null;
  let player = false;
  let creature = false;
  for (const l of ls) {
    if (/^(?:このクリーチャーは、?)?(?:相手プレイヤーを|プレイヤーを)攻撃(?:することが)?できない。?$/.test(l)) player = true;
    else if (/^このクリーチャーは、?(?:相手の)?クリーチャーを攻撃(?:することが)?できない。?$/.test(l)) creature = true;
    else if (/^このクリーチャーは、?攻撃(?:することが)?できない。?$/.test(l)) player = creature = true;
  }
  // 担当 s2：主語のない「攻撃できない。」・条件つきの「〜なければ、このクリーチャーは攻撃できない」（src/fx/s2.js）
  const x0 = atkBanS2(card, ctx);
  // 中途半端の点検 1：自分の場のカードが止める攻撃（ctx.team＝自分のバトルゾーンのカード。src/fx/p1.js teamAtkBanP1）
  const tb0 = ctx.team ? teamAtkBanP1(card, ctx.team) : null;
  const xb = xgAtkBanP1(card, ctx); // 中途半端の点検 3：アシカガ・ノーブル・エンフォーサー
  const tb = tb0 && xb ? { player: tb0.player || xb.player, creature: tb0.creature || xb.creature, why: tb0.why || xb.why } : tb0 || xb;
  const x = tb && x0 ? { player: x0.player || tb.player, creature: x0.creature || tb.creature, why: x0.why || tb.why } : x0 || tb;
  if (x && (x.player || x.creature)) return { player: player || x.player, creature: creature || x.creature, ...(player || creature ? {} : { why: x.why }) };
  return player || creature ? { player, creature } : null;
}

// ---------- TT（タップ・トリガー）：このクリーチャーで攻撃するかわりに、タップして TT 能力を使う ----------
// → { mana: 一緒にタップするマナの枚数, text, body }（body は parseFace で読む文）
export function ttAbility(card) {
  if (!card || !card.e) return null;
  const t = String(card.e).normalize("NFKC").replace(/\([^()]*\)|（[^（）]*）/g, "");
  // 並列 G：古い書き方の「タップスキル：〜」（竜舞妖精カチュア）＝攻撃するかわりにタップして使う
  const tsk = t.match(/(?:^|\n)\s*タップスキル\s*[:：]\s*([^\n]*)/);
  if (tsk) return { mana: 0, text: tsk[1].trim().replace(/そのクリーチャーはこのターン、「([^」]+)」と「このターンの終了時、このクリーチャーを破壊する。」を得る。?$/, "このターン、そのクリーチャーは「$1」を得る。このターンの終わりに、そのクリーチャーを破壊する。") };
  const h = t.match(/このクリーチャーで攻撃する(?:かわり|代わり)に、?(?:このクリーチャーと自分のマナゾーンのタップされていないカード(?:を)?(\d+)枚(?:を)?)?タップして、?(?:次の|その)TT能力を使ってもよい/);
  if (!h && !/(?:^|\n)\s*タップ能力\s*(?:\n|$)/.test(t)) return null; // 335：「タップ能力」の見出しだけのカード（再生の使徒ノルカ・ソルカ）
  const b = t.match(/(?:^|\n)\s*TT\s*[−\-―ー]\s*([^\n]*)/);
  if (!b) return null;
  return { mana: h && h[1] ? +h[1] : 0, text: b[1].trim() };
}

// ---------- 「手で処理」になった文 ----------
// 各プレイヤーの効果：自分のぶんを手順にし、相手には同じ効果を知らせる（対戦では相手の画面に出る）
const EACH = /^(?:その後、|そうした場合、|そうしたら、)?各プレイヤーは、?(?:それぞれ)?/;
const selfText = (r) =>
  r
    .replace(/自分自身の|自身の|それぞれの/g, "自分の")
    .replace(/(\d+)(枚|体|つ)ずつ/g, "$1$2")
    .replace(/^(\d+)枚(カードを引)/, "カードを$1枚引")
    .replace(/^カードを(\d+)枚ずつ/, "カードを$1枚")
    .replace(/持ち主の/g, "")
    .replace(/を、/g, "を")
    .replace(/を自分のマナゾーンにタップして置/, "をタップしてマナゾーンに置");
const ALIVE = (steps) => steps.length && steps.every((x) => x.k !== "manual");
let busy = false;
export function extra_c(s0, ctx) {
  if (busy) return null;
  busy = true;
  try {
    return extraC(String(s0 || "").replace(/。$/, ""), ctx || {}) || extra_c3(s0, ctx || {});
  } finally {
    busy = false;
  }
}
const body = (t) => parseFace(t.endsWith("。") ? t : t + "。", "spell").steps;
function extraC(s, ctx) {
  let m;
  // 唱えた後、墓地のかわりに自分の《X》1つの下に置く（なければ墓地）
  if ((m = s.match(/^この呪文を(?:自分の手札から)?唱えた後、墓地のかわりに自分の《([^》]+)》1つの下に置く$/))) return [{ k: "spellto", to: "under", host: m[1], target: "self", may: false, text: s }];
  // 表向きにしたカード（見ているカード）が条件に合えば、コストを支払わずに唱える／使う
  if ((m = s.match(/^(?:(?:それ|そのカード)が)?(.{1,30}?)(?:であれば|ならば|なら)、(?:自分は)?(?:コストを支払わずに)(?:すぐに)?(唱え|実行し|使っ|使い)(てもよい|る)$/))) {
    const w = m[1].replace(/か/g, "または");
    const f = parseFilter(w);
    if (!f.loose) return [{ k: "pick", from: "look", n: 1, upTo: false, may: m[3] === "てもよい", to: "cast", f, cond: w }];
  }
  // 見ているカードを好きな順序で山札の上に戻す
  if (/^(?:その後、)?(?:それら?を|これを)?好きな順(?:序|番)で(?:元に)?戻す$/.test(s)) return [{ k: "rest", to: "deck", bottom: false, shuffle: false, ordered: true }];
  // 代わりのコスト（使う時に選ぶ：altCosts で処理）は、唱えた時の手順にはしない
  if (/^コストを支払うかわりに、.*この呪文を唱えてもよい$/.test(s) && altCosts({ t: "呪文", e: s + "。" }).length) return [{ k: "note", text: "（代わりのコストは、唱える時に選ぶ）" }];
  // 出たクリーチャーに「〜」を与える（このターン）
  if ((m = s.match(/^(?:そのクリーチャーが(?:バトルゾーンに)?出た時、[このそ]のターン、|この?ターン、?)?(?:その(?:GR)?クリーチャー|それら(?:の(?:GR)?クリーチャー)?(?:すべて)?)に「([^」]+)」を与える$/)))
    return [{ k: "grant", target: "last", f: null, until: "turn", text: `このターン、それらに「${m[1]}」を与える`, power: 0, kws: [m[1]], bplus: 0 }];
  // ゲームの処理がない文（フレーバーテキストを読む・せりふを言う）
  if (/^(?:この(?:クリーチャー|カード)のフレーバーテキストを読んでもよい|「[^」]*」と言ってもよい)$/.test(s)) return [{ k: "note", text: `（${s}：ゲームの処理はありません）` }];
  // プレイヤーを選んだあとの「そのプレイヤーは、自身の墓地を〜」
  if ((m = s.match(/^(?:その後、)?そのプレイヤーは、?自身の(墓地|手札|マナゾーン)(?:にある|の)?(?:カード)?(?:をすべて)?(?:を)?、?(シャッフルし、)?山札の(?:一番)?下に置く$/)))
    return [{ k: "plall", from: { 墓地: "grave", 手札: "hand", マナゾーン: "mana" }[m[1]], to: "deck", bottom: true, shuf: !!m[2], text: s }];
  if ((m = s.match(/^そのプレイヤーは、?自身の(墓地|手札)(?:にある|の)?(?:カード)?をすべて(?:自身の)?山札に加え(?:て|、)シャッフルする$/)))
    return [{ k: "plall", from: m[1] === "墓地" ? "grave" : "hand", to: "deck", bottom: false, shuf: false, text: s }, { k: "shuffle" }];
  // 自分のクリーチャーをすべてアンタップし、このターンそれらに「〜」を与える
  if ((m = s.match(/^自分のクリーチャーをすべてアンタップし、このターン、?それらに「([^」]+)」を与える$/))) return body(`自分のクリーチャーをすべてアンタップする。このターン、自分のクリーチャーすべてに「${m[1]}」を与える。`);
  // 「自分のスノーフェアリーすべてに「ブロッカー」を与える」：種族だけの書き方を「〜・クリーチャー」に直して読む
  if ((m = s.match(/^(.*?、)?自分の(他の)?([^、。「」]{1,16}?)すべてに(「[^」]+」(?:と「[^」]+」)*を与える)$/)) && !/クリーチャー$|エレメント$|タマシード$|カード$/.test(m[3])) {
    const y = body(`${m[1] || ""}自分の${m[2] || ""}${m[3]}・クリーチャーすべてに${m[4]}`);
    if (ALIVE(y) && !y.some((x) => x.memo)) return y;
  }
  // 各プレイヤーは〜：自分のぶん＋相手への知らせ
  if (EACH.test(s)) {
    const r = s.replace(EACH, "");
    let st = null;
    if ((m = r.match(/^、?自身の((?:(?:バトルゾーン|手札|シールドゾーン|墓地|マナゾーン)(?:、|と)?)+)(?:にある|の)?(?:自身の)?(?:カード)?を?(?:すべて)?(?:自身の)?山札に加え(?:て|、)シャッフルする$/))) {
      const zs = [...m[1].matchAll(/バトルゾーン|手札|シールドゾーン|墓地|マナゾーン/g)].map((x) => ({ バトルゾーン: "battle", 手札: "hand", シールドゾーン: "shield", 墓地: "grave", マナゾーン: "mana" })[x[0]]);
      st = [...zs.map((z) => ({ k: "all", from: z, to: "deck", bottom: false, may: false, both: true, f: {} })), { k: "shuffle" }];
    } else if ((m = r.match(/^自身の手札をすべて、?(超次元ゾーン|墓地|山札の下)に置く$/))) {
      st = [{ k: "all", from: "hand", to: m[1] === "超次元ゾーン" ? "hyper" : m[1] === "墓地" ? "grave" : "deck", bottom: m[1] === "山札の下", may: false, both: true, f: {} }];
    } else {
      const t = selfText(r);
      if (!/各プレイヤー|そのプレイヤー|につき|こうして|それぞれ/.test(t)) {
        const y = body(t);
        if (ALIVE(y) && !y.some((x) => x.memo)) st = y;
      }
    }
    if (st) {
      const own = st.map((x) => ({ ...x, both: x.k === "all" ? true : x.both }));
      // 担当 常在2：相手のぶんが自動の手順にできるなら（山札の上から1枚目をマナ・シールドへ など）、頼まずに相手の画面で処理する。"all"（両方に効く手順）は自分の手順だけで足りる
      // 担当 常在2：「各プレイヤーは自身の手札と墓地を山札に加えてシャッフルする」など、両方に効く手順は相手の画面でも同じ手順を処理する
      const h3ok = !/その後|それぞれ|残り|最大/.test(s) && own.every((x) => ["all", "shuffle", "draw"].includes(x.k) && !(x.f && x.f.loose) && !x.ifPrev && !x.ig && !x.elsePrev);
      const op = own.some((x) => x.k === "all" || x.both) ? (h3ok ? [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: own.map(({ both, ...x }) => x), f: {}, tapf: null, cond: "", text: `相手も同じように：${s}` }] : null) : eachOppSteps(s);
      // 担当 常在2：「各プレイヤーは（自分のクリーチャー1体につき1枚）カードを引く（てもよい）」は、相手の画面で同じ手順（数は相手の盤面で数える・引くかは相手が決める）
      const op2 = !op && own.length && own.every((x) => (x.k === "draw" || (x.k === "top" && !x.per) /* 385：山札の上からマナ・墓地へ（Disミン） */) && !x.ifPrev && !x.ig && !x.elsePrev) ? [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: own.map(({ both, ...x }) => x), f: {}, tapf: null, cond: "", text: `相手も同じように：${s}` }] : null;
      return [...own, ...(op || op2 || [{ k: "opp", text: `相手も同じように：${s}` }])];
    }
  }
  return extraC2(s, ctx);
}

// 条件つきで自分に「S・トリガー」を与える（鬼奥義イッキウチ・超次元バサラ・ホール・知識と流転と時空の決断・超次元ギャラクシー・ホール）
// → parseIf で読む条件の文か null
export function selfStrigCondC(card) {
  for (const f of [card, ...((card && card.b) || [])]) {
    for (const l0 of String((f && f.e) || "").normalize("NFKC").split("\n")) {
      const l = l0.replace(/^\s*[■●]\s*/, "").trim();
      let m;
      if ((m = l.match(/^(?:バトルゾーンに)?(自分の[^、。]+?が)(?:ある時|あれば)、(?:この呪文は)?「S・トリガー」を得る。?$/))) return m[1];
      if ((m = l.match(/^(.+?)あり、この呪文が(?:表向きで)?自分のシールドゾーンにあれば、この呪文に「S・トリガー」を与える。?$/))) return m[1];
    }
  }
  return null;
}

// ---------- 追加（2回目）：よくある言い回しを、読める書き方に直して読む ----------
const alive = (y) => (ALIVE(y) && !y.some((x) => x.memo) ? y : null);
function extraC2(s, ctx) {
  let m;
  // このクリーチャーを山札に加えてシャッフルする（ヘヴィ・デス・メタル）
  // 「このクリーチャーが召喚以外の方法で出た時、山札に加えてシャッフルする」（目的語が省かれている）も同じ
  if (/^(?:このクリーチャーを)?(?:自分の)?(?:墓地から)?(?:自分の)?山札に加え(?:て|、)シャッフルする$/.test(s)) return [{ k: "self", to: "deck", bottom: false, may: false }, { k: "shuffle" }];
  // 条件つきで自分に「S・トリガー」を与える文（selfStrigCondC で、シールドから手札に加える時に確かめる）は、唱えた時の手順にはしない
  if (/^(?:(?:バトルゾーンに)?自分の[^、。]+?が(?:ある時|あれば)、(?:この呪文は)?)?「S・トリガー」を得る$/.test(s) || /^.+?あり、この呪文が(?:表向きで)?自分のシールドゾーンにあれば、この呪文に「S・トリガー」を与える$/.test(s))
    return [{ k: "note", text: "（条件つきのS・トリガー：シールドから手札に加える時に条件を確かめる）" }];
  // 「次の自分のターンのはじめまで、自分の手札に加える（光の）シールドカードすべてに「S・トリガー」を与える」
  if ((m = s.match(/^(?:S[−\-])?次の自分のターンの(はじめ|終わり)まで、(?:自分の)?手札に加える、?(?:自分の)?(.*?)シールドカードすべてに、?「S・トリガー」を与える$/))) {
    const w = m[2].replace(/[、の]+$/, "");
    return [{ k: "strigall", until: m[1] === "はじめ" ? "mystart" : "myend", w: w ? w + "のカード" : "", text: `${m[1] === "はじめ" ? "次の自分のターンのはじめ" : "次の自分のターンの終わり"}まで、手札に加える${w ? w + "の" : ""}シールドカードすべてに「S・トリガー」を与える` }];
  }
  // このクリーチャーを裏向きにして、新しいシールドとして自分のシールドゾーンに置く（破壊された時）
  if (/^このクリーチャーを裏向きにして、?新しいシールドとして(?:自分の)?シールドゾーンに(?:置|加え)(?:る|く)$/.test(s)) return [{ k: "self", to: "shield", bottom: false, may: false }];
  // 「自分のマナゾーン（墓地）からコスト6以下の〜1枚をバトルゾーンに出してもよい」「自分の墓地にあるドラゴン・ゾンビ1枚をバトルゾーンに出す」
  if ((m = s.match(/^(?:バトルゾーンにある)?自分の(マナゾーン|墓地)(?:から|にある)、?(.+?)(\d+)(?:枚|体)を(?:バトルゾーンに)?出(す|してもよい)$/)) && !/を|好きな数|合計|探索/.test(m[2])) {
    const y = alive(body(`${m[2].replace(/、$/, "")}を${m[3]}体、自分の${m[1]}から出${m[4]}`));
    if (y && !y.some((x) => x.f && x.f.loose)) return y;
  }
  // 「〜を1体、自分のマナゾーンからバトルゾーンに置いてもよい」（「置く」は「出す」と同じ）
  if ((m = s.match(/^(.+?)を(\d+)(?:体|枚)、自分の(マナゾーン|墓地|手札)からバトルゾーンに置(く|いてもよい)$/))) {
    const y = alive(body(`${m[1]}を${m[2]}体、自分の${m[3]}から出${m[4] === "く" ? "す" : "してもよい"}`));
    if (y && !y.some((x) => x.f && x.f.loose)) return y;
  }
  // 自分のシールドを1枚選び自分の墓地に置く
  if ((m = s.match(/^自分のシールドを(\d+)(?:枚|つ)選び、?(?:自分の)?墓地に置く$/))) return alive(body(`自分のシールドを${m[1]}つ墓地に置く`));
  // 三・騎・繚・乱など：「自分のターンのはじめに、この呪文が表向きで自分のシールドゾーンにあれば、コストを支払ったものとして唱える」
  // ターンのはじめ（start）に読むと後半だけになる：この呪文を唱える。唱えた時の手順（spell）では、この能力は使わない
  if (/^この呪文が表向きで自分のシールドゾーンにあれば、(?:この呪文を)?コストを支払ったものとして唱える$/.test(s)) return [{ k: "self", to: "cast" }];
  if (/^自分のターンのはじめに、この呪文が表向きで自分のシールドゾーンにあれば、(?:この呪文を)?コストを支払ったものとして唱える$/.test(s)) return [{ k: "note", text: "（表向きでシールドゾーンにある時、自分のターンのはじめに唱える能力）" }];
  // 「自分のシールドが1枚でもあれば、裏向きのまま1枚選び、自分の墓地に置く」（灼熱波）の後半
  if (/^裏向きのまま1枚選び、自分の墓地に置く$/.test(s)) return [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "" }];
  // 自分の手札を1枚捨て、カードを3枚まで引き、もう一度自分の手札を1枚捨てる（邪心臓の魔法陣）
  if ((m = s.match(/^自分の手札を(\d+)枚捨て、カードを(\d+)枚(まで)?引き、もう一度自分の手札を(\d+)枚捨てる$/)))
    return alive(body(`自分の手札を${m[1]}枚捨てる。カードを${m[2]}枚${m[3] || ""}引く。自分の手札を${m[4]}枚捨てる`));
  // 自分の手札を山札に戻してシャッフルし、その枚数と同じ枚数のカードを引く（ラプター・フィッシュ）
  if (/^自分の手札を(?:すべて)?山札に(?:戻して|加えて)シャッフルし、その枚数と同じ枚数のカードを引く$/.test(s)) return alive(body("自分の手札をすべて山札に加えてシャッフルし、その枚数と同じ枚数のカードを引く"));
  // 自分の山札の上から3枚公開し、その中にあるゼニスとオラクルをすべて手札に加え、残りをランダムな順番で山札の下に置く（秘福 ミスティック・ブローチ）
  if ((m = s.match(/^自分の山札の上から(\d+)枚(?:を)?(?:公開|表向きに)し、その中にある(.+?)をすべて手札に加え、残りをランダムな順(?:番|序)で山札の下に置く$/))) {
    const y = alive(body(`自分の山札の上から${m[1]}枚を見る。その中から${m[2]}をすべて手札に加える`));
    if (y && !y.some((x) => x.f && x.f.loose)) return [...y, { k: "rest", to: "deck", bottom: true, shuffle: true }];
  }
  // 自分の他のクリーチャーはこのターン中、攻撃することができない（封魔ラウーム・封魔ガルマジアスの攻撃する時）
  if (/^(?:このターン、?)?自分の他のクリーチャーは(?:このターン中?、?)?攻撃(?:することが)?できない$/.test(s)) return [{ k: "noatk" }];
  // 「〜1つ（1枚・1体）につき」：数える盤面のカード
  const ELEM = { any: [{ type: "クリーチャー" }, { word: "タマシード" }] };
  if (/^自分のシールドゾーンにある表向きのカード1枚につき、GR召喚を1回する$/.test(s)) return [{ k: "gr", n: 1, per: "shieldup" }];
  if (/^自分のクリーチャー1体またはタマシード1枚につき、(?:自分の)?山札の上から1枚目を墓地に置く$/.test(s)) return [{ k: "top", n: 1, up: true, tap: false, to: "grave", may: false, per: { zone: "battle", f: ELEM, w: "クリーチャーまたはタマシード" } }];
  if ((m = s.match(/^自分の(光|水|闇|火|自然)のクリーチャーまたは\1のタマシード1(?:つ|枚)につき、カードを1枚引(く|いてもよい)$/)))
    return [{ k: "draw", n: 1, may: m[2] !== "く", per: { zone: "battle", f: { civ: [m[1]], ...ELEM }, w: `${m[1]}のクリーチャーまたはタマシード` } }];
  // 各プレイヤーは、バトルゾーンにある自分自身の（「〜」を持つ）クリーチャー1体につき1枚カードを引く（自分のぶん＋相手に知らせる）
  if ((m = s.match(/^各プレイヤーは、?バトルゾーンにある自分自身の(「[^」]+」を持つ)?クリーチャー1体につき1枚、?カードを引(く|いてもよい)$/)))
  {
    const dr = { k: "draw", n: 1, may: m[2] !== "く", per: { zone: "battle", f: m[1] ? { kw: m[1].slice(1, m[1].indexOf("」")), type: "クリーチャー" } : { type: "クリーチャー" }, w: `${m[1] || ""}クリーチャー` } };
    return [dr, { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [dr], f: {}, tapf: null, cond: "", text: `相手も同じように：${s}` }]; // 担当 常在2：相手の画面で、相手のクリーチャーの数だけ引く
  }
  // 合計5つになるよう、（自分の）山札の上からシールド化する（アルカディアス）
  if ((m = s.match(/^(?:自分のシールドが)?合計(\d+)つになるよう(?:に)?、(?:自分の)?山札の上から(?:カードを)?シールド化する$/))) return [{ k: "shfill", total: +m[1] }];
  // 自分の手札をすべて捨て、同じ枚数のカードを引く
  if (/^自分の手札をすべて捨て(?:て|、)(?:その枚数と|捨てた枚数と)?同じ枚数のカードを引く$/.test(s))
    return [{ k: "all", from: "hand", to: "grave", bottom: false, tap: false, may: false, f: {} }, { k: "draw", n: 1, per: { moved: true, w: "" }, may: false }];
  // 「AするかB」：どちらか1つを選ぶ（両方とも読めるときだけ）
  if ((m = s.match(/^(.+?(?:する|戻す|置く|加える|引く))か、(.+?)(てもよい)?$/)) && !/てもよい|か、/.test(m[1])) {
    const B = m[3] ? m[2].replace(/置い$/, "置く").replace(/戻し$/, "戻す").replace(/加え$/, "加える").replace(/引い$/, "引く").replace(/し$/, "する") : m[2];
    // 「自分の墓地にある呪文」を誤ってバトルゾーンから選ぶ読み方になったものは使わない
    const part = (t) => {
      const y = alive(extraC2(t, ctx) || body(t));
      return y && !(/墓地|マナゾーン|手札|山札/.test(t) && y.some((x) => x.from === "battle")) ? y : null;
    };
    const a = part(m[1]);
    const b = /[るすく]$/.test(B) ? part(B) : null;
    if (a && b && ![...a, ...b].some((x) => x.f && x.f.loose)) {
      const opts = [
        { text: m[1], steps: a },
        { text: B, steps: b },
      ];
      return [{ k: "modes", n: 1, rep: false, may: !!m[3], text: m[3] ? "次のうちいずれか1つを選んでもよい" : "次のうちいずれか1つを選ぶ", options: opts }];
    }
  }
  // 超次元ゾーンから出す：「自分の超次元ゾーンからコスト5以下の自然のサイキック・クリーチャー1枚をバトルゾーンに出す」
  if ((m = s.match(/^(?:自分の)?超次元ゾーンから(?:、)?(.+?)(\d+)(?:枚|体|つ)を(?:バトルゾーンに)?出(す|してもよい)$/)) && !/を|好きな数|合計/.test(m[1]))
    return alive(body(`${m[1]}を${m[2]}体、自分の超次元ゾーンから出${m[3]}`));
  // 「自分の超次元ゾーンから好きな数のサイキック・クリーチャーをコストの合計が5以下になるように選び、バトルゾーンに出す」
  if ((m = s.match(/^(?:自分の)?超次元ゾーンから(?:、)?好きな数の(.+?)を、?コストの合計が(\d+)以下になるように選び、(?:バトルゾーンに)?出(す|してもよい)$/)))
    return alive(body(`${m[1]}を、コストの合計が${m[2]}以下になるように好きな数、自分の超次元ゾーンから出${m[3]}`));
  // 「自分の超次元ゾーンから火のサイキック・クリーチャーを、コストの合計が8以下になるように2体まで選び、バトルゾーンに出す」
  // 「コストの合計が7以下になるよう、水のサイキック・クリーチャーを2体まで選び、自分の超次元ゾーンからバトルゾーンに出す」
  if (
    (m = s.match(/^(?:自分の)?超次元ゾーン(?:から|にある)(?:、)?(.+?)を、?(?:(\d+)(?:体|枚)まで、?)?コストの合計が(\d+)以下になるように、?(?:(\d+)(?:体|枚)まで)?選び、(?:バトルゾーンに)?出(す|してもよい)$/))
  )
    return m[2] || m[4] ? alive(body(`${m[1]}を、コストの合計が${m[3]}以下になるように${m[2] || m[4]}体まで、自分の超次元ゾーンから出${m[5]}`)) : null;
  if ((m = s.match(/^コストの合計が(\d+)以下になるよう(?:に)?、(.+?)を(\d+)(?:体|枚)まで選び、(?:自分の)?超次元ゾーンから(?:バトルゾーンに)?出(す|してもよい)$/)))
    return alive(body(`${m[2]}を、コストの合計が${m[1]}以下になるように${m[3]}体まで、自分の超次元ゾーンから出${m[4]}`));
  return null;
}

// ---------- ブロックされない・攻撃されない（常在能力） ----------
const linesOf = (card) =>
  String((card && card.e) || "")
    .normalize("NFKC")
    .replace(/\([^()]*\)|（[^（）]*）/g, "")
    .split("\n")
    .map((l) => l.replace(/^\s*[■●]\s*/, "").trim());
// 攻撃しているクリーチャー（ac）が、ブロッカー（bc、パワー bp）にブロックされないか。ap は攻撃しているクリーチャーのパワー
export function noBlock(ac, bc, o = {}) {
  if (!ac) return false;
  if (noBlockS2(ac, bc, o)) return true; // 担当 s2：書き方のゆれ・「攻撃もブロックもされない」
  for (const l of linesOf(ac)) {
    if (/^このクリーチャーは、?ブロックされない。?$/.test(l)) return true;
    let m;
    if ((m = l.match(/^このクリーチャーは、?パワー(\d+)以下のクリーチャーにブロックされない。?$/)) && o.bp != null && o.bp <= +m[1]) return true;
    if ((m = l.match(/^このクリーチャーは、?パワー(\d+)以上のクリーチャーにブロックされない。?$/)) && o.bp != null && o.bp >= +m[1]) return true;
    if (/^このクリーチャーは、?このクリーチャーよりパワーが小さいクリーチャーにブロックされない。?$/.test(l) && o.bp != null && o.ap != null && o.bp < o.ap) return true;
    if ((m = l.match(/^このクリーチャーは、?(.{1,20}?)(?:クリーチャー)?にブロックされない。?$/)) && bc && !/パワー/.test(m[1])) {
      const f = parseFilter(m[1].replace(/の$/, "") + "クリーチャー");
      if (!f.loose && Object.keys(f).some((k) => k !== "type") && matchFilter(f, bc)) return true;
    }
  }
  return false;
}
// このクリーチャーは攻撃されない（相手はこのクリーチャーを攻撃できない）
export function unattackable(card) {
  return linesOf(card).some((l) => /^このクリーチャーは、?(?:相手に)?攻撃されない。?$/.test(l)) || unattackS2(card, null); // 担当 s2：「攻撃もブロックもされない」
}

// 「自分の（他の）〇〇クリーチャーがバトルに勝った時」：勝ったクリーチャー（wc）が条件に合うか。self は能力を持つカード自身が勝ったとき
export function allyWinOk(card, self, wc) {
  const m = linesOf(card).map((l) => l.match(/自分の(他の)?([^、。]{0,16}?)クリーチャーがバトルに勝った時、/)).find(Boolean);
  if (!m) return false;
  if (self && m[1]) return false;
  const w = m[2].replace(/の$/, "");
  if (!w) return true;
  const f = parseFilter(w + "クリーチャー");
  return f.loose || !wc || matchFilter(f, wc);
}
