import { DCL } from "./atkDecl.js";
// 担当 strig：待機中の効果の処理の順（優先度）と、CPU が宣言したS・トリガーなどを使う順
// ルール（公式Q&A 45078・42951・47076）：宣言したS・トリガー・G・ストライク・S・バック・サバキZは、呪文もクリーチャーなども
// 「好きな順番で処理」する（呪文を先にすべて唱える決まりはない）。使って出たクリーチャーの「出た時」は、宣言したものをすべて
// 使い終えてから（Q&A 43801・45557・41453）。封印を外す（状況起因処理 703.1）がいちばん先、唱えている呪文の効果はその次。
// 担当 drache2：「〜から実行してもよい。そうしたら、〜」の続き（kind "manabonus"。創世竜 Drache der'Zen のブーストなど）は、使った能力の一部なのですぐ解決する。
// 出したタマシードの「出た時」・ほかのカードの誘発より先（唱えている呪文の効果と同じ扱い）
// 12-25：相手のカードの効果を自分の画面で処理するもの（相手の《百発人形マグナム》）は ap：相手のターンなら 1（ターン・プレイヤーの相手が先）、自分のターンなら -1（自分の効果をすべて処理してから）。101.4・603.3・Q&A 40280
// 12-25（ユーザー「公式通りの正しい処理にして」）：S・トリガーなどを使っている途中・効果の途中で新しくシールドが割れたら、新しい分が必ず先（101.4g・Q&A 49146・49147・40961）。
//   dg：宣言した組の番号（新しいほど大きい）。cont：割り込まれて止めている効果の続き（新しい分のあと、前の宣言の残り・「出た時」より先）。どちらも 3 以上 4 未満の中で、新しい物が先
const grpPri = (e) => 3 + (e.dg || 0) / ((e.dg || 0) + 1);
// 12-26：「かわりに」を使うか選ぶ物（s4repl・escape）は置き換えなので、同時に誘発したほかの効果より先
export const waitPri = (e) => (e.sba || e.kind === "s4repl" || e.kind === "escape" ? 5 : e.steps && e.steps[0] && /^(?:glink|sfpick)$/.test(e.steps[0].k) && !(e.i > 0) ? 4.5 /* 「出る時」に選ぶもの（G・リンク、シールド・フォース）は、「出た時」の能力より先（Q&A 42633・43748） */ : e.cont ? grpPri(e) : (e.kind === "spell" && !e.decl) || e.kind === "manabonus" || e.use ? 4 : e.decl ? grpPri(e) : e.ap || 0);
// 新しい宣言の番号。間を1つあけて、止める効果の続き（番号 −1）を入れられるようにする
export const nextDg = (list) => Math.max(0, ...(list || []).filter(Boolean).map((e) => e.dg || 0)) + 2;
// 効果の続きを止めずに、先に済ませてよい手順（唱え終わった呪文を置く・注意書きなど）
const TAIL = new Set(["finish", "castend", "castput", "note", "oppwait"]);
// 効果の途中（次の手順 x の前）で、割り込む宣言（cut）が待機にあるか
export const cutNow = (x, wait) => !!x && !x.skipped && !TAIL.has(x.k) && (wait || []).some((w) => (w.decl || w.sba) && w.cut) /* sba：S-MAX進化が2体以上（12-25） */;
// 割り込む：f＝止める効果（いまの手順 i から続ける）。戻り値：待機の一覧
export const cutIn = (f, skipIf, wait) => {
  const { wait: _w, hold: _h, only: _o, settle: _s, cut: _c, ...b } = f;
  const dl = wait.filter((w) => w.decl && w.cut);
  return [...wait.map(unCut), { ...b, sel: [], all: false, cont: true, contSkip: !!skipIf, dg: dl.length ? Math.min(...dl.map((w) => w.dg || 0)) - 1 : nextDg(wait) }];
};
// 12-25：効果が相手の返事を待っている（oppwait）間に、相手の効果で自分のシールドが割れて宣言した分は、返事を待たずに割り込む（101.4g・Q&A 49146・49147。
// おたがいのS・トリガーが3段以上重なる時）。相手は、こちらの宣言した分が終わるまで待っている（turnwait.js の sqBusy）。割り込むなら待機の一覧、割り込まないなら null
export const cutHold = (f) => {
  const x = f && f.steps && f.steps[f.i];
  return x && x.k === "oppwait" && !x.skipped && !/^rv/.test(String(x.sq || "")) && (f.wait || []).some((w) => w.decl && w.cut) ? cutIn(f, false, f.wait) : null;
};
export const unCut = (w) => { if (!w.cut) return w; const { cut, ...b } = w; return b; };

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
// 12-26：攻撃の時・攻撃を受ける時に、手札などからまとめて宣言する物（atkDecl.js）も同じ字で残す
const DECL = [["st", "S・トリガー"], ["gs", "G・ストライク"], ["sb", "S・バック"], ...Object.entries(DCL).filter(([k]) => k !== "oalt")];
const DL = [...new Set(DECL.map(([, l]) => l))].join("|"), SHL = new Set(["S・トリガー", "G・ストライク", "S・バック"]);
const DRX = new RegExp(`^宣言：((?:(?:^|・)?(?:${DL})(?:《[^》]+》)+)+)$`), DRG = () => new RegExp(`(${DL})((?:《[^》]+》)+)`, "g");
export const declText = (d) => { const p = DECL.filter(([k]) => (d[k] || []).length).map(([k, l]) => l + d[k].map((n) => `《${n}》`).join("")); return p.length ? `宣言：${p.join("・")}` : "S・トリガーなどを使わない"; };
// 記録の字 → 宣言したものの一覧 [{ n, l }]。宣言の字でなければ null
export const declOf = (label) => {
  const m = String(label || "").match(DRX);
  if (!m) return null;
  return [...m[1].matchAll(DRG())].flatMap((x) => [...x[2].matchAll(/《([^》]+)》/g)].map((y) => ({ n: y[1], l: x[1] })));
};
// 2つ以上を一度に宣言した時の画面：{ title, sub, list }。1つだけなら null（使った時の「発動！」だけでよい）
export const declCut = (label, opp) => {
  const l = declOf(label);
  if (!l) return null;
  const sh = l.some((x) => SHL.has(x.l)); // シールドから加えたカードの宣言。1つだけなら、使った時の「発動！」だけ
  if (sh && l.length < 2) return null;
  const ks = [...new Set(l.map((x) => x.l))];
  if (!sh) return { title: ks.length === 1 ? ks[0] : "宣言", list: l, sub: l.length > 1 ? `${opp ? "相手が" : ""}${l.length}つをまとめて宣言。このあと順番に使います` : "このあと、順番が来たら使います" };
  return { title: ks.length === 1 ? ks[0] : "シールドから", list: l, sub: `${opp ? "相手が" : ""}${l.length}つをまとめて宣言。このあと1つずつ使います` };
};
// まとめて宣言した画面で見せたカードか（見せた物は、使う時に画面いっぱいの「発動！」をくり返さない）。left：まだ使っていない分。見つけたら left から1つ減らす
export const declTake = (left, n, l) => { const i = (left || []).findIndex((x) => x.n === n && x.l === l); if (i < 0) return false; left.splice(i, 1); return true; };
