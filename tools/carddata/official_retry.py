# 公式サイトで見つからなかったカード名（official.jsonl の id がない行）を、検索語と名前の比べ方を変えて探し直す
# 使い方: python3 official_retry.py official.jsonl [件数]  （その場で書き換える）
import sys, re, json, os, time, threading, html, unicodedata, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
path = sys.argv[1]
limit = int(sys.argv[2]) if len(sys.argv) > 2 else None


def norm(s):
    s = unicodedata.normalize("NFKC", s).lower()
    return re.sub(r"[\s~〜～・=＝《》「」『』\-ー‐－―'’‘\"“”!?！？.,、。:：<>＜＞()（）\[\]【】]", "", s)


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


def search(kw):
    out = {}
    for page in range(1, 4):
        t = req("https://dm.takaratomy.co.jp/card/", {"keyword": kw, "keyword_type[]": ["card_name"], "samename": "show", "pagenum": str(page)})
        lst = t[t.find('id="cardlist"'):]
        got = re.findall(r"data-href='/card/detail/\?id=([A-Za-z0-9_+\-$]+)' src='/wp-content/card/cardthumb/([^']+)\.jpg'", lst)
        for i, fn in got:
            out.setdefault(i, fn)
        if len(got) < 50:
            break
    return out


def detail(i):
    t = req("https://dm.takaratomy.co.jp/card/detail/?id=" + urllib.parse.quote(i))
    hs = [html.unescape(re.sub("<[^>]+>", "", x)).strip() for x in re.findall(r"<h3[^>]*>(.*?)</h3>", t, re.S)]
    names = [re.sub(r"\s*\([^()]*\)\s*$", "", h) for h in hs if h]
    b = t[t.find("<body"):]
    faces = [(html.unescape(alt).strip(), fn) for fn, alt in re.findall(r'<img src="/wp-content/card/cardimage/([^"]+)\.jpg" alt="([^"]*)"', b)]
    return names, faces


def keywords(name):
    parts = [x.strip() for x in name.split("／") if x.strip() and x.strip() != "*"]
    first = max(parts, key=len) if parts else name
    kws = [first]
    # 公式サイトは数字が全角のことがある（キング・ザ・スロットン７）ので、半角の数字を全角にした検索語も試す
    fw = first.translate({ord(c): ord(c) + 0xFEE0 for c in "0123456789"})
    if fw != first:
        kws.append(fw)
        kws.append(re.sub(r"[\s\u3000]+.*", "", fw))
    toks = [t for t in re.split(r"[\s　]+", first) if t]
    if len(toks) > 1:
        kws.append(max(toks, key=len))
    plain = re.sub(r"[＜<].*?[＞>]|[「」『』“”\"!！?？]", " ", first).strip()
    for t in re.split(r"[\s　]+", plain):
        if len(t) >= 2 and t not in kws:
            kws.append(t)
    return kws[:4]


rows = [json.loads(l) for l in open(path, encoding="utf-8") if l.strip()]
todo = [r for r in rows if not r.get("id")][:limit]
print("探し直す名前", len(todo), flush=True)
lock = threading.Lock()
found = [0]
done = [0]


def save():
    with open(path + ".tmp", "w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    os.replace(path + ".tmp", path)


def work(r):
    name = r["name"]
    parts = [x.strip() for x in name.split("／") if x.strip() and x.strip() != "*"]
    target = {norm(name)} | {norm(p) for p in parts}
    hit = None
    try:
        # 検索語ごとに探し、結果が少ない検索で出たカードから詳細ページで名前を確かめる（最大15件）
        res_all = {}
        sets = []
        for kw in keywords(name):
            res = search(kw)
            if res:
                sets.append(res)
                for i, fn in res.items():
                    res_all.setdefault(i, fn)
        order = []
        for res in sorted(sets, key=len):
            for i in res:
                if i not in order:
                    order.append(i)
        for i in order[:15]:
            names, faces = detail(i)
            if any(norm(d) in target or norm(d.split("／")[0]) in target for d in names):
                hit = (i, res_all[i], faces, len(res_all))
                break
    except Exception as e:
        with lock:
            r["retry_error"] = str(e)
    with lock:
        done[0] += 1
        if hit:
            i, fn, faces, n = hit
            r.update({"id": i, "img": fn, "n": n})
            fnames = []
            for fnm, ffn in faces:
                if fnm not in fnames:
                    fnames.append(fnm)
                if norm(fnm) in target:
                    r["img"] = ffn
            if len(fnames) > 1:
                r["faces"] = fnames
            r.pop("retry_error", None)
            found[0] += 1
        else:
            r["retried"] = True
        if done[0] % 50 == 0:
            print(time.strftime("%X"), done[0], "見つかった", found[0], flush=True)
            save()


with ThreadPoolExecutor(int(os.environ.get("WORKERS", "3"))) as ex:
    list(ex.map(work, todo))
save()
print("見つかった", found[0], "/", len(todo), flush=True)
