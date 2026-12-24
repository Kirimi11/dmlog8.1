// 追加の読み取り（担当 b・6回目）：「このターン、〜していれば」の条件と、このターンの間だけの置換効果
// - normB7：cleanText の最後で、読める書き方に言いかえる
// - preB7：parseSentence のはじめに、このファイルの条件の文を手順にする（条件が読めたときだけ）
// - extra_b7：本体で「手で処理」になった文を手順にする
// - このターンの出来事の記録（s.b7T）：SoloPlay.jsx の place・change から b7Track・b7OppSh・b7Brk で書く。
//   ターンごとの印 k（「ターン番号:m（自分のターン）／o（相手のターン）」）が変わったら数え直す。
//   対戦では相手の盤面（vsSnapOf の b7）にも同じ記録を載せ、相手の側の数（シールドが離れた・手札を捨てた）に使う
// - このターンの間の置換（s.b7R）：b7Repl を place から呼ぶ（不死身の果実・ライフ・チャージャー・生命と霊力の変換・フラッシュ・アーマー）
// - 新しい手順 { k: "fxb7", op } は SoloPlay.jsx の runStep から fxb7Run で処理する（一人回し・対戦）
import { parseBody, parseFilter, matchFilter } from "../effects.js";

let gidB7 = 1.2e9; // 条件（if）の手順のグループの番号（本体・他の担当と重ならないように大きい数から）
const okSteps = (st) => Array.isArray(st) && st.length > 0 && !st.some((y) => !y || y.k === "manual" || y.k === "ask" || y.memo);
const body = (t) => parseBody(t.endsWith("。") ? t : t + "。") || [];
// 裏向きのシールド・山札・手札のカードは、ログ（対戦では相手にも見える）に名前を出さない（a_run.js の nm と同じ）
const hiddenAt = (s0, id) => !!s0.z && ((s0.z.shield || []).includes(id) ? !(s0.cards[id] && s0.cards[id].up) : (s0.z.deck || []).includes(id) || (s0.z.hand || []).includes(id));
const nm = (s0, id) => (hiddenAt(s0, id) ? ((s0.z.shield || []).includes(id) ? "裏向きのシールド" : "カード") : `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`);

