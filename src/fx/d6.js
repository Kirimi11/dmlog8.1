// 追加の文の読み取り（担当 d・5回目）
// normD6：cleanText の最後で、読める書き方に言いかえる
// extra_d6：本体で「手で処理」になった文を手順にする（effects.js の parseSentence から呼ぶ）
// fxd6Run：{ k: "fxd6", op } の手順を一人回し・対戦で実行する（SoloPlay.jsx の runStep から呼ぶ）
import { parseFace, parseFilter } from "../effects.js";

// 裏向きのシールド・山札・手札のカードは、ログ（対戦では相手にも見える）に名前を出さない（a_run.js と同じ）
const hiddenAt = (s0, id) => !!s0.z && ((s0.z.shield || []).includes(id) ? !(s0.cards[id] && s0.cards[id].up) : (s0.z.deck || []).includes(id) || (s0.z.hand || []).includes(id));
const nm = (s0, id) => (hiddenAt(s0, id) ? ((s0.z.shield || []).includes(id) ? "裏向きのシールド" : "カード") : `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`);

// ---------- 言いかえ ----------
const REPS = []; // 【D6:REP:N:k】の k 番目の文（くり返す能力。文の中の「相手の〜」で本体が別の読み方をしないように、印には番号だけ書く）
export function normD6(t) {
  let s = String(t || "");
  // 「このクリーチャーが出た時、次のターンのはじめまで、自分のクリーチャーは破壊されない」（魔法カオスマントラ）
  // → 自分のターンに出たなら、次のターン＝相手のターン（仮：相手のターンのはじめまで）
  s = s.replace(/(出た時、)次のターンのはじめまで、自分のクリーチャーは破壊されない。/g, "$1次の相手のターンのはじめまで、自分のクリーチャーは破壊されない。");
  // 「そのクリーチャーが破壊される時、墓地に置くかわりにバトルゾーンにとどまる」（不滅ノ裁キ）→ 破壊されない（仮）
  s = s.replace(/そのクリーチャーが破壊される時、墓地に置くかわりにバトルゾーンにとどまる。/g, "そのクリーチャーは破壊されない。");
  // 「山札の上から1枚目を表向きにして、このクリーチャーの下に重ねてもよい」（燃える侵略 レッドギラゴン）
  s = s.replace(/自分の山札の上から1枚目を表向きにして、このクリーチャーの下に重ねてもよい。/g, "自分の山札の上から1枚目を表向きにして、このクリーチャーの下に置いてもよい。");
  // 「自分のマナゾーンにあるクリーチャーを1体、このクリーチャーの下に重ねてもよい」（獣軍隊 パインJr.）
  s = s.replace(/自分のマナゾーンにある(クリーチャー)を1体、このクリーチャーの下に重ねてもよい。/g, "$1を1体、自分のマナゾーンからこのクリーチャーの下に置いてもよい。");
  // 探索：「自分のマナゾーンからコスト2以下のファイアー・バードを探索し、1枚をバトルゾーンに出す」（緑神龍ジオドラン）・「超探索」（赤攻銀 アーラク）
  s = s.replace(/超探索し、/g, "探索し、");
  s = s.replace(/自分のマナゾーンから([^、。\n]{1,30}?)を探索し、1枚をバトルゾーンに出(す|してもよい)。/g, "$1を1枚、自分のマナゾーンからバトルゾーンに出$2。");
  // 「このクリーチャーが攻撃する時、攻撃の後、〜」（ゴウ・ブレイクドラゴン・絶対音 カーン）→ 攻撃の終わりに（仮）
  s = s.replace(/(^|\n)(\s*)このクリーチャーが攻撃する時、攻撃の後、(バトルゾーンにある自分の[^、。\n]{1,20}?を1体タップしてもよい。そうした場合、このクリーチャーをアンタップする。|各プレイヤーは自身の手札をすべて捨ててもよい。そうしたプレイヤーはカードを\d+枚引く。)/g, "$1$2このクリーチャーの攻撃の終わりに、$3");
  // 「自分のシールドが2つ以下なら、次の能力を10回行う。」と次の行の「►〜」（コジロー）：その能力を10回続けて書く
  s = s.replace(/(^|\n)([^\n]*?(?:なら|あれば)、)次の能力を(\d+)回行う。\n\s*[►▶■]\s*([^\n]+)/g, (m0, a, pre, n, body) => {
    const b = body.trim().replace(/。?$/, "。").replace(/^(相手のクリーチャーを\d+体選ぶ。(?:このターン、)?)そのパワー/, "$1そのクリーチャーのパワー");
    let k = REPS.indexOf(b);
    if (k < 0) k = REPS.push(b) - 1;
    return a + pre + `【D6:REP:${Math.min(+n, 20)}:${k}】。`;
  });
  // 「自分の山札から好きな枚数のカードを引いてよい。ただし、その枚数は、バトルゾーンにある自分の他の水のクリーチャーの数までであること」（混沌魚）
  s = s.replace(/自分の山札から好きな枚数のカードを引いて(?:も)?よい。ただし、その枚数は、バトルゾーンにある自分の他の([^、。\n]{1,20}?)の数までであること。/g, "【D6:DRAWOTHER:$1】。");
  s = s.replace(/各プレイヤーは自身の手札をすべて捨ててもよい。そうしたプレイヤーはカードを(\d+)枚引く。/g, "【D6:DISCDRAW:$1】。");
  return s;
}

