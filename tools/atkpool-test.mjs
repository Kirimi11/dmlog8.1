// 担当 atkpool：攻撃する時に革命チェンジ・侵略で入れ替えた後、攻撃する時の効果の残りと「出た時」などの効果を好きな順番で処理する：
// node tools/atkpool-test.mjs
import fs from "node:fs";
import { atkWaitRepool } from "../src/strigOrder.js";
import { findCard } from "./cpu-cards.mjs";
const E = await import(new URL("../src/effects.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };

// ① 深淵俳聖 コトダマ＝ダーゼン（id 1）が攻撃し、atkwait で 完璧団長 オーパーツ銃（id 2）に革命チェンジした
const dz = E.effectsOf(findCard("深淵俳聖 コトダマ＝ダーゼン"), "attack");
ok(dz && dz.steps.length >= 2 && dz.steps[0].k === "top", "ダーゼン：攻撃する時の効果を読める（山札の上から1枚を墓地→墓地から実行）");
const fr = E.effectsOf(findCard("完璧団長 オーパーツ銃"), "frev");
ok(fr && fr.steps.length && !fr.ext, "オーパーツ銃：ファイナル革命（革命チェンジによって出た時）を読める");
ok(E.keywordsOf(findCard("完璧団長 オーパーツ銃")).has("ジャストダイバー"), "オーパーツ銃：ジャストダイバーを持つ");

const atkEff = { key: 10, name: "深淵俳聖 コトダマ＝ダーゼン", src: 1, kind: "attack", steps: [{ k: "atkwait", src: 1, aid: 1 }, ...dz.steps.map((x) => ({ ...x, src: 1 }))] };
const frEff = { key: 11, name: "完璧団長 オーパーツ銃", src: 2, kind: "frev", steps: fr.steps.map((x) => ({ ...x, src: 2 })) };
const cur = { ...atkEff, i: 0, wait: [frEff], sel: [], all: false };
const pool = atkWaitRepool(cur, { id: 2, oid: 1, sw: true }, 99);
ok(Array.isArray(pool) && pool.length === 2, "入れ替えた後：攻撃する時の効果の残りとファイナル革命の2つを待機に（順番を選ぶ画面になる）");
ok(pool && pool[0].key === 99 && pool[0].kind === "attack" && pool[0].steps.length === dz.steps.length && pool[0].steps[0].k === "top", "攻撃する時の効果は「先に宣言しますか？」を除いた残りの手順だけ");
ok(pool && pool[0].i === undefined && pool[0].wait === undefined, "待機に戻す効果には処理中の印（i・wait）を残さない");
ok(pool && pool[1] === frEff, "ファイナル革命はそのまま待機に");

// ② 宣言しなかった・入れ替わっていない：これまでどおり続きを処理する
ok(atkWaitRepool(cur, { id: 1, oid: 1 }, 99) === null, "宣言しなかった（攻撃中のクリーチャーが同じ）ときは、そのまま続きを処理");
ok(atkWaitRepool({ ...cur, wait: [] }, { id: 2, oid: 1, sw: true }, 99) === null, "入れ替わっても、ほかに待機している効果がなければそのまま続きを処理");
ok(atkWaitRepool({ ...cur, i: 1 }, { id: 2, oid: 1, sw: true }, 99) === null, "atkwait の手順でなければ何もしない");
ok(atkWaitRepool({ ...cur, steps: [cur.steps[0]] }, { id: 2, oid: 1, sw: true }, 99) === null, "攻撃する時の効果に残りの手順がなければ何もしない");
// 侵略（同じクリーチャーのまま上に重なる：s.atk.id が侵略したカードに変わる）でも同じ
ok(Array.isArray(atkWaitRepool(cur, { id: 3, oid: 1 }, 99)), "侵略で上に重ねたときも、出た時の効果と順番を選べる");

// ③ 画面の配線（SoloPlay.jsx）
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/onClick=\{\(\) => atkwaitGo\(\)\}/.test(src), "「先に宣言しますか？」の「処理する」は atkwaitGo を通る");
ok(/const atkwaitGo = \(\) => \{[\s\S]{0,400}atkWaitRepool\([\s\S]{0,300}nextWait\(pool\)/.test(src), "atkwaitGo：待機に戻したら nextWait（2つ以上なら順番を選ぶ）");
// ④ ジャストダイバー：宣言なしで出た時に効く。出た時の能力がトリガーしない（相手のキーナリー等：noCip）・能力が無視されているときは効かない
ok(/has\("ジャストダイバー"\)(?: \|\| jdGiven\(s, id\)\))? && !c\.noCip && !s4IgnoreBy\(id, "creature"\)\) c\.jd = true/.test(src), "ジャストダイバー：出た時の能力が無効のときは付かない（公式Q&A 40533・40534）");
const kn = findCard("終末縫合王 ザ＝キラー・キーナリー");
const S4 = await import(new URL("../src/fx/s4.js", import.meta.url).href);
ok(!!S4.s4CipLock(kn), "キーナリー：相手のクリーチャーの出た時の能力をトリガーさせない（noCip の元）");
// ⑤ Jの旅路：捨てたジョーカーズの「ジャストダイバー」も使う能力として選べる
const jt = E.effectsOf(findCard("ジョギラゴン＆ジョニー 〜Jの旅路〜"), "creature");
ok(jt && jt.steps.some((x) => x.k === "borrow"), "Jの旅路：捨てたジョーカーズの出た時の能力を使う（borrow）");
ok(/data-borrow-jd="1"/.test(src) && /bwAbs\(st\.cards\[id\]\.c(?:, x\.noFr)?\)\.length \|\| \(jdOk\(st\.cards\[id\]\.c\)/.test(src), "借りる能力の一覧にジャストダイバーも出る");
// ⑥ 至高の魂 アビスベル＝ジャシン帝：はじめてタップしたアビスをアンタップ → 革命チェンジで出るクリーチャーは元の向き（アンタップ）を引きつぐ
const jw = E.tapUntapWatchers(findCard("至高の魂 アビスベル＝ジャシン帝"));
ok(jw.length === 1 && jw[0].per === "src", "ジャシン帝：「各ターン、はじめて自分の、進化クリーチャーまたはアビス・クリーチャーをタップした時、それをアンタップする」を読める");
ok(/const atTap = !!s\.cards\[at\]\.tap;/.test(src) && /place\(s, h, "battle", \{ tap: atTap \}\);/.test(src), "革命チェンジ：出るクリーチャーは入れ替える前のクリーチャーの向きで出る");
ok(/const tp = !!s\.cards\[at\]\.tap; \/\/ 担当 atkpool/.test(src), "侵略：上に重ねたクリーチャーも下のクリーチャーの向きを引きつぐ");
console.log(fail ? `NG ${fail}` : "すべてOK");
process.exit(fail ? 1 : 0);
