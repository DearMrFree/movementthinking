"""Exercise the Universal Reader: keyboard, touch, privacy, exact sources and fallback."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from check_library import server

def exercise(page, base, axe):
    errors=[]
    page.on("pageerror",lambda err:errors.append(str(err)))
    page.goto(base+"atlas/?book=the-living-canon&section=ch2&p=10#reader")
    page.wait_for_function('document.querySelector("#atlas-load").textContent.includes("is ready")')
    assert page.locator("#atlas-quiet").get_attribute("href").endswith("ch2.html#ch2-p10")
    assert page.locator("#atlas-passage").inner_text()
    assert page.locator("#atlas-meter").get_attribute("aria-valuetext")=="Passage 10 of 99"
    assert page.locator("#atlas-cover").get_attribute("src").endswith("/the-living-canon/cover-shelf.jpg")
    assert page.locator("#atlas-picker").evaluate("el=>el.open") == (page.viewport_size["width"]>540)
    page.locator("#atlas-type").click()
    assert page.locator("#atlas-type").get_attribute("aria-pressed")=="true"
    assert page.locator("#atlas-leaf").evaluate('el=>el.classList.contains("sans")')
    page.locator("#atlas-type").click()
    page.evaluate("""Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window._copiedAtlas=text}}})""")
    page.locator("#atlas-copy").click()
    page.wait_for_function('document.querySelector("#atlas-copy-status").textContent==="Passage link copied."')
    assert page.evaluate("window._copiedAtlas").endswith("book=the-living-canon&section=ch2&p=10#reader")
    page.evaluate("""Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('Denied')}}})""")
    page.locator("#atlas-copy").click()
    page.wait_for_function('document.querySelector("#atlas-copy-status").textContent.includes("Clipboard unavailable")')
    exact=page.locator("#atlas-passage").text_content()
    source=page.request.get(base+"access/read/the-living-canon/ch2.html").text()
    assert page.evaluate('''html=>new DOMParser().parseFromString(html,"text/html").getElementById("ch2-p10").textContent.trim()''',source)==exact
    assert page.evaluate('localStorage.getItem("mtlib:atlas:place:v1")') is None
    page.locator("#atlas-next").focus()
    page.keyboard.press("Enter")
    page.wait_for_function('document.querySelector("#atlas-position").textContent.startsWith("Passage 11") && !document.querySelector("#atlas-leaf").hasAttribute("aria-busy")')
    assert page.evaluate("document.activeElement.id")=="atlas-passage"
    page.locator("#atlas-prev").click()
    page.wait_for_function('document.querySelector("#atlas-passage").textContent.length>45')
    assert page.locator("#atlas-passage").text_content()==exact
    page.locator("#atlas-focus").click()
    assert page.locator("#atlas-focus").get_attribute("aria-pressed")=="true"
    assert page.locator("#atlas-leaf").evaluate('el=>el.classList.contains("large")')
    page.locator("#atlas-focus").click()
    page.locator("#atlas-remember").check()
    assert page.evaluate('JSON.parse(localStorage.getItem("mtlib:atlas:place:v1")).p')==10
    with page.expect_download() as d:page.locator("#atlas-download").click()
    out=Path(d.value.path()).read_text()
    assert "ch2-p10" in out and "<script" not in out and "SHA-256" in out
    with page.expect_download() as d:page.locator("#atlas-export").click()
    assert '"p": 10' in Path(d.value.path()).read_text()
    page.goto(base+"atlas/")
    page.wait_for_function('document.querySelector("#atlas-load").textContent.includes("is ready")')
    assert page.locator("#atlas-passage").text_content()==exact
    page.locator("#atlas-forget").click()
    assert page.evaluate('localStorage.getItem("mtlib:atlas:place:v1")') is None
    if not page.locator("#atlas-picker").evaluate("el=>el.open"): page.locator("#atlas-picker summary").click()
    page.select_option("#atlas-book","your-name-is-freedom")
    page.wait_for_function('document.querySelector("#atlas-load").textContent.includes("is ready")')
    assert not page.locator("#atlas-section").locator('option[value="invitation"]').count()
    page.select_option("#atlas-section","part1")
    page.wait_for_function('document.querySelector("#atlas-load").textContent.includes("is ready")')
    assert page.locator("#atlas-quiet").get_attribute("href").endswith("part1.html#part1-p1")
    assert page.locator("#atlas-original").get_attribute("href").endswith("/#part1")
    assert "does not yet have" in page.locator("#atlas-sign-status").text_content()
    page.goto(base+"atlas/?book=your-name-is-freedom&section=ch04&p=35#reader")
    page.wait_for_function('document.querySelector("#atlas-load").textContent.includes("is ready")')
    assert "ch04-p35" in page.locator("#atlas-quiet").get_attribute("href")
    assert "book=your-name-is-freedom&section=ch04&p=35" in page.locator("#atlas-family").get_attribute("href")
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    if axe:
        page.add_script_tag(path=axe)
        issues=page.evaluate('''async()=>{const r=await axe.run({runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))}''')
        assert not issues,issues
    assert not errors,errors
    page.locator("#atlas-family").click()
    page.wait_for_url("**/library/open/?**")
    assert "section=ch04&p=35" in page.url

def main():
    ap=argparse.ArgumentParser();ap.add_argument("--chromium");ap.add_argument("--axe");a=ap.parse_args()
    with server() as library, sync_playwright() as pw:
        base=library.removesuffix("library/")
        browser=pw.chromium.launch(executable_path=a.chromium,args=["--no-sandbox"])
        for viewport, scheme, touch, forced in [({"width":1440,"height":1000},"light",False,"none"),({"width":390,"height":844},"dark",True,"none"),({"width":320,"height":700},"light",True,"active")]:
            page=browser.new_page(viewport=viewport,color_scheme=scheme,has_touch=touch,forced_colors=forced,reduced_motion="reduce",accept_downloads=True)
            page.route("https://**/*",lambda r:r.abort())
            exercise(page,base,a.axe);print("PASS",viewport,scheme,forced,flush=True);page.close()
        page=browser.new_page(viewport={"width":390,"height":844},has_touch=True)
        page.add_init_script("""window._atlasSpeech=[]; Object.defineProperty(window,'speechSynthesis',{value:{speak(u){window._atlasSpeech.push(u.text);u.onstart?.()},cancel(){window._atlasSpeech.push('STOP')}}}); Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text}}});""")
        page.goto(base+"atlas/")
        page.wait_for_function('document.querySelector("#atlas-load").textContent.includes("is ready")')
        assert page.evaluate("window._atlasSpeech.length")==0
        passage=page.locator("#atlas-passage").text_content()
        page.locator("#atlas-hear").tap()
        assert page.evaluate("window._atlasSpeech[0]")==passage
        page.locator("#atlas-stop").tap()
        assert page.evaluate("window._atlasSpeech.at(-1)")=="STOP"
        page.locator(".atlas-door").nth(1).tap()
        page.wait_for_function('document.querySelector("#atlas-load").textContent.includes("is ready")')
        assert "the-book-of-being/ch6.html#ch6-p3" in page.locator("#atlas-quiet").get_attribute("href")
        assert page.evaluate("window._atlasSpeech.length")==0
        print("PASS touch and explicit exact-passage speech (mock device voice)")
        page.goto(base+"library/?read=your-name-is-freedom&section=ch04&p=35#desk")
        page.wait_for_function('document.querySelector("#desk-atlas").href.includes("ch04")')
        page.locator("#desk-atlas").tap()
        page.wait_for_function('document.querySelector("#atlas-load").textContent.includes("is ready")')
        assert "ch04-p35" in page.locator("#atlas-quiet").get_attribute("href")
        print("PASS existing reading desk exact handoff")
        page.close()
        page=browser.new_page(java_script_enabled=False)
        page.goto(base+"atlas/")
        assert page.locator(".atlas-door").first.get_attribute("href").endswith("ch2.html#ch2-p10")
        page.locator(".atlas-door").first.click()
        assert page.locator("#ch2-p10").count()==1
        print("PASS no script exact link")
        browser.close()
if __name__=="__main__":main()
