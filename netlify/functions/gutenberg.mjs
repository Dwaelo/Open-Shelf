// Search Project Gutenberg's catalogue and hand one book's text to the reader.
// Uses a mirror, not the main website, which is meant for people only.
import { gunzipSync } from 'node:zlib';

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

async function books() {
  if (!catalog) catalog = (async () => {
    const res = await fetch(`${MIRROR}/feeds/pg_catalog.csv.gz`);
    if (!res.ok) throw new Error('catalogue ' + res.status);
    let data = Buffer.from(await res.arrayBuffer());
    if (data[0] === 0x1f && data[1] === 0x8b) data = gunzipSync(data);
    const [head, ...rows] = parseCSV(data.toString('utf8'));
    const col = name => head.indexOf(name);
    const id = col('Text#'), type = col('Type'), title = col('Title'), lang = col('Language'), authors = col('Authors');
    return rows.filter(r => r[type] === 'Text' && r[title]).map(r => {
      const t = r[title].replace(/\s+/g, ' ').trim();
      return { id: Number(r[id]), title: t, author: authorName(r[authors]), language: r[lang], t: plain(t), a: plain(r[authors]) };
    });
  })().catch(e => { catalog = null; throw e; });
  return catalog;
}

const rank = q => (x, y) => (y.t === q) - (x.t === q) || (y.language === 'en') - (x.language === 'en') || x.id - y.id;

export function search(list, query) {
  const q = plain(query), words = q.split(' ').filter(Boolean);
  if (q.length < 3) return [];
  return list.filter(b => words.every(w => b.t.includes(w) || b.a.includes(w))).sort(rank(q)).slice(0, 8);
}

export function find(list, title, author) {
  const t = plain(title).replace(/^(the|a) /, ''), a = plain(author).split(' ').pop();
  if (!t) return null;
  const hits = list.filter(b => b.t.replace(/^(the|a) /, '').startsWith(t) && b.a.includes(a));
  return hits.sort(rank(plain(title)))[0] || null;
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
    if (p.has('q')) {
      const hits = search(await books(), p.get('q').slice(0, 80)).map(({ id, title, author, language }) => ({ id, title, author, language }));
      return reply(JSON.stringify(hits), 200, 'application/json', 86400);
    }
    let id = Number(p.get('id'));
    if (!id) id = find(await books(), p.get('title'), p.get('author'))?.id;
    if (!Number.isInteger(id) || id <= 0) return reply('Not found', 404, 'text/plain', 3600);
    const res = await fetch(`${MIRROR}/${id}/pg${id}.txt`);
    if (!res.ok) return reply('Not found', res.status === 404 ? 404 : 502, 'text/plain', res.status === 404 ? 3600 : 0);
    return reply(res.body, 200, 'text/plain; charset=utf-8', 2592000);
  } catch (e) {
    console.error(e);
    return reply('Gutenberg is unavailable', 502, 'text/plain', 0);
  }
};
