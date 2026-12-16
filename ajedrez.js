// El salón de Emilio. Cada posición se conserva intacta al probar movimientos.
// a8 = 0, h1 = 63. Mayúsculas para el bando verde (blancas), minúsculas para humo.
(function(){
  'use strict';
  const files='abcdefgh', promos='qrbn';
  const row=i=>i>>3, col=i=>i&7;
  const coord=i=>files[col(i)]+(8-row(i));
  const color=p=>!p?0:p===p.toUpperCase()?1:-1;
  const owned=(kind,side)=>side===1?kind.toUpperCase():kind;
  const inside=(x,y)=>x>=0&&y>=0&&x<8&&y<8;
  const cross=[[0,1],[0,-1],[1,0],[-1,0]], diagonal=[[1,1],[1,-1],[-1,1],[-1,-1]];
  const rays=cross.concat(diagonal);
  const knights=[[1,2],[1,-2],[-1,2],[-1,-2],[2,1],[2,-1],[-2,1],[-2,-1]];
  const corner={0:8,7:4,56:2,63:1};
  function start(){
    return {b:[...'rnbqkbnrpppppppp',...Array(32).fill(''),...'PPPPPPPPRNBQKBNR'],side:1,rights:15,ep:-1,quiet:0};
  }
  function attacked(b,i,by){
    const x=col(i),y=row(i),knight=owned('n',by);
    for(const [u,v] of knights){
      if(inside(x+u,y+v)&&b[i+v*8+u]===knight)return true;
    }
    for(const [u,v] of rays){
      const diag=!!(u&&v);
      for(let n=1;inside(x+n*u,y+n*v);n++){
        const p=b[i+n*(v*8+u)];
        if(!p)continue;
        if(color(p)===by){
          const k=p.toLowerCase();
          if(k==='q'||k===(diag?'b':'r')||(n===1&&(k==='k'||(diag&&v===by&&k==='p'))))return true;
        }
        break;
      }
    }
    return false;
  }
  const check=({b,side})=>attacked(b,b.indexOf(owned('k',side)), -side);
  function move(s,m){
    const b=s.b.slice(), {from,to}=m, side=s.side, kind=b[from].toLowerCase();
    const captured=b[to]||m.ep;
    let rights=s.rights&~(corner[from]|corner[to]);
    b[to]=m.promo?owned(m.promo,side):b[from];
    b[from]='';
    if(m.ep)b[to+8*side]='';
    if(kind==='k'){
      rights&=side===1?12:3;
      if(m.castle){
        const rook=from+(to>from?3:-4);
        b[(from+to)/2]=b[rook]; b[rook]='';
      }
    }
    return {b,side:-side,rights,ep:kind==='p'&&Math.abs(from-to)===16?(from+to)/2:-1,
      quiet:kind==='p'||captured?0:s.quiet+1};
  }
  function legal(s){
    const {b,side}=s,king=b.indexOf(owned('k',side)),moves=[];
    function add(m){
      const next=move(s,m);
      if(!attacked(next.b,m.from===king?m.to:king,-side))moves.push(m);
    }
    for(let from=0;from<64;from++){
      if(color(b[from])!==side)continue;
      const k=b[from].toLowerCase(),x=col(from),y=row(from);
      if(k==='p'){
        const pawn=(to,ep=false)=>{
          if(row(to)===0||row(to)===7){for(const promo of promos)add({from,to,promo});}
          else add({from,to,ep});
        };
        const ahead=from-8*side;
        if(!b[ahead]){
          pawn(ahead);
          if(y===(side===1?6:1)&&!b[ahead-8*side])pawn(ahead-8*side);
        }
        for(const u of [-1,1])if(inside(x+u,y-side)){
          const to=ahead+u;
          if(color(b[to])===-side)pawn(to);
          else if(s.ep===to&&b[from+u]===owned('p',-side))pawn(to,true);
        }
        continue;
      }
      const directions=k==='n'?knights:k==='r'?cross:k==='b'?diagonal:rays;
      for(const [u,v] of directions){
        for(let n=1;inside(x+n*u,y+n*v);n++){
          const to=from+n*(v*8+u);
          if(color(b[to])===side)break;
          add({from,to});
          if(b[to]||k==='k'||k==='n')break;
        }
      }
      if(k==='k'&&from===(side===1?60:4)&&s.rights&&!check(s)){
        for(const d of [-1,1]){
          const rook=from+(d===1?3:-4);
          if(!(s.rights&corner[rook])||b[rook]!==owned('r',side))continue;
          if(b[from+d]||b[from+2*d]||(d<0&&b[from-3]))continue;
          if(!attacked(b,from+d,-side))add({from,to:from+2*d,castle:true});
        }
      }
    }
    return moves;
  }
  function position(s,moves){
    const ep=s.ep!==-1&&(moves||legal(s)).some(m=>m.ep)?s.ep:-1;
    return s.b.map(p=>p||'.').join('')+'/'+s.side+'/'+s.rights+'/'+ep;
  }
  function insufficient(b){
    let n=0,bishops=0,complex=0;
    for(let i=0;i<64;i++){
      const p=b[i].toLowerCase();
      if(!p||p==='k')continue;
      if(p!=='n'&&p!=='b')return false;
      n++;
      if(p==='b'){bishops++;complex|=1<<((row(i)+col(i))%2);}
    }
    return n<=1||(n===bishops&&complex!==3);
  }
  function outcome(s,moves,count){
    if(!moves.length)return check(s)?(s.side===1?'loss':'win'):'ahogado';
    if(insufficient(s.b))return 'material';
    if(count>=5)return 'repetición';
    if(s.quiet>=150)return '75 jugadas';
    return '';
  }
  const value={p:100,n:310,b:320,r:500,q:900,k:0};
  function gain(s,m){
    return (m.ep?100:s.b[m.to]?value[s.b[m.to].toLowerCase()]:0)
      +(m.promo?value[m.promo]-100:0);
  }
  // Dos medias jugadas. Variamos la apertura y permitimos errores en el nivel inicial.
  function choose(s,moves,beginner=true,random=Math.random){
    const careless=beginner&&random()<.3;
    let best=-Infinity,pick;
    for(const m of moves){
      const next=move(s,m), replies=legal(next), checking=check(next);
      if(!replies.length&&checking)return m;
      const k=s.b[m.from].toLowerCase();
      const center=7-Math.abs(col(m.to)-3.5)-Math.abs(row(m.to)-3.5);
      let score=gain(s,m)+(m.castle?60:0)+(checking?16:0)+center*5;
      if((k==='n'||k==='b')&&(row(m.from)===0||row(m.from)===7))score+=16;
      if(k==='p')score+=(s.side===1?6-row(m.to):row(m.to)-1)*4;
      if(!careless){
        let risk=0;
        for(const r of replies)risk=Math.max(risk,gain(next,r));
        score-=risk;
      }
      if(!replies.length||insufficient(next.b))score=0;
      score+=random()*(beginner?90:18);
      if(score>best){best=score;pick=m;}
    }
    return pick;
  }
  if(typeof module==='object'&&module.exports){
    module.exports={start,move,legal,position,check,outcome,choose,coord,insufficient};return;
  }
  const names={p:'Peón',n:'Caballo',b:'Alfil',r:'Torre',q:'Dama',k:'Rey'};
  const initials={p:'P',n:'C',b:'A',r:'T',q:'D',k:'R'};
  const help={
    p:'Avanza una casilla, o dos al salir. Captura en diagonal. Si llega al otro extremo se transforma.',
    n:'Salta en L. Dos casillas en una dirección y una de lado. Puede saltar otras piezas.',
    b:'Recorre las diagonales sin saltar piezas.',
    r:'Avanza en línea recta, por filas o columnas.',
    q:'Se mueve en línea recta o en diagonal, sin saltar piezas.',
    k:'Se mueve una casilla en cualquier dirección. Nunca puede entrar en jaque.'
  };
  const draws={ahogado:'El rey no está en jaque, pero no hay jugadas.',material:'Faltan piezas para dar mate.',
    repetición:'Se repitió la misma posición.', '75 jugadas':'Pasaron 75 jugadas sin capturas ni avances de peón.',
    '50 jugadas':'Pasaron 50 jugadas sin capturas ni avances de peón.'};
  const face=(p)=>{
    const k=p.toLowerCase(), i='pnbrqk'.indexOf(k), green=color(p)===1;
    return '<span aria-hidden="true" class="aj-man '+(green?'aj-green':'aj-dark')+'" style="background-position:'+
      i*20+'% '+(green?0:100)+'%"><span>'+('♟♞♝♜♛♚'[i])+'</span><i>'+initials[k]+'</i></span>';
  };
  const atom='<svg aria-hidden="true" viewBox="0 0 60 60" fill="none" stroke="currentColor" stroke-width="2.3">'+
    [0,60,120].map(a=>'<ellipse cx="30" cy="30" rx="28" ry="10" transform="rotate('+a+' 30 30)"/>').join('')+
    '<circle cx="30" cy="30" r="5" fill="currentColor"/><circle cx="47" cy="22" r="3" fill="#ff9569" stroke="none"/></svg>';
  const lamp='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 17c0-3-4-4-4-9a7 7 0 1114 0c0 5-4 6-4 9zM10 21h4M12 17v-6m-2-2 2 2 2-2"/></svg>';
  const markup=`
    <header class="aj-header">${atom}<div><small>SALÓN DE EMILIO</small><h2 id="aj-title">Ajedrez</h2></div>
      <button type="button" class="aj-exit" aria-label="Salir del ajedrez" title="Salir">×</button>
    </header>
    <div class="aj-rival aj-player">${face('k')}<div><strong></strong><small>6.º · Rival virtual</small></div><span class="aj-taken" aria-label="Piezas capturadas"></span></div>
    <section class="aj-frame">
      <div class="aj-board" role="group" aria-label="Tablero. Usa las flechas para moverte y Enter para elegir."></div>
      <div class="aj-files" aria-hidden="true">${[...files].map(c=>'<b>'+c+'</b>').join('')}</div>
      <div class="aj-ranks" aria-hidden="true">${[...'87654321'].map(c=>'<b>'+c+'</b>').join('')}</div>
    </section>
    <div class="aj-you aj-player">${face('K')}<div><strong>Tú</strong><small>Verdes · Blancas</small></div><span class="aj-taken" aria-label="Piezas capturadas"></span></div>
    <div class="aj-screen" role="status" aria-live="polite" aria-atomic="true"><strong></strong><span></span></div>
    <div class="aj-actions">
      <button type="button" class="aj-hint">${lamp}Pista</button>
      <button type="button" class="aj-help">Cómo jugar</button>
      <button type="button" class="aj-again" hidden>Otra partida</button>
      <button type="button" class="aj-draw" hidden>Tablas</button>
    </div>
    <div class="aj-panel" hidden>
      <section><h3></h3><div class="aj-info"></div><button class="aj-resume" type="button">Volver</button></section>
    </div>`;
  let dlg=null, session=null;
  const $=selector=>selector.split(' ').reduce((el,part)=>el.querySelector(part),dlg);
  function close(){
    if(!dlg)return;
    const {options,timer}=session,old=dlg;
    window.MusicaMesas?.hide();
    clearTimeout(timer);dlg=null;session=null;
    if(old.open)old.close();
    old.remove();options.onClose?.();
  }
  function active(){return !!dlg?.open;}
  function status(title,msg){
    $('.aj-screen strong').textContent=title;
    $('.aj-screen span').textContent=msg;
  }
  function focus(i){
    const {cells}=session;
    for(const c of cells)c.tabIndex=-1;
    cells[i].tabIndex=0;
    cells[i].focus({preventScroll:true});
  }
  function redraw(){
    const {s,moves,last,selected,hint,cells,finished}=session;
    const king=check(s)?s.b.indexOf(owned('k',s.side)):-1;
    for(let i=0;i<64;i++){
      const p=s.b[i],cell=cells[i],target=moves.find(m=>m.from===selected&&m.to===i);
      const take=target&&(p||target.ep), tip=i===hint?.to;
      if(cell.dataset.p!==p){
        cell.dataset.p=p;
        cell.innerHTML=p?face(p):'';
      }
      cell.className='aj-cell'+((row(i)+col(i))%2?' aj-odd':'')+
        (last&&(last.from===i||last.to===i)?' aj-last':'')+
        (selected===i?' aj-selected':'')+(target?(take?' aj-capture':' aj-possible'):'')+
        (tip?' aj-tip':'')+(king===i?' aj-threat':'');
      cell.setAttribute('aria-label',coord(i)+(p?', '+names[p.toLowerCase()]+(color(p)===1?' verde':' de humo'):', vacía')+
        (target?(take?', capturar':', mover aquí'):'')+(tip?', sugerencia':'')+(king===i?', jaque':''));
      cell.setAttribute('aria-pressed',String(i===selected));
    }
    const reward=Number(session.options.points);
    $('.aj-screen').dataset.line='JUGADA '+(1+Math.floor(session.ply/2))+(reward>0?'  ·  MATE +'+reward:'');
    $('.aj-rival').classList.toggle('aj-on',!finished&&s.side===-1);
    $('.aj-you').classList.toggle('aj-on',!finished&&s.side===1);
    $('.aj-hint').disabled=s.side===-1;
    $('.aj-hint').hidden=!!finished;
    $('.aj-again').hidden=!finished;
    $('.aj-help').hidden=!!finished;
    $('.aj-draw').hidden=!session.claim||!!finished||s.side===-1;
    $('.aj-screen').classList.toggle('aj-alert',!finished&&king!==-1);
    $('.aj-screen').classList.toggle('aj-won',finished==='win');
    for(const [owner,taken] of [['.aj-you',session.taken[0]],['.aj-rival',session.taken[1]]]){
      const tray=$(owner+' .aj-taken');
      if(Number(tray.dataset.n)===taken.length)continue;
      tray.dataset.n=taken.length;
      tray.innerHTML=taken.map(face).join('');
      tray.setAttribute('aria-label',taken.length?'Capturas. '+taken.map(p=>names[p.toLowerCase()]).join(', '):'Sin capturas');
    }
  }
  function finish(result){
    const {options}=session;
    window.MusicaMesas?.play(false);
    session.finished=result;redraw();
    if(result==='win'){
      status('¡Jaque mate! Ganaste',options.points?'+'+options.points+' puntos de juego':'¡El rey rival se quedó sin salida!');
      options.sound?.('victory');options.onWin?.();
    }else if(result==='loss'){
      status('Jaque mate', 'Ganó tu rival. ¡Inténtalo de nuevo!');
      options.sound?.('try');
    }else status('Tablas',draws[result]);
  }
  function prompt(){
    const {s,last,claim}=session;
    const warning=check(s);
    if(s.side===-1)status(warning?'¡Diste jaque!':'Turno del rival','Tu rival está pensando…');
    else if(warning)status('¡Jaque!','Protege a tu rey o muévelo.');
    else if(claim)status('Puedes pedir tablas',draws[claim]);
    else if(last)status('Tu turno','Tu rival movió '+names[s.b[last.to].toLowerCase()].toLowerCase()+' de '+coord(last.from)+' a '+coord(last.to)+'.');
    else status('Tu turno','Toca una pieza verde y elige dónde moverla.');
  }
  function play(m){
    const game=session;
    const {s,history,taken,options}=game;
    const captured=m.ep?owned('p',-s.side):s.b[m.to];
    if(captured)taken[s.side===1?0:1].push(captured);
    const next=move(s,m),moves=legal(next),id=position(next,moves),count=(history.get(id)||0)+1;
    history.set(id,count);game.ply++;
    Object.assign(game,{s:next,moves,last:m,selected:-1,hint:null,claim:count>=3?'repetición':next.quiet>=100?'50 jugadas':''});
    const result=outcome(next,moves,count);
    if(result){finish(result);return;}
    if(game.claim&&next.side===-1){finish(game.claim);return;}
    redraw();prompt();
    if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
      const dx=col(m.from)-col(m.to),dy=row(m.from)-row(m.to);
      game.cells[m.to].firstElementChild?.animate?.([
        {transform:'translate('+dx*100+'%,'+dy*100+'%)',zIndex:4},
        {transform:'translate(0,0)',zIndex:4}
      ],{duration:190,easing:'ease-out'});
    }
    options.sound?.(check(next)?'star':captured?'correct':'cleanup-tick');
    if(next.side===-1){
      game.timer=setTimeout(()=>{
        if(game===session&&!game.finished)play(choose(next,moves));
      },630+Math.random()*350);
    }
  }
  function panel(title,content){
    const p=$('.aj-panel');
    session.returnTo=document.activeElement;
    for(const el of dlg.children)if(el!==p)el.inert=true;
    $('h3').textContent=title;
    $('.aj-info').innerHTML=content;
    $('.aj-info').scrollTop=0;
    p.hidden=false;
    p.querySelector('button').focus();
  }
  function resume(){
    $('.aj-panel').hidden=true;
    for(const el of dlg.children)el.inert=false;
    session.returnTo?.focus?.({preventScroll:true});
    if(!dlg.contains(document.activeElement))focus(52);
  }
  function explain(){
    panel('Cómo jugar','<p>Juegas con las verdes. Toca una pieza y después una casilla marcada. Un aro indica una captura.</p>'+
      '<p>Ganas si amenazas al rey rival y no tiene salida. Eso es jaque mate.</p>'+
      Object.entries(help).map(([k,text])=>'<div class="aj-line">'+face(k.toUpperCase())+'<p><strong>'+names[k]+'. </strong>'+text+'</p></div>').join('')+
      '<p><strong>Enroque.</strong> Mueve al rey dos casillas hacia una torre para enrocar cuando el camino esté libre y sea seguro. Ninguna de las dos piezas debe haberse movido.</p>'+
      '<p><strong>Al paso.</strong> Si un peón rival avanza dos casillas y queda junto al tuyo, puedes capturarlo como si avanzara una. Solo vale en el turno siguiente.</p>');
  }
  function select(i){
    const {s,moves,finished,selected,options}=session;
    if(finished||s.side===-1)return;
    session.hint=null;
    const choices=moves.filter(m=>m.from===selected&&m.to===i);
    if(choices.length>1){
      panel('Elige en qué se convierte tu peón',choices.map(({promo})=>'<button type="button" class="aj-promote">'+face(promo.toUpperCase())+names[promo]+'</button>').join(''));
      dlg.querySelectorAll('.aj-promote').forEach((button,n)=>button.addEventListener('click',()=>{resume();play(choices[n]);}));
      return;
    }
    if(choices.length){play(choices[0]);return;}
    if(i===selected){session.selected=-1;prompt();}
    else if(color(s.b[i])===1){
      session.selected=i;
      const k=s.b[i].toLowerCase();
      const possible=moves.filter(m=>m.from===i);
      status(names[k]+' · '+coord(i),!possible.length?'No se puede mover. Elige otra pieza.':
        possible.some(m=>m.castle)?'También puedes enrocar moviendo al rey dos casillas.':
        possible.some(m=>m.ep)?'¡Puedes capturar al paso!':'Elige una casilla marcada.');
    }else{
      status('Tu turno',selected===-1?'Elige una pieza verde.':'Elige una casilla marcada o cambia de pieza.');
      options.sound?.('try');
    }
    redraw();
  }
  function hint(){
    const {s,moves,finished}=session;
    if(finished||s.side===-1)return;
    const m=choose(s,moves,false);
    session.hint=m;session.selected=m.from;
    const piece=names[s.b[m.from].toLowerCase()];
    status('Pista · '+piece,'De '+coord(m.from)+' a '+coord(m.to)+(m.promo?'. Elige '+names[m.promo].toLowerCase():'')+'.');
    redraw();focus(m.to);
  }
  function reset(){
    const {options,cells}=session;
    window.MusicaMesas?.play(true);
    const s=start(), moves=legal(s);
    session={options,cells,s,moves,ply:0,taken:[[],[]],history:new Map([[position(s,moves),1]]),last:null,selected:-1,hint:null,finished:'',claim:''};
    $('.aj-rival strong').textContent=options.opponent||'Compañero';
    redraw();prompt();
    focus(52);
  }
  function key(event){
    if(!active()||event.altKey||event.ctrlKey||event.metaKey)return false;
    const name=event.key.toLowerCase();
    const overlay=!$('.aj-panel').hidden;
    if(['escape','b','backspace'].includes(name)){
      if(!event.repeat){if(overlay)resume();else close();}
      return true;
    }
    const dx=(name==='arrowright')-(name==='arrowleft'),dy=(name==='arrowdown')-(name==='arrowup');
    const i=session.cells.indexOf(document.activeElement);
    if((dx||dy)&&!overlay&&i!==-1){
      const x=col(i)+dx,y=row(i)+dy;
      if(inside(x,y))focus(y*8+x);
      else if(y>=8)$('.aj-hint').hidden?$('.aj-again').focus():$('.aj-help').focus();
      else if(y<0)$('.aj-exit').focus();
      return true;
    }
    if(overlay&&dy&&!$('.aj-promote')){
      $('.aj-info').scrollTop+=dy*100;return true;
    }
    if((dx||dy)&&window.SchoolKeyboard){
      const root=overlay?$('.aj-panel'):dlg;
      if(!overlay&&dy){focus(dy<0?52:4);return true;}
      window.SchoolKeyboard.move(root,dx||dy,{filter:n=>!n.classList.contains('aj-cell')});return true;
    }
    if(name==='enter'||name===' '||name==='a'){
      if(!event.repeat&&dlg.contains(document.activeElement))document.activeElement.click();
      return true;
    }
    return false;
  }
  function pad(x,y,confirm,back,timestamp){
    if(!active())return;
    if(back){key({key:'Escape'});return;}
    const direction=Math.abs(x)>Math.abs(y)?(x<-.5?'ArrowLeft':x>.5?'ArrowRight':''):(y<-.5?'ArrowUp':y>.5?'ArrowDown':'');
    if(direction&&(direction!==session.direction||timestamp>=session.repeatAt)){
      key({key:direction});
      session.repeatAt=timestamp+(direction===session.direction?160:350);
    }
    session.direction=direction;
    if(confirm)key({key:'Enter'});
  }
  function open(options={}){
    if(dlg)return false;
    dlg=document.createElement('dialog');
    dlg.id='ajedrez-dialog';dlg.setAttribute('aria-labelledby','aj-title');
    dlg.innerHTML=markup;
    const path='assets/ajedrez.webp',image=new Image(),container=dlg;
    image.onload=()=>{
      container.style.setProperty('--aj-sheet','url("'+image.src+'")');
      container.classList.add('aj-loaded');
    };
    image.src=window.SchoolAssets?.url(path)||path;
    const cells=Array.from({length:64},(_,i)=>{
      const cell=document.createElement('button');cell.type='button';
      cell.addEventListener('click',()=>{focus(i);select(i);});
      $('.aj-board').append(cell);return cell;
    });
    session={options,cells};
    window.MusicaMesas?.show('ajedrez',$('.aj-exit'));
    $('.aj-exit').addEventListener('click',close);
    $('.aj-hint').addEventListener('click',hint);
    $('.aj-help').addEventListener('click',explain);
    $('.aj-resume').addEventListener('click',resume);
    $('.aj-again').addEventListener('click',()=>{
      if(!session.finished)return;
      const opponent=options.getOpponent?.();
      if(opponent)session.options={...options,opponent};
      reset();
    });
    $('.aj-draw').addEventListener('click',()=>{if(session.claim&&!session.finished)finish(session.claim);});
    dlg.addEventListener('cancel',e=>{e.preventDefault();if($('.aj-panel').hidden)close();else resume();});
    dlg.addEventListener('close',()=>{if(dlg===container)close();});
    dlg.addEventListener('keydown',e=>{e.stopPropagation();if(key(e))e.preventDefault();});
    (document.fullscreenElement||document.getElementById('game-shell')||document.body).append(dlg);
    dlg.showModal();reset();return true;
  }
  window.Ajedrez={open,close,active,key,pad,isOpen:active,
    reglas:{legal,check,coord,color,face,names}};
})();
