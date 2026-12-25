// 担当 frev：革命チェンジ・ファイナル革命（ドギラゴン悪・ドギラゴン逆など）とスレイヤーのテスト：node tools/finalrev-test.mjs
import { cipStart } from "../src/fx/cipstart.js";
import fs from "node:fs";
const E = await import(new URL("../src/effects.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const cards = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const arr = Array.isArray(cards) ? cards : Object.values(cards);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const card = (n) => { const x = arr.find((y) => y.n === n) || {}; return { ...x, n, t: x.t || "クリーチャー", e: (texts[n] || [""])[0] }; };
const steps = (n, m) => ((E.effectsOf(card(n), m) || {}).steps || []);

// ① 紅き団長 ドギラゴン悪
const aku = "紅き団長 ドギラゴン悪";
const fr = E.effectsOf(card(aku), "frev");
ok(fr && !fr.ext && fr.steps.map((x) => x.k).join(",") === "top,pick", "ドギラゴン悪：ファイナル革命は「山札の上から2枚を墓地」→「墓地から出す」");
ok(fr.steps[1].from === "grave" && fr.steps[1].to === "battle" && fr.steps[1].f.multi && fr.steps[1].f.max === 7, "ドギラゴン悪：墓地からコスト7以下の多色クリーチャー");
const ew = E.enterWatchers(card(aku));
ok(ew.length === 1 && ew[0].once && ew[0].f.multi, "ドギラゴン悪：各ターンに1度、自分の多色クリーチャーが出た時");
ok(ew[0].steps.length === 1 && ew[0].steps[0].k === "oact" && ew[0].steps[0].to === "battle" && ew[0].steps[0].may, "ドギラゴン悪：相手のクリーチャーを選んでバトル（「そうしたら、」があっても読む。前は相手への効果で省略）");
ok(JSON.stringify(steps("ドギラH装備【大剣】vs.獄焔蛸", "frev").map((x) => x.k)) === JSON.stringify(["top", "pick"]), "ドギラH装備【大剣】も同じ");
ok(E.enterWatchers(card("ドギラH装備【大剣】vs.獄焔蛸"))[0].steps[0].to === "battle", "ドギラH装備【大剣】のバトルも読む");

// ② 烈しき切札 ドギラゴン逆
const gyaku = "烈しき切札 ドギラゴン逆";
const fg = E.effectsOf(card(gyaku), "frev");
ok(fg && fg.ext, "ドギラゴン逆：極限ファイナル革命（革命チェンジ以外で出ても使う）");
ok(fg.steps.length === 2 && fg.steps[0].k === "nolose" && fg.steps[0].until === "next", "ドギラゴン逆：次の自分のターンのはじめまで負けない");
ok(fg.steps[1].k === "oppstay" && fg.steps[1].until === "mystart", "ドギラゴン逆：相手のカードの効果では離れない（前は相手への効果で、相手の画面に手で処理を頼んでいた）");
ok(!fg.steps.some((x) => x.k === "opp" || x.k === "manual"), "ドギラゴン逆：手で処理の手順が残らない");
const ge = steps(gyaku, "end");
ok(ge[0].k === "top" && ge[0].n === 2 && ge[0].to === "mana" && ge[0].may, "ドギラゴン逆：ターンの終わりに山札の上から2枚をマナへ（任意）");
ok(ge[1].k === "pick" && ge[1].from === "hand" && ge[1].from2 === "mana" && ge[1].n === 2 && ge[1].sumMax === 7 && ge[1].to === "battle", "ドギラゴン逆：手札かマナから合計コスト7以下を2体まで出す");
ok(E.keywordsOf(card(gyaku)).has("マッハファイター") && E.keywordsOf(card(gyaku)).has("ブロッカー"), "ドギラゴン逆：マッハファイター・ブロッカー");

// ③ スレイヤー（前はただの「スレイヤー」を読まず、バトルで働かなかった）
ok(E.keywordsOf(card("ギガジール")).has("スレイヤー"), "ギガジールのスレイヤーを読む");
ok(E.keywordsOf({ e: "スレイヤー（このクリーチャーがバトルする時、バトルの後、相手のクリーチャーを破壊する）" }).has("スレイヤー"), "説明つきのスレイヤーも読む");
ok(E.keywordsOf({ e: "自然スレイヤー" }).has("自然スレイヤー") && !E.keywordsOf({ e: "自然スレイヤー" }).has("スレイヤー"), "文明スレイヤーは文明つきのまま");
ok(!E.keywordsOf({ e: "スレイヤーを持つクリーチャーを1体選ぶ" }).has("スレイヤー"), "文の途中の「スレイヤー」は能力にしない");

// ④ ほかのファイナル革命
ok(JSON.stringify(steps("時の法皇 ミラダンテXII", "frev")) === JSON.stringify([{ k: "restrict", who: "opp", until: "oppend", text: "次の相手のターンの終わりまで、相手はコスト7以下のクリーチャーを召喚できない" }]), "ミラダンテXII：「次の、相手のターン」も読む");
const pc = steps("百族の団長 プチョヘンザ斧", "frev");
ok(pc.length === 1 && pc[0].k === "oact" && pc[0].to === "mana" && pc[0].f.dyn && pc[0].f.dyn.srcPower, "プチョヘンザ斧：パワーが小さい相手のクリーチャーをすべてマナへ");
ok(steps("完璧団長 オーパーツ銃", "frev")[0].k === "declare", "オーパーツ銃：数字の宣言");
const allFr = Object.keys(texts).filter((k) => texts[k].some((s) => /ファイナル革命/.test(s)));
const bad = allFr.filter((k) => { const r = E.effectsOf(card(k), "frev"); return !r || !r.steps.length || r.steps.some((x) => x.k === "manual" || (x.k === "opp" && !/その数字/.test(x.text || ""))); });
ok(allFr.length >= 15 && !bad.length, `ファイナル革命のカード（${allFr.length}枚）はすべて手順に読める${bad.length ? "：" + bad.join("・") : ""}`);
ok(!E.effectsOf(card("蒼き団長 ドギラゴン剣"), "frev").ext && E.effectsOf(card("龍の極限 ドギラゴールデン"), "frev").ext, "極限かどうか（ドギラゴン剣はふつう、ドギラゴールデンは極限）");

// ⑤ SoloPlay.jsx に組み込まれているか
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/STAT_CACHE\.delete\(n\);[^\n]*担当 frev/.test(src), "change：動かしている途中の常在効果の計算を残さない（革命チェンジ後の攻撃のパワーが送れず「バトルは手で処理」になっていた）");
ok(/case "oppstay":/.test(src) && /oppStay: true/.test(src), "oppstay：解決時にいる自分のクリーチャーに「相手のカードの効果では離れない」");
ok(/!o\.bl && \(o\.oppEff \|\| \(vs && \(oppFxRef\.current/.test(src), "place：相手の効果の時だけ残る（バトルに負けた破壊 bl は防げない）");
ok(/const myKept = myDies && !myLoss && oppStayOf\(s0, myId\)/.test(src), "vsBattle：スレイヤーだけの破壊は、離れない効果で防ぐ（守る側）");
ok(/const keptSl = !!\(m\.atkDies && m\.atkSl && wid && oppStayOf\(live\.current, wid\)\)/.test(src), "atkres：スレイヤーだけの破壊は、離れない効果で防ぐ（攻撃側）");
ok(/const meSl = meSl0 && !oppStayOf\(s0, fx\.src\)/.test(src) && /スレイヤー：バトルした/.test(src), "効果のバトル（ドギラゴン悪など）でもスレイヤーが働く");
ok(/cipStart\(faceOf\(/.test(src) && cipStart("極限ファイナル革命：このクリーチャーが出た時、カードを1枚引く。"), "地封龍 ギャイア：極限ファイナル革命も「このクリーチャーが出た時」で始まる能力（Q&A 3075）");
ok(/const why = qa4RevWhy\(live\.current, h\)/.test(src), "革命チェンジが失敗した時もログに残す");
ok(/if \(via \? r\.ext : !r\.ext\) return \[\];/.test(src), "ファイナル革命は革命チェンジで出た時、極限は出た時");
ok(/const frE = opt\.auto && mode === "creature" && to === "battle"/.test(src), "召喚して出た時も極限ファイナル革命が誘発する（前は革命チェンジで出た時だけ）");
ok(/\[deckLeft, vsTurn, st\.deck0, vs \? st\.turn : 0\]/.test(src), "対戦：自分のターンが進んだ時も山札0枚を確かめる（負けない効果が切れたら負け）");

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
