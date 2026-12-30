// デッキの方針：「このデッキは何を目指すか」を、使う人が貼りつけた文から読み、「入れる」を押した時だけ使う。
// 決まり：
//  ・方針の中身（言葉・部品・カード）は、このコードにもリポジトリにも書かない。置き場は使う人の保存データ（PLAN_KEY）だけ
//  ・使うのは、全部の機能を開放している端末（cpuLock.js の ownerOn）での、画面の対戦だけ。
//    開放していない人のCPU・自己対戦・CSシミュレーターは、方針が端末にあっても見ない＝前と同じ手になる（tools/cpu-deck-plan-test.mjs）
//  ・書き出し・引き継ぎには入る。引き継ぎのサーバーへは、引き継ぎコードで鍵をかけた形で送る（cloud/syncCore.js の sealValue）
// 形：{ list: [{ id, dn, d:[カード名], say（渡された言葉）, c:[部品（cpuJoseki.js）], st:"on"|"off", at } か { id, del:1, at }（消した印）] }
import { ownerOn } from "./cpuLock.js";
import { partText } from "./cpuJoseki.js";
import { TRAITS } from "./cpuMeta.js";
import { hashStr, mergePlans } from "./importMerge.js";
export { mergePlans };

export const PLAN_KEY = "dmlog_cpu_dplan";
const KINDS = ["keep", "mana", "go", "wait", "after", "race", "hold", "stop", "first", "stand", "spare", "grow", "feed", "meta", "until", "pref", "seek", "cover", "burst", "toss", "pull", "cheap", "press", "strip", "open", "last", "under"];
const LISTS = ["until", "toss", "pull", "seek", "strip", "open", "last"]; // カードを何枚でも並べる部品
const NAMED = ["keep", "mana", "go", "wait", "after", "first", "stand", "spare", "grow", "feed", "pref", "cheap", "seek", "cover", "open", "last", "under"];
const NUMBERED = ["wait", "race", "hold", "stop", "stand", "spare", "grow", "meta", "pref", "press", "burst", "strip"];
const okPart = (p) => !!p && (!p.if || !!TRAITS[p.if.replace("!", "")]) && KINDS.includes(p.k) && (!NAMED.includes(p.k) || !!p.n) && (!NUMBERED.includes(p.k) || p.t > 0) && (!["after", "open"].includes(p.k) || !!p.m) && (!["pref", "press"].includes(p.k) || !!TRAITS[p.m]) && (p.k !== "cheap" || !!p.m) && (!LISTS.includes(p.k) || (Array.isArray(p.l) && (p.l.length > 0 || p.k === "last")));
const okPlan = (p) => !!p && typeof p.id === "string" && Array.isArray(p.d) && p.d.length >= 5 && Array.isArray(p.c) && p.c.length > 0 && p.c.every(okPart) && (p.vs || []).every((v) => v && v.dn && Array.isArray(v.c) && v.c.length > 0 && v.c.every(okPart));

