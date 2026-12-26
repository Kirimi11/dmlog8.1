import { topOffHQ } from "./hq.js";
// 追加の文の読み取り（担当 a・11回目）
// normA11：cleanText の最後のほうで、読める書き方に言いかえる（何文にもまたがる効果は【A11:〜】の印にまとめる）
// extra_a11：本体で「手で処理」になった文を手順にする（effects.js の parseSentence の最後の読み取りから呼ぶ）
// fxa11Run：{ k: "fxa", op: "a11〜" } の実行（a_run.js の fxaRun から呼ぶ）
// perA11：数える（perCount の { a11: "downMana" | "movedPow" }）
// 一人回し・対戦で使う新しい印（SoloPlay.jsx）：
//   pick の difCiv（文明が1つずつ異なるように選ぶ：各文明のカードを1枚ずつ）
//   pick の hostMoved（選んだクリーチャーの下に置く）
//   pick の dynSum（{ zone, f }：コストの合計の上限を盤面で数える）
//   f.civManaAny（自分のマナゾーンにあるカードと同じ文明を少なくともひとつ持つ）
//   oact の faceDown（相手のカードを裏向きでマナゾーンに置く）

const gid = () => 11.1e8 + Math.floor(Math.random() * 1e6);

// ---------- 言いかえ ----------
export function normA11(t) {
  let s = String(t || "");
  // 時空工兵タイムチェンジャー：選んだ進化クリーチャーの下に置く
  s = s.replace(/そうしたら、自分の山札を見て、その中からクリーチャーを2体表向きにし、選んだ進化クリーチャーの下に置く。/g, "そうしたら、【A11:TCHG】。");
  // 革命の鉄拳：表向きにした火のクリーチャーのパワー以下の相手のクリーチャーを破壊
  s = s.replace(/自分の山札の上から(\d+)枚を表向きにし、その中から火のクリーチャーを1体選ぶ。そのクリーチャー以下のパワーを持つ相手のクリーチャーを1体破壊する。/g, "【A11:FIST:$1】。");
  // 天守閣 龍王武陣
  s = s.replace(/その中から火のクリーチャーを1体、相手に見せ、そのクリーチャーのパワー以下の相手のクリーチャーを1体破壊してもよい。/g, "【A11:TENSHU】。");
  // マニフェスト ＜ファイナル.Star＞：6枚選べたときだけ追加ターン
  s = s.replace(/このクリーチャーの攻撃の終わりに、その下にあるカードを6枚選び、シャッフルしてから山札の下に置いてもよい。そうしたら、このターンの後に自分のターンを追加する。/g, "このクリーチャーの攻撃の終わりに、【A11:MANIF】。");
  // 天上天下双極∞
  s = s.replace(/虹帝双極∞[：:]自分の山札の上から3枚を表向きにする。こうして表向きにしたツインパクトカードの呪文側を、コストを支払わずに唱えてもよい。そうしたら、その呪文を唱えた後、墓地に置くかわりに出す。残りをマナゾーンに置く。/g, "【A11:SOKYOKU】。");
  // 卍夜の降凰祭（無月の門・終は src/fx/a12.js の normA12 で代わりのコストに）
  s = s.replace(/自分の山札、手札、墓地のいずれか、あるいはすべてを見る。その中から自分のドルスザク・クリーチャーを1体と魔導具を4枚まで選んでもよい。そうしたら、そのドルスザクをそれら魔導具の上に重ねてバトルゾーンに出す。/g, "【A11:DOLZ】。");
  return s;
}

