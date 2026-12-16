// Un árbol para toda la escuela. Solo viajan identificadores del catálogo y revisiones.
(function(root,build){
  const api=build(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PinoCancha=api;
})(globalThis,function(root){
  'use strict';
  const A=root.ArtePino;
  const initial=[1,9,2,17,6,12,25,4,26,8,3,19,5,18,7,1,1,1];
  function validSlot(slot,id){
    return Number.isInteger(slot)&&slot>=0&&slot<18&&Number.isInteger(id)&&
      (slot<15?id>=0&&id<=40:id>=1&&id<=6);
  }
  function valid(tree){
    return !!tree&&Number.isSafeInteger(tree.rev)&&tree.rev>=0&&Array.isArray(tree.pieces)&&
      tree.pieces.length===18&&Array.from(tree.pieces).every((id,k)=>validSlot(k,id));
  }
  // Una escritura por tanda. Lo que se toca mientras viaja sigue en la cola.
  function createSync({send,notify=()=>{},writer=true,delay=155}){
    let tree={rev:-1,pieces:initial.slice()},timer=null,sending=false,alive=true,failures=0;
    let note='',status='loading';
    const pending=new Map();
    const view=()=>{
      const pieces=tree.pieces.slice();
      for(const [slot,v] of pending)pieces[slot]=v.id;
      return {rev:tree.rev,pieces,writer:writer&&tree.rev>=0,status,note,pending:pending.size};
    };
    function announce(){if(alive)notify(view());}
    function receive(data){
      if(!alive||!valid(data)||data.rev<=tree.rev)return false;
      const first=tree.rev<0;
      tree={rev:data.rev,pieces:data.pieces.slice()};
      if(!pending.size){
        status='live';note=!writer?'Puedes ver cómo lo decoran':first?'Compartido con toda la escuela':'Alguien decoró el pino';
      }
      announce();return true;
    }
    function schedule(ms=delay){
      if(timer!==null||sending||!alive||!pending.size)return;
      timer=setTimeout(flush,ms);
    }
    function edit(slot,id){
      if(!alive||!writer||tree.rev<0||!validSlot(slot,id))return false;
      if((pending.get(slot)?.id??tree.pieces[slot])===id)return false;
      pending.set(slot,{id,base:tree.rev});status='saving';note='Guardando para todos…';
      announce();schedule();return true;
    }
    async function flush(){
      clearTimeout(timer);timer=null;
      if(!alive||sending||!pending.size)return;
      sending=true;
      const sent=new Map(pending);
      try{
        const data=await send(Array.from(sent,([i,v])=>[i,v.id,v.base]));
        if(!alive)return;
        if(!valid(data?.court)||!Array.isArray(data.conflicts))throw Error('Falta confirmación');
        receive(data.court);
        let conflict=false;
        for(const [slot,old] of sent){
          const last=pending.get(slot);
          if(data.conflicts.includes(slot)){
            if(last===old||last.base<data.court.rev){pending.delete(slot);conflict=true;}
          }else if(last===old)pending.delete(slot);
          else if(last)last.base=Math.max(last.base,data.court.rev);
        }
        failures=0;
        status=conflict?'conflict':pending.size?'saving':'saved';
        note=conflict?'Ese lugar cambió. Tócalo otra vez si quieres.':
          pending.size?'Guardando para todos…':'¡Guardado para todos!';
      }catch(error){
        if(!alive)return;
        if([400,401,403].includes(error?.status)){
          pending.clear();status='blocked';note='No se guardó. Vuelve a entrar con tu ID.';
        }else{
          failures++;status='error';note='Pendiente de conexión. Reintentando…';
        }
      }finally{
        sending=false;
        if(alive){
          announce();
          schedule(failures?Math.min(15000,800*2**Math.min(5,failures-1)):delay);
        }
      }
    }
    return {receive,view,edit,flush,revision:()=>tree.rev,
      stop(){alive=false;clearTimeout(timer);timer=null;pending.clear();}};
  }
  let store=null,editor=null,snapshot=null,painting=null,key='';
  function notify(view){
    snapshot=view;key='';
    editor?.refresh(view);
    const icon=document.querySelector('#map-court-tree canvas');
    if(icon){
      const c=icon.getContext('2d');c.clearRect(0,0,A.W,A.H);
      A.paint(c,view.pieces,0,true);
    }
  }
  function reset(){
    store?.stop();editor?.stop();
    store=editor=snapshot=painting=null;key='';
  }
  function connect(tree,writer){
    reset();
    store=createSync({writer,send:changes=>root.SchoolSala.editCourtTree(changes),notify});
    if(!store.receive(tree))notify(store.view());
  }
  function draw(c,a,t,reduced,player,ball){
    if(!snapshot)return;
    // Construir el sprite al cambiar un adorno o el brillo. En el patio se escala una sola imagen.
    const frame=reduced?'quiet':Math.floor(t*2.3);
    if(!painting){painting=document.createElement('canvas');painting.width=A.W;painting.height=A.H;}
    if(key!==frame){
      const g=painting.getContext('2d');g.clearRect(0,0,A.W,A.H);
      A.paint(g,snapshot.pieces,t,reduced);key=frame;
    }
    c.save();c.translate(a.x,a.y);
    const behind=p=>p&&p.y<=a.y&&p.y>a.y-170&&Math.abs(p.x-a.x)<(85-(a.y-p.y)*.34);
    if(behind(player)||behind(ball))c.globalAlpha=.62;
    c.imageSmoothingEnabled=false;c.beginPath();c.ellipse(0,-13,81,13,0,0,Math.PI*2);
    c.fillStyle='#4224374a';c.fill();
    c.drawImage(painting,-84,-187,168,187);
    if(player&&Math.abs(player.x-a.x)<68&&player.y-a.y>=-3&&player.y-a.y<77){c.restore();return;}
    c.fillStyle='#663c2b';c.fillRect(-48,1,96,20);
    c.fillStyle='#ffd782';c.fillRect(-49,-1,98,20);c.fillStyle='#12483d';c.fillRect(-47,1,94,16);
    c.textAlign='center';c.textBaseline='middle';c.font='bold 12px Trebuchet MS, sans-serif';
    c.fillStyle='#fff4be';c.fillText('Pino de todos',0,9,88);c.restore();
  }
  function open(body,hooks){
    const optionLists=[A.tops,A.ribbons,A.strings];
    const selected=[2,9,17,25,33];
    let tab=3,remove=false,playing=true,old=null,frame=0,stamp=-1;
    const choose=(slot,id)=>slot<15?A.names[id]:optionLists[slot-15][id-1];
    const buttons=A.positions.map(([x,y],i)=>'<button class="pt-spot" type="button" data-act="branch" data-n="'+i+
      '" style="left:'+x/A.W*100+'%;top:'+y/A.H*100+'%"></button>').join('');
    body.innerHTML='<div class="pt-layout">'+
      '<div class="pt-stage"><div class="pt-scene"><canvas width="'+A.W+'" height="'+A.H+'" aria-hidden="true"></canvas>'+buttons+'</div></div>'+
      '<div class="pt-controls">'+
      '<p class="pt-state" role="status" aria-live="polite"></p>'+
      '<div class="pt-tabs" role="group" aria-label="Tipos de adornos">'+
        A.sections.map((label,i)=>'<button type="button" data-act="category" data-n="'+i+'">'+label+'</button>').join('')+'</div>'+
      '<div class="pt-pieces" role="group" aria-label="Adornos"></div>'+
      '<div class="pt-help"><p id="pt-tip"></p><button type="button" data-act="remove">Quitar</button></div>'+
      '</div></div>';
    const q=sel=>body.querySelector(sel);
    const canvas=q('.pt-scene canvas'),c=canvas.getContext('2d'),state=q('.pt-state'),hint=q('#pt-tip');
    const list=q('.pt-pieces'),tabs=Array.from(body.querySelectorAll('[data-act=category]'));
    const slots=Array.from(body.querySelectorAll('.pt-spot')),eraser=q('[data-act=remove]');
    const reduced=!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const currentSlot=()=>tab<5?0:tab+10;
    const chosen=()=>tab<5?(remove?0:selected[tab]):snapshot.pieces[currentSlot()];
    function instructions(){
      const id=chosen(),name=choose(currentSlot(),id);
      tabs.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===tab)));
      for(const b of list.children){
        b.setAttribute('aria-pressed',String(Number(b.dataset.n)===id));
        b.disabled=tab>=5&&!snapshot.writer;
      }
      eraser.hidden=tab>=5||!snapshot.writer;
      eraser.setAttribute('aria-pressed',String(remove));
      if(!snapshot.writer){hint.textContent=snapshot.rev<0?'Conectando con la cancha…':'Entra con tu ID escolar para decorar.';return;}
      hint.innerHTML='<strong>'+name+'</strong><span>'+(tab>=5?'Toca una opción para cambiarla.':
        remove?'Toca un adorno para quitarlo.':'Toca una rama para colocarlo.')+'</span>';
    }
    function palette(){
      const slot=currentSlot(),n=tab<5?8:6;
      list.dataset.count=n;
      list.innerHTML=Array.from({length:n},(_,j)=>{
        const id=(tab<5?tab*8:0)+j+1,label=choose(slot,id);
        return '<button type="button" data-act="piece" data-n="'+id+'" aria-label="'+label+'" title="'+label+'">'+
          '<canvas width="26" height="26" aria-hidden="true"></canvas></button>';
      }).join('');
      for(const b of list.children)A.preview(b.firstElementChild,slot,Number(b.dataset.n));
      instructions();
    }
    function paint(time){
      A.night(c);A.paint(c,snapshot.pieces,time,reduced);
    }
    function animate(time){
      if(!playing)return;
      if(Math.floor(time*.0023)!==stamp){stamp=Math.floor(time*.0023);paint(time*.001);}
      frame=requestAnimationFrame(animate);
    }
    function refresh(view){
      state.textContent=view.note||'Conectando con la cancha…';
      state.dataset.status=view.status;
      slots.forEach((b,i)=>{
        const id=view.pieces[i],title=i===15?'Cambiar la punta':('Rama '+(i+1));
        b.setAttribute('aria-label',title+' · '+(id?choose(i,id):'Vacía'));
        b.title=b.getAttribute('aria-label');
        b.disabled=!view.writer;
        if(old&&old[i]!==id&&!reduced&&b.animate)b.animate([
          {boxShadow:'0 0 0 3px #ffffae,0 0 18px #ffee84'},
          {boxShadow:'0 0 0 7px #fff0'}],{duration:450});
      });
      old=view.pieces.slice();paint(performance.now()/1000);instructions();
    }
    function setCategory(k){
      if(!Number.isInteger(k)||k<0||k>7)return;
      tab=k;remove=false;palette();
    }
    function apply(slot,id){
      if(store?.edit(slot,id))hooks.fx?.('correct');
    }
    function act(type,n){
      if(type==='category')return setCategory(n);
      if(type==='remove'){
        if(tab<5){remove=!remove;instructions();}
        return;
      }
      if(type==='piece'){
        if(tab<5){selected[tab]=n;remove=false;instructions();}
        else apply(currentSlot(),n);
        return;
      }
      if(type==='branch'){
        if(n===15){setCategory(5);tabs[5].focus({preventScroll:true});return;}
        if(tab>=5){setCategory(3);tabs[3].focus({preventScroll:true});return;}
        apply(n,chosen());
      }
    }
    function stop(){
      playing=false;cancelAnimationFrame(frame);editor=null;void store?.flush();
    }
    if(!snapshot)connect(null,false);
    editor={refresh,act,stop};
    palette();refresh(snapshot);
    if(!reduced)frame=requestAnimationFrame(animate);
    return editor;
  }
  if(typeof document!=='undefined'){
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)void store?.flush();
      else if(store)root.SchoolSala?.wake?.();
    });
    root.addEventListener('online',()=>{if(store){void store.flush();root.SchoolSala?.wake?.();}});
  }
  return {open,draw,receive:tree=>store?.receive(tree),editing:()=>!!editor,revision:()=>store?.revision(),
    connect,reset,createSync,validSlot,valid,initial:initial.slice()};
});
