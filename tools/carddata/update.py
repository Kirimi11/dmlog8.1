# カードデータの自動更新（GitHub Actions から定期的に実行する）
#  1. デュエル・マスターズ Wiki のサイトマップから、カードページの一覧と更新日時を取る
#  2. 新しいカードと、前回より後に更新されたページだけを取り直す（途中で止まっても次回続きから）
#  3. 公式サイトのカード画像との対応づけ・画像の特徴データも、新しい分だけ作る
#     （全商品のカード一覧から、プロモを含む全バージョンの画像もカード名に結びつける：products.py・allversions.py）
#     （画像のないカードは表記を変えて探し直す：missing.py）
#     （カードリストにまだ載っていない新弾は、商品ページの先行公開画像を使う：previews.py・preview_names.json）
#  4. public/cards.json・cards-text.json・cards-hash.json を作り直す
# 取ったデータは data/raw/ に保存しておく（次回はそこからの差分だけ取る）
import gzip, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOOLS = os.path.join(ROOT, "tools", "carddata")
RAW = os.path.join(ROOT, "data", "raw")
PUB = os.path.join(ROOT, "public")
UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
BUDGET = float(os.environ.get("CRAWL_SECONDS", 4 * 3600))  # 取り直しに使う時間の上限


def gunzip(name, dst):
    src = os.path.join(RAW, name)
    if os.path.exists(src):
        with gzip.open(src, "rt", encoding="utf-8") as f, open(dst, "w", encoding="utf-8") as g:
            shutil.copyfileobj(f, g)
    else:
        open(dst, "w").close()


def gzip_back(src, name, key):
    # 同じキーの行は最後のものだけ残し、失敗した行は捨てて保存する
    rows = {}
    for l in open(src, encoding="utf-8"):
        try:
            d = json.loads(l)
        except Exception:
            continue
        if d.get("error"):
            continue
        rows[d[key]] = json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n"
    with gzip.open(os.path.join(RAW, name), "wt", encoding="utf-8") as f:
        f.writelines(rows.values())
    return len(rows)


def run(args, timeout=None):
    print("+", " ".join(args), flush=True)
    try:
        subprocess.run([sys.executable, "-I", *args], check=False, timeout=timeout)
    except subprocess.TimeoutExpired:
        print("  (時間切れ。続きは次回)", flush=True)


