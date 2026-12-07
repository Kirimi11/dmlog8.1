# 全商品のカード一覧（products.py）から、まだどのカード名にも結びついていない番号（プロモ・再録・別イラストなど）の
# 詳細ページを見て名前を確かめ、official.jsonl のカードに画像（id・img）や別バージョン（alts）として足す
# 使い方: python3 allversions.py official.jsonl products.jsonl details.jsonl [秒数]
#   official.jsonl … その場で書き換える
#   details.jsonl  … 詳細ページから取った名前と面ごとの画像（番号ごとに1行。取得済みの番号は取り直さない）
import json, os, re, sys, time, html, threading, unicodedata, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
off_path, prod_path, det_path = sys.argv[1:4]
budget = float(sys.argv[4]) if len(sys.argv) > 4 else 1e9
t0 = time.time()


# 公式とWikiで字が違うことがある（∑とΣ、ギリシャ文字のΖとZ、カタカナのヘとひらがなのへ など）
SAME = str.maketrans({"∑": "Σ", "Ζ": "Z", "Α": "A", "Β": "B", "Ε": "E", "Ο": "O", "ヘ": "へ", "ベ": "べ", "ペ": "ぺ", "ニ": "二", "‟": "“", **{a: b for a, b in zip("ァィゥェォャュョッヮ", "アイウエオヤユヨツワ")}})
# 公式サイトの名前の書き間違い（公式の名前 -> Wiki の名前）
ALIAS = {"預言者フィンチ": "予言者フィンチ", "JK野朗チョッキー": "JK野郎チョッキー", "BUTAA！チャットBB": "BUTTA!チャットBB", "“B-發”ボンバー": "“B-撥”ボンバー", "終断デルタ ドルハカバ": "終断δ ドルハカバ", "アクア・バウンザー": "アクア・バウンサー", "パーロック ー交差の石版ー": "パーロック〜交差の石板〜"}


def norm(s):
    s = unicodedata.normalize("NFKC", s.translate(SAME)).lower()
    # 絵文字や矢印などの記号（💢 ⤴ ↑）と _ は、公式とWikiで違うことが多いので比べない
    s = "".join(c for c in s if c != "_" and unicodedata.category(c) not in ("So", "Sk"))
    return re.sub(r"[\s~〜～・=＝《》「」『』\-ー‐－―'’‘\"“”!?！？.,、。:：<>＜＞()（）\[\]【】*]", "", s)


def req(url):
    err = None
    for a in range(4):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30)
            t = r.read().decode("utf-8", "replace")
            time.sleep(1.0)
            return t
        except Exception as e:
            err = e
            time.sleep(5 * (a + 1))
    raise err


def detail(i):
    t = req("https://dm.takaratomy.co.jp/card/detail/?id=" + urllib.parse.quote(i))
    b = t[t.find("<body") :]
    names = []
    for x in re.findall(r"<h3[^>]*>(.*?)</h3>", b, re.S):
        x = re.sub(r"<span class='packname'>.*?</span>", "", x, flags=re.S)
        x = html.unescape(re.sub("<[^>]+>", "", x)).strip()
        if x and x not in names:
            names.append(x)
    faces = [[html.unescape(alt).strip(), fn] for fn, alt in re.findall(r'<img src="/wp-content/card/cardimage/([^"]+)\.jpg" alt="([^"]*)"', b)]
    return names, faces


rows = [json.loads(l) for l in open(off_path, encoding="utf-8") if l.strip()]
prods = [json.loads(l) for l in open(prod_path, encoding="utf-8") if l.strip()]
# 番号 -> サムネイルの画像名（商品の新しい順）
thumb = {}
for p in prods:
    for i, fn in p["cards"]:
        thumb.setdefault(i, fn)
# すでにカード名と結びついている画像
known_fn = set()
for r in rows:
    for x in [r.get("img"), r.get("id"), *(r.get("alts") or [])]:
        if x:
            known_fn.add(x)
            known_fn.add(x[:-1] if x[-1] in "ab" else x)


def known(i, fn):
    return i in known_fn or fn in known_fn or fn[:-1] in known_fn


dets = {}
if os.path.exists(det_path):
    for l in open(det_path, encoding="utf-8"):
        try:
            d = json.loads(l)
            dets[d["id"]] = d
        except Exception:
            pass
todo = [i for i, fn in thumb.items() if not known(i, fn) and i not in dets]
print("全カード番号", len(thumb), "名前を確かめる番号", len(todo), flush=True)
lock = threading.Lock()
fdet = open(det_path, "a", encoding="utf-8")


