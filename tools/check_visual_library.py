"""Silent visual-library journeys plus private, captioned visual family media.
Use only synthetic test video and fake camera input; no real user camera."""
import argparse, json, base64
from pathlib import Path
from playwright.sync_api import sync_playwright
from check_library import server
p=argparse.ArgumentParser()
p.add_argument("--chromium",required=True);p.add_argument("--axe",required=True)
p.add_argument("--video",required=True,help="Small synthetic silent WebM file")
p.add_argument("--screenshots",type=Path)
args=p.parse_args()
vtt="WEBVTT\n\n00:00:00.000 --> 00:00:01.900\nSynthetic test caption.\n"
with server() as url,sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=args.chromium,args=["--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
    errors=[]
    def audit(page):
        page.add_script_tag(path=args.axe)
        hits=page.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])""")
        assert not hits,hits
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    def capture(page,name):
        if args.screenshots:
            args.screenshots.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=args.screenshots/name)
    for w,h,touch,theme in [(1440,950,False,"light"),(390,844,True,"dark"),(320,680,True,"light")]:
        g=b.new_page(viewport={"width":w,"height":h},has_touch=touch,is_mobile=touch,color_scheme=theme,reduced_motion="reduce")
        g.on("pageerror",lambda e:errors.append(str(e)))
        g.add_init_script("""window.soundCalls=0; if(window.speechSynthesis)window.speechSynthesis.speak=()=>window.soundCalls++;for(const k of ["AudioContext","webkitAudioContext"]){if(window[k]){const C=window[k];window[k]=function(){window.soundCalls++;return new C()}}}""")
        g.route("https://**/*",lambda r:r.abort())
        g.goto(url)
        g.locator("#welcome .visual-entry").click()
        assert g.locator("#visual-title").is_visible()
        g.locator("#visual-library").scroll_into_view_if_needed()
        audit(g);capture(g,f"{w}-visual-entrance.png")
        def invoke(selector):
            q=g.locator(selector)
            if touch:q.tap()
            else:q.focus();g.keyboard.press("Enter")
        invoke("#visual-gallery")
        d=g.locator("#visual-guide")
        d.wait_for()
        assert d.locator("#vg-title").inner_text()=="Struggle"
        assert d.locator("figure img").get_attribute("alt")
        audit(g);capture(g,f"{w}-gallery.png")
        for name in ["Imprisonment","Freedom","Unity","Future"]:
            d.get_by_role("button",name="Next",exact=True).click()
            assert d.locator("#vg-title").inner_text()==name
        d.get_by_role("button",name="Previous",exact=True).click()
        assert d.locator("#vg-title").inner_text()=="Unity"
        g.keyboard.press("Escape")
        assert g.evaluate("document.activeElement.id")=="visual-gallery"
        invoke("#visual-journey")
        assert d.locator("#vg-title").inner_text()=="The first shelf"
        assert d.locator("blockquote").inner_text()
        for _ in range(4):g.keyboard.press("ArrowRight")
        assert "Nerves" in d.locator(".vg-progress").inner_text()
        d.get_by_role("button",name="Next",exact=True).click()
        assert d.locator("#vg-title").inner_text()=="What will you put within reach?"
        d.get_by_role("button",name="Close",exact=True).click()
        g.locator("#desk").scroll_into_view_if_needed()
        g.locator("#desk-view").wait_for()
        invoke("#desk-view")
        assert d.locator("blockquote").inner_text() == g.locator("#desk-text").inner_text()
        g.keyboard.press("Escape")
        assert g.evaluate("document.activeElement.id")=="desk-view",g.evaluate("document.activeElement.outerHTML.slice(0,200)")
        invoke("#visual-research")
        d.get_by_role("button",name="Who gets to learn?",exact=False).click()
        assert d.locator("#vg-title").inner_text()=="Who gets to learn?"
        for _ in range(3):d.get_by_role("button",name="Next",exact=True).click()
        assert d.locator("#vg-title").inner_text()=="Compare the evidence"
        assert d.locator(".vg-source-card").count()==2
        assert d.locator(".vg-source-card a").count()==2
        audit(g);capture(g,f"{w}-compare.png")
        d.get_by_role("button",name="Next",exact=True).click()
        assert d.get_by_role("button",name="Next",exact=True).is_disabled()
        d.get_by_role("button",name="What would make a room or lesson easier for you to enter?",exact=False).click()
        assert d.locator("#vg-title").inner_text()=="Your next move"
        assert "What would make a room" in d.locator(".vg-prompt").inner_text()
        assert g.evaluate("window.soundCalls")==0
        d.get_by_role("link",name="Carry this question to the family shelf",exact=False).click()
        g.wait_for_function('!document.getElementById("submit").disabled && document.getElementById("quote").textContent.length>3')
        assert g.input_value("#words").startswith("What would make a room")
        assert g.locator("#thread").is_hidden()
        g.locator("#media summary").click()
        assert g.locator("#video-file").is_visible()
        audit(g);capture(g,f"{w}-family-video.png")
        if w==1440:
            # File remains on this origin; actual signed recording/identity is never needed.
            g.fill("#name","Visual test reader")
            g.set_input_files("#video-file",args.video)
            g.set_input_files("#video-captions",{"name":"test.vtt","mimeType":"text/vtt","buffer":vtt.encode()})
            g.wait_for_selector("#video-preview")
            g.click("#submit")
            g.wait_for_selector("#entries video")
            assert g.locator("#entries video track").count()==1
            assert g.locator("#entries video").evaluate("(v)=>v.muted && !v.autoplay")
            assert "Synthetic test caption" in g.locator("#entries pre").text_content()
            # Assert the timed track is actually loaded. Playback is not required.
            g.wait_for_function('document.querySelector("#entries video track").readyState===2',timeout=8000)
            assert g.locator("#entries video").evaluate("(v)=>v.textTracks[0].cues[0].text")=="Synthetic test caption."
            audit(g)
            with g.expect_download() as dl:g.click("#export")
            exported=Path(dl.value.path()).read_text()
            assert 'data:video/webm;base64,' in exported and "Synthetic test caption" in exported
            assert 'data:text/vtt' in exported
            g.click("#copy");g.wait_for_selector("#sharing")
            text_link=g.input_value("#url")
            another=b.new_page();another.goto(text_link);another.wait_for_selector("#entries article")
            assert another.locator("#entries video").count()==0
            assert "What would make a room" in another.locator("#entries").inner_text()
            another.close()
            another=b.new_page();another.goto(url+"open/")
            another.locator("#shelf summary").click()
            another.set_input_files("#import",{"name":"Family-page.html","mimeType":"text/html","buffer":exported.encode()})
            another.wait_for_selector("#entries video")
            assert another.locator("#entries video track").count()==1
            another.close()
        g.close()
        print(f"Visual {w}px {theme}: silent gallery, five movements, comparison, research question, private media form and Axe passed.",flush=True)
    # Core gallery, movement, and source navigation survive without JavaScript.
    plain=b.new_page(java_script_enabled=False,reduced_motion="reduce")
    plain.route("https://**/*",lambda r:r.abort())
    for selector,anchor in [("#visual-gallery","#mandela"),("#visual-journey","#journey"),("#visual-research","#research-table")]:
        plain.goto(url+"#visual-library")
        plain.locator(selector).focus()
        plain.keyboard.press("Enter")
        plain.wait_for_url("**/"+anchor)
        assert plain.url.endswith(anchor)
        assert plain.locator(anchor).is_visible()
    plain.close()
    # Fake camera only. The test verifies that no microphone is requested.
    cam=b.new_page()
    cam.add_init_script("""if(navigator.mediaDevices){const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=c=>{window.requested=c;return original(c)}}""")
    cam.goto(url+"open/")
    cam.locator("#media summary").click()
    cam.locator("#video-record").click()
    cam.wait_for_function('document.getElementById("video-status").textContent.startsWith("Recording")',timeout=12000)
    assert cam.evaluate("window.requested.audio===false")
    cam.wait_for_timeout(1250)
    cam.locator("#video-stop").click()
    cam.wait_for_function('document.getElementById("video-status").textContent.startsWith("Video ready")',timeout=12000)
    assert cam.locator("#video-preview").evaluate("(v)=>v.srcObject===null && v.src.startsWith('blob:')")
    cam.locator("#video-clear").click()
    assert cam.locator("#video-preview").is_hidden()
    cam.close()
    assert not errors,errors
    print("Passed local signed-video recording with fake camera only, timed VTT captions, private export/import and media-free text link.",flush=True)
    b.close()
