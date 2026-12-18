// Tocar un cartel es otra forma de mover la palanca. No conoce la solución,
// no coloca al jugador en la puerta y nunca manda un salto por su cuenta.
export function towardLane(M,p,lane){
  const g=p.gate,s=-p.z;
  if(p.fx||p.door||p.finish||p.out)return [0,0];
  // Termina de cruzar la regla o los discos antes de cambiar de carril.
  const straight=g===2&&s<M.BRIDGE[3]||g===3&&s<M.PADS[3];
  const pick=g===5?1:straight&&p.route>=0?p.route:lane;
  const delta=M.center(pick)-p.x,dist=Math.abs(delta);
  const end=g===5?M.FINISH:M.GATES[g]-(M.isDoor(g)?M.DOOR_FACE:0);
  // Frena antes del umbral si se toca otra opción en el último tramo.
  const forward=end-s<dist+1.12&&dist>.72?0:1;
  const side=dist<.135?0:Math.sign(delta)*(dist>.94?1:dist>.43?.58:.24);
  return [side,forward];
}

// La casilla elegida se alcanza caminando a la misma velocidad que con
// palanca. Frenamos dentro del cuadro para no patinar a la casilla vecina.
export function towardTile(M,p,i){
  const [x,z]=M.site(i),dx=x-p.x,front=p.z-z;
  const d=Math.hypot(dx,front);
  if(d<.35)return [0,0];
  const f=Math.max(d,.96);
  return [dx/f,front/f];
}

export function stickVector(x,y,race=false){
  const mag=Math.hypot(x,y);
  if(mag<.125)return [0,0];
  const radius=Math.min(1,(mag-.10)/(race?.57:.81));
  // Un pulgar ligeramente desviado sigue corriendo recto. El piso admite
  // pasos cortos y diagonales finas para quedarse dentro de una casilla.
  const axis=race?.285:.166;
  if(Math.abs(x)<axis*mag)return [0,Math.sign(y)*radius];
  if(Math.abs(y)<axis*mag)return [Math.sign(x)*radius,0];
  return [radius*x/mag,radius*y/mag];
}

