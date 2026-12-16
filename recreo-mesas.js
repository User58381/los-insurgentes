// Mesas rápidas del recreo. La sala valida las jugadas y solo devuelve la mano del usuario.
(()=>{
  'use strict';
  const D=window.CartasInsurgentes,R=window.Ajedrez.reglas;
  const names={ajedrez:'Ajedrez',diez:'Insurgentes · ¡Me queda una!'};
  const colors=['Rojo','Azul','Verde','Violeta','Naranja'];
  const stamps=[
    '<circle cx="16" cy="16" r="7"/><path d="M16 1v5m0 20v5M1 16h5m20 0h5M5 5l4 4m14 14 4 4M5 27l4-4M23 9l4-4" stroke="currentColor" stroke-width="3"/>',
    '<path d="M22 2A14 14 0 1 0 30 22Q9 24 22 2Z"/>',
    '<path d="m16 1 4.5 10 10.5 1-8 7 2.5 11-9.5-6-9.5 6L9 19l-8-7 10.5-1Z"/>',
    '<path fill-rule="evenodd" d="M16 7C25-4 36 7 25 16 36 25 25 36 16 25 7 36-4 25 7 16-4 7 7-4 16 7ZM12 16a4 4 0 1 0 8 0 4 4 0 1 0-8 0Z"/>',
    '<path d="M16 1Q5 14 5 19a11 11 0 0 0 22 0Q27 14 16 1ZM10 18q1 7 7 8-9 2-7-8" fill-rule="evenodd"/>'
  ];
  const safe=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const label=n=>D.number(n)+' · '+colors[D.color(n)]+(D.number(n)===8?' · Elige color':D.number(n)===2?' · Roba dos':'');
  const stamp=c=>'<svg aria-hidden="true" viewBox="0 0 32 32" fill="currentColor">'+stamps[c]+'</svg>';
  const paint=c=>'<span class="mc-chip ink-'+c+'">'+stamp(c)+colors[c]+'</span>';
  function card(n){
    const c=D.color(n),num=D.number(n);
    return '<span aria-hidden="true" class="mc-face ink-'+c+'">'+stamp(c)+'<b>'+num+'</b>'+
      '<small>'+colors[c]+'</small>'+(num===8?'<i>✦</i>':num===2?'<i>+2</i>':'')+'</span>';
  }
  function rules(){
    return '<div class="mc-rules">'+
      '<p><b>2</b> Tu rival roba dos.</p><p><b>8</b> Elige un color.</p><p><b>3 + 7</b> Si suman 10, repites.</p></div>';
  }
  function welcome(){
    return '<div class="mc-welcome"><div class="mc-sample">'+card(2)+card(16)+card(37)+'</div>'+
      '<p><strong>¡Vacía tu mano primero!</strong> Tira por color o número. También vale sumar 10 con la carta del centro. Si no puedes jugar, roba una y pasa.</p></div>'+rules();
  }
  const result=m=>m.reason==='salida'?'Tu rival salió de la mesa.':m.reason==='tiempo'?'Se terminó el tiempo.':
    (m.reason==='mate'?'Jaque mate · ':m.reason==='limite'?'Recuento · ':'')+(m.winner<0?'Empate':m.seat===m.winner?'¡Ganaste!':'Ganó tu rival');
  // Cada paso lleva el sonido del episodio, el volumen, el retardo y la velocidad.
  // Reparto, premio y avisos usan motivos distintos de los toques de cada turno.
  function cardCue(m){
    const s=m.cards;
    if(m.phase==='end'){
      if(m.reason==='salida'||m.reason==='tiempo')return [['timeout',.18]];
      if(m.winner<0)return [['item',.23]];
      return m.winner===m.seat?[['star',.36]]:[['over',.23]];
    }
    const last=s.last;
    if(!last)return [['shoot',.17,0,.78],['shoot',.19,.075,.98],['shoot',.21,.15,1.23],['coin',.29,.235]];
    const mine=last.seat===m.seat,level=mine?1:.82;
    if(last.card<0)return last.count?[['jump',.26*level,0,1.07]]:[['bump',.26]];
    const n=D.number(last.card),one=(mine?s.hand.length:s.otherCount)===1;
    const cue=[];
    let tail=0;
    if(n===2&&last.count){
      cue.push(['jump',.23*level,0,.96]);
      if(last.count===2)cue.push(['jump',.26*level,.148,1.24]);
      tail=last.count===2 ? .29 : .18;
    }else if(n===8){
      // Una altura para cada uno de los cinco colores.
      cue.push(['wing',.25*level,0,[.98,1.10,1.23,1.31,1.47][s.active]]);
      tail=.32;
    }else{
      cue.push(['kick',.25*level,0,mine?1.12:.93]);
      tail=.08;
    }
    if(last.extra){cue.push(['life',.30*level,tail,1.08]);tail+=.34;}
    if(one)cue.push(['pause',.29,tail,mine?1.15:.93]);
    return cue;
  }
  // El básquet y las cartas comparten el banco del recreo y un solo reproductor.
  // Las pistas de fondo se controlan por separado de los efectos de las jugadas.
  function recessAudio(hooks){
    let bank=null,loading=null,retryAt=0,epoch=0,focused=true;
    const voices=new Set();
    let sound=null,media=null;
    const audible=()=>focused&&!document.hidden&&hooks?.sound?.();
    function warm(){
      if(!audible()||bank||loading||Date.now()<retryAt)return;
      loading=(async()=>{
        if(!window.SaltosAudio)await (window.MusicaMesas?.episode()||window.SchoolAssets.load('saltos-audio.js'));
        bank=await window.SaltosAudio.effectsBank(hooks.context?.());
      })().catch(()=>{retryAt=Date.now()+10000;}).finally(()=>{loading=null;});
    }
    function fade(voice){
      voices.delete(voice);
      const {node,gain}=voice,t=node.context.currentTime;
      try{
        gain.gain.cancelScheduledValues(t);
        gain.gain.setTargetAtTime(0,t,.003);
        node.stop(t+.016);
      }catch{gain.disconnect();}
    }
    function silence(){
      epoch++;media?.stop();
      for(const voice of voices)fade(voice);
    }
    // Algunos navegadores móviles solo ofrecen el reproductor MP3. En ese caso,
    // encadenar los mismos cortes con un elemento, sin abrir un reproductor por nota.
    async function playMedia(cue,ticket){
      if(!window.Audio||!window.VozNavidad?.createMedia)return;
      if(!media){
        sound=new window.Audio();
        media=window.VozNavidad.createMedia(sound);
      }
      // En reproducción nativa conservar la velocidad original. Al cambiarla,
      // algunos reproductores saltan al final del MP3 al buscar un efecto corto.
      for(const [name,volume] of cue){
        if(!audible()||ticket!==epoch)return;
        const [offset,duration]=bank.clips[name];
        sound.volume=volume;
        if(!await media.slice(bank.url,offset,offset+duration))return;
      }
    }
    function play(cue,finish=false){
      if(!audible())return;
      if(finish)silence();
      const ticket=++epoch,requested=Date.now();
      warm();
      const run=()=>{
        // Si se cambió de mesa o tardó la descarga, descartar el aviso atrasado.
        if(!bank||ticket!==epoch||!audible()||Date.now()-requested>320)return;
        const ctx=hooks.context?.();
        if(!bank.buffer||!ctx)return playMedia(cue,ticket);
        if(ctx.state!=='running')return;
        const now=ctx.currentTime+.004;
        for(const [name,volume,delay=0,rate=1] of cue){
          if(voices.size>=6)fade(voices.values().next().value);
          const [offset,duration]=bank.clips[name],at=now+delay,end=at+duration/rate;
          const node=ctx.createBufferSource(),gain=ctx.createGain(),voice={node,gain};
          node.buffer=bank.buffer;node.playbackRate.value=rate;
          gain.gain.setValueAtTime(0,at);
          gain.gain.linearRampToValueAtTime(volume,at+.002);
          gain.gain.setValueAtTime(volume,end-.009);
          gain.gain.linearRampToValueAtTime(0,end);
          node.connect(gain);gain.connect(ctx.destination);
          node.onended=()=>{voices.delete(voice);node.disconnect();gain.disconnect();};
          voices.add(voice);
          node.start(at,offset,duration);
        }
      };
      Promise.resolve(loading).then(run).catch(silence);
    }
    return {warm,play,silence,focusAudio(on){focused=on;if(!on)silence();}};
  }
  function create({body,hooks,style,focus,close,icon}){
    const S=window.SchoolSala,audio=recessAudio(hooks);
    let mode='',current=null,pending=null,local=null,robot=0,selection=-1,choices=null;
    let list=[],status='',key='',abandon=false,lastPoll=0,openCount=0;
    const submitted=new WeakSet();
    const online=()=>S.recess()&&(mode!=='diez'||S.cardTable?.());
    const opponent=m=>local?'Computadora':safe(S.tableName(m.seats[1-m.seat]));
    const table=()=>local?{phase:local.winner===null?'play':'end',kind:'diez',cards:D.publicState(local,0),
      seat:0,winner:local.winner,reason:local.winner!==null&&local.hands.every(h=>h.length)?'limite':''}:current;
    function reset(){
      audio.silence();
      clearTimeout(robot);mode='';current=pending=local=choices=null;abandon=false;
      robot=lastPoll=openCount=0;selection=-1;list=[];key=status='';
    }
    function send(op,params={}){
      pending={v:1,op,...params};
      S.wake();
    }
    function stop(){
      audio.silence();
      clearTimeout(robot);mode='';local=null;choices=null;selection=-1;key=status='';
      // Si se cerró la pantalla antes de recibir la silla, desocuparla al recibir el acuse.
      if(current){abandon=true;send('leave',{id:current.id});}
      else if(pending){
        // En redes lentas el usuario puede cerrar antes de que se envíe la orden.
        // Si ya salió, consultar para liberarla sin repetir una creación al reconectar.
        abandon=submitted.has(pending);pending=null;
        if(abandon)S.wake();
      }
    }
    function start(kind){
      if(kind==='diez')audio.warm();
      mode=kind;key=status='';selection=-1;choices=null;
      render();S.wake();
    }
    function request(){
      if(pending){submitted.add(pending);return pending;}
      if(abandon||mode&&!local)return {v:1,op:'list'};
      if(!local&&Date.now()-lastPoll>12000){lastPoll=Date.now();return {v:1,op:'peek'};}
    }
    function receive(data,sent){
      if(!sent||!data)return;
      const before=current,acked=sent===pending;
      if(acked)pending=null;
      if(Array.isArray(data.tables))list=data.tables.filter(t=>Array.isArray(t)&&Object.hasOwn(names,t[1]));
      openCount=data.open||0;
      const link=document.getElementById('map-recreo');
      if(link)link.textContent=openCount?'Recreo · '+openCount+(openCount===1?' mesa libre':' mesas libres'):'Recreo · Juegos y retos';
      current=data.current||null;
      // Una respuesta a una consulta anterior no confirma una orden más reciente.
      if(pending&&!acked)return;
      if(abandon||!mode||local||current&&current.kind!==mode){
        if(current){abandon=true;send('leave',{id:current.id});}
        else abandon=false;
        if(mode&&!local)render();
        return;
      }
      if(data.error)status='Esa mesa ya se ocupó. Elige otra o abre la tuya.';
      else if(!current&&before&&sent.op!=='leave')status='Esta mesa terminó. Puedes abrir otra.';
      if((current?.board?.turn??current?.cards?.turn)!==(before?.board?.turn??before?.cards?.turn)||current?.id!==before?.id||
        (mode==='diez'&&current?.phase!==before?.phase)){
        selection=-1;choices=null;
        if(mode==='diez'){
          if(current?.cards)audio.play(cardCue(current),current.phase==='end');
        }else if(current?.phase==='play')hooks.fx('correct');
        else if(current?.phase==='end')hooks.fx(current.winner===current.seat?'victory':'try');
      }
      if(acked&&sent.op==='move'&&current?.phase==='play'&&sent.turn===(current.board||current.cards).turn)
        status='La jugada no se guardó. Elige otra vez.';
      render();
    }
    function lobby(){
      const chess=mode==='ajedrez',tables=list.filter(row=>row[1]===mode),busy=!!pending||abandon;
      const intro=chess?'<div class="rec-invite">'+icon(mode)+
        '<p>Abre una mesa para jugar con un compañero. Quien la abre juega con las piezas verdes y mueve primero.</p></div>':welcome();
      return intro+
        '<div class="rec-modes"><button data-act="create" class="rec-main" '+(busy||!online()?'disabled':'')+'>'+(busy?(abandon?'Cerrando mesa…':'Conectando…'):'Abrir mesa en línea')+'</button>'+
        '<button data-act="solo" '+(busy?'disabled':'')+'>Jugar a solas</button></div>'+
        '<section class="rec-list"><h3>Mesas abiertas</h3>'+
        (tables.length?tables.map(([id,,pid])=>'<button data-act="join" '+(busy?'disabled ':'')+'data-id="'+safe(id)+'">Jugar con '+safe(S.tableName(pid))+' <span aria-hidden="true">→</span></button>').join(''):
          '<p>'+(online()?'Abre la primera y dile a un compañero que entre aquí.':'Conecta con la sala para jugar de dos.')+'</p>')+'</section>';
    }
    function waiting(){
      return '<div class="rec-invite">'+icon(mode)+'<p><b>Tu mesa está abierta.</b><br>En el otro celular, entren a Mapa → Recreo → '+names[mode]+' y elijan tu nombre.</p></div>'+
        '<p role="status">Esperando a un compañero…</p><button data-act="leave">Cerrar la mesa</button>';
    }
    function lastPlay(m){
      const s=m.cards,last=s.last;
      if(!last)return 'El 2 hace robar dos. El 8 cambia el color.';
      const who=last.seat===m.seat?'Tú':opponent(m);
      if(last.card<0)return last.seat===m.seat?(last.count?'Robaste una carta y pasaste.':'Pasaste el turno.'):
        who+(last.count?' robó una carta y pasó.':' pasó el turno.');
      const num=D.number(last.card),events=[];
      if(last.extra&&m.phase!=='end')events.push(last.previous+' + '+num+' = 10 · Turno extra');
      if(num===8&&m.phase!=='end')events.push('Cambio a '+colors[s.active].toLowerCase());
      if(last.count)events.push((last.seat===m.seat?'Tu rival roba ':'Robas ')+last.count);
      if(events.length)return who+' · '+events.join(' · ');
      return (last.seat===m.seat?'Jugaste':who+' jugó')+' el '+num+' '+colors[D.color(last.card)].toLowerCase()+'.';
    }
    function cards(m){
      const s=m.cards,mine=m.seat,allowed=D.moves(s,mine),end=m.phase==='end';
      const play=!pending&&!end&&s.side===mine,choosing=play&&selection>=0;
      const draw=play&&!allowed.length,other=opponent(m),value=D.number(s.top),complement=10-value;
      const large=s.hand.length>6;
      const note=end?result(m):pending?'Enviando…':!play?'Turno de '+other:choosing?'Elige el siguiente color':
        draw?(s.stock?'Roba una carta y pasa':'Pasa el turno'):'Tu turno · Toca una carta';
      const tip=end?'Fin de la ronda':pending?'Enviando…':!play?'Espera tu turno':
        draw?(s.stock?'Toca el mazo':'Toca Pasar'):
        allowed.some(move=>move.extra)?'<strong>'+value+' + '+complement+' = 10</strong>Con el '+complement+' repites':
        'Mismo color o número, o un 8';
      const chooser=choosing?'<section class="mc-picker" role="group" aria-label="Elige el siguiente color">'+
        colors.map((name,i)=>'<button type="button" data-act="choose" data-n="'+i+'" class="ink-'+i+'">'+stamp(i)+name+'</button>').join('')+
        '<button type="button" data-act="cancelColor">Volver</button></section>':'';
      const backs=Array.from({length:Math.min(s.otherCount,7)},()=>'<i></i>').join('');
      const count=s.otherCount===1?'¡Me queda una!':s.otherCount+' cartas';
      const cloth='<div class="mc-table">'+
        '<button data-act="draw" type="button" class="mc-stock" aria-label="'+(s.stock?'Robar una y pasar':'Pasar el turno')+'" '+(draw?'':'disabled')+'>'+
          '<span aria-hidden="true">✦</span><b>'+(s.stock?'Robar 1':'Pasar')+'</b></button>'+
        '<div class="mc-discard" aria-label="Descarte '+label(s.top)+'">'+card(s.top)+'</div>'+
        '<div class="mc-goal"><small>Color en juego</small>'+paint(s.active)+'<span>'+tip+'</span></div></div>';
      const hand=s.hand.map(n=>{
        const move=play&&!choosing&&allowed.find(opt=>opt.card===n);
        return '<button type="button" data-act="card" data-n="'+n+'" aria-label="'+label(n)+(move?.extra?' · Suma diez, repites':'')+'" '+
          (move?'':'disabled')+'>'+card(n)+(move?.extra?'<span aria-hidden="true" class="mc-ten">10</span>':'')+'</button>';
      }).join('');
      return '<article class="mc-game'+(end?' mc-ended':'')+(large?' mc-large':'')+'">'+
        '<div class="mc-rival"><strong>'+other+'</strong><span class="mc-backs" aria-hidden="true">'+backs+'</span><b '+(s.otherCount===1?'class="mc-one"':'')+'>'+count+'</b></div>'+
        '<div class="mc-area">'+(choosing?chooser:cloth)+'</div>'+
        '<p class="mc-report">'+lastPlay(m)+'</p>'+
        '<div class="mc-own"><strong class="mc-status" role="status">'+note+'</strong><b '+(s.hand.length===1?'class="mc-one"':'')+'>'+
          (s.hand.length===1?'¡Me queda una!':'Tú · '+s.hand.length)+'</b></div>'+
        '<div class="mc-hand" style="--slots:'+Math.max(1,Math.min(s.hand.length,6))+'">'+hand+'</div></article>';
    }
    function advanceRobot(){
      clearTimeout(robot);
      if(!local||local.side!==1||local.winner!==null)return;
      robot=setTimeout(()=>{
        if(!local||local.side!==1||local.winner!==null)return;
        if(!D.play(local,1,D.robot(local)))return;
        audio.play(cardCue(table()),local.winner!==null);render();
        // Un complemento de diez puede encadenar más de un turno de la computadora.
        advanceRobot();
      },1090);
    }
    function playCard(card,choice){
      const m=table();
      if(!m?.cards||m.phase!=='play'||m.cards.side!==m.seat||pending)return;
      const cmd={turn:m.cards.turn,card,...(choice!==undefined?{choice}:{})};
      if(local){
        if(!D.play(local,0,cmd))return;
        audio.play(cardCue(table()),local.winner!==null);
        advanceRobot();
      }else send('move',{id:m.id,...cmd});
      selection=-1;render();
    }
    function chess(m){
      const s=m.board,check=R.check(s),side=m.seat?-1:1;
      const mine=s.side===side,play=mine&&!pending&&m.phase==='play';
      const moves=play&&selection>=0?R.legal(s).filter(a=>a.from===selection):[];
      const status=m.phase==='end'?result(m):pending?'Enviando…':(check?'Jaque · ':'')+(mine?'Tu turno':'Turno de '+opponent(m));
      return '<div class="rec-chess"><div class="rec-chessroom">'+Array.from({length:64},(_,i)=>{
        const sq=m.seat?63-i:i,p=s.b[sq],piece=p?R.names[p.toLowerCase()]+' '+(R.color(p)===1?'verde':'negro'):'';
        const dest=moves.some(a=>a.to===sq),last=s.last?.from===sq||s.last?.to===sq;
        const classes=[(i%8+(i>>3))%2?'dark':'',dest?'move':'',last?'last':'',selection===sq?'selected':'',
          check&&p===(s.side===1?'K':'k')?'check':''].join(' ');
        return '<button class="'+classes+'" type="button" data-act="square" data-n="'+sq+'" aria-label="'+R.coord(sq)+' '+piece+
          (dest?' · destino':'')+'" aria-pressed="'+(selection===sq)+'" '+(play&&!choices?'':'disabled')+'>'+
          (p?R.face(p):'')+(i>=56?'<small>'+R.coord(sq)[0]+'</small>':'')+(i%8===0?'<em>'+R.coord(sq)[1]+'</em>':'')+'</button>';
      }).join('')+'</div><div class="rec-chessinfo"><strong role="status">'+status+'</strong>'+
        (choices?'<b>Elige tu pieza</b><div class="rec-promotion">'+choices.map(mv=>'<button data-act="promote" data-id="'+mv.promo+'">'+R.names[mv.promo]+'</button>').join('')+'</div>':
          '<span>Juegas con '+(m.seat?'negras':'verdes')+' · '+opponent(m)+' lleva '+(m.seat?'verdes':'negras')+'</span>'+
          (s.last?'<small>Última jugada · '+R.coord(s.last.from)+' → '+R.coord(s.last.to)+'</small>':'')+
          (play?'<p>'+(selection<0?'Toca una pieza y después su destino.':'Elige una casilla marcada.')+'</p>':''))+'</div></div>';
    }
    function playMove(move){
      if(pending||!move)return;
      const {from,to,promo}=move;
      send('move',{id:current.id,turn:current.board.turn,from,to,...(promo?{promo}:{})});
      choices=null;selection=-1;render(to);
    }
    function square(n){
      if(!current?.board||current.phase!=='play'||pending||choices)return;
      const s=current.board,side=current.seat?-1:1;
      if(side!==s.side)return;
      if(R.color(s.b[n])===side)selection=n===selection?-1:n;
      else{
        const moves=R.legal(s).filter(a=>a.from===selection&&a.to===n);
        if(moves.length===1)return playMove(moves[0]);
        if(moves.length>1)choices=moves;else selection=-1;
      }
      render(n);
    }
    function render(squareFocus){
      if(!mode)return;
      const m=abandon?null:table();
      const fingerprint=JSON.stringify([mode,m,m?null:list,selection,choices,!!pending,status,abandon,online()]);
      if(key===fingerprint)return;
      key=fingerprint;
      const wait=m?.phase==='wait',chessboard=!!m?.board;
      style(!m?'lobby':wait?'waiting':chessboard?'chess':'cards',m?.phase);
      const before=document.activeElement,old=body.contains(before)?before?.dataset:null;
      const oldScroll=body.scrollTop;
      let panel=!m?lobby():wait?waiting():chessboard?chess(m):cards(m);
      if(m&&!wait)panel+='<div class="rec-exit">'+(local&&m.phase==='end'?'<button data-act="solo" class="rec-main">Revancha</button>':'')+
        '<button data-act="leave">'+(m.phase==='end'?'Volver a las mesas':'Salir de la partida')+'</button></div>';
      body.innerHTML=panel+(status?'<p class="rec-alert" role="alert">'+status+'</p>':'');
      body.scrollTop=oldScroll;
      let target;
      if(choices)target=body.querySelector('[data-act=promote]');
      else if(chessboard){
        const n=squareFocus??(old?.act==='square'?+old.n:m.seat?12:52);
        target=body.querySelector('[data-act=square][data-n="'+n+'"]:enabled');
      }else if(m?.cards&&selection>=0)target=body.querySelector('[data-act=choose]:enabled');
      else if(old&&(!m||wait))target=Array.from(body.querySelectorAll('button:enabled')).find(b=>b.dataset.act===old.act&&b.dataset.id===old.id);
      if(!target&&m?.cards)target=body.querySelector('[data-act=card]:enabled,[data-act=draw]:enabled');
      if(m?.cards&&m.phase==='play'&&!target)target=document.getElementById('rec-back');
      focus(target);
    }
    function act(action,n,id){
      if(!mode)return;
      status='';
      if(action==='leave'){
        const was=mode;
        stop();start(was);return;
      }
      if(pending||abandon)return;
      if(action==='solo'){
        if(mode==='ajedrez'){close();window.MesasAula.chessSolo();return;}
        audio.silence();local=D.start();selection=-1;audio.play(cardCue(table()));render();return;
      }
      if(action==='create'||action==='join'){
        if(!online()||current||local)return;
        send(action,{kind:mode,...(id?{id}:{})});render();return;
      }
      if(action==='square')return square(n);
      if(action==='promote')return playMove(choices?.find(a=>a.promo===id));
      if(action==='cancelColor'){selection=-1;render();return;}
      if(action==='choose'&&selection>=0)return playCard(selection,n);
      const m=table();
      if(!m?.cards||m.phase!=='play'||m.cards.side!==m.seat||selection>=0)return;
      const allowed=D.moves(m.cards,m.seat);
      if(action==='draw'&&!allowed.length)return playCard(-1);
      if(action==='card'){
        const move=allowed.find(a=>a.card===n);
        if(!move)return;
        if(!move.choose)return playCard(n);
        audio.play([['pick',.19]]);selection=n;render();
      }
    }
    function arrow(dx,dy){
      const el=document.activeElement;
      if(el?.dataset?.act!=='square'||choices||!current)return false;
      const n=+el.dataset.n,dir=current.seat?-1:1;
      const x=(n&7)+dx*dir,y=(n>>3)+dy*dir;
      if(y<0||y>7||x<0||x>7)return false;
      focus(body.querySelector('[data-act=square][data-n="'+(y*8+x)+'"]'));return true;
    }
    function back(){
      if(choices||selection>=0){choices=null;selection=-1;render();return true;}
      if(table()){act('leave');return true;}
      return false;
    }
    return {request,receive,start,stop,reset,act,arrow,back,effects:audio,silence:audio.silence,focusAudio:audio.focusAudio,atTable:()=>!!(pending||mode&&!local),count:()=>openCount};
  }
  window.RecreoMesas={create};
})();
