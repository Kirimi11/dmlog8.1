// 追加の読み取り（担当 b・4回目）：書き方のゆれを本体が読める形に直す（normB5）・本体にない文を手順にする（extra_b5）
// effects.js の cleanText の最後に normB5 を、parseSentence の追加ルールに extra_b5 を通す。
// 新しい手順 { k: "fxb5", op, text } は SoloPlay.jsx の runStep から fxb5Run で処理する（一人回し・対戦）
// 数（per / dynN）の { b5: 種類 } は SoloPlay.jsx の perCount から perB5 で数える
import { parseBody, parseFilter } from "../effects.js";

let gidB5 = 960000; // 条件（ask）・ガチンコ・ジャッジの手順のグループの番号（effects.js・b3・b4 と重ならないように大きい数から）
const okSteps = (st) => Array.isArray(st) && st.length && !st.some((y) => y.k === "manual" || y.k === "opp" || y.memo);
const body = (t) => parseBody(t.endsWith("。") ? t : t + "。") || [];

// ---------- 言い回しの違いをそろえる（cleanText の最後） ----------
export function normB5(t) {
  return (
    String(t || "")
      // 「このカードが離れた時、下にあったクリーチャーをアンタップする」（スター進化：シューマッハ.Star・ドラギリア.Star）→ 担当 e の「その下にあったクリーチャーをアンタップする」
      .replace(/(離れた時、)下にあったクリーチャーをアンタップする。/g, "$1その下にあったクリーチャーをアンタップする。")
      // 「プレイヤー1人につき、自分はカードを1枚引く」（魔力妖精バーベナ）：2人対戦なので2枚
      .replace(/プレイヤー1人につき、自分はカードを1枚引く。/g, "カードを2枚引く。")
      // 「相手のクリーチャーを1体選ぶ。その後、自分のクリーチャーを1体選んでもよい。それらを持ち主の手札に戻す。」（魔法学校 パクスクウガ）
      .replace(/相手のクリーチャーを1体選ぶ。その後、自分のクリーチャーを1体選んでもよい。それらを持ち主の手札に戻す。/g, "相手のクリーチャーを1体選び、持ち主の手札に戻す。その後、自分のクリーチャーを1体選び、持ち主の手札に戻してもよい。")
      // 「光と水と自然の、コスト5以下のクリーチャーを最大1体ずつ、自分の手札から出してもよい」（竜社長 ゴルファウンデーション）：文明ごとに1体ずつ選ぶ
      .replace(/((?:光|水|闇|火|自然)(?:と(?:光|水|闇|火|自然))+)の、(コスト\d+以下の)クリーチャーを最大1体ずつ、自分の手札から出してもよい。/g, (m, cs, co) =>
        cs
          .split("と")
          .map((v) => `${v}の${co}クリーチャーを1体、自分の手札から出してもよい。`)
          .join("")
      )
      // 「それがドラゴンであれば、このターンの後、もう一度自分のターンを繰り返す」（奇跡の覚醒者ファイナル・ストーム XX NEX）→ 本体の「このターンの後に自分のターンを追加する」
      .replace(/(それが[^、。\n]+?)であれば、このターンの後、もう一度自分のターンを繰り返す。/g, "$1なら、このターンの後に自分のターンを追加する。")
      // 「（行頭）攻撃する時、またはバトルに勝った時、X」（超天星ライゾウ「灼」）→ 攻撃する時とバトルに勝った時の2行に分ける
      .replace(/(^|\n)(\s*)攻撃する時、またはバトルに勝った時、([^\n]+)/g, "$1$2このクリーチャーが攻撃する時、$3\n$2このクリーチャーがバトルに勝った時、$3")
      // 「バトルゾーンにある、〜を2枚まで選ぶ。それらを持ち主のマナゾーンにタップして置く。」（インフェル星樹）→ 1文にする
      .replace(/(バトルゾーンにある、?[^、。\n]+?)を(\d+)(枚|体)(まで)?選ぶ。それらを持ち主の(マナゾーン|手札|墓地)に(タップして)?(置く|戻す)。/g, "$1を$2$3$4選び、持ち主の$5に$6$7。")
      // 「コスト1のクリーチャー、コスト2のクリーチャー、コスト3のクリーチャーをそれぞれ1体ずつ、自分の墓地からバトルゾーンに出す」（暗黒皇女アンドゥ・トロワ）→ 1体ずつの文に分ける
      .replace(/((?:コスト\d+のクリーチャー、)+コスト\d+のクリーチャー)をそれぞれ1体ずつ、自分の(墓地|手札|マナゾーン)からバトルゾーンに出(す|してもよい)。/g, (m0, list, z, e) =>
        list
          .split("、")
          .map((w) => `${w}を1体、自分の${z}からバトルゾーンに出${e}。`)
          .join("")
      )
      // 「その中から、選んだ名前を持つカードをすべて手札に加え、残りを自分の墓地に置く」（原罪の悪魔龍 グルデムボウ）→ extra_b5 で読む書き方（選んだ名前のカードは手で選ぶ）
      .replace(/その中から、?選んだ名前を持つカードをすべて手札に加え、残りを(?:自分の)?墓地に置く。/g, "見せたカードのうち、選んだ名前を持つカードをすべて手札に加え、残りを墓地に置く。")
      // 見たシールドと山札の上の入れ替え（夜に吹くシト・シャンデレラ・ボーイ・巡霊者カルチア）→ 「見たシールドと、自分の山札の上から1枚目を入れ替えてもよい。」
      .replace(/(シールド(?:カード|・カード)?を1枚見る。)(?:そのカードと、自分の山札の上から1枚目を入れ替えてもよい|そのカードを、自分の山札の上から1枚目と入れ替えてもよい)。/g, "$1見たシールドと、自分の山札の上から1枚目を入れ替えてもよい。")
      // 「自分が負けるか中止するまで、相手とガチンコ・ジャッジする」（アクア・PTA・華麗の超人）→ extra_b5 で読む書き方（「相手」があると相手への効果になるので）
      .replace(/自分が負けるか中止するまで、相手とガチンコ・ジャッジする。/g, "自分が負けるか中止するまで、ガチンコ・ジャッジする。")
      // 続く「その後、こうして自分が（ガチンコ・ジャッジに）勝った数（回数）、〜」→ extra_b5 で数を「勝った数」にする
      .replace(/(自分が負けるか中止するまで、ガチンコ・ジャッジする。)その後、こうして自分が(?:ガチンコ・ジャッジに)?勝った(?:数|回数)、/g, "$1ガチンコ・ジャッジに勝った数だけ、")
      .replace(/(自分のシールドを1枚見る。)その後、自分の山札から1枚目を、裏向きのままシールドに加えてもよい。そうした場合、見たシールドを山札の一番上に置く。/g, "$1見たシールドと、自分の山札の上から1枚目を入れ替えてもよい。")
  );
}

