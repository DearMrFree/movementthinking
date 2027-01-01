"""Build an independent, no-script, no-font, no-image reading edition.
The original text is never synthesized or edited. Existing source text,
heading structure, numbered anchors and table content are retained.
Excluded/withheld sections are not written. Drafts retain noindex.
"""
from html.parser import HTMLParser
import hashlib
import html
import json
import re
from pathlib import Path
from urllib.parse import quote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
ALLOWED = set("p li strong em td a h2 tr h3 blockquote ol th span ul div table thead tbody sup h4 col colgroup figure img figcaption".split())
VOID = {"col", "img"}
def e(x): return html.escape(str(x),quote=True)

def head(title, relative, draft=False, path=None):
    css = hashlib.sha256((ROOT/"assets/access.css").read_bytes()).hexdigest()[:8]
    robots = '<meta name="robots" content="noindex,nofollow">' if draft else ""
    canonical = f'<link rel="canonical" href="https://movementthinking.org/{e(path)}">' if path and not draft else ""
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)} | My Father’s Library</title>{robots}{canonical}
<link rel="stylesheet" href="{relative}assets/access.css?v={css}"></head>'''

def frame(title, body, up, draft=False, path=None, book=False):
    return head(title, up, draft, path)+f'''
<body><a class="skip" href="#main">Skip to content</a>
<header><div class="shell"><a class="brand" href="{up}access/">My Father’s Library · Access</a><nav aria-label="Main"><a href="{up}access/#books">Books</a><a href="{up}access/#choices">Ways to enter</a><a href="{up}library/">Immersive library</a></nav></div></header>
<main class="shell" id="main" tabindex="-1">{body}</main>
<footer><div class="shell"><nav aria-label="More access options"><a href="{up}access/">All access modes</a><a href="{up}blind-first/">Blind First</a><a href="{up}sign/">American Sign Language</a><a href="{up}library/open/">Family shelf</a></nav><p>No scripts, tracking, accounts, or automatic media are required for these lightweight pages. Use your own browser or assistive technology.</p></div></footer>
</body></html>
'''

class Source(HTMLParser):
    """Sanitize existing published HTML without changing its text content.
    Fail on an unexpected tag instead of silently dropping source material.
    Images become existing alt descriptions + explicit media links.
    """
    def __init__(self, section, anchor_map, slug):
        super().__init__(convert_charrefs=False)
        self.out=[];self.section=section;self.anchors=anchor_map;self.slug=slug
        self.table_count=0;self.in_head=False
    def handle_starttag(self, tag, attrs):
        if tag not in ALLOWED: raise ValueError(f"Unexpected source markup: {self.slug} {self.section} {tag}")
        d=dict(attrs)
        if tag=="img":
            alt=d.get("alt","").strip()
            src=d.get("src","")
            if not alt or not re.fullmatch(r"[\w./-]+",src) or ".." in Path(src).parts:
                raise ValueError(f"Review image description or URL in {self.slug} / {self.section}")
            self.out.append(f'<div class="image-description"><p><strong>Image description:</strong> {e(alt)}</p><a href="../../../books/{self.slug}/{e(src)}">Open original image (optional)</a></div>')
            return
        if tag=="table":
            self.table_count+=1
            self.out.append(f'<div class="table-scroll" tabindex="0" role="region" aria-label="Table {self.table_count}; scroll horizontally if needed">')
        if tag=="thead": self.in_head=True
        keep=[]
        for k,v in attrs:
            if k in ("id","data-p","type","start","class","rowspan","colspan") and v is not None:
                keep.append(f' {k}="{e(v)}"')
            if k=="href" and tag=="a" and v:
                if v.startswith("#"):
                    dest=self.anchors.get(v[1:])
                    href=(f"{dest}.html"+v) if dest and dest != self.section else v
                elif urlsplit(v).scheme in ("https","http"):href=v
                else:raise ValueError(f"Unexpected source href {v!r} in {self.slug}")
                keep.append(f' href="{e(href)}"')
        if tag=="th" and self.in_head:keep.append(' scope="col"')
        self.out.append("<"+tag+"".join(keep)+">")
    def handle_endtag(self,tag):
        if tag not in ALLOWED: raise ValueError(f"Unexpected source closing tag {tag}")
        if tag not in VOID:self.out.append("</"+tag+">")
        if tag=="thead":self.in_head=False
        if tag=="table":self.out.append("</div>")
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)
        if tag not in VOID:self.handle_endtag(tag)
    def handle_data(self,data):self.out.append(html.escape(data,quote=False))
    def handle_entityref(self,name):self.out.append(f"&{name};")
    def handle_charref(self,name):self.out.append(f"&#{name};")
    def handle_comment(self,data):pass
    def result(self):return "".join(self.out)

def label(s):return ((s.get("label")+": ") if s.get("label") and s["label"]!=s["title"] else "")+s["title"]

def book_links(b,up):
    slug=b["slug"]
    return (f'<div class="links"><a href="{up}books/{slug}/">Interactive edition</a>'
            f'<a href="{up}books/{slug}/{e(b["epub"])}" download>EPUB (offline reading)</a>'
            f'<a href="{up}books/{slug}/{slug}.brf" download>Braille file (BRF)</a>'
            f'<a href="{up}books/{slug}/{e(b["pdf"])}" download>PDF (print layout)</a></div>')

def draft_note(b):
    return f'<p class="notice">{e(b["edition"])} · {e(b["edition_note"])}. Accessible text from the existing edition; its approval status is unchanged.</p>'

def make_book(b,D):
    slug=b["slug"];folder=ROOT/"access"/"read"/slug;folder.mkdir(parents=True,exist_ok=True)
    sections=[s for s in D["sections"] if s.get("html") and s["id"] not in b.get("withhold",{})]
    expected={s["id"]+".html" for s in sections}|{"index.html"}
    for f in folder.glob("*.html"):
        if f.name not in expected:f.unlink()
    anchors={}
    for s in sections:
        anchors[s["id"]]=s["id"]
        for id in re.findall(r'\bid="([^"]+)"',s["html"]): anchors[id]=s["id"]
    items="".join(f'<li><a href="{e(s["id"])}.html">{e(label(s))}</a></li>' for s in sections)
    start=next((s for s in sections if s["id"]==b["start"]),sections[0])
    index=f'''<div class="reading"><p class="kicker">Quiet reading edition</p><h1>{e(b["title"])}</h1><p>{e(b["authors"])}</p>{draft_note(b)}
