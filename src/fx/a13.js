// 追加の文の読み取り（担当 a・13回目）
// A13_TRIG / trigA13(T)：新しいきっかけ（effectsOf の種類）
//   selfdisc  …「このクリーチャーが（自分の）手札から捨てられた時」（だれの効果でも。相手のターン中だけのものも）
//   selfdisco …「相手の（呪文・クリーチャー・カード）によって、このクリーチャーが手札から捨てられた時」（相手の効果で捨てたときだけ）
//   ※ 実行は SoloPlay.jsx：自分で捨てた時は discardTrig から selfdisc、相手の効果で捨てた時（対戦の applyAct）は selfdisc と selfdisco
// normA13：cleanText の最後のほうで、読める書き方に言いかえる
// extra_a13：本体で「手で処理」になった文を手順にする（effects.js の parseSentence の最後の読み取りから呼ぶ）
// fxa13Run：{ k: "fxa", op: "a13〜" } の実行（a_run.js の fxaRun から呼ぶ）

const gid = () => 13.1e8 + Math.floor(Math.random() * 1e6);

// ---------- きっかけ ----------
export const A13_TRIG = {
  selfdisc: /(?<!によって、?)(?<!によって)この(?:クリーチャー|カード|呪文)が(?:自分の)?手札から捨てられた時、/,
  selfdisco: /(?:この(?:クリーチャー|カード)が(?:召喚によって)?(?:バトルゾーンに)?出た時、?(?:または|あるいは)、?)?相手の、?[^。]{0,30}?によって、?この(?:クリーチャー|カード|呪文)(?:が|を)(?:自分の)?手札から捨て(?:られ)?た時、/,
};
let trigDone = false;
export function trigA13(T) {
  if (trigDone) return;
  trigDone = true;
  for (const [k, v] of Object.entries(A13_TRIG)) if (!T[k]) T[k] = v;
}
// 手札から捨てられた時の能力を持つか（opp：相手の効果で捨てた時のものも見る）
export function hasSelfDisc(card, opp) {
  const e = [card, ...((card && card.b) || [])].map((f) => String((f && f.e) || "")).join("\n");
  return A13_TRIG.selfdisc.test(e) || (!!opp && A13_TRIG.selfdisco.test(e)) || (!!opp && /相手のカードによってこのクリーチャーを自分の手札から捨てた時/.test(e));
}

// ---------- 言いかえ ----------
export function normA13(t) {
  let s = String(t || "");
  // キング∞エンペラー：エレメントの数だけ見て、1枚を実行・残りを山札の下へ（3文を1つに）
  s = s.replace(/自分の山札をシャッフルし、上から自分のエレメントの数だけ見る。その中からカードを1枚、コストを支払わずに実行してもよい。残りを好きな順序で山札の下に置く。/g, "【A13:KING】。");
  // 招龍邪技：選ばなかったクリーチャーとタマシードをすべて破壊（3文を1つに）
  s = s.replace(/自分のクリーチャー1体とタマシードを1枚選ぶ。その後、相手は自身のクリーチャー1体とタマシードを1枚選ぶ。こうして選ばれなかったクリーチャーとタマシードをすべて破壊する。/g, "【A13:SHORYU】。");
  // スケルトン・デバイス：捨てたクリーチャーのパワーだけ、相手のクリーチャー1体のパワーを少なくする（2文を1つに）
  s = s.replace(/そうしたら、相手のクリーチャーを1体選ぶ。このターン、その捨てたクリーチャーのパワーと同じだけ、選んだクリーチャーのパワーを少なくする。/g, "そうしたら、【A13:SKEL】。");
  return s;
}

