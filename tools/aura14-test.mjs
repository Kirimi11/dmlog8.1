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
// 続き14：エクスプロード・カタストロフィー・ブラックダイヤ・パニック！・Dの寺院 タブラサ・チャンタラム
const ex = E.eqBwinWatchers({ ...card("エクスプロード・カタストロフィー") })[0].steps.find((y) => y.k === "oact" && y.who === "opp");
ok(ex && ex.special === "h3" && ex.loserName && ex.steps.length === 4 && ex.steps.every((y) => y.k === "all" && y.to === "deck" && y.bottom), "エクスプロード：相手が負けたクリーチャーと同じ名前のカードを4つのゾーンから山札の下へ（相手の画面で）");
ok(/a\.special === "h3" && a\.loserName\)[\s\S]{0,200}bwinDiffRef\.current\.ln/.test(src) && /ln: m\.mine/.test(src), "負けたクリーチャーの名前を覚えて相手に送る");
const bd = (E.effectsOf(card("ブラックダイヤ・パニック！"), "spell") || {}).steps || [];
ok(bd[0] && bd[0].k === "modes" && bd[0].options.length === 3 && bd[0].options[2].steps[0].names.length === 3, "ブラックダイヤ・パニック！：1〜3体を選んでゲーム外から出す");
const tb = E.enterWatchers({ ...card("Dの寺院 タブラサ・チャンタラム"), t: "D2フィールド" })[0];
ok(tb && tb.steps[0].k === "dsw" && tb.steps[1].k === "tapall" && tb.steps[1].downOnly && tb.steps[1].ifPrev, "タブラサ：ゼニスが出た時、Dスイッチしたら裏向きのマナをアンタップ");
// 続き14：ガイアールの伝説（龍魂解放）
const ga = { ...card("ガイアールの伝説"), t: "ドラグハート・タマシード" };
const gw = E.enterWatchers(ga)[0];
ok(gw && gw.steps[0].c.bmSum && gw.steps[0].c.bmSum.n === 10 && gw.steps[1].k === "flipself" && gw.steps[1].soul && gw.steps[2].k === "crossto" && gw.steps[2].nameHas === "モルト", "ガイアール：合計10以上ならウエポン側に裏返し、モルトに装備");
ok(E.flipName(ga, "up") === "伝説龍剣 ガイLEGEND", "龍魂解放後の面");
ok(/!x\.soul && \/龍魂解放以外の方法で裏返されない\//.test(src), "龍魂解放以外では裏返らない");
ok(/このクリーチャーが進化する時、このカードをクロスギア側に裏返し、その進化クリーチャーにクロスする[\s\S]{0,600}cross: id/.test(src), "魔導獣イノセント：進化する時、下に重ねずクロスギア側に裏返してクロス");
// 続き14：そのクリーチャーになる（アカシック・パラレル・謎の存在 メモッタ）
const ak = (E.effectsOf(card("アカシック・パラレル"), "creature") || {}).steps || [];
ok(ak[0] && ak[0].k === "oact" && ak[0].to === "none" && ak[1] && ak[1].k === "become" && ak[1].until === "oppend", "アカシック・パラレル：選んだ相手のクリーチャーに次の相手のターンの終わりまでなる");
const me = (E.effectsOf(card("謎の存在 メモッタ"), "creature") || {}).steps || [];
ok(me[1] && me[1].k === "become" && me[1].etb && me[1].until === "turn" && me[0].may, "謎の存在 メモッタ：選んだクリーチャーとして出る（その出た時も）");
ok(/const expireCopies = [\s\S]{0,400}c\.cp\.until === "oppend"/.test(src) && (src.match(/expireCopies\(s, "(?:start|end)"\)/g) || []).length === 4 && /from === "battle" && to !== "battle" && c\.cp\)/.test(src), "期限・離れた時に元のカードに戻る");
// 続き14：Q.Q.QX.・極楽轟破5.S.トラップ（横向き）
const S4 = await import(new URL("../src/fx/s4.js", import.meta.url).href);
const qb = S4.s4BreakTo(card("Q.Q.QX.／終葬 5.S.D."));
ok(qb && qb.to === "deck" && qb.pos === 3 && qb.sw, "Q.Q.QX.：ブレイクしたシールドは相手の山札の上から4枚目に横向き");
ok(/a\.bto && a\.bto\.pos != null\)[\s\S]{0,700}splice\(Math\.min\(a\.bto\.pos/.test(src) && /n\.cards\[id\]\.sw && prev\.z\.deck\.includes\(id\)[\s\S]{0,500}k: "win", win: false/.test(src), "受け手：4枚目に刺し、横向きのカードを手札に加えたら負け");
ok((src.match(/swOff\(s, shuffle\(/g) || []).length >= 10, "シャッフルしたら横向きは戻る");
const gk = (E.effectsOf(card("極楽轟破5.S.トラップ"), "spell") || {}).steps || [];
const gq = gk.find((y) => y.k === "oact" && y.who === "opp");
ok(gq && gq.special === "h3" && gq.steps[0].k === "decksw" && gq.steps[0].pos === 3, "極楽轟破：相手の山札の上から4枚目を横向きに（相手の画面で）");
const grq = (E.effectsOf(card("G.R.QX."), "attack") || {}).steps || [];
ok(grq[0] && grq[0].steps[0].k === "decksw" && grq[0].steps[0].zone === "gr", "G.R.QX.：攻撃する時、相手の超GRの4枚目を横向きに");
const gre = (E.effectsOf(card("G.R.QX."), "end") || {}).steps || [];
ok(gre[0] && gre[0].k === "modes" && gre[0].options.length === 3 && gre[0].options[1].steps[0].steps[0].k === "zonetop", "G.R.QX.：ターンの終わりに相手の山札か超GRの上をマナへ");
ok(/prev\.cards\[id\]\.sw && !n\.z\.gr\.includes\(id\)/.test(src), "横向きのカードが超GRを離れたら負け");
// 続き14：獣軍隊 フォック・秘王邪伏 メモッタ
const fo = (E.effectsOf(card("獣軍隊 フォック"), "creature") || {}).steps || [];
ok(fo[0] && fo[0].k === "raceadd" && fo[0].race === "ゲリラ・コマンド" && fo[0].until === "turn", "フォック：このターン、種族にゲリラ・コマンドを追加");
const hm = (E.effectsOf(card("秘王邪伏 メモッタ"), "creature") || {}).steps || [];
ok(hm[0] && hm[0].k === "top" && hm[0].up && hm[0].to === "shield" && hm[1] && hm[1].k === "memotta", "秘王邪伏 メモッタ：表向きでシールド化して、クリーチャーならそれになる");
ok(/case "memotta": \{[\s\S]{0,1200}memoSh: sh/.test(src) && /bc\.memoSh != null && prev\.z\.shield\.includes\(bc\.memoSh\)/.test(src), "シールド化したシールドが離れたら手札に戻す");
// 続き14：模倣の炎・ゲーム外からランダム（ライオネル・クローネ・ネロ・グリフィス・ルドルフ）
const ec = (E.effectsOf(card("模倣の炎 ボルメテウス・エコー"), "creature") || {}).steps || [];
ok(ec[1] && ec[1].options[1].steps[0].k === "become" && ec[1].options[1].steps[0].needSel, "模倣の炎：クリーチャーならそのクリーチャーになる（選んだカードの名前を受け取る）");
const H2 = await import(new URL("../src/fx/handes2.js", import.meta.url).href);
ok(H2.h2NeedLast(ec, 0), "模倣の炎：見ないで選んだ手札の名前が要るので、自分で選ぶ形にする");
const li = (E.effectsOf(card("「獅福」の頂 ライオネル・クローネ"), "creature") || {}).steps || [];
ok(li[0] && li[0].op === "outsideRnd" && li[0].n === 3 && li[0].to === "shield", "ライオネル・クローネ：ゲーム外からランダムに3枚シールド化");
const ne = E.leaveWatchers(card("魔光大帝ネロ・グリフィス・ルドルフ")).find((d) => d.steps.some((y) => y.op === "outsideSearch"));
ok(ne && !ne.steps.some((y) => y.k === "manual"), "ネロ・グリフィス・ルドルフ：ナイト呪文を探索して唱え、ゲームから除外");
// 続き14：アクア・パリン・デジロン
const ap = (E.effectsOf(card("アクア・パリン"), "creature") || {}).steps || [];
ok(ap[0] && ap[0].k === "polyall" && ap[0].rarity === "SR", "アクア・パリン：ランダムなスーパーレアのクリーチャーに変身");
ok(/case "polyset": \{/.test(src) && /k: "polyset", names/.test(src), "相手のクリーチャーは相手の画面で変身");
const dj2 = (E.effectsOf(card("デジロン"), "block") || {}).steps || [];
ok(dj2[0] && dj2[0].to === "battle" && dj2[0].tap && dj2[0].f.kw === "ブロッカー" && dj2[1] && dj2[1].k === "blkswap" && dj2[1].ifPrev, "デジロン：手札のブロッカーをタップして置き、かわりにバトルさせる");
ok(/const bid = \(live\.current\.oppAtk && live\.current\.oppAtk\.blocked\) \|\| id/.test(src), "ブロックした時の効果のあと、いまブロックしているクリーチャーでバトル");
// 続き14：無法秘伝 悪・即・斬
const A4 = await import(new URL("../src/fx/a4.js", import.meta.url).href);
const ak2 = (E.effectsOf(card("無法秘伝 悪・即・斬"), "spell") || {}).steps || [];
ok(ak2[1] && ak2[1].vsGod === true && ak2[2] && ak2[2].vsGod === false && ak2[2].firstOnly, "悪・即・斬：ゴッド相手・ゴッド以外（はじめて）に勝った時にアンタップ");
const tw = { turn: 3, cards: { 1: { n: "x" } }, tw4: [{ t: 3, on: "bwin", who: "moved", ids: [1], vsGod: true, steps: [], src: 9, name: "a" }, { t: 3, on: "bwin", who: "moved", ids: [1], vsGod: false, firstOnly: true, steps: [], src: 9, name: "b" }] };
ok(A4.twA4(tw, "bwin", 1, null, { godLoser: true }).length === 1 && A4.twA4(tw, "bwin", 1, null, { godLoser: false, firstNonGod: true }).length === 1 && A4.twA4(tw, "bwin", 1, null, { godLoser: false, firstNonGod: false }).length === 0, "負けたクリーチャーで分ける・2回目のゴッド以外は使わない");
const dl = (E.effectsOf(card("超電星クリスタル・ドライランサー"), "attack") || {}).steps || [];
ok(dl[1] && dl[1].k === "outevo" && dl[1].ifPrev && dl[1].name === "クリスタル・ツヴァイランサー" && dl[1].word === "リキッド・ピープル", "ドライランサー：メテオバーンしたら、他のリキッド・ピープルの上にゲーム外からツヴァイランサー");
ok(/case "outevo": \{[\s\S]{0,1200}stackEvo\(s, nid, \[t\]\)/.test(src), "outevo：ゲーム外のカードを進化として重ねる");
const mg = (E.effectsOf(card("MAX-Gジョラゴン"), "start") || {}).steps || [];
ok(mg.some((y) => y.k === "giveabil" && y.until === "oppend" && y.ig) && !mg.some((y) => y.k === "opp"), "MAX-Gジョラゴン：マナに置いたジョーカーズの能力をすべて与える");
ok(/G・G・G：山札の上の《\{st\.cards\[top\]\.n\}》を/.test(src) && /st\.z\.hand\.length <= 1 && st\.z\.deck\.length > 0 && !\(st\.atkN > 0\)/.test(src), "ガンデルン：手札1枚以下・攻撃の前に、山札の上をコストを支払って使う（カードのメニュー）");
const S3 = await import(new URL("../src/fx/s3.js", import.meta.url).href);
const gb = S3.s3BattleBuffs(card("ギャノバズガ・ドラゴン")); const gob = S3.s3BattleBuffs(card("ゴリオ・ブゴリ ＜バイラス・ゲイル.Star＞"));
ok(gb.length === 1 && gb[0].power === 3000 && gb[0].f && gob.length === 1 && gob[0].mult === 2, "バトルする時のパワー（ギャノバズガ +3000・ゴリオ・ブゴリ 2倍）");
const bz = E.selfReductions(card("ブリザド＝ザルド")).find((r) => r.k === "act"); const tw2 = E.selfReductions(card("トワイライトMk.1 Type ホーガン／「イチバンになってみせる！」")).find((r) => r.k === "act");
ok(bz && bz.max === 3 && bz.red === 2 && tw2 && tw2.act === "show" && tw2.f.word === "サイバー", "召喚する時の軽減（ブリザド 3枚まで捨てて2ずつ・トワイライト サイバーを見せて1ずつ）");
ok(/originTwo\(c\.c, pay\.mode\)/.test(src) && /act\.a\.max \? pay\.sel\.length >= act\.a\.max/.test(src), "オリジンのマナの数字2・選べる枚数の上限");
const tk = S3.s3BattleBuffs(card("帝哲人＜声出していけヨ！＞")); const sz = E.selfReductions(card("破戒のインガ シャンツァイ")).find((r) => r.k === "act");
ok(tk.length === 1 && tk[0].mult === 2 && sz && sz.min === 2 && sz.f.word === "ゴッド", "このターン2倍（帝哲人）・ゴッドを見せる軽減の下限2（シャンツァイ）");
ok(/isOrigin\(st\.cards\[m\]\.c, og\.w\) \? og\.n/.test(src) && /r\.a\.min > 1/.test(src), "ゴッド・ドラゴンのマナの数字・軽減の下限");
ok(/攻撃をブロックした時、バトルは行われない\/\.test/.test(src) && /攻撃がブロックされた場合、バトルは行われない\/\.test/.test(src), "ブロックしてもバトルしない（チーキ・クーレ・ピーカプ・リザード）");
ok(S7.s7Rules(card("爆革命 グレンモルト")).some((x) => x.k === "guard" && x.may) && /クリーチャーにバトルさせてもよい\/\) \|\| \[\]\)\[1\]/.test(src), "かわりにバトル（グレンモルト・ムーンベル シアン）");
if (fail) { console.log(`NG ${fail}`); process.exit(1); }