// ---------- 言いかえ（cleanText の最後） ----------
export function normB7(t) {
  let s = String(t || "");
  // ナイト・マジック：「KM−〜」をまず1回使い、バトルゾーンに自分のナイトがあれば、もう一度使ってもよい（【REP:knightone】：SoloPlay の rep でナイトがいれば1回）
  // キング・ナイト・マジックは本体（cleanText）が先に処理する
  if (/(?:^|\n)\s*ナイト・マジック/.test(s) && !/キング・ナイト・マジック/.test(s))
    s = s.replace(/(^|\n)\s*KM\s*[−\-―]\s*([^\n]+)/, (m0, a, b) => `${a}${b}\n【REP:knightone:1】${b}`).replace(/(^|\n)\s*ナイト・マジック[^\n]*/, "");
  return (
    s
      // 「このターンの終わりまで、バトルゾーンにある自分のクリーチャーすべては「パワーアタッカー+3000」を得、シールドをさらに1枚ブレイクする」（魔弾 ベター・トゥモロー）→ 2つの文に
      .replace(/このターンの終わりまで、バトルゾーンにある自分のクリーチャーすべては「(パワーアタッカー\+\d+)」を得、シールドをさらに1枚ブレイクする。/g, "このターン、バトルゾーンにある自分のクリーチャーすべては「$1」を得る。このターン、自分のクリーチャーはすべて、シールドをさらに1つブレイクする。")
      // 続き12：「このクリーチャーがバトルゾーンにある間、自分のターンの終わりに、」（宣凶師ベトラーレ・バルスβ）・「（条件）あれば、自分のターンの終わりに、」（ガルベリアス・ドラゴン）を、ターンの終わりの能力の形に
      .replace(/(^|\n|[−\-―:：]\s*)このクリーチャーがバトルゾーンにある間、((?:自分の|各)ターンの終わりに、)/g, "$1$2")
      .replace(/(^|\n)([^、。\n]{4,40}?(?:あれば|なら))、(自分のターンの終わりに、)(このクリーチャーをアンタップ)/g, "$1$3$2、$4")
      .replace(/((?:自分の|各)ターンの終わりに、)これをアンタップする。/g, "$1このクリーチャーをアンタップする。") // バルスβ（SV：サバイバーそれぞれ）
      // 続き12：リベンジ・チャンス（「−」の形）を「：」に、「相手がそのターン、〜ていた場合、」を「そのターン、相手が〜ていれば、」に（ベニジシ・スパイダー・クマっ太など）
      .replace(/リベンジ・チャンス\s*[−\-―]\s*各ターンの終わりに、/g, "リベンジ・チャンス:各ターンの終わりに、")
      .replace(/(リベンジ・チャンス[:：]\s*各ターンの終わりに、)バトルゾーンに相手のコスト(\d+)以上またはパワー(\d+)以上のクリーチャーがあれば、/g, "$1相手の、コスト$2以上またはパワー$3以上のクリーチャーがあれば、") // 剛撃無双カンクロウ
      .replace(/(リベンジ・チャンス[:：]\s*各ターンの終わりに、)相手がそのターン、([^。\n]{2,40}?)ていた場合、/g, "$1そのターン、相手が$2ていれば、")
      // 手札・墓地から出る「〜のターンの終わりに、そのターン、〈条件〉ていれば、このクリーチャーを（手札から）出してもよい」（“SNG”シンガー・幼夢妖精プロフェッサー・キャロット）
      // → 「このクリーチャーが自分の手札にあり、」を足して、手札で働く能力にする
      //   条件がこのファイルで読めるもの（condB7）だけ（読めない条件の《バサラ》などはそのまま）
      .replace(/((?:(?:自分|相手)の|各)ターンの終わりに、)(そのターン、([^。\n]{2,40}?)(?:ていれば|ていたら)、このクリーチャーを(?:自分の手札から(?:バトルゾーンに)?出してもよい|コストを支払わずに召喚してもよい)。)/g, (m0, a, b, c) => (condB7(c) ? a + "このクリーチャーが自分の手札にあり、" + b : m0))
      // 「そのターン、自分のクリーチャーを2体以上バトルゾーンに出していれば、自分の山札の上から1枚目を見る。それを表向きまたは裏向きにして、新しいシールドとしてシールドゾーンに置く」（笑笑-エナジー）→ 1つの文に
      .replace(/(ていれば、)自分の山札の上から1枚目を見る。それを表向きまたは裏向きにして、新しいシールドとしてシールドゾーンに置く。/g, "$1【B7:LOOKSH】。")
      // ビースト・チャージ：「このターンの終わりに、自分の山札を見る。その中から、このターンに自分のクリーチャーがブレイクした相手のシールド1枚（1つ）につき…手札に加えてもよい。その後、山札をシャッフルする」→ 1つの文に
      // 「各プレイヤーはそれぞれカードを3枚引いてもよい。そうしたプレイヤーは、自身の手札を3枚捨てる」（アクア工作員 シャミセン）→ 自分のぶんと、相手に頼むぶん
      .replace(/各プレイヤーはそれぞれカードを(\d+)枚引いてもよい。そうしたプレイヤーは、自身の手札を(\d+)枚捨てる。/g, "カードを$1枚引いてもよい。そうしたら、自分の手札を$2枚捨てる。【B7:OPPDD:$1:$2】。")
      .replace(/このターンの終わりに、自分の山札を見る。その中から、このターンに自分のクリーチャーがブレイクした相手のシールド1(?:枚|つ)につき、?クリーチャー(?:を)?1体(?:を)?(?:選び)?、相手に見せてから自分の手札に加えてもよい。その後、山札をシャッフルする。/g, "【B7:BEAST】。")
  );
}

