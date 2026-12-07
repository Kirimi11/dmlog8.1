# 画像がまだないカードを、公式サイトでもう一度探す（名前の表記違いで見つからなかったもの）
#  - 公式とWikiで字が違う（Ф と Φ、全角・半角、空白、＜＞ など）
#  - 両面カードの裏の面（詳細ページの面ごとの名前と画像で確かめる）
#  - 公式の名前が空・書き間違い・記号が化けている番号（NAMELESS に手で名前を書く。画像を見て確かめたもの）
# 使い方: python3 missing.py official.jsonl details.jsonl cards.json [秒数]
#   official.jsonl … その場で書き換える（探した名前には retried2 を付け、次回からは探さない）
#   details.jsonl  … 詳細ページの名前と面ごとの画像（取得済みの番号は取り直さない）
#   cards.json     … 今のアプリのカードデータ（画像のないカード名を選ぶのに使う）
import json, os, re, sys, time, html, unicodedata, urllib.parse, urllib.request

UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
off_path, det_path, cards_path = sys.argv[1:4]
budget = float(sys.argv[4]) if len(sys.argv) > 4 else 1e9
t0 = time.time()

# 公式の詳細ページの名前が空・違うもの（番号 -> Wiki の名前）。公式の画像を見て確かめた
NAMELESS = {
    "dm17-049": "クラッシャー・バーン",  # 公式では「クラッシャー・ノヴァ」と誤記
    "dm27+1d-001": "アルティメット・影虎・ドラゴン",
    "dm27+1d-002": "ウルトラ・ミラクルッピー",
    "dm27+1d-003": "星龍グレイテスト・アース",
    "dm29+1d-001": "暗黒導師ブラックルシファー",
    "dm29+1d-002": "龍神ヘヴィ",
    "dm29+1d-003": "龍神メタル",
    "dm34+1s-001": "蒼神龍ボルバルザーク・紫電・ドラゴン",
    "dm34+1s-002": "邪眼銃士ダーク・ルシファー",
    "dm34+1s-003": "破壊神サガ",
    **{f"dmex08-0{n}": "ジョーカード" for n in range(22, 28)},
    "dmr22-043": "【問1】 テック⤴",  # 公式では「【問１】 テック__」（記号が化けていて《【問1】 テック》と区別できない）
    "dmrp07-s06$": "聖煌ノ天帝 絶兆",  # 《堕天ノ黒帝 絶十》の裏（S6裏）。詳細ページに名前も画像の名前もない
}
SAME = str.maketrans({"Ф": "Φ", "ф": "φ", "∑": "Σ", "Ζ": "Z", "Α": "A", "Β": "B", "Ε": "E", "Ο": "O", "ヘ": "へ", "ベ": "べ", "ペ": "ぺ", "‟": "“"})


def norm(s):
    s = unicodedata.normalize("NFKC", s.translate(SAME)).lower()
    s = "".join(c for c in s if c != "_" and unicodedata.category(c) not in ("So", "Sk"))
    return re.sub(r"[\s~〜～・=＝《》「」『』\-ー‐－―'’‘\"“”!?！？.,、。:：<>＜＞()（）\[\]【】*/／]", "", s)


def req(url, data=None):
    err = None
    for a in range(4):
        try:
            body = urllib.parse.urlencode(data, doseq=True).encode() if data else None
            r = urllib.request.urlopen(urllib.request.Request(url, data=body, headers={"User-Agent": UA}), timeout=30)
            t = r.read().decode("utf-8", "replace")
            time.sleep(1.0)
            return t
        except Exception as e:
            err = e
            time.sleep(5 * (a + 1))
    raise err


def search(kw):
    t = req("https://dm.takaratomy.co.jp/card/", {"keyword": kw, "keyword_type[]": ["card_name"], "samename": "show"})
    lst = t[t.find('id="cardlist"') :]
    return list(dict.fromkeys(re.findall(r"data-href='/card/detail/\?id=([A-Za-z0-9_+\-$]+)'", lst)))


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


def keywords(name):
    # 名前を記号で区切り、長い部分から2つを検索語にする（公式の検索は部分一致）
    parts = [p for p in re.split(r"[\s・／/「」『』“”\"<>＜＞()（）!！?？=＝.。、:：&＆【】\[\]~〜～\-]+", name) if len(p) >= 2]
    return list(dict.fromkeys(sorted(parts, key=len, reverse=True)))[:2]


