// 追加の文の読み取り（担当 a・12回目）
// normA12：cleanText の最後のほうで、読める書き方に言いかえる（何文にもまたがる効果は【A12:〜】の印にまとめる）
// extra_a12：本体で「手で処理」になった文を手順にする（effects.js の parseSentence の最後の読み取りから呼ぶ）
// fxa12Run：{ k: "fxa", op: "a12〜" } の実行（a_run.js の fxaRun から呼ぶ）

const gid = () => 12.1e8 + Math.floor(Math.random() * 1e6);

// ---------- 言いかえ ----------
export function normA12(t) {
  let s = String(t || "");
  // 卍夜の降凰祭「無月の門・終」：代わりのコスト（バトルゾーンと墓地から魔導具を2つずつ山札の下へ）
  s = s.replace(/無月の門・終[：:]この呪文を、コストを支払うかわりに、自分の魔導具をバトルゾーンと墓地から(\d+)つずつ選び、好きな順序で自分の山札の一番下に置いて、唱えてもよい。/g, "コストを支払うかわりに、自分の魔導具をバトルゾーンと墓地から$1つずつ好きな順序で山札の下に置いて、この呪文を唱えてもよい。");
  // 爆龍覇 グレンリベット：「召喚によって出た時、または、相手のカードによって手札から捨てた時」
  //   （担当 a 13回目：捨てた時はきっかけ selfdisco で読む。src/fx/a13.js の A13_TRIG）
  s = s.replace(/このクリーチャーが召喚によって出た時、または、相手のカードによってこのクリーチャーを自分の手札から捨てた時、/g, "このクリーチャーが召喚によって出た時、または相手のカードによってこのクリーチャーを自分の手札から捨てた時、");
  // 神聖貴 ニューゲイズ：「バトルゾーンに出た時または攻撃する時、」（主語なし）
  s = s.replace(/(^|\n)バトルゾーンに出た時または攻撃する時、(自分の超次元ゾーンから)/g, "$1このクリーチャーが出た時または攻撃する時、$2");
  // ジョー!ジョー!友ジョー!：ターンのはじめにマナゾーンから手札に戻す
  s = s.replace(/自分のターンのはじめに、この呪文が自分のマナゾーンにあれば、手札に戻してもよい。/g, "自分のターンのはじめに、この呪文が自分のマナゾーンにあれば、【A12:MANARET】。");
  // ラクリマ・クロウラー：各ターンの終わりに、手札から出す（このターンにコスト5以上の呪文・タマシードを使っていたら）
  s = s.replace(/各ターンの終わりに、自分がそのターン中、コスト5以上の呪文またはコスト5以上のタマシードを使っていたら、このクリーチャーを手札から出してもよい。/g, "各ターンの終わりに、このクリーチャーが自分の手札にあれば、【A12:BIG5】。");
  return s;
}

