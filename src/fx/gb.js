// 全カード点検（担当 gb・2026-12-24）：常在・コスト・置換の束（B2）で、読み取りはあっても実行側が使っていなかったもの
import { matchFilter, parseFilter } from "../effects.js";

const N = (s) => String(s || "").normalize("NFKC");
const TX = (c) => N(c && c.e).replace(/[(（][^()（）]*[)）]/g, "");

// 「ドラゴンまたはコスト7以上のクリーチャー」（龍拳撃破オニコブシ・偽りの名 ヤバスギル・スキル）：前は「コスト7以上」が両方にかかっていた → anyF か null
export function filterGB(phrase, parse) {
  const w = String(phrase || "");
  let q;
  if ((q = w.match(/^(?:自分の)?自然の(進化.+)$/)) && !/^進化ではない/.test(q[1])) { const f = parse("火の" + q[1]); return { ...f, civ: ["自然"] }; } // ケットウ・チューリップ：前は「自然」という種族を探していた
  if ((q = w.match(/^(?:自分の)?裁きの紋章を持つ(呪文|クリーチャー|カード)$/))) return { word: "裁きの紋章", ...(q[1] === "カード" ? {} : { type: q[1] }) }; // 超煌ノ裁キ ダイヤモン将
  if (/^スーパーレアのクリーチャー$/.test(w)) return { type: "クリーチャー", rar: "SR" }; // スパイク・スピーゲル
  if ((q = w.match(/^(?:自分の、?)?名前に《([^》]+)》を含まないクリーチャー$/))) return { type: "クリーチャー", notNameHas: q[1] }; // マキシマムザ亮君
  if ((q = w.match(/^(?:自分の)?([^、。「」《》]{2,16})すべて$/))) return parse(q[1]); // DB“ファンク”C-軍（「自分のビートジョッキーすべての召喚コストを」：前はどのクリーチャーにも付いた）
  const m = w.match(/^(?:自分の)?((?:(?!コスト|パワー)[^、。《》\d]){1,20}?)または(?:自分の)?((?:コスト|パワー)\d+(?:以上|以下)の[^、。または]{1,16})$/);
  if (!m) return null;
  const a = parse(m[1]), b = parse(m[2]);
  return a.loose || b.loose ? null : { anyF: [a, b] };
}

// 場のカードの軽減で「各ターンに1度」「各ターン、〜1体目」：このターンにもう使った（1体目がもう出た）か。r＝reducersOf の1つ
export function onceUsedGB(r, key, s0, id, isCr) {
  if (!r.once || r.shCost) return false;
  if ((s0.redOnce || {})[key] === s0.turn) return true;
  if (!/1体目|1枚目/.test(r.text || "")) return false;
  const ids = s0.useLog && s0.useLog.t === s0.turn ? s0.useLog.ids || [] : [];
  return ids.some((u) => { const c = u !== id && s0.cards[u] && s0.cards[u].c; return !!c && (r.kind !== "creature" || (isCr(c) && (s0.cards[u].sumT === s0.turn || ![c, ...(c.b || [])].some((f) => /呪文/.test((f && f.t) || ""))))) && (r.f.loose || matchFilter(r.f, c)); });
}

// 相手のカードが与える常在の強化・弱体の条件（b＝s3OppBuffs の1つ。前はターンの条件だけを見て、ほかは効かせていなかった）→ true / false / null（わからない）
// ob：相手の盤面のそのカード、onSh：表向きのシールドにある、view：相手から見た盤面、condAll：s7CondAll
export function oppBuffOnGB(b, ob, onSh, view, condAll) {
  const c = b.cond || {};
  if (c.selfShUp) return !!onSh;
  if (onSh) return false;
  if (c.notCrossed) return !(ob && ob.xc);
  if (c.selfIn) return c.selfIn === "battle";
  const t = String(b.condText || "").replace(/の、/g, "の");
  for (const x of [t, t + "あれば", t + "なら"]) { const r = condAll(x, view); if (r != null) return b.neg ? !r : r; }
  return null;
}

