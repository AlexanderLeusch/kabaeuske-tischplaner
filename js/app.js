/* -KABÄUSKE- Tischplaner – Oberfläche */
window.startPlanner = function (storage) {
  'use strict';
  const P = window.KabParse, A = window.KabAllocate;
  const STORE = 'kabaeuske-tischplaner-v1';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const state = {
    guests: [],        // {id, vorname, nachname, gruppe, praef, bemerkung}
    tables: P.defaultTables(),
    assign: {},        // guestId → tableId
    pins: {},          // guestId → tableId (manuell fixiert)
    fileName: '',
    fileWarnings: [],
    info: [],
    show: null,        // Vorstellung, zu der die geladenen Buchungen gehören
    sign: '',          // Stand der Buchungen beim Laden, erkennt spätere Änderungen
    plans: {},         // gespeicherte Pläne der übrigen Vorstellungen
  };
  let prefs = [];      // Auswertung je Gast (Index wie guests)
  let evalRes = null;
  const seatNumbers = new Map(); // Gast-ID → Platz innerhalb seines Tischs
  const byTable = new Map(); // Tisch-ID → Gastindizes in Platzreihenfolge
  const hasBookings = () => state.guests.some(g => 'reservedSeat' in g);
  const lockedTable = id => state.guests.some(g => g.reservedSeat && state.assign[g.id] === id);
  let busy = false;
  let homeMode = false; // Startseite trotz geladener Liste anzeigen

  /* ---------- Speichern ---------- */
  const PLAN = ['guests', 'tables', 'assign', 'pins', 'fileName', 'fileWarnings', 'info', 'show', 'sign'];
  const snapshot = () => Object.fromEntries(PLAN.map(k => [k, state[k]]));
  // Den Plan der bisherigen Vorstellung behalten, bevor eine andere geladen wird.
  function stash() {
    if (state.show && state.guests.length) state.plans[state.show] = snapshot();
  }
  function save() {
    try {
      storage.setItem(STORE, JSON.stringify({ ...snapshot(), plans: state.plans }));
    } catch (e) { /* Speicher voll oder gesperrt – egal */ }
  }
  function load() {
    try {
      const d = JSON.parse(storage.getItem(STORE) || 'null');
      if (d && Array.isArray(d.guests)) Object.assign(state, d);
    } catch (e) { /* ignorieren */ }
  }

  /* ---------- Hilfen ---------- */
  const fullName = g => `${g.vorname} ${g.nachname}`.trim();
  const tableById = id => state.tables.find(t => t.id === id);
  const groupColor = (() => {
    const cache = new Map();
    const hues = [292, 330, 262, 200, 160, 25, 45, 350, 310, 230, 180, 10];
    return key => {
      if (!key) return 'transparent';
      if (!cache.has(key)) {
        let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
        cache.set(key, `hsl(${hues[h % hues.length] + (h >> 8) % 14}, ${42 + (h >> 4) % 20}%, ${52 + (h >> 12) % 14}%)`);
      }
      return cache.get(key);
    };
  })();
  const ZONE_LABEL = Object.fromEntries(P.ZONES.map(z => [z.tag, z.label]));
  const ZONE_ICON = Object.fromEntries(P.ZONES.map(z => [z.tag, z.icon]));
  const ST_ICON = { ok: '✓', teil: '◐', nein: '✗', konflikt: '!', neutral: '' };
  const ST_TEXT = { ok: 'alle Wünsche erfüllt', teil: 'Wünsche teilweise erfüllt', nein: 'Wunsch nicht erfüllt', konflikt: 'Konflikt', neutral: 'keine Wünsche' };

  function toast(msg, ms = 2600) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, ms);
  }

  function reanalyze() {
    prefs = P.analyze(state.guests);
    evaluate();
  }
  function evaluate() {
    evalRes = state.guests.length ? A.evaluate(state.guests, prefs, state.tables, state.assign) : null;
    // Jede Ansicht verwendet dieselbe Nummerierung, auch bei Lücken zwischen Reservierungen.
    seatNumbers.clear();
    byTable.clear();
    for (const t of state.tables) byTable.set(t.id, []);
    state.guests.forEach((g, i) => byTable.get(state.assign[g.id])?.push(i));
    for (const list of byTable.values()) {
      list.sort((a, b) => (state.guests[a].gruppe || '').localeCompare(state.guests[b].gruppe || '') || state.guests[a].nachname.localeCompare(state.guests[b].nachname, 'de'));
      const reserved = new Set(list.map(i => state.guests[i].reservedSeat).filter(Boolean));
      let next = 1;
      for (const i of list) {
        const g = state.guests[i];
        while (reserved.has(next)) next++;
        seatNumbers.set(g.id, g.reservedSeat || next++);
      }
      if (reserved.size) list.sort((a, b) => seatNumbers.get(state.guests[a].id) - seatNumbers.get(state.guests[b].id));
    }
  }
  const hasPlan = () => state.guests.length && Object.keys(state.assign).length > 0;

  /* ---------- Navigation ---------- */
  function show(view, home = false) {
    if (view === 'excel') { view = 'gaeste'; home = true; }
    homeMode = home;
    $$('.step').forEach(b => {
      const current = b.dataset.view === (home ? 'excel' : view);
      b.classList.toggle('active', current);
      b.setAttribute('aria-selected', String(current));
    });
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    if (view === 'saal') {
      renderSaal();
      if (state.guests.length && (state.fresh || (!hasPlan() && !hasBookings()))) run();
    }
    if (view === 'tische') renderTables();
    if (view === 'gaeste') renderGuests();
    history.replaceState(null, '', home ? location.pathname : '#' + view);
    window.scrollTo(0, 0);
  }
  const goHome = () => { closeDrawer(); show('gaeste', true); };
  $('#btn-home').addEventListener('click', goHome);
  $('#btn-resume').addEventListener('click', () => show(hasPlan() ? 'saal' : 'gaeste'));

  function resetAll() {
    if ((state.guests.length || Object.keys(state.plans).length) && !confirm('Alles zurücksetzen?\n\nGästeliste, Tischpläne aller Vorstellungen, Fixierungen und geänderte Tische werden auf diesem Gerät gelöscht. Onlinebuchungen bleiben bestehen. Das kann nicht rückgängig gemacht werden.\n\nTipp: Vorher über „Excel“ den Tischplan sichern.')) return;
    storage.removeItem(STORE);
    Object.assign(state, { guests: [], tables: P.defaultTables(), assign: {}, pins: {}, fileName: '', fileWarnings: [], info: [], fresh: false, show: null, sign: '', plans: {} });
    $('#guest-search').value = '';
    $('#only-warn').checked = $('#only-pref').checked = false;
    reanalyze(); updateTopButtons();
    goHome();
    toast('Alles zurückgesetzt. Du kannst eine neue Gästeliste laden.');
  }
  $('#btn-reset').addEventListener('click', resetAll);
  $('#btn-reset2').addEventListener('click', resetAll);
  $$('.step').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
  document.addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if (g) show(g.dataset.goto); });

  // Ein lokaler Schnappschuss. Änderungen im Plan werden nicht an die Buchungsseite gesendet.
  const signature = rows => JSON.stringify(rows.map(r => [r.name, r.booker, r.seat, r.note, r.group]));
  window.currentPlan = () => ({ show: state.show, count: state.guests.length, changed: rows => signature(rows) !== state.sign });
  // Wechselt zur Vorstellung. Ein vorhandener Plan bleibt je Vorstellung erhalten.
  window.openBookings = async (rows, date, key) => {
    if (busy) { toast('Bitte warte, bis die Verteilung abgeschlossen ist.'); return false; }
    const plan = key === state.show ? snapshot() : state.plans[key];
    if (!plan) return window.importBookings(rows, date, key);
    if (plan.sign !== signature(rows) && confirm(`Seit der letzten Planung für ${date} haben sich die Buchungen geändert (${plan.guests.length} Personen damals, ${rows.length} jetzt).\n\nNeu laden und verteilen? Eigene Verschiebungen dieses Plans gehen dabei verloren. „Abbrechen“ zeigt den bisherigen Plan.`)) return window.importBookings(rows, date, key, true);
    if (key !== state.show) {
      if (!state.show && state.guests.length && !confirm('Die geladene Excel-Gästeliste durch den Plan dieser Vorstellung ersetzen?')) return false;
      stash();
      Object.assign(state, plan, { fresh: false });
      delete state.plans[key];
      selectedId = null;
      reanalyze(); save(); updateTopButtons();
    }
    show('saal');
    return true;
  };
  window.importBookings = async (rows, date, key = null, confirmed = false) => {
    if (busy) { toast('Bitte warte, bis die Verteilung abgeschlossen ist.'); return false; }
    if (!Array.isArray(rows) || !rows.length) { toast('Keine Buchungen zum Importieren.'); return false; }
    const tables = P.defaultTables(), guests = [], pins = {};
    const list = window.KabGaesteliste.toGuests(rows);
    const ids = new Set(), seats = new Set();
    for (const row of rows) {
      const { id, name, seat } = row || {};
      if (typeof id !== 'string' || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id) ||
          ids.has(id) || typeof name !== 'string' || !name.trim()) {
        toast('Ungültige oder doppelte Buchung. Die aktuelle Planung bleibt erhalten.');
        return false;
      }
      ids.add(id);
      // Die temporäre Import-ID wird nur zur Prüfung auf doppelte Einträge verwendet.
      const localId = 'booking-' + ids.size;
      let reservedSeat = null;
      if (seat !== null) {
        const match = typeof seat === 'string' && /^([1-9]\d*)-([1-9]\d*)$/.exec(seat);
        const table = match && tables.find(t => t.nr === Number(match[1]));
        if (!table || Number(match[2]) > table.cap || seats.has(seat)) {
          toast('Ungültiger oder doppelt gebuchter Platz. Die aktuelle Planung bleibt erhalten.');
          return false;
        }
        seats.add(seat);
        reservedSeat = Number(match[2]);
        pins[localId] = table.id;
      }
      const { vorname, nachname, gruppe, praef, bemerkung, verein, bereich } = list[ids.size - 1];
      guests.push({ id: localId, vorname, nachname, gruppe, praef, bemerkung, verein, bereich, reservedSeat });
    }
    const kept = state.show && state.show !== key;
    if (!confirmed && !kept && (state.guests.length || JSON.stringify(state.tables) !== JSON.stringify(P.defaultTables())) && !confirm(`${guests.length} Reservierungen für ${date} laden und verteilen?\n\nDie bisherige Gästeliste, Tischkonfiguration und Verteilung werden ersetzt. ${seats.size} feste Plätze bleiben reserviert. Änderungen im Plan gelten nur auf diesem Gerät.`)) return false;
    clearTimeout(prefTimer);
    if (kept) stash();
    delete state.plans[key];
    const fileName = date ? `Buchungen · ${date}` : 'Buchungen';
    Object.assign(state, { guests, tables, pins, assign: { ...pins }, fileName, fileWarnings: [], info: [], fresh: false, show: key, sign: signature(rows) });
    selectedId = Object.values(pins)[0] || null;
    $('#guest-search').value = '';
    $('#only-warn').checked = $('#only-pref').checked = false;
    reanalyze(); save(); updateTopButtons(); show('saal');
    if (guests.length > seats.size) await run();
    else toast('Alle reservierten Plätze übernommen.');

    return true;
  };

  /* ---------- Datei laden ---------- */
  async function loadFile(file) {
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      useWorkbook(wb, file.name);
    } catch (err) {
      console.error(err);
      toast('Die Datei konnte nicht gelesen werden: ' + err.message, 6000);
    }
  }
  function useWorkbook(wb, name) {
    const data = P.readWorkbook(wb, XLSX);
    if (!data.guests.length) { toast('In der Datei wurden keine Gäste gefunden.', 5000); return; }
    homeMode = false;
    stash(); state.show = null; state.sign = '';
    state.guests = data.guests;
    if (data.tablesFromFile) state.tables = data.tables;
    // Selbst gewählte Stühle aus dem Reservierungs-Export bleiben gesperrt, der Rest wird verteilt.
    const fixed = data.guests.some(g => g.festPlatz);
    for (const g of data.guests) {
      if (fixed) g.reservedSeat = g.festPlatz;
      delete g.festTisch; delete g.festPlatz;
    }
    state.pins = data.pins; state.assign = { ...data.pins }; state.info = [];
    state.fresh = data.guests.length > Object.keys(data.pins).length;
    state.fileName = name;
    state.fileWarnings = data.warnings.concat(data.tablesFromFile ? [] : ['Kein Blatt „Tische“ gefunden – es wird die Standard-Belegung des Saals verwendet (änderbar unter „Tische“).']);
    reanalyze(); save();
    show('gaeste'); updateTopButtons();
    toast(`${data.guests.length} Gäste aus „${name}“ geladen.`);
  }
  async function loadSample() {
    try {
      const res = await fetch('vorlage/Kabaeuske_Gaesteliste_Beispiel.xlsx');
      if (!res.ok) throw new Error(res.status);
      useWorkbook(XLSX.read(await res.arrayBuffer(), { type: 'array' }), 'Beispiel (fiktive Gäste)');
    } catch (e) {
      toast('Beispiel konnte nicht geladen werden. Bitte die Seite über den Webserver/GitHub Pages öffnen oder die Beispiel-Excel herunterladen und hereinziehen.', 7000);
    }
  }
  ['#file', '#file2'].forEach(s => $(s).addEventListener('change', e => { if (e.target.files[0]) loadFile(e.target.files[0]); e.target.value = ''; }));
  $('#btn-sample').addEventListener('click', loadSample);
  const dz = $('#dropzone');
  ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, () => dz.classList.remove('over')));
  dz.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]); });
  // Datei irgendwo auf der Gästeseite fallen lassen
  document.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  document.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files[0] && !e.target.closest('#dropzone')) { e.preventDefault(); loadFile(e.dataTransfer.files[0]); show('gaeste'); } });

  /* ---------- 1 · Gästeliste ---------- */
  function prefTags(p) {
    const out = [];
    for (const t of p.together) out.push(`<span class="tag with${t.fuzzy ? ' fuzzy' : ''}" title="${esc(t.ids.map(i => fullName(state.guests[i])).join(', '))}">🤝 ${esc(t.label)}${t.ids.length > 1 ? ' · ' + t.ids.length : ''}</span>`);
    for (const t of p.avoid) out.push(`<span class="tag avoid${t.fuzzy ? ' fuzzy' : ''}" title="${esc(t.ids.map(i => fullName(state.guests[i])).join(', '))}">🚫 ${esc(t.label)}</span>`);
    for (const z of p.zones) out.push(`<span class="tag zone">${ZONE_ICON[z]} ${esc(ZONE_LABEL[z])}</span>`);
    if (p.area) out.push(`<span class="tag zone" title="Bei der Reservierung gewählt">🎟 ${esc(p.area)}</span>`);
    if (p.table != null) out.push(`<span class="tag table"># Tisch ${p.table}</span>`);
    for (const n of p.notes) out.push(`<span class="tag note" title="nicht verplant, nur Notiz">„${esc(n)}“</span>`);
    return out.join('');
  }

  function renderGuests() {
    const has = state.guests.length > 0;
    const intro = !has || homeMode;
    $('#intro').hidden = !intro;
    $('#guest-panel').hidden = intro;
    $('#resume').hidden = !has;
    if (has) {
      const placed = Object.keys(state.assign).length;
      $('#resume-text').textContent = `${state.fileName || 'Gästeliste'} · ${state.guests.length} Gäste` + (placed ? ' · Tischplan vorhanden' : '');
    }
    if (intro) return;
    $('#file-name').textContent = state.fileName ? '· ' + state.fileName : '';
    const groups = new Set(state.guests.map(g => g.gruppe).filter(Boolean));
    const withPref = prefs.filter(p => p.together.length || p.avoid.length || p.zones.length || p.table != null).length;
    const warnCount = prefs.filter(p => p.warnings.length).length;
    const seats = state.tables.reduce((s, t) => s + t.cap, 0);
    $('#guest-kpis').innerHTML = [
      kpi(state.guests.length, 'Gäste'),
      kpi(groups.size, 'Gruppen / Buchungen'),
      kpi(withPref, 'mit erkannten Wünschen'),
      kpi(warnCount, 'Hinweise zur Prüfung', warnCount ? 'warn' : 'good'),
      kpi(`${seats}`, `Plätze an ${state.tables.length} Tischen`, seats < state.guests.length ? 'bad' : ''),
    ].join('');
    const fw = $('#file-warnings');
    fw.hidden = !state.fileWarnings.length;
    fw.innerHTML = state.fileWarnings.length ? '<strong>Beim Einlesen aufgefallen:</strong><ul>' + state.fileWarnings.map(w => `<li>${esc(w)}</li>`).join('') + '</ul>' : '';

    const q = P.norm($('#guest-search').value);
    const onlyWarn = $('#only-warn').checked, onlyPref = $('#only-pref').checked;
    const rows = [];
    let lastGroup = null;
    state.guests.forEach((g, i) => {
      const p = prefs[i];
      if (onlyWarn && !p.warnings.length) return;
      if (onlyPref && !g.praef) return;
      if (q && !P.norm([g.vorname, g.nachname, g.gruppe, g.praef, g.bemerkung].join(' ')).includes(q)) return;
      const t = tableById(state.assign[g.id]);
      const newGroup = g.gruppe !== lastGroup; lastGroup = g.gruppe;
      rows.push(`<tr class="${newGroup ? 'group-start' : ''}" data-i="${i}">
        <td class="muted">${i + 1}</td>
        <td><span class="gname">${esc(fullName(g))}</span>${g.bemerkung ? `<div class="gnote">${esc(g.bemerkung)}</div>` : ''}</td>
        <td><span class="grp-dot" style="background:${groupColor(g.gruppe)}"></span>${esc(g.gruppe) || '<span class="muted">–</span>'}</td>
        <td><textarea rows="1" data-pref="${i}" placeholder="${i === 0 ? 'z. B. mit Familie Becker; vorne' : ''}">${esc(g.praef)}</textarea></td>
        <td><div class="tags">${prefTags(p)}</div>${p.warnings.map(w => `<div class="warn-line">${esc(w)}</div>`).join('')}</td>
        <td>${t ? `<strong>${t.nr}</strong> · Platz ${seatNumbers.get(g.id)}${g.reservedSeat ? ' (reserviert)' : ''}` : '<span class="muted">–</span>'}</td>
      </tr>`);
    });
    $('#guest-table tbody').innerHTML = rows.join('') || '<tr><td colspan="6" class="muted" style="padding:20px">Keine Einträge für diesen Filter.</td></tr>';
  }
  function kpi(v, l, cls = '') {
    return `<div class="kpi ${cls}"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  }
  ['#guest-search', '#only-warn', '#only-pref'].forEach(s => $(s).addEventListener('input', renderGuests));
  let prefTimer;
  $('#guest-table').addEventListener('input', e => {
    const ta = e.target.closest('textarea[data-pref]');
    if (!ta) return;
    const i = +ta.dataset.pref;
    state.guests[i].praef = ta.value;
    clearTimeout(prefTimer);
    prefTimer = setTimeout(() => {
      reanalyze(); save();
      const row = ta.closest('tr');
      const p = prefs[i];
      row.children[4].innerHTML = `<div class="tags">${prefTags(p)}</div>${p.warnings.map(w => `<div class="warn-line">${esc(w)}</div>`).join('')}`;
    }, 350);
  });
  $('#guest-table').addEventListener('change', e => { if (e.target.matches('textarea[data-pref]')) renderGuests(); });

  /* ---------- 2 · Tische ---------- */
  const TAGS = ['vorne', 'hinten', 'empore', 'barrierefrei', 'rand'];
  function renderTables() {
    const seats = state.tables.reduce((s, t) => s + t.cap, 0);
    const n = state.guests.length;
    $('#table-kpis').innerHTML = [
      kpi(state.tables.length, 'Tische'),
      kpi(seats, 'Plätze gesamt'),
      kpi(n || '–', 'Gäste'),
      kpi(n ? seats - n : '–', n && seats < n ? 'Plätze fehlen!' : 'freie Plätze', n && seats < n ? 'bad' : 'good'),
      kpi(state.tables.length ? (seats / state.tables.length).toFixed(1).replace('.', ',') : '–', 'Plätze je Tisch (Ø)'),
    ].join('');
    $('#table-table tbody').innerHTML = state.tables.map((t, i) => `<tr data-ti="${i}">
      <td><input type="number" min="1" data-f="nr" value="${t.nr}" ${lockedTable(t.id) ? 'disabled title="Feste Reservierungen"' : ''}></td>
      <td><input type="text" list="bereiche" data-f="bereich" value="${esc(t.bereich)}"></td>
      <td><input type="number" min="1" max="30" data-f="cap" value="${t.cap}" ${lockedTable(t.id) ? 'disabled title="Feste Reservierungen"' : ''}></td>
      <td><div class="tags">${TAGS.map(tag => `<span class="tag tag-toggle ${t.tags.includes(tag) ? 'on' : ''}" data-tag="${tag}">${ZONE_ICON[tag]} ${ZONE_LABEL[tag]}</span>`).join('')}</div></td>
      <td><input type="text" data-f="name" value="${esc(t.name)}" placeholder="z. B. Ehrentisch"></td>
      <td><button class="icon-btn" data-del="${i}" title="Tisch entfernen" ${lockedTable(t.id) ? 'disabled' : ''}>🗑</button></td>
    </tr>`).join('');
  }
  function tablesChanged() {
    state.tables.forEach(t => { t.id = 't' + t.nr; });
    // Zuordnungen zu nicht mehr existierenden Tischen entfernen
    const ids = new Set(state.tables.map(t => t.id));
    for (const k of Object.keys(state.assign)) if (!ids.has(state.assign[k])) delete state.assign[k];
    for (const k of Object.keys(state.pins)) if (!ids.has(state.pins[k])) delete state.pins[k];
    evaluate(); save();
  }
  $('#table-table').addEventListener('change', e => {
    const tr = e.target.closest('tr[data-ti]'); if (!tr) return;
    const t = state.tables[+tr.dataset.ti], f = e.target.dataset.f;
    if (!f) return;
    if ((f === 'nr' || f === 'cap') && lockedTable(t.id)) return;
    if (f === 'nr') {
      const nr = parseInt(e.target.value, 10);
      if (!nr || state.tables.some(x => x !== t && x.nr === nr)) { toast('Diese Tischnummer gibt es schon.'); e.target.value = t.nr; return; }
      const oldId = t.id; t.nr = nr;
      for (const m of [state.assign, state.pins]) for (const k in m) if (m[k] === oldId) m[k] = 't' + nr;
    } else if (f === 'cap') {
      const cap = Math.max(1, parseInt(e.target.value, 10) || 1);
      if (hasBookings() && cap < byTable.get(t.id).length) {
        e.target.value = t.cap;
        toast('Verschiebe zuerst die überzähligen Gäste.');
        return;
      }
      t.cap = cap;
    }
    else t[f] = e.target.value.trim();
    tablesChanged(); renderTables();
  });
  $('#table-table').addEventListener('click', e => {
    const tg = e.target.closest('.tag-toggle');
    if (tg) {
      const t = state.tables[+tg.closest('tr').dataset.ti];
      const tag = tg.dataset.tag;
      t.tags = t.tags.includes(tag) ? t.tags.filter(x => x !== tag) : [...t.tags, tag];
      tablesChanged(); renderTables(); return;
    }
    const del = e.target.closest('[data-del]');
    if (del) {
      const t = state.tables[+del.dataset.del];
      if (lockedTable(t.id)) return;
      const n = Object.values(state.assign).filter(id => id === t.id).length;
      if (n && !confirm(`An Tisch ${t.nr} sitzen ${n} Gäste. Tisch trotzdem entfernen? Die Gäste sind danach ohne Tisch.`)) return;
      state.tables.splice(+del.dataset.del, 1);
      tablesChanged(); renderTables();
    }
  });
  $('#btn-table-add').addEventListener('click', () => {
    const nr = Math.max(0, ...state.tables.map(t => t.nr)) + 1;
    const last = state.tables[state.tables.length - 1];
    state.tables.push({ id: 't' + nr, nr, name: '', bereich: last ? last.bereich : 'Parkett', cap: last ? last.cap : 8, tags: last ? [...last.tags] : [] });
    tablesChanged(); renderTables();
  });
  $('#btn-table-reset').addEventListener('click', () => {
    if (!confirm('Tische auf die Standard-Belegung des Saals zurücksetzen (18 Tische)?')) return;
    state.tables = P.defaultTables();
    tablesChanged(); renderTables();
  });

  /* ---------- 3 · Saalplan ---------- */
  function gastChip(i) {
    const g = state.guests[i];
    const st = evalRes ? evalRes.perGuest[i].status : 'neutral';
    const pinned = state.pins[g.id] != null;
    return `<button class="gast" draggable="${!g.reservedSeat}" data-g="${i}" title="${esc(fullName(g))}${g.gruppe ? ' · ' + esc(g.gruppe) : ''} – ${ST_TEXT[st]}" ${g.reservedSeat ? 'style="cursor:pointer"' : ''}>
      <span class="gbar" style="background:${groupColor(g.gruppe)}"></span>
      ${seatNumbers.has(g.id) ? `<strong>Platz ${seatNumbers.get(g.id)}</strong>` : ''}
      <span class="gn">${esc(g.vorname)} <strong>${esc(g.nachname)}</strong></span>
      ${g.reservedSeat ? '<span class="pin" title="Fest reserviert">🔒</span>' : pinned ? '<span class="pin" title="fixiert">📌</span>' : ''}
      <span class="st ${st}">${ST_ICON[st]}</span></button>`;
  }

  function ebenen() {
    // Reihenfolge der Bereiche wie in der Tischliste (von der Bühne aus)
    const order = [];
    for (const t of state.tables) if (!order.includes(t.bereich || 'Saal')) order.push(t.bereich || 'Saal');
    return order.map(b => ({ name: b, tables: state.tables.filter(t => (t.bereich || 'Saal') === b) }));
  }

  let selectedId = null;
  const details = document.createElement('section');
  details.id = 'selected-table';
  details.className = 'side-block';
  details.setAttribute('aria-live', 'polite');
  $('#sidebar').prepend(details);

  function selectTable(id, list) {
    selectedId = id;
    for (const button of $$('#saal .tisch')) {
      button.setAttribute('aria-pressed', String(button.dataset.table === id));
    }
    const t = tableById(id);
    if (!t) {
      details.innerHTML = '<p>Es sind keine Tische angelegt.</p><button class="btn" data-goto="tische">Tische anlegen</button>';
      return;
    }
    const free = t.cap - list.length;
    const occupancy = free < 0 ? `${-free} zu viel` : free ? `${free} frei` : 'Voll';
    details.innerHTML = `<header>
      <h3>Tisch ${t.nr}</h3>
      <span class="availability ${free < 0 ? 'ueber' : ''}">${occupancy}</span>
      </header>
      ${t.name ? `<strong>${esc(t.name)}</strong>` : ''}
      <p class="muted small">${esc(t.bereich || 'Saal')} · ${list.length} von ${t.cap} Plätzen belegt</p>
      <div class="tags">${t.tags.map(x => `<span class="tag">${esc(ZONE_LABEL[x] || x)}</span>`).join('')}</div>
      ${list.length ? `<div class="chips">${list.map(gastChip).join('')}</div>` :
        state.guests.length ? '<p class="muted small">Ziehe einen Gast auf diesen Tisch oder tippe auf einen Namen, um ihn hierher zu setzen.</p>' :
        '<button class="btn ghost" data-goto="gaeste">Gästeliste laden</button>'}`;
  }

  function roomSummary(placed, total, ev) {
    const metric = (label, pct, path) => `<div class="room-metric">
      <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>
      <span>${label}</span><strong>${pct} %</strong>
      <div class="metric-track" aria-hidden="true"><div style="width:${pct}%"></div></div>
    </div>`;
    return `<div class="placed-summary">
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r="20" stroke="#ffffff40" stroke-width="3"/>
        <circle cx="22" cy="22" r="20" stroke="#f4d2a4" stroke-width="3" pathLength="100"
          stroke-dasharray="${100 * placed / total} 100" transform="rotate(-90 22 22)"/>
        <path d="M12 30v-1a7 5 0 0 1 14 0v1M16 17a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M26 14q6 3.5 0 7M28 24q4 1 4 6"/>
      </svg>
      <span>Gäste platziert</span>
      <strong>${placed}<small> / ${total}</small></strong>
    </div>
    ${metric('Personenwünsche erfüllt', ev.wishPct, 'M12 21 4 13C-2 6 7 0 12 7c5-7 14-1 8 6Z')}
    ${metric('Bereichswünsche erfüllt', ev.zonePct, 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0')}
    <div class="room-metric conflict-total ${ev.conflicts ? 'has-conflicts' : ''}">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="${ev.conflicts ? 'M12 7v6m0 4h.01' : 'm8 12 3 3 5-6'}"/></svg>
      <span>Konflikte</span><strong>${ev.conflicts}</strong>
    </div>`;
  }

  function renderSaal() {
    $('#current-plan').textContent = state.fileName || 'Standardsaal';
    $('#plan-status').textContent = '';

    const saal = $('#saal');
    const canRun = !!state.guests.length && !!state.tables.length;
    $('#btn-run').disabled = $('#btn-rerun').disabled = !canRun || busy;
    const manualPins = state.guests.filter(g => !g.reservedSeat && state.pins[g.id]).length;
    $('#btn-unpin').disabled = !manualPins;
    evaluate();
    const unplaced = [];
    state.guests.forEach((g, i) => { if (!byTable.has(state.assign[g.id])) unplaced.push(i); });

    let html = '';
    const levels = ebenen();
    for (let level = levels.length - 1; level >= 0; level--) {
      const e = levels[level];
      const occ = e.tables.reduce((s, t) => s + byTable.get(t.id).length, 0);
      const cap = e.tables.reduce((s, t) => s + t.cap, 0);
      html += `<div class="tier" data-level="${level}">
        <div class="tier-label">${esc(e.name)}<small>${occ} / ${cap}</small></div>
        <div class="tier-tables" style="--count:${Math.min(5, e.tables.length)}">`;
      for (const t of e.tables) {
        const used = byTable.get(t.id).length;
        const cls = used > t.cap ? 'ueber' : used === t.cap ? 'voll' : '';
        const label = `Tisch ${t.nr}${t.name ? ' · ' + esc(t.name) : ''} · ${esc(e.name)} · ${used} von ${t.cap} Plätzen belegt`;
        html += `<button class="tisch ${cls}" data-table="${esc(t.id)}" data-nr="${esc(t.nr)}" aria-label="${label}" title="${label}" aria-controls="selected-table">
          ${KabFurniture.tischSvg(t, new Set(byTable.get(t.id).map(i => seatNumbers.get(state.guests[i].id))))}<span class="seat-count">${used}/${t.cap}</span></button>`;
      }
      html += '</div></div>';
    }
    saal.innerHTML = html + '<div class="stage"><span>Bühne</span></div>';
    const active = byTable.has(selectedId) ? selectedId : state.tables[0]?.id;
    selectTable(active, byTable.get(active));
    saal.onclick = event => {
      const button = event.target.closest('.tisch');
      if (!button) return;
      const id = button.dataset.table;
      selectTable(id, byTable.get(id));
      $('#sidebar').scrollTop = 0;
      if ($('#sidebar').getBoundingClientRect().top >= saal.getBoundingClientRect().bottom) {
        details.scrollIntoView({ block: 'nearest' });
      }
    };
    $('#open-list').closest('.side-block').hidden = !state.guests.length;
    $('#sidebar .help').hidden = !state.guests.length;
    $('#saal-kpis').hidden = !state.guests.length;
    if (!state.guests.length) {
      $('#unplaced-block').hidden = $('#info-block').hidden = true;
      $('#pin-count').textContent = '';
      return;
    }

    // Seitenleiste
    const ev = evalRes;
    const placed = state.guests.length - unplaced.length;
    $('#saal-kpis').innerHTML = roomSummary(placed, state.guests.length, ev);
    $('#unplaced-block').hidden = !unplaced.length;
    $('#unplaced').innerHTML = unplaced.map(gastChip).join('');
    const open = [];
    ev.perGuest.forEach((e, i) => {
      for (const it of e.items) if (it.status !== 'ok') open.push({ i, it });
    });
    open.sort((a, b) => (a.it.status === 'konflikt' ? -1 : 0) - (b.it.status === 'konflikt' ? -1 : 0));
    $('#open-list').innerHTML = open.length ? open.map(({ i, it }) => `<li data-g="${i}"><span class="st ${it.status}" style="display:inline-grid;width:14px;height:14px;border-radius:50%;color:#fff;font-size:.6rem;place-items:center;margin-right:4px">${ST_ICON[it.status]}</span><strong>${esc(fullName(state.guests[i]))}</strong>: ${esc(wishLabel(it))}<span class="why">${esc(it.detail || '')}</span></li>`).join('')
      : '<li class="muted">Alle Wünsche erfüllt. 🎉</li>';
    $('#info-block').hidden = !state.info.length;
    $('#info-list').innerHTML = state.info.map(x => `<li>${esc(x)}</li>`).join('');
    $('#pin-count').textContent = manualPins ? `(${manualPins})` : '';
  }
  function wishLabel(it) {
    if (it.type === 'zone') return ZONE_LABEL[it.zone] || it.label;
    return it.label;
  }

  async function run(newVariant) {
    if (busy || !state.guests.length || !state.tables.length) return;
    busy = true;
    const prog = $('#progress'), bar = prog.querySelector('span');
    prog.hidden = false; bar.style.width = '0';
    $('#btn-run').disabled = $('#btn-rerun').disabled = true;
    try {
      const { guests, tables } = state;
      const res = await A.allocate(guests, prefs, tables, {
        pins: state.pins,
        seed: newVariant ? (Math.random() * 1e9) | 0 : 20261205,
        onProgress: p => new Promise(r => { bar.style.width = (p * 100).toFixed(0) + '%'; setTimeout(r, 0); }),
      });
      if (state.guests !== guests || state.tables !== tables) return;
      state.assign = { ...res.assign, ...state.pins };
      state.fresh = false;
      if (hasBookings()) {
        // Der Optimierer toleriert Überbelegung. Tickets dürfen keinen fiktiven Platz erhalten.
        const remaining = new Map(tables.map(t => [t.id, t.cap]));
        const ordered = [...guests].sort((a, b) => Number(!!state.pins[b.id]) - Number(!!state.pins[a.id]));
        for (const g of ordered) {
          const id = state.assign[g.id];
          if (remaining.get(id) > 0) remaining.set(id, remaining.get(id) - 1);
          else delete state.assign[g.id];
        }
      }
      state.info = res.info;
      evaluate(); save();
      renderSaal(); updateTopButtons();
      toast(`Verteilt: ${evalRes.wishPct} % der Personen-Wünsche erfüllt, ${evalRes.conflicts} Konflikte.`);
    } finally {
      busy = false;
      prog.hidden = true;
      $('#btn-run').disabled = $('#btn-rerun').disabled = false;
    }
  }
  $('#btn-run').addEventListener('click', () => run(false));
  $('#btn-rerun').addEventListener('click', () => run(true));
  $('#btn-unpin').addEventListener('click', () => {
    for (const g of state.guests) if (!g.reservedSeat) delete state.pins[g.id];
    save(); renderSaal(); toast('Manuelle Fixierungen gelöst.');
  });

  /* Drag & Drop */
  let dragIdx = null;
  document.addEventListener('dragstart', e => {
    const c = e.target.closest && e.target.closest('.gast');
    if (!c || state.guests[+c.dataset.g].reservedSeat) return;
    dragIdx = +c.dataset.g;
    c.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', 'gast:' + dragIdx);
  });
  document.addEventListener('dragend', () => { dragIdx = null; $$('.gast.dragging').forEach(x => x.classList.remove('dragging')); $$('.tisch.drop-ok').forEach(x => x.classList.remove('drop-ok')); });
  const saalEl = $('#saal');
  saalEl.addEventListener('dragover', e => {
    if (dragIdx == null) return;
    const t = e.target.closest('.tisch');
    $$('.tisch.drop-ok').forEach(x => x !== t && x.classList.remove('drop-ok'));
    if (t) { e.preventDefault(); t.classList.add('drop-ok'); }
  });
  saalEl.addEventListener('drop', e => {
    const t = e.target.closest('.tisch');
    if (!t || dragIdx == null) return;
    e.preventDefault();
    moveGuest(dragIdx, t.dataset.table, $('#move-group').checked);
  });

  function moveGuest(i, tableId, withGroup) {
    const g = state.guests[i];
    const from = state.assign[g.id];
    const who = withGroup && g.gruppe
      ? state.guests.filter(x => x.gruppe === g.gruppe && state.assign[x.id] === from)
      : [g];
    const t = tableById(tableId);
    if (!t || who.some(x => x.reservedSeat)) return;
    if (hasBookings() && tableId !== from && byTable.get(tableId).length + who.length > t.cap) {
      toast('An diesem Tisch sind zu wenige Plätze frei.'); return;
    }
    for (const x of who) { state.assign[x.id] = tableId; state.pins[x.id] = tableId; }
    evaluate(); save(); renderSaal();
    const n = state.guests.filter(x => state.assign[x.id] === tableId).length;
    toast(`${who.length > 1 ? who.length + ' Personen' : fullName(g)} → Tisch ${t.nr}${n > t.cap ? ' (überbelegt!)' : ''}`);
  }

  /* Detail-Ansicht */
  document.addEventListener('click', e => {
    const c = e.target.closest('.gast, .open-list li[data-g]');
    if (c) openDrawer(+c.dataset.g);
  });
  function openDrawer(i) {
    const g = state.guests[i], p = prefs[i], e = evalRes ? evalRes.perGuest[i] : { items: [], status: 'neutral' };
    const t = tableById(state.assign[g.id]);
    const mates = state.guests.filter(x => x.gruppe && x.gruppe === g.gruppe && x !== g);
    $('#drawer-body').innerHTML = `
      <h2 id="drawer-title">${esc(fullName(g))}</h2>
      <dl class="dl">
        <dt>Tisch</dt><dd>${t ? `<strong>Tisch ${t.nr} · Platz ${seatNumbers.get(g.id)}</strong> · ${esc(t.bereich)}` : 'noch keiner'} ${g.reservedSeat ? '🔒 Fest reserviert' : state.pins[g.id] ? '📌 fixiert' : ''}</dd>
        <dt>Gruppe</dt><dd><span class="grp-dot" style="background:${groupColor(g.gruppe)}"></span>${esc(g.gruppe || '–')}${mates.length ? `<br><small class="muted">mit ${esc(mates.map(fullName).join(', '))}</small>` : ''}</dd>
        <dt>Präferenz</dt><dd>${g.praef ? '„' + esc(g.praef) + '“' : '<span class="muted">–</span>'}${!g.praef && mates.some(m => m.praef) ? '<br><small class="muted">(Wunsch steht bei der Gruppe)</small>' : ''}</dd>
        ${g.bemerkung ? `<dt>Bemerkung</dt><dd>${esc(g.bemerkung)}</dd>` : ''}
      </dl>
      <h3>Wünsche</h3>
      <ul class="wish-list">${e.items.length ? e.items.map(it => `<li><span class="st ${it.status}">${ST_ICON[it.status] || ''}</span><div>${esc(wishLabel(it))}<small>${it.status === 'ok' ? 'erfüllt' : esc(it.detail || (it.status === 'teil' ? 'teilweise erfüllt' : 'nicht erfüllt'))}</small></div></li>`).join('') : '<li class="muted">Keine Wünsche angegeben.</li>'}
      ${p.notes.map(n => `<li><span class="st neutral" style="color:var(--muted)">i</span><div>„${esc(n)}“<small>Notiz – wird nicht automatisch berücksichtigt</small></div></li>`).join('')}
      ${p.warnings.map(w => `<li><span class="st teil">!</span><div>${esc(w)}</div></li>`).join('')}</ul>
      <div class="drawer-actions" ${g.reservedSeat ? 'hidden' : ''}>
        <label class="small muted">An Tisch setzen (wird fixiert)</label>
        <select id="drawer-move">${state.tables.map(x => `<option value="${x.id}" ${t && x.id === t.id ? 'selected' : ''}>Tisch ${x.nr} · ${esc(x.bereich)} (${evalRes ? evalRes.occ[state.tables.indexOf(x)] : 0}/${x.cap})</option>`).join('')}</select>
        <label class="check"><input type="checkbox" id="drawer-group" ${$('#move-group').checked ? 'checked' : ''}> ganze Gruppe mitnehmen</label>
        <button class="btn" id="drawer-apply">Verschieben</button>
        ${state.pins[g.id] && !g.reservedSeat ? '<button class="btn ghost" id="drawer-unpin">Fixierung lösen</button>' : ''}
      </div>`;
    $('#drawer').hidden = false;
    $('#drawer-apply').onclick = () => { moveGuest(i, $('#drawer-move').value, $('#drawer-group').checked); openDrawer(i); };
    const up = $('#drawer-unpin');
    if (up) up.onclick = () => { delete state.pins[g.id]; save(); renderSaal(); openDrawer(i); };
    $$('.gast.hl').forEach(x => x.classList.remove('hl'));
    $$(`.gast[data-g="${i}"]`).forEach(x => x.classList.add('hl'));
  }
  const closeDrawer = () => { $('#drawer').hidden = true; $$('.gast.hl').forEach(x => x.classList.remove('hl')); };
  $('#drawer-close').addEventListener('click', closeDrawer);
  $('#drawer').addEventListener('click', e => { if (e.target.id === 'drawer') closeDrawer(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });

  /* ---------- Export ---------- */
  function updateTopButtons() {
    $('#btn-export').disabled = $('#btn-print').disabled = !hasPlan();
  }
  function exportExcel() {
    evaluate();
    const wb = XLSX.utils.book_new();
    const plan = [['Tisch', 'Bereich', 'Platz', 'Vorname', 'Nachname', 'Gruppe / Buchung', 'Präferenzen', 'Wünsche', 'Bemerkung']];
    for (const t of state.tables) {
      const list = byTable.get(t.id);
      list.forEach(i => {
        const g = state.guests[i];
        plan.push([t.nr, t.bereich, seatNumbers.get(g.id), g.vorname, g.nachname, g.gruppe, g.praef, ST_TEXT[evalRes.perGuest[i].status], g.bemerkung]);
      });
      if (!list.length) plan.push([t.nr, t.bereich, '', '(leer)', '', '', '', '', '']);
    }
    const ws1 = XLSX.utils.aoa_to_sheet(plan);
    ws1['!cols'] = [6, 12, 6, 14, 16, 26, 36, 22, 26].map(w => ({ wch: w }));
    ws1['!autofilter'] = { ref: `A1:I${plan.length}` };
    XLSX.utils.book_append_sheet(wb, ws1, 'Tischplan');

    const alpha = [['Nachname', 'Vorname', 'Tisch', 'Bereich', 'Platz']];
    state.guests.map((g, i) => i).sort((a, b) => state.guests[a].nachname.localeCompare(state.guests[b].nachname, 'de') || state.guests[a].vorname.localeCompare(state.guests[b].vorname, 'de'))
      .forEach(i => { const g = state.guests[i], t = tableById(state.assign[g.id]); alpha.push([g.nachname, g.vorname, t ? t.nr : '', t ? t.bereich : '', seatNumbers.get(g.id) || '']); });
    const ws2 = XLSX.utils.aoa_to_sheet(alpha);
    ws2['!cols'] = [18, 14, 7, 12, 7].map(w => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws2, 'Gäste A–Z');

    const check = [['Gast', 'Tisch', 'Wunsch', 'Status', 'Details']];
    const STAT = { ok: 'erfüllt', teil: 'teilweise', nein: 'nicht erfüllt', konflikt: 'KONFLIKT' };
    evalRes.perGuest.forEach((e, i) => {
      const g = state.guests[i], t = tableById(state.assign[g.id]);
      for (const it of e.items) check.push([fullName(g), t ? t.nr : '', wishLabel(it), STAT[it.status] || it.status, it.detail || '']);
      for (const n of prefs[i].notes) check.push([fullName(g), t ? t.nr : '', '„' + n + '“', 'Notiz', 'nicht automatisch berücksichtigt']);
    });
    const ws3 = XLSX.utils.aoa_to_sheet(check);
    ws3['!cols'] = [22, 6, 34, 14, 60].map(w => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws3, 'Wunsch-Check');

    const tabs = [['Tisch', 'Bezeichnung', 'Bereich', 'Plätze', 'Belegt', 'Merkmale']];
    state.tables.forEach((t, k) => tabs.push([t.nr, t.name, t.bereich, t.cap, evalRes.occ[k], t.tags.join(', ')]));
    const ws4 = XLSX.utils.aoa_to_sheet(tabs);
    ws4['!cols'] = [6, 16, 12, 7, 7, 34].map(w => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws4, 'Tische');

    const d = new Date();
    XLSX.writeFile(wb, `Kabaeuske_Tischplan_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.xlsx`);
  }
  $('#btn-export').addEventListener('click', exportExcel);

  async function printPlan() {
    const date = new Date().toLocaleDateString('de-DE');
    let h = `<section class="p-page"><div class="p-head"><img src="images/kabaeuske.png" alt="Kabäuske"><h1>-KABÄUSKE- · Tischplan</h1><span>${date} · ${state.guests.length} Gäste</span></div>`;
    for (const e of ebenen()) {
      h += `<div class="p-ebene">${esc(e.name)}</div><div class="p-grid">`;
      for (const t of e.tables) {
        const list = byTable.get(t.id).map(i => state.guests[i]);
        h += `<div class="p-tisch"><h3>Tisch ${t.nr} <small>(${list.length}/${t.cap})</small></h3><ol>${list.map(g => `<li value="${seatNumbers.get(g.id)}">${esc(fullName(g))}</li>`).join('')}</ol></div>`;
      }
      h += '</div>';
    }
    h += '</section>';
    // Einlassliste A–Z
    const sorted = [...state.guests].sort((a, b) => a.nachname.localeCompare(b.nachname, 'de') || a.vorname.localeCompare(b.vorname, 'de'));
    h += `<section class="p-page"><div class="p-head"><img src="images/kabaeuske.png" alt="Kabäuske"><h1>Einlassliste A–Z</h1><span>${date}</span></div><div class="p-list">`;
    let letter = '';
    for (const g of sorted) {
      const L = (g.nachname[0] || '?').toUpperCase();
      if (L !== letter) { letter = L; h += `<div class="letter">${esc(L)}</div>`; }
      const t = tableById(state.assign[g.id]);
      h += `<div><span>${esc(g.nachname)}${g.vorname ? ', ' + esc(g.vorname) : ''}</span><strong>${t ? `T${t.nr} · P${seatNumbers.get(g.id)}` : '–'}</strong></div>`;
    }
    h += '</div></section>';
    // Tischkarten
    for (const t of state.tables) {
      const list = byTable.get(t.id).map(i => state.guests[i]);
      list.sort((a,b) => seatNumbers.get(a.id) - seatNumbers.get(b.id));
      for (let i=0; i<Math.max(1,list.length); i+=8) {
        const guests = list.slice(i,i+8);
        h += `<section class="p-card">
          <img src="images/kabaeuske.png" alt="Kabäuske">
          <div class="portal">
            <svg viewBox="0 0 600 104" aria-hidden="true"><path d="M2 104V52Q155 48 300 4Q445 48 598 52V104 M13 104V62Q155 58 300 15Q445 58 587 62V104"/></svg>
            <header>Willkommen im Theater</header>
            <div class="panes"><div class="plaque">Tisch<b>${esc(t.nr)}</b><span>${esc(t.bereich)}</span></div>
            <ol class="${guests.some(g => fullName(g).length > 28) ? 'compact' : ''}">${guests.map(g => `<li><b>${seatNumbers.get(g.id)}</b><span>${esc(fullName(g))}</span></li>`).join('')}</ol></div>
          </div>
          <footer>Theaterkreis Kabäuske e. V. · Neuss-Reuschenberg</footer>
        </section>`;
      }
    }
    const area = $('#print-area');
    $('#btn-print').disabled = true;
    area.innerHTML = h;
    try {
      await Promise.all([...area.querySelectorAll('img')].map(img => img.decode()));
      await document.fonts.ready;
      window.print();
    } catch {
      toast('Das Kabäuske-Logo konnte nicht geladen werden. Bitte erneut drucken.', 6000);
    } finally {
      updateTopButtons();
    }
  }
  $('#btn-print').addEventListener('click', printPlan);

  $('#btn-clear').addEventListener('click', resetAll);

  /* ---------- Start ---------- */
  load();
  reanalyze();
  updateTopButtons();
  function showFromHash() {
    const start = location.hash.slice(1);
    if (['gaeste', 'tische', 'saal', 'anleitung'].includes(start)) show(start); else goHome();
  }
  window.addEventListener('hashchange', showFromHash);
  goHome();
};