// ---------- 文の読み取り ----------
export function extra_a13(s0) {
  const s = String(s0 || "").trim().replace(/[。.]$/, "");
  let m;

  // ハラグロX☆行っくよー！（相手の効果で手札から捨てられた時）：この呪文を墓地から唱える
  if (/^この呪文を自分の墓地からコストを支払わずに唱えてもよい$/.test(s)) return [{ k: "fxa", op: "recast", may: true, text: "この呪文を墓地からコストを支払わずに唱える" }];
  // サイチェン・ピッピー：《〜》を超次元ゾーンから出してもよい
  if ((m = s.match(/^《([^》]+)》を自分の超次元ゾーンからバトルゾーンに出してもよい$/)))
    return [{ k: "pick", from: "hyper", n: 1, upTo: false, may: true, to: "battle", f: { nameEq: m[1] }, cond: `《${m[1]}》` }];

  // クサビ＝護＝ノヌシ：各プレイヤーのエレメントを1つまで、持ち主のマナゾーンへ
  if (/^各プレイヤー1人につき、そのプレイヤーのエレメントを1つまで選び、持ち主のマナゾーンに置く$/.test(s))
    return [
      { k: "pick", from: "battle", n: 1, upTo: true, may: false, to: "mana", f: {}, cond: "マナゾーンに置く自分のエレメント（1つまで）" },
      { k: "oact", who: "me", zone: "battle", n: 1, upTo: true, may: false, to: "mana", f: {}, tapf: null, cond: "エレメント", text: "相手のエレメントを1つまで選び、持ち主のマナゾーンに置く" },
    ];

  // キング∞エンペラー：山札をシャッフルし、エレメントの数だけ見て、1枚をコストを支払わずに実行。残りは山札の下へ
  if (s === "【A13:KING】")
    return [
      { k: "shuffle" },
      { k: "look", n: 1, per: { zone: "battle", f: {}, w: "自分のエレメント", tapf: null, other: false } },
      { k: "pick", from: "look", n: 1, upTo: true, may: true, to: "cast", f: {}, cond: "コストを支払わずに実行するカード" },
      { k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true },
    ];

  // D2-W革命のボルトロン：自分のクリーチャー1体に封印を1つ付ける
  if ((m = s.match(/^自分のクリーチャー1体に封印を(\d+)つ付ける$/)))
    return [
      { k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: { type: "クリーチャー" }, cond: `封印を${m[1]}つ付ける自分のクリーチャー` },
      { k: "fxa", op: "a13seal", n: +m[1], text: `選んだ自分のクリーチャーに封印を${m[1]}つ付ける` },
    ];

  // ～歴史ある王騎士～（超魂X）：このクリーチャーの「出た時」の能力を1つ使う
  if (/^このクリーチャーの「このクリーチャーが出た時」で始まる能力を1つ使ってもよい$/.test(s))
    return [{ k: "fxa", op: "a13movSelf", text: "このクリーチャーの「出た時」の能力を使う" }, { k: "borrow", ref: "prev", may: true, f: {}, cond: "" }];

  // 行くよー！アオハル、ハイチーズ！：自分のクリーチャー1体の「攻撃する時」の能力を1つ使う
  if (/^自分のクリーチャー1体の、攻撃する時にトリガーする能力を1つ使う$/.test(s)) return [{ k: "fxa", op: "a13atkPick", text: "自分のクリーチャー1体の「攻撃する時」の能力を1つ使う" }];

  // アクア・ウタッテミタ：選んだクリーチャーが離れる時、かわりに手札に戻す（次の自分のターンのはじめまで）
  if (/^次の自分のターンのはじめまで、そのクリーチャーがバトルゾーンを離れる時、かわりにそれを手札に戻す$/.test(s))
    return [{ k: "grant", target: "last", f: null, until: "mystart", text: "次の自分のターンのはじめまで、バトルゾーンを離れる時、かわりに手札に戻す", power: 0, kws: [], bplus: 0 }];

  // スケルトン・デバイス
  if (/【A13:SKEL】/.test(s))
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "tmp", power: 0, until: "turn", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "このターン、相手のクリーチャー1体のパワーを、捨てたクリーチャーのパワーだけ少なくする", dynPow: { per: { a13: "movedPow" }, n: -1 } }];

  // 玖伍零壱：攻撃の終わりに手札に戻したこのカードを、手札から進化元になれるドラゴンの上に置く（NEO進化。どれに重ねるかは出す時に選ぶ）
  if (/^(?:そうしたら、)?それを自分の手札から、進化元になれるドラゴン1つの上に置いてもよい$/.test(s)) return [{ k: "fxa", op: "a13handEvo", text: "手札に戻したこのカードを、進化元になれるドラゴンの上に置く" }];

  // 仙界の闘神将 ムロク：このクリーチャーから進化できるコスト7以下のクリーチャーを、手札または山札の上から、この上に置く
  if ((m = s.match(/^このクリーチャーから進化できるコスト(\d+)以下のクリーチャーを1体、自分の手札または山札の上から、このクリーチャーの上に置いてもよい$/))) {
    const f = { max: +m[1], type: "進化" };
    const cond = `コスト${m[1]}以下の進化クリーチャー（このクリーチャーの上に置く：進化できるものを選ぶ）`;
    return [
      {
        k: "modes",
        n: 1,
        text: "このクリーチャーの上に置くクリーチャーをどこから選ぶか",
        options: [
          { text: "手札から", steps: [{ k: "pick", from: "hand", n: 1, upTo: true, may: true, to: "battle", evoOnSrc: true, f, cond }] },
          { text: "山札の上から", steps: [{ k: "look", n: 1 }, { k: "pick", from: "look", n: 1, upTo: true, may: true, to: "battle", evoOnSrc: true, f, cond }, { k: "rest", to: "deck", bottom: false, shuffle: false }] },
          { text: "置かない", steps: [] },
        ],
      },
    ];
  }

  // 招龍邪技
  if (s === "【A13:SHORYU】")
    return [
      { k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: { type: "クリーチャー" }, cond: "残す自分のクリーチャー" },
      { k: "fxa", op: "a13keep", text: "残すクリーチャーを覚える" },
      { k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: { word: "タマシード" }, cond: "残す自分のタマシード" },
      { k: "fxa", op: "a13keep", text: "残すタマシードを覚える" },
      { k: "fxa", op: "a13keepKill", text: "選ばなかった自分のクリーチャーとタマシードをすべて破壊する" },
      { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "grave", bottom: false, f: { type: "クリーチャー" }, cond: "残すクリーチャー", keep: true, forOpp: true }, { k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "grave", bottom: false, f: { word: "タマシード" }, cond: "残すタマシード", keep: true, forOpp: true }], f: {}, tapf: null, cond: "", text: "相手は自身のクリーチャー1体とタマシードを1枚選び、選ばなかったクリーチャーとタマシードをすべて破壊する" } /* 常在2：相手の画面で処理（h3 の keep） */,
    ];

  return null;
}

