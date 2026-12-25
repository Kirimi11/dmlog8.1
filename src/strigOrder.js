// 担当 strig：待機中の効果の処理の順（優先度）と、CPU が宣言したS・トリガーなどを使う順
// ルール（公式Q&A 45078・42951・47076）：宣言したS・トリガー・G・ストライク・S・バック・サバキZは、呪文もクリーチャーなども
// 「好きな順番で処理」する（呪文を先にすべて唱える決まりはない）。使って出たクリーチャーの「出た時」は、宣言したものをすべて
// 使い終えてから（Q&A 43801・45557・41453）。封印を外す（状況起因処理 703.1）がいちばん先、唱えている呪文の効果はその次。
// 担当 drache2：「〜から実行してもよい。そうしたら、〜」の続き（kind "manabonus"。創世竜 Drache der'Zen のブーストなど）は、使った能力の一部なのですぐ解決する。
// 出したタマシードの「出た時」・ほかのカードの誘発より先（唱えている呪文の効果と同じ扱い）
// 12-25：相手のカードの効果を自分の画面で処理するもの（相手の《百発人形マグナム》）は ap：相手のターンなら 1（ターン・プレイヤーの相手が先）、自分のターンなら -1（自分の効果をすべて処理してから）。101.4・603.3・Q&A 40280
export const waitPri = (e) => (e.sba ? 5 : (e.kind === "spell" && !e.decl) || e.kind === "manabonus" ? 4 : e.decl ? 3 : e.ap || 0);

// CPU の使う順（小さいほうが先）：
// 0 自分のクリーチャーもまきこむ「すべて」の除去呪文（あとで出す自分のクリーチャーをまきこまないように先に唱える）
// 1 クリーチャー・タマシードなどを出す・G・ストライク・S・バック（出してから唱える呪文が、出たクリーチャーを数えたり選んだりできるように）
// 2 ほかの呪文
// 3 宣言したものでない効果
export const cpuDeclRank = (e, text) => {
  if (!e || !e.decl) return 3;
  if (!e.declSpell) return 1;
  const tx = String(text || "").normalize("NFKC");
  return /すべて/.test(tx) && /(破壊|手札に戻|マナゾーンに置|山札|墓地に置|封印)/.test(tx) && !/相手の[^。]{0,24}すべて/.test(tx) ? 0 : 2;
};

// 担当 atkpool：「攻撃する時」の効果の先頭（atkwait：先に侵略・革命チェンジを宣言するか）で宣言して、攻撃中のクリーチャーが
// 入れ替わったら、その攻撃する時の効果の残りも、宣言で出たクリーチャーの「出た時」・ファイナル革命などと同じ待機に戻す。
// どちらも同じプレイヤー（ターン・プレイヤー）の待機中の効果なので、本人が好きな順番で解決する（総合ルール 101.4・605.1、
// 公式Q&A 47498：先に革命チェンジを解決して入れ替えた後で、元のクリーチャーの「攻撃する時」を解決できる）。
// 前は攻撃する時の効果の残りを必ず先に解決し、出た時の効果はそのあとだった。
//   cur：いま処理している効果（cur.i が atkwait の手順）、atk：いまの s.atk、key：新しい番号
//   戻り値：待機に入れる効果の一覧（null なら、このまま続きを処理する）
export const atkWaitRepool = (cur, atk, key) => {
  if (!cur || !Array.isArray(cur.steps)) return null;
  const x = cur.steps[cur.i];
  if (!x || x.k !== "atkwait" || !atk || x.aid == null || atk.id === x.aid) return null; // 入れ替わっていない
  const wait = cur.wait || [];
  if (!wait.length) return null; // ほかに待機している効果がない（順番を選ぶ意味がない）
  const rest = cur.steps.slice(cur.i + 1);
  if (!rest.length || rest.every((y) => y.skipped)) return null;
  const { i: _i, wait: _w, sel: _s, all: _a, hold: _h, ...base } = cur;
  return [{ ...base, key, steps: rest }, ...wait];
};

// 12-25：S・トリガーなどを、まとめて1回で宣言する（総合ルール 509.5a・509.5b）。記録の字はここで作り、相手の画面はこの字から宣言したカードを読む
// d：{ st, gs, sb }（S・トリガー・G・ストライク・S・バックで使うカードの名前）。1枚を S・トリガーと G・ストライクの両方で使う時は、両方に入る
const DECL = [["st", "S・トリガー"], ["gs", "G・ストライク"], ["sb", "S・バック"]];
export const declText = (d) => { const p = DECL.filter(([k]) => (d[k] || []).length).map(([k, l]) => l + d[k].map((n) => `《${n}》`).join("")); return p.length ? `宣言：${p.join("・")}` : "S・トリガーなどを使わない"; };
// 記録の字 → 宣言したものの一覧 [{ n, l }]。宣言の字でなければ null
export const declOf = (label) => {
  const m = String(label || "").match(/^宣言：((?:(?:^|・)?(?:S・トリガー|G・ストライク|S・バック)(?:《[^》]+》)+)+)$/);
  if (!m) return null;
  return [...m[1].matchAll(/(S・トリガー|G・ストライク|S・バック)((?:《[^》]+》)+)/g)].flatMap((x) => [...x[2].matchAll(/《([^》]+)》/g)].map((y) => ({ n: y[1], l: x[1] })));
};
// 2つ以上を一度に宣言した時の画面：{ title, sub, list }。1つだけなら null（使った時の「発動！」だけでよい）
export const declCut = (label, opp) => {
  const l = declOf(label);
  if (!l || l.length < 2) return null;
  const ks = [...new Set(l.map((x) => x.l))];
  return { title: ks.length === 1 ? ks[0] : "シールドから", list: l, sub: `${opp ? "相手が" : ""}${l.length}つをまとめて宣言。このあと1つずつ使います` };
};
// まとめて宣言した画面で見せたカードか（見せた物は、使う時に画面いっぱいの「発動！」をくり返さない）。left：まだ使っていない分。見つけたら left から1つ減らす
export const declTake = (left, n, l) => { const i = (left || []).findIndex((x) => x.n === n && x.l === l); if (i < 0) return false; left.splice(i, 1); return true; };
