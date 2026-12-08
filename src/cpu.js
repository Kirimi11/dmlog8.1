// CPU対戦（実験・自分だけ用）：対戦相手のプレーを数えて覚え、CPUがその人に近い手を選ぶ
// 覚えるもの（相手のデッキ名ごと）：マナに置いたカード・使ったカードとそのターン・攻撃した先・ブロック・S・トリガー
// データはこの端末の localStorage（dmlog_cpu_prof）だけに置く

const KEY = "dmlog_cpu_prof";
const LAB = "dmlog_lab";

// 実験メニューを開けるか（URL の #lab-on で開く、#lab-off で閉じる）
export function labOn() {
  try {
    if (location.hash === "#lab-on") localStorage.setItem(LAB, "1");
    if (location.hash === "#lab-off") localStorage.removeItem(LAB);
    return localStorage.getItem(LAB) === "1";
  } catch {
    return false;
  }
}

export function loadProfiles() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    return {};
  }
}
function saveProfiles(p) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* いっぱいのときはあきらめる */
  }
}
export function deleteProfile(k) {
  const p = loadProfiles();
  delete p[k];
  saveProfiles(p);
}
const blank = (name) => ({ name, games: 0, lines: 0, charge: {}, use: {}, atk: { pl: 0, cr: 0 }, myAtk: 0, blk: 0, trig: 0, endT: {}, dl: null, at: Date.now() });
const prof = (all, name) => all[name] || (all[name] = blank(name));

// 相手のログ（{ i, l, t }）を数える。同じ行は二度数えない（seen に i と文を入れて覚える）
export function recordOppLog(name, entries, seen) {
  if (!name || !entries || !entries.length) return;
  const all = loadProfiles();
  const p = prof(all, name);
  let n = 0;
  entries.forEach((x) => {
    const k = x.i + "\u0001" + x.l;
    if (seen.has(k)) return;
    seen.add(k);
    const l = String(x.l || "");
    const t = +x.t || 0;
    let m;
    n++;
    if ((m = l.match(/^《([^》]+)》を手札からマナゾーンへ/))) p.charge[m[1]] = (p.charge[m[1]] || 0) + 1;
    else if ((m = l.match(/^(アタック・チャンス：|S・トリガー：|ニンジャ・ストライク：)?《([^》]+)》を(?:[^《]*?で)?(?:使う|唱える|コストを支払わずに召喚)/))) {
      const u = p.use[m[2]] || (p.use[m[2]] = { c: 0, t: 0 });
      u.c++;
      u.t += t;
      if (m[1] === "S・トリガー：") p.trig++;
    } else if (/》で相手プレイヤー(?:を攻撃|にとどめ)/.test(l)) p.atk.pl++;
    else if (/》で相手のクリーチャーを攻撃/.test(l)) p.atk.cr++;
    else if (/》でブロック/.test(l)) p.blk++;
    else if ((m = l.match(/^(\d+)ターン目を終了/))) p.endT[m[1]] = 1;
  });
  if (!n) return;
  p.lines += n;
  p.at = Date.now();
  saveProfiles(all);
}
// 自分が攻撃した回数（ブロックの割合を出す用）
export function recordMyAttack(name) {
  if (!name) return;
  const all = loadProfiles();
  prof(all, name).myAtk++;
  saveProfiles(all);
}
export function recordOppDeck(name, dl) {
  if (!name || !Array.isArray(dl) || !dl.length) return;
  const all = loadProfiles();
  const p = prof(all, name);
  if (JSON.stringify(p.dl) === JSON.stringify(dl)) return;
  p.dl = dl;
  saveProfiles(all);
}
export function recordGame(name) {
  if (!name) return;
  const all = loadProfiles();
  prof(all, name).games++;
  saveProfiles(all);
}

// ---- 手の選び方（プロフィールがなければ、ふつうの考え方だけで選ぶ） ----
const total = (o) => Object.values(o || {}).reduce((a, b) => a + (typeof b === "number" ? b : b.c || 0), 0);

// マナに置くカード：その人がよくマナに置くカードほど選びやすく、よく早く使うカードは置きにくい
export function pickCharge(cands, p, turn) {
  if (!cands.length) return null;
  const ch = (p && p.charge) || {};
  const us = (p && p.use) || {};
  const score = (c) => {
    let s = 0;
    s += 3 * (ch[c.n] || 0);
    const u = us[c.n];
    if (u && u.c) s -= 2 * u.c * (u.t / u.c <= turn + 2 ? 1.5 : 0.5);
    // ふつうの考え方：重いカード・同じカードが多いものから置く、今すぐ使えるものは残す
    s += (c.cost || 0) * 0.6 + (c.dup || 0) * 0.8 - (c.playable ? 2 : 0);
    return s + Math.random() * 0.8;
  };
  return cands.slice().sort((a, b) => score(b) - score(a))[0];
}
// 使うカード：その人がそのターンあたりによく使ったカードほど先に、なければコストが大きいものから
export function pickUse(cands, p, turn) {
  if (!cands.length) return null;
  const us = (p && p.use) || {};
  const score = (c) => {
    const u = us[c.n];
    let s = (c.cost || 0) * 1.0;
    if (u && u.c) s += 2 + u.c * 0.7 - Math.abs(u.t / u.c - turn) * 0.8;
    return s + Math.random() * 0.6;
  };
  return cands.slice().sort((a, b) => score(b) - score(a))[0];
}
// 攻撃する気の強さ（0〜1）：その人が1ターンに攻撃した回数から
export function aggression(p) {
  if (!p) return 0.75;
  const turns = Object.keys(p.endT || {}).length || 1;
  const a = (p.atk.pl + p.atk.cr) / turns;
  return Math.max(0.25, Math.min(1, 0.35 + a * 0.4));
}
// クリーチャーを攻撃する割合
export function creatureRate(p) {
  if (!p) return 0.3;
  const n = p.atk.pl + p.atk.cr;
  return n ? p.atk.cr / n : 0.3;
}
// ブロックする割合
export function blockRate(p) {
  if (!p || p.myAtk < 3) return 0.5;
  return Math.max(0.05, Math.min(0.95, p.blk / p.myAtk));
}
// プロフィールの要約（画面に出す）
export function summary(p) {
  if (!p) return "";
  const top = (o, k = 3) =>
    Object.entries(o || {})
      .sort((a, b) => (typeof b[1] === "number" ? b[1] : b[1].c) - (typeof a[1] === "number" ? a[1] : a[1].c))
      .slice(0, k)
      .map(([n]) => `《${n}》`)
      .join("");
  return [`記録${p.lines}行・${p.games}戦`, total(p.use) ? `よく使う：${top(p.use)}` : "", total(p.charge) ? `よくマナに置く：${top(p.charge)}` : "", `攻撃の強さ ${Math.round(aggression(p) * 100)}%`].filter(Boolean).join("　");
}