// ---------- 数える ----------
export function perA13(p, s0, src, cur) {
  if (p.a13 === "movedPow") {
    // 直前に動かした（捨てた）クリーチャーのパワー
    const id = ((cur && cur.moved) || []).find((y) => s0.cards[y]);
    return id != null ? parseInt(String((s0.cards[id].c && s0.cards[id].c.p) || "0").replace(/[^\d]/g, ""), 10) || 0 : 0;
  }
  return 0;
}

// 「そのクリーチャーがバトルゾーンを離れる時、かわりに手札に戻す」の一時効果があるか（SoloPlay.jsx の place で見る）
export function retHandA13(s, id) {
  return (s.tmp || []).some((t) => t.id === id && /バトルゾーンを離れる時、かわりに(?:それを)?手札に戻す/.test(t.text || ""));
}

// ---------- 実行 ----------
const nm = (s0, id) => `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`;

export function fxa13Run(x, api) {
  const s0 = api.s0;
  const cur = api.cur || {};
  const moved = ((cur && cur.moved) || []).filter((id) => s0.cards[id]);
  const src = x.src != null ? x.src : cur.src;
  switch (x.op) {
    case "a13seal": {
      const id = moved.find((y) => s0.z.battle.includes(y));
      if (id == null) return [];
      const n = Math.max(1, Math.min(10, x.n || 1));
      if (!s0.z.deck.length) return api.flash("山札がないので封印を付けられません", 3000), [];
      api.change(`効果：${nm(s0, id)}に封印を${n}つ付ける`, (s) => {
        for (let k = 0; k < n && s.z.deck.length; k++) {
          const top = s.z.deck.shift();
          s.cards[top] = { ...s.cards[top], up: false };
          s.cards[id] = { ...s.cards[id], seal: [...(s.cards[id].seal || []), top] };
        }
      });
      return [];
    }
    case "a13movSelf": {
      if (src == null || !s0.cards[src]) return [];
      api.setMoved([src]);
      return [];
    }
    case "a13atkPick": {
      // 「攻撃する時」の能力を持つ自分のクリーチャーから1体選び、その能力を使う
      const cands = s0.z.battle.filter((id) => s0.cards[id].up !== false && api.isCreature(s0.cards[id].c) && api.effFor(id, "attack"));
      if (!cands.length) return api.flash("「攻撃する時」の能力を持つ自分のクリーチャーがいません", 3000), [];
      return [api.mkEff(src, (s0.cards[src] && s0.cards[src].n) || "効果", [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", only: cands, f: {}, cond: "「攻撃する時」の能力を使う自分のクリーチャー" }, { k: "fxa", op: "a13useAtk", text: "選んだクリーチャーの「攻撃する時」の能力を1つ使う" }], "spell")];
    }
    case "a13useAtk": {
      const id = moved.find((y) => s0.z.battle.includes(y));
      if (id == null) return [];
      const e = api.effFor(id, "attack");
      if (!e) return [];
      if (!e.split) return [e];
      // 能力が2つ以上：1つ選ぶ
      return [api.mkEff(id, s0.cards[id].n, [{ k: "modes", n: 1, text: "使う「攻撃する時」の能力を選ぶ", options: e.split.map((p, i) => ({ text: `能力${i + 1}`, steps: p.steps })) }], "attack")];
    }
    case "a13handEvo": {
      if (src == null || !s0.z.hand.includes(src)) return [];
      return [api.mkEff(src, s0.cards[src].n, [{ k: "pick", from: "hand", n: 1, upTo: true, may: true, to: "battle", only: [src], f: {}, cond: "手札に戻したこのカード（進化元になれるドラゴンの上に置く）" }], "atkend")];
    }
    case "a13keep": {
      const keep = [...((cur.memo && cur.memo.a13keep) || []), ...moved.filter((y) => s0.z.battle.includes(y))];
      api.setMemo("a13keep", keep);
      return [];
    }
    case "a13keepKill": {
      const keep = (api.cur && api.cur.memo && api.cur.memo.a13keep) || [];
      const ids = s0.z.battle.filter((id) => s0.cards[id].up !== false && !keep.includes(id) && (api.isCreature(s0.cards[id].c) || /タマシード/.test((s0.cards[id].c && s0.cards[id].c.t) || "")));
      if (!ids.length) return api.flash("破壊する自分のクリーチャー・タマシードはありません", 2500), [];
      api.change(`効果：選ばなかった自分の${ids.map((id) => nm(s0, id)).join("")}を破壊`, (s) => ids.forEach((id) => api.place(s, id, "grave")));
      return [];
    }
    default:
      break;
  }
  return [];
}