// ---------- 本体で「手で処理」になった文 ----------
export function extra_b5(s0, ctx) {
  const s = String(s0 || "").trim();
  const prev = ctx && Array.isArray(ctx.steps) && ctx.steps.length ? ctx.steps[ctx.steps.length - 1] : null;
  let m;
  // 「見たシールドと、自分の山札の上から1枚目を入れ替えてもよい」（normB5 で直した文）：直前にシールドを見ているときだけ
  if (/^見たシールドと、自分の山札の上から1枚目を入れ替えてもよい。?$/.test(s) && prev && prev.k === "pick" && prev.from === "shield" && prev.to === "view") {
    const g = ++gidB5;
    return [
      { k: "ask", neg: false, text: "見たシールドと山札の上から1枚目を入れ替える", g },
      { k: "fxb5", op: "swapTop", text: "見たシールドと山札の上から1枚目を入れ替える（シールドは裏向きのまま）", ig: g },
    ];
  }
  // 「カードを1枚引くか、バトルゾーンにあるクリーチャーを1体選び、持ち主の手札に戻してもよい」（絶超合金 ロビンフッド）：どちらか1つ（しなくてもよい）
  if ((m = s.match(/^カードを(\d+)枚引くか、(バトルゾーンにある(?:クリーチャー|相手のクリーチャー)を\d体選び、持ち主の手札に戻)してもよい。?$/))) {
    const a = body(`カードを${m[1]}枚引く。`);
    const b = body(`${m[2]}す。`).map((y) => ({ ...y, may: false }));
    if (okSteps(a) && okSteps(b))
      return [{ k: "modes", n: 1, rep: false, text: "どちらか1つを選ぶ（しないときは「選ばない」）", options: [{ text: `カードを${m[1]}枚引く`, steps: a }, { text: m[2].replace(/^バトルゾーンにある/, "") + "す", steps: b }] }];
  }
  // 「コストが異なる自分のクリーチャー1体につき、カードを1枚引く」（♪友のため ケローラたちが オペレーション）
  if ((m = s.match(/^コストが異なる自分のクリーチャー1体につき、カードを(\d+)枚引く。?$/))) return [{ k: "draw", n: +m[1], may: false, upTo: false, per: { b5: "costs" }, b5label: `コストが異なる自分のクリーチャー1体につき、カードを${m[1]}枚引く` }];
  // 「カードを5枚引き、その後、相手のシールドの数と同じ枚数、自分の手札を捨てる」（海帝 ダイソン）
  if ((m = s.match(/^カードを(\d+)枚引き、その後、相手のシールドの数と同じ枚数、自分の手札を捨てる。?$/)))
    return [
      { k: "draw", n: +m[1], may: false, upTo: false },
      { k: "pick", from: "hand", n: 1, dynN: { b5: "oppShield" }, upTo: false, may: false, to: "grave", f: {}, cond: "捨てる手札（相手のシールドの数と同じ枚数）" },
    ];
  // 「自分が負けるか中止するまで、相手とガチンコ・ジャッジする」（アクア・PTA・華麗の超人）：勝つたびにもう一度（やめてもよい）。勝った数を覚える
  if (/^自分が負けるか中止するまで、ガチンコ・ジャッジする。?$/.test(s)) {
    const g = ++gidB5;
    const gl = ++gidB5;
    return [{ k: "gachi", g, gl, power: false, may: true, b5loop: true, text: "相手とガチンコ・ジャッジする（負けるか、やめるまでくり返す。勝った数を数える）" }];
  }
  // 「ガチンコ・ジャッジに勝った数だけ、〜」（normB5 で直した文）：直前のくり返すガチンコ・ジャッジで勝った数
  // 「カードを1枚引いてもよい」（アクア・PTA）・「自分の山札の上から1枚をマナゾーンに置いてもよい」（華麗の超人）・「〜を1体、自分の手札からバトルゾーンに出してもよい」（真実の名 タイガー・レジェンド）
  if ((m = s.match(/^ガチンコ・ジャッジに勝った数だけ、(.+)$/)) && ctx && Array.isArray(ctx.steps) && ctx.steps.some((y) => y.k === "gachi" && y.b5loop)) {
    const st = body(m[1].replace(/、自分の山札の上から1枚を/, "自分の山札の上から1枚を"));
    if (okSteps(st) && st.length === 1) {
      const y = st[0];
      const lbl = "ガチンコ・ジャッジで勝った数";
      if (y.k === "draw" && y.n === 1 && !y.per) return [{ ...y, per: { b5: "gwins" }, b5label: `${lbl}、カードを引く` }];
      if (y.k === "top" && y.n === 1 && !y.per) return [{ ...y, per: { b5: "gwins" }, b5label: `${lbl}、山札の上から${{ mana: "マナゾーン", grave: "墓地", hand: "手札" }[y.to] || "そこ"}に置く` }];
      if (y.k === "pick" && y.n === 1 && !y.dynN && y.f && !y.f.loose) return [{ ...y, dynN: { b5: "gwins" }, upTo: true, cond: `${y.cond || ""}（${lbl}まで）` }];
    }
  }
  // 「（山札の上から1枚目を墓地に置く。）そのカードが〜であれば、〜」：直前に墓地に置いたカードが条件に合うときだけ
  // 「このクリーチャーを破壊して、そのハンター（アウトレイジ）をバトルゾーンに出す」（狩猟のガイア・エッグ・無法のレイジ・エッグ）
  // 「自分の墓地からコストを支払わずに唱えてもよい」（凰翔竜機 G・クロス・アイニー）・「それをバトルゾーンに出してもよい」（トレジャー・チャンス）
  if ((m = s.match(/^そのカードが、?(.+?)であれば、(.+)$/)) && ctx && Array.isArray(ctx.steps) && ctx.steps.some((y) => y.k === "top" && y.to === "grave" && y.n === 1)) {
    const w = m[1].replace(/^進化ではなく、エグザイルでもない/, "進化ではない、エグザイルではない");
    const f = parseFilter(w);
    if (!f.loose) {
      const g = ++gidB5;
      const head = { k: "if", c: { movedW: w, neg: false }, text: `そのカードが${w}なら`, g };
      const pg = (to, may) => ({ k: "pick", from: "grave", n: 1, upTo: false, may, to, bottom: false, tap: false, f, cond: "そのカード（いま墓地に置いたもの）", onlyMoved: true, ig: g });
      if (/^このクリーチャーを破壊して、?その[^、。]+をバトルゾーンに出す。?$/.test(m[2])) return [head, { k: "self", to: "grave", bottom: false, may: false, ig: g }, pg("battle", false)];
      if (/^自分の墓地からコストを支払わずに唱えてもよい。?$/.test(m[2]) && f.type === "呪文") return [head, pg("cast", true)];
      if (/^それをバトルゾーンに出してもよい。?$/.test(m[2])) return [head, pg("battle", true)];
    }
  }
  // 「（バトルゾーンにあるカードを1枚選び、持ち主の手札に戻す。）そのカードが自分の〜なら、それを手札からバトルゾーンに出してもよい」（チューン・アゲイン）
  if ((m = s.match(/^そのカードが自分の(.+?)なら、それを手札からバトルゾーンに出してもよい。?$/)) && prev && prev.k === "pick" && prev.from === "battle" && prev.to === "hand") {
    const f = parseFilter(m[1]);
    if (!f.loose) {
      const g = ++gidB5;
      return [
        { k: "if", c: { movedW: m[1], neg: false }, text: `そのカードが自分の${m[1]}なら`, g },
        { k: "pick", from: "hand", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f, cond: "そのカード（いま手札に戻したもの）", onlyMoved: true, ig: g },
      ];
    }
  }
  // 「（自分のシールドを1つ見る。）そのシールドカードを好きな順序で山札の一番下に置いてもよい」（飛べない翼、それは堕ちたケモノ）
  if (/^(?:そのシールドカード|見たシールド)を(?:好きな順序で)?(?:自分の)?山札の一番下に置いてもよい。?$/.test(s) && prev && prev.k === "pick" && prev.from === "shield" && prev.to === "view")
    return [{ k: "pick", from: "shield", n: prev.n || 1, upTo: true, may: true, to: "deck", bottom: true, f: {}, cond: "見たシールド", onlyMoved: true }];
  // 「（シールドを好きな枚数、山札の一番下に置く。）その後、同じ枚数のカードを山札の上から取り、裏向きのままシールドに加える」（ヴァリアブル・ポーカー）
  if (/^(?:その後、)?同じ枚数のカードを(?:自分の)?山札の上から取り、裏向きのままシールドに加える。?$/.test(s) && prev && prev.k === "pick" && prev.from === "shield" && prev.to === "deck")
    return [{ k: "top", n: 1, to: "shield", tap: false, may: false, per: { moved: true }, b5label: "山札の一番下に置いたシールドと同じ枚数、山札の上からシールドに加える" }];
  // 「（山札の上から1枚目をマナゾーンに置く。）その後、それ以下のコストを持つクリーチャーをすべて、持ち主のマナゾーンに置く」（パンプパンプ・パンツァー）
  if (/^(?:その後、)?それ以下のコストを持つクリーチャーをすべて、持ち主のマナゾーンに置く。?$/.test(s) && prev && prev.k === "top" && prev.n === 1 && prev.to === "mana") {
    const f = { type: "クリーチャー", dyn: { key: "max", cnt: ["movedCost"] } };
    return [
      { k: "all", from: "battle", to: "mana", bottom: false, tap: false, f, cond: "いまマナゾーンに置いたカード以下のコストのクリーチャー", both: true, may: false },
      { k: "oact", who: "all", zone: "battle", n: 99, may: false, to: "mana", bottom: false, f, tapf: null, cond: "クリーチャー", text: "相手のクリーチャー（いまマナゾーンに置いたカード以下のコスト）をすべてマナゾーンに置く" },
    ];
  }
  // 「（山札の上から1枚を墓地に置く。）それが進化ではないドラゴンなら、このフィールドを破壊してもよい。そうしたら、そのドラゴンを出す。」（龍世界 〜龍の降臨する地〜）
  if ((m = s.match(/^それが(.+?)なら、この(フィールド|クリーチャー|ドラゴニック・フィールド)を破壊してもよい。?$/)) && prev && prev.k === "top" && prev.to === "grave" && prev.n === 1) {
    const f = parseFilter(m[1]);
    if (!f.loose) {
      const g = ++gidB5;
      return [
        { k: "if", c: { movedW: m[1], neg: false }, text: `それが${m[1]}なら`, g },
        { k: "self", to: "grave", bottom: false, may: true, ig: g, b5f: f },
      ];
    }
  }
  if (/^そうしたら、その[^、。]{1,12}を(?:自分の墓地から)?(?:バトルゾーンに)?出す。?$/.test(s) && prev && prev.k === "self" && prev.may && prev.b5f)
    return [{ k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: prev.b5f, cond: "そのカード（いま墓地に置いたもの）", onlyMoved: true, ifPrev: true, ig: prev.ig }];
  // 「（自分のシールドをすべて墓地に置く。）その後、こうして墓地に置いたシールドと同じ数、自分の山札の上からシールド化する」（ガンナー＝パトローラー）
  // 「その後、このようにして墓地に置いたカードの枚数より1枚多く、自分の山札の上から裏向きのまま、それぞれ新しいシールドとしてシールドゾーンに置く」（黙示録、それはラグナロク）
  if ((m = s.match(/^(?:その後、)?(?:こうして|このようにして)墓地に置いた(?:シールド|カード)(?:と同じ数|の枚数より(\d+)枚多く)、自分の山札の上から(?:シールド化する|裏向きのまま、それぞれ新しいシールドとしてシールドゾーンに置く)。?$/)) && prev && prev.k === "all" && prev.from === "shield" && prev.to === "grave") {
    const add = m[1] ? +m[1] : 0;
    return [{ k: "top", n: 1, up: false, tap: false, to: "shield", may: false, per: { b5: "moved", add }, b5label: `墓地に置いたシールドの数${add ? `より${add}枚多く` : "と同じ枚数"}、山札の上からシールド化する` }];
  }
  // 「（自分の山札の上から1枚目をシールド化してもよい。）そうしたら、自分の山札の上から1枚目をそのシールドの上に裏向きで置く」（白騎士の精霊ホワイト・ウィズダム）
  if (/^そうしたら、自分の山札の上から1枚目をそのシールドの上に裏向きで置く。?$/.test(s) && prev && prev.k === "top" && prev.to === "shield" && prev.n === 1)
    return [{ k: "fxb5", op: "onShield", text: "山札の上から1枚目を、そのシールドの上に裏向きで重ねる（束は1つと数える）", ifPrev: true }];
  // 「バトルゾーンにある光以外のクリーチャーをすべて、新しいシールドとして、持ち主のシールドゾーンに裏向きにして置く」（白騎士の聖霊王 HEAVEN）
  // 「バトルゾーンにある進化でも光でもないクリーチャーをすべて、〜」（ホワイトアウト）：自分のクリーチャーと相手のクリーチャー（相手に頼む）
  if ((m = s.match(/^(?:バトルゾーンにある)?、?(.*?)クリーチャーをすべて、新しいシールドとして、?持ち主のシールドゾーンに裏向きにして置く。?$/))) {
    const w = m[1];
    const cv = "(光|水|闇|火|自然)";
    let f = null;
    let mm;
    if ((mm = w.match(new RegExp(`^${cv}(?:以外|ではない)の?$`)))) f = { notCiv: mm[1], type: "クリーチャー" };
    else if ((mm = w.match(new RegExp(`^進化でも${cv}でもない$`)))) f = { noEvo: true, notCiv: mm[1], type: "クリーチャー" };
    if (f)
      return [
        { k: "all", from: "battle", to: "shield", bottom: false, tap: false, f, cond: `${w}クリーチャー`, both: true, may: false },
        { k: "oact", who: "all", zone: "battle", n: 99, may: false, to: "shield", bottom: false, f, tapf: null, cond: `${w}クリーチャー`, text: `相手の${w}クリーチャーをすべて、新しいシールドとして裏向きでシールドゾーンに置く` },
      ];
  }
  // 「バトルゾーンにある、ドラゴンまたはフェニックスではないクリーチャーを1体選び、裏向きにして持ち主のシールドゾーンに置く」（セレスティアル・アーク）
  if ((m = s.match(/^バトルゾーンにある、?([ァ-ヴー・]+)または([ァ-ヴー・]+)ではないクリーチャーを1体選び、裏向きにして持ち主のシールドゾーンに置く。?$/)))
    return [{ k: "pick", from: "battle", n: 1, upTo: false, may: false /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, either: true, to: "shield", f: { type: "クリーチャー", notWords: [m[1], m[2]] }, cond: `${m[1]}または${m[2]}ではないクリーチャー` }];
  // 「シールドを1つ選び、持ち主のマナゾーンに置いてもよい」（緑神龍ダグラドルグランR）：自分のシールドか相手のシールドか（選ばなくてもよい）
  if (/^シールドを1つ選び、持ち主のマナゾーンに置いてもよい。?$/.test(s))
    return [
      {
        k: "modes",
        n: 1,
        rep: false,
        text: "どちらのプレイヤーのシールドをマナゾーンに置くか（置かないときは「選ばない」）",
        options: [
          { text: "自分のシールドを1つマナゾーンに置く", steps: [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "mana", f: {}, cond: "シールド" }] },
          { text: "相手のシールドを1つマナゾーンに置く", steps: [{ k: "oact", who: "me", zone: "shield", n: 1, upTo: false, may: false, to: "mana", f: {}, tapf: null, cond: "", text: "相手のシールドを1つ選び、持ち主のマナゾーンに置く。" }] },
        ],
      },
    ];
  // 「それぞれのマナゾーンからカードを1枚ずつ選び、持ち主の山札の一番上に置く」（封魔アドラク）
  if (/^それぞれのマナゾーンからカードを1枚ずつ選び、持ち主の山札の一番上に置く。?$/.test(s))
    return [
      { k: "pick", from: "mana", n: 1, upTo: false, may: false, to: "deck", bottom: false, tap: false, f: {}, cond: "自分のマナゾーンのカード（山札の一番上へ）" },
      { k: "oact", who: "me", zone: "mana", n: 1, upTo: false, may: false, to: "deck", bottom: false, f: {}, tapf: null, cond: "カード", text: "相手のマナゾーンからカードを1枚選び、持ち主の山札の一番上に置く" },
    ];
  // 「（その後、）バトルゾーンにある自分のクリーチャーを1体選んでもよい」（レーザー・ウィップ）：選ぶだけ（続く「そのクリーチャーは〜」で使う）
  // （「そうしたら、それと同じ名前の〜」「選んだ進化クリーチャーの下に」などが続くものは読めないので、「バトルゾーンにある」と書いたものだけ）
  if ((m = s.match(/^その後、バトルゾーンにある自分の([^、。]{0,20}?)クリーチャーを1体選んでもよい。?$/))) {
    const f = parseFilter(`${m[1]}クリーチャー`);
    if (!f.loose) return [{ k: "pick", from: "battle", n: 1, upTo: false, may: true, to: "sel", f, cond: `自分の${m[1]}クリーチャー` }];
  }
  // 「その後、いずれかのマナゾーンにある呪文を1枚選び、持ち主の手札に戻す」（龍素の宝剣）：自分のマナゾーンか相手のマナゾーンか
  if ((m = s.match(/^(?:その後、)?いずれかのマナゾーンにある(呪文|クリーチャー|カード)を1枚選び、持ち主の手札に戻す。?$/))) {
    const f = m[1] === "カード" ? {} : { type: m[1] };
    return [
      {
        k: "modes",
        n: 1,
        rep: false,
        text: `どちらのマナゾーンの${m[1]}を手札に戻すか（${m[1]}がなければ「選ばない」）`,
        options: [
          { text: `自分のマナゾーンの${m[1]}を1枚、手札に戻す`, steps: [{ k: "pick", from: "mana", n: 1, upTo: false, may: false, to: "hand", tap: false, f, cond: m[1] }] },
          { text: `相手のマナゾーンの${m[1]}を1枚、持ち主の手札に戻す`, steps: [{ k: "oact", who: "me", zone: "mana", n: 1, upTo: false, may: false, to: "hand", f, tapf: null, cond: m[1], text: `相手のマナゾーンにある${m[1]}を1枚選び、持ち主の手札に戻す` }] },
        ],
      },
    ];
  }
  // 「カード名を1つ選んで言う」：選んだ名前はアプリでは覚えないので、メモを出して続ける（その名前のカードかどうかは、続く手順で手で選ぶ）
  if (/^カード(?:名|の名前)を(?:1つ|ひとつ)?選んで言う。?$/.test(s)) return [{ k: "modes", declName: true, n: 1, text: "カード名を1つ選んで言う（自分のカードの名前から）", options: [{ text: "（名前を選ぶ）", steps: [] }] }];
  // 「カードの名前を1つ選び、自分の山札の上から4枚を表向きにしてもよい」（深淵歌姫 ウタゴエ＝クライネ）
  if ((m = s.match(/^カード(?:名|の名前)を(?:1つ|ひとつ)選び、自分の山札の上から(\d+)枚を表向きにしてもよい。?$/)))
    return [{ k: "modes", declName: true, n: 1, text: "カード名を1つ選んで言う（自分のカードの名前から）", options: [{ text: "（名前を選ぶ）", steps: [] }] }, { k: "look", n: +m[1], may: true, open: true }];
  // 「その中から選んだ名前を持つカードをすべて手札に加え、残りを墓地に置く」：選んだ名前のカードは手で選ぶ
  if (/^見せたカードのうち、選んだ名前を持つカードをすべて手札に加え、残りを墓地に置く。?$/.test(s) && prev && prev.k === "look")
    return [
      { k: "pick", from: "look", n: 99, upTo: true, may: true, to: "hand", tap: false, f: { memoName: true }, cond: "選んだ名前のカード（すべて選ぶ）" },
      { k: "rest", to: "grave", bottom: false, shuffle: false, ordered: false },
    ];
  // 「（自分のシールドを1枚見る。）そのシールドの中に選んだカードがあれば、相手に見せ、そのシールドを手札に加えてもよい」（神託の精霊アルメリック）：選んだ名前のカードかは手で決める
  if (/^そのシールドの中に選んだカードがあれば、相手に見せ、そのシールドを手札に加えてもよい。?$/.test(s) && prev && prev.k === "pick" && prev.from === "shield" && prev.to === "view")
    return [{ k: "pick", from: "shield", n: 1, upTo: true, may: true, to: "hand", f: {}, cond: "見たシールド（選んだ名前のカードなら、相手に見せて手札に）", onlyMoved: true }];
  return null;
}

