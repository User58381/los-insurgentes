// El cuadro de Usos múltiples se abre al tocar el letrero o usar la acción del patio.
(function () {
  'use strict';
  // Un solo plano para el dibujo, el toque y el encuadre, incluso con zoom.
  const wall=window.PatioDetalles.wall;
  const left=62, top=16, span=55, height=34;
  function point(u,v){return wall.point(left+u*span,top+v*height);}
  const origin=point(0,0), edge=point(1,0), lower=point(0,1), end=point(1,1);
  const board=Object.freeze({x:lower.x,y:origin.y,w:edge.x-lower.x,h:end.y-origin.y});
  const target=Object.freeze({id:'honor',label:'Ver cuadro de honor',x:948,y:Math.round(board.y+board.h/2)});
  const groups = [{label:'3.º A'},{label:'6.º B'}];
  let pending=null;
  const portraits=[];
  const places = [2,1,3];
  const ranks = ['','Primer lugar','Segundo lugar','Tercer lugar'];
  let canvas, view, sign, dialog, hooks, held=0, swipe;
  function near(p) {
    // Solo por el lado de la explanada. Deja libre el reto de limpieza más abajo.
    return p.x>=912 && p.x<963 && p.y>=board.y-9 && p.y<=board.y+board.h+13;
  }

  // Letrero pequeño, prerenderizado una vez. Los retratos solo se piden al abrir.
  function makeSign() {
    const s = document.createElement('canvas');
    s.width=124*3; s.height=48*3;
    const c=s.getContext('2d');
    c.scale(3,3);
    const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const face=(x,y,w,h,color)=>{box(x+1,y,w-2,h,color);box(x,y+1,w,h-2,color);};
    face(0,0,124,48,'#47132b');
    face(1,1,122,45,'#e2343c');
    box(2,1,120,1,'#ff9f52');
    box(2,45,120,1,'#8b1628');
    box(3,3,118,41,'#ffb45a');box(4,4,116,39,'#251f32');
    for(const x of [2,120]) for(const y of [2,43]) box(x,y,2,2,'#fff3b8');
    // Dejar los trazos perpendiculares al borde del marco. Compensa el
    // escorzo de la pared para que las letras sigan claras en la maquinita.
    const glyphs={
      E:[7,4,6,4,7],C:[7,4,4,4,7],U:[5,5,5,5,7],A:[2,5,7,5,5],D:[6,5,5,5,6],
      R:[6,5,6,5,5],O:[7,5,5,5,7],H:[5,5,7,5,5],N:[9,13,11,9,9]
    };
    c.save();c.translate(62,13.2);c.transform(.84,0,-1.06,1,0,0);
    let pen=-56;
    for(const char of 'CUADRO DE HONOR'){
      if(char===' '){pen+=4;continue;}
      const pixels=glyphs[char], columns=char==='N'?4:3;
      for(let row=0;row<5;row++)for(let col=0;col<columns;col++)
        if(pixels[row] & (1<<(columns-1-col)))
          box(pen+col*2,(row-2.5)*3.25,2.12,3.4,row<2?'#ffec8c':'#ffc64a');
      pen+=(columns+1)*2;
    }
    c.restore();
    const glint=(x,y)=>{box(x-2,y,5,1,'#ffd45c');box(x,y-2,1,5,'#ffd45c');box(x,y,1,1,'#fff8ca');};
    for(const x of [9,21,33,82,94,106]) for(const y of [24,34]){
      face(x,y,10,8,'#bc273b');box(x+1,y+1,8,6,'#fc9256');box(x+2,y+2,6,4,'#7f3a47');
      box(x+4,y+3,2,2,'#ffe290');box(x+3,y+5,4,1,'#ffe290');
    }
    for(const [x,y,color] of [[51,32,'#a8c5d9'],[62,28,'#ffd361'],[73,32,'#e39657']]){
      box(x-3,y+3,2,6,'#cb3d39');box(x+1,y+3,2,6,'#cb3d39');
      face(x-5,y-5,10,10,color);face(x-4,y-4,8,8,'#743540');
      face(x-3,y-3,6,6,color);box(x-1,y-2,2,4,'#ffffff');
    }
    glint(62,40);
    return s;
  }
  function draw(ctx, current) {
    view=current;
    if(board.x>view.right || board.x+board.w<view.left ||
       board.y>view.bottom || board.y+board.h<view.viewportTop) return;
    if(!sign)sign=makeSign();
    ctx.save();
    ctx.transform(wall.dx,wall.dy,wall.vx,wall.vy,origin.x,origin.y);
    ctx.fillStyle='#291c2870';ctx.fillRect(-.5,1,span+1,height+1);
    ctx.imageSmoothingEnabled=true;
    ctx.drawImage(sign,0,0,span,height);
    ctx.restore();
  }
  function hit(e) {
    if(!view)return false;
    const r=canvas.getBoundingClientRect();
    const x=view.left+(e.clientX-r.left)/r.width*(view.right-view.left);
    const y=view.viewportTop+(e.clientY-r.top)/r.height*(view.bottom-view.viewportTop);
    const {dx,dy,vx,vy}=wall, det=dx*vy-vx*dy;
    const u=((x-origin.x)*vy-(y-origin.y)*vx)/det;
    const v=((y-origin.y)*dx-(x-origin.x)*dy)/det;
    const pad=e.pointerType==='touch'?5:3;
    return u>=-pad && u<=span+pad && v>=-pad && v<=height+pad;
  }

  // Marcos y medallas en una cuadrícula de píxeles. El texto se mantiene seleccionable
  // y los nombres siguen el mismo orden horizontal que en las fotos de cada grupo.
  const star='<svg viewBox="0 0 11 11" aria-hidden="true" shape-rendering="crispEdges"><path fill="#dfa147" d="M5 0h1v2h1v2h4v2H9v1H8v2h1v2H7v-1H6V9H5v1H4v1H2V9h1V7H2V6H0V4h4V2h1z"/><path fill="#ffe587" d="M5 1h1v2h1v2h3L7 7v2H6V8H5v1H4V7L1 5h3V3h1z"/></svg>';
  const evergreen=`<svg class="honor-sprig" viewBox="0 0 41 29" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="#10392e" d="M1 4h13V1h7v3h10v3h7v3h-5v2h-9v3h-5v6h-4v4H9v3H5v-4H2v-7h3v-5H1z"/>
    <path fill="#2a8652" d="M4 4h8v3h5V3h3v3h8v3h5v1H22v3h-7v6h-4v4H7v2H5v-6h3v-6H4z"/>
    <path fill="#8ac354" d="M7 6h4v3h6V7h8v2h-5v2h-8v3h-2v4H8v3H6v-4h2v-5h2V8H7z"/>
    <path fill="#af2633" d="M3 2h6v6H3zM13 6h5v6h-5zM7 11h5v6H7z"/>
    <path fill="#ff6c51" d="M3 2h5v4H3zM13 6h4v4h-4zM7 11h4v4H7z"/>
    <path fill="#fff2b0" d="M4 2h2v2H4zM14 6h2v2h-2zM8 11h2v2H8z"/>
  </svg>`;
  function medal(place){
    return `<span class="honor-medal medal-${place}" aria-label="${ranks[place]}" role="img">
      <svg viewBox="0 0 24 25" aria-hidden="true" shape-rendering="crispEdges">
        <path fill="#8a2630" d="M6 14h12v4h2v7h-2v-1h-2v-1h-2v2h-2v-4h-1v4H9v-2H7v1H5v1H3v-6h2v-3h1z"/>
        <path fill="#ee4742" d="M6 16h5v3H9v3H7v-1H5v-2h1zM13 16h4v3h1v2h-2v1h-1v-3h-2z"/>
        <path fill="var(--rim)" d="M7 0h10v2h3v3h2v10h-2v3h-3v2H7v-2H4v-3H2V5h2V2h3z"/>
        <path fill="var(--metal)" d="M8 1h8v2h3v3h2v8h-2v3h-3v1H8v-1H5v-3H3V6h2V3h3z"/>
        <path fill="#fff9d6" d="M8 2h6v1H9v1H7v2H6V4h2z"/>
      </svg><b aria-hidden="true">${place}</b></span>`;
  }
  function groupCard(g,i){
    const award=(name,j)=>`<div>${medal(places[j])}<span>${name}</span></div>`;
    return `<figure class="honor-group" id="honor-group-${i}" aria-label="${g.label}">
      <h3>${g.label}</h3>
      <div class="honor-portrait"><img draggable="false" alt="Alumnos destacados de ${g.label}" decoding="async"></div>
      <figcaption>${places.map((_,j)=>award('',j)).join('')}</figcaption>
    </figure>`;
  }
  function choose(index) {
    if(!isOpen())return;
    dialog.dataset.group=String(index);
    dialog.querySelectorAll('[data-choose]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  }
  function isOpen(){return Boolean(dialog?.open);}
  function close(){
    if(!isOpen()) return;
    pending?.abort();pending=null;
    for(const url of portraits)URL.revokeObjectURL(url);
    portraits.length=0;
    dialog.close();
    dialog.replaceChildren();
    held=0;swipe=null;
    hooks.onModalChange?.();
    canvas.focus({preventScroll:true});
  }
  // Only authenticated school sessions can open this media. No names, photos
  // or decryption keys are retained in browser storage or included in URLs.
  async function loadCards(){
    const status=dialog.querySelector('.honor-status');
    const area=dialog.querySelector('.honor-photos');
    if(window.SchoolSala.isGuest()){
      status.textContent='Entra con tu tarjeta de la escuela para ver los reconocimientos.';
      return;
    }
    const controller=pending=new AbortController();
    const path='assets/cuadro.bin';
    try{
      const [key,response]=await Promise.all([
        window.SchoolSala.honorKey(),
        fetch(window.SchoolAssets?.url(path)||path,{signal:controller.signal})
      ]);
      if(!response.ok)throw new Error();
      const data=new Uint8Array(await response.arrayBuffer());
      const bytes=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12)},key,data.subarray(12)));
      if(pending!==controller || !isOpen())return;
      const split=bytes.indexOf(10),meta=JSON.parse(new TextDecoder().decode(bytes.subarray(0,split)));
      const start=split+1,mid=start+meta.bytes;
      const images=[bytes.subarray(start,mid),bytes.subarray(mid)];
      const cards=area.querySelectorAll('figure');
      await Promise.all(Array.from(cards,async (card,i)=>{
        const img=card.querySelector('img');
        const url=URL.createObjectURL(new Blob([images[i]],{type:'image/webp'}));
        portraits.push(url);
        img.src=url;
        card.querySelectorAll('figcaption > div > span:last-child').forEach((el,j)=>el.textContent=meta.names[i][j]);
        await img.decode();
      }));
      if(pending!==controller || !isOpen())return;
      status.hidden=true;
      area.hidden=false;
      dialog.querySelector('.honor-choices').hidden=false;
      dialog.scrollTop=0;
    }catch{
      if(pending===controller)status.textContent='No se pudo cargar el cuadro. Revisa tu conexión y vuelve a abrirlo.';
    }
  }
  function open(){
    if(!dialog || isOpen() || !hooks.canOpen())return false;
    dialog.innerHTML=`<div class="honor-inner">
      <header>
        ${evergreen}
        <h2 id="honor-heading">${star}Cuadro de honor${star}</h2>
        <p>Primer trimestre <span>◆</span> Noviembre de 2026</p>
        <button class="honor-close" type="button" aria-label="Volver al patio" autofocus><svg aria-hidden="true" viewBox="0 0 14 14" shape-rendering="crispEdges"><path fill="currentColor" d="M1 1h3v2h2v2h2V3h2V1h3v3h-2v2H9v2h2v2h2v3h-3v-2H8V9H6v2H4v2H1v-3h2V8h2V6H3V4H1z"/></svg></button>
      </header>
      <p class="honor-status" role="status">Cargando los reconocimientos…</p>
      <div class="honor-choices" hidden role="group" aria-label="Ver grupo">
        ${groups.map((g,i)=>`<button type="button" data-choose="${i}" aria-controls="honor-group-${i}">${g.label}</button>`).join('')}
      </div>
      <div class="honor-photos" hidden>${groups.map(groupCard).join('')}</div>
    </div>`;
    dialog.showModal();
    void loadCards();
    choose(0);
    dialog.scrollTop=0;
    hooks.onModalChange?.();
    return true;
  }
  function init(options) {
    hooks=options;
    if(dialog)return;
    canvas=document.getElementById('world');
    dialog=document.createElement('dialog');
    dialog.id='honor-dialog';
    dialog.setAttribute('aria-labelledby','honor-heading');
    dialog.setAttribute('translate','no');
    document.getElementById('game-shell').append(dialog);
    canvas.addEventListener('click',e=>{if(!e.defaultPrevented&&e.button===0&&hit(e))open();});
    canvas.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse')return;
      const active=hit(e)&&hooks.canOpen();
      canvas.classList.toggle('honor-hover',active);
    });
    canvas.addEventListener('pointerleave',()=>canvas.classList.remove('honor-hover'));
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
    dialog.addEventListener('click',e=>{
      if(e.target.closest('.honor-close'))return close();
      const tab=e.target.closest('[data-choose]');
      if(tab)return choose(Number(tab.dataset.choose));
      if(e.target===dialog){
        const r=dialog.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
      }
    });
    dialog.addEventListener('pointerdown',e=>{
      swipe=e.target.closest('.honor-photos') ? {id:e.pointerId,x:e.clientX,y:e.clientY} : null;
    });
    dialog.addEventListener('pointerup',e=>{
      if(e.pointerId!==swipe?.id)return;
      const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
      swipe=null;
      if(Math.abs(dx)>Math.max(38,Math.abs(dy)*1.5))choose(dx<0?1:0);
    });
    dialog.addEventListener('pointercancel',()=>{swipe=null;});
  }
  function key(e){
    if(!isOpen())return false;
    const k=e.key.toLowerCase();
    if(k==='arrowleft'||k==='arrowright'){
      const i=k==='arrowright'?1:0;choose(i);
      dialog.querySelector('[data-choose="'+i+'"]').focus({preventScroll:true});
      return true;
    }
    if(k==='escape'||k==='e'||k==='backspace'){if(!e.repeat)close();return true;}
    if(k==='enter'||k===' '){
      if(!e.repeat){
        const choice=document.activeElement?.dataset?.choose;
        if(choice!==undefined)choose(Number(choice));else close();
      }
      return true;
    }
    return false;
  }
  function pad({x,y,back,pause,confirm}){
    if(!isOpen())return;
    if(back||pause||confirm)return close();
    const direction=x>.55?1:x<-.55?-1:0;
    if(direction&&direction!==held)choose(direction>0?1:0);
    held=direction;
    if(Math.abs(y)>.55)dialog.scrollTop+=y*8;
  }
  window.SchoolHonor={init,board,point,near,target,draw,open,close,isOpen,key,pad};
})();
