// 中途半端の点検 1（2026-12-23・ユーザーの依頼「部分的にしか処理できていないカードを全部直して」）：
// 表示だけで止めていなかった常在の制限などを、盤面の処理で効かせるための判定。テストは tools/p1-test.mjs。
const N = (s) => String(s || "").normalize("NFKC").replace(/\s+/g, "");
const NL = (s) => String(s || "").normalize("NFKC").replace(/[ \t\u3000]+/g, ""); // 行は残す

// 相手のターンのはじめに、相手（このカードの持ち主から見て）がアンタップできるクリーチャーの数の上限（なければ null）。
// text：制限を書いたカード（相手の盤面のカード）の効果文、ctx：{ shieldN：そのカードの持ち主のシールドの数, grN：持ち主のバトルゾーンのGRクリーチャーの数 }
// 聖霊龍王 スタルリード（革命2）・停滞の信者 ブリトニー・ステイシス・無量大龍 トゥリナーツァッチ・音奏 サプラクション
export function untapCapP1(text, ctx = {}) {
  const t = N(text);
  let cap = null;
  const put = (v) => (cap = cap == null ? v : Math.min(cap, v));
  for (const m of t.matchAll(/革命(\d+)[−\-―]自分のシールドが\d+つ以下なら、相手のターンのはじめに、相手は自身のクリーチャーを(\d+)体しかアンタップできない/g)) if (ctx.shieldN != null && ctx.shieldN <= +m[1]) put(+m[2]);
  for (const m of t.matchAll(/(?:^|。|\n)(?:(バトルゾーンに自分のGRクリーチャーが(\d+)体以上あれば)、)?相手は、?自身のターンのはじめに、?(?:バトルゾーンにある自身の)?クリーチャーを(\d+)体(?:まで)?しかアンタップできない/g)) {
    if (m[1] && !(ctx.grN != null && ctx.grN >= +m[2])) continue;
    put(+m[3]);
  }
  return cap;
}

// 「このクリーチャーの攻撃中、相手は〜」の制限の文（攻撃しているあいだだけ、restrictionsOf に足す）。メガ・タイマン・ドラゴンの「出せない」は SoloPlay で別に見る
// myCosts：攻撃している側のバトルゾーンのクリーチャーのコスト（「自分のクリーチャーと同じコストのクリーチャーを召喚できない」用）
export function atkTimeRulesP1(card, myCosts = []) {
  const out = [];
  for (const l of NL(card && card.e).split(/\n|。/)) {
    const m = l.match(/^このクリーチャーの(?:アタック|攻撃)中、(相手は.+(?:できない|られない|出せない))$/);
    if (!m) continue;
    const b = m[1];
    if (/「G・ストライク」/.test(b)) continue; // gsBanP1
    const sc = b.match(/^相手は、?自分のクリーチャーと同じコストのクリーチャーを召喚できない$/);
    if (sc) { [...new Set(myCosts)].forEach((k) => out.push(`相手はコスト${k}のクリーチャーを召喚できない`)); continue; }
    if (/^相手は(?:呪文を唱えられない|クリーチャーを出せない|クリーチャーを召喚できない)$/.test(b)) out.push(b);
  }
  return out;
}
// 攻撃しているクリーチャー（相手のカード）が「このクリーチャーの攻撃中、相手は「G・ストライク」を使えない」を持つか
export const gsBanP1 = (card) => /(?:^|\n|。)このクリーチャーの(?:アタック|攻撃)中、相手は「G・ストライク」を使えない/.test(NL(card && card.e));

