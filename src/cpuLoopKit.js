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
export function kitNext(st) {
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
