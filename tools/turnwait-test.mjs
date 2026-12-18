// 担当 turnwait：ターンのはじめ・ターンの終わりの効果（相手の画面で処理するものも）が終わるまで、ドロー・ターンを渡す・次のターンに進まない判断のテスト
import { readFileSync } from "node:fs";
import { turnPhaseOf, turnAckTag, turnOppBusy, turnGate, TURN_ACK_MAX, TURN_FORCE_MS, sqBusy, sqWaitNeed } from "../src/fx/turnwait.js";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const now = 1_000_000;

// 場面
ok(turnPhaseOf({}) === null, "ふだんは場面なし（番号を付けない）");
ok(turnPhaseOf({ passAfter: true }) === "end", "ターンの終わり");
ok(turnPhaseOf({ startPh: true }) === "start", "ターンのはじめ");
ok(turnPhaseOf({ osDone: true }) === "oppstart", "相手のターンのはじめ");
ok(turnPhaseOf({ oeWait: true }) === "oppend", "相手のターンの終わり");

// 番号を付ける
let n = 0;
const mk = () => `q${++n}`;
ok(!turnAckTag({ t: "act" }, null, mk).aq, "場面がなければ付けない");
ok(!turnAckTag({ t: "turn" }, "end", mk).aq, "act・req 以外には付けない");
ok(!!turnAckTag({ t: "req", text: "手で処理" }, "start", mk).aq, "手で処理してもらう効果（req）にも付ける");
ok(!turnAckTag({ t: "act", aq: "atk1" }, "end", mk).aq, "攻撃中の番号が付いたものはそのまま");
{ const r = turnAckTag({ t: "act", text: "手札を1枚捨てる" }, "end", mk); ok(r.aq === "q2" && r.msg.aq === "q2" && r.msg.text === "手札を1枚捨てる", "ターンの終わりに送る効果に番号"); }

ok(!!turnAckTag({ t: "loop", acts: [] }, "end", mk).aq, "ループでまとめて送る効果にも付ける");

// 呪文の解決中に送った効果（公式Q&A 49660・49661）
ok(sqWaitNeed([{ k: "oact" }, { k: "self", to: "battle" }], 0), "続き（このカードを出す）があれば待つ");
ok(!sqWaitNeed([{ k: "oact" }], 0), "最後の手順なら待たない");
ok(!sqWaitNeed([{ k: "oact" }, { k: "finish" }, { k: "x", skipped: true }], 0), "飛ばす手順・終わりだけなら待たない");
ok(sqBusy({ kind: "oppfx", steps: [{}], i: 0, wait: [] }, []), "相手が選んでいる間（送られた効果）は返事をしない");
ok(sqBusy({ kind: "creature", steps: [{}], i: 0, wait: [{ kind: "selfdisc" }] }, []), "捨てられる時の置換（バイケン）が待機中なら返事をしない");
ok(sqBusy(null, [{ kind: "selfdisco" }]), "待機に入れたばかりの置換も待つ");
ok(!sqBusy({ kind: "creature", steps: [{}], i: 0, wait: [{ kind: "creature" }] }, []), "「出た時」は待たない（アナザー・ワールドの出た時より呪文の続きが先：Q&A 49661）");
ok(!sqBusy(null, []), "何もなければ返事をする");

// 返事待ち
ok(!turnOppBusy({}, now), "返事待ちなし");
ok(turnOppBusy({ a: now - 1000 }, now), "返事待ちあり");
ok(!turnOppBusy({ a: now - TURN_ACK_MAX - 1 }, now), "5分たった返事待ちは数えない");

// 進めるか
ok(turnGate({ phase: "end", local: false, opp: false }).go, "何も処理していなければ進む");
ok(turnGate({ phase: "end", local: true, opp: false, waited: 99999 }).hold, "自分の効果が処理中なら待つ");
ok(turnGate({ phase: "end", local: false, opp: true, waited: 99999 }).hold, "相手が処理中なら、長く待っても自動では進まない");
ok(!turnGate({ phase: "end", local: false, opp: true, waited: 1000 }).canSkip, "すぐには「待たずに進める」を出さない");
ok(turnGate({ phase: "end", local: false, opp: true, waited: TURN_FORCE_MS + 1 }).canSkip, "15秒たったら「待たずに進める」");
ok(!turnGate({ phase: "end", local: true, opp: true, waited: TURN_FORCE_MS + 1 }).canSkip, "自分の効果が処理中なら出さない");
ok(!turnGate({ phase: "start", local: false, opp: true, cpu: true, waited: TURN_FORCE_MS + 1 }).canSkip, "CPUは待たずに進めない");
ok(/相手にターンを渡します/.test(turnGate({ phase: "end", opp: true }).msg), "ターンの終わりの知らせ");
ok(/ドローします/.test(turnGate({ phase: "start", opp: true }).msg), "ターンのはじめの知らせ");
ok(/自分のターンを始めます/.test(turnGate({ phase: "oppend", opp: true }).msg), "相手のターンの終わりの知らせ");