// ---------- 文の読み取り ----------
export function extra_a12(s0) {
  const s = String(s0 || "").trim().replace(/[。.]$/, "");
  let m;

  // 爆炎龍覇 モルトSAGA：その攻撃の終わりに、ドラグハートをすべてクリーチャー側に裏返し、アンタップ
  if (/^その攻撃の終わりに、自分のドラグハートをすべてクリーチャー側に裏返し、アンタップする$/.test(s))
    return [{ k: "afteratk", to: "dhflip", text: "その攻撃の終わりに、自分のドラグハートをすべてクリーチャー側に裏返し、アンタップする" }];

  // BAKUOOON・ミッツァイル：召喚する時に破壊したクリーチャー1体につき GR召喚（使ったときにカードに sumKill を覚える）
  if (/^このクリーチャーを召喚する時に破壊されたクリーチャー1体につき、GR召喚する$/.test(s)) return [{ k: "gr", n: 1, per: { a12: "sumKill" }, may: false, text: "召喚する時に破壊したクリーチャー1体につき、GR召喚する" }];

  // 神聖貴 ニューゲイズ：超次元ゾーンから、マナゾーンの文明の数以下のコストのエレメントを出す（同じ名前のカードは出せない）
  if (/^自分の超次元ゾーンから、自分のマナゾーンにある文明の数以下のコストを持つ、エレメント1枚をバトルゾーンに出してもよい$/.test(s))
    return [{ k: "pick", from: "hyper", n: 1, upTo: false, may: true, to: "battle", exBattleName: true, f: { dyn: { key: "max", cnt: ["civ"] } }, cond: "エレメント（マナゾーンの文明の数以下のコスト。バトルゾーンの自分のカードと同じ名前は出せない）" }];

  // 緑神龍クスダルフ：自分のターンのはじめに、マナゾーンのカードをアンタップできない
  //   （アンタップしないのは SoloPlay.jsx のターンのはじめのアンタップで manaLockA12 を見て行う。ここでは手順なし）
  if (/^自分のマナゾーンにあるカードをアンタップできない$/.test(s)) return [];

  // 掘師の超人：選んだツインパクトクリーチャーの呪文側を、バトルゾーンに置いたまま唱える（呪文側のコストがマナの枚数以下なら）
  if (/^そのカードの呪文側のコストが、自分のマナゾーンにあるカードの枚数以下なら、バトルゾーンに置いたままコストを支払わずに唱えてもよい$/.test(s))
    return [{ k: "fxa", op: "a12twinCast", ifPrev: true, text: "選んだツインパクトクリーチャーの呪文側を、バトルゾーンに置いたまま唱える（呪文側のコストがマナの枚数以下なら）" }];

  // ロイヤル・ドリアン：すべての進化クリーチャーの一番上のカードをマナゾーンへ（相手の分は相手に頼む）
  if (/^すべての進化クリーチャーの一番上のカードを、持ち主のマナゾーンに置く$/.test(s))
    return [{ k: "fxa", op: "a12evoTop", to: "mana", text: "自分の進化クリーチャーの一番上のカードをマナゾーンに置く" }, { k: "oact", who: "all", zone: "battle", n: 0, to: "evotop", dest: "mana", f: { type: "進化" }, tapf: null, cond: "進化クリーチャー", text: "相手の進化クリーチャーの一番上のカードを、持ち主（相手）のマナゾーンに置く" }];

  // 「無」の頂天 タブラ＝ラーサ：無色ではないクリーチャーすべてのパワーを、裏向きのマナ1枚につき-2000
  if (/^その後、このターン、無色ではないクリーチャーすべてのパワーを、自分のマナゾーンにある裏向きのカード1枚につき-2000する$/.test(s))
    return [
      { k: "grant", target: "all", f: { type: "クリーチャー", notColorless: true }, until: "turn", text: "このターン、自分の無色ではないクリーチャーすべてのパワーを、裏向きのマナ1枚につき-2000する", power: 0, kws: [], bplus: 0, dynPow: { per: { a11: "downMana" }, n: -2000 } },
      { k: "oact", who: "all", zone: "battle", n: 99, may: false, to: "tmp", power: 0, until: "turn", f: { type: "クリーチャー", notColorless: true }, tapf: null, cond: "無色ではないクリーチャー", text: "このターン、相手の無色ではないクリーチャーすべてのパワーを、裏向きのマナ1枚につき-2000する", dynPow: { per: { a11: "downMana" }, n: -2000 } },
    ];

  // 蒼狼の始祖アマテラス：山札からコスト4以下のクロスギアをジェネレート
  if (/^その中からコストが4以下のクロスギアを1枚選び、山札をシャッフルしてからそのクロスギアをコストを支払わずにジェネレートする$/.test(s))
    return [{ k: "pick", from: "deck", n: 1, upTo: true, may: false, to: "battle", bottom: false, tap: false, f: { max: 4, type: "クロスギア" }, cond: "コスト4以下のクロスギア（ジェネレートする）" }, { k: "shuffle" }];

  // EX秘伝カツトンファー：選んだクリーチャーがこのターン攻撃したら、攻撃の後に破壊してもよい
  if (/^そのクリーチャーがこのターン攻撃した場合、攻撃の後、そのクリーチャーを破壊してもよい$/.test(s)) return [{ k: "fxa", op: "a12killMay", text: "そのクリーチャーがこのターン攻撃したら、攻撃の後に破壊してもよい" }];

  // 「胡乱」の頂天 クリス＝ビュート：各プレイヤーのマナゾーンのカードを2枚まで裏向きに（相手の分は相手に頼む）
  if (/^各プレイヤーのマナゾーンにあるカードをそれぞれ2枚まで選び、裏向きにする$/.test(s))
    return [
      { k: "pick", from: "mana", n: 2, upTo: true, may: false, to: "sel", f: {}, cond: "裏向きにする自分のマナゾーンのカード（2枚まで）" },
      { k: "fxa", op: "a12faceDown", text: "選んだ自分のマナゾーンのカードを裏向きにする" },
      { k: "oact", who: "me", zone: "mana", n: 2, upTo: true, may: false, to: "facedown", f: {}, tapf: null, cond: "相手のマナゾーンのカード（2枚まで）", text: "相手のマナゾーンにあるカードを2枚まで選び、裏向きにする" }, // 464
    ];

  if (s === "【A12:BIG5】") {
    const g = gid();
    return [
      { k: "if", c: { a12: "big5" }, text: "自分がこのターン中、コスト5以上の呪文またはタマシードを使っていたら", g },
      { k: "self", to: "battle", bottom: false, tap: false, may: true, text: "このクリーチャーを手札から出す", ig: g },
    ];
  }
  if (s === "【A12:MANARET】") return [{ k: "self", to: "hand", bottom: false, tap: false, may: true, text: "マナゾーンにあるこの呪文を手札に戻す" }];

  // 希望の絆 鬼修羅：山札から VIC またはコスト10以上のクリーチャーを手札へ（VIC はレアリティ x。担当 a 13回目に matchFilter の vicOr で見分ける）
  if (/^その中からVICを持つクリーチャー1体、またはコスト10以上のクリーチャーを1体相手に見せ、手札に加える$/.test(s))
    return [{ k: "pick", from: "deck", n: 1, upTo: false, may: false, to: "hand", f: { type: "クリーチャー", vicOr: 10 }, cond: "VICを持つクリーチャー、またはコスト10以上のクリーチャー" }];

  // 「色災」の頂 カラーレス・レインボー（天上天下輪廻天頂）
  if (/^カードを各文明1枚ずつ、自分の墓地から選ぶ$/.test(s)) return [{ k: "pick", from: "grave", n: 5, upTo: true, may: false, to: "sel", difCiv: true, f: {}, cond: "各文明のカード（文明ごとに1枚ずつ）" }];
  if (/^自分のシールドを好きな数選び、表向きにする$/.test(s)) return [{ k: "pick", from: "shield", n: 99, upTo: true, may: false, to: "flipup" /* Q&A 45439：もう表向きのシールドも選べる */, f: {}, cond: "表向きにする自分のシールド（好きな数）" }]; // 続き14：超天使 ゴルドラン・ゴルギーニ（続く a12rainbow はシールドの分も）
  if (/^その中からクリーチャーをすべて出し、残りを手札に加える$/.test(s)) return [{ k: "fxa", op: "a12rainbow", text: "その中からクリーチャーをすべて出し、残りを手札に加える" }];

  return null;
}