// ---------- 文の読み取り ----------
export function extra_a11(s0) {
  const s = String(s0 || "").trim().replace(/[。.]$/, "");
  let m;

  // 覇帝なき侵略 レッドゾーンF：アンタップし、一番上のカードを破壊する（下のカードはバトルゾーンに残る）
  if (/^このクリーチャーをアンタップし、一番上のカードを破壊する$/.test(s)) return [{ k: "fxa", op: "a11top", to: "grave", untap: true, text: "このクリーチャーをアンタップし、一番上のカードを破壊する" }];

  // 天地命動 バラギアラ（輪廻虹災）：各文明のカードを1枚ずつ実行
  if ((m = s.match(/^その中からコスト(\d+)以下の各文明のカードを1枚ずつ、コストを支払わずに実行してもよい$/)))
    return [{ k: "pick", from: "look", n: 5, upTo: true, may: true, to: "cast", difCiv: true, f: { max: +m[1], face: true }, cond: `コスト${m[1]}以下の各文明のカード（文明ごとに1枚ずつ）` }];

  // ボルメテウス・ホワイト・ドラゴン・ネクサス：実行しなければ、その中から1枚を手札に
  if (/^こうして実行しなければ、その中からカードを1枚、自分の手札に戻してもよい$/.test(s)) return [{ k: "pick", from: "grave", onlyMoved: true, n: 1, upTo: false, may: true, to: "hand", f: {}, cond: "墓地に置いたカード", elsePrev: true }];

  // 暴発秘宝ベンゾ（星龍の暴発）
  if (/^このターンが自分のターンなら、クリーチャー側を出す$/.test(s)) {
    const g = gid();
    return [{ k: "if", c: { myTurn: true }, text: "このターンが自分のターンなら", g }, { k: "self", to: "battle", auto: true, text: "このカードのクリーチャー側を出す", ig: g }];
  }

  // 頂上接続 ムザルミ＝ブーゴ1st
  if ((m = s.match(/^(そうしたら、)?自分の山札の上から(\d+)枚を裏向きのままこのクリーチャーの「EXライフ」シールドの下に置いてもよい$/))) {
    const g = gid();
    return [
      { k: "ask", neg: false, text: `自分の山札の上から${m[2]}枚を裏向きのまま「EXライフ」シールドの下に置く`, g },
      { k: "fxa", op: "a11exl", n: +m[2], text: `山札の上から${m[2]}枚を「EXライフ」シールドの下に置く`, ig: g },
    ];
  }

  // 「水晶」の頂天 スタルフェシー
  if (/^自分のマナゾーンにある裏向きのカードの枚数以下のコストを持つ相手のクリーチャーをすべて、持ち主のマナゾーンに裏向きで置く$/.test(s))
    return [{ k: "oact", who: "all", zone: "battle", n: 99, may: false, to: "mana", faceDown: true, f: { type: "クリーチャー", dyn: { key: "max", cnt: { a11: "downMana" } } }, tapf: null, cond: "クリーチャー", text: "自分のマナゾーンにある裏向きのカードの枚数以下のコストを持つ相手のクリーチャーをすべて、持ち主のマナゾーンに裏向きで置く" }];

  // ダイナボルト ＜ドギラ.Star＞
  if (/^このターン中、このクリーチャーの攻撃先は変更されず、その攻撃の終わりに、このクリーチャーをアンタップする$/.test(s))
    return [{ k: "note", text: "このターン中、このクリーチャーの攻撃先は変更されない" }, { k: "afteratk", to: "untap", text: "その攻撃の終わりに、このクリーチャーをアンタップする" }];

  // 時空工兵タイムチェンジャー
  if (/^自分の進化クリーチャーを1体選んでもよい$/.test(s)) return [{ k: "pick", from: "battle", n: 1, upTo: false, may: true, to: "sel", f: { type: "進化" }, cond: "進化クリーチャー" }];
  if (s === "【A11:TCHG】") return [{ k: "pick", from: "deck", n: 2, upTo: false, may: false, to: "under", hostMoved: true, f: { type: "クリーチャー" }, cond: "クリーチャー（選んだ進化クリーチャーの下に置く）" }];

  // 偽りの名 ダスニゼス：こうして出したクリーチャーを破壊する
  if (/^その後、こうして出したクリーチャーを破壊する$/.test(s)) return [{ k: "fxa", op: "a11out", to: "grave", text: "こうして出したクリーチャーを破壊する" }];

  // 革命の鉄拳
  if ((m = s.match(/^【A11:FIST:(\d+)】$/)))
    return [
      { k: "look", n: +m[1], may: false, open: true },
      { k: "pick", from: "look", n: 1, upTo: false, may: false, to: "sel", f: { civ: ["火"], type: "クリーチャー" }, cond: "火のクリーチャー" },
      { k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: { type: "クリーチャー", dyn: { key: "pmax", cnt: { a11: "movedPow" } } }, tapf: null, cond: "クリーチャー", text: "そのクリーチャー以下のパワーを持つ相手のクリーチャーを1体破壊する", ifPrev: true },
      { k: "rest", to: "deck", bottom: false, shuffle: false },
    ];
  // 天守閣 龍王武陣
  if (s === "【A11:TENSHU】")
    return [
      { k: "pick", from: "look", n: 1, upTo: false, may: true, to: "sel", f: { civ: ["火"], type: "クリーチャー" }, cond: "相手に見せる火のクリーチャー" },
      { k: "oact", who: "me", zone: "battle", n: 1, upTo: true, may: true, to: "grave", f: { type: "クリーチャー", dyn: { key: "pmax", cnt: { a11: "movedPow" } } }, tapf: null, cond: "クリーチャー", text: "そのクリーチャーのパワー以下の相手のクリーチャーを1体破壊する", ifPrev: true },
    ];
  if (/^その見せたカードを自分の手札に加える$/.test(s)) return [{ k: "fxa", op: "a11movedHand", text: "見せたカードを手札に加える" }];

  // マニフェスト ＜ファイナル.Star＞
  if (s === "【A11:MANIF】") {
    const g = gid();
    return [
      { k: "if", c: { under: 6 }, text: "このクリーチャーの下にカードが6枚以上あれば", g },
      { k: "pick", from: "under", n: 6, upTo: false, may: true, to: "deck", bottom: true, tap: false, host: "self", f: {}, cond: "下にあるカード（6枚。山札の下に置く）", ig: g },
      { k: "xturn", text: "このターンの後に自分のターンを追加する", ifPrev: true, ig: g },
    ];
  }

  // 不夜城艦 クランヴィア
  if (/^このクリーチャーの下から、自分のマナゾーンにあるカードと同じ文明を持つ呪文を1枚、コストを支払わずに唱えてもよい$/.test(s))
    return [{ k: "pick", from: "under", host: "self", n: 1, upTo: false, may: true, to: "cast", f: { type: "呪文", civManaAny: true }, cond: "自分のマナゾーンにあるカードと同じ文明を持つ呪文" }];

  // ピーコック・ブレス：「パワーアタッカー+3000」のかわりに+6000（+3000をもう1つ与える。パワーアタッカーは足し合わせる）
  if (/^バトルゾーンにある自分のクリーチャーはすべて、「パワーアタッカー\+3000」のかわりに「パワーアタッカー\+6000」を得る$/.test(s))
    return [{ k: "grant", target: "all", f: {}, until: "turn", text: "このターン、自分のクリーチャーはすべて「パワーアタッカー+3000」のかわりに「パワーアタッカー+6000」を得る（+3000を足す）", power: 0, kws: ["パワーアタッカー+3000"], bplus: 0 }];

  // FE−パワーアタッカー+N（轟竜凰ドラグランダー）
  if ((m = s.match(/^パワーアタッカー\+(\d+)$/))) return [{ k: "grant", target: "self", f: null, until: "perm", text: `このクリーチャーは「パワーアタッカー+${m[1]}」を得る`, power: 0, kws: [`パワーアタッカー+${m[1]}`], bplus: 0 }];

  // 天上天下双極∞
  if (s === "【A11:SOKYOKU】")
    return [
      { k: "look", n: 3, may: false, open: true },
      { k: "pick", from: "look", n: 1, upTo: false, may: true, to: "cast", f: { type: "呪文", word: "ツインパクト" }, cond: "ツインパクトカードの呪文側" },
      { k: "spellto", to: "battle", target: "it", may: false, text: "その呪文を唱えた後、墓地に置くかわりに出す", ifPrev: true },
      { k: "rest", to: "mana", bottom: false, shuffle: false },
    ];

  // 爆炎龍覇 モルトSAGA
  if (/^コストの合計が自分のマナゾーンにあるドラゴン・カードの枚数以下になるように、火のドラグハートを好きな数、自分の超次元ゾーンから出す$/.test(s))
    return [{ k: "pick", from: "hyper", n: 99, upTo: true, may: false, to: "battle", f: { civ: ["火"], word: "ドラグハート" }, dynSum: { zone: "mana", f: { word: "ドラゴン" } }, cond: "火のドラグハート（コストの合計がマナゾーンのドラゴンの枚数以下）" }];

  // 卍夜の降凰祭（本体の効果）
  if (s === "【A11:DOLZ】")
    return [
      { k: "pick", from: "deck", from2: "hand", from3: "grave", n: 1, upTo: false, may: true, to: "sel", f: { type: "クリーチャー", word: "ドルスザク" }, cond: "ドルスザク・クリーチャー（山札・手札・墓地から）" },
      { k: "fxa", op: "a11stash", text: "選んだドルスザクを覚えておく", ifPrev: true },
      { k: "pick", from: "deck", from2: "hand", from3: "grave", n: 4, upTo: true, may: false, to: "sel", f: { word: "魔導具" }, cond: "魔導具（4枚まで。ドルスザクの下に重ねる）", ifPrev: true },
      { k: "fxa", op: "a11dolz", text: "ドルスザクを魔導具の上に重ねてバトルゾーンに出す" },
    ];

  return null;
}

