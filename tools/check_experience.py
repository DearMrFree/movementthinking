"""Test the living movement end-to-end, including storage, voice fallback and accessibility."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from check_library import server

def check(page, axe):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    page.evaluate(axe)
    errors = page.evaluate("async()=> (await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])")
    assert not errors, errors

def run():
    ap=argparse.ArgumentParser()
    ap.add_argument("--chromium",required=True)
    ap.add_argument("--axe",required=True)
    args=ap.parse_args()
    axe=Path(args.axe).read_text()
    with server() as url, sync_playwright() as p:
        base=url.removesuffix("library/")
        b=p.chromium.launch(executable_path=args.chromium,args=["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
        for width in (320,768,1440):
            for scheme in ("light","dark"):
                c=b.new_context(viewport={"width":width,"height":900},color_scheme=scheme,reduced_motion="reduce")
                page=c.new_page()
                errors=[]
                page.on("pageerror",lambda e:errors.append(str(e)))
                page.goto(base+"experience/")
                page.keyboard.press("Tab")
                assert page.evaluate("document.activeElement.id")=="eyes1"
                page.keyboard.press("Tab")
                page.keyboard.press("Enter")
                assert page.evaluate("document.activeElement.id")=="words"
                check(page,axe)
                assert not page.evaluate("localStorage.getItem('mtsite:experience:v1')")
                for option in (0,1,2):
                    page.locator(".experience-choice").nth(option).focus()
                    page.keyboard.press("Enter")
                    assert page.evaluate("document.activeElement.tagName")=="H1"
                    check(page,axe)
                page.get_by_role("link",name="Invite someone through the family shelf").click()
                page.get_by_role("link",name="Return to your movement").click()
                assert page.locator("h1").inner_text()=="Make it real."
                page.locator(".experience-choice").nth(1).click()
                assert page.locator("h1").inner_text()=="Leave the door open."
                check(page,axe)
                page.locator("#experience-privacy summary").click()
                page.locator("#experience-remember").check()
                page.reload()
                assert page.locator("h1").inner_text()=="Leave the door open."
                other=c.new_page();other.goto(base+"experience/")
                assert other.locator("h1").inner_text()=="Leave the door open."
                other.close()
                page.locator(".experience-choice").first.click()
                assert page.locator("h1").inner_text()=="What happened?"
                check(page,axe)
                page.locator(".experience-choice").nth(1).click()
                assert page.locator("h1").inner_text()=="What you learned moves you again."
                check(page,axe)
                page.locator(".experience-choice").first.click()
                assert page.locator("h1").inner_text()=="What moves you today?"
                if not page.locator("#experience-privacy").evaluate("(x)=>x.open"):page.locator("#experience-privacy summary").click()
                page.locator("#experience-remember").uncheck()
                assert not page.evaluate("localStorage.getItem('mtsite:experience:v1')")
                assert not errors,errors
                if width==1440 and scheme=="dark": page.screenshot(path="/tmp/experience-desktop.png",full_page=True)
                if width==320 and scheme=="light":page.screenshot(path="/tmp/experience-mobile.png",full_page=True)
                c.close()
        c=b.new_context(viewport={"width":1280,"height":800},reduced_motion="reduce")
        page=c.new_page()
        page.goto(base)
        assert page.get_by_role("link",name="Begin a movement",exact=True).is_visible()
        page.get_by_role("link",name="Begin a movement",exact=True).click()
        assert page.locator("h1").inner_text()=="What moves you today?"
        for route in ("library/","move/","wall/","story/","manifesto/","listen/","free/","blind-first/"):
            page.goto(base+route)
            assert page.get_by_role("navigation",name="Main").get_by_role("link",name="Begin",exact=True).is_visible(),route
            assert not page.locator('footer a[href*="courts/"]').count()
        page.goto(base+"courts/")
        assert page.locator('meta[name=robots]').get_attribute("content").find("noindex")>=0
        page.goto(base+"books/the-living-canon/")
        assert page.get_by_role("link",name="Begin a movement").is_visible()
        # Recognition and speech callbacks are simulated, not a physical microphone test.
        voice=b.new_context()
        voice.add_init_script("""(() => {
          window.spoken = [];
          Object.defineProperty(window,"speechSynthesis",{value:{speak(u){window.spoken.push(u.text);},cancel(){}}});
          window.SpeechRecognition = class { start(){this.onstart(); window.testMic=this;} abort(){} };
        })()""")
        g=voice.new_page();g.on("dialog",lambda d:d.accept());g.goto(base+"experience/")
        g.locator("#experience-hear").click()
        assert "Choice 1. Listen to someone" in g.evaluate("spoken[0]")
        g.locator("#experience-mic").click()
        g.evaluate("testMic.onresult({results:[[{transcript:'two'}]]})")
        assert g.locator("h1").inner_text()=="What do you expect?"
        assert "prediction" in g.evaluate("spoken.at(-1)")
        g.locator("#experience-mic").click()
        g.evaluate("testMic.onresult({results:[[{transcript:'back'}]]})")
        assert g.locator("h1").inner_text()=="What moves you today?"
        voice.close()
        b.close()
    print("Experience: six viewport/theme combinations, all five steps, cross-page return, local opt-in, keyboard and axe passed; public routes and legal utility checked.")

if __name__=="__main__": run()
