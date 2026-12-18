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
  function vector(){
    const down=(a,b)=>Number(keys.has(a)||keys.has(b));
    const x=down('d','arrowright')-down('a','arrowleft'),f=down('w','arrowup')-down('s','arrowdown');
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
    keys.clear();pressed.clear();
    if(finger!=null&&stick.hasPointerCapture(finger))stick.releasePointerCapture(finger);
    finger=null;ax=az=sx=sz=dir=0;
    thumb.style.transform='';jump.classList.remove('cp-held');send();
  }
  function pointer(e){
    if(e.pointerId!==finger)return;
    const rect=stick.getBoundingClientRect(),d=rect.width*.32;
    const x=(e.clientX-rect.left-rect.width/2)/d,y=(e.clientY-rect.top-rect.height/2)/d;
    const len=Math.max(1,Math.hypot(x,y));
    sx=Math.abs(x/len)>.123?x/len:0;sz=Math.abs(y/len)>.123?-y/len:0;
    thumb.style.transform='translate('+Math.round(sx*d)+'px,'+Math.round(-sz*d)+'px)';
    send();e.preventDefault();
  }
  stick.addEventListener('pointerdown',e=>{
    if(!playing()||finger!==null)return;
    finger=e.pointerId;stick.setPointerCapture(finger);pointer(e);
  },opts);
  stick.addEventListener('pointermove',pointer,opts);
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    stick.addEventListener(type,e=>{
      if(finger!==e.pointerId)return;finger=null;sx=sz=0;thumb.style.transform='';send();
    },opts);
  }
  jump.addEventListener('pointerdown',e=>{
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
    const k=s.round+'-'+s.index;
    if(k!==cycle){cycle=k;cursor=1;for(const b of answers.children)b.classList.remove('cp-cursor');}
    send();
  }
  return {key,release,pad,clear,refresh,vector};
}
