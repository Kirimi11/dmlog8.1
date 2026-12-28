// 担当 sousei：創世竜ループ（CPUが実際に回すループ）。盤面を受け取って、次にマナから実行するカードを決める（画面・state には触らない）。
// 部品：バトルゾーンの《創世竜 Drache der'Zen》（タマシードの実行コスト−2・マナから実行・出たタマシードを下に置ける・G-NEO進化）、
//   マナの《轟廻！グランドスラム・スコーピオン》（3で実行→マナを4枚アンタップ）、《トラップの地版》（1で実行→コスト4以下を1つ持ち主のマナへ）、
//   《アトランティスの海幻》（3で実行→下に置いた時のシンカパワーで、バトルゾーンのクリーチャーかタマシードを1つ手札へ）。
// 1周：スコーピオンを実行して創世竜の下へ（アンタップ4）→ もう1枚のスコーピオンも同じ → トラップを下に置いてから、トラップの出た時で創世竜を選ぶ
//   → G-NEO進化で創世竜は残り、下のカード（スコーピオン・トラップ・アトランティス）がすべてマナへ（アンタップで置かれる）。
//   スコーピオン1枚につき −1（マナを離れる）−3（支払い）+4（アンタップ）+1（マナに戻る）＝ +1、トラップは −1 −1 +1 ＝ −1。
//   増えたマナでアトランティスを実行して、相手のカードを手札に戻す（3周で1回くらい）。
export const KIT = { host: "創世竜 Drache der'Zen", untap: "轟廻！グランドスラム・スコーピオン", reset: "トラップの地版", bounce: "アトランティスの海幻" };
export const KIT_CAP = 12; // 1ターンの周の上限
const red = (k) => Math.max(1, k - 2); // 創世竜の軽減（0以下にはならない）
export const KIT_COST = { [KIT.untap]: red(5), [KIT.reset]: red(3), [KIT.bounce]: red(5) };

// 部品がそろっているか。b：バトルゾーン [{ id, n, up, under:[名前] }]、m：マナ [{ id, n, tap }]
export function kitReady(b, m) {
  const host = (b || []).find((x) => x.n === KIT.host && x.up !== false);
  if (!host) return null;
  const mn = (m || []).map((x) => x.n);
  const un = host.under || [];
  const has = (n) => mn.includes(n) || un.includes(n);
  if (!has(KIT.reset) || !has(KIT.untap)) return null;
  return host;
}

// 次に実行するカード。st：{ b, m, opp（相手のバトルゾーンの戻せるカードの数）, cost（{ 名前: 実際のコスト }。なければ KIT_COST）, kit：{ cycles, bounces, lastFree, lastOpp } }
// → { id, n, why（untap・bounce・reset）, start（周のはじめ）, free } か null。やめる時は { stop: 理由 }
// マナの枚数はくり返しても増えない（スコーピオンは、タップしているマナをアンタップに変えるだけ）。1周でタップしたマナが1枚アンタップに変わるので、
// 3周でアトランティス1回分のマナが戻る＝相手のカードを何回でも戻せる。周のはじめに「やめるか」を決め、周の途中ではやめない（部品を下に残さない）
// 担当 untaploop（2026-12-24）：ユーザーの決まり「創世竜がマナゾーンからタマシードを実行できるのは創世竜1体につき各ターン1つまで」では、
// この組（1周にマナから3回：スコーピオン2枚＋トラップ）は創世竜2体でも1周も回せない。なので CPU はこの形を狙わない（allowRepeat はテスト用）
export function kitNext(st) {
  if (!(st && st.allowRepeat)) return null;
  const { b, m, opp = 0 } = st || {};
  const COST = { ...KIT_COST, ...((st && st.cost) || {}) }; // 実際のコスト（相手のダイヤモン星で軽減がない・創世竜が2体で軽減が4、など）
  const k = (st && st.kit) || {};
  const host = kitReady(b, m);
  if (!host) return null;
  const mana = m || [];
  const free = mana.filter((x) => !x.tap).length;
  const under = host.under || [];
  const mid = under.some((n) => n === KIT.untap || n === KIT.bounce); // 周の途中（戻すものが下にある）
  // 実行できるか：そのカード自身がアンタップならマナを1つ失うので、残りで払えること
  const can = (x, need = 0) => free - (x.tap ? 0 : 1) - COST[x.n] >= need;
  // 同じ名前ならタップしているもの（使えるマナを減らさない）から
  const pick = (n, need = 0) => mana.filter((x) => x.n === n && can(x, need)).sort((a, c) => (c.tap ? 1 : 0) - (a.tap ? 1 : 0))[0];
  const trap = mana.filter((x) => x.n === KIT.reset).sort((a, c) => (c.tap ? 1 : 0) - (a.tap ? 1 : 0))[0];
  const trapNeed = trap ? COST[KIT.reset] + (trap.tap ? 0 : 1) : 99; // 周の終わりのトラップに残すマナ
  if (!trap && !under.includes(KIT.reset)) return null;
  if (!mid) {
    if ((k.cycles || 0) >= KIT_CAP) return { stop: "cap" };
    if (COST[KIT.untap] > 4) return null; // 軽減がない：スコーピオンでマナが減るだけなのでループしない
    if (opp === 0) return k.cycles ? { stop: "done" } : null; // 戻す相手のカードがない（アンタップに変えるだけの周は時間がかかるので回さない）
    // 進まない（前の周のはじめより使えるマナが増えず、相手のカードも減っていない。戻せない相手のカードを戻し続けるのも含む）ならやめる
    if (k.cycles && k.lastFree != null && free <= k.lastFree && opp >= (k.lastOpp == null ? 99 : k.lastOpp)) return { stop: "noprog" };
  }
  // スコーピオン（払ったあとでもトラップを実行できる時）
  const sc = pick(KIT.untap, Math.max(0, trapNeed - 3));
  if (sc) return { id: sc.id, n: sc.n, why: "untap", start: !mid, free, opp, host: host.id };
  // アトランティス：相手にカードがあり、払ったあとでもトラップを実行できる時（周の途中だけ）
  const at = mid && opp > 0 && !under.includes(KIT.bounce) ? pick(KIT.bounce, trapNeed) : null;
  if (at) return { id: at.id, n: at.n, why: "bounce", free, host: host.id };
  if (!mid) return null;
  // トラップ：下のカードをすべてマナへ戻す
  const tr = pick(KIT.reset);
  if (tr) return { id: tr.id, n: tr.n, why: "reset", free, host: host.id };
  return null;
}

