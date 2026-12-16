// 実験機能（CPU対戦）とデッキ機能のロック。起動時に BattleRecord.jsx が使うので、大きな cpu.js から分けて軽くしてある
const LAB = "dmlog_lab";
// 実験機能を開くコード（そのままは置かず、SHA-256 の値だけ置く）
const CODE_HASH = "43d7100230ac121022316587a0900a8c6fd5f0f3bf242587217cbbcfb89e66ee";

export function labOn() {
  try {
    if (location.hash === "#lab-off") localStorage.removeItem(LAB);
    return localStorage.getItem(LAB) === "1";
  } catch {
    return false;
  }
}
export async function hashCode(code) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("dmlog-lab:" + String(code || "").trim().toUpperCase()));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
// コードが合っていれば実験機能を開く。合っていれば true
export async function unlockLab(code) {
  const h = await hashCode(code);
  if (h !== CODE_HASH) return false;
  try {
    localStorage.setItem(LAB, "1");
  } catch {
    return false;
  }
  return true;
}
// デッキ機能（デッキタブ・一人回し・対戦・CPU）を開くコード。CPUと同じく SHA-256 の値だけ置く。
// 一度開いたら閉じない（ずっと出たまま）。前からデッキを作っている端末・実験機能を開いた端末は、コードなしで開いたことにする
const DECK = "dmlog_deck_on";
const DECK_HASH = "a164e402d97bd92b0c5644f68aff3c627f1c826caa187bcf4d14af847a34c1f9";
export function deckOn() {
  try {
    if (localStorage.getItem(DECK) === "1") return true;
    let had = localStorage.getItem(LAB) === "1";
    if (!had) {
      const a = JSON.parse(localStorage.getItem("deck_lists") || "[]");
      had = Array.isArray(a) && a.length > 0;
    }
    if (had) localStorage.setItem(DECK, "1");
    return had;
  } catch {
    return false;
  }
}
// 開いたことを覚える（読み込んだデータにデッキがあったときなど）
export function markDeckOn() {
  try {
    localStorage.setItem(DECK, "1");
  } catch {
    /* 何もしない */
  }
}
export async function unlockDeck(code) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("dmlog-deck:" + String(code || "").trim().toUpperCase()));
  const h = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (h !== DECK_HASH) return false;
  markDeckOn();
  return true;
}
export function lockLab() {
  try {
    localStorage.removeItem(LAB);
  } catch {
    /* 何もしない */
  }
}