// ---------- 条件（「このターン、」のあとの部分。語尾「ていれば」などは除いたもの） ----------
// 返す値は ifOk の c.b7（condB7Ok で確かめる）
export function condB7(c0) {
  const c = String(c0 || "").replace(/^(?:この|その)ターン(?:中に)?、?/, "");
  let m;
  if ((m = c.match(/^シールドが(?:(\d+)つ以上)?離れ$/))) return { k: "shOut", n: +(m[1] || 1) };
  if ((m = c.match(/^シールドが(?:(\d+)つ以上)?手札に加えられ$/))) return { k: "shHand", n: +(m[1] || 1) };
  if (/^シールドが1つもブレイクされ$/.test(c)) return { k: "shHand", n: 1 };
  if ((m = c.match(/^シールドが(\d+)つ以上ブレイクされ$/))) return { k: "shHand", n: +m[1] }; // 常在2：パーレン・煙・イエッピ（ブレイクで手札に加えられた数）
  if ((m = c.match(/^自分のクリーチャーを(\d+)体以上バトルゾーンに出し$/))) return { k: "ent", n: +m[1] };
  if ((m = c.match(/^自分のクリーチャーが(\d+)体以上離れ$/))) return { k: "crLeft", n: +m[1] };
  if ((m = c.match(/^クリーチャーが(\d+)回以上攻撃し$/))) return { k: "atkN", n: +m[1] };
  if (/^自分が呪文を唱え、クリーチャーを召喚し$/.test(c)) return { k: "castSum" };
  if ((m = c.match(/^(?:自分のクリーチャーが)?相手のシールドを(\d+)(?:つ|枚)以上ブレイクし$/))) return { k: "cb", n: +m[1] }; // 並列 D：オンセン・ガロウズ（このターンに自分のクリーチャーがブレイクした相手のシールドの数）
  if (/^相手が自身の手札を捨て$/.test(c)) return { k: "oppDisc" };
  if (/^相手のクリーチャーが超次元ゾーンから出$/.test(c)) return { k: "oppHy" };
  if ((m = c.match(/^相手がカードを(\d+)枚以上引い$/))) return { k: "oppDw", n: +m[1] }; // 続き12：ベニジシ・スパイダー
  if (/^相手が山札からシールドゾーンに新しいシールドを加え$/.test(c)) return { k: "oppDsh", n: 1 }; // 続き12：反射の大地カプリコン
  if ((m = c.match(/^相手がクリーチャーを(\d+)体以上バトルゾーンに出し$/))) return { k: "oppEn", n: +m[1] }; // 続き12：風来の用心棒クマっ太 // 続き12：熱血龍 バトリベンジ（相手の記録の hy）
  // 「自分のコスト6以上の、サイキックではないクリーチャーを召喚し」（覇音獣 五朗丸）：召喚するのは手札のカードなので、サイキックではないのは言うまでもない
  if ((m = c.match(/^自分の([^、。]{0,20}?)、?(?:サイキックではない)?クリーチャーを召喚し$/))) {
    const f = parseFilter((m[1] || "") + "クリーチャー");
    if (!f.loose) return { k: "sum", w: (m[1] || "") + "クリーチャー" };
  }
  return null;
}
const COND_RE = /^(?:その後、)?((?:この|その)ターン(?:中に)?、?.+?)(ていれば|ていたら|ているなら|ていなければ)、(.+?)。?$/;
const condText = (b) =>
  ({ shOut: `シールドが${b.n > 1 ? `${b.n}つ以上` : ""}離れていれば`, shHand: `シールドが${b.n > 1 ? `${b.n}つ以上` : ""}手札に加えられていたら`, ent: `自分のクリーチャーを${b.n}体以上出していれば`, crLeft: `自分のクリーチャーが${b.n}体以上離れていれば`, atkN: `クリーチャーが${b.n}回以上攻撃していれば`, castSum: "自分が呪文を唱え、クリーチャーを召喚していれば", oppDisc: "相手が自身の手札を捨てていれば", oppHy: "相手のクリーチャーが超次元ゾーンから出ていれば", oppDw: `相手がカードを${b.n}枚以上引いていれば`, oppDsh: "相手が山札から新しいシールドを加えていれば", oppEn: `相手がクリーチャーを${b.n}体以上出していれば`, sum: `自分の${b.w}を召喚していれば` })[b.k] || (b.k === "cb" ? `相手のシールドを${b.n}つ以上ブレイクしていれば` /* 並列 D */ : "");

// 条件のあとの手順（この担当の印の文も読む）
function restSteps(r) {
  if (/^【B7:LOOKSH】$/.test(r))
    return [
      { k: "look", n: 1 },
      {
        k: "modes",
        n: 1,
        text: "見たカードを新しいシールドにする（表向き・裏向きを選ぶ）",
        options: [
          { text: "裏向きのまま新しいシールドにする", steps: [{ k: "fxb7", op: "lookSh", up: false, text: "見たカードを裏向きのまま新しいシールドにする" }] },
          { text: "表向きにして新しいシールドにする", steps: [{ k: "fxb7", op: "lookSh", up: true, text: "見たカードを表向きにして新しいシールドにする" }] },
        ],
      },
    ];
  // 「このクリーチャーを自分の墓地からタップして出してもよい」（轟速 ジャッカー）
  if (/^このクリーチャーを自分の墓地からタップして(?:バトルゾーンに)?出してもよい$/.test(r)) return [{ k: "self", to: "battle", may: true, tap: true, etb: true }];
  // 「このクリーチャーをコストが次に大きいほうに裏返す」（覚醒：覇音獣 五朗丸）
  if (/^このクリーチャーをコストが次に大きいほうに裏返す$/.test(r)) return [{ k: "flipself", may: false, untap: false }];
  // 「このクリーチャーをコストを支払わずに召喚してもよい」（手札から：幼夢妖精プロフェッサー・キャロット）
  if (/^このクリーチャーをコストを支払わずに召喚してもよい$/.test(r)) return [{ k: "self", to: "battle", may: true, etb: true, sum: true /* 担当 twin：召喚 */ }];
  // 「このクリーチャーを自分の手札からバトルゾーンに出してもよい」（“SNG”シンガー）：出た時の能力も使う
  if (/^このクリーチャーを自分の手札から(?:バトルゾーンに)?出してもよい$/.test(r)) return [{ k: "self", to: "battle", may: true, etb: true }];
  return body(r);
}

