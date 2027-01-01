# Movement Thinking: the library

The website at https://movementthinking.org. It holds the Movement Thinking books of Dr. Freedom Cheteni, each readable in full.

| Folder or file | What it is |
|---|---|
| `library.json` | The catalog. One entry for each book |
| `books/<slug>/` | One book: its own page, data, covers, PDF and EPUB |
| `tools/build.py` | Rebuilds the home page, search, movement map and sitemap |
| `tools/home.html` | The home page's design and wording |
| `tools/move.html`, `tools/story.html` | The Make a move practice and the story page. The story's dates come from the Living Canon's timeline |
| `assets/site.css`, `assets/site.js` | Shared styles, Listen, and light or dark |
| `assets/wall.js` | The stone wall that opens the home page, drawn in the manner of Great Zimbabwe |
| `assets/bar.js` | The bar above every book that links the library together |

`index.html`, `move/`, `story/`, `sitemap.xml`, `assets/books.json` and `assets/search/` are generated. Edit the sources, not these.

## Blind First: the standing rule

We build for the ear and the fingertip first, and for the eye after. If a blind person cannot do something here, it is not finished.

- Before anything is published, run `python3 tools/blind_first.py --axe <folder of axe-core>`. It opens every page and every section of every book, in light and dark. Do not publish until it passes.
- A pass means a machine found nothing. Blind readers have the last word, and `tools/blind-first.html` says plainly what they have and have not tried.
- A new picture comes with its words. A new tool works by keyboard, says what changed, and lets people hear what sighted people see.
- `assets/blind.js` mends the books from outside, so an update from the living version keeps the repairs.
- After a book's text changes, run `python3 tools/braille.py` (needs `liblouis-bin`), then `python3 tools/build.py`, which warns when a braille edition is behind.

## Add a book

1. Put the book's site in `books/<slug>/`, with `index.html`, its data file (`book.json` or `book.js`), a PDF, an EPUB, a braille edition from `tools/braille.py` and `cover-shelf.jpg` (720 × 1080).
2. In its `index.html`, add this straight after `<body>`:
   `<script src="../../assets/bar.js" data-book="<slug>"></script>`
3. Copy an entry in `library.json` and change the details. `pages` sets how thick the book looks on the shelf. Set `approved` to `true` only once LegalAgento has approved the edition.
4. Run `python3 tools/build.py`, check the pages, then commit and push.

The home page, the Books menu in every book, search and the five movements pick up the new book from there.

## My Father's Library

The entrance at `library/` starts with the first book he picked up at six. The twelve titles open into book details, reading links and tools. `library/?room` loads the original round stone room on demand. Old links to a particular book still work. The thirteenth place accepts the visitor’s own book with or without WebGL.

- `library.json` provides the catalogue, cover descriptions and edition details. The site hosts the three Movement Thinking texts. The first book links to “Freire at Six” in the Living Canon. The eight volumes of *A Naturalistic Jurisprudence* link to the Press. Their cloth bindings stand in if the Press covers cannot load.
- `tools/library.html`, `assets/library.css` and `assets/shelf.js` control the shelf, listening walk, private notebook and book tools. The AI-generated illustrations show an imagined future reading court at the entrance (`assets/reading-court.webp`) and a child at his father’s shelf on the guided journey (`assets/first-shelf.webp`).
- `assets/reading-desk.js` shares the catalogue search’s local edition data. It presents one numbered paragraph at a time, links to its published source and BRF edition, and saves the reader’s position and typography in the browser.
- `tools/within-reach.json` selects one paragraph per movement. The build checks the section, movement and paragraph against the local editions. Recheck the passages and prompts after a book revision.
- `assets/library-search.js` ranks the local paragraph indexes on the reader’s device. Typed questions stay there. Results link to their source paragraphs. There is no model endpoint or private manuscript in this feature.
- The notebook uses `mtlib:` browser storage. A download includes saved passages, source links and saved notes. Clearing site data removes the notebook. Existing reading progress and the thirteenth book work across visits in the same browser.
- `books/<slug>/3d/` holds the faces and first pages used when a book is held. `*-type.webp` supplies the gilt lettering. After editing the 3D code in `tools/src/`, run `tools/bundle.sh` before rebuilding.

After running `python3 tools/build.py`, run `node tools/check_library_search.cjs` and `python3 tools/check_library.py` alongside the Blind First check. The latter uses Playwright with Chrome or an executable supplied through `--chromium`.

The 3D code uses three.js (MIT license).

## The wall that readers build

`wall/` holds stones that readers earn by doing something. A reader fills in the form, which opens a letter in their own mail to the address in `library.json` (`letters`). The site stores nothing they write. Dr. Cheteni approves each one before it is laid:

1. Save the letter as a text file and read it.
2. `python3 tools/stone.py letter.txt --approve "Dr. Freedom Cheteni"`. Add `--changed "..."` when the move changed a chapter, and that chapter will say so.
3. `python3 tools/build.py`, check, commit and push.

