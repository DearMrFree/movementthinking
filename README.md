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

## Add a book

1. Put the book's site in `books/<slug>/`, with `index.html`, its data file (`book.json` or `book.js`), a PDF, an EPUB and `cover-shelf.jpg` (720 × 1080).
2. In its `index.html`, add this straight after `<body>`:
   `<script src="../../assets/bar.js" data-book="<slug>"></script>`
3. Copy an entry in `library.json` and change the details. `pages` sets how thick the book looks on the shelf. Set `approved` to `true` only once LegalAgento has approved the edition.
4. Run `python3 tools/build.py`, check the pages, then commit and push.

The home page, the Books menu in every book, search and the five movements pick up the new book from there.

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
