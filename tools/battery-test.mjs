// 電池の減りを抑えた所（12-27）が元に戻っていないか：光の点滅は止まる・画面を点けたままにするのは10分まで・自己対戦の休み
import fs from "node:fs";
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(!/animation: ?"?(dmGlow|dmPulseK|dmFlowK)[^";}]*infinite/.test(src) && (src.match(/dmGlow [\d.]+s ease-in-out \d/g) || []).length === 3, "選べるカード・使える物の光は、何回か点滅したら光ったままで止まる");
ok(!/0%[^{]*\{opacity:1\}50%\{opacity:\.5\}\}.*forwards/.test(src) && /@keyframes dmGlow\{0%,100%\{opacity:1\}/.test(src), "点滅が終わった後は、いちばん明るいまま");
ok(/cpuMode && !demoShow \? "\*,\*::before/.test(src), "見えないCPUの画面は動かさない（お手本で前に出している時は動く）");
// 仮の時計と仮の画面で、点けたままにする所を動かす
let now = 1e6, id = 0; const T = new Map(), L = {};
Date.now = () => now;
globalThis.setTimeout = (f, ms) => (T.set(++id, { f, at: now + ms }), id); globalThis.clearTimeout = (i) => T.delete(i);
const flush = async () => { for (let i = 0; i < 5; i++) await null; };
const go = async (ms) => { const end = now + ms; for (;;) { const n = [...T].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!n) break; T.delete(n[0]); now = Math.max(now, n[1].at); n[1].f(); await flush(); } now = end; await flush(); };
globalThis.document = { visibilityState: "visible", addEventListener: (k, f) => (L[k] = f), removeEventListener: (k) => delete L[k] };
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { wakeLock: { request: async () => { const h = []; return { addEventListener: (_, f) => h.push(f), release: async () => h.forEach((f) => f()) }; } } } });
const { holdWake, wakeOn, STILL_MS } = await import("../src/wake.js");
let off = holdWake(STILL_MS); await flush();
ok(wakeOn(), "対戦が始まると点けたまま");
await go(9 * 60e3); ok(wakeOn(), "9分触らなくても点いている");
L.pointerup(); await go(9 * 60e3); ok(wakeOn(), "触ると、そこから数え直す");
await go(61e3); ok(!wakeOn(), "10分触らなければ離す");
L.pointerup(); await flush(); ok(wakeOn(), "触るとまた点けたままに戻る");
await go(10 * 60e3 + 1); ok(!wakeOn(), "戻った後も、10分で離す");
off(); await flush(); ok(!L.pointerup, "対戦が終わると見張りも終わる");
off = holdWake(0); await flush(); await go(3600e3); ok(wakeOn(), "人との対戦では、1時間でも離さない"); off(); await flush(); ok(!wakeOn(), "対戦が終わると離す");
const self = fs.readFileSync(new URL("../src/cpuSelfBg.js", import.meta.url), "utf8");
ok(/RUN_MAX = 30 \* 60 \* 1000/.test(self) && /Date\.now\(\) - t0 > RUN_MAX/.test(self) && /restTo = Date\.now\(\) \+ restFor/.test(self), "自己対戦は、スマホでは1試合ごとに休み、30分で止まる");
console.log(ng ? `${ng} NG` : "ALL OK"); process.exit(ng ? 1 : 0);
