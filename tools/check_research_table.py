"""Test the complete opt-in, audio-first Research Table and family handoff."""
import argparse, json
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright
from check_library import server, ROOT

p = argparse.ArgumentParser()
p.add_argument("--chromium", required=True)
p.add_argument("--axe", required=True)
p.add_argument("--screenshots", type=Path)
args = p.parse_args()
data = json.loads((ROOT/"tools/research-walks.json").read_text())
key = "mtlib:research-walk:v1"
with server() as url, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=args.chromium, args=["--enable-unsafe-swiftshader"])
    errors=[]
    def audit(page):
        page.add_script_tag(path=args.axe)
        v=page.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(x=>[x.id,x.nodes.map(n=>n.target)])""")
        assert not v,v
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    for width,height,touch,theme in [(1440,920,False,"light"),(390,844,True,"dark"),(320,680,True,"light")]:
        context=browser.new_context(viewport={"width":width,"height":height},has_touch=touch,is_mobile=touch,color_scheme=theme,reduced_motion="reduce")
        page=context.new_page()
        page.on("pageerror",lambda err:errors.append(str(err)))
        page.route("https://**/*",lambda r:r.abort())
        page.goto(url)
        assert page.locator('#welcome a[href="#research-table"]').is_visible()
        page.locator('#welcome a[href="#research-table"]').click()
        page.wait_for_selector('[data-research-panel=trust]')
        assert page.locator(".rt-panel:visible").count()==1
        assert page.evaluate("(k)=>localStorage.getItem(k)===null",key)
        audit(page)
        if args.screenshots:
            args.screenshots.mkdir(parents=True,exist_ok=True)
            page.locator("#research-title").scroll_into_view_if_needed()
            page.screenshot(path=args.screenshots/f"research-{width}-mast.png")
        for n,w in enumerate(data):
            tab=page.locator(f'[data-research-choice={w["id"]}]')
            if touch: tab.tap()
            else: tab.focus();page.keyboard.press("Enter")
            pane=page.locator(f'[data-research-panel={w["id"]}]')
            assert pane.is_visible()
            assert page.evaluate("document.activeElement.id")=="rt-title-"+w["id"]
            assert tab.get_attribute("aria-current")=="true"
            assert [a.get_attribute("href") for a in pane.locator(".rt-source a").all()]==[s["url"] for s in w["sources"]]
            choice=pane.locator('input[value="2"]')
            if touch: choice.tap()
            else: choice.focus();page.keyboard.press("Space")
            assert choice.is_checked()
            assert w["choices"][2]["action"] in pane.locator("[data-next-action]").inner_text()
            q=parse_qs(urlsplit(pane.locator("[data-research-invite]").get_attribute("href")).query)
            assert q["choice"]==["2"] and q["walk"]==[w["id"]]
            audit(page)
            if n==1 and args.screenshots:
                pane.locator(".rt-sources").scroll_into_view_if_needed()
                page.screenshot(path=args.screenshots/f"research-{width}-sources.png")
        # A visitor can select a walk and its question from the listening dialogue.
        page.locator("#research-listen").click()
        page.get_by_role("dialog",name="With your eyes closed").wait_for()
        page.get_by_role("button",name=w["title"],exact=False).click()
        # Actual listening interface; keyboard and touch invoke the accessible transcript.
        page.get_by_role("dialog",name="With your eyes closed").wait_for()
        assert w["title"] in page.locator("#mteyes .words").inner_text()
        for _ in range(8): page.keyboard.press("ArrowRight")
        page.get_by_role("button",name=w["choices"][1]["question"],exact=False).click()
        page.get_by_role("dialog",name="With your eyes closed").wait_for()
        assert w["choices"][1]["question"] in page.locator("#mteyes .words").inner_text()
        page.keyboard.press("Escape")
        assert pane.locator('input[value="1"]').is_checked()
        assert page.evaluate("(k)=>localStorage.getItem(k)===null",key)
        page.locator("#research-remember").check()
        assert page.evaluate("(k)=>JSON.parse(localStorage.getItem(k)).choice",key)==1
        page.goto(url)
        assert page.locator('[data-research-panel=answer]').is_visible()
        assert page.locator('[data-research-panel=answer] input[value="1"]').is_checked()
        page.locator("#research-forget").click()
        assert page.evaluate("(k)=>localStorage.getItem(k)===null",key)
        assert not page.locator("#research-remember").is_checked()
        # Family handoff includes known book passage, two public sources and editable draft.
        page.locator('[data-research-choice=reach]').click()
        pane=page.locator('[data-research-panel=reach]')
        pane.locator('input[value="2"]').check()
        pane.locator('[data-research-invite]').click()
        page.wait_for_function('!document.getElementById("submit").disabled && document.getElementById("quote").textContent.length>3')
        assert page.locator("#research-context").is_visible()
        expected=data[1]
        assert page.input_value("#words").startswith(expected["choices"][2]["question"])
        assert all(s["url"] in page.input_value("#words") for s in expected["sources"])
        assert page.locator("#thread").is_hidden()
        audit(page)
        if width==1440:
            page.fill("#name","Test reader")
            page.click("#submit")
            page.wait_for_selector("#entries article")
            with page.expect_download() as dl:page.click("#plain")
            assert all(s["url"] in Path(dl.value.path()).read_text() for s in expected["sources"])
            assert page.locator("#entries details").get_by_text("Public research sources").count()==1
        context.close()
        print(f"Passed {width}px ({theme}) three walks, 6 source links, 9 choices, listening dialogue, private persistence and family handoff.",flush=True)
    page=browser.new_page(java_script_enabled=False)
    page.goto(url+"#research-table")
    assert page.locator(".rt-panel:visible").count()==3
    assert page.locator(".rt-source a:visible").count()==6
    page.close()
    page=browser.new_page()
    page.goto(url+"open/?book=the-living-canon&section=ch2&p=10&walk=reach&choice=5")
    page.wait_for_function('!document.getElementById("submit").disabled')
    assert page.locator("#research-context").is_hidden()
    assert not page.input_value("#words")
    page.goto(url+"?room")
    page.wait_for_selector("#room .rt-room-door")
    page.locator("#room .rt-room-door").click()
    page.wait_for_url("**/#research-table")
    assert page.locator("#research-title").is_visible()
    browser.close()
    assert not errors,errors
    print("Passed no-JavaScript source access, rejected invalid handoff and 3D room door.",flush=True)
