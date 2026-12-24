(() => {
  const admin = !!document.getElementById('saal');
  const source = document.getElementById(admin?'saal':'mini-room');
  const flat = admin ? source : document.getElementById('flat');
  if (!admin) flat.insertAdjacentHTML('beforebegin','<div class="modes" role="group" aria-label="Ansicht"><button id="plan" aria-pressed="true">Plan</button></div>');
  const plan = document.getElementById('plan');
  plan.insertAdjacentHTML('beforebegin','<button id="spatial" hidden>3D</button>');
  const spatial = document.getElementById('spatial');
  const panel = document.createElement('div');
  panel.className = 'hall';
  panel.hidden = true;
  panel.innerHTML = '<div class="model"><canvas aria-hidden="true"></canvas><div class="pins"></div><div class="spots" role="group" aria-label="Sicht von Platz" hidden></div><p class="demo" hidden>Demo-Bild der Bühne · Kulisse dieses Jahr anders</p></div><div class="hall-bar"><button type="button">Alle Tische</button><strong></strong><button type="button">Bühnenblick</button></div>';
  flat.before(panel);
  const zones = document.createElement('div');
  zones.className = 'zone-strip';
  panel.prepend(zones);
  const [all,stage] = panel.querySelectorAll('button');
  const spots = panel.querySelector('.spots');
  let view, focus, spot = null, use3d = true, failed = false, loading;
  function switchMode(on) {
    use3d = on;
    spatial.setAttribute('aria-pressed',String(on));
    flat.hidden = on;
    panel.hidden = !on;
    if (on) {
      plan.onclick?.();
      plan.setAttribute('aria-pressed','false');
      draw();
    } else if (!admin) plan.setAttribute('aria-pressed','true');
  }
  for(const button of [plan,document.getElementById('photo')]) button?.addEventListener('click',()=>switchMode(false));
  spatial.onclick = () => {focus = null; switchMode(true);};
  all.onclick = () => {
    focus = focus === 'stage' && spot ? spot.nr : null;
    draw();
  };
  // Vom Tisch oder gewählten Stuhl aus zeigt der Bühnenblick die Sicht dieses Platzes.
  stage.onclick = () => {
    const chosen = admin ? null : document.querySelector('#chairs [aria-pressed=true]');
    const nr = focus || (chosen && Number(source.querySelector('[aria-pressed=true]')?.dataset.t));
    spot = nr ? {nr,n:Number(chosen?.dataset.seat || 1)} : null;
    focus = 'stage';
    draw();
  };
  if (!admin) document.getElementById('performance').addEventListener('change',()=>{focus=null;});
  function draw() {
    if (!view || panel.hidden || !source.children.length) return;
    const tables = [...source.querySelectorAll('button')];
    const data = new Map(tables.map(button=>[Number(button.dataset.nr || button.dataset.t),button]));
    const detail = data.get(focus);
    if (!detail && focus !== 'stage') focus = null;
    zones.hidden = !!focus;
    zones.replaceChildren();
    if (!focus) for (const row of source.querySelectorAll(admin?'.tier':':scope > div')) {
      const label = row.querySelector(admin?'.tier-label':'span');
      const item = document.createElement('div');
      item.textContent = label.firstChild.textContent;
      item.append(label.querySelector('small').cloneNode(true));
      zones.append(item);
    }
    const seated = focus === 'stage' && spot;
    spots.hidden = !seated;
    if (seated) {
      const active = spots.contains(document.activeElement);
      const cap = data.get(spot.nr).querySelectorAll('[data-chair]').length;
      spots.replaceChildren(...Array.from({length:cap},(_,i)=>{
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = i+1;
        b.setAttribute('aria-label','Sicht von Platz '+(i+1));
        b.setAttribute('aria-pressed',String(spot.n===i+1));
        b.onclick = () => {spot = {nr:spot.nr,n:i+1}; draw();};
        return b;
      }));
      if (active) spots.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    }
    panel.querySelector('.demo').hidden = focus !== 'stage';
    all.textContent = seated ? 'Zum Tisch' : 'Alle Tische';
    all.disabled = !focus;
    stage.disabled = focus === 'stage';
    panel.querySelector('strong').textContent = detail ? 'Tisch '+focus : seated ? 'Sicht von Tisch '+spot.nr+' · Platz '+spot.n : focus ? 'Blick zur Bühne' : 'Bühne ↓';
    view.draw(focus, (nr,n)=>{
      const table = data.get(nr);
      const target = n && !admin ? document.querySelector('#chairs [data-seat="'+n+'"]') : table;
      const taken = n && table.querySelector('[data-chair="'+n+'"]').classList.contains('taken');
      const status = n ? taken ? 'Belegt' : 'Verfügbar' : table.querySelector('.seat-count,.free-count').textContent;
      return {status,disabled:n ? taken : table.disabled, selected:(!n || !admin) && target?.getAttribute('aria-pressed')==='true',
        click:()=>{
          if (admin && n) return;
          focus = nr;
          target.click();
          if (admin) draw();
        }};
    },admin,spot);
  }
  async function sync() {
    const rows = [...source.querySelectorAll(admin?'.tier-tables':':scope > div')].reverse().map(row=>
      [...row.querySelectorAll('button')].map(b=>({nr:Number(b.dataset.t||b.dataset.nr),cap:b.querySelectorAll('[data-chair]').length})));
    const valid = rows.length===4 && rows.every((row,i)=>row.length===(i<2?5:4) &&
      row.every((t,j)=>t.cap===(i<2?8:7) && t.nr===[1,6,11,15][i]+j));
    if (!valid || failed) {
      spatial.hidden = true;
      panel.hidden = true;
      flat.hidden = false;
      if (use3d) plan.setAttribute('aria-pressed','true');
      return;
    }
    try {
      if (!view) {
        loading ||= import('./viewer.js?v=20261224a').then(m=>m.viewer(panel,rows,draw));
        view = await loading;
      }
      spatial.hidden = false;
      if (use3d && source.children.length) switchMode(true);
    } catch (e) {
      failed=true;
      switchMode(false);
      spatial.hidden=true;
      console.warn('3D nicht verfügbar',e);
    }
  }
  new MutationObserver(sync).observe(source,{childList:true});
  sync();
})();