// 行動の制限の文（restrictRules が読む前）を、読める形に言いかえる（表示だけで止めていなかった文）
// 超絶の名 シャーロック・閃光龍覇 デコローズ（超次元ゾーンから出せない）・闇鎧亜クイーン・アルカディアス（払わずに）・閃閃-ダセンゼ（各ターン2体しか）・ジョギラゴン＆ジョニー（自身のターンに1回まで）
export function rwRuleP1(t) {
  return String(t || "")
    .replace(/^(相手|自分|各プレイヤー|誰も)は?、?自身の(超次元ゾーン|墓地|マナゾーン|山札|手札|超GR)から/, "$1は$2から")
    .replace(/からバトルゾーンに(?:カード|クリーチャー)を出せない$/, "からクリーチャーを出せない")
    .replace(/から(?:カード|クリーチャー)をバトルゾーンに出せない$/, "からクリーチャーを出せない")
    .replace(/コストを払わずに/g, "コストを支払わずに")
    .replace(/^(相手|自分)は、?自身のクリーチャーを各ターン(\d+)体(?:まで)?しか(?:バトルゾーンに)?出せない$/, "$1はクリーチャーを各ターン$2体までしか出せない")
    .replace(/^(相手|自分)は、?自身のターンに(\d+)回までしか呪文を唱えられない$/, "$1は、自身のターン中、各ターン$2回までしか呪文を唱えられない")
    .replace(/^(相手|自分)は、?各ターンに(?:一|1)度しか、?(?:自分または自分のクリーチャー|プレイヤーまたはクリーチャー)を攻撃できない$/, "$1は各ターン1度しかクリーチャーで攻撃できない"); // 衒影の精霊 リアリテル
}

// 盤面の数で決まる制限を、いまの数の文に言いかえる（制限を受ける側の画面で。v：{ me: { graveSpells: [{ n, civs }] }, opp: { handN, manaDown, manaSnow } }。opp は制限を書いたカードの持ち主）
// 円蓋類武士目 アリナティウス・海龍神クリスド・蠅の王 クリス＝タブラ＝ラーサ・外道秘宝ラングル・超電磁マクスウェル Z。読めない時は文をそのまま返す（これまでどおり）
export function dynRulesP1(text, v = {}) {
  const t = N(text).replace(/。$/, "");
  const me = v.me || {}, op = v.opp || {};
  const le = (n) => (n >= 0 ? [`相手はコスト${n}以下の呪文を唱えられない`] : []);
  if (/^相手は、?自分のマナゾーンにあるスノーフェアリーの枚数以下のコストを持つ呪文を唱えられない$/.test(t)) return op.manaSnow == null ? [text] : le(op.manaSnow);
  if (/^相手は、?自分の手札の枚数より小さいコストの呪文を唱えられない$/.test(t)) return op.handN == null ? [text] : le(op.handN - 1);
  if (/^相手は、?自分のマナゾーンにある裏向きのカードの枚数よりコストが小さい呪文を唱えられない$/.test(t)) return op.manaDown == null ? [text] : le(op.manaDown - 1);
  const nm = (ns) => [...new Set(ns || [])].map((n) => `相手は《${n}》という名前のクリーチャーを出せない`);
  if (/^相手は、?自身のシールドゾーンにある表向きのクリーチャーと同じ名前のクリーチャーを(?:バトルゾーンに)?出せない$/.test(t)) return me.upShieldCres ? nm(me.upShieldCres) : [text]; // A.Q.C
  if (/^相手は自身の超次元ゾーンからクリーチャーを出せず、自身の超次元ゾーンにあるクリーチャーと同じ名前のクリーチャーを出せない$/.test(t)) return ["相手は超次元ゾーンからクリーチャーを出せない", ...(me.hyperNames ? nm(me.hyperNames) : [])]; // 閃光龍覇 デコローズ
  if (!me.graveSpells) return [text];
  let m;
  if ((m = t.match(/^相手は、?自分自身の墓地にある(.+?)の呪文と同じ名前の呪文を唱えることはできない$/))) {
    const civs = m[1].split(/または|、|と/);
    return [...new Set(me.graveSpells.filter((s) => (s.civs || []).some((c) => civs.includes(c))).map((s) => s.n))].map((n) => `相手は《${n}》という名前の呪文を唱えられない`);
  }
  if (/^各プレイヤーは、?自身の墓地にある呪文と同じ文明を持つ呪文を唱えることはできない$/.test(t)) return [...new Set(me.graveSpells.flatMap((s) => s.civs || []))].map((c) => `相手は${c}の呪文を唱えられない`);
  return [text];
}

// 相手のクリーチャーは攻撃1回（1度）につき1つしかシールドをブレイクできない（光神龍ラル・アブゾーバー・我竜塔最高層 ローズ・キャッスル）
export const brkOneP1 = (card) => /相手のクリーチャーは、?(?:攻撃1回につき|1度につき最大)、?(?:シールドを)?(?:1枚|1つ)しか(?:シールドを)?ブレイクできない/.test(N(card && card.e));

