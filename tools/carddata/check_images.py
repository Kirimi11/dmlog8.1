# カード画像の取り違えを見つけて直す（2026-12-21）
# 名前の一部が同じ別のカード（例：《アビスベル＝ジャシン帝》と《至高の魂 アビスベル＝ジャシン帝》）の画像が
# 結びついていることがあったので、カード名に結びついた全部の画像（id・img・alts）について、
# 公式の詳細ページに書かれたカード名がそのカードの名前と同じかを確かめる。
#  - 名前の違う別バージョン（alts）は外す
#  - いちばん上の画像（id・img）が違うときは、名前の合う別バージョンか、名前の合う番号に取り替える。どれもなければ画像を外す
#  - 詳細ページの名前がまだ分からない番号は、詳細ページを取って確かめる（ネットにつながるとき。取れなければそのまま残す）
# 使い方: python3 check_images.py official.jsonl details.jsonl products.jsonl [秒数] [報告.json]
#   official.jsonl・details.jsonl … その場で書き換える／足す
#   秒数 … 詳細ページを取りに行く時間の上限（0 なら取りに行かず、手元の名前だけで確かめる）
import ast, json, os, re, sys, time, html, threading, unicodedata, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
off_path, det_path, prod_path = sys.argv[1:4]
budget = float(sys.argv[4]) if len(sys.argv) > 4 else 1e9
report_path = sys.argv[5] if len(sys.argv) > 5 else None
t0 = time.time()


def literal(file, var):
    # ほかの道具に手で書いた対応表（ALIAS・NAMELESS）をそのまま使う（ファイルは実行しない）
    src = open(os.path.join(HERE, file), encoding="utf-8").read()
    for node in ast.parse(src).body:
        if isinstance(node, ast.Assign) and any(getattr(t, "id", "") == var for t in node.targets):
            return eval(compile(ast.Expression(node.value), file, "eval"), {"__builtins__": {"range": range}})
    return {}


ALIAS = literal("allversions.py", "ALIAS")  # 公式の名前 -> Wiki の名前
# 1字だけ公式とWikiで違う同じカード（画像を見て確かめたもの）
ALIAS.update({"芸馬猫刄 スゴローニャ": "芸魔猫刄 スゴローニャ"})
NAMELESS = literal("missing.py", "NAMELESS")  # 番号 -> Wiki の名前（公式の名前が空・違うもの）
SAME = str.maketrans({"Ф": "Φ", "ф": "φ", "∑": "Σ", "Ζ": "Z", "Α": "A", "Β": "B", "Ε": "E", "Ο": "O", "ヘ": "へ", "ベ": "べ", "ペ": "ぺ", "ニ": "二", "‟": "“", **{a: b for a, b in zip("ァィゥェォャュョッヮ", "アイウエオヤユヨツワ")}})


def norm(s):
    s = unicodedata.normalize("NFKC", s.translate(SAME)).lower()
    s = "".join(c for c in s if c != "_" and unicodedata.category(c) not in ("So", "Sk"))
    return re.sub(r"[\s~〜～・=＝《》「」『』\-ー‐－―'’‘\"“”!?！？.,、。:：<>＜＞()（）\[\]【】*/／|｜]", "", s)


def official_keys(n):
    # 公式の名前から、Wiki の名前と比べるときの形（allversions.py の find と同じ言いかえ）
    # 両面の名前が改行で並ぶもの（「…装備【大剣】vs.獄焔蛸」「紅き団長 ドギラゴン悪」）は面ごとにも比べる
    if "\n" in n.strip():
        ks = set()
        for x in [n.replace("\n", " / ")] + [y for y in n.split("\n") if y.strip()]:
            ks |= official_keys(x)
        return ks
    n = ALIAS.get(n, n.strip())
    # 「スカージ [ガチャンコ　ガチロボ]」のような、名前のあとの［作品名］は比べない
    n = re.sub(r"\s*\[[^\[\]]*\]\s*$", "", n) or n
    out = {n}
    out.update(x for x in re.split(r"\s*/\s*", n) if x.strip())
    q = re.findall(r"「[^」]*」", n)
    if len(q) > 1:
        out.add(q[-1])
    if re.search(r"\S[(（][^()（）]+[)）]$", n):
        out.add(re.sub(r"[(（][^()（）]+[)）]$", "", n))
    if "　" in n.strip():
        out.add(n.strip().split("　")[-1])
    return {norm(x) for x in out if norm(x)}


def wiki_keys(name):
    parts = [x for x in re.split(r"[／]", name) if x.strip() and x.strip() != "*"]
    # ツインパクト（「A／B」）は、全体か表の面（A）の名前で比べる。呪文の面（B）だけの別のカードの画像は使わない
    if "／" in name and "*" not in name:
        parts = parts[:1]
    out = {name, *parts}
    return {norm(x) for x in out if norm(x)}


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
dets = {}
if os.path.exists(det_path):
    for l in open(det_path, encoding="utf-8"):
        try:
            d = json.loads(l)
            dets[d["id"]] = d
        except Exception:
            pass
# 画像の名前 -> 詳細ページの番号（全商品のカード一覧から）
fn2id = {}
if os.path.exists(prod_path):
    for l in open(prod_path, encoding="utf-8"):
        try:
            for i, fn in json.loads(l)["cards"]:
                fn2id.setdefault(fn, i)
        except Exception:
            pass


