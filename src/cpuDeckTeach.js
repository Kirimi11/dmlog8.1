// デッキごとにCPUへ動き方を文で教える（デッキ一覧の「CPUへの動き方」・CPU対戦のチャットの「デッキ」）
// 文はこれまでの読み取り（cpu.js の teachCpu＝parsePolicy・cpuVague・readAnswer、こみいった文は learnReason＝readReason・コンボ）で読み、
// 読めた方針・覚えた例・役わり・使う予定のターン・コンボは、記録（プロフィール）ではなく dmlog_cpu_deckinfo の、そのデッキの teach に置く。
// CPUがそのデッキ（中身が6割以上同じデッキ。CPU用に直したデッキも）を使う時だけ、understandDeck → deckCtx の pol・ex・roles・want・combos で効く。
import { teachCpu, learnReason, isComplexReason, loadProfiles, deleteProfile, rememberVague, loadWords } from "./cpu.js";
import { useWords } from "./cpuReach.js"; // 本人が教えた言葉の意味
import { loadDeckInfo, findDeckKey, deckTeachOf, editDeckTeach, DROLE, DTYPES } from "./cpuDeck.js";
import { policyLabel } from "./cpuPolicy.js";
import { PRINC_KEY, teachPrinciple, loadPrincEdits } from "./cpuPrinciples.js";

// 読み取りに使う一時の記録（終わったら消す）
export const TMP_KEY = "＊デッキに教える（一時）";
let idN = 0;
const newId = () => "dt" + Date.now().toString(36) + (idN++ % 1296).toString(36) + Math.random().toString(36).slice(2, 6);
const J = (o) => JSON.parse(JSON.stringify(o == null ? null : o));
const ROLE_OK = new Set(Object.keys(DROLE).filter(Boolean));
const typeOfArch = (a) => {
  const s = String(a || "");
  if (/速攻|アグロ/.test(s)) return "速攻";
  if (/ビート/.test(s)) return "ビートダウン";
  if (/コントロール/.test(s)) return "コントロール";
  if (/ランプ|ブースト/.test(s)) return "ランプ";
  if (/コンボ/.test(s)) return "コンボ";
  return DTYPES.includes(s) ? s : "";
};

// 担当 cpurl：Gemini に言いかえてもらった方針を、デッキの教え（id）に足す。どう読んだかを返事に足す（cpuTeachAi.js）
async function aiFillDeck(names, id, sents, dk) {
  try {
    const { aiTeach } = await import("./cpuTeachAi.js");
    for (const u of sents) {
      const r = await aiTeach(u, { words: loadWords() });
      if (!r) continue;
      const now = Date.now();
      const its = r.items.map((x) => ({ id: newId(), ...x, w: 1, at: now, deck: 1, src: "ai", text: u }));
      editDeckTeach(names, (a) => a.map((x) => (x.id === id ? { ...x, pol: [...(x.pol || []), ...its], unk: (x.unk || []).filter((v) => v !== u), ai: [...(x.ai || []), u], reply: `${x.reply || ""}\n「${u.slice(0, 30)}」を Gemini でこう読んだよ${r.note ? `（${r.note}）` : ""}：${its.map(policyLabel).join("・")}（ちがっていたら、この教えを消して言いかえてね）`.trim(), at2: now } : x)), dk);
      try {
        window.dispatchEvent(new Event("dmlog-cpu-chat"));
      } catch {
        // ignore
      }
    }
  } catch {
    // 読めなくても、文はメモに残っている
  }
}

