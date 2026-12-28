// 振り返りの「効果で選んだ物・くわしい盤面」を本物のブラウザで見る：
// OUT=/tmp/rv.json node tools/review-detail-test.mjs → npx vite build → WALK=tools/ui/review-detail-walk.mjs PW=/tmp/pw node tools/ui/page-open.mjs <絵のフォルダ> [yoko]
import fs from "node:fs";
export default async ({ g, press, page, back, tab, ok, wait }) => {
  const S = JSON.parse(fs.readFileSync(process.env.SAM || "/tmp/rv.json", "utf8"));
  await g.evaluate(async (s) => {
    localStorage.setItem("dmlog_cpu_review", JSON.stringify(s.rv)); localStorage.setItem("dmlog_cpu_think", JSON.stringify(s.th));
    await new Promise((r) => { const q = indexedDB.open("dmlog-cpu-replay", 1); q.onupgradeneeded = () => q.result.createObjectStore("kv"); q.onsuccess = () => { const t = q.result.transaction("kv", "readwrite"), o = t.objectStore("kv"); o.put(s.d, `d:${s.m.id}`); o.put([s.m], "index"); t.oncomplete = () => (q.result.close(), r()); }; });
  }, S);
  // 絵の代わりに名前を出す（カードの絵はこの道具では読まない）
  const names = () => g.evaluate(() => document.querySelectorAll("img[alt]").forEach((e) => { if (e.dataset.nm) return; e.dataset.nm = 1; const n = e.alt.split("／")[0], l = n.match(/.{1,5}/g) || [""]; e.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140"><rect width="100" height="140" rx="5" fill="#41556f"/>${l.slice(0, 6).map((x, i) => `<text x="50" y="${26 + i * 19}" font-size="17" fill="#fff" text-anchor="middle" font-family="sans-serif">${x.replace(/[&<]/g, "")}</text>`).join("")}</svg>`); }));
  const shot = async (n) => { await names(); await wait(250); await g.screenshot({ path: `${process.argv[2]}/${process.argv[3] || "tate"}-${n}.png` }); };
  const wide = () => g.evaluate(() => [...document.querySelectorAll("[data-page]")].pop().querySelector("[data-pagebody]").scrollWidth <= innerWidth + 1);
  await tab("デッキ"); await wait(600);
  await page("振り返り", "振り返り", { keep: true });
  await page("1つの対戦", "振り返る", { keep: true });
  await wait(1200);
  const n = await g.locator('[aria-label$="ターン目"]').count(); let hit = 0;
  for (let i = 0; i < n && !hit; i++) { await g.locator('[aria-label$="ターン目"]').nth(i).click(); await wait(200); hit = await g.locator('[data-pick="p"]').count(); }
  ok("振り返りに、効果で選んだ物と理由が出る", hit > 0 && (await g.locator("[data-pickwhy]").first().innerText()).length > 8);
  await g.locator('[data-review="picks"]').scrollIntoViewIfNeeded(); await shot("1-選んだ物"); ok("横にはみ出さない（振り返り）", await wide());
  await page("この時の盤面", "この時の盤面を見る", { keep: true });
  await shot("2-選ぶ前の盤面"); ok("横にはみ出さない（盤面）", await wide());
  const cnt = async () => g.locator("[data-half]").count();
  ok("両方の盤面とマナが出る", (await cnt()) === 2 && (await g.locator("[data-mana]").count()) === 2);
  await press("選んだ後の盤面"); await shot("3-選んだ後の盤面");
  await g.evaluate(() => { const b = [...document.querySelectorAll("[data-pagebody]")].pop(); b.scrollTop = b.scrollHeight; }); await shot("4-下まで");
  await g.locator('[data-rz="bmana"]').click(); await wait(400); await shot("5-マナの中身"); ok("マナの中身が出る", (await g.locator("[data-rc]").count()) > 0); await back();
  for (let i = 0; i < 40; i++) { if (await g.locator('[data-rz="bbattle"] [data-rc], [data-rz="abattle"] [data-rc]').filter({ hasText: /下\d/ }).count()) break; if ((await press("1つ次")) === false) break; await wait(60); }
  const un = g.locator('[data-rz="bbattle"] [data-rc], [data-rz="abattle"] [data-rc]').filter({ hasText: /下\d/ });
  if (await un.count()) { await un.first().click(); await wait(500); await shot("6-下のカード"); ok("カードを押すと文と、下にあるカードが出る", await g.getByText(/下にあるカード（\d+枚）/).count() > 0); await back(); } else console.log("（重なったカードのある場面は、この見本にない）");
  ok("カードを閉じても盤面のページのまま", (await cnt()) === 2);
  await back(); ok("戻ると振り返り", (await cnt()) === 0 && (await g.locator('[data-review="picks"]').count()) === 1);
  await page("ターンの始めの盤面", "盤面をくわしく見る");
};
