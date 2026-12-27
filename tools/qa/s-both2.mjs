// 12-27：「1つ選ぶ。〜があれば、両方選んでもよい」の全カード：条件を満たさない時は1つ、満たす時は両方
import { effectsOf } from "../../src/effects.js";
import { findCard } from "../cpu-cards.mjs";
const J = "解体人形ジェニー", F = "予言者クルト", AH = "アクア・ハルカス", CR = "コッコ・ルピア", GR = "青銅の鎧";
const T = [
  ["アルカディア・スパーク", ["ウルの天宝"]], ["グランメゾン・ドゥ・メイ様の日常", ["ドリーム・メイト"]], ["デーモン・スパーク", [F, J]], ["フェアリーの闇の子祭", [J, GR]], ["怨念スクラッパー", [J, CR]],
  ["ヘブンズ・ダブルテイル", ["真邪連結 バウ・M・ロマイオン"]], ["ボルメテウス・ホワイト・フレア", ["ボルメテウス・ホワイト・ドラゴン"]],
  ...["カッキー＆ケッシー", "ドンドン＆パンパン", "ナグール＆カブール", "ボッカン＆ドックン", "マクノカ＆ヌクノカ"].map((n) => ["一極両得 " + n, ["EXILE"]]),
  ["剥楯!月光MAX", [F, J]], ["得波!ウェイブMAX", [AH, GR]], ["殴厳!暴拳MAX", [F, GR]], ["滅砕!鬼札MAX", [J, CR]], ["罪恐!零MAX", [AH, J]], ["護天!銀河MAX", [F, AH]], ["轟壊!切札MAX", [CR, GR]], ["選伐!美孔麗MAX", [AH, CR]], ["邪狩!不死樹MAX", [J, GR]], ["閃勇!ボンバーMAX", [F, CR]],
  ...["BAGOOON ミサイル", "キラー・ドライブ", "タイガー・ヴァーム", "メルニア・エマージェンシー", "矛盾のスカイソード"].map((n) => ["爆熱 " + n, ["～邪眼帝～"]]),
  ...["イントゥ・ザ・ワイルド", "エナジー・スパイラル", "ガブラ・ハンド", "デス＆リバース", "メガバースト", "レーザー・ネット"].map((n) => ["爆進" + n, [{ n: "超竜バジュラ", under: ["ボルシャック・ドラゴン"] }]]),
  ["襲来、鬼札王国!", "sh"], ["邪閃光", ["アビスベル＝ジャシン帝"]], ["魔弾 マッド・ゲンド・チェスター", ["真邪連結 バウ・M・ロマイオン"]], ["龍幻のトラップ・スパーク", ["ボルシャック・ドラゴン"]],
];
const find = (o, d = 0) => { if (!o || typeof o !== "object" || d > 8) return null; if (o.k === "modes" && o.alt) return o; for (const v of Object.values(o)) { const r = find(v, d + 1); if (r) return r; } return null; };
const cards = Object.fromEntries([["EXILE", "チーム・エグザイル 〜カツドンと仲間たち〜"], ["ドリーム・メイト", "Disカブトワ"]]);
export default T.flatMap(([n, bt], i) => {
  const m = find(effectsOf(findCard(n), "spell")), key = (o) => String(o.text).normalize("NFKC").replace(/\+.*$/, "").replace(/^(?=コスト8以下のクリーチャーを1体、自分の墓地)コスト8以下のクリーチャーを/, "").slice(0, 14), pick = m ? m.options.slice(0, 2).map(key).join("+") : "", NM = n;
  const sel = (a) => { const l = a.L.find((x) => String(x).startsWith("選択：")) || a.L.join("\n").split("\n").find((x) => x.includes("選択：")) || ""; return l.includes(" ／ ") ? 2 : l ? 1 : 0; };
  const mk = (battle, k) => ({ q: 400 + i, t: `${n}：${k === 2 ? "満たす時は両方" : "満たさない時は1つ"}`, A: { ...(battle === "sh" ? { shield: 3 } : { battle }), hand: [n], grave: [J, "フェアリー・ライフ"], mana: [CR, GR, J] }, B: { ...(battle === "sh" ? { shield: 3 } : {}), battle: [GR, F], hand: 2, mana: 3 }, go: ["spell " + NM], a: [pick, "=相:青銅"], end: (a) => sel(a) === k });
  if (!pick) throw new Error("両方の読み取りがない：" + n);
  return [mk([], 1), mk(bt === "sh" ? bt : bt.map((x) => (typeof x === "string" && cards[x]) || x), 2)];
});
