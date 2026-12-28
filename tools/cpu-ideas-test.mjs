// 考え方の教え（12-28。src/cpuIdeas.js・cpuTalk.js）：node tools/cpu-ideas-test.mjs
// ①言い方を変えた教えを受け取る ②具体的な決まりは今までどおり ③聞き返し（どっちでもない・同じ選択肢を出さない） ④Gemini に渡す物・返ってきた物 ⑤動きへのつながり
const { lookup } = await import("./cpu-rl/common.mjs");
const C = await import("../src/cpu.js");
const T = await import("../src/cpuTalk.js");
const LT = await import("./local-talk.mjs"); // 前の控えの読み方（アプリからは外した。型の読み取りの部品のテスト用）
const K = await import("../src/cpuThink.js");
const I = await import("../src/cpuIdeas.js");
const H = await import("../src/cpuRecheck.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK  " : "NG  ") + m), c || ng++);
const reset = () => ["dmlog_cpu_prof", "dmlog_cpu_chat", "dmlog_cpu_lessons", "dmlog_cpu_recheck", "dmlog_cpu_reach", "dmlog_cpu_proposals", "dmlog_cpu_flags"].forEach((k) => localStorage.removeItem(k));
const les = () => C.loadLes(C.ALL_ME, null, true), ids = () => les().flatMap((l) => l.ideas || []);
const cards = ["カンゴク入道", "PP-「P」"], noAi = { readKey: async () => "" };
const say = async (t, o = {}) => (await new Promise((r) => setTimeout(r, 2)), (o.ai && o.ai !== noAi ? T.talkCpu : LT.talkLocal)(t, { scene: null, cards, card: lookup, ai: noAi, ...o })); // 同じ時刻の発言にしない

// ---- ① ----
const SAY = [
  ["ohand", "相手が手札に戻したカードはちゃんと覚えといて、次のターンにそれを出してくる前提で動いて"],
  ["ohand", "チェンジで手札に帰ったやつとか、サーチで見せたやつって相手が持ってるの確定じゃん。それ込みで考えてほしい"],
  ["ohand", "向こうのハンドで割れてるカードを頭に入れてプレイして"],
  ["ohand", "相手が何を抱えてるか分かってる分だけでも計算に入れてほしい"],
  ["onext", "自分のターンだけじゃなくて、返しに相手が何をしてくるかまで考えてから決めて"],
  ["onext", "次の相手ターンに耐えられるかどうかで動きを選んで"],
  ["onext", "ターンエンドする前に、相手の番で何されたら困るか考えて"],
  ["trig", "盾を殴る前に、トリガー引かれたらどうなるかを想定して"],
  ["trig", "トリガーケアを意識して攻撃して"],
  ["manaread", "相手のマナの色と枚数を見て、次に出てきそうなカードを予想して"],
  ["manaread", "何もしないでターンを返してきたら、手札が弱いんだなって読んでほしい"],
  ["board", "まず相手の場を片付けることを考えてほしい"],
  ["board", "盤面有利を取り続けるのを第一に考えて"],
  ["allin", "ケアしきれないものは割り切っていいよ"],
  ["allin", "どうせ次で負けるなら、トリガーがないことにかけて殴り切ったほうがいい"],
  ["odeck", "相手のデッキタイプごとに戦い方を変えてほしい"],
  ["plan", "勝ち筋から逆算してカードを使って"],
  ["count", "相手がもう4枚使ったカードは残ってないんだから、警戒しなくていい"],
  ["race", "先に倒しきれるのがどっちかを計算してから攻めるか守るか決めて"],
  ["res", "手札の枚数で相手に差をつけていくことを大事にして"],
  ["hide", "手札に何があるか相手に読まれないようにプレイして"],
];
const miss = [];
for (const [w, t] of SAY) { reset(); const r = await say(t); if (!ids().includes(w) || !r.includes(I.ideaOf(w).got)) miss.push(w + "：" + t); }
ok(!miss.length, `言い方を変えた教え${SAY.length}個を受け取り、何を覚えたかを言う${miss.length ? "／" + miss.join("／") : ""}`);
ok(I.IDEAS.every((x) => x.got && x.act && x.desc && x.name && (x.st !== "lean" || x.lean.every((l) => K.cleanLean(l)))), "どの考え方にも、覚えた事・変わる動き・Gemini への説明がある");

