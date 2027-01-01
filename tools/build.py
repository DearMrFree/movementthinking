#!/usr/bin/env python3
"""Build the library from library.json. Run from anywhere: python3 tools/build.py

Reads each book's own data file and writes:
  index.html              the library home
  assets/books.json       the list the bar above every book uses
  assets/search/*.json    the passages the home page searches
  library/                My Father's Library, from tools/library.html
  wall/, assets/moves.json  the wall that readers build, from moves.json
  listen/                 the site with your eyes closed, from tools/journey.json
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

NAVS = [("#books", "Books"), ("#movements", "Five movements"), ("experience/", "Begin"), ("story/", "Story"), ("#find", "Search")]

def nav(up, here=""):
    links = "".join(f'<a href="{up}{h}"{" aria-current=page" if h == here else ""}>{t.replace("Five movements", "<i>Five movements</i><b>Movements</b>")}</a>' for h, t in NAVS)
    return ('<nav class="shorts" aria-label="Shortcuts"><button type="button" class="skip" id="eyes1">Hear this page with your eyes closed</button><a class="skip" href="#words">Skip to the words</a><button type="button" class="skip" id="free1">Speak with Agent Free</button></nav>'
            f'<nav class="w site" aria-label="Main"><a class="name" href="{up or "./"}">Movement Thinking</a><span class="links">{links}</span>'
            '<span class="tools"><button type="button" id="free" aria-label="Talk with Agent Free">Talk</button><button type="button" id="listen">Listen</button><button type="button" id="eyes" aria-label="With your eyes closed" title="With your eyes closed">'
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.5c2.6 3.7 5.600 5.5 9 5.500s6.400-1.800 9-5.500M5.200 12.300 3.300 15M9.300 14.700l-.8 3.200M14.700 14.700l.8 3.200M18.800 12.300l1.900 2.700" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/></svg></button><button type="button" id="theme" aria-label="Change colors">'
            '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 2a8 8 0 0 1 0 16z" fill="currentColor"/></svg></button></span></nav>')

WAYS = [("manifesto/", "The manifesto"), NAVS[0], ("library/", "My Father’s Library"), NAVS[1], NAVS[2], ("move/", "Make a move"), ("wall/", "The wall"), NAVS[3], ("listen/", "Eyes closed"), ("free/", "Agent Free"), NAVS[4], ("blind-first/", "Blind First"), ("access/", "Access for everyone")]

def keep(t):
    """Raising Humans II: stays on one line with its numeral."""
    return re.sub(r"(Raising) (Humans) ([IVX]+:)", "\\1\u00a0\\2\u00a0\\3", t)

def foot(up):
    ways = "".join(f'<a href="{up}{h}">{t}</a>' for h, t in WAYS)
    return (f'<div class="frieze" aria-hidden="true"></div><footer><div class="w"><nav class="ways" aria-label="Footer">{ways}</nav><p>Dr. Freedom Cheteni. Published through <a href="https://stanfordpress.org">stanfordpress.org</a>.</p></div></footer>')

def shelf(lib, up):
    """Every book on the shelf, in order: the first book, his own, then A Naturalistic Jurisprudence."""
    f, out = lib["first"], []
    out.append({**f, "kind": "seed", "read": up + f["read"]})
    for b in lib["books"]:
        h, d = b["hold"], f'{up}books/{b["slug"]}/'
        o = {"slug": b["slug"], "kind": "home", "title": b["title"], "subtitle": b["subtitle"], "by": h.get("by", b["authors"]), "short": h["short"], "cloth": h["cloth"], "pages": b["pages"],
             "status": b["edition"], "about": b["about"], "look": h["look"], "read": d, "readText": "Read it here", "leaf": d + "3d/p"}
        if h.get("spine"): o["faces"] = d + "3d/"
        else: o.update(cover=d + "3d/front.webp", bands=h["bands"], kicker=b["edition"])
        out.append(o)
    for b in lib["jurisprudence"]: out.append({**b, "kind": "press", "kicker": "A Naturalistic Jurisprudence, Volume " + b["vol"], "foot": "stanfordpress.org"})
    return out

js = lambda o: json.dumps(o, ensure_ascii=False).replace("</", "<\\/")

def listing(S):
    """Keep the catalogue, cover descriptions and primary reading links usable without JS."""
    items = []
    for i, b in enumerate(S):
        title, slug, kind = e(b["title"]), e(b["slug"]), b["kind"]
        url, action = (b["press"], "Visit the Press") if kind == "press" else (b["read"], b["readText"])
        if kind == "home":
            face = f'<img src="../books/{slug}/cover-shelf.jpg" width="720" height="1080" alt="">'
        else:
            volume = f'Volume {e(b["vol"])}' if b.get("vol") else "The first book"
            face = (f'<span class="cloth"><small>{volume}</small><span>{title}</span>'
                    f'<i></i><span>{e(b["by"])}</span></span>')
            if kind == "press":
                face += f'<img class="jacket" loading="lazy" referrerpolicy="no-referrer" hidden data-src="{e(b["cover"])}" alt="">'
        by = ". ".join(x.rstrip(".") for x in (b["by"], b.get("status")) if x)
        items.append(f'''<li data-book="{slug}" data-kind="{kind}">
          <a class="inspect" href="{e(url)}" tabindex="-1" aria-hidden="true"><span class="binding">{face}</span></a>
          <h3><a class="inspect" href="{e(url)}">{title}</a></h3>
          <p class="credit-line">{e(b.get("status") or b["by"])}</p>
          <div class="catalogue-copy">
            <p>{e(by)}</p><p>{e(b.get("look",""))}</p><p>{e(b["about"])}</p>
            <p class="go"><a href="{e(url)}">{e(action)}</a></p>
          </div>
        </li>''')
    return "\n".join(items)

def reading_path(lib):
    """Resolve editorial choices against the same editions as the book readers."""
    path = json.loads((ROOT / "tools/within-reach.json").read_text(encoding="utf8"))
    books = {b["slug"]: b for b in lib["books"]}
    if len(path) != len(MOVES):
        sys.exit("Within reach needs one passage per movement.")
    for i, stop in enumerate(path):
        b = books[stop["slug"]]
        data = load(b)
        section = next((s for s in data["sections"] if s["id"] == stop["id"]), None)
        if not section or stop["id"] in b.get("withhold", {}) or movement(section, data) != i:
            sys.exit(f'Check the {MOVES[i][0]} passage in within-reach.json.')
        para = next((p for p in section["paras"] if p["n"] == stop["n"]), None)
        if not para or not para["text"].strip():
            sys.exit(f'Missing passage at {stop["id"]}, paragraph {stop["n"]}.')
        stop.update(label=section["title"], movement=MOVES[i][0],
                    text=re.sub(r" +([.,!?])", r"\1", para["text"]))
    return path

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

# What each date in the story rests on. Each names the kind of record, the paragraph of the Living Canon that says it,
# and that book's own source notes: a number is a note in the same chapter, "ch2:6" is note 6 of chapter 2, "ch6-p78" a paragraph.
PROOF = {
    "2006-04": ("His own CV", "ch2-p24", [2]), "2009": ("His own CV", "ch2-p29", [2]), "2011-08": ("His own CV", "ch2-p29", [2]), "2014-01": ("His own CV", "ch2-p3", [2]),
    "2014-09": ("A dated file", "ch3-p39", [16]), "2015-05-15": ("An email", "ch2-p34", [17]), "2016-07-26": ("Three emails", "ch1-p45", [40, 39, 41]),
    "2016-09-24": ("A signed letter", "ch11-p9", [2]), "2016-10-21": ("The document itself", "ch2-p5", [5]), "2016-10-22": ("The comments themselves", "prologue-p26", ["ch2:6"]),
    "2016-10-23": ("The comments themselves", "prologue-p28", ["ch4:6"]), "2016-10-25": ("The comments themselves", "ch4-p41", [6]), "2016-10-26": ("The comment itself", "ch7-p26", [9]),
    "2016-11-28": ("An email", "ch11-p14", [25]), "2017": ("A report and his own statement", "ch11-p38", [17]), "2017-07": ("An email, as his résumé gives it", "ch11-p22", [8]),
    "2017-07-18": ("A student magazine", "ch11-p3", [5]), "2018-09-25": ("A public post", "ch11-p35", [11]), "2021-04-07": ("The comments themselves", "prologue-p52", ["ch2:6"]),
    "2023-11": ("A dated draft", "ch14-p11", [6]), "2024-09": ("A recording", "ch14-p11", [7]), "2025-05": ("A report and his own statement", "ch11-p38", [17]), "2025-08": ("A dated plan", "ch14-p4", [2]),
    "2025-10-09": ("An email", "prologue-p55", [21]), "2025-12-09": ("Two email notices", "prologue-p56", [22]), "2026-06-07": ("A speech", "ch14-p12", [10]),
    "2026-10": ("A speech", "ch14-p12", ["ch6-p78"]), "2026-11-29": ("The published book", "ch14-p40", ["epilogue-p46"]), "2026-12-06": ("The book’s own ledger", "app-i", []),
}

def proof(canon, date):
    """The answer behind one sentence: (kind of record, the record, the link, where the book says it). Stops the build if a note has moved."""
    S = {s["id"]: s for s in canon["sections"]}
    kind, at, refs = PROOF[date]
    ch, _, n = at.partition("-p")
    if ch == "app-i": n, ch = "", "app-i"
    para = lambda c, k: next(p["text"] for p in S[c]["paras"] if p["n"] == int(k))
    def note(c, k):
        h = S[c]["html"]; L = re.findall(r'<li data-p="(\d+)"', h[h.rindex("<h2>Notes</h2>"):])
        return para(c, L[k - 1])
    out = []
    for r in refs:
        if isinstance(r, int):
            if f"[{r}]" not in para(ch, n): sys.exit(f"proof {date}: note {r} is not beside {at}")
            t = note(ch, r)
        elif ":" in r: t = note(r.split(":")[0], int(r.split(":")[1]))
        else: t = para(*r.split("-p"))
        out.append(re.sub(r"; Director of Curriculum.*?2017|\s+(?=,)", "", t))
    if date == "2026-12-06":
        L = json.loads((ROOT / "books/the-living-canon/living.json").read_text(encoding="utf8"))["entries"][0]
        out.append(f'The first entry in the ledger, {when(L["date"])}.')
    s = S[ch]; where = s["label"] if not n else f'{s["label"]}, ¶{n}'
    return kind, out, f"books/the-living-canon/#{at}", where

def answer(canon, date, edition):
    kind, recs, href, where = proof(canon, date)
    return (f'<div class="ans"><p><b>It rests on</b> {e(kind)}</p>' + "".join(f"<p class=rec>{e(r)}</p>" for r in recs)
            + f'<p><b>The book says it</b> <a href="../{href}">{e(where)}</a></p><p><b>Who approved it</b> {e(edition)}</p></div>')

# The foundation of the wall: moves of his own, each already answered for above.
FIRST = [("2026-12-06", "The Living Canon begins"), ("2026-11-29", "The first book in print"), ("2026-10", "Movement Thinking is launched"), ("2026-06-07", "The five are named"), ("2025-10-09", "“Lets get started on my book”"),
         ("2024-09", "Every human being is a movement"), ("2021-04-07", "He returns to the draft"), ("2018-09-25", "The words appear"), ("2017", "He founds a school"),
         ("2016-10-22", "Six notes in the margin"), ("2016-10-21", "He opens a document"), ("2011-08", "A school begins"), ("2009", "Three tribal governments"), ("2006-04", "A year studying ALS")]

def moves(lib):
    """Readers' moves that Dr. Cheteni has approved. The rules in README.md are checked here, so nothing unapproved can be built."""
    L = json.loads((ROOT / "moves.json").read_text(encoding="utf8")); secs = {}
    for b in lib["books"]:
        for s in load(b)["sections"]: secs[f'{b["slug"]}/{s["id"]}'] = (b["title"], s)
    for m in L:
        for k in ("id", "did", "happened", "chapter", "name", "age", "approved_by", "approved_on"):
            if not str(m.get(k, "")).strip(): sys.exit(f'moves.json: {m.get("id")} needs "{k}"')
        if m["chapter"] not in secs: sys.exit(f'moves.json: {m["id"]}: no chapter {m["chapter"]}')
        if m["age"] not in ("adult", "parent"): sys.exit(f'moves.json: {m["id"]}: age is "adult" or "parent"')
        if m["age"] == "parent" and " " in m["name"].strip(): sys.exit(f'moves.json: {m["id"]}: a first name or initials only for anyone under 18')
        if re.search(r"[\w.]+@[\w.]+|\+?\d[\d\s().-]{8,}", " ".join(str(v) for k, v in m.items() if k not in ("approved_on", "id"))): sys.exit(f'moves.json: {m["id"]}: take out the email address or phone number')
        t, s = secs[m["chapter"]]; m["from"] = f'{t}, {s.get("label") or s["title"]}'; m["title"] = s["title"]
    if len({m["id"] for m in L}) != len(L): sys.exit("moves.json: each move needs its own id")
    return sorted(L, key=lambda m: m["approved_on"])

