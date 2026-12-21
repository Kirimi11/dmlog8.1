// 担当 askmemo：「条件を聞く」「覚えておくだけ」を盤面で確かめる条件・記録する制限に置きかえるテスト（node tools/askmemo-test.mjs）
// ①読み取り：ask の文 → 条件（amCond）・覚えておく文 → restrict（fixAM）・実際のカードで ask が残らない
// ②確かめ方：amOk（かつ・または・合計・相手の盤面が空・すべてタップ・このクリーチャーだけ・クリーチャーの数とシールドの数）
import fs from "fs";
import { effectsOf } from "../src/effects.js";
import { amCond, amOk, fixAM, dlyDue, dlyRest } from "../src/fx/askmemo.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const db = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url)));
const tx = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url)));
const card = (n) => { const c = structuredClone(db.find((x) => x.n === n)); const t = tx[n]; [c, ...(c.b || [])].forEach((f, i) => t[i] && (f.e = t[i])); return c; };
const kinds = (n, m) => { const r = effectsOf(card(n), m); const out = []; const w = (v) => { if (!v || typeof v !== "object") return; if (Array.isArray(v)) return v.forEach(w); if (v.k) out.push(v.k); for (const k in v) if (v[k] && typeof v[k] === "object") w(v[k]); }; w(r && r.steps); return out; };

// ① 読み取り
eq("1体も攻撃していない", amCond("このターン、クリーチャーが1体も攻撃していない"), { b7: { k: "atkN", n: 1 }, neg: true });
eq("両方のプレイヤー合わせて6体以上", amCond("バトルゾーンにクリーチャーが（両方のプレイヤー合わせて）6体以上ある"), { bzAll: "クリーチャー", n: 6 });
eq("クリーチャーが3体以下", amCond("バトルゾーンにあるクリーチャーが3体以下なら"), { bzAll: "クリーチャー", n: 4, neg: true });
eq("手札が相手より少ない場合（打ち消しではない）", amCond("自分の手札が相手より少ない場合"), { cmpZ: "hand", mine: true, op: "less" });
eq("相手のマナが自分より多ければ", amCond("相手のマナゾーンのカードが自分のマナゾーンのカードより多ければ"), { cmpZ: "mana", mine: false, op: "more" });
eq("シールドの数が相手より多ければ", amCond("自分のシールドの数が相手より多ければ"), { shGe: true, gt: true });
eq("シールドまたはクリーチャー", amCond("自分のシールドまたはクリーチャーの数が相手より多ければ"), { am: { any: [{ shGe: true, gt: true }, { cmpZ: "battle", mine: true, op: "more" }] } });
eq("超次元ゾーンにあれば", amCond("自分のターンのはじめに、この呪文が自分の超次元ゾーンにあれば"), { selfZone: "hyper" });
eq("今のターンが自分のターン", amCond("今のターンが自分のターンなら"), { oppTurn: true, turnOnly: true, neg: true });
eq("3枚以上のカードの上に進化", amCond("3枚以上のカードの上に進化していれば"), { under: 3 });
eq("手札が5枚より少なければ", amCond("自分の手札が5枚より少なければ"), { zone: "hand", n: 4, op: "以下" });
eq("アウトレイジが7体なければ", amCond("バトルゾーンに自分のアウトレイジが7体なければ"), { zone: "battle", w: "アウトレイジ", n: 7, op: "以上", neg: true });
eq("他に1体でもあれば", amCond("バトルゾーンに自分のエンジェル・コマンドが他に1体でもあれば"), { zone: "battle", w: "他のエンジェル・コマンド", n: 1, op: "以上" });
eq("他のクリーチャーを2体以上出していた", amCond("このターン、自分の他のクリーチャーを2体以上バトルゾーンに出していたなら"), { entT: "クリーチャー", min: 2, other: true });
eq("火のクリーチャーを5体以上出していれば", amCond("このターン中に自分の火のクリーチャーを5体以上出していれば"), { entT: "火のクリーチャー", min: 5 });
eq("タップしていて手札10枚", amCond("このクリーチャーがタップしていて、自分の手札が10枚以上あれば"), { am: { all: [{ selfTap: true }, { zone: "hand", n: 10, op: "以上" }] } });
eq("マナと墓地の合計", amCond("自分のマナゾーンと墓地に合計8枚以上カードがあれば"), { am: { k: "zsum", zones: ["mana", "grave"], n: 8 } });
eq("読めない条件はそのまま", amCond("今日この街に雨が降っていなければ"), null);
eq("クリーチャーは攻撃できない → 両方の制限", fixAM([{ k: "note", text: "覚えておく効果：このターン、クリーチャーは攻撃することができない。", memo: true, ig: 3 }]), [{ k: "restrict", who: "both", until: "turn", text: "このターン、クリーチャーは攻撃できない", ig: 3 }]);
eq("ask → if（グループの番号はそのまま）", fixAM([{ k: "ask", neg: true, text: "自分のシールドが相手より少ない場合", g: 5 }, { k: "draw", n: 1, ig: 5 }]), [{ k: "if", text: "自分のシールドが相手より少ない場合", g: 5, c: { cmpZ: "shield", mine: true, op: "less" }, am1: true }, { k: "draw", n: 1, ig: 5 }]);
eq("ライオネル：ask が残らない", kinds("真実の名 ホワイト・オブ・ライオネル", "creature").filter((k) => k === "ask" || k === "if"), ["if", "if", "if"]);
eq("アポカリプス・デイ：ask が残らない", kinds("アポカリプス・デイ", "spell").includes("ask"), false);
eq("スローリー・チェーン：制限になる", kinds("スローリー・チェーン", "spell").includes("restrict"), true);

