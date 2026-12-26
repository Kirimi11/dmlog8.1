// 担当 turnwait：ターンのはじめ・ターンの終わりの効果（自分の画面・相手の画面）がすべて解決するまで、
// ドロー（ターンのはじめ）・ターンを渡す（ターンの終わり）・次のターンを始める（相手のターンの終わりの効果）を待つ。
// 攻撃時の決まり（src/fx/atkorder.js）と同じ考え方：相手に送った効果（act）には番号 aq を付け、相手の処理が落ち着くと actack が返る。
import { oppAckBusy, ATK_ACK_MAX, ATK_FORCE_MS, forceMs } from "./atkorder.js";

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
// 担当 orderwait（12-25）：「s7do」（7777777：相手が戻す順番を選ぶ）・「seal」（封印）も、相手の画面で処理するものなので待つ。前は番号が付かず、相手が選んでいる間にターンを終えられた
export const ACK_T = new Set(["act", "req", "loop", "s7do", "seal"]);
export function turnAckTag(msg, phase, mkId) {
  if (!msg || !ACK_T.has(msg.t) || msg.aq || !phase) return { msg }; // loop：ループで相手にまとめて送る効果
  const aq = mkId();
  return { msg: { ...msg, aq }, aq };
}

export const turnOppBusy = (pend, now = Date.now()) => oppAckBusy(pend, now, TURN_ACK_MAX);

const LABEL = { start: "ターンのはじめ", end: "ターンの終わり", oppstart: "相手のターンのはじめ", oppend: "相手のターンの終わり" };
const AFTER = { start: "ドローします", end: "相手にターンを渡します", oppstart: "相手のターンを進めます", oppend: "自分のターンを始めます" };

// 進めるか：{ go: true } か { hold: true, canSkip, msg }
// local：自分の画面で処理中の効果／opp：相手の返事待ち（相手の画面で処理中）／cpu：CPUが動かす画面／waited：待ちはじめてからの時間
export function turnGate({ phase, local, opp, cpu, waited, live }) {
  if (!local && !opp) return { go: true };
  const lb = LABEL[phase] || "ターン";
  return {
    hold: true,
    canSkip: !local && !!opp && !cpu && waited > forceMs(live),
    msg: local ? `「${lb}」の効果の処理が終わってから、${AFTER[phase] || "進めます"}` : `相手が効果を処理しています（${lb}の効果）。終わったら自動で${AFTER[phase] || "進めます"}`,
  };
}

// ---------- 担当 turnwait：呪文・能力の解決中に相手へ送った効果を待つ（公式Q&A 49660） ----------
// 例：《ボルメテウス・ソウル》で相手の手札をすべて捨てる → 相手の《斬隠蒼頭龍バイケン》が「捨てられる時、かわりに出す。そうしたら、クリーチャーを1体手札に戻す」
//   → 手札に戻すのが先で、そのあとに呪文の続き「このカードを出す」。
// 相手の画面で、送った効果そのもの（相手が選ぶ：oppfx）と、置換の効果（捨てられる時・離れる時のかわり）が終わったら返事（sqack）を返す。
// 「出た時」などのふつうの誘発は待たない（公式Q&A 49661：アナザー・ワールドの「出た時」より、呪文の「このカードを出す」が先）
export const SQ_KINDS = new Set(["oppfx", "selfdisc", "selfdisco", "s4repl"]);
// 12-25：送った効果で割れたシールドのS・トリガーなど（decl）と、それで唱えた呪文（stg）も、終わるまで待つ（公式Q&A 40961・49147：S・トリガーはほかの効果より先に、割り込んで解決する）
const sqHit = (e) => !!e && (SQ_KINDS.has(e.kind) || !!e.decl || !!e.stg);
// 相手の画面：送られた効果と置換の効果がまだ残っているか（cur：処理中の効果、pend：待機に入れたばかりの効果）
// base（12-25）：この依頼を受けた時にあった効果の番号。その後に宣言したS・トリガーなど（自分の効果が相手を待っている間に割り込む：strigOrder.js の cutHold）は、
// 自分の側がまた相手を待っていても、終わるまで返事をしない（いちばん新しい分が先：101.4g・Q&A 49146・49147）。新しい分だけを待つので、お互いに待ち合って止まることはない
export function sqBusy(cur, pend, base) {
  // 担当 turnwait：自分の効果も相手の返事を待っている（oppwait）ときは、お互いに待ち合って止まらないように返事をする
  // （例：相手の効果で動いた自分の効果が相手へ効果を送って待っている間に、相手がまた効果を送ってきた）
  const y = cur && cur.steps && cur.steps[cur.i];
  // 40540・40541：見せたカードの「確認した」を待っているだけ（rvo:・rvm:）なら、送られた効果はまだ残っている（前はここで返事をして、相手が選ぶ前に続きが進んだ）
  if (y && y.k === "oppwait" && !/^rv[om]:/.test(String(y.sq || ""))) return !!base && [cur, ...(cur.wait || []), ...(pend || [])].some((e) => e && (e.decl || e.stg) && !base.has(e.key));
  if (cur && (sqHit(cur) && cur.steps && cur.i < cur.steps.length)) return true;
  if (cur && (cur.wait || []).some(sqHit)) return true;
  return (pend || []).some(sqHit);
}
// 効果によるバトルの返事：この依頼のあとに待機に入った効果（バトルの結果の誘発）が全部終わるまで。「バトルの後」（ab）と「攻撃の終わりに」は、相手も待っているので数えない
export const batBusy = (cur, pend, base) => !!base && [...(cur ? [cur, ...(cur.wait || [])] : []), ...(pend || [])].some((e) => e && e.key != null && !base.has(e.key) && !e.ab && e.kind !== "atkend" && !(e.steps && !e.steps.length));
export const sqKeys = (cur, pend) => new Set([...(cur ? [cur, ...(cur.wait || [])] : []), ...(pend || [])].map((e) => e && e.key));
// 送った効果のあとに、まだこの効果の続き（「このカードを出す」など）があるか
const SQ_TAIL_SKIP = new Set(["finish", "castend", "oppwait", "note"]);
export function sqWaitNeed(steps, i) {
  return (steps || []).slice(i + 1).some((y) => y && !y.skipped && !SQ_TAIL_SKIP.has(y.k));
}

