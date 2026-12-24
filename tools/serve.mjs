// Kleiner lokaler Webserver zum Testen:  node tools/serve.mjs  →  http://localhost:5173
// Mit --test liefert er für den 10.10.2026 die Reservierungen aus tools/testdaten (Masterschlüssel: test).
// Den ganzen Weg ab der Buchung prüft der Server im Projekt kabaeuske.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.mjs':'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.pdf': 'application/pdf', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' };
const port = +process.env.PORT || 5173;
const test = process.argv.includes('--test');
function testBackend(req, res) {
  const allowed = req.headers['x-booking-key'] === 'test';
  const rows = new URL(req.url, 'http://x').searchParams.get('show') === '2026-10-10' ? fs.readFileSync(path.join(root, 'tools/testdaten/reservierungen.json')) : '[]';
  res.writeHead(allowed ? 200 : 403, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(allowed ? rows : '{}');
}
http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
  catch { res.writeHead(400); return res.end(); }
  if (test && p === '/admin') return testBackend(req, res);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, path.normalize(p));
  const parts = path.relative(root,f).split(path.sep);
  if (!f.startsWith(root) || parts.some(part => part.startsWith('.') || /^(node_modules|Buchungsverwaltung\.local\.txt)$/i.test(part))) {
    res.writeHead(403); return res.end();
  }
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Nicht gefunden'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    // Im Testbetrieb fragt die Seite den lokalen Dienst.
    if (test && p === '/js/season.js') data = data.toString().replace(/https:\/\/[^']+/, '');
    res.end(data);
  });
}).listen(port, 'localhost', () => console.log(`Tischplaner läuft auf http://localhost:${port}`));
