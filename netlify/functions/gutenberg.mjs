// Search Project Gutenberg's catalogue and hand one book's text to the reader.
// Uses a mirror, not the main website, which is meant for people only.
import { gunzipSync } from 'node:zlib';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const MIRROR = 'https://gutenberg.pglaf.org/cache/epub';
let catalog = null;

const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function parseCSV(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// "Austen, Jane, 1775-1817; Someone, Else" -> "Jane Austen"
export function authorName(field) {
  const parts = String(field || '').split(';')[0].replace(/\[[^\]]*\]/g, '').split(',').map(s => s.trim()).filter(s => s && !/\d|^BCE?$/.test(s));
  return parts.length > 1 ? `${parts[1].replace(/\s*\(.*?\)/, '')} ${parts[0]}` : parts[0] || 'Unknown author';
}

// keep only what search needs: [id, title, authors, language]
export function trim(csv) {
  const [head, ...rows] = parseCSV(csv);
  const col = name => head.indexOf(name);
  const id = col('Text#'), type = col('Type'), title = col('Title'), lang = col('Language'), authors = col('Authors');
  return rows.filter(r => r[type] === 'Text' && r[title]).map(r => [Number(r[id]), r[title].replace(/\s+/g, ' ').trim(), r[authors], r[lang]]);
}

export async function download() {
  let last;
  for (const url of ['https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv.gz', `${MIRROR}/feeds/pg_catalog.csv.gz`]) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(url.includes('www.') ? 12000 : 90000) });
      if (!res.ok) throw new Error(url + ' ' + res.status);
      let data = Buffer.from(await res.arrayBuffer());
      if (data[0] === 0x1f && data[1] === 0x8b) data = gunzipSync(data);
      return trim(data.toString('utf8'));
    } catch (e) { last = e; console.warn(String(e)); }
  }
  throw last;
}

// the copy saved while the site was built; downloading during a visit is too slow
function saved() {
  for (const file of [resolve('netlify/functions/catalog.json.gz'), resolve('catalog.json.gz')]) {
    if (existsSync(file)) return JSON.parse(gunzipSync(readFileSync(file)));
  }
  return null;
}

async function books() {
  if (!catalog) catalog = (async () => (saved() || await download()).map(([id, title, authors, language]) =>
    ({ id, title, author: authorName(authors), language, t: plain(title), a: plain(authors), first: plain(authors.split(';')[0]) })))()
    .catch(e => { catalog = null; throw e; });
  return catalog;
}

const rank = q => (x, y) => (y.t === q) - (x.t === q) || (y.language === 'en') - (x.language === 'en') || x.id - y.id;

export function search(list, query) {
  const q = plain(query), words = q.split(' ').filter(Boolean);
  if (q.length < 3) return [];
  return list.filter(b => words.every(w => b.t.includes(w) || b.a.includes(w))).sort(rank(q)).slice(0, 8);
}

// every word must start a word in the title or the author's name
export function lookup(list, query) {
  const words = plain(query).split(' ').filter(Boolean);
  if (words.join(' ').length < 3) return { titles: [], authors: [] };
  const has = (text, w) => (' ' + text).includes(' ' + w);
  const order = rank(words.join(' '));
  let titles = list.filter(b => words.every(w => has(b.t, w) || has(b.a, w)) && words.some(w => has(b.t, w)));
  const authors = list.filter(b => words.every(w => has(b.a, w)));
  // one misspelt word should not hide a book
  if (!titles.length && !authors.length && words.length > 2)
    titles = list.filter(b => words.filter(w => has(b.t, w) || has(b.a, w)).length >= words.length - 1 && words.some(w => has(b.t, w)));
  const out = rows => rows.sort(order).map(({ id, title, author, language }) => ({ id, title, author, language }));
  return { titles: out(titles).slice(0, 16), authors: out(authors).slice(0, 40) };
}

export function find(list, title, author) {
  const t = plain(title).replace(/^(the|a) /, ''), a = plain(author).split(' ').pop();
  if (!t) return null;
  const hits = list.filter(b => b.t.replace(/^(the|a) /, '').startsWith(t) && b.a.includes(a));
  // the book by this author comes before adaptations that only credit them second
  const own = b => b.first.includes(a), order = rank(plain(title));
  return hits.sort((x, y) => own(y) - own(x) || order(x, y))[0] || null;
}

// the titles standing in one section of the library, English first and oldest catalogue numbers first
export function shelf(list, letter) {
  const first = b => b.t.replace(/^(the|a|an) /, '').match(/[a-z]/)?.[0];
  return list.filter(b => first(b) === letter)
    .sort((x, y) => (y.language === 'en') - (x.language === 'en') || x.id - y.id)
    .slice(0, 1200)
    .map(b => [b.id, b.title.slice(0, 120), b.author, b.language]);
}

const reply = (body, status, type, cache) => new Response(body, {
  status,
  headers: {
    'Content-Type': type,
    'Netlify-CDN-Cache-Control': cache ? `public, durable, max-age=${cache}` : 'no-store',
    'Netlify-Vary': 'query',
  },
});

export default async req => {
  const p = new URL(req.url).searchParams;
  try {
    if (p.has('shelf')) {
      const letter = p.get('shelf').toLowerCase();
      if (!/^[a-z]$/.test(letter)) return reply('Not found', 404, 'text/plain', 3600);
      return reply(JSON.stringify(shelf(await books(), letter)), 200, 'application/json', 86400);
    }
    if (p.has('find')) {
      return reply(JSON.stringify(lookup(await books(), p.get('find').slice(0, 80))), 200, 'application/json', 86400);
    }
    if (p.has('q')) {
      const hits = search(await books(), p.get('q').slice(0, 80)).map(({ id, title, author, language }) => ({ id, title, author, language }));
      return reply(JSON.stringify(hits), 200, 'application/json', 86400);
    }
    let id = Number(p.get('id'));
    if (!id) id = find(await books(), p.get('title'), p.get('author'))?.id;
    if (!Number.isInteger(id) || id <= 0) return reply('Not found', 404, 'text/plain', 3600);
    // the formatted copy keeps headings, bold and italics; plain text is the fallback
    if (p.get('format') === 'html') {
      const rich = await fetch(`${MIRROR}/${id}/pg${id}-images.html`);
      if (rich.ok) return reply(rich.body, 200, 'text/html; charset=utf-8', 2592000);
    }
    const res = await fetch(`${MIRROR}/${id}/pg${id}.txt`);
    if (!res.ok) return reply('Not found', res.status === 404 ? 404 : 502, 'text/plain', res.status === 404 ? 3600 : 0);
    return reply(res.body, 200, 'text/plain; charset=utf-8', 2592000);
  } catch (e) {
    console.error(e);
    return reply('Gutenberg is unavailable', 502, 'text/plain', 0);
  }
};
