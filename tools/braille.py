#!/usr/bin/env python3
"""Braille editions. Needs Liblouis (apt install liblouis-bin). Run after a book's text changes: python3 tools/braille.py

Writes books/<slug>/<slug>.brf: Unified English Braille, contracted, 40 cells by 25 lines, ready for a braille display or an embosser.
The words are the digital edition's own. tools/braille.json remembers which text each file was made from, and tools/build.py says when one is out of date.
"""
import datetime, hashlib, html, json, re, subprocess, sys
from html.parser import HTMLParser
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent)); from build import ROOT, load
W, H, T = 40, 25, "en-us-brf.dis,en-ueb-g2.ctb"

class Blocks(HTMLParser):
    KIND = {"h1": "h1", "h2": "h2", "h3": "h3", "h4": "h3", "p": "p", "li": "li", "tr": "li", "figcaption": "p", "blockquote": "p", "pre": "p"}
    def __init__(s): super().__init__(convert_charrefs=True); s.out, s.kind, s.buf, s.skip = [], None, "", 0
    def flush(s):
        t = re.sub(r"\s+", " ", s.buf).strip()
        if t: s.out.append((s.kind or "p", t))
        s.buf = ""
    def handle_starttag(s, t, a):
        a = dict(a)
        if t in ("script", "style", "svg"): s.skip += 1
        if t in s.KIND: s.flush(); s.kind = s.KIND[t] if not (t == "p" and s.kind == "li") else "li"
        if t == "td" and s.buf.strip(): s.buf = s.buf.rstrip().rstrip(".;") + "; "
        if t == "br": s.buf += " "
        if t == "img" and a.get("alt"): s.flush(); s.out.append(("p", "A picture. " + a["alt"]))
    def handle_endtag(s, t):
        if t in ("script", "style", "svg"): s.skip -= 1
        if t in s.KIND: s.flush(); s.kind = None
    def handle_data(s, d):
        if not s.skip: s.buf += d

def pieces(t, n=700):
    """Liblouis reads a line at a time and has a limit, so long paragraphs go in sentence by sentence."""
    out = [""]
    for x in re.split(r"(?<=[.!?”]) ", t):
        if len(out[-1]) + len(x) > n and out[-1]: out.append("")
        out[-1] += (" " if out[-1] else "") + x
    return out

def braille(texts):
    P = [pieces(t) for t in texts]; flat = [x for p in P for x in p]
    r = subprocess.run(["lou_translate", T], input="\n".join(flat) + "\n", text=True, capture_output=True, check=True).stdout.split("\n")[:-1]
    if len(r) != len(flat): sys.exit(f"braille: {len(flat)} lines went in and {len(r)} came out")
    if any(ord(c) > 127 for x in r for c in x): sys.exit("braille: a sign had no braille")
    it = iter(r); return [" ".join(next(it).strip() for _ in p) for p in P]

def wrap(t, first, rest, width=W):
    lines, cur = [], " " * first
    for w in t.split():
        while len(w) > width - rest:
            if cur.strip(): lines.append(cur); cur = " " * rest
            lines.append(" " * rest + w[:width - rest - 1] + "-"); w = w[width - rest - 1:]
        if cur.strip() and len(cur) + 1 + len(w) > width: lines.append(cur); cur = " " * rest
        cur += (" " if cur.strip() else "") + w
    if cur.strip(): lines.append(cur)
    return lines

def make(b, letters):
    D = load(b); B, marks = [], []
    for s in D["sections"]:
        p = Blocks(); p.feed(s.get("html") or ""); p.flush()
        lab = s.get("label") or ""; head = f"{lab}: {s['title']}" if lab and lab != s["title"] else s["title"]
        marks.append((len(B), head)); B.append(("h1", head))
        if s.get("dek"): B.append(("p", re.sub("<[^>]+>", "", html.unescape(s["dek"]))))
        B += [x for x in p.out if not (x[0] == "h1" and x[1] in head)]
    front = [b["title"], b["subtitle"], b["authors"], f'{b["edition"]}. {b["edition_note"]}.', "Unified English Braille, contracted. Translated by computer with Liblouis from the digital edition. No braille reader has proofread it yet.",
             f"If you find a mistake, please write to {letters}.", "movementthinking.org", "Contents"]
    tr = braille([t for _, t in B] + front + [h for _, h in marks]); body, fr, toc = tr[:len(B)], tr[len(B):len(B) + len(front)], tr[len(B) + len(front):]
    num = lambda n: "#" + "".join("JABCDEFGHI"[int(c)] for c in str(n))
    def center(t): return [(" " * ((W - len(l.strip())) // 2)) + l.strip() for l in wrap(t, 0, 0, W - 6)]
    pages, page, starts = [], [], {}
    def close():
        nonlocal page
        if page: pages.append(page); page = []
    def add(lines, keep=0):
        nonlocal page
        if page and len(page) + min(len(lines), 2) + keep > H - 1: close()
        for l in lines:
            if len(page) == H - 1: close()
            page.append(l)
    at = {i: k for k, (i, _) in enumerate(marks)}
    for i, ((k, _), t) in enumerate(zip(B, body)):
        if i in at: close(); starts[at[i]] = len(pages)
        if k == "h1": add(center(t), 2); add([""])
        elif k in ("h2", "h3"):
            if page: add([""], 3)
            add(wrap(t, 4, 6), 1)
        elif k == "li": add(wrap(t, 0, 2))
        else: add(wrap(t, 2, 0))
    close(); main = pages; pages, page = [], []
    add([""] * 3)
    for j, t in enumerate(fr[:-1]): add(center(t) if j < 3 else wrap(t, 2, 0)); add([""])
    close(); front_n = None
    for _ in range(3):
        keep = pages[:1]; pages, page = list(keep), []; add(center(fr[-1])); add([""])
        for k, t in enumerate(toc):
            n = num((front_n or 0) + starts[k] + 1); L = wrap(t, 0, 2, W - 8); L[-1] = L[-1] + " " + ("\"" * max(0, W - len(L[-1]) - len(n) - 2)) + " " + n; add(L)
        close()
        if front_n == len(pages): break
        front_n = len(pages)
    allp = pages + main
    text = "\r\n\f".join("\r\n".join([l.rstrip() for l in p] + [""] * (H - 1 - len(p)) + [num(i + 1).rjust(W)]) for i, p in enumerate(allp)) + "\r\n"
    if max(len(l) for l in text.replace("\f", "").split("\r\n")) > W: sys.exit("braille: a line is too long")
    (ROOT / "books" / b["slug"] / f'{b["slug"]}.brf').write_bytes(text.encode("ascii")); return len(allp)

def stamp(b): return hashlib.sha256(json.dumps([[s["id"], s["title"], s.get("html")] for s in load(b)["sections"]], ensure_ascii=False).encode()).hexdigest()[:16]

if __name__ == "__main__":
    lib = json.loads((ROOT / "library.json").read_text(encoding="utf8")); S = {}
    for b in lib["books"]: n = make(b, lib["letters"]); S[b["slug"]] = {"text": stamp(b), "pages": n, "made": datetime.date.today().isoformat()}; print(b["slug"], n, "braille pages")
    (ROOT / "tools" / "braille.json").write_text(json.dumps(S, indent=2) + "\n", encoding="utf8")