// ---- 貼りつける文 ----
//   【DmLogの方針】デッキの名前 ／ 渡された言葉（何行でも） ／ 《動き》の下に 種類|カード|カード2|数（until は 種類|カード|カード…） ／ 《デッキ》の下にカード名 ／ 【おわり】確かめの印
const HEAD = "【DmLogの方針】", END = "【おわり】", MOVE = "《動き》", DECK = "《デッキ》", FOE = "《相手："; // 《相手：デッキかカードの名前》の下は、その相手の時だけ先に使う動き
const lines = (t) => String(t || "").normalize("NFC").split(/\r?\n/).map((x) => x.replace(/[\s\u3000]+/g, " ").trim()).filter(Boolean);
const mark = (l) => hashStr(l.join("\n")).slice(0, 6);
export const isPlanText = (t) => String(t || "").includes(HEAD);
export function planToText(p) {
  const one = (x) => (x.if ? `?${x.if}|` : "") + (x.o ? "+|" : "") + (LISTS.includes(x.k) ? [x.k, ...(x.k === "seek" || x.k === "last" ? [x.n] : x.k === "strip" ? [x.t] : x.k === "open" ? [x.n, x.m] : []), ...x.l] : [x.k, x.n || "", x.m || "", x.t || ""]).join("|").replace(/\|+$/, "");
  const l = lines([HEAD + p.dn, p.say || "", MOVE, ...p.c.map(one), ...(p.vs || []).flatMap((v) => [`${FOE}${v.dn}》`, ...v.c.map(one)]), DECK, ...p.d].join("\n"));
  return [...l, END + mark(l)].join("\n");
}
// 文を読む → { plan } か { error（画面に出す言葉） }。とちゅうで切れた文・変わった文は、半分だけ読むことはしない
export function readPlanText(t) {
  const all = lines(t), a = all.findIndex((x) => x.startsWith(HEAD));
  if (a < 0) return { error: `方針の文ではないようです。「${HEAD}」から貼ってください。` };
  const b = all.findIndex((x, i) => i > a && x.startsWith(END));
  if (b < 0) return { error: `文がとちゅうで切れています。「${END}」の行まで、全部コピーして貼り直してください。` };
  const l = all.slice(a, b), mv = l.indexOf(MOVE), dk = l.indexOf(DECK);
  if (mark(l) !== all[b].slice(END.length).trim() || mv < 0 || dk < mv) return { error: "文の一部が抜けているか、変わっています。もう一度全部コピーして貼り直してください。" };
  const part = (x) => {
    if (x.startsWith("+|")) return { ...part(x.slice(2)), o: 1 }; // 候補の1つ
    if (x[0] === "?") { const i = x.indexOf("|"); return { ...part(x.slice(i + 1)), if: x.slice(1, i) }; } // 条件つき：?性質|種類|…
    const [k, ...r] = x.split("|");
    if (k === "seek" || k === "last") return { k, n: r[0], l: r.slice(1).filter(Boolean) };
    if (k === "open") return { k, n: r[0], m: r[1], l: r.slice(2).filter(Boolean) };
    if (k === "strip") return { k, l: r.slice(1).filter(Boolean), t: +r[0] || 0 };
    if (LISTS.includes(k)) return { k, l: r.filter(Boolean) };
    return { k, ...(r[0] ? { n: r[0] } : {}), ...(r[1] ? { m: r[1] } : {}), ...(+r[2] ? { t: +r[2] } : {}) };
  };
  const c = [], vs = [];
  l.slice(mv + 1, dk).forEach((x) => { if (x.startsWith(FOE)) vs.push({ dn: x.slice(FOE.length).replace(/》$/, "").trim(), c: [] }); else (vs.length ? vs[vs.length - 1].c : c).push(part(x)); });
  const dn = l[0].slice(HEAD.length).trim(), plan = { id: "p" + hashStr(dn).slice(0, 8), dn, say: l.slice(1, mv).join("\n"), c, d: l.slice(dk + 1), ...(vs.length ? { vs } : {}) };
  return okPlan(plan) ? { plan } : { error: "このアプリの版では読めない方針です。アプリを新しくしてから、もう一度貼ってください。" };
}

// ---- 置き場 ----
let raw = null, cur = [];
function read() {
  try {
    const t = localStorage.getItem(PLAN_KEY);
    if (t !== raw) (raw = t), (cur = t ? (JSON.parse(t).list || []).filter((p) => p && p.id && (p.del || okPlan(p))) : []);
    return cur;
  } catch {
    return [];
  }
}
function save(list) {
  try {
    localStorage.setItem(PLAN_KEY, JSON.stringify({ list }));
    return true;
  } catch {
    return false;
  }
}
export const plansRaw = () => ({ list: read() }); // 書き出し用（消した印もふくむ）
export const allPlans = () => read().filter((p) => !p.del);
// 「入れる」：同じ名前の方針は入れ替える。直した時も同じ
export function putPlan(p, now = Date.now()) {
  if (!ownerOn() || !okPlan(p)) return false;
  const x = { id: p.id, dn: p.dn, say: p.say || "", c: p.c, d: p.d, ...((p.vs || []).length ? { vs: p.vs } : {}), st: p.st || "on", at: now };
  return save([...read().filter((q) => q.id !== p.id), x]);
}
export const setPlan = (id, on, now = Date.now()) => save(read().map((p) => (p.id === id && !p.del ? { ...p, st: on ? "on" : "off", at: now } : p)));
export const dropPlan = (id, now = Date.now()) => save(read().map((p) => (p.id === id ? { id, del: 1, at: now } : p)));
// CPUが使う方針。全部の機能を開いていない端末では、いつも空
export const usePlans = () => (read().length && ownerOn() ? allPlans().filter((p) => p.st === "on").map((p) => ({ ...p, plan: 1 })) : []); // plan：貼った方針の印（cpuJoseki.js の fitPlan）
export const planLines = (p) => [...p.c.map(partText), ...(p.vs || []).flatMap((v) => v.c.map((x) => `相手が${v.dn}の時：${partText(x)}`))];
export const hasNum = (p) => NUMBERED.includes(p.k);
