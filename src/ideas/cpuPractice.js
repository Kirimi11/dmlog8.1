// 案40：負け越している相手のデッキを持ったCPUと、すぐ練習する。
// 相手のデッキのリストは、自分のデッキ一覧（図鑑に付けたリストも含む）か、今週の環境デッキのサンプルにある物だけ
import { mapDeckName } from "../predict.js";
import { isRealList, randName } from "../cpuRandom.js";
import { loadTier } from "../tierSamples.js";
let want = null; // 次に開くCPU対戦で、CPUに持たせるデッキ { id, at }
let now = ""; // いま練習で選んだデッキ（「前に選んだCPUのデッキ」の覚えは変えない）
export const wantCpu = (id) => { want = id ? { id, at: Date.now() } : null; };
export const takeWant = () => {
  const w = want;
  want = null;
  now = w && Date.now() - w.at < 5 * 60000 ? "list:" + w.id : "";
  return now;
};
export const practising = (sel) => !!now && sel === now;
// 相手のデッキ名 → 使えるリスト（なければ null）
export function practiceList(name, { lists = [], profiles = [], tier = loadTier().decks, names = null } = {}) {
  const n = String(name || "").trim(), own = lists.filter((l) => isRealList(l) && l.cards.reduce((a, c) => a + (+c.q || 0), 0) >= 40);
  if (!n) return null;
  const p = profiles.find((x) => (x.deckType || "").trim() === n && x.deckListId);
  const mine = (p && own.find((l) => l.id === p.deckListId)) || own.find((l) => (l.name || "").trim() === n);
  if (mine) return { id: mine.id, name: mine.name };
  const t = tier.filter(isRealList), kin = names && t.find((x) => names.tierName(x.archetype) && names.keyOf(names.tierName(x.archetype)) === names.keyOf(n)); // リースバイク → レッドゾーン（src/deckNames.js）
  const hit = kin ? randName(kin) : mapDeckName(n, t.map(randName));
  const d = hit && t.find((x) => randName(x) === hit);
  return d ? { id: d.id, name: hit, tier: true } : null;
}
