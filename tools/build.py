#!/usr/bin/env python3
"""Build the library from library.json. Run from anywhere: python3 tools/build.py

Reads each book's own data file and writes:
  index.html              the library home
  assets/books.json       the list the bar above every book uses
  assets/search/*.json    the passages the home page searches
  move/, story/           the practice and the story, from tools/move.html and tools/story.html
  sitemap.xml             the library's pages and the approved books
"""
import hashlib, html, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MOVES = [
    ("Soul", "animation", "What gets a person or a community moving: wanting, purpose, the first move."),
    ("Brain", "anticipation", "Preparing for what is coming, instead of only correcting what went wrong."),
    ("Heart", "attunement", "Letting another person change what you were about to do."),
    ("Muscles", "enactment", "Doing it, in the world, where it can fail."),
    ("Nerves", "response", "Feeling what you have done, and answering it. The answer is what moves the Soul again."),
]
NAMES = [m[0].lower() for m in MOVES]
e = lambda s: html.escape(str(s), quote=True)

def fresh(t):
    """Give each shared file a new address when it changes, so no visitor sees an old copy of it."""
    def v(m):
        f = ROOT / "assets" / m[2]
        return f'{m[1]}{m[2]}?v={hashlib.sha256(f.read_bytes()).hexdigest()[:8]}"' if f.exists() else m[0]
    t = re.sub(r'((?:href|src)="(?:\.\./)?assets/)([\w.-]+)"', v, t)
    return re.sub(r'(src="books/[\w-]+/)(cover-shelf\.jpg)"', lambda m: f'{m[1]}{m[2]}?v={hashlib.sha256((ROOT / m[1][5:] / m[2]).read_bytes()).hexdigest()[:8]}"', t)

def load(book):
    p = ROOT / "books" / book["slug"] / book["data"]
    t = p.read_text(encoding="utf8")
    if p.suffix == ".js":
        t = re.sub(r"^\s*window\.BOOK\s*=\s*", "", t).rstrip().rstrip(";")
    return json.loads(t)

def movement(s, D):
    if isinstance(s.get("mv"), int): return s["mv"]
    if s.get("kind") == "part": return None
    v, parts = s.get("movement") or s.get("part") or "", D.get("parts")
    if isinstance(parts, dict) and isinstance(parts.get(v), list): v = parts[v][1]
    v = str(v).lower()
    return NAMES.index(v) if v in NAMES else None

NAVS = [("#books", "Books"), ("#movements", "Five movements"), ("move/", "Make a move"), ("story/", "Story"), ("#find", "Search")]

def nav(up, here=""):
    links = "".join(f'<a href="{up}{h}"{" aria-current=page" if h == here else ""}>{t.replace("Five movements", "<i>Five movements</i><b>Movements</b>")}</a>' for h, t in NAVS)
    return (f'<nav class="w site" aria-label="Main"><a class="name" href="{up or "./"}">Movement Thinking</a><span class="links">{links}</span>'
            '<span class="tools"><button type="button" id="listen">Listen</button><button type="button" id="theme" aria-label="Change colors">'
            '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 2a8 8 0 0 1 0 16z" fill="currentColor"/></svg></button></span></nav>')

def keep(t):
    """Raising Humans II: stays on one line with its numeral."""
    return re.sub(r"(Raising) (Humans) ([IVX]+:)", "\\1\u00a0\\2\u00a0\\3", t)

def foot(up):
    ways = "".join(f'<a href="{up}{h}">{t}</a>' for h, t in NAVS)
    return (f'<div class="frieze" aria-hidden="true"></div><footer><div class="w"><nav class="ways" aria-label="Footer">{ways}</nav><p>Dr. Freedom Cheteni. Published through <a href="https://stanfordpress.org">stanfordpress.org</a>.</p></div></footer>')

def head(site, path, title, desc):
    return f'''<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{site}/{path}">
<meta property="og:type" content="website">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{site}/assets/share.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../assets/site.css">
<script src="../assets/site.js"></script>'''