// ---------- 数える ----------
// Q&A 48921：《V頂神話 カツムゲン》「これを山札で表向きにしている間、これのパワーを∞にする」（山札から相手に見せている間）
export const deckInfPow = (s0, id) => !!(s0.cards[id] && s0.cards[id].c) && ["look", "deck"].some((z) => (s0.z[z] || []).includes(id)) && /これを山札で表向きにしている間、これのパワーを∞にする/.test(String(s0.cards[id].c.e || "").normalize("NFKC"));
export function perA11(p, s0, cur) {
  if (p.a11 === "downMana") return (s0.z.mana || []).filter((id) => s0.cards[id] && s0.cards[id].up === false).length;
  if (p.a11 === "movedPow") {
    const id = ((cur && cur.moved) || []).find((x) => s0.cards[x]);
    if (id == null) return 0;
    if (deckInfPow(s0, id)) return 1e9; // Q&A 48921
    return parseInt(String((s0.cards[id].c && s0.cards[id].c.p) || "0").replace(/[^\d]/g, ""), 10) || 0;
  }
  return 0;
}

// 文明が1つずつ異なるように選べるか（各カードに、ほかと重ならない文明を1つずつ割り当てられるか）
export function difCivOk(civLists) {
  const used = new Set();
  const go = (i) => {
    if (i >= civLists.length) return true;
    for (const v of civLists[i]) {
      if (v === "無色" || used.has(v)) continue;
      used.add(v);
      if (go(i + 1)) return true;
      used.delete(v);
    }
    return false;
  };
  return go(0);
}

