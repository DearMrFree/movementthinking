#!/usr/bin/env python3
"""Bring one book on the site up to date with its living version in Claude.

  python3 tools/sync.py <slug> <version> <folder>

<folder> holds files copied from the book's artifact, under the paths named in
library.json ("files"), plus its index.html. Only the files that changed are needed.
Nothing is written unless every check passes. Exit codes: 0 updated, 2 nothing to
do, 3 stopped for a person to look at.

sync "live":     a living draft. New text is published as it changes.
sync "approved": a fixed edition. Published only when the book carries a new approval.
"""
import json, re, subprocess, sys, tempfile
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
PHONE = re.compile(r"(?<![\w/.-])(?:\+?1[ .-])?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}(?![\w/-])")

def stop(m):
    print("STOPPED:", m); sys.exit(3)

def data(path):
    t = path.read_text(encoding="utf8")
    return json.loads(re.sub(r"^\s*window\.BOOK\s*=\s*", "", t).rstrip().rstrip(";") if path.suffix == ".js" else t)

def approval(B):
    return B["meta"].get("approved"), B["meta"].get("edition")

def main():
    slug, version, src = sys.argv[1], sys.argv[2], Path(sys.argv[3])
    lib = json.loads((ROOT / "library.json").read_text(encoding="utf8"))
    book = next((b for b in lib["books"] if b["slug"] == slug), None) or stop(f"{slug} is not in library.json")
    home, out, notes = ROOT / "books" / slug, {}, []

    if book["sync"] == "approved":
        f = src / "book.json"
        if not f.is_file() or approval(json.loads(f.read_bytes())) == approval(data(home / book["files"]["book.json"])):
            print("No newly approved edition. The site stays as it is."); sys.exit(2)

    for name, to in book["files"].items():
        f = src / name
        if not f.is_file(): continue
        raw, dst = f.read_bytes(), home / to
        if name == "corpus.json":
            t = raw.decode("utf8")
            t = re.sub(r'"drive_id":\s*"[^"]*",\s*', "", t)
            t = re.sub(r"[\w.+-]+@gmail\.com \((Cheteni's older personal Google account)\)", r"\1", t)
            json.loads(t); raw = t.encode("utf8")
        elif name == "book.json":
            new, old = json.loads(raw), data(dst)
            for s in new["sections"]:
                if s["id"] in book.get("withhold", {}):
                    note = book["withhold"][s["id"]]
                    new["meta"]["words"] = new["meta"].get("words", 0) - s.get("words", 0) + len(note.split())
                    s.update(html=f'<p data-p="1" id="{s["id"]}-p1"><em>{note}</em></p>', words=len(note.split()),
                             paras=[{"n": 1, "id": s["id"] + "-p1", "text": note}])
            have = {s["id"] for s in new["sections"]}
            lost = [s["id"] for s in old["sections"] if s["id"] not in have]
            if lost: stop("sections would disappear: " + ", ".join(lost))
            count = lambda B: sum(len(p["text"].split()) for s in B["sections"] for p in s.get("paras", []))
            if count(new) < .8 * count(old): stop(f"the text would shrink from {count(old):,} to {count(new):,} words")
            t = json.dumps(new, ensure_ascii=False)
            raw = (f"window.BOOK = {t};\n" if dst.suffix == ".js" else t).encode("utf8")
            before = {s["id"]: [p["text"] for p in s.get("paras", [])] for s in old["sections"]}
            for s in new["sections"]:
                if [p["text"] for p in s.get("paras", [])] != before.get(s["id"]):
                    notes.append(f'{s["label"]}: {s["title"]}' if s.get("label") else s["title"])
        if dst.exists() and dst.read_bytes() == raw: continue
        if dst.suffix in (".js", ".json", ".txt", ".md"):
            t, was = raw.decode("utf8"), dst.read_text(encoding="utf8") if dst.exists() else ""
            for w in book.get("stop_words", []):
                if t.lower().count(w) > was.lower().count(w): stop(f'{name} contains "{w}", which is being held back')
            for kind, rx in (("email address", EMAIL), ("phone number", PHONE)):
                if set(rx.findall(t)) - set(rx.findall(was)): stop(f"{name} contains a new {kind}")
        out[dst] = raw

    # The page itself: carry over design changes, keep what the site adds (library bar, own fonts, downloads).
    page, base = src / "index.html", ROOT / "tools" / "upstream" / f"{slug}.html"
    if page.is_file() and page.read_bytes() != base.read_bytes():
        with tempfile.TemporaryDirectory() as d:
            ours = Path(d) / "ours"; ours.write_bytes((home / "index.html").read_bytes())
            r = subprocess.run(["git", "merge-file", "-p", str(ours), str(base), str(page)], capture_output=True)
        if r.returncode:
            print("PAGE NOT MERGED: the design changed where the site has its own version. Only the text and pictures were updated.")
        else:
            if b"assets/bar.js" not in r.stdout: stop("the library bar would be lost")
            out[home / "index.html"] = r.stdout; out[base] = page.read_bytes(); notes.append("page design and features")

    state = ROOT / "tools" / "synced.json"; seen = json.loads(state.read_text()); seen[slug] = version
    for dst, raw in out.items(): dst.parent.mkdir(parents=True, exist_ok=True); dst.write_bytes(raw)
    state.write_text(json.dumps(seen, indent=2) + "\n")
    if not out: print("No change to publish."); sys.exit(2)
    # Agent Free says what is new when someone asks; keep the last thirty changes
    if notes:
        said = [n for n in dict.fromkeys(notes) if n != "page design and features"]
        what = f'{book["title"]} was updated: ' + ("; ".join(said[:4]) + (f"; and {len(said) - 4} more parts" if len(said) > 4 else "") if said else "how the book looks and works")
        log = ROOT / "tools" / "new.json"; L = json.loads(log.read_text(encoding="utf8"))
        day = datetime.now(ZoneInfo("America/Los_Angeles")).strftime("%Y-%m-%d")
        log.write_text(json.dumps([{"on": day, "what": what}] + L[:29], ensure_ascii=False, indent=1) + "\n", encoding="utf8")
    subprocess.run([sys.executable, str(ROOT / "tools" / "build.py")], check=True)
    print("UPDATED:", "; ".join(notes) or ", ".join(p.name for p in out))

main()
