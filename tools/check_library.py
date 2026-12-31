"""Exercise My Father's Library after a build. Uses Playwright and a temporary local server."""
import argparse
import contextlib
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextlib.contextmanager
def server():
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT))) as http:
        thread = Thread(target=http.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{http.server_port}/library/"
        finally:
            http.shutdown()
            thread.join()


def exercise(page):
    page.keyboard.press("Tab")
    assert page.evaluate("document.activeElement.id") == "eyes1"
    page.keyboard.press("Tab")
    page.keyboard.press("Enter")
    assert page.evaluate("document.activeElement.id") == "words"
    page.click("#later")
    page.wait_for_function('document.querySelector("#volumes").scrollLeft > 0')
    page.click("#earlier")
    page.click("[data-filter=home]")
    assert page.locator("#volumes li:visible").count() == 3
    page.click("[data-book=the-living-canon] h3 a")
    page.click("#tools-book button:first-child")
    page.click("#read-book button")
    assert page.evaluate("document.activeElement.id") == "q"
    page.fill("#q", "Freire at six")
    page.keyboard.press("Enter")
    page.wait_for_selector("#out .hit")
    assert page.locator("#out a").first.get_attribute("href").startswith("../books/the-living-canon/#ch2-p")
    page.click("#out .hit:first-child .actions button:last-child")
    page.click("#ideas button:nth-child(2)")
    page.wait_for_function('document.querySelector("#out a")?.href.includes("the-book-of-being")')
    page.fill("#q", "xxxxyyxxxx")
    page.keyboard.press("Enter")
    page.wait_for_function('document.querySelector("#found").innerText.startsWith("No matching")')

    page.click("#hear-all")
    page.wait_for_selector("#mteyes", state="attached")
    page.keyboard.press("Escape")
    for i in range(5):
        assert "undefined" not in page.inner_text("#citation")
        if i == 2:
            page.click("#write")
            page.fill("#note", "My note <abc> & the book.")
            page.click("#keep-note")
            page.click("#save-stop")
        page.click("#forward")
    assert page.evaluate("document.activeElement.id") == "place"
    page.click("#place")
    page.fill("[name=title]", "<My first book>")
    page.fill("[name=moved]", "Reading")
    page.click("#yform .btn")
    page.reload()
    assert "<My first book>" in page.inner_text("#mine")
    page.click("[data-filter=saved]")
    assert page.locator("#volumes li:visible").count() == 1
    assert "My note <abc>" in page.inner_text("#saved-lines")
    with page.expect_download() as d:
        page.click("#export")
    assert "My note <abc>" in Path(d.value.path()).read_text(encoding="utf8")
    page.click("#place")
    page.click("#yout")
    assert page.locator("#mine").is_hidden()
    page.click("[data-filter=press]")
    assert page.locator("#volumes li:visible").count() == 8
    page.click("#expand")
    page.click("[data-book=norms-of-judging-in-the-agentic-age] h3 a")
    assert page.locator("#read-book a").count() == 2
    page.keyboard.press("Escape")


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", help="Optional path to a Chromium executable")
    args = parser.parse_args()
    errors = []
    with server() as url, sync_playwright() as pw:
        options = {"executable_path": args.chromium} if args.chromium else {"channel": "chrome"}
        browser = pw.chromium.launch(**options, args=["--enable-unsafe-swiftshader"])
        for width, height, scheme in [(1360, 840, "light"), (375, 780, "dark")]:
            page = browser.new_page(viewport={"width": width, "height": height},
                                    reduced_motion="reduce", color_scheme=scheme)
            page.on("pageerror", lambda e: errors.append(str(e)))
            # The catalogue must also work when external images are unavailable.
            page.route("https://**/*", lambda route: route.abort())
            page.goto(url)
            exercise(page)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
            print(f"Passed {width}px, {scheme}.")
            page.close()

        page = browser.new_page(reduced_motion="reduce")
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route("https://**/*", lambda route: route.abort())
        page.goto(url)
        sources = page.evaluate('JSON.parse(document.getElementById("readings").textContent)')
        for s in sources:
            pid = f'{s["id"]}-p{s["n"]}'
            page.goto(f'{url}../books/{s["slug"]}/#{pid}')
            page.wait_for_function("id => !!document.getElementById(id)", arg=pid)
            print("Opened", s["slug"], pid)
        for slug, route in [("the-living-canon", "reel"), ("the-book-of-being", "wheel"),
                            ("your-name-is-freedom", "mybook")]:
            page.goto(f"{url}../books/{slug}/#{route}")
            page.wait_for_selector("#app h1")
            print("Opened", route, page.inner_text("#app h1"))
        page.goto(url + "?room#the-living-canon")
        page.wait_for_selector(".holding")
        page.click("#putback")
        page.click("#next")
        page.click("#take")
        assert page.inner_text("#panel h2") == "The Book of Being"
        page.close()

        page = browser.new_page()
        page.route("**/library3d.js*", lambda route: route.abort())
        page.route("https://**/*", lambda route: route.abort())
        page.goto(url + "?room")
        page.wait_for_selector("#welcome")
        assert page.locator("#volumes li:visible").count() == 12
        page.close()
        page = browser.new_page(java_script_enabled=False)
        page.goto(url)
        assert page.locator("#volumes .go a:visible").count() == 12
        browser.close()
    assert not errors, errors
    print("Passed reading links, 3D navigation and fallbacks.")


if __name__ == "__main__":
    run()