// 流れ：ターンの終わりの効果で相手に送った効果 → 相手の actack が来るまで渡さない
{
  const pend = {};
  const passAfter = true;
  const r = turnAckTag({ t: "act", text: "相手は手札を1枚選び、捨てる" }, turnPhaseOf({ passAfter }), mk);
  pend[r.aq] = now;
  ok(!turnGate({ phase: "end", local: false, opp: turnOppBusy(pend, now + 20000) }).go, "相手が選んでいる間はターンを渡さない");
  delete pend[r.aq]; // actack
  ok(turnGate({ phase: "end", local: false, opp: turnOppBusy(pend, now + 20000) }).go, "相手の処理が終わったら渡す");
}

// SoloPlay.jsx に組み込まれているか（つなぎ忘れの確認）
const src = readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
const has = (re, m) => ok(re.test(src), m);
has(/turnTag\(atkAckTag\(msg\)\)/, "送る効果に番号を付ける");
has(/if \(turnOppWait\(\)\) return void turnHoldOn\("end"\)/, "ターンを渡す前に相手を待つ");
has(/if \(turnOppWait\(\)\) return void turnHoldOn\("oppstart"\)/, "osdone の前に相手を待つ");
has(/oeWaitRef\.current && turnOppWait\(\)\) return void turnHoldOn\("oppend"\)/, "次の自分のターンの前に相手を待つ");
has(/osWaitRef\.current \|\| turnOppWait\(\)\) return void turnHoldOn\("start"\)/, "ドローの前に相手を待つ");
has(/oeWaitRef\.current = true/, "相手のターンの終わりの場面");
ok(!/20000\);\s*\n\s*}\s*\n\s*const later2/.test(src), "20秒で勝手にドローしない");
has(/!fxRef\.current && !pendRef\.current\.length\) turnDraw\(\); \/\/ 担当 turnwait/, "待機に入れたばかりのターンのはじめの効果より先にドローしない");
has(/待たずに進める/, "「待たずに進める」ボタン");
has(/const tw = setInterval\(\(\) => \{[\s\S]{0,200}y\.sq === sqKey && !sqWaiting\(sqKey\)\) \{\s*clearInterval\(tw\);\s*fxNext\(\);/, "返事が先に届いていたら、待つ手順に戻ってきた時にすぐ続きへ（止まらない）");
has(/if \(!fxOn \|\| !vsPick\) return;\s*setVsPick\(null\)/, "効果が始まったら攻撃する相手を選ぶ画面を閉じる");
has(/sqTag\(turnTag\(atkAckTag\(msg\)\)\)/, "呪文の解決中に送る効果に sq を付ける");
has(/if \(m\.sq\) sqAckWhenCalm\(m\.sq\)/, "受けた側は置換まで終わったら sqack");
has(/y\.k === "oppwait" && y\.sq === m\.sq\) fxNext\(\)/, "sqack で続きへ");
has(/const w = sqWrap\(steps, i, \(\) => vsOact\(x, f\.name \|\| ""\)\)/, "自動の手順で送る効果も待つ");
has(/return fxNext\(sqW \? \[sqW\] : \[\]\)/, "選んで送る効果も待つ");
has(/if \(m\.aq\) ackWhenCalm\(m\.aq\); \/\/ 担当 turnwait：ループ/, "ループで受けた効果の返事");
has(/msg\.t !== "act" && msg\.t !== "loop"\) \|\| !live\.current\.atk/, "攻撃中のループも待つ");
has(/data-turnwaitbtn="1"/, "待っている間は「Nターン目へ」を出さない");
has(/vs && st\.turn > 0 && !st\.ended && startWaiting\(\) \? \(/, "ターンのはじめの効果を待っている間は「ターン終了」を出さない");
has(/if \(vs && startWaiting\(\) && live\.current\.turn > 0 && !live\.current\.ended\) return flash/, "ドロー前はターンを終えない");
has(/!WAIT_STEP_K\.has\(y\.k\)/, "「手順 N/M」に相手を待つ手順を数えない");
has(/const WAIT_STEP_K = new Set\(\["oppwait", "atkwait"\]\)/, "待つだけの手順");
has(/const sqW = sqWrap\(fx\.steps, fx\.i, \(\) => vsOact\(h2rq \? \{ \.\.\.x, rq: h2rq \} : x/, "ハンデスの置き換え待ち（rq）と相手の処理待ち（sq）を両方付ける");
has(/fx\.steps\[fx\.i\]\.k === "oppwait"\)\)\) \{/, "CPUは効果の途中で相手を待つ間は動かない");
has(/if \(vs && \(turnHoldRef\.current \|\| \(drawRef\.current && osWaitRef\.current\)/, "CPUは相手を待っている間は動かない");
has(/if \(vs && oeWaitRef\.current && turnOppWait\(\)\) \{\s*turnHoldOn\("oppend"\)/, "「ターン目へ」を押しても相手のターンの終わりの効果を待つ");
has(/r\.aq && vsSend\(\{ t: "actack", aq: r\.aq \}\)/, "「処理した」で相手に知らせる");
has(/if \(m\.aq && cpuMode\) vsSend\(\{ t: "actack", aq: m\.aq \}\)/, "CPUは手で処理する効果をすぐ知らせる（止まらない）");

console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