// ② 確かめ方
const cr = (tap) => ({ c: { t: "クリーチャー" }, up: true, tap });
const s0 = { z: { battle: ["a", "b"], shield: ["s1"], mana: ["m1", "m2"], grave: ["g1"], hand: [] }, cards: { a: cr(true), b: cr(false) }, opp: 0 };
const api = (o) => ({ s0, src: "a", vs: false, os: null, sub: (q) => !!q.t, ...o });
eq("かつ", amOk({ all: [{ t: 1 }, { t: 0 }] }, api()), false);
eq("または", amOk({ any: [{ t: 1 }, { t: 0 }] }, api()), true);
eq("マナと墓地の合計3枚以上", amOk({ k: "zsum", zones: ["mana", "grave"], n: 3 }, api()), true);
eq("マナと墓地の合計4枚以上", amOk({ k: "zsum", zones: ["mana", "grave"], n: 4 }, api()), false);
eq("すべてタップ（1体アンタップ）", amOk({ k: "allTap" }, api()), false);
eq("このクリーチャーだけ（2体）", amOk({ k: "onlySelf" }, api()), false);
eq("クリーチャー2 > シールド1", amOk({ k: "crGtSh" }, api()), true);
eq("一人回し：相手のシールドが0", amOk({ k: "oppEmpty" }, api()), true);
eq("対戦：相手にクリーチャーがいる", amOk({ k: "oppEmpty" }, api({ vs: true, os: { shield: [], battle: [{ n: "x" }] } })), false);
eq("対戦：相手のシールドもクリーチャーもない（クリーチャーでないカードは数えない）", amOk({ k: "oppEmpty" }, api({ vs: true, os: { shield: [], battle: [{ n: "y", nc: 1 }] } })), true);

// ③ 2回目：アンタップしない（frz）・言いかえて与える（grant）・次の自分のターンのはじめに（dly）
eq("相手のクリーチャーをタップ → アンタップしない印", fixAM([{ k: "oact", who: "all", zone: "battle", to: "tap", n: 99, text: "相手のクリーチャーをすべてタップする" }, { k: "note", memo: true, text: "覚えておく効果：次の相手のターンのはじめに、それらはアンタップしない。" }]).map((y) => [y.k, !!y.frz]), [["oact", true]]);
eq("前が自分のカードなら印を付けない", fixAM([{ k: "tapself" }, { k: "note", memo: true, text: "覚えておく効果：次の相手のターンのはじめに、それらはアンタップしない。" }]).map((y) => y.k), ["tapself", "note"]);
eq("ハンター1体にスピードアタッカー", fixAM([{ k: "note", memo: true, text: "覚えておく効果：このターン、バトルゾーンにある自分のハンター1体は「スピードアタッカー」を得る。" }]).map((y) => [y.k, y.to || (y.kws || []).join()]), [["pick", "sel"], ["grant", "スピードアタッカー"]]);
eq("タップされていないクリーチャーを攻撃できる → アンタップキラー", fixAM([{ k: "note", memo: true, text: "覚えておく効果：このターン、バトルゾーンにある自分のクリーチャー1体はタップされていないクリーチャーを攻撃できる。" }]).map((y) => y.k + (y.kws ? ":" + y.kws.join() : "")), ["pick", "grant:アンタップキラー"]);
eq("ハンターすべて +3000・さらに1つブレイク", fixAM([{ k: "note", memo: true, text: "覚えておく効果：このターン、自分のハンターすべてのパワーは+3000され、シールドをさらにもう1つブレイクする。" }]).map((y) => [y.k, y.target, y.power, y.bplus]), [["grant", "all", 3000, 1]]);
eq("バトル中のパワーは置きかえない", fixAM([{ k: "note", memo: true, text: "覚えておく効果：次の自分のターンのはじめまで、自分のジョーカーズすべてのパワーをバトル中+10000する。" }])[0].k, "note");
const d = fixAM([{ k: "note", memo: true, text: "覚えておく効果：次の自分のターンのはじめに、自分のシールド1つを墓地に置く。", ig: 7 }])[0];
eq("次の自分のターンのはじめに → dly", [d.k, d.when, d.ig, d.steps.map((y) => [y.k, y.from, y.to, y.n])], ["dly", "mystart", 7, [["pick", "shield", "grave", 1]]]);
eq("次の自分のターンの終わりに、負ける", fixAM([{ k: "note", memo: true, text: "覚えておく効果：次の自分のターンの終わりに、自分はゲームに負ける。" }]).map((y) => [y.k, y.when, y.steps[0].k]), [["dly", "myend", "win"]]);
eq("「そのクリーチャー」を指すものは置きかえない", fixAM([{ k: "note", memo: true, text: "覚えておく効果：次の自分のターンのはじめに、そのクリーチャーを手札に戻す。" }])[0].k, "note");
const sd = { turn: 3, dly: [{ t: 2, when: "mystart" }, { t: 3, when: "mystart" }, { t: 2, when: "myend" }] };
eq("覚えたターンより後の自分のターンのはじめに起きる", dlyDue(sd, "start").map((y) => y.t), [2]);
eq("起きたものは記録から消す", dlyRest(sd, "start").map((y) => y.t + y.when), ["3mystart", "2myend"]);
eq("終わりに起きるもの", dlyDue(sd, "end").map((y) => y.when), ["myend"]);

