"""Verify source parity and independent text access, even without CSS or JS.
Automated checks are not a substitute for disabled readers' usability review."""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlparse, unquote
from lxml import html
from playwright.sync_api import sync_playwright

from check_library import server
from plain_reading import ROOT

parse=argparse.ArgumentParser()
parse.add_argument("--chromium",required=True)
parse.add_argument("--axe",required=True)
parse.add_argument("--screenshot",type=Path)
args=parse.parse_args()
lib=json.loads((ROOT/"library.json").read_text())
total=0;sect_count=0
for b in lib["books"]:
    raw=(ROOT/"books"/b["slug"]/b["data"]).read_text()
    D=json.loads(re.sub(r"^\s*window\.BOOK\s*=\s*","",raw).rstrip().rstrip(";"))
    folder=ROOT/"access/read"/b["slug"]
    sections=[s for s in D["sections"] if s.get("html") and s["id"] not in b.get("withhold",{})]
    assert set(f.stem for f in folder.glob("*.html"))=={"index"}|{s["id"] for s in sections}
    for s in sections:
        path=folder/(s["id"]+".html")
        assert path.stat().st_size<65*1024, f"Chapter exceeds lightweight budget: {path}"
        doc=html.fromstring(path.read_text())
        old=html.fragment_fromstring(s["html"],create_parent="div")
        assert not doc.xpath("//script|//img|//audio|//video|//iframe")
        assert len(doc.xpath("//h1"))==1
        assert bool(doc.xpath('//meta[@name="robots" and contains(@content,"noindex")]'))== (not b["approved"])
        for ref in old.xpath(".//*[@data-p]"):
            target=doc.xpath("//*[@id=$id]",id=ref.get("id"))
            assert len(target)==1 and target[0].text_content()==ref.text_content(), (b["slug"],s["id"],ref.get("id"))
            total+=1
        # Non-external fragment destinations resolve, including footnotes.
        for link in doc.xpath("//a[@href]"):
            href=link.get("href");u=urlparse(href)
            if u.scheme or u.netloc:continue
            p=(path.parent/unquote(u.path)).resolve() if u.path else path
            if p.is_dir():p=p/"index.html"
            assert p.exists(),(str(path),href)
            if u.fragment and p==path:
                assert doc.xpath("//*[@id=$id]",id=u.fragment),(path,href)
        sect_count+=1
    # No withheld section may have an output file or a contents entry.
    for id in b.get("withhold",{}):
        assert not (folder/(id+".html")).exists()
        assert f'href="{id}.html"' not in (folder/"index.html").read_text()
print(f"Exact text of {total:,} numbered source passages in {sect_count} sections matched; no withheld outputs; no external media or scripts.",flush=True)

with server() as url,sync_playwright() as pw:
    base=url.removesuffix("library/");b=pw.chromium.launch(executable_path=args.chromium,args=["--no-sandbox","--enable-unsafe-swiftshader"])
    for w,h,scheme,forced in [(1440,900,"light","none"),(320,600,"dark","none"),(320,500,"light","active")]:
        # Disable site JS completely. Axe is an explicitly injected audit script.
        g=b.new_page(viewport={"width":w,"height":h},java_script_enabled=False,color_scheme=scheme,forced_colors=forced,reduced_motion="reduce")
        external=[];g.on("request",lambda r:external.append(r.url) if r.url.startswith("https:") else None)
        g.route("https://**/*",lambda r:r.abort())
        g.goto(base+"access/")
        assert g.locator("h1").inner_text()=="Access is the library."
        g.keyboard.press("Tab");assert g.evaluate('document.activeElement.className')=="skip"
        g.keyboard.press("Enter")
        g.wait_for_url("**/#main")
        assert g.evaluate("document.activeElement.id")=="main"
        if args.screenshot and w==1440:g.screenshot(path=args.screenshot)
        # Browser-side axe injection requires JavaScript in a separate test page;
        # this first pass is genuine JS-disabled interaction.
        g.locator('a[href="read/the-living-canon/"]').click()
        g.locator('a[href="ch2.html"]').click()
        assert g.locator("#ch2-p10").inner_text().startswith("The fact about Freire")
        assert g.locator(".chapter-nav").first.get_by_role("link",name="Next section").is_visible()
        g.locator(".chapter-nav").first.get_by_role("link",name="Next section").click()
        assert g.url.endswith("ch3.html")
        assert g.locator("h1").inner_text().startswith("Chapter 3")
        assert g.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        g.goto(base+"access/research.html")
        expected={src["url"] for walk in json.loads((ROOT/"tools/research-walks.json").read_text()) for src in walk["sources"]}
        for href in expected:assert g.locator("a[href="+json.dumps(href)+"]").count()==1
        assert g.locator("a[href*='library/open/?walk=']").count()==9
        assert g.locator("#reach").is_visible()
        g.goto(base+"access/gallery.html")
        assert g.locator("a[href$='.svg']").count()==5
        assert g.locator("a[href*='part']").count()==5
        assert not external,external
        g.close()
        # Test the same pages with CSS and axe, and the WCAG text-spacing
        # overrides. Width 320 is also the reflow viewport for a desktop at 400%.
        g=b.new_page(viewport={"width":w,"height":h},color_scheme=scheme,forced_colors=forced,reduced_motion="reduce")
        g.route("https://**/*",lambda r:r.abort())
        for path in ["access/","access/research.html","access/gallery.html","access/read/the-living-canon/","access/read/the-living-canon/how-to-read.html","access/read/the-book-of-being/ch1.html","access/read/your-name-is-freedom/message.html"]:
            g.goto(base+path);g.add_script_tag(path=args.axe)
            violations=g.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])""")
            assert not violations,(path,w,forced,violations)
            g.add_style_tag(content="*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-block-end:2em!important}")
            assert g.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(path,w,scheme)
        g.close()
        print(f"{w}px, {scheme}, forced colors={forced}: no-script keyboard reading, Axe, reflow and text spacing passed.",flush=True)
    # No CSS, no JS, no images: HTML still navigates and preserves source.
    g=b.new_page(java_script_enabled=False)
    g.route("**/*.css*",lambda r:r.abort())
    g.goto(base+"access/read/the-living-canon/ch2.html#ch2-p10")
    assert g.locator("#ch2-p10").is_visible()
    g.locator(".chapter-nav").first.get_by_role("link",name="Contents").click()
    assert g.locator("h2").inner_text()=="Contents"
    g.close()
    # Existing interactive reader offers a direct current-chapter fallback;
    # when JS is deliberately disabled the stable contents link remains.
    for slug in ["the-living-canon","the-book-of-being","your-name-is-freedom"]:
        a=b.new_page(java_script_enabled=False)
        a.goto(base+"books/"+slug+"/")
        a.locator("#plain-edition").click()
        assert a.url.endswith("access/read/"+slug+"/")
        a.close()
    g=b.new_page();g.goto(base+"books/the-living-canon/#ch2-p10")
    g.wait_for_function("document.querySelector('#plain-edition').href.endsWith('ch2.html#ch2-p10')")
    g.locator("#plain-edition").click()
    assert g.url.endswith("ch2.html#ch2-p10")
    g.close()
    b.close()
    print("Unstyled HTML and direct fallback from all three original book readers passed.",flush=True)
