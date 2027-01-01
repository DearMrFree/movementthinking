"""Build an accessible, source-linked Research Table. The JSON contains editorial
paraphrases of public material, never working manuscripts or reader data."""
import html
import hashlib
import re
import json
from pathlib import Path
from urllib.parse import urlencode
ROOT = Path(__file__).resolve().parents[1]
def e(value):
    return html.escape(str(value), quote=True)

def render():
    data = json.loads((ROOT / "tools/research-walks.json").read_text(encoding="utf8"))
    # Shared curated data is used by the trusted family invitation handoff.
    (ROOT / "assets/research-walk-data.js").write_text("window.MTResearchWalks = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + ";\n", encoding="utf8")
    family = ROOT / "library/open/index.html"
    family_html = family.read_text(encoding="utf8")
    for href, path in [("../../assets/research-walk-data.js", ROOT / "assets/research-walk-data.js"),
                       ("family.js", ROOT / "library/open/family.js"), ("family.css", ROOT / "library/open/family.css")]:
        version = hashlib.sha256(path.read_bytes()).hexdigest()[:8]
        family_html = re.sub(r'(src|href)="' + re.escape(href) + r'(?:\?v=[0-9a-f]+)?"',
                             lambda m: m[1] + '="' + href + '?v=' + version + '"', family_html)
    family.write_text(family_html, encoding="utf8")
    tabs = []
    panels = []
    for walk in data:
        id = walk["id"]
        tabs.append(f'<a href="#research-{e(id)}" data-research-choice="{e(id)}"><span>{e(walk["subject"])}</span>{e(walk["title"])}</a>')
        sources = []
        for i, src in enumerate(walk["sources"]):
            sources.append(f'''<article class="rt-source">
              <p class="rt-kind">{e(src["kind"])}</p>
              <h4>{e(src["title"])}</h4>
              <p class="rt-credit">{e(src["credit"])}</p>
              <p>{e(src["focus"])}</p>
              <p class="rt-limit"><strong>Evidence and limits</strong><br>{e(src["limit"])}</p>
              <div class="rt-actions"><button type="button" data-hear-source="{i}" hidden>Listen to {["book", "article"][i]}</button>
              <a href="{e(src["url"])}">Open {"book source" if i == 0 else "article source"}</a></div>
            </article>''')
        choices = []
        for i, c in enumerate(walk["choices"]):
            choices.append(f'<label class="rt-question"><input type="radio" name="research-{e(id)}" value="{i}" disabled {"checked" if i == 0 else ""}><span><strong>{e(c["question"])}</strong><small>{e(c["action"])}</small></span></label>')
        invite = "open/?" + urlencode({**walk["passage"],"walk":id,"choice":0})
        panels.append(f'''<section class="rt-panel" data-research-panel="{e(id)}" id="research-{e(id)}" aria-labelledby="rt-title-{e(id)}">
          <div class="rt-panel-head"><div><h3 id="rt-title-{e(id)}" tabindex="-1">{e(walk["title"])}</h3><p>{e(walk["intro"])}</p></div><div class="rt-guide-buttons"><button class="primary rt-visual-action" type="button" data-view-walk hidden>View the walk</button><button class="primary" type="button" data-hear-walk hidden>Hear the whole walk <svg aria-hidden="true"><use href="#turn"/></svg></button></div></div>
          <div class="rt-sources">{''.join(sources)}</div>
          <div class="rt-compare"><h4>Bring the sources together</h4><p>{e(walk["compare"])}</p><button type="button" data-hear-compare hidden>Hear the comparison</button></div>
          <noscript><p>Read the questions below. The family shelf opens the first question; enable JavaScript to choose another and make an invitation.</p></noscript><div class="rt-reflect"><fieldset><legend>Choose the question you will carry</legend>{''.join(choices)}</fieldset>
            <div class="rt-next"><h4>Your next move</h4><p data-next-action aria-live="polite">{e(walk["choices"][0]["action"])}</p>
              <p class="rt-fine">You can try it today, or invite someone to think with you first.</p>
              <a class="primary" data-research-invite href="{e(invite)}">Carry this question to the family shelf <svg aria-hidden="true"><use href="#turn"/></svg></a>
              <p class="rt-fine">Review, edit and share your invitation only when you choose.</p></div></div>
        </section>''')
    return f'''<section id="research-table" aria-labelledby="research-title"><div class="w">
      <div class="rt-mast"><figure><img src="../assets/listening-at-the-table.webp" width="1122" height="1402" loading="lazy" alt="In a sunlit stone reading court, an older man listens as a young woman speaks. An open book awaits the visitor at the table."></figure>
        <div><p class="eyebrow">The Research Table</p><h2 id="research-title" tabindex="-1">Two sources.<br><em>One human question.</em></h2>
        <p>Choose a question, listen to a book and a published article, compare the evidence, and leave a page open for someone you love.</p>
        <p class="rt-fine">The spoken and written guides are editorial summaries, not audiobook excerpts. Every source opens at its public publication. <a href="../sign/#sign-research">ASL edition plan</a>.</p>
        <div class="rt-mode-actions"><button class="primary rt-visual-action" id="research-view" type="button" hidden>Begin visually <svg aria-hidden="true"><use href="#turn"/></svg></button><button class="primary" id="research-listen" type="button" hidden>Begin by listening <svg aria-hidden="true"><use href="#turn"/></svg></button></div></div></div>
      <nav class="rt-choices" aria-label="Choose a research walk">{''.join(tabs)}</nav>
      <div class="rt-panels">{''.join(panels)}</div>
      <div class="rt-privacy" hidden><label><input id="research-remember" type="checkbox"> Remember my walk and selected question on this device</label><button id="research-forget" type="button">Clear saved walk</button><p id="research-status" role="status"></p></div>
    </div></section>'''