// 自分の場のカード（team：カードの一覧）が自分のクリーチャー card の攻撃を止めるか → { player, creature, why } か null
// 審絆の勇み 陽彩「自分のコスト6以下のクリーチャーは「ブロッカー」を得、相手プレイヤーを攻撃できない」・FORBIDDEN STAR「自分は、コマンド、イニシャルズ、あるいは名前に《禁断》とあるクリーチャーでしか攻撃できない」
export function teamAtkBanP1(card, team = []) {
  if (!card) return null;
  const k = parseInt(card.k, 10) || 0;
  const races = [card, ...(card.b || [])].flatMap((f) => (f && f.r) || []).join("・");
  let player = false, creature = false, why = "";
  for (const src of team) {
    for (const l of NL(src && src.e).split(/\n|。/)) {
      let m;
      if ((m = l.match(/^自分のコスト(\d+)以下のクリーチャーは(?:「ブロッカー」を得、)?、?相手プレイヤーを攻撃できない$/)) && k <= +m[1]) (player = true), (why = why || `《${src.n}》：コスト${m[1]}以下は相手プレイヤーを攻撃できない`);
      if ((m = l.match(/^自分は、?(.+?)でしか攻撃できない$/))) {
        const ok = m[1].split(/、あるいは|、|あるいは|または/).some((w) => { const nm = w.match(/^名前に《(.+?)》とあるクリーチャー$/); return nm ? String(card.n || "").includes(nm[1]) : races.includes(w.replace(/クリーチャー$/, "")); });
        if (!ok) (player = creature = true), (why = why || `《${src.n}》：${m[1]}でしか攻撃できない`);
      }
    }
  }
  return player || creature ? { player, creature, why } : null;
}

// 追加ターンを止める（「新時代の福音」・頂災混成 セーゼン・ザ・フメイト・侵略者 ランドヘッド）
export const xturnBanP1 = (card) => /誰も、?(?:ターンを追加できない|自身のターンを続けて行うことはできない)/.test(N(card && card.e));

// 点検の道具（tools/partial-scan.mjs・silent-check.mjs）用：この回で効かせた文・確かめたら別の所で効いていた文
const HANDLED_P1 = [
  /相手は、?自身のターンのはじめに、?(?:バトルゾーンにある自身の)?クリーチャーを\d+体(?:まで)?しかアンタップできない/,
  /^このクリーチャーの(?:アタック|攻撃)中、相手は(?:呪文を唱えられない|クリーチャーを出せない|自分のクリーチャーと同じコストのクリーチャーを召喚できない|「G・ストライク」を使えない)/,
  /^相手は、?自分のマナゾーンにあるスノーフェアリーの枚数以下のコストを持つ呪文|^相手は、?自分の手札の枚数より小さいコストの呪文|^相手は、?自分のマナゾーンにある裏向きのカードの枚数よりコストが小さい呪文|^相手は、?自分自身の墓地にある.+の呪文と同じ名前の呪文|^各プレイヤーは、?自身の墓地にある呪文と同じ文明/,
  /^相手は、?自身のシールドゾーンにある表向きのクリーチャーと同じ名前|^相手は自身の超次元ゾーンからクリーチャーを出せず|^各プレイヤーは超次元ゾーンからバトルゾーンにカードを出せない/,
  /相手のクリーチャーは、?(?:攻撃1回につき|1度につき最大)、?(?:シールドを)?(?:1枚|1つ)しか/,
  /^自分のコスト\d+以下のクリーチャーは「ブロッカー」を得、相手プレイヤーを攻撃できない|^自分は、?.+でしか攻撃できない$/,
  /^このクリーチャーのパワーが\d+以上なら、相手は/,
  /誰も、?(?:ターンを追加できない|自身のターンを続けて行うことはできない|自分自身のクリーチャーのTT能力を使うことはできない|山札以外からカードをシールド化できない)|誰も山札を見ることはできない|誰も、?(?:自分自身|自身)のマナゾーン(?:にある|の)呪文(?:カード)?をアンタップできない|誰も、?このクリーチャーがブレイクしたシールドの「S・トリガー」/,
  /コストを払わずに呪文を唱えられない|自身のクリーチャーを各ターン\d+体しかバトルゾーンに出せない|自身のターンに\d+回までしか呪文を唱えられない|自身のターン中、召喚以外の方法でクリーチャーを出せない|各ターンに一度しか、自分または自分のクリーチャーを攻撃できない/,
  // 確かめたら別の所で効いていた（strigBans・exileBanOf・zoneLocks・封印の処理・redzone・手順の frz）
  /「S・トリガー」能力を使えない|相手はS能力を使えない|自身の(?:クリーチャーの)?「S・トリガー」を使えない|名前に《友情のカツドン》とあるクリーチャーは出せない|墓地またはマナゾーンから呪文を唱えられない|封印を墓地に置けない|攻撃できない(?:効果|能力)をすべて無視する|次の相手のターンのはじめにアンタップしない/,
];
export const p1Handled = (t) => { const s = N(t).replace(/（条件：.*$/, "").replace(/。$/, ""); return HANDLED_P1.some((r) => r.test(s)); };
HANDLED_P1.push(/相手のクリーチャーは、?ターンのはじめ以外、?アンタップしない/);


