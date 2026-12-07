# 同じカード番号を持つ名前（両面カードの表と裏）について、公式の詳細ページから面ごとの画像と表裏の順番を取り直す
# 使い方: python3 fix_faces.py official.jsonl  （その場で書き換える。faces を持つ行は取り直さない）
import sys, json, re, time, html, unicodedata, collections, urllib.request

UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
path = sys.argv[1]


def norm(s):
    return re.sub(r"[\s~〜～・=＝《》「」\-ー‐－]", "", unicodedata.normalize("NFKC", s).lower())


def detail_faces(i):
    for a in range(4):
        try:
            r = urllib.request.urlopen(urllib.request.Request("https://dm.takaratomy.co.jp/card/detail/?id=" + urllib.parse.quote(i), headers={"User-Agent": UA}), timeout=30)
            t = r.read().decode("utf-8", "replace")
            time.sleep(0.8)
            b = t[t.find("<body"):]
            return [(html.unescape(alt).strip(), fn) for fn, alt in re.findall(r'<img src="/wp-content/card/cardimage/([^"]+)\.jpg" alt="([^"]*)"', b)]
        except Exception:
            time.sleep(5 * (a + 1))
    return None


rows = [json.loads(l) for l in open(path, encoding="utf-8") if l.strip()]
by = collections.defaultdict(list)
for r in rows:
    if r.get("id"):
        by[r["id"]].append(r)
groups = {i: rs for i, rs in by.items() if len(rs) > 1 and not all("faces" in r for r in rs)}
print("取り直すカード番号", len(groups), flush=True)
fixed = 0
for i, rs in groups.items():
    fs = detail_faces(i)
    if not fs:
        continue
    names = []
    for n, _ in fs:
        if n not in names:
            names.append(n)
    for r in rs:
        for n, fn in fs:
            if norm(n) == norm(r["name"]):
                if r.get("img") != fn:
                    fixed += 1
                r["img"] = fn
                break
        if len(names) > 1:
            r["faces"] = names
with open(path, "w", encoding="utf-8") as f:
    for r in rows:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
print("画像を直した名前", fixed, flush=True)
