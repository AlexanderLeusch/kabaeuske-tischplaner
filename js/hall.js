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
    focus = admin && focus === 'stage' && spot ? spot.nr : null;
    draw();
  };
  // Besucher wählen nur den Bereich. Der Bühnenblick zeigt dann die Sicht von einem Tisch aus dessen Mitte.
  const middle = {'Parkett':3,'Empore 1':8,'Empore 2':12,'Empore 3':16};
  stage.onclick = () => {
    const zone = admin ? null : source.querySelector('[aria-pressed=true]')?.dataset.zone || 'Parkett';
    const nr = zone ? middle[zone] : focus;
    spot = nr ? {nr,n:zone ? 2 : 1,zone} : null;
    focus = 'stage';
    draw();
  };
  if (!admin) document.getElementById('performance').addEventListener('change',()=>{focus=null;});
  function draw() {
    if (!view || panel.hidden || !source.children.length) return;
    const tables = [...source.querySelectorAll(admin?'button':'[data-t]')];
    const data = new Map(tables.map(button=>[Number(button.dataset.nr || button.dataset.t),button]));
    const detail = data.get(focus);
    if (!detail && focus !== 'stage') focus = null;
    zones.hidden = !!focus;
    zones.replaceChildren();
    if (!focus) for (const row of source.querySelectorAll(admin?'.tier':':scope > button')) {
      const label = row.querySelector(admin?'.tier-label':'.zone-name');
      const item = document.createElement(admin?'div':'button');
      if (!admin) {
        item.type = 'button';
        item.disabled = row.disabled;
        item.setAttribute('aria-pressed',row.getAttribute('aria-pressed'));
        item.onclick = () => row.click();
      }
      item.textContent = label.firstChild.textContent;
      item.append(label.querySelector('small').cloneNode(true));
      zones.append(item);
    }
    const seated = focus === 'stage' && spot;
    spots.hidden = !seated;
    if (seated) {
      const active = spots.contains(document.activeElement);
      const cap = admin ? data.get(spot.nr).querySelectorAll('[data-chair]').length : 0;
      const views = admin ? Array.from({length:cap},(_,i)=>({nr:spot.nr,n:i+1,text:String(i+1),name:'Sicht von Platz '+(i+1)})) :
        Object.keys(middle).map(zone=>({nr:middle[zone],n:2,zone,text:zone,name:'Sicht aus: '+zone}));
      spots.replaceChildren(...views.map(view=>{
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = view.text;
        b.setAttribute('aria-label',view.name);
        b.setAttribute('aria-pressed',String(spot.nr===view.nr && spot.n===view.n));
        b.onclick = () => {spot = view; draw();};
        return b;
      }));
      if (active) spots.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    }
    panel.querySelector('.demo').hidden = focus !== 'stage';
    all.textContent = !admin ? 'Zum Saal' : seated ? 'Zum Tisch' : 'Alle Tische';
    all.disabled = !focus;
    stage.disabled = focus === 'stage';
    panel.querySelector('strong').textContent = detail ? 'Tisch '+focus : seated && !admin ? 'Bühnenblick · '+spot.zone : seated ? 'Sicht von Tisch '+spot.nr+' · Platz '+spot.n : focus ? 'Blick zur Bühne' : 'Bühne ↓';
    view.draw(focus, (nr,n)=>{
      if (!admin) {
        const row = source.querySelector('[data-zone="'+nr+'"]');
        return {status:row.querySelector('.free-count').textContent,disabled:row.disabled,selected:row.getAttribute('aria-pressed')==='true',click:()=>row.click()};
      }
      const table = data.get(nr);
      const taken = n && table.querySelector('[data-chair="'+n+'"]').classList.contains('taken');
      const status = n ? taken ? 'Belegt' : 'Verfügbar' : table.querySelector('.seat-count').textContent;
      return {status,disabled:n ? taken : table.disabled, selected:!n && table.getAttribute('aria-pressed')==='true',
        click:()=>{
          if (n) return;
          focus = nr;
          table.click();
          draw();
        }};
    },admin,spot);
  }
  async function sync() {
    const rows = [...source.querySelectorAll(admin?'.tier-tables':':scope > button')].reverse().map(row=>
      [...row.querySelectorAll(admin?'button':'[data-t]')].map(b=>({nr:Number(b.dataset.t||b.dataset.nr),cap:b.querySelectorAll('[data-chair]').length})));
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
        loading ||= import('./viewer.js?v=20261226a').then(m=>m.viewer(panel,rows,draw));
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
