"""ASL recording plan from approved canon and public editorial summaries.

No signing is simulated. Only publication-reviewed, locally hosted human
interpretations aligned to the exact source fingerprint enter the player.
"""
import hashlib
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://movementthinking.org"
BOOK = "the-living-canon"

def e(value):
    return html.escape(str(value), quote=True)

def sha(value):
    return hashlib.sha256(value).hexdigest()

def load(path):
    return json.loads((ROOT / path).read_text(encoding="utf8"))

def book_link(section, n=None):
    return f"{SITE}/books/{BOOK}/#{section}" + (f"-p{n}" if n is not None else "")

def make_plan(lib, canon):
    book = next(b for b in lib["books"] if b["slug"] == BOOK)
    if not book["approved"]:
        raise ValueError("Only the approved Living Canon may enter the ASL production plan")
    sections = {s["id"]:s for s in canon["sections"] if s.get("paras") and s["id"] not in book.get("withhold", {})}
    spec = load("tools/sign-plan.json")
    items=[]
    def add(key, title, group, parts, links, kind, prompt=None, paragraphs=None):
        # Include all source material, edition and purpose in the hash. Any revision
        # invalidates the associated publication record until re-reviewed.
        payload = dict(id=key,title=title,group=group,kind=kind,parts=parts,links=links,edition=book["edition"] if group in ("movements","book") else None,prompt=prompt,paragraphs=paragraphs)
        payload["fingerprint"] = sha(json.dumps(payload, ensure_ascii=False, sort_keys=True).encode("utf8"))
        items.append(payload)
    w=spec["welcome"]
    add("welcome",w["title"],"orientation",[w["text"]],[("Library entrance",w["source"])],"English orientation brief")
    for m in spec["movements"]:
        s=sections[m["section"]]
        p=next(p for p in s["paras"] if p["n"]==m["paragraph"])
        add(m["id"],m["title"],"movements",[p["text"],"Reflection: "+m["prompt"],"Try this: "+m["action"]],
            [(s["title"]+f' · paragraph {p["n"]}',book_link(s["id"],p["n"]))],"Approved book excerpt + editorial reflection",m["prompt"])
    for walk in load("tools/research-walks.json"):
        parts=[walk["intro"]]
        for src in walk["sources"]:
            parts.extend([src["kind"]+" — "+src["title"]+" ("+src["credit"]+")",src["focus"],"Evidence limit: "+src["limit"]])
        parts.append("Comparison: "+walk["compare"])
        for choice in walk["choices"]:
            parts.extend(["Question: "+choice["question"],"Action: "+choice["action"]])
        add("research-"+walk["id"],walk["title"],"research",parts,
            [("Visual research walk",f"{SITE}/library/#research-{walk['id']}")]+[(src["title"],src["url"]) for src in walk["sources"]],
            "Editorial walk — not a full interpretation of the source publications")
    f=spec["family"]
    add("family",f["title"],"orientation",[f["text"]],[("Family shelf",f["source"])],"English orientation brief")
    for s in sections.values():
        ps=s["paras"]
        nums=[p["n"] for p in ps]
        # The transcript of each chapter is the original edition, not a copied
        # or rewritten public book. Store whole source in memory for fingerprint.
        add("book-"+s["id"],(s["label"]+": " if s.get("label") and s["label"]!=s["title"] else "")+s["title"],"book",
            [p["text"] for p in ps],[(s["title"],book_link(s["id"]))],"Complete section of approved First Edition",paragraphs=nums)
    return items