// ---- ② ----
const RULE = [
  ["相手の手札が2枚以下なら強気に攻めて", (l) => l.lean[0].a === "atk" && l.cond[0].k === "ohand"],
  ["相手の手札が5枚以上の時は攻撃しないで", (l) => l.lean[0].v < 0 && l.cond[0].k === "ohand"],
  ["《PP-「P」》はマナに置かないで", (l) => l.lean[0].a === "charge" && l.lean[0].v < 0],
  ["除去は相手の大きいクリーチャーまで温存して", (l) => l.lean[0].a === "use" && l.lean[0].v < 0],
  ["次のターンにとどめを刺されそうならブロッカーを出して", (l) => l.cond[0].k === "oLeth"],
  ["S・トリガーを踏んでも負けない盤面を作ってから殴って", (l) => /作ってから攻める/.test(l.say)],
];
const bad = [];
for (const [t, f] of RULE) { reset(); await say(t); const l = les()[0]; if (!l || !f(l)) bad.push(t); }
ok(!bad.length, "場面とカードのはっきりした決まりは、今までどおり読む" + bad.join("／"));
ok(["序盤はマナを伸ばして", "手札は使い切って", "相手のブロッカーを先に倒して", "相手のクリーチャーを手札に戻してから攻撃して", "手札に《カンゴク入道》がある時は1マナ残して"].every((t) => !I.readIdea(t)), "カードや枚数の話を、考え方と取りちがえない");
reset(); await say("トリガー込みで考えてから殴って"); ok(!les().some((l) => /待つ/.test(l.say)), "「考えてから殴って」を、盤面がそろうまで待つ話にしない");

// ---- ③ ----
reset();
const X = "相手の番の時に、うまい感じにしてほしい";
let r1 = await say(X); let r2 = await say(X);
ok(r1 !== r2 && /近いのはどれ|相手の話/.test(r1 + r2), "同じ事を2回言われても、同じ聞き返しをしない");
let r3 = await say(X); let r4 = await say(X);
ok(r3 === r4 && /聞き直すのはここまで/.test(r3 + r4), "それでもだめなら、聞くのをやめて、つなげられていないと正直に言う");
reset();
r1 = await say("なんかもっとこう、いい感じに頼むよ");
r2 = await say("どっちでもない");
ok(!les().some((l) => /どっちでもない/.test(l.src)) && /相手の話/.test(r2) && /自分の話/.test(r2), "「どっちでもない」は教えにせず、相手の話か自分の話かを聞く");
r3 = await say("相手の話");
ok(/1\. /.test(r3) && /どれでもない/.test(r3) && !les().some((l) => l.src === "相手の話"), "「相手の話」には、近い考え方を番号で出す");
const k = (/(\d)\. 盤面を取る/.exec(r3) || [])[1];
r4 = await say(k + "番");
ok(ids().includes("board") && les().every((l) => !/番$/.test(l.src)) && !les().some((l) => l.unread), "番号で答えたら覚えて、読めなかった前の話を片づける");
reset(); await say("なんかもっとこう、いい感じに頼むよ"); await say("どっちでもない"); await say("自分"); r1 = await say("どれでもない");
ok(/ここまで/.test(r1) && les().length === 1 && les()[0].unread, "「どれでもない」なら、聞くのをやめて言葉だけ残す");
reset(); r1 = await say("相手の手札のことをもっと意識してほしい");
ok(!/手札を1枚は残す|手札を使い切る/.test(r1), "相手の手札の話に、自分の手札の選択肢を出さない");
reset(); await say("相手の手札で見えてるカードは覚えて次の動きを読んで"); r1 = await say("相手の手札で見えてるカードは覚えて次の動きを読んで");
ok(/もう覚えている/.test(r1) && ids().filter((x) => x === "ohand").length === 1, "もう覚えている考え方は、増やさずにそう言う");
r1 = await say("相手の手札で見えてるカードは覚えてる？"); ok(/うん、覚えている/.test(r1), "たずねられたら、今どうしているかを答える");
reset(); r1 = await say("こっちの狙いが相手にバレないように動いて"); ok(/まだ動きにはできない/.test(r1) && les()[0].unread, "まだ動きにできない考え方は、正直に言って残す");
ok(/もうしている/.test((reset(), await say("相手の返しのターンまで考えて動いて"), K.lessonSub(les()[0]))), "もうしている事は、一覧にもそう出る");

