(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TheaterRhythm=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const LANES=['left','down','up','right'];
  const COLORS=['#71dafa','#b39aff','#ffda75','#86e6ac'];
  const MODES={easy:{label:'Ensayo tranquilo',stride:2,window:.25,perfect:.095,good:.17,travel:2.4},hard:{label:'Reto del ritmo',stride:1,window:.19,perfect:.065,good:.12,travel:1.94}};
  // Tiempos absolutos de la misma transcripción que el MIDI. La pista de
  // audio manda incluso en las síncopas, los arreglos y los silencios.
  function makeChart(song,mode='easy'){
    if(!song||!Number.isFinite(song.duration)||song.duration<1)throw new Error('La canción no tiene una duración válida.');
    const notes=[];
    let previous=-1;
    const add=(time,lane,pitch=null,duration=0)=>{
      notes.push({id:notes.length,time,lane,pitch,duration,status:'pending',delta:null});
    };
    if(Array.isArray(song.lead)){
      const column=mode==='hard'?4:3;
      for(const row of song.lead){
        if(!Array.isArray(row)||row.length!==5||!row.every(Number.isInteger))throw new Error('Falta una nota de la melodía.');
        const [ms,pitch,hold,easy,hard]=row;
        if(ms<=previous||ms<0||hold<=0||ms+hold>song.duration*1000||pitch<0||pitch>127||
           Math.min(easy,hard)<0||Math.max(easy,hard)>4)throw new Error('Nota inválida en la partitura.');
        previous=ms;
        if(row[column])add(ms/1000,row[column]-1,pitch,hold/1000);
      }
      if(!notes.length)throw new Error('No hay flechas en esta partitura.');
      return notes;
    }
    // Compatibilidad para los ensayos de pulso de la primera versión.
    if(!Array.isArray(song.beats))throw new Error('La canción no tiene un mapa de ritmo válido.');
    let beatIndex=0;
    for(const beat of song.beats){
      if(!Number.isFinite(beat)||beat<=previous||beat<0||beat>=song.duration)throw new Error('El mapa de ritmo contiene un pulso inválido.');
      previous=beat;
      if(beat>=3&&beat<song.duration-.45&&beatIndex++%(MODES[mode]||MODES.easy).stride===0)add(beat,notes.length%4);
    }
    return notes;
  }
  // Busca el último ataque en vez de adelantar el director con los FPS.
  function musicAt(song,time){
    const lead=song.lead||[],beats=song.beats||[];
    let lo=0,hi=lead.length;
    while(lo<hi){const j=(lo+hi)>>1;if(lead[j][0]/1000<=time)lo=j+1;else hi=j;}
    const index=lo-1,line=lead[index];
    lo=0;hi=beats.length;
    while(lo<hi){const j=(lo+hi)>>1;if(beats[j]<=time)lo=j+1;else hi=j;}
    const start=beats[lo-1]||0,end=beats[lo]??start+(song.beatPeriod||.5);
    const beat=Math.max(0,lo-1+(time-start)/Math.max(.001,end-start));
    const age=line?time-line[0]/1000:Infinity;
    return {index,age,beat,pitch:line?.[1]??null,sounding:!!line&&age<line[2]/1000};
  }
  function createState(song,{mode='easy',offsetMs=0,highScore=0,finishAtDuration=true}={}){
    mode=MODES[mode]?mode:'easy';
    return {phase:'intro',song,mode,settings:MODES[mode],notes:makeChart(song,mode),duration:song.duration,
      offsetMs:Number.isFinite(offsetMs)?Math.max(-250,Math.min(250,offsetMs)):0,highScore:Math.max(0,Number(highScore)||0),
      score:0,perfect:0,good:0,ok:0,misses:0,offBeat:0,combo:0,bestCombo:0,elapsed:0,judgeTime:0,cursor:0,
      finishAtDuration,completed:false,flashes:Array(4).fill(null),lastJudgment:null,events:[]};
  }
  function emit(state,type,details={}){state.events.push({type,...details});}
  function start(state){
    if(!['intro','complete'].includes(state.phase))return false;
    state.notes=makeChart(state.song,state.mode);Object.assign(state,{phase:'playing',score:0,perfect:0,good:0,ok:0,misses:0,offBeat:0,combo:0,bestCombo:0,elapsed:0,judgeTime:-state.offsetMs/1000,cursor:0,completed:false,lastJudgment:null,flashes:Array(4).fill(null)});
    state.events=[];emit(state,'start');return true;
  }
  function advance(state,mediaTime){
    if(state.phase!=='playing'||!Number.isFinite(mediaTime))return false;
    state.elapsed=Math.max(state.elapsed,Math.max(0,Math.min(state.duration,mediaTime)));
    state.judgeTime=state.elapsed-state.offsetMs/1000;
    while(state.cursor<state.notes.length){
      const note=state.notes[state.cursor];
      if(note.status!=='pending'){state.cursor++;continue;}
      if(note.time>=state.judgeTime-state.settings.window)break;
      note.status='miss';state.misses++;state.combo=0;state.cursor++;
      state.lastJudgment={kind:'miss',at:state.judgeTime};emit(state,'miss',{noteId:note.id});
    }
    if(state.finishAtDuration&&state.elapsed>=state.duration)finish(state);
    return true;
  }
  function hit(state,lane,mediaTime=state.elapsed,inputDelay=0){
    if(state.phase!=='playing'||!Number.isFinite(mediaTime))return null;
    if(typeof lane==='string')lane=LANES.indexOf(lane);
    if(!Number.isInteger(lane)||lane<0||lane>3)return null;
    // Decide primero en el instante de la pulsación. De lo contrario, un
    // cuadro lento borraría una flecha que aún era válida al tocarla.
    const delay=Math.max(0,Math.min(.08,Number(inputDelay)||0));
    const when=Math.max(state.elapsed,mediaTime)-delay;
    advance(state,when);if(state.phase!=='playing')return null;
    const result=judge(state,lane,when-state.offsetMs/1000);
    if(delay)advance(state,mediaTime);
    return result;
  }
  function judge(state,lane,pressedAt){
    let nearest=null,distance=Infinity;
    for(let i=state.cursor;i<state.notes.length;i++){
      const note=state.notes[i];if(note.time>pressedAt+state.settings.window)break;
      if(note.lane===lane&&note.status==='pending'&&Math.abs(note.time-pressedAt)<=state.settings.window&&Math.abs(note.time-pressedAt)<distance){nearest=note;distance=Math.abs(note.time-pressedAt);}
    }
    if(!nearest){state.offBeat++;state.combo=0;state.flashes[lane]={at:state.judgeTime,kind:'empty'};state.lastJudgment={kind:'empty',at:state.judgeTime};emit(state,'empty',{lane});return {kind:'empty',lane};}
    const kind=distance<=state.settings.perfect?'perfect':distance<=state.settings.good?'good':'ok';
    nearest.status=kind;nearest.delta=pressedAt-nearest.time;state[kind]++;state.score+=kind==='perfect'?1000:kind==='good'?750:450;
    state.combo++;state.bestCombo=Math.max(state.bestCombo,state.combo);state.highScore=Math.max(state.highScore,state.score);
    state.flashes[lane]={at:state.judgeTime,kind};state.lastJudgment={kind,at:state.judgeTime,delta:nearest.delta,noteId:nearest.id};
    emit(state,'hit',{lane,kind,noteId:nearest.id,delta:nearest.delta});
    return {kind,lane,noteId:nearest.id,delta:nearest.delta};
  }
  function pause(state){if(state.phase==='playing'){state.phase='paused';return true;}if(state.phase==='paused'){state.phase='playing';return true;}return false;}
  function finish(state){
    if(state.completed||!['playing','paused'].includes(state.phase))return false;
    for(const note of state.notes)if(note.status==='pending'){note.status='miss';state.misses++;}
    state.cursor=state.notes.length;state.elapsed=state.duration;state.judgeTime=state.duration-state.offsetMs/1000;
    state.phase='complete';state.completed=true;state.highScore=Math.max(state.highScore,state.score);emit(state,'complete');return true;
  }
  function accuracy(state){
    const resolved=state.perfect+state.good+state.ok+state.misses;
    return resolved?Math.round((state.perfect+state.good*.85+state.ok*.6)/Math.max(1,resolved+state.offBeat*.25)*100):0;
  }
  function snapshot(state){return {phase:state.phase,mode:state.mode,time:Math.round(state.elapsed*1000)/1000,duration:state.duration,
    score:state.score,highScore:state.highScore,maxScore:state.notes.length*1000,notes:state.notes.length,hits:state.perfect+state.good+state.ok,
    perfect:state.perfect,good:state.good,ok:state.ok,misses:state.misses,offBeat:state.offBeat,combo:state.combo,bestCombo:state.bestCombo,
    accuracy:accuracy(state),offsetMs:state.offsetMs,completed:state.completed};}
  function drawArrow(ctx,lane,x,y,size,color,outline='#081e37'){
    ctx.save();ctx.translate(x,y);ctx.rotate([-.5,1,0,.5][lane]*Math.PI);ctx.scale(size/32,size/32);
    ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(16,0);ctx.lineTo(7,0);ctx.lineTo(7,15);ctx.lineTo(-7,15);ctx.lineTo(-7,0);ctx.lineTo(-16,0);ctx.closePath();
    ctx.fillStyle=color;ctx.strokeStyle=outline;ctx.lineWidth=3;ctx.lineJoin='miter';ctx.fill();ctx.stroke();ctx.restore();
  }
  function draw(state,ctx,{width=360,height=420,reducedMotion=false}={}){
    const hitY=Math.max(54,Math.min(76,Math.round(height*.15))),bottom=height-41,laneWidth=width/4;
    // Incluso en horizontal, las fichas de una misma columna conservan aire.
    const tile=Math.max(28,Math.min(56,Math.round(laneWidth*.56),Math.floor((bottom-hitY)*.53/state.settings.travel)));
    const target=tile+5,pulse=state.judgeTime;
    ctx.fillStyle='#08192f';ctx.fillRect(0,0,width,height);
    for(let lane=0;lane<4;lane++){
      const center=laneWidth*(lane+.5),x=lane*laneWidth,color=COLORS[lane];
      ctx.fillStyle=lane%2?'#172b48':'#10253e';ctx.fillRect(x+1,0,laneWidth-2,height);
      ctx.fillStyle=color;ctx.globalAlpha=.18;ctx.fillRect(x+2,0,laneWidth-4,hitY+target*.54);
      for(let y=hitY+target;y<bottom;y+=23){ctx.fillRect(x+3,y,2,3);ctx.fillRect(x+laneWidth-5,y,2,3);}
      ctx.globalAlpha=1;
      const flash=state.flashes[lane],age=flash?pulse-flash.at:Infinity,lit=age>=0&&age<.18;
      const light=lit&&flash.kind==='empty'?'#ff9ca6':color;
      if(lit){
        ctx.fillStyle=light;ctx.globalAlpha=.30*(1-age/.18);ctx.fillRect(x+2,0,laneWidth-4,height);ctx.globalAlpha=1;
        if(!reducedMotion&&flash.kind!=='empty'){
          for(let k=0;k<6;k++){
            const a=k*Math.PI/3,r=target*.48+age*72,sz=5-Math.floor(age*20);
            ctx.fillRect(Math.round(center+Math.cos(a)*r),Math.round(hitY+Math.sin(a)*r),sz,sz);
          }
        }
      }
      drawArrow(ctx,lane,center,hitY,target,lit?light:'#192d4c',lit?'#fff8cf':color);
      ctx.fillStyle=color;ctx.fillRect(x+8,hitY+Math.round(target*.57),laneWidth-16,2);
      ctx.fillStyle='#cae1ef';ctx.font='bold 12px Trebuchet MS';ctx.textAlign='center';ctx.fillText(['IZQ.','ABAJO','ARRIBA','DER.'][lane],center,height-6);
    }
    for(let i=state.cursor;i<state.notes.length;i++){
      const note=state.notes[i],ahead=note.time-pulse;if(ahead>state.settings.travel)break;
      if(note.status!=='pending')continue;
      const x=laneWidth*(note.lane+.5),y=hitY+ahead/state.settings.travel*(bottom-hitY);
      if(y<25||y>height+30)continue;
      const aligned=Math.abs(ahead)<=state.settings.perfect;
      const alpha=ahead<0?Math.max(.24,1+ahead/state.settings.window):1;
      ctx.globalAlpha=alpha;
      drawArrow(ctx,note.lane,x,y,tile,COLORS[note.lane],aligned?'#fffddd':'#07182d');
      ctx.globalAlpha=1;
    }
    const judgment=state.lastJudgment;
    if(judgment&&state.judgeTime-judgment.at>=0&&state.judgeTime-judgment.at<.7){
      const labels={perfect:'¡PERFECTO!',good:'¡MUY BIEN!',ok:'¡BIEN!',miss:'Sigue el ritmo',empty:'Espera la flecha'};
      // Feedback stays above the receptors so it never obscures incoming notes.
      const dy=reducedMotion?0:Math.min(4,(state.judgeTime-judgment.at)*6);
      ctx.textAlign='center';ctx.font='bold 20px Trebuchet MS';ctx.lineWidth=5;ctx.strokeStyle='#071528';ctx.strokeText(labels[judgment.kind],width/2,25-dy);
      ctx.fillStyle=['miss','empty'].includes(judgment.kind)?'#c2d1e9':'#ffe68c';ctx.fillText(labels[judgment.kind],width/2,25-dy);
    }
  }
  return {LANES,COLORS,MODES,makeChart,musicAt,createState,start,advance,hit,pause,finish,accuracy,snapshot,drawArrow,draw};
});
