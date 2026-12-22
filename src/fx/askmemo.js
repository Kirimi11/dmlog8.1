// 担当 askmemo（2026-12-21）：「条件を聞く」（ask）と「覚えておくだけ」（note memo）の手順を、盤面で確かめる条件・記録する制限に置きかえる
// - fixAM(steps)：parseBody の最後で、手順（選択肢の中も）の ask を if に、読める memo を restrict に変える
// - amCond(text)：ask の文（語尾つき）→ ifOk の条件。既存の条件（parseIf・b7・bzAll など）で表せるものはそれを使い、
//   表せないもの（「かつ」「または」・合計・相手の盤面が空 など）は { am } にする（SoloPlay の ifOk から amOk で確かめる）
// - amOk(a, api)：{ am } の条件を確かめる。api = { s0, src, vs, os（相手の盤面）, sub（ifOk を呼ぶ） }
import { parseIf, parseBody, parseFilter } from "../effects.js";

const N = (s) => String(s || "").normalize("NFKC").replace(/\s+/g, "").replace(/[（]/g, "(").replace(/[）]/g, ")").replace(/。$/, "");
const pI = (t) => {
  try {
    return parseIf(t);
  } catch {
    return null;
  }
};
const all = (...cs) => (cs.every(Boolean) ? { am: { all: cs } } : null);
const CIV = "(光|水|闇|火|自然)";

