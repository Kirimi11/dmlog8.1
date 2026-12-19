// クラウド保存（Googleログイン）の決まりのテスト：node tools/cloud-sync-test.mjs
// どのキーを置くか・両方変わった時のまとめ方・3つの値からの判断・大きい値の分け方（src/cloud/syncCore.js）
const S = await import(new URL("../src/cloud/syncCore.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const J = JSON.stringify;

// 置くキー・置かないキー
["matches", "matches_b123", "tournament_photos", "deck_lists", "saved_links", "boards_meta", "card_keywords", "dmlog_cpu_prof", "dmlog_theme", "carried_suggestions_b9", "opponent_deck_profiles"].forEach((k) => ok(S.isSyncedKey(k), `置く：${k}`));
["gemini_api_key", "dmlog_export_pw", "dmlog_vs_resume", "dmlog_vs_pid", "dmlog_cpu_plan", "dmlog_cpu_cand", "dmlog_cpu_job", "dmlog_cpu_demo", "dmlog_cpu_meta", "dmlog_last_backup", "dmlog_sync_base:u1", "dmlog_sync_code", "matchesX"].forEach((k) => ok(!S.isSyncedKey(k), `置かない：${k}`));

// まとめ方：対戦記録は両方
const m = (id, opp) => ({ id, date: "2026-12-01T12:00:00.000Z", opponent: opp, opponentDeck: "赤単", myDeck: "青黒", tournament: "CS", turnOrder: "first", result: "win" });
const mm = JSON.parse(S.mergeValue("matches", J([m("a", "A")]), J([m("b", "B")])));
ok(mm.length === 2 && mm.some((x) => x.id === "a") && mm.some((x) => x.id === "b"), "対戦記録：両方の端末の記録が残る");
ok(JSON.parse(S.mergeValue("matches_b1", J([m("a", "A")]), J([m("a", "A")]))).length === 1, "対戦記録：同じものは1つ（2つ目のタブのキーでも）");
const dl = JSON.parse(S.mergeValue("deck_lists", J([{ id: "d1", name: "X", cards: [] }]), J([{ id: "d2", name: "Y", cards: [{ n: "Z", q: 4 }] }])));
ok(dl.length === 2, "デッキ：両方");
const cs = JSON.parse(S.mergeValue("carried_suggestions", J({ opponent: { A: 2 } }), J({ opponent: { A: 5, B: 1 }, myDeck: { X: 1 } })));
ok(cs.opponent.A === 5 && cs.opponent.B === 1 && cs.myDeck.X === 1, "入力履歴：多いほうの回数");
const bm = JSON.parse(S.mergeValue("boards_meta", J({ boards: [{ id: "default", name: "メイン" }], activeBoardId: "default" }), J({ boards: [{ id: "default", name: "メイン" }, { id: "b2", name: "CS用" }], activeBoardId: "b2" })));
ok(bm.boards.length === 2 && bm.activeBoardId === "default", "タブ：両方・開いているタブはこの端末のまま");
ok(S.mergeValue("dmlog_theme", "red", "blue") === "red", "設定（テーマ）はこの端末のまま");
ok(S.mergeValue("dmlog_cpu_chat", null, "[1]") === "[1]", "この端末にないものはクラウドの値");
ok(S.mergeValue("matches", J([m("a", "A")]), null) === J([m("a", "A")]), "クラウドにないものはこの端末の値");
const cp = JSON.parse(S.mergeValue("dmlog_cpu_prof", J({ P: { lines: 3, uid: "u1", charge: { x: 1 } } }), J({ Q: { lines: 1, uid: "u2" } })));
ok(cp.P && cp.Q, "CPUの記録：両方の名前が残る");

// 3つの値からの判断
const H = S.hashOf;
ok(S.decide("matches", "x", "x", undefined).act === "same", "同じなら same");
ok(S.decide("matches", "a", "b", H("a")).act === "pull", "この端末が前のまま → クラウドの値（pull）");
ok(S.decide("matches", "a", null, H("a")).act === "pull" && S.decide("matches", "a", null, H("a")).value === null, "クラウドで消した → この端末も消す");
ok(S.decide("matches", "a", "b", H("b")).act === "push", "クラウドが前のまま → この端末の値を送る（push）");
const both = S.decide("matches", J([m("a", "A")]), J([m("b", "B")]), H("zzz"));
ok(both.act === "merge" && JSON.parse(both.value).length === 2, "両方変わった → まとめる");
const first = S.decide("matches", J([m("a", "A")]), J([m("b", "B")]), undefined);
ok(first.act === "merge" && JSON.parse(first.value).length === 2, "はじめての端末 → まとめる（消さない）");

// 大きい値を分ける
const big = "あ".repeat(S.CHUNK * 2 + 10);
const parts = S.splitValue(big);
ok(parts.length === 3 && parts.join("") === big, "大きい値は分けて、つなぐと元どおり");
const emo = "a".repeat(S.CHUNK - 1) + "😀" + "b";
const pe = S.splitValue(emo);
ok(pe.join("") === emo && !/[\ud800-\udbff]$/.test(pe[0]), "絵文字を途中で切らない");
ok(S.splitValue("").length === 1 && S.splitValue(null).length === 0, "空・なし");
// 引き継ぎコード
const c1 = S.makeCode((b) => { for (let i = 0; i < b.length; i++) b[i] = (i * 37 + 11) & 255; });
ok(c1.length === 16 && S.normCode(c1) === c1, "コードは16文字");
ok(S.normCode(S.showCode(c1).toLowerCase()) === c1 && S.showCode(c1).split("-").length === 4, "小文字・区切りつきで入れても同じコード（4文字×4）");
ok(S.normCode("ABCD-EFGH-JKLM-NPQ0") === null && S.normCode("short") === null, "まちがったコードは null（0・短い）");
ok(Math.log2(S.CODE_ABC.length) * 16 >= 80, "80ビット以上");

// BattleRecord.jsx の LOCAL_EXTRA_KEYS（書き出す範囲）と同じか
const { readFileSync } = await import("node:fs");
const src = readFileSync(new URL("../src/BattleRecord.jsx", import.meta.url), "utf8");
const lx = JSON.parse(/const LOCAL_EXTRA_KEYS = (\[[^\]]*\])/.exec(src)[1]);
ok(J([...lx].sort()) === J([...S.EXTRA_KEYS].sort()), "書き出しの LOCAL_EXTRA_KEYS とクラウドに置くキーが同じ");

console.log(fail ? `NG ${fail}` : "すべてOK");
process.exit(fail ? 1 : 0);