// 誘発の順番：創世竜の「下に置いてもよい」を先に（トラップの出た時より前に下へ置き、トラップも一緒にマナへ戻す）
export const kitWaitRank = (e) => (e && e.steps && e.steps[0] && e.steps[0].k === "tuck" ? 0 : e && e.kind === "manabonus" ? 1 : 2);

// 担当 sousei2：創世竜ループ（ユーザーのループ証明の手順）。創世竜が2体（タマシードの実行コストが4少なく・最低1）の時：
//   初めの盤面：バトルゾーンに創世竜2体・パーリ騎士の心絵・グレートブルーの海幻、手札にスコーピオン・アトランティス・アルカディア・スパーク、マナ10枚以上。
//   ① アルカディア・スパーク（8）を唱え、「相手のクリーチャーを1体山札に加えてシャッフルし、相手は1枚引く」を選ぶ（クリーチャーがいなくても引く）。
//   ② 手札のスコーピオン（1）を創世竜Aの下へ → マナを4枚アンタップ。
//   ③ 手札のアトランティス（1）も同じ創世竜Aの下へ → シンカパワーで創世竜A自身を手札へ → G-NEO進化で創世竜Aは残り、下のスコーピオンとアトランティスが手札へ。
//   ④ アトランティスの出た時：スパークが墓地にあれば、パーリ騎士の心絵を破壊して墓地から出す → 自分を選び、墓地（スパーク）を山札の下へ。
//      スパークが山札にあれば、グレートブルーの海幻を破壊して出す → 上から3枚を見て、スパークだけ手札へ（ほかは山札の下）。
//   ②③を1回すると、払う2・アンタップ4でマナが2枚ずつ増える。スパークが手札に戻ったら①へ。相手の山札がなくなるまで（相手の負け）。
// 部品はマナにあってもよい（創世竜の能力でマナから実行。③で手札に戻る）。心絵・海幻が手札にあれば、そのまま1で出して出た時を使う。
export const KIT2 = { host: KIT.host, untap: KIT.untap, bounce: KIT.bounce, spark: "アルカディア・スパーク", pearl: "パーリ騎士の心絵", blue: "グレートブルーの海幻" };
export const KIT2_CAP = 60; // 1ターンにスパークを唱える上限
export const KIT2_ACTS = 600; // 1ターンに使う回数の上限（止まらない時の安全）