# The story page: which dated entries of the Living Canon's timeline belong to each part.
ERAS = [
    ("Before it had a name", "A laboratory that studied how people lose the power to move, and a school that began with a community.", "ch2", "Freire at Six",
     ["2006-04", "2009|begins work with three tribal", "2011-08"]),
    ("Inside someone else’s lab", "At Stanford, a small group was asking whether peace could be measured.", "ch1", "A Lab That Asked Whether Peace Could Be Measured",
     ["2014-01", "2014-09", "2015-05-15", "2016-07-26", "2016-09-24"]),
    ("Six days in October", "He opened a document. His mentors wrote in its margins. The comments became the philosophy.", "ch4", "The Week in October",
     ["2016-10-21|creates the Google Doc", "2016-10-22", "2016-10-23", "2016-10-25", "2016-10-26"]),
    ("Students take it up", "A summer of high school students from more than 32 countries tested the ideas on each other.", "interlude", "More Than Me",
     ["2016-11-28", "2017|founds The VR School", "2017-07|Normativity", "2017-07-18"]),
    ("The words appear", "The name first turned up in public attached to work: a robot, a classroom and a school day.", "ch11", "Schools That Move",
     ["2018-09-25", "2021-04-07", "2023-11", "2024-09", "2025-05", "2025-08"]),
    ("The canon, still moving", "Ten years after the draft, the definitions were gathered in one place and built to change.", "ch14", "Five Movements",
     ["2025-10-09", "2025-12-09", "2026-06-07", "2026-10", "2026-11-29", "2026-12-06"]),
]

def bricks(lib):
    """The live bricks in the wall. Each needs a name, a line, and a door: a link, a list, or the free library."""
    L = json.loads((ROOT / "bricks.json").read_text(encoding="utf8"))
    if len(L) > 12 or len({b["id"] for b in L}) != len(L): sys.exit("bricks.json: at most 12 bricks, each with its own id")
    for b in L:
        if b.pop("library", None):
            b["list"] = [[k["title"], f'books/{k["slug"]}/{k[f]}', f.upper()] for k in lib["books"] for f in ("pdf", "epub")]
        elif not b.get("list") and not b.get("to"): sys.exit(f'bricks.json: {b["id"]} has no door')
    return json.dumps(L, ensure_ascii=False).replace("</", "<\\/")

def when(d):
    M = "January February March April May June July August September October November December".split()
    p = d.split("-")
    return p[0] if len(p) == 1 else f"{M[int(p[1]) - 1]} {p[0]}" if len(p) == 2 else f"{M[int(p[1]) - 1]} {int(p[2])}, {p[0]}"

def slug(t):
    return re.sub(r"[^a-z]+", "-", t.lower().replace("’", "")).strip("-")

def index():
    """The six parts of the story, each with the year it opens."""
    return "".join(f'<li><a href="#{slug(t)}"><b>{p[0][:4]}</b>{e(t)}</a></li>' for t, _, _, _, p in ERAS)

def story(canon):
    out = ""
    for title, line, ch, name, picks in ERAS:
        li = ""
        for k in picks:
            d, _, word = k.partition("|")
            hit = [t for t in canon["timeline"] if t["date"] == d and t.get("kind") == "author" and word in t["event"]]
            if not hit: sys.exit(f"story: no timeline entry for {k}")
            li += f'<li><time datetime="{d}">{when(d)}</time><p>{e(hit[0]["event"])}</p></li>'
        out += (f'\n  <section class="era" id="{slug(title)}"><div class="w"><div class="side"><h2>{e(title)}</h2><p>{e(line)}</p>'
                f'<a href="../books/the-living-canon/#{ch}">Read “{e(name)}”</a></div><ol>{li}</ol></div></section>')
    return out