def main():
    work = tempfile.mkdtemp()
    t0 = time.time()
    # 1. サイトマップ
    req = urllib.request.Request("https://dmwiki.net/index.php?plugin=sitemap", headers={"User-Agent": UA})
    sm = urllib.request.urlopen(req, timeout=120).read().decode("utf-8", "replace")
    pages = {}
    for loc, lm in re.findall(r"<loc>(.*?)</loc>\s*<lastmod>(.*?)</lastmod>", sm):
        u = urllib.parse.unquote(loc)
        if re.match(r"https://dmwiki\.net/《.+》$", u):
            pages[u] = lm
    if len(pages) < 10000:
        sys.exit(f"サイトマップのカードページが少なすぎます（{len(pages)}）。中止します")
    print("カードページ", len(pages), flush=True)

    # 2. Wiki のカードページ（新しいもの・更新されたものだけ）
    lmpath = os.path.join(RAW, "lastmod.json")
    known = json.load(open(lmpath, encoding="utf-8")) if os.path.exists(lmpath) else {}
    wiki = os.path.join(work, "wiki.jsonl")
    gunzip("wiki.jsonl.gz", wiki)
    stale = {u for u, lm in pages.items() if u in known and known[u] and lm > known[u]}
    if stale:
        keep = [l for l in open(wiki, encoding="utf-8") if json.loads(l)["url"] not in stale]
        open(wiki, "w", encoding="utf-8").writelines(keep)
    print("更新されたページ", len(stale), flush=True)
    urls = os.path.join(work, "cards.txt")
    open(urls, "w", encoding="utf-8").write("\n".join(sorted(pages)) + "\n")
    run([os.path.join(TOOLS, "crawl.py"), urls, wiki, "100000", os.environ.get("CRAWL_WORKERS", "2")], timeout=max(60, BUDGET - (time.time() - t0)))
    n = gzip_back(wiki, "wiki.jsonl.gz", "url")
    done = {json.loads(l)["url"] for l in gzip.open(os.path.join(RAW, "wiki.jsonl.gz"), "rt", encoding="utf-8")}
    json.dump({u: pages.get(u, known.get(u, "")) for u in done}, open(lmpath, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("Wiki 取得済み", n, flush=True)

    # 3. 公式の画像との対応づけ（新しいカード名だけ）と画像の特徴データ
    off = os.path.join(work, "official.jsonl")
    gunzip("official.jsonl.gz", off)
    run([os.path.join(TOOLS, "official.py"), urls, off, "100000", "4"], timeout=max(60, BUDGET * 1.25 - (time.time() - t0)))
    gzip_back(off, "official.jsonl.gz", "name")
    # 別バージョン（再録・別イラスト）の画像。まだ調べていない名前だけ
    left = max(60, BUDGET * 1.35 - (time.time() - t0))
    run([os.path.join(TOOLS, "versions.py"), off, str(left)], timeout=left + 120)
    gzip_back(off, "official.jsonl.gz", "name")
    # 全商品（プロモ限定カードを含む）のカード一覧から、まだ結びついていない番号を名前で確かめて足す
    # （名前の検索で見つからなかったカードの画像と、取りこぼした別バージョン）
    prod = os.path.join(work, "products.jsonl")
    gunzip("products.jsonl.gz", prod)
    left = max(60, BUDGET * 1.4 - (time.time() - t0))
    run([os.path.join(TOOLS, "products.py"), prod, str(left)], timeout=left + 120)
    gzip_back(prod, "products.jsonl.gz", "product")
    det = os.path.join(work, "details.jsonl")
    gunzip("details.jsonl.gz", det)
    left = max(60, BUDGET * 1.45 - (time.time() - t0))
    run([os.path.join(TOOLS, "allversions.py"), off, prod, det, str(left)], timeout=left + 300)
    # 画像のないカードを、表記を変えて公式サイトで探し直す（両面の裏・記号の違い・公式の名前が空のものなど）
    left = max(60, min(1800, BUDGET * 1.5 - (time.time() - t0)))
    run([os.path.join(TOOLS, "missing.py"), off, det, os.path.join(PUB, "cards.json"), str(left)], timeout=left + 300)
    # 結びついた画像が本当にそのカードのものか、公式の詳細ページの名前で確かめ、違うものを外す（check_images.py）
    # 新しく結びついた画像の名前を確かめきれるよう、ほかの取得で時間を使い切っても最低15分は確かめる（2026-12-23）
    left = max(900, min(3600, BUDGET * 1.55 - (time.time() - t0)))
    run([os.path.join(TOOLS, "check_images.py"), off, det, prod, str(left), os.path.join(RAW, "image-check.json")], timeout=left + 300)
    gzip_back(det, "details.jsonl.gz", "id")
    gzip_back(off, "official.jsonl.gz", "name")
    # カードリストにまだ載っていない新弾（発売前）の先行公開画像。カード名との対応は preview_names.json
    prev = os.path.join(RAW, "previews.json")
    run([os.path.join(TOOLS, "previews.py"), prev, "300"], timeout=600)
    prevl = os.path.join(work, "previews.jsonl")
    with open(prevl, "w", encoding="utf-8") as f:
        if os.path.exists(prev):
            for v in json.load(open(prev, encoding="utf-8")).values():
                f.writelines(json.dumps({"img": x}) + "\n" for x in v)
    hs = os.path.join(work, "hashes.jsonl")
    gunzip("hashes.jsonl.gz", hs)
    env = dict(os.environ, ONCE="1")
    for src in (prevl, off):
        try:
            subprocess.run([sys.executable, "-I", os.path.join(TOOLS, "hashcrawl.py"), src, hs], env=env, timeout=max(60, BUDGET * 1.5 - (time.time() - t0)))
        except subprocess.TimeoutExpired:
            print("  (画像の特徴データは時間切れ。続きは次回)", flush=True)
    gzip_back(hs, "hashes.jsonl.gz", "img")

    # 4. アプリのデータを作り直す
    # 商品の発売日（新カード順に使う）。公式の商品一覧から新しい商品の分を足す
    run([os.path.join(TOOLS, "product_dates.py")], timeout=600)
    gunzip("wiki.jsonl.gz", wiki)
    gunzip("official.jsonl.gz", off)
    gunzip("hashes.jsonl.gz", hs)
    run([os.path.join(TOOLS, "build_cards.py"), wiki, os.path.join(PUB, "cards.json"), off, prev])
    run([os.path.join(TOOLS, "build_hash.py"), hs, os.path.join(PUB, "cards.json"), os.path.join(PUB, "cards-hash.json")])
    # 手元のデータだけでの点検（別のカードと同じ画像・両面の表裏の取り違え）。知らせるだけで止めない
    run([os.path.join(TOOLS, "image_dupes.py"), os.path.join(PUB, "cards.json"), os.path.join(RAW, "details.jsonl.gz")])

    # 5. 公式の「よくある質問」：新しく増えた質問だけ取り、カードと結びつけて public/qa.json にする
    qa_files = []
    for path, name in (("qa", "qa.jsonl.gz"), ("qa_old", "qa_old.jsonl.gz")):
        dst = os.path.join(work, name[:-3])
        gunzip(name, dst)
        env = dict(os.environ, QA_PATH=path)
        print("+ qa.py", path, flush=True)
        try:
            subprocess.run([sys.executable, "-I", os.path.join(TOOLS, "qa.py"), dst, "3"], env=env, timeout=3600)
        except subprocess.TimeoutExpired:
            print("時間切れ", flush=True)
        gzip_back(dst, name, "id")
        qa_files.append(dst)
    run([os.path.join(TOOLS, "build_qa.py"), *qa_files, os.path.join(PUB, "cards.json"), os.path.join(PUB, "qa.json")])
    shutil.rmtree(work, ignore_errors=True)


def images_only():
    # 画像の取り違えだけを確かめて直し、アプリのデータを作り直す（python update.py images）
    work = tempfile.mkdtemp()
    off, det, prod = (os.path.join(work, n) for n in ("official.jsonl", "details.jsonl", "products.jsonl"))
    gunzip("official.jsonl.gz", off)
    gunzip("details.jsonl.gz", det)
    gunzip("products.jsonl.gz", prod)
    run([os.path.join(TOOLS, "check_images.py"), off, det, prod, str(BUDGET), os.path.join(RAW, "image-check.json")], timeout=BUDGET + 600)
    gzip_back(det, "details.jsonl.gz", "id")
    gzip_back(off, "official.jsonl.gz", "name")
    # 画像を外したカードは、表記を変えて探し直す
    gunzip("details.jsonl.gz", det)
    run([os.path.join(TOOLS, "missing.py"), off, det, os.path.join(PUB, "cards.json"), "1800"], timeout=2400)
    # 探し直して結びついた画像も、名前をもう一度確かめる（ここを通らずに公開されないように。2026-12-23）
    run([os.path.join(TOOLS, "check_images.py"), off, det, prod, "900", os.path.join(work, "image-check2.json")], timeout=1500)
    gzip_back(det, "details.jsonl.gz", "id")
    gzip_back(off, "official.jsonl.gz", "name")
    wiki, hs = os.path.join(work, "wiki.jsonl"), os.path.join(work, "hashes.jsonl")
    gunzip("wiki.jsonl.gz", wiki)
    gunzip("official.jsonl.gz", off)
    gunzip("hashes.jsonl.gz", hs)
    # いちばん上の画像が変わったカードの画像の特徴データ（カードの読み取りに使う）
    try:
        subprocess.run([sys.executable, "-I", os.path.join(TOOLS, "hashcrawl.py"), off, hs], env=dict(os.environ, ONCE="1"), timeout=3600)
    except subprocess.TimeoutExpired:
        print("  (画像の特徴データは時間切れ。続きは次回)", flush=True)
    gzip_back(hs, "hashes.jsonl.gz", "img")
    gunzip("hashes.jsonl.gz", hs)
    run([os.path.join(TOOLS, "build_cards.py"), wiki, os.path.join(PUB, "cards.json"), off, os.path.join(RAW, "previews.json")])
    run([os.path.join(TOOLS, "build_hash.py"), hs, os.path.join(PUB, "cards.json"), os.path.join(PUB, "cards-hash.json")])
    # 手元のデータだけでの点検（別のカードと同じ画像・両面の表裏の取り違え）。知らせるだけで止めない
    run([os.path.join(TOOLS, "image_dupes.py"), os.path.join(PUB, "cards.json"), os.path.join(RAW, "details.jsonl.gz")])
    shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    if sys.argv[1:] == ["images"]:
        images_only()
    else:
        main()