// 「すべてのバトルに勝つ」を自分の場のカードが与えるか（バトルするクリーチャー card・その持ち主の場のカード srcs [{ c, self }]）
// 天命讃華 ネバーラスト「自分の光のクリーチャーは、すべてのバトルに勝つ」・天運の覚醒者ライトニング・ファイブス「自分の他のクリーチャーは〜」・
// 真実の名 リアーナ・グローリー「バトルゾーンに相手のサイキック・クリーチャーがある時、自分のクリーチャーは〜」・聖霊王ナルカミ「自分の「ブロッカー」を持つクリーチャーが4体以上あれば、自分のオリジンは〜」・
// D2J2 ヴィスエンマ「バトルゾーンに自分のD2フィールドがある時、このクリーチャーは〜」
// ctx：{ fits(word, card), oppPsy, blockerN, ownD2 }。null＝この文では決まらない（これまでの読み方に任せる）
export function teamWinP1(card, srcs, ctx = {}) {
  for (const { c: sc, self } of srcs || []) {
    for (const l of NL(sc && sc.e).split(/\n|。/)) {
      const m = l.match(/^(?:(.+?)(?:時|あれば)、)?(このクリーチャー|自分の(他の)?(.+?))は、?すべてのバトルに勝つ$/);
      if (!m) continue;
      const cond = m[1] || "";
      if (cond) {
        if (/^バトルゾーンに相手のサイキック・クリーチャーがある$/.test(cond)) { if (!ctx.oppPsy) continue; }
        else if (/^バトルゾーンに自分のD2フィールドがある$/.test(cond)) { if (!ctx.ownD2) continue; }
        else { const bm = cond.match(/^自分の「ブロッカー」を持つクリーチャーが(\d+)体以上$/); if (!bm || (ctx.blockerN || 0) < +bm[1]) continue; }
      }
      if (m[2] === "このクリーチャー") { if (self) return true; continue; }
      if (m[3] && self) continue;
      const w = m[4].replace(/^、/, "");
      if (/^クリーチャー(?:すべて)?$/.test(w) || (ctx.fits && ctx.fits(w, card))) return true;
    }
  }
  return false;
}
// 1枚の文のうち、teamWinP1 が読む「〜は、すべてのバトルに勝つ」（自分の、または条件つき）の行か（battleMods の古い読み方から外す）
export const teamWinLineP1 = (l) => /^(?:.+?(?:時|あれば)、)?自分の.+?は、?すべてのバトルに勝つ。?$|^.+?(?:時|あれば)、このクリーチャーは、?すべてのバトルに勝つ。?$/.test(NL(l));
HANDLED_P1.push(/^このクリーチャーは、?バトルに勝っても、?バトルの後/, /は、?すべてのバトルに勝つ$/);