The build stops if a stone has no approval, holds an email address or phone number, or gives a full name for anyone under 18. To take a stone out, delete its entry from `moves.json` and build again. The five newest also open in the home page's wall. Never lay an invented one.

## Sentences that answer

Each date on the story page opens to show the record it rests on, where the Living Canon says it, and who approved that edition. `PROOF` in `tools/build.py` points to the book's own source notes and the build stops if a note has moved.

## With your eyes closed

`listen/` is the site as a walk in sound. The words are in `tools/journey.json`. The closed eye in every page's menu, and in the bar above every book, plays that page or chapter the same way: `assets/eyes.js` reads what is on the page, leaves out note numbers, stops before the Notes and goes on to the next chapter. `assets/walk.css` is its look. The browser's voice reads it until a step is given an `"audio"` file, such as a recording of Dr. Cheteni.

What the listener can do is all in `assets/eyes.js`:

- `spoken()` turns the written page into words a voice can say (Part II, Ch. 5, ¶, p.m., hashtags, capitals, year ranges). The page itself never changes. Names the device says wrongly go in `assets/names.json` as `[["Name", "how it sounds"]]`. Only Dr. Cheteni decides how a name is said.
- `CAST` gives the speakers in *Your Name Is Freedom* and quotations their own voices. Never imitate a real person, and give no voice to the spaces held for Dr. Makaziwe Mandela.
- `field()`, `listen()` and `kept()` let someone answer a page aloud. A page can say what follows an answer with `window.eyesKept(field)`, and set the scene with `window.eyesIntro`.
- W says where you are and how long is left, P lists the places to go, S changes the sounds.

Whatever a page asks, a listener must be able to finish by ear. When you add a button, a form or a drawing, walk it with your eyes closed before publishing.

## Bricks

`bricks.json` holds the live bricks in the wall, twelve at most. Each has an `id` (its link is `movementthinking.org/#brick-<id>`), a `name`, one `line`, and a door: `to` with a `go` label, a `list` of links, or `"library": true` for every free book. `wide` and `narrow` place it on large and small screens: how far left or right of center, and which course of stone. Nothing on the site announces them.

A brick for another person goes in only after they have agreed to it. Bricks are earned. They are never sold.

## Books that keep evolving

Each book in `library.json` names its living version in Claude (`artifact`). A nightly task compares it with `tools/synced.json` and runs `tools/sync.py` when it has changed.

- `"sync": "live"`: a living draft. Changes are published as they are made.
- `"sync": "approved"`: a fixed edition. The site changes only when the book carries a new approval.

`withhold` replaces a section with a note, and `stop_words` stops the update if held-back material turns up elsewhere. The sync also stops if a section disappears, the text shrinks by a fifth, or a new email address or phone number appears. The PDF and EPUB are not rebuilt by the sync.

## Editions

*Movement Thinking: The Living Canon* is the First Edition, approved through LegalAgento under the Signature Principle on December 6, 2026. It changes only when a new printing is approved.

*The Book of Being* is digital edition r1 (November 28, 2026) and asks search engines not to list it. A longer review draft, r2, waits for LegalAgento approval and is not in this repository.

*Your Name Is Freedom* is a living draft and asks search engines not to list it. Dr. Maria Armstrong's invitation letter is held back from the site, PDF and EPUB until she gives written permission. When the draft is approved, set `approved` to `true`, remove the `robots` line near the top of its `index.html`, and rebuild.

The books are drafted with AI assistance. The authors make every final choice.

## Agent Free

`assets/free.js` lets a visitor speak to any page and hear an answer. "Talk" in each menu, the third Tab stop, and F during the walk all open it. What it says about itself, its short answers, and what it will not discuss are in `tools/free.json`; every short answer must already be true and public on this site. Anything else is searched for in the published books, with the source said aloud. If nothing fits, it says so.

It never has private material to leak: do not add any. It never agrees to anything for him. The `own` answers in `tools/free.json` are in his own words: he approved all 24 on December 31, 2026. They are said exactly as written, after "Dr. Cheteni’s answer, in his own words". Add or change one only when he approves the wording. Messages open in the visitor's own mail app with "[Agent Free]" in the subject.

The live conversation runs on ElevenLabs (`assets/free-live.js`, built from `@elevenlabs/client`) and is off until `live.on` is true and `live.agent` holds the agent's id. When it cannot be reached, the built-in one takes over.

What it says about the public record is in `tools/public.json`: court decisions, articles and interviews, each with its source and date. It says what is unfavorable as plainly as what is favorable, and where a claim is only his own account it says so. Search again and update `checked` at least once a month, and the day the Ninth Circuit decides No. 26-2278. Nothing about a child or a private person goes in. Entries marked `"quiet": 1` are said when someone asks, and are not printed on the Agent Free page.