// ---------- 条件つきで自分に「S・トリガー」を与える（シールドから手札に加える時に、SoloPlay の strigGrant で見る） ----------
// 「バトルゾーンに自分のドラゴンがあれば、このカードは「S・トリガー」を得る」（爆炎竜舞・プリズン・スパーク）→ { c: parseIf の条件 }
// 「すべての墓地にあるカードの合計が13枚以上で、この呪文が自分のシールドゾーンにあれば、この呪文に「S・トリガー」を与える」（卍・獄・殺）→ { c: { b7: graveSum } }
const STRIG_SELF = /^(?:バトルゾーンに)?(自分の[^、。]+?)があれば、この(?:カード|呪文)は「S・トリガー」を得る。?$/; // 「〜がある時、」は担当 c（selfStrigCondC）
const STRIG_GRAVE = /^すべての墓地にあるカードの合計が(\d+)枚以上で、この呪文が自分のシールドゾーンにあれば、この呪文に「S・トリガー」を与える。?$/;
export function strigCondB7(card, parseIf) {
  for (const f of [card, ...((card && card.b) || [])]) {
    for (const l0 of String((f && f.e) || "").normalize("NFKC").split("\n")) {
      const l = l0.trim();
      let m;
      if ((m = l.match(STRIG_SELF))) {
        const c = parseIf(`バトルゾーンに${m[1]}が`);
        if (c) return { c };
      }
      if ((m = l.match(STRIG_GRAVE))) return { c: { b7: { k: "graveSum", n: +m[1] } } };
    }
  }
  return null;
}

// ---------- parseSentence のはじめ ----------
export function preB7(s0) {
  const s = String(s0 || "").trim();
  let m;
  // 上の「S・トリガー」を得る文は、唱える時の手順にはしない（シールドから手札に加える時に strigCondB7 で見る）
  if (STRIG_SELF.test(s) || STRIG_GRAVE.test(s)) return [{ k: "note", text: "（条件つきのS・トリガー：シールドから手札に加える時に条件を確かめる）" }];
  // 「このクリーチャーが自分の手札（墓地）にあり、このターン、〈条件〉ていれば、〜」
  if ((m = s.match(/^このクリーチャーが自分の(手札|墓地)にあり、(.+)$/))) {
    // 条件は1つの if にまとめる（if を入れ子にすると、外の条件で飛ばす時に中の手順が残るため）
    const y = preB7(m[2]);
    if (y && y[0].k === "if" && y[0].c.b7 && !y[0].c.neg) return [{ ...y[0], c: { ...y[0].c, b7: { ...y[0].c.b7, zone: m[1] === "手札" ? "hand" : "grave" } }, text: `このクリーチャーが自分の${m[1]}にあり、${y[0].text}` }, ...y.slice(1)];
    return null;
  }
  if ((m = s.match(COND_RE))) {
    const b = condB7(m[1]);
    if (!b) return null;
    const rest = restSteps(m[3]);
    if (!okSteps(rest)) return null;
    const neg = m[2] === "ていなければ";
    const g = ++gidB7;
    const text = `このターン、${neg && b.k === "shHand" && b.n === 1 ? "シールドが1つもブレイクされていなければ" : condText(b) + (neg ? "（でなければ）" : "")}`;
    return [{ k: "if", c: { b7: b, neg }, text, g }, ...rest.map((x) => ({ ...x, ig: x.ig || g }))];
  }
  return null;
}

