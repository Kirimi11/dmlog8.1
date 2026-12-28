// page-open.mjs の順番：画面の名前と開き方（a 記録・設定　b デッキ　c 対戦　d 持ち主だけの画面など）
export default async ({ g, press, page, back, tab, ok, wait, st, part }) => {
  const has = (t) => g.getByText(t, { exact: true }).filter({ visible: true }).count();
  if (part("a")) { // 記録・分析・設定
    await g.evaluate(() => scrollTo(0, 300)); await wait(200);
    await page("対戦を記録", "対戦結果を追加");
    if (await has("大会前のまとめ")) await page("大会前のまとめ", "大会前のまとめ");
    await tab("分析");
    await page("週別ポイント内訳", ["期間獲得ポイント", "週別の内訳を見る"], { by: "button" });
    if (await has("まとめて直す")) await page("記録をまとめて直す", "まとめて直す");
    await tab("設定");
    await page("配色を選ぶ", "配色を変える");
    await page("不具合を報告する", "不具合を報告する");
    if (await has("届いた報告")) await page("届いた報告", "届いた報告");
    if (await has("パスワードを変える")) await page("パスワードを変える", "パスワードを変える");
    await press("相手デッキ図鑑"); await page("相手デッキを登録", /相手デッキを登録|新しく登録|追加/);
  }
  if (part("b")) { // デッキ
    await tab("デッキ");
    await page("CPUとチャット", "CPUとチャット");
    await page("振り返り", "振り返り", { by: "button" });
    await page("自己対戦", "CPUの自己対戦");
    await page("CSシミュレーター", ["CSシミュレーター", async () => { await g.locator("[data-cssim] textarea").first().fill("ジョーカーズ 9"); }]);
    await page("CSシミュレーター（もう一度）", "CSシミュレーター", { keep: true });
    ok("書きかけが残っている", (await g.locator("[data-cssim] textarea").first().inputValue()) === "ジョーカーズ 9");
    await press("この内容で始める"); await wait(2500);
    if (await press("自分を1人混ぜる")) { const s = await st(); ok("自分のデッキを選ぶ：上に重なって開く", s.n === 2 && s.full, JSON.stringify(s)); await back(); ok("戻るとCSシミュレーター", (await st()).n === 1); }
    await back();
    if (await has("デッキの方針")) await page("デッキの方針", "デッキの方針");
    await page("CPUと構築する", "CPUと構築する"); await wait(300);
    await press("デッキ作成");
    await page("デッキを比べる", [async () => { await g.locator('button[aria-label$="のほかの操作"]').first().evaluate((e) => e.click()); await wait(400); }, "ほかのデッキと比べる"]);
    await press("カード検索"); await wait(1500);
    await page("カードの詳細", async () => { const l = g.locator("img").filter({ visible: true }); if (!(await l.count())) return false; await l.nth(3).evaluate((e) => { let x = e; while (x && !x.onclick && !Object.keys(x).some((k) => k.startsWith("__reactProps") && x[k].onClick)) x = x.parentElement; x && x.click(); }); });
    if (await press(/^タグ/)) { await wait(300); if ((await st()).n) { const s = await st(); ok("タグ：1つのページ", s.full && s.top, JSON.stringify(s)); await back(); } }
    await back(); ok("デッキの中の画面も「戻る」で最初の画面へ", (await has("人と対戦")) > 0);
  }
  if (part("c")) { // 対戦
    await tab("デッキ"); await press("プレイマット"); ok("プレイマット：戻るで閉じる", (await g.locator("[data-matsettings]").count()) === 1); await back(); ok("プレイマットが閉じた", !(await g.locator("[data-matsettings]").count()));
    await press("好きな盤面で練習"); await press("新しい盤面を作る"); await wait(1200);
    await back(); await wait(600); await back(); ok("盤面を作る画面からも、戻るで最初の画面へ", (await has("人と対戦")) > 0);
    await press("CPUと対戦"); await wait(2500); await press("このCPUと対戦する"); await wait(4500);
    await page("使うデッキを選ぶ", "デッキを変える");
    await page("CPUのデッキを選ぶ", "CPUのデッキを変える");
    await page("待合画面のチャット", async () => { await g.locator("button").filter({ visible: true, hasText: /^チャット/ }).first().evaluate((e) => e.click()); });
    await press("対戦開始"); await wait(5000);
    ok("対戦が始まる", (await g.locator("[data-cid]").count()) > 3);
    const cards = await g.locator("[data-cid]").count();
    await page("メニュー", async () => { await g.locator('button[aria-label="メニュー"]').filter({ visible: true }).last().evaluate((e) => e.click()); }, { keep: true });
    await press(/^ログ/); let s = await st(); ok("ログ：1つのページ", s.n === 1 && s.full && s.top && s.t === "ログ", JSON.stringify(s)); await back();
    await g.locator('button[aria-label="メニュー"]').filter({ visible: true }).last().evaluate((e) => e.click()); await wait(400); await press("マーク解説"); s = await st(); ok("マーク解説：1つのページ", s.full && s.top && s.t === "マーク解説", JSON.stringify(s)); await back();
    while ((await st()).n) await back();
    ok("ページを閉じても盤面は残っている", (await g.locator("[data-cid]").count()) >= cards - 1);
    await back(); ok("対戦中の「戻る」は、確かめる窓が出る", (await g.locator("[data-askbox]").count()) === 1, await g.evaluate(() => document.body.innerText.slice(-200)));
    await g.screenshot({ path: `${process.argv[2]}/ask-${process.argv[3] || "tate"}.png` });
    await back(); ok("もう一度「戻る」は「やめる」と同じ・盤面は残る", !(await g.locator("[data-askbox]").count()) && (await g.locator("[data-cid]").count()) > 3);
    await back(); await g.locator('[data-ask="ok"]').click(); await wait(1500); ok("「閉じる」で閉じる", !(await g.locator("[data-cid]").count()));
  }
  if (part("d")) { // 持ち主だけの画面・記録の中・その他
    await g.evaluate(() => { for (const k of ["deck", "lab", "build", "train"]) localStorage.setItem("dmlog_unlock_" + k, "test"); }); await g.reload(); await wait(1800); // この試験の中だけの印
    await page("記録をまとめて直す", "まとめて直す");
    await tab("設定");
    await page("届いた報告", async () => { await g.getByText("届いた報告", { exact: true }).last().evaluate((e) => e.closest("button").click()); await wait(1200); });
    await page("パスワードを変える", async () => { await g.getByText("パスワードを変える", { exact: true }).last().evaluate((e) => e.closest("button").click()); await wait(800); });
    await tab("デッキ");
    await page("デッキの方針", async () => { await g.getByText("デッキの方針", { exact: true }).last().evaluate((e) => e.closest("button").click()); await wait(800); });
    await press("好きな盤面で練習"); await press("新しい盤面を作る"); await wait(1200);
    await page("盤面に置くカード", async () => { const l = g.locator("button").filter({ visible: true, hasText: /足す|置く|＋|\+/ }); if (!(await l.count())) return false; await l.first().evaluate((e) => e.click()); await wait(600); });
    await back(); await wait(400); await back(); await wait(400);
    if (!(await has("CSシミュレーター"))) await tab("デッキ");
    await press("CSシミュレーター"); await g.locator("[data-cssim] textarea").first().fill("ジョーカーズ 40\nレッドゾーン 24"); await press("この内容で始める"); await wait(2500);
    await g.screenshot({ path: `${process.argv[2]}/cs-${process.argv[3] || "tate"}.png` });
  }
};
