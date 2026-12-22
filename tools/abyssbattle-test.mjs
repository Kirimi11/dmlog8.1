// 担当 abyssbattle：「このクリーチャーが（相手のクリーチャーと）バトルする時、かわりに〜」（アビスガルド＝ジャシン帝の深淵送りなど）と、
// 「このターン、それは相手プレイヤーを攻撃でき、このターンの終わりに山札の下に置かれる」（ジャシン帝のブレイクした時など）のテスト（node tools/abyssbattle-test.mjs）
import fs from "fs";
import { effectsOf } from "../src/effects.js";
import { bswapRule, bswapLine, bswapPick, bswapCondOk, bswapText, bswapOwnSteps, abyssRushMark } from "../src/fx/bswap.js";
import { s7Rules, s7Notes, s7Auto } from "../src/fx/s7.js";
import { s1Battle, s1Watchers } from "../src/fx/s1.js";
let ng = 0;
const eq = (name, got, want) => { const g = typeof got === "object" ? JSON.stringify(got) : got; const w = typeof want === "object" ? JSON.stringify(want) : want; const ok = Object.is(g, w); if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${String(g)}${ok ? "" : ` （ほしいのは ${String(w)}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); return { ...c, e: (tx[n] || [])[0] }; };
const JG = card("アビスガルド＝ジャシン帝");
const RL = card("恐気の覚醒者ランブル・レクター");
const RS = card("決着のリュウセイ・ジ・エンド");
const DK = card("ダイコン・リーガー");
const RM = card("宇宙 ロケットマン");
const BD = card("ボルシャック・ドラゴン");

// 1. 読み取り
const pick = (r) => r && { vsOpp: r.vsOpp, foe: r.foe, self: r.self, untap: r.untap, ownPick: r.ownPick, cond: r.cond };
eq("ジャシン帝：相手のクリーチャーとバトルする時、かわりに深淵送り", pick(bswapRule(JG)), { vsOpp: true, foe: "abyss", self: null, untap: false, ownPick: null, cond: null });
eq("ランブル・レクター：かわりに破壊", pick(bswapRule(RL)), { vsOpp: false, foe: "grave", self: null, untap: false, ownPick: null, cond: null });
eq("リュウセイ・ジ・エンド：手札に戻してアンタップ", pick(bswapRule(RS)), { vsOpp: false, foe: "hand", self: null, untap: true, ownPick: null, cond: null });
eq("ダイコン・リーガー：条件つきで2体をマナへ", pick(bswapRule(DK)), { vsOpp: false, foe: "mana", self: "mana", untap: false, ownPick: null, cond: { civ: "自然", n: 3 } });
eq("ロケットマン：自分のクリーチャーを1体手札に戻す", pick(bswapRule(RM)), { vsOpp: false, foe: null, self: null, untap: false, ownPick: "hand", cond: null });
eq("ふつうのクリーチャーは置換なし", bswapRule(BD), null);
eq("身代わりのバトル（テクノローバル）は別の仕組み", bswapLine("自分の他のクリーチャーが相手クリーチャーとバトルする時、かわりにこのクリーチャーにバトルさせてもよい。"), null);
let n = 0;
for (const [k, v] of Object.entries(tx)) if (v.some((e) => bswapRule({ n: k, e }))) n++;
eq("全カードで読めるのは7枚だけ（続き14：ラブリー・ハート・続き16：ベジタバッタ・パンツァー）", n, 7);

// 2. 手で処理の知らせを出さない・バトルの後の「手で処理」にしない
for (const c of [JG, RL, RS, DK, RM]) {
  eq(`${c.n}：s7 で自動（bswap）`, s7Rules(c).some((r) => r.k === "bswap"), true);
  eq(`${c.n}：手で処理の知らせなし`, s7Notes(c).some((s) => /バトルする時/.test(s)), false);
  const s0 = { cards: { a: { c, up: true, n: c.n } }, z: { battle: ["a"] } };
  eq(`${c.n}：バトルの後の手で処理なし`, s1Battle(s0, "a", { mem: {}, oppTurn: false }).effs.length, 0);
}
eq("s7Auto もジャシン帝の文を自動とみなす", s7Auto(JG, "このクリーチャーが相手のクリーチャーとバトルする時、かわりにそれを深淵送りにする。"), true);

// 3. どちらの置換を使うか（ターン・プレイヤーが先・連鎖しない：公式Q&A 2021.12.17）
const J = bswapRule(JG), R = bswapRule(RL);
eq("自分のターン：自分のジャシン帝", bswapPick({ rule: J }, { rule: R }, true).by, "me");
eq("相手のターン：相手のランブル・レクター", bswapPick({ rule: J }, { rule: R }, false).by, "opp");
eq("相手に置換がなければ自分のを使う", bswapPick({ rule: J }, { rule: null }, false).by, "me");
eq("能力が使えない（ok:false）なら使わない", bswapPick({ rule: J, ok: false }, { rule: null }, true), null);
eq("自分のクリーチャー同士ではジャシン帝は使えない", bswapPick({ rule: J }, { rule: null }, true, false), null);
eq("自分のクリーチャー同士でもランブル・レクターは使える", bswapPick({ rule: R }, { rule: null }, true, false).by, "me");

// 4. ダイコン・リーガーの条件（自然のクリーチャー・タマシードが合計3つ以上）
const D = bswapRule(DK);
const civ = (c) => c.c || [];
const nat = { c: { t: "クリーチャー", c: ["自然"] } }, tama = { c: { t: "タマシード", c: ["自然"] } }, fire = { c: { t: "クリーチャー", c: ["火"] } };
eq("自然2つでは使えない", bswapCondOk(D, [nat, fire, tama], civ), false);
eq("自然3つ（タマシードも数える）で使える", bswapCondOk(D, [nat, nat, tama], civ), true);
eq("条件のない置換はいつも使える", bswapCondOk(J, [], civ), true);

// 5. ログの文・ロケットマンの手順
eq("ログ：ジャシン帝", bswapText(J, "《アビスガルド＝ジャシン帝》", "相手の《ボルシャック・ドラゴン》"), "《アビスガルド＝ジャシン帝》の効果：バトルするかわりに、相手の《ボルシャック・ドラゴン》を深淵送り");
eq("ログ：リュウセイ", bswapText(bswapRule(RS), "《A》", "《B》"), "《A》の効果：バトルするかわりに、《B》を手札に戻す、《A》をアンタップ");
eq("ロケットマン：自分のクリーチャーを1体選んで手札へ（必ず）", bswapOwnSteps(bswapRule(RM)).map((y) => `${y.from}>${y.to}:${y.n}:${y.may}`).join(), "battle>hand:1:false");

// 6. ジャシン帝がシールドをブレイクした時：出したアビスはそのターン相手プレイヤーを攻撃でき、ターンの終わりに山札の下へ（印 abyss）
const brk = effectsOf(JG, "brk");
eq("ブレイクした時：墓地からコスト5以下のアビスを出してもよい", brk.steps.map((y) => `${y.k}:${y.from}>${y.to}:${y.may}:${y.f && y.f.max}:${y.f && y.f.word}`).join(), "pick:grave>battle:true:5:アビス");
eq("ブレイクした時：出したアビスに印 abyss", brk.steps[0].mark, "abyss");
eq("ブレイクした時：覚えておくだけの効果（grant）は残さない", brk.steps.some((y) => y.k === "grant"), false);
const ai = effectsOf(card("愛の終淵 ジャシン帝"), "creature");
eq("愛の終淵 ジャシン帝：出したジャシンに印 abyss", ai.steps.filter((y) => y.mark === "abyss").length, 1);
const bh = effectsOf(card("～墓碑に刻まれし魔弾の名～"), "attack");
eq("墓碑に刻まれし魔弾の名：出したクリーチャーに印 abyss", bh.steps.filter((y) => y.mark === "abyss").length, 1);
const nv = s1Watchers(card("深淵女帝 アビスヘル＝ナーヴィ")).find((d) => d.ev === "disc");
eq("アビスヘル＝ナーヴィ：出したアビスに印 abyss", !!nv && nv.steps.some((y) => y.mark === "abyss"), true);
eq("ほかの grant はそのまま", abyssRushMark([{ k: "pick", from: "grave", to: "battle" }, { k: "grant", target: "last", text: "このターン、そのクリーチャーはパワー+2000" }]).length, 2);
eq("出す手順のあとでなければそのまま", abyssRushMark([{ k: "grant", target: "last", text: "このターン、それは相手プレイヤーを攻撃でき、このターンの終わりに山札の下に置かれる" }]).length, 1);

console.log(ng ? `NG ${ng}件` : "ALL OK");
process.exit(ng ? 1 : 0);