// ---------- 本体で「手で処理」になった文 ----------
export function extra_b7(s0) {
  const s = String(s0 || "").trim();
  let m;
  // このターンの間の置換効果
  if (/^このターン、自分のクリーチャーが(?:バトルゾーンから自分の墓地に置かれる|破壊される)(?:時|とき)、墓地に置くかわりに自分のマナゾーンに置く。?$/.test(s))
    return [{ k: "fxb7", op: "repl", kind: "crMana", text: "このターン、自分のクリーチャーが破壊される（墓地に置かれる）時、かわりにマナゾーンに置く" }];
  if (/^このターン、このカード以外のカードが自分の墓地に置かれる時、そのカードを墓地に置くかわりにタップして自分のマナゾーンに置く。?$/.test(s))
    return [{ k: "fxb7", op: "repl", kind: "allMana", text: "このターン、このカード以外のカードが自分の墓地に置かれる時、かわりにタップしてマナゾーンに置く" }];
  if (/^このターン、自分のクリーチャーが破壊される時、墓地に置かれるかわりにバトルゾーンにとどまる。?$/.test(s))
    return [{ k: "fxb7", op: "repl", kind: "stay", text: "このターン、自分のクリーチャーが破壊される時、かわりにバトルゾーンにとどまる" }];
  // 担当 idle-B：《剛勇霊騎エシャロット》の OD（effects.js で言いかえたもの）：このターン使うかを聞いて、手札・バトルゾーンから墓地へ行く自分のカードをマナゾーンへ
  if (/^このターン、手札またはバトルゾーンから墓地に置く自分のカードをかわりにマナゾーンに置く置換を使ってもよい。?$/.test(s)) {
    const g = ++gidB7;
    return [{ k: "ask", neg: false, text: "このターン、自分のカードを手札またはバトルゾーンから墓地に置く時、かわりにマナゾーンに置く（置換を使う）", g }, { k: "fxb7", op: "repl", kind: "hbMana", ig: g, text: "このターン、手札・バトルゾーンから墓地に置く自分のカードは、かわりにマナゾーンへ" }];
  }
  // 担当 idle-B：《ポキラ》「種族を1つ選ぶ。このターン、その種族のクリーチャーが破壊される時、墓地に置くかわりに自分の手札に戻す」（選んだ種族で読み直したもの）
  //   どちらのプレイヤーのクリーチャーにも効く（相手のクリーチャーは持ち主の手札へ。対戦では盤面の送りの b7Rw で相手の画面が置換する）
  if ((m = s.match(/^このターン、(.{1,30}?)のクリーチャーが破壊される時、墓地に置くかわりに(?:自分の|持ち主の)?手札に戻す。?$/)) && !/その|選んだ/.test(m[1]) && !parseFilter(m[1]).loose)
    return [{ k: "fxb7", op: "repl", kind: "raceHand", w: m[1], text: `このターン、${m[1]}のクリーチャーが破壊される時、かわりに持ち主の手札に戻す` }];
  // 「このターンにバトルゾーンに出した自分の進化ではないアーマード・ドラゴンをすべて手札に戻す」（マッハ・ルピア）
  if ((m = s.match(/^このターンにバトルゾーンに出した自分の(進化ではない)?([^、。]+?)をすべて手札に戻す。?$/))) {
    const f = parseFilter(m[2]);
    if (!f.loose) return [{ k: "fxb7", op: "entRet", w: m[2], noEvo: !!m[1], text: `このターンに出した自分の${m[1] || ""}${m[2]}をすべて手札に戻す` }];
  }
  // 「このターン中にバトルゾーンから、墓地またはマナゾーンに置かれた自分のカードを好きな数、手札に戻す」（幼夢妖精プロフェッサー・キャロット）
  if (/^このターン中にバトルゾーンから、墓地またはマナゾーンに置かれた自分のカードを好きな数、手札に戻す。?$/.test(s))
    return [
      { k: "fxb7", op: "leftGM", text: "このターンにバトルゾーンから墓地・マナゾーンに置かれた自分のカード" },
      { k: "pick", from: "grave", from2: "mana", n: 99, upTo: true, may: true, to: "hand", bottom: false, tap: false, f: {}, onlyMoved: true, cond: "このターンにバトルゾーンから墓地・マナゾーンに置かれた自分のカード" },
    ];
  // アクア工作員 シャミセン（normB7 で分けた相手のぶん）
  if ((m = s.match(/^【B7:OPPDD:(\d+):(\d+)】。?$/))) {
    const st = parseBody(`カードを${m[1]}枚引いてもよい。そうしたら、自分の手札を${m[2]}枚捨てる。`); // 担当 常在2：相手の画面で、引くか相手が決める
    if (st && st.length === 2 && st.every((x) => x.k !== "manual" && x.k !== "opp")) return [{ k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: st, f: {}, tapf: null, cond: "", text: `相手も同じく：カードを${m[1]}枚引いてもよい。そうしたら、自身の手札を${m[2]}枚捨てる` }];
    return [{ k: "opp", text: `相手も同じく：カードを${m[1]}枚引いてもよい。そうしたら、自身の手札を${m[2]}枚捨てる` }];
  }
  // 「このターン、次に自分の手札に加えるシールドのカードはすべて「S・トリガー」を得る」（ピュアガゼルスター）（仮：このターンに手札に加えるシールドカードすべて）
  if (/^このターン、次に自分の手札に加えるシールドのカードはすべて「S・トリガー」を得る。?$/.test(s)) return [{ k: "strigall", until: "turn", w: "", text: "このターン、手札に加えるシールドカードすべてに「S・トリガー」を与える" }];
  // 「相手のターン中に、このクリーチャーが破壊された時、そのターン自分が手札に加えるシールドカードはすべて「S・トリガー」を得る」（純白の翼 キグナシオン）
  if (/^(?:その|この)ターン自分が手札に加えるシールドカードはすべて「S・トリガー」を得る。?$/.test(s)) return [{ k: "strigall", until: "turn", w: "", text: "このターン、手札に加えるシールドカードすべてに「S・トリガー」を与える" }];
  // ビースト・チャージ（normB7 で1つの文にしたもの）：ターンの終わりに、ブレイクした相手のシールドの数までクリーチャーを山札から手札へ
  if (/^【B7:BEAST】。?$/.test(s))
    return [
      {
        k: "fxa",
        op: "later",
        steps: [
          { k: "pick", from: "deck", n: 1, dynN: { b7: "cb" }, upTo: true, may: true, to: "hand", bottom: false, tap: false, f: { type: "クリーチャー" }, cond: "クリーチャー（このターンに自分のクリーチャーがブレイクした相手のシールド1つにつき1体・相手に見せる）", text: "ブレイクした相手のシールドの数まで、山札からクリーチャーを手札に加える" },
          { k: "shuffle" },
        ],
        text: "ターンの終わりに：ブレイクした相手のシールド1つにつき、山札からクリーチャーを1体手札に加え、山札をシャッフルする",
      },
    ];
  return null;
}

