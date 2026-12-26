// Open Shelf: free OpenStax textbooks (Creative Commons), read inside the site.
// The reader asks for a book a few hundred kilobytes at a time, so a large textbook opens without downloading all of it.
const API = 'https://openstax.org/apps/cms/api/v2/pages/?type=books.Book&fields=title,book_state,license_name,high_resolution_pdf_url,book_subjects&limit=250';
const FILES = 'https://assets.openstax.org/';
const MAX_PART = 4 * 1024 * 1024;

export function shelfList(data) {
  return data.items
    .filter(b => b.book_state === 'live' && b.high_resolution_pdf_url?.startsWith(FILES))
    .map(b => ({
      slug: b.meta.slug,
      title: b.title,
      subjects: [...new Set((b.book_subjects || []).map(s => s.subject_name))],
      license: /NonCommercial/i.test(b.license_name) ? 'CC BY-NC-SA' : 'CC BY',
      url: b.high_resolution_pdf_url,
    }));
}

let catalog;
function books() {
  if (!catalog) catalog = fetch(API).then(async r => {
    if (!r.ok) throw new Error('catalogue ' + r.status);
    return shelfList(await r.json());
  }).catch(e => { catalog = null; throw e; });
  return catalog;
}

const reply = (body, status, type, cache) => new Response(body, {
  status,
  headers: {
    'Content-Type': type,
    'Netlify-CDN-Cache-Control': cache ? `public, durable, max-age=${cache}` : 'no-store',
    'Netlify-Vary': 'query',
  },
});
const json = (data, cache) => reply(JSON.stringify(data), 200, 'application/json', cache);

export default async req => {
  const p = new URL(req.url).searchParams;
  try {
    if (p.has('list')) return json((await books()).map(({ url, ...b }) => b), 86400);
    // only books in OpenStax's own list can be fetched
    const book = (await books()).find(b => b.slug === p.get('book'));
    if (!book) return reply('Not found', 404, 'text/plain', 3600);
    const from = Number(p.get('from') || 0), to = Number(p.get('to') || 1);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to <= from || to - from > MAX_PART)
      return reply('Bad range', 400, 'text/plain', 0);
    const res = await fetch(book.url, { headers: { Range: `bytes=${from}-${to - 1}` } });
    if (res.status !== 206) { res.body?.cancel(); return reply('Book unavailable', 502, 'text/plain', 0); }
    if (p.has('size')) {
      res.body?.cancel();
      const size = Number(res.headers.get('content-range')?.split('/')[1]);
      return size ? json({ size }, 86400) : reply('Book unavailable', 502, 'text/plain', 0);
    }
    return reply(res.body, 200, 'application/octet-stream', 2592000);
  } catch (e) {
    console.error(e);
    return reply('OpenStax is unavailable', 502, 'text/plain', 0);
  }
};