def wall(canon, M, edition):
    data = {}
    def st(i, small, big, cls=""): return f'<button type="button" class="st {cls}" id="{e(i)}" data-i="{e(i)}"><small>{e(small)}</small>{e(big)}</button>'
    ev = {}
    for _, _, _, _, picks in ERAS:
        for k in picks:
            d, _, word = k.partition("|"); ev[d] = next(t["event"] for t in canon["timeline"] if t["date"] == d and t.get("kind") == "author" and word in t["event"])
    base = []
    for d, name in FIRST:
        kind, recs, href, where = proof(canon, d); i = "first-" + d
        data[i] = {"h": name, "by": when(d), "did": ev[d], "rests": kind, "recs": recs, "to": "../" + href, "go": "Read it in the book", "where": where, "ok": edition}
        base.append(st(i, d[:4], name))
    rows, n = "", [5, 4, 5]
    for k in n: rows += '<div class="row">' + "".join(base[:k]) + "</div>"; base = base[k:]
    top = ""; R = list(reversed(M))
    for m in R:
        data[m["id"]] = {"h": m["did"], "by": m["name"] + (", " + m["where"] if m.get("where") else ""), "happened": m["happened"], "to": f'../books/{m["chapter"].replace("/", "/#")}', "go": f'Read “{m["title"]}”', "where": m["from"],
                         "changed": m.get("changed", ""), "ok": f'{m["approved_by"]}, {when(m["approved_on"])}'}
    for a in range(0, len(R), 4): top += '<div class="row">' + "".join(st(m["id"], m["name"], m["did"] if len(m["did"]) < 64 else m["did"][:60].rsplit(" ", 1)[0] + "…", "lit") for m in R[a:a + 4]) + "</div>"
    say = "The first stone from a reader has not been laid yet. It could be yours." if not M else f'{len(M)} {"stone" if len(M) == 1 else "stones"} from readers so far. The next could be yours.'
    return top, rows, js(data), say

