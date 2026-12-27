// 「もう一戦」：同じ部屋で次の対戦が始まるか、前の対戦の物が残っていないか（12-26）
// 使い方：node tools/rematch-test.mjs [vs|cpu]（なければ両方）
import fs from "node:fs";
import { ROOT } from "./headless/hooks.mjs";
let ng = 0;
const ok = (t, c, x = "") => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${t}${c ? "" : " " + x}`); };
const only = process.argv[2] || "";
ok("状態の名前が全部分かる（1行に1つ。分からないと、版をまたいだ「続きから」が使えない）", !!(await import("./keep-names.mjs")).keepNames(fs.readFileSync(`${ROOT}/src/SoloPlay.jsx`, "utf8")));
if (ng) process.exit(1); // この先は名前で比べるので進まない
if (only !== "cpu") {
  const { two } = await import("./pvp/two.mjs");
  const T = await two("rm"), store = new Map();
  const idbOf = (S) => ({ open() { const r = {}; r.result = { createObjectStore() {}, close() {}, transaction() { const tx = {}, q = (f) => ({ result: f() }); tx.objectStore = () => ({ get: (k) => q(() => S.get(k)), put: (v, k) => q(() => void S.set(k, structuredClone(v))), delete: (k) => q(() => void S.delete(k)) }); setTimeout(() => tx.oncomplete(), 0); return tx; } }; setTimeout(() => r.onsuccess(), 0); return r; } });
  T.P.S.a.w.indexedDB = idbOf(store);
  ok("人どうしの対戦が始まる", await T.start());
  const { A, B } = T, KN = "予言者クルト";
  A.set({ battle: [KN, KN], hand: [KN], mana: 3 }); await T.run(2);
  A.S().onceRef.current.add("c1:2:m:e"); A.S().nioOffRef.current["消王ケシカス"] = "1:me";
  A.w.document.querySelectorAll("button").find((b) => /メニュー/.test(b.textContent + (b.getAttribute("aria-label") || ""))).click(); await T.run(1);
  ok("投了できる", A.click(/^投了/)); await new Promise((r) => setTimeout(r, 30)); await T.run(1.2);
  const end = () => A.w.document.querySelectorAll("button").find((b) => b.getAttribute("data-rematch"));
  ok("終わった画面に「もう一戦」が出る", !!end() && /もう一戦/.test(B.txt()), A.txt().slice(0, 200));
  const n0 = T.sent.length;
  if (end()) end().click();
  await T.run(8);
  ok("片方だけの間は始まらず「相手を待っています」", /相手を待っています/.test(A.txt()) && A.S().vsPhase === "lobby", A.bs());
  ok("相手には、待っていることが出る", /相手が次の対戦を待っています/.test(B.txt()) && !!B.btn(/^もう一戦$/), B.bs());
  ok("待っている間に送り続けない", T.sent.slice(n0).length < 12, String(T.sent.length - n0));
  B.click(/^もう一戦$/);
  await new Promise((r) => setTimeout(r, 60));
  ok("2人とも押したら始まる", await T.run(15, () => A.S().vsPhase === "game" && B.S().vsPhase === "game" && (A.st().turn > 0 || B.st().turn > 0)));
  ok("デッキは同じまま、はじめの盤面", [A, B].every((s) => s.z().battle.length + s.z().grave.length === 0 && s.z().shield.length === 5 && Object.keys(s.st().cards).length === 40), JSON.stringify([A, B].map((s) => Object.values(s.z()).map((z) => z.length))));
  ok("「各ターンに1度」の記録が残っていない", !A.S().onceRef.current.has("c1:2:m:e"));
  ok("「このターンは、もう聞かない」が次の対戦に残っていない", !A.S().nioOffRef.current["消王ケシカス"]);
  const ix = store.get("index") || [];
  ok("前の対戦のリプレイは、決着まで残っている", ix.some((x) => x.end && x.end.reason === "resign" && /\|1$/.test(x.key)), JSON.stringify(ix).slice(0, 400));
  ok("この部屋の戦績に、前の対戦が残っている", A.S().roomRec ? A.S().roomRec.length === 1 : true);
  ok("前の勝ち負けが残っていない", !/待合画面に戻ります/.test(A.txt() + B.txt()) && !A.S().vsResult && !B.S().vsResult);
}
if (only !== "vs") {
  // CPUどうしで1戦して、そのまま2戦目へ。はじめの状態を、名前のついた状態ごとに全部比べる
  const { newPair } = await import("./headless/match.mjs");
  const K = await import("../src/cpuKeep.js");
  const D = JSON.parse(fs.readFileSync(`${ROOT}/tools/headless/bench-decks.json`)).decks, d = (n) => D.find((x) => x.name.includes(n));
  const P = await newPair("lf", { look: false });
  for (const k of ["a", "b"]) P.S[k].w.__dmlogKeepTest = 1;
  const val = (k) => new Map(K.unpack(P.S[k].w.__dmlogKeep.pack().j).vals);
  const txt = (m) => new Map([...m].map(([n, x]) => [n, JSON.stringify(x, (q, y) => (y instanceof Set ? ["Set", ...y] : y instanceof Map ? ["Map", ...y] : y))]));
  const at = (g) => { if (!P.S.a.w.__dmlogKeep || !P.S.b.w.__dmlogKeep) return null; const a = val("a"), b = val("b"); return a.get("gameNo") === g && b.get("gameNo") === g ? { a: txt(a), b: txt(b) } : null; };
  let s1 = null, s2 = null;
  await P.play({ seed: 5, first: "a", a: d("生徒会"), b: d("レッドゾーン"), onStep: () => ((s1 = s1 || at(1)), false) });
  const t = P.C.now; while (P.C.now < t + 60000 && !(s2 = at(2)) && (await P.C.step()));
  ok("CPUとの対戦：2戦目がすぐ始まる", !!s2 && P.C.now - t < 8000, String(P.C.now - t));
  // 残ってよい物：通し番号・通信の位置・この部屋の戦績・並べた盤面（毎回混ぜる）・相手が見せたデッキリスト・盤面を送りかけた時刻（vsSnapRef）
  const KEEP = new Set("hist @live @keyRef snapRetry @oppPrevRef coin @demoRef gameNo roomRec @vsSendNRef @vsSince @vsMidRef @tpTagRef @oppActRef @oppVRef @chgSeqRef @sqNRef @tpSeqRef @blkSeqRef @oppDlRef @mainAckRef @atkAckRef @cpuRef @loopRef @vsSnapRef".split(" "));
  const left = s2 ? ["a", "b"].flatMap((k) => [...s2[k]].filter(([n, x]) => !KEEP.has(n) && x !== s1[k].get(n)).map(([n, x]) => `${k} ${n} ${String(x).slice(0, 80)}`)) : ["始まらない"];
  ok(`前の対戦の物が残っていない（${s2 ? s2.a.size : 0}個の状態を比べた）`, !left.length, left.join("\n  "));
  // 自己対戦のように、同じ画面で続けて次の試合を打つ：前の試合の送りかけで、次の試合の知らせが止まらない（12-28）
  for (const [i, f] of ["a", "b"].entries()) { const r = await P.play({ seed: 1001 + i, first: f, a: d("レッドゾーン"), b: d("バード") }); ok(`続けて打つ${i + 2}試合目も、決着まで進む`, r.why === "決着", JSON.stringify([r.why, r.turn])); }
  const C = (s, n) => JSON.parse(s.get(n));
  ok("CPUの考えの覚えも新しい", !!s2 && ["a", "b"].every((k) => C(s2[k], "@cpuRef").turn <= 1 && C(s2[k], "@cpuRef").tried.length <= 1));
}
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