// st：{ b：バトルゾーン [{ id, n, up, under:[名前] }], hand：[{ id, n }], m：マナ [{ id, n, tap, civ:[文明] }], grave：[名前], deck：[名前]（自分の山札）,
//   opp：{ deck（相手の山札の枚数）, cre（相手のクリーチャーの数） }, cost：{ 名前: 実際のコスト }, kit：{ sparks, lastM, looks, acts, host } }
// → { id, n, from（hand・mana）, why（spark・untap・bounce・seed）, aim（pearl・blue・none）, host, m（相手の山札＋クリーチャー） } か null。やめる時は { stop: 理由 }
export function kit2Next(st) {
  const { b = [], hand = [], m = [], grave = [], deck = [], hid = [], opp = {}, cost = {} } = st || {};
  const unseen = (n) => deck.includes(n) || hid.includes(n); // hid：裏向きのシールド（中身は見えないので、山札にあるつもりで探す。ひと回り見てもなければ nolook でやめる）
  const k = (st && st.kit) || {};
  const C = { [KIT2.untap]: 1, [KIT2.bounce]: 1, [KIT2.spark]: 8, [KIT2.pearl]: 1, [KIT2.blue]: 1, ...cost };
  const hosts = b.filter((x) => x.n === KIT2.host && x.up !== false);
  if (hosts.length < 1 || C[KIT2.untap] + C[KIT2.bounce] >= 4) return null; // 1周でマナが増えない（創世竜が1体・軽減を止められている）
  const onB = (n) => b.some((x) => x.n === n && x.up !== false);
  const inH = (n) => hand.find((x) => x.n === n);
  const inM = (n) => m.filter((x) => x.n === n).sort((a, c) => (c.tap ? 1 : 0) - (a.tap ? 1 : 0))[0]; // タップしているものから（使えるマナを減らさない）
  const src = (n) => (inH(n) ? { ...inH(n), from: "hand" } : inM(n) ? { ...inM(n), from: "mana" } : null);
  const free = m.filter((x) => !x.tap).length;
  const civFree = (v) => m.some((x) => !x.tap && (x.civ || []).includes(v));
  const metric = (opp.deck || 0) + (opp.cre || 0); // スパーク1回ごとに1つ減る（クリーチャーを山札に戻して1枚引く・クリーチャーがなければ1枚引く）
  // 払えるか：マナから実行するカードがアンタップなら、それ自身は払いに使えない
  const pays = (x, need) => free - (x.from === "mana" && !x.tap ? 1 : 0) >= need;
  const aimNow = () => (grave.includes(KIT2.spark) && onB(KIT2.pearl) ? "pearl" : !inH(KIT2.spark) && unseen(KIT2.spark) && onB(KIT2.blue) ? "blue" : "none");
  // 周の途中：スコーピオンを下に置いた創世竜がある → アトランティス（その創世竜の下へ置き、シンカパワーでその創世竜を手札へ）
  const mid = hosts.find((h) => String(h.id) === String(k.host) && (h.under || []).includes(KIT2.untap));
  if (mid) {
    const at = src(KIT2.bounce);
    if (!at) return { stop: "noat" };
    if (!pays(at, C[KIT2.bounce]) || !civFree("水")) return { stop: "nowater" };
    return { id: at.id, n: at.n, from: at.from, why: "bounce", aim: aimNow(), host: mid.id, m: metric };
  }
  if ((k.acts || 0) >= KIT2_ACTS) return { stop: "acts" };
  const sc = src(KIT2.untap);
  const at0 = src(KIT2.bounce);
  if (!sc || !at0) return null;
  // 1周のあとに残るマナ：スコーピオンとアトランティスがマナにあれば、その分マナが減る（手札に戻る）
  const total = m.length - (sc.from === "mana" ? 1 : 0) - (at0.from === "mana" ? 1 : 0);
  if (total < C[KIT2.spark] + C[KIT2.untap] + C[KIT2.bounce]) return null; // スパークを唱えてから次の周に入れない
  if (opp.deck === 0) return { stop: "win" };
  if ((k.sparks || 0) >= KIT2_CAP) return { stop: "cap" };
  const sp = inH(KIT2.spark);
  const where = sp ? "hand" : grave.includes(KIT2.spark) ? "grave" : unseen(KIT2.spark) ? "deck" : null;
  if (!where) return k.sparks ? { stop: "nospark" } : null;
  // 墓地のスパークを山札へ戻す・山札のスパークを探すのに要る部品
  if (where === "grave" && !onB(KIT2.pearl) && !inH(KIT2.pearl)) return k.sparks ? { stop: "nopearl" } : null;
  if (where === "deck" && !onB(KIT2.blue) && !inH(KIT2.blue)) return k.sparks ? { stop: "noblue" } : null;
  if (!k.sparks && metric <= 0) return null;
  const startSc = () => (pays(sc, C[KIT2.untap]) && civFree("自然") ? { id: sc.id, n: sc.n, from: sc.from, why: "untap", aim: aimNow(), m: metric } : { stop: "nonature" });
  // くり返せない（心絵か海幻がない）なら、相手のクリーチャーがいる時だけ唱える（いなければ相手に1枚引かせるだけ）
  const again = (onB(KIT2.pearl) || inH(KIT2.pearl)) && (onB(KIT2.blue) || inH(KIT2.blue));
  if (!again && !(opp.cre > 0)) return k.sparks ? { stop: "noagain" } : null;
  if (where === "hand") {
    // スパーク：払ったあとにスコーピオンの1（自然）が残る時。相手の山札・クリーチャーが前のスパークから減っていなければやめる
    const natLeft = m.filter((x) => !x.tap && (x.civ || []).includes("自然")).length;
    if (free >= C[KIT2.spark] + C[KIT2.untap] && natLeft >= 1) {
      if (k.sparks && k.lastM != null && metric >= k.lastM && !(k.lastD != null && opp.deck < k.lastD) && (k.np || 0) >= (st.npMax || 0)) return { stop: "noprog" };
      return { id: sp.id, n: sp.n, from: "hand", why: "spark", m: metric };
    }
    // マナが足りない：スコーピオン・アトランティスを回してアンタップを増やす（出た時は使わない）
    if ((k.pure || 0) >= 12) return { stop: "nomana" };
    return startSc();
  }
  if (where === "grave" && !onB(KIT2.pearl)) {
    const p = inH(KIT2.pearl);
    // 心絵（自然）を出したあとにもスコーピオンの1（自然）が残る時だけ。足りなければ先にスコーピオンで増やす
    const nat = m.filter((x) => !x.tap && (x.civ || []).includes("自然")).length;
    return free >= C[KIT2.pearl] + C[KIT2.untap] && nat >= 2 ? { id: p.id, n: p.n, from: "hand", why: "seed", aim: "pearl", m: metric } : startSc();
  }
  if (where === "deck") {
    if ((k.looks || 0) > Math.ceil(deck.length / 3) + 2) return { stop: "nolook" }; // 山札をひと回り見てもスパークが出ない
    if (!onB(KIT2.blue)) {
      const g = inH(KIT2.blue);
      return free >= C[KIT2.blue] + C[KIT2.untap] && civFree("自然") ? { id: g.id, n: g.n, from: "hand", why: "seed", aim: "blue", m: metric } : startSc();
    }
  }
  return startSc();
}

