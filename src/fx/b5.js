// 追加の読み取り（担当 b・4回目）：書き方のゆれを本体が読める形に直す（normB5）・本体にない文を手順にする（extra_b5）
// effects.js の cleanText の最後に normB5 を、parseSentence の追加ルールに extra_b5 を通す。
// 新しい手順 { k: "fxb5", op, text } は SoloPlay.jsx の runStep から fxb5Run で処理する（一人回し・対戦）
// 数（per / dynN）の { b5: 種類 } は SoloPlay.jsx の perCount から perB5 で数える
import { parseBody } from "../effects.js";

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
  return null;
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
        s.z.shield = s.z.shield.map((id) => (id === h ? d : id));
        s.z.deck = [h, ...s.z.deck.slice(1)];
        s.cards[d] = { ...s.cards[d], up: false, tap: false };
        s.cards[h] = { ...s.cards[h], up: false, tap: false };
      });
      return [];
    }
    default:
      api.flash(`${x.text || "効果"}：手で処理してください`, 3000);
      return [];
  }
}