// El joystick y cada pulgar usan su propio pointerId. El salto es un flanco,
// nunca un auto-salto por mantener pulsado el botón.
export function controls(root,hooks,signal){
  const stick=root.querySelector('.cp-stick'),thumb=stick.firstElementChild;
  const jump=root.querySelector('.cp-jump'),answers=root.querySelector('.cp-options');
  const pressed=new Set(),keys=new Set();
  const opts={signal},bound=n=>Math.max(-1,Math.min(1,n));
  let finger=null,sx=0,sz=0,ax=0,az=0,dir=0,cycle='',cursor=1;
  const state=()=>hooks.state();
  const playing=()=>hooks.live();
  const choosing=()=>playing()&&(state()?.stage===2||state()?.stage===1&&!!state()?.p.out);
  const canSkip=()=>!!(state()?.p.out||state()?.p.finish)&&!state()?.friends;
  // Los botones transparentes siguen las etiquetas dibujadas con la cámara.
  const paths=root.querySelector('.cp-paths'),brake=root.querySelector('.cp-brake');
  let target=null,latest=null;
  function stopRoute(){
    if(!target)return;
    target=null;brake.hidden=true;
    for(const b of paths.children)b.setAttribute('aria-pressed','false');
  }
  function aim(i){
    const s=state(),p=s?.p;
    if(!playing()||!p||p.door||p.finish||p.out||p.fx||finger!==null||s.stage===2||s.locked)return;
    const gate=s.stage===0?p.gate:s.index;
    if(paths.hidden||paths.children[i]?.hidden!==false||paths.dataset.stage!==String(s.stage)||
        paths.dataset.round!==String(s.round)||paths.dataset.gate!==String(gate))return;
    if(target?.lane===i&&target.gate===gate){stopRoute();send();return;}
    target={round:s.round,stage:s.stage,gate,lane:i};
    brake.hidden=s.stage!==0;
    for(const b of paths.children)b.setAttribute('aria-pressed',String(+b.dataset.lane===i));
    hooks.tap();send();
  }
  paths.addEventListener('pointerdown',e=>{
    const b=e.target.closest('[data-lane]');if(!b||b.hidden||e.button!==0)return;
    e.preventDefault();aim(+b.dataset.lane);
  },opts);
  paths.addEventListener('click',e=>{
    const b=e.target.closest('[data-lane]');if(b&&!b.hidden&&!e.detail)aim(+b.dataset.lane);
  },opts);
  brake.addEventListener('click',()=>{stopRoute();send();},opts);
  function vector(){
    const down=(a,b)=>Number(keys.has(a)||keys.has(b));
    const x=down('d','arrowright')-down('a','arrowleft'),f=down('w','arrowup')-down('s','arrowdown');
    if(target){
      const s=latest||state(),p=s?.p;
      if(x||f||ax||az||finger!==null||!p||s.stage!==target.stage||s.phase!=='play'||target.round!==s.round||
          (s.stage===0?p.gate:s.index)!==target.gate||s.locked||p.finish||p.out||p.door||
          p.fx&&!['spring','pad'].includes(p.fx.mode))stopRoute();
      else return s.stage===1?towardTile(hooks.motor,p,target.lane):towardLane(hooks.motor,p,target.lane);
    }
    return [bound(x+sx+ax),bound(f+sz+az)];
  }
  function send(hop=false,pick=-1){
    if(!playing())return;
    const [x,f]=vector();hooks.send(x,f,hop,pick);
  }
  function leap(){
    if(!playing())return;
    hooks.jump();send(true);
  }
  function pick(i){
    if(!playing())return;
    cursor=i;highlight();hooks.answer(i);send(false,i);
  }
  function highlight(){
    [...answers.children].forEach((b,i)=>b.classList.toggle('cp-cursor',i===cursor));
  }
  function rotate(step){const count=answers.children.length||3;cursor=(cursor+step+count)%count;highlight();}
  function clear(){
    stopRoute();latest=null;keys.clear();
    for(const id of pressed)if(jump.hasPointerCapture(id))jump.releasePointerCapture(id);
    pressed.clear();
    if(finger!=null&&stick.hasPointerCapture(finger))stick.releasePointerCapture(finger);
    finger=null;ax=az=sx=sz=dir=0;
    thumb.style.transform='';jump.classList.remove('cp-held');send();
  }
  function pointer(e){
    if(e.pointerId!==finger)return;
    const rect=stick.getBoundingClientRect(),d=rect.width*.32;
    const x=(e.clientX-rect.left-rect.width/2)/d,y=(e.clientY-rect.top-rect.height/2)/d;
    [sx,sz]=stickVector(x,-y,state()?.stage===0);
    thumb.style.transform='translate('+Math.round(sx*d)+'px,'+Math.round(-sz*d)+'px)';
    send();e.preventDefault();
  }
  stick.addEventListener('pointerdown',e=>{
    if(!playing()||finger!==null||e.button!==0)return;
    stopRoute();
    finger=e.pointerId;stick.setPointerCapture(finger);pointer(e);
  },opts);
  stick.addEventListener('pointermove',pointer,opts);
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    stick.addEventListener(type,e=>{
      if(finger!==e.pointerId)return;finger=null;sx=sz=0;thumb.style.transform='';send();
    },opts);
  }
  jump.addEventListener('pointerdown',e=>{
    if(!playing()||e.button!==0)return;
    e.preventDefault();jump.setPointerCapture(e.pointerId);pressed.add(e.pointerId);
    jump.classList.add('cp-held');leap();
  },opts);
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    jump.addEventListener(type,e=>{pressed.delete(e.pointerId);if(!pressed.size)jump.classList.remove('cp-held');},opts);
  }
  jump.addEventListener('click',e=>{if(!e.detail)leap();},opts);
  answers.addEventListener('pointerdown',e=>{
    const b=e.target.closest('[data-pick]');if(!b||b.disabled)return;
    e.preventDefault();pick(+b.dataset.pick);
  },opts);
  answers.addEventListener('click',e=>{
    const b=e.target.closest('[data-pick]');if(b&&!b.disabled&&!e.detail)pick(+b.dataset.pick);
  },opts);
  root.addEventListener('contextmenu',e=>e.preventDefault(),opts);
  function key(e){
    if(e.altKey||e.ctrlKey||e.metaKey)return false;
    const k=e.key.toLowerCase();
    if(k==='escape'){if(!e.repeat)hooks.back();return true;}
    if(!playing()){
      if(k===' '){if(!e.repeat)document.activeElement?.click();return true;}
      return window.SchoolKeyboard.key(e,root,{defaultTarget:root.querySelector('[data-first]')});
    }
    if(state()?.stage===0&&['1','2','3'].includes(k)){
      if(!e.repeat)aim(state().p.gate===5?1:Number(k)-1);return true;
    }
    if(k===' '&&canSkip()){if(!e.repeat)hooks.skip();return true;}
    if(['p','e'].includes(k)){if(!e.repeat)hooks.back();return true;}
    if(k===' '||k==='enter'&&!choosing()){if(!e.repeat)leap();return true;}
    if((choosing()||state()?.p?.out)&&['1','2','3','4'].includes(k)){
      if(!e.repeat&&+k<=answers.children.length)pick(+k-1);return true;
    }
    if(choosing()&&['enter','arrowup','w'].includes(k)){if(!e.repeat)pick(cursor);return true;}
    if(choosing()&&['arrowleft','arrowright','a','d'].includes(k)){
      if(!e.repeat)rotate(['a','arrowleft'].includes(k)?-1:1);return true;
    }
    if(!['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].includes(k))return false;
    keys.add(k);send();return true;
  }
  function release(k){if(keys.delete(k.toLowerCase()))send();}
  function pad({x=0,y=0,back,confirm,select,next,previous,pause}={}){
    if(back||pause){hooks.back();return;}
    const dx=Math.abs(x)>.5?Math.sign(x):0,dy=Math.abs(y)>.5?Math.sign(y):0;
    const prev=dir;dir=dx||dy*2;
    if(!playing()){
      if(dir&&dir!==prev)key({key:dir>0?'ArrowRight':'ArrowLeft'});
      if(confirm)key({key:'Enter'});
      return;
    }
    if(choosing()){
      if(dx&&dx!==prev||previous||next)rotate(previous?-1:next?1:dx);
      if(select||dy<0&&dir!==prev)pick(cursor);
      ax=az=0;
    }else{ax=Math.abs(x)>.13?x:0;az=Math.abs(y)>.13?-y:0;}
    if(confirm&&canSkip())hooks.skip();
    else if(confirm)leap();else send();
  }
  function refresh(s){
    latest=s;
    const k=s.round+'-'+s.index;
    if(k!==cycle){cycle=k;cursor=1;for(const b of answers.children)b.classList.remove('cp-cursor');}
    send();
  }
  return {key,release,pad,clear,refresh,vector,route:()=>target?.lane??-1};
}
