/*
 * Buchungsübersicht im Tischplaner: Kennzahlen, Auslastung je Vorstellung, Saalbelegung und Reservierungen.
 * Nur lesend. Die Daten bleiben im Arbeitsspeicher und werden nicht auf dem Gerät gespeichert.
 */
(() => {
  'use strict';
  const PRICE = 12, CLOSED = '2026-09-28';
  const el = id => document.getElementById(id);
  const make = (tag, className = '', text = '') => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== '') node.textContent = text;
    return node;
  };
  const tables = KabParse.defaultTables();
  const seats = tables.reduce((sum, t) => sum + t.cap, 0);
  const euro = n => n.toLocaleString('de-DE') + ' €';
  const percent = (n, of) => (of ? Math.round(n / of * 100) : 0) + ' %';
  const people = n => n + (n === 1 ? ' Person' : ' Personen');
  const shows = [...el('performance').options].map(o => {
    const [date, time, name = ''] = o.text.split(' · ');
    return { key: o.value, label: o.text, date, time, name, closed: o.value === CLOSED, rows: null };
  });

  /** Fasst die Zeilen des Buchungsdienstes (eine je Person) zu Reservierungen zusammen. */
  function reservations(rows) {
    const groups = new Map();
    rows.forEach((row, i) => {
      const id = row.group || 'einzeln-' + i;
      if (!groups.has(id)) groups.set(id, { booker: row.booker || row.name, note: row.note, people: [] });
      groups.get(id).people.push(row);
    });
    return [...groups.values()];
  }
  const place = p => p.seat ? 'Tisch ' + p.seat.replace('-', ' · Platz ') : KabGaesteliste.zoneOf(p.note) ? KabGaesteliste.zoneOf(p.note) + ' · Tisch folgt' : 'Platz folgt';

  window.startDashboard = (load, onData = () => {}) => {
    const view = el('view-buchungen'), status = el('dash-status'), tip = el('dash-tip');
    const hall = el('view-saal');
    let selected = null, loading = false, loadedAt = 0;

    function tooltip(node, text) {
      const open = () => {
        tip.textContent = text;
        tip.hidden = false;
        const box = node.getBoundingClientRect(), own = tip.getBoundingClientRect();
        tip.style.left = Math.max(8, Math.min(innerWidth - own.width - 8, box.left + box.width / 2 - own.width / 2)) + 'px';
        tip.style.top = (box.top > own.height + 12 ? box.top - own.height - 8 : box.bottom + 8) + 'px';
      };
      const close = () => { tip.hidden = true; };
      node.addEventListener('pointerenter', open);
      node.addEventListener('pointerleave', close);
      node.addEventListener('focus', open);
      node.addEventListener('blur', close);
    }

    function tiles(target, items) {
      target.replaceChildren(...items.map(([value, label]) => {
        const box = make('div', 'dash-tile');
        box.append(make('span', '', label), make('strong', '', value));
        return box;
      }));
    }

    function renderTotals() {
      const known = shows.filter(s => s.rows);
      const rows = known.flatMap(s => s.rows);
      const open = rows.filter(r => !r.seat).length;
      const capacity = known.filter(s => !s.closed).length * seats;
      tiles(el('dash-totals'), [
        [String(rows.length), 'Gebuchte Tickets'],
        [String(known.reduce((sum, s) => sum + reservations(s.rows).length, 0)), 'Reservierungen'],
        [percent(rows.length, capacity), 'Auslastung der Saison'],
        [euro(rows.length * PRICE), 'Erwarteter Eintritt vor Ort'],
        [String(open), 'Tickets ohne festen Platz']
      ]);
    }

    function renderShows() {
      el('dash-shows').replaceChildren(...shows.map(s => {
        const row = make('button', 'dash-show');
        row.type = 'button';
        row.setAttribute('aria-pressed', String(s === selected));
        const name = make('span', 'dash-date');
        name.append(make('b', '', s.date), make('small', '', [s.time, s.name].filter(Boolean).join(' · ')));
        const bar = make('span', 'dash-bar');
        const count = make('span', 'dash-count');
        if (!s.rows) count.textContent = 'nicht geladen';
        else {
          const fixed = s.rows.filter(r => r.seat).length, open = s.rows.length - fixed;
          for (const [kind, n] of [['fixed', fixed], ['open', open]]) if (n) {
            const part = make('i', kind);
            part.style.width = n / seats * 100 + '%';
            bar.append(part);
          }
          count.append(make('b', '', s.closed && !s.rows.length ? '–' : String(s.rows.length)));
          const text = s.closed ? 'Nicht online buchbar' :
            `${s.rows.length} von ${seats} gebucht (${percent(s.rows.length, seats)}) · ${fixed} mit Platz, ${open} ohne · ${seats - s.rows.length} frei`;
          row.setAttribute('aria-label', s.label + ': ' + text);
          tooltip(row, text);
        }
        row.append(name, bar, count);
        row.onclick = () => { selected = s; render(); if (innerWidth < 900) el('dash-detail').scrollIntoView({ block: 'start' }); };
        return row;
      }));
    }

    function renderHall(rows) {
      const taken = new Map(rows.filter(r => r.seat).map(r => [r.seat, r]));
      const zones = [...new Set(tables.map(t => t.bereich))].reverse();
      el('dash-hall').replaceChildren(...zones.map(zone => {
        const line = make('div', 'dash-zone');
        const list = make('div', 'dash-tables');
        for (const t of tables.filter(t => t.bereich === zone)) {
          const guests = Array.from({ length: t.cap }, (_, i) => taken.get(t.nr + '-' + (i + 1)));
          const used = guests.filter(Boolean).length;
          const box = make('div', 'dash-table' + (used === t.cap ? ' full' : ''));
          box.tabIndex = 0;
          const dots = make('span', 'dash-dots');
          dots.append(...guests.map(g => make('i', g ? 'on' : '')));
          box.append(make('b', '', String(t.nr)), dots, make('small', '', used + '/' + t.cap));
          const names = guests.flatMap((g, i) => g ? [(i + 1) + ' ' + g.name] : []);
          const text = `Tisch ${t.nr}: ${used} von ${t.cap} belegt` + (names.length ? '\n' + names.join('\n') : '');
          box.setAttribute('role', 'img');
          box.setAttribute('aria-label', text.replaceAll('\n', ', '));
          tooltip(box, text);
          list.append(box);
        }
        // Gebucht im Bereich, auch ohne zugeteilten Tisch
        const here = tables.filter(t => t.bereich === zone);
        const booked = rows.filter(r => r.seat ? here.some(t => t.nr === Number(r.seat.split('-')[0])) : KabGaesteliste.zoneOf(r.note) === zone).length;
        const name = make('span', 'dash-zone-name', zone);
        name.append(make('small', '', `${booked} von ${here.reduce((sum, t) => sum + t.cap, 0)}`));
        line.append(name, list);
        return line;
      }));
    }

    function renderList(rows) {
      const query = el('dash-search').value.trim().toLowerCase();
      const all = reservations(rows);
      const hits = all.filter(r => !query || [r.booker, r.note, ...r.people.flatMap(p => [p.name, place(p)])].join(' ').toLowerCase().includes(query));
      el('dash-list').replaceChildren(...hits.map(r => {
        const line = make('tr');
        const guests = make('td');
        for (const p of r.people) {
          const guest = make('div', 'dash-guest');
          guest.append(make('span', '', p.name), make('small', p.seat ? '' : 'open', place(p)));
          guests.append(guest);
        }
        const booker = make('td', 'dash-booker', r.booker);
        const time = KabGaesteliste.bookedAt(r.people[0].created);
        if (time.day) booker.append(make('small', '', time.day + ' · ' + time.clock + ' Uhr'));
        const { wishes, verein, hint } = KabGaesteliste.unpackNote(r.note);
        const notes = [...wishes, verein && 'Verein ' + verein, hint].filter(Boolean).join(' · ');
        line.append(booker, make('td', 'num', String(r.people.length)), guests,
          make('td', '', notes || '–'), make('td', 'num', euro(r.people.length * PRICE)));
        [['Gebucht von'], ['Personen'], ['Gäste und Plätze'], ['Wünsche und Hinweise'], ['Eintritt']].forEach(([name], i) => { line.cells[i].dataset.label = name; });
        return line;
      }));
      el('dash-table').hidden = !hits.length;
      el('dash-empty').hidden = Boolean(hits.length);
      el('dash-empty').textContent = all.length ? 'Kein Treffer für diese Suche.' : 'Für diese Vorstellung gibt es noch keine Reservierungen.';
    }

    function renderDetail() {
      const rows = selected?.rows;
      el('dash-detail').hidden = !rows;
      if (!rows) return;
      el('dash-title').textContent = selected.label;
      tiles(el('dash-show-totals'), [
        [`${rows.length} von ${seats}`, 'Gebuchte Tickets'],
        [selected.closed ? '–' : String(seats - rows.length), 'Noch frei'],
        [String(reservations(rows).length), 'Reservierungen'],
        [euro(rows.length * PRICE), 'Erwarteter Eintritt']
      ]);
      const open = rows.filter(r => !r.seat).length;
      el('dash-open').textContent = open ? people(open) + ' ohne festen Platz. Die Zuteilung erfolgt im Saalplan.' : '';
      el('dash-export').disabled = el('dash-plan').disabled = !rows.length;
      renderHall(rows);
      renderList(rows);
    }
    function render() { tip.hidden = true; renderTotals(); renderShows(); renderDetail(); }

    async function refresh() {
      if (loading) return;
      loading = true;
      el('dash-refresh').disabled = true;
      status.textContent = 'Buchungen werden geladen …';
      const queue = [...shows];
      let failed = 0;
      const worker = async () => {
        for (let s; (s = queue.shift());) {
          try { s.rows = await load(s.key); } catch { failed++; }
        }
      };
      await Promise.all(Array.from({ length: 4 }, worker));
      loading = false;
      loadedAt = Date.now();
      el('dash-refresh').disabled = false;
      const time = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      status.textContent = failed ? `${failed} von ${shows.length} Terminen konnten nicht geladen werden. Bitte Verbindung prüfen und aktualisieren.` : `Stand ${time} Uhr`;
      // Beim ersten Laden die nächste Vorstellung mit Buchungen zeigen.
      if (!selected) selected = shows.find(s => s.rows?.length) || shows.find(s => s.rows) || null;
      const top = scrollY;
      render();
      el('dash-all').disabled = !shows.some(s => s.rows?.length);
      scrollTo(0, top);
      onData(shows);
    }

    const visible = () => (view.classList.contains('active') || hall.classList.contains('active')) && !document.hidden;
    const check = () => { if (visible() && Date.now() - loadedAt > 60000) refresh(); };
    for (const node of [view, hall]) new MutationObserver(check).observe(node, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', check);
    setInterval(check, 15000);
    addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });
    el('dash-refresh').onclick = refresh;
    el('dash-search').oninput = () => { if (selected?.rows) renderList(selected.rows); };
    el('dash-export').onclick = () => XLSX.writeFile(
      KabGaesteliste.workbook(selected.rows, selected.label, KabParse.defaultTables(), XLSX), 'Kabaeuske_Reservierungen_' + selected.key + '.xlsx');
    // Eine Mappe für alle Termine, vor dem Speichern mit frischen Daten.
    el('dash-all').onclick = async () => {
      el('dash-all').disabled = true;
      await refresh();
      if (shows.some(s => !s.rows)) status.textContent = 'Nicht alle Termine sind geladen. Bitte Verbindung prüfen und erneut versuchen.';
      else XLSX.writeFile(KabGaesteliste.seasonWorkbook(shows, XLSX, new Date(), PRICE), 'Kabaeuske_Alle_Buchungen_' + new Date().toLocaleDateString('sv-SE') + '.xlsx');
      el('dash-all').disabled = false;
    };
    // Öffnet die Vorstellung im Saalplan, mit ihrem gespeicherten Plan, falls es schon einen gibt.
    el('dash-plan').addEventListener('click', () => {
      el('performance').value = selected.key;
      el('performance').dispatchEvent(new Event('change'));
    });
    refresh();
  };
})();
