// Retos sin intercambio de identidad. Los encestes y los adornos no alteran la liga ni el traje de oro.
(function(root){
  'use strict';
  const valid=d=>typeof d==='string'&&/^[1-5]{8}[1-3]$/.test(d);
  function additions(sixth,random=Math.random){
    const int=(a,b)=>a+Math.floor(random()*(b-a+1));
    const pick=a=>a[int(0,a.length-1)];
    // Las unidades siempre llevan al menos una decena. Manejar dinero en centavos evita errores de coma flotante.
    function question(index){
      const decimal=sixth&&index===1;
      const a=int(4,9),b=int(10-a,9),max=sixth?(decimal?155:820):index?46:8;
      const terms=[int(sixth?103:2,max)*10+a,int(sixth?18:2,max)*10+b];
      if(index)terms.push(int(sixth?112:15,sixth?990:170));
      const total=terms.reduce((x,y)=>x+y,0);
      const format=n=>decimal?'$'+(n/100).toFixed(2):String(n);
      const choices=[total-pick([1,10,20]),total+pick([2,10,20,100])];
      const answer=int(0,2);if(random()<.5)choices.reverse();choices.splice(answer,0,total);
      const [x,y,z]=terms.map(format);
      const text=decimal?pick(['En la cooperativa gastas '+x+', '+y+' y '+z+'. ¿Cuánto pagas en total?',
        'Tienes '+x+' y ahorras '+y+' y '+z+' más. ¿Cuánto juntas?']):
        index?pick(['Las tres cajas tienen '+x+', '+y+' y '+z+' fichas. ¿Cuántas hay en total?',
          '¿Cuánto es '+x+' + '+y+' + '+z+'?', 'En el pino hay '+x+' luces rojas, '+y+' azules y '+z+' verdes. ¿Cuántas son?']):
        pick(['¿Cuánto es '+x+' + '+y+'?','Tienes '+x+' puntos y consigues '+y+' más. ¿Cuántos llevas?',
          'Una biblioteca recibió '+x+' libros el lunes y '+y+' el martes. ¿Cuántos recibió en total?']);
      return {text,options:choices.map(format),answer,hint:decimal?
        'Alinea los puntos decimales. Cada 100 centavos forman un peso.':
        'Empieza por las unidades. Por cada 10 que juntes, lleva una decena a la siguiente columna.'};
    }
    return [question(0),question(1)];
  }
  // Medidor triangular. El color y la marca central indican el momento del tiro.
  const zones=[.52,.66,.43,.74,.59];
  function aim(n,t,slow=false){
    const pos=1-Math.abs(1-(Math.max(0,t)/(slow?2350:1330-n*80))%2);
    const width=(slow?.135:.105)-n*.009,target=zones[n],delta=pos-target;
    return {pos,target,width,delta,hit:Math.abs(delta)<=width};
  }
  function basketball(body,hooks,effects){
    const A=root.RecreoArte,base=A.court(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    body.innerHTML='<div class="rec-score"><b id="rec-turn"></b><b id="rec-count"></b></div>'+
      '<canvas width="392" height="200" id="rec-court" role="img" aria-label="Tiros a la canasta en el patio de la escuela"></canvas>'+
      '<div id="rec-meter" aria-hidden="true"><span></span><i></i></div>'+
      '<div class="rec-play"><button data-act="shoot" class="rec-main" type="button"></button>'+
      '<p id="rec-shot-msg" role="status"></p></div>';
    const el=id=>body.querySelector(id),canvas=el('canvas'),c=canvas.getContext('2d');
    const button=el('button'),message=el('#rec-shot-msg'),zone=el('#rec-meter span'),pin=el('#rec-meter i');
    const positions=[151,111,174,68,121],flight=710,ground=flight*1.30,finishAt=1160;
    // Una nota de la escala pentatónica mayor por canasta consecutiva.
    const pitches=[0,2,4,7,9].map(semitones=>2**(semitones/12));
    let phase='idle',start=0,frame=0,total=0,index=0,streak=0,attempt=null,active=true;
    const time=()=>performance.now();
    function meter(a){
      zone.style.left=((a.target-a.width)*100)+'%';
      zone.style.width=(a.width*200)+'%';
      pin.style.left=(a.pos*100)+'%';
      pin.classList.toggle('hit',a.hit);
    }
    function scene(t=0){
      c.drawImage(base,0,0);
      const x0=positions[index],hand=x0+21;
      const jump=reduced?0:Math.max(0,1-Math.abs(t-.08)*4)*9;
      A.dot(c,x0,168,23,'#16433555',5);
      hooks.player(c,x0,168-Math.round(jump),65,'right');
      let x=hand,y=129;
      const hit=attempt?.hit;
      if(attempt){
        const end=attempt.end;
        if(t<=1){
          // Aceleración vertical constante hasta el aro. Si pega en el tablero, rebota hacia la cancha.
          const arc=hand+(end-hand)*t;
          x=arc>330?330-(arc-330)*.46:arc;
          y=128-52*t-231*t*(1-t);
        }else{
          const u=t-1,landing=end>330?330-(end-330)*.46:end;
          x=landing+u*(hit?-6:end>330?-78:24);
          y=u<=.30?76+215*u+188*u*u:157-24*Math.sin((u-.30)*Math.PI/.34);
        }
      }
      A.hoop(c,hit&&t>1&&t<1.2?Math.sin((t-1)*Math.PI*5)*5:0,false);
      A.dot(c,x,168,7,'#19383a55',2.4);
      A.ball(c,x,y,9,t*8-.3);
      if(t>.94&&t<1.24)A.hoop(c,0,true);
      if(t>1&&hit){
        for(let i=0;i<6;i++){
          const a=(i-3)*.53,d=(t-1)*110;
          A.star(c,322+Math.sin(a)*d,74-Math.cos(a)*d,5-(t-1)*5,'#ffed77');
        }
      }
    }
    function ready(msg){
      phase='idle';attempt=null;button.textContent='Apuntar';button.removeAttribute('aria-disabled');
      message.textContent=msg;el('#rec-turn').textContent='Tiro '+(index+1)+' de 5';
      el('#rec-count').textContent=total+' de 5 canastas';
      meter(aim(index,0,reduced));scene();
    }
    function begin(){
      index=total=streak=0;
      effects.warm();root.MusicaMesas?.play(true);
      ready('Cinco tiros. Pulsa Apuntar para empezar.');
    }
    function release(){
      attempt=aim(index,time()-start,reduced);
      const {hit,delta,pos}=attempt,hand=positions[index]+21;
      attempt.end=hit?322+delta*35:322+Math.sign(delta)*Math.min(118,13+Math.abs(delta)*144);
      // El balón solo toca el tablero en tiros largos. Usar la misma trayectoria que el dibujo.
      if(attempt.end>330)attempt.boardAt=flight*(330-hand)/(attempt.end-hand);
      effects.play([['kick',.18,0,1.04],['jump',.22,.035,.94+pos*.31]]);
    }
    function impacts(t){
      // Descarta los golpes pasados si el navegador estuvo en segundo plano.
      if(attempt.boardAt!=null&&t>=attempt.boardAt){
        if(t-attempt.boardAt<120)effects.play([['bump',.34,0,.78]]);
        attempt.boardAt=null;
      }
      if(t>=ground&&!attempt.bounced){
        attempt.bounced=true;
        if(t-ground<120)effects.play([['stomp',attempt.hit ? .15 : .26,0,attempt.hit?1.13:.9]]);
      }
    }
    function draw(){
      if(!active)return;
      const t=time()-start;
      if(phase==='aim'){
        const a=aim(index,t,reduced);
        pin.style.left=a.pos*100+'%';pin.classList.toggle('hit',a.hit);
        button.classList.toggle('rec-hit',a.hit);
      }else if(phase==='flight'){
        scene(Math.min(1.63,t/flight));
        impacts(t);
        if(t>=flight&&!attempt.counted){
          attempt.counted=true;
          if(attempt.hit){
            total++;streak++;
            if(t-flight<150)effects.play([['coin',.34,0,pitches[streak-1]]]);
          }else streak=0;
          message.textContent=attempt.hit?'¡Canasta!':attempt.delta>0?'¡Un poco menos de fuerza!':'¡Un poco más de fuerza!';
          el('#rec-count').textContent=total+' de 5 canastas';
        }
        if(t>=finishAt){
          if(index===4){
            phase='end';button.textContent='Otra ronda';button.removeAttribute('aria-disabled');
            message.textContent=total===5?'¡Ronda perfecta!':'Lograste '+total+' de 5. ¡Inténtalo de nuevo!';
            root.MusicaMesas?.play(false);
            if(t-finishAt<240){
              const prize=total===5?[['star',.34],['life',.28,.86,1.12]]:
                total>=3?[['life',.31]]:[['pause',.21]];
              effects.play(prize,true);
            }
          }else{index++;ready(message.textContent);}
          return;
        }
      }
      frame=requestAnimationFrame(draw);
    }
    function shoot(){
      if(phase==='end'){effects.silence();begin();return;}
      if(phase==='idle'){
        effects.play([['pick',.19,0,1.08]]);
        start=time();phase='aim';button.textContent='¡Tirar!';
        message.textContent='Tira cuando la marca esté en la zona verde.';draw();
      }else if(phase==='aim'){
        release();
        meter(attempt);button.classList.remove('rec-hit');button.setAttribute('aria-disabled','true');
        cancelAnimationFrame(frame);phase='flight';start=time();draw();
      }
    }
    begin();
    return {shoot,stop(){active=false;cancelAnimationFrame(frame);effects.silence();}};
  }
  const colors=['','Rojo','Azul','Dorado','Violeta','Verde'];
  const tops=['','#ffd657','#aee8ff','#ff9fcb'];
  const tree='<svg aria-hidden="true" viewBox="0 0 260 280" preserveAspectRatio="xMidYMid meet">'+
    '<path fill="#714634" d="M112 208h36v57h-36z"/><path fill="#cb9057" d="M117 209h13v56h-13z"/>'+
    [2,1,0].map(i=>{
      const r=68+25*i,y=130+i*56;
      const path='M130 '+(y-107)+' Q'+(130-r*.53)+' '+(y-36)+' '+(130-r)+' '+y+' Q130 '+(y+29)+' '+(130+r)+' '+y+' Q'+(130+r*.55)+' '+(y-36)+' 130 '+(y-107);
      return '<path d="'+path+'" stroke="#0c3f3c" stroke-width="6" stroke-linejoin="round" fill="'+['#31b37b','#138f68','#077263'][i]+'"/>'+
        '<path d="M'+(133-r)+' '+y+' Q130 '+(y+30)+' '+(127+r)+' '+y+'" stroke="#85e49b" stroke-width="3" fill="none"/>'+
        '<path d="M'+(145-r)+' '+(y-24)+' Q130 '+(y+22)+' '+(115+r)+' '+(y-27)+'" stroke="#ffdf79" stroke-dasharray="4,5" stroke-linecap="round" stroke-width="3" fill="none"/>';
    }).join('')+'<ellipse cx="130" cy="270" rx="96" ry="7" fill="#7cddb9" opacity=".23"/></svg>';
  const positions=[[103,98],[157,98],[69,153],[130,160],[191,153],[49,211],[130,223],[211,211],[130,33]];
  function decorate(body,design,save,hooks){
    const palette=root.RecreoArte.palette,board=valid(design)?[...design].map(Number):Array(9).fill(0);
    let selected=1;
    body.innerHTML='<div class="rec-winter"><div class="rec-tree">'+tree+positions.map(([x,y],i)=>
      '<button data-act="ornament" type="button" data-n="'+i+'" style="left:'+x/2.6+'%;top:'+y/2.8+'%"></button>').join('')+
      '</div><div class="rec-craft"><b id="rec-progress"></b><p>Elige un color y toca los círculos. Toca la estrella para cambiarla.</p>'+
      '<div class="rec-paints">'+palette.slice(1).map((color,i)=>'<button type="button" data-act="color" data-n="'+(i+1)+'" style="--tone:'+color+'" aria-label="'+colors[i+1]+'"></button>').join('')+
      '</div><button type="button" class="rec-main" data-act="save">Encender el pino</button>'+
      '<p id="rec-pine-msg" role="status"></p></div></div>';
    const elements=key=>body.querySelectorAll('[data-act="'+key+'"]');
    const msg=body.querySelector('#rec-pine-msg'),button=body.querySelector('[data-act=save]');
    function paint(){
      elements('color').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.n===selected)));
      elements('ornament').forEach((el,i)=>{
        const topper=i===8,n=board[i];
        el.className=(topper?'rec-top ':'')+(n?'rec-set':'');
        el.textContent=topper?'★':n?'':'+';
        el.style.setProperty('--tone',(topper?tops[n]:palette[n])||'#fff4d4');
        el.setAttribute('aria-label',topper?'Estrella '+(['sin colocar','dorada','de hielo','rosa'][n]):
          'Esfera '+(i+1)+' · '+(colors[n]||'sin colocar'));
      });
      const number=board.slice(0,8).filter(Boolean).length;
      body.querySelector('#rec-progress').textContent=number+'/8 esferas · '+(board[8]?'★':'Falta la estrella');
      button.disabled=!valid(board.join(''));
      button.textContent=design===board.join('')?'Guardar de nuevo':'Encender el pino';
    }
    paint();
    return {act(action,n){
      if(action==='color')selected=n;
      else if(action==='ornament'){
        board[n]=n===8?board[n]%3+1:selected;
        hooks.fx('correct');msg.textContent='';
      }else if(action==='save'&&valid(board.join(''))){
        const code=board.join('');design=code;hooks.fx('star');
        msg.textContent='¡Pino encendido! Guardando…';
        void save(code).then(note=>{if(msg.isConnected&&code===board.join(''))msg.textContent=note;});
      }
      paint();
    }};
  }
  const api={additions,valid,aim,basketball,decorate};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.RecreoRetos=api;
})(typeof window==='object'?window:globalThis);