def work(i):
    if time.time() - t0 > budget:
        return
    try:
        names, faces = detail(i)
    except Exception as e:
        print("失敗", i, e, flush=True)
        return
    d = {"id": i, "names": names, "faces": faces}
    with lock:
        dets[i] = d
        fdet.write(json.dumps(d, ensure_ascii=False) + "\n")
        fdet.flush()
        if len(dets) % 200 == 0:
            print(time.strftime("%X"), len(dets), flush=True)


with ThreadPoolExecutor(int(os.environ.get("WORKERS", "2"))) as ex:
    list(ex.map(work, todo))
fdet.close()

# カード名の索引（完全一致を優先し、記号や空白の違いは norm でそろえる）
exact = {unicodedata.normalize("NFKC", r["name"]): r for r in rows}
loose = {}
for r in rows:
    loose.setdefault(norm(r["name"]), []).append(r)
    parts = [x for x in re.split(r"[／/]", r["name"]) if x.strip() and x.strip() != "*"]
    if r["name"].startswith("*／") or r["name"].endswith("／*"):
        # 「*／名前／*」のような、片側だけの名前のページ
        for x in parts:
            loose.setdefault(norm(x), []).append(r)


def find(name):
    name = ALIAS.get(name, name)
    r = find1(name)
    if r is None and " / " in name:
        # 両面の名前が1つの見出しになっているときは表の面の名前で探す
        r = find1(name.split(" / ")[0])
    if r is None and name.count("「") > 1:
        # 「…」「…」と台詞が並ぶ名前は、Wiki では最後の台詞だけのことがある
        r = find1(re.findall(r"「[^」]*」", name)[-1])
    if r is None and re.search(r"\S[(（][^()（）]+[)）]$", name):
        # 「紅玉草(ルビー・グラス)」のように読みが名前のあとに付いているもの
        r = find1(re.sub(r"[(（][^()（）]+[)）]$", "", name))
    if r is None and "　" in name.strip():
        # 「（長い名前）　（短い名前）」のように全角の空白で区切られた名前は、Wiki では後ろだけのことがある
        r = find1(name.strip().split("　")[-1])
    return r


def find1(name):
    k = unicodedata.normalize("NFKC", name)
    if k in exact:
        return exact[k]
    k = re.sub(r"\s*/\s*", "/", k)
    if k in exact:
        return exact[k]
    c = loose.get(norm(name)) or []
    # Wiki に表記違いの同じカードのページが複数あるときは、公式の画像と結びついているものを選ぶ
    if len(c) > 1 and len({x["name"] for x in c}) == len(c):
        c = [x for x in c if x.get("id")][:1] or c[:1]
    return c[0] if len(c) == 1 else None


added = imaged = 0
unmatched = []
order = list(thumb)
for i in order:
    d = dets.get(i)
    if not d or known(i, thumb[i]):
        continue
    fnames = []
    for n, _ in d["faces"]:
        # 面の名前は Wiki の名前にそろえる（表と裏の対応づけに使う）
        f = find(n)
        n = f["name"] if f else n
        if n not in fnames:
            fnames.append(n)
    pairs = [(n, fn) for n, fn in d["faces"]] or [(n, thumb[i]) for n in d["names"]]
    if len(pairs) == 1 and len(d["names"]) == 1 and find(pairs[0][0]) is None:
        # 画像の alt は名前に " があると途中で切れるので、見出しの名前を使う
        pairs = [(d["names"][0], pairs[0][1])]
    hit = False
    seen = set()
    for n, fn in pairs:
        r = find(n)
        if r is None or (id(r), fn) in seen:
            continue
        seen.add((id(r), fn))
        hit = True
        if not r.get("id"):
            r.update({"id": i, "img": fn, "n": 1, "alts": []})
            r.pop("retried", None)
            if len(fnames) > 1:
                r["faces"] = fnames
            imaged += 1
        elif fn != r.get("img") and fn not in (r.get("alts") or []):
            r.setdefault("alts", []).append(fn)
            added += 1
    if not hit:
        unmatched.append([i, d["names"]])
with open(off_path + ".tmp", "w", encoding="utf-8") as f:
    for r in rows:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
os.replace(off_path + ".tmp", off_path)
print("画像がついた名前", imaged, "足した別バージョン", added, "名前が合わない番号", len(unmatched), flush=True)
for i, n in unmatched[:200]:
    print("  ", i, " / ".join(n), flush=True)
