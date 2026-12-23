// ソウル（H・M・E・K・W・B）：「(M)(M・ソウル)クリーチャー」を、文に「M・ソウル」の行があるクリーチャーだけにする
import { parseFilter, matchFilter, evoInfo, evoMatch, soulTok } from "../src/effects.js";
let ok = 0, ng = 0;
const t = (name, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) ok++; else { ng++; console.log("NG", name, JSON.stringify(got), "（ほしいのは", JSON.stringify(want), "）"); } };
const K = { n: "k", t: "クリーチャー", e: "K・ソウル\nブロッカー" }, W = { n: "w", t: "クリーチャー", e: "W・ソウル" }, N = { n: "n", t: "クリーチャー", e: "ブロッカー" };
t("2つのソウルをまとめる", soulTok("自分の(K)(K・ソウル)または(W)(W・ソウル)クリーチャー"), "自分の【SL-KW】クリーチャー");
t("と でつないでも", soulTok("他の(H)(H・ソウル)と(M)(M・ソウル)クリーチャー"), "他の【SL-HM】クリーチャー");
t("ソウルのないものはそのまま", soulTok("自分のクリーチャー"), "自分のクリーチャー");
const f = parseFilter("コスト5以下の【SL-E】クリーチャー");
t("フィルタ", f, { max: 5, type: "クリーチャー", soul: ["E"] });
t("Eソウルでないものは合わない", matchFilter(f, { ...K, k: "3" }), false);
t("Eソウルは合う", matchFilter(f, { n: "e", t: "クリーチャー", k: "3", e: "E・ソウル" }), true);
const ogre = evoInfo({ n: "大神砕オーガ", t: "進化クリーチャー", e: "進化−自分の(K)(K・ソウル)または(W)(W・ソウル)クリーチャー1体の上に置く。" });
t("大神砕オーガ：Kソウル", evoMatch(ogre, K), true);
t("大神砕オーガ：Wソウル", evoMatch(ogre, W), true);
t("大神砕オーガ：ソウルなしは進化元にできない", evoMatch(ogre, N), false);
console.log(`soul-test: OK ${ok} / NG ${ng}`);
if (ng) process.exit(1);