<p>Read a single section at a time. The original prose, headings, numbered paragraphs, references and tables are retained. Image descriptions replace automatic image downloads. Interactive diagrams, audio and activities remain in the original edition.</p>
<p><a href="{start["id"]}.html">Begin reading: {e(label(start))}</a></p>{book_links(b,"../../../")}
<h2>Contents</h2><ol class="chapter-index">{items}</ol></div>'''
    (folder/"index.html").write_text(frame(b["title"]+" · contents",index,"../../../",not b["approved"],f"access/read/{slug}/"),encoding="utf8")
    for idx,s in enumerate(sections):
        parser=Source(s["id"],anchors,slug);parser.feed(s["html"]);parser.close()
        nav=f'<nav class="chapter-nav" aria-label="Chapter navigation"><a href="./">Contents</a>'
        if idx:nav+=f'<a rel="prev" href="{e(sections[idx-1]["id"])}.html">Previous section</a>'
        if idx<len(sections)-1:nav+=f'<a rel="next" href="{e(sections[idx+1]["id"])}.html">Next section</a>'
        nav+="</nav>"
        original=f"../../../books/{slug}/#{s['id']}"
        first=s.get("paras",[{}])[0].get("n") if s.get("paras") else None
        invite=f'../../../library/open/?book={slug}&amp;section={s["id"]}&amp;p={first}' if first is not None else "../../../library/open/"
        body=f'''<article class="reading"><p class="kicker">{e(b["title"])} · {e(b["edition"])}</p><h1 id="{e(s["id"])}">{e(label(s))}</h1>