// ---------- 文の読み取り ----------
let busy = false;
let gidD6 = 8e8; // 「する／しない」の組の番号（本体・他の担当の番号と重ならないように大きい数から）
export function extra_d6(s0, ctx) {
  if (busy) return null;
  busy = true;
  try {
    return extraD6(String(s0 || "").trim().replace(/。$/, ""), ctx || {});
  } finally {
    busy = false;
  }
}

function extraD6(s) {
  let m;
  // 「攻撃クリーチャーを破壊し、カードを2枚引く」（絡新婦：ブロックした時）
  if ((m = s.match(/^攻撃クリーチャーを破壊し、カードを(\d+)枚引く$/))) return [{ k: "opp", text: "ブロックされた攻撃クリーチャーを破壊する" }, { k: "draw", n: +m[1], may: false, upTo: false }];
  // 「自分のクリーチャーを2体まで選ぶ」（ソーラー・チャージャー）
  if ((m = s.match(/^自分のクリーチャーを(\d+)体まで選ぶ$/))) return [{ k: "pick", from: "battle", n: +m[1], upTo: true, may: false, to: "sel", f: { type: "クリーチャー" }, cond: "自分のクリーチャー" }];
  // 「自分のカードを1枚、マナゾーンまたはバトルゾーンから墓地に置いてもよい」（深淵の怖豪 キャッシュ＝キャラッシュ）
  if (/^自分のカードを1枚、マナゾーンまたはバトルゾーンから墓地に置いてもよい$/.test(s)) return [{ k: "pick", from: "mana", from2: "battle", n: 1, upTo: false, may: true, to: "grave", f: {}, cond: "" }];
  // 「自分の他のクリーチャーまたは自分のシールド1つを墓地に置いてもよい」（夢幻大帝ネロ・ソムニス）
  if (/^自分の他のクリーチャーまたは自分のシールド1つを墓地に置いてもよい$/.test(s)) return [{ k: "pick", from: "battle", from2: "shield", n: 1, upTo: false, may: true, to: "grave", other: true, f: {}, cond: "自分の他のクリーチャーまたはシールド" }];
  // 「自分のマナゾーンからコスト6以下の、ミステリー・トーテムまたは自然の侵略者1枚をバトルゾーンに出してもよい」（幻影 シベワラ）
  if (/^自分のマナゾーンからコスト6以下の、ミステリー・トーテムまたは自然の侵略者1枚をバトルゾーンに出してもよい$/.test(s))
    return [{ k: "pick", from: "mana", n: 1, upTo: false, may: true, to: "battle", bottom: false, tap: false, f: { max: 6, any: [{ word: "ミステリー・トーテム" }, { civ: ["自然"], word: "侵略者" }] }, cond: "コスト6以下の、ミステリー・トーテムまたは自然の侵略者" }];
  // 探索（仮）：山札から指定のカードをすべて表向きにして、1枚を〜、残り（表向きにした他のカード）を墓地に（無頼魔獣ギガヴォル）
  if ((m = s.match(/^自分の山札から(.+?)を探索し、1枚をマナゾーンに置き、残りを墓地に置く$/))) {
    const f = parseFilter(m[1]);
    if (f.loose) return null;
    return [
      { k: "pick", from: "deck", n: 1, upTo: false, may: false, to: "mana", bottom: false, tap: false, f, cond: m[1] },
      { k: "all", from: "deck", to: "grave", bottom: false, tap: false, may: false, f, cond: m[1] },
    ];
  }
  // 「各プレイヤーは自身の手札をすべて捨ててもよい。そうしたプレイヤーはカードを3枚引く」（絶対音 カーン）
  if ((m = s.match(/^【D6:DISCDRAW:(\d+)】$/))) {
    const g = ++gidD6;
    return [
      { k: "ask", neg: false, text: `自分の手札をすべて捨てて、カードを${m[1]}枚引く`, g },
      { k: "all", from: "hand", to: "grave", may: false, f: {}, ig: g },
      { k: "draw", n: +m[1], may: false, upTo: false, ig: g },
      { k: "opp", text: `相手も、手札をすべて捨ててもよい。そうしたら、カードを${m[1]}枚引く` },
    ];
  }
  // 「自分の墓地から呪文を1枚選び、持ち主の山札の一番上か一番下に置いてもよい」（黒神龍アンヤク・アンヤト）
  if (/^自分の墓地から呪文を1枚選び、持ち主の山札の一番上か一番下に置いてもよい$/.test(s)) {
    const pk = (bottom) => ({ k: "pick", from: "grave", n: 1, upTo: false, may: true, to: "deck", bottom, tap: false, f: { type: "呪文" }, cond: "呪文" });
    return [{ k: "modes", ifPrev: false, n: 1, rep: false, text: "墓地の呪文を1枚、山札の一番上か一番下に置いてもよい", options: [{ text: "山札の一番上に置く", steps: [pk(false)] }, { text: "山札の一番下に置く", steps: [pk(true)] }] }];
  }
  // 「自分の墓地にある呪文を1枚手札に戻すか、バトルゾーンにある相手のクロスギアを1枚選んで持ち主の墓地に置いてもよい」（天雷の聖霊ユリウス）
  if (/^自分の墓地にある呪文を1枚手札に戻すか、バトルゾーンにある相手のクロスギアを1枚選んで持ち主の墓地に置いてもよい$/.test(s))
    return [
      {
        k: "modes", ifPrev: false, n: 1, rep: false, text: "次のうちいずれか1つを選んでもよい",
        options: [
          { text: "自分の墓地にある呪文を1枚手札に戻す", steps: [{ k: "pick", from: "grave", n: 1, upTo: false, may: true, to: "hand", bottom: false, tap: false, f: { type: "呪文" }, cond: "呪文" }] },
          { text: "相手のクロスギアを1枚選んで持ち主の墓地に置く", steps: [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: true, to: "grave", f: { word: "クロスギア" }, tapf: null, cond: "クロスギア", text: "相手のクロスギアを1枚選んで持ち主の墓地に置く" }] },
        ],
      },
    ];
  // 「自分の墓地にあるカードすべてと、自分のマナゾーンにあるカードすべてを入れ替えてもよい」（マテン龍樹）
  if (/^自分の墓地にあるカードすべてと、自分のマナゾーンにあるカードすべてを入れ替えてもよい$/.test(s)) {
    const g = ++gidD6;
    return [{ k: "ask", neg: false, text: "墓地のカードすべてとマナゾーンのカードすべてを入れ替える", g }, { k: "fxd6", op: "swapGM", text: "墓地のカードすべてとマナゾーンのカードすべてを入れ替える", ig: g }];
  }
  // 「自分の山札から好きな枚数のカードを引いてもよい」＋「ただし、その枚数は、バトルゾーンにある自分の他の水のクリーチャーの数までであること」（混沌魚）
  if ((m = s.match(/^【D6:DRAWOTHER:([^】]+)】$/))) {
    const f = parseFilter(m[1]);
    if (f.loose) return null;
    return [{ k: "draw", n: 1, dynN: { zone: "battle", other: true, f }, may: true, upTo: true }];
  }
  // 「（墓地が4枚以下なら、）5枚になるよう、自分の山札の上から墓地にカードを置いてもよい」（グ：ルナグーシ）
  if ((m = s.match(/^(\d+)枚になるよう、自分の山札の上から墓地にカードを置いてもよい$/))) {
    const g = ++gidD6;
    return [{ k: "ask", neg: false, text: `墓地が${m[1]}枚になるよう、山札の上から墓地に置く`, g }, { k: "fxd6", op: "millTo", n: +m[1], text: `墓地が${m[1]}枚になるよう、山札の上から墓地に置く`, ig: g }];
  }
  // 「自分のシールドをすべて裏向きにし、シャッフルして並べる」（冥界の手）
  if (/^自分のシールドをすべて裏向きにし、シャッフルして並べる$/.test(s)) return [{ k: "fxd6", op: "shDown", text: "自分のシールドをすべて裏向きにし、シャッフルして並べる" }];
  // 「自分のマナゾーンにあるタップされていない光のカード1枚につき、相手のクリーチャーを1体選んでタップしてもよい」（彗星の精霊リムエル）
  if ((m = s.match(/^自分のマナゾーンにあるタップされていない(.+?)1枚につき、相手のクリーチャーを1体選んでタップしてもよい$/))) {
    const f = parseFilter(m[1]);
    if (f.loose) return null;
    return [{ k: "oact", who: "me", zone: "battle", n: 1, dynN: { zone: "mana", tapf: "untapped", f }, upTo: true, may: true, to: "tap", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: `相手のクリーチャーを、マナゾーンのタップされていない${m[1]}の数まで選んでタップする` }];
  }
  // 「自分のタマシード1枚につき、自分のシールドを1つブレイクする」（シシ★シー＆サジ★ターリ＆ミズ★ガーメ）
  if (/^自分のタマシード1枚につき、自分のシールドを1つブレイクする$/.test(s)) return [{ k: "pick", from: "shield", n: 1, dynN: { zone: "battle", f: { word: "タマシード" } }, may: false, to: "hand", f: {}, cond: "ブレイクする自分のシールド" }];
  // 「このクリーチャーを《〜》側に裏返す」（STARSCREAM -ALT MODE-）
  if (/^このクリーチャーを《[^》]+》側に裏返す$/.test(s)) return [{ k: "flipself", may: false, untap: false, text: s }];
  // 「このクリーチャーが破壊された時、表向きのまま、新しいシールドとしてシールドゾーンに置く」（「不屈の輪」）
  if (/^表向きのまま、新しいシールドとしてシールドゾーンに置く$/.test(s)) return [{ k: "fxd6", op: "selfShield", text: "このクリーチャーを表向きのまま、新しいシールドとしてシールドゾーンに置く" }];
  // 「このクリーチャーが破壊された時、自分のシールド1つの上に表向きにして置く」（超煌ノ裁キ ダイヤモン将）
  if (/^自分のシールド1つの上に表向きにして置く$/.test(s))
    return [
      { k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "sel", f: {}, cond: "上に置く自分のシールド" },
      { k: "fxd6", op: "selfOnShield", text: "このクリーチャーを、選んだシールドの上に表向きにして置く（束は1つと数える）" },
    ];
  // 「自分のシールドゾーンにある裏向きのカード1枚を表向きにする」（紫天ノ裁キ）
  if (/^自分のシールドゾーンにある裏向きのカード1枚を表向きにする$/.test(s))
    return [
      { k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "sel", f: {}, cond: "表向きにする裏向きのシールド" },
      { k: "fxd6", op: "flipUp", text: "選んだシールドを表向きにする（シールドゾーンに置いたまま）" },
    ];
  if ((m = repD6(s))) return m;
  return null;
}

