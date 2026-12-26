// 手が空いた時の点検 J（12-24 環境J）：下位・マイナー大会のデッキのカードで、読めていたのに効いていなかった能力

// 12-24 環境J：カイザー・ルピア「〜の実行コストを1少なくする。自分のシールドゾーンに表向きのカードがあれば、追加で1少なくする」
//   「〜あれば、追加でN少なくする」を、1つ前の文の対象を使った条件つきの文に書きかえる（前は追加の分が落ちていた）
//   ss：costStatics の文の配列 → 書きかえた配列
export function addOnPJ(ss) {
  const out = [];
  for (const s of ss) {
    const m = String(s).match(/^(.+?(?:あれば|なら|いれば))、追加で(\d+)(少なく|多く)する。?$/);
    const prev = out.length ? out[out.length - 1] : "";
    const pm = m && prev.match(/^(.*?)コストを(\d+)(少なく|多く)(する|してもよい)。?$/);
    if (m && pm && pm[3] === m[3]) out.push(`${m[1]}、${pm[1].replace(/^(?:.+?(?:あれば|なら|いれば))、/, "")}コストを${m[2]}${m[3]}する。`);
    else out.push(s);
  }
  return out;
}

// 12-24 環境J：∞大龍 ゲンムエンペラー「自分の墓地にあるクリーチャーすべてに「ムゲンクライム[闇(3)]」を与える」
//   墓地のクリーチャー c に与えられたムゲンクライム → [{ k: "mugen", n, civs, cost }]（前は常在の強化に読めていたが、だれも使っていなかった）
//   givers：自分のバトルゾーンの表向きのカード（c）の配列。数字 N は「N体タップし、[文明(N)]支払って」（ほかのカードの注釈と同じ）
export function mugenGrantPJ(givers, c, matchFilter, parseFilter) {
  const out = [];
  for (const g of givers || []) {
    const t = String((g && g.e) || "").normalize("NFKC");
    for (const m of t.matchAll(/自分の墓地にある(.*?)すべてに「[＜<]?ムゲンクライム[＞>]?\s*\[([^\]()]*?)\((\d+)\)\]」を与える/g)) {
      const f = parseFilter(m[1]);
      if (!(f.loose || matchFilter(f, c))) continue;
      out.push({ k: "mugen", n: +m[3], civs: m[2].split("/").map((x) => x.trim()), cost: +m[3], by: g.n || "" });
    }
  }
  return out;
}

// 12-24 環境J：メリッサの地版「超魂X … このエレメントが離れる時、かわりにタップしてマナゾーンに置いてもよい」
//   超魂Xより下の文だけのカード（上のクリーチャーが持つ置換を s4Repl で読むため）→ カード か null
//   前は下にあるカードの置換を上のクリーチャーが持っていなかった（常在の強化ときっかけのある能力だけ与えていた）
export function soulCardPJ(c) {
  if (!c || !c.e || !/超魂X/.test(c.e)) return null;
  const ls = String(c.e).split("\n");
  const i = ls.findIndex((l) => /^\s*超魂X/.test(l));
  const rest = i < 0 ? "" : ls.slice(i + 1).join("\n").trim();
  return rest ? { n: c.n, t: "クリーチャー", e: rest } : null;
}

// 12-24 環境J：ボン・キゴマイム・邪眼右神デリート「相手のクリーチャーが出た時、そのターン、そのクリーチャーは攻撃できない。
//   そのクリーチャーがコストを支払わずに出ていたら、（自分は）カードを1枚引いてもよい」
//   前は「コストを支払わずに出ていたら」が読めず（いつも当てはまる）、ふつうに召喚されても引けていた。
//   引く分は c4 の「相手のクリーチャーがコストを支払わずに出た時」で読み（ログで出方を見る）、oppenter の手順からは外す
const FREE_DRAW_PJ = /^(相手のクリーチャーが出た時、そのターン、そのクリーチャーは攻撃できない。)そのクリーチャーがコストを支払わずに出ていたら、(?:自分は)?(カードを1枚引いてもよい。?)$/;
export function freeDrawC4PJ(l) {
  const m = String(l || "").match(FREE_DRAW_PJ);
  return m ? `相手のクリーチャーがコストを支払わずに出た時、${m[2].replace(/。?$/, "。")}` : l;
}
export function freeDrawCutPJ(t) {
  return String(t || "").replace(/(相手のクリーチャーが出た時、そのターン、そのクリーチャーは攻撃できない。)\s*そのクリーチャーがコストを支払わずに出ていたら、(?:自分は)?カードを1枚引いてもよい。/g, "$1");
}