def check_records(items, records, media_root=None):
    """Fail closed: editorial sign-off, consent, source and bytes all required.
    A record is a production attestation, not automated assessment of fluency."""
    root=media_root or ROOT/"sign"/"media"
    indexed={i["id"]:i for i in items}; result={}
    if not isinstance(records,list): raise ValueError("ASL release manifest must be a list")
    for r in records:
        k=r.get("id"); item=indexed.get(k)
        if not item or k in result or r.get("language")!="ase" or r.get("source_sha256")!=item["fingerprint"]:
            raise ValueError(f"{k}: unknown, duplicate, language mismatch or stale source")
        if r.get("status")!="approved" or r.get("consent_to_publish") is not True:
            raise ValueError(f"{k}: written publication permission and approval are required")
        signer, reviewer = r.get("interpreter",""),r.get("deaf_reviewer","")
        if not isinstance(signer,str) or not signer.strip() or not isinstance(reviewer,str) or not reviewer.strip() or signer.lower().strip()==reviewer.lower().strip():
            raise ValueError(f"{k}: name the credited interpreter and independent Deaf ASL reviewer")
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}",str(r.get("reviewed_on",""))) or not r.get("review_reference"):
            raise ValueError(f"{k}: missing review date/reference")
        clips=r.get("clips")
        if not isinstance(clips,list) or not clips:
            raise ValueError(f"{k}: no video clips")
        covered=[]
        for c in clips:
            file=c.get("file","")
            if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*\.(mp4|webm)",file):
                raise ValueError(f"{k}: only explicitly named local MP4/WebM assets")
            path=root/file
            if not path.is_file() or path.stat().st_size > 90*1024*1024 or sha(path.read_bytes())!=c.get("sha256"):
                raise ValueError(f"{k}: missing, oversized or changed clip")
            if c.get("silent") is not True:
                raise ValueError(f"{k}: use a silent ASL master with separately available source text")
            if item["paragraphs"] is not None:
                p=c.get("paragraphs")
                if not isinstance(p,list) or not p or any(type(n) is not int for n in p):
                    raise ValueError(f"{k}: every chapter clip needs its exact paragraph list")
                covered.extend(p)
        if item["paragraphs"] is not None and covered!=item["paragraphs"]:
            raise ValueError(f"{k}: chapter clips must cover every paragraph in order, once")
        result[k]=r
    return result

def guide(items, records):
    out=["# My Father's Library — ASL recording and review plan","",
         "American Sign Language (ASL) · English production briefs, NOT a sign-language translation.",
         f"{len(records)} of {len(items)} entries currently have reviewed videos. Commission a fluent professional or Deaf ASL translator, with paid independent Deaf ASL review. Do not release synthetic gestures or English word-for-word signing as ASL.",
         "", "## Production standard",
         "1. Translate meaning, register, cultural context and intent; develop the glossary with fluent signers. Names and book titles need an agreed, consistent treatment. Respect dialect and individual preferences.",
         "2. Use a fixed eye-level camera, plain contrasting clothes and background, even front lighting, and an unobstructed face, hands, torso and full signing space. Record landscape 1080p or better where available, with natural pace; do not crop the hands, use filters, mirror, or cover signing with graphics.",
         "3. Save a silent video master in MP4 (H.264) or WebM. Split long chapters into coherent clips aligned to paragraph boundaries; each clip under 90 MiB. Retain the separate English source. Provide a text transcript for any added spoken audio before a different audiovisual edition is released.",
         "4. Independent Deaf ASL reviewer checks comprehension, idiomatic language, terminology, precision, pauses, framing, readability on a phone and source coverage. Obtain the signer's informed written permission to publish; credit their preferred public name and the reviewer with consent.",
         "5. Record revision/approval in the private editorial process. Add only the approved public files and manifest to GitHub. The build verifies source fingerprint and each media hash, and refuses incomplete chapter coverage or unapproved entries. It does not itself certify ASL accuracy.",
         "", "Technical references: [W3C sign-language media guidance](https://www.w3.org/WAI/media/av/sign-languages/) and [W3C G160](https://www.w3.org/WAI/WCAG21/Techniques/general/G160.html).",
         "", "## First recording session — library welcome and five movements"]
    for item in [i for i in items if i["group"] in ("orientation","movements","research")]:
        out += ["",f"### {item['title']}","",f"Clip ID: `{item['id']}` · {item['kind']}",
                f"Source fingerprint: `{item['fingerprint']}`","",*[f"- [{label}]({url})" for label,url in item["links"]],"",
                *[p+"\n" for p in item["parts"]],
                "Interpreter/reviewer: ____________________  Review date: __________  Permission: __________"]
    out += ["","## Complete Living Canon — section queue (approved First Edition)",
            "Read each section at its original source. The paragraph numbers below define coverage, not sentence-by-sentence timing. Translate the complete section, including relevant numbered references; preserve the difference between a source's words, the author's account, and editorial discussion. Split clips at coherent thought boundaries; a second reader reviews against the original.",""]
    for item in [i for i in items if i["group"]=="book"]:
        url=item["links"][0][1]
        out += [f"- [{item['title']}]({url}) — {len(item['paragraphs'])} numbered paragraphs; `{item['id']}` · source SHA-256 `{item['fingerprint']}`"]
    out += ["","The Book of Being and Your Name Is Freedom remain accessible through their existing reading routes. They are not in the public ASL production queue until their editions and release rights are approved. No withheld material is included.","",
            "## Release record template (each submitted item)",
            "The interpreter and Deaf reviewer must be human, and their sign-offs actually obtained. Replace every placeholder, never mark an unreviewed video approved. For a book section, provide a list of exact covered paragraph numbers for each clip.",
            "",'Place files in `sign/media/` and add a record to `tools/sign-videos.json`.',"",
            '    {"id":"welcome","language":"ase","source_sha256":"<from this guide>","status":"approved",',
            '     "consent_to_publish":true,"interpreter":"<credit with consent>","deaf_reviewer":"<independent credit>",',
            '     "reviewed_on":"YYYY-MM-DD","review_reference":"<non-private internal approval reference>",',
            '     "clips":[{"file":"welcome-asl.mp4","sha256":"<actual file hash>","silent":true}]}',
            "", "No release is complete until the film has been watched by fluent ASL users and the video player has been verified on phones and desktops."]
    return "\n".join(out)+"\n"