// 【D6:REP:N:文】（normD6）：その文の手順を N 回続ける
function repD6(s) {
  const m = s.match(/^【D6:REP:(\d+):(\d+)】$/);
  if (!m || REPS[+m[2]] == null) return null;
  const one = parseFace(REPS[+m[2]], "spell").steps || [];
  if (!one.length || JSON.stringify(one).includes('"k":"manual"')) return null;
  return Array.from({ length: +m[1] }, () => one.map((y) => ({ ...y }))).flat();
}

// ---------- 手順の実行 ----------
// api：{ s0, cur, src, change, place, flash, stackOnShield, ... }（SoloPlay.jsx の fxaApi に足したもの）
export function fxd6Run(x, api) {
  const s0 = api.s0;
  const src = x.src != null ? x.src : api.src;
  switch (x.op) {
    case "swapGM": {
      const g = s0.z.grave.slice();
      const mn = s0.z.mana.slice();
      if (!g.length && !mn.length) return [];
      api.change(`効果：墓地のカード${g.length}枚とマナゾーンのカード${mn.length}枚を入れ替える`, (s) => {
        mn.forEach((id) => api.place(s, id, "grave"));
        g.forEach((id) => api.place(s, id, "mana"));
      });
      return [];
    }
    case "millTo": {
      const k = Math.min(Math.max(0, x.n - s0.z.grave.length), s0.z.deck.length);
      if (!k) return api.flash(`墓地がすでに${x.n}枚以上あるので、置きません`, 3000), [];
      api.change(`効果：山札の上から${k}枚を墓地に置く（墓地を${x.n}枚に）`, (s) => s.z.deck.slice(0, k).forEach((id) => api.place(s, id, "grave")));
      return [];
    }
    case "shDown": {
      if (!s0.z.shield.length) return [];
      api.change("効果：自分のシールドをすべて裏向きにし、シャッフルして並べる", (s) => {
        s.z.shield = s.z.shield.slice().sort(() => Math.random() - 0.5);
        s.z.shield.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false }));
      });
      return [];
    }
    case "selfShield": {
      if (src == null || !s0.cards[src] || !["grave", "battle"].includes(api.zoneOf(s0, src))) return [];
      api.change(`効果：${nm(s0, src)}を表向きのまま、新しいシールドとしてシールドゾーンに置く`, (s) => {
        api.place(s, src, "shield", { faceUp: true });
      });
      return [];
    }
    case "selfOnShield": {
      const tg = ((api.cur && api.cur.moved) || []).find((id) => s0.z.shield.includes(id));
      if (src == null || !s0.cards[src] || !["grave", "battle"].includes(api.zoneOf(s0, src))) return [];
      if (tg == null) return api.flash("上に置くシールドがないので、置きません", 3000), [];
      const k = s0.z.shield.indexOf(tg) + 1;
      api.change(`効果：${nm(s0, src)}を自分のシールド（左から${k}つ目）の上に表向きにして置く`, (s) => api.stackOnShield(s, src, tg, "top", true));
      return [];
    }
    case "flipUp": {
      const tg = ((api.cur && api.cur.moved) || []).find((id) => s0.z.shield.includes(id));
      if (tg == null) return [];
      if (s0.cards[tg].up) return api.flash("選んだシールドはもう表向きです", 3000), [];
      api.change(`効果：自分のシールド（左から${s0.z.shield.indexOf(tg) + 1}つ目）を表向きにする：《${s0.cards[tg].n}》`, (s) => (s.cards[tg] = { ...s.cards[tg], up: true }));
      return [];
    }
    default:
      return [];
  }
}
