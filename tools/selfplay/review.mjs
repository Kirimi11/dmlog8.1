// 1戦ごとに振り返って直す自己対戦（画面なし。src/cpuSelfReview.js）。環境デッキどうし（使用率の高い組ほど多い）で、「直しをためるCPU」対「直しのないCPU」。
//   node tools/selfplay/review.mjs --state rev.json --minutes 30 [--jobs 4] [--games 80] [--tries 3] [--flags '{"cost":1}']
import fs from "node:fs";
import path from "node:path";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { blankRev, addTry, afterGame, addLog, addSeen, logLine, pruneRev } from "../../src/cpuSelfReview.js";
import { envPair } from "../../src/cpuSelfDecks.js";
import { rng } from "../../src/headless/rng.js";
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
export async function review({ st, decks, minutes = 30, jobs = 4, games = 1e9, tries = 3, flags = {}, say = () => {} }) {
  const end = Date.now() + minutes * 60000, pend = [];
  pruneRev(st, decks);
  let made = 0;
  const next = () => {
    if (!pend.length) {
      const seed = 5000 + (st.seed = (st.seed || 0) + 1), [A, B] = envPair(decks, rng(seed)), first = seed % 2 ? "a" : "b"; // 同じ2つのデッキで席を入れかえる（配りは別。同じだと、直しを使わない時に同じ試合になる）
      pend.push({ id: `${seed}p`, seed: seed * 2, first, a: A, b: B, me: "a" }, { id: `${seed}q`, seed: seed * 2 + 1, first, a: A, b: B, me: "b" });
    }
    return pend.shift();
  };
  await Promise.all(Array.from({ length: jobs }, () => new Promise((ok) => {
    let p = null, t = null, crash = 0, over = false;
    const go = () => {
      if (Date.now() > end || made >= games) { over = true; clearTimeout(t); p.kill("SIGKILL"); return ok(); }
      made++;
      const J = next();
      clearTimeout(t); t = setTimeout(() => p.kill("SIGKILL"), 15 * 60000); // 固まったら入れかえる
      p.send({ ...J, flags, tries, fixes: st.fixes, done: st.done, seen: st.seen });
    };
    const boot = () => {
      p = fork(path.join(ROOT, "tools/selfplay/review-one.mjs"), [], { execArgv: ["--max-old-space-size=3000"], stdio: ["ignore", "ignore", "inherit", "ipc"] });
      p.on("exit", () => { clearTimeout(t); if (over) return; if (++crash > 5 || Date.now() > end) return ok(); say(`${crash}回目の入れかえ`); boot(); });
      p.on("message", (m) => {
        if (!m.ready) {
          const a = afterGame(st, m.won, m.hits);
          addSeen(st, m.seen || []);
          for (const h of m.tries) { const r = addTry(st, h); addLog(st, logLine(h, r)); if (r.v === "good") say(logLine(h, r)); }
          a.drop.forEach((f) => say(`外した ${f.id} ${f.w}勝${f.l}敗`));
          const c = st.chk || st.run;
          say(`${st.n}戦 ${m.id} ${m.won == null ? m.why : m.won ? "勝" : "負"} 直し使用${m.hits.length} ${c.w}-${c.l}${st.chk ? "確かめ" : ""} 直し${st.fixes.length} 外した${st.out} 打ち直し${m.tries.map((h) => h.ds.length).join("+")} ${m.sec}/${m.all}秒 ${a.ev}`);
        }
        go();
      });
    };
    boot();
  })));
  return st;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opt = (n, d) => { const i = process.argv.indexOf("--" + n); return i < 0 ? d : process.argv[i + 1]; };
  const f = opt("state", "/tmp/rev.json"), st = fs.existsSync(f) ? { ...blankRev(), ...JSON.parse(fs.readFileSync(f, "utf8")) } : blankRev();
  const decks = JSON.parse(fs.readFileSync(path.join(ROOT, "public/tier-lists.json"), "utf8")).decks.filter((d) => !(d.unresolved || []).length).map((d) => ({ name: d.archetype, rate: d.rate, cards: d.cards.map(({ n, q }) => ({ n, q })) }));
  await review({ st, decks, minutes: +opt("minutes", 30), jobs: +opt("jobs", 4), games: +opt("games", 1e9), tries: +opt("tries", 3), flags: JSON.parse(opt("flags", "{}")), say: (x) => { console.log(x); fs.writeFileSync(f, JSON.stringify(st)); } });
  fs.writeFileSync(f, JSON.stringify(st));
}
