// 追加の読み取り（担当 b・3回目）：書き方のゆれを本体が読める形に直す（normB4）・本体にない文を手順にする（extra_b4）
// effects.js の cleanText の最後に normB4 を、parseSentence の追加ルールに extra_b4 を通す。
// 新しい手順 { k: "fxb4", op, text } は SoloPlay.jsx の runStep から fxb4Run で処理する（一人回し・対戦）
let gidB4 = 950000; // 条件（ask）の手順のグループの番号（effects.js・b3 と重ならないように大きい数から）

// ---------- 言い回しの違いをそろえる（cleanText の最後） ----------
export function normB4(t) {
  return (
    String(t || "")
      // 「〈条件〉のカードを1枚、自分のマナゾーンから選ぶ。そのカードを裏向きにして、新しいシールドとして自分のシールドゾーンに加える。」（大神砕シンリョク・ガリバー）
      .replace(/([^、。\n]+?)を1枚、自分のマナゾーンから選ぶ。そのカードを裏向きにして、新しいシールドとして自分のシールドゾーンに加える。/g, "$1を1枚、自分のマナゾーンからシールド化する。")
      // 「〜を合計3枚（体まで）、自分の墓地またはマナゾーンから〜」（「戦慄」の頂 ベートーベン・勝利の頂上 ヴォルグ・イソレイト6th）：いくつかのゾーンから選ぶ数の合計
      .replace(/を合計(\d+)(枚|体)(まで)?、自分の((?:手札|墓地|マナゾーン)(?:、|、?または)(?:手札|墓地|マナゾーン)(?:(?:、|、?または)(?:手札|墓地|マナゾーン))?)から/g, "を$1$2$3、自分の$4から")
      // 「コスト5以下のD2フィールド1枚、自分の手札またはマナゾーンから〜」（獣軍隊X ネオボンバー）：「を」が抜けている
      .replace(/(コスト\d+以下のD2フィールド)(\d+)枚、自分の/g, "$1を$2枚、自分の")
      // 「コスト5以下の進化ではないクリーチャー1体またはコスト5以下のオーラ1枚を、自分のマナゾーンから出してもよい」（マリゴルドIII）
      .replace(/(コスト\d+以下の進化ではないクリーチャー)1体または(コスト\d+以下のオーラ)1枚を、自分のマナゾーンから出してもよい。/g, "$1または$2を1枚、自分のマナゾーンから出してもよい。")
      // 「コスト4以下のエレメントを、自分の、墓地とマナゾーンから最大1つずつ出してもよい」（魔誕妖蟲デンジャラス・ワーム）：墓地とマナゾーンから1つずつ
      .replace(/(コスト\d+以下のエレメント)を、自分の、墓地とマナゾーンから最大1つずつ出してもよい。/g, "$1を1つ、自分の墓地から出してもよい。$1を1つ、自分のマナゾーンから出してもよい。")
      // 「コストの合計が6以下になるように、進化ではない多色クリーチャーを好きな数、自分の手札またはマナゾーンから出す」（蒼き団長 ドギラゴン剣）
      .replace(/(コストの合計が\d+以下になるように、[^、。\n]+?)を好きな数、(自分の(?:手札|マナゾーン|墓地)(?:または(?:手札|マナゾーン|墓地))?から(?:バトルゾーンに)?出(?:す|してもよい)。)/g, "$1を99体まで$2")
      // 誘発のきっかけの書き方のゆれ：「各ターンに一度、自分の〜が攻撃する時」→ 各ターン、（そのターンはじめての1回だけ。allyAtkWatchers の once）
      .replace(/(^|\n)(\s*)各ターンに[一1]度、自分の([^、。\n]{0,30}?)が攻撃する時、/g, "$1$2各ターン、自分の$3が攻撃する時、")
      .replace(/(^|\n)(\s*)各ターン、自分のクリーチャーがはじめて攻撃する時、/g, "$1$2各ターン、自分のクリーチャーが攻撃する時、")
      // 「各ターン、初めて自分が呪文を唱えた時」「各ターンに一度、自分が呪文を唱えた時」→ c の「各ターン、自分がはじめて呪文を唱えた時」（【ONCE:cast】）
      .replace(/(^|\n)(\s*)各ターン(?:、(?:初めて|はじめて)|に[一1]度、)自分が呪文を唱えた時、/g, "$1$2各ターン、自分がはじめて呪文を唱えた時、")
      // 「各ターンに一度、自分のドラゴンが離れた時」→ 本体の leaveWatchers の「各ターンに1度、」
      .replace(/(^|\n)(\s*)各ターンに一度、自分の([^、。\n]{1,20}?)が(離れた|破壊された)時、/g, "$1$2各ターンに1度、自分の$3が$4時、")
      // 「各ターン、相手のクリーチャーがはじめて破壊された時」（撃墜王ガイアール・キラードラゴン）→ b3 の destroyWatchersB3 の「各ターン、はじめて相手のクリーチャーが破壊された時」
      .replace(/(^|\n)(\s*)各ターン、相手のクリーチャーが(?:はじめて|初めて)破壊された時、/g, "$1$2各ターン、はじめて相手のクリーチャーが破壊された時、")
      // 「各ターン1体目の自分の他のクリーチャーがバトルゾーンに出た時」（錦糸王子 テンセル）→ 本体の enterWatchers の「各ターンに1度、」
      .replace(/(^|\n)(\s*)各ターン1体目の自分の(他の)?クリーチャーが(?:バトルゾーンに)?出た時、/g, "$1$2各ターンに1度、自分の$3クリーチャーが出た時、")
      // 「バトルゾーンにある自分の、「シールド・フォース」を持つクリーチャーを1体、自分の手札に戻す。その後、そのクリーチャーをバトルゾーンに出してもよい。」（フォース・リローデッド）
      .replace(/バトルゾーンにある自分の、(「[^」]+」を持つクリーチャー)を1体、自分の手札に戻す。その後、そのクリーチャーをバトルゾーンに出してもよい。/g, "自分の$1を1体、バトルゾーンから手札に戻す。その後、そのクリーチャーを自分の手札からバトルゾーンに出してもよい。")
      // 「バトルゾーンにある自分のワイルド・ベジーズとレインボー・ファントムを、好きな数アンタップしてもよい」（超剛勇幻風ジャガスター）
      .replace(/バトルゾーンにある自分の([^、。\n]+?)と([^、。\n]+?)を、好きな数アンタップしてもよい。/g, "自分の$1または$2を好きな数アンタップしてもよい。")
      // 「〜を1枚、自分の手札から選んでもよい。そうしたら、そのカードをコストを支払わずに使う。」（ブレイン珊瑚の仙樹）
      .replace(/([^、。\n]+?)を1枚、自分の手札から選んでもよい。そうしたら、そのカードをコストを支払わずに使う。/g, "$1を1枚、自分の手札からコストを支払わずに使ってもよい。")
      // 「カードを3枚、自分のマナゾーンから選ぶ。そのうちの1枚を手札に戻し、他の1枚を自分の山札の一番下に置き、残りの1枚を山札の一番上に置く。」（パーロック〜呪われし航海〜）：1枚ずつ選んで置く
      .replace(/カードを3枚、自分のマナゾーンから選ぶ。そのうちの1枚を手札に戻し、他の1枚を自分の山札の一番下に置き、残りの1枚を山札の一番上に置く。/g, "カードを1枚、自分のマナゾーンから手札に戻す。カードを1枚、自分のマナゾーンから山札の一番下に置く。カードを1枚、自分のマナゾーンから山札の一番上に置く。")
      // 「クリーチャーを1体、自分の墓地から選ぶ。それがコスト4以下の魔導具なら、バトルゾーンに出す。それ以外なら手札に加える。」（堕魔 ヴァイシング）
      .replace(/クリーチャーを1体、自分の墓地から選ぶ。それが(コスト\d+以下の[^、。\n]+?)なら、バトルゾーンに出す。それ以外なら手札に加える。/g, "$1のクリーチャーを1体、自分の墓地からバトルゾーンに出してもよい。そうしなければ、クリーチャーを1体、自分の墓地から手札に加える。")
      // 「バトルゾーンにある自分の光のコマンド1体につき、山札の上から1枚目を裏向きのまま、新しいシールドとして自分のシールドゾーンに置いてもよい」（革命天王 ミラクルスター）
      // 「それがすべて同じコストのクリーチャーなら出す」（ガチャンコ ガチロボ）→ 本体の「それがすべてコストが同じクリーチャーなら、出す」
      .replace(/それがすべて(?:同じコストのクリーチャー|コストが同じクリーチャー)なら(?:、)?出す。/g, "それがすべてコストが同じクリーチャーなら、表向きにしたカードをすべて出す。")
      .replace(/(バトルゾーンにある自分の[^、。\n]+?1体につき、)山札の上から1枚目を裏向きのまま、新しいシールドとして自分のシールドゾーンに置(く|いてもよい)。/g, "$1自分の山札の上から1枚目をシールドゾーンに置$2。")
  );
}

