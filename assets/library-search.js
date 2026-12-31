/* Ask the Library. Fetch only local indexes. Questions and ranking stay on the device. */
(function () {
  "use strict";
  const local = new Set(["the-living-canon", "the-book-of-being", "your-name-is-freedom"]);
  const cache = new Map();
  const stop = new Set(("a an the and to of for from as or be is are was were been am i my myself you your " +
    "he him his her she it its our we us they their them this that these those how why when where which " +
    "who what whose about with at on in by up do did does has have had can could should would will may " +
    "please tell me show find explain describe define say says said mean means meaning know more give " +
    "according there any some example examples dr author authors").split(" "));
  const variants = new Map();
  for (const group of ["child children kid kids", "father fathers dad dads", "mother mothers mom moms",
    "library libraries shelf shelves", "person people", "write writes wrote written writing",
    "teach taught teaching", "think thinks thinking thought", "draw draws drawn drew drawing drawings",
    "judge judges judging judgment judgement", "sign signs signing signed signature signatures",
    "understand understands understood understanding", "keep keeps keeping kept",
    "begin starts start began begun begins beginning", "first 1st", "five 5", "six 6", "listen listening hear heard"]) {
    const names = group.split(" ");
    for (const name of names) variants.set(name, names[0]);
  }
  function plain(s) {
    return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
      .replace(/['’]s\b/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }
  function tokens(s) {
    return s.replace(/\bartificial intelligence\b/g, "ai").split(" ").map(w => {
      if (variants.has(w)) return variants.get(w);
      if (w.length < 4) return w;
      return w.replace(/ies$/, "y").replace(/(ch|sh|x|ss)es$/, "$1")
        .replace(/([^siu])s$/, "$1").replace(/^(.{3,}?)(ing|ed)$/, "$1").replace(/e$/, "");
    });
  }

  const movements = tokens("soul brain heart muscles nerves");

  // The five illustrated part-openers in Your Name Is Freedom each present one
  // passage on the section page itself. Its reader exposes a section anchor there.
  window.libraryPassageUrl = ({slug, id, n}) => {
    const sectionPage = slug === "your-name-is-freedom" && /^part[1-5]$/.test(id);
    return "../books/" + slug + "/#" + id + (sectionPage ? "" : "-p" + n);
  };
  const texts = new Map();
  window.librarySections = function (slug) {
    if (!local.has(slug)) return Promise.reject(new Error("Unknown edition"));
    if (!texts.has(slug)) {
      const pending = fetch("../assets/search/" + slug + ".json", {cache: "no-cache"})
        .then(r => {
          if (!r.ok) throw new Error("Book index unavailable");
          return r.json();
        }).catch(error => { texts.delete(slug); throw error; });
      texts.set(slug, pending);
    }
    return texts.get(slug);
  };

  function index(slug) {
    if (!cache.has(slug)) {
      const pending = window.librarySections(slug).then(sections => {
          const docs = [], counts = new Map();
          for (const [id, label, paras] of sections) {
            if (slug === "your-name-is-freedom" && id === "invitation") continue;
            const heading = tokens(plain(label));
            for (const [n, text] of paras) {
              if (/https?:\/\/|\bISBN\b/.test(text) || !text.trim()) continue;
              const key = plain(text), words = tokens(key);
              for (const w of new Set(words)) counts.set(w, (counts.get(w) || 0) + 1);
              docs.push({passage: {slug, id, n, label, text}, key, words, heading});
            }
          }
          return {docs, counts};
        }).catch(error => { cache.delete(slug); throw error; });
      cache.set(slug, pending);
    }
    return cache.get(slug);
  }

  // Walk the matching tokens to find the narrowest span covering all hits.
  function score(doc, terms, phrase, sequence, wording) {
    const {words, heading, key, passage} = doc;
    if (phrase.some(p => !(" " + key + " ").includes(" " + p + " "))) return 0;
    const hits = terms.map(t => words.indexOf(t.word));
    if (hits.some((pos, i) => pos < 0 && terms[i].required)) return 0;
    const matched = hits.filter(i => i >= 0).length;
    if (matched < Math.ceil(terms.length * .7)) return 0;
    let weight = 0, span = words.length;
    for (const [i, term] of terms.entries()) {
      if (hits[i] < 0) continue;
      weight += term.weight * (heading.includes(term.word) ? 1.3 : 1);
    }
    const first = hits[0];
    const ordered = terms.length > 1 && (" " + words.join(" ") + " ").includes(sequence);
    const leading = first >= 0 && first <= 2 && terms.every((t, i) => words[first + i] === t.word);
    const next = words[first + terms.length];
    const topic = leading && (first === 0 || words[0] === "the" || words[0] === "a");
    while (true) {
      const positions = hits.filter(i => i >= 0);
      const left = Math.min(...positions), right = Math.max(...positions);
      span = Math.min(span, right - left + 1);
      if (span === matched) break;
      const i = hits.indexOf(left);
      hits[i] = words.indexOf(terms[i].word, left + 1);
      if (hits[i] < 0) break;
    }
    const clarity = words.length < 9 || /[?？]$/.test(passage.text.trim()) ? .55 : 1;
    const proximity = matched > 1 ? 1 + .75 * matched / span : 1;
    const direct = leading && ["is", "are", "born", "mean", "begin"].includes(next) ? 2.2 : topic ? 1.6 : 1;
    const entry = topic && /[.:]/.test(passage.text.split(" ")[terms.length - 1]);
    const definition = !entry ? 1 : /glossary/i.test(passage.label) ? 1.45 : 1.2;
    const five = sequence.includes(" five movement ") && movements.every(w => words.includes(w));
    const focus = 1 / (1 + Math.max(0, words.length - 60) / 230);
    // Preserve useful phrasing even when a question contains mostly stop words.
    const literal = wording && (" " + key + " ").includes(wording);
    return weight * proximity * (literal ? 2 : ordered ? 1.35 : 1) * clarity * direct * definition * focus * (five ? 2.4 : 1);
  }

  window.searchShelf = async function (question, slugs) {
    const query = question.trim().slice(0, 500);
    const phrase = [...query.matchAll(/["“]([^"”]+)["”]/g)].map(m => plain(m[1])).filter(Boolean);
    const raw = plain(query).replace(/\bcome from$/, "").trim();
    const parts = raw.split(" ");
    const words = parts.filter(w => w && !stop.has(w));
    if (!words.length && !phrase.length) return [];
    const wanted = [...new Set(tokens(words.length ? words.join(" ") : phrase.join(" ")))];
    if (wanted.length > 24) return [];
    const names = [...new Set(slugs)].filter(s => local.has(s));
    const indexes = await Promise.all(names.map(index));
    const docs = indexes.flatMap(i => i.docs);
    const terms = wanted.map(word => {
      const count = indexes.reduce((n, i) => n + (i.counts.get(word) || 0), 0);
      return {word, weight: Math.log(1 + docs.length / (1 + count)), required: count <= docs.length * .005};
    });
    const sequence = " " + wanted.join(" ") + " ";
    const tail = raw.match(/\bto be .+$/)?.[0];
    const fragment = tail || (words.length > 1 && parts.slice(parts.indexOf(words[0])).join(" "));
    const wording = fragment ? " " + fragment + " " : "";
    const candidates = new Map();
    for (const doc of docs) {
      const rank = score(doc, terms, phrase, sequence, wording);
      if (rank > (candidates.get(doc.key)?.rank || 0)) candidates.set(doc.key, {passage: doc.passage, rank});
    }
    // Surface a second perspective when passages are similarly relevant.
    const pool = [...candidates.values()], results = [];
    while (pool.length && results.length < 6) {
      pool.sort((a, b) => b.rank - a.rank);
      const best = pool.shift().passage;
      results.push(best);
      for (const item of pool) {
        if (item.passage.slug === best.slug) item.rank *= item.passage.id === best.id ? .68 : .9;
      }
    }
    return results;
  };
})();
