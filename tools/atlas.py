"""Generate the living atlas from the same public sections as quiet reading.
No text is copied to the index; the reader opens the original quiet section.
"""
import hashlib
import json
import html
from urllib.parse import urlencode
from pathlib import Path
from plain_reading import label

ROOT = Path(__file__).resolve().parents[1]
def e(v): return html.escape(str(v), quote=True)
def query(slug, section, n):
    return '?' + urlencode(dict(book=slug, section=section, p=n)) + '#reader'

def quiet(slug, section, n):
    return f"../access/read/{slug}/{section}.html#{section}-p{n}"

def render(lib, load, path):
    from sign_room import make_plan, check_records
    approved = next(b for b in lib["books"] if b["slug"] == "the-living-canon")
    records = check_records(make_plan(lib, load(approved)), json.loads((ROOT/"tools/sign-videos.json").read_text()))
    spec = json.loads((ROOT/"tools/sign-plan.json").read_text())
    sign_excerpts = {(m["section"], m["paragraph"]): m["id"] for m in spec["movements"] if m["id"] in records}
    books = []
    for b in lib["books"]:
        sections = []
        slug = b["slug"]
        for s in load(b)["sections"]:
            if s["id"] in b.get("withhold", {}) or not s.get("html") or not s.get("paras"): continue
            n = len(s["paras"])
            assert all(p["n"] == i and p["id"] == f'{s["id"]}-p{i}' for i,p in enumerate(s["paras"],1))
            sections.append(dict(id=s["id"], title=label(s), count=n, sha256=hashlib.sha256(s["html"].encode()).hexdigest(),
                signed=f'book-{s["id"]}' if slug=="the-living-canon" and f'book-{s["id"]}' in records else None,
                excerpts={str(p): key for (sid,p),key in sign_excerpts.items() if slug=="the-living-canon" and sid==s["id"]}))
        books.append(dict(slug=slug, title=b["title"], author=b["authors"], edition=b["edition"], status=b["edition_note"], approved=b["approved"], epub=b["epub"], start=b["start"], sections=sections))
    walks=json.loads((ROOT/"tools/research-walks.json").read_text())
    manifest=dict(schema="movement-thinking-passage-atlas/1", origin=lib["site"], fingerprint="SHA-256 of original edition section HTML (UTF-8); identifies this text version, not archival permanence", books=books, movements=path, research=walks)
    (ROOT/"assets/atlas-index.json").write_text(json.dumps(manifest,ensure_ascii=False,separators=(",",":")),encoding="utf8")
    acts=["Choose what matters.","Look ahead.","Let another person change your plan.","Make a small repair.","Learn from the response."]
    doors="".join(f'<a class="atlas-door" href="{e(quiet(m["slug"],m["id"],m["n"]))}" data-atlas="{e(query(m["slug"],m["id"],m["n"]))}"><span>{e(m["movement"])}</span><strong>{e(m["title"])}</strong><small>{e(acts[i])}</small></a>' for i,m in enumerate(path))
    shelf="".join(f'<li><a href="../access/read/{b["slug"]}/">{e(b["title"])}</a> <span>{e(b["edition"])} · {sum(s["count"] for s in b["sections"]):,} passages</span></li>' for b in books)
    cards=[]
    for w in walks:
        sources="".join(f'<li><a href="{e(src["url"])}">{e(src["title"])}</a><small>{e(src["kind"])} · {e(src["credit"])}</small><details><summary>What this source says</summary><p>{e(src["focus"])}</p><p><strong>Evidence limit:</strong> {e(src["limit"])}</p></details></li>' for src in w["sources"])
        p=w["passage"]
        questions="".join(f'<li><a href="../library/open/?walk={e(w["id"])}&amp;choice={i}&amp;book={e(p["book"])}&amp;section={e(p["section"])}&amp;p={e(p["p"])}">{e(c["question"])}</a><small>{e(c["action"])}</small></li>' for i,c in enumerate(w["choices"]))
        cards.append(f'<article class="atlas-walk"><h3>{e(w["title"])}</h3><p>{e(w["intro"])}</p><ul>{sources}</ul><details><summary>Compare and take a question</summary><p>{e(w["compare"])}</p><ul>{questions}</ul><p>Question links open a private family invitation. No message is sent.</p></details><p><a href="../access/research.html#{e(w["id"])}">Quiet research walk</a></p><a href="{e(quiet(p["book"],p["section"],p["p"]))}" data-atlas="{e(query(p["book"],p["section"],p["p"]))}">Open the walk’s related passage</a></article>')
    cards="".join(cards)
    start=path[0]
    return {"ATLASDOORS":doors,"ATLASSHELF":shelf,"ATLASWALKS":cards,"ATLASFIRST":e(f'../access/read/{start["slug"]}/{start["id"]}.html#{start["id"]}-p{start["n"]}'),"ATLASCOUNT":f'{sum(s["count"] for b in books for s in b["sections"]):,}'}
