// 墓地が空だと何も起きない効果（src/fx/emptyGrave.js）：全カードの読み取りで、入る物・入らない物を確かめる。続けて一人回しと「一手戻す」を本物の画面で見る
import { readFileSync } from "node:fs";
import { effectsOf } from "../src/effects.js";
import { graveDead, graveDeadE, graveSay } from "../src/fx/emptyGrave.js";
import { plOppGA } from "../src/fx/ga.js";
import { findCard } from "./cpu-cards.mjs";
let ng = 0; const ok = (c, t, ...m) => { if (!c) { ng++; console.log("NG", t, ...m); } else console.log("OK", t); };
const st = (n, m = "creature") => (effectsOf(findCard(n), m) || {}).steps || [];
const Z = { me: 0, opp: 0 }, dead = (n, m, z = Z, i = 0) => graveDead(st(n, m), i, z);
for (const n of ["パーリ騎士の心絵", "バース＝ターブ", "環嵐！ホールインワン・ヘラクレス"]) {
  ok(dead(n), `${n}：どちらの墓地も空なら何も起きない`);
  ok(!dead(n, "creature", { me: 1, opp: 0 }) && !dead(n, "creature", { me: 0, opp: 1 }), `${n}：どちらかにあれば残す`);
  ok(!dead(n, "creature", { me: 0, opp: null }), `${n}：相手の盤面が届いていなければ残す`);
}
ok(dead("緑知銀 グィムショウ", "creature", { me: 3, opp: 0 }) && !dead("緑知銀 グィムショウ", "creature", { me: 0, opp: 1 }), "グィムショウ：相手の墓地だけを見る");
ok(dead("偽りの名 スネーク", "attack", { me: 0, opp: 3 }) && !dead("偽りの名 スネーク", "attack", { me: 1, opp: 0 }), "偽りの名 スネーク：自分の墓地だけを見る");
ok(!dead("型破の兎") && dead("型破の兎", "creature", Z, 1), "型破の兎：マナに置く前は残し、置いた後は何も起きない");
for (const [n, m] of [["ポクチンちん"], ["埋没のカルマ オリーブオイル"], ["缶隊長 サーディン"], ["審秘の精霊ピュリファイ・ジョーカー"], ["天頂のゼロ・エッグ"], ["水上第九院 シャコガイル"], ["怒流牙 サイゾウミスト"], ["龍素記号Xf クローチェ・フオーコ"], ["♪なぜ離れ どこへ行くのか 君は今", "spell"], ["鬼ヶ魔槍 ジャオウガ"], ["ポクタマたま"], ["愛の終淵 ジャシン帝"]].slice(0, 11)) ok(!dead(n, m), `${n}：消さない（シャッフルが起きる・続きがある）`);
// 「山札に加えてシャッフルする」と書いてあるカードは、1枚も入らない
{ const T = JSON.parse(readFileSync(new URL("../public/cards-text.json", import.meta.url))), C = new Map(JSON.parse(readFileSync(new URL("../public/cards.json", import.meta.url))).map((c) => [c.n, c])), bad = [];
  for (const [n, v] of Object.entries(T)) { if (!/墓地[^。]*山札に加え(?:て|、)シャッフル/.test(v.join("\n"))) continue; const c = { ...(C.get(n) || {}), n, e: v[0] };
    for (const m of ["creature", "attack", "destroy", "leave", "start", "end"]) { let r; try { r = effectsOf(c, m); } catch { continue; } if (r && /plall|"all"/.test(JSON.stringify(r.steps)) && graveDead(r.steps, 0, Z)) bad.push(`${n}/${m}`); } }
  ok(!bad.length, "「山札に加えてシャッフルする」カードは1枚も消えない", bad.join("、")); }
const E = { name: "x", steps: st("パーリ騎士の心絵") };
ok(graveDeadE(E, Z) && !graveDeadE({ ...E, cont: true }, Z) && !graveDeadE({ ...E, i: 1 }, Z) && !graveDeadE({ ...E, kind: "s4repl" }, Z) && !graveDeadE({ ...E, kind: "oppfx" }, Z), "途中の物・置き換え・相手に頼まれた物は消さない");
ok(graveSay([["A", 2], ["B", 1]]) === "墓地がないので《A》×2《B》の効果は何もしなかった", "記録の1行");
{ const s = st("ポクチンちん"), r = plOppGA(s, 1, "opp", null); ok(r && r[2].skipped && !r[1].skipped && plOppGA(r, 1, "opp", null) === null, "一人回しで相手を選んだら、自分の山札はシャッフルしない"); ok(plOppGA(s, 1, "me", null) === null, "自分を選んだら、シャッフルする"); }

// 一人回しの画面
const { two } = await import("./pvp/two.mjs");
const T = await two("eg"); await T.solo1(); const A = T.A, L = () => A.S().hist.entries.slice(0, A.S().hist.idx + 1).map((e) => e.label);
const put = async (names, o = {}) => { A.set({ battle: [], hand: names, grave: [], ...o }); await T.run(1); const ids = A.z().hand.slice(0, names.length); A.S().change("点検：出す", () => {}); A.S().startFx ? 0 : 0; const S = A.S(); S.queue(ids.map((id) => S.mkEff(id, A.st().cards[id].n, st(A.st().cards[id].n), "creature"))); await T.run(3); };
await put(["パーリ騎士の心絵"]);
ok(!A.fx() && L().filter((l) => l === "墓地がないので《パーリ騎士の心絵》の効果は何もしなかった").length === 1, "一人回し：墓地が空なら聞かずに片づける", L().slice(-3));
A.S().undo(); await T.run(2);
ok(!L().some((l) => l.startsWith("墓地がないので")) , "一手戻すと、片づけた行が消える", L().slice(-3), A.fx() && A.fx().name);
ok(!A.fx() || (A.step() && A.step().k === "plsel" && !!A.btn(/^自分$/)), "一手戻した後は、聞く画面か、効果の前");
if (A.fx()) { A.click(/^自分$/); await T.run(2); ok(!A.fx(), "戻した後に自分で選んでも終わる"); }
await put(["パーリ騎士の心絵"], { grave: ["予言者クルト"] });
ok(A.step() && A.step().k === "plsel" && !!A.btn(/^相手$/), "一人回し：墓地にあれば聞く"); A.click(/^自分$/); await T.run(2); ok(!A.fx() && !A.z().grave.length, "自分を選ぶと山札の下へ");
await put(["ポクチンちん"]); ok(A.step() && A.step().k === "plsel" && !!A.btn(/^自分$/), "一人回し：ポクチンちんは墓地が空でも聞く"); { const d0 = A.z().deck.join(); A.click(/^相手$/); await T.run(2); ok(!A.fx() && A.z().deck.join() === d0, "一人回し：相手を選んだら自分の山札は動かない"); }
await put(["ポクチンちん"]); { const d0 = A.z().deck.join(); A.click(/^自分$/); await T.run(2); ok(!A.fx() && A.z().deck.join() !== d0, "一人回し：自分を選んだら自分の山札をシャッフルする"); }
{ const l = Array.from({ length: 12 }, () => "パーリ騎士の心絵"); await put(l); const h = L().filter((x) => x.startsWith("墓地がないので")); ok(!A.fx() && h[h.length - 1].includes("×12"), "12個たまっていても1行で片づく", h.slice(-2), A.fx() && A.fx().wait.length); }
ok(!T.P.errs.length, "エラーなし", T.P.errs.slice(0, 2));
console.log(ng ? `NG ${ng}` : "全部 OK"); process.exit(ng ? 1 : 0);
