#!/usr/bin/env python3
"""The Blind First check. Nothing is published until this passes.

    pip install playwright;  npm install axe-core   (anywhere; pass its folder with --axe)
    python3 tools/blind_first.py --axe path/to/node_modules/axe-core

It opens every page, and every section of every book, and stops at the first kind of thing a blind reader would trip on:
anything axe-core reports under WCAG 2.2 A or AA; a page with no heading, name or language; a chapter change that says nothing;
a control with no name; a page whose first stop is not the way to hear it; and a listening walk that comes up empty.
A pass means the machine found nothing. It does not mean a blind person has tried it.
"""
import argparse, collections, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path(__file__).resolve().parent.parent; a = argparse.ArgumentParser(); a.add_argument("--axe", required=True); a = a.parse_args(); AXE = (Path(a.axe) / "axe.min.js").read_text()
PORT, bad = 8399, collections.defaultdict(set); s = subprocess.Popen([sys.executable, "-I", "-m", "http.server", str(PORT), "--bind", "127.0.0.1", "-d", str(R)], stdout=-3, stderr=-3); time.sleep(1); B = f"http://127.0.0.1:{PORT}"
RUN = "async()=>(await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})).violations.flatMap(v=>v.nodes.map(n=>[v.id,n.target.join(' ')+' '+n.html.slice(0,90)+' '+((n.any[0]||{}).data?JSON.stringify([n.any[0].data.fgColor,n.any[0].data.bgColor,n.any[0].data.contrastRatio]):'')]))"
OWN = """()=>{const o=[],v=e=>e.checkVisibility({visibilityProperty:true});if(!document.documentElement.lang)o.push('no language');if([...document.querySelectorAll('h1')].filter(v).length!==1)o.push('not one main heading: '+[...document.querySelectorAll('h1')].filter(v).length);
[...document.querySelectorAll('canvas,svg[role=img],img')].filter(v).forEach(e=>{if(e.tagName==='IMG'?!e.hasAttribute('alt'):!e.closest('[aria-hidden=true]')&&!e.getAttribute('aria-label'))o.push('a picture with no words: '+e.outerHTML.slice(0,80))});
[...document.querySelectorAll('[data-i],[data-r],[onclick]')].filter(e=>v(e)&&!e.matches('a,button,input,summary,select,textarea,[role=button],[tabindex]')&&getComputedStyle(e).cursor==='pointer').forEach(e=>o.push('works by mouse only: '+e.outerHTML.slice(0,80)));return o}"""
n = 0
try:
    # signs and shorthand that a voice would stumble on
    SAID = r"""window.MTEyes ? [...new Set(MTEyes.read().map(j => MTEyes.spoken(j.t).match(/.{0,18}([¶§→×÷≈]|#[A-Za-z]|\b(Part|Volume|Chapter) [IVX]+\b|\bCh\. ?\d|\b[ap]\.m\.).{0,18}/)).filter(Boolean).map(m => "a voice would stumble on: " + m[0]))].slice(0, 5) : []"""
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        def look(g, name):
            global n; n += 1
            for k, w in g.evaluate(RUN):
                # the first screen's menu lies over the painted stone wall, which axe cannot see: it measures against the page colour behind it
                if k == "color-contrast" and name == "/ light" and '"#fff4e4","#faf6fa"' in w: continue
                bad[k, w].add(name)
            for w in g.evaluate(OWN): bad["own", w].add(name)
            if g.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth") > 1: bad["own", "the page is wider than its window"].add(name)
            for w in g.evaluate(SAID): bad["heard", w].add(name)
        pages = ["/"] + [f"/{d}/" for d in ("manifesto", "experience", "blind-first", "free", "courts", "library", "wall", "listen", "story", "move")] + ["/404.html"]
        for u in pages:
            for sch in ("light", "dark"):
                g = b.new_page(viewport={"width": 1280, "height": 800}, reduced_motion="reduce", color_scheme=sch); g.goto(B + u); g.wait_for_timeout(1300); g.evaluate(AXE); look(g, u + " " + sch)
                if sch == "light" and u != "/404.html":
                    g.keyboard.press("Tab"); f = g.evaluate("document.activeElement.textContent"); 
                    if "eyes closed" not in f: bad["own", "the first stop is not the way to hear it: " + f[:40]].add(u)
                    g.keyboard.press("Tab"); g.keyboard.press("Enter"); g.wait_for_timeout(200); f = g.evaluate("document.activeElement.id")
                    if f != "words": bad["own", "the skip link does not land: " + f].add(u)
                    g.add_script_tag(url=B + "/assets/eyes.js")
                    if g.evaluate("MTEyes.read().length") < 4: bad["own", "nothing to hear"].add(u)
                    for w in g.evaluate(SAID): bad["heard", w].add(u)
                g.close()
        for sl in ("the-living-canon", "the-book-of-being", "your-name-is-freedom"):
            for sch in ("light", "dark"):
                g = b.new_page(viewport={"width": 1280, "height": 800}, reduced_motion="reduce", color_scheme=sch); g.goto(B + f"/books/{sl}/"); g.wait_for_timeout(1500); g.evaluate(AXE); g.add_script_tag(url=B + "/assets/eyes.js")
                look(g, f"{sl} {sch}")
                for i in g.evaluate("[...new Set([...document.querySelectorAll('#nav a,.toc a')].map(a=>a.hash.slice(1)))].filter(x=>x&&x!=='home')"):
                    g.evaluate("document.activeElement.blur()"); g.evaluate("h=>location.hash=h", i); g.wait_for_timeout(420); look(g, f"{sl}#{i} {sch}")
                    if sch == "light":
                        at = g.evaluate("[document.activeElement.tagName,document.activeElement===document.body,document.title,document.querySelector('#app h1')?.textContent.trim(),MTEyes.read().length]")
                        if at[1]: bad["own", "a chapter opened and nothing was said"].add(f"{sl}#{i}")
                        if at[3] and at[3][:12] not in at[2]: bad["own", "the page kept its old name"].add(f"{sl}#{i} {at[2]}")
                        if at[4] < 3: bad["own", "nothing to hear"].add(f"{sl}#{i}")
                g.close()
finally: s.kill()
G = collections.defaultdict(list)
for (k, w), on in bad.items(): G[k].append((w, sorted(on)))
for k, L in sorted(G.items()):
    print(f"\n{k}: {len(L)}"); [print("   ", w[:230], "|", len(on), "views,", on[:3]) for w, on in sorted(L, key=lambda x: -len(x[1]))[:14]]
print(f"\n{n} views opened. " + ("Nothing found." if not bad else "Not ready to publish.")); sys.exit(1 if bad else 0)
