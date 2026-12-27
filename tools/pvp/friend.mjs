// フレンド（12-27）を、画面2つ〜3つで通す：npx vite build のあと PW=/tmp/pw node tools/pvp/friend.mjs --part 1|2|3 [--shot フォルダ]
//   1：コードで登録 → 承認 → 一覧から招待 → 部屋 → 決着　2：合言葉の対戦中に申請 → 承認　3：登録 → 引き継ぎ → 新しい端末から招待して対戦（前の端末も開いたまま）
// 部屋も置き場もこの機械のメモリの中だけ
import fs from "node:fs"; import path from "node:path";
import { serve, browser, person, ROOT } from "./lib.mjs";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const part = +arg("part", 1), SHOT = arg("shot", "");
const decks = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/headless/bench-decks.json"), "utf8")).decks, deck = (n) => decks.find((d) => d.name.includes(n));
let ng = 0; const ok = (c, m, x) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}${c || x === undefined ? "" : " " + JSON.stringify(x)}`); };
const S = await serve({ sync: true }), br = await browser(), all = [];
const P = async (name, w, h, seed) => { const p = await person(br, S.url, { name, deck: deck(seed % 2 ? "レッドゾーン" : "ジョーカーズ"), w, h, seed }); all.push(p); return p; };
const shot = async (p, n) => { if (SHOT) { fs.mkdirSync(SHOT, { recursive: true }); await p.g.screenshot({ path: path.join(SHOT, n + ".png") }); } };
const B = (p, re) => p.g.locator("button", { hasText: re });
const click = async (p, re, ms = 25000) => { await B(p, re).first().click({ timeout: ms }); await p.g.waitForTimeout(350); };
const see = (p, s, ms = 30000) => p.g.locator(s).first().waitFor({ state: "visible", timeout: ms }).then(() => true, () => false);
const text = (p, s) => p.g.locator(s).first().innerText();
const openF = async (p) => { await click(p, /^設定$/); await click(p, /^フレンド/); if (!(await see(p, '[data-friend="mycode"]'))) throw new Error("フレンドの画面が開かない：" + (await p.g.locator("body").innerText()).slice(0, 300)); return (await text(p, '[data-friend="mycode"]')).trim(); };
const setName = async (p, n) => { await p.g.fill('[aria-label="フレンドに見せる名前"]', n); await p.g.click('[data-friend="savename"]'); await p.g.waitForTimeout(500); };
const pick = async (p) => { await p.g.locator("button", { hasText: /このデッキで対戦する/ }).first().click({ timeout: 25000 }); };
const start = async (a, b) => {
  for (const p of [a, b]) await B(p, /^対戦開始$/).first().waitFor({ timeout: 40000 });
  for (const p of [a, b]) await B(p, /^対戦開始$/).first().click({ timeout: 25000 });
  return Promise.all([a, b].map((p) => p.g.waitForFunction(() => document.querySelector('[data-zone="hand"] [data-cid]') && !/対戦ルーム/.test(document.body.innerText), null, { timeout: 40000 }).then(() => true, () => false)));
};
const menu = async (p) => { await p.g.evaluate(() => { const b = [...document.querySelectorAll("button")].filter((x) => x.offsetWidth && /メニュー/.test((x.getAttribute("aria-label") || "") + x.innerText)); b.length && b[0].click(); }); await p.g.waitForTimeout(500); };
const resign = async (p, q) => {
  await menu(p); await click(p, /投了する/); await p.g.locator('[data-ask="ok"]').click(); 
  return (await see(q, "text=/^勝ち$/")) && (await see(p, "text=/^負け$/"));
};
const wide = async (p, n) => { const r = await p.g.evaluate(() => { const out = [...document.querySelectorAll('[data-friend] button, [data-friend] input, [data-friendask]')].filter((e) => e.offsetWidth).map((e) => [e.innerText || e.ariaLabel, e.getBoundingClientRect()]).filter(([, r]) => r.left < -0.5 || r.right > innerWidth + 0.5).map(([t]) => t); return { out, w: document.scrollingElement.scrollWidth - innerWidth }; }); ok(!r.out.length, `${n}：横にはみ出さない`, r); };
const names = (p) => p.g.locator("[data-friend-row]").evaluateAll((l) => l.map((e) => e.getAttribute("data-friend-row")));
const register = async (a, b, an, bn) => {
  const ca = await openF(a), cb = await openF(b); await setName(a, an); await setName(b, bn);
  await a.g.fill('[data-friend="code"]', cb); await a.g.click('[data-friend="add"]');
  ok(await see(a, "text=申請を送りました"), "コードを入れて申請"); ok(!(await a.g.locator("body").innerText()).includes(bn), "承認されるまで、相手の名前は出ない");
  await shot(a, "1-申請した"); return { ca, cb };
};
const invite = async (a, b, bn, an) => {
  await a.g.locator(`[data-friend-row="${bn}"] [data-friend="invite"]`).click();
  ok(await see(a, '[data-friend="wait"]'), "返事を待つ窓"); await shot(a, "3-招待を送った");
  ok(await see(b, '[data-friend="inv"]', 65000), "相手に招待が届く"); ok((await text(b, '[data-friend="inv"]')).includes(an), "だれからの招待か分かる"); await shot(b, "4-招待が届いた"); await wide(b, "招待の窓");
  await b.g.locator('[data-friend="inv"] button', { hasText: "受ける" }).click();
  ok(await see(a, "text=対戦に使うデッキを選ぶ", 15000) && (await see(b, "text=対戦に使うデッキを選ぶ")), "2人とも、デッキを選ぶ画面へ（合言葉なし）");
  ok(!/fr-[0-9a-f]{6}/.test((await a.g.locator("body").innerText()) + (await b.g.locator("body").innerText())), "部屋の番号は画面に出ない"); await shot(a, "5-デッキを選ぶ");
  await pick(a); await pick(b); await see(a, '[data-friend="room"]'); await a.g.waitForTimeout(3000); await shot(a, "6-部屋"); await shot(b, "6-部屋-横");
  ok((await start(a, b)).every(Boolean), "同じ部屋で対戦が始まる");
};
try {
  if (part === 1) {
    const a = await P("A", 440, 956, 1), b = await P("B", 956, 440, 2); await register(a, b, "ゆうた", "たろう");
    ok(await see(b, '[data-friend="req"]', 65000), "申請が届く"); await shot(b, "2-申請が届いた-横"); await wide(b, "フレンドの画面（横）"); await wide(a, "フレンドの画面（縦）");
    await click(b, /^承認する$/); ok(await see(b, '[data-friend-row="ゆうた"]'), "承認した側の一覧に出る"); ok(await see(a, '[data-friend="toast"]', 45000), "フレンドになった知らせ"); ok(await see(a, '[data-friend-row="たろう"]', 5000), "申請した側の一覧にも出る");
    await a.g.waitForFunction(() => /オンライン/.test(document.querySelector("[data-friend-row]").innerText), null, { timeout: 30000 }); await shot(a, "2-一覧"); await shot(b, "2-一覧-横");
    await click(b, /^閉じる$/); await invite(a, b, "たろう", "ゆうた");
    await menu(a); ok(!(await a.g.locator('[data-menu="friend"]').count()), "もうフレンドの部屋には、申請のボタンを出さない"); await a.g.keyboard.press("Escape"); await a.g.reload(); await a.g.waitForTimeout(2500);
    await openF(a); await shot(a, "7-部屋に戻る"); await click(a, /^部屋に戻る$/); await pick(a); ok(await a.g.waitForFunction(() => /続きから再開/.test(document.body.innerText), null, { timeout: 15000 }).then(() => true, () => false), "読み直しても、部屋に戻って続きから");
    ok(await resign(a, b), "決着まで進む");
    // もう一戦：フレンドの部屋のまま次の対戦が始まり、手での移動は止まり、「臨時で動かす」へは行ける
    for (const p of [a, b]) { await click(p, /^もう一戦/); await p.g.waitForTimeout(900); }
    ok((await Promise.all([a, b].map((p) => p.g.waitForFunction(() => document.querySelectorAll('[data-zone="hand"] [data-cid]').length >= 5 && !document.querySelector('[data-rematch="1"]'), null, { timeout: 30000 }).then(() => true, () => false)))).every(Boolean), "フレンドの部屋で、もう一戦が始まる"); await a.g.waitForTimeout(3500);
    const me = (await a.g.locator("button", { hasText: /^ターン終了/ }).count()) ? a : b; // 後攻の1ターン目より前は出ないので、自分の番の人で見る
    const tmp = await menu(me).then(() => me.g.locator("button", { hasText: /臨時で動かす/ }).count()); ok(tmp > 0, "メニューに「臨時で動かす」がある"); await shot(me, "7-もう一戦"); await me.g.keyboard.press("Escape"); await me.g.waitForTimeout(500);
    ok(await resign(b, a), "2戦目も決着"); await a.g.waitForTimeout(4500); ok(await see(a, "text=対戦ルーム") && !(await a.g.locator("[data-friendask]").count()), "終わった後の待合画面");
    await click(a, /^部屋を出る$/); await a.g.locator('[data-ask="ok"]').click(); await a.g.waitForTimeout(500);
    await openF(a); ok(!(await a.g.locator("text=部屋に戻る").count()), "出た部屋には戻るボタンを出さない"); ok(/対戦中/.test(await text(a, "[data-friend-row]")), "相手はまだ部屋にいるので「対戦中」"); await shot(a, "8-対戦中");
  }
  if (part === 2) {
    const a = await P("A", 440, 956, 1), b = await P("B", 956, 440, 2);
    for (const p of [a, b]) { await click(p, /^デッキ$/); await p.g.locator("text=人と対戦").first().click(); await p.g.fill('input[placeholder^="合言葉"]', "friend-test"); await shot(p, "p2-合言葉-" + p.name); await click(p, /^デッキを選ぶ/); await pick(p); }
    ok((await start(a, b)).every(Boolean), "合言葉の対戦が始まる"); await a.g.waitForTimeout(3500);
    await menu(a); await shot(a, "p2-メニュー"); await a.g.locator('[data-menu="friend"]').click(); await see(a, '[data-friend="ask"]'); await a.g.fill('[aria-label="相手に見せる名前"]', "ゆうた"); await shot(a, "p2-申請する"); await wide(a, "申請の窓"); await a.g.locator('[data-friend="send"]').click();
    ok(await see(a, "text=フレンド申請を送りました"), "メニューから申請"); ok(await see(b, "text=相手からフレンド申請が届きました"), "相手の画面に一言だけ出る（盤面は止まらない）"); await shot(b, "p2-届いた-横");
    ok(!(await b.g.locator('[data-friend="newreq"]').count()), "対戦中は、窓を出さない");
    await a.g.waitForTimeout(2500); ok(await resign(a, b), "決着"); await shot(b, "p2-終わった-横"); await b.g.locator("[data-friendask=got]").first().click(); await see(b, '[data-friend="ask"]'); await b.g.waitForTimeout(800);
    ok((await text(b, '[data-friend="ask"]')).includes("ゆうた"), "だれからの申請か分かる"); await b.g.fill('[aria-label="相手に見せる名前"]', "たろう"); await shot(b, "p2-承認する-横"); await wide(b, "承認の窓"); await click(b, /^承認する$/);
    ok(await see(b, "[data-friendask=friend]"), "承認した側は「フレンドです」"); ok(await see(a, "[data-friendask=friend]", 45000), "申請した側も「フレンドです」に変わる"); await shot(a, "p2-フレンドです");
    ok(await a.g.locator('[data-rematch="1"], button:has-text("もう一戦"), button:has-text("次の対戦をはじめる")').count() > 0, "もう一戦はそのまま使える");
    await click(a, /^部屋を出る$/); await a.g.locator('[data-ask="ok"]').click(); await openF(a); ok((await names(a)).join() === "たろう", "一覧に入っている");
  }
  if (part === 3) {
    const a = await P("A", 440, 956, 1), b = await P("B", 956, 440, 2), { ca } = await register(a, b, "ゆうた", "たろう"); await see(b, '[data-friend="req"]', 65000); await click(b, /^承認する$/); await see(a, '[data-friend-row="たろう"]'); await click(b, /^閉じる$/); await click(a, /^閉じる$/);
    const sc = await a.g.evaluate(() => localStorage.getItem("dmlog_sync_code")), d = await P("D", 440, 956, 3);
    const cd = await openF(d); await setName(d, "新しい端末"); ok(cd !== ca, "新しい端末には、別のコードがもうある"); await click(d, /^閉じる$/);
    await click(d, /^引き継ぎ・書き出し・容量/); await click(d, /別の端末のコードを入れる/); await d.g.fill('[aria-label="引き継ぎコード"]', sc); await shot(d, "p3-引き継ぎ"); await click(d, /^このコードにする$/);
    ok(await see(d, '[data-friend="choose"]', 40000), "どちらのコードを使うか聞く"); const t = await text(d, '[data-friend="choose"]'); ok(t.includes(ca) && t.includes(cd), "2つのコードが見える", t); await shot(d, "p3-選ぶ"); await wide(d, "選ぶ窓");
    await d.g.click('[data-friend="use-key"]'); await d.g.waitForTimeout(1500); ok((await openF(d)) === ca && (await names(d)).join() === "たろう", "同じフレンドコードとフレンドが続く", await names(d)); await shot(d, "p3-引き継いだ後");
    ok((await openF(a)) === ca, "前の端末も同じコードのまま"); await click(a, /^閉じる$/); await d.g.waitForTimeout(1000);
    await invite(d, b, "たろう", "ゆうた"); ok(!(await a.g.locator("text=対戦に使うデッキを選ぶ").count()), "前の端末は、勝手に部屋へ動かない"); ok(await resign(d, b), "新しい端末で決着まで");
    const st = await d.g.evaluate(() => JSON.stringify(localStorage)), key = await d.g.evaluate(async (c) => { const x = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("dmlog-friend:" + c)); return [...new Uint8Array(x)].map((y) => y.toString(16).padStart(2, "0")).join(""); }, sc);
    ok(!JSON.stringify([...globalThis.__dmlogFriends, ...globalThis.__dmlogRooms, ...globalThis.__dmlogSync]).includes(key) && !(await d.g.locator("body").innerText()).includes(key) && !st.includes(key), "本人の印は、置き場・画面・端末の保存に出ない");
  }
} catch (e) { ng++; console.log("NG 止まった：" + String(e.message).slice(0, 700)); for (const p of all) await shot(p, `止まった-${part}-${p.name}`); }
for (const p of all) ok(!p.errs.length, `${p.name} の画面にエラーなし`, p.errs.slice(0, 4));
ok(!S.net.bad.filter((c) => c >= 500).length, "サーバーのエラーなし");
await br.close(); S.srv.close(); console.log(ng ? `NG ${ng}` : "ALL OK"); process.exit(ng ? 1 : 0);
