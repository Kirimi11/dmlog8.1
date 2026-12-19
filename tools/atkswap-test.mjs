// 担当 revswap：革命チェンジ・侵略・Jチェンジを使えるか（攻撃を始めたクリーチャーが離れた・入れ替わった後）と、ブレイクするシールドを選べるか：node tools/atkswap-test.mjs
const A = await import(new URL("../src/fx/atkSwap.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };

// 攻撃を始めた直後：使える
const a0 = { id: "A", target: "player", oid: "A" };
ok(A.atkKindOpen(a0, "change") && A.atkKindOpen(a0, "invade") && A.atkKindOpen(a0, "jchange"), "攻撃を始めた直後は革命チェンジ・侵略・Jチェンジを使える");

// 革命チェンジで入れ替わった後：入れ替わった先が条件を満たしていても使えない（Q&A 46235・40284）
const a1 = A.atkAfterSwap(a0, "X");
ok(a1.id === "X" && a1.oid === "A" && a1.sw === 1, "入れ替えた後は oid（攻撃を始めたクリーチャー）が残り、別のクリーチャーの印がつく");
ok(!A.atkKindOpen(a1, "change"), "入れ替わった後は2枚目の革命チェンジを使えない（ユーザーの報告の不具合）");
ok(!A.atkKindOpen(a1, "invade"), "入れ替わった後は侵略も使えない（Q&A 40284）");
ok(!A.atkKindOpen(a1, "jchange") && !A.atkKindOpen(a1, "jclimb"), "入れ替わった後は Jチェンジ・Jクライムも使えない");
ok(A.atkKindOpen(a1, "ddd") && A.atkKindOpen(a1, "chance"), "D・D・D・アタック・チャンスは入れ替えではないので関係ない");
const a2 = A.atkAfterSwap(a1, "Y");
ok(a2.oid === "A", "2回入れ替えても攻撃を始めたクリーチャーは最初のもの");

// Jチェンジで入れ替わった後
const aj = A.atkAfterSwap(a0, "J", { jsw: 1 });
ok(aj.jsw === 1 && !A.atkKindOpen(aj, "change"), "Jチェンジで入れ替わった後も革命チェンジは使えない");
ok(!A.atkKindOpen({ id: "A", jsw: 1 }, "change"), "前の形（jsw だけ）でも使えない");

// 離れた後（自分の能力・相手の効果のどちらでも）：Q&A 49148・アゴクイのQ&A
ok(!A.atkKindOpen({ ...a0, gone: "self" }, "change"), "自分の能力で離れた後は革命チェンジを使えない（前は使えていた）");
ok(!A.atkKindOpen({ ...a0, gone: "other" }, "change"), "相手の効果で離れた後は革命チェンジを使えない");
ok(!A.atkKindOpen({ ...a0, gone: "self" }, "invade"), "離れた後は侵略も使えない");
ok(/離れた/.test(A.atkSwapWhy({ ...a0, gone: "self" }, "ボルシャック・ドギラゴン")), "離れた時の理由の文");
ok(/入れ替わって/.test(A.atkSwapWhy(a1, "ボルシャック・ドギラゴン")), "入れ替わった時の理由の文");

// 侵略・進化は同じクリーチャー（sw はつかない）→ そのあとの革命チェンジは使える（Q&A 48937）
const ai = { ...a0, id: "D" };
ok(A.atkKindOpen(ai, "change"), "侵略で進化した後も革命チェンジは使える（同じクリーチャー）");

// 「使わない」を選んだ後
ok(!A.atkKindOpen({ ...a0, nodecl: 1 }, "change") && A.atkKindOpen({ ...a0, nodecl: 1 }, "ddd"), "「使わない」の後は侵略・革命チェンジを出さない");

// 条件：攻撃を始めた時と解決する時の両方（Q&A 48946・40836）
const m = (f, c) => !!c && c.r.includes(f.race);
const f = { race: "ドラゴン" };
ok(A.atkCondOk(f, { r: ["ドラゴン"] }, { r: ["ドラゴン"] }, m), "両方ドラゴンなら使える");
ok(!A.atkCondOk(f, { r: ["ドラゴン"] }, { r: ["ゼニス"] }, m), "侵略で条件に合わなくなったら使えない（Q&A 40836・37815）");
ok(!A.atkCondOk(f, { r: ["ゼニス"] }, { r: ["ドラゴン"] }, m), "攻撃を始めた時に条件に合わなければ使えない（Q&A 48946）");
ok(!A.atkCondOk({ loose: 1 }, { r: [] }, { r: [] }, m), "読み取れない条件は「条件に合う」にしない（手で確認）");
ok(!A.atkCondOk(f, null, { r: ["ドラゴン"] }, m), "攻撃を始めたクリーチャーが分からなければ使えない");

// ブレイクするシールドを選べるか（509.3）
ok(A.shieldPickLock({}) === null, "何も残っていなければ選べる");
ok(/効果の処理/.test(A.shieldPickLock({ busy: true, name: "ボルシャック・ドギラゴン" })), "自分の効果の処理が残っていれば選べない");
ok(/相手/.test(A.shieldPickLock({ opp: true })), "相手の画面が処理中なら選べない");
ok(/使うか決めて/.test(A.shieldPickLock({ decl: true })), "使える侵略・革命チェンジが残っていれば選べない");

console.log(fail ? `NG ${fail}` : "すべてOK");
process.exit(fail ? 1 : 0);