def printable(text):
    lines=[]; in_list=False; ordered=False; pre=False
    def inline(line):
        escaped=e(line)
        escaped=re.sub(r"\[([^\]]+)\]\((https://[^ )]+)\)",r'<a href="\2">\1</a>',escaped)
        return re.sub(r"`([^`]+)`",r"<code>\1</code>",escaped)
    def close_list():
        nonlocal in_list
        if in_list: lines.append("</ol>" if ordered else "</ul>");in_list=False
    for line in text.splitlines():
        if line.startswith("    "):
            close_list()
            if not pre: lines.append("<pre>");pre=True
            lines.append(e(line[4:]))
            continue
        if pre: lines.append("</pre>");pre=False
        match=re.match(r"^(- |[0-9]+\. )(.*)",line)
        if match:
            want=match[1]!="- "
            if in_list and want!=ordered: close_list()
            if not in_list: ordered=want;lines.append("<ol>" if ordered else "<ul>");in_list=True
            lines.append("<li>"+inline(match[2])+"</li>")
            continue
        close_list()
        if not line.strip(): continue
        heading=re.match(r"^(#{1,3}) (.+)",line)
        if heading:
            n=len(heading[1]);lines.append(f"<h{n}>"+inline(heading[2])+f"</h{n}>")
        else: lines.append("<p>"+inline(line)+"</p>")
    close_list()
    if pre:lines.append("</pre>")
    return """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ASL Recording Guide | My Father's Library</title><style>
    :root{color-scheme:light dark;--paper:light-dark(#fffaf0,#211c20);--ink:light-dark(#30271f,#faf0df);--link:light-dark(#80521e,#f5ce8e)}
    *{box-sizing:border-box}body{max-width:850px;margin:auto;padding:clamp(16px,4vw,50px);background:var(--paper);color:var(--ink);font:19px/1.55 Georgia,serif;overflow-wrap:anywhere}h1,h2,h3{line-height:1.18;text-wrap:balance}h1{font-size:clamp(31px,5vw,48px)}h2{font-size:29px;margin-top:2em;border-bottom:1px solid;padding-bottom:.25em}h3{font-size:23px;margin-top:2em}a{color:var(--link);text-underline-offset:3px}a:focus-visible{outline:3px solid;outline-offset:3px}code,pre{font:14px/1.4 ui-monospace,monospace;overflow-wrap:anywhere;white-space:pre-wrap}nav{display:flex;flex-wrap:wrap;gap:15px}nav a{display:inline-flex;min-height:44px;align-items:center}li{margin-bottom:.5em}@media print{body{font-size:12pt;color:#211a13;background:#fff;padding:0}nav{display:none}h2,h3{break-after:avoid}a{color:#211a13}pre{white-space:pre-wrap}h3{break-before:page}h3:first-of-type{break-before:auto}@page{margin:17mm}}
    </style></head><body><nav aria-label="Guide"><a href="./">Return to the ASL room</a><a href="recording-guide.md" download>Download editable Markdown</a></nav><main>"""+ "".join(lines)+ "</main></body></html>"