// 12-24 環境J：ワダゲコノミコト・水蜃 フカフチノカミ「このクリーチャーを[水(3)]支払って召喚してもよい。そうしたら、このクリーチャーが出た時、自分のクリーチャーを1体手札に戻す」
//   前はこの行の「このクリーチャーが出た時、〜」を、ふつうに召喚した時の出た時の能力としても読んでいた（いつも戻す・代わりに支払うと2回）。
//   「そうしたら」の分は代わりの支払い（s6AltPay の then → SoloPlay の s6then）だけで処理するので、効果の文から消す
export function altPayCipCutPJ(t) {
  return String(t || "").replace(/(^|\n)[ \t]*このクリーチャーを、?\[[^\]\n]+\](?:を)?支払って召喚してもよい。そうしたら、このクリーチャーが出た時、[^\n]*(?=\n|$)/g, "$1");
}

// 12-24 環境J：切札竜 ボルメテウス・リバース・ドラゴン（ハイパーモード）「このクリーチャーが相手のシールドをブレイクする時、そのシールドを手札に加えるかわりに
//   持ち主の山札の下に置く。その後、各プレイヤーはこうして置かれたシールドの数、カードを引く」
//   前は山札の下に置くだけで、「その後、各プレイヤーは〜引く」が落ちていた。c：ブレイクするクリーチャーのカード（解放中のハイパーモードの文）
export function btoDrawEachPJ(c) {
  return /そのシールドを手札に加えるかわりに(?:持ち主の)?山札の(?:一番)?下に置く。\s*その後、各プレイヤーはこうして置かれたシールドの数、カードを引く/.test(String((c && c.e) || "").normalize("NFKC"));
}

// 12-24 環境J：楽蛇の虚 フミガルド「このターン攻撃したクリーチャー1体につき、このクリーチャーの召喚コストを2少なくする。ただし、コストは0以下にはならない」
//   前は読めず、軽減が出なかった → { k: "atkT", red, min, text } か null（SoloPlay の軽減の行で s.atkL の数を数える）
export function atkTRedPJ(l) {
  const m = String(l || "").match(/^このターン(?:に)?攻撃したクリーチャー1体につき、この(?:クリーチャー|呪文)の(?:召喚)?コストを(\d+)少なくする/);
  if (!m) return null;
  const mn = l.match(/コストは(\d+)以下にはならない/);
  return { k: "atkT", red: +m[1], min: mn ? +mn[1] + 1 : 1, text: l };
}
// このターン攻撃したクリーチャーの数（同じクリーチャーが2回攻撃しても1体）
export const atkTCountPJ = (atkL) => new Set(atkL || []).size;

// 12-24 環境J：雷撃の冥将クーゼン・淡いと濃い ケローラ など「ラスト・バースト」「メガ・ラスト・バースト」だけで説明の（ ）がない書き方
//   前は（ ）の説明からしか読まず、呪文側を唱えられなかった（9枚）。説明と同じ文にする
//   ラスト・バースト：破壊された時／メガ・ラスト・バースト：離れて手札・マナ・墓地に置かれた時（説明つきと同じく「離れた時」と読む）
export function lastBurstBarePJ(t) {
  // Q&A 48746・44367：説明の（ ）がないスマッシュ・バースト（ジャヴェール・ブルー・インパルスなど9枚）は、攻撃しても何も出なかった
  return String(t || "").replace(/(^|\n)\s*スマッシュ・バースト\s*(?=\n|$)/g, "$1このクリーチャーが攻撃する時、このカードの呪文側を、バトルゾーンに置いたままコストを支払わずに唱えてもよい。").replace(/(^|\n)\s*(メガ・)?ラスト・バースト\s*(?=\n|$)/g, (m0, h, mega) => `${h}${mega ? "このクリーチャーがバトルゾーンを離れた時" : "このクリーチャーが破壊された時"}、このカードの呪文側をコストを支払わずに唱えてもよい。`);
}

// 12-24 環境J：王道の弾丸 ジョリー・ザ・ジョニー「自分の、ジョーカーズとマナゾーンにあるジョーカーズ・カード1つにつき、このクリーチャーの召喚コストを1少なくする」
//   前は数える物が読めず（countSpec が null）、軽減が出なかった（コスト11のまま）→ countFor の spec（バトルゾーンとマナゾーン）か null
export function bmSpecPJ(w0) {
  const m = String(w0 || "").replace(/、$/, "").match(/^自分の、?([^、。]{1,16}?)とマナゾーンにある\1(?:・カード)?$/);
  return m ? { zones: [{ side: "me", zone: "battle" }, { side: "me", zone: "mana" }], f: { text: m[1], words: [m[1]] }, tap: false } : null;
}