<div class="links"><a href="{original}">Open original interactive section</a></div>{nav}
<div class="body-copy">{parser.result()}</div>{nav}
<div class="links"><a href="{invite}">Leave this section open for someone</a><a href="../../../access/#books">Return to all books</a></div></article>'''
        (folder/(s["id"]+".html")).write_text(frame(label(s)+" · "+b["title"],body,"../../../",not b["approved"],f"access/read/{slug}/{s['id']}.html"),encoding="utf8")

def add_book_entry(b,D):
    """Integrate an always-visible fallback in the existing interactive editions.
    The original book content, loading behavior and routes are unchanged."""
    slug=b["slug"];p=ROOT/"books"/slug/"index.html"
    t=p.read_text(encoding="utf8")
    ids=" ".join(s["id"] for s in D["sections"] if s.get("html") and s["id"] not in b.get("withhold",{}))
    needle=f'<a id="plain-edition" href="../../access/read/{slug}/" data-sections="{e(ids)}" style="display:inline-block;padding:.25rem .5rem;color:inherit;text-decoration:underline">Simple reading edition</a>'
    # Remove previously inserted marker so build is idempotent.
    t=re.sub(r'\s*<!-- quiet-reading-link -->.*?<!-- /quiet-reading-link -->','',t,flags=re.S)
    # Put this independent of the app which may fail to load.
    marker=f'<!-- quiet-reading-link --><div style="padding:.25rem 1rem;text-align:center;font:500 1rem/1.5 system-ui,sans-serif">{needle}</div><script defer src="../../assets/plain-link.js"></script><!-- /quiet-reading-link -->'
    t=t.replace('<main id="app">',marker+'\n<main id="app">',1)
    p.write_text(t,encoding="utf8")


def build_plain_research(lib, root):
    walks=json.loads((ROOT/"tools/research-walks.json").read_text(encoding="utf8"))
    panels=[]
    for walk in walks:
        sources=[]
        for src in walk["sources"]:
            sources.append(f"""<article class="room"><p class="kicker">{e(src['kind'])}</p><h3>{e(src['title'])}</h3><p>{e(src['credit'])}</p><p>{e(src['focus'])}</p><p><strong>Evidence and limits:</strong> {e(src['limit'])}</p><a href="{e(src['url'])}">Open original source</a></article>""")
        questions=[]
        for idx,c in enumerate(walk["choices"]):
            questions.append(f'<li><strong>{e(c["question"])}</strong> {e(c["action"])} <a href="../library/open/?walk={e(walk["id"])}&amp;choice={idx}&amp;book={e(walk["passage"]["book"])}&amp;section={e(walk["passage"]["section"])}&amp;p={e(walk["passage"]["p"])}">Open this question at the family shelf</a> (uses JavaScript)</li>')
        panels.append(f'<section id="{e(walk["id"])}"><h2>{e(walk["title"])}</h2><p>{e(walk["intro"])}</p><div class="rooms">{"".join(sources)}</div><h3>Compare the sources</h3><p>{e(walk["compare"])}</p><h3>Choose a question</h3><ol class="steps">{"".join(questions)}</ol><p>Without JavaScript, copy or print the question and share it with someone who chooses to receive it.</p></section>')
    nav="".join(f'<li><a href="#{e(w["id"])}">{e(w["title"])}</a></li>' for w in walks)
    body=f'<p class="kicker">Quiet Research Table</p><h1>Two sources. One question.</h1><p class="intro">Read the same public-source editorial walks without images, script or sound. These are summaries that preserve the evidence limits, not full editions of the source publications.</p><nav aria-label="Research questions"><ul>{nav}</ul></nav>{"".join(panels)}<p><a href="../library/#research-table">Open the visual or listening Research Table</a></p>'
    (root/"research.html").write_text(frame("Quiet Research Table",body,"../",False,"access/research.html"),encoding="utf8")

def build_plain_gallery(root):
    art=[("Struggle","struggle","One forearm rises into a tightly closed fist."),
         ("Imprisonment","imprisonment","Two hands hang down, their wrists joined by a short chain."),
         ("Freedom","freedom","Two raised fists pull apart. Broken links hang from their wrist cuffs."),
         ("Unity","unity","Two hands clasp, the forearms entering from opposite sides."),
         ("Future","future","A large hand cradles a smaller one.")]
    cards="".join(f'<article class="room"><h2>{e(title)}</h2><p>{e(description)}</p><div class="links"><a href="../books/your-name-is-freedom/art/{name}.svg">Open image (optional)</a><a href="read/your-name-is-freedom/part{i}.html">Read the part of the book</a></div></article>' for i,(title,name,description) in enumerate(art,1))
    body=f'<p class="kicker">Quiet art gallery</p><h1>The Struggle Series</h1><p>Five drawings after Nelson Mandela, redrawn for <cite>Your Name Is Freedom</cite>. These are the existing gallery descriptions; the artwork opens only if you choose it.</p><div class="rooms">{cards}</div><p>What would you put within reach of a smaller hand? Write, think, sign, speak or share the question in a way that works for you.</p><p><a href="../library/#mandela">Return to the visual gallery</a></p>'
    (root/"gallery.html").write_text(frame("Quiet gallery",body,"../",False,"access/gallery.html"),encoding="utf8")

def build(lib, load_book):
    root=ROOT/"access";root.mkdir(exist_ok=True)
    for b in lib["books"]:
        D=load_book(b)
        make_book(b,D)
        add_book_entry(b,D)
    build_plain_research(lib,root)
    build_plain_gallery(root)
    cards="".join(f'<li><h3><a href="read/{b["slug"]}/">{e(b["title"])}</a></h3><p>{e(b["authors"])} · {e(b["edition"])}</p>{book_links(b,"../")}</li>' for b in lib["books"])
    # Plain-language companion is explicitly editorial guidance, not a new
    # quote or modification of Dr. Cheteni's approved text.
    body=f'''<div class="intro"><p class="kicker">My Father’s Library</p><h1>Access is the library.</h1>
