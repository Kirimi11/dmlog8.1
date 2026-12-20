// CPUと構築する（試作）：カードが一人回し・対戦・CPUで自動で処理できるかを調べる（tools/auto-count.mjs と同じ数え方）。
// effects.js は大きいので、案を出したあとに必要なときだけ読み込む。
let mods = null;
async function load() {
  if (!mods)
    mods = Promise.all([import("../effects.js"), import("../fx/a15list.js"), import("../fx/s7.js"), import("../fx/s2.js"), import("../fx/a15.js")]).then(([E, L, S7, S2, A15]) => ({ E, L, S7, S2, A15 }));
  return mods;
}
const cache = new Map();
const WATCH = ["enterWatchers", "leaveWatchers", "manaWatchers", "shieldWatchers", "bwinWatchers", "oppUseWatchers", "oppDiscardWatchers"];

// カード（効果文 e が入っているもの）→ 自動にならない文の配列（空なら自動）
export function manualParts(card, m) {
  const { E, L, S7, S2, A15 } = m;
  const items = [];
  const add = (t) => items.length < 4 && !items.includes(t) && items.push(String(t || "").slice(0, 60));
  const walk = (v) => {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) return v.forEach(walk);
    if (v.k === "manual" || v.k === "opp" || v.k === "ask" || (v.k === "note" && v.memo)) add(v.text);
    for (const k in v) if (v[k] && typeof v[k] === "object") walk(v[k]);
  };
  const modes = [...new Set((E.trigKindsS1 ? E.trigKindsS1() : ["creature", "attack", "leave", "destroy", "start", "end"]).concat("spell"))];
  for (const md of modes)
    try {
      const r = E.effectsOf(card, md);
      if (r && r.steps) walk(r.steps);
    } catch {
      add("読み取りエラー");
    }
  WATCH.forEach((w) => {
    try {
      if (typeof E[w] === "function") walk(E[w](card));
    } catch {
      /* 何もしない */
    }
  });
  (L.A15_LIST[card.n] || []).forEach(add);
  try {
    S2.restrictNotesS2(card).filter((t) => !S7.s7Auto(card, t)).forEach(add);
  } catch {
    /* 何もしない */
  }
  try {
    S7.s7Notes(card).forEach(add);
  } catch {
    /* 何もしない */
  }
  try {
    A15.boardNotesA15(card).forEach(add);
  } catch {
    /* 何もしない */
  }
  return items;
}

// names → { 名前: [自動にならない文] }（自動のカードは入れない）
export async function unautoOf(names, find) {
  const m = await load();
  const out = {};
  (names || []).forEach((n) => {
    if (!cache.has(n)) {
      const c = find(n);
      cache.set(n, c && c.e ? manualParts(c, m) : []);
    }
    if (cache.get(n).length) out[n] = cache.get(n);
  });
  return out;
}
