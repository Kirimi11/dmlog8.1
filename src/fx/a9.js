// 追加の文の読み取り（担当 a・9回目）
// normA9：cleanText の最後のほうで、読める書き方に言いかえる（何文にもまたがる効果は【A9:〜】の印にまとめる）
// extra_a9：本体で「手で処理」になった文を手順にする（effects.js の parseSentence の最後の読み取りから呼ぶ）
// 新しい手順の種類は作らない（pick・look・rest・modes・ask・oact・opp・note・top・draw・xturn・fxa later など、今ある手順だけ）

const MARK = "a9"; // 自分で作った「選ぶ」手順の印（続く文を [] にするとき見る）
const last = (ctx) => (ctx && ctx.steps && ctx.steps.length ? ctx.steps[ctx.steps.length - 1] : null);
const gid = () => 9.1e8 + Math.floor(Math.random() * 1e6);
const memo = (s) => [{ k: "note", text: `覚えておく効果：${s}。`, memo: true }];

// ---------- 言いかえ ----------
export function normA9(t) {
  let s = String(t || "");
  // 「このターン、相手のクリーチャー1体のパワーは、自分の墓地にあるカード1枚につき−1000される」（S級不死 デッドエンドゾーン）
  s = s.replace(/(?:その|この)ターン、相手のクリーチャー1体のパワーは、自分の墓地にあるカード1枚につき[−\-－]1000される。/g, "相手のクリーチャーを1体選び、このターン、そのクリーチャーのパワーを自分の墓地にあるカード1枚につき-1000する。");
  // 鳥速火炎弾：選ぶ → 山札の上から墓地 → コストをくらべて破壊
  // 鬼ヶ王魔 エンド・ジャオウガ：「そのターンの終わりに」は追加したターンの終わり（このターンではない）
  s = s.replace(/シールドが1つもないプレイヤーがいて、追加ターン中でなければ、このターンの後にもう一度自分のターンを行ってもよい。そうしたら、そのターンの終わりに自分のクリーチャーをすべて破壊する。/g, "【A9:JAOUGA】。");
  s = s.replace(/バトルゾーンにある相手のクリーチャーを1体選ぶ。その後、自分の山札の上から1枚目を墓地に置く。選んだクリーチャーのコストが、墓地に置いたカードのコストより小さければ、そのクリーチャーを破壊する。/g, "【A9:TORISOKU】。");
  // 魂の呼び声：種族を選んで、名前の異なるクリーチャーを3体まで山札の上へ
  s = s.replace(/種族を1つ選び、自分の山札を見る。その中から、選んだ種族を持ち名前が異なるクリーチャーを3体まで表向きにする。その後、自分の山札をシャッフルし、それらを好きな順序で山札の上に置く。/g, "【A9:TAMASHII】。");
  // 【問3】 ジーン：相手が選ぶかどうか（「自分の墓地」はこのカードの持ち主の墓地）
  s = s.replace(/相手は、自分の墓地からクリーチャーを2体選んでもよい。相手がそうしたら、それらを自分の手札に戻す。相手がそうしなかったら、もしくはできなければ、カードを2枚引く。/g, "【A9:JEAN】。");
  // 神歌と繚嵐の扉：山札の上から4枚、相手が選んだクリーチャーを出す
  s = s.replace(/自分の山札の上から4枚を表向きにし、その中からクリーチャーを1体、相手に選ばせる。そのクリーチャーを出し、残りを好きな順序で山札の下に置く。/g, "【A9:SHINKA4】。");
  // 星宿の巫女 アセビ＝アンドロメダ＝クシナダ
  s = s.replace(/山札の上から5枚を表向きにし、その中から名前が異なるフィールドを好きな数手札に加える。その後、残りの中から1枚を自分の超次元ゾーンに、それ以外を好きな順序で山札の下に置く。/g, "【A9:ASEBI】。");
  return s;
}

// いずれかのプレイヤーのシールドを選ぶ効果：自分のシールドか相手のシールドかを選ぶ
const shieldModes = (text, mine, opp) => [
  { k: "modes", n: 1, rep: false, ifPrev: false, a9: MARK, text, options: [{ text: "自分のシールドを選ぶ", steps: mine }, { text: "相手のシールドを選ぶ", steps: opp }, ...(/もよい/.test(text) ? [{ text: "選ばない", steps: [] }] : [])] },
];