// ---------- このターンの出来事の記録（SoloPlay.jsx の place・change から） ----------
const fresh = (k) => ({ k, so: 0, sh: 0, oso: 0, osh: 0, cl: 0, ent: [], sm: [], sp: 0, dc: 0, cb: 0, lg: [], hy: 0, dw: 0, dsh: 0 });
export function b7Rec(s, key) {
  if (!s.b7T || s.b7T.k !== key) s.b7T = fresh(key);
  return s.b7T;
}
// いまの記録（読むだけ。ターンが変わっていたら空）
export const recOf = (s0, key) => (s0 && s0.b7T && s0.b7T.k === key ? s0.b7T : fresh(key));
// カードが動いた時（place の、実際に動かす直前）
export function b7Track(s, key, id, from, to, o, isCr) {
  if (from === to) return;
  const r = b7Rec(s, key);
  if (from === "shield") {
    r.so++;
    if (to === "hand") r.sh++;
  }
  if (from === "battle" && isCr) r.cl++;
  if (from === "battle" && (to === "grave" || to === "mana")) r.lg = [...r.lg, id];
  if (to === "battle" && from !== "battle" && isCr) {
    r.ent = [...r.ent, id];
    if (from === "hyper") r.hy = (r.hy || 0) + 1; // 続き12：超次元ゾーンから出た
    if (o && o.summon) r.sm = [...r.sm, id];
  }
  if (o && o.cast && from !== "use") r.sp++;
  if (from === "hand" && to === "grave" && !(o && o.cast)) r.dc++;
  if (from === "deck" && to === "hand" && !(o && o.noDraw) && s.z && s.z.deck && s.z.deck[0] === id) r.dw = (r.dw || 0) + 1; // 続き12：引いた（ベニジシ・スパイダー）
  if (from !== "shield" && to === "shield") r.si = (r.si || 0) + 1; // 全カード点検 fb：シールドゾーンに置かれた
  if (from === "deck" && to === "shield") r.dsh = (r.dsh || 0) + 1; // 続き12：山札から新しいシールドを加えた（反射の大地カプリコン）
}
// 一人回し：相手のシールドが減った時（ブレイク・効果）
export function b7OppSh(s, key, d) {
  if (!(d > 0)) return;
  const r = b7Rec(s, key);
  r.oso += d;
  r.osh += d;
}
// 自分のクリーチャーが相手のシールドをブレイクした数
export function b7Brk(s, key, n) {
  if (!(n > 0)) return;
  b7Rec(s, key).cb += n;
}
// 対戦で相手に見せる記録（相手の側の数）
export const b7Snap = (st) => (st && st.b7T ? { k: st.b7T.k, so: st.b7T.so, sh: st.b7T.sh, dc: st.b7T.dc, hy: st.b7T.hy || 0, dw: st.b7T.dw || 0, dsh: st.b7T.dsh || 0, en: (st.b7T.ent || []).length } : undefined);

