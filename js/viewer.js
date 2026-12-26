import * as T from '../vendor/three.module.min.js';
import {buildRoom} from './auditorium.js?v=20261226a';
import {stageSet,onStage,SIZE} from './stage.js?v=20261226a';

export function viewer(panel,rows,resize) {
  const canvas=panel.querySelector('canvas'), pins=panel.querySelector('.pins');
  const renderer=new T.WebGLRenderer({canvas,antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
  Object.assign(renderer.shadowMap,{enabled:true,autoUpdate:false,needsUpdate:true,type:T.PCFSoftShadowMap});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(45,1,.05,60);
  const {positions,roof,front,frame}=buildRoom(scene,rows,resize);
  const scenery = new T.Mesh(new T.PlaneGeometry(12.75,5.24),new T.MeshBasicMaterial({color:0x421832}));
  scenery.rotation.y=Math.PI;
  scenery.position.set(0,2.7,6.1);
  scene.add(scenery);
  let set;
  new T.TextureLoader().load('images/buehne.webp',texture=>{
    texture.colorSpace=T.SRGBColorSpace;
    scenery.material.map=texture;
    scenery.material.color.set(0xffffff);
    scenery.material.needsUpdate=true;
    set=stageSet(texture.image,frame);
    scene.add(set);
    resize();
  });
  new ResizeObserver(resize).observe(canvas.parentElement);
  // spot: Platz, von dem aus die Bühne zu sehen ist. Ohne Angabe gilt die Sicht aus der Saalmitte.
  function draw(focus,get,admin,spot) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width!==Math.floor(w*renderer.getPixelRatio()) || canvas.height!==Math.floor(h*renderer.getPixelRatio())) renderer.setSize(w,h,false);
    const detail=positions.find(p=>p.nr===focus);
    camera.aspect=w/h;
    roof.visible=focus==='stage';
    const chair=roof.visible && set && spot && positions.find(p=>p.nr===spot.nr)?.seats[spot.n-1];
    scenery.visible=roof.visible && !set;
    front.visible=!scenery.visible;
    if(set) set.visible=roof.visible;
    if (detail) {
      const {x,y,z}=detail.center;
      camera.position.set(x,y+2.55,z+2.55);
      camera.lookAt(x,y-.22,z+.17);
      camera.fov=2*Math.atan(Math.max(.315,.39/camera.aspect))*180/Math.PI;
    } else if (chair) {
      // Augenhöhe im Sitzen, Blick zur Bühnenmitte
      const eye=chair.clone().add(new T.Vector3(0,.64,.06));
      camera.position.copy(eye);
      camera.lookAt(...onStage(0,2.35,8.2));
      const width=Math.min(78,Math.max(30,2*Math.atan(6.6*SIZE/(6.2-eye.z))*180/Math.PI));
      camera.fov=2*Math.atan(Math.tan(width*Math.PI/360)/camera.aspect)*180/Math.PI;
    } else if (roof.visible) {
      camera.position.set(0,2.96,-10.1);
      camera.lookAt(...onStage(0,2.03,6.1));
      camera.fov=2*Math.atan(Math.max(.266,.411/camera.aspect)*SIZE)*180/Math.PI;
    } else {
      // Blick von der Bühne in den Saal, ohne Dach
      camera.position.set(-.6,12.6,15.2);
      camera.lookAt(-.6,1.05,-2.9);
      camera.fov=2*Math.atan(Math.max(.355,.53/camera.aspect))*180/Math.PI;
    }
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    const previous=document.activeElement?.dataset.pin;
    pins.replaceChildren();
    function pin(pos,nr,n) {
      const {x,y}=pos.clone().project(camera);
      const info=get(nr,n);
      const b=document.createElement(admin && n?'span':'button');
      b.style.left=(x+1)*50+'%';
      b.style.top=(1-y)*50+'%';
      b.dataset.pin=nr+'-'+n;
      b.className=n?'seat-pin':'table-pin';
      b.textContent=n||nr;
      b.setAttribute('aria-label',(n?'Platz '+n:'Tisch '+nr)+', '+info.status);
      b.setAttribute('aria-pressed',String(info.selected));
      b.toggleAttribute('disabled',info.disabled);
      b.onclick=info.click;
      const small=document.createElement('small');
      small.textContent=info.status;
      b.append(small);
      pins.append(b);
      if(previous===b.dataset.pin) b.focus({preventScroll:true});
    }
    if(detail) detail.seats.forEach((v,i)=>pin(v,focus,i+1));
    else if (!roof.visible && !admin) {
      // Besucher wählen den Bereich: je Reihe eine Fläche über allen Tischen und Stühlen
      ['Empore 3','Empore 2','Empore 1','Parkett'].forEach((name,i)=>{
        const points=rows[3-i].flatMap(({nr})=>positions.find(p=>p.nr===nr).seats).flatMap(p=>[[-.3,-.45],[.3,.5]].map(([x,y])=>p.clone().add(new T.Vector3(x,y,0)).project(camera)));
        const xs=points.map(p=>(p.x+1)*50), ys=points.map(p=>(1-p.y)*50);
        const left=Math.min(...xs)-1, top=Math.min(...ys)-.6;
        const info=get(name), b=document.createElement('button'), text=document.createElement('span'), small=document.createElement('small');
        b.type='button';
        b.className='zone-area';
        b.dataset.pin=name;
        Object.assign(b.style,{left:left+'%',top:top+'%',width:Math.max(...xs)+1-left+'%',height:Math.max(...ys)+.6-top+'%'});
        b.disabled=info.disabled;
        b.setAttribute('aria-pressed',String(info.selected));
        b.setAttribute('aria-label',name+(info.status && ', '+info.status));
        b.onclick=info.click;
        small.textContent=info.status;
        text.textContent=name;
        text.append(small);
        b.append(text);
        pins.append(b);
        if(previous===name) b.focus({preventScroll:true});
      });
    } else if (!roof.visible) {
      // Bereiche klein im rechten Gang neben ihrer Reihe
      ['Parkett','Empore 1','Empore 2','Empore 3'].forEach((name,i)=>{
        const {y,z}=positions.find(p=>p.nr===rows[i].at(-1).nr).center;
        const spot=new T.Vector3(i<2?7.5:7.1,y-.7,i?z:z-1.5).project(camera);
        const tag=document.createElement('span');
        tag.className='zone-pin';
        tag.setAttribute('aria-hidden','true');
        tag.textContent=name;
        tag.style.left=(spot.x+1)*50+'%';
        tag.style.top=(1-spot.y)*50+'%';
        pins.append(tag);
      });
      positions.forEach(t=>pin(t.center,t.nr,0));
    }
  }
  return {draw};
}
