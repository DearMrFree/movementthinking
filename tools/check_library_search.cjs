const assert = require('node:assert/strict');
const books = require('../library.json').books.map(b=>b.slug);
const calls = [];
let fail = true;
global.window = global;
global.fetch = async url => {
  calls.push(url);
  if (fail) {fail=false; return {ok:false};}
  return {ok:true, json:()=>require(url)};
};
require('../assets/library-search.js');
const lookup = q => searchShelf(q,books);
(async () => {
  assert.equal(calls.length,0);
  assert.deepEqual(await lookup('how did she?'),[]);
  assert.deepEqual(await searchShelf('soul',['../../secret','https://example.net/','__proto__']),[]);
  assert.equal(calls.length,0);
  await assert.rejects(searchShelf('Freire',books.slice(0,1)));
  assert.equal(calls.length,1);
  const [first, five, meaning] = await Promise.all(['What was the first book?', 'What are the five movements?', 'What is Movement Thinking?'].map(lookup));
  assert.deepEqual(calls,[books[0],...books].map(b=>'../assets/search/'+b+'.json'));
  assert.match(first[0].text,/Freire/);
  assert.match(five[0].text,/Soul.+Brain.+Heart.+Muscles.+Nerves/i);
  assert.match(meaning[0].text,/moved before we think/i);
  assert.equal((await lookup('Who was Paulo Freire?'))[0].n,12);
  assert.match((await lookup('What was in my dad’s library?'))[0].text,/Freire/);
  assert.match((await lookup('How can I keep my word?'))[1].text,/keep your word/);
  assert.equal((await lookup('What are the 5 movements of Movement Thinking?'))[0].id,'ch12');
  const phrase=await lookup('“we are moved before we think”');
  assert(phrase.length>0 && phrase.every(r=>/we are moved before we think/i.test(r.text)));
  assert.deepEqual(await lookup('trust and children in the x327unicorn workshop'),[]);
  assert.deepEqual(await lookup('“trust freedom”'),[]);
  assert.deepEqual(await searchShelf('Freire',[books[1]]),[]);
  const rows = await lookup('Freire at six');
  assert(rows.length<=6 && new Set(rows.map(r=>r.slug)).size>=2);
  const all = await Promise.all(['children','trust','Ubuntu','integrity','AI','Freedom','children trust','school','Heart','Dr. Maria Armstrong','the invitation'].map(lookup));
  for (const r of [first,five,meaning,phrase,rows,...all]) {
    assert(r.length<=6);
    assert.equal(r.length,new Set(r.map(p=>p.text.toLowerCase())).size);
    for(const {slug,id,label,n,text} of r) {
      assert(id!=='invitation');
      const s = require('../assets/search/'+slug+'.json').find(s=>s[0]===id);
      assert.equal(s[1],label);
      assert.equal(s[2].find(([k])=>k===n)[1],text);
    }
  }
  assert.equal(calls.length,4);
  console.log('Passed lazy fetch, error retry, concurrent index reuse, slug safety, filtering, phrase matching, ordering, variants, isolation, deduplication and source text checks.');
})()