def main():
    lib = json.loads((ROOT / "library.json").read_text(encoding="utf8"))
    bar, rows, sdir = [], [[] for _ in MOVES], ROOT / "assets" / "search"
    sdir.mkdir(parents=True, exist_ok=True)
    for old in sdir.glob("*.json"): old.unlink()
    cards, meta = "", []
    for b in lib["books"]:
        D = load(b); base = f'books/{b["slug"]}/'
        for f in ("index.html", "cover-shelf.jpg", b["pdf"], b["epub"]):
            if not (ROOT / base / f).exists(): sys.exit(f'{b["slug"]}: missing {f}')
        S = D["sections"]; mv = {s["id"]: movement(s, D) for s in S if movement(s, D) is not None}
        chapters = [s for s in S if str(s.get("label", "")).startswith("Chapter")]
        bar.append({"slug": b["slug"], "title": b["title"], "edition": b["edition"], "mv": mv})
        for s in S:
            if s["id"] in mv: rows[mv[s["id"]]].append((b, s))
        name = lambda s: f'{s["label"]}: {s["title"]}' if s.get("label") and s["label"] != s["title"] else s["title"]
        (sdir / f'{b["slug"]}.json').write_text(json.dumps(
            [[s["id"], name(s), [[p["n"], p["text"]] for p in s["paras"]]] for s in S if s.get("paras")],
            ensure_ascii=False, separators=(",", ":")), encoding="utf8")
        words = sum(s.get("words", 0) for s in S)
        meta.append({"slug": b["slug"], "title": b["title"], "key": b["progress_key"],
                     "order": [[s["id"], s.get("label") or s["title"]] for s in S if s.get("kind") != "part"]})
        cards += f'''
      <article class="book" data-slug="{e(b["slug"])}">
        <a class="cover" href="{base}" tabindex="-1" aria-hidden="true"><span class="obj" style="--d:{round(b["pages"] / 11)}px"><img src="{base}cover-shelf.jpg" width="720" height="1080" alt=""></span></a>
        <div class="info">
          <h3><a href="{base}">{e(b["title"])}</a></h3>
          <p class="sub">{e(b["subtitle"])}</p>
          <p class="ab">{e(b["about"])}</p>
          <p class="by">{e(b["authors"])}</p>
          <p class="by">{e(b["edition"])}, {len(chapters)} chapters. {e(b["edition_note"])}.</p>
          <p class="go"><a class="btn" href="{base}#{e(b["start"])}">Read</a><a href="{base}{e(b["pdf"])}">PDF<span class="sr"> of {e(b["title"])}</span></a><a href="{base}{e(b["epub"])}">EPUB<span class="sr"> of {e(b["title"])}</span></a></p>
          <p class="resume" hidden></p>
        </div>
      </article>'''
    panels = ""
    for i, (n, act, line) in enumerate(MOVES):
        k = n.lower()
        cols = ""
        for b in lib["books"]:
            li = "".join(f'<li><a href="books/{b["slug"]}/#{s["id"]}">{keep(e(s["title"]))}<small>{e(s["label"])}</small></a></li>'
                         for bb, s in rows[i] if bb is b and s["title"])
            if li: cols += f'<div><h4>{e(b["title"])}</h4><ul>{li}</ul></div>'
        panels += f'''
      <section class="stone m{i}{" on" if i == 0 else ""}" id="{k}"><h3><button type="button" aria-expanded="{"true" if i == 0 else "false"}" aria-controls="in-{k}">{n}</button></h3>
        <div class="in" id="in-{k}"><p><i>{act[0].upper() + act[1:]}</i> {e(line)}</p><div class="chs">{cols}</div></div>
      </section>'''
    t = (ROOT / "tools" / "home.html").read_text(encoding="utf8")
    canon = load(next(b for b in lib["books"] if b["slug"] == "the-living-canon"))
    for k, v in {"NAV": nav(""), "FOOT": foot(""), "BRICKS": bricks(lib), "BOOKS": cards, "PANELS": panels, "SITE": lib["site"],
                 "META": json.dumps(meta, ensure_ascii=False).replace("</", "<\\/")}.items():
        t = t.replace("{{" + k + "}}", v)
    (ROOT / "index.html").write_text(fresh(t), encoding="utf8")
    for name, title, desc in (
        ("move", "Make a move | Movement Thinking", "Five short questions turn something you care about into something you will do. Sign it, keep the card, and come back to say what happened."),
        ("story", "The story of Movement Thinking", "How a 2016 draft at Stanford, and the comments in its margins, became the philosophy of Dr. Freedom Cheteni. Told date by date.")):
        t = (ROOT / "tools" / f"{name}.html").read_text(encoding="utf8")
        for k, v in {"HEAD": head(lib["site"], name + "/", title, desc), "NAV": nav("../", name + "/"), "FOOT": foot("../"), "ERAS": story(canon), "INDEX": index()}.items():
            t = t.replace("{{" + k + "}}", v)
        (ROOT / name).mkdir(exist_ok=True); (ROOT / name / "index.html").write_text(fresh(t), encoding="utf8")
    (ROOT / "assets" / "books.json").write_text(json.dumps(bar, ensure_ascii=False), encoding="utf8")
    urls = [f'{lib["site"]}/{p}' for p in ("", "move/", "story/")] + [f'{lib["site"]}/books/{b["slug"]}/' for b in lib["books"] if b["approved"]]
    (ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        + "".join(f"<url><loc>{u}</loc></url>" for u in urls) + "</urlset>\n", encoding="utf8")
    print(f'Built {len(lib["books"])} books.')

main()
