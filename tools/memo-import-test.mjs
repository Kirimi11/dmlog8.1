// 12-27：メモの大会記録の読み取り（src/memoParse.js）と順位の貼り付け（src/rankPaste.js）。名前・日付は全部作り物
process.env.TZ = "Asia/Tokyo";
const { parseMemo, addSecs, makeCtx, findDups, buildImport, relearn, needLook, secReady } = await import("../src/memoParse.js");
const { mergeNew } = await import("../src/memoImportMerge.js");
const { parseStandings, findMe, guessEvent, parseMyList, putRank, eventsOf, linkOf } = await import("../src/rankPaste.js");
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}${JSON.stringify(a) === JSON.stringify(b) ? "" : `：${JSON.stringify(a)}`}`);
const M = (date, t, my, opp, turn, r, o = "") => ({ id: `${date}${t}${opp}${turn}${r}${Math.random()}`, date: new Date(`${date}T12:00:00+09:00`).toISOString(), tournament: t, myDeck: my, opponentDeck: opp, turnOrder: turn, result: r, opponent: o, note: "" });
const past = [
  M("2030-04-01", "ほしぞらcs", "青黒テスト丸", "赤単ためしバイク", "first", "win", "たろすけ"),
  M("2030-04-01", "ほしぞらcs", "青黒テスト丸", "ドロマー見本竜", "second", "lose"),
  M("2030-04-02", "ほしぞらcs昼", "青黒テスト丸", "緑単サンプル", "second", "lose"),
  M("2030-04-03", "MOONcs", "緑単サンプル", "白緑コトリ", "first", "win"),
];
const ctx = makeCtx({ matches: past, profiles: [{ deckType: "白緑コトリ", aliases: ["ことり白緑"] }], today: "2030-05-10" });
const row = (x) => [x.deck, x.opp, x.turn, x.result];
const P = (t, c = ctx) => parseMemo(t, c);

// 基本の形（区切りなし・見出しは読み飛ばす・同じ相手が何度も・大会の間に空の行なし・日付順でない）
let r = P(`4/20moon
見本竜はなこ先⭕️
赤単ためしバイク後❌
本戦
赤単ためしバイク後❌
白緑コトリたろすけ先〇
4/13ほしぞら
4/13ほしぞら
緑単サンプル後✕
ことり白緑先△`);
eq(r.secs.map((s) => [s.date, s.tournament]), [["2030-04-13", "ほしぞらcs"], ["2030-04-20", "MOONcs"]], "大会に分け、日付順に並べ、大会名を記録に合わせる（大文字小文字も）");
eq(r.secs[1].items.map(row), [["ドロマー見本竜", "はなこ", "first", "win"], ["赤単ためしバイク", "", "second", "lose"], ["赤単ためしバイク", "", "second", "lose"], ["白緑コトリ", "たろすけ", "first", "win"]], "デッキ・相手・先後・勝ち負けを分ける");
eq(r.secs[0].items.map(row), [["緑単サンプル", "", "second", "lose"], ["白緑コトリ", "", "first", "draw"]], "✕・△・別名");
ok(!r.lost.length && !r.secs.some((s) => s.items.some((x) => x.kind === "raw")), "本戦の行と2回目の1行目は、読めない行に数えない");
ok(r.secs[1].items[0].g.deck && !r.secs[1].items[1].g.deck, "略した名前だけ推測の印");
let d = findDups(r.secs, past, ctx);
eq(Object.keys(d.rows).length, 0, "同じ大会の中の同じ形の試合を二重にしない");
// 年：今日より先の月日は去年。曜日があれば合う年
eq(P("12/3ほしぞら\n緑単サンプル先⭕").secs[0].date, "2029-12-03", "年がない日付は、今日より前");
eq(P("2028年3月4日(土) ほしぞら\n緑単サンプル先⭕").secs[0].date, "2028-03-04", "年のある日付");
// 新しいデッキ：同じ書き出しが2つあれば分ける。直すとほかの行にも効く
r = P("4/20moon\nあたらし型ドラゴみかん先⭕\nあたらし型ドラゴりんご後❌\nなぞなぞ後⭕");
eq(r.secs[0].items.slice(0, 2).map((x) => [x.deck, x.opp, x.unk]), [["あたらし型ドラゴ", "みかん", true], ["あたらし型ドラゴ", "りんご", true]], "記録にないデッキ名を見つける");
ok(needLook(r.secs[0].items[2]), "分からないデッキは確かめる所に出る");
const c2 = { ...ctx, learn: { なぞ: "謎デッキ" } };
eq(relearn(r.secs, c2)[0].items[2].deck, "謎デッキ", "覚えた書き方をほかの行にも使う");
// いろいろな書き方
r = P("5/1 ほしぞらcs 緑単サンプル\n①赤単ためしバイク 先 ○\n2回戦 後攻 負け 見本竜 (はなこ)\n3. ○先 白緑コトリ\n4回戦\n白緑コトリ\n先攻 勝ち\nゆだんした\n5戦目 赤単ためしバイク 後攻\n3-1 ベスト8 64人");
eq([r.secs[0].myDeck, r.secs[0].rank, r.secs[0].people, r.secs[0].sum], ["緑単サンプル", "8", "64", { w: 3, l: 1 }], "1行目の自分のデッキ、順位、人数、成績");
eq(r.secs[0].items.filter((x) => x.kind === "m").map(row), [["赤単ためしバイク", "", "first", "win"], ["ドロマー見本竜", "はなこ", "second", "lose"], ["白緑コトリ", "", "first", "win"], ["白緑コトリ", "", "first", "win"], ["赤単ためしバイク", "", "second", null]], "番号・空白・語順・複数行・書き忘れ");
eq(r.secs[0].items.filter((x) => x.kind === "raw").map((x) => x.raw), ["ゆだんした"], "読めない行は元の文を残す");
// 関係ないメモ・日付のないかたまり
r = P("買い物\n牛乳\n卵\n\nほしぞら\n緑単サンプル先⭕\n赤単ためしバイク後❌\n\n4/20moon\n白緑コトリ先⭕\n洗剤を買う\n電池\n電話する");
eq([r.secs.length, r.secs[0].date, r.secs[1].date, r.secs[1].tournament], [2, "2030-04-20", "", "ほしぞらcs"], "日付のない大会は最後に、日付が空のまま");
ok(!secReady({ ...r.secs[1], myDeck: "あ" }), "日付がなければ入らない");
eq(r.lost.length, 2, "関係ない文は、使わなかった文へ");
// 二重：保存済みと比べる
r = P("4/1ほしぞら\n赤単ためしバイクたろすけ先⭕\n見本竜後❌\n緑単サンプル先⭕");
d = findDups(r.secs, past, ctx);
eq(r.secs[0].items.map((x) => d.rows[x.id] || ""), ["in", "in", ""], "入力済みの試合だけに印");
r.secs[0].myDeck = "青黒テスト丸";
let b = buildImport(r.secs, d, { matches: past, points: [], name: ctx.name });
eq([b.entries.length, b.entries[0].opponentDeck, b.entries[0].date], [1, "緑単サンプル", "2030-04-01T03:00:02.000Z"], "まだの試合だけ、同じ日の後ろに入る");
const same = "4/20moon\n白緑コトリ先⭕\n緑単サンプル後❌\n";
r = P(same + same.replace("4/20moon", "4/20 MOONcs"));
d = findDups(r.secs, past, ctx);
eq(r.secs.length, 1, "同じメモを2回貼っても1回と数える");
{
  // 1大会ずつ続けて貼る：前の分に足す。直した所は残り、同じメモは足さない
  let a = P("4/20moon\nあたらし型ドラゴみかん先⭕");
  a.secs[0].myDeck = "緑単サンプル";
  a.secs[0].items.push({ id: "z", kind: "m", raw: "", name: "", w: "", deck: "手で足した", opp: "", turn: null, result: "win", note: "", g: {}, touched: true });
  let v = addSecs(a.secs, P("4/13ほしぞら\nあたらし型ドラゴりんご後❌").secs, ctx);
  eq([v.same, v.secs.map((s) => s.date), v.secs[1].myDeck, v.secs[1].items.length], [0, ["2030-04-13", "2030-04-20"], "緑単サンプル", 2], "続けて貼ると足され、直した所は残る");
  eq(v.secs.map((s) => [s.items[0].deck, s.items[0].opp]), [["あたらし型ドラゴ", "りんご"], ["あたらし型ドラゴ", "みかん"]], "別々に貼ったメモどうしからも、新しいデッキ名を見つける");
  v = addSecs(v.secs, P("4/20moon\nあたらし型ドラゴみかん先⭕").secs, ctx);
  eq([v.same, v.secs.length], [1, 2], "直した後に同じメモを貼っても足さない");
}
b = buildImport(r.secs, d, { matches: past, points: [], name: ctx.name });
eq([b.entries.length, b.rest.length], [0, 1], "自分のデッキがまだの大会は残す");
const mix = mergeNew([{ date: "2030-04-20" }, { date: "2030-04-02T00" }], [{ date: "2030-04-03" }, { date: "2030-04-01" }]);
eq(mix.map((x) => x.date), ["2030-04-20", "2030-04-03", "2030-04-02T00", "2030-04-01"], "新しい順に混ぜる");
// 数百試合でも重くない
let big = ""; for (let i = 0; i < 60; i++) { big += `${(i % 4) + 1}/${(i % 28) + 1}大会${i}\n`; for (let k = 0; k < 8; k++) big += `${["赤単ためしバイク", "見本竜", "白緑コトリ", `謎${i}の${k}`][k % 4]}ひと${k}${k % 2 ? "先⭕" : "後❌"}\n`; }
const t0 = Date.now(); r = P(big); findDups(r.secs, past, ctx);
ok(r.secs.reduce((n, s) => n + s.items.length, 0) === 480 && Date.now() - t0 < 1500, `60大会480試合：${Date.now() - t0}ミリ秒`);

// ---- 順位 ----
const evs = eventsOf([...past, M("2030-04-20", "MOONcs", "緑単サンプル", "x", "first", "win", "はなこ"), M("2030-04-21", "MOONcs", "緑単サンプル", "x", "first", "win", "べつのひと")], [{ tournament: "ほしぞらcs", date: "2030-04-01", rank: 4, points: 100 }]);
eq(evs.filter((e) => e.need).length, 4, "順位もポイントもまだの大会");
const flat = "MOONCS in 作り物の店\n最終順位\n決勝\n順位\n名前\n1\nはなこ\n840pt\n2\n1234\n420pt\n8\nため🍎\n84pt\n9\nためし\n棄権\nやめた人";
const st = parseStandings(flat);
eq([st.length, st[0].people, st[0].title], [1, 5, "MOONCS in 作り物の店"], "1マスずつ改行された順位表");
eq(findMe(st[0].rows, "ため🍎\nため").map((x) => [x.rank, x.pts]), [[8, 84]], "名前全体が同じ人だけ（絵文字の違いはならす）");
eq(guessEvent(st[0], evs, "2030-05-10").key, "2030-04-20|MOONcs", "当たった相手の名前で、同じ名前の大会から選ぶ");
eq(parseStandings("順位\t名前\n1\tはなこ840pt\n2\tため 420pt")[0].rows.map((x) => [x.rank, x.name, x.pts]), [[1, "はなこ", 840], [2, "ため", 420]], "1行に並んだ順位表");
eq(findMe([{ name: "ため" }, { name: "ため🍎" }, { name: "ため🍊" }], "ため🍇").length, 3, "決められない時は、本人に選んでもらう");
eq(parseMyList("2030/04/20 MOONCS 作り物の店\n3位 420pt", evs, "2030-05-10"), [{ key: "2030-04-20|MOONcs", rank: 3, pts: 420, people: null }], "自分の成績の一覧");
eq(putRank([{ id: "a", tournament: "MOONcs", date: "2030-04-20", rank: 5, points: 0 }], evs.find((e) => e.key === "2030-04-20|MOONcs"), { rank: 3, pts: 42 }, true).map((p) => [p.rank, p.points]), [[5, 42]], "貼った時は、空いている所だけ埋める");
eq((linkOf({ tournament: "MOONcs" }, [{ title: "ほしぞら", url: "https://a.example" }, { title: "moon", url: "https://b.example" }]) || {}).url, "https://b.example", "主催のページ");
console.log(ng ? `${ng} NG` : "memo-import ALL OK");
process.exit(ng ? 1 : 0);
