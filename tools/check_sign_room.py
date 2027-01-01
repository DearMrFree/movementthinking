"""Audit the ASL room and fail-closed reviewed-video path.
Synthetic clips/credits are strictly test fixtures, never part of production."""
import argparse
import copy
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from check_library import server
from sign_room import make_plan, check_records, film, load, BOOK

p=argparse.ArgumentParser()
p.add_argument("--chromium",required=True)
p.add_argument("--axe",required=True)
p.add_argument("--video",required=True,help="Synthetic silent WebM, test only")
p.add_argument("--screenshot",type=Path)
args=p.parse_args()
lib=load("library.json");canon=load("books/the-living-canon/book.json")
items=make_plan(lib,canon)
assert len([i for i in items if i["group"]=="movements"])==5
book_items=[i for i in items if i["group"]=="book"]
assert len(book_items)==len([s for s in canon["sections"] if s.get("paras")])
assert all("your-name-is-freedom" not in url and "the-book-of-being" not in url
           for i in items for _,url in i["links"])
def should_fail(records, path):
    try: check_records(items,records,path)
    except ValueError: return
    raise AssertionError("Unapproved, stale or invalid release accepted")

with TemporaryDirectory() as tmp:
    media=Path(tmp)
    sample=Path(args.video).read_bytes()
    (media/"fixture.webm").write_bytes(sample)
    clip={"file":"fixture.webm","sha256":hashlib.sha256(sample).hexdigest(),"silent":True}
    rec={"id":"welcome","language":"ase","source_sha256":items[0]["fingerprint"],
         "status":"approved","consent_to_publish":True,"interpreter":"Synthetic fixture signer",
         "deaf_reviewer":"Synthetic fixture reviewer","reviewed_on":"2027-01-01",
         "review_reference":"SYNTHETIC-TEST-ONLY","clips":[clip]}
    records=check_records(items,[rec],media)
    for key,value in [("source_sha256","wrong"),("consent_to_publish",False),("status","draft"),("deaf_reviewer",rec["interpreter"]),("language","bfi"),("review_reference","")]:
        bad=copy.deepcopy(rec);bad[key]=value;should_fail([bad],media)
    for key,value in [("file","../fixture.webm"),("sha256","bad"),("silent",False)]:
        bad=copy.deepcopy(rec);bad["clips"][0][key]=value;should_fail([bad],media)
    bad=copy.deepcopy(rec);bad["id"]=book_items[0]["id"];bad["source_sha256"]=book_items[0]["fingerprint"];bad["clips"][0]["paragraphs"]=[1]
    should_fail([bad],media)
    bad["clips"][0]["paragraphs"]=book_items[0]["paragraphs"]
    assert check_records(items,[bad],media)
    print("Release gate: verified approval, consent, language, reviewer, exact source and clip hashes; refused incomplete section coverage.",flush=True)
    with server() as library,sync_playwright() as pw:
        base=library.removesuffix("library/")
        b=pw.chromium.launch(executable_path=args.chromium,args=["--no-sandbox","--enable-unsafe-swiftshader"])
        for width,theme,touch in [(1440,"light",False),(390,"dark",True),(320,"light",True)]:
            g=b.new_page(viewport={"width":width,"height":900},is_mobile=touch,has_touch=touch,color_scheme=theme,reduced_motion="reduce")
            g.route("https://**/*",lambda r:r.abort())
            g.add_init_script("window.speaks=0;if(window.speechSynthesis)window.speechSynthesis.speak=()=>window.speaks++;")
            errors=[];g.on("pageerror",lambda error:errors.append(str(error)))
            g.goto(library)
            q=g.locator("#welcome a[href='../sign/']")
            if touch:q.tap()
            else:q.focus();g.keyboard.press("Enter")
            g.wait_for_url("**/sign/")
            assert g.locator("#sign-title").is_visible()
            assert "no reviewed videos" in g.locator("#sign-status").inner_text()
            assert g.locator("video").count()==0
            assert g.locator("#signed-now a[href^='https://']").count()==4
            assert g.locator("#first-films .sign-cards .sign-card").count()==5
            assert g.locator("#sign-research .sign-card").count()==3
            def audit():
                g.add_script_tag(path=args.axe)
                hits=g.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])""")
                assert not hits,hits
                assert g.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            audit()
            if args.screenshot and width==1440:
                g.screenshot(path=args.screenshot)
            g.locator("#soul summary").click();assert g.locator("#soul details").evaluate("(el)=>el.open")
            g.locator(".sign-chapters summary").click()
            assert g.locator(".sign-chapter").count()==len(book_items)
            assert g.locator("#book-ch1 a[href]").count()
            audit()
            assert g.locator("#sign-family a[href='../library/open/#media']").is_visible()
            assert g.evaluate("window.speaks")==0
            assert not errors,errors
            g.locator("#recording a[href='recording-guide.html']").click()
            assert "ASL recording and review plan" in g.locator("h1").inner_text()
            assert g.locator("a[href*='#ch3-p7']").count()
            audit()
            g.close()
            print(f"{width}px {theme}: library entry, silent room, source links, recording briefs, chapter index, printable guide, Axe and reflow passed.",flush=True)
        # Essential navigation and sources also work without JS.
        plain=b.new_page(java_script_enabled=False,reduced_motion="reduce")
        plain.goto(base+"sign/")
        assert plain.locator("#sign-title").is_visible()
        assert plain.locator("#signed-now a").count()==4
        plain.locator("#soul summary").click()
        assert plain.locator("#soul details").evaluate("(el)=>el.open")
        plain.close()
        # Play the genuine browser video element with a synthetic file only.
        # This never changes the actual site or manifest.
        g=b.new_page()
        fixture=('<!doctype html><html lang="en"><title>Synthetic video fixture</title><main><h1>TEST ONLY</h1>'+film(items[0],records)+'</main></html>')
        g.route(base+"sign/fixture.html",lambda r:r.fulfill(status=200,content_type="text/html",body=fixture))
        g.route(base+"sign/media/fixture.webm",lambda r:r.fulfill(status=200,content_type="video/webm",body=sample))
        g.goto(base+"sign/fixture.html")
        video=g.locator("video")
        assert video.evaluate("(v)=>v.controls && v.muted && !v.autoplay")
        video.evaluate("(v)=>{v.play()}")
        g.wait_for_function('document.querySelector("video").currentTime>0')
        assert g.get_by_role("link",name="Open the full video").is_visible()
        b.close()
        print("Synthetic silent reviewed-video player passed; no JavaScript needed for source or guide access.",flush=True)