// ---- ④ Gemini ----
const ai = (j, box = {}) => ({ readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async (_k, p) => ((box.p = p[0].text), JSON.stringify(j)) });
reset(); const box = {};
r1 = await say("相手の手札で分かってる分は覚えて", { ai: ai({ reply: "見えたカードは覚えておくね。", lessons: [{ say: "見えた相手の手札を覚える", think: ["ohand", "うそ"], lean: [] }] }, box) });
ok(/think/.test(box.p) && /ohand：/.test(box.p) && /だれの話か/.test(box.p) && /前の会話で出した選択肢/.test(box.p), "Gemini に、考え方の一覧と、だれの話か・聞き返しの決まりを渡す");
ok(ids().join() === "ohand" && !les()[0].unread && /変わる動き/.test(r1), "Gemini の答えの考え方を覚え、変わる動きを言う（知らない id は捨てる）");
reset(); r1 = await say("相手の表情を見て", { ai: ai({ reply: "表情か。", lessons: [{ say: "相手の様子を見る", lean: [] }] }) });
ok(les()[0].unread && /まだ動きにはつなげられていない/.test(r1), "一覧にない考え方は、つなげられていないと言って残す");
reset(); await say("なんかいい感じに", {}); await say("どっちでもない", { ai: ai({ reply: "そっか。", lessons: [{ say: "どっちでもない", lean: [] }] }) });
ok(!les().some((l) => /どっちでもない/.test((l.src || "") + (l.say || ""))), "Gemini が「どっちでもない」を教えにしようとしても、覚えない");
reset(); r1 = await say("あのさ、もっとこう", { ai: { readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async () => { throw new Error("busy"); } } });
ok(r1 === "" && !les().length && C.loadChat().slice(-1)[0].hold, "Gemini が使えなかった時は、返事を作らず、覚えず、返事待ちにする");

// ---- ⑤ ----
reset(); await say("相手の手札で見えてるカードは覚えて次の動きを読んで", { keys: ["自分：あるデッキ"] });
ok(C.loadLes(C.ALL_ME, ["青銅の鎧"]).some((l) => l.ideas.includes("ohand")), "どのCPU・どのデッキで教わっても、全部の対戦に渡る");
ok(C.taughtList ? C.taughtList([C.ALL_ME]).lessons[0].unread === false : true, "「覚えたこと」に、動きにつながった教えとして出る");
reset(); await say("ジリ貧になるなら賭けに出ていいよ"); const L = C.loadLes(C.ALL_ME);
ok(K.leanOf(L, "atk", null, { oLeth: true }).v > 1 && K.leanOf(L, "atk", null, { oLeth: false }).v < 0.5, "割り切りは、次に負けそうな時だけ攻撃に寄せる");
reset(); await say("相手の盤面を残さないことを優先して考えて"); ok(K.leanOf(C.loadLes(C.ALL_ME), "cr", null, {}).v > 1, "盤面を取る教えは、クリーチャーへの攻撃に寄せる");
// 前に読めなかった教えの読み直し
reset(); C.addLes([C.ALL_ME], [{ src: "向こうのハンドで割れてるカードを頭に入れてプレイして", say: "", cond: [], not: [], lean: [], unread: true }]);
const f = H.findReach({ cards }).fixes; ok(f.length === 1 && f[0].lessons[0].ideas[0] === "ohand", "前に読めずに残した教えも、読み直して「改善の提案」に出す");
if (ng) process.exit(1);