// ---------- 担当 turnwait：効果の処理がすべて終わるまで、次の行動（召喚・唱える・攻撃・ターン終了・マナチャージ・ドロー）をしない ----------
// 例：攻撃してシールドをブレイク → 相手のS・トリガーの処理が終わる前に、次の攻撃・召喚をしない。
//     自分のメインの呪文で相手に手札を捨てさせた → 相手が選び終わる前に攻撃しない。
// kind：use（召喚・唱える・「使う」へ動かす）／atk（攻撃）／end（ターン終了）／charge（マナチャージ）／draw（ドローのボタン）
// local：自分の画面で処理中の効果（処理中・待機中・S・トリガーの確認・支払い）
// req：相手から届いた「手で処理」の依頼が残っている（手で動かす操作のため、使う・マナ・ドローは止めない）
// opp：相手の返事待ち（攻撃の答え・S・トリガー・送った効果・依頼）／cpu：CPUが動かす画面／waited：待ちはじめてからの時間
const ACT_LABEL = { use: "カードを使って", atk: "攻撃して", end: "ターンを終了して", charge: "マナに置いて", draw: "ドローして" };
export const ACT_REQ_HOLD = new Set(["atk", "end"]);
export function actGate({ kind, local, req, opp, cpu, waited, live }) {
  const after = ACT_LABEL[kind] || "進めて";
  if (local) return { hold: true, canSkip: false, why: "local", msg: `効果の処理中です。処理が終わってから${after}ください` };
  if (req && ACT_REQ_HOLD.has(kind)) return { hold: true, canSkip: false, why: "req", msg: `相手からの依頼（手で処理）を「処理した」で終えてから${after}ください` };
  if (opp) return { hold: true, canSkip: !cpu && waited > forceMs(live), why: "opp", msg: `相手が効果を処理しています。終わってから${after}ください` };
  return { go: true };
}
// 自分のターン中（攻撃中・ターンのはじめ/終わりの番号が付かなかったもの）に相手へ送る効果にも番号を付けて、相手の返事を待つ
export const MAIN_ACK_T = ACK_T;
export function mainAckTag(msg, myTurn, mkId) {
  if (!myTurn || !msg || !MAIN_ACK_T.has(msg.t) || msg.aq) return { msg, aq: null };
  const aq = mkId();
  return { msg: { ...msg, aq }, aq };
}

// ---------- Q&A 47356・46830（総合ルール 101.4）：同時に誘発した効果は、ターン・プレイヤーのものから ----------
// 相手のターン中に、自分の画面で誘発した効果（出た時・離れた時など）。S・トリガーで唱えた呪文や、相手から送られた効果は入れない
export const TPQ_KINDS = new Set(["creature", "leave", "destroy", "entero", "leaveo", "destroyo", "s1", "s5", "oppenter", "oppuse", "sc", "manain", "fromgrave"]);
// 相手がしたことで誘発した効果：相手の側にも「出た時」などが残っていることがあるので、いつも聞く（Q&A 40191：相手が呪文を唱えた時）
export const TPQ_BY = new Set(["oppenter", "oppuse"]);
// 相手（ターン・プレイヤー）の場に、こちらの動きで誘発する能力（「相手のクリーチャーが出た時」「相手のシールドが離れた時」など）を書いたカードがあるか
const TPW = /(?:相手の|相手が|いずれかの|プレイヤーが|(?:^|[、。:：\n])(?:コスト\d+以[上下]の)?クリーチャーが)[^。\n「」]{0,40}(?:出て、|(?:出た|出した|離れた|破壊された|唱えた|召喚した|実行した|使った|引いた|捨てた|捨てられた|置かれた|ブレイクされた|トリガーした)時)/;
const TPC = new Map();
export function tpWatch(snap, oppCard) {
  const l = snap && Array.isArray(snap.battle) ? snap.battle : [];
  return l.some((b) => {
    if (!b || !b.n || b.sl || b.na) return false;
    if (!TPC.has(b.n)) { const c = oppCard(b.n); if (!c) return false; TPC.set(b.n, TPW.test(String(c.e || "").normalize("NFKC").replace(/[（(][^）)]*[）)]/g, ""))); }
    return TPC.get(b.n);
  });
}
