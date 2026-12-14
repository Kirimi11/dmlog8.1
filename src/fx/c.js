// 追加の文の読み取り（担当 c）：parseSentence が「手で処理」にした文を、ここで手順にできれば返す（できなければ null）
// effects.js の関数（parseFilter・parseBody など）は import して使ってよい
import { parseFilter, matchFilter, parseFace, altCosts } from "../effects.js";

// ---------- 言い回しの違いをそろえる（cleanText の最後に通す） ----------
// 「〜とき、」「自分のターン終了時、」などの書き方の違いで、能力のきっかけが読み取れず黙って無視されていたもの
// 【ONCE:種類】【SPF:呪文の条件】は parseFace で条件（if）の手順にする印（cWrap）
const NOT_CRE = /(?:クリーチャー|エレメント|タマシード|カード|シールド|呪文|オーラ|クロスギア|ウエポン|フィールド|城|これ|プレイヤー)$/;
export function normC(t) {
  return normC2(aboveAgain(String(t || "")))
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
  if (!card || !card.e) return null;
  const t = String(card.e).normalize("NFKC").replace(/\([^()]*\)|（[^（）]*）/g, "");
  const ls = t.split("\n").map((l) => l.replace(/^\s*[■●]\s*/, "").trim());
  // 「このターンにエレメントが破壊されていなければ、このクリーチャーは攻撃できない」（マタン＝マルピア）：わかるときだけ止める
  if (ls.some((l) => /^このターンに(?:エレメント|クリーチャー)が破壊されていなければ、このクリーチャーは攻撃できない。?$/.test(l)) && ctx.dT === false) return { player: true, creature: true };
  // 「〜なら攻撃できる」などの例外がある、条件つきのものは扱わない
  if (ls.some((l) => /攻撃できる|攻撃してもよい|攻撃することができる/.test(l) && !/アンタップしている|タップされていない|クリーチャーを攻撃できる。?$/.test(l))) return null;
  let player = false;
  let creature = false;
  for (const l of ls) {
    if (/^(?:このクリーチャーは、?)?(?:相手プレイヤーを|プレイヤーを)攻撃(?:することが)?できない。?$/.test(l)) player = true;
    else if (/^このクリーチャーは、?(?:相手の)?クリーチャーを攻撃(?:することが)?できない。?$/.test(l)) creature = true;
    else if (/^このクリーチャーは、?攻撃(?:することが)?できない。?$/.test(l)) player = creature = true;
  }
  return player || creature ? { player, creature } : null;
}

// ---------- TT（タップ・トリガー）：このクリーチャーで攻撃するかわりに、タップして TT 能力を使う ----------
// → { mana: 一緒にタップするマナの枚数, text, body }（body は parseFace で読む文）
export function ttAbility(card) {
  if (!card || !card.e) return null;
  const t = String(card.e).normalize("NFKC").replace(/\([^()]*\)|（[^（）]*）/g, "");
  const h = t.match(/このクリーチャーで攻撃する(?:かわり|代わり)に、?(?:このクリーチャーと自分のマナゾーンのタップされていないカード(?:を)?(\d+)枚(?:を)?)?タップして、?(?:次の|その)TT能力を使ってもよい/);
  if (!h) return null;
  const b = t.match(/(?:^|\n)\s*TT\s*[−\-―ー]\s*([^\n]*)/);
  if (!b) return null;
  return { mana: h[1] ? +h[1] : 0, text: b[1].trim() };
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
    return extraC(String(s0 || "").replace(/。$/, ""), ctx || {});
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
    if (st) return [...st.map((x) => ({ ...x, both: x.k === "all" ? true : x.both })), { k: "opp", text: `相手も同じように：${s}` }];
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
  return linesOf(card).some((l) => /^このクリーチャーは、?(?:相手に)?攻撃されない。?$/.test(l));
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
