// new-site.mjs - copies the starter into a new folder.   node scripts/new-site.mjs ../my-site
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const from = path.join(path.dirname(fileURLToPath(import.meta.url)), '../starter'),
  to = process.argv[2] && path.resolve(process.argv[2]);
if (!to) {
  console.error('Where should the site go?  node scripts/new-site.mjs ../my-site');
  process.exit(1);
}
if (fs.existsSync(to) && fs.readdirSync(to).length) {
  console.error(`${to} is not empty. Choose a new folder, nothing was changed.`);
  process.exit(1);
}
const skip = new Set(['node_modules', 'dist', 'shots']);
fs.cpSync(from, to, { recursive: true, filter: (f) => !skip.has(path.basename(f)) });
const file = path.join(to, 'package.json'),
  pack = JSON.parse(fs.readFileSync(file, 'utf8'));
pack.name =
  path
    .basename(to)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'my-site';
fs.writeFileSync(file, JSON.stringify(pack, null, 2) + '\n');
fs.writeFileSync(
  path.join(to, 'NOTICE.md'),
  '# Files in this site that somebody else made\n\nWrite down every model, picture, font or sound you add: name, maker, link, licence.\n\n| File | Maker | Link | Licence |\n| --- | --- | --- | --- |\n| Jost (font) | The Jost Project Authors | https://fonts.google.com/specimen/Jost | SIL Open Font License 1.1 |\n| three.js | three.js authors | https://threejs.org | MIT |\n',
);
console.log(
  `Ready. Go on with:\n\n  cd "${to}"\n  npm install\n  npm run look      pictures of every stop in shots/\n  npm run dev       the site in your browser`,
);