// [正規表現, 条件を作る関数]。上から順に試す
const RULES = [
  // このターン、クリーチャーが1体も攻撃していなければ（どこまでも声乗るマイク・スクリュー・ドライバーなど）：b7 の攻撃の数
  [/^(?:この|その)ターン、?クリーチャーが1体も攻撃していな(?:い|ければ)$/, () => ({ b7: { k: "atkN", n: 1 }, neg: true })],
  // バトルゾーンにクリーチャーが（両方のプレイヤー合わせて）N体以上あれば（アポカリプス・デイ・S級原始 サンマッド）
  [/^バトルゾーンにクリーチャーが(?:\(両方のプレイヤー合わせて\))?(\d+)体以上(?:ある|あれば)$/, (m) => ({ bzAll: "クリーチャー", n: +m[1] })],
  // バトルゾーンにあるクリーチャーがN体以下なら（原始 トゥリオ）
  [/^バトルゾーンにある(?:すべての)?クリーチャーが(\d+)体以下(?:なら|であれば)$/, (m) => ({ bzAll: "クリーチャー", n: +m[1] + 1, neg: true })],
  // 自分の手札／マナゾーンのカード／シールドが相手より少ない場合（真実の名 ホワイト・オブ・ライオネル）：「少ない」は打ち消しではない
  [/^(自分の(?:手札|マナゾーンのカード|シールド)が相手より少な)(?:い場合|ければ)$/, (m) => pI(m[1] + "い")],
  // 相手のマナゾーンのカードが自分のマナゾーンのカードより多ければ（聖騎士ミルキーウェイ）
  [/^相手の(マナゾーン|手札|シールド)(?:のカード)?が自分の(?:マナゾーン|手札|シールド)(?:のカード)?より多(?:ければ|い場合)$/, (m) => ({ cmpZ: { マナゾーン: "mana", 手札: "hand", シールド: "shield" }[m[1]], mine: false, op: "more" })],
  // 自分のシールドの数が相手より多ければ（大迷宮亀 ワンダー・タートル）
  [/^自分のシールドの数が相手より多ければ$/, () => pI("自分のシールドの数が相手より多い")],
  // 自分のシールドまたはクリーチャーの数が相手より多ければ（オヴ・シディア）
  [/^自分のシールドまたはクリーチャーの数が相手より多ければ$/, () => ({ am: { any: [{ shGe: true, gt: true }, { cmpZ: "battle", mine: true, op: "more" }] } })],
  // バトルゾーンにある自分のクリーチャーの数が自分のシールドの数より多ければ（音奏 ドーラ）
  [/^バトルゾーンにある自分のクリーチャーの数が自分のシールドの数より多ければ$/, () => ({ am: { k: "crGtSh" } })],
  // このクリーチャーがバトルゾーンにあれば（グルジェ・グルジェ）・このクリーチャー（この呪文）が（自分の）墓地／超次元ゾーンにあれば
  [/^このクリーチャーがバトルゾーンにあれば$/, () => ({ selfIn: "battle" })],
  [/^(?:自分のターンのはじめに、)?この(?:クリーチャー|呪文|カード)が(?:自分の)?(墓地|超次元ゾーン)にあれば$/, (m) => ({ selfZone: m[1] === "墓地" ? "grave" : "hyper" })],
  // 今のターンが自分のターンなら（ルシファー）
  [/^今のターンが自分のターンなら$/, () => ({ oppTurn: true, turnOnly: true, neg: true })],
  [/^このクリーチャーにクロスギアがクロスされていれば$/, () => ({ crossed: true })],
  // N枚以上のカードの上に進化していれば（悪魔世界ワルドバロム）：下のカードの枚数
  [/^(\d+)枚以上のカードの上に進化していれば$/, (m) => ({ under: +m[1] })],
  [/^自分の手札が(\d+)枚より少なければ$/, (m) => ({ zone: "hand", n: +m[1] - 1, op: "以下" })],
  // バトルゾーンにある自分のGRクリーチャーがN体以下なら（バンオク・ロック）
  [/^バトルゾーンにある自分の([^、。]+?)が(\d+)体以下(?:なら|であれば)$/, (m) => pI(`自分の${m[1]}が${m[2]}体以下`)],
  // バトルゾーンに自分の〜が他に1体でもあれば（迅雷の精霊ホワイト・ヘヴン・霊騎ジャムシール）
  [/^バトルゾーンに自分の([^、。]+?)が他に(\d+)体でもあれば$/, (m) => pI(`自分の他の${m[1]}が${m[2]}体以上`)],
  // バトルゾーンに自分の〜がN体（つ）あれば／なければ（ケロヨン・カルテット・必殺！ワイの龍炎・闇より来たりし魔導具）
  [/^バトルゾーンに自分の([^、。]+?)が(\d+)(体|つ)(あれば|なければ)$/, (m) => {
    const c = pI(`自分の${m[1]}が${m[2]}${m[3]}以上`);
    return c && (m[4] === "なければ" ? { ...c, neg: true } : c);
  }],
  // 〜がN枚以上自分の墓地にあれば（ゼノバース・ラピア）
  [/^([^、。]+?)が(\d+)枚以上自分の墓地にあれば$/, (m) => pI(`自分の墓地に${m[1]}が${m[2]}枚以上`)],
  // バトルゾーンとマナゾーンに、自分のクリーチャーが合計N体以上あれば（皇天闘と炎天華の決断）
  [/^バトルゾーンとマナゾーンに、?自分の([^、。]+?)が合計(\d+)(?:体|枚)以上あれば$/, (m) => ({ zone: "bm", w: m[1], n: +m[2], op: "以上" })],
  // このターンに出たクリーチャー（SoloPlay の entT）
  [/^このターン中に自分のクリーチャーが出ていれば$/, () => ({ entT: "クリーチャー", min: 1 })],
  [/^このターン、?自分の他のクリーチャー(?:が|を)(\d+)体以上バトルゾーンに出(?:て|して)いた(?:なら|ら)$/, (m) => ({ entT: "クリーチャー", min: +m[1], other: true })],
  [/^このターン中に自分の([^、。]+?クリーチャー)を(\d+)体以上(?:バトルゾーンに)?出していれば$/, (m) => ({ entT: m[1], min: +m[2] })],
  [/^このターン、?バトルゾーンに自分の([^、。]+?クリーチャー)を出していた(?:なら|ら)$/, (m) => ({ entT: m[1], min: 1 })],
  // このターン中に自分のクリーチャーがN体でも離れていたら（深淵の手紙）：b7 の記録
  [/^このターン中に自分のクリーチャーが(\d+)体(?:でも|以上)離れていたら$/, (m) => ({ b7: { k: "crLeft", n: +m[1] } })],
  // そのターンすでに自分のシールドがN枚でもブレイクされていれば（紅玉の守護者リオ・レンティス）
  [/^そのターンすでに自分のシールドが(\d+)(?:枚|つ)でもブレイクされていれば$/, (m) => ({ brokenMe: +m[1] })],
  // このクリーチャーがタップしていて、自分の手札がN枚以上あれば（偽りの名 iFormula X）
  [/^このクリーチャーがタップ(?:し|され)ていて、自分の手札が(\d+)枚以上あれば$/, (m) => all({ selfTap: true }, { zone: "hand", n: +m[1], op: "以上" })],
  // 自分のマナゾーンと墓地に合計N枚以上カードがあれば（荒廃と豊穣の決断）
  [/^自分の(マナゾーン|墓地)と(マナゾーン|墓地)に合計(\d+)枚以上(?:の)?カードがあれば$/, (m) => ({ am: { k: "zsum", zones: [m[1], m[2]].map((z) => (z === "墓地" ? "grave" : "mana")), n: +m[3] } })],
  // バトルゾーンと墓地に自分のクリーチャーがそれぞれN体以上あれば（無量大龍 トゥリナーツァッチ）
  [/^バトルゾーンと墓地に自分のクリーチャーがそれぞれ(\d+)体以上あれば$/, (m) => all({ zone: "battle", w: "クリーチャー", n: +m[1], op: "以上" }, { zone: "grave", w: "クリーチャー", n: +m[1], op: "以上" })],
  // バトルゾーンに自分の水と火のサイキック・クリーチャーがそれぞれ1体以上あれば（大地のリュウセイ・カイザーなど）
  [new RegExp(`^バトルゾーンに自分の${CIV}と${CIV}の([^、。]+?)がそれぞれ(\\d+)体以上あれば$`), (m) => all(pI(`自分の${m[1]}の${m[3]}が${m[4]}体以上`), pI(`自分の${m[2]}の${m[3]}が${m[4]}体以上`))],
  // バトルゾーンに自分のコスト2、コスト3、コスト4のクリーチャーがそれぞれあれば（時空の尖塔ルナ・アレクサンドル）
  [/^バトルゾーンに自分のコスト(\d+)、コスト(\d+)、コスト(\d+)のクリーチャーがそれぞれあれば$/, (m) => all(...[m[1], m[2], m[3]].map((k) => ({ zone: "battle", w: `コスト${k}のクリーチャー`, n: 1, op: "以上" })))],
  // 相手のシールドもクリーチャーもなければ（頂上電融 ジョルト・ザ・ジョニー）／ジョーカーズがN枚以上あり、〜（ジョニー系）
  [/^相手のシールドもクリーチャーもなければ$/, () => ({ am: { k: "oppEmpty" } })],
  [/^バトルゾーンまたはマナゾーンに自分の([^、。]+?)が(?:合計)?(\d+)枚以上あり、相手のシールドもクリーチャーもなければ$/, (m) => all({ zone: "bm", w: m[1], n: +m[2], op: "以上" }, { am: { k: "oppEmpty" } })],
  // このクリーチャーが（自分の）墓地にあり、自分のマナゾーンに闇のカードがあれば（死神覇王 ブラックXENARCH）
  [new RegExp(`^このクリーチャーが(?:自分の)?墓地にあり、自分のマナゾーンに${CIV}のカードがあれば$`), (m) => all({ selfZone: "grave" }, pI(`自分のマナゾーンに${m[1]}のカードが`))],
  // このクリーチャーが自分の墓地にあり、バトルゾーンに自分の《〜》がなければ（熱血武闘 カツキング）
  [/^このクリーチャーが(?:自分の)?墓地にあり、バトルゾーンに自分の(《[^》]+》)がなければ$/, (m) => all({ selfZone: "grave" }, { zone: "battle", w: m[1], n: 1, op: "以上", neg: true })],
  // 自分のマナゾーンにカードがN枚以上あり、そのうち少なくとも1枚が魔導具なら（月下旋壊 ド・リュミーズ）
  [/^自分のマナゾーンにカードが(\d+)枚以上あり、そのうち少なくとも(\d+)枚が([^、。]+?)なら$/, (m) => all({ zone: "mana", n: +m[1], op: "以上" }, { zone: "mana", w: m[3], n: +m[2], op: "以上" })],
  // 自分のマナゾーンに水と火の文明があり、バトルゾーンに自分の《〜》がいなければ（世露詞駆 キャロル）
  [new RegExp(`^自分のマナゾーンに${CIV}と${CIV}の文明があり、バトルゾーンに自分の(《[^》]+》)がいなければ$`), (m) => all(pI(`自分のマナゾーンに${m[1]}の文明が`), pI(`自分のマナゾーンに${m[2]}の文明が`), { zone: "battle", w: m[3], n: 1, op: "以上", neg: true })],
  // 自分のタップしているクリーチャーがN体以上あり、このターン自分の《〜》が出ていなければ（急襲魚）
  [/^自分のタップしているクリーチャーが(\d+)体以上あり、このターン自分の(《[^》]+》)が出ていなければ$/, (m) => all(pI(`自分のタップしているクリーチャーが${m[1]}体以上`), { entT: m[2], min: 1, neg: true })],
  // バトルゾーンにある自分のクリーチャーがすべてタップされているなら（時空の剣士 GENJI・XX）・このクリーチャーだけなら（凶鬼06号 ギーコギルス）
  [/^バトルゾーンにある自分のクリーチャーがすべてタップ(?:され|し)ている(?:なら|ならば)$/, () => ({ am: { k: "allTap" } })],
  [/^バトルゾーンにある自分のクリーチャーがこのクリーチャーだけなら$/, () => ({ am: { k: "onlySelf" } })],
  // ---- 3回目 ----
  // バトルゾーンに「W・ブレイカー」を持つクリーチャーがあれば（マネコン）：どちらのプレイヤーのものも
  [/^バトルゾーンに「([^」]+)」を持つクリーチャーがあれば$/, (m) => ({ bzAll: `「${m[1]}」を持つクリーチャー`, n: 1 })],
  // バトルゾーンに相手の自然のクリーチャーが1体でもあれば（ガルベリアス・ドラゴン）：対戦で相手の盤面を見る（一人回しは満たすものとして扱う）
  [/^バトルゾーンに相手の([^、。]+?クリーチャー)が(\d+)体(?:でも|以上)あれば$/, (m) => ({ oppZ: "battle", w: m[1], n: +m[2], op: "以上" })],
  // 相手の、コスト9以上またはパワー15000以上のクリーチャーがあれば（地雷冥土 The World Is Mine）
  [/^相手の、?コスト(\d+)以上またはパワー(\d+)以上のクリーチャーがあれば$/, (m) => ({ am: { any: [{ oppZ: "battle", w: `コスト${m[1]}以上のクリーチャー`, n: 1, op: "以上" }, { oppZ: "battle", w: `パワー${m[2]}以上のクリーチャー`, n: 1, op: "以上" }] } })],
  // 《〜》が自分の墓地（マナゾーン）にあれば（魔弾アルカディア・エッグ）
  [/^(《[^》]+》)が自分の(墓地|マナゾーン)にあれば$/, (m) => ({ zone: m[2] === "墓地" ? "grave" : "mana", w: m[1], n: 1, op: "以上" })],
  // 追加ターン中でなければ（切札電融 デス・フェルザーク）・〜があり、これが追加ターンでなければ（春咲栄久＜アマテラス.Star＞）
  [/^追加ターン中でなければ$/, () => ({ am: { k: "noXT" } })],
  [/^自分のマナゾーンに([^、。]+?)が(\d+)(体|枚)以上あり、これが追加ターンでなければ$/, (m) => all(pI(`自分のマナゾーンに${m[1]}が${m[2]}${m[3]}以上`), { am: { k: "noXT" } })],
];