// 見出しの付いた能力の「ブロックされない」：TR（ほかのクリーチャーがシールドをブレイクした）・AC（クロスギアがクロスされている）・SV（サバイバーすべて）・SF（選んだシールドがある）・WS
// → "all"（ブロックされない）・"small"（それよりパワーの小さいクリーチャーに）・null。ctx：{ sIg, ws(id) }
export function lblNoBlkGB(s0, id, ctx = {}) {
  const me = s0.cards[id];
  if (!me || !me.c || (ctx.sIg && ctx.sIg(me))) return null;
  const sfOn = (c) => c.sf != null && s0.z.shield.includes(c.sf);
  const has = (c, re) => re.test(TX(c.c));
  const P = "\\s*[−\\-ー―:]\\s*このクリーチャーは、?ブロックされ(?:ない|ず)";
  const L = (k) => new RegExp(`(?:^|\\n)\\s*${k}${P}`);
  if (has(me, L("TR")) && (s0.brk || []).some((x) => x !== id)) return "all";
  if (has(me, L("AC")) && s0.z.battle.some((g) => s0.cards[g] && s0.cards[g].cross === id)) return "all";
  if (has(me, L("SF")) && sfOn(me)) return "all";
  if (has(me, L("WS")) && ctx.ws && ctx.ws(id)) return "all";
  const live = s0.z.battle.map((b) => s0.cards[b]).filter((c) => c && c.up !== false && c.c && !(ctx.sIg && ctx.sIg(c)));
  if (ctx.cond && condNoBlkGB(me.c, ctx.cond)) return "all";
  if (live.some((c) => teamNoBlkGB(c.c, me.c, c === me, true) || untouchGB(me.c, c.c, c === me)) || (ctx.opp || []).some((c) => c && teamNoBlkGB(c, me.c, false, false))) return "all";
  if (live.some((c) => c.cross === id && /(?:^|\n)\s*これをクロスしたクリーチャーは、?(?:「[^」]+」を得、)?(?:それ|これをクロスしたクリーチャー|そのクリーチャー)よりパワー[がの]小さいクリーチャーにブロックされない/.test(TX(c.c)))) return "small"; // 将騎 センジン・スタリオン・次元のロード・オブ・レジェンドソード
  if (matchFilter({ word: "サバイバー" }, me.c, "battle") && live.some((c) => has(c, L("SV")))) return "all";
  if (live.some((c) => sfOn(c) && has(c, /(?:^|\n)\s*SF\s*[−\-ー―:]\s*自分のクリーチャーは、?それよりパワーの?が?小さいクリーチャーにブロックされない/))) return "small";
  return null;
}

// 相手のクリーチャーのブレイクを減らす：終納 カボード＝ロウ（相手のタップしているクリーチャーは1つ少なく。攻撃しているクリーチャーはタップしている）
export const brkLessGB = (team) => (team || []).filter((c) => /(?:^|\n)\s*相手のタップしているクリーチャーは(?:すべて)?、?パワーを-\d+され、シールドを1つ少なくブレイクする/.test(TX(c))).length;

// condEval だけで使う条件。undefined＝ここでは読まない。v＝fbView
export function condEvalGB(t0, v, condEval) {
  const t = N(t0).trim().replace(/[、。]$/, "");
  const { s0, src } = v;
  const m = t.match(/^(?:マナ武装|革命|シビルカウント)\s*\d*\s*[−\-ー―]\s*(.+)$/); // 信頼の玉 ララァ
  if (m) return condEval(m[1]);
  if (/^このクリーチャーがバトルゾーンまたは自分のシールドゾーンに表向きであれば$/.test(t)) return src != null && !!s0.cards[src] && s0.cards[src].up !== false && (s0.z.battle.includes(src) || s0.z.shield.includes(src)); // 超煌ノ裁キ ダイヤモン将
  return undefined;
}
// 表向きのシールドからも働く軽減（超煌ノ裁キ ダイヤモン将）
export const shRedGB = (c) => /(?:^|\n)\s*このクリーチャーがバトルゾーンまたは自分のシールドゾーンに表向きであれば、[^\n]*コストを\d+少なく/.test(TX(c));

