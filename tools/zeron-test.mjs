// 担当 zeron：《零龍》の「離れない」と、破壊の儀の数え方のテスト（node tools/zeron-test.mjs）
// ①零龍はパワーが0以下の間離れない（パワーが1以上なら離れる）。零無がバトルゾーンにあれば、零龍カードは離れない
// ②フォーエバー・オカルトの代わりのコスト（クリーチャーを3体破壊）は読める。離れないクリーチャーは候補から外す（SoloPlay.jsx の cantLeave）
// ③破壊の儀：GRクリーチャー・サイキックが破壊されて超GR・超次元に戻ったのも「破壊された」と数える。マナに置く置換などは数えない
import fs from "fs";
import { zeronStay, muOf, destroyedIds, isZeronCard, pow0Stay, zeronGuard, desKey, addDes, desCount } from "../src/fx/zeron.js";
import { altCostE } from "../src/fx/e.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = db.find((x) => x.n === n); const t = [].concat(tx[n] || []); return { ...c, e: t[0], b: (c.b || []).map((f, i) => ({ ...f, e: t[i + 1] })) }; };
const zr = card("零龍"), zm = card("滅亡の起源 零無"), ht = card("破壊の儀"), fo = card("煉獄の悪魔龍 フォーエバー・オカルト"), bol = card("ボルシャック・ドラゴン");
// 1. 零龍
eq("零龍：パワーが0以下の間離れず を読む", pow0Stay(zr), true);
eq("零龍は零龍カード・儀も零龍カード", [isZeronCard(zr), isZeronCard(zm), isZeronCard(ht), isZeronCard(bol)], [true, true, true, false]);
eq("零無：零龍カードは離れない を読む", [zeronGuard(zm), zeronGuard(zr)], [true, false]);
eq("零龍（パワー0）は離れない", !!zeronStay(zr, 0, false), true);
eq("零龍（パワー-1000）も離れない", !!zeronStay(zr, -1000, false), true);
eq("零龍（パワー3000）は離れる（ゲームに負ける）", zeronStay(zr, 3000, false), "");
eq("零無があれば儀（零龍星雲）は離れない", !!zeronStay(ht, undefined, muOf([zm])), true);
eq("零無がなければ儀は離れる", zeronStay(ht, undefined, muOf([zr, bol])), "");
eq("ふつうのクリーチャーは離れる", zeronStay(bol, 0, true), "");
// 2. フォーエバー・オカルトの代わりのコスト
const ae = altCostE(fo);
eq("フォーエバー・オカルト：クリーチャーを3体破壊して召喚", ae && [ae.kind, ae.n, ae.spell], ["destroy", 3, false]);
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
eq("代わりのコストの候補から離れないクリーチャーを外す", /const myCr = [^\n]*!cantLeave\(st, b\)/.test(src), true);
eq("place で零龍を残す", /zeronStay\(s\.cards\[id\]\.c, 0, true\) \? cantLeave\(s, id\)/.test(src), true);
eq("S-MAXの置換でも離れないカードは選べない", /const ups = upPool\(s0, cantLeave\)/.test(src), true); // 選び方は src/upCards.js（tools/oniend-test.mjs）
// 3. 破壊の儀の数え方
const isCr = (c) => /クリーチャー/.test(c.t || "");
const C = (n) => ({ n, c: { n, t: n === "オーラ" ? "オーラ" : n === "GR" ? "GRクリーチャー" : n === "サイキ" ? "サイキック・クリーチャー" : "クリーチャー" } });
const prev = { z: { battle: ["a", "g", "p", "m", "o"], grave: [] }, cards: { a: C("A"), g: C("GR"), p: C("サイキ"), m: C("M"), o: C("オーラ") } };
const n = { z: { battle: [], grave: ["a", "o"], gr: ["g"], hyper: ["p"], mana: ["m"] }, cards: prev.cards, desGo: ["g", "p"] };
eq("墓地・GR・サイキックは破壊、マナに置く置換とオーラは数えない", destroyedIds(prev, n, isCr), ["a", "g", "p"]);
eq("desGo がなければ前と同じ（墓地だけ）", destroyedIds(prev, { ...n, desGo: undefined }, isCr), ["a"]);
eq("GRの行き先を変えたら破壊として覚える（place）", /if \(from === "battle" && to === "grave" && isCreature\(s\.cards\[id\]\.c\)\) s\.desGo = /.test(src), true);
eq("破壊の儀の数は destroyedIds で数える", /const desIds = destroyedIds\(prev, n, isCreature\)/.test(src), true);
// 4. 対戦：相手のクリーチャーが破壊された分も破壊の儀に数える（「クリーチャーが破壊された時」はお互いのクリーチャー）
eq("破壊の儀の文は「自分の」と書いていない", /^クリーチャーが破壊された時、このターン中、他に2体以上破壊されていたら/.test(ht.e), true);
const k1 = desKey(3, true, "opp"), k2 = desKey(3, true, "me");
eq("対戦では自分と相手のターンを分ける", [k1, k2, desKey(3, false)], ["3:opp", "3:me", "3"]);
let own = addDes(null, k1, 1), opp = addDes(null, k1, 2);
eq("自分1体＋相手2体（GR込み）で3体", desCount(own, opp, k1), 3);
eq("ターンが変わったら数えなおす", [desCount(own, opp, k2), addDes(opp, k2, 1).n], [0, 1]);
eq("相手が戻したら減らす（0より小さくしない）", [addDes(opp, k1, -1).n, addDes(opp, k1, -5).n], [1, 0]);
eq("盤面の送りに dk（破壊された数の合計）を入れる", /dk: st\.desN \|\| 0/.test(src), true);
eq("相手の dk の増えた分を数える", /\(r\.opp\.dk \|\| 0\) - \(prevSnap\.dk \|\| 0\)/.test(src), true);
eq("自分の破壊でも相手の分を足す", /desCount\(n\.desV, oppDesRef\.current, dKey\) >= 3/.test(src), true);
console.log(ng ? `NG ${ng}` : "ALL OK");
if (ng) process.exit(1);
