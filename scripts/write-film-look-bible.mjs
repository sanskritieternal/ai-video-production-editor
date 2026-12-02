// Writes docs/FILM_LOOK_BIBLE.md from the film look library (APP-150, part 7).
//   node scripts/write-film-look-bible.mjs
// Run it again after any change to src/data/filmLookData.ts or the film look rules; a test fails while the file is out of date.
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { renderFilmLookBible } = await import(pathToFileURL(resolve(root, 'src', 'services', 'filmLookBible.ts')).href);
const text = renderFilmLookBible();
writeFileSync(resolve(root, 'docs', 'FILM_LOOK_BIBLE.md'), text, 'utf8');
console.log(`docs/FILM_LOOK_BIBLE.md written (${text.split('\n').length} lines)`);