// 中途半端の点検 3：文明の追加（「自分の光のクリーチャーと闇のクリーチャーはすべて、水のクリーチャーでもある」など）。
// ペイント・フラッペ・幻染妖精リリアン・黒染妃ゼノビア・染空の守護者エルス・エリクシオン・染風の宮司カーズ（バトルゾーン）、
// 邪眼死龍ゴルドノフV世（墓地の呪文に闇）、覇王類虹色目 イメン＝ボアロ（バトルゾーンと山札の自分のカードはすべての文明）。
// → [{ zones: ["battle"|"grave"|"deck"], from: [文明]|null（null＝どれでも）, type: "クリーチャー"|"呪文"|null, add: [文明] }]
const CIV5 = ["光", "水", "闇", "火", "自然"];
export function civAddRulesP1(text) {
  const out = [];
  for (const l of NL(text).split(/\n|。/)) {
    let m;
    if ((m = l.match(/^(?:バトルゾーンにある)?自分の((?:光|水|闇|火|自然)(?:のクリーチャー)?(?:と(?:光|水|闇|火|自然)のクリーチャー)*)はすべて、?(光|水|闇|火|自然)のクリーチャーでもある$/))) out.push({ zones: ["battle"], from: m[1].match(/光|水|闇|火|自然/g), type: "クリーチャー", add: [m[2]] });
    else if ((m = l.match(/^自分の墓地にある呪文はすべて、?文明に(光|水|闇|火|自然)を追加する$/))) out.push({ zones: ["grave"], from: null, type: "呪文", add: [m[1]] });
    else if (/^バトルゾーンと山札にある自分のカードを、?すべての文明のカードとして扱う$/.test(l)) out.push({ zones: ["battle", "deck"], from: null, type: null, add: CIV5 });
  }
  return out;
}
// 1枚のカード（もとのカード c）に足す文明（rules：場の規則、zone：カードのあるゾーン、civs：もとの文明）
export function civAddOfP1(c, zone, rules, civs) {
  const add = new Set();
  for (const r of rules || []) {
    if (!r.zones.includes(zone)) continue;
    if (r.type && !String((c && c.t) || "").includes(r.type) && !((c && c.b) || []).some((f) => String((f && f.t) || "").includes(r.type))) continue;
    if (r.from && !r.from.some((v) => (civs || []).includes(v))) continue;
    r.add.forEach((v) => !(civs || []).includes(v) && add.add(v));
  }
  return [...add];
}
HANDLED_P1.push(/^(?:バトルゾーンにある)?自分の(?:光|水|闇|火|自然).*はすべて、?(?:光|水|闇|火|自然)のクリーチャーでもある$|^自分の墓地にある呪文はすべて、?文明に.+を追加する$|^バトルゾーンと山札にある自分のカードを、?すべての文明のカードとして扱う$/);

// 中途半端の点検 3：場のカードがシールドから手札に加えるカードに「S・トリガー」を与えるか（1行ずつ。前は言い方が違って読めなかった）
// 「俺獅」の頂天 ライオネル・ガイアール・ディエス・仰天無双 鬼セブン「勝」・精霊聖邪ライジング・サン・聖英雄 ゴール・ド・レイユ・龍爪者“SVN”ムソウ・「超感覚の聖狗」・海魔城 ティーツー（城）
// ctx：{ fits(word)：手札に加えるカードがその言葉に合うか, manaN(civ)：マナゾーンのその文明のカードの数, oppTurn, multiCre：自分の多色クリーチャーがいる, fortHere：この城が要塞化したシールドか }
// → true（与える）・false（この行では与えない）
export function strigGiveP1(line, ctx = {}) {
  let l = NL(line).replace(/。$/, "");
  let m;
  if ((m = l.match(/^マナ武装(\d+)[:：]自分のマナゾーンに(光|水|闇|火|自然)のカードが\d+枚以上あれば、(.+)$/))) { if (!ctx.manaN || ctx.manaN(m[2]) < +m[1]) return false; l = m[3]; }
  if ((m = l.match(/^レインボーナス[:：]バトルゾーンに自分の多色クリーチャーがあれば、(.+)$/))) { if (!ctx.multiCre) return false; l = m[1]; }
  if ((m = l.match(/^相手のターン中、(.+)$/))) { if (!ctx.oppTurn) return false; l = m[1]; }
  const fits = (w) => !!ctx.fits && w.split(/、|または/).some((x) => x && ctx.fits(x.replace(/^種族が/, "").replace(/の?カード$/, "")));
  if ((m = l.match(/^自分のシールドゾーンにある(.+?)すべてに、「S・トリガー」を与える$/))) return fits(m[1]);
  if ((m = l.match(/^自分の手札に加えるシールドカードが、?(.+?)であれば、?そのカードは「S・トリガー」を得る$/))) return fits(m[1]);
  if ((m = l.match(/^自分の手札に加える、?(.+?)(?:である|の)シールドカード(?:は)?すべて(?:に)?、?「S・トリガー」を(?:得る|与える)$/))) return /^表向き$/.test(m[1]) ? !!ctx.up : fits(m[1]);
  if (/^この城を付けて要塞化されたシールドから、?自分の手札に加えられるカードは「S・トリガー」を得る$/.test(l)) return !!ctx.fortHere;
  return false;
}
export const strigGiveLineP1 = (l) => /S・トリガー」を(?:得る|与える)/.test(l) && strigGiveP1(l, { fits: () => true, manaN: () => 99, oppTurn: true, multiCre: true, up: true, fortHere: true });
// 「自分の墓地に名前に《X》とあるカードがあるなら、このカードは「S・トリガー」を得る」（邪眼獣ヤミノオーダー）→ 名前の一部 X か null
export const strigGraveNameP1 = (card) => { const m = NL(card && card.e).match(/(?:^|\n)自分の墓地に名前に《(.+?)》とあるカードがあるなら、このカードは「S・トリガー」を得る/); return m ? m[1] : null; };
HANDLED_P1.push(/^自分の墓地に名前に《.+?》とあるカードがあるなら、このカードは「S・トリガー」を得る$/);
HANDLED_P1.push({ test: (x) => strigGiveLineP1(x) });