def choices(lib):
    out = ""
    for b in lib["books"]:
        o = "".join(f'<option value="{b["slug"]}/{s["id"]}">{e((s.get("label") + ": " if s.get("label") and s["label"] != s["title"] else "") + s["title"])}</option>' for s in load(b)["sections"]
                    if re.match(r"(Chapter|Prologue|Preface|Foreword|Interlude|Epilogue)", str(s.get("label", ""))) and s.get("title"))
        out += f'<optgroup label="{e(b["title"])}">{o}</optgroup>'
    return out

def journey(lib):
    """The site as sound. Words that already live elsewhere are read from there, so the two never disagree."""
    J = json.loads((ROOT / "tools" / "journey.json").read_text(encoding="utf8")); out = []
    for j in J:
        if j.get("each") == "movement":
            for i, (n, act, line) in enumerate(MOVES): out.append({"t": f'{["First", "Second", "Third", "Fourth", "Fifth"][i]}, the {n}. {act.capitalize()}. {line}', "s": n.lower(), "to": f"../#{n.lower()}", "go": f"Follow the {n} through the books"})
        elif j.get("each") == "book":
            for b in lib["books"]: out.append({"t": f'{b["title"]}. {b["hold"]["look"]} {b["about"]}', "s": "page", "to": f'../books/{b["slug"]}/#{b["start"]}', "go": f'Read {b["title"]}'})
        else: out.append(j)
    return js(out)

