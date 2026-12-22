// 続き14：オーラ（ΦΦΝ ユリアンラウド・時卍龍 ミラダゲンム）・スーパー龍解（龍魂城閣 レッドゥル）・ゴルドラン・ゴルギーニ
import fs from "node:fs";
const E = await import(new URL("../src/effects.js", import.meta.url).href);
const A = await import(new URL("../src/fx/aura.js", import.meta.url).href);
const S7 = await import(new URL("../src/fx/s7.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const cards = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const arr = Array.isArray(cards) ? cards : Object.values(cards);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const card = (n) => { const x = arr.find((y) => y.n === n) || {}; return { ...x, n, e: (texts[n] || [""])[0] }; };
const yu = A.auraTrig(card("ΦΦΝ ユリアンラウド"), "atkend");
ok(yu.length === 1 && yu[0].steps[0].k === "aurasplit", "ユリアンラウド：攻撃の終わりに aurasplit");
const mi = card("時卍龍 ミラダゲンム");
ok(A.auraAttachWatchers(mi).some((d) => d.scope === "move"), "ミラダゲンム：他のオーラを付けた時、付け替えてもよい");
const ml = A.auraTrig(mi, "leave");
ok(ml.length === 1 && ml[0].steps[0].to === "auraself" && ml[0].steps[0].may && ml[0].steps[0].f.word === "GR", "ミラダゲンム：離れた時、他のGRクリーチャーに付けてもよい");
ok(S7.s7Handled({ n: "x" }, "スーパー龍解:自分の《龍魂教会ホワイティ》《龍魂要塞ブルニカ》《龍魂宮殿ブラックロ》《龍魂遺跡グリーネ》がある時、このドラグハートとそれら1つずつを裏返しリンクさせる"), "スーパー龍解は手で処理と数えない");
ok(E.flipName(card("龍魂城閣 レッドゥル"), "up") === "極真龍魂 オール・オーバー・ザ・ワールド", "レッドゥル：スーパー龍解後の面");
const go = E.allyAtkWatchers(card("超天使 ゴルドラン・ゴルギーニ"))[0];
ok(go && go.steps.some((y) => y.k === "pick" && y.from === "shield" && y.to === "flipup" && y.ig) && !go.steps.some((y) => y.k === "manual"), "ゴルドラン：シールドが10以上なら好きな数を表向きに");
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/case "aurasplit": \{[\s\S]{0,700}auraGr\(\)[\s\S]{0,300}auraAttach\(\[g\], gr/.test(src), "aurasplit：他のオーラ1枚につきGR召喚して付ける");
ok(/x\.to === "auraself"\) \{[\s\S]{0,400}auraAttach\(\[g\], h/.test(src), "auraself：このオーラを選んだクリーチャーに付ける");
ok(/スーパー龍解\\s\*\[:：\]\\s\*自分の/.test(src), "スーパー龍解：そろったら覚醒リンクの見張りで裏返しリンク");
const a12 = fs.readFileSync(new URL("../src/fx/a12.js", import.meta.url), "utf8");
ok(/\(s0\.z\.shield \|\| \[\]\)\.includes\(id\) && s0\.cards\[id\]\.up/.test(a12), "a12rainbow：表向きにしたシールドの中から出す");
// 続き14：イミッシュ・イツァヤナ・STARSCREAM・原死殻と宙星始の決断
const it = (E.effectsOf(card("イミッシュ・イツァヤナ"), "attack") || {}).steps || [];
ok(it[0] && it[0].to === "sel" && it[0].f.word === "ミステリー・トーテム" && it[1] && it[1].k === "useetb" && it[1].all, "イツァヤナ：選んだトーテムそれぞれの出た時を使う");
const ss = (E.effectsOf(card("STARSCREAM -BOT MODE-"), "attacked") || {}).steps || [];
ok(ss[0] && ss[0].k === "flipself" && ss[0].may && ss[0].untap && ss[0].name === "STARSCREAM -ALT MODE-" && ss[1] && ss[1].ifPrev, "STARSCREAM：攻撃された時、裏返してアンタップしてもよい。そうしたら攻撃中止");
const EE = await import(new URL("../src/fx/e.js", import.meta.url).href);
const gs = card("原死殻と宙星始の決断");
ok(E.parseIf(EE.selfStrigCond(gs)).oppFreeCr === true && !JSON.stringify(E.effectsOf(gs, "spell").steps).includes("memo"), "原死殻と宙星始の決断：相手がタップせずに出していればS・トリガー（唱えた時の手順にはしない）");
if (fail) { console.log(`NG ${fail}`); process.exit(1); }
