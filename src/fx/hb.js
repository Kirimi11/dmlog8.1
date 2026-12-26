// 全カード点検 hb（12-24・担当 hb）：対象・数・条件・期間の読み違いの直し（純粋な関数だけ）
// ---------- 文の言いかえ（cleanTextRaw の normGB のすぐ後） ----------
const RULES_HB = [
  // 超奇天烈 ガチダイオー：下に3枚以上ある時、1体戻した後にさらに3体まで戻せた
  [/(相手のクリーチャーを1体選び、持ち主の手札に戻してもよい。)(このクリーチャーの下にカードが\d+枚以上重ねて)あれば、相手のクリーチャーを1体のかわりに(\d+)体まで選び、持ち主の手札に戻す。?/g, "$2なければ、$1$2あれば、相手のクリーチャーを$3体まで選び、持ち主の手札に戻す。"],
  // 双月怪鳥 パルプ・フィクション：自分の分が、手札ではなくバトルゾーンの「手札」というカードを探していた
  [/各プレイヤーは自身の手札を(\d+)枚選び、マナゾーンに置く/g, "各プレイヤーは自身の手札を$1枚、マナゾーンに置く"],
  // オニオン・リング・アトランティス・2枚のリュウセイ：残すカードを選ぶのに、選んだカードの方が動いていた
  [/自分のクリーチャーを1体選び、残りの(?:自分の)?クリーチャーを(手札に戻す|自分のマナゾーンに置く)。/g, (m, a) => `【HBKEEP:battle:1:${/手札/.test(a) ? "hand" : "mana"}】。`],
  [/カードを(\d+)枚自分のマナゾーンから選び、残りを墓地に置く。/g, "【HBKEEP:mana:$1:grave】。"],
  // 砂場男：「自分の」という種族のクリーチャーを探していて、だれも出せなかった
  [/カードに能力が書かれていない自分のクリーチャーを(\d+)体まで、自分の墓地から/g, "カードに能力が書かれていないクリーチャーを$1体まで、自分の墓地から"],
  // 超竜ファイバード：後半が、どのカードでも出せた
  [/デュエルロードでプレイしている場合は、さらに進化ファイアー・バードを好きな数、/g, "進化ファイアー・バードを好きな数、"],
  // 憂鬱の青 タイム・パラドックス：「シールド・ゴー」が表向きでなくても使えた
  [/(^|\n)(「シールド・ゴー」を持つカードが自分のシールドゾーンに表向きであれば、)(このクリーチャーが攻撃する時、)/g, "$1$3$2"],
  // 天雷機士フィリッポ：バトルゾーンから呪文を探していて、何も戻せなかった
  [/自分の墓地にある([^、。]{1,20}?)を(\d+)枚、手札に戻(してもよい|す)。/g, "$1を$2枚、自分の墓地から手札に戻$3。"],
  // 聖帝カシオペア・ストーリー：「各文明」という種族を探していて、何も選べなかった
  [/その中から、各文明1体までクリーチャーを選び、手札に加えてもよい。/g, "【HBCIV5】。"],
  // ピーコック・ブレス：唱えた時の、カードに書かれたパワーで決めていた→攻撃する時のパワー
  [/このターン、自分のクリーチャーが攻撃する時、そのパワーが(\d+)以上であれば(「[^」]+」)を得る。?/g, "このターン、自分のクリーチャーが攻撃する時、攻撃しているクリーチャーのパワーが$1以上なら、このターン、そのクリーチャーに$2を与える。"],
];
export function normHB(t0) {
  let t = String(t0 || "");
  for (const [a, b] of RULES_HB) t = t.replace(a, b);
  return t;
}
const NUM = { ひとつ: 1, 一つ: 1, ふたつ: 2 };
// ---------- 1つの文の手順（parseSentence2 の先頭） ----------
export function extraHB(s0) {
  const s = String(s0 || "").trim().replace(/。$/, "");
  let m;
  // 「自分の封印を2つ、墓地に置く」（デカルパ・リベレーション・ジ・エンド・オブ・エックス）：バトルゾーンから「封印」というカードを探して、何も外せなかった
  if ((m = s.match(/^(?:その後、)?自分の封印を(\d+つ|ひとつ|一つ|ふたつ)、?墓地に置く$/))) return [{ k: "fxd8", op: "unsealAnyHB", n: NUM[m[1]] || parseInt(m[1], 10), text: `自分の封印を${NUM[m[1]] || parseInt(m[1], 10)}つ墓地に置く` }];
  if ((m = s.match(/^【HBKEEP:(battle|mana):(\d+):(hand|mana|grave)】$/))) {
    const b = m[1] === "battle";
    return [{ k: "pick", from: m[1], n: +m[2], upTo: !b, may: false, to: "keep", rest: m[3], f: b ? { type: "クリーチャー" } : {}, cond: b ? `残す自分のクリーチャー（残りは${m[3] === "hand" ? "手札" : "マナゾーン"}へ）` : `残すマナゾーンのカード${m[2]}枚（残りは墓地へ）` }];
  }
  // 「呪」の頂 サスペンス：相手の手札とシールドから合わせて2枚（前は手札だけ）
  if (s === "【HBSUSP】") {
    const cast = { k: "ocast", h2: "cast", all: true, names: [], may: true, by: "", text: "墓地に置いたカードの中の呪文を、コストを支払わずに唱える（任意）" };
    const ha = (n) => ({ k: "oact", who: "rand", zone: "hand", n, to: "grave", f: {}, cond: "", text: `相手の手札を${n}枚見ないで選び、捨てさせる。` });
    const sh = (n) => ({ k: "oact", who: "me", zone: "shield", n, upTo: false, may: false, to: "grave", f: {}, tapf: null, h2Sh: true, oneSh: true /* Q&A 36627：束の中の1枚 */, cond: "シールド", text: `相手のシールドを${n}つ選び、墓地に置く` });
    return [{ k: "modes", n: 1, rep: false, text: "どこから2枚選ぶか", options: [
      { text: "手札から2枚", steps: [ha(2), cast] },
      { text: "手札から1枚・シールドから1枚", steps: [ha(1), cast, sh(1), cast] },
      { text: "シールドから2枚", steps: [sh(2), cast] },
    ] }];
  }
  // 逆転のオーロラ：バトルゾーンから探していて、シールドを置けなかった
  if ((m = s.match(/^自分のシールドを好きな数、?(?:自分の)?マナゾーンに置(く|いてもよい)$/))) return [{ k: "pick", from: "shield", n: 99, upTo: true, may: true, to: "mana", bottom: false, tap: false, f: {}, cond: "マナゾーンに置く自分のシールド" }];
  if (s === "【HBCIV5】") return ["光", "水", "闇", "火", "自然"].map((v) => ({ k: "pick", from: "look", n: 1, upTo: true, may: true, to: "hand", bottom: false, tap: false, f: { civ: [v], type: "クリーチャー" }, cond: `${v}のクリーチャー（1体まで）` }));
  // 暴剣坊 アラシ：「それ」が戻したカードではなく、墓地に置いた残りになっていた。墓地に置いてから選ぶ
  if ((m = s.match(/^自分の山札の上から(\d+)枚を墓地に置き、(?:その後、)?その中から1枚を手札に戻す$/)))
    return [{ k: "top", n: +m[1], up: true, tap: false, to: "grave", may: false }, { k: "pick", from: "grave", onlyMoved: true, n: 1, upTo: false, may: false, to: "hand", f: {}, cond: "墓地に置いた中から手札に戻すカード" }];
  // 覚星龍界 剣聖ジゲン：相手のドラグハート・サイキックも裏返せる（「自分の」がない。公式Q&A 38713）
  if (/^ドラグハートとサイキック・クリーチャーを好きな数、裏返してもよい$/.test(s)) {
    const f = { any: [{ word: "ドラグハート" }, { type: "クリーチャー", word: "サイキック" }] };
    return [
      { k: "pick", from: "battle", n: 99, upTo: true, may: true, to: "flipface", f, cond: "裏返す自分のドラグハート・サイキック・クリーチャー" },
      { k: "oact", who: "me", zone: "battle", n: 99, upTo: true, may: true, to: "none", f, tapf: null, cond: "裏返す相手のドラグハート・サイキック・クリーチャー", text: "裏返す相手のドラグハート・サイキック・クリーチャーを好きな数選ぶ" },
      { k: "fxc7", op: "oppsteps", selName: true, nSel: true, steps: [{ k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "flipface", f: { nameSel: true }, cond: "裏返す（選ばれたカード）" }], text: "選ばれた相手のカードを裏返す" },
    ];
  }
  return null;
}
// 条件（parseIf の途中）
export function ifHB(c0) {
  if (/^「シールド・ゴー」を持つカードが自分のシールドゾーンに表向き(?:で(?:あれば)?)?$/.test(String(c0 || ""))) return { sgUp: true };
  { const m = String(c0 || "").match(/^攻撃しているクリーチャーのパワーが(\d+)以上$/); if (m) return { hb: { k: "atkPow", n: +m[1] } }; }
  return null;
}
// ifOk から（pow(id)：いまのパワー）
export function condHB(g, s0, pow) {
  if (g.k === "atkPow") { const id = s0.atk && s0.atk.id; return id != null && pow(id) >= g.n; }
  return true;
}
// 読んだ手順に、落ちていた印を足す（parseSentence の最後）
const UP_RX = /表向き(?:で|に|のまま、?|にして、?|にし、)(?:新しい)?(?:シールド化(?!され)|シールドとして|自分のシールドゾーンに(?:置く|加え))/;
export function postHB(s0, steps) {
  if (!Array.isArray(steps) || !steps.length) return steps;
  const s = String(s0 || "");
  // 「表向きで（のまま・にして）シールド化する」：裏向きで置いていた（サヴェスヴァーク・絶対の楯騎士・ストーンゴルド・アレキサンドライト・マントラ・ルピア・暴座の羊駱駝）
  if (UP_RX.test(s) && !/表向きまたは裏向き/.test(s)) {
    const l = steps.filter((x) => (x.k === "pick" || x.k === "all") && x.to === "shield");
    if (l.length === 1 && !l[0].up) steps = steps.map((x) => (x === l[0] ? { ...x, up: true } : x));
  }
  steps = steps.map((x) => {
    if (!x) return x;
    if (x.f && x.f.type === "クリーチャー" && x.f.word === "クロスギア") { const { type, ...f } = x.f; return { ...x, f }; } // eslint-disable-line no-unused-vars -- 龍聖賢者グラン・ゼメキス：クロスギアを1枚も墓地に置けなかった
    if (x.f && x.f.word === "キングマスター") { const { word, ...f } = x.f; return { ...x, f: { ...f, rar: "KGM" } }; } // eslint-disable-line no-unused-vars -- 弩闘×十王超ファイナルウォーズ!!!：レアリティ KGM のクリーチャー（公式Q&A 41142）
    const m = x.k === "grant" && !x.bplus && !x.dynPow && String(x.text || "").match(/シールドをさらに(\d+)(?:枚|つ)ブレイクし、/);
    return m ? { ...x, bplus: +m[1] } : x; // ドスコイ・イチバンボシ
  });
  return steps;
}
// 効果の文の全部を読んだ後（parseBody）：「〜してもよい。そうした場合、自分の山札を見る。その中から〜」で、しなくても山札から選べた
export function bodyHB(text, steps) {
  if (!Array.isArray(steps) || !/そうし(?:た場合|たら)、自分の山札を見る。/.test(String(text || ""))) return steps;
  const i = steps.findIndex((x) => x.k === "pick" && x.from === "deck");
  if (i < 1 || steps[i].ifPrev || !(steps[i - 1].may || steps[i - 1].upTo)) return steps;
  const p = steps[i - 1];
  return steps.map((x, j) => (j === i ? { ...x, ifPrev: true } : j === i - 1 && p.k === "pick" && p.from === "under" && p.n > 1 && !p.upTo ? { ...x, exact: true } : x));
}
// 効果で得た「パワーN以下のクリーチャーにブロックされず」（護蓮妖精ミスティーナ）→ N のならび
export const tmpBmaxHB = (tmp, id) => (tmp || []).filter((t) => t && t.id === id).map((t) => String(t.text || "").match(/(?:^|、)パワー(\d+)以下のクリーチャーにブロックされ(?:ない|ず)/)).filter(Boolean).map((m) => +m[1]);
// ---------- 手順の実行 ----------
// 封印の付いている自分のカードを選んで外す（1枚だけなら聞かない）
export function unsealAnyHB(x, api) {
  const s0 = api.sAll || api.s0;
  const cand = s0.z.battle.filter((id) => s0.cards[id] && (s0.cards[id].seal || []).length);
  if (!cand.length) return [];
  const rest = x.n > 1 ? [{ ...x, n: x.n - 1 }] : [];
  const why = "効果：";
  if (cand.length === 1) return api.insert([{ k: "unseal", id: cand[0], why }, ...rest]);
  return api.insert([{ k: "modes", n: 1, text: "墓地に置く封印を選ぶ", options: cand.map((id) => ({ text: `《${s0.cards[id].n}》の封印を外す`, steps: [{ k: "unseal", id, why }] })) }, ...rest]);
}