// 攻撃するたびに払うもの：三身の歩み 復器（他のクリーチャーを2体タップ）・憤怒の猛将ダイダロス（他のクリーチャーを1体墓地に）・金剛の超人（手札を1枚捨てる）
// atkPayOkGB(cond, neg, s0, id, isCr)：払えなければ攻撃できない（true＝攻撃できない）。読まない条件は undefined ／ atkPayGB(card)：攻撃した時に払う手順の文か null
const PAY = [
  [/^自分の他のアンタップしているクリーチャーを(\d+)体タップし$/, (s, id, cr) => s.z.battle.filter((b) => b !== id && cr(b) && !s.cards[b].tap).length, (n) => `自分の他のアンタップしているクリーチャーを${n}体タップする。`],
  [/^バトルゾーンにある、?自分の他のクリーチャー(\d+)体を自分の墓地に置か$/, (s, id, cr) => s.z.battle.filter((b) => b !== id && cr(b)).length, (n) => `自分の他のクリーチャーを${n}体、墓地に置く。`],
  [/^攻撃のたびに手札を(\d+)枚捨て$/, (s) => s.z.hand.length, (n) => `自分の手札を${n}枚捨てる。`],
];
export function atkPayOkGB(cond, neg, s0, id, isCr) {
  const t = N(cond).trim();
  if (!neg) return undefined;
  for (const [re, cnt] of PAY) { const m = t.match(re); if (m) return cnt(s0, id, (b) => s0.cards[b] && s0.cards[b].up !== false && s0.cards[b].c && isCr(s0.cards[b].c)) < +m[1]; }
  return undefined;
}
export function atkPayGB(card) {
  for (const l of TX(card).split("\n")) { const m = l.trim().match(/^(.{4,40}?)なければ、このクリーチャーは攻撃(?:することが)?できない。?$/); if (m) for (const [re, , tx] of PAY) { const q = m[1].match(re); if (q) return tx(q[1]); } }
  return null;
}