// ask の文 → ifOk の条件（読めなければ null）
export function amCond(text) {
  const t = N(text);
  for (const [re, fn] of RULES) {
    const m = t.match(re);
    if (!m) continue;
    const c = fn(m);
    if (c) return c;
  }
  return null;
}

// 覚えておくだけの文 → 記録する制限（restrict）。読めなければ null
const UNTIL = [
  [/^(?:このターン|そのターン)、/, "turn"],
  [/^次の相手のターンのはじめまで、/, "oppstart"],
  [/^次の自分のターンのはじめまで、/, "mystart"],
];
function memoStep(x) {
  const t = N(String(x.text || "").replace(/^覚えておく効果：/, ""));
  for (const [re, until] of UNTIL) {
    if (!re.test(t)) continue;
    const body = t.replace(re, "");
    // 「クリーチャーは攻撃できない」「クリーチャーは攻撃することができない」（タイム・ストップン・平和の守護者メ・フューサーなど）：どちらのクリーチャーも
    if (/^(?:すべての)?クリーチャーは(?:攻撃できない|攻撃することができない|攻撃もブロックもできない)$/.test(body)) {
      const act = /ブロック/.test(body) ? "攻撃もブロックもできない" : "攻撃できない";
      const out = { k: "restrict", who: "both", until, text: `${t.match(re)[0]}クリーチャーは${act}` };
      ["src", "ig", "og", "ifPrev", "elsePrev", "mdg", "gg"].forEach((k) => x[k] != null && (out[k] = x[k]));
      return out;
    }
  }
  return null;
}

