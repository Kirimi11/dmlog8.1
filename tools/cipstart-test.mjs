// 「このクリーチャーが出た時」で始まる能力を持つか（src/fx/cipstart.js）。公式Q&A（public/qa.json）のとおりか
import fs from "node:fs";
import { cipStart, nioCpuPick } from "../src/fx/cipstart.js";
const T = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const e = (n) => { const t = T[n] || T[Object.keys(T).find((k) => k.startsWith(n))]; if (!t) throw new Error("カードがない：" + n); return t[0]; };
let ng = 0; const ok = (c, m) => { if (!c) ng++, console.log("NG " + m); };
const yes = ["天災 デドダム", "禁断英雄 モモキングダムX", "龍の極限 ドギラゴールデン", "深淵の侵鈴 リリン＝リリンカーン", "隠れ潜む者 シードラン", "歌舞音愛 ヒメカット", "王道ダチ キャンベロ", "アクア・ハルク", "二刀龍覇 グレンモルト「王」", "撃髄医 スパイナー", "Disグラークラ"];
const no = ["疾駆竜 ボルシャック・アッシュ・レイダー", "新星姫 マルシアス", "黒神龍スカルシューム", "ボルシャック・デュアルショック", "振回転の超人", "断影龍 ユスティーツァ", "蒼き団長 ドギラゴン剣", "ウマキン☆プロジェクト", "水雲の聖沌 5u170n", "吹貴ゼツ", "べんちゃん", "Eineのマイク", "MAX-Gジョラゴン", "いきのこりのキノコ"];
yes.forEach((n) => ok(cipStart(e(n)), `${n}：持つ`)); no.forEach((n) => ok(!cipStart(e(n)), `${n}：ふつうに出す時は持たない`));
ok(cipStart(e("水雲の聖沌 5u170n"), { p: true }) && !cipStart(e("水雲の聖沌 5u170n"), { s: true }), "S・トリガー・プラスの条件を満たした時だけ（公式Q&A 44197）");
ok(cipStart(e("べんちゃん"), { s: true }) && !cipStart(e("べんちゃん"), { p: true }), "スーパー・S・トリガーの条件を満たした時だけ（44197の類似例）");
ok(cipStart(e("吹貴ゼツ"), { od: ["光"] }) && !cipStart(e("吹貴ゼツ"), { od: [] }), "O・ドライブを払った時だけ（公式Q&A 49404）");
ok(nioCpuPick([3, 7, 5]) === 1 && nioCpuPick([0]) === 0 && nioCpuPick([]) === -1, "CPU：いちばんコストの大きいもの");
console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