// ---------- 各ターン、はじめてカードが自分のシールドゾーンに置かれた時（SoloPlay.jsx の shieldCheck から） ----------
// 「カードを1枚引く」（「機械の番犬」）・「自分の山札の上から1枚目を裏向きのまま、そのシールドの下に置いてもよい」（「慈愛の衛生姫」）
// → [{ text, steps }]（steps の that は置かれたシールド。SoloPlay が入れる）
export function shieldOnceB5(card) {
  const out = [];
  if (!card) return out;
  for (const f0 of [card, ...(card.b || [])]) {
    if (!f0 || !f0.e || !/クリーチャー|タマシード|フィールド|城/.test(f0.t || "")) continue;
    for (const l0 of String(f0.e).normalize("NFKC").split("\n")) {
      const l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").trim();
      const m = l.match(/^各ターン、(?:はじめて|初めて)カードが自分のシールドゾーンに置かれた時、(.+)$/);
      if (!m) continue;
      if (/^自分の山札の上から1枚目を裏向きのまま、そのシールドの下に置いてもよい。?$/.test(m[1])) {
        const g = ++gidB5;
        out.push({ text: l, steps: [{ k: "ask", neg: false, text: "山札の上から1枚目を、置かれたシールドの下に裏向きで置く", g }, { k: "fxb5", op: "underShield", text: "山札の上から1枚目を、置かれたシールドの下に裏向きで置く", ig: g }] });
        continue;
      }
      const st = body(m[1]);
      if (okSteps(st) && !/その|それ/.test(m[1])) out.push({ text: l, steps: st });
    }
  }
  return out;
}

