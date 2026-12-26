// Runs when Netlify builds the site: saves a small copy of Gutenberg's catalogue for search.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { download } from '../netlify/functions/gutenberg.mjs';

try {
  const list = await download();
  writeFileSync('netlify/functions/catalog.json.gz', gzipSync(JSON.stringify(list)));
  console.log(`Saved ${list.length} Gutenberg books for search.`);
} catch (e) {
  console.warn('Could not save the Gutenberg catalogue; the rest of the site is fine.', e);
}
process.exit(0);