// ---------- 文の読み取り ----------
export function extra_a9(s0, ctx) {
  const s = String(s0 || "").trim().replace(/[。.]$/, "");
  const lp = last(ctx);
  let m;

  // B・A・D・S（呪文）：コストを少なくして唱えたなら、手札を1枚捨てる（コストを少なくするのは使う時に手で）
  if ((m = s.match(/^B・A・D・S\s*(\d+)$/))) {
    const g = gid();
    return [
      { k: "ask", neg: false, text: `B・A・D・S ${m[1]}でコストを${m[1]}少なくして唱えた`, g },
      { k: "pick", from: "hand", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "B・A・D・S：捨てる手札", ig: g },
    ];
  }

  // 「これらのクリーチャーが出ることによって起こる効果やルールはすべて無視する」：直前に出したクリーチャーの「出た時」を使わない
  if (/^これらのクリーチャーが出る(?:こと|事)によって起こる効果(?:やルール)?(?:は)?(?:すべて)?(?:を)?無視する$/.test(s)) {
    const st = (ctx && ctx.steps) || [];
    let hit = false;
    for (let i = st.length - 1; i >= 0 && i >= st.length - 3; i--) {
      const y = st[i];
      if (!y) continue;
      if (y.k === "oact" && y.special === "h3" && (y.steps || []).some((z) => z.to === "battle")) { y.steps.forEach((z) => z.to === "battle" && ((z.noEtb = true), (z.etb = false), (z.noEntAll = 1))); hit = true; continue; } // 全カード点検 ga：ACE-Agony（相手が出す分も「出た時」を使わない）
      if ((y.k === "pick" || y.k === "all") && y.to === "battle") {
        y.noEtb = true;
        y.noEntAll = 1; // Q&A 47927・44182：ほかのカードの「クリーチャーが出た時」もトリガーしない
        y.etb = false;
        hit = true;
        break;
      }
      if (y.k === "opp" && !/無視/.test(y.text || "")) y.text = `${y.text}（出たことで起こる効果やルールは無視）`;
    }
    return hit ? [] : [{ k: "note", text: "出たクリーチャーの「出た時」の能力は使わない" }];
  }
  // 「各プレイヤーは、すべてのクリーチャーを自身のマナゾーンから出す」（轟破天九十九語）
  if (/^各プレイヤーは、すべてのクリーチャーを自身のマナゾーンから出す$/.test(s))
    return [
      { k: "all", from: "mana", to: "battle", bottom: false, tap: false, may: false, f: { type: "クリーチャー" }, cond: "マナゾーンのクリーチャー" },
      { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", steps: [{ k: "all", from: "mana", to: "battle", bottom: false, tap: false, may: false, f: { type: "クリーチャー" }, cond: "マナゾーンのクリーチャー", noEtb: true }], text: "相手も、すべてのクリーチャーを自身のマナゾーンから出す（出たことで起こる効果は無視）" }, // 全カード点検 fc：相手の画面で処理
    ];

  // 「プレイヤーを一人選び、その墓地からカードを2枚まで選ぶ。そのプレイヤーは選ばれたカードを自身の山札の一番上に置き、山札をシャッフルする」（超次元エクストラ・ホール）
  if (/^プレイヤーを一人選び、その墓地からカードを2枚まで選ぶ$/.test(s))
    return [
      {
        k: "modes", n: 1, rep: false, ifPrev: false, a9: MARK, text: "プレイヤーを1人選び、その墓地からカードを2枚まで選んで山札に加えてシャッフルする",
        options: [
          { text: "自分を選ぶ", steps: [{ k: "pick", from: "grave", n: 2, upTo: true, may: false, to: "deck", bottom: false, f: {}, cond: "山札に加える墓地のカード" }, { k: "shuffle" }] },
          { text: "相手を選ぶ", steps: [{ k: "oact", who: "me", zone: "grave", n: 2, upTo: true, may: true, f: {}, tapf: null, cond: "相手の墓地のカード", to: "deck", shuf: true, text: "相手の墓地からカードを2枚まで選び、相手はそれを山札の一番上に置いてシャッフルする" }] /* 常在2：相手の画面で動かしてシャッフル（vsApply の shuf） */ },
        ],
      },
    ];
  if (/^そのプレイヤーは選ばれたカードを自身の山札の一番上に置き、山札をシャッフルする$/.test(s) && lp && lp.a9 === MARK) return [];

  // 鬼ヶ王魔 エンド・ジャオウガ：追加ターン
  if (s === "【A9:JAOUGA】") {
    const g = gid();
    return [
      { k: "ask", neg: false, text: "シールドが1つもないプレイヤーがいて、追加ターン中ではない（このターンの後にもう一度自分のターンを行う）", g },
      { k: "xturn", text: "このターンの後に自分のターンを追加する", ig: g },
      // 担当 a（10回目）：追加したターン（次の自分のターン）の終わりに破壊する予約（fxa later の dt。src/fx/a_run.js）
      { k: "fxa", op: "later", dt: 1, steps: [{ k: "all", from: "battle", to: "grave", bottom: false, tap: false, may: false, f: { type: "クリーチャー" }, cond: "クリーチャー" }], text: "追加したターンの終わりに：自分のクリーチャーをすべて破壊する", ig: g },
    ];
  }

  // 印にまとめた効果
  if (s === "【A9:TORISOKU】") {
    const g = gid();
    return [
      { k: "note", text: "バトルゾーンにある相手のクリーチャーを1体選ぶ（どれにするか先に決めておく）" },
      { k: "top", n: 1, up: true, tap: false, to: "grave", may: false },
      { k: "ask", neg: false, text: "選んだクリーチャーのコストが、墓地に置いたカードのコストより小さければ", g },
      { k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: { type: "クリーチャー" }, tapf: null, cond: "選んだクリーチャー", text: "選んだクリーチャーを破壊する", ig: g },
    ];
  }
  if (s === "【A9:TAMASHII】")
    return [
      { k: "modes", declRace: true, n: 1, text: "種族を1つ選ぶ", options: [{ text: "（種族を選ぶ）", steps: [] }] }, // 443
      { k: "pick", from: "deck", n: 3, upTo: true, may: false, to: "deck", bottom: false, f: { type: "クリーチャー", memoRace: true, difName: true }, cond: "選んだ種族を持ち名前が異なるクリーチャー（表向きにして、シャッフルの後に山札の上へ）" },
      { k: "shuffle", keepTop: "moved", ifPrev: true },
      { k: "shuffle", elsePrev: true },
    ];
  if (s === "【A9:JEAN】")
    return [
      {
        k: "modes", n: 1, rep: false, ifPrev: false, text: "相手は、自分の墓地からクリーチャーを2体選んでもよい（選ぶかどうかは相手が決める）",
        options: [
          { text: "相手が2体選んだ", steps: [{ k: "pick", from: "grave", n: 2, upTo: false, may: false, to: "hand", f: { type: "クリーチャー" }, cond: "相手が選んだクリーチャー" }] },
          { text: "相手が選ばなかった（選べない）", steps: [{ k: "draw", n: 2 }] },
        ],
      },
    ];
  if (s === "【A9:SHINKA4】")
    return [
      { k: "look", n: 4, may: false, open: true },
      { k: "pick", from: "look", n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー" }, cond: "相手が選んだクリーチャー（相手に選んでもらう）" },
      { k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true },
    ];
  if (s === "【A9:ASEBI】")
    return [
      { k: "look", n: 5, may: false, open: true },
      { k: "pick", from: "look", n: 99, upTo: true, may: false, to: "hand", bottom: false, tap: false, f: { word: "フィールド" }, cond: "名前が異なるフィールド" },
      { k: "pick", from: "look", n: 1, upTo: false, may: false, to: "hyper", bottom: false, tap: false, f: {}, cond: "超次元ゾーンに置くカード" },
      { k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true },
    ];

  // 成長の揺り籠：選んだクリーチャーと同じ名前のクリーチャーを2体まで
  if (/^自分の山札を見て、そのクリーチャーと同じ名前のクリーチャーを2体まで選び、相手に見せてから自分の手札に加える$/.test(s))
    return [{ k: "pick", from: "deck", n: 2, upTo: true, may: false, to: "hand", bottom: false, tap: false, f: { type: "クリーチャー", nameMoved: true }, cond: "選んだクリーチャーと同じ名前のクリーチャー（相手に見せる）" }];

  // 相手がシールドを選ぶ（憎悪と怒りの獄門・ロスト・チョイス）
  if (/^自分のシールドと同じ数のシールドを、相手は自身のシールドゾーンから選ぶ$/.test(s) || /^自分のシールド1つにつき、相手は自身のシールドを1つ選ぶ$/.test(s))
    return [{ k: "opp", text: `${s}（自分のシールドの数だけ、相手が残すシールドを選ぶ）` }];

  // いずれかのプレイヤーのシールド
  // アゲアゲ・マイコー
  if (/^いずれかのプレイヤーのシールドゾーンからシールドを1つ選んでもよい$/.test(s))
    return shieldModes("いずれかのプレイヤーのシールドを1つ選んでもよい（持ち主の山札の一番下に置き、山札の上から1枚を新しいシールドにする）", [
      { k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "deck", bottom: true, f: {}, cond: "山札の一番下に置くシールド" },
      { k: "top", n: 1, up: false, tap: false, to: "shield", may: false, ifPrev: true },
    ], [{ k: "oact", who: "me", zone: "shield", n: 1, upTo: false, may: false, to: "deck", bottom: true, topSh: 1, f: {}, tapf: null, cond: "", text: "相手のシールドを1つ選ぶ。相手はそれを山札の一番下に置き、山札の上から1枚目を裏向きのまま新しいシールドにする" }]);
  if (/^そうしたら、その持ち主はそれを自身の山札の一番下に置き、その後、自身の山札の上から1枚目を裏向きのまま、新しいシールドとしてシールドゾーンに置く$/.test(s) && lp && lp.a9 === MARK) return [];
  // 雷雲ドワン
  if (/^シールドを1つ選んで見る$/.test(s))
    return shieldModes("シールドを1つ選んで見る。その持ち主に、山札の一番下に置かせてもよい（そうしたら山札の上から1枚を新しいシールドにする）", [
      { k: "pick", from: "shield", n: 1, upTo: false, may: true, to: "deck", bottom: true, f: {}, cond: "見たシールド（山札の一番下に置くなら選ぶ）" },
      { k: "top", n: 1, up: false, tap: false, to: "shield", may: false, ifPrev: true },
    ], [{ k: "oshv", n: 1, grave: false, refill: false }, { k: "oact", who: "me", zone: "shield", n: 1, upTo: true, may: true, to: "deck", bottom: true, topSh: 1, f: {}, tapf: null, cond: "", text: "見たシールドを山札の一番下に置かせるなら選ぶ（相手は山札の上から1枚目を裏向きのまま新しいシールドにする）" }]); // 464
  if (lp && lp.a9 === MARK && (/^その持ち主にそれを、自身の山札の一番下に好きな順序で置かせてもよい$/.test(s) || /^そうしたら、そのプレイヤーは、自身の山札の上から1枚目を裏向きのまま、新しいシールドとしてシールドゾーンに置く$/.test(s))) return [];
  // アクア警備員 ラスト
  if (/^(?:その後、)?いずれかのシールドゾーンからシールドをひとつ選ぶ$/.test(s))
    return shieldModes("いずれかのシールドを1つ選ぶ（持ち主の山札に加えてシャッフルし、ターンの終わりに山札の上から1枚を新しいシールドにする）", [
      { k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "deck", bottom: false, f: {}, cond: "山札に加えるシールド" },
      { k: "shuffle", ifPrev: true },
      { k: "fxa", op: "later", ifPrev: true, steps: [{ k: "top", n: 1, up: false, tap: false, to: "shield", may: false }], text: "ターンの終わりに：山札の上から1枚目を裏向きのまま新しいシールドにする" },
    ], [{ k: "oact", who: "me", zone: "shield", n: 1, upTo: false, may: false, to: "deck", bottom: false, f: {}, tapf: null, cond: "", text: "相手のシールドを1つ選び、持ち主の山札に加える" }, { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, f: {}, tapf: null, cond: "", steps: [{ k: "shuffle" }, { k: "fxa", op: "later", steps: [{ k: "top", n: 1, up: false, tap: false, to: "shield", may: false }], text: "ターンの終わりに：山札の上から1枚目を裏向きのまま新しいシールドにする" }], text: "相手の画面で相手が：山札をシャッフルし、このターンの終わりに山札の上から1枚目を裏向きのまま新しいシールドにする" }]); // 続き9：相手の側も自動に
  if (lp && lp.a9 === MARK && (/^そのシールドの持ち主はそれを自身の山札に加えてシャッフルする$/.test(s) || /^そのターンの終わりに、そのプレイヤーは自身の山札の上から1枚目を裏向きのまま、新しいシールドとしてシールドゾーンに置く$/.test(s))) return [];
  // 超次元の手ホワイト・ブラックホール
  if (/^いずれかのシールドゾーンからシールドをひとつ選んで見る$/.test(s))
    return shieldModes("いずれかのシールドを1つ選んで見る", [{ k: "pick", from: "shield", n: 1, may: false, to: "view", f: {}, cond: "見るシールド" }], [{ k: "oshv", n: 1, grave: false, refill: false }]); // 464：相手のシールドは oshv で見る
  if (/^その後、いずれかのシールドゾーンからシールドをひとつ選んで持ち主の墓地に置く$/.test(s))
    return shieldModes("いずれかのシールドを1つ選んで持ち主の墓地に置く（持ち主は山札の上から1枚を新しいシールドにする）", [
      { k: "pick", from: "shield", n: 1, upTo: false, may: false, to: "grave", f: {}, cond: "墓地に置くシールド" },
      { k: "top", n: 1, up: false, tap: false, to: "shield", may: false, ifPrev: true },
    ], [
      { k: "oact", who: "me", zone: "shield", n: 1, upTo: false, may: false, to: "grave", topSh: 1, f: {}, tapf: null, cond: "", text: "相手のシールドを1つ選んで墓地に置く（相手は山札の上から1枚目を新しいシールドにする）" },
    ]);
  if (/^その持ち主は、自身の山札の上から1枚目を新しいシールドとしてシールドゾーンに加える$/.test(s) && lp && lp.a9 === MARK) return [];

  // アーク・リンク・スパーク：選ばれた種族以外の相手のクリーチャーをすべてタップ（どれが当たるかは選んで）
  if (/^バトルゾーンにある相手の、選ばれた種族以外のクリーチャーをすべてタップする$/.test(s))
    return [{ k: "oact", who: "me", zone: "battle", n: 99, upTo: true, may: false, to: "tap", f: { type: "クリーチャー" }, tapf: null, cond: "選ばれた種族以外のクリーチャー（すべて選ぶ）", text: "相手の、選ばれた種族以外のクリーチャーをすべてタップする" }];

  // 対象を選ぶ（覚えておく）：本体の「クリーチャーを1体選ぶ」と同じ見せ方
  if (/^クリーチャーを好きな数選ぶ$/.test(s)) return [{ k: "note", text: "対象を選ぶ（覚えておく）：クリーチャーを好きな数選ぶ。", memo: true }];
  if (/^このゲームに参加しているプレイヤーの数まで、クリーチャーを選ぶ$/.test(s)) return [{ k: "note", text: "対象を選ぶ（覚えておく）：クリーチャーを2体まで選ぶ（プレイヤーの数まで）。", memo: true }];
  if (/^メカ・デル・ソル以外の種族を1つ選ぶ$/.test(s)) return [{ k: "modes", declRace: true, notRace: ["メカ・デル・ソル"], n: 1, text: "メカ・デル・ソル以外の種族を1つ選ぶ", options: [{ text: "（種族を選ぶ）", steps: [] }] }, { k: "fxa", op: "keepRace", text: "選んだ種族を覚えておく" }]; // 561：光器ペトローバ（このクリーチャーに覚えさせる：SoloPlay の pRace）
  // 「同じクリーチャーを2回以上選んでもよい」（死神獣ヤミノゼキア）：選び方の説明
  if (/^同じクリーチャーを2回以上選んでもよい$/.test(s)) return [{ k: "note", text: "同じクリーチャーを2回以上選んでもよい（-2000を重ねる）" }];

  // 続く効果・制限（覚えておく効果としてメモに出す）
  if (/^その種族(?:を持つ|の)クリーチャーすべてのパワーを\+4000する$/.test(s)) return [{ k: "note", text: "このクリーチャーがいる間、選んだ種族のクリーチャーすべてのパワーを+4000（パワーの計算に入れる）" }]; // 561
  if (/^このターンそれらは自分を攻撃できない$/.test(s)) return memo("このターン、それらのクリーチャーは自分を攻撃できない");
  if (/^可能なら(?:自分|パワー\d+以下のクリーチャー)を攻撃する$/.test(s)) return memo(s);
  if (/^選んだクリーチャーとこのクリーチャーが両方バトルゾーンにある間、それらは攻撃もブロックもできない$/.test(s)) return memo(s);
  if (/^選ばれたクリーチャー以外のクリーチャーはこのターンと次のターン、攻撃できない$/.test(s)) return memo(s);
  if (/^このターンの終わりに、選んだクリーチャーがこのターン中に攻撃していたら、それを破壊する$/.test(s)) return memo(s);

  // ラトリエ・ロブション：墓地のコストが違うクリーチャー8体以上を出す
  if (/^それらをすべてバトルゾーンに出してもよい$/.test(s))
    return [{ k: "pick", from: "grave", n: 99, upTo: false, difCost: true /* 31610：使うなら、コストごとに1体ずつ、全部 */, may: true, to: "battle", bottom: false, tap: false, f: { type: "クリーチャー" }, cond: "コストが違うクリーチャー（コストごとに1体ずつ、すべて）" }];

  return null;
}