// ---------- バトルゾーンから自分のマナゾーンにカードが置かれた時（SoloPlay.jsx の scCheck から） ----------
// 「バトルゾーンから自分のマナゾーンにカードが置かれた時、カードを1枚引く」（インフェル星樹）→ [{ text, steps }]（置かれたカード1枚ごと）
export function manaFromBattleB5(card) {
  const out = [];
  if (!card) return out;
  for (const f0 of [card, ...(card.b || [])]) {
    if (!f0 || !f0.e || !/クリーチャー|タマシード|フィールド/.test(f0.t || "")) continue;
    for (const l0 of String(f0.e).normalize("NFKC").split("\n")) {
      const l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").trim();
      const m = l.match(/^バトルゾーンから自分のマナゾーンにカードが置かれた時、(.+)$/);
      if (!m || /その|それ/.test(m[1])) continue;
      const st = body(m[1]);
      if (okSteps(st)) out.push({ text: l, steps: st });
    }
  }
  return out;
}

// ---------- 数（SoloPlay.jsx の perCount から） ----------
// api: { vs, oppSnap, isCreature, costOf }
export function perB5(p, s0, cur, api) {
  switch (p.b5) {
    case "costs":
      // コストが異なる自分のクリーチャーの数（コストの種類の数）
      return new Set(s0.z.battle.filter((id) => s0.cards[id].up !== false && s0.cards[id].c && api.isCreature(s0.cards[id].c)).map((id) => api.costOf(s0.cards[id].c) || 0)).size;
    case "oppShield":
      // 相手のシールドの数（対戦は相手の盤面、一人回しは相手のシールドの数）
      return api.vs ? (api.oppSnap && Array.isArray(api.oppSnap.shield) ? api.oppSnap.shield.length : 0) : s0.opp || 0;
    case "moved":
      // こうして動かしたカードの数（＋add）
      return ((cur && cur.moved) || []).length + (p.add || 0);
    case "gwins":
      return (cur && cur.b5w) || 0;
    default:
      return 1;
  }
}

