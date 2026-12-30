// カードの文から「何枚動くはずか」を別の読み方で計算し、2人対戦のエンジンで本当に動かした結果とくらべる（12-30）
//   node tools/qa/outcome.mjs [start] [件数] [名前の正規表現]   … 出た時・唱えた時・破壊された時の文が、数えられる形だけでできているカードを全部
//   違った物だけ出す：名前｜きっかけ｜文｜はず｜結果。正しいかは人が見る（ほかの能力が重なることがある）
import fs from "node:fs";
const R = new URL("../../public/", import.meta.url), T = JSON.parse(fs.readFileSync(new URL("cards-text.json", R))), C = JSON.parse(fs.readFileSync(new URL("cards.json", R)));
const tx = (n) => [].concat(T[n] || "").join("\n//\n").normalize("NFKC");
const db = new Map(C.map((c) => [c.n, c]));
// 盤面（どれも能力のないカード。盾にも能力なし）
const A0 = { battle: ["ばにーら", "チョウバー・ピアス", { n: "無頼勇騎ゴンタ", tap: 1 }], hand: ["予言者リュゾル", "アクア・ビークル", "メテオレイジ・リザード"], mana: ["予言者コナイト", "A・ザラシー", "ヤミノヤギージョ", "コスプレイ屋 オニマネ", "シェル・ラック", "予言者マリテバナス", "ディオネフィス", "封魔レラージェス", "ノッピィ・ルピア", "プリーチ・トマト"], grave: ["予言者テロン", "カムバック・マイ・パーロック", "ヤミノレオール", "バーガー・アメッチ", "式神ユウキ", "エナジー・ライト", "メリメリ・チェーンソー"], deck: [..."はぐれ海賊 コルピオ|ちんぱんじー|予言者クルト|両刃怪人ティボーン|クラッグザウルス".split("|")].concat("はぐれ海賊 コルピオ|ちんぱんじー|予言者クルト|両刃怪人ティボーン|クラッグザウルス|はぐれ海賊 コルピオ|ちんぱんじー|予言者クルト|両刃怪人ティボーン|クラッグザウルス|はぐれ海賊 コルピオ|ちんぱんじー|予言者クルト|両刃怪人ティボーン|クラッグザウルス".split("|")), shield: 5 };
const B0 = { battle: ["巡霊者ディスクン", { n: "アクア戦闘員 ゾロル", tap: 1 }, "死海竜", "蒼神龍スカイ・フォース", "ニガワライ"], hand: ["スプ・モーニ", "プンスカ", "凶鬼85号 ユーズル", "ポッツーン"], mana: ["チルドホーン・ドラグーン", "シザー・アイ", "“VCL” メガヒット", "ロロシアリ", "弾丸の使徒イーレ", "マスク・ド・チェリー"], grave: ["凶犬人形ジュンカツ", "シザー・ラヴ", "不死身男爵ボーグ"], deck: 20, shield: 5 };
const nm = (x) => (typeof x === "string" ? x : x.n), one = { 一: 1 };
const civ = (c) => [].concat(c.c || []), num = (s) => one[s] || +s;
const isB = (n) => /^ブロッカー$/m.test(tx(n));
// 条件つきのクリーチャーの指定（ない＝全部）。読めなければ null
const filt = (f) => {
  const t = []; let s = String(f || "");
  const eat = (re, fn) => { const m = s.match(re); if (m) { t.push(fn(m)); s = s.replace(m[0], ""); } };
  eat(/^(?:バトルゾーンにある|バトルゾーンから、?)/, () => () => true);
  eat(/コスト(\d+)以下の/, (m) => (c) => +c.k <= +m[1]); eat(/コスト(\d+)以上の/, (m) => (c) => +c.k >= +m[1]); eat(/コスト(\d+)の/, (m) => (c) => +c.k === +m[1]);
  eat(/パワー(\d+)以下の/, (m) => (c) => parseInt(c.p) <= +m[1]); eat(/パワー(\d+)以上の/, (m) => (c) => parseInt(c.p) >= +m[1]);
  eat(/「ブロッカー」を持つ/, () => (c) => isB(c.n)); eat(/「ブロッカー」を持たない/, () => (c) => !isB(c.n));
  eat(/(光|水|闇|火|自然)または(光|水|闇|火|自然)の/, (m) => (c) => civ(c).some((v) => v === m[1] || v === m[2])); eat(/(光|水|闇|火|自然)の/, (m) => (c) => civ(c).includes(m[1])); eat(/多色/, () => (c) => civ(c).length > 1); eat(/進化ではない/, () => (c) => !/進化/.test(c.t));
  eat(/タップしている/, () => (c, tap) => tap); eat(/アンタップしている/, () => (c, tap) => !tap); eat(/アンタップ状態の/, () => (c, tap) => !tap);
  return s.replace(/^、|、$/g, "") === "" ? (x) => { const c = db.get(nm(x)); return /クリーチャー/.test(c.t) && t.every((g) => g(c, !!x.tap)); } : null;
};
const F = "([^、。]{0,24}?)(?:獣|クリーチャー)", N = "(\\d+)", GO = "(?:破壊(?:する|してもよい)|(?:バトルゾーンから)?持ち主の(手札|マナゾーン|山札の一?番?下)に(?:戻す|戻してもよい|置く|置いてもよい)|(シールド化)(?:する|してもよい))";
// 1文 → 動く数。d：a/b の各ゾーンの増え方
const ATOM = [
  [new RegExp(`^カードを${N}枚(?:まで)?(?:引く|引いてもよい)$`), (m, w) => w.mv("a.d", "a.h", +m[1])],
  [new RegExp(`^自分の山札の上から${N}枚(?:目)?を(?:タップして)?(?:自分の)?マナゾーンに(?:置く|置いてもよい|加える)$`), (m, w) => w.mv("a.d", "a.m", +m[1])],
  [new RegExp(`^自分の山札の上から${N}枚(?:目)?を(?:自分の)?墓地に(?:置く|置いてもよい)$`), (m, w) => w.mv("a.d", "a.g", +m[1])],
  [new RegExp(`^自分の山札の上から${N}枚(?:目)?を(?:裏向きのまま)?、?(?:(?:新しい)?(?:シールドとして)?(?:自分の)?シールドゾーンに(?:置く|加える|加えてもよい|置いてもよい)|(?:裏向きで)?シールド化(?:する|してもよい)|シールドに(?:する|加える))$`), (m, w) => w.mv("a.d", "a.s", +m[1])],
  [new RegExp(`^相手の手札を${N}枚、?見ないで選び、?(?:捨てさせる|捨てさせてもよい)$`), (m, w) => w.mv("b.h", "b.g", +m[1])],
  [new RegExp(`^相手は(?:自身の|自分自身の)?手札(?:を|から)(?:カードを)?${N}枚(?:選び|選んで)?、?捨てる$`), (m, w) => w.mv("b.h", "b.g", +m[1])],
  [new RegExp(`^(?:バトルゾーンにある)?相手の${F}(?:を${N}体(?:まで)?|${N}体を)(?:選び|選んで)?、?(?:バトルゾーンから選び、)?${GO}$`), (m, w) => { const f = filt(m[1]); if (!f) return false; w.opp(f, +(m[2] || m[3]), m[4] || m[5] || "墓地"); }],
  [new RegExp(`^(?:バトルゾーンにある)?相手の${F}をすべて、?${GO}$`), (m, w) => { const f = filt(m[1]); if (!f) return false; w.opp(f, 99, m[2] || m[3] || "墓地"); }],
  [new RegExp(`^相手の${F}を${N}体(?:まで)?選び、?タップ(?:する|してもよい)$`), (m, w) => { const f = filt(m[1]); if (!f) return false; w.tap(f, +m[2]); }],
  [new RegExp(`^相手の${F}をすべてタップする$`), (m, w) => { const f = filt(m[1]); if (!f) return false; w.tap(f, 99); }],
  [new RegExp(`^${F}を${N}体(?:まで)?、?自分の墓地から(?:選び、)?(?:自分の)?手札に(?:戻す|戻してもよい)$`), (m, w) => { const f = filt(m[1]); if (!f) return false; w.fromG(f, +m[2], "a.h"); }],
  [new RegExp(`^カードを${N}枚(?:まで)?、?自分の(マナゾーン|墓地)から(?:選び、)?(?:自分の)?手札に(?:戻す|戻してもよい)$`), (m, w) => (m[2] === "墓地" ? w.fromG(() => true, +m[1], "a.h") : w.mv("a.m", "a.h", +m[1]))],
  [new RegExp(`^${F}を${N}体(?:まで)?、?自分の墓地から(?:選び、)?(?:バトルゾーンに)?(?:出す|出してもよい)$`), (m, w) => { const f = filt(m[1]); if (!f) return false; w.fromG(f, +m[2], "a.b"); }],
  [new RegExp(`^${F}を${N}体(?:まで)?、?自分のマナゾーンから(?:選び、)?手札に(?:戻す|戻してもよい)$`), (m, w) => { const f = filt(m[1]); if (!f) return false; w.from("a.m", f, +m[2], "a.h"); }],
  [new RegExp(`^自分の手札を${N}枚(?:選び、)?、?捨てる$`), (m, w) => w.mv("a.h", "a.g", +m[1])],
  [new RegExp(`^自分の手札を${N}枚(?:まで)?、?(?:選び、)?(?:自分の)?マナゾーンに(?:置く|置いてもよい)$`), (m, w) => w.mv("a.h", "a.m", +m[1])],
  [new RegExp(`^(?:相手のマナゾーンからカードを${N}枚選び|カードを${N}枚、?相手のマナゾーンから選び|相手のマナゾーンにあるカードを${N}枚選び)、?(?:持ち主の)?(墓地|手札)に(?:置く|戻す|置いてもよい|戻してもよい)$`), (m, w) => w.mv("b.m", m[4] === "墓地" ? "b.g" : "b.h", +(m[1] || m[2] || m[3]))],
  [new RegExp(`^相手のシールドを${N}(?:つ|枚)(?:選び、)?ブレイク(?:する|してもよい)$`), (m, w) => w.mv("b.s", "b.h", +m[1])],
  [new RegExp(`^相手のシールドを${N}(?:つ|枚)選び、?(?:持ち主の)?墓地に(?:置く|置いてもよい)$`), (m, w) => w.mv("b.s", "b.g", +m[1])],
  [new RegExp(`^自分のシールドを${N}(?:つ|枚)(?:選び、)?、?手札に加える$`), (m, w) => w.mv("a.s", "a.h", +m[1])],
  // --- 続きのある文 ---
  [new RegExp(`^(?:バトルゾーンにある)?(?:相手の)${F}(?:を${N}体(?:まで)?|${N}体を)(?:選ぶ|選んでもよい)$`), (m, w) => { const f = filt(m[1]); if (!f) return false; w.sel = [f, +(m[2] || m[3])]; }],
  [new RegExp(`^(?:そうしたら、)?(?:その|それらの)(?:獣|クリーチャー)を${GO}$`), (m, w) => { if (!w.sel) return false; w.opp(w.sel[0], w.sel[1], m[1] || m[2] || "墓地"); }],
  [new RegExp(`^(?:そうしたら、)?(?:次の(?:自分|相手)のターンの(?:はじめ|終わり)(?:に|まで)|このターン)?、?(?:その|それらの|それら|それ)(?:獣|クリーチャー)?(?:は|の|に|を)、?(?:次の(?:自分|相手)のターンの(?:はじめ|終わり)(?:に|まで)|このターン)?、?[^。]*(?:アンタップしない|アンタップされない|できない|パワーを[-+−]?\\d+する|与える|得る|攻撃する)$`), (m, w) => { if (/[-−]\d+する/.test(m[0]) || (!w.sel && !w.taps)) return false; }],
  [new RegExp(`^自分の山札の上から${N}枚(?:目)?を(?:見る|表向きにする)$`), (m, w) => { w.look = w.z.a.d.splice(0, +m[1]); }],
  [new RegExp(`^その中から(?:、)?(?:(カード)|(呪文)|${F})?(?:を)?、?(?:${N}(?:枚|体)|すべて)(?:まで)?(?:を)?(?:選び、?|、)*(?:相手に見せ(?:、|てから、?|て))?(?:自分の)?(手札に加える|手札に加えてもよい|マナゾーンに置く|マナゾーンに置いてもよい|出す|出してもよい)$`), (m, w) => { if (!w.look) return false; const f = m[1] ? () => true : m[2] ? () => false : m[3] == null ? () => true : filt(m[3]); if (!f) return false; const y = w.look.filter(f).slice(0, m[4] ? +m[4] : 99); y.forEach((x) => w.look.splice(w.look.indexOf(x), 1)); w.z.a[/手札/.test(m[5]) ? "h" : /マナ/.test(m[5]) ? "m" : "b"].push(...y); }],
  [/^(?:残り|それ以外|残りのカード)を(?:すべて)?、?(?:自分の)?(?:(?:好きな|ランダムな|望む)順(?:序|番)で)?、?(?:自分の)?(?:(山札の(?:一番)?(?:下|上))|(墓地)|(マナゾーン)|(手札))に(?:置く|戻す|加える)$/, (m, w) => { if (!w.look) return false; w.z.a[m[1] ? "d" : m[2] ? "g" : m[3] ? "m" : "h"].push(...w.look.splice(0)); }],
  [/^(?:その後、?)?(?:自分の)?山札をシャッフルする$/, () => {}],
  [new RegExp(`^自分の(?:他の)?(?:獣|クリーチャー)を${N}体、?(?:選び、)?破壊(?:する|してもよい)$`), (m, w) => { const n = +m[1], l = w.z.a.b, y = l.slice(0, n); l.splice(0, n); w.z.a.g.push(...y); }],
  [new RegExp(`^相手は自身の(?:アンタップしている)?(?:獣|クリーチャー)を${N}体(?:選び、?|選んで、?)?(?:(破壊する)|(?:自身の|持ち主の)?(マナゾーンに置く|手札に戻す))$`), (m, w) => { const l = w.z.b.b, y = l.splice(0, +m[1]); w.z.b[m[2] ? "g" : /マナ/.test(m[3]) ? "m" : "h"].push(...y); w.anyTap = true; }],
  [new RegExp(`^相手の手札を見(?:て|ないで)${N}枚選び、?捨てさせる$`), (m, w) => w.mv("b.h", "b.g", +m[1])],
  [/^相手は自身の手札をすべて捨てる$/, (m, w) => w.mv("b.h", "b.g", 99)], [/^自分の手札をすべて捨てる$/, (m, w) => w.mv("a.h", "a.g", 99)],
  [new RegExp(`^相手はカードを${N}枚(?:まで)?(?:引く|引いてもよい)$`), (m, w) => w.mv("b.d", "b.h", +m[1])],
  [new RegExp(`^呪文を${N}枚(?:まで)?、?自分の墓地から(?:自分の)?手札に(?:戻す|戻してもよい)$`), (m, w) => w.fromG((x) => /呪文/.test(db.get(nm(x)).t), +m[1], "a.h")],
  [new RegExp(`^カードを${N}枚、?自分のマナゾーンから墓地に置く$`), (m, w) => w.mv("a.m", "a.g", +m[1])],
  [new RegExp(`^自分のシールドを${N}つ(?:選び、)?(?:墓地に置く|手札に加えてもよい)$`), (m, w) => w.mv("a.s", /墓地/.test(m[0]) ? "a.g" : "a.h", +m[1])],
  [/^(?:このターン|次の自分のターンのはじめまで)、(?:自分の|相手の)(?:獣|クリーチャー)(?:\d体|すべて)?(?:に「[^」]*」を与える|のパワーを\+\d+する|は攻撃できない|は「[^」]*」を得る)(?:。)?$/, () => {}],
  [/^ただし、その「S・トリガー」は使えない$/, () => {}],
];
const cutS = (b) => b.replace(/枚引き、(?:その後、)?/g, "枚引く。").replace(/捨て、(?:その後、)?(?!させ)/g, "捨てる。").replace(/加え、(?:その後、)?/g, "加える。").replace(/墓地に置き、/g, "墓地に置く。").replace(/マナゾーンに置き、/g, "マナゾーンに置く。").replace(/手札に戻し、/g, "手札に戻す。").replace(/バトルゾーンにある相手の/g, "相手の");
const world = (self) => {
  const z = { a: { b: A0.battle.map((x) => x), h: [...A0.hand], m: [...A0.mana], g: [...A0.grave], d: [...A0.deck], s: Array(5).fill("予言者クルト") }, b: { b: [...B0.battle], h: [...B0.hand], m: [...B0.mana], g: [...B0.grave], d: Array(20).fill("予言者クルト"), s: Array(5).fill("予言者クルト") } };
  const at = (k) => z[k[0]][k[2]], w = { z, loose: false, self,
    mv(f, t, n) { const l = at(f), k = Math.min(n, l.length); at(t).push(...l.splice(0, k)); if (f === "a.h" || f === "a.g") w.blur = true; },
    from(f, g, n, t) { const l = at(f), y = l.filter(g).slice(0, n); y.forEach((x) => l.splice(l.indexOf(x), 1)); at(t).push(...y); },
    fromG(g, n, t) { w.from("a.g", g, n, t); },
    opp(g, n, t) { const l = z.b.b, y = l.filter(g).slice(0, n); if (y.length < l.filter(g).length) w.blurB = true; y.forEach((x) => l.splice(l.indexOf(x), 1)); ({ 墓地: z.b.g, 手札: z.b.h, マナゾーン: z.b.m, シールド化: z.b.s }[t] || z.b.d).push(...y); },
    tap(g, n) { w.taps = true; const y = z.b.b.filter((x) => g(x) && !x.tap).slice(0, n); y.forEach((x) => { z.b.b[z.b.b.indexOf(x)] = { n: nm(x), tap: 1 }; }); } };
  return w;
};
const cnt = (w) => { const o = {}; for (const p of "ab") for (const k of "bhmgds") o[p + k] = w.z[p][k].length; o.bt = w.z.b.b.filter((x) => x.tap).length; return o; };
const calc = (body, self, kind) => {
  const w = world(self);
  if (kind === "cre") w.z.a.b.push(self); else w.z.a.g.push(self);
  for (const s0 of cutS(body).split("。")) {
    const s = s0.replace(/[（(][^）)]*[）)]/g, "").replace(/^その後、?/, "").trim(); if (!s) continue;
    const a = ATOM.find(([re]) => re.test(s)); if (!a) return null;
    if (a[1](s.match(a[0]), w) === false) return null;
  }
  if (w.look && w.look.length) return null; // 残りの行き先が読めない
  return cnt(w);
};
const jobs = [];
const lab = (l) => /^(?:S・トリガー|スーパー・S・トリガー|S・バック|G・ストライク|チャージャー|※|[（(])/.test(l);
for (const c of C) {
  const n = c.n, raw = [].concat(T[n] || "").map((y) => String(y).normalize("NFKC").replace(/\r/g, "")), tw = /／/.test(n);
  const faces = tw ? raw.join("\n//\n").split(/\n?\/\/\n?/).map((e, i) => [i ? ((c.b || [])[i - 1] || {}).t || "" : c.t || "", e]) : [[c.t || "", raw.join("\n")]];
  if (tw && faces.length !== 2) continue;
  for (const [t, own] of faces) {
    const lines = own.split("\n").map((l) => l.trim()).filter(Boolean); if (!lines.length) continue;
    if (/呪文/.test(t)) {
      const b = lines.filter((l) => !lab(l)), ch = lines.some((l) => /^チャージャー/.test(l)); if (b.some((l) => /[:：]|^[A-Z]+[-−]/.test(l))) continue;
      const e = calc(b.join("。"), n, "spell"); if (e) { if (ch) e.ag--, e.am++; jobs.push([n, "唱", b.join("。"), e]); }
    } else if (/クリーチャー/.test(t) && !(/進化/.test(t) && !/NEO/.test(t)) && !/サイキック|ドラグハート|GR|禁断|零龍/.test(t)) {
      const one = (re, bad, k, g) => { const l = lines.filter((x) => re.test(x)); if (l.length !== 1 || lines.some((x) => x !== l[0] && bad.test(x))) return; const e = calc(l[0].replace(/^[^、]*、/, ""), n, g); if (e) { if (/NEO/.test(t)) delete e.ab; if (k === "攻") { const bn = Math.max(1, ...lines.map((x) => ({ W: 2, T: 3, Q: 4 }[(x.match(/^([WTQ])・ブレイカー/) || [])[1]] || 1))); if (e.bs < bn) return; e.bs -= bn; e.bh += bn; } jobs.push([n, k, l[0], e]); } };
      one(/^このクリーチャーが(?:バトルゾーンに)?出た時、/, /出た時|出す時|召喚|置くかわり|タップして出|引いた時|捨てた時|離れた時|破壊された時/, "出", "cre");
      one(/^このクリーチャーが破壊された時、/, /破壊され|離れ/, "破", "die");
      one(/^このクリーチャーが攻撃する時、/, /攻撃|ブレイク(?!ー?カー)|バトル|唱えた時|引いた時|アンタップ|ワールド|アタック/, "攻", "cre");
    }
  }
}
const rx = process.argv[4] && new RegExp(process.argv[4]), L = (rx ? jobs.filter((j) => rx.test(j[0])) : jobs).slice(+process.argv[2] || 0, (+process.argv[2] || 0) + (+process.argv[3] || 1e9));
if (process.env.COUNT) { console.log(jobs.length, ["唱", "出", "破", "攻"].map((k) => k + jobs.filter((j) => j[1] === k).length).join(" ")); process.exit(0); }
const { scene } = await import("./lib.mjs");
let ok = 0, ng = 0; const V = process.env.V;
for (const [n, k, s, e] of L) {
  const A = structuredClone(A0), go = k === "唱" ? ["spell " + n] : k === "出" ? ["put " + n] : k === "攻" ? ["atk " + n] : [(x) => x.fx(x.A, [{ k: "self", to: "grave", src: x.find(x.A, n, ["battle"]) }])];
  if (k === "破" || k === "攻") A.battle.push(n); else A.hand.push(n);
  let r; try { r = await scene({ greedy: 1, sec: 25, A, B: structuredClone(B0), go: [...go, "wait 2"] }); } catch (x) { r = { ng: String(x && x.message).slice(0, 140) }; }
  if (r.ng) { ng++; console.log(`NG ${n}｜${k}｜${r.ng}`); continue; }
  const g = { bt: r.b.b.filter((x) => x.startsWith("↷")).length }; for (const p of "ab") for (const z of "bhmgds") g[p + z] = Array.isArray(r[p][z]) ? r[p][z].length : r[p][z];
  if (/\d体|クリーチャーを選/.test(s)) delete e.bt; // どれを選ぶかで、残るタップの数が変わる
  const df = Object.keys(e).filter((x) => g[x] != null && g[x] !== e[x]);
  if (!df.length && !r.stuck && !r.errs.length) { ok++; if (!V) continue; }
  ng += df.length ? 1 : 0;
  console.log(`違 ${n}｜${k}｜${s.slice(0, 160)}｜${df.map((x) => `${x} はず${e[x]} 結果${g[x]}`).join("・")}${r.stuck ? "｜止まり:" + r.stuck : ""}${r.errs.length ? "｜誤り:" + r.errs.join(",").slice(0, 160) : ""}｜${r.a.L.slice(1).join(" / ").slice(0, 260)}`);
}
console.log(`== ${L.length}枚　同じ ${ok}・違い ${ng}`);
process.exit(0);