rows = [json.loads(l) for l in open(off_path, encoding="utf-8") if l.strip()]
by_name = {r["name"]: r for r in rows}
dets = {}
if os.path.exists(det_path):
    for l in open(det_path, encoding="utf-8"):
        try:
            d = json.loads(l)
            dets[d["id"]] = d
        except Exception:
            pass
fdet = open(det_path, "a", encoding="utf-8")


def get_detail(i):
    if i not in dets:
        names, faces = detail(i)
        dets[i] = {"id": i, "names": names, "faces": faces}
        fdet.write(json.dumps(dets[i], ensure_ascii=False) + "\n")
        fdet.flush()
    return dets[i]


def faces_of(d):
    # [(Wiki に合わせた名前のキー, 画像)]
    out = []
    pairs = d["faces"] or [[n, d["id"]] for n in d["names"]]
    if d["id"] in NAMELESS:
        pairs = [[NAMELESS[d["id"]], fn] for _, fn in pairs] or [[NAMELESS[d["id"]], d["id"]]]
    for n, fn in pairs:
        n = re.sub(r"\s*\([^()]*\)\s*$", "", n)
        out.append((norm(n), fn))
    return out


def assign(name, i, fn):
    # その画像がほかのカードに結びついていれば外して、このカードに付ける
    for r in rows:
        if r["name"] == name:
            continue
        if fn in (r.get("alts") or []):
            r["alts"] = [x for x in r["alts"] if x != fn]
        if r.get("img") == fn or (r.get("id") == i and not r.get("img")):
            alts = r.get("alts") or []
            if alts:
                r["img"] = r["id"] = alts[0]
                r["alts"] = alts[1:]
            else:
                for k in ("id", "img", "alts", "faces"):
                    r.pop(k, None)
    r = by_name.get(name)
    if r is None:
        r = by_name[name] = {"name": name, "n": 0}
        rows.append(r)
    if not r.get("id"):
        r.update({"id": i, "img": fn, "alts": []})
    elif fn != r.get("img") and fn not in (r.get("alts") or []):
        r.setdefault("alts", []).append(fn)


cards = json.load(open(cards_path, encoding="utf-8"))
missing = [c["n"] for c in cards if not c.get("i")]
mkey = {}
for n in missing:
    mkey.setdefault(norm(n), n)
found = 0
# 1. 名前を手で書いた番号（毎回確かめる。取得済みなら通信しない）
for i, n in NAMELESS.items():
    if n not in {c["n"] for c in cards}:
        continue
    try:
        d = get_detail(i)
    except Exception as e:
        print("失敗", i, e, flush=True)
        continue
    for k, fn in faces_of(d):
        if k == norm(n):
            assign(n, i, fn)
            found += n in missing
# 2. 画像のないカード名を、表記を変えて検索し直す
todo = [n for n in missing if not by_name.get(n, {}).get("retried2") and not by_name.get(n, {}).get("id")]
print("画像のないカード", len(missing), "探し直す名前", len(todo), flush=True)
for n in todo:
    if time.time() - t0 > budget:
        break
    ids = []
    try:
        for kw in keywords(n):
            got = search(kw)
            if len(got) <= 40:
                ids += [x for x in got if x not in ids]
            if ids:
                break
        hit = False
        for i in ids:
            if time.time() - t0 > budget:
                break
            for k, fn in faces_of(get_detail(i)):
                if k == norm(n):
                    assign(n, i, fn)
                    hit = True
    except Exception as e:
        print("失敗", n, e, flush=True)
        continue
    if time.time() - t0 > budget:
        break
    by_name.setdefault(n, {"name": n, "n": 0})
    if by_name[n] not in rows:
        rows.append(by_name[n])
    by_name[n]["retried2"] = True
    if hit:
        found += 1
        print("見つかった", n, by_name[n].get("img"), flush=True)
fdet.close()
with open(off_path + ".tmp", "w", encoding="utf-8") as f:
    for r in rows:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
os.replace(off_path + ".tmp", off_path)
print("画像が見つかったカード", found, flush=True)