def id_of(fn, main_id=None):
    if main_id:
        return main_id
    if fn in fn2id:
        return fn2id[fn]
    if fn in dets:
        return fn
    if fn[-1:] in ("a", "b") and fn[:-1] in dets:
        return fn[:-1]
    return fn


def entries(r):
    # [(画像, 詳細ページの番号, いちばん上の画像か)]
    out = []
    if r.get("id"):
        out.append((r.get("img") or r["id"], id_of(r.get("img") or r["id"], r["id"]), True))
    for fn in dict.fromkeys(r.get("alts") or []):
        out.append((fn, id_of(fn), False))
    return out


# 1. 名前の分からない番号の詳細ページを取る
need = []
for r in rows:
    for fn, i, _ in entries(r):
        if i not in dets and i not in need and not i.startswith("p/"):
            need.append(i)
print("結びついた画像の番号", len({i for r in rows for _, i, _ in entries(r)}), "名前を取る番号", len(need), flush=True)
lock = threading.Lock()
fdet = open(det_path, "a", encoding="utf-8")
failed = []


def work(i):
    if time.time() - t0 > budget:
        return
    try:
        names, faces = detail(i)
    except Exception as e:
        with lock:
            failed.append(i)
        return
    d = {"id": i, "names": names, "faces": faces}
    with lock:
        dets[i] = d
        fdet.write(json.dumps(d, ensure_ascii=False) + "\n")
        fdet.flush()
        if len(dets) % 500 == 0:
            print(time.strftime("%X"), len(dets), flush=True)


if budget > 0 and need:
    with ThreadPoolExecutor(int(os.environ.get("WORKERS", "3"))) as ex:
        list(ex.map(work, need))
fdet.close()


# 2. 確かめる
def keys_of(i, fn):
    d = dets.get(i)
    if i in NAMELESS:
        return {norm(NAMELESS[i])}, True
    if not d or not (d.get("names") or d.get("faces")):
        return set(), False
    ks = set()
    for n in (d.get("names") or []) + [x for x, _ in d.get("faces") or []]:
        # 「マキシマムザ亮君(暴天覚醒MAXIMUM神羅曼象)」のように（）まで名前のものもあるので、両方で比べる
        ks |= official_keys(n) | official_keys(re.sub(r"\s*\([^()]*\)\s*$", "", n))
    return ks, True


# 名前 -> 名前の合う番号（いちばん上の画像を取り替えるとき用）
by_key = {}
for i, d in dets.items():
    for n, fn in d.get("faces") or [[x, i] for x in d.get("names") or []]:
        for k in official_keys(re.sub(r"\s*\([^()]*\)\s*$", "", n)):
            by_key.setdefault(k, []).append((i, fn))

wrong_main, wrong_alts, unknown, checked = [], [], 0, 0
for r in rows:
    if not r.get("id"):
        continue
    want = wiki_keys(r["name"])
    good, bad = [], []
    main_bad = None
    for fn, i, is_main in entries(r):
        if fn.startswith("p/"):
            good.append((fn, i, is_main))
            continue
        ks, known = keys_of(i, fn)
        if not known:
            unknown += 1
            good.append((fn, i, is_main))
            continue
        checked += 1
        if ks & want:
            good.append((fn, i, is_main))
        else:
            names = (dets.get(i) or {}).get("names") or [NAMELESS.get(i, "")]
            bad.append(fn)
            if is_main:
                main_bad = {"name": r["name"], "img": fn, "official": names}
            else:
                wrong_alts.append({"name": r["name"], "img": fn, "official": names})
    if not bad:
        continue
    alts = [fn for fn, _, m in good if not m]
    if main_bad:
        new = next(((i, fn) for fn, i, m in good if not m), None)  # (番号, 画像)
        if new is None:
            # 別バージョンに名前の合うものがなければ、名前の合う番号を探す
            cands = []
            for k in want:
                cands += by_key.get(k, [])
            new = cands[0] if cands else None
        if new:
            r["id"], r["img"] = new
            alts = [fn for fn in alts if fn != new[1]]
            main_bad["now"] = new[1]
        else:
            for k in ("id", "img", "faces"):
                r.pop(k, None)
            r.pop("retried2", None)  # missing.py にもう一度探させる
            main_bad["now"] = None
        wrong_main.append(main_bad)
    if r.get("id"):
        r["alts"] = alts
    else:
        r.pop("alts", None)

with open(off_path + ".tmp", "w", encoding="utf-8") as f:
    for r in rows:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
os.replace(off_path + ".tmp", off_path)
print("確かめた画像", checked, "名前が分からず残した画像", unknown, "取れなかった番号", len(failed), flush=True)
print("いちばん上の画像を直したカード", len(wrong_main), "外した別バージョン", len(wrong_alts), flush=True)
for x in wrong_main[:50]:
    print("  上", x["name"], x["img"], "→", x.get("now"), "／公式:", " / ".join(x["official"]), flush=True)
for x in wrong_alts[:50]:
    print("  別", x["name"], x["img"], "／公式:", " / ".join(x["official"]), flush=True)
if report_path:
    json.dump(
        {"checked": checked, "unknown": unknown, "failed": failed, "wrong_main": wrong_main, "wrong_alts": wrong_alts},
        open(report_path, "w", encoding="utf-8"),
        ensure_ascii=False,
        indent=0,
    )