def film(item, records):
    record=records.get(item["id"])
    if not record:
        return '<p class="sign-state"><span aria-hidden="true">○</span> Awaiting signed recording and review</p>'
    pieces=[]
    for idx,c in enumerate(record["clips"],1):
        kind="video/mp4" if c["file"].endswith(".mp4") else "video/webm"
        label=f"{item['title']} · signed video {idx} of {len(record['clips'])}"
        p=c.get("paragraphs")
        scope=f" · paragraphs {p[0]}–{p[-1]}" if p else ""
        pieces.append(f'<figure class="sign-film"><figcaption>{e(label+scope)}</figcaption><video controls muted playsinline preload="none" aria-label="{e(label)}"><source src="media/{e(c["file"])}" type="{kind}"><a href="media/{e(c["file"])}">Open signed video</a></video><p><a href="media/{e(c["file"])}">Open the full video</a></p></figure>')
    return '<p class="sign-state sign-ready">ASL · reviewed</p>'+''.join(pieces)+f'<p class="sign-credit">Interpreter: {e(record["interpreter"])} · Deaf ASL review: {e(record["deaf_reviewer"])} · {e(record["reviewed_on"])}</p>'

def record_card(item, records, book=False):
    slug=e(item["id"])
    links=''.join(f'<a href="{e(url)}">{e(label)}</a>' for label,url in item["links"])
    if book:
        return f'<article id="{slug}" class="sign-chapter"><div><h3>{e(item["title"])}</h3><p>{len(item["paragraphs"])} numbered paragraphs · First Edition</p></div>{film(item,records)}<div class="sign-links">{links}</div></article>'
    detail="".join(f"<p>{e(p)}</p>" for p in item["parts"])
    actions=""
    if item["id"]=="family":
        actions='<a class="sign-primary" href="../library/open/#media">Leave a signed family message</a>'
    return f'<article class="sign-card" id="{slug}"><h3>{e(item["title"])}</h3>{film(item,records)}'+(f'<p class="sign-question">{e(item["prompt"])}</p>' if item["prompt"] else '')+f'<div class="sign-links">{links}</div>{actions}<details><summary>English recording brief</summary><p class="sign-kind">{e(item["kind"])}. Not an ASL translation.</p>{detail}</details></article>'

def render(lib, canon):
    items=make_plan(lib,canon)
    records=check_records(items,load("tools/sign-videos.json"))
    by_id={i["id"]:i for i in items}
    out=ROOT/"sign";out.mkdir(exist_ok=True)
    material=guide(items,records)
    (out/"recording-guide.md").write_text(material,encoding="utf8")
    (out/"recording-guide.html").write_text(printable(material),encoding="utf8")
    group=lambda name:"".join(record_card(i,records,book=name=="book") for i in items if i["group"]==name)
    return {
      "SIGNSTATUS": f"{len(records)} of {len(items)} planned entries have reviewed ASL video." if records else "The first ASL recordings are in preparation. There are no reviewed videos of our books yet.",
      "SIGNWELCOME": record_card(by_id["welcome"],records),
      "SIGNMOVES":group("movements"),
      "SIGNRESEARCH":group("research"),
      "SIGNFAMILY":record_card(by_id["family"],records),
      "SIGNBOOK":group("book"),
      "SIGNBOOKCOUNT":str(sum(i["group"]=="book" for i in items)),
      "SIGNTOTAL":str(len(items))
    }