<p>Choose what works for you. You can read, listen, sign, browse with Braille, use the visual library, or make a movement. No single way in is required.</p>
<p class="notice">This entrance is deliberately lightweight. It works without JavaScript, sound, images, an account, or a fast connection. Your device's screen reader, zoom, keyboard, switch controls and Braille display can remain in control.</p></div>
<section id="books" aria-labelledby="books-title"><h2 id="books-title">Read the books, one section at a time</h2><p>Open a reading edition below. No entire book is downloaded just to read a section. You can also download the existing EPUB, Braille or print PDF for offline use.</p><ul class="book-list">{cards}</ul>
<p class="small">The BRF files are computer-translated, not yet proofread by Braille readers. The PDFs are print-layout files, not tagged screen-reader editions.</p></section>
<section id="choices" aria-labelledby="choices-title"><h2 id="choices-title">Choose your own way in</h2>
<div class="rooms">
<article class="room"><h3>One passage, many worlds</h3><p>Switch the same numbered passage between text, device speech, large print, a downloadable page and a private family invitation.</p><a href="../atlas/">Universal Reader (uses JavaScript)</a></article>
<article class="room"><h3>Read with assistive technology</h3><p>Use the lightweight chapters above, without images or scripts. The original numbered passages and tables are preserved.</p><a href="#books">Choose a book</a></article>
<article class="room"><h3>Hear the library</h3><p>Use the existing listening experience when your browser supports speech. You can also use your own screen reader.</p><a href="../blind-first/">Blind First guide</a><br><a href="../listen/">Listening walk (uses JavaScript)</a></article>
<article class="room"><h3>See and sign</h3><p>Explore a silent visual walk and genuine ASL resources. Interpretations of our own books are awaiting human recording and Deaf review.</p><a href="gallery.html">Read the gallery descriptions</a><br><a href="../library/#visual-library">Visual library</a><br><a href="../sign/">ASL reading room</a></article>
<article class="room"><h3>Communicate your way</h3><p>Use text, a short signed video, photo, or a voice recording to share a private family copy. You choose when to share.</p><a href="../library/open/">Family shelf (uses JavaScript)</a></article>
<article class="room"><h3>Study and compare</h3><p>Read two public sources, their evidence limits, and a question. The Research Table also has a silent visual guide.</p><a href="research.html">Read the quiet Research Table</a><br><a href="../library/#research-table">Visual and listening Research Table</a></article>
<article class="room"><h3>Explore in 3D or VR</h3><p>These are optional. Every book is reachable from the ordinary catalogue or lightweight reading edition.</p><a href="../library/">Library catalogue and optional VR</a></article>
</div></section>
<section id="movement" aria-labelledby="movement-title"><h2 id="movement-title">Make one movement</h2><p>Use these five steps at your own pace. You can write, think, sign, speak with someone, or print this page. This is a plain-language practice guide, not a replacement for the original philosophy.</p>
<ol class="steps">
<li><strong>Soul · Choose what matters</strong> What is one thing you want to make better?</li>
<li><strong>Brain · Think ahead</strong> What might get in the way? What can you prepare?</li>
<li><strong>Heart · Ask someone</strong> What do they need? Let their answer change your plan.</li>
<li><strong>Muscles · Do one thing</strong> Make a small change that you can stand behind.</li>
<li><strong>Nerves · Learn from it</strong> What happened? Ask for feedback and change what you do next.</li>
</ol><p>No deadline and no required answer. You do not need to save or send anything.</p><a href="../experience/">Try the interactive movement guide</a></section>
<section id="connection" aria-labelledby="connection-title"><h2 id="connection-title">Connect without an app</h2><p>To invite someone without using the family form, copy a chapter's address or print the passage and add a question on paper. Share only with someone you choose. No account or service is required.</p></section>
<section id="access-report" aria-labelledby="report-title"><h2 id="report-title">Access is a continuing promise</h2>
<p>We are building access across sensory, motor, cognitive, language and device needs. Automated tests alone cannot establish access for everyone. We welcome reports from people using screen readers, Braille displays, switch access, magnification and sign language.</p>
<ul><li>Original book pages, the lightweight route and downloadable formats are available; the simple route avoids media and script requirements.</li><li>Human ASL editions, Braille proofreading and direct usability reviews with disabled readers are still needed.</li><li>We have not independently verified full accessibility of linked external publishers, headset hardware, or every operating system and assistive technology.</li><li>English is the primary written language. Other language editions, Easy Read reviewed by readers, and tactile graphics are further work.</li></ul>
<p>Tell us what stopped you. Share the page and what you were trying to do; you need not disclose a disability or any private information.</p><p><a href="mailto:{e(lib["letters"])}?subject=Library%20access%20feedback">Email library access feedback</a></p>
<p class="small">Evaluation guidance: <a href="https://www.w3.org/WAI/test-evaluate/">W3C Web Accessibility Initiative</a>.</p></section>'''
    (root/"index.html").write_text(frame("Access for everyone",body,"../",False,"access/"),encoding="utf8")
