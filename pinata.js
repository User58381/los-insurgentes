// En el patio solo hace falta el pequeño atlas. Carga la pista visual, las
// reglas y la voz al elegir la piñata. Ninguna descarga bloquea el ingreso.
(function(root){
  'use strict';
  const {PINATA}=root.SchoolGame;
  const url=p=>root.SchoolAssets.url(p);
  const atlas=new Image();
  const frames=[[3,33,410,429],[430,41,309,415]];
  const flag=['#ff4291','#ffda38','#22e3c5','#ae74ff','#ff813d'];
  let hooks,dialog,banner,main,loading,generation=0,invites=[],hiddenId='',noticeId='';
  const isOpen=()=>!!dialog?.open;

  function pinata(c,index,x,y,h,angle=0){
    if(!atlas.naturalWidth)return;
    const rect=frames[index],w=h*rect[2]/rect[3];
    c.save();
    c.translate(x,y);c.rotate(angle);
    c.drawImage(atlas,...rect,-w/2,-h/2,w,h);
    c.restore();
  }
  function draw(ctx,t,reduced){
    const wave=reduced?0:Math.sin(t*2.75);
    ctx.save();ctx.translate(PINATA.x,PINATA.y);ctx.scale(.84,.84);
    ctx.fillStyle='#4417393a';ctx.beginPath();ctx.ellipse(0,0,54,7,0,0,Math.PI*2);ctx.fill();
    for(const x of [-53,53]){
      ctx.fillStyle='#402543';ctx.fillRect(x-3,-94,7,94);ctx.fillRect(x-7,-6,15,7);
      ctx.fillStyle='#d38b49';ctx.fillRect(x-1,-92,3,86);
      ctx.fillStyle='#ffdf79';ctx.fillRect(x-3,-94,7,5);
      ctx.fillStyle='#ff437d';
      for(let y=-76;y<-5;y+=13)ctx.fillRect(x-3,y,7,4);
    }
    ctx.strokeStyle='#412839';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(-53,-88);ctx.quadraticCurveTo(0,-75,53,-88);ctx.stroke();
    for(let i=0;i<9;i++){
      const x=i*11-44,y=-81-Math.round(x*x*.003);
      ctx.fillStyle=flag[i%flag.length];ctx.fillRect(x-4,y,9,6);ctx.fillRect(x-3,y+6,7,2);
      ctx.fillStyle='#fff4aa';ctx.fillRect(x-1,y+2,2,2);
    }
    ctx.strokeStyle='#542c37';ctx.lineWidth=1.6;
    for(let i=0;i<2;i++){
      const x=i?24:-22,dx=(i?-3:4)*wave;
      ctx.beginPath();ctx.moveTo(x,-82);ctx.lineTo(x+dx,-48);ctx.stroke();
      pinata(ctx,i,x+dx,-47+(i?1:-1)*wave,48,dx*.023);
    }
    ctx.fillStyle='#502451';ctx.strokeStyle='#ffe28a';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.roundRect(-36,-21,72,21,5);ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff3c0';ctx.font='900 13px Trebuchet MS, sans-serif';ctx.textAlign='center';
    ctx.fillText('¡Piñata!',0,-6);
    ctx.restore();
  }

  function invitations(list){
    invites=list;
    if(!invites.length)hiddenId='';
    main?.invitations(invites);
  }
  function hud(active){
    const first=invites[0];
    const show=active&&first&&first.id!==hiddenId&&document.getElementById('partidas-aviso')?.hidden!==false&&
      !document.querySelector('dialog[open]');
    if(banner.hidden===!!show)banner.hidden=!show;
    if(!show||noticeId===first.id)return;
    noticeId=first.id;
    banner.firstElementChild.textContent=root.SchoolSala.tableName(first.host)+' te invita a la piñata';
  }

  function load(){
    return loading??=Promise.all([
      import(url('pinata-ui.js')),import(url('pinata-arte.js')),import(url('pinata-sonido.js')),
      import(url('pinata-red.js')),import(url('servidor/src/pinata-motor.mjs'))
    ]).then(([ui,art,audio,net,rules])=>{
      main=ui.create({dialog,hooks,atlas,frames,pinata,close,art,audio,net,rules});
      return main;
    }).catch(e=>{loading=null;throw e;});
  }
  async function open(invite){
    if(isOpen()||!hooks.profile())return;
    hooks.closeMap();
    if(!hooks.canOpen())return;
    banner.hidden=true;
    const stamp=++generation;
    dialog.showModal();hooks.changed();
    try{
      const game=await load();
      if(stamp!==generation||!isOpen())return;
      game.open(invites,invite);
    }catch(e){
      if(stamp!==generation)return;
      console.warn('Piñata',e);
      close();hooks.notify('No se pudo abrir la piñata. Vuelve a intentarlo.');
    }
  }
  function close(){
    generation++;
    if(!isOpen())return;
    main?.close();
    dialog.close();hooks.changed();hooks.focus();
  }
  function reset(){
    close();invitations([]);hiddenId=noticeId='';
    banner.hidden=true;banner.firstElementChild.textContent='';
  }
  function init(options){
    hooks=options;
    const map=document.getElementById('map-pinata');
    const c=map.querySelector('canvas').getContext('2d');
    const marker=document.getElementById('map-pinata-spot');
    marker.style.left=PINATA.x/root.SchoolGame.WORLD.outside.width*100+'%';
    marker.style.top=PINATA.y/root.SchoolGame.WORLD.outside.height*100+'%';
    marker.addEventListener('click',()=>open());
    atlas.onload=()=>{
      c.imageSmoothingEnabled=false;
      pinata(c,0,30,34,58,-.16);pinata(c,1,61,32,54,.19);
      const dot=marker.querySelector('canvas').getContext('2d');
      dot.imageSmoothingEnabled=false;
      pinata(dot,0,40,40,78);
    };
    atlas.src=url('assets/pinata/fiesta.webp');
    map.addEventListener('click',()=>open());
    dialog=document.createElement('dialog');dialog.id='pn-game';
    dialog.setAttribute('aria-label','¡A romper la piñata!');
    dialog.innerHTML='<button type="button" class="pn-loading">Preparando la piñata…</button>';
    dialog.firstElementChild.onclick=close;
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
    banner=document.createElement('aside');banner.id='pn-invite';banner.hidden=true;
    banner.innerHTML='<b></b><button type="button">Unirme</button><button type="button" aria-label="Ahora no">×</button>';
    banner.children[1].onclick=()=>open(invites[0]);
    banner.children[2].onclick=()=>{hiddenId=noticeId;banner.hidden=true;};
    document.body.append(banner,dialog);
  }
  root.SchoolPinata={init,draw,invitations,hud,open,close,reset,isOpen,
    tick:t=>{if(isOpen())main?.tick(t);},onSound:v=>main?.onSound(v),
    key:e=>main?.key(e),release:k=>main?.release(k),pad:(...args)=>main?.pad(...args)};
})(window);