// ツインパクトは実行する面の文明だけを見る（公式Q&A 2026.9.18 輪廻虹災）：カードごとに「面の文明」の候補を並べる
// faces(c)：[{ i: 面の番号, civs }]（ツインパクトでなければ1つ）。ok(c, i)：その面が条件（コストなど）に合うか
export function difCivFaces(c, civsOf, ok) {
  const base = (c && (c._sw || c)) || {};
  const fs = [base, ...(base.b || [])].map((f, i) => ({ i, civs: civsOf({ c: f.c }) })).filter((x) => !ok || ok(x.i));
  return fs.length ? fs : [{ i: 0, civs: civsOf(c) }];
}
// 面の候補の並び（カードごと）から、文明が1つずつ異なるように面と文明を割り当てられるか。fix：{ カードの番号: 面 } を決めて調べる
export function difCivFaceOk(lists, fix) {
  const used = new Set();
  const go = (i) => {
    if (i >= lists.length) return true;
    for (const f of lists[i]) {
      if (fix && fix[i] != null && fix[i] !== f.i) continue;
      for (const v of f.civs) {
        if (v === "無色" || used.has(v)) continue;
        used.add(v);
        if (go(i + 1)) return true;
        used.delete(v);
      }
    }
    return false;
  };
  return go(0);
}
// k 番目のカードで使える面（ほかのカードと文明が重ならないように割り当てられる面）
export function difCivFaceOf(lists, k) {
  return (lists[k] || []).map((f) => f.i).filter((i) => difCivFaceOk(lists, { [k]: i }));
}

// 「すべて異なる名前」：ツインパクトはどちらかの面の名前として数えてよい（公式Q&A 2026.11.20 ネクサス：同じツインパクト2枚を異なる名前として扱える）
export function namesDistinct(cards) {
  const opts = cards.map((c) => { const b = (c && (c._sw || c)) || {}; return [b.n, ...(b.b || []).map((f) => f.n)].filter(Boolean).map((n) => String(n).split("／")[0]); });
  const used = new Set();
  const go = (i) => {
    if (i >= opts.length) return true;
    for (const n of new Set(opts[i])) {
      if (used.has(n)) continue;
      used.add(n);
      if (go(i + 1)) return true;
      used.delete(n);
    }
    return false;
  };
  return go(0);
}

// ---------- 実行 ----------
const nm = (s0, id) => `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`;

