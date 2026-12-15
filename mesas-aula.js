/* Adaptador de las mesas para el motor y los diálogos de la escuela. */
(()=>{
  'use strict';
  const G=window.SchoolGame, rooms=window.SchoolPartidas, decor=window.PatioDetalles;
  const memory=window.SchoolMemory, audio=window.SchoolAudio;
  const byId=id=>document.getElementById(id);
  const tables={
    classroom:{id:'tomatodo',label:'Jugar al tomatodo',x:635,y:584},
    classroom6b:{id:'ajedrez',label:'Jugar al ajedrez',x:635,y:584}
  };
  const chess=()=>!!window.Ajedrez?.active();
  const spinning=()=>!!window.TomaTodo?.active();
  const online=()=>!!window.MesasRed?.active();
  const active=()=>chess()||spinning()||online();
  let player, present, music, modalChanged, finished;

  // Utilizar el reproductor global, incluida la preferencia de silencio.
  audio.Player=class extends audio.Player{
    constructor(...args){super(...args);music=this;}
    setMusicPaused(paused){
      super.setMusicPaused(memory.isOpen()?!!memory.musicMuted?.():paused);
    }
    setScene(scene){
      super.setScene(memory.isOpen()?'cleanup':spinning()?'trompo':chess()?'classroom':scene);
    }
  };
  const showMemory=memory.open;
  memory.open=options=>showMemory({...options,
    voiceContext:()=>music?.context,
    onWin(score){
      options.onWin(score);
      if(rooms.inTeam()!==options.id)return;
      // Entregar el resultado al completar la sexta pareja. El motor abre
      // la espera de equipo debajo de la pantalla de victoria individual.
      rooms.score(undefined,true);
      finished=options.id;
      const dialog=byId('memo-dialog');
      dialog.close();dialog.showModal();
    },
    onClose(report){
      const team=finished;
      finished=null;
      options.onClose(report);
      if(team)sync();
    },
    onReading(reading){
      if(music?.setDucked)music.setDucked(reading);
      else if(music?.music)music.music.volume=reading ? .09 : .32;
      options.onReading?.(reading);
    },
    onMusicChange(enabled){
      music?.setMusicPaused(!enabled);
      options.onMusicChange?.(enabled);
    }
  });

  function sync(){modalChanged?.();}
  function close(){
    if(online())window.MesasRed.close();
    else if(chess())window.Ajedrez.close();
    else if(spinning())window.TomaTodo.close();
  }
  const original={...rooms};
  rooms.init=options=>{
    modalChanged=options.onModalChange;
    return original.init({...options,
      onInvitation:()=>{if(music?.enabled)void music.playInvitation?.();},
      stopInvitation:()=>music?.stopInvitation?.()
    });
  };
  rooms.isOpen=()=>!finished&&(active()||original.isOpen());
  rooms.inTeam=()=>finished||original.inTeam();
  rooms.receive=(next,...args)=>{
    if(finished&&(next?.game!==finished||next.phase!=='play'))memory.close();
    const result=original.receive(next,...args);
    if(finished&&!original.isOpen())memory.close();
    return result;
  };
  rooms.reset=(...args)=>{
    if(finished)memory.close();
    close();return original.reset(...args);
  };
  rooms.key=event=>{
    if(online()||!active())return original.key(event);
    if(chess())return window.Ajedrez.key(event);
    if(event.key==='Escape'){close();return true;}
    return false;
  };
  rooms.pad=(x,y,confirm,back,time,menu)=>{
    if(online()||!active())return original.pad(x,y,confirm,back,time,menu);
    if(chess())return window.Ajedrez.pad(x,y,confirm,back,time);
    if(back)return close();
    const root=byId('toma-dialog');
    if(root)menu?.(root,x,y,confirm,time,root.querySelector('[data-tt="go"]'));
  };

  // Sólo se usan etiquetas ya disponibles en la partida, sin almacenarlas.
  function rivals(sixth){
    const room=window.SchoolSala;
    const actors=room?.isGuest?.()?[]:sixth?room?.classmates?.():G.STUDENTS;
    const names=(actors||[]).filter(a=>a.id!==player?.id&&!present?.has(a.id))
      .map(a=>sixth?room?.classmateName?.(a.id):a.name).filter(Boolean);
    if(!names.length)for(let i=1;i<=10;i++)names.push('Rival '+i);
    for(let i=names.length-1;i>0;i--){
      const pick=Math.floor(Math.random()*(i+1));
      [names[i],names[pick]]=[names[pick],names[i]];
    }
    return names;
  }
  function solo(id){
    const room=window.SchoolSala;
    const scores=room?.league?.()&&!room?.isTeacher?.();
    const options={
      sound:kind=>music?.effect(kind),
      onWin(){if(scores)window.SchoolGamePoints?.record('play:'+id);},
      onClose(){
        music?.stopVoices();sync();
        byId('world').focus({preventScroll:true});
      }
    };
    if(id==='tomatodo'){
      window.TomaTodo.open({...options,roster:()=>rivals(false)});
    }else{
      const next=()=>rivals(true)[0];
      window.Ajedrez.open({...options,opponent:next(),getOpponent:next,points:scores?80:0});
    }
    sync();
  }
  function open(id){
    if((id!=='tomatodo'&&id!=='ajedrez')||rooms.isOpen()||memory.isOpen())return false;
    if(byId('map-dialog').open)byId('close-map').click();
    const start=()=>solo(id);
    if(id!=='tomatodo'||!window.MesasRed?.offer(start))start();
    return true;
  }

  const nearby=G.nearby,interact=G.interact;
  G.nearby=state=>{
    player=state.player;present=state.activeCharacters;
    const hit=nearby(state), t=tables[state.scene];
    if(hit||!t)return hit;
    return Math.hypot(player.x-t.x,player.y-t.y)<89?t:null;
  };
  G.interact=(state,...args)=>{
    const t=tables[state.scene];
    if(t&&state.phase==='play'&&!state.quiz&&G.nearby(state)===t)return open(t.id)?t.id:null;
    return interact(state,...args);
  };

  const section=document.createElement('section');
  section.className='adventure-tools';
  section.innerHTML='<h3>Mesas de juego</h3><div class="challenge-list">'+
    '<button type="button" id="mesa-3a">★ Tomatodo · 3.º A</button>'+
    '<button type="button" id="mesa-6b">♞ Ajedrez · 6.º B</button></div>';
  byId('teacher-mission-list').parentElement.before(section);
  byId('mesa-3a').addEventListener('click',()=>open('tomatodo'));
  byId('mesa-6b').addEventListener('click',()=>open('ajedrez'));

  // Incluir la mesa en la ordenación por profundidad de los actores.
  const collect=decor.collect,draw=decor.draw;
  decor.collect=(actors,scene,view)=>{
    collect(actors,scene,view);
    const t=tables[scene];
    if(t)actors.push({detalle:true,mesa:t,y:t.y+8});
  };
  let preview;
  decor.draw=(ctx,actor,time,reduced)=>{
    if(!actor.mesa)return draw(ctx,actor,time,reduced);
    const t=actor.mesa,board=t.id==='ajedrez';
    const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
    ctx.save();ctx.translate(t.x,t.y);ctx.textAlign='center';
    for(const x of [-47,35])box(x,4,12,16,'#59331b');
    box(-53,-29,106,41,'#633521');box(-51,-28,102,35,'#ffc978');
    box(-47,-25,94,29,'#14493f');
    if(board){
      for(let row=0;row<8;row++)for(let col=0;col<8;col++){
        if((row+col)%2)box(-44+col*11,-24+row*3.3,11,3.3,'#719c60');
      }
      ctx.font='bold 19px serif';ctx.lineWidth=3;ctx.strokeStyle='#10332c';
      for(const [line,y,color] of [['♜♞♚♝',-15,'#d9e4d5'],['♟♟♟♟',2,'#bcff65']]){
        ctx.strokeText(line,0,y);ctx.fillStyle=color;ctx.fillText(line,0,y);
      }
    }else if(window.PirinolaArte){
      if(!preview){
        preview=document.createElement('canvas');preview.width=168;preview.height=108;
        window.PirinolaArte.draw(preview.getContext('2d'),168,108,2,-1,0);
      }
      ctx.drawImage(preview,-42,-50,84,54);
      for(const side of [-1,1]){
        ctx.beginPath();ctx.arc(side*35,-9,6,0,Math.PI*2);
        ctx.fillStyle=side<0?'#ff7461':'#ffdb4a';ctx.fill();
      }
    }
    ctx.translate(0,-65+(reduced?0:Math.sin(2.5*time)*2));
    ctx.fillStyle='#113c38';ctx.strokeStyle='#ffe099';ctx.lineWidth=1.7;
    ctx.beginPath();ctx.roundRect(-54,-13,108,26,9);ctx.fill();ctx.stroke();
    ctx.font='bold 14px Trebuchet MS';ctx.fillStyle='#ffecb6';
    ctx.fillText(board?'♞  Ajedrez':'★  Tomatodo',0,5);ctx.restore();
  };
  window.MesasAula={open,close,active,sync};
})();
