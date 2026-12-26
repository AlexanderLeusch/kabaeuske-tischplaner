// node tools/test-verknuepfung.mjs
// Weg im Tischplaner: Teamabruf → Excel → Import → Verteilung. Nur erfundene Namen.
// Das Muster des Teamabrufs kommt aus dem Projekt kabaeuske und wird dort gegen den Buchungsdienst geprüft.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const XLSX = require('../vendor/xlsx.full.min.js');
const P = require('../js/parse.js');
const A = require('../js/allocate.js');
const { toGuests, workbook, packNote, unpackNote, splitName } = require('../js/gaesteliste.js');
const rows = JSON.parse(readFileSync(new URL('testdaten/reservierungen.json', import.meta.url), 'utf8'));
assert.equal(rows.length, 15);

// Wünsche überstehen den Weg durch das Hinweisfeld
assert.deepEqual(unpackNote(packNote({ mit: ['Gabi Roth'], nicht: ['Uwe Brandt'], bereich: 'empore', rand: true, verein: 'Club 9' }, 'Torte | Kerzen')),
  { wishes: ['mit Gabi Roth', 'nicht mit Uwe Brandt', 'Empore', 'Randplatz'], verein: 'Club 9', hint: 'Torte | Kerzen' });
assert.equal(packNote({}, 'Nur ein Hinweis'), 'Nur ein Hinweis');
assert.deepEqual(splitName('Karin von der Heide'), { vorname: 'Karin', nachname: 'von der Heide' });
assert.deepEqual(splitName('Anna Lena Becker'), { vorname: 'Anna Lena', nachname: 'Becker' });

// Gesamtliste: Übersicht und je Vorstellung ein Blatt
{
  const { seasonWorkbook, bookedAt, SEASON_COLUMNS } = require('../js/gaesteliste.js');
  assert.deepEqual(bookedAt(Date.parse('2026-12-22T21:39:00Z') / 1000), { day: '22.12.2026', clock: '22:39' });
  assert.deepEqual(bookedAt(undefined), { day: '', clock: '' });
  const shows = [
    { key: '2026-10-10', date: 'Sa., 10.10.2026', time: '20:00 Uhr', name: '', rows },
    { key: '2026-10-11', date: 'So., 11.10.2026', time: '17:00 Uhr', name: '', rows: [] }
  ];
  const wb = XLSX.read(XLSX.write(seasonWorkbook(shows, XLSX, new Date(), 12), { type: 'buffer', bookType: 'xlsx' }));
  assert.deepEqual(wb.SheetNames, ['Übersicht', 'Sa 10.10.', 'So 11.10.']);
  const sheet = name => XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1 });
  const list = sheet('Sa 10.10.');
  assert.deepEqual(list[0], SEASON_COLUMNS);
  assert.equal(list.length, 16);
  assert.deepEqual([list.find(l => l[4] === 'Jan Feld')[5], ...list.find(l => l[4] === 'Nora Feld').slice(5, 9)], ['Empore 3', 'Empore 3', undefined, undefined, 'Lea Sommer']);
  const mia = list.find(l => l[4] === 'Mia Becker');
  assert.deepEqual([mia[2], mia[3], mia[5], mia[13]], ['Petra Becker', 3, '', 12]);
  assert.match(mia[0] + ' ' + mia[1], /^\d\d\.\d\d\.\d{4} \d\d:\d\d$/);
  const rosa = list.find(l => l[4] === 'Rosa Klein');
  assert.deepEqual(rosa.slice(5, 8), ['Empore 2', 12, 3]);
  assert.equal(list.filter(l => l[11] === 'Kegelclub Alle Neune').length, 1);
  assert.equal(sheet('So 11.10.').length, 1);
  assert.deepEqual(sheet('Übersicht').at(-1), ['Gesamt', '', '', 8, 15, 2, 13, 257, 180]);
}

// Excel schreiben und mit dem Import des Tischplaners wieder einlesen
const file = XLSX.write(workbook(rows, 'Sa., 10.10.2026', P.defaultTables(), XLSX), { type: 'buffer', bookType: 'xlsx' });
const data = P.readWorkbook(XLSX.read(file), XLSX);
assert.deepEqual(data.warnings, []);
assert.equal(data.tablesFromFile, true);
const pick = g => [g.vorname, g.nachname, g.gruppe, g.praef, g.bemerkung, g.bereich];
assert.deepEqual(data.guests.map(pick), toGuests(rows).map(pick));

