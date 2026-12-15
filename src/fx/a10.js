// 追加の文の読み取り（担当 a・10回目）
// normA10：cleanText の最後のほうで、読める書き方に言いかえる（何文にもまたがる効果は【A10:〜】の印にまとめる）
// extra_a10：本体で「手で処理」になった文を手順にする（effects.js の parseSentence の最後の読み取りから呼ぶ）
// 一人回し・対戦で使う新しい印（SoloPlay.jsx）：
//   pick の difName（名前の異なるカードだけを選べる）・sumMax（コストの合計の上限。前からある）
//   until の difName（名前の異なるカードだけを数える）
//   all / pick の wasU（このクリーチャーの下にあったカードだけ：離れた時に下にあったカードを覚えておく wasU）
//   f.srcCiv（このクリーチャーと同じ文明を持つ）・f.orWord（文明の条件に合わなくても、この言葉の種族などなら合う）
//   fxa later の dt（何ターン後の自分のターンの終わりか。1＝次の自分のターン＝追加したターン）

const gid = () => 10.1e8 + Math.floor(Math.random() * 1e6);
const CIVS = ["光", "水", "闇", "火", "自然"];

// 「闇または火の」「闇、火、またはナイト」→ 文明と種族の言葉
const civWords = (s) => {
  const parts = String(s || "")
    .replace(/の$/, "")
    .split(/、または|、|または/)
    .map((x) => x.trim())
    .filter(Boolean);
  const civ = parts.filter((x) => CIVS.includes(x));
  const words = parts.filter((x) => !CIVS.includes(x));
  if (words.length > 1) return null;
  const f = { type: "呪文" };
  if (civ.length) f.civ = civ;
  if (words.length) {
    if (civ.length) f.orWord = words[0];
    else f.word = words[0];
  }
  return f;
};

// ---------- 言いかえ ----------
export function normA10(t) {
  let s = String(t || "");
  // 下にあったカード（破壊された時・離れた時）
  s = s.replace(/このクリーチャーが破壊された時、このクリーチャーの下にあったクリーチャーをすべて、墓地からバトルゾーンに出してもよい。/g, "このクリーチャーが破壊された時、【A10:WASU:BATTLE:クリーチャー:MAY】。");
  s = s.replace(/このクリーチャーが破壊された時、下にあったカードをすべて墓地から手札に戻す。/g, "このクリーチャーが破壊された時、【A10:WASU:HAND:】。");
  s = s.replace(/このクリーチャーが破壊された時、その下に重ねてあった進化ではないドラゴンをすべてバトルゾーンに出す。/g, "このクリーチャーが破壊された時、【A10:WASU:BATTLE:進化ではないドラゴン】。");
  s = s.replace(/このクリーチャーが破壊された時、その下にある進化ではないクリーチャーをすべてバトルゾーンに出す。/g, "このクリーチャーが破壊された時、【A10:WASU:BATTLE:進化ではないクリーチャー】。");
  s = s.replace(/このクリーチャーが破壊された時、このクリーチャーの下にあったファンキー・ナイトメアをすべて、自分の墓地からバトルゾーンに出す。/g, "このクリーチャーが破壊された時、【A10:WASU:BATTLE:ファンキー・ナイトメア】。");
  s = s.replace(/このクリーチャーが離れた時、下にあったカードをすべて手札に加える。/g, "このクリーチャーが離れた時、【A10:WASU:HANDANY:】。");
  // ARC REALITY COMPLEX
  s = s.replace(/カードが(\d+)枚以上これの下にあれば、下にあるカードをすべて手札に戻してもよい。/g, "このクリーチャーの下にカードが$1枚以上重ねてあれば、このクリーチャーの下にあるカードをすべて手札に戻してもよい。");
  // 勝熱百覇 モモキングReVo：1文を3文に分ける
  s = s.replace(/自分の山札の上から2枚をマナゾーンに置き、自分のマナゾーンから3枚まで手札に戻し、自分のマナゾーンのカードをすべてアンタップする。/g, "自分の山札の上から2枚をマナゾーンに置く。その後、自分のマナゾーンからカードを3枚まで手札に戻す。その後、自分のマナゾーンのカードをすべてアンタップする。");
  // 英知メフィスター：「自分の次のターンのはじめまで〜を得、このターンの終わりに〜」を2文に
  s = s.replace(/そうした場合、自分の次のターンのはじめまで、バトルゾーンにある自分のクリーチャーはすべて「ブロッカー」を得、このターンの終わりにバトルゾーンにある自分のクリーチャーをすべてアンタップする。/g, "【A10:MEPHI】。");
  // 神歌の歌姫 キリコ・アンプラウド
  s = s.replace(/その後、山札の上から進化でない、名前の異なるクリーチャーを3枚バトルゾーンに出す。その後、山札をシャッフルする。/g, "【A10:KIRIKO】。");
  // サイバー・K・ウォズレック
  s = s.replace(/コスト3以下の呪文を合計2枚まで、両プレイヤーの墓地から選ぶ。それらをコストを支払わずに唱え、その後、持ち主の山札の下に置く。/g, "【A10:WOZ】。");
  // 邪神C・ロマノフ：「〜唱え、その後その呪文を〜」を2文に
  s = s.replace(/そうした場合、このクリーチャーと同じ文明を少なくともひとつ持つコスト(\d+)以下の呪文を1枚、コストを支払わずに自分の墓地から唱え、その後その呪文を自分の山札の一番下に置く。/g, "【A10:CROMA:$1】。");
  return s;
}

