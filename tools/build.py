#!/usr/bin/env python3
"""Build the library from library.json. Run from anywhere: python3 tools/build.py

Reads each book's own data file and writes:
  index.html              the library home
  assets/books.json       the list the bar above every book uses
  assets/search/*.json    the passages the home page searches
  sitemap.xml             approved books only
"""
import html, json, re, sys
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
        <a class="cover" href="{base}" tabindex="-1" aria-hidden="true"><img src="{base}cover-shelf.jpg" width="720" height="1080" alt=""></a>
        <div class="info">
          <p class="edition{"" if b["approved"] else " draft"}"><b>{e(b["edition"])}</b> {e(b["edition_note"])}</p>
          <h3><a href="{base}">{e(b["title"])}</a></h3>
          <p class="sub">{e(b["subtitle"])}</p>
          <p>{e(b["about"])}</p>
          <p class="by">{e(b["authors"])}</p>
          <p class="by">{len(chapters)} chapters, {words:,} words</p>
          <p class="go"><a class="btn" href="{base}#{e(b["start"])}">Read</a><a href="{base}{e(b["pdf"])}">PDF<span class="sr"> of {e(b["title"])}</span></a><a href="{base}{e(b["epub"])}">EPUB<span class="sr"> of {e(b["title"])}</span></a></p>
          <p class="resume" hidden></p>
        </div>
      </article>'''
    tabs = panels = ""
    for i, (n, act, line) in enumerate(MOVES):
        k = n.lower()
        tabs += f'<a role="tab" id="tab-{k}" href="#{k}" aria-controls="{k}">{n}</a>'
        cols = ""
        for b in lib["books"]:
            li = "".join(f'<li><a href="books/{b["slug"]}/#{s["id"]}">{e(s["title"])}<small>{e(s["label"])}</small></a></li>'
                         for bb, s in rows[i] if bb is b and s["title"])
            if li: cols += f'<div><h4>{e(b["title"])}</h4><ul>{li}</ul></div>'
        panels += f'''
      <section class="panel m{i}" id="{k}" role="tabpanel" aria-labelledby="tab-{k}">
        <div class="say"><h3>{n}<i>{act}</i></h3><p>{e(line)}</p></div>
        <div class="chs">{cols}</div>
      </section>'''
    t = (ROOT / "tools" / "home.html").read_text(encoding="utf8")
    for k, v in {"BOOKS": cards, "TABS": tabs, "PANELS": panels, "SITE": lib["site"],
                 "META": json.dumps(meta, ensure_ascii=False).replace("</", "<\\/")}.items():
        t = t.replace("{{" + k + "}}", v)
    (ROOT / "index.html").write_text(t, encoding="utf8")
    (ROOT / "assets" / "books.json").write_text(json.dumps(bar, ensure_ascii=False), encoding="utf8")
    urls = [lib["site"] + "/"] + [f'{lib["site"]}/books/{b["slug"]}/' for b in lib["books"] if b["approved"]]
    (ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        + "".join(f"<url><loc>{u}</loc></url>" for u in urls) + "</urlset>\n", encoding="utf8")
    print(f'Built {len(lib["books"])} books.')

main()