// 中途半端の点検 3：ほかのカードが与えるTT能力（「バトルゾーンにある自分の水のクリーチャーをタップし、攻撃する代わりに次のTT能力を使ってもよい」・クロスギアの「これをクロスしたクリーチャーで攻撃するかわりに、タップして次のTT能力を使ってもよい」）
// フォート・メガクラスター・甲冑神龍エグゼキューター・守護聖天アーク・バイン・超空要塞バビロン・超幻獣グラザルド／クリムゾン・ライフル・ドラム・スピリット・ハングリー・ガントレット・次元のハングリー・ガントレット
// → { civ }（その文明の自分のクリーチャー）・{ cross: true }（これをクロスしたクリーチャー）・null。text は TT の文
export function ttGrantP1(card) {
  const t = NL(card && card.e);
  const tt = (t.match(/(?:^|\n)TT[−\-―ー](.+)/) || [])[1];
  if (!tt) return null;
  let m;
  if ((m = t.match(/(?:^|\n)(?:このクリーチャーがバトルゾーンにある間、)?バトルゾーンにある自分の(光|水|闇|火|自然)のクリーチャーをタップし、攻撃する(?:代わり|かわり)に次のTT能力を使ってもよい/))) return { civ: m[1], text: tt.trim() };
  if (/(?:^|\n)これをクロスしたクリーチャーで攻撃する(?:かわり|代わり)に、?タップして次のTT能力を使ってもよい/.test(t)) return { cross: true, text: tt.trim() };
  return null;
}
HANDLED_P1.push(/バトルゾーンにある自分の(?:光|水|闇|火|自然)のクリーチャーをタップし、攻撃する(?:代わり|かわり)に次のTT能力を使ってもよい$|^これをクロスしたクリーチャーで攻撃する(?:かわり|代わり)に、?タップして次のTT能力を使ってもよい$/);