// ---------- 本体で「手で処理」になった文 ----------
export function extra_b4(s0, ctx) {
  const s = String(s0 || "").trim();
  let m;
  // 「ターンの残りをとばす」（終末の時計 ザ・クロック・次元波導魔法 HAL・偽代助演 スケプティック）
  if (/^【MAGATSU】。?$/.test(s)) return [{ k: "modes", n: 1, text: "山札の上2枚を新しいシールドにするか選ぶ", options: [{ text: "シールドにする（ほかのシールドは山札の下へ）", steps: [{ k: "fxb4", op: "magatsu", text: "山札の上から2枚を新しいシールドにし、ほかのシールドをシャッフルして山札の一番下に置く" }] }, { text: "しない", steps: [] }] }]; // 続き16：猛菌封魔マガツカゼ
  if (/^【AFTERKILL】。?$/.test(s)) return [{ k: "fxb4", op: "afterKill", text: "その攻撃の後、攻撃している相手のクリーチャーを破壊する" }]; // 続き16：怪魔城 ポチョムキン
  if (/^その攻撃の後、(?:その)?ターンの残りをとばす。?$/.test(s)) return [{ k: "fxb4", op: "skipturn", afterAtk: true, text: "その攻撃の後、ターンの残りをとばす（そのターンの終わりの効果も起きない）" }]; // 436：完全不明（相手の攻撃が終わってから）
  if (/^(?:その後、)?(?:この|その)?ターンの残りをとばす。?$/.test(s)) return [{ k: "fxb4", op: "skipturn", text: "ターンの残りをとばす（そのターンの終わりの効果も起きない）" }];
  if (/^(?:その後、)?(?:この|その)?ターンの残りをとばしてもよい。?$/.test(s)) return [{ k: "modes", n: 1, text: "ターンの残りをとばすか選ぶ", options: [{ text: "とばす", steps: [{ k: "fxb4", op: "skipturn", text: "ターンの残りをとばす（そのターンの終わりの効果も起きない）" }] }, { text: "とばさない", steps: [] }] }]; // 常在2：終末の監視者 ジ・ウォッチ
  // 「（自分のターンの終わりに、）バトルゾーンにある自分のクリーチャーがこのクリーチャーだけであれば、自分の墓地に置く」（戦慄の剛将アブリン・鬼眼怪人スカルカッター）
  if (/^バトルゾーンにある自分のクリーチャーがこのクリーチャーだけであれば、(?:このクリーチャーを)?自分の墓地に置く。?$/.test(s)) return [{ k: "fxb4", op: "alone", text: "自分のクリーチャーがこのクリーチャーだけなら、このクリーチャーを墓地に置く" }];
  // 「そうしなければ、このクリーチャーを自分の墓地に置く」（ギガベロス）
  if ((m = s.match(/^(?:そうしなければ|そうでなければ|それができなければ)、このクリーチャーを(?:自分の)?(墓地|手札|マナゾーン)に(?:置く|戻す|加える)。?$/)))
    return [{ k: "self", to: { 墓地: "grave", 手札: "hand", マナゾーン: "mana" }[m[1]], bottom: false, may: false, elsePrev: true }];
  // 「その攻撃の終わりまで、このクリーチャーは「W・ブレイカー」を得てもよい」（機動剛勇ラスト・モモタロウ）：得るかを先に聞く
  if ((m = s.match(/^その攻撃の終わりまで、(?:このクリーチャーは「([WTQG]・ブレイカー)」を得て|このクリーチャーに「([WTQG]・ブレイカー)」を与えて)もよい。?$/))) { // 中途半端の点検 3：「〜に「G・ブレイカー」を与えてもよい」（超銀河剣 THE FINAL）
    m[1] = m[1] || m[2];
    const g = ++gidB4;
    return [
      { k: "ask", neg: false, text: `その攻撃の終わりまで「${m[1]}」を得る`, g },
      { k: "grant", target: "self", f: null, until: "turn", text: `この攻撃の間、このクリーチャーは「${m[1]}」を得る`, power: 0, kws: [m[1]], bplus: 0, ig: g },
    ];
  }
  // 「その後、選んだ呪文をコストを支払わずに墓地から唱える」（混沌紳士 トリックスタァ）：直前に墓地に置いた（選んだ）カードを唱える
  // 「それらの呪文を自分の墓地からコストを支払わずに唱えてもよい」（ローゼス・イノベーション：手札から捨てた呪文）
  if ((m = s.match(/^(?:その後、)?(?:選んだ呪文をコストを支払わずに(?:自分の)?墓地から|それらの呪文を(?:自分の)?墓地からコストを支払わずに)唱え(る|てもよい)。?$/)) && ctx && Array.isArray(ctx.steps) && ctx.steps.some((y) => y.k === "pick" && y.to === "grave"))
    return [{ k: "pick", from: "grave", n: 99, upTo: m[1] !== "る", may: m[1] !== "る", to: "cast", f: { type: "呪文" }, onlyMoved: true, cond: "選んだ呪文（いま墓地に置いたもの。コストを支払わずに唱える）", ...(ctx.steps[ctx.steps.length - 1].k === "pick" && ctx.steps[ctx.steps.length - 1].to === "grave" ? { ifPrev: true } : {}) }];
  // 「（こうして破壊したクリーチャーがディスタスなら、）それを自分の墓地から出す」（バベル・アゲイン）：前に自分のクリーチャーを破壊（墓地へ）しているときだけ
  if ((m = s.match(/^それを自分の墓地から(?:バトルゾーンに)?出(す|してもよい)。?$/)) && ctx && Array.isArray(ctx.steps) && ctx.steps.some((y) => y.k === "pick" && y.from === "battle" && y.to === "grave"))
    return [{ k: "pick", from: "grave", n: 1, upTo: false, may: m[1] !== "す", to: "battle", f: {}, onlyMoved: true, cond: "そのクリーチャー（こうして墓地に置いたもの）" }];
  // 「（自分のシールドを1つ見る。）それを手札に加えてもよい」（キール・ロワイヤル）：見たシールドを手札に
  if (/^それを手札に加えてもよい。?$/.test(s) && ctx && Array.isArray(ctx.steps) && ctx.steps.length && ctx.steps[ctx.steps.length - 1].k === "pick" && ctx.steps[ctx.steps.length - 1].from === "shield" && ctx.steps[ctx.steps.length - 1].to === "view")
    return [{ k: "pick", from: "shield", n: 1, upTo: false, may: true, to: "hand", f: {}, onlyMoved: true, cond: "見たシールド" }];
  // 「その攻撃の終わりまで、このクリーチャーのパワーを+7000してもよい」（ゴルドーザ ＜ドラギリア.Star＞）：するかを先に聞く
  if ((m = s.match(/^その攻撃の終わりまで、このクリーチャーのパワーを\+(\d+)してもよい。?$/))) {
    const g = ++gidB4;
    return [
      { k: "ask", neg: false, text: `その攻撃の終わりまでパワーを+${m[1]}する`, g },
      { k: "grant", target: "self", f: null, until: "turn", text: `この攻撃の間、このクリーチャーのパワーを+${m[1]}する`, power: +m[1], kws: [], bplus: 0, ig: g },
    ];
  }
  // 「その後、（こうして）選んだクリーチャーのコストと同じ枚数、自分の山札の上から墓地に置く（てもよい）」（昇邪淵・天邪羅数・超霊淵 ヤバーダン＝ロウ）：直前に選んだ相手のクリーチャー
  if ((m = s.match(/^(?:その後、)?(?:こうして)?選んだクリーチャーのコストと同じ枚数、自分の山札の上から(?:カードを)?墓地に置(く|いてもよい)。?$/)) && ctx && Array.isArray(ctx.steps) && ctx.steps.length && ctx.steps[ctx.steps.length - 1].k === "oact")
    return [{ k: "fxb4", op: "millcost", may: m[1] !== "く", text: `選んだクリーチャーのコストと同じ枚数、自分の山札の上から墓地に置く${m[1] !== "く" ? "（任意）" : ""}` }];
  // 「その後、そのクリーチャーが持っていた文明の数だけ、自分の山札の上からカードをマナゾーンに置く」（生魂転霊）：直前に破壊した自分のクリーチャー
  if (/^(?:その後、)?そのクリーチャーが持っていた文明の数だけ、自分の山札の上からカードをマナゾーンに置く。?$/.test(s) && ctx && Array.isArray(ctx.steps) && ctx.steps.length && ctx.steps[ctx.steps.length - 1].k === "pick" && ctx.steps[ctx.steps.length - 1].from === "battle")
    return [{ k: "fxb4", op: "civmana", text: "そのクリーチャーが持っていた文明の数だけ、山札の上からマナゾーンに置く" }];
  // 「（〜を出してもよい。）出さなければ、自分のシールドを1つ墓地に置く」（プランDG）
  if (/^出さなければ、自分のシールドを1つ墓地に置く。?$/.test(s)) return [{ k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "墓地に置くシールド", elsePrev: true }];
  // 「バトルゾーンとマナゾーンにある自分のカードの中から合計3枚選び、墓地に置いてもよい」（時空の悪魔龍 ディアボロス ZZ）
  // 「バトルゾーンまたはマナゾーンから自分のカードを3枚選び、山札に加えてシャッフルしてもよい」（時空の支配者ディアボロス Z）
  if ((m = s.match(/^(?:バトルゾーンとマナゾーンにある自分のカードの中から合計(\d+)枚選び|バトルゾーンまたはマナゾーンから自分のカードを(\d+)枚選び)、(墓地に置い|山札に加えてシャッフルし)てもよい。?$/))) {
    const n = +(m[1] || m[2]);
    const deck = /山札/.test(m[3]);
    return [
      { k: "pick", from: "battle", from2: "mana", n, upTo: false, may: true, to: deck ? "deck" : "grave", bottom: false, tap: false, f: {}, cond: `自分のカード（バトルゾーンとマナゾーンから合計${n}枚）` },
      ...(deck ? [{ k: "shuffle", ifPrev: true }] : []),
    ];
  }
  return null;
}

