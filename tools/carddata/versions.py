# 同じカードの別バージョン（再録・別イラスト・シークレットなど）の画像を集める
# 公式の詳細ページにある「同名カードが含まれる商品」と、名前で検索した結果のカード番号の弾が一致するものを別バージョンとみなす。
# 同じ弾に検索結果が2枚以上あるときは、詳細ページの名前で確かめる。
# 使い方: python3 versions.py official.jsonl  （その場で書き換え、各行に alts（画像の番号のリスト）を足す。alts を持つ行は取り直さない）
import os, sys, json, re, time, html, unicodedata, threading, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
path = sys.argv[1]
budget = float(sys.argv[2]) if len(sys.argv) > 2 else 1e9
t0 = time.time()


def norm(s):
    return re.sub(r"[\s~〜～・=＝《》「」\-ー‐－]", "", unicodedata.normalize("NFKC", s).lower())


def req(url, data=None):
    err = None
    for a in range(4):
        try:
            body = urllib.parse.urlencode(data, doseq=True).encode() if data else None
            r = urllib.request.urlopen(urllib.request.Request(url, data=body, headers={"User-Agent": UA}), timeout=30)
            t = r.read().decode("utf-8", "replace")
            time.sleep(0.8)
            return t
        except Exception as e:
            err = e
            time.sleep(5 * (a + 1))
    raise err


def search(name, want=()):
    # 同名カードも出す。1ページ50枚なので、商品の弾が見つかるまで次のページも見る
    parts = [x.strip() for x in name.split("／") if x.strip() and x.strip() != "*"]
    first = max(parts, key=len) if parts else name
    out = {}
    for page in range(1, 7):
        t = req("https://dm.takaratomy.co.jp/card/", {"keyword": first, "keyword_type[]": ["card_name"], "samename": "show", "pagenum": str(page)})
        lst = t[t.find('id="cardlist"'):]
        got = re.findall(r"data-href='/card/detail/\?id=([A-Za-z0-9_+\-$]+)' src='/wp-content/card/cardthumb/([^']+)\.jpg'", lst)
        new = [i for i, _ in got if i not in out]
        for i, fn in got:
            out.setdefault(i, fn)
        if len(got) < 50 or not new or all(any(prefix(i) == w for i in out) for w in want):
            break
    return out


def detail(i):
    t = req("https://dm.takaratomy.co.jp/card/detail/?id=" + urllib.parse.quote(i))
    b = t[t.find("<body"):]
    names = [re.sub(r"\s*\([^()]*\)\s*$", "", html.unescape(re.sub("<[^>]+>", "", x)).strip()) for x in re.findall(r"<h3[^>]*>(.*?)</h3>", b, re.S)]
    pc = b[b.find('class="productCard"'):]
    pc = pc[: pc.find("</ul>")]
    prods = [p.lower() for p in re.findall(r"/product/([A-Za-z0-9_+\-]+)/", pc)]
    return [n for n in names if n], prods


def prefix(i):
    return i.split("-")[0].lower()


rows = [json.loads(l) for l in open(path, encoding="utf-8") if l.strip()]
todo = [r for r in rows if r.get("id") and "alts" not in r]
print("調べる名前", len(todo), flush=True)
lock = threading.Lock()
done = [0]


def save():
    with open(path + ".tmp", "w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    import os
    os.replace(path + ".tmp", path)


def work(r):
    if time.time() - t0 > budget:
        return
    try:
        _, prods = detail(r["id"])
        if not [p for p in prods if p != prefix(r["id"])] and r.get("n", 0) <= 1:
            with lock:
                r["alts"] = []
            return
        hits = search(r["name"], prods)
        target = norm(r["name"])
        cand = [i for i in hits if prefix(i) in prods and i != r["id"]]
        by = {}
        for i in cand:
            by.setdefault(prefix(i), []).append(i)
        alts = []
        for p, ids in by.items():
            for i in ids:
                # 名前の検索は部分一致なので、どの番号も詳細ページの名前で確かめる
                # （同じ商品に名前の一部が同じ別のカードが1枚だけあると、それを別バージョンにしていた）
                if True:
                    names, _ = detail(i)
                    if not any(norm(n) == target or norm(n.split("／")[0]) == target for n in names):
                        continue
                fn = hits[i]
                # 両面カードの裏の面は、サムネイルが表（…a）なので裏（…b）にする
                if r.get("img", "").endswith("b") and fn.endswith("a"):
                    fn = fn[:-1] + "b"
                alts.append(fn)
        res = {"alts": alts}
    except Exception as e:
        res = {"alts_error": str(e)}
    with lock:
        r.update(res)
        done[0] += 1
        if done[0] % 300 == 0:
            print(time.strftime("%X"), done[0], flush=True)
            save()


with ThreadPoolExecutor(int(os.environ.get("WORKERS", "3"))) as ex:
    list(ex.map(work, todo))
save()
print("別バージョンのある名前", sum(1 for r in rows if r.get("alts")), flush=True)