// 教える。names：デッキのカード名（1種類1つ。understandDeck の names と同じ形）、opts.cards：文の中で探すカード名、opts.attr(n)：カードの特徴
// 返す：{ id, reply, got, unk, guess }
export function teachDeck(names, text, opts = {}) {
  const t = String(text || "").trim().slice(0, 400);
  if (!t || !(names || []).length) return null;
  const cards = [...new Set([...(opts.cards || []), ...names].filter(Boolean))];
  const all0 = loadDeckInfo();
  const k = findDeckKey(names, all0);
  const before = J(all0[k] || null);
  deleteProfile(TMP_KEY);
  // 考え方（「序盤はマナを伸ばすのが大事」など）は全体の考え方を変えず、このデッキだけの強め・弱めにする（終わったら元にもどす）
  const princRaw = localStorage.getItem(PRINC_KEY);
  const princBefore = loadPrincEdits();
  const out = {};
  let reply = "";
  try {
    const o = { keys: [TMP_KEY], meKeys: [TMP_KEY], cards, attr: opts.attr, noChat: true, out };
    const u = useWords(t, loadWords()); // 教えてもらった言葉は、その意味で読む
    reply = isComplexReason(u, cards) ? learnReason(u, { ...o, deck: { names } }) : teachCpu(u, o);
  } catch {
    reply = "";
  }
  // 考え方の文：learnReason が読まなかった時も、ここで読む
  let pGot = [];
  if (JSON.stringify(loadPrincEdits()) === JSON.stringify(princBefore) && /大事|大切|重要|べき|ほうがいい|方がいい|がいい|しない(?:ほうが|方が)?いい|しなくていい/.test(t)) {
    try {
      pGot = teachPrinciple(t);
    } catch {
      pGot = [];
    }
  }
  const princAfter = loadPrincEdits();
  const princ = {};
  Object.entries(princAfter).forEach(([k, v]) => {
    const b = princBefore[k] || {};
    const d = (v.d || 0) - (b.d || 0);
    const off = !!v.off !== !!b.off ? !!v.off : undefined;
    if (Math.abs(d) > 1e-9 || off !== undefined) princ[k] = { d: Math.round(d * 100) / 100, ...(off !== undefined ? { off } : {}) };
  });
  try {
    if (princRaw == null) localStorage.removeItem(PRINC_KEY);
    else localStorage.setItem(PRINC_KEY, princRaw);
  } catch {
    // ignore
  }
  const p = loadProfiles()[TMP_KEY];
  const n = (p && p.notes) || {};
  deleteProfile(TMP_KEY);
  // learnReason がデッキの記録に直接書いた所（使う予定のターン・役わり・コンボ）を、この文の分として teach に移す
  const all = loadDeckInfo();
  const after = all[k] || null;
  const want = {};
  const roles = {};
  const combos = [];
  if (after) {
    const bw = (before && before.want) || {};
    const br = (before && before.roles) || {};
    const bc = new Map(((before && before.combos) || []).map((c) => [c && c.id, JSON.stringify(c)]));
    Object.entries(after.want || {}).forEach(([c, v]) => bw[c] !== v && (want[c] = v));
    Object.entries(after.roles || {}).forEach(([c, v]) => br[c] !== v && (roles[c] = v));
    (after.combos || []).forEach((c) => c && c.id && bc.get(c.id) !== JSON.stringify(c) && combos.push(c));
    // 元にもどす（teach と、ほかの所はそのまま）
    const back = before ? { ...after, want: before.want || {}, roles: before.roles || {}, combos: before.combos || [] } : { ...after, want: {}, roles: {}, combos: [] };
    all[k] = back;
    try {
      localStorage.setItem("dmlog_cpu_deckinfo", JSON.stringify(all));
    } catch {
      // ignore
    }
  }
  // 記録に入った役わり（「《A》は切り札」など）もデッキの役わりに
  Object.entries(n.roles || {}).forEach(([c, r]) => ROLE_OK.has(r) && !roles[c] && (roles[c] = r));
  const pol = (n.policy || []).map((x) => ({ ...x, deck: 1 }));
  const ex = (n.ex || []).map((x) => ({ ...x, w: Math.max(1.5, x.w || 1), deck: 1 })); // デッキに書いた文は少し強く
  const type = typeOfArch(n.arch);
  const got = [...new Set([...(out.got || []).map((g) => (/^考え方：/.test(g) ? `${g}（このデッキだけ）` : g)), ...pGot.map((x) => `考え方：${x.label}${x.neg ? "（弱める）" : "（強める）"}（このデッキだけ）`)])];
  const unk = [...new Set([...(out.unk || []), ...(n.memo || []).map((m) => m.text)].filter(Boolean))];
  const guess = (out.guess || []).map((g) => ({ id: g.id, q: g.q, src: g.src, vk: g.vk, gopts: g.gopts }));
  if (Object.keys(princ).length && reply) reply = reply.replace(/(考え方：[^\n]*?（(?:強める|弱める)）)(?!（このデッキだけ）)/g, "$1（このデッキだけ）");
  if (pGot.length) reply = (reply && !/^ありがとう！まだ/.test(reply) ? reply + "\n" : "わかった：\n") + pGot.map((x) => `・考え方：${x.label}${x.neg ? "（弱める）" : "（強める）"}（このデッキだけ）`).join("\n");
  const ok = Object.keys(princ).length || got.length || pol.length || ex.length || Object.keys(want).length || Object.keys(roles).length || combos.length || type;
  if (!ok && !guess.length) reply = `ごめんね、ここはよくわからなかった：「${t.slice(0, 40)}」（メモしておくね。「3ターン目に《カード名》を出す」「序盤はマナを伸ばす」のように書くと動きに使えるよ）`;
  else if (!reply) reply = ok ? `わかった：\n・${got.join("\n・")}` : "";
  const item = { id: newId(), text: t, reply, at: Date.now(), pol, ex, roles, want, combos, princ, ...(type ? { type } : {}), unk, guess };
  editDeckTeach(names, (a) => [...a, item]);
  // 担当 cpurl：読めなかった文（抽象的な言い方など）は、Gemini に方針へ言いかえてもらい、あとからこの教えに足す（キーがあるときだけ）
  if (unk.length && !opts.noAi) aiFillDeck(names, item.id, unk.slice(0, 2), k);
  return { id: item.id, reply, got, unk, guess };
}

// このデッキに教えた文の一覧（古い順）
export const listDeckTeach = (names) => deckTeachOf(names || []);

// 消す（dk：その文が入っている記録。似たデッキの文も消せる）
export function dropDeckTeach(names, id, dk = "") {
  editDeckTeach(names, (a) => a.filter((x) => x.id !== id), dk);
}

// 「こういう意味かな？」に答える：i は読み方の番号、"none" は「どれでもない」
export function answerDeckGuess(names, id, gid, i, dk = "") {
  let msg = "";
  editDeckTeach(
    names,
    (a) =>
      a.map((x) => {
        if (x.id !== id) return x;
        const g = (x.guess || []).find((y) => y.id === gid);
        if (!g) return x;
        const rest = (x.guess || []).filter((y) => y.id !== gid);
        const o = i === "none" ? null : (g.gopts || [])[+i];
        if (!o) {
          rememberVague(g.vk, null);
          msg = "そっか、ちがったね。メモしておくね。";
          return { ...x, guess: rest, unk: [...new Set([...(x.unk || []), g.src])], at2: Date.now() };
        }
        const now = Date.now();
        const items = o.items.map((y, j) => ({ id: newId() + j, ...y, text: g.src, w: 1, at: now, deck: 1 }));
        rememberVague(g.vk, items);
        msg = `わかった！こうするね：\n・${items.map(policyLabel).join("\n・")}`;
        const rep = (x.reply ? x.reply + "\n" : "") + msg;
        return { ...x, guess: rest, pol: [...(x.pol || []), ...items], reply: rep, at2: now };
      }),
    dk,
  );
  return msg;
}
