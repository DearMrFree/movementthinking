from check_library import server
from playwright.sync_api import sync_playwright
import argparse
from pathlib import Path
import base64, wave, io

args = argparse.ArgumentParser(
    description="Exercise family invitations using isolated browser profiles."
)
args.add_argument("--chromium", required=True)
args.add_argument("--axe", required=True, help="Path to axe.min.js")
args = args.parse_args()
with server() as u, sync_playwright() as p:
    b = p.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
    g = b.new_page(viewport={"width": 320, "height": 800})
    errors = []
    g.on("pageerror", lambda e: errors.append(str(e)))
    g.goto(u + "open/")
    g.wait_for_function(
        '!document.getElementById("submit").disabled && document.getElementById("quote").textContent.length>3'
    )
    assert "Your Hands" in g.inner_text("#ref")

    def audit(page):
        page.add_script_tag(path=args.axe)
        hits = page.evaluate(
            "async()=> (await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})).violations.map(x=>[x.id,x.nodes.map(n=>n.target)])"
        )
        assert not hits, hits
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")

    audit(g)
    g.fill("#name", "Reader One")
    g.fill("#recipient", "Reader Two")
    g.fill("#words", "What was within reach? <script>alert(1)</script>")
    g.click("#media summary")
    g.set_input_files(
        "#photo",
        {
            "name": "shelf.png",
            "mimeType": "image/png",
            "buffer": base64.b64decode(
                "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j4ZkAAAAASUVORK5CYII="
            ),
        },
    )
    g.fill("#alt", "A lowered shelf.")
    f = io.BytesIO()
    with wave.open(f, "wb") as w:
        w.setparams((1, 1, 8000, 0, "NONE", ""))
        w.writeframes(bytes([128]) * 800)
    g.set_input_files(
        "#audio", {"name": "voice.wav", "mimeType": "audio/wav", "buffer": f.getvalue()}
    )
    g.click("#submit")
    g.wait_for_selector("#entries article")
    g.click("#copy")
    g.wait_for_selector("#sharing")
    url = g.input_value("#url")
    g.evaluate("()=>{window.didPrint=false;window.print=()=>{window.didPrint=true}}")
    g.click("#print")
    g.wait_for_function("window.didPrint")
    assert g.locator("#card img").count()
    with g.expect_download() as d:
        g.click("#export")
    path = d.value.path()
    static = Path(path).read_text()
    assert "data:audio/wav" in static and "data:image/png" in static
    g2 = b.new_page()
    g2.goto(url)
    g2.wait_for_selector("#entries article")
    assert "What was within reach?" in g2.inner_text("#entries")
    assert g2.locator("#entries audio").count() == 0
    g2.fill("#name", "Reader Two")
    g2.fill("#words", "A red book.")
    g2.click("#submit")
    g2.wait_for_function('document.querySelectorAll("#entries article").length===2')
    g2.select_option("#kind", "What happened afterward")
    g2.fill("#name", "Reader Two")
    g2.fill("#words", "I moved it to the lower shelf.")
    g2.click("#submit")
    g2.wait_for_function('document.querySelectorAll("#entries article").length===3')
    g2.reload()
    g2.wait_for_function('document.querySelectorAll("#entries article").length===3')
    audit(g2)
    g3 = b.new_page()
    g3.goto(u + "open/")
    g3.click("#shelf summary")
    g3.set_input_files(
        "#import",
        {
            "name": "Family-page.html",
            "mimeType": "text/html",
            "buffer": static.encode(),
        },
    )
    g3.wait_for_selector("#entries audio")
    assert g3.locator("#entries img").count() == 1
    assert (
        g2.locator("#entries article")
        .first.get_by_text("Offer my words to the wall")
        .count()
        == 0
    )
    assert not errors, errors
    print(
        "Passed new invitation, private reply, later return, media copy export/import, offline text, print QR, scoped editorial controls, two accessibility views and mobile reflow."
    )
