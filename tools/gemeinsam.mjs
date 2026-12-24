// Reservierung und Tischplaner sind getrennte Projekte und nutzen einige Dateien gemeinsam.
// Jedes Projekt hat eine eigene Kopie. Dieses Skript vergleicht sie mit dem Nachbarprojekt im Ordner daneben.
//   node tools/gemeinsam.mjs                 nur vergleichen
//   node tools/gemeinsam.mjs --uebernehmen   abweichende Dateien von dort holen (überschreibt die eigenen)
import { cpSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PROJEKTE = ['kabaeuske', 'kabaeuske-tischplaner'];
const other = join(here, '..', PROJEKTE.find(name => name !== basename(here)));
const files = [
  ...['booking', 'guide', 'room', 'style', 'theater'].map(n => 'css/' + n + '.css'),
  ...['auditorium', 'furniture', 'gaesteliste', 'hall', 'parse', 'season', 'stage', 'viewer'].map(n => 'js/' + n + '.js'),
  ...['buehne.webp', 'kabaeuske.png', 'zuschauerraum.png'].map(n => 'images/' + n),
  ...readdirSync(join(here, 'fonts')).map(n => 'fonts/' + n),
  'vendor/three.module.min.js', 'vendor/three.LICENSE.txt',
  'tools/gemeinsam.mjs', 'tools/testdaten/reservierungen.json'
];
if (!existsSync(join(other, 'index.html'))) {
  console.log('Nachbarprojekt nicht gefunden: ' + other + '. Abgleich übersprungen.');
  process.exit(0);
}
// Zeilenenden zählen nicht als Unterschied.
const read = file => existsSync(file) ? readFileSync(file).toString('latin1').replace(/\r\n/g, '\n') : null;
const changed = files.filter(f => read(join(here, f)) !== read(join(other, f)));
if (process.argv.includes('--uebernehmen')) {
  for (const f of changed) if (existsSync(join(other, f))) { cpSync(join(other, f), join(here, f)); console.log('Übernommen: ' + f); }
} else if (changed.length) {
  console.error('Unterschied zum Nachbarprojekt:\n  ' + changed.join('\n  ') + '\nDie neuere Fassung in das andere Projekt übernehmen.');
  process.exitCode = 1;
}
if (!process.exitCode) console.log(files.length + ' gemeinsame Dateien geprüft.');
