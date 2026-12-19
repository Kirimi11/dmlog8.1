// CPUのAIの練習（Node）で共通に使うもの：localStorage のかわり・カードの検索・デッキ・決まった乱数
import { readFileSync } from "node:fs";
const mem = {};
globalThis.localStorage = globalThis.localStorage || { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = globalThis.window || { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = globalThis.Event || class { constructor(t) { this.type = t; } };
const { findCard } = await import(new URL("../cpu-cards.mjs", import.meta.url).href);
export const Sim = await import(new URL("../../src/cpuSim.js", import.meta.url).href);
export const RL = await import(new URL("../../src/cpuRL.js", import.meta.url).href);
export const Train = await import(new URL("../../src/cpuTrain.js", import.meta.url).href);
export const lookup = (n) => findCard(n);
export const DECKS = JSON.parse(readFileSync(new URL("./decks.json", import.meta.url), "utf8")).decks;
// 決まった乱数（mulberry32）。Math.random も置きかえる（cpu.js の小さなゆらぎも同じになるように）
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function useSeed(seed) {
  const r = seeded(seed);
  Math.random = r;
  return r;
}