// 覚えておく効果の文を、本体が読める書き方に言いかえて読み直す（選んだクリーチャーに与える・自分の〜すべてに与える）。
// 本体で読めて、選ぶ（pick）と与える（grant）だけになり、与えるのが本体の動かせる能力（GRANT_OK）・パワーだけのときに使う
const GRANT_OK = new Set(["スピードアタッカー", "ブロッカー", "マッハファイター", "ワールド・ブレイカー", "Q・ブレイカー", "T・ブレイカー", "W・ブレイカー", "パワード・ブレイカー", "スレイヤー", "ジャストダイバー", "シールド・ゴー", "アンタップキラー"]);
const RW = [
  // 「タップされていない（アンタップしている）クリーチャーを攻撃できる」＝アンタップキラー（SoloPlay の canHitUntap が kws で見る）
  [/(?:、)?(?:タップされていない|アンタップしている|アンタップされている)クリーチャーを攻撃できる/g, "「アンタップキラー」を得る"],
  [/パワー(?:は|を)\+(\d+)され、/g, "パワーを+$1し、"],
  [/シールドをさらにもう/g, "シールドをさらに"],
  [/ひとつ/g, "1つ"],
  [/ふたつ/g, "2つ"],
  [/(\d+)枚ブレイク/g, "$1つブレイク"],
  // 「自分のハンター1体」「自分のジョーカーズすべて」「自分のドラゴンは」→ 〜クリーチャー（本体はクリーチャーの語で読む）
  [/自分の([^、。「」]+?)(\d+)体(は|に|の)/g, (m, a, n, p) => (/クリーチャー$/.test(a) ? m : `自分の${a}クリーチャー${n}体${p}`)],
  [/自分の([^、。「」]+?)すべて(は|に|の)/g, (m, a, p) => (/クリーチャー$/.test(a) ? m : `自分の${a}クリーチャーすべて${p}`)],
  [/自分の([^、。「」の]+?)は「/g, (m, a) => (/クリーチャー/.test(a) ? m : `自分の${a}クリーチャーすべては「`)],
];
function reparse(t0) {
  let t = t0;
  for (const [re, f] of RW) t = t.replace(re, f);
  if (t === t0 || /バトル中|と自分の|それぞれ|につき/.test(t)) return null;
  let st;
  try {
    st = parseBody(t + "。");
  } catch {
    return null;
  }
  if (!Array.isArray(st) || !st.length) return null;
  const ok = st.every((y) => (y.k === "pick" && y.to === "sel" && y.from === "battle") || (y.k === "grant" && !(y.f && y.f.loose) && (y.kws || []).every((k) => GRANT_OK.has(k))));
  return ok && st.some((y) => y.k === "grant") ? st : null;
}
// 「次の自分のターンのはじめに／終わりに、〜」：中身が本体で読めて、それ・そのクリーチャーを指さない（いま決まっていない）ときだけ、覚えておく手順（dly）にする
const BAD = (st) => { let b = false; const w = (v) => { if (!v || typeof v !== "object") return; if (Array.isArray(v)) return v.forEach(w); if (v.k === "manual" || v.k === "opp" || v.k === "ask" || v.k === "dly" || (v.k === "note" && v.memo)) b = true; for (const k in v) if (v[k] && typeof v[k] === "object") w(v[k]); }; w(st); return b; };
function dlyStep(t) {
  const m = t.match(/^次の自分のターンの(はじめ|終わり)に、(.+)$/);
  if (!m || /その|それ|こうして|選んだ/.test(m[2])) return null;
  let st;
  try {
    st = parseBody(m[2].replace(/ひとつ/g, "1つ").replace(/ふたつ/g, "2つ").replace(/自分のシールド(\d+)(つ|枚)を/, "自分のシールドを$1$2") + "。");
  } catch {
    return null;
  }
  if (!Array.isArray(st) || !st.length || BAD(st)) return null;
  return { k: "dly", when: m[1] === "はじめ" ? "mystart" : "myend", steps: st, text: t, body: m[2] };
}
const DLY_W = { start: "mystart", end: "myend" };
// いま起きる覚えた効果（覚えたターンより後の自分のターン）と、残り
export const dlyDue = (s0, kind) => (s0.dly || []).filter((d) => d.when === DLY_W[kind] && d.t < s0.turn);
export const dlyRest = (s0, kind) => (s0.dly || []).filter((d) => !(d.when === DLY_W[kind] && d.t < s0.turn));
const FRZ = /^(?:次の相手のターンのはじめに|次の自分のターンのはじめまで)、(?:それら|そのクリーチャー|それらのクリーチャー)はアンタップしない$/;

