// 決めた盤面から始める対戦（startScene.js）を、どの画面からでも開く。受ける側は BattleRecord.jsx（SceneHost.jsx を出す）
import { askBox } from "./askBox.jsx";
import { loadKeep } from "./cpuKeep.js";
import { loadTier } from "./tierSamples.js";
import { pinSort } from "./deckKeep.js";
import { isRealList } from "./cpuRandom.js";
export const SCENE_EV = "dmlog-scene";
export const openScene = (sc) => window.dispatchEvent(new CustomEvent(SCENE_EV, { detail: sc }));
// 途中の対戦（続きから）が残っている時は、消えてよいか先に聞く。q：それ以外に聞くこと（なければ、残っている時だけ聞く）
export async function askStart(q = "", o = {}) {
  const k = await loadKeep().catch(() => null), i = k && k.info;
  const w = i ? `途中の${i.scene ? "練習" : "対戦"}（${i.deckName || "デッキ"}・${i.turn}ターン目）は、続きからできなくなります。` : "";
  if (!q && !w) return true;
  return askBox(q ? `${q}${w ? `\n${w}` : ""}` : `始めてもよいですか？\n${w}`, { ok: "始める", ...o });
}
// 選べるデッキ：保存したデッキ（固定が先）と、今週の環境デッキ
export const allDecks = () => {
  let l = [];
  try { l = pinSort((JSON.parse(localStorage.getItem("deck_lists") || "[]") || []).filter(isRealList)); } catch { l = []; }
  return [...l, ...loadTier().decks.filter(isRealList)].map((d) => ({ id: d.id, name: d.name || "名前のないデッキ", cards: d.cards.map((x) => [x.n, x.q]) }));
};
