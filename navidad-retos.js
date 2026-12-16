/* Los Insurgentes · El misterio de las 12 estrellas.
   Actividades opcionales. Sin límite de intentos, tiempo, premios académicos
   ni llamadas a generadores. Las locuciones son archivos del juego. El cliente guarda únicamente las estrellas recuperadas. */
(function(root, build) {
  const api=build();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.RetosNavidad=api;
})(globalThis, function(){
  'use strict';
  // Centro real de la zona en el mapa y posición del botón sobre un plano de
  // 1000 unidades. Los marcadores cercanos llevan líneas hasta el lugar exacto.
  const places=[
    ['Fuente',998,1016,831,831,'Memorama'],
    ['Teatro',244,810,231,587,'Lectura'],
    ['Dirección',811,894,679,758,'Preguntas'],
    ['Salón de 3.º A',1086,661,886,475,'Palabra secreta'],
    ['Salón de 6.º B',446,668,378,486,'Matemáticas'],
    ['Cancha',650,307,535,257,'Clasificación'],
    ['Columpios',150,171,136,137,'Secuencias'],
    ['Toboganes',1055,161,863,135,'Rompecabezas'],
    ['Cooperativa',339,904,302,742,'De compras'],
    ['Usos múltiples',1043,807,863,644,'Observación'],
    ['Pino',181,822,92,679,'Búsqueda'],
    ['Explanada',665,802,509,621,'Eco de luces']
  ];
  const track=Array.from({length:12},(_,i)=>i);
  function questions(grade) {
    const six=Number(grade)===6;
    const answer=(prompt,right,others,hint)=>({prompt,right,others,hint});
    const q=(type,prompt,data={})=>({type,prompt,...data});
    return [
      q('match','Voltea dos tarjetas y une cada operación con su resultado.',{
        pairs:six?[['½ de 18','9'],['25 % de 20','5'],['0.6 × 10','6'],['1.5 × 8','12']]:[['7 + 5','12'],['15 − 7','8'],['3 × 5','15']]
      }),
      q('quiz',six?'El último ensayo':'La campana que faltaba',{
        reading:six?'En el ensayo, el viento se llevó la última hoja del cuento. El público ya esperaba. En vez de cancelar, el grupo pidió al público que eligiera un final. Hubo tantos aplausos que al día siguiente llevaron dos finales escritos.':'Antes de subir al escenario, el grupo buscó su campana. Una cinta roja asomaba entre las cortinas. Al tirar de ella, ¡tilín! La función pudo empezar.',
        items:six?[
          answer('¿Qué hizo el grupo ante el imprevisto?','Invitó al público a decidir.',['Repitió la primera hoja.','Canceló la función.'],'Vuelve a leer la tercera oración.'),
          answer('¿Por qué prepararon dos finales?','Para volver a ofrecer una elección.',['Para evitar que llegara el público.','Porque se perdió todo el cuento.'],'Piensa en la reacción que provocó la primera elección.')
        ]:[
          answer('¿Qué pista ayudó al grupo?','Una cinta roja',['Una hoja azul','Una llave'],'¿Qué asomaba entre las cortinas?'),
          answer('¿Cómo sabemos que hallaron la campana?','Se oyó «¡tilín!».',['El grupo se fue.','Se apagaron las luces.'],'Busca en el texto un sonido.')
        ]
      }),
      q('quiz','Llegó una nota para la escuela.',{items:six?[
        answer('¿Qué dato falta en «El festival será el viernes a las cinco» para que las familias sepan adónde ir?','El lugar',['La hora','El día'],'La palabra «adónde» pide un sitio.'),
        answer('¿Qué frase distingue una opinión de un dato verificable?','Fue el festival más bonito.',['Asistieron tres grupos.','El festival duró una hora.'],'Busca un juicio que puede cambiar de una persona a otra.')
      ]:[
        answer('¿Con qué signos escribirías una pregunta?','¿ ?',['¡ !','( )'],'Piensa en cómo se escribe «¿Vamos?»'),
        answer('En «El pino brilla», ¿qué palabra indica la acción?','brilla',['pino','El'],'Busca lo que hace el pino.')
      ]}),
      q('word',six?'Ordena las sílabas del nombre de una figura de cinco lados.':'Ordena las sílabas. Brilla en el cielo y también en el pino.',{
        tokens:six?['PEN','TÁ','GO','NO']:['ES','TRE','LLA'],hint:six?'La primera sílaba es PEN.':'Comienza con ES.'
      }),
      q('quiz','Reparte las luces del salón.',{items:six?[
        answer('Hay 48 focos. Si ⅜ son azules, ¿cuántos son azules?','18',['6','16','30'],'Divide 48 entre 8 y multiplica por 3.'),
        answer('¿Qué porcentaje del total son 12 focos?','25 %',['12 %','33 %','75 %'],'Doce es la cuarta parte de 48.')
      ]:[
        answer('Hay 4 cajas con 6 focos en cada una. ¿Cuántos focos hay?','24',['10','12','28'],'Suma 6 cuatro veces.'),
        answer('De esos 24 focos, 9 son azules. ¿Cuántos son de otros colores?','15',['13','17','33'],'Resta los 9 focos azules al total de 24.')
      ]}),
      q('sort',six?'Clasifica cada número por su cantidad de divisores.':'Envía cada número a su equipo.',{
        groups:six?['Primo','Compuesto']:['Par','Impar'],
        sets:six?[[2,13,29,37],[9,15,21,49]]:[[8,16,24],[7,13,19]],
        hint:six?'Un número primo solo tiene dos divisores positivos. Por ejemplo, el 7 solo se divide entre 1 y 7.':'Los pares terminan en 0, 2, 4, 6 u 8.'
      }),
      q('quiz','Sigue el ritmo de los columpios.',{items:six?[
        answer('1.25 · 2.5 · 5 · 10 · …','20',['12.5','15','25'],'Cada número duplica al anterior.'),
        answer('81 · 27 · 9 · 3 · …','1',['0','2','6'],'Cada vez dividimos entre tres.')
      ]:[
        answer('5 · 10 · 15 · 20 · …','25',['21','24','30'],'Cuenta de cinco en cinco.'),
        answer('24 · 21 · 18 · 15 · …','12',['14','10','9'],'¿Cuánto le quitamos a 24 para llegar a 21?')
      ]}),
      q('tiles','Toca dos piezas para intercambiarlas. Reconstruye la escuela como en la muestra.',{cols:3,rows:six?3:2}),
      q('quiz','Ayuda a preparar la posada.',{items:six?[
        answer('Un paquete de adornos cuesta $80. Con 15 % de descuento, ¿cuánto pagas?','$68',['$12','$65','$72'],'Calcula 10 % y 5 % de $80. Súmalos y resta el descuento.'),
        answer('Si pagas $68 con un billete de $100, ¿cuánto recibes de cambio?','$32',['$22','$42','$38'],'Completa de 68 a 70 y de 70 a 100.')
      ]:[
        answer('Compras un jugo de $12 y un pan de $9. ¿Cuánto gastas?','$21',['$19','$22','$23'],'Suma 12 y 9.'),
        answer('Si pagas $21 con $50, ¿cuánto recibes de cambio?','$29',['$31','$19','$39'],'Resta 21 de 50.')
      ]}),
      q('observe',six?'Encuentra los tres números que tienen un 7 en las centésimas.':'Encuentra las tres letras que son diferentes.',{
        pool:six?['1.70','2.76','3.17','4.71','8.27','7.01','0.74','2.75','7.67','0.79','0.78','5.72','4.70','6.73','2.71','9.75']:['b','b','d','b','b','d','b','b','b','b','b','d'],
        valid:six?[2,4,8]:[2,5,11],hint:six?'Busca un 7 en la segunda posición a la derecha del punto.':'Sigue una fila a la vez. Busca la letra d.'
      }),
      q('find',six?'Encuentra los cinco cristales azules escondidos en la explanada.':'Encuentra los tres cristales azules escondidos en la explanada.',{
        coords:(six?[[.118,.611],[.337,.773],[.614,.411],[.886,.676],[.734,.281]]:[[.287,.498],[.645,.719],[.87,.461]])
      }),
      q('echo','Enciende los faroles en el mismo orden. Puedes escuchar y mirar la pista cuantas veces quieras.',{length:six?6:4})
    ].map((task,id)=>({...task,id,place:places[id][0],title:places[id][5]}));
  }
  function shuffle(values,rnd=Math.random){
    const a=[...values];
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(rnd()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    if(a.length>1&&a.every((s,i)=>s===values[i]))a.push(a.shift());
    return a;
  }
  function mount(task,body,{asset,tone,win,say,explain,quiet,enabled,grade}){
    const play=body.querySelector('.nv-play'),notice=body.querySelector('.nv-answer');
    let action=()=>{},blocked=false,active=true;
    const timers=new Set();
    const key=grade+'_'+task.id;
    const phrase={match:'mem',tiles:'rompe',echo:'eco'}[task.type]||'t'+key;
    let replay=null,turn=0;
    const speak=(...parts)=>say(parts);
    const word=(w,element)=>({word:String(w),element});
    function currentLesson(parts){
      replay=()=>explain(parts);return replay();
    }
    function later(fn,ms){
      const id=setTimeout(()=>{timers.delete(id);if(active)fn();},ms);
      timers.add(id);return id;
    }
    function message(text,kind=''){
      notice.textContent=text;notice.dataset.result=kind;
    }
    function fail(hint,clip='y'+key){
      tone('try');message('Inténtalo de nuevo. '+hint,'try');
      void speak(clip);
    }
    function good(label='¡Bien hecho!',clip='acierto'){
      tone('start');message(label,'ok');if(clip)void speak(clip);
    }
    function finish(ms=520){
      if(blocked)return;
      blocked=true;message('¡Correcto!','ok');later(win,ms);
    }
    function choose(i,text,aria=''){
      return '<button class="nv-choice" data-nv="option" data-i="'+i+'"'+(aria?' aria-label="'+aria+'"':'')+'>'+text+'</button>';
    }
    function button(i){return play.querySelector('[data-i="'+i+'"]');}
    function initial(){
      const b=play.querySelector('button:not(:disabled)');
      b?.focus({preventScroll:true});
    }
    function mark(b,label=''){
      b.classList.add('nv-good');b.disabled=true;
      if(label)b.setAttribute('aria-label',label);
      if(document.activeElement===b)initial();
    }
    const div=(cls,q)=>'<div class="nv-'+cls+'">'+q+'</div>';
    const buttons=(options,cls='row')=>div(cls,options.map((x,i)=>choose(i,x)).join(''));
    if(task.type==='quiz'){
      let pos=0;
      function round(){
        const item=task.items[pos],opts=shuffle([item.right,...item.others]);
        play.innerHTML=(task.reading?div('reading',task.reading):'')+
          div('prompt',(pos+1)+' / '+task.items.length+' · '+item.prompt)+buttons(opts);
        initial();
        const question='q'+key+'_'+pos,heading=play.querySelector('.nv-prompt');
        const options=opts.map((v,j)=>word(v,button(j)));
        const read=task.reading&&pos===0?[{key:'cuento'+grade,element:play.querySelector('.nv-reading')}]:[];
        currentLesson([...read,{key:question,element:heading},...options]);
        action=(i,b)=>{
          if(opts[i]!==item.right){b.classList.add('nv-try');fail(item.hint,'h'+key+'_'+pos);return;}
          b.classList.add('nv-good');
          if(++pos===task.items.length){finish();return;}
          good('¡Bien hecho!','acierto');blocked=true;later(()=>{blocked=false;message('');round();},1050);
        };
      }
      round();
    }else if(task.type==='match'){
      const cards=shuffle(task.pairs.flatMap((p,k)=>p.map(v=>({k,v}))));
      play.innerHTML=div('cards',cards.map((_,i)=>choose(i,'★','Tarjeta '+(i+1))).join(''));
      play.firstElementChild.style.setProperty('--nv-cols',cards.length===6?3:4);
      let first=-1,n=0;
      currentLesson([phrase]);
      action=(i,b)=>{
        if(first===i)return;
        b.textContent=cards[i].v;b.classList.add('nv-up');b.setAttribute('aria-label',b.textContent);
        if(first<0){first=i;message('Busca su pareja.');void speak(word(cards[i].v,b));return;}
        const old=button(first),same=cards[i].k===cards[first].k;
        first=-1;
        if(same){
          mark(b);mark(old);
          if(++n===task.pairs.length){
            void speak(word(cards[i].v,b));finish(enabled()?2150:520);return;
          }
          good('¡Pareja! '+n+' de '+task.pairs.length,null);
          void speak(word(cards[i].v,b),'par');initial();
        }else{
          blocked=true;message('Recuerda dónde están. Puedes volver a intentarlo.');
          void speak(word(cards[i].v,b),'noPar');
          later(()=>{
            for(const el of [old,b]){el.textContent='★';el.classList.remove('nv-up');el.setAttribute('aria-label','Tarjeta '+(+el.dataset.i+1));}
            blocked=false;
          },enabled()?2150:1150);
        }
      };
    }else if(task.type==='word'){
      const choices=shuffle(task.tokens);
      let chosen=[];
      play.innerHTML=div('letters','')+buttons(choices)+choose(-1,'Deshacer');
      const render=()=>{
        play.firstElementChild.textContent=chosen.map(j=>choices[j]).join('')+' _'.repeat(choices.length-chosen.length);
        button(-1).disabled=!chosen.length;
      };
      render();
      currentLesson([phrase,...choices.map((t,i)=>word(t,button(i)))]);
      action=(i,b)=>{
        if(i===-1){
          const old=button(chosen.pop());old.disabled=false;old.classList.remove('nv-good');
          old.focus({preventScroll:true});render();message('');void speak('deshacer');return;
        }
        chosen.push(i);mark(b);render();void speak(word(choices[i],b));
        if(chosen.length!==choices.length)return;
        if(chosen.every((id,k)=>choices[id]===task.tokens[k]))finish(enabled()?900:520);
        else{
          fail(task.hint);blocked=true;
          later(()=>{
            for(const k of chosen){button(k).disabled=false;button(k).classList.remove('nv-good');}
            chosen=[];render();blocked=false;initial();
          },1200);
        }
      };
    }else if(task.type==='sort'){
      const seq=shuffle(task.sets.flatMap((a,k)=>a.map(n=>({n,k}))));
      let index=0;
      play.innerHTML=div('number','')+buttons(task.groups)+div('baskets','<span></span><span></span>');
      function render(){
        play.firstElementChild.textContent=seq[index].n;
        message((index+1)+' de '+seq.length+' · Elige su equipo.');
        const n=word(seq[index].n,play.firstElementChild);
        replay=()=>explain([phrase,n]);
        void explain(index?[n]:[phrase,n]);
      }
      render();
      action=i=>{
        if(i!==seq[index].k){fail(task.hint);return;}
        const el=play.lastElementChild.children[i];
        el.textContent+=(el.textContent?' · ':'')+seq[index].n;
        if(++index===seq.length){finish();return;}
        tone('start');render();
      };
    }else if(task.type==='tiles'){
      currentLesson([phrase]);
      const {cols,rows}=task;
      const order=shuffle(Array.from({length:cols*rows},(_,i)=>i));
      let first=-1;
      play.innerHTML=div('puzzle',div('tiles',order.map((_,i)=>choose(i,'')).join(''))+
        '<img src="'+asset('entrada.webp')+'" alt="Muestra de la entrada de la escuela">');
      const board=play.querySelector('.nv-tiles');
      board.style.setProperty('--nv-rows',rows);
      function render(){
        order.forEach((v,i)=>{
          const b=button(i);
          b.style.backgroundImage='url("'+asset('entrada.webp')+'")';
          b.style.backgroundPosition=((v%cols)/(cols-1)*100)+'% '+(Math.floor(v/cols)/(rows-1)*100)+'%';
          b.setAttribute('aria-label','Pieza '+(v+1)+' en el espacio '+(i+1));
          b.classList.toggle('nv-fit',v===i);
          b.setAttribute('aria-pressed',String(i===first));
        });
      }
      render();
      action=i=>{
        if(first<0){first=i;render();message('¿Con qué pieza la cambiamos?');void speak('cambia');return;}
        [order[first],order[i]]=[order[i],order[first]];first=-1;render();
        const n=order.filter((v,j)=>v===j).length;
        if(n===order.length)finish();else{message(n+' piezas en su lugar. Las marca un borde verde.');if(order[i]===i)void speak('paso');else quiet();}
      };
    }else if(task.type==='observe'||task.type==='find'){
      currentLesson([phrase]);
      const find=task.type==='find',correct=find?task.coords.map((_,i)=>i):task.valid;
      let hits=0;
      if(find){
        play.innerHTML=div('seek','<img src="'+asset('patio.webp')+'" alt="El pino navideño en la explanada">'+
          task.coords.map(([x,y],i)=>`<button data-nv="option" data-i="${i}" aria-label="Cristal azul ${i+1}" style="left:${x*100}%;top:${y*100}%">♦</button>`).join(''));
      }else play.innerHTML=buttons(task.pool,'table');
      action=(i,b)=>{
        if(!correct.includes(i)){fail(task.hint);return;}
        mark(b);if(find)b.textContent='★';
        if(++hits===correct.length){finish();return;}
        good('¡Encontraste '+hits+' de '+correct.length+'!',hits%2?'objeto':'siguiente');
      };
    }else if(task.type==='echo'){
      const colors=['Rojo','Azul','Verde','Ámbar'];
      const hues=['rojo','azul','verde','ambar'];
      const seq=[...shuffle([0,1,2,3]),...shuffle([0,1,2,3])].slice(0,task.length);
      let at=0;
      play.innerHTML=div('echo',colors.map((color,i)=>choose(i,(i+1)+' · '+color)).join(''))+choose(-1,'▶ Repetir pista');
      const lights=[0,1,2,3].map(i=>button(i));
      function demo(){
        if(blocked||!active)return;
        ++turn;quiet();at=0;blocked=true;message('Mira el orden de los faroles.');
        const beat=1090;
        seq.forEach((k,i)=>{
          later(()=>{
            lights[k].classList.add('nv-on');tone('start');void speak(hues[k]);
            message('Luz '+(i+1)+' · '+colors[k]);
          },300+i*beat);
          later(()=>lights[k].classList.remove('nv-on'),980+i*beat);
        });
        later(()=>{blocked=false;message('¡Tu turno! Enciende '+seq.length+' luces.');void speak('luz');initial();},300+seq.length*beat);
      }
      action=(i,b)=>{
        if(i<0){demo();return;}
        b.classList.add('nv-on');later(()=>b.classList.remove('nv-on'),230);
        if(i!==seq[at]){at=0;fail('Empieza por la primera luz o repite la pista.','ecoayuda');return;}
        if(++at===seq.length){finish();return;}
        good(at+' de '+seq.length,hues[i]);
      };
      // Let the pupil start immediately. Audio delays never lock the puzzle.
      replay=()=>{
        if(blocked)return;
        const ref=++turn;message('Escucha la explicación o toca Repetir pista para empezar.');
        explain([phrase]).finally(()=>{if(ref===turn&&active)demo();});
      };
      replay();
    }
    initial();
    return {
      click:(a,b)=>{if(!blocked&&a==='option'&&b&&!b.disabled){
        if(task.type==='echo'&&notice.textContent.startsWith('Escucha')){demo();return;}
        action(+b.dataset.i,b);
      }},
      repeat:()=>{if(replay)replay();},
      destroy(){active=false;for(const id of timers)clearTimeout(id);timers.clear();}
    };
  }

  return {places,track,questions,shuffle,mount};
});
