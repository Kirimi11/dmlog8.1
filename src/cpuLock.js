// 実験機能（CPU対戦）とデッキ機能のロック。起動時に BattleRecord.jsx が使うので、大きな cpu.js から分けて軽くしてある
// 開き方（2026-12-20〜）：パスワード → 持ち主の Discord（なければ LINE）に届く6桁のコード、の二段階。判定はサーバー（api/unlock.js）。
// サーバーが返す署名つきの「券」を端末に置き、起動のたびに checkUnlocks() でサーバーに確かめる。
// 券がない・正しくない端末は、端末の記録（下の LAB・DECK）を書きかえていても閉じる。
// サーバーの準備（環境変数）がまだの機能だけは、前と同じ端末だけの判定（下の HASH）で開ける。
import { allOpen, derivedKeys, unlockKeys } from "./unlockList.js";
const LAB = "dmlog_lab";
const DECK = "dmlog_deck_on";
// ほかの機能（CPUと構築する・自己対戦で鍛えるCPU・これから足すもの）は dmlog_<名前>_on。一覧は src/unlockList.js
const ON = (f) => (f === "lab" ? LAB : f === "deck" ? DECK : `dmlog_${f}_on`);
const TOK = (f) => `dmlog_unlock_${f}`; // 券の置き場
// サーバーの準備がまだのときだけ使う（前からの判定。SHA-256 の値だけ置く）
const SALT = { lab: "dmlog-lab:", deck: "dmlog-deck:" };
const HASH = {
  lab: "43d7100230ac121022316587a0900a8c6fd5f0f3bf242587217cbbcfb89e66ee",
  deck: "a164e402d97bd92b0c5644f68aff3c627f1c826caa187bcf4d14af847a34c1f9",
};

