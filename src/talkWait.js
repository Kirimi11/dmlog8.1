// アプリを開いている間、CPUとの会話の返事待ちを進める（チャットを開いていなくても返事が入るように）。
// 返事待ちがある時だけ、会話の部品とカードのデータを読みこむ（BattleRecord.jsx から1回呼ぶ）
const has = () => {
  try {
    return /"hold":\{/.test(localStorage.getItem("dmlog_cpu_chat") || "");
  } catch {
    return false;
  }
};
export function startTalkWait() {
  let stop = null;
  let busy = false;
  const go = async () => {
    if (stop || busy || document.hidden || !has()) return;
    busy = true;
    try {
      const [T, K, L, Q, A] = await Promise.all([import("./cpuTalk.js"), import("./cards.jsx"), import("./cpuLock.js"), import("./cpuPropose.js"), import("./cpuAnswer.js")]);
      const db = await K.loadCards().catch(() => null);
      const card = (n) => (db ? K.findCard(db, n) : null);
      stop = T.watchTalk(() => ({ keys: [], cards: [], db, card, attr: (n) => A.cardAttrs(card(n), n), ...(L.trainOn() ? { propose: Q.propose } : {}) }));
    } catch {
      // 読めなければ、次の時に
    }
    busy = false;
  };
  const t = setInterval(go, 60000);
  const first = setTimeout(go, 8000);
  document.addEventListener("visibilitychange", go);
  return () => (clearInterval(t), clearTimeout(first), document.removeEventListener("visibilitychange", go), stop && stop());
}
