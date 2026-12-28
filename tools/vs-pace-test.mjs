// 人との対戦の「見に行く間」（12-27・src/vsPace.js）：2画面・仮の時計で、止まっていた後の1手・続けての動き・相手の返事待ちが、何秒で相手に見えるか。node tools/vs-pace-test.mjs
import { two } from "./pvp/two.mjs";
let ng = 0; const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + JSON.stringify(x)}`); };
const T = await two("pace"), C = T.P.C, api = T.P.api, seat = {}, n = { a: 0, b: 0 }; let cmds = 0; globalThis.__dmlogRoomCount = (c) => (cmds += c.length);
T.P.api = async (u, o) => { const r = await api(u, o); if (/room/.test(u)) { const b = o && o.body ? JSON.parse(o.body) : null; if (b && b.op === "join") seat[JSON.parse(await r.text()).seat] = b.pid.endsWith("a") ? "a" : "b"; if (!b) n[seat[new URLSearchParams(u.split("?")[1]).get("seat")]]++; } return r; };
await T.start(); const { A, B } = T, KN = "予言者クルト";
A.set({ battle: [KN, KN, KN], hand: 5, mana: 3 }); B.set({ battle: [], shield: 5 }); await T.run(4);
const polls = async (sec) => { n.a = n.b = cmds = 0; await T.run(sec); return [n.a, n.b, cmds]; };
const see = async (act, seen, max = 12) => { const t = C.now; await act(); return (await T.run(max, seen)) ? (C.now - t) / 1000 : 99; };
await T.run(40);
{ const [a, b, c] = await polls(60); ok(`止まっている1分：考えている人 ${a}回・待っている人 ${b}回・置き場 ${c}回（前は 66回ずつ・266回ほど）`, a >= 13 && a <= 17 && b >= 26 && b <= 33 && c === a + b, [a, b, c]); }
const mana = (k) => A.set({ battle: [KN, KN, KN], hand: 5, mana: k }), seenMana = (k) => () => ((B.S().oppSnap || {}).mana || []).length === k;
let k = 3; const slow = [], fast = [];
for (let i = 0; i < 6; i++) { await T.run(23 + i * 1.3); k = k === 3 ? 4 : 3; slow.push(await see(() => mana(k), seenMana(k))); }
ok(`長く止まった後の1手：${slow.map((x) => x.toFixed(1)).join("・")}秒（盤面を送るまでの0.3秒を入れて2.4秒まで）`, Math.max(...slow) <= 2.45, slow);
for (let i = 0; i < 8; i++) { await T.run(1.5 + i * 0.25); k = k === 3 ? 4 : 3; fast.push(await see(() => mana(k), seenMana(k))); }
ok(`続けて動いている間：${fast.map((x) => x.toFixed(1)).join("・")}秒（前と同じ1.3秒まで）`, Math.max(...fast) <= 1.35, fast);
// 攻撃 → 相手が40秒考える → 答えが見えるまで
{ const miss = []; for (let i = 0; i < 7; i++) { // 出て1.2秒で離れるクリーチャー（前は0.9秒ごとに見るので、必ず気づいた）
    await T.run(24 + i * 0.3); let seen = false; const X = "お宝猫ニャンジロー", look = () => { if (((B.S().oppSnap || {}).battle || []).some((b) => b && b.n === X)) seen = true; return false; };
    A.set({ battle: [KN, KN, KN, X], hand: 5, mana: k }); await T.run(1.2, look); A.set({ battle: [KN, KN, KN], hand: 5, mana: k }); await T.run(5, look); if (!seen || B.S().oppSnap.battle.length !== 3) miss.push(i); }
  ok("止まっていた後に、出てすぐ離れたクリーチャーも、相手の画面を必ず通る", !miss.length, miss); }
B.set({ battle: ["アクア・ガード"], shield: 5 }); await T.run(30); // ブロッカー：ブロックするかを選ぶまで待つ
{ const t0 = C.now; A.S().attack(A.z().battle[0], "player"); let t = t0; for (let i = 0; i < 10 && !B.st().oppAtk; i++) { if (A.click(/^(攻撃を通す|おまかせで通す)/)) t = C.now; await T.run(0.5); }
  if (process.env.V) console.log(A.bs(), "／", B.bs());
  ok(`長く止まった後の攻撃が、相手に ${((C.now - t) / 1000).toFixed(1)}秒で届く`, !!B.st().oppAtk && C.now - t <= 3000, C.now - t);
  await T.run(40); ok("相手が40秒考えている間、待っている", !!B.st().oppAtk && B.z().shield.length === 5);
  const [a] = await polls(10); ok(`返事を待っている間は、1.3秒より延びない（10秒で${a}回）`, a >= 7, a);
  const n0 = B.z().shield.length; for (let i = 0; i < 40 && B.st().oppAtk; i++) { B.click(/^(攻撃を受ける|ブロックしない|おまかせで通す|おまかせでブレイク|確認した|使わない|手札に加える|決定(?!（0))/); A.click(/^(おまかせ|決定(?!（0))/); await T.run(0.3); }
  const t2 = C.now, wait = () => !/選んでいます|待って|考え中/.test(A.txt()); const done = await T.run(12, wait);
  ok(`答え終わった後、攻撃した人の画面が ${((C.now - t2) / 1000).toFixed(1)}秒で進む`, done && C.now - t2 <= 2600 && B.z().shield.length === n0 - 1, [C.now - t2, B.bs(), A.txt().slice(0, 300)]); }
await T.run(30);
{ const t = C.now; A.click(/^ターン終了/); const got = await T.run(12, () => B.S().vsTurn === "me"); ok(`長く止まった後のターン終了が、相手に ${((C.now - t) / 1000).toFixed(1)}秒で届く`, got && C.now - t <= 2600, C.now - t); }
await T.run(3);
{ const [a, b] = await polls(20); ok(`番が替わったら、見に行く間も入れ替わる（${a}・${b}）`, a >= b, [a, b]); }
console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0);