`assets/free-nav.js` moves a visitor around by voice. A page change would cut off speech and the microphone, so the next page opens in a frame underneath and the conversation goes on; closing Agent Free leaves the visitor there. It learns every page and heading from `assets/places.json`, which `tools/build.py` writes, so a new page needs no work here. "What is new" reads `tools/new.json`: `tools/sync.py` adds book changes, and anyone who changes the site by hand adds a line.

## Courts by ear

`courts/` and Agent Free tell a listener which federal circuit covers a state and how to follow it free. The courts are in `tools/courts.json`. PACER's fees are dated on the page; check them when you check the public record.

## The manifesto

`manifesto/` is Dr. Cheteni's text, published at his word on December 31, 2026. The words are in `tools/manifesto.html`, and again in `tools/manifesto.json` for Agent Free. Change both together, and only as he directs.

### Research Table

A listening-first walk in the library pairs a publicly accessible book (or its
public description) with a published JournalOS article. Each walk names the
source type, authorship or editorial context, and evidence boundary; it never
presents a proposed study as measured results. The guide is an original
editorial paraphrase rather than a new audio edition of the source.
The visitor can compare the sources, hear them through the existing accessible
listening interface, choose a question, and carry it with its public sources
to the family shelf. Only the explicit opt-in remembers the selected walk
and question on the device. The family invitation remains an editable draft;
existing family copy formats, private notes, and reading preferences are unchanged.

Sources were checked against their public publication pages on January 1, 2027.
To extend the table, edit `tools/research-walks.json` with reviewed public links
and concise evidence-aware summaries, check the family passage anchor against
the existing editions, and run `python tools/build.py`. Run
`python tools/check_research_table.py --chromium /path/to/chromium --axe /path/to/axe.min.js`
alongside the existing library, family, and experience checks.

### Visual library

The library has a silent, image-led entrance and self-paced gallery, movement
and Research Table guides. Each source is linked, the current passage can be
enlarged at the reading desk, and the original listening and text routes
remain available. No audio or camera starts with a visual guide. The seated
WebXR reading pages include visible navigation and progress.

Family invitations can carry a short signed or visual video, with a written
description or translation and optional timed WebVTT captions. Recording
requests the camera only. As with other media, a downloaded family page is
a private local copy; a text-only link excludes the video and caption file.
No sign-language translation is generated. Readers provide their own captions.

Run `python tools/check_visual_library.py --chromium /path/to/chromium
--axe /path/to/axe.min.js --video /path/to/synthetic-silent.webm`. The test
uses a simulated camera and synthetic caption file, not a real person's
recording. This supplements rather than replaces usability testing with
Deaf and hard-of-hearing readers, signers, and physical VR devices.

### ASL reading room

`/sign/` is a human-interpreted American Sign Language reading room in preparation.
Its genuine external ASL collections are linked to their originating organizations,
not represented as our translations. The first recording session includes the
welcome, five movements, three public-source research walks and family shelf;
the chapter queue covers every numbered section of the approved Living Canon.
The English recording guide is printable and downloadable. It is not an ASL
translation. Unapproved books and withheld materials stay outside the release plan.

Edit `tools/sign-plan.json` for new editorial orientation briefs, and retain
source boundaries. The build creates the printable guide, Markdown packet
and public catalogue. Once a fluent signer and independent Deaf ASL reviewer
have completed their work and publication consent is documented, add the silent
video clips to `sign/media/` and the reviewed record to `tools/sign-videos.json`.
Follow the template in the guide. The build rejects stale source fingerprints,
missing media, mismatched hashes, incomplete chapter coverage and unapproved
records. These checks cannot assess sign-language accuracy; real Deaf review
and consent are essential.

Run `python tools/check_sign_room.py --chromium /path/to/chromium --axe
/path/to/axe.min.js --video /path/to/synthetic-silent.webm`. The video test
uses only synthetic local fixtures; never add a fixture to the release manifest.

### Access for everyone

/access/ is a quiet, independent HTML entrance using system fonts and no
JavaScript, images, sound, accounts, or outside requests until a visitor chooses
a linked service. It includes the three books' chapter-by-chapter editions,
a text-only Research Table and gallery, a plain-language five-step practice,
existing downloadable formats, and a direct accessibility feedback route.
The original interactive book readers link to their corresponding quiet
section as a progressive fallback; the stable contents link works even if
scripts fail entirely. Existing book editions, media, and direct legal routes
are not replaced. Draft editions remain noindex; withheld sections are excluded.

tools/plain_reading.py renders the exact numbered source passages from the
existing books without rewriting their content. It retains headings, tables,
references, source anchors and descriptions for existing images, with explicit
links for optional image loading. Interactive inserts stay in the original
edition. Run python tools/build.py to regenerate the quiet pages after an
authorized book update. Build fails on unexpected source markup instead of
silently omitting it. Run python tools/check_absolute_access.py --chromium
/path/to/chromium --axe /path/to/axe.min.js to check every numbered source
passage, route, edition status and withheld boundary, plus no-JS navigation,
320 CSS px reflow, forced colors, text spacing and unstyled HTML.
No automated check certifies accessibility for all people; see ACCESSIBILITY.md.