export function fxa11Run(x, api) {
  const s0 = api.s0;
  const cur = api.cur || {};
  const moved = ((cur && cur.moved) || []).filter((id) => s0.cards[id]);
  switch (x.op) {
    case "a11top": {
      // 一番上のカードだけを破壊し、すぐ下のカードがクリーチャーとして残る（スター進化と同じ動き）
      const id = x.src;
      if (!s0.z.battle.includes(id)) return api.flash(`${x.text}：このクリーチャーがバトルゾーンにありません`, 3000), [];
      api.change(`効果：${nm(s0, id)}をアンタップし、一番上のカードを破壊する`, (s) => void topOffHQ(s, id, { to: x.to || "grave", untap: !!x.untap, place: api.place })); // 破壊されない時は元のまま（src/fx/hq.js）
      return [];
    }
    case "a11exl": {
      const id = x.src;
      const ex = ((s0.cards[id] && s0.cards[id].exl) || []).filter((e) => s0.z.shield.includes(e));
      if (!ex.length) return api.flash(`${x.text}：「EXライフ」シールドがありません`, 3000), [];
      const n = Math.min(x.n || 1, s0.z.deck.length);
      if (!n || !api.stackOnShield) return [];
      api.change(`効果：山札の上から${n}枚を裏向きのまま「EXライフ」シールドの下に置く`, (s) => {
        for (let i = 0; i < n && s.z.deck.length; i++) api.stackOnShield(s, s.z.deck[0], ex[0], "under", false);
      });
      return [];
    }
    case "a11out": {
      const ids = (((cur && cur.movedTo) || {}).battle || []).filter((id) => s0.z.battle.includes(id));
      if (!ids.length) return api.flash(`${x.text}：こうして出したクリーチャーはバトルゾーンにありません`, 3000), [];
      api.change(`効果：${ids.map((id) => nm(s0, id)).join("")}を破壊する`, (s) => ids.forEach((id) => api.place(s, id, x.to || "grave")));
      return [];
    }
    case "a11movedHand": {
      const ids = moved.filter((id) => (s0.z.look || []).includes(id));
      if (!ids.length) return api.flash(`${x.text}：見せたカードがありません`, 3000), [];
      api.change(`効果：${ids.map((id) => nm(s0, id)).join("")}を手札に加える`, (s) => ids.forEach((id) => api.place(s, id, "hand")));
      return [];
    }
    case "a11stash":
      // 卍夜の降凰祭：先に選んだドルスザクを、処理中の効果の memo に覚えておく（担当 a 12回目）
      if (api.setMemo) api.setMemo("a11dz", moved.slice(0, 1));
      return [];
    case "a11dolz": {
      const dz = ((cur.memo && cur.memo.a11dz) || []).find((id) => s0.cards[id] && !s0.z.battle.includes(id));
      // Q&A 39884：進化クリーチャーのドルスザクは、進化元の上に魔導具、いちばん上に重ねる。進化元がなければ何も動かない
      const base = x.evoBase ? moved.find((id) => s0.z.battle.includes(id)) : null;
      if (dz != null && !x.evoBase && api.evoBases) {
        const l = api.evoBases(dz);
        if (l && !l.length) { api.flash(`${nm(s0, dz)}は進化元がないので出せない`, 3500); if (api.setMemo) api.setMemo("a11dz", null); return []; }
        if (l) { if (api.setMemo) api.setMemo("a11tl", moved.slice()); return [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "sel", f: {}, only: l, cond: `進化元（${nm(s0, dz)}と魔導具をその上に重ねる）` }, { k: "fxa", op: "a11dolz", evoBase: true, text: "ドルスザクを魔導具の上に重ねてバトルゾーンに出す" }]; }
      }
      if (x.evoBase && base == null) return [];
      const mv = x.evoBase ? (cur.memo && cur.memo.a11tl) || [] : moved;
      if (api.setMemo) api.setMemo("a11dz", null);
      if (dz == null) return [];
      const tools = mv.filter((id) => id !== dz && s0.cards[id] && !s0.z.battle.includes(id) && api.matchFilter({ word: "魔導具" }, s0.cards[id].c)).slice(0, 4);
      api.change(`効果：${nm(s0, dz)}を${tools.length ? `魔導具${tools.length}枚の上に重ねて` : ""}バトルゾーンに出す`, (s) => {
        api.place(s, dz, "battle");
        if (!s.z.battle.includes(dz)) return;
        tools.forEach((t) => {
          const from = api.zoneOf(s, t);
          if (from) s.z[from] = s.z[from].filter((y) => y !== t);
          s.cards[t] = { ...s.cards[t], under: [], tap: false, up: true };
        });
        if (base != null && api.stackEvo) api.stackEvo(s, dz, [base]);
        s.cards[dz] = { ...s.cards[dz], under: base != null ? [...tools, ...(s.cards[dz].under || [])] : [...(s.cards[dz].under || []), ...tools] };
      });
      const e = api.live && api.live().z.battle.includes(dz) && api.effFor ? api.effFor(dz, "creature") : null;
      return e ? [e] : [];
    }
  }
  return [];
}
