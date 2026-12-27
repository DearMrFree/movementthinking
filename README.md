# Movement Thinking: the library

The website at https://movementthinking.org. It holds the Movement Thinking books of Dr. Freedom Cheteni, each readable in full.

| Folder or file | What it is |
|---|---|
| `library.json` | The catalog. One entry for each book |
| `books/<slug>/` | One book: its own page, data, covers, PDF and EPUB |
| `tools/build.py` | Rebuilds the home page, search, movement map and sitemap |
| `tools/home.html` | The home page's design and wording |
| `assets/bar.js` | The bar above every book that links the library together |

`index.html`, `sitemap.xml`, `assets/books.json` and `assets/search/` are generated. Edit the sources, not these.

## Add a book

1. Put the book's site in `books/<slug>/`, with `index.html`, its data file (`book.json` or `book.js`), a PDF, an EPUB and `cover-shelf.jpg` (720 × 1080).
2. In its `index.html`, add this straight after `<body>`:
   `<script src="../../assets/bar.js" data-book="<slug>"></script>`
3. Copy an entry in `library.json` and change the details. Set `approved` to `true` only once LegalAgento has approved the edition.
4. Run `python3 tools/build.py`, check the pages, then commit and push.

The home page, the Books menu in every book, search and the five movements pick up the new book from there.

## Editions

*Movement Thinking: The Living Canon* is the First Edition, approved through LegalAgento under the Signature Principle on December 6, 2026. It changes only when a new printing is approved.

*Your Name Is Freedom* is a living draft and asks search engines not to list it. Dr. Maria Armstrong's invitation letter is held back from the site, PDF and EPUB until she gives written permission. When the draft is approved, set `approved` to `true`, remove the `robots` line near the top of its `index.html`, and rebuild.

The books are drafted with AI assistance. The authors make every final choice.