// ---------- 文の読み取り ----------
export function extra_a10(s0) {
  const s = String(s0 || "").trim().replace(/[。.]$/, "");
  let m;

  // 墓地の呪文を、コストの合計が N 以下になるように選んで唱える（暗黒皇グレイテスト・シーザー・暗黒邪眼皇ロマノフ・シーザー・暗黒破壊皇インフェルノ・シーザー）
  if ((m = s.match(/^(そうしたら、|そうした場合、)?自分の墓地(?:にある|から)(.+?)呪文を、?コストの合計が(\d+)以下になるように(?:好きな枚数)?選び、コストを支払わずに唱え(てもよい|る)$/))) {
    const f = civWords(m[2]);
    if (f) {
      const may = m[4] === "てもよい";
      return [{ k: "pick", from: "grave", n: 99, upTo: true, may, to: "cast", f, sumMax: +m[3], cond: `${m[2]}呪文（コストの合計${m[3]}以下）`, ...(m[1] ? { ifPrev: true } : {}) }];
    }
  }
  // 「こうして唱えた呪文は、墓地のかわりに山札の下に置く」
  if (/^こうして唱えた呪文は、墓地のかわりに(?:自分の)?山札の(?:一番)?下に置く$/.test(s)) return [{ k: "spellto", to: "deck", bottom: true, target: "it", now: true, text: "こうして唱えた呪文を、墓地のかわりに山札の下に置く" }];

  // 煉獄邪神M・R・C・ロマノフ：こうして墓地に置いたカード1枚につき、名前の異なる呪文を1枚ずつ唱える
  if ((m = s.match(/^(そうしたら、|そうした場合、)?こうして墓地に置いたカード1枚につき、自分の墓地から名前の異なる、コスト(\d+)以下の(.+?)呪文を1枚、コストを支払わずに唱える$/))) {
    const f = civWords(m[3]);
    if (f)
      return [{ k: "pick", from: "grave", n: 1, dynN: { moved: { loose: true } }, upTo: false, may: false, to: "cast", difName: true, f: { ...f, max: +m[2] }, cond: `名前の異なる、コスト${m[2]}以下の${m[3]}呪文`, ...(m[1] ? { ifPrev: true } : {}) }];
  }

  // 邪神C・ロマノフ
  if ((m = s.match(/^【A10:CROMA:(\d+)】$/)))
    return [
      { k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "cast", f: { type: "呪文", max: +m[1], srcCiv: true }, cond: `このクリーチャーと同じ文明を持つコスト${m[1]}以下の呪文`, ifPrev: true },
      { k: "spellto", to: "deck", bottom: true, target: "it", now: true, text: "その呪文を自分の山札の一番下に置く", ifPrev: true },
    ];

  // サイバー・K・ウォズレック：自分の墓地の分は自動。相手の墓地から選ぶ分は手で
  if (s === "【A10:WOZ】")
    return [
      { k: "note", text: "コスト3以下の呪文を、両プレイヤーの墓地から合計2枚まで選ぶ。相手の墓地から選ぶ分は手で処理する（ここでは自分の墓地から選ぶ）" },
      { k: "pick", from: "grave", n: 2, upTo: true, may: false, to: "cast", f: { type: "呪文", max: 3 }, cond: "コスト3以下の呪文（相手の墓地から選んだ分を引いた枚数まで）" },
      { k: "spellto", to: "deck", bottom: true, target: "it", now: true, text: "唱えた呪文を持ち主の山札の下に置く" },
    ];

  // 下にあったカード
  if ((m = s.match(/^【A10:WASU:(BATTLE|HAND|HANDANY):([^:】]*)(:MAY)?】$/))) {
    const what = m[2];
    const f = what === "進化ではないドラゴン" ? { noEvo: true, word: "ドラゴン" } : what === "進化ではないクリーチャー" ? { noEvo: true, type: "クリーチャー" } : what === "クリーチャー" ? { type: "クリーチャー" } : what ? { word: what } : {};
    if (m[1] === "BATTLE") {
      const st = { k: "all", from: "grave", to: "battle", bottom: false, tap: false, may: false, etb: true, wasU: true, f, cond: `下にあった${what || "カード"}` };
      if (!m[3]) return [st];
      const g = gid();
      return [{ k: "ask", neg: false, text: `このクリーチャーの下にあった${what}をすべて、墓地からバトルゾーンに出す`, g }, { ...st, ig: g }];
    }
    const st = { k: "all", from: "grave", to: "hand", bottom: false, tap: false, may: false, wasU: true, f, cond: "下にあったカード" };
    if (m[1] === "HAND") return [st];
    // 離れた時：下にあったカードは、このクリーチャーと同じゾーン（墓地・マナゾーン・シールド）に行っている
    return [st, { ...st, from: "mana" }, { ...st, from: "shield" }];
  }

  // 英知メフィスター
  if (s === "【A10:MEPHI】")
    return [
      { k: "grant", target: "all", f: {}, until: "mystart", text: "次の自分のターンのはじめまで、バトルゾーンにある自分のクリーチャーはすべて「ブロッカー」を得る", power: 0, kws: ["ブロッカー"], bplus: 0, ifPrev: true },
      { k: "fxa", op: "later", steps: [{ k: "tapall", zone: "battle", f: { type: "クリーチャー" }, cond: "クリーチャー", tap: false, may: false }], text: "ターンの終わりに：バトルゾーンにある自分のクリーチャーをすべてアンタップする", ifPrev: true },
    ];

  // 神歌の歌姫 キリコ・アンプラウド
  if (s === "【A10:KIRIKO】")
    return [
      { k: "until", n: 3, difName: true, f: { noEvo: true, type: "クリーチャー" }, cond: "進化ではない、名前の異なるクリーチャー" },
      { k: "pick", from: "look", onlyMoved: true, n: 3, upTo: false, may: false, to: "battle", f: {}, cond: "出すクリーチャー（名前の異なる進化ではないクリーチャー）" },
      { k: "rest", to: "deck", bottom: false, shuffle: true },
      { k: "shuffle" },
    ];

  return null;
}