// api：{ key（自分の記録の印）, oppKey（相手の記録の印）, srcZone（この能力のカードのゾーン）, vs, oppSnap, castT（「そのターン呪文を唱えた」の本体の記録で唱えていれば true）, matchFilter, cardOf(id) }
export function condB7Ok(b, s0, api) {
  const me = recOf(s0, api.key);
  if (b.zone && api.srcZone !== b.zone) return false; // 「このクリーチャーが自分の手札（墓地）にあり、」
  const os = api.vs && api.oppSnap && api.oppSnap.b7 && api.oppSnap.b7.k === api.oppKey ? api.oppSnap.b7 : null;
  const opSo = api.vs ? (os ? os.so || 0 : 0) : me.oso;
  const opSh = api.vs ? (os ? os.sh || 0 : 0) : me.osh;
  switch (b.k) {
    case "shOut":
      return me.so + opSo >= b.n;
    case "shHand":
      return me.sh + opSh >= b.n;
    case "ent":
      return me.ent.length >= b.n;
    case "crLeft":
      return me.cl >= b.n;
    case "atkN":
      return (s0.atkL || []).length >= b.n;
    case "cb":
      return (me.cb || 0) >= b.n; // 並列 D
    case "castSum":
      return (me.sp > 0 || !!api.castT) && me.sm.length > 0;
    case "oppDisc":
      // 一人回しは相手の手札がないので、満たすものとして扱う（仮：してもよい効果だけ）
      return api.vs ? !!os && (os.dc || 0) > 0 : true;
    case "oppDw":
      return api.vs ? !!os && (os.dw || 0) >= b.n : false;
    case "oppDsh":
      return api.vs ? !!os && (os.dsh || 0) >= b.n : false;
    case "oppEn":
      return api.vs ? !!os && (os.en || 0) >= b.n : false;
    case "entName":
      return me.ent.some((id) => s0.cards[id] && String(s0.cards[id].n || "").includes(b.name)); // 続き12：このターン、その名前のクリーチャーが出ていた
    case "oppHy":
      return api.vs ? !!os && (os.hy || 0) > 0 : false; // 続き12：一人回しは相手がいないので出ていない
    case "graveSum": {
      // すべての墓地のカードの合計（相手の墓地は対戦でだけ数える）
      const og = api.vs && api.oppSnap && Array.isArray(api.oppSnap.grave) ? api.oppSnap.grave.length : 0;
      return (s0.z.grave || []).length + og >= b.n;
    }
    case "sum": {
      const f = parseFilter(b.w);
      return me.sm.some((id) => s0.cards[id] && api.matchFilter(f, s0.cards[id].c));
    }
    default:
      return false;
  }
}
// 数える（dynN の { b7: "cb" }：このターンに自分のクリーチャーがブレイクした相手のシールドの数）
export function perB7(p, s0, api) {
  if (p.b7 === "cb") return recOf(s0, api.key).cb;
  return 0;
}

// 担当 idle-B：ポキラの「その種族のクリーチャー」に当たるか
export const b7RaceFits = (w, c) => { const f = parseFilter(`${w}のクリーチャー`); return !f.loose && matchFilter(f, c, "battle"); };
// 相手の盤面の送り（b7Rw）にある、相手の「このターン、〜のクリーチャーが破壊される時、かわりに手札に戻す」が、自分のクリーチャーに効くか
export function b7OppRepl(rw, card, from, to, isCr) {
  if (!rw || !rw.length || from !== "battle" || to !== "grave" || !isCr || !card || !card.c) return null;
  const r = rw.find((x) => x.kind === "raceHand" && b7RaceFits(x.w, card.c));
  return r ? { to: "hand", tap: false, msg: `相手の《${r.by}》の効果で、《${card.n}》は墓地に置くかわりに手札へ` } : null;
}