const at = (name, list = data.guests) => list.findIndex(g => `${g.vorname} ${g.nachname}` === name);
assert.equal(data.guests[at('Anna Becker')].bemerkung, 'Reserviert von Petra Becker · Geburtstag');
assert.equal(data.guests[at('Paul Becker')].praef + data.guests[at('Paul Becker')].bemerkung, '');
const prefs = P.analyze(data.guests);
assert.deepEqual(prefs.flatMap(p => p.warnings), []);
const names = refs => refs.flatMap(t => t.ids.map(i => `${data.guests[i].vorname} ${data.guests[i].nachname}`));
assert.ok(names(prefs[at('Anna Becker')].together).includes('Gabi Roth'));
assert.ok(names(prefs[at('Gabi Roth')].avoid).includes('Uwe Brandt'));
assert.ok(names(prefs[at('Ole Winter')].together).includes('Karin von der Heide'));
assert.ok(names(prefs[at('Ole Winter')].together).includes('Lea Sommer'), 'gleicher Verein');
assert.deepEqual([data.guests[at('Rosa Klein')].festTisch, data.guests[at('Rosa Klein')].festPlatz], [12, 3]);

const { assign } = await A.allocate(data.guests, prefs, data.tables, { pins: data.pins, seed: 1 });
const table = name => assign[data.guests[at(name)].id];
assert.equal(table('Rosa Klein'), 't12');
assert.equal(table('Emil Klein'), 't12');
assert.equal(table('Anna Becker'), table('Gabi Roth'));
assert.equal(table('Anna Becker'), table('Mia Becker'));
assert.notEqual(table('Gabi Roth'), table('Uwe Brandt'));
assert.equal(table('Ole Winter'), table('Lea Sommer'));
// Der gewählte Bereich gilt für die ganze Gruppe und geht vor dem Wunsch nach Tischnachbarn
for (const name of ['Nora Feld', 'Jan Feld']) assert.equal(data.tables.find(t => t.id === table(name)).bereich, 'Empore 3');
assert.equal(data.guests[at('Nora Feld')].praef, 'mit Lea Sommer');
assert.ok(data.tables.find(t => t.id === table('Karin von der Heide')).tags.includes('barrierefrei'));

// Ausverkaufter Saal, alle mit gewähltem Bereich: niemand sitzt woanders, kein Tisch ist überbelegt
await Promise.all([1, 2, 3].map(async seed => {
  const sizes = [[4, 4, 4, 4, 4, 4, 4], [8, 8, 8, 4], [3, 5, 2, 6, 10, 1, 1], [10, 10, 10, 6, 4], [2, 2, 3, 5, 6, 8, 9, 5]];
  const full = [['Empore 2', sizes[seed - 1]], ['Empore 3', sizes[seed % 3]], ['Parkett', sizes[3]], ['Empore 1', sizes[4]]];
  const crowd = [];
  full.forEach(([zone, groups]) => groups.forEach((n, k) => { for (let i = 0; i < n; i++) crowd.push({ name: 'Gast' + crowd.length + ' Haus' + zone.length + zone.at(-1) + k, booker: '', seat: null, group: zone + k, note: packNote({ zone }) }); }));
  assert.equal(crowd.length, 136);
  const people = toGuests(crowd).map((g, i) => ({ ...g, id: 'x' + i }));
  const prefs = P.analyze(people), tables = P.defaultTables();
  const plan = await A.allocate(people, prefs, tables, { seed });
  const result = A.evaluate(people, prefs, tables, plan.assign);
  assert.deepEqual([result.overfull, result.conflicts, result.zonePct, result.unplaced], [[], 0, 100, 0]);
}));

// Doppelte oder unbekannte feste Plätze blockieren den Import nicht
const broken = workbook(rows, 'Test', P.defaultTables(), XLSX);
const sheet = broken.Sheets['Gäste'];
const klein = data.guests.map((g, i) => [g, i]).filter(([g]) => g.nachname === 'Klein').map(([, i]) => i + 2);
sheet['H' + klein[1]].v = 3;
const again = P.readWorkbook(broken, XLSX);
assert.equal(again.warnings.length, 1);
assert.equal(Object.keys(again.pins).length, 1);
console.log('Teamabruf, Excel-Export, Import und Verteilung geprüft.');