def bricks(lib):
    """The live bricks in the wall. Each needs a name, a line, and a door: a link, a list, or the free library."""
    L = json.loads((ROOT / "bricks.json").read_text(encoding="utf8"))
    if len(L) > 12 or len({b["id"] for b in L}) != len(L): sys.exit("bricks.json: at most 12 bricks, each with its own id")
    for b in L:
        if b.pop("library", None):
            b["list"] = [[k["title"], f'books/{k["slug"]}/{k[f]}', f.upper()] for k in lib["books"] for f in ("pdf", "epub")]
        elif not b.get("list") and not b.get("to"): sys.exit(f'bricks.json: {b["id"]} has no door')
    # the five newest stones from readers also open in the home page's wall
    W, N = [[.33, -24], [-.3, -28], [.02, -31], [.62, -27], [-.62, -22]], [[0, -28], [-.14, -28], [0, -30], [.13, -30], [0, -33]]
    for i, m in enumerate(reversed(moves(lib)[-5:])):
        L.append({"id": m["id"], "name": m["name"], "line": m["did"], "to": f'wall/#{m["id"]}', "go": "See what happened", "wide": W[i], "narrow": N[i]})
    return js(L)

def when(d):
    M = "January February March April May June July August September October November December".split()
    p = d.split("-")
    return p[0] if len(p) == 1 else f"{M[int(p[1]) - 1]} {p[0]}" if len(p) == 2 else f"{M[int(p[1]) - 1]} {int(p[2])}, {p[0]}"