// 12-24 環境J：ミリオンブレイブ・カイザー（G・G・G）「自分の手札が1枚以下で、自分の《ミリオンブレイブ・カイザー》がなければ」・
//   百万超邪 クロスファイア（G・ゼロ）「自分の墓地にクリーチャーが6体以上あり、自分の《百万超邪 クロスファイア》がバトルゾーンになければ」
//   前は2つ続いた条件が読めず「手で確認」になっていた → 条件の文の配列（すべて満たす）か null。condEval で1つずつ確かめる
export function condPartsPJ(t0) {
  const t = String(t0 || "").normalize("NFKC").trim().replace(/[。]$/, "");
  const m = t.match(/^([^、。]{2,40}?(?:以下|以上|未満))で、(.{2,60})$/) || t.match(/^([^、。]{2,40}?)あり、(.{2,60})$/);
  if (!m || !/(?:あれば|なければ|なら|いれば)$/.test(m[2])) return null;
  return [/(?:以下|以上|未満)$/.test(m[1]) && t.startsWith(m[1] + "で、") ? m[1] + "なら" : m[1] + "あれば", m[2]];
}

// 12-24 環境J：龍V王 Q.E.D.「その中から、異なるカードタイプを持つカードを好きな数選び、手札に加える」
//   前は条件がなく（loose）、同じカードタイプを何枚でも選べた。選んだカードのカードタイプが重ならないか（ツインパクトは両方の面のタイプ）
const TYPE_RX_PJ = /クリーチャー|呪文|タマシード|クロスギア|フィールド|オーラ|G城|城|ウエポン|フォートレス|ルール・プラス/g;
export function typesPJ(c) {
  const s = new Set();
  for (const f of [c, ...((c && c.b) || [])]) for (const w of String((f && f.t) || "").match(TYPE_RX_PJ) || []) s.add(w === "G城" ? "城" : w);
  return s;
}
export function difTypeOkPJ(cards) { // Q&A 47481・47482：タイプを2つ持つカードは、どちらか1つのタイプとして選べる（1枚ずつ別のタイプを割り当てられるか）
  const ts = cards.map((c) => [...typesPJ(c)]), used = new Map();
  const put = (i, seen) => ts[i].some((t) => { if (seen.has(t)) return false; seen.add(t); if (!used.has(t) || put(used.get(t), seen)) { used.set(t, i); return true; } return false; });
  return ts.every((x, i) => !x.length || put(i, new Set()));
}

// 12-24 環境J：烈火大聖 ソンクン「このクリーチャーが攻撃する時、または自分のクリーチャーが破壊された時、次のうちいずれか1つを選ぶ」
//   攻撃する時は読めていたが、「自分のクリーチャーが破壊された時」が leaveWatchers に読めず落ちていた → 破壊された時の分の文
export const atkOrLeavePJ = (l) => String(l || "").replace(/^このクリーチャーが攻撃する時、または(?=自分の[^、。]*?が(?:バトルゾーンを)?(?:離れた|破壊された)時、)/, "");

// 12-24 環境J：デス・ザ・ロストの黒像「自分のターンの終わりに、次のうち、このゲーム中、このタマシードの効果でまだ選んでいないものを1つ選ぶ」
//   前は選んだものを覚えず、毎ターン同じもの（相手のシールドを墓地へ）を選べ、最後の「自分はゲームに負ける」に行かなかった
export const MD_ONCE_PJ = /このゲーム中、この(?:タマシード|カード|クリーチャー|呪文)の効果で(?:まだ)?選んでいない/;
// x：modes の手順、used：選んだ選択肢の番号 → 選べる選択肢（選んだ時に番号を覚える mdmark を先頭に付ける）。当てはまらなければ null
export function mdOncePJ(x, sid, used) {
  if (!x || x.k !== "modes" || !MD_ONCE_PJ.test(x.text || "") || !Array.isArray(x.options)) return null;
  const u = new Set(used || []);
  return x.options.map((o, oi) => (u.has(oi) ? null : { ...o, steps: [{ k: "mdmark", sid, oi }, ...(o.steps || [])] })).filter(Boolean);
}

// 12-24 環境J：大崩壊炉 マーダン＝ダイロウ「このクリーチャーが出た時、それが進化クリーチャーなら、〜」（ふたつ牙・XENIA・シンペラー・マルコ・God of Dream も）
//   「それ」は出たこのクリーチャー。前は「それ」を直前に動かしたカード（なければいつも満たす）と読み、進化せずに出しても使えていた
export const selfEvoRefPJ = (t) => String(t || "").replace(/(このクリーチャーが(?:バトルゾーンに)?出た時、)それが((?:G-)?(?:NEO)?進化クリーチャー)なら/g, "$1これが$2なら");
