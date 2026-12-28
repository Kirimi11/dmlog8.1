// 12-28（no-auto-advance）：前の画面を押した指が、次の画面の答えにならない（src/tapGuard.js）。node tools/tap-guard-test.mjs
import "./headless/hooks.mjs";
const { newGuard, GUARD_OWN, GUARD_ASYNC } = await import("../src/tapGuard.js");
let ng = 0; const ok = (t, c) => { if (!c) ng++; if (!c || process.argv.includes("-v")) console.log(`${c ? "OK" : "NG"} ${t}`); };
const mk = () => { let t = 1000; const G = newGuard(() => t); G.note("盤面"); return { G, go: (ms) => (t += ms), tap: (x = 0, y = 0, hold = 40, mid) => { const a = G.press(x, y); t += hold; if (mid) mid(); const b = G.lift(); return a && b && G.click(); } }; };
{ const { G, go, tap } = mk(); go(1000); ok("ふつうの1回は通る", tap()); go(10); G.note("問1", "問1"); go(100); ok("自分が押して変わった後、0.1秒の2回目は受けない", !tap()); go(GUARD_OWN); ok("間をおけば通る", tap()); }
{ const { G, go, tap } = mk(); go(1000); G.note("盾", "盾"); go(300); ok("相手の処理で急に出た画面は、0.3秒でも受けない", !tap(5, 5)); go(GUARD_ASYNC); ok("その後は通る", tap(5, 5)); }
{ const { G, go, tap } = mk(); go(1000); ok("押している間に画面が変わったら、離しても受けない", !tap(0, 0, 80, () => G.note("盾", "盾"))); go(600); ok("次は通る", tap()); }
{ const { G, go, tap } = mk(); go(1000); G.note("盾", "盾"); let hit = 0; for (let i = 0; i < 20; i++) { go(80); if (tap(100, 100)) hit++; } ok("同じ所を0.12秒おきに20回：1回も通らない", hit === 0); go(300); ok("やめてから押せば通る", tap(100, 100)); }
{ const { G, go, tap } = mk(); go(1000); tap(300, 300); G.note("選ぶ", "選ぶ"); go(200); tap(10, 10); let hit = 0; for (let i = 1; i < 5; i++) { go(110); if (tap(10 + i * 60, 10)) hit++; } ok("ちがうカードを続けて押す時は、待たせない", hit === 4); }
{ const { G, go, tap } = mk(); go(1000); G.note("選ぶ", "選ぶ"); go(600); let hit = 0; for (let i = 0; i < 6; i++) { go(60); if (tap(3, 3)) hit++; } ok("同じ問いの中は、どれだけ速くても通る", hit === 6); }
{ const { G, go, tap } = mk(); go(1000); G.note("問1", "問1"); go(900); tap(); G.note("問2", "問2"); go(5000); G.auto("ループ"); G.note("問3", "問3"); go(9000); G.note("盤面"); ok("何が決めたかを覚える", G.log.map((x) => `${x.q}:${x.by}`).join() === "問1:押した,問2:ループ,問3:ほか"); }
if (!ng) console.log("ALL OK"); process.exit(ng ? 1 : 0);