// 中途半端の点検 3：クロスギアの常在の効果（クロスしたクリーチャーへ）→ { power, bplus, kws }
// クイーン・オブ・プロテクション／次元の〜（《ロード・オブ・レジェンドソード》もクロスなら+4000のかわりに+12000）・ロード・オブ・レジェンドソード／次元の〜（《クイーン・オブ・プロテクション》もクロスならさらに2枚）・
// パワード・マスク（タップしているクリーチャー1体につき+1000）・聖竜鎧 シデンズ・ソウル（「スピードアタッカー」を与え）
// ctx：{ others：同じクリーチャーにクロスしている他のクロスギアの名前, tappedN：バトルゾーンのタップしているクリーチャーの数 }
export function crossStaticP1(gear, ctx = {}) {
  const out = { power: 0, bplus: 0, kws: [] };
  const others = ctx.others || [];
  for (const l of NL(gear && gear.e).split(/\n|。/)) {
    let m;
    if ((m = l.match(/^これをクロスしたクリーチャーに《(.+?)》もクロスされていれば、そのクリーチャーのパワー(?:は|を)\+(\d+)のかわりに\+(\d+)(?:される|する)$/)) && others.some((n) => n.includes(m[1]))) out.power += +m[3] - +m[2];
    if ((m = l.match(/^これをクロスしたクリーチャーに《(.+?)》もクロスされていれば、そのクリーチャーはシールドをさらに(\d+)(?:枚|つ)ブレイクする$/)) && others.some((n) => n.includes(m[1]))) out.bplus += +m[2];
    if ((m = l.match(/^これをクロスしたクリーチャーのパワーは、?バトルゾーンにあるタップされているクリーチャー1体につき\+(\d+)される$/))) out.power += +m[1] * (ctx.tappedN || 0);
    if (/^これをクロスしたクリーチャーに「スピードアタッカー」を与え/.test(l)) out.kws.push("スピードアタッカー");
  }
  return out;
}
// 「クロスギアをクロスしているクリーチャーすべてのパワーは+1000される」（銀河の守護者グラン・シリス）→ 数か 0
export const allCrossedPowP1 = (card) => { const m = NL(card && card.e).match(/(?:^|\n)クロスギアをクロスしているクリーチャーすべてのパワーは\+(\d+)される/); return m ? +m[1] : 0; };
HANDLED_P1.push(/^これをクロスしたクリーチャーに《.+?》もクロスされていれば、そのクリーチャー(?:のパワー(?:は|を)\+\d+のかわりに\+\d+(?:される|する)|はシールドをさらに\d+(?:枚|つ)ブレイクする)$/, /^これをクロスしたクリーチャーのパワーは、?バトルゾーンにあるタップされているクリーチャー1体につき/, /^クロスギアをクロスしているクリーチャーすべてのパワーは\+\d+される$/, /^その攻撃の終わりまで、そのクリーチャーに「G・ブレイカー」を与えてもよい/);

// 中途半端の点検 3：クロスの有無で決まる攻撃・ブロックの制限
// 邪将グレイト・アシカガ「このクリーチャーにクロスギアがクロスされていない時、このクリーチャーはクリーチャーを攻撃できない」（ctx.crossed）
// 次元のノーブル・エンフォーサー「このカードがどのクリーチャーにもクロスされてない時、パワー2000以下のクリーチャーは攻撃もブロックもできない」（ctx.noble＝nobleCapP1 の値、ctx.pw＝パワー）
export function xgAtkBanP1(card, ctx = {}) {
  const t = NL(card && card.e);
  const out = { player: false, creature: false, why: "" };
  if (/(?:^|\n)このクリーチャーにクロスギアがクロスされていない時、このクリーチャーはクリーチャーを攻撃できない/.test(t) && ctx.crossed === false) (out.creature = true), (out.why = "クロスギアがクロスされていない");
  if (ctx.noble != null && ctx.pw != null && ctx.pw <= ctx.noble) (out.player = out.creature = true), (out.why = `どのクリーチャーにもクロスされていない《次元のノーブル・エンフォーサー》がいて、パワー${ctx.noble}以下`);
  return out.player || out.creature ? out : null;
}
// 場のクロスギア [{ c, crossed }] から「どのクリーチャーにもクロスされてない時、パワーN以下のクリーチャーは攻撃もブロックもできない」の N（なければ null）
export function nobleCapP1(gears) {
  let cap = null;
  for (const g of gears || []) {
    if (g.crossed) continue;
    const m = NL(g.c && g.c.e).match(/(?:^|\n)このカードがどのクリーチャーにもクロスされてない時、パワー(\d+)以下のクリーチャーは攻撃もブロックもできない/);
    if (m) cap = Math.max(cap == null ? 0 : cap, +m[1]);
  }
  return cap;
}
HANDLED_P1.push(/^このクリーチャーにクロスギアがクロスされていない時、このクリーチャーはクリーチャーを攻撃できない$|^このカードがどのクリーチャーにもクロスされてない時、パワー\d+以下のクリーチャーは攻撃もブロックもできない$/);
HANDLED_P1.push(/^ゴッドとバトルする時、これをクロスしたクリーチャーのパワーは\+\d+される$/, /^これをクロスしたクリーチャーと同じ種族のクリーチャーが攻撃する時、カードを1枚引いてもよい$/);
HANDLED_P1.push(/^これをクロスしたクリーチャーが攻撃する時、その攻撃の終わりまで、そのクリーチャーに「G・ブレイカー」を与えてもよい/);