// ---------- このターンの間の置換（place から） ----------
// 返す値：null（置換なし）／{ to, tap, msg }（かわりに別のゾーンへ）／{ stay: true, msg }（バトルゾーンにとどまる）
export function b7Repl(s, key, id, from, to, o, isCr) {
  if ((o && o.b7r) || !s.b7R || !s.b7R.length) return null;
  const card = s.cards[id];
  for (const r of s.b7R) {
    if (r.k !== key) continue;
    if (r.kind === "crMana" && from === "battle" && to === "grave" && isCr) return { to: "mana", tap: false, msg: `《${r.by}》の効果で、《${card.n}》は墓地に置くかわりにマナゾーンへ` };
    if (r.kind === "hbMana" && to === "grave" && (from === "hand" || from === "battle")) return { to: "mana", tap: false, msg: `《${r.by}》の効果で、${from === "hand" ? `《${card.n}》（手札）` : `《${card.n}》`}は墓地に置くかわりにマナゾーンへ` }; // 担当 idle-B：エシャロット
    if (r.kind === "raceHand" && from === "battle" && to === "grave" && isCr && card && card.c && b7RaceFits(r.w, card.c)) return { to: "hand", tap: false, msg: `《${r.by}》の効果で、《${card.n}》は墓地に置くかわりに手札へ` }; // 担当 idle-B：ポキラ
    if (r.kind === "stay" && from === "battle" && to === "grave" && isCr) return { stay: true, msg: `《${r.by}》の効果で、《${card.n}》は破壊されるかわりにバトルゾーンにとどまる` };
    if (r.kind === "allMana" && to === "grave" && from !== "grave" && id !== r.ex) {
      const hid = from === "deck" || from === "hand" || (from === "shield" && !card.up) || from === "look";
      return { to: "mana", tap: true, msg: `《${r.by}》の効果で、${hid ? "カード" : `《${card.n}》`}は墓地に置くかわりにタップしてマナゾーンへ` };
    }
  }
  return null;
}

// ---------- 手順の実行（runStep から） ----------
// api：{ s0, cur, src, key, change, place, flash, setMoved, matchFilter, isCreature }
export function fxb7Run(x, api) {
  const s0 = api.s0;
  const me = recOf(s0, api.key);
  switch (x.op) {
    case "repl": {
      const by = (s0.cards[x.src] && s0.cards[x.src].n) || "効果";
      api.change(`効果：${x.text}`, (s) => {
        s.b7R = [...(s.b7R || []).filter((r) => r.k === api.key), { k: api.key, kind: x.kind, by, ex: x.src, ...(x.w ? { w: x.w } : {}) }];
      });
      return [];
    }
    case "entRet": {
      const f = parseFilter(x.w);
      const ids = me.ent.filter((id) => s0.z.battle.includes(id) && s0.cards[id].up !== false && api.matchFilter(f, s0.cards[id].c, "battle") && !(x.noEvo && /進化/.test((s0.cards[id].c && s0.cards[id].c.t) || "")));
      if (!ids.length) return api.flash(`${x.text}：戻すカードはありません`, 3000), [];
      api.change(`効果：${ids.map((id) => nm(s0, id)).join("")}を手札に戻す（このターンに出したもの）`, (s) => ids.forEach((id) => api.place(s, id, "hand")));
      return [];
    }
    case "leftGM": {
      const ids = me.lg.filter((id) => s0.z.grave.includes(id) || s0.z.mana.includes(id));
      api.setMoved(ids);
      if (!ids.length) api.flash(`${x.text}はありません`, 3000);
      return [];
    }
    case "lookSh": {
      const ids = s0.z.look.slice(0, 1);
      if (!ids.length) return [];
      // 裏向きのままなら名前を出さない（表向きにしたカードはお互いに見える）
      api.change(`効果：見たカード${x.up ? `《${s0.cards[ids[0]].n}》を表向きにして` : "を裏向きのまま"}新しいシールドにする`, (s) => {
        ids.forEach((id) => api.place(s, id, "shield", { faceUp: !!x.up }));
        if (!s.z.look.length) s.lookFrom = null;
      });
      return [];
    }
    default:
      return [];
  }
}