const get = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k, v) => {
  try {
    if (v == null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* 何もしない */
  }
};

export function labOn() {
  return get(LAB) === "1";
}
// デッキ機能（デッキタブ・一人回し・対戦・CPU）。実験機能を開いた端末は、デッキ機能も開いている
export function deckOn() {
  if (get(DECK) === "1") return true;
  if (get(LAB) === "1") {
    set(DECK, "1");
    return true;
  }
  return false;
}
// 前と同じ名前で残す（今は何もしない：デッキの入ったデータを読み込んでも、デッキ機能は開かない）
export function markDeckOn() {}

export async function hashCode(code, f = "lab") {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(SALT[f] + String(code || "").trim().toUpperCase()));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function call(body) {
  const r = await fetch("/api/unlock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  let j = {};
  try {
    j = await r.json();
  } catch {
    /* 何もしない */
  }
  return { status: r.status, ...j };
}
// コードを実際に送った先の名前（画面の言葉に使う）
const sentTo = (via) => (via === "discord" ? "Discord" : "LINE");
function open(f, token) {
  if (token) set(TOK(f), token);
  set(ON(f), "1");
  if (f === "lab") set(DECK, "1");
}
// 作ったパスワードの機能：実験機能も開いている端末だけ
export const featureOn = (f) => labOn() && get(ON(f)) === "1";
// 持ち主の端末か：全部の機能を開いていて、その券もある（届いた報告・パスワードを変える を出す条件。サーバーでも全部の券を確かめる）
export const ownerOn = () => labOn() && deckOn() && derivedKeys().every(featureOn) && allOpen((f) => !!get(TOK(f)));
// 持ち主の確かめに送る券（全部の機能の分）
export const ownerTokens = () => Object.fromEntries(unlockKeys().map((f) => [f, get(TOK(f)) || ""]));
const nowOn = () => ({ deck: deckOn(), lab: labOn(), ...Object.fromEntries(derivedKeys().map((f) => [f, featureOn(f)])) });
// CPUと構築する：実験機能を開いた端末だけ
export function buildOn() {
  return featureOn("build");
}
// 自己対戦で鍛えるCPU：実験機能を開いた端末だけ（CPUと構築すると同じ開き方。f で選ぶ）
export function trainOn() {
  return featureOn("train");
}
// 1段目：デッキ機能・実験機能と同じ流れ。CPUと構築するのパスワード（実験機能とは別。サーバーが作り、持ち主の LINE に1回だけ届く）と
// 実験機能の券を送り、合っていれば LINE にコードを送ってもらう。
// { step: "otp", rid } / { error: "code" | "need" | "off" | "limit" | "line" | "net" }
export async function startBuildUnlock(code, f = "build") {
  if (!labOn()) return { error: "need" };
  if (!String(code || "").trim()) return { error: "code" };
  let r;
  try {
    r = await call({ op: "start", feature: f, code, tokens: { lab: get(TOK("lab")) } });
  } catch {
    return { error: "net" };
  }
  if (r.status === 200 && r.rid) return { step: "otp", rid: r.rid, to: sentTo(r.via) };
  // パスワードはサーバーにしかないので、サーバーの準備がまだのときは開けない
  if (r.status === 503 || r.status === 404) return { error: "off" };
  if (r.status === 401) return { error: "code" };
  if (r.status === 403) return { error: "need" };
  if (r.status === 429) return { error: "limit" };
  if (r.status === 502) return { error: "line" };
  return { error: "net" };
}
export async function finishBuildUnlock(rid, otp, f = "build") {
  let r;
  try {
    r = await call({ op: "verify", feature: f, rid, otp, tokens: { lab: get(TOK("lab")) } });
  } catch {
    return { error: "net" };
  }
  if (r.status === 200 && r.token) {
    open(f, r.token);
    return { ok: true };
  }
  if (r.status === 410) return { error: "expired" };
  if (r.status === 429) return { error: "limit" };
  if (r.status === 401) return { error: "otp" };
  if (r.status === 403) return { error: "need" };
  return { error: "net" };
}

// パスワードを変える（CPUと構築する・自己対戦で鍛えるCPU。持ち主の端末だけ）：新しいパスワードを送る → 届いた6桁のコードを送る
async function passCall(body) {
  let r;
  try {
    r = await call({ ...body, tokens: ownerTokens() });
  } catch {
    return { error: "net" };
  }
  if (r.status === 200) return r;
  return { error: ["short", "long", "need", "limit", "line", "otp", "expired", "off"].includes(r.error) ? r.error : "net" };
}
// set：{ build, train } のうち変える分だけ。1通のコードで全部変わる
export async function startPassChange(set) {
  const r = await passCall({ op: "passstart", set });
  return r.rid ? { rid: r.rid, to: sentTo(r.via) } : { error: r.error || "net" };
}
export const finishPassChange = (rid, otp) => passCall({ op: "passset", rid, otp });

// 1段目：パスワードを送る。結果は
//   { step: "otp", rid }  … コードを送った（to：送った先の名前。2段目へ）
//   { ok: true }          … サーバーの準備がまだで、前と同じ判定で開いた
//   { error: "code" | "limit" | "line" | "net" }
export async function startUnlock(f, code) {
  let r;
  try {
    r = await call({ op: "start", feature: f, code, tokens: { deck: get(TOK("deck")) } });
  } catch {
    return { error: "net" };
  }
  if (r.status === 200 && r.rid) return { step: "otp", rid: r.rid, to: sentTo(r.via) };
  if (r.status === 503 || r.status === 404) {
    // サーバーの準備がまだ（または手元の開発で api がない）→ 前と同じ判定
    if ((await hashCode(code, f)) !== HASH[f]) return { error: "code" };
    open(f, null);
    return { ok: true };
  }
  if (r.status === 429) return { error: "limit" };
  if (r.status === 401) return { error: "code" };
  if (r.status === 403) return { error: "need" };
  if (r.status === 502) return { error: "line" };
  return { error: "net" };
}
// 2段目：届いた6桁のコードを送る。{ ok: true } / { error: "otp" | "expired" | "limit" | "net" }
export async function finishUnlock(f, rid, otp) {
  let r;
  try {
    r = await call({ op: "verify", feature: f, rid, otp, tokens: { deck: get(TOK("deck")) } });
  } catch {
    return { error: "net" };
  }
  if (r.status === 200 && r.token) {
    open(f, r.token);
    return { ok: true };
  }
  if (r.status === 410) return { error: "expired" };
  if (r.status === 429) return { error: "limit" };
  if (r.status === 401) return { error: "otp" };
  return { error: "net" };
}

// 起動時に券をサーバーで確かめる。準備ができている機能は、券が正しいときだけ開いたままにする。
// 通信できないとき・サーバーの準備がまだの機能は、今のまま（電波がなくても使えるように）。
// 返り値：{ deck, lab }（確かめたあとの状態）
export async function checkUnlocks() {
  let r;
  try {
    r = await call({ op: "check", tokens: Object.fromEntries(["deck", "lab", ...derivedKeys()].map((f) => [f, get(TOK(f))])) });
  } catch {
    return nowOn();
  }
  if (r.status === 200 && r.on) {
    if (r.on.lab && !r.lab) {
      set(LAB, null);
      set(TOK("lab"), null);
    }
    if (r.on.deck && !r.deck) {
      set(DECK, null);
      set(TOK("deck"), null);
    }
    for (const f of derivedKeys())
      if (r.on[f] && !r[f]) {
        set(ON(f), null);
        set(TOK(f), null);
      }
  }
  return nowOn();
}

// 前と同じ名前で残す（1段で開いたときだけ true。LINE のコードが要るときは false）
export async function unlockLab(code) {
  return !!(await startUnlock("lab", code)).ok;
}
export async function unlockDeck(code) {
  return !!(await startUnlock("deck", code)).ok;
}
// 前と同じ名前で残す（今は何もしない：一度開いたら閉じられない。2026-12-20 のユーザー指示）
export function lockLab() {}