// 文の言いかえ（effects.js の cleanText のはじめ）
export function normGB(t) {
  t = t.replace(/(アタック・チャンス\s*[−\-―]\s*)名前に《神(?:\(シェン\))?》を持つクリーチャー/, "$1名前に《神》とあるエグザイル・クリーチャー"); // トンギヌスの槍（「神（シェン）」はエグザイルの名前。前は《龍神ヘヴィ》などでも唱えられた）
  t = t.replace(/＜?<?フシギバース[>＞]?\[([^\]()（）]{1,6}[（(]\d+[)）])(?=[（(]自分の)/g, "<フシギバース>[$1]"); // 不筋男（カードの文に「]」が抜けていて、文明が読めなかった）
  t = t.replace(/(^|\n)このクリーチャーに含まれるカード1枚につき、このクリーチャーのパワーを\+(\d+)する。?/g, "$1このクリーチャーのパワーを+$2する。\n$1このクリーチャーの下にあるカード1枚につき、このクリーチャーのパワーを+$2する。"); // 王子（前は枚数にかかわらず+1000だけ）
  t = t.replace(/進化した後、それよりコストが小さい相手のクリーチャーを1体破壊する/g, "相手の、このクリーチャーよりコストが小さいクリーチャーを1体破壊する"); // “罰星怒”ブランド（前は比べるコストが0で、選べなかった）
  t = t.replace(/(^|\n)(自分の[^、。\n]{1,24}?すべて)に「(スピードアタッカー)」「バトル中のパワーを\+(\d+)する。?」を与える。?/g, "$1$2に「$3」を与える。\nバトル中、$2のパワーを+$4する。"); // オプティマスプライム（前はいつでも+8000）
  t = t.replace(/名前に《Ζ》とある/g, "名前に《Z》とある"); // 暗黒妖女ミカエラZ（ギリシャ文字で書かれていて、どのカードにも合わなかった）
  t = t.replace(/「パワー・アタッカー(?=\s*[+＋]\d)/g, "「パワーアタッカー"); // “E-闘”ララッタ
  t = t.replace(/(自分の[^、。\n]{1,12}カード)のコストを(\d+)少なくしてもよい/g, "$1を使うコストを$2少なくしてもよい"); // 零（「使う」がなく、軽減が出なかった。12-27）
  // 破壊される時に墓地に置くかわりに行き先を選ぶもの：いったん破壊してから、その行き先へ（とまとん・ナッコー・チュリス・サムニダ・リガイト・ホルモン・時空男／コヴ・シディア／コントロ）
  t = t.replace(/(^|\n)このクリーチャーが破壊される時、墓地に置くかわりに、?(?:バトルゾーンにある)?自分の(NEO|進化)クリーチャー(?:1体)?の下に置いてもよい。?/g, "$1このクリーチャーが破壊された時、このクリーチャーを自分の$2クリーチャー1体の下に置いてもよい。");
  t = t.replace(/(^|\n)このクリーチャーが破壊される時、墓地に置くかわりに、表向きのまま、自分のシールド1つの上に置く。?/g, "$1このクリーチャーが破壊された時、自分のシールド1つの上に表向きにして置く。");
  t = t.replace(/(^|\n)このクリーチャーが破壊される時、墓地に置くかわりに、このクリーチャーとその下にあるカードをすべて裏向きにして、新しい1つのシールドにまとめて自分のシールドゾーンに置く。?/g, "$1このクリーチャーが破壊された時、【GBCONTRO】。");
  return t;
}
// 1つの文の手順（effects.js の文の読み取りの前）
export function extraGB(s0) {
  const s = String(s0 || "").replace(/。$/, "");
  if (s === "【GBCONTRO】") return [{ k: "fxfb", op: "gbContro", text: "このクリーチャーと下にあったカードを裏向きにして、1つのシールドにまとめて置く" }];
  if (s === "【GBSEAL】") return [{ k: "fxfb", op: "gbSeal", text: "そのクリーチャーに封印を付ける" }];
  if (s === "このカードを自分の手札から捨てる") return [{ k: "fxfb", op: "gbDisc", text: "このカードを自分の手札から捨てる" }];
  if (/^このクリーチャーの禁断コアを2枚、?このカードの下に置く$/.test(s)) return [{ k: "fxfb", op: "gbCore", n: 2, text: "このクリーチャーの禁断コアを2枚、このカードの下に置く" }]; // 終焉の禁断 ドルマゲドンX（前は手で処理のままで、対戦が進まなくなっていた。Q&A 39113・46808）
  const m = s.match(/^これに付いているオーラを(\d+)枚、自分の山札の一番下に置く$/);
  if (m) return [{ k: "fxfb", op: "gbAura", n: +m[1], text: `付いているオーラを${m[1]}枚、山札の一番下に置く` }];
  return null;
}
// 離れるかわりに払うものの文（s4CostText の前）
export const costTextGB = (t) => /^そのクリーチャーに封印を付ける$/.test(t) ? "【GBSEAL】" /* Dの禁断 ドキンダムエリア */ : /^自分のシールドを1つ相手に選ばせ$/.test(t) ? "自分のシールドを1つブレイクする" /* 獅子頂龍 ライオネル（選ぶのは相手：hd.js の askCostHD） */ : t;
// s4Repl で読まない（s7Repl の「下に置く」が動く：タース・ケルケルヨ・ペテルギウス）
export const s4SkipGB = (body) => /^(?:それを)?このクリーチャーの下に置く$|^(?:バトルゾーンにある)?自分の(?:NEO|進化)クリーチャー(?:1体)?の下に置く$|^表向きのまま、自分のシールド1つの上に置く$|^このクリーチャーとその下にあるカードをすべて裏向きにして/.test(body); // 後ろは normGB の「破壊された時」で
// 悠久を統べる者 フォーエバー・プリンセス（どこからでも墓地に置かれる時、自分の墓地も山札に加えてシャッフル）
export const s4DestGB = (body) => (/^このクリーチャーと自分の墓地を山札に加えてシャッフルする$/.test(body) ? { to: "deck", shuffle: true, graveToo: true } : null);
// 手札のカードを捨てて、場のクリーチャーを残す：オンセン・無敵タイム・ワイルド・シールド・クライマックス
export const handSaverGB = (s, cardsOf) => s.z.hand.filter((h) => s.cards[h] && s.cards[h].c && cardsOf(s.cards[h].c).some((e) => e.who === "ally" && /^このカードを自分の手札から捨てる$/.test(e.cost || "")));
const aurasOn = (s, id) => s.z.battle.filter((g) => s.cards[g] && s.cards[g].aura === id);
export const fxgbCan = (x, s) => (x.op === "gbAura" ? aurasOn(s, x.src).length >= x.n : x.op === "gbSeal" ? s.z.deck.length > 0 : x.op === "gbDisc" ? s.z.hand.includes(x.src) : x.op === "gbCore" ? !!s.cards[x.src] && (s.cards[x.src].xcore == null ? 4 : s.cards[x.src].xcore) >= x.n : true);
export function fxgbRun(x, api) {
  api.change(`効果：${x.text}`, (s) => {
    const w = s.cards[x.src];
    if (!w) return;
    if (x.op === "gbCore") s.cards[x.src] = { ...w, xcore: (w.xcore == null ? 4 : w.xcore) - x.n };
    if (x.op === "gbDisc" && s.z.hand.includes(x.src)) api.place(s, x.src, "grave");
    if (x.op === "gbAura") aurasOn(s, x.src).sort((a, b) => (parseInt(s.cards[a].c && s.cards[a].c.k, 10) || 0) - (parseInt(s.cards[b].c && s.cards[b].c.k, 10) || 0)).slice(0, x.n).forEach((g) => api.place(s, g, "deck", { bottom: true, noRedir: true }));
    if (x.op === "gbSeal" && x.vid != null && s.z.battle.includes(x.vid)) api.sealPut(s, x.vid, 1, false, true);
    if (x.op === "gbContro") {
      if (!s.z.grave.includes(x.src)) return;
      const us = (w.wasU || []).filter((u) => s.z.grave.includes(u));
      api.place(s, x.src, "shield", { noRedir: true });
      us.forEach((u) => api.stackOnShield(s, u, x.src, "under", false));
    }
  });
  return [];
}
// 「かわりにこのクリーチャーをマナゾーンに置く（山札の下に置く）」：動くのは書いてあるカード自身で、離れるはずのクリーチャーは残る（ゲイルマッチ・ビートル・バケット・バケコ・トレント：前は逆だった）
export const selfPayGB = (who, body) => who === "ally" && /^このクリーチャーを(?:自分の)?(?:マナゾーン|山札|手札|シールド)/.test(String(body || ""));
// ノワー・ルピア：コスト6以上ならさらに1少なく。コストは文明の数より少なくならない → { red, floor }
export function redExtraGB(r, base, civN) {
  const m = String(r.text || "").match(/コストを(\d+)少なくする。それがコスト(\d+)以上なら、さらに(\d+)少なくする/);
  if (!m) return { red: r.n };
  const floor = /文明の数より少なくならない/.test(r.text) ? Math.max(1, civN) : 1;
  return { red: Math.max(0, Math.min(+m[1] + (base >= +m[2] ? +m[3] : 0), base - floor)), floor };
}
// 接続 CS-20：この軽減で使ったオーラは、このクリーチャーに付ける
export const auraRedGB = (c) => /このようにしてオーラを使った時、それをこのクリーチャーに付ける/.test(TX(c));
// 相手の場の「すべてのクリーチャーの召喚コストを1少なくする」（フィーバー・ナッツ：前は持ち主の側だけ軽くなった）
export function oppRedRowsGB(oppCards, mode) {
  if (mode !== "creature") return [];
  return (oppCards || []).filter(Boolean).flatMap((c, i) => { const m = TX(c).match(/(?:^|\n)\s*すべてのクリーチャーの召喚コストを(\d+)少なくする/); return m ? [{ key: `gbo${i}`, type: "toggle", red: +m[1], floor: 1, label: `相手の《${c.n}》：コストを${m[1]}少なく`, note: "強制", on: true }] : []; });
}
// カードに書かれた常在の「アンタップしているクリーチャーを攻撃できる」が、いま働いているか（（）の中の説明・「出た時、このターン」・ほかのクリーチャーに与える文は数えない）
// 前は文のどこかにこの言葉があれば、いつでも攻撃できた（マッハファイターの説明・勝利のガイアール・カイザーなど）
// ctx：{ cond(text) → true/false/null, ws, tr（ほかのクリーチャーがこのターンにシールドをブレイクした） }
export function untapLineGB(e, ctx = {}) {
  for (const l of N(e).replace(/[(（][^()（）]*[)）]/g, "").split("\n")) for (const s0 of l.split("。")) {
    let s = s0.trim();
    if (!/(?:アンタップしている|アンタップされている|タップされていない)(?:相手の)?クリーチャーを(?:も)?攻撃でき/.test(s) || /[時際]、|たび、|(?:この|その)ターン|次の|出たターン|時がある|^「/.test(s)) continue;
    if (/^WS\s*[−\-ー―]/.test(s)) { if (!ctx.ws) continue; s = s.replace(/^WS\s*[−\-ー―]\s*/, ""); }
    else if (/^TR\s*[−\-ー―]/.test(s)) { if (!ctx.tr) continue; s = s.replace(/^TR\s*[−\-ー―]\s*/, ""); }
    s = s.replace(/^革命\d+\s*[−\-ー―:]\s*/, "");
    const m = s.match(/^(.{4,40}?(?:なら|れば))、(.+)$/);
    if (m) { if (!ctx.cond || ctx.cond(m[1]) !== true) continue; s = m[2]; }
    if (/^(?:このクリーチャー(?:は|の)、?)?(?:[^、]*?(?:され|得)、)?(?:タップまたは)?(?:アンタップしている|アンタップされている|タップされていない)(?:相手の)?クリーチャーを(?:も)?攻撃でき(?:る$|、)/.test(s)) return true;
  }
  return false;
}
// 条件つきの「〜なら（あれば）、このクリーチャーは…、ブロックされない」：キューティー・ハート・奇天烈X グランドダイス
export function condNoBlkGB(card, cond) {
  for (const l of TX(card).split("\n")) for (const s of l.split("。")) { const m = s.trim().match(/^(.{4,40}?(?:なら|れば))、このクリーチャーは?の?[^。]*(?:され|得)、ブロックされない$/); if (m && cond(m[1]) === true) return true; }
  return false;
}
// 自分（すべて）のクリーチャーに「ブロックされない」を与える：デモメイト・エリダヌス・レジェンダリー・バイロン・キング・ノーチラス。src：場のカード、ac：攻撃するクリーチャー、self：同じカード、mine：同じ持ち主か
export function teamNoBlkGB(src, ac, self, mine) {
  for (const l of TX(src).split("\n")) for (const s0 of l.split("。")) {
    const s = s0.trim().replace(/^このクリーチャーがバトルゾーンにある間、/, "").replace(/^バトルゾーンにある/, "");
    const m = s.match(/^(自分の|すべての)(他の)?([^、。「」]{2,20}?)(?:すべてのパワーは\+\d+され、|は(?:すべて)?、?)ブロックされない$/);
    if (!m || (m[1] === "自分の" && !mine) || (m[2] && self)) continue;
    const f = parseFilter(m[3]);
    if (!f.loose && matchFilter(f, ac, "battle")) return true;
  }
  return false;
}
// 主語のない「攻撃もブロックもされない」（S級宇宙 νアダムスキー）・「自分のX は攻撃もブロックもされず、〜」（極限の精霊インフィニティ・シリウス）
export function untouchGB(card, src, self) {
  if (self && TX(card).split("\n").some((l) => /^\s*攻撃もブロックもされない。?\s*$/.test(l))) return true;
  for (const l of TX(src).split("\n")) { const m = l.trim().match(/^自分の([^、。「」]{2,30}?)は攻撃もブロックもされず、/); if (m) { const f = parseFilter(m[1]); if (!f.loose && matchFilter(f, card, "battle")) return true; } }
  return false;
}

// 常在の効果で得る能力を足す（r：boardStats の1体分、k：「1体につき」の数、per：数で決まるか）。
// 数が0なら付かない。「パワーアタッカー+N」は数の分・カードごとに足し合わせ、合計を r.paGB に、表示に使った文字を r.paSt に入れる（SoloPlay の battleMods で使う）
export function addKwsGB(r, kws, k = 1, per = false) {
  if (per && !(k > 0)) return;
  (kws || []).forEach((x) => {
    const m = String(x).normalize("NFKC").match(/^パワーアタッカー\s*\+(\d+)$/);
    if (!m) return r.kws.add(x);
    const n = +m[1] * (per ? k : 1), t = `パワーアタッカー+${n}`;
    r.paGB = (r.paGB || 0) + n;
    r.paSt = [...(r.paSt || []), t];
    r.kws.add(t);
  });
}

const gbTx = (c) => [c, ...((c && c.b) || [])].map((f) => String((f && f.e) || "").normalize("NFKC")).join("\n");
// 烈風の求道者サンゾン：自分の他の「ブロッカー」が3体以上なら、自分の「ブロッカー」は「相手プレイヤーを攻撃できない」を無視する（live：[{ c, id }]）
export function plIgGB(live, card) {
  const bl = (c) => matchFilter({ kw: "ブロッカー", type: "クリーチャー" }, c);
  return (live || []).some((w) => /自分の他の「ブロッカー」を持つクリーチャーが3体以上あれば、自分の「ブロッカー」を持つクリーチャーはすべて「相手プレイヤーを攻撃することができない効果をすべて無効化する/.test(gbTx(w.c)) && live.filter((x) => x !== w && bl(x.c)).length >= 3) && bl(card);
}
// アクア・レガトゥス：マナの水のカードが7枚以上なら、自分の水の進化クリーチャーは相手に選ばれない
export const waterMana7GB = (team, card, mana) => matchFilter({ civ: ["水"], evo: true, type: "進化" }, card) && (team || []).some((c) => /自分のマナゾーンに水のカードが7枚以上あれば、自分の水の進化クリーチャーすべてに「相手はこのクリーチャーを選べない/.test(gbTx(c))) && (mana || []).filter((c) => (c.c || []).includes("水")).length >= 7;
