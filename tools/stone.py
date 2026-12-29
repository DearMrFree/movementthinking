#!/usr/bin/env python3
"""Lay an approved stone. Save a reader's letter as a text file, read it, then:

    python3 tools/stone.py letter.txt --approve "Dr. Freedom Cheteni"
    python3 tools/build.py

Without --approve it only shows what would be laid. Add --changed "..." when the move changed something in the chapter.
"""
import argparse, datetime, json, re, sys
from pathlib import Path
R = Path(__file__).resolve().parent.parent
a = argparse.ArgumentParser(); a.add_argument("letter"); a.add_argument("--approve"); a.add_argument("--changed", default=""); a = a.parse_args()
t = Path(a.letter).read_text(encoding="utf8"); g = lambda k: (re.search(rf"^{k}:[ \t]*(.*)$", t, re.M) or ["", ""])[1].strip()
m = {k.lower(): g(k) for k in ("Did", "Happened", "Chapter", "Name", "Where", "Age")}; miss = [k for k in ("did", "happened", "chapter", "name", "age") if not m[k]]
if miss: sys.exit("The letter is missing: " + ", ".join(miss))
L = json.loads((R / "moves.json").read_text(encoding="utf8")); base = re.sub(r"[^a-z0-9]+", "-", m["did"].lower()).strip("-")[:40].strip("-") or "stone"; i, n = "move-" + base, 2
while any(x["id"] == i for x in L): i, n = f"move-{base}-{n}", n + 1
m = {"id": i, **m, **({"changed": a.changed} if a.changed else {})}; print(json.dumps(m, ensure_ascii=False, indent=2))
if not a.approve: sys.exit("Not laid. Add --approve with the name of the person who approves it.")
m.update(approved_by=a.approve, approved_on=datetime.date.today().isoformat()); L.append(m)
(R / "moves.json").write_text(json.dumps(L, ensure_ascii=False, indent=2) + "\n", encoding="utf8"); print("Laid. Now run tools/build.py.")
