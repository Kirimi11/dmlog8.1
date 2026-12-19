// 担当 cpureset：CPU対戦の始め直し（相手の盤面も作り直す）・投了・先攻／後攻の選択
// node tools/cpureset-test.mjs
import fs from "node:fs";
globalThis.window = globalThis;
globalThis.location = { search: "" };
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const { vsJoin, vsRestart, vsPoll, vsSendSnap, vsSendMsg } = await import("../src/versus.js");
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log("NG:", m); } else console.log("ok:", m); };

const room = "cpu-test1";
// 人（p1）とCPU（p2）が入る
mem.dmlog_vs_pid = "human";
const a = await vsJoin(room);
location.search = "?cpupid=cpu";
const b = await vsJoin(room);
location.search = "";
ok(a.seat === "p1" && b.seat === "p2", "人が p1・CPUが p2");
// ①待合画面で「先攻」を選んだ：人が先攻
for (let i = 0; i < 20; i++) {
  const r = await vsRestart(room, "p1", { first: "p1" });
  if (r.first !== "p1") { ok(false, "先攻を選ぶと必ず p1"); break; }
}
ok(true, "先攻を選ぶと20回とも人が先攻");
for (let i = 0; i < 20; i++) {
  const r = await vsRestart(room, "p1", { first: "p2" });
  if (r.first !== "p2") { ok(false, "後攻を選ぶと必ず p2"); break; }
}
ok(true, "後攻を選ぶと20回ともCPUが先攻");
// ランダム：両方が出る
const seen = new Set();
for (let i = 0; i < 60; i++) seen.add((await vsRestart(room, "p1")).first);
ok(seen.size === 2, "ランダムは先攻・後攻の両方が出る");
ok((await vsRestart(room, "p1", { first: "xx" })).first.match(/^p[12]$/), "おかしな値はランダム");
// ②始め直し：redo の印が付いた start が両方に届き、前の盤面は消える
await vsSendSnap(room, "p2", { battle: [{ n: "古い盤面" }], g: 3 });
ok((await vsPoll(room, "p1", 0)).opp, "始め直す前はCPUの盤面が見える");
const len0 = (await vsPoll(room, "p1", 0)).next;
await vsRestart(room, "p1", { first: "p1", redo: 1 });
const p2 = await vsPoll(room, "p2", len0);
const st = p2.items.find((m) => m.t === "start");
ok(st && st.redo === 1 && st.first === "p1", "CPUにも始め直し（redo・先攻）が届く");
ok(!(await vsPoll(room, "p1", 0)).opp, "始め直すとCPUの前の盤面は消える（新しい盤面が届くまで）");
// 始め直した回数 rk が付いたメッセージ
await vsSendMsg(room, "p2", { t: "turn", rk: 0 });
await vsSendMsg(room, "p2", { t: "turn", rk: 1 });
const its = (await vsPoll(room, "p1", len0)).items.filter((m) => m.t === "turn");
ok(its.length === 2 && its[0].rk === 0 && its[1].rk === 1, "rk はそのまま届く（受けた側が前の対戦の分を捨てる）");
// 普通の開始（redo なし）には印が付かない
const l1 = (await vsPoll(room, "p1", 0)).next;
await vsRestart(room, "p1");
ok(!(await vsPoll(room, "p1", l1)).items.find((m) => m.t === "start").redo, "ふつうの開始には redo の印なし");

// ③画面のつなぎ（SoloPlay.jsx）
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/if \(m\.redo && String\(vs\.room\)\.startsWith\("cpu-"\)\) redoClear\(\);/.test(src), "start の redo で片づけてから vsBegin");
ok(/if \(m\.rk != null && m\.rk !== redoNRef\.current\) return;/.test(src), "前の対戦のメッセージは使わない");
ok(/readyRef\.current = true;/.test(src.slice(src.indexOf("const redoClear"), src.indexOf("const vsEnter"))), "始め直しは「対戦開始」を押したことにする");
ok(/\["dmlog_cpu_plan", "dmlog_cpu_cand"\]/.test(src), "CPUの計画・候補を消す");
ok(/if \(vs\) cpuRedo\(!st\.first\)/.test(src) && /if \(vs\) cpuRedo\(st\.first\)/.test(src), "設定の始め直しはCPU対戦では両方の盤面を作り直す");
ok(/vs && !cpuRoom\(\) \?/.test(src), "2人対戦では始め直しを出さない");
const setI = src.indexOf("{showSet && (");
ok(/vsResign\(\);/.test(src.slice(setI)), "設定からも投了できる");
ok(/cf === "me" \? \{ first: vs\.seat \}/.test(src), "待合画面の先攻・後攻を開始に使う");
const br = fs.readFileSync(new URL("../src/BattleRecord.jsx", import.meta.url), "utf8");
ok(/"dmlog_cpu_first"\]/.test(br), "先攻・後攻の選択は書き出しに入れる");
const { mergeLocalExtra } = await import("../src/importMerge.js");
ok(mergeLocalExtra("dmlog_cpu_first", "me", "opp") === "me", "読み込みでは、この端末の選択のまま");

console.log(fail ? `FAIL ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
