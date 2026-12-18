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
// 「req」（相手に手で処理してもらう効果）も、相手が「処理した」を押すまで待つ
export function turnAckTag(msg, phase, mkId) {
  if (!msg || (msg.t !== "act" && msg.t !== "req") || msg.aq || !phase) return { msg };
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
