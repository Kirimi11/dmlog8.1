// TopTier の動画から学んだ考え方（src/cpuTopTier.js）のテスト：node tools/cpu-toptier-test.mjs
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const T = await import(new URL("../src/cpuTopTier.js", import.meta.url).href);
const P = await import(new URL("../src/cpuPrinciples.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const W1 = () => 1;
// 種類
ok(T.ttTags({ t: "呪文", e: "自分の山札の上から4枚を見る。その中から1枚を手札に加え、残りを好きな順序で山札の下に置く。" }).look === 1, "山札の上から見る効果は look");
ok(T.ttTags({ t: "クリーチャー", a: ["このクリーチャーをバトルゾーンに出した時、自分のシールドを1つ手札に加える。"] }).selfShield === 1, "自分のシールドを手札に加えるカードは selfShield");
ok(!T.ttTags({ t: "呪文", e: "相手のシールドを1つ選び、持ち主の手札に加える。" }).selfShield, "相手のシールドは selfShield にしない");
// 勝つまでのターン数
const k = T.clocks({ myBrk: 3, oBrk: 1, oshield: 2, shield: 5 });
ok(k.my === 1 && k.op === 6, "勝つまでのターン数：自分1・相手6");
// 先ドロー
const draw = { cost: 2, tags: { spell: 1, draw: 1 } };
ok(T.ttFx("use", draw, { free: 5, hand: 4, turn: 4 }, W1) > 0, "先ドロー：マナが残るならドローを先に");
ok(T.ttFx("use", draw, { free: 2, hand: 4, turn: 4 }, W1) === 0, "先ドロー：使ったらマナが残らないなら足さない");
// テンポ
const rem = { cost: 3, tags: { spell: 1, removal: 1 } };
ok(T.ttFx("use", rem, { myBrk: 4, oBrk: 1, oshield: 2, shield: 5, oboard: 1 }, W1) < 0, "テンポ：自分が先に勝てるなら除去は後回し");
ok(T.ttFx("use", rem, { myBrk: 1, oBrk: 4, oshield: 5, shield: 2, oboard: 2 }, W1) > 0, "テンポ：遅れているなら除去を先に");
ok(T.ttFx("edge", null, { myBrk: 4, oBrk: 1, oshield: 2, shield: 5 }, W1) > 0, "テンポ：先に勝てるなら攻撃したほうがよい");
ok(T.ttFx("edge", null, { lethal: true, oLeth: true }, W1) === 0, "とどめの時は何もしない");
// ターンを渡すと負ける
ok(T.ttFx("atk", null, { oLeth: true }, W1) > 0, "ターンを渡すと負けるなら攻める");
// 後攻のシールド減らし
const sc = { cost: 2, tags: { creature: 1 }, tt: { selfShield: 1 } };
ok(T.ttFx("use", sc, { first: false, turn: 2 }, W1) < 0, "後攻：シールドを減らすカードは出しにくく");
ok(T.ttFx("use", sc, { first: true, turn: 2 }, W1) > 0, "先攻：シールドを減らすカードは少し出しやすく");
ok(T.ttFx("use", sc, { turn: 2 }, W1) === 0, "先攻か分からなければ何もしない");
// 考え方の一覧・教え方
["drawFirst", "tempoRace", "passLose", "shieldCost"].forEach((x) => ok(P.PRINC.some((p) => p.k === x), `考え方の一覧に ${x}`));
const pr = { w: Object.fromEntries(P.PRINC.map((p) => [p.k, p.w0])), otype: "" };
ok(P.princFx(pr, "use", draw, { free: 5, hand: 4, turn: 4 }) > 0, "princFx から先ドローが効く");
const off = { w: { ...pr.w, drawFirst: 0 }, otype: "" };
ok(P.princFx(off, "use", draw, { free: 5, hand: 4, turn: 4 }) === 0, "強さ0（消した）なら効かない");
ok(P.TEACH.some(([k, re]) => k === "drawFirst" && re.test("先ドローを意識して")), "「先ドロー」で教えられる");
ok(P.TEACH.some(([k, re]) => k === "passLose" && re.test("ターンを渡すと負けるなら殴る")), "「ターンを渡すと負ける」で教えられる");
// 動画のまとめ（デッキごとの回し方）
const G = await import(new URL("../src/cpuGuide.js", import.meta.url).href);
const RZ = ["轟く邪道 レッドゾーン", "キユリのASMラジオ", "キャディ・ビートル", "ピザスターのアンティハムト", "神判のカルマ コットン／ジャッジ・水晶チャージャー", "鬼星の絆 フウジン天＆ライジン天", "ハンプティ・ルピア", "世界のY チャクラ・デル・フィン"];
const bg = G.builtinGuide(RZ);
ok(bg && /レッドゾーン/.test(bg.arch), "レッドゾーンのデッキにレッドゾーンのまとめが合う");
ok(!G.builtinGuide(["ボルシャック・ドラゴン", "アクア・ハルカス", "デーモン・ハンド", "ナチュラル・トラップ", "ホーリー・スパーク"]), "関係ないデッキには合わない");
const sg = G.slimGuide(G.parseGuide(JSON.stringify(bg), RZ));
ok(Object.values(sg.roles).every((r) => r === "early" || r === "boost"), "役わりは序盤・マナ加速だけ入れる");
ok(Object.keys(sg.want).every((n) => bg.roles[n] === "fin"), "予定のターンは切り札だけ");
ok(sg.turns.length > 0 && !!sg.win, "動き・勝ち方の文は残す");
const mem2 = await G.learnGuide({ name: "テスト", cards: RZ.map((n) => [n, 1]) }, { builtinOnly: true });
ok(mem2 && mem2.ok && /TopTier/.test(mem2.arch) && /youtube\.com\/watch\?v=/.test(mem2.src[0].u), "Gemini なしで覚え、出どころに動画を残す");
ok((await G.learnGuide({ name: "x", cards: [["ボルシャック・ドラゴン", 4], ["アクア・ハルカス", 4], ["デーモン・ハンド", 4], ["ナチュラル・トラップ", 4], ["ホーリー・スパーク", 4]] }, { builtinOnly: true })) === null, "合わないデッキは何もしない（Gemini も呼ばない）");
if (fail) process.exit(1);
