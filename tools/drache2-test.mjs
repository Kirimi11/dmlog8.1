// 担当 drache2：創世竜 Drache der'Zen でマナからタマシード（パーリ騎士の心絵）を実行した時の順番と、シンカパワーのテスト
// ①「そうしたら」のブースト（kind "manabonus"）は、出た時・ほかの誘発・シンカパワーより先に解決する（strigOrder.js の waitPri）
// ② パーリ騎士の心絵のシンカパワー（山札の上から2枚をタップしてマナ → マナから1枚を手札へ）が自動の手順に読める
// ③ 創世竜の「タマシードが出た時、下に置いてもよい」が読める（下に置いた時にシンカパワーがトリガー：公式Q&A 48122）
import fs from "fs";
import { waitPri } from "../src/strigOrder.js";
import { evoPowers, manaUseBonus, enterWatchers, effectsOf } from "../src/effects.js";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const T = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const C = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const card = (n) => { const c = C.find((x) => x.n === n); return { ...c, e: (T[n] || [])[0] || "" }; };
const pearl = card("パーリ騎士の心絵");
const drache = card("創世竜 Drache der'Zen");
ok(pearl.e && drache.e, "カードの文がある");

// ① 待機の優先度
const mb = { kind: "manabonus" };
["creature", "entero", "evopower", "manain", "drawn"].forEach((k) => ok(waitPri(mb) > waitPri({ kind: k }), `そうしたらのブーストは ${k} より先`));
ok(waitPri({ sba: true }) > waitPri(mb), "封印を外す（状況起因処理）はさらに先");
ok(waitPri({ kind: "creature", decl: true }) < waitPri(mb), "宣言したS・トリガーより先（同じ操作の続き）");

// 創世竜の「そうしたら」：山札の上から1枚をタップしてマナ（してもよい）
const mu = manaUseBonus(drache);
ok(mu.length === 1, "創世竜のマナから実行が1つ読める");
ok(mu[0] && mu[0].f && mu[0].f.word === "タマシード", "対象はタマシード");
ok(mu[0] && mu[0].steps.length === 1 && mu[0].steps[0].k === "top" && mu[0].steps[0].to === "mana" && mu[0].steps[0].tap && mu[0].steps[0].may, "ブーストはタップしてマナ・任意（選べる）");

// ② シンカパワー
const ep = evoPowers(pearl);
ok(ep.length === 1, "パーリ騎士の心絵のシンカパワーが1つ");
const st = (ep[0] && ep[0].steps) || [];
ok(st[0] && st[0].k === "top" && st[0].n === 2 && st[0].to === "mana" && st[0].tap && !st[0].may, "山札の上から2枚をタップしてマナ（必ず）");
ok(st[1] && st[1].k === "pick" && st[1].from === "mana" && st[1].to === "hand" && st[1].n === 1 && !st[1].may && !st[1].upTo, "そのあとマナから1枚を手札へ（必ず）");

// パーリ騎士の心絵の出た時（プレイヤーを1人選んで墓地をシャッフルして山札の下）も読める
const cip = effectsOf(pearl, "creature");
ok(cip && cip.steps && cip.steps.length > 0, "パーリ騎士の心絵の出た時が読める");
ok(!(cip && cip.steps || []).some((x) => x.k === "top" && x.n === 2), "出た時にシンカパワーがまざらない");

// ③ 創世竜の「自分のタマシードが出た時、それを下に置いてもよい」
const ew = enterWatchers(drache);
ok(ew.some((d) => d.steps.some((x) => x.k === "tuck" && x.what === "that" && x.hostF === "evo" && x.may)), "タマシードが出た時に下に置いてもよい（NEO・進化の下）");

// SoloPlay.jsx：下に置いた時のシンカパワー・創世竜1体ぶんだけのブースト・CPUのマナから実行
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/const tuckInto[\s\S]{0,2600}evoPowers\(/.test(src), "tuckInto が進化元になったカードのシンカパワーを積む");
ok(/hits\.find\(\(x\) => x\.b === by\) \|\| hits\[0\]/.test(src), "そうしたらは使った創世竜1体ぶんだけ");
ok(/mubBy: b/.test(src), "ボタンで選んだ創世竜を渡す");
ok(/const manaUseStep/.test(src) && /const plan = \[[^\n]*\bmanaUseStep\b/.test(src), "CPUもマナからタマシードを実行する");
ok(/late\(\(\) => evoPendFlush\(\)\)/.test(src), "シンカパワーは同じ操作の誘発と一緒に待機へ");

console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
