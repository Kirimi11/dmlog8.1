// 担当 turnwait：ターンのはじめ・ターンの終わりの効果（相手の画面で処理するものも）が終わるまで、ドロー・ターンを渡す・次のターンに進まない判断のテスト
import { readFileSync } from "node:fs";
import { turnPhaseOf, turnAckTag, turnOppBusy, turnGate, TURN_ACK_MAX, TURN_FORCE_MS, sqBusy, sqWaitNeed, actGate, mainAckTag } from "../src/fx/turnwait.js";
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
ok(sqBusy({ kind: null, steps: [], i: 0, wait: [{ kind: "strig", decl: true }] }, []) && sqBusy({ kind: "spell", stg: true, steps: [{ k: "draw" }], i: 0, wait: [] }, []), "送った効果で割れたシールドのS・トリガーと、それで唱えた呪文も待つ（Q&A 40961）");
ok(!sqBusy({ kind: "creature", steps: [{}], i: 0, wait: [{ kind: "creature" }] }, []), "「出た時」は待たない（アナザー・ワールドの出た時より呪文の続きが先：Q&A 49661）");
ok(!sqBusy(null, []), "何もなければ返事をする");

// 担当 orderwait（12-25）：7777777 の順番選び（s7do）・封印（seal）にも番号を付けて待つ／相手がつながっている間は15秒で「待たずに進める」を出さない
ok(!!mainAckTag({ t: "s7do", costs: [1] }, true, mk).aq && !!turnAckTag({ t: "s7do" }, "end", mk).aq && !!mainAckTag({ t: "seal" }, true, mk).aq, "7777777 の順番選び・封印にも番号");
ok(!mainAckTag({ t: "s7top" }, true, mk).aq && !mainAckTag({ t: "turn" }, true, mk).aq, "見せてもらうだけ・ターン終了には付けない");
ok(!actGate({ kind: "end", opp: true, waited: 200000, live: true }).canSkip && actGate({ kind: "end", opp: true, waited: 300001, live: true }).canSkip && actGate({ kind: "end", opp: true, waited: 16000 }).canSkip, "つながっている間は5分、切れていれば15秒");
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
has(/turnDraw\(\); \/\/ 担当 turnwait：効果（待機に入れたばかりの効果・あとから待機に入る効果も）がすべて終わるのを見張ってから/, "待機に入れたばかりのターンのはじめの効果より先にドローしない");
has(/待たずに進める/, "「待たずに進める」ボタン");
has(/const tw = setInterval\(\(\) => \{[\s\S]{0,200}y\.sq === sqKey && !sqWaiting\(sqKey\)\) \{\s*clearInterval\(tw\);\s*fxNext\(\);/, "返事が先に届いていたら、待つ手順に戻ってきた時にすぐ続きへ（止まらない）");
has(/if \(!fxOn \|\| !vsPick\) return;\s*setVsPick\(null\)/, "効果が始まったら攻撃する相手を選ぶ画面を閉じる");
has(/sqTag\(mainTag\(turnTag\(atkAckTag\(msg\)\)\)\)/, "呪文の解決中に送る効果に sq を付ける（自分のターン中に送る効果にも番号）");
has(/if \(m\.sq\) sqAckWhenCalm\(m\.sq, sqBase, !!m\.ef\)/, "受けた側は置換まで終わったら sqack");
has(/y\.k === "oppwait" && y\.sq === m\.sq\) fxNext\(\)/, "sqack で続きへ");
has(/const w = sqWrap\(steps, i, \(\) => vsOact\((?:rqG \? \{ \.\.\.x, rq: rqG \} : )?x, f\.name \|\| ""\)\)/, "自動の手順で送る効果も待つ");
has(/return fxNext\(sqW \? \[sqW\] : \[\]\)/, "選んで送る効果も待つ");
has(/if \(m\.aq\) ackWhenCalm\(m\.aq\); \/\/ 担当 turnwait：ループ/, "ループで受けた効果の返事");
has(/\(!ACK_T\.has\(msg\.t\) \|\| msg\.t === "req"\) \|\| \(!def && \(!\(live\.current\.atk/, "攻撃中のループも待つ");
has(/data-turnwaitbtn="1"/, "待っている間は「Nターン目へ」を出さない");
has(/vs && st\.turn > 0 && !st\.ended && startWaiting\(\) \? \(/, "ターンのはじめの効果を待っている間は「ターン終了」を出さない");
has(/if \(vs && startWaiting\(\) && live\.current\.turn > 0 && !live\.current\.ended\) return flash/, "ドロー前はターンを終えない");
has(/!WAIT_STEP_K\.has\(y\.k\)/, "「手順 N/M」に相手を待つ手順を数えない");
has(/const WAIT_STEP_K = new Set\(\["oppwait", "atkwait", "atkdecl"\]\)/, "待つだけの手順");
has(/const sqW = sqWrap\(fx\.steps, fx\.i, \(\) => vsOact\(h2rq \? \{ \.\.\.x, rq: h2rq \} : x/, "ハンデスの置き換え待ち（rq）と相手の処理待ち（sq）を両方付ける");
has(/\["oppwait", "h2wait"[^\]]*\]\.includes\(fx\.steps\[fx\.i\]\.k\)\)\)\) \{/, "CPUは効果の途中で相手を待つ間は動かない");
has(/if \(vs && \(\(!myFx && s0\.oppAtk && s0\.oppAtk\.shq && !s0\.oppAtk\.shA\)[^\n]{0,60}\|\| \(!myFx && \(turnHoldRef\.current \|\| \(drawRef\.current && osWaitRef\.current\)\)\)/, "CPUは相手を待っている間は動かない");
has(/if \(vs && oeWaitRef\.current && turnOppWait\(\)\) \{\s*turnHoldOn\("oppend"\)/, "「ターン目へ」を押しても相手のターンの終わりの効果を待つ");
has(/r\.aq && vsSend\(\{ t: "actack", aq: r\.aq \}\)/, "「処理した」で相手に知らせる");
has(/if \(m\.aq && cpuMode\) vsSend\(\{ t: "actack", aq: m\.aq \}\)/, "CPUは手で処理する効果をすぐ知らせる（止まらない）");

// ---------- 効果の処理がすべて終わるまで次の行動をしない（actGate） ----------
ok(actGate({ kind: "atk" }).go, "何も残っていなければ進める");
{ const g = actGate({ kind: "atk", local: true, cpu: false, waited: 99999 }); ok(g.hold && !g.canSkip && g.why === "local", "自分の効果の処理中は攻撃しない（待たずに進めるは出さない）"); }
{ const g = actGate({ kind: "use", opp: true, cpu: false, waited: 1000 }); ok(g.hold && !g.canSkip && /相手が効果を処理/.test(g.msg), "相手の処理中（S・トリガーなど）は召喚しない"); }
ok(actGate({ kind: "end", opp: true, cpu: false, waited: TURN_FORCE_MS + 1 }).canSkip, "15秒たったら「待たずに進める」");
ok(!actGate({ kind: "end", opp: true, cpu: true, waited: TURN_FORCE_MS * 9 }).canSkip, "CPUは「待たずに進める」を出さない（返事を待つ）");
ok(actGate({ kind: "atk", req: true }).hold && actGate({ kind: "end", req: true }).hold, "手で処理の依頼が残っている間は攻撃・ターン終了しない");
ok(actGate({ kind: "use", req: true }).go && actGate({ kind: "charge", req: true }).go && actGate({ kind: "draw", req: true }).go, "手で処理の依頼のためにカードを動かす・引くのは止めない");
{ let k = 0; const r = mainAckTag({ t: "act" }, true, () => `g${++k}`); ok(r.aq === "g1" && r.msg.aq === "g1", "自分のターン中に送る効果に番号"); }
ok(!mainAckTag({ t: "act" }, false, () => "x").aq, "相手のターン中（S・トリガーで送る効果など）は付けない（相手の画面で処理中として待たれる）");
ok(!mainAckTag({ t: "act", aq: "a1" }, true, () => "x").aq && !mainAckTag({ t: "turn" }, true, () => "x").aq, "番号付き・効果以外には付けない");
has(/const useAny = \(id, skipAlt, battle\) => \{\s*if \(actHold\("use"\)\) return;/, "召喚・唱える・「使う」へのドラッグを止める");
has(/const attack_ = \(id, target, tidx(?:, mzOk)?\) => \{\s*if \(actHold\("atk", /, "攻撃（ドラッグ・CPU）を止める");
has(/const endTurn = \(\) => \{\s*if \(st\.turn > 0 && !st\.ended && actHold\("end", /, "ターン終了を止める");
has(/const draw_ = \(n = 1\) => \{\s*if \(actHold\("draw"\)\) return;/, "ドローのボタンを止める");
has(/if \(!why && actHold\("charge"\)\) return null;/, "マナチャージを止める");
ok((src.match(/chargeGo\(/g) || []).length === 1 && (src.match(/if \(!handMove\(\[sel\], "mana"/g) || []).length === 2 && /handMove\(\[id\], to,/.test(src), "マナに置くボタン・ドラッグのどれも、同じ1か所（moveGate）で止める");
has(/if \(actHold\("use"\)\) return; \/\/ 担当 turnwait\s*done\(\);\s*o\.run\(\);/, "手札以外から使うボタンも止める");
has(/if \(kind === "use" && vs && vsTurnRef\.current === "opp"\) return \{ go: true \};/, "相手のターン中の対応（ニンジャ・ストライクなど）は止めない");
has(/const g = st\.turn > 0 \? actGateNow\("draw"\)[\s\S]{0,300}data-drawbtn=\{why \? "off" : "on"\}/, "ドローできないときはドローのボタンを薄くして理由を出す");
has(/const manual = !!\(y && y\.k === "note"/, "効果を手で処理している手順では、カードを動かす・引くのは止めない");
has(/atkEndWaitRef\.current\.length > 0 && now - trigWaitAtRef\.current < TURN_ACK_MAX/, "ブレイク後、相手のS・トリガーの処理が終わる（trigdone）まで相手の処理中とみなす");
has(/\(trigWaitAtRef\.current = waitNow\(\)\)/, "S・トリガー待ちの時刻を覚える（5分で待つのをやめる）");
has(/mainAckRef\.current\.pend\[m\.aq\]/, "actack で自分のターン中に送った効果の待ちを消す");
has(/data-actwait="1"/, "相手の処理を待っている帯");
has(/onClick=\{actSkipWait\}/, "帯に「待たずに進める」");
has(/data-actwaitbtn="1"/, "効果の処理中はターン終了ボタンのかわりに押せない表示");
has(/change\("相手の処理を待たずに進めた", \(\) => \{\}\);\s*ids\.forEach\(\(id, k\) => atkEndLater\(id/, "待たずに進めたら、S・トリガーを待っていた攻撃の終わりも進める");
// ターンのはじめのドロー：効果がすべて終わるのを見張ってから
has(/drawWatchRef\.current = setInterval\(\(\) => \{[\s\S]{0,400}calm = actLocalBusy\(\) \? 0 : calm \+ 1;\s*if \(calm < 2\) return;/, "ドローは自分の効果（あとから待機に入る効果も）が少しの間なにも残っていないのを見てから");
has(/const startWaiting = \(\) => !!drawRef\.current;/, "ドローするまでは「ターン終了」を押せない");
has(/const startPh = !!drawRef\.current && kind !== "draw"/, "ドローするまでは召喚・攻撃・マナチャージもしない");
has(/zoroBack \|\| \[\]\)\.length > 0\); \/\/ 担当 turnwait/, "ゾロ・ア・スタートで出す「出た時」もドローの前");
has(/\(drawRef\.current && myIdle\) \|\| \(vsTurn === "me" && myIdle && \(\(!s0\.atk && actOppBusy\(\)\) \|\| \(!busyRef\.current && stlNeed\(\)\)\)\)/, "CPUもドローを待つ・相手の処理を待つ");
// ブロック後、バトルの前に「ブロックした時」「ブロックされた時」
has(/vsSend\(\{ t: "blkq", q, blocked: nm \}\)/, "ブロックしたら相手に「ブロックされた時」を処理してもらう");
has(/calm < 3 \|\| !\(blkSeqRef\.current\.ack\[q\] \|\| \(waitNow\(\) - at > TURN_ACK_MAX && !oppLive\(\)\)\)/, "自分の「ブロックした時」と相手の返事（blkqa）を待ってからバトル");
has(/m\.t === "blkq"[\s\S]{0,500}startFx\(wid, "blocked"\)[\s\S]{0,900}blkqaWatch\(m\.q\)/, "攻撃側は「ブロックされた時」を処理し終えたら blkqa");
has(/const blkqaWatch = [\s\S]{0,400}vsSend\(\{ t: "blkqa", q \}\)/, "blkqa は処理が落ち着いてから送る");
has(/if \(m\.blocked && !bDone\) startFx\(wid0, "blocked"\)/, "「ブロックされた時」を二度処理しない");

has(/ブロックしました\{vs && st\.oppAtk\.vs && st\.oppAtk\.ap != null \? "（ブロックした時・ブロックされた時の効果が終わったら、自動でバトル）"/, "ブロックの表示：効果のあとで自動でバトルすると出す");
// お互いに相手の返事を待って止まらない（自分の効果も oppwait なら返事をする）
ok(!sqBusy({ kind: "oppfx", steps: [{ k: "oact" }, { k: "oppwait", sq: "x" }, { k: "self" }], i: 1, wait: [{ kind: "oppfx" }] }, [{ kind: "oppfx" }]), "自分の効果が相手の返事を待っている間は、待ち合いにならないように返事をする");
ok(sqBusy({ kind: "oppfx", steps: [{ k: "pick" }], i: 0, wait: [] }, []), "自分が選んでいる途中（送られた効果）はまだ返事をしない");
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
