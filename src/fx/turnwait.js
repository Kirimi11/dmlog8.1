// 担当 turnwait：ターンのはじめ・ターンの終わりの効果（自分の画面・相手の画面）がすべて解決するまで、
// ドロー（ターンのはじめ）・ターンを渡す（ターンの終わり）・次のターンを始める（相手のターンの終わりの効果）を待つ。
// 攻撃時の決まり（src/fx/atkorder.js）と同じ考え方：相手に送った効果（act）には番号 aq を付け、相手の処理が落ち着くと actack が返る。
import { oppAckBusy, ATK_ACK_MAX, ATK_FORCE_MS } from "./atkorder.js";

export const TURN_ACK_MAX = ATK_ACK_MAX; // 返事が来ない（古い画面・通信切れ）ときは5分で待つのをやめる
export const TURN_FORCE_MS = ATK_FORCE_MS; // 15秒たったら「待たずに進める」を出す（人が押したときだけ進む。CPUは出さない）

// いまどの場面か（相手に送る効果に番号を付けるか）
// passAfter：自分のターンの終わりの効果を処理中（終わったら相手にターンを渡す）
// startPh：自分のターンのはじめの効果を処理中（終わったらドロー）
// osDone：相手のターンのはじめに、自分の「相手のターンのはじめに」の効果を処理中（終わったら相手に osdone）
// oeWait：相手のターンの終わりに、自分の「相手のターンの終わりに」の効果を処理中（終わったら自分のターンを始める）
export function turnPhaseOf({ passAfter, startPh, osDone, oeWait }) {
  if (passAfter) return "end";
  if (startPh) return "start";
  if (osDone) return "oppstart";
  if (oeWait) return "oppend";
  return null;
}

// 相手に送る効果に番号を付ける：{ msg, aq }（付けないときは aq なし）
// 攻撃中にすでに番号（攻撃の aq）が付いたものは、そのまま
// 「req」（相手に手で処理してもらう効果）も、相手が「処理した」を押すまで待つ。「loop」（ループでまとめて送る効果）も待つ
export function turnAckTag(msg, phase, mkId) {
  if (!msg || (msg.t !== "act" && msg.t !== "req" && msg.t !== "loop") || msg.aq || !phase) return { msg }; // loop：ループで相手にまとめて送る効果
  const aq = mkId();
  return { msg: { ...msg, aq }, aq };
}

export const turnOppBusy = (pend, now = Date.now()) => oppAckBusy(pend, now, TURN_ACK_MAX);

const LABEL = { start: "ターンのはじめ", end: "ターンの終わり", oppstart: "相手のターンのはじめ", oppend: "相手のターンの終わり" };
const AFTER = { start: "ドローします", end: "相手にターンを渡します", oppstart: "相手のターンを進めます", oppend: "自分のターンを始めます" };

// 進めるか：{ go: true } か { hold: true, canSkip, msg }
// local：自分の画面で処理中の効果／opp：相手の返事待ち（相手の画面で処理中）／cpu：CPUが動かす画面／waited：待ちはじめてからの時間
export function turnGate({ phase, local, opp, cpu, waited }) {
  if (!local && !opp) return { go: true };
  const lb = LABEL[phase] || "ターン";
  return {
    hold: true,
    canSkip: !local && !!opp && !cpu && waited > TURN_FORCE_MS,
    msg: local ? `「${lb}」の効果の処理が終わってから、${AFTER[phase] || "進めます"}` : `相手が効果を処理しています（${lb}の効果）。終わったら自動で${AFTER[phase] || "進めます"}`,
  };
}

// ---------- 担当 turnwait：呪文・能力の解決中に相手へ送った効果を待つ（公式Q&A 49660） ----------
// 例：《ボルメテウス・ソウル》で相手の手札をすべて捨てる → 相手の《斬隠蒼頭龍バイケン》が「捨てられる時、かわりに出す。そうしたら、クリーチャーを1体手札に戻す」
//   → 手札に戻すのが先で、そのあとに呪文の続き「このカードを出す」。
// 相手の画面で、送った効果そのもの（相手が選ぶ：oppfx）と、置換の効果（捨てられる時・離れる時のかわり）が終わったら返事（sqack）を返す。
// 「出た時」などのふつうの誘発は待たない（公式Q&A 49661：アナザー・ワールドの「出た時」より、呪文の「このカードを出す」が先）
export const SQ_KINDS = new Set(["oppfx", "selfdisc", "selfdisco", "s4repl"]);
const sqHit = (e) => !!e && SQ_KINDS.has(e.kind);
// 相手の画面：送られた効果と置換の効果がまだ残っているか（cur：処理中の効果、pend：待機に入れたばかりの効果）
export function sqBusy(cur, pend) {
  if (cur && (sqHit(cur) && cur.steps && cur.i < cur.steps.length)) return true;
  if (cur && (cur.wait || []).some(sqHit)) return true;
  return (pend || []).some(sqHit);
}
// 送った効果のあとに、まだこの効果の続き（「このカードを出す」など）があるか
const SQ_TAIL_SKIP = new Set(["finish", "oppwait", "note"]);
export function sqWaitNeed(steps, i) {
  return (steps || []).slice(i + 1).some((y) => y && !y.skipped && !SQ_TAIL_SKIP.has(y.k));
}