// ---------- くり返すガチンコ・ジャッジ（SoloPlay.jsx の gachiDone から） ----------
// 勝ったら勝った数を足して、同じ手順をもう一度（again）。負けたら終わり
export function gachiLoopB5(x, win, cur) {
  const w = (cur.b5w || 0) + (win ? 1 : 0);
  return { cur: { ...cur, b5w: w, gmy: null }, again: !!win, wins: w };
}

// ---------- 手順の処理（SoloPlay.jsx の runStep から） ----------
// api: { s0, cur（処理中の効果）, vs, change, flash }
export function fxb5Run(x, api) {
  const s0 = api.s0;
  switch (x.op) {
    case "swapTop": {
      // 見たシールド（cur.moved）と山札の上から1枚目を入れ替える（どちらも裏向き）
      const h = ((api.cur && api.cur.moved) || []).find((id) => s0.z.shield.includes(id));
      const d = s0.z.deck[0];
      if (h == null || d == null) return api.flash(`${x.text}：${h == null ? "見たシールドがない" : "山札がない"}ので、入れ替えません`, 3000), [];
      if ((s0.cards[h].under || []).length) return api.flash(`${x.text}：見たシールドが束になっているので、手で処理してください`, 3500), [];
      api.change("効果：見たシールドと山札の上から1枚目を入れ替える", (s) => {
        s.shSw = [d, h];
        s.z.shield = s.z.shield.map((id) => (id === h ? d : id));
        s.z.deck = [h, ...s.z.deck.slice(1)];
        s.cards[d] = { ...s.cards[d], up: false, tap: false };
        s.cards[h] = { ...s.cards[h], up: false, tap: false };
      });
      return [];
    }
    case "onShield": {
      // いまシールド化したカード（cur.moved）の上に、山札の上から1枚目を裏向きで重ねる
      const t = ((api.cur && api.cur.moved) || []).find((id) => s0.z.shield.includes(id));
      const d = s0.z.deck[0];
      if (t == null || d == null) return api.flash(`${x.text}：${d == null ? "山札がない" : "そのシールドがない"}ので、置きません`, 3000), [];
      api.change("効果：山札の上から1枚目を、そのシールドの上に裏向きで重ねる", (s) => api.stackOnShield(s, d, t, "top", false));
      return [];
    }
    case "underShield": {
      // 置かれたシールド（x.that）の下に、山札の上から1枚目を裏向きで置く（束にする）
      const t = x.that;
      const d = s0.z.deck[0];
      if (t == null || !s0.z.shield.includes(t) || d == null) return api.flash(`${x.text}：${d == null ? "山札がない" : "そのシールドがない"}ので、置きません`, 3000), [];
      api.change("効果：山札の上から1枚目を、置かれたシールドの下に裏向きで置く", (s) => api.stackOnShield(s, d, t, "under", false));
      return [];
    }
    default:
      api.flash(`${x.text || "効果"}：手で処理してください`, 3000);
      return [];
  }
}