def slug(t):
    return re.sub(r"[^a-z]+", "-", t.lower().replace("’", "")).strip("-")

def index():
    """The six parts of the story, each with the year it opens."""
    return "".join(f'<li><a href="#{slug(t)}"><b>{p[0][:4]}</b>{e(t)}</a></li>' for t, _, _, _, p in ERAS)

def story(canon, edition):
    out = ""
    for title, line, ch, name, picks in ERAS:
        li = ""
        for k in picks:
            d, _, word = k.partition("|")
            hit = [t for t in canon["timeline"] if t["date"] == d and t.get("kind") == "author" and word in t["event"]]
            if not hit: sys.exit(f"story: no timeline entry for {k}")
            li += f'<li><time datetime="{d}">{when(d)}</time><details><summary>{e(hit[0]["event"])}</summary>{answer(canon, d, edition)}</details></li>'
        out += (f'\n  <section class="era" id="{slug(title)}"><div class="w"><div class="side"><h2>{e(title)}</h2><p>{e(line)}</p>'
                f'<a href="../books/the-living-canon/#{ch}">Read “{e(name)}”</a></div><ol>{li}</ol></div></section>')
    return out

def main():
    lib = json.loads((ROOT / "library.json").read_text(encoding="utf8"))
    bar, rows, sdir = [], [[] for _ in MOVES], ROOT / "assets" / "search"
    sdir.mkdir(parents=True, exist_ok=True)
    for old in sdir.glob("*.json"): old.unlink()
    family_editions = {}
    cards, meta = "", []
    for b in lib["books"]:
        D = load(b); base = f'books/{b["slug"]}/'
        for f in ("index.html", "cover-shelf.jpg", b["pdf"], b["epub"], b["slug"] + ".brf"):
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
        family_editions[b["slug"]] = {
            "title": b["title"], "edition": b["edition"], "start": b["start"],
            "withheld": list(b.get("withhold", {})),
            "version": hashlib.sha256((sdir / (b["slug"] + ".json")).read_bytes()).hexdigest()[:16]
        }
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
          <p class="sr">{e(b["hold"]["look"])}</p>
          <p class="by">{e(b["authors"])}</p>
          <p class="by">{e(b["edition"])}, {len(chapters)} chapters. {e(b["edition_note"])}.</p>
          <p class="go"><a class="btn" href="{base}#{e(b["start"])}">Read</a><a href="{base}{e(b["epub"])}">EPUB<span class="sr"> of {e(b["title"])}</span></a><a href="{base}{b["slug"]}.brf" download>Braille<span class="sr"> edition of {e(b["title"])}, BRF file</span></a><a href="{base}{e(b["pdf"])}">PDF<span class="sr"> of {e(b["title"])}, for print</span></a></p>
          <p class="resume" hidden></p>
        </div>
      </article>'''
    (ROOT / "library/open/editions.js").write_text("window.familyEditions = " + js(family_editions) + ";\n", encoding="utf8")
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
    book = next(b for b in lib["books"] if b["slug"] == "the-living-canon")
    if not book["approved"]: sys.exit("story: the Living Canon must be an approved edition")
    edition = f'{book["edition"]}, {book["edition_note"][0].lower() + book["edition_note"][1:]}'
    B6 = json.loads((ROOT / "tools" / "braille.json").read_text())
    M, S13 = moves(lib), shelf(lib, "../"); T, F, WD, SAY = wall(canon, M, edition)
    pub = json.loads((ROOT / "tools" / "public.json").read_text(encoding="utf8")); (ROOT / "assets" / "public.json").write_text(js(pub), encoding="utf8")
    ct = json.loads((ROOT / "tools" / "courts.json").read_text(encoding="utf8")); (ROOT / "assets" / "courts.json").write_text(js(ct), encoding="utf8")
    COURTS = "".join(f'<h3>{e(c["name"])}</h3><p>' + (e("It covers " + ", ".join(c["states"][:-1]) + (" and " if len(c["states"]) > 1 else "") + c["states"][-1] + ".") if c["states"] else e(c["note"])) + f'</p><p class="srcs"><a href="{e(c["pod"])}">{e(c["name"])}, arguments podcast</a> <a href="{e(c["site"])}">{e(c["name"])}, the court’s own site</a> <a href="{e(c["feed"])}">{e(c["name"])}, feed of new decisions</a></p>' for c in ct)
    PUBLIC = "".join(f'<h3>{e(i["title"])}</h3><p>{e(i["a"])}</p>' + "".join(f"<p>{e(m.split(' Say open it')[0])}</p>" for m in i.get("more", [])) + '<p class="srcs">Source: ' + "; ".join(f'<a href="{e(u)}">{e(n)}</a>' if u else e(n) for n, u in i["src"]) + "</p>" for i in pub["items"] if not i.get("quiet"))
    (ROOT / "assets" / "free.json").write_text((ROOT / "tools" / "free.json").read_text(encoding="utf8"), encoding="utf8")
    (ROOT / "assets" / "moves.json").write_text(js([{k: m[k] for k in ("id", "name", "chapter", "changed") if m.get(k)} for m in M if m.get("changed")]), encoding="utf8")
    for m, b in zip(meta, lib["books"]):
        m.update(edition=b["edition"], pdf=b["pdf"], epub=b["epub"], start=b["start"], note=b["edition_note"], withheld=list(b.get("withhold", {})))
    path = reading_path(lib)
    for name, title, desc in (
        ("experience", "Begin | Movement Thinking", "Experience the five movements through one real act, with voice, choice and reflection."),
        ("library", "My Father’s Library | Movement Thinking", "A round stone room that turns. It begins with the first book Freedom Cheteni picked up at six, Paulo Freire’s Pedagogy of the Oppressed, and keeps a thirteenth place for the book that moved you."),
        ("atlas", "Universal Reader & Knowledge Atlas | My Father’s Library", "One passage, many worlds: choose how to read, hear, explore, preserve and share a passage."),
        ("sign", "Signed Reading Room | My Father’s Library", "The American Sign Language reading room: signed literature, the first approved edition recording plan, and private signed family exchanges."),
        ("wall", "The wall | Movement Thinking", "A wall built by what readers did after they closed the book. Read what happened, then lay a stone of your own."),
        ("manifesto", "We Are Moved Before We Act | Movement Thinking", "The Movement Thinking manifesto, by Dr. Freedom Cheteni: nine parts, five questions and ten principles, made to be heard as well as read."),
        ("courts", "Courts by ear | Movement Thinking", "How to follow any federal circuit in the United States by ear, for free: recordings of the arguments, the written decisions, and which court covers your state."),
        ("free", "Agent Free | Movement Thinking", "Speak to Movement Thinking and it speaks back. Agent Free answers aloud from Dr. Freedom Cheteni’s published books, and says so when it cannot find an answer."),
        ("blind-first", "Blind First | Movement Thinking", "Movement Thinking is built for blind readers first: how to move through it by ear and by touch, the braille editions, and what is not good enough yet."),
        ("listen", "With your eyes closed | Movement Thinking", "The whole of Movement Thinking as a walk in sound: the wall, the library, the five movements and the books. No screen needed."),
        ("move", "Make a move | Movement Thinking", "Five short questions turn something you care about into something you will do. Sign it, keep the card, and come back to say what happened."),
        ("story", "The story of Movement Thinking", "How a 2016 draft at Stanford, and the comments in its margins, became the philosophy of Dr. Freedom Cheteni. Told date by date.")):
        t = (ROOT / "tools" / f"{name}.html").read_text(encoding="utf8")
        for k, v in {"HEAD": head(lib["site"], name + "/", title, desc), "PUBLIC": PUBLIC, "COURTS": COURTS, "CHECKED": pub["checked"], "NAV": nav("../", name + "/"), "FOOT": foot("../"), "ERAS": story(canon, edition) if name == "story" else "", "INDEX": index(), "SHELFDATA": js(S13), "LIST": listing(S13),
                     "READERS": T, "FIRST": F, "WALLDATA": WD, "SAY": e(SAY), "CHAPTERS": choices(lib) if name == "wall" else "", "LETTERS": js(lib["letters"].split("@")), "MAIL": e(lib["letters"]), "BRF": "".join(f'<li><a href="../books/{b["slug"]}/{b["slug"]}.brf" download>{e(b["title"])}, braille</a> <span>{B6[b["slug"]]["pages"]} braille pages. {e(b["edition"])}, {e(b["edition_note"][0].lower() + b["edition_note"][1:])}.</span></li>' for b in lib["books"]), "JOURNEY": journey(lib) if name == "listen" else ""}.items():
            t = t.replace("{{" + k + "}}", v)
        if name == "atlas":
            from atlas import render as atlas_render
            for key, value in atlas_render(lib, load, path).items():
                t = t.replace("{{" + key + "}}", value)
        if name == "sign":
            from sign_room import render as sign_render
            for key, value in sign_render(lib, canon).items():
                t = t.replace("{{" + key + "}}", value)
        if name == "library":
            from research_walks import render
            t = t.replace("{{RESEARCH_TABLE}}", render())
            first = path[0]
            book = next(b for b in lib["books"] if b["slug"] == first["slug"])
            base = f'../books/{book["slug"]}/'
            choices_html = "".join(
                f'<li><a href="../books/{e(b["slug"])}/#{e(b["start"])}" data-slug="{e(b["slug"])}">'
                f'{e(b["title"])}<svg aria-hidden="true"><use href="#turn"/></svg></a></li>' for b in lib["books"])
            fields = {"PATH": js(path), "META": js(meta), "DESKBOOKS": choices_html,
                      "DESKTITLE": e(book["title"]), "DESKSECTION": e(first["label"]),
                      "DESKPOSITION": f'Paragraph {e(first["n"])}', "DESKTEXT": e(first["text"]),
                      "DESKSOURCE": f'{base}#{e(first["id"])}-p{e(first["n"])}',
                      "DESKBRF": f'{base}{book["slug"]}.brf'}
            for key, value in fields.items():
                t = t.replace("{{" + key + "}}", value)
        (ROOT / name).mkdir(exist_ok=True); (ROOT / name / "index.html").write_text(fresh(t), encoding="utf8")
    (ROOT / "assets" / "books.json").write_text(json.dumps(bar, ensure_ascii=False), encoding="utf8")
    from plain_reading import build as build_access
    build_access(lib, load)
    # every page and its parts, so that Agent Free knows a new page the day it is built
    text = lambda h: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", re.sub(r"<span[^>]*aria-hidden[^>]*>.*?</span>", "", h)))).strip()
    places = []
    for d in [""] + sorted(p.parent.name + "/" for p in ROOT.glob("*/index.html")):
        body = re.sub(r"<(script|template|style|footer|nav)\b.*?</\1>", "", (ROOT / d / "index.html").read_text(encoding="utf8"), flags=re.S)
        H = [(n, a, text(h)) for n, a, h in re.findall(r"<h([123])([^>]*)>(.*?)</h\1>", body, re.S) if text(h) and "aria-hidden" not in a]
        title = next((h for n, a, h in H if n == "1"), d.strip("/"))
        if d == "courts/": continue  # quiet legal utility; Agent Free routes explicitly
        places.append({"to": d, "name": title, "heads": [[h, m[0] if (m := re.findall(r'\bid="([^"]+)"', a)) else ""] for n, a, h in H if n != "1"]})
    (ROOT / "assets" / "places.json").write_text(js(places), encoding="utf8")
    (ROOT / "assets" / "manifesto.json").write_text(js(json.loads((ROOT / "tools" / "manifesto.json").read_text(encoding="utf8"))), encoding="utf8")
    (ROOT / "assets" / "new.json").write_text(js(json.loads((ROOT / "tools" / "new.json").read_text(encoding="utf8"))), encoding="utf8")
    urls = [f'{lib["site"]}/{p}' for p in ("", "blind-first/", "free/", "library/", "wall/", "listen/", "move/", "story/", "manifesto/", "experience/", "sign/", "access/")] + [f'{lib["site"]}/books/{b["slug"]}/' for b in lib["books"] if b["approved"]]
    (ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        + "".join(f"<url><loc>{u}</loc></url>" for u in urls) + "</urlset>\n", encoding="utf8")
    made = json.loads((ROOT / "tools" / "braille.json").read_text())
    for b in lib["books"]:
        now = hashlib.sha256(json.dumps([[s["id"], s["title"], s.get("html")] for s in load(b)["sections"]], ensure_ascii=False).encode()).hexdigest()[:16]
        if made.get(b["slug"], {}).get("text") != now: print(f'The braille edition of {b["title"]} is behind its text. Run tools/braille.py.')
    print(f'Built {len(lib["books"])} books.')

if __name__ == "__main__": main()
