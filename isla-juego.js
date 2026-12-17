// Isla Insurgente · juego de construcción colaborativa de la maquinita.
const paths={
  view:'M1 6H6V3H16V6H23V21H1ZM7 9V17H17V9ZM9 11H15V15H9Z',
  exit:'M19 2H9V5H6V8H3V10H1V14H3V16H6V19H9V22H12V18H9V15H6V13H22V10H6V9H9V6H12V2Z',
  fly:'M10 21H14V17H18V14H21V11H23V3H19V6H15V9H9V6H5V3H1V11H3V14H6V17H10ZM4 8H7V11H10V14H7V12H4ZM14 11H17V8H20V12H17V14H14Z',
  map:'M1 5L8 2L16 5L23 2V19L16 22L8 19L1 22ZM4 7V18L7 17V6ZM10 6V17L14 18V7ZM17 7V18L20 17V6Z',
  help:'M6 2H18V5H21V12H18V15H14V17H10V12H16V9H17V6H8V10H4V5H6ZM10 19H14V23H10Z',
  bag:'M7 2H17V5H20V9H23V21H20V23H4V21H1V9H4V5H7ZM9 5V7H15V5ZM6 11V13H18V11ZM6 16V20H18V16Z',
  add:'M10 2H14V10H22V14H14V22H10V14H2V10H10Z',minus:'M3 10H21V14H3Z',
  jump:'M10 2H14V5H17V8H20V11H23V14H16V22H8V14H1V11H4V8H7V5H10Z',
  down:'M8 2H16V10H23V13H20V16H17V19H14V22H10V19H7V16H4V13H1V10H8Z',
  close:'M4 2H7V5H10V8H14V5H17V2H20V8H17V11H14V13H17V16H20V22H17V19H14V16H10V19H7V22H4V16H7V13H10V11H7V8H4Z',
  people:'M5 3H12V11H5ZM3 13H14V15H16V21H1V15H3ZM15 5H20V11H15ZM17 13H21V15H23V20H18V15H17Z',
  home:'M11 1H13V3H16V5H19V8H22V11H20V22H14V15H10V22H4V11H2V8H5V5H8V3H11Z'
};
const icon=k=>'<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const btn=(a,k,t,label=t)=>'<button type="button" id="is-'+a+'" aria-label="'+label+'" title="'+label+'">'+icon(k)+(t?'<span>'+t+'</span>':'')+'</button>';
function layout(){
  const root=document.createElement('dialog');
  root.id='isla-dialog';root.setAttribute('data-juego','');root.className='notranslate';root.translate=false;
  root.setAttribute('aria-label','Isla Insurgente, mundo compartido');
  root.innerHTML='<canvas id="is-scene" tabindex="0" aria-label="Isla 3D. Arrastra para girar y toca una cara para construir."></canvas>'+
    '<div id="is-labels"></div><div id="is-hud"><div id="is-top">'+btn('exit','exit','','Volver a la maquinita')+
    '<div id="is-sign"><strong>Isla Insurgente</strong><small><i></i><span id="is-saved">Conectando…</span></small></div>'+
    '<div id="is-people" title="Jugadores en la isla">'+icon('people')+'<span>1</span></div>'+
    btn('fly','fly','Volar')+btn('map','map','Mapa')+btn('help','help','','Cómo jugar')+'</div>'+
    '<div id="is-message" role="status" hidden></div><div id="is-aim" hidden></div>'+btn('camera','view','','Cambiar vista')+
    '<div id="is-stick" aria-label="Palanca de movimiento"><i></i><b></b></div>'+
    '<div id="is-tools"><div>'+btn('down','down','Bajar')+btn('jump','jump','Saltar')+'</div><div>'+
    btn('remove','minus','Quitar')+btn('place','add','Poner')+'</div></div>'+
    '<div id="is-belt"><div id="is-slots"></div>'+btn('bag','bag','Bloques')+'</div>'+
    '<div id="is-keytips">W A S D &nbsp; Mover &nbsp; · &nbsp; Espacio &nbsp; Saltar &nbsp; · &nbsp; E &nbsp; Poner &nbsp; · &nbsp; Q &nbsp; Quitar</div></div>'+
    '<div id="is-shade" hidden><section id="is-panel" aria-labelledby="is-title">'+
    '<header><h2 id="is-title"></h2>'+btn('close','close','','Cerrar')+'</header><div id="is-page"></div></section></div>';
  document.body.appendChild(root);return root;
}
export function create(B,M,A,R,People,Net){
  const root=layout(),$=id=>root.querySelector('#is-'+id),canvas=$('scene'),page=$('page'),hud=$('hud');
  const atlas=A.createAtlas(B),keys=new Set(),pressed=new Map(),labels=new Map(),drag=new Map();
  const school=window.SchoolSala,{clamp}=M;
  const slots=[5,7,9,10,12];
  let E,gfx,net,p,cam,callbacks,playing=false,panel='',placeAt=null,target=null,selected=0;
  let gp={},stick=null,mx=0,my=0,hold=null,touchDist=0,wasJump=false,queuedJump=false;
  let width=0,height=0,lastDraw=0,lastMap=0,lastStatus='',syncLabel=0,flashes=[],saveDue=0,lost=false;
  let lastPad=0,tipEnd=0,maxDpi=1.65,slow=0,start=0;
  const coarse=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const text=(n,t)=>{if(n.textContent!==t)n.textContent=t;};
  function message(t,ms=2450){
    text($('message'),t);$('message').hidden=false;tipEnd=performance.now()+ms;
  }
  function chime(midi,amount=.038){
    const m=callbacks?.music;if(!m?.enabled||!m.ready||m.paused||!m.context||!m.note)return;
    const now=m.context.currentTime;
    midi.forEach((n,i)=>m.note(n,now+i*.046,.103,amount,'triangle'));
  }
  function select(i,quiet=false){
    selected=i;
    p.held=slots[i];
    for(const [j,b] of [...$('slots').children].entries())b.setAttribute('aria-pressed',String(j===i));
    if(!quiet){message(A.tiles[p.held][0],1120);chime([73+i]);}
  }
  function cubeButton(m,slot=null){
    const b=document.createElement('button'),t=A.tiles[m][0];
    b.type='button';b.dataset.mat=m;b.title=t;b.setAttribute('aria-label',t);b.appendChild(A.icon(atlas,m));
    const s=document.createElement('span');
    s.textContent=slot===null?t:slot+1;b.appendChild(s);
    if(slot===null)b.setAttribute('aria-pressed',String(m===p.held));
    b.addEventListener('click',()=>{
      if(slot===null){
        const i=slots.indexOf(m);if(i<0){slots[selected]=m;belt();}
        closePanel();select(i<0?selected:i);
      }else select(slot);
    });
    return b;
  }
  function belt(){
    $('slots').replaceChildren(...slots.map((m,i)=>cubeButton(m,i)));select(selected,true);
  }
  function setFly(change=true){
    if(change){
      E.flight();placeAt=null;chime(p.fly?[64,71,76]:[71,64]);
      message(p.fly?'En vuelo · Usa Subir y Bajar':'De vuelta al suelo');
    }
    $('fly').setAttribute('aria-pressed',String(p.fly));
    text($('fly').lastChild,p.fly?'A pie':'Volar');
    $('fly').setAttribute('aria-label',p.fly?'Dejar de volar':'Volar');
    $('fly').title=p.fly?'Dejar de volar':'Volar';
    $('down').hidden=!p.fly;
    const label=p.fly?'Subir':'Saltar';
    $('jump').setAttribute('aria-label',label);$('jump').title=label;text($('jump').lastChild,label);
  }
  function cancelInput(){
    keys.clear();pressed.clear();drag.clear();gp={};stick=hold=null;mx=my=0;touchDist=0;
    wasJump=queuedJump=false;$('stick').lastChild.style.transform='';
    for(const b of root.querySelectorAll('.is-pressed'))b.classList.remove('is-pressed');
  }
  function closePanel(){
    panel='';$('shade').hidden=true;page.replaceChildren();hud.hidden=false;
    cancelInput();canvas.focus({preventScroll:true});
  }
  function back(){if(panel)closePanel();else callbacks?.exit();}
  function camera(first=!E.view.first){
    E.view.first=first;E.view.dist=first?0:E.view.zoom;
    E.view.tilt=first?.32:.203;placeAt=null;
    $('camera').setAttribute('aria-pressed',String(first));
    if(panel)closePanel();
    message(first?'Primera persona · Toca la cámara para volver':'Vista de tu mono',1850);
    chime(first?[69,74]:[74,69],.029);
  }
  function lastWork(){
    let found=null;
    for(const [k,b] of net.known)if(b.mine&&b.kind&&(!found||found.v<b.v))found={k,v:b.v};
    return found;
  }
  function visitWork(){
    const work=lastWork();
    if(!work){message('Primero coloca un bloque');closePanel();return;}
    const [x,y,z]=B.xyz(work.k),side=z<90?1:-1;
    E.warp(x+.5-side*.94,z+.5+side*3.8,y+1.1,side===1?0:Math.PI,true);
    E.view.tilt=.46;placeAt=null;setFly(false);closePanel();net.store();school.wake();
    chime([62,66,69,74]);message('Tu última obra · X '+x+' · Z '+z);
  }
  function goHome(){
    E.home();setFly(false);placeAt=null;closePanel();net.store();school.wake();chime([67,72]);
    message('Entrada de la isla');
  }
  function openPanel(which){
    if(panel===which){closePanel();return;}
    cancelInput();panel=which;hud.hidden=true;$('shade').hidden=false;
    $('panel').dataset.page=which;page.replaceChildren();
    text($('title'),{bag:'Elige un bloque',help:'Cómo jugar',map:'Mapa de la isla'}[which]);
    if(which==='bag'){
      const section=document.createElement('div');section.className='is-grid';
      for(let m=1;m<=B.MAX_KIND;m++)section.appendChild(cubeButton(m));
      page.appendChild(section);
    }else if(which==='map'){
      page.innerHTML='<div class="is-mapbox"><canvas id="is-chart" width="480" height="480" aria-label="Toca un lugar del mapa para ir"></canvas>'+
       '<div class="is-mapkey"><strong>Toca el mapa para ir</strong><div><span>▲ Tú</span><span>● Compañeros</span><span>■ Obras</span><span>■ Tuyas</span></div>'+
       '<p id="is-location"></p><div class="is-destinations">'+btn('home','home','Entrada')+btn('mine','bag','Mi obra')+'</div></div></div>';
      $('chart').addEventListener('click',ev=>{
        const rect=$('chart').getBoundingClientRect();
        const x=clamp(Math.floor((ev.clientX-rect.left)*B.N/rect.width),0,B.N-1);
        const z=clamp(Math.floor((ev.clientY-rect.top)*B.N/rect.height),0,B.N-1);
        E.warp(x+.5,z+.5);E.view.tilt=.29;setFly(false);placeAt=null;
        closePanel();net.store();school.wake();chime([71,75,79]);message('Llegaste a '+x+' · '+z);
      });
      $('home').onclick=goHome;$('mine').onclick=visitWork;drawMap();
    }else{
      page.innerHTML='<div class="is-helptext"><p><b>1. Explora</b> Camina con la palanca o WASD. Arrastra el paisaje para mirar. Pellizca o usa la rueda para acercarte. El botón de cámara cambia a primera persona.</p>'+
      '<p><b>2. Construye</b> Elige un material en Bloques. Toca el piso o un lado del cubo y pulsa Poner. Mantén pulsado para apilar. Usa Quitar para retirar el bloque marcado.</p>'+
      '<p><b>3. Vuela</b> Toca Volar para subir y bajar. Toca un lugar del mapa para viajar. Mi obra te lleva al último bloque tuyo que sigue en la isla.</p>'+
      '<p><b>4. Comparte</b> Todos ven las construcciones. '+(!net.write?'Entra con tu perfil escolar para construir.':net.moderate?'Como docente puedes retirar cualquier bloque añadido.':'Puedes retirar tus bloques. Los maestros pueden ayudar a retirar otros.')+
      ' Antes de salir espera a que diga Guardado.</p>'+
      '<p class="is-shortcuts"><b>Teclado</b> E pone, Q quita, F vuela, espacio salta o sube y Shift baja. Gira con las flechas. B abre los bloques, M el mapa y V la cámara.</p>'+
      '<p class="is-shortcuts"><b>Mando</b> Palancas para caminar y mirar. A salta, X pone, LT quita, Y vuela, L3 baja, R3 cambia de vista, LB/RB cambia y Start abre los bloques.</p></div>'+btn('home','home','Volver a la entrada');
      $('home').onclick=goHome;
    }
    page.scrollTop=0;
    const focus=page.querySelector('[aria-pressed="true"]')||$('close');
    focus.focus({preventScroll:true});
    if(which==='bag')focus.scrollIntoView({block:'nearest'});
  }
  function drawMap(){
    const map=$('chart');if(!map)return;
    const c=map.getContext('2d'),unit=map.width/B.N;
    $('mine').hidden=!lastWork();
    c.save();c.scale(unit,unit);
    for(let x=0;x<B.N;x++)for(let z=0;z<B.N;z++){
      const y=E.high(x,z)-1,k=B.cell(x,y,z);
      c.fillStyle='#'+A.tiles[E.read(x,y,z)][1];
      c.fillRect(x,z,1,1);
    }
    for(const [k,info] of net.known)if(info.kind){
      const [x,,z]=B.xyz(k);c.fillStyle=info.mine?'#3942c5':'#912455';c.fillRect(x,z,1,1);
    }
    const work=lastWork();
    if(work){
      const [x,,z]=B.xyz(work.k);c.lineWidth=.5;
      c.strokeStyle='#fffbc8';c.strokeRect(x-1.2,z-1.2,3.4,3.4);
    }
    c.strokeStyle='#1b2f48';c.lineWidth=.48;c.lineJoin='round';
    for(const a of net.others.values()){
      c.fillStyle='#fef6da';c.beginPath();c.arc(a.x,a.z,1.33,0,Math.PI*2);c.fill();c.stroke();
    }
    c.font='bold 3.5px system-ui';c.fillStyle='#122e4d';
    for(const [x,z,name] of [[3,6,'N ↑'],[19,36,'Faro'],[55,26,'Campana'],[50,63,'Entrada']]){
      c.strokeStyle='#fff6d1';c.lineWidth=.91;c.strokeText(name,x,z);c.fillText(name,x,z);
    }
    c.translate(p.x,p.z);c.rotate(E.view.yaw);c.fillStyle='#ffda32';c.strokeStyle='#212448';c.lineWidth=.55;
    c.beginPath();c.moveTo(0,-2.5);c.lineTo(1.84,1.89);c.lineTo(0,.97);c.lineTo(-1.84,1.89);c.closePath();c.fill();c.stroke();c.restore();
    text($('location'),'X '+Math.floor(p.x)+'  ·  Z '+Math.floor(p.z)+'  ·  Altura '+Math.floor(p.y));
  }
  function aim(){
    if(!cam)return null;
    if(placeAt&&E.distance(placeAt.key)<=9.6&&E.voxels[placeAt.key])return placeAt;
    placeAt=null;
    return E.pick(cam,.5,E.view.first?.5:.55);
  }
  function obstacle(hit,remove){
    if(!net.ready)return 'Espera a que conecte la isla';
    if(!net.write)return 'Entra con tu perfil escolar para construir';
    if(!hit)return 'Toca una cara cercana o mira hacia el suelo';
    const k=remove?hit.key:hit.adj;
    if(k<0||E.distance(k)>9.65)return 'Acércate un poco más';
    if(net.pending.has(k))return 'Espera a que se guarde este bloque';
    if(net.pending.size>=128)return 'Espera a que se guarden tus cambios';
    if(remove){
      if(!B.buildable(k))return 'El paisaje de la isla está protegido';
      if(!net.get(k)?.mine&&!net.moderate)return 'Ese bloque es de un compañero';
    }else{
      if(!B.buildable(k))return B.landing(B.xyz(k)[0],B.xyz(k)[2])?'La entrada queda libre para todos':'Elige otra cara o más espacio';
      if(E.voxels[k])return 'Hay un bloque en ese lugar';
      if(E.intersects(k))return 'Da un paso atrás para ponerlo';
      for(const a of net.others.values())if(E.intersects(k,a))return 'Ahí está un compañero';
    }
    return '';
  }
  function edit(remove=false){
    if(!playing||panel||lost)return;
    const hit=aim(),warning=obstacle(hit,remove);
    if(warning){message(warning,1850);hold=null;return;}
    const k=remove?hit.key:hit.adj,mat=remove?E.voxels[k]:p.held;
    if(!net.place(k,remove?0:mat))return;
    const [x,y,z]=B.xyz(k);p.use=.31;
    if(!reduced)flashes.push({x,y,z,mat,time:performance.now()});
    const normal=hit.normal;
    const base=remove?[x-normal[0],y-normal[1],z-normal[2]]:[x,y,z];
    const adj=base.map((a,j)=>a+normal[j]);
    placeAt=E.read(...base)?{key:B.cell(...base),normal,adj:B.inside(...adj)?B.cell(...adj):-1}:null;
    if(placeAt&&E.distance(placeAt.key)>9.6)placeAt=null;
    target=placeAt;$('message').hidden=true;
    chime(remove?[55,43]:[62+mat%4,69+mat%4],.061);
  }
  function point(x,y){
    const box=canvas.getBoundingClientRect();
    placeAt=cam&&E.pick(cam,(x-box.left)/box.width,(y-box.top)/box.height);
    if(!placeAt)message('Elige un lugar más cerca de ti',1300);
    else if(!B.buildable(placeAt.key)&&!B.buildable(placeAt.adj))message('Prueba con otro lugar',1180);
    else $('message').hidden=true;
  }
  function rotate(x,y){
    placeAt=null;
    E.view.yaw+=(x||0);E.view.tilt=clamp(E.view.tilt+y,-.78,1.36);
  }
  function zoom(delta){E.view.zoom=clamp(E.view.zoom+delta,2.35,8.5);placeAt=null;}
  function bindDrag(){
    const dist=()=>{const [a,b]=drag.values();return Math.hypot(a.x-b.x,a.y-b.y);};
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
    canvas.addEventListener('wheel',ev=>{ev.preventDefault();zoom(Math.sign(ev.deltaY)*.5);},{passive:false});
    canvas.addEventListener('pointerdown',ev=>{
      ev.preventDefault();canvas.focus({preventScroll:true});
      if(ev.button===2){point(ev.clientX,ev.clientY);if(placeAt)edit(true);return;}
      if(drag.size>1)return;
      canvas.setPointerCapture(ev.pointerId);
      drag.set(ev.pointerId,{x:ev.clientX,y:ev.clientY,dist:0});
      if(drag.size===2){touchDist=dist();for(const t of drag.values())t.dist=100;}
    });
    canvas.addEventListener('pointermove',ev=>{
      const t=drag.get(ev.pointerId);if(!t)return;
      const dx=ev.clientX-t.x,dy=ev.clientY-t.y;t.x=ev.clientX;t.y=ev.clientY;t.dist+=Math.hypot(dx,dy);
      if(drag.size>1){const d=dist();zoom((touchDist-d)*.022);touchDist=d;return;}
      if(t.dist>5)rotate(-dx*3.55/Math.max(415,width),-dy*2.65/Math.max(385,height));
    });
    const dragEnd=ev=>{
      const t=drag.get(ev.pointerId);
      if(t?.dist<=5&&ev.type==='pointerup')point(t.x,t.y);
      drag.delete(ev.pointerId);
    };
    for(const k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,dragEnd);
    const pad=$('stick');
    function stickMove(ev){
      if(stick!==ev.pointerId)return;
      const rect=pad.getBoundingClientRect(),d=rect.width*.31;
      const x=ev.clientX-rect.x-rect.width/2,y=ev.clientY-rect.y-rect.height/2;
      const norm=Math.max(d,Math.hypot(x,y));
      mx=x/norm;my=-y/norm;
      pad.lastChild.style.transform='translate('+mx*d+'px,'+(-my*d)+'px)';
    }
    pad.addEventListener('pointerdown',ev=>{
      ev.preventDefault();if(stick!==null)return;
      stick=ev.pointerId;pad.setPointerCapture(stick);stickMove(ev);
    });
    pad.addEventListener('pointermove',stickMove);
    for(const k of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(k,ev=>{
      if(stick!==ev.pointerId)return;
      stick=null;mx=my=0;pad.lastChild.style.transform='';
    });
    for(const name of ['place','remove','jump','down']){
      const el=$(name);
      el.addEventListener('pointerdown',ev=>{
        ev.preventDefault();if(ev.button>0)return;
        pressed.set(ev.pointerId,name);el.setPointerCapture(ev.pointerId);el.classList.add('is-pressed');
        if(name==='jump')queuedJump=true;
        if(name==='place'||name==='remove'){
          hold={remove:name==='remove',at:performance.now()+525,id:ev.pointerId};
          edit(hold.remove);
        }
      });
      for(const k of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(k,ev=>{
        if(hold?.id===ev.pointerId)hold=null;
        pressed.delete(ev.pointerId);el.classList.remove('is-pressed');
      });
      el.addEventListener('click',ev=>{
        if(ev.detail)return;
        if(name==='place'||name==='remove')edit(name==='remove');
        if(name==='jump')queuedJump=true;
      });
    }
  }
  bindDrag();
  root.addEventListener('cancel',e=>{e.preventDefault();back();});
  $('exit').onclick=back;$('close').onclick=closePanel;
  $('shade').onclick=ev=>{if(ev.target===$('shade'))closePanel();};
  $('fly').onclick=()=>setFly();$('camera').onclick=()=>camera();
  for(const k of ['bag','map','help'])$(k).onclick=()=>openPanel(k);
  function choose(by){
    const buttons=Array.from($('panel').querySelectorAll('button'));
    const cur=buttons.indexOf(document.activeElement);
    const next=buttons[(Math.max(cur,0)+buttons.length+by)%buttons.length];
    next?.focus();
  }
  function key(ev){
    const k=ev.key.toLowerCase();
    if(k==='tab')return false;
    if(ev.ctrlKey||ev.metaKey||ev.altKey)return false;
    if(ev.repeat)return true;
    if(k==='escape'){back();return true;}
    if(panel){
      const columns=page.querySelector('.is-grid')?getComputedStyle(page.querySelector('.is-grid')).gridTemplateColumns.split(' ').length:1;
      const move={arrowleft:-1,arrowright:1,arrowup:-columns,arrowdown:columns}[k];
      if(move)choose(move);
      else if(k==='enter'||k===' ')document.activeElement?.click();
      else if(k==='b'||k==='m'||k==='h')closePanel();
      return true;
    }
    keys.add(k);
    if(k==='b')openPanel('bag');
    if(k==='m')openPanel('map');
    if(k==='h'||k==='?')openPanel('help');
    if(k==='f')setFly();
    if(k==='v')camera();
    if(k===' ')queuedJump=true;
    if(k==='e'||k==='enter')edit();
    if(k==='q'||k==='backspace')edit(true);
    if(/^[1-5]$/.test(k))select(+k-1);
    return true;
  }
  function release(k){keys.delete(k.toLowerCase());}
  function pad(input){
    gp=input;
    if(gp.back){back();return;}
    if(panel){
      if(gp.pause||gp.map){closePanel();return;}
      const now=performance.now(),dx=Math.abs(gp.x)>.45?Math.sign(gp.x):0,dy=Math.abs(gp.y)>.45?Math.sign(gp.y):0;
      if((dx||dy)&&now>lastPad){key({key:dx?dx>0?'ArrowRight':'ArrowLeft':dy>0?'ArrowDown':'ArrowUp'});lastPad=now+208;}
      if(gp.confirm)document.activeElement?.click();
      return;
    }
    if(gp.pause){openPanel('bag');return;}
    if(gp.map){openPanel('map');return;}
    if(gp.prev||gp.next)select((selected+slots.length+(gp.next?1:-1))%slots.length);
    if(gp.fly)setFly();
    if(gp.camera)camera();
    if(gp.place||gp.remove)edit(gp.remove);
  }
  function updateLabels(){
    for(const [id,el] of labels)if(!net.others.has(id)){el.remove();labels.delete(id);}
    const seen=[];
    for(const a of net.others.values()){
      let el=labels.get(a.id);
      if(!el){
        el=document.createElement('span');$('labels').appendChild(el);labels.set(a.id,el);
      }
      const pos=E.project(cam,a.x,a.y+2.025,a.z);
      if(!pos||pos[2]>29||pos[0]<0||pos[0]>1||pos[1]<.08||pos[1]>.92||Math.hypot(a.x-p.x,a.z-p.z,a.y-p.y)<.65){
        el.hidden=true;continue;
      }
      const delta=[a.x,a.y+1.74,a.z].map((v,i)=>v-cam.eye[i]);
      const n=Math.hypot(...delta);
      if(E.cast(cam.eye,delta.map(v=>v/n),n-.12)){el.hidden=true;continue;}
      const xx=pos[0]*width;let yy=pos[1]*height;
      for(const [x,y] of seen)if(Math.abs(x-xx)<76&&Math.abs(y-yy)<22)yy=y-24;
      seen.push([xx,yy]);el.hidden=false;text(el,a.label);
      el.style.left=xx+'px';el.style.top=yy+'px';
    }
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=gfx.software?Math.min(1,Math.sqrt(116000/(w*h))):Math.min(devicePixelRatio||1,maxDpi,Math.sqrt(1650000/(w*h)));
    const rw=Math.round(w*ratio),rh=Math.round(h*ratio);
    if(canvas.width!==rw||canvas.height!==rh){canvas.width=rw;canvas.height=rh;}
    width=w;height=h;
  }
  function tick(dt){
    if(!playing||lost)return;
    const now=performance.now();
    const status=net.status();
    if(status!==lastStatus){
      lastStatus=status;text($('saved'),status);
      $('sign').dataset.ok=String(status==='Guardado'||status==='Visitante');
    }
    text($('people').lastChild,String(1+net.others.size));
    if(now>tipEnd)$('message').hidden=true;
    if(now>saveDue){saveDue=now+3000;net.store();}
    net.animate(dt);
    if(panel==='map'&&now-lastMap>480){lastMap=now;drawMap();}
    if(now-lastDraw<1000/(panel?8:gfx.software?26:coarse?42:60)-.75)return;
    const passed=lastDraw?Math.min(.11,(now-lastDraw)/1000):dt;lastDraw=now;
    if(now-start>1000&&passed>.052&&maxDpi>.86&&++slow>9){maxDpi=Math.max(.84,maxDpi-.2);slow=0;}
    resize();
    if(!width||!height)return;
    if(!panel){
      const held=k=>Number(keys.has(k)),axis=v=>Math.abs(v)>.19?v:0;
      const side=mx+held('d')-held('a')+(gp.x||0),front=my+held('w')-held('s')-(gp.y||0);
      const yaw=held('arrowright')-held('arrowleft')+axis(gp.lookX);
      const pitch=held('arrowdown')-held('arrowup')+axis(gp.lookY);
      if(yaw||pitch)rotate(yaw*passed*2.65,pitch*passed*1.8);
      if(Math.abs(side)+Math.abs(front)>.04)placeAt=null;
      const values=[...pressed.values()];
      const jump=queuedJump||gp.jump||held(' ')||values.includes('jump'),down=gp.down||held('shift')||values.includes('down');
      if(jump&&!wasJump&&p.on&&!p.fly)chime([60,68],.026);
      wasJump=!!jump;queuedJump=false;
      E.move(passed,side,front,jump,down);
    }
    cam=E.camera(width/height,passed);
    target=aim();
    if(hold&&now>=hold.at){hold.at=now+205;edit(hold.remove);}
    const warning=target?obstacle(target,false):null;
    $('aim').style.top=E.view.first?'50%':'55%';
    $('aim').hidden=!!target||!!panel;
    flashes=flashes.filter(f=>now-f.time<430);
    gfx.drawScene(cam,p,net.others.values(),target,!!warning,now,flashes);
    if(now>syncLabel){syncLabel=now+40;updateLabels();}
  }
  function suspend(){cancelInput();net?.store();if(playing)net?.flush();}
  function restore(){
    lost=false;if(!playing)return;
    try{gfx=R.createRenderer(canvas,B,E,A,atlas,People.drawActor);message('La isla está lista');}
    catch{lost=true;message('Cierra y vuelve a abrir la isla',60000);}
  }
  canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();lost=true;gfx=null;message('Recuperando la imagen…',60000);cancelInput();});
  canvas.addEventListener('webglcontextrestored',restore);
  function open(setup){
    callbacks=setup;
    const avatar=setup.avatar();
    if(!E){
      E=M.createEngine(B);p=E.p;
      net=Net.connect(B,E,school,avatar,People,message,(write,moderate)=>{
        setFly(false);
        message(write?'Toca el suelo y pulsa Poner · Arrastra para girar':'Visitante · Explora la isla con tus compañeros',4250);
      });
    }
    p.look=People.costume(avatar);
    if(!gfx)gfx=R.createRenderer(canvas,B,E,A,atlas,People.drawActor);
    playing=true;lastDraw=0;start=performance.now();lastStatus='';placeAt=target=null;
    cam=null;tipEnd=0;flashes=[];lastMap=0;lastPad=0;saveDue=start+3000;
    belt();setFly(false);root.showModal();closePanel();net.start();tick(1/60);
    chime([60,64,67,74]);
  }
  function close(){
    if(!playing)return;
    playing=false;cancelInput();net.stop();root.close();
    callbacks=null;labels.clear();$('labels').replaceChildren();
    // Devuelve la memoria de las mallas al salir, incluso en la cabina compartida.
    gfx?.dispose();gfx=null;canvas.width=canvas.height=1;
  }
  function dispose(){close();net?.dispose();gfx?.dispose();root.remove();}
  function snapshot(){
    return {phase:'island',panel,ready:net.ready,canBuild:net.write,moderator:net.moderate,
      status:net.status(),pos:[p.x,p.y,p.z],dir:p.dir,flight:p.fly,first:E.view.first,held:p.held,
      rev:net.rev,players:net.others.size+1,changes:[...net.known.values()].filter(v=>v.kind).length,
      mine:[...net.known.values()].filter(v=>v.kind&&v.mine).length,pending:net.pending.size,
      hit:target?{key:target.key,adj:target.adj,normal:target.normal,kind:E.voxels[target.key],issue:obstacle(target,false)}:null,
      render:[canvas.width,canvas.height],software:gfx?.software,lost};
  }
  return {open,close,dispose,suspend,tick,key,release,pad,snapshot,request:()=>net.request(),receive:(...a)=>net.receive(...a)};
}