// ---------- 手順の処理（SoloPlay.jsx の runStep から） ----------
// api: { s0, src, cur（処理中の効果）, vs, oppTurn, change, place, flash, isCreature, costOf, civsOf, oppCard, mkEff, send, skipRest }
export function fxb4Run(x, api) {
  const s0 = api.s0;
  const nm = (id) => `《${(s0.cards[id] && s0.cards[id].n) || "カード"}》`;
  switch (x.op) {
    case "cherenko": {
      // 続き17：チェレンコ：シールド・プラスで重ねた束を見て、1枚を山札の一番上へ（選ぶ手順を新しい効果として出す）
      const sh = api.cur && api.cur.stackT;
      if (sh == null || !s0.cards[sh] || !(s0.z.shield || []).includes(sh)) return [];
      const ids = [sh, ...(s0.cards[sh].under || [])];
      return [api.mkEff(x.src, (s0.cards[x.src] && s0.cards[x.src].n) || "チェレンコ", [{ k: "modes", n: 1, text: `シールドの束（${ids.map((id) => `《${s0.cards[id].n}》`).join("")}）から、山札の一番上に置く1枚を選ぶ`, options: ids.map((id) => ({ text: `《${s0.cards[id].n}》を山札の一番上へ`, steps: [{ k: "fxb4", op: "stackTop", id, sh, src: x.src }] })) }], "creature")];
    }
    case "stackTop": {
      const { id, sh } = x;
      if (!s0.cards[sh] || !(s0.z.shield || []).includes(sh)) return [];
      api.change(`効果：シールドの束から《${s0.cards[id].n}》を山札の一番上に置く`, (s) => {
        const under = (s.cards[sh].under || []).slice();
        if (id === sh) {
          if (!under.length) { s.z.shield = s.z.shield.filter((y) => y !== sh); }
          else { const [top, ...rest] = under; s.z.shield = s.z.shield.map((y) => (y === sh ? top : y)); s.cards[top] = { ...s.cards[top], under: rest }; }
          s.cards[sh] = { ...s.cards[sh], under: [], up: false, tap: false };
        } else {
          s.cards[sh] = { ...s.cards[sh], under: under.filter((y) => y !== id) };
          s.cards[id] = { ...s.cards[id], up: false, tap: false };
        }
        s.z.deck = [id, ...s.z.deck.filter((y) => y !== id)];
      });
      return [];
    }
    case "backBorrow": {
      // 続き17：水神 ミヅハノメノカミ（相手の画面）：いま墓地に置いたクリーチャーの名前をかけた側に返し、その「出た時」の能力をかけた側が使う
      const mv = ((api.cur && api.cur.moved) || []).filter((id) => s0.cards[id] && (s0.z.grave || []).includes(id));
      const names = mv.map((id) => s0.cards[id].n).filter(Boolean);
      if (!names.length || !api.send) return [];
      api.send({ t: "act", by: x.by || "カード", text: `${names.map((n) => `《${n}》`).join("")}の「出た時」の能力を使う（任意）`, special: "h3", steps: names.map((n) => ({ k: "borrow", ref: "oppn", names: [n], may: true })), idx: null, names: null });
      api.change(`墓地に置いた${names.map((n) => `《${n}》`).join("")}を相手に知らせた（相手がその「出た時」の能力を使う）`, () => {});
      return [];
    }
    case "forsuRace": {
      // 続き17：守護聖天フォルス・リュード「相手は種族をひとつ選ぶ」：相手の画面には聞けないので、相手のバトルゾーン（なければマナ・墓地）で一番多い種族を相手が選んだことにする（仮）
      const os = api.os || {};
      const names = [...(os.battle || []).map((b) => (b && typeof b === "object" ? b.n : b)), ...(!(os.battle || []).some((b) => b && b.n) ? [...(os.mana || []), ...(os.grave || [])].map((b) => (b && typeof b === "object" ? b.n : b)) : [])].filter(Boolean);
      const cnt = {};
      names.forEach((n) => { const c = api.oppCard && api.oppCard(n); ((c && c.r) || []).forEach((r) => (cnt[r] = (cnt[r] || 0) + 1)); });
      const race = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || null;
      api.change(race ? `${nm(x.src)}：相手は種族「${race}」を選んだ（相手の場で一番多い種族（仮））。それ以外のクリーチャーとバトルする時、自分のクリーチャーのパワー+6000` : `${nm(x.src)}：相手の種族がわからないので、すべてのクリーチャーとのバトルでパワー+6000（仮）`, (s) => { if (s.cards[x.src]) s.cards[x.src] = { ...s.cards[x.src], forsuR: race || "（なし）" }; });
      return [];
    }
    case "tamaCre": {
      // 続き17：Law儿-怪Hawk：このターン、自分のクリーチャーではないタマシードはすべてクリーチャー（W・ブレイカー・パワー8000）
      api.change(`${nm(x.src)}の能力：このターン、自分のクリーチャーではないタマシードはすべて、クリーチャーになり「W・ブレイカー」を得てパワー8000`, (s) => { s.tamaCreT = `${s.turn}:${api.turnKey || "me"}`; });
      return [];
    }
    case "magatsu": {
      // 続き16：猛菌封魔マガツカゼ：山札の上2枚を裏向きのまま新しいシールドに。前からあったシールドはシャッフルして山札の一番下へ
      api.change(`${nm(x.src)}の能力：山札の上から2枚を新しいシールドにし、ほかのシールドを山札の一番下へ`, (s) => {
        const old = s.z.shield.slice();
        const top = s.z.deck.slice(0, 2);
        if (!top.length) return;
        top.forEach((id) => api.place(s, id, "shield"));
        const mix = old.slice();
        for (let i = mix.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [mix[i], mix[j]] = [mix[j], mix[i]]; }
        mix.forEach((id) => s.z.shield.includes(id) && api.place(s, id, "deck", { bottom: true }));
      });
      return [];
    }
    case "afterKill": {
      // 続き16：相手の攻撃の後に、攻撃したクリーチャーを破壊する（相手の画面の「攻撃の後」の予約に入れてもらう）
      if (api.oppTurn && api.vs) api.send({ t: "afterkill", by: (s0.cards[x.src] && s0.cards[x.src].n) || "" });
      else if (api.oppTurn) api.flash(`${nm(x.src)}：一人回しでは、攻撃の後に相手のクリーチャーを手で破壊してください`, 4000);
      return [];
    }
    case "skipturn": {
      // 相手のターン（S・トリガーなど）：対戦では相手に知らせて、相手のターンの残りをとばしてもらう
      if (api.oppTurn) {
        if (api.vs) {
          api.send({ t: "skipturn", by: (s0.cards[x.src] && s0.cards[x.src].n) || "", ...(x.afterAtk ? { after: "atk" } : {}) });
          api.flash(`${nm(x.src)}：相手のターンの残りをとばします（相手はこの処理のあとターンを終える）`, 4000);
        } else {
          api.change(`効果：相手のターンの残りをとばす（${nm(x.src)}）`, (s) => void (s.oppAtk = false));
          api.flash(`${nm(x.src)}：相手のターンの残りをとばします（一人回しでは、相手の攻撃をここで終えます）`, 4000);
        }
        if (!x.afterAtk && api.skipDrop) api.skipDrop();
        return [];
      }
      api.skipRest(x.src);
      if (!x.afterAtk && api.skipDrop) api.skipDrop(true);
      api.flash(`${nm(x.src)}：このターンの残りをとばします（処理中の効果が終わったら、ターンの終わりの効果を使わずにターンを終えます）`, 4500);
      return [];
    }
    case "alone": {
      const mine = s0.z.battle.filter((id) => s0.cards[id].up !== false && api.isCreature(s0.cards[id].c));
      if (mine.length === 1 && mine[0] === x.src) api.change(`効果：自分のクリーチャーが${nm(x.src)}だけなので、墓地に置く`, (s) => api.place(s, x.src, "grave"));
      return [];
    }
    case "millcost": {
      // 選んだ相手のクリーチャー（対戦で選んだ名前）のコスト。一人回しでは相手のカードがないので手で
      const nmO = (api.cur && api.cur.oNames && api.cur.oNames[0]) || null;
      const cd = nmO && api.oppCard ? api.oppCard(nmO) : null;
      const n = cd ? api.costOf(cd) || 0 : null;
      if (n == null && api.vs && !nmO) return api.flash("選んだクリーチャーがいないので、山札からは置きません", 2500), []; // 12-26 combo：《昇邪淵》を相手のクリーチャーがいない時に唱えた（605.2b）
      if (n == null) return api.flash(`${x.text}：選んだクリーチャーのコストがわからないので、手で処理してください`, 3500), [];
      if (!n || !s0.z.deck.length) return api.flash(`${x.text}：コスト${n}なので置きません`, 2500), [];
      const go = () => api.change(`効果：選んだ《${nmO}》のコスト${n}と同じ枚数、山札の上から墓地へ`, (s) => {
        for (let i = 0; i < n && s.z.deck.length; i++) api.place(s, s.z.deck[0], "grave");
      });
      if (!x.may) return go(), [];
      // してもよい：置くかを聞く（はい／いいえ）
      return [api.mkEff(x.src, (s0.cards[x.src] && s0.cards[x.src].n) || "効果", [{ k: "top", n, to: "grave", tap: false, up: false, may: true }], (api.cur && api.cur.kind) || "creature")];
    }
    case "civmana": {
      const mv = ((api.cur && api.cur.moved) || []).filter((id) => s0.cards[id]);
      if (!mv.length) return [];
      const n = api.civsOf(s0.cards[mv[0]].c).length;
      if (!n || !s0.z.deck.length) return [];
      api.change(`効果：《${s0.cards[mv[0]].n}》の文明の数（${n}）だけ、山札の上からマナゾーンへ`, (s) => {
        for (let i = 0; i < n && s.z.deck.length; i++) api.place(s, s.z.deck[0], "mana");
      });
      return [];
    }
    default:
      api.flash(`${x.text || "効果"}：手で処理してください`, 3000);
      return [];
  }
}
