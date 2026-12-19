// 担当 imgfast：public/sw.js（カード画像を端末に保存する仕組み）のテスト。node tools/sw-img-test.mjs
// 本物のブラウザの代わりに、保存場所（caches）と通信（fetch）をまねて、
// ①2回目は通信しない ②同時に同じ画像を頼まれても通信は1回 ③画像以外・失敗・公式への直接は保存しない を確かめる。
// あわせて、1回の通信を 250ms とみなした「40枚の画面を2回開いたとき」の待ち時間を前後で出す。
import fs from "node:fs";
import vm from "node:vm";

const ORIGIN = "https://dmlog8-1.vercel.app";
const DELAY = 250;
let ok = 0, ng = 0;
const check = (c, m) => (c ? (ok++, console.log("OK " + m)) : (ng++, console.log("NG " + m)));

function makeEnv() {
  const store = new Map();
  const calls = [];
  class Res {
    constructor(status, type, ct, url) { Object.assign(this, { status, ok: status >= 200 && status < 300, type, url }); this.headers = new Map([["content-type", ct]]); }
    clone() { return new Res(this.status, this.type, this.headers.get("content-type"), this.url); }
  }
  const caches = {
    async open() {
      return {
        match: async (k) => store.get(k) || undefined,
        put: async (k, r) => void store.set(k, r),
        keys: async () => [...store.keys()],
        delete: async (k) => store.delete(k),
      };
    },
    keys: async () => [],
    delete: async () => true,
  };
  const fetch = (url) => {
    calls.push(url);
    return new Promise((res) => setTimeout(() => {
      if (url.includes("broken")) return res(new Res(503, "basic", "text/html", url));
      res(new Res(200, "basic", "image/jpeg", url));
    }, DELAY));
  };
  const handlers = {};
  const self = { location: new URL(ORIGIN), addEventListener: (t, f) => (handlers[t] = f), skipWaiting() {}, clients: { claim: async () => {} } };
  const ctx = vm.createContext({ self, caches, fetch, URL, Map, Promise, setTimeout, console });
  vm.runInContext(fs.readFileSync("public/sw.js", "utf8"), ctx);
  // 1件の読み込み：SW が受け持たなければ、そのまま通信（ブラウザのふつうの読み込み）
  const get = async (path) => {
    const url = path.startsWith("http") ? path : ORIGIN + path;
    let p = null;
    handlers.fetch({ request: { method: "GET", url }, respondWith: (x) => (p = x) });
    return { handled: !!p, res: await (p || fetch(url)) };
  };
  return { get, calls, store };
}

const ids = Array.from({ length: 40 }, (_, i) => `dm24-${String(i + 1).padStart(3, "0")}`);

// ①②③
{
  const env = makeEnv();
  const a = await env.get("/cardimg/dm24-001.jpg");
  check(a.handled && a.res.ok, "画像（/cardimg/）は SW が受け持つ");
  await new Promise((r) => setTimeout(r, 5));
  const n = env.calls.length;
  const b = await env.get("/cardimg/dm24-001.jpg?r=2");
  check(b.res.ok && env.calls.length === n, "2回目は通信しない（読み直しの印 ?r= が付いていても保存分を使う）");
  const c = await Promise.all([env.get("/prodimg/x/1.jpg"), env.get("/prodimg/x/1.jpg"), env.get("/prodimg/x/1.jpg")]);
  check(c.every((x) => x.res.ok) && env.calls.filter((u) => u.includes("/prodimg/x/1.jpg")).length === 1, "同時に同じ画像を3回頼まれても通信は1回");
  const d = await env.get("/cards.json");
  check(!d.handled, "画像以外（cards.json）には手を出さない");
  const e = await env.get("https://dm.takaratomy.co.jp/wp-content/card/cardimage/dm24-001.jpg");
  check(!e.handled, "公式サイトへの直接の読み直しには手を出さない");
  const f = await env.get("/cardimg/broken.jpg");
  await new Promise((r) => setTimeout(r, 5));
  check(!f.res.ok && !env.store.has(ORIGIN + "/cardimg/broken.jpg"), "断られた（503）画像は保存しない");
}

// 待ち時間の比べ：同じ40枚の画面を2回開く（ブラウザは同時に6本まで読む、とみなす）
async function view(get, list) {
  const t0 = Date.now();
  const q = [...list];
  const lane = async () => { while (q.length) await get(q.shift()); };
  await Promise.all(Array.from({ length: 6 }, lane));
  return Date.now() - t0;
}
{
  const before = makeEnv(); // SW なし：毎回通信（公式の画像には保存の指定がないとみなす）
  const plain = async (p) => { before.calls.push(p); await new Promise((r) => setTimeout(r, DELAY)); };
  const b1 = await view(plain, ids), b2 = await view(plain, ids);
  const after = makeEnv();
  const a1 = await view((p) => after.get(`/cardimg/${p}.jpg`), ids);
  await new Promise((r) => setTimeout(r, 5));
  const a2 = await view((p) => after.get(`/cardimg/${p}.jpg`), ids);
  console.log(`前：1回目 ${b1}ms・2回目 ${b2}ms（通信 ${before.calls.length}回）／後：1回目 ${a1}ms・2回目 ${a2}ms（通信 ${after.calls.length}回）`);
  check(a2 < 50 && after.calls.length === 40, "後：2回目の画面は待ち時間ほぼ0・通信は1回目の40回だけ");
}
console.log(ng ? `NG ${ng}` : `すべて OK（${ok}）`);
process.exit(ng ? 1 : 0);
