/*
 * Kabäuske Tischplaner – Verteilung der Gäste auf Tische.
 *
 * Verfahren:
 *  1. Gäste derselben Gruppe/Buchung bilden eine „Einheit“, die nur gemeinsam
 *     verschoben wird (zu große Gruppen werden auf mehrere Tische aufgeteilt).
 *  2. Gierige Startlösung: größte / festgelegte Einheiten zuerst an den jeweils besten Tisch.
 *  3. Simulated Annealing: Einheiten verschieben oder tauschen, solange sich die
 *     Gesamtbewertung verbessert (mit kontrolliert erlaubten Verschlechterungen,
 *     um lokalen Optima zu entkommen). Mehrere Durchläufe, der beste gewinnt.
 *
 *  4. Passen die Gruppen nicht ohne Rest an die Tische, wird eine Gruppe auf zwei Tische geteilt.
 *
 * Bewertung (höher = besser):
 *  + Wunsch „mit X“ erfüllt          W.together je Wunsch (anteilig bei Familien/Gruppen)
 *  − „nicht mit X“ am selben Tisch   W.avoid je Person
 *  + Bereichswunsch erfüllt           W.zone (barrierefrei: W.access)
 *  − Außerhalb des gewählten Bereichs W.fixed je Person (Bereich aus der Reservierung ist verbindlich)
 *  − Tisch überbelegt                 W.overflow je Person zu viel
 *  − ungleichmäßige Auslastung        W.balance · (Belegung − Soll)²
 *                                     (bei schwach gebuchtem Saal entsprechend geringer)
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KabAllocate = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const W = { together: 10, avoid: 60, zone: 5, access: 40, overflow: 400, balance: 0.8, fixed: 1000 };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const normKey = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

  /**
   * Baut das Rechenmodell.
   * @param guests  [{id, vorname, nachname, gruppe}]
   * @param prefs   Ergebnis von KabParse.analyze(guests)
   * @param tables  [{id, nr, cap, tags}]
   * @param pins    {guestId: tableId} – manuell festgesetzte Plätze
   */
  function buildModel(guests, prefs, tables, pins = {}) {
    const G = guests.length, T = tables.length;
    const info = [];
    const tableIdx = new Map(tables.map((t, i) => [t.id, i]));
    const tableByNr = new Map(tables.map((t, i) => [t.nr, i]));
    const cap = tables.map(t => t.cap);
    const totalCap = cap.reduce((a, b) => a + b, 0);
    const maxCap = Math.max(...cap);
    const tagSet = tables.map(t => new Set(t.tags || []));

    // Fester Tisch je Gast (Pin > Präferenz „Tisch 5“)
    const fixed = new Int32Array(G).fill(-1);
    guests.forEach((g, i) => {
      if (pins[g.id] != null && tableIdx.has(pins[g.id])) fixed[i] = tableIdx.get(pins[g.id]);
      else if (prefs[i] && prefs[i].table != null) {
        if (tableByNr.has(prefs[i].table)) fixed[i] = tableByNr.get(prefs[i].table);
        else info.push(`${g.vorname} ${g.nachname}: Tisch ${prefs[i].table} gibt es nicht – Wunsch ignoriert.`);
      }
    });

    // Bei der Reservierung gewählter Bereich
    const areas = new Set(tables.map(t => normKey(t.bereich)));
    const area = guests.map((g, i) => {
      const a = fixed[i] < 0 && normKey(prefs[i] && prefs[i].area);
      if (a && !areas.has(a)) { info.push(`${g.vorname} ${g.nachname}: Bereich „${prefs[i].area}“ gibt es nicht. Die Vorgabe wird ignoriert.`); return ''; }
      return a || '';
    });
    const areaCap = a => Math.max(...tables.filter(t => normKey(t.bereich) === a).map(t => t.cap));

    // Einheiten aus Gruppen
    const groups = new Map();
    guests.forEach((g, i) => {
      const k = g.gruppe ? 'G:' + normKey(g.gruppe) : 'S:' + i;
      if (pins[g.id] != null) { groups.set('P:' + i, [i]); return; } // gepinnte Gäste einzeln
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(i);
    });
    const units = [];
    for (const [key, members] of groups) {
      // Fester Tisch der Einheit: erster Wunsch gewinnt
      let fx = -1;
      for (const m of members) if (fixed[m] >= 0) { fx = fixed[m]; break; }
      const size1 = area[members[0]] ? areaCap(area[members[0]]) : maxCap;
      const limit = fx >= 0 ? cap[fx] : size1;
      if (members.length > limit && key.startsWith('G:')) {
        // Aufteilen, Familien (gleicher Nachname) möglichst beisammen
        const sorted = [...members].sort((a, b) => guests[a].nachname.localeCompare(guests[b].nachname, 'de'));
        const k = Math.ceil(members.length / size1);
        const size = Math.ceil(members.length / k);
        for (let c = 0; c < k; c++) units.push({ members: sorted.slice(c * size, (c + 1) * size), fixed: c === 0 ? fx : -1, split: true });
        info.push(`Gruppe „${guests[members[0]].gruppe}“ (${members.length} Personen) ist größer als ein Tisch und wird auf ${k} Tische aufgeteilt.`);
      } else {
        units.push({ members, fixed: fx, split: false });
      }
    }
    const U = units.length;
    const unitOf = new Int32Array(G);
    units.forEach((u, ui) => u.members.forEach(m => { unitOf[m] = ui; }));
    const usize = units.map(u => u.members.length);

    const wishes = []; // {from, targets[], w, type}
    prefs.forEach((p, i) => {
      if (!p) return;
      for (const t of p.together) wishes.push({ from: i, targets: t.ids, w: W.together, type: 'together' });
      for (const t of p.avoid) wishes.push({ from: i, targets: t.ids, w: -W.avoid, type: 'avoid' });
    });
    // Für jeden Gast: Wünsche, die ihn betreffen
    const touch = Array.from({ length: G }, () => []);
    wishes.forEach((w, wi) => {
      touch[w.from].push(wi);
      for (const t of w.targets) touch[t].push(wi);
    });
    for (const list of touch) list.sort((a, b) => a - b);

    const zones = prefs.map(p => (p ? p.zones : []));
    // Zonen-Wert je Gast und Tisch vorberechnen
    const zoneVal = new Float64Array(G * T);
    for (let g = 0; g < G; g++) for (let t = 0; t < T; t++) {
      let v = 0;
      for (const z of zones[g]) if (tagSet[t].has(z)) v += z === 'barrierefrei' ? W.access : W.zone;
      if (area[g] && normKey(tables[t].bereich) !== area[g]) v -= W.fixed;
      zoneVal[g * T + t] = v;
    }
    const target = cap.map(c => (c * Math.min(G, totalCap)) / totalCap);

    // Bei wenigen Gästen sind leere Tische normal. Dann darf der Ausgleich keinen Wunsch verdrängen.
    const balance = W.balance * Math.min(1, G / totalCap);

    if (G > totalCap) info.push(`Achtung: ${G} Gäste, aber nur ${totalCap} Plätze – ${G - totalCap} Plätze fehlen.`);

    return { guests, tables, prefs, G, T, U, units, unitOf, usize, cap, totalCap, wishes, touch, zoneVal, target, balance, info };
  }

  /* ---------- Bewertung ---------- */

  function wishValue(w, tableOf) {
    const tf = tableOf[w.from];
    if (tf < 0) return 0;
    let same = 0;
    for (const t of w.targets) if (tableOf[t] === tf) same++;
    return (w.w * same) / (w.type === 'together' ? w.targets.length : 1);
  }

  function tableTerm(m, t, occ) {
    const over = Math.max(0, occ - m.cap[t]);
    const d = occ - m.target[t];
    return -W.overflow * over - m.balance * d * d;
  }

  function fullScore(m, tableOf, occ) {
    let s = 0;
    for (const w of m.wishes) s += wishValue(w, tableOf);
    for (let g = 0; g < m.G; g++) if (tableOf[g] >= 0) s += m.zoneVal[g * m.T + tableOf[g]];
    for (let t = 0; t < m.T; t++) s += tableTerm(m, t, occ[t]);
    return s;
  }

  // Bewertungsänderung, wenn Einheiten neu gesetzt werden (moves: [[unit, newTable], ...])
  function delta(m, tableOf, occ, moves, stamp, stampVal) {
    let before = 0, after = 0;
    const affectedT = [];
    stampVal.n++;
    const mark = stampVal.n;
    const ws = [];
    for (const [u] of moves) for (const g of m.units[u].members) for (const wi of m.touch[g]) if (stamp[wi] !== mark) { stamp[wi] = mark; ws.push(wi); }
    for (const wi of ws) before += wishValue(m.wishes[wi], tableOf);
    for (const [u, nt] of moves) {
      const ot = tableOf[m.units[u].members[0]];
      for (const g of m.units[u].members) {
        if (ot >= 0) before += m.zoneVal[g * m.T + ot];
        after += m.zoneVal[g * m.T + nt];
      }
      if (ot >= 0 && !affectedT.includes(ot)) affectedT.push(ot);
      if (!affectedT.includes(nt)) affectedT.push(nt);
    }
    for (const t of affectedT) before += tableTerm(m, t, occ[t]);
    // anwenden
    const old = moves.map(([u]) => tableOf[m.units[u].members[0]]);
    moves.forEach(([u, nt], i) => apply(m, tableOf, occ, u, old[i], nt));
    for (const wi of ws) after += wishValue(m.wishes[wi], tableOf);
    for (const t of affectedT) after += tableTerm(m, t, occ[t]);
    return { d: after - before, undo: () => moves.forEach(([u], i) => apply(m, tableOf, occ, u, tableOf[m.units[u].members[0]], old[i])) };
  }

  function apply(m, tableOf, occ, u, from, to) {
    for (const g of m.units[u].members) tableOf[g] = to;
    if (from >= 0) occ[from] -= m.usize[u];
    if (to >= 0) occ[to] += m.usize[u];
  }

  /* ---------- Optimierung ---------- */

  function greedy(m, rand) {
    const tableOf = new Int32Array(m.G).fill(-1);
    const occ = new Float64Array(m.T);
    const stamp = new Int32Array(m.wishes.length), sv = { n: 0 };
    const order = m.units.map((u, i) => i).sort((a, b) => {
      const fa = m.units[a].fixed >= 0 ? 1 : 0, fb = m.units[b].fixed >= 0 ? 1 : 0;
      if (fa !== fb) return fb - fa;
      // Einheiten mit vielen Wünschen und große Einheiten zuerst, mit etwas Zufall
      const wa = m.usize[a] * 2 + m.units[a].members.reduce((s, g) => s + m.touch[g].length, 0) + rand();
      const wb = m.usize[b] * 2 + m.units[b].members.reduce((s, g) => s + m.touch[g].length, 0) + rand();
      return wb - wa;
    });
    for (const u of order) {
      const fx = m.units[u].fixed;
      if (fx >= 0) { apply(m, tableOf, occ, u, -1, fx); continue; }
      let best = -1, bestD = -Infinity;
      for (let t = 0; t < m.T; t++) {
        const r = delta(m, tableOf, occ, [[u, t]], stamp, sv);
        r.undo();
        const d = r.d + rand() * 0.01;
        if (d > bestD) { bestD = d; best = t; }
      }
      apply(m, tableOf, occ, u, -1, best);
    }
    return { tableOf, occ };
  }

  async function anneal(m, seed, iterations, onTick) {
    const rand = mulberry32(seed);
    const { tableOf, occ } = greedy(m, rand);
    const stamp = new Int32Array(m.wishes.length), sv = { n: 0 };
    let score = fullScore(m, tableOf, occ);
    let best = score, bestTO = Int32Array.from(tableOf);
    const movable = m.units.map((u, i) => i).filter(i => m.units[i].fixed < 0);
    if (!movable.length || m.T < 2) return { tableOf: bestTO, score: best };
    const T0 = 25, T1 = 0.05;
    for (let it = 0; it < iterations; it++) {
      const temp = T0 * Math.pow(T1 / T0, it / iterations);
      const u = movable[(rand() * movable.length) | 0];
      const from = tableOf[m.units[u].members[0]];
      let moves;
      if (rand() < 0.6) {
        let to = (rand() * m.T) | 0;
        if (to === from) to = (to + 1) % m.T;
        moves = [[u, to]];
      } else {
        const v = movable[(rand() * movable.length) | 0];
        const vt = tableOf[m.units[v].members[0]];
        if (vt === from) continue;
        moves = [[u, vt], [v, from]];
      }
      const r = delta(m, tableOf, occ, moves, stamp, sv);
      if (r.d >= 0 || rand() < Math.exp(r.d / temp)) {
        score += r.d;
        if (score > best + 1e-9) { best = score; bestTO = Int32Array.from(tableOf); }
      } else r.undo();
      if (onTick && (it & 4095) === 0) await onTick(it / iterations);
    }
    return { tableOf: bestTO, score: best };
  }

  /**
   * Zu volle Tische auflösen: Ein Teil einer Gruppe wechselt an einen freien Tisch, möglichst im selben Bereich.
   * Nötig, wenn zum Beispiel sieben Vierergruppen vier Siebenertische füllen.
   */
  function relieve(m, tableOf) {
    const occ = new Float64Array(m.T);
    for (const t of tableOf) occ[t]++;
    for (let step = 0; step < m.G; step++) {
      const from = occ.findIndex((n, t) => n > m.cap[t]);
      if (from < 0) return;
      let best = null;
      m.units.forEach((u, ui) => {
        const here = u.members.filter(g => tableOf[g] === from)
          .sort((a, b) => m.guests[a].nachname.localeCompare(m.guests[b].nachname, 'de'));
        if (u.fixed >= 0 || !here.length) return;
        for (let to = 0; to < m.T; to++) {
          const room = m.cap[to] - occ[to];
          if (room <= 0) continue;
          for (let n = 1; n <= Math.min(room, here.length); n++) {
            const part = here.slice(-n);
            for (const g of part) tableOf[g] = to;
            occ[from] -= n; occ[to] += n;
            // Möglichst niemanden allein an einen Tisch setzen
            const alone = [n, here.length - n].filter(x => x === 1).length;
            const score = fullScore(m, tableOf, occ) - (n < here.length ? 20 + 30 * alone : 0);
            for (const g of part) tableOf[g] = from;
            occ[from] += n; occ[to] -= n;
            if (!best || score > best.score) best = { score, part, to, split: n < here.length && ui };
          }
        }
      });
      if (!best) return;
      for (const g of best.part) tableOf[g] = best.to;
      occ[from] -= best.part.length; occ[best.to] += best.part.length;
      if (best.split !== false && !m.units[best.split].split) {
        const g = m.guests[best.part[0]];
        m.info.push(`Gruppe „${g.gruppe || g.nachname}“ sitzt an Tisch ${m.tables[from].nr} und ${m.tables[best.to].nr}, weil kein passender Tisch mehr genug freie Plätze hat.`);
      }
    }
  }

  /**
   * Hauptfunktion: liefert {assign: {guestId: tableId}, score, info}.
   */
  async function allocate(guests, prefs, tables, opts = {}) {
    const m = buildModel(guests, prefs, tables, opts.pins || {});
    if (!m.G) return { assign: {}, score: 0, info: m.info };
    const restarts = opts.restarts || 6;
    const iterations = opts.iterations || Math.max(80000, m.U * 4000);
    const seed0 = opts.seed != null ? opts.seed : (Date.now() & 0xffffff);
    let best = null;
    for (let r = 0; r < restarts; r++) {
      const res = await anneal(m, seed0 + r * 7919, iterations, opts.onProgress
        ? p => opts.onProgress((r + p) / restarts) : null);
      if (!best || res.score > best.score) best = res;
    }
    relieve(m, best.tableOf);
    if (opts.onProgress) await opts.onProgress(1);
    const assign = {};
    guests.forEach((g, i) => { assign[g.id] = tables[best.tableOf[i]].id; });
    return { assign, score: best.score, info: m.info };
  }

  /**
   * Bewertet eine (auch manuell veränderte) Zuordnung – für Anzeige & Export.
   */
  function evaluate(guests, prefs, tables, assign) {
    const tIdx = new Map(tables.map((t, i) => [t.id, i]));
    const tableOf = guests.map(g => (assign[g.id] != null && tIdx.has(assign[g.id]) ? tIdx.get(assign[g.id]) : -1));
    const name = i => `${guests[i].vorname} ${guests[i].nachname}`;
    let wishTotal = 0, wishMet = 0, conflicts = 0, zoneTotal = 0, zoneMet = 0;
    const perGuest = guests.map((g, i) => {
      const p = prefs[i] || { together: [], avoid: [], zones: [], table: null };
      const t = tableOf[i];
      const items = [];
      for (const w of p.together) {
        const same = w.ids.filter(x => tableOf[x] === t && t >= 0).length;
        const ok = same === w.ids.length ? 'ok' : same > 0 ? 'teil' : 'nein';
        const missing = w.ids.filter(x => tableOf[x] !== t).map(x => `${name(x)} (${tableOf[x] >= 0 ? 'Tisch ' + tables[tableOf[x]].nr : 'ohne Tisch'})`);
        items.push({ type: 'together', label: 'mit ' + w.label, status: ok, detail: missing.length && ok !== 'ok' ? 'fehlt: ' + missing.join(', ') : '' });
        wishTotal++; if (ok === 'ok') wishMet++; else if (ok === 'teil') wishMet += same / w.ids.length;
      }
      for (const w of p.avoid) {
        const hit = w.ids.filter(x => tableOf[x] === t && t >= 0);
        items.push({ type: 'avoid', label: 'nicht mit ' + w.label, status: hit.length ? 'konflikt' : 'ok', detail: hit.length ? 'sitzt am selben Tisch: ' + hit.map(name).join(', ') : '' });
        wishTotal++; if (hit.length) conflicts++; else wishMet++;
      }
      for (const z of p.zones) {
        const ok = t >= 0 && (tables[t].tags || []).includes(z);
        items.push({ type: 'zone', zone: z, label: z, status: ok ? 'ok' : (z === 'barrierefrei' ? 'konflikt' : 'nein') });
        zoneTotal++; if (ok) zoneMet++;
        if (!ok && z === 'barrierefrei') conflicts++;
      }
      if (p.area && tables.some(x => normKey(x.bereich) === normKey(p.area))) {
        const ok = t >= 0 && normKey(tables[t].bereich) === normKey(p.area);
        items.push({ type: 'area', label: 'Gebuchter Bereich: ' + p.area, status: ok ? 'ok' : 'konflikt' });
        zoneTotal++; if (ok) zoneMet++; else conflicts++;
      }
      if (p.table != null) {
        const ok = t >= 0 && tables[t].nr === p.table;
        items.push({ type: 'table', label: 'Tisch ' + p.table, status: ok ? 'ok' : 'nein' });
      }
      let status = 'neutral';
      if (items.length) {
        if (items.some(x => x.status === 'konflikt')) status = 'konflikt';
        else if (items.every(x => x.status === 'ok')) status = 'ok';
        else if (items.some(x => x.status === 'ok' || x.status === 'teil')) status = 'teil';
        else status = 'nein';
      }
      return { status, items };
    });
    const occ = tables.map(() => 0);
    tableOf.forEach(t => { if (t >= 0) occ[t]++; });
    const overfull = tables.filter((t, i) => occ[i] > t.cap).map(t => t.nr);
    const unplaced = tableOf.filter(t => t < 0).length;
    return {
      perGuest, occ, overfull, unplaced,
      wishTotal, wishMet, conflicts, zoneTotal, zoneMet,
      wishPct: wishTotal ? Math.round((100 * wishMet) / wishTotal) : 100,
      zonePct: zoneTotal ? Math.round((100 * zoneMet) / zoneTotal) : 100,
    };
  }

  return { W, buildModel, allocate, evaluate, fullScore };
});
