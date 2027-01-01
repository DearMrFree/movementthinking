# My Father's Library — access audit
**January 1, 2027**

Access is an ongoing practice rather than a numerical score or universal
certification. People use different languages, senses, assistive technologies,
devices and forms of communication.

## Finding and implementation

The interactive reader for each of the three existing local books loaded an
"Opening the book…" placeholder when the browser had JavaScript disabled.
Although the initial rendered screens passed automated checks at two viewport
sizes, the no-script condition eliminated the core task of reading.

The new /access/ entrance, the lightweight chapter pages and visible fallback
links in all three original readers provide an independent route. The quiet
edition does not require JavaScript, images, audio, registration, a canvas, or
third-party requests. The browser can render the HTML alone. Its contents
index links directly to each section; previous and next links use ordinary HTML
anchors. Chapter text and tables are native HTML, rather than a canvas, image,
PDF or a monolithic script. Existing downloadable EPUB, BRF and PDF files
remain available. Image descriptions come from the current edition, and the
reader can open the original image if desired. Original interactive features
remain in their respective editions.

- Exact source-identified text preserved: 6,013 numbered passages in 102
  sections across the three books. Existing draft status and noindex
  are retained; the withheld invitation is not emitted.
- Lightweight, one-section files under 65 KiB (uncompressed), plus a shared
  system-font stylesheet. No automatic external requests or media on the
  quiet pages. A slow connection can retrieve only the selected chapter.
- Quiet Research Table: three source-linked editorial walks, nine question
  choices, evidence boundaries and family-shelf handoffs.
- Quiet gallery: all five previously approved gallery descriptions, optional
  image links and links to original book parts.
- Step-by-step, plain-language movement practice with no timer or compulsory
  submission. It can be used privately, verbally, in sign language, on paper
  or with assistive technology.

## Test evidence

The baseline audited 14 core public routes, at 1440 CSS px/light and 320 CSS
px/dark. The initial Axe scans reported no violations for WCAG 2.x A/AA tags in
these rendered states. A separate no-JavaScript test found the book blocker.

tools/check_absolute_access.py verifies all generated chapter paths, source
paragraph identity, privacy/edition boundaries and absence of embedded script,
image, video, audio or iframe elements. Representative quiet pages are checked
at 1440px light, 320px dark and 320px forced-colors; these checks include Axe
A/AA-tagged rules, reflow, user text-spacing overrides, link-based keyboard
navigation with JavaScript disabled, navigation without the stylesheet, and
direct fallback from the interactive readers. The 320 CSS px test represents
a narrow viewport used in reflow assessment; it is not a literal zoom audit
on every device.

## Remaining barriers

| Need | Current boundaries | Next verification/work |
|---|---|---|
| Blind and deafblind | Native HTML and existing BRF downloads; site speech uses device support | Real screen-reader and refreshable Braille testing; proofread Braille files |
| Deaf and hard of hearing | Silent visual paths, captions for family recordings and an ASL production plan | Human ASL interpretation, independent Deaf review, live captions where applicable |
| Low vision and motor access | Keyboard-native links, system fonts, no required gestures, forced-colors and reflow checks | Magnifier, actual switches, voice control, eye-tracking, platform tests |
| Cognitive / learning / literacy | Plain-language practice; predictable menus and no timers on quiet route | Co-design and test Easy Read materials with readers; broader language access |
| Offline and low bandwidth | Quiet HTML and existing EPUB/BRF/PDF downloads | Test on actual constrained networks and offline reading devices |
| PDFs and tactile graphics | Print PDFs are not tagged, BRF files unproofread | Tagged PDFs, professionally reviewed accessible EPUB and tactile diagrams |
| Immersive / external content | VR is optional; source links point to original services | Actual headset testing; third-party accessibility is not under this site's control |

The public entrance links to the existing accessibility feedback email.
Do not require visitors to disclose a disability or personal history to
report a barrier. Automated results are bounded observations, not claims
of universal access or formal WCAG certification.

Reference: [W3C Web Accessibility Initiative — evaluating web accessibility](https://www.w3.org/WAI/test-evaluate/).

### Universal Reader and Living Knowledge Atlas
The Universal Reader (`atlas/`) is a progressive enhancement of the quiet
reading editions. The generated allowlist (`assets/atlas-index.json`) connects
6,013 numbered public passages to their source section, edition, and SHA-256
fingerprint; withheld sections are excluded and the reader is noindex because
some existing editions await approval. Navigation with JavaScript disabled
links the five entrance passages and research trails to their exact quiet source.
The new reader only saves the current place locally after opt-in. The exported
place and standalone HTML passage are explicit downloads. Device speech begins
only on request; speech availability depends on the operating system/browser.
ASL links accurately describe reviewed recordings or recording-plan status.
BRAILLE/EPUB links are whole-book files; the visual/VR room is a separate
experience. Human ASL translation, Braille proofreading, multilingual review,
and usability testing with disabled readers remain necessary.

Test: `python tools/check_atlas.py --chromium PATH --axe PATH`. Includes
desktop, narrow mobile, forced colors, keyboard, touch, simulated speech API,
exact source and family handoff, downloads, storage and no-script navigation.
