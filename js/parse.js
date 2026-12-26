/*
 * Kabäuske Tischplaner – Einlesen der Excel-Datei und Auswerten der Präferenzen.
 * Läuft im Browser (window.KabParse) und in Node (require) für Tests.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KabParse = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Hilfsfunktionen ---------- */

  function norm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let prev = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  /* ---------- Merkmale / Bereiche ---------- */

  // Gleiches Vokabular für Gäste-Wünsche und Tisch-Merkmale.
  const ZONES = [
    { tag: 'barrierefrei', label: 'barrierefrei', icon: '♿',
      re: /barrierefrei|barriere|rollstuhl|rollator|gehhilfe|gehbehinder|krueck|ebenerdig|keine (stufen|treppen)|ohne (stufen|treppen)|treppen? schlecht|kann keine treppe/ },
    { tag: 'vorne', label: 'vorne / bühnennah', icon: '🎭',
      re: /\bvorne?\b|vordere|buehne|erste reihe|1 reihe|nah dran/ },
    { tag: 'empore', label: 'Empore', icon: '⬆',
      re: /empore|erhoeht|\boben\b|erhoben/ },
    { tag: 'hinten', label: 'hinten', icon: '⬇',
      re: /hinten|hintere|letzte reihe|ruhige?r? (platz|ecke)/ },
    { tag: 'rand', label: 'Randplatz / Gang', icon: '↔',
      re: /\brand\b|randplatz|\bgang\b|aussen|ausgang|toilette|beine ausstrecken/ },
  ];
  const ZONE_BY_TAG = Object.fromEntries(ZONES.map(z => [z.tag, z]));

  function parseTags(text) {
    const n = norm(text);
    const tags = [];
    for (const z of ZONES) if (z.re.test(n) || n.split(' ').includes(z.tag)) tags.push(z.tag);
    return tags;
  }

  /* ---------- Namens-Index ---------- */

  function buildIndex(guests) {
    const byFull = new Map(), byLast = new Map(), byFirst = new Map(), byGroup = new Map();
    const push = (m, k, v) => { if (!k) return; if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
    guests.forEach((g, i) => {
      const v = norm(g.vorname), n = norm(g.nachname);
      push(byFull, (v + ' ' + n).trim(), i);
      push(byFull, (n + ' ' + v).trim(), i);
      push(byLast, n, i);
      push(byFirst, v, i);
      if (g.gruppe) push(byGroup, norm(g.gruppe), i);
    });
    // Gruppen-Namen auch ohne typische Vorsilben („Kegelclub Alle Neune“ → „alle neune“)
    for (const [k, list] of [...byGroup]) {
      const short = k.replace(/^(kegelclub|kegelklub|stammtisch|chor|verein|club|klub|freundeskreis|gruppe|firma|familie|fam)\s+/, '');
      if (short !== k && !byGroup.has(short)) byGroup.set(short, list);
    }
    return { byFull, byLast, byFirst, byGroup, guests };
  }

  const STRIP = /^(den|die|der|dem|des|meine[mnrs]?|unsere[mnrs]?|seine[mnrs]?|ihre[mnrs]?|herrn?|hr|frau|fr|dr|familie|fam|ehepaar|eheleute|geschwister|freund(e|en|in|innen)?|kolleg(e|en|in|innen)?|nachbar(n|in)?|schwester|bruder|tochter|sohn|eltern|mutter|vater|oma|opa|tante|onkel|cousine?|leuten?|tisch|von|vom|gruppe|clique)\s+/;
  const FAMILY = /\b(familie|fam|ehepaar|eheleute|geschwister|eltern)\b/;

  /**
   * Löst einen Namens-Ausdruck auf Gäste auf.
   * @returns {{ids:number[], kind:string, fuzzy:boolean, ambiguous?:boolean}|null}
   */
  function resolveTarget(text, idx, selfId) {
    let s = norm(text);
    if (!s) return null;
    const family = FAMILY.test(s);
    let prev;
    // Namenszusätze wie „von der Heide“ nicht abschneiden, wenn der volle Name in der Liste steht.
    const known = t => idx.byFull.has(t) || idx.byLast.has(t) || idx.byGroup.has(t);
    do { prev = s; if (!known(s)) s = s.replace(STRIP, ''); } while (s !== prev && s.length);
    s = s.replace(/\s+(und|mit) (familie|frau|mann|partner(in)?|anhang|kindern?)$/, '').trim();
    if (!s) return null;
    const self = id => id !== selfId;

    if (idx.byGroup.has(s)) return { ids: idx.byGroup.get(s).filter(self), kind: 'gruppe', fuzzy: false };
    if (idx.byFull.has(s)) return { ids: idx.byFull.get(s).filter(self), kind: 'person', fuzzy: false };
    const words = s.split(' ');
    if ((family || words.length === 1 || STRIP.test(s)) && idx.byLast.has(s)) {
      return { ids: idx.byLast.get(s).filter(self), kind: 'familie', fuzzy: false };
    }
    if (words.length === 1 && idx.byFirst.has(s)) {
      const ids = idx.byFirst.get(s).filter(self);
      if (ids.length === 1) return { ids, kind: 'person', fuzzy: false };
      if (ids.length > 1) return { ids: [], kind: 'person', fuzzy: false, ambiguous: true, candidates: ids };
    }
    // Tippfehler-tolerant
    const maxD = s.length <= 5 ? 1 : 2;
    let best = null;
    const consider = (map, kind) => {
      for (const [k, ids] of map) {
        if (k[0] !== s[0]) continue;
        const d = levenshtein(s, k);
        if (d <= maxD && (!best || d < best.d)) best = { d, ids, kind };
      }
    };
    consider(idx.byFull, 'person');
    consider(idx.byGroup, 'gruppe');
    if (family || words.length === 1) consider(idx.byLast, 'familie');
    if (best) return { ids: best.ids.filter(self), kind: best.kind, fuzzy: true };
    return null;
  }

  function splitNames(text) {
    const parts = String(text).split(/\s+und\s+|\s*&\s*|\s+\+\s+|\s*\/\s*|\s+sowie\s+/i).map(s => s.trim()).filter(Boolean);
    // „Anna und Peter Müller“ → „Anna Müller“, „Peter Müller“
    for (let i = 0; i < parts.length - 1; i++) {
      const w = parts[i].split(/\s+/), next = parts[i + 1].split(/\s+/);
      if (w.length === 1 && next.length >= 2 && !/^(familie|fam\.?|frau|herrn?)$/i.test(w[0])) {
        parts[i] = { alt: w[0] + ' ' + next.slice(1).join(' '), raw: parts[i] };
      }
    }
    return parts;
  }

  const RE_AVOID = /^(?:bitte\s+)?(?:nicht|keinesfalls|auf keinen fall|niemals|keinen?\s+platz)\s+(?:an (?:einen|einem|den) tisch\s+)?(?:zusammen\s+|gemeinsam\s+)?(?:mit|neben|bei|zu|an)\s+(.+)$|^(?:getrennt von|weg von|weit weg von|entfernt von|ohne)\s+(.+)$/i;
  const RE_TOGETHER = /^(?:bitte\s+)?(?:(?:zusammen|gemeinsam)\s+)?(?:mit|neben|bei|zu|wie|an den tisch (?:von|mit|der|des)|am tisch (?:von|mit|der|des)|tisch mit|zusammen mit|gemeinsam mit)\s+(.+)$/i;
  const RE_TOGETHER_SUFFIX = /^(.+?)\s+(?:zusammen|gemeinsam|dazu(?:setzen)?|an einen tisch)$/i;
  const RE_TABLE = /\btisch\s*(?:nr\.?|nummer|#)?\s*(\d{1,3})\b/i;

  /**
   * Wertet den Freitext einer Präferenz-Spalte aus.
   */
  function parsePreference(text, idx, selfId) {
    const res = { together: [], avoid: [], zones: [], table: null, notes: [], warnings: [] };
    const raw = String(text == null ? '' : text).trim();
    if (!raw) return res;
    const clauses = raw.split(/[;\n\r]+|,(?![^()]*\))|(?<=\p{L}{4,})\.\s+/u).map(s => s.trim().replace(/\.$/, '')).filter(Boolean);
    let last = null;

    const addTargets = (type, targetText, clause) => {
      let any = false;
      for (const part of splitNames(targetText)) {
        const text = typeof part === 'string' ? part : part.alt;
        let r = resolveTarget(text, idx, selfId);
        if (!r && typeof part !== 'string') r = resolveTarget(part.raw, idx, selfId);
        const label = typeof part === 'string' ? part : part.raw + ' ' + text.split(' ').slice(1).join(' ');
        if (!r) { res.warnings.push(`„${label.trim()}“ nicht in der Gästeliste gefunden`); continue; }
        if (r.ambiguous) {
          const names = r.candidates.map(i => idx.guests[i].vorname + ' ' + idx.guests[i].nachname).join(', ');
          res.warnings.push(`„${label.trim()}“ ist mehrdeutig (${names}) – bitte mit Nachnamen angeben`);
          continue;
        }
        if (!r.ids.length) continue; // nur sich selbst gemeint
        any = true;
        if (r.fuzzy) {
          const who = r.kind === 'gruppe' ? idx.guests[r.ids[0]].gruppe
            : r.kind === 'familie' ? 'Familie ' + idx.guests[r.ids[0]].nachname
            : idx.guests[r.ids[0]].vorname + ' ' + idx.guests[r.ids[0]].nachname;
          res.warnings.push(`„${label.trim()}“ als „${who}“ interpretiert (Tippfehler?)`);
        }
        res[type].push({ label: label.trim(), ids: r.ids, kind: r.kind, fuzzy: r.fuzzy, raw: clause });
      }
      return any;
    };

    for (const clause of clauses) {
      const n = norm(clause);
      let m;
      if ((m = clause.match(RE_TABLE)) && !/nicht/.test(n)) {
        res.table = parseInt(m[1], 10);
        last = null;
        continue;
      }
      if ((m = clause.match(RE_AVOID))) {
        addTargets('avoid', m[1] || m[2], clause);
        last = 'avoid';
        continue;
      }
      if ((m = clause.match(RE_TOGETHER)) || (m = clause.match(RE_TOGETHER_SUFFIX))) {
        // „mit Blick auf die Bühne“ o. ä. ist ein Bereichswunsch, kein Name
        const tags = parseTags(m[1]);
        if (tags.length && !resolveTarget(m[1], idx, selfId)) {
          tags.forEach(t => res.zones.includes(t) || res.zones.push(t));
          last = null;
          continue;
        }
        addTargets('together', m[1], clause);
        last = 'together';
        continue;
      }
      const tags = parseTags(clause);
      if (tags.length) {
        tags.forEach(t => res.zones.includes(t) || res.zones.push(t));
        last = null;
        continue;
      }
      // Nackter Name: Fortsetzung der vorherigen Aufzählung oder „mit …“
      const r = resolveTarget(clause, idx, selfId);
      if (r && !r.ambiguous) {
        addTargets(last || 'together', clause, clause);
        if (!last) last = 'together';
        continue;
      }
      if (r && r.ambiguous) { addTargets(last || 'together', clause, clause); continue; }
      res.notes.push(clause);
      last = null;
    }
    return res;
  }

  /* ---------- Excel einlesen ---------- */

  const COLS = {
    vorname: /^(vorname|first ?name|vname)$/,
    nachname: /^(nachname|name|familienname|last ?name|surname|nname)$/,
    vollname: /^(gast|name|teilnehmer(in)?|vollstaendiger name|vor und nachname)$/,
    gruppe: /(gruppe|buchung|bestell|reservier|ticket|order|zusammen gebucht|gebucht mit)/,
    praef: /(praeferenz|wunsch|wuensche|sitzwunsch|anmerkung tisch|platzwunsch|tischwunsch|sitzplatz)/,
    bemerkung: /^(bemerkung|bemerkungen|notiz|notizen|kommentar|info|hinweis)/,
    festTisch: /^(fester tisch|reservierter tisch)$/,
    festPlatz: /^(fester platz|reservierter platz)$/,
    festBereich: /^(fester bereich|gewaehlter bereich)$/,
    verein: /^verein$/,
    anwesend: /^(anwesend|kommt|zusage|status|aktiv)$/,
  };

  function findHeader(rows) {
    for (let r = 0; r < Math.min(rows.length, 15); r++) {
      const cells = (rows[r] || []).map(norm);
      const hasFirst = cells.some(c => COLS.vorname.test(c));
      const hasName = cells.some(c => COLS.nachname.test(c) || COLS.vollname.test(c));
      if (hasName && (hasFirst || cells.some(c => COLS.vollname.test(c)))) return r;
    }
    return -1;
  }

  function colIndex(header, re, exclude = []) {
    for (let i = 0; i < header.length; i++) if (!exclude.includes(i) && re.test(header[i])) return i;
    return -1;
  }

  function readGuests(rows, warnings) {
    const h = findHeader(rows);
    if (h < 0) throw new Error('Keine Kopfzeile mit „Vorname“ und „Nachname“ gefunden.');
    const header = rows[h].map(norm);
    const cV = colIndex(header, COLS.vorname);
    let cN = colIndex(header, /^(nachname|familienname|last ?name|surname|nname)$/);
    if (cN < 0 && cV >= 0) cN = colIndex(header, /^name$/, [cV]);
    const cFull = cV < 0 ? colIndex(header, COLS.vollname) : -1;
    const cT = colIndex(header, COLS.festTisch);
    const cS = colIndex(header, COLS.festPlatz);
    const cBer = colIndex(header, COLS.festBereich);
    const cVer = colIndex(header, COLS.verein);
    const cG = colIndex(header, COLS.gruppe, [cT, cS]);
    const cP = colIndex(header, COLS.praef, [cT, cS]);
    const cB = colIndex(header, COLS.bemerkung, [cP]);
    const cA = colIndex(header, COLS.anwesend);
    if (cP < 0) warnings.push('Keine Spalte „Präferenzen“ gefunden – es werden nur Gruppen berücksichtigt.');
    const guests = [];
    for (let r = h + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      let vorname = cV >= 0 ? String(row[cV] ?? '').trim() : '';
      let nachname = cN >= 0 ? String(row[cN] ?? '').trim() : '';
      if (cFull >= 0) {
        const full = String(row[cFull] ?? '').trim();
        const w = full.split(/\s+/);
        if (full.includes(',')) { [nachname, vorname] = full.split(',').map(s => s.trim()); }
        else { nachname = w.pop() || ''; vorname = w.join(' '); }
      }
      if (!vorname && !nachname) continue;
      if (cA >= 0 && /^(nein|n|no|0|false|abgesagt|storniert|x)$/i.test(String(row[cA] ?? '').trim())) continue;
      guests.push({
        id: 'g' + guests.length,
        vorname, nachname,
        gruppe: cG >= 0 ? String(row[cG] ?? '').trim() : '',
        praef: cP >= 0 ? String(row[cP] ?? '').trim() : '',
        bemerkung: cB >= 0 ? String(row[cB] ?? '').trim() : '',
        zeile: r + 1,
        verein: cVer >= 0 ? String(row[cVer] ?? '').trim() : '',
        bereich: cBer >= 0 ? String(row[cBer] ?? '').trim() : '',
        festTisch: cT >= 0 ? parseInt(row[cT], 10) || null : null,
        festPlatz: cS >= 0 ? parseInt(row[cS], 10) || null : null,
      });
    }
    // Doppelte Namen melden
    const seen = new Map();
    for (const g of guests) {
      const k = norm(g.vorname + ' ' + g.nachname);
      if (seen.has(k)) warnings.push(`Doppelter Name: ${g.vorname} ${g.nachname} (Zeilen ${seen.get(k)} und ${g.zeile})`);
      else seen.set(k, g.zeile);
    }
    return guests;
  }

  function readTables(rows) {
    let h = -1;
    for (let r = 0; r < Math.min(rows.length, 10); r++) {
      const cells = (rows[r] || []).map(norm);
      if (cells.some(c => /^(tisch|tisch nr|tischnummer|nr|nummer)$/.test(c)) && cells.some(c => /(plaetze|platze|kapazitaet|personen|sitze|stuehle)/.test(c))) { h = r; break; }
    }
    if (h < 0) return null;
    const header = rows[h].map(norm);
    const cNr = colIndex(header, /^(tisch|tisch nr|tischnummer|nr|nummer)$/);
    const cCap = colIndex(header, /(plaetze|platze|kapazitaet|personen|sitze|stuehle)/);
    const cName = colIndex(header, /^(bezeichnung|name|tischname)$/);
    const cBer = colIndex(header, /^(bereich|ebene|zone|raum)$/);
    const cTags = colIndex(header, /(merkmal|eigenschaft|tags|lage)/);
    const tables = [];
    for (let r = h + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const nrRaw = row[cNr];
      if (nrRaw === undefined || nrRaw === null || String(nrRaw).trim() === '') continue;
      const nr = parseInt(String(nrRaw).replace(/\D+/g, ''), 10);
      const cap = parseInt(row[cCap], 10);
      if (!Number.isFinite(nr) || !Number.isFinite(cap) || cap <= 0) continue;
      const bereich = cBer >= 0 ? String(row[cBer] ?? '').trim() : '';
      const tags = new Set(parseTags((cTags >= 0 ? String(row[cTags] ?? '') : '') + ' ' + bereich));
      tables.push({ id: 't' + nr, nr, name: cName >= 0 ? String(row[cName] ?? '').trim() : '', bereich, cap, tags: [...tags] });
    }
    return tables.length ? tables : null;
  }

  function defaultTables() {
    const t = [];
    const add = (from, to, bereich, cap, tags) => { for (let i = from; i <= to; i++) t.push({ id: 't' + i, nr: i, name: '', bereich, cap, tags: tags(i) }); };
    // Annahme nach dem Foto des Zuschauerraums (Blick von der Bühne):
    // ebenerdiges Parkett direkt vor der Bühne, dahinter drei Emporen-Stufen.
    const rand = (i, a, b) => (i === a || i === b ? ['rand'] : []);
    add(1, 5, 'Parkett', 8, i => ['vorne', 'barrierefrei', ...rand(i, 1, 5)]);
    add(6, 10, 'Empore 1', 8, i => ['vorne', 'empore', ...rand(i, 6, 10)]);
    add(11, 14, 'Empore 2', 7, i => ['empore', 'hinten', ...rand(i, 11, 14)]);
    add(15, 18, 'Empore 3', 7, i => ['empore', 'hinten', ...rand(i, 15, 18)]);
    return t;
  }

  /** Selbst gewählte Stühle aus der Reservierung prüfen. Liefert {Gast-ID: Tisch-ID}. */
  function fixedSeats(guests, tables, warnings) {
    const pins = {}, taken = new Set();
    for (const g of guests) {
      if (!g.festTisch) continue;
      const t = tables.find(x => x.nr === g.festTisch);
      const seat = g.festTisch + '-' + g.festPlatz;
      if (!t || (g.festPlatz && (g.festPlatz < 1 || g.festPlatz > t.cap || taken.has(seat)))) {
        warnings.push(`Zeile ${g.zeile}: Tisch ${g.festTisch}${g.festPlatz ? ', Platz ' + g.festPlatz : ''} ist ungültig oder doppelt vergeben. ${g.vorname} ${g.nachname} wird automatisch verteilt.`);
        g.festTisch = g.festPlatz = null;
        continue;
      }
      if (g.festPlatz) taken.add(seat);
      pins[g.id] = t.id;
    }
    return pins;
  }

  /**
   * Liest eine Arbeitsmappe (SheetJS) und liefert Gäste + Tische.
   */
  function readWorkbook(wb, XLSX) {
    const warnings = [];
    const names = wb.SheetNames;
    const toRows = n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' });
    let guestSheet = names.find(n => /g(ae|ä)ste|gast|teilnehmer|anmeldung|liste/i.test(n));
    if (!guestSheet || findHeader(toRows(guestSheet)) < 0) guestSheet = names.find(n => findHeader(toRows(n)) >= 0);
    if (!guestSheet) throw new Error('Kein Tabellenblatt mit Gästen gefunden (Spalten „Vorname“ und „Nachname“).');
    const guests = readGuests(toRows(guestSheet), warnings);
    let tables = null;
    for (const n of names) {
      if (n === guestSheet) continue;
      tables = readTables(toRows(n));
      if (tables) break;
    }
    const tablesFromFile = !!tables;
    if (!tables) tables = defaultTables();
    const pins = fixedSeats(guests, tables, warnings);
    return { guests, tables, pins, tablesFromFile, warnings, sheet: guestSheet };
  }

  /** Wertet alle Präferenzen aus (nach Änderungen erneut aufrufen). */
  function analyze(guests) {
    const idx = buildIndex(guests);
    // Ein bei der Reservierung gewählter Bereich ist verbindlich und kein bloßer Wunsch.
    return guests.map((g, i) => ({ ...parsePreference(g.praef, idx, i), area: g.bereich || '' }));
  }

  return { norm, levenshtein, ZONES, ZONE_BY_TAG, parseTags, buildIndex, resolveTarget, parsePreference, readWorkbook, readGuests, readTables, defaultTables, analyze };
});