function fixOne(x) {
  if (!x || typeof x !== "object") return x;
  if (x.k === "ask" && x.text) {
    const c = amCond(x.text);
    if (c) {
      const { neg, ...rest } = x;
      return { ...rest, k: "if", c, am1: true };
    }
  }
  if (x.k === "note" && x.memo) {
    // 「ただし、コストは0以下にならない」：コストは1より小さくならない（本体の「0以下にはならない」と同じく、手順にしない）
    if (/^ただし、(?:コストは)?0以下に(?:は)?ならない。?$/.test(N(x.text))) return [];
    const r = memoStep(x);
    if (r) return r;
    const t = N(String(x.text || "").replace(/^覚えておく効果：/, ""));
    // 「次の自分のターンのはじめまで、自分のシールドゾーンにあるカードすべてに「S・トリガー」を与える」（♪離れても 周りが廻り 離回りなり）
    // ＝手札に加えるシールドカードに与える（担当 c の strigall）
    {
      const m = t.match(/^次の自分のターンの(はじめ|終わり)まで、自分のシールドゾーンにあるカードすべてに「S・トリガー」を与える$/);
      if (m) {
        let st = null;
        try { st = parseBody(`次の自分のターンの${m[1]}まで、手札に加えるシールドカードすべてに「S・トリガー」を与える。`); } catch {}
        if (Array.isArray(st) && st.length === 1 && st[0].k === "strigall") { const o = { ...st[0] }; ["src", "ig", "og", "ifPrev", "elsePrev", "mdg", "gg"].forEach((k) => x[k] != null && (o[k] = x[k])); return o; }
      }
    }
    // 「このターン、次に（自分が）召喚する（自分の）〜の（召喚）コストを（最大）N少なくする（してもよい）」（オレは決闘者!!・グランドモールトミカビル・龍覇の天啓など）
    // ＝本体の「次に召喚するクリーチャーのコストを少なくする」（nextred：召喚する時の軽減に出る）
    {
      const m = t.match(/^このターン、次に(?:自分が)?召喚する(?:自分の)?([^、。]*?)の(?:召喚)?コストを(?:最大)?(\d+)少なく(?:する|してもよい)$/) || t.match(/^このターン、次に自分の([^、。]+?)を召喚する時、その召喚コストを(?:最大)?(\d+)少なく(?:する|してもよい)$/);
      if (m && !/呪文|カード/.test(m[1])) {
        const w = m[1] === "無色" || m[1] === "無色クリーチャー" ? null : /クリーチャー$/.test(m[1]) ? m[1] : m[1] ? m[1] + "クリーチャー" : "クリーチャー";
        const f = w ? parseFilter(w) : { type: "クリーチャー", civ: ["無色"] };
        if (!f.loose) { const o = { k: "nextred", n: +m[2], f, text: t }; ["src", "ig", "og", "ifPrev", "elsePrev", "mdg", "gg"].forEach((k) => x[k] != null && (o[k] = x[k])); return o; }
      }
    }
    const dl = dlyStep(t);
    if (dl) { ["src", "ig", "og", "ifPrev", "elsePrev", "mdg", "gg"].forEach((k) => x[k] != null && (dl[k] = x[k])); return dl; }
    const rp = UNTIL.some(([re]) => re.test(t)) ? reparse(t) : null;
    if (rp) return rp.map((y) => { const o = { ...y }; ["src", "ig", "og", "ifPrev", "elsePrev", "mdg", "gg"].forEach((k) => x[k] != null && o[k] == null && (o[k] = x[k])); return o; });
  }
  if (Array.isArray(x.options)) return { ...x, options: x.options.map((o) => (o && Array.isArray(o.steps) ? { ...o, steps: fixAM(o.steps) } : o)) };
  return x;
}
export function fixAM(steps) {
  if (!Array.isArray(steps)) return steps;
  const out = [];
  for (const x of steps) {
    // 「（相手のクリーチャーを）タップする。次の相手のターンのはじめに、それらはアンタップしない」：直前のタップ（oact）に「アンタップしない」の印（frz）を付ける
    if (x && x.k === "note" && x.memo && FRZ.test(N(String(x.text || "").replace(/^覚えておく効果：/, "")))) {
      const p = out[out.length - 1];
      if (p && p.k === "oact" && p.to === "tap" && p.zone === "battle") {
        out[out.length - 1] = { ...p, frz: true, text: `${String(p.text || "").replace(/。$/, "")}（次の相手のターンのはじめにアンタップしない）` };
        continue;
      }
    }
    // 「（見たカードを）出さないなら、それを手札に加える」（神業の精霊ムルジム・究極ゲート）：見ているカードが残っていれば
    if (x && x.k === "ask" && /^(?:出さないなら|こうしてクリーチャーをバトルゾーンに出したのでなければ)$/.test(N(x.text))) {
      const p = out[out.length - 1];
      if (p && p.k === "pick" && p.from === "look") {
        const { neg, ...rest } = x;
        out.push({ ...rest, k: "if", c: { am: { k: "lookAny" } }, am1: true });
        continue;
      }
    }
    // 「（選んで）加えた／戻したカードが〜であれば」（ドンドン守るナウ・どんどん掘るナウ）：直前に自分が選んで動かしたカード（ref it）
    // 「そのカードのコストが奇数なら」（奇天烈X グランドダイス）：直前に見たカード
    if (x && x.k === "ask") {
      const t = N(x.text);
      const p = out[out.length - 1];
      let c = null, m;
      if (p && p.k === "pick" && (m = t.match(/^(?:このようにして|こうして)?(?:加えた|戻した|手札に加えた)カードが([^、。]+?)(?:であれば|なら)$/)) && !parseFilter(m[1]).loose) c = { ref: "it", w: m[1] };
      else if (p && p.k === "look" && (m = t.match(/^そのカードのコストが(奇数|偶数)なら$/))) c = { ref: "it", w: `コストが${m[1]}` };
      if (c) {
        const { neg, ...rest } = x;
        out.push({ ...rest, k: "if", c, am1: true });
        continue;
      }
    }
    // 続き5：唱える時のコストの軽減（「（唱える時の能力：〜）」の手順）のすぐ後の「ただし、コストはN〜ならない」は、その軽減の下限（コストの画面で）
    if (x && x.k === "note" && x.memo && /^ただし、?コストは\d+(?:以下に|より少なく)(?:は)?ならない。?$/.test(N(x.text)) && out.length && out[out.length - 1] && out[out.length - 1].k === "note" && /^（唱える時の能力：|コストは使う時に手で調整/.test(String(out[out.length - 1].text || ""))) {
      out.push({ k: "note", text: `（${N(x.text).replace(/。$/, "")}：唱える時のコストの画面で）` });
      continue;
    }
    const y = fixOne(x);
    if (Array.isArray(y)) out.push(...y);
    else out.push(y);
  }
  return out;
}