// 「自分のターンのはじめに、自分のマナゾーンにあるカードをアンタップできない」（緑神龍クスダルフ）
export function manaLockA12(card) {
  if (!card) return false;
  return /自分のターンのはじめに、自分のマナゾーンにあるカードをアンタップできない/.test(String(card.e || ""));
}

// ---------- 条件（ifOk の c.a12） ----------
export function ifA12(c, s0, src, o) {
  if (c.a12 === "big5") return !!s0.big5 && s0.big5 === o.stamp;
  return false;
}

// ---------- 数える ----------
export function perA12(p, s0, src) {
  if (p.a12 === "sumKill") { const x = src != null && s0.cards[src]; return x ? Math.max(0, (x.sumKill || 0) - (x.sumKillL || []).filter((h) => s0.z.battle.includes(h)).length) : 0; } // Q&A 45900：置き換えで残ったクリーチャーは「破壊された」に数えない（コストの軽減は選んだ数のまま）
  return 0;
}

// ---------- 実行 ----------
const nm = (s0, id) => `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`;

export function fxa12Run(x, api) {
  const s0 = api.s0;
  const cur = api.cur || {};
  const moved = ((cur && cur.moved) || []).filter((id) => s0.cards[id]);
  switch (x.op) {
    case "a12rainbow": {
      // 選んだカードのうち、進化でないクリーチャーはバトルゾーンへ（出た時を使う）、残りは手札へ
      const ids = moved.filter((id) => (s0.z.grave || []).includes(id) || ((s0.z.shield || []).includes(id) && s0.cards[id].up)); // 続き14：表向きにしたシールドの中から（ゴルドラン・ゴルギーニ）
      if (!ids.length) return moved.length ? [] : (api.flash(`${x.text}：選んだカードがありません`, 3000), []); // 続き14：条件を満たさず表向きにしなかった時（山札から置いた裏向きのシールドだけ）は黙って終わる
      const cr = ids.filter((id) => api.isCreature(s0.cards[id].c) && !/進化/.test(s0.cards[id].c.t || ""));
      const rest = ids.filter((id) => !cr.includes(id));
      api.change(`効果：${cr.length ? `${cr.map((id) => nm(s0, id)).join("")}を出し` : ""}${cr.length && rest.length ? "、" : ""}${rest.length ? `${rest.map((id) => nm(s0, id)).join("")}を手札に加える` : ""}`, (s) => {
        cr.forEach((id) => api.place(s, id, "battle"));
        rest.forEach((id) => api.place(s, id, "hand"));
      });
      const L = api.live();
      return cr.filter((id) => L.z.battle.includes(id)).map((id) => api.effFor(id, "creature")).filter(Boolean);
    }
    case "a12twinCast": {
      const id = moved.find((y) => s0.z.battle.includes(y));
      if (id == null) return [];
      const sf = api.spellFaceOf(s0.cards[id].c);
      if (!sf) return api.flash(`${nm(s0, id)}はツインパクトではないので唱えられません`, 3000), [];
      const cost = api.costOf(sf) || 0;
      if (!x.free && cost > s0.z.mana.length) return api.flash(`${nm(s0, id)}の呪文側のコスト${cost}が、マナゾーンのカードの枚数${s0.z.mana.length}より大きいので唱えられません`, 3500), [];
      return [api.mkEff(id, s0.cards[id].n, [{ k: "self", to: "cast", spellSide: true, stay: true, src: id }], "spell")];
    }
    case "a12manaCross": {
      // 中途半端の点検 C：《閃光 イナズマ・カブト》自分のマナゾーンからバトルゾーンに出し、そのサムライ・クリーチャー（x.to）にコストを支払わずにクロスする
      if (!(s0.z.mana || []).includes(x.card) || !(s0.z.battle || []).includes(x.to)) return api.flash("マナゾーンのカードか、クロスするクリーチャーがもうありません", 2500), [];
      api.change(`効果：${nm(s0, x.card)}をマナゾーンからバトルゾーンに出し、${nm(s0, x.to)}にクロスする`, (s) => {
        api.place(s, x.card, "battle");
        if (s.z.battle.includes(x.card) && s.z.battle.includes(x.to)) s.cards[x.card] = { ...s.cards[x.card], cross: x.to };
      });
      return [];
    }
    case "a12evoTop": {
      // 自分の進化クリーチャー（下にカードがあるもの）の一番上のカードだけを置き、すぐ下のカードが残る
      // 中途半端の点検 C：self＝このクリーチャーだけ（超獣軍隊 フォックスリー「このクリーチャーの一番上のカードを手札に戻す」）
      const ids = s0.z.battle.filter((id) => (!x.self || id === x.src) && s0.cards[id].up !== false && /進化/.test((s0.cards[id].c && s0.cards[id].c.t) || "") && (s0.cards[id].under || []).length);
      if (!ids.length) return api.flash(x.self ? "下にカードがないので、一番上のカードだけを動かせません" : "自分の進化クリーチャーはありません", 2500), [];
      api.change(`効果：${ids.map((id) => nm(s0, id)).join("")}の一番上のカードを${x.to === "hand" ? "手札に戻す" : "マナゾーンに置く"}`, (s) =>
        ids.forEach((id) => {
          const [next, ...rest] = s.cards[id].under || [];
          const at = s.z.battle.indexOf(id);
          s.cards[id] = { ...s.cards[id], under: [] };
          s.z.battle.splice(at, 1, next);
          s.cards[next] = { ...s.cards[next], under: rest, tap: !!s.cards[id].tap, bt: s.cards[next].bt != null ? s.cards[next].bt : s.cards[id].bt, up: true }; // 担当 neosick：残るカードは自分がバトルゾーン（下を含む）に来たターン
          s.z.battle.push(id);
          s.z.battle.forEach((g) => s.cards[g].cross === id && (s.cards[g] = { ...s.cards[g], cross: next }));
          s.z.battle.forEach((g) => s.cards[g].aura === id && (s.cards[g] = { ...s.cards[g], aura: next }));
          api.place(s, id, x.to || "mana", { noExl: true });
        })
      );
      return [];
    }
    case "a12killMay": {
      const id = moved.find((y) => s0.z.battle.includes(y));
      if (id == null || !api.afterAtk) return [];
      api.afterAtk(id, "killMay");
      api.change(`効果：${nm(s0, id)}がこのターン攻撃したら、攻撃の後に破壊してもよい`, () => {});
      return [];
    }
    case "a12faceDown": {
      const ids = moved.filter((y) => s0.z.mana.includes(y) && s0.cards[y].up !== false);
      if (!ids.length) return [];
      api.change(`効果：自分のマナゾーンの${ids.map((id) => nm(s0, id)).join("")}を裏向きにする`, (s) => ids.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false })));
      return [];
    }
    default:
      break;
  }
  return [];
}
