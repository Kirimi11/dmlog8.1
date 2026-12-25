// 担当 imgfast：カード画像（/cardimg/・/prodimg/・/matimg/）だけを端末に保存して、2回目からは通信せずに出す。
// ほかの通信（アプリ本体・データ・API）には手を出さない（いつもどおりネットから読む）。
const CACHE = "dm-card-img-v1";
const MAX = 4000; // 保存しておく画像の数の上限（古い順に消す。1枚 数十KB）
const IMG = /^\/(cardimg|prodimg|matimg)\/[^?]+\.jpg$/;
const inflight = new Map();
let puts = 0;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("dm-card-img-") && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  )
);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin || !IMG.test(u.pathname)) return;
  e.respondWith(serve(u));
});

async function serve(u) {
  const key = u.origin + u.pathname; // 読み直しの印（?r=）は付けずに保存
  let cache = null;
  try {
    cache = await caches.open(CACHE);
    const hit = await cache.match(key);
    if (hit) return hit;
  } catch {
    // 保存場所が使えない（プライベートブラウズなど）ときは、ふつうに読む
  }
  // 同じ画像を同時に何度も頼まれたら、通信は1回だけ
  let p = inflight.get(key);
  if (!p) {
    p = fetch(u.href, { credentials: "omit" }).then((res) => {
      if (cache && res.ok && res.type === "basic" && /^image\//.test(res.headers.get("content-type") || ""))
        cache.put(key, res.clone()).then(trim, () => {});
      return res;
    });
    inflight.set(key, p);
    p.finally(() => inflight.delete(key)).catch(() => {});
  }
  const res = await p;
  return res.clone();
}

async function trim() {
  if (++puts % 100) return;
  try {
    const cache = await caches.open(CACHE);
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - MAX; i++) await cache.delete(keys[i]);
  } catch {
    // ignore
  }
}