// ④ 3回目：相手の盤面・追加ターン・S・トリガーを与える・次に召喚するクリーチャーのコスト・見たカード／加えたカード
eq("「W・ブレイカー」を持つクリーチャーがあれば", amCond("バトルゾーンに「W・ブレイカー」を持つクリーチャーがあれば"), { bzAll: "「W・ブレイカー」を持つクリーチャー", n: 1 });
eq("相手の自然のクリーチャーが1体でも", amCond("バトルゾーンに相手の自然のクリーチャーが1体でもあれば"), { oppZ: "battle", w: "自然のクリーチャー", n: 1, op: "以上" });
eq("追加ターン中でなければ", amCond("追加ターン中でなければ"), { am: { k: "noXT" } });
eq("《〜》が自分の墓地にあれば", amCond("《魔弾グローリー・ゲート》が自分の墓地にあれば"), { zone: "grave", w: "《魔弾グローリー・ゲート》", n: 1, op: "以上" });
eq("追加ターン：自分のターン中で、いまが追加ターン", amOk({ k: "noXT" }, { s0: { turn: 4, inXT: 4, z: {} }, my: true, sub: () => true }), false);
eq("追加ターン：相手のターン中は追加ターンではない", amOk({ k: "noXT" }, { s0: { turn: 4, inXT: 4, z: {} }, my: false, sub: () => true }), true);
eq("シールドゾーンのカードすべてに「S・トリガー」→ strigall", fixAM([{ k: "note", memo: true, text: "覚えておく効果：次の自分のターンのはじめまで、自分のシールドゾーンにあるカードすべてに「S・トリガー」を与える。" }]).map((y) => [y.k, y.until]), [["strigall", "mystart"]]);
eq("次に召喚する自分のドラゴンの召喚コストを最大3少なく → nextred", fixAM([{ k: "note", memo: true, text: "覚えておく効果：このターン、次に召喚する自分のドラゴンの召喚コストを最大3少なくする。" }]).map((y) => [y.k, y.n, y.f]), [["nextred", 3, { type: "クリーチャー", word: "ドラゴン" }]]);
eq("無色クリーチャーは文明で", fixAM([{ k: "note", memo: true, text: "覚えておく効果：このターン、次に召喚する自分の無色クリーチャーの召喚コストを最大2少なくする。" }])[0].f, { type: "クリーチャー", civ: ["無色"] });
eq("呪文の軽減は置きかえない", fixAM([{ k: "note", memo: true, text: "覚えておく効果：このターン、次に唱える自分の呪文のコストを最大2少なくしてもよい。" }])[0].k, "note");
eq("ただし、コストは0以下にならない → 手順にしない", fixAM([{ k: "nextred", n: 3 }, { k: "note", memo: true, text: "ただし、コストは0以下にならない。" }]).map((y) => y.k), ["nextred"]);
eq("見たカードを出さないなら → 見ているカードが残っていれば", fixAM([{ k: "pick", from: "look", to: "battle" }, { k: "ask", text: "出さないなら", g: 2 }]).map((y) => y.k + (y.c ? ":" + y.c.am.k : "")), ["pick", "if:lookAny"]);
eq("前が見たカードを選ぶ手順でなければそのまま", fixAM([{ k: "draw" }, { k: "ask", text: "出さないなら", g: 2 }]).map((y) => y.k), ["draw", "ask"]);
eq("加えたカードが〜であれば → 動かしたカード", fixAM([{ k: "pick", from: "battle", to: "shield" }, { k: "ask", text: "加えたカードが闇または火のカードであれば", g: 1 }])[1].c, { ref: "it", w: "闇または火のカード" });
eq("見ているカードがあれば満たす", amOk({ k: "lookAny" }, { s0: { z: { look: ["x"] } }, sub: () => true }), true);
console.log(ng ? `NG ${ng}` : "すべて OK");
process.exit(ng ? 1 : 0);