// 担当 sousei3：ループの省略（ユーザー「ループ証明ができれば、その証明したループは何回繰り返すのでも省略できる」）。
// スパークを唱える直前の盤面を覚え（kit2Snap）、1周して同じ形に戻ったら（kit2Proven）、残りは回数を宣言して省略する（kit2Times）。
// 同じ形：バトルゾーンのカード（名前）が同じ・手札の部品（スコーピオン・アトランティス・スパーク）が同じ・マナの枚数と自分の山札の枚数が減っていない・
//   相手の山札＋クリーチャーが減った（進んでいる）。手札に部品がない（マナから実行した）周は形がちがうので、次の周で比べ直す。
const KIT2_PCS = [KIT2.untap, KIT2.bounce, KIT2.spark, KIT2.pearl, KIT2.blue];
export function kit2Snap(st) {
  const { b = [], hand = [], m = [], deck = [], opp = {} } = st || {};
  return {
    battle: b.filter((x) => x.up !== false).map((x) => x.n).sort().join("|"),
    hand: hand.map((x) => x.n).filter((n) => KIT2_PCS.includes(n)).sort().join("|"),
    mana: m.length,
    deck: deck.length,
    m: (opp.deck || 0) + (opp.cre || 0),
  };
}
// a：前のスパークの直前、c：いま（またスパークを唱えられる）→ 1周で同じ形に戻ったか
export function kit2Proven(a, c) {
  if (!a || !c) return false;
  if (!c.hand.split("|").includes(KIT2.spark)) return false;
  return a.battle === c.battle && a.hand === c.hand && c.mana >= a.mana && c.deck >= a.deck && c.m < a.m;
}
// 残りの回数：1周で相手の山札＋クリーチャーが1つ減る（クリーチャーを山札に戻して1枚引く・いなければ1枚引く）ので、相手の山札が0になるまで。
// 相手のクリーチャーが選べないもの（選ばれない など）をふくむ時は、まとめて山札に戻せないので省略しない（null）。
// 対戦の通信は1回にまとめ、相手の画面は ACT_CAP 回まで同じ効果をくり返すので、1回で引く枚数（draw）を増やして合わせる。
// → { more（残りの周）, rounds（送る回数）, draw（1回で引く枚数）, all（相手のクリーチャーをすべて山札へ） } か null
export function kit2Times(opp, cap = 40) {
  const deck = opp && typeof opp.deck === "number" ? opp.deck : null;
  if (deck == null || deck <= 0) return null;
  const cre = (opp && opp.cre) || 0;
  if ((opp && opp.allCre != null ? opp.allCre : cre) !== cre) return null;
  const more = deck + cre;
  const draw = Math.max(1, Math.ceil(more / cap));
  return { more, rounds: Math.ceil(more / draw), draw, all: cre > 0 };
}
