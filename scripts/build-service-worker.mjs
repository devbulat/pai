import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const sw = await readFile(new URL('sw.js', import.meta.url), 'utf8');
const paths = (await readdir(dist, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile())
  .map(entry => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .filter(path => path !== 'sw.js')
  .sort();

const hash = createHash('sha256').update(sw);
for (const path of paths) {
  hash.update(path).update(await readFile(join(dist, path)));
}

const worker = sw.replace('__PAI_CACHE_VERSION__', hash.digest('hex').slice(0, 16))
  .replace('/* precache files */ []', JSON.stringify(paths));
await writeFile(join(dist, 'sw.js'), worker);
