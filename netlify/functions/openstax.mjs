// E-Library: the list of free OpenStax textbooks. The books themselves are read on openstax.org,
// so their large files never pass through this site.
const API = 'https://openstax.org/apps/cms/api/v2/pages/?type=books.Book&fields=title,book_state,license_name,high_resolution_pdf_url,book_subjects,cover_url&limit=250';
const FILES = 'https://assets.openstax.org/';

export function shelfList(data) {
  return data.items
    .filter(b => b.book_state === 'live' && b.high_resolution_pdf_url?.startsWith(FILES))
    .map(b => ({
      slug: b.meta.slug,
      title: b.title,
      subjects: [...new Set((b.book_subjects || []).map(s => s.subject_name))],
      license: /NonCommercial/i.test(b.license_name) ? 'CC BY-NC-SA' : 'CC BY',
      url: b.high_resolution_pdf_url,
      cover: b.cover_url?.startsWith(FILES) ? b.cover_url : undefined,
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
    return reply('Not found', 404, 'text/plain', 3600);
  } catch (e) {
    console.error(e);
    return reply('OpenStax is unavailable', 502, 'text/plain', 0);
  }
};
