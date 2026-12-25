// serve.mjs - opens the train on your computer.   node serve.mjs   then go to http://localhost:5180
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'site'),
  port = +(process.argv[2] || 5180);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};
function find(url) {
  try {
    const name = decodeURIComponent(url.split(/[?#]/)[0]),
      file = path.join(root, name.endsWith('/') ? name + 'index.html' : name);
    return file.startsWith(root + path.sep) && fs.statSync(file).isFile() ? file : null; // nothing outside of site/
  } catch {
    return null; // no such file, or an address that makes no sense
  }
}
http
  .createServer((q, r) => {
    const file = find(q.url);
    if (!file) return r.writeHead(404).end('not found');
    r.writeHead(200, {
      'content-type': types[path.extname(file)] || 'application/octet-stream',
      'content-length': fs.statSync(file).size,
    });
    fs.createReadStream(file).pipe(r);
  })
  .listen(port, '127.0.0.1', () => console.log(`KOHSAR is running: http://localhost:${port}   (stop with Ctrl+C)`));