// ---------- { am } の条件を確かめる（SoloPlay の ifOk から） ----------
const isCr = (c) => !!c && /クリーチャー/.test(String(c.t || ""));
export function amOk(a, api) {
  const { s0, src, vs, os, sub } = api;
  if (!a || !s0) return true;
  if (Array.isArray(a.all)) return a.all.every((q) => sub(q));
  if (Array.isArray(a.any)) return a.any.some((q) => sub(q));
  const mine = () => s0.z.battle.filter((id) => s0.cards[id] && s0.cards[id].up !== false && isCr(s0.cards[id].c));
  switch (a.k) {
    case "zsum":
      return a.zones.reduce((n, z) => n + (s0.z[z] || []).length, 0) >= a.n;
    case "oppEmpty":
      // 相手のシールドもクリーチャーもない。一人回しは相手のシールドの残り（s0.opp）だけで見る（相手のクリーチャーはいないものとする）
      if (vs) return !!os && (os.shield || []).length === 0 && !(os.battle || []).some((b) => b && (typeof b !== "object" || !b.nc));
      return s0.opp != null ? s0.opp === 0 : true;
    case "allTap":
      return mine().every((id) => !!s0.cards[id].tap);
    case "onlySelf": {
      const m = mine();
      return m.length === 1 && m[0] === src;
    }
    case "lookAny":
      return (s0.z.look || []).length > 0;
    case "noXT":
      // 追加ターン中でない（相手のターン中は追加ターンではない）
      return !(api.my !== false && s0.inXT != null && s0.inXT === s0.turn);
    case "crGtSh":
      return mine().length > s0.z.shield.length;
    default:
      return true;
  }
}
