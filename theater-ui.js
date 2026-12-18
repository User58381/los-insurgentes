(function(){
  'use strict';
  const R=window.TheaterRhythm,K=window.SchoolKeyboard,$=id=>document.getElementById(id);
  const songs=window.TheaterSongs||{ensayo:window.TheaterSong};
  let song=songs.ensayo,inHall=false;
  const dialog=$('theater-dialog'),scene=$('theater-scene'),stageCtx=scene.getContext('2d'),laneCanvas=$('theater-lanes'),laneCtx=laneCanvas.getContext('2d');
  const audio=new Audio(),RECORD_KEY='insurgentes-theater-record-v1',heldKeys=new Set();
  const directions={arrowleft:0,a:0,arrowdown:1,s:1,arrowup:2,w:2,arrowright:3,d:3};
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let opened=false,state=null,callbacks={},record={easy:0,hard:0,mode:'easy',offsetMs:0},cast=null,uiPhase='',playEpoch=0,buffering=false,enabled=true;
  let padHeld=Array(4).fill(false),menuDirection=0,menuAt=0;
  audio.preload='metadata';audio.loop=false;audio.volume=.48;
  scene.width=960;scene.height=640;laneCanvas.width=360;laneCanvas.height=420;
  // The narrow layout can hide the entire stage. Observe its actual size
  // rather than asking for layout in the animation loop or on every tap.
  let stageVisible=true,hud={};
  const progress=$('theater-progress');
  const pads=Array.from(dialog.querySelectorAll('[data-theater-direction]'));
  const touchLayout=()=>document.documentElement.classList.contains('tactil');
  // Adapt the drawing surface, not the song timing. Each interactive column
  // always spans one quarter of the board, in line with the four buttons.
  function drawLanes(){
    R.draw(state,laneCtx,{width:laneCanvas.width,height:laneCanvas.height,reducedMotion});
  }
  if(window.ResizeObserver){
    new ResizeObserver(([entry])=>{
      const visible=entry.contentRect.width>0&&entry.contentRect.height>0;
      if(visible&&!stageVisible&&opened)drawScene();
      stageVisible=visible;
    }).observe(scene);
    new ResizeObserver(([entry])=>{
      const {width:w,height:h}=entry.contentRect;
      if(!opened||w<=0||h<=0)return;
      const scale=Math.max(288/w,275/h,Math.min(420/w,500/h));
      const width=Math.min(680,Math.round(w*scale/4)*4),height=Math.min(860,Math.round(h*scale));
      if(laneCanvas.width===width&&laneCanvas.height===height)return;
      laneCanvas.width=width;laneCanvas.height=height;
      drawLanes();
    }).observe(laneCanvas);
  }
  function text(id,value){const node=$(id),next=String(value);if(node.textContent!==next)node.textContent=next;}
  function timeLabel(seconds){seconds=Math.max(0,Math.floor(seconds));return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}
  function readRecord(){
    record={easy:0,hard:0,mode:'easy',offsetMs:0};
    try{const value=JSON.parse(callbacks.recordStore?.readRecord(RECORD_KEY));if(value&&typeof value==='object'){
      for(const mode of ['easy','hard'])if(Number.isFinite(value[mode]))record[mode]=Math.max(0,Math.floor(value[mode]));
      if(R.MODES[value.mode])record.mode=value.mode;if(Number.isFinite(value.offsetMs))record.offsetMs=Math.max(-250,Math.min(250,value.offsetMs));
    }}catch(_){}
  }
  function saveRecord(){
    if(state){record[state.mode]=Math.max(record[state.mode],state.highScore,state.score);record.mode=state.mode;record.offsetMs=state.offsetMs;}
    try{callbacks.recordStore?.writeRecord(RECORD_KEY,JSON.stringify(record));}catch(_){}
  }
  function resetState(mode=record.mode){
    state=R.createState(song,{mode,offsetMs:record.offsetMs,highScore:record[mode],finishAtDuration:false});
    uiPhase='';hud={};
  }
  function buildCast(){
    const students=callbacks.students||[],player=callbacks.player||students[0];
    // En las dos presentaciones de Feliz Navidad el ukelele es de Vannia.
    // Usa el ID del juego, nunca enlaces por nombre entre grupos.
    const christmas=song.id==='feliz';
    const ukulele=christmas?(player?.id==='vannia'?player:students.find(s=>s.id==='vannia')):null;
    const angel=player?.id==='angel';
    const singer=player&&!angel&&player!==ukulele;
    const choir=students.filter(s=>s.id!==player?.id&&s.id!==ukulele?.id)
      .slice(0,(inHall?13:6)-(singer?1:0));
    if(singer)choir.splice(inHall?9:0,0,player);
    const choirIds=new Set(choir.map(actor=>actor.id));
    if(ukulele)choirIds.add(ukulele.id);
    const staff=(callbacks.teachers||[]).filter(actor=>actor.id!=='angel'&&actor.id!==player?.id&&actor.assetKey&&actor.frames);
    const director=staff.find(actor=>actor.id==='guadalupe'),admin=staff.find(actor=>actor.id==='mauricio');
    return {choir,ukulele,audience:students.filter(actor=>!choirIds.has(actor.id)),staff,director,admin,
      seated:staff.filter(actor=>actor!==director&&actor!==admin),captions:new Map()};
  }
  function drawStudent(student,row,x,y,height){
    if(student.kind==='staff'&&student.frames&&student.assetKey){drawStaff(student,row,x,y,height);return;}
    if(callbacks.drawStudent){callbacks.drawStudent(stageCtx,student,row,x,y,height);return;}
    const frame=callbacks.studentFrame?.(student,row);if(!frame||!callbacks.images?.students)return;
    const [sx,sy,sw,sh,ax,ay]=frame,scale=height/sh;stageCtx.drawImage(callbacks.images.students,sx,sy,sw,sh,x-ax*scale,y-ay*scale,sw*scale,sh*scale);
  }
  function drawStaff(teacher,row,x,y,height){
    const image=callbacks.images?.[teacher.assetKey];if(!image)return;
    const [sx,sy,sw,sh,ax,ay]=teacher.frames[row],scale=height/sh;stageCtx.drawImage(image,sx,sy,sw,sh,x-ax*scale,y-ay*scale,sw*scale,sh*scale);
  }
  function note(x,y,color,scale=1){
    stageCtx.save();stageCtx.translate(Math.round(x),Math.round(y));stageCtx.scale(scale,scale);stageCtx.fillStyle=color;
    stageCtx.fillRect(0,9,7,5);stageCtx.fillRect(3,7,5,6);stageCtx.fillRect(6,-5,3,17);stageCtx.fillRect(8,-5,6,3);stageCtx.fillRect(11,-2,3,4);stageCtx.restore();
  }
  function caption(label,x,y,color='#fff0c9'){
    stageCtx.font='bold 14px Trebuchet MS';stageCtx.textAlign='center';
    let width=cast.captions.get(label);
    if(width===undefined){width=stageCtx.measureText(label).width+18;cast.captions.set(label,width);}
    stageCtx.fillStyle='#143e37e8';stageCtx.fillRect(x-width/2,y-13,width,22);stageCtx.fillStyle=color;stageCtx.fillText(label,x,y+3);
  }
  // Escenografía de Usos Múltiples. El fondo se decodifica sólo al entrar.
  // Los adornos son sprites originales. Los uniformes vienen del perfil activo.
  let room=null,props=null,roomImage=null;
  function loadRoom(){
    if(room||roomImage)return;
    const img=new Image(),path='assets/posada-usos-multiples.webp';
    roomImage=img;img.decoding='async';
    img.onload=()=>{
      room=document.createElement('canvas');room.width=960;room.height=640;
      const c=room.getContext('2d');c.imageSmoothingQuality='high';
      c.drawImage(img,0,0,960,640);roomImage=null;
      if(opened&&inHall){dialog.dataset.room='ready';drawScene();}
    };
    img.onerror=()=>{
      roomImage=null;
      if(opened&&inHall){dialog.dataset.room='error';drawScene();}
    };
    img.src=window.SchoolAssets?.url(path)||path;
  }
  function stitch(lines,colors){
    const tile=document.createElement('canvas');
    tile.width=Math.max(...lines.map(line=>line.length));tile.height=lines.length;
    const c=tile.getContext('2d');
    lines.forEach((line,y)=>{
      for(let x=0;x<line.length;x++){
        const color=colors[line[x]];
        if(color){c.fillStyle=color;c.fillRect(x,y,1,1);}
      }
    });
    return tile;
  }
  function holidayProps(){
    if(props)return props;
    const palette={k:'#482034',b:'#a51935',r:'#ec3041',l:'#ff6953',w:'#fff9dd',s:'#e5cee0',g:'#ffc345'};
    const hat=[
      '..........kkkkkk','........kkrllllrkk','......kkrrlrrrrrrrk','.....krlrrrrrrbbrrrk',
      '....krlrrrrrrrbkbbrrk','...krlrrrrrrrbbkkbrrk','..krlrrrrrrrbbbkkkbbk',
      '..krrrrrbbbbbbbk.kwwwk','.kbbbbbbbbbbbbbk.kwwwk','.kkkkkkkkkkkkkkkk.ksssk',
      'kwwwwwwwwwwwwwwwk..kkk','kwwwwwwwwwwwwwwwk','ksswwwwwwwwwwsssk','.kkkkkkkkkkkkkkk'
    ];
    const horns=[
      '..k.............k','k.k.k.........k.k.k','kgkgk.........kgkgk','.kgbk.........kbgk',
      '..kgk.........kgk','...kgk.......kgk','....kkkkkkkkkkk','...krlrrrrrrrlrk',
      '..krkkkkkkkkkkkrk','..kk...........kk'
    ];
    const uke=[
      '....kkkkkk..............................kkk',
      '..kkllllllkk...kkkk....................kgkgk',
      '.kllooooooookkkllolk...................ktttk',
      '.kloooooooooollooookkkkkkkkkkkkkkkkkkkkktttk',
      'kloooooooooooooooooktttttttttttttttttttttttk',
      'kloobbooooggggoooookttbttbttbttbttbttbtttttk',
      'kloobbooogkkkkgooggggggggggggggggggggggktgtkk',
      'kloobbwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwkgtgk',
      'kloobbooogkkkkgooggggggggggggggggggggggktgtk',
      'kboobbooooggggoooobktbttbttbttbttbttbttkktk',
      'kbooooooooooooooobbkkkkkkkkkkkkkkkkkkkkk.kkk',
      '.kbooooooobbboooobbk',
      '.kkboooooobkkkbbbbk',
      '...kbbbbbbk...kkkk',
      '....kkkkkk'
    ];
    const hand=['.kkkk.','kllllk','klsslk','klsslk','.kbbk.','..kk..'];
    props={...sewingKit(),red:stitch(hat,palette),green:stitch(hat,{...palette,b:'#106047',r:'#21915e',l:'#6bd995',w:'#ffdf70',s:'#f89444'}),
      horns:stitch(horns,palette),uke:stitch(uke,{k:'#341c29',b:'#8f3922',l:'#ffd173',o:'#d47733',w:'#fff4b1',g:'#feb95b',t:'#733827'}),
      hand:stitch(hand,{k:'#50212a',l:'#ffca93',s:'#f8ab76',b:'#db7845'})};
    return props;
  }
  function shadow(x,y,width){
    stageCtx.save();stageCtx.fillStyle='#27324955';stageCtx.beginPath();stageCtx.ellipse(x,y,width,Math.max(4,width*.21),0,0,Math.PI*2);stageCtx.fill();stageCtx.restore();
  }
  function star(x,y,size,color){
    const c=stageCtx,r=Math.round(size),m=Math.max(1,Math.round(r/3));
    c.fillStyle=color;c.fillRect(x-m,y-r,2*m,2*r);c.fillRect(x-r,y-m,2*r,2*m);
    c.fillStyle='#fffddd';c.fillRect(x-m,y-m,2*m,2*m);
  }
  function festoon(x,y,h,kind){
    const tiles=holidayProps(),c=stageCtx;
    const tile=kind===2?tiles.horns:kind===1?tiles.green:tiles.red;
    const w=Math.round(h*(kind===2?.47:.63)),height=Math.round(w*tile.height/tile.width);
    const dx=Math.round(x-w*(kind===2?.5:.40)),dy=Math.round(y-h*(kind===2?.84:.83)-height);
    c.drawImage(tile,dx,dy,w,height);
  }
  function winterClothes(){
    // Tres prendas de la posada sobre las poses frontales del coro.
    const knit=[
      '........kkkkkkkkkk........',
      '.....kkkwwrrrrrrwwkkk.....',
      '...kkgggkkwwwwwwkkgggkk...',
      '..kgggggggkkkkkkgggggggk..',
      '.kggggggggggggggggggggggk.',
      '.kgwgwggggrrggrrggggwgwgk.',
      'kgggggkggggrwrrggggkgggggk',
      'kgggggkggggwwwgggggkgggggk',
      'kwwwgwkggrwwwwwrgggkwgwwwk',
      'krrrgrkggggwwwgggggkrgrrrk',
      'kwwwgwkggggrwrrggggkwgwwwk',
      'kkkkkkkgggrrggrrgggkkkkkkk',
      '......kgwgwgwgwgwgwk......',
      '......krrrrrrrrrrrrk......',
      '......kkkkkkkkkkkkkk......'
    ];
    const zip=[
      '........kkkkkkkkkk........',
      '.....kkkwwswwwwswwkkk.....',
      '...kkllwwwswwwwswwwllkk...',
      '..kllrlrwswwwwwwswrlrllk..',
      '.klrlrlrkwsssssswkrlrlrlk.',
      '.klrlrlrkwsssssswkrlrlrlk.',
      'klrlrrkrkwsssssswkrkrrlrlk',
      'klrrrrklkwsssssswklkrrrrlk',
      'klrrlrkrkwsssssswkrkrlrrlk',
      'krrrrrklkwsssssswklkrrrrrk',
      'kkkkkkkrkwsssssswkrkkkkkkk',
      '......klkwsssssswklk......',
      '......krrkwwwwwwkrrk......',
      '......klwkwkkkkwkwlk......',
      '......klrk......krlk......',
      '......kkkk......kkkk......'
    ];
    const santa=[
      '........kkkkkkkkkk........',
      '.....kkkwwwwwwwwwwkkk.....',
      '...kkrrrrwwwwwwwwrrrrkk...',
      '..klrrrrrrlrrrrrrrrrrrlk..',
      '.klrrrrrrrrwwrrrrrrrrrrlk.',
      '.klrrrrrrrrwwrrrrrrrrrrlk.',
      'kllrrrkrrrrrrrrrrrrkrrrllk',
      'krrrrrkrrrlwwrrrrrrkrrrrrk',
      'krrrrrkrrrrwwrrrrrrkrrrrrk',
      'kwwwwwkrrrrrrrlrrrrkwwwwwk',
      'kwwwwwkkkkkggggkkkkkwwwwwk',
      'kkkkkkkkkkkgkkgkkkkkkkkkkk',
      '......krrrrggggrrrrk......',
      '.....klrrrlrrrrrrrlrk.....',
      '.....krrlrrrrrrlrrrrk.....',
      '....klrrrrrrrlrrrllrrk....',
      '....kwwwwwwwwwwwwwwwwk....',
      '....kswwwwwwwwwwwwwwsk....',
      '.....kkkkkkkkkkkkkkkk.....'
    ];
    const colors={k:'#3e1a2a',r:'#d92339',l:'#ff7147',w:'#fff7dc',s:'#ebdbe2',g:'#ffcb55'};
    return [stitch(knit,{...colors,g:'#113348',k:'#191a32'}),stitch(knit,{...colors,k:'#0e3334',g:'#0a835b',r:'#ffc343'}),
      stitch(santa,colors),stitch(zip,{...colors,r:'#db7c97',k:'#803752',l:'#ffb4bb',s:'#f4d2db'})];
  }
  // La cara es la del avatar de Vannia. Se dibujan aparte la silla, la ropa y la diadema.
  function sewingKit(){
    const seat=document.createElement('canvas');seat.width=64;seat.height=68;
    const c=seat.getContext('2d');
    const rect=(x,y,w,h,tone)=>{c.fillStyle=tone;c.fillRect(x+32,y,w,h);};
    const ink='#221a30',indigo='#243260',denim='#2b538b',blue='#4377b5',pale='#77a4d1';
    const wool='#f8f4e6',cream='#fffdf2',shade='#b2b2ce';
    rect(-19,23,38,14,ink);rect(-18,24,36,12,'#8a5247');rect(-18,26,36,9,'#573338');
    for(const x of [-19,17]){
      rect(x,36,3,27,ink);rect(x+1,36,1,26,'#a29291');rect(x-1,62,5,2,ink);
    }
    rect(-21,46,42,5,ink);rect(-20,46,40,3,'#834539');rect(-19,46,38,1,'#c77754');
    rect(-17,25,33,15,'#2b1420');rect(-16,25,31,12,'#4a241f');rect(-15,25,29,16,'#381b1c');
    rect(-13,39,26,11,ink);rect(-12,42,24,7,denim);
    for(const x of [-10,5]){
      rect(x-5,44,13,8,ink);rect(x-4,43,10,13,ink);rect(x-3,50,8,8,ink);
      rect(x-4,44,11,7,indigo);rect(x-3,44,9,10,denim);rect(x-2,52,6,5,indigo);
      rect(x-2,44,7,4,blue);rect(x-3,46,9,2,blue);rect(x-2,45,5,1,pale);
      rect(x-1,48,5,1,blue);rect(x-2,50,2,4,blue);rect(x,53,4,1,indigo);
      // Botas de invierno con vuelta de borrego.
      rect(x-5,55,11,6,ink);rect(x-7,60,13,5,ink);rect(x-6,64,11,2,ink);
      rect(x-4,56,9,6,shade);rect(x-6,61,11,3,shade);
      rect(x-4,56,9,2,cream);rect(x-3,57,7,2,wool);rect(x-3,60,6,2,wool);
      rect(x-5,61,8,2,cream);rect(x-6,62,3,1,cream);rect(x-5,63,9,1,wool);
      rect(x,60,3,1,'#e0d2cf');
    }
    rect(-13,28,26,18,ink);rect(-15,31,30,11,ink);rect(-16,34,32,6,ink);
    rect(-11,29,22,15,'#141c32');rect(-14,32,28,9,'#283250');rect(-9,32,18,11,'#131b30');
    rect(-14,34,27,1,'#424567');rect(-12,42,24,1,'#176d54');rect(-12,44,24,1,'#b02035');
    rect(-11,43,22,1,cream);rect(-8,29,16,2,'#b62136');rect(-5,30,10,1,'#fa4833');
    for(let x=-10;x<=10;x+=4){
      rect(x,32,2,2,x%3===0?'#65c2a0':cream);rect(x,43,2,1,'#d53541');
    }
    rect(-6,31,12,1,'#d99c59');
    const band=stitch([
      '...........kkkkkk...........',
      '.......kkkksssssskkkk.......',
      '.....kkwwwwwwwwwwwwwwkk.....',
      '...kkwwwwsssssssswwwwwwkk...',
      '..kwwwsss........ssswwwwwk..',
      '.kwwss..............sswwwwk.',
      'kwws.................gsrrswk',
      'kws.................gggrrrsk',
      'kw...................grrgrsk',
      'ks....................ggg.sk',
      '.s........................s.'
    ],{k:'#451c2c',w:cream,s:'#d9cee2',r:'#dc3040',g:'#198663'});
    return {seat,band,clothes:winterClothes()};
  }
  function vannia(x,y,h,guide,performing){
    if(!cast.ukulele)return;
    const c=stageCtx,tiles=holidayProps(),moving=performing&&!reducedMotion;
    const age=guide.age;
    const stroke=moving&&age<.155?Math.sin(age/.155*Math.PI):0;
    const nod=moving&&guide.sounding&&age<.18?1:0;
    shadow(x,y,h*.35);
    c.save();c.translate(x,y-h);c.scale(h/66,h/66);
    c.drawImage(tiles.seat,-32,0);
    // El recorte termina en la barbilla. Así nunca quedan brazos duplicados.
    c.save();c.beginPath();c.rect(-20,nod-1,44,29);c.clip();
    drawStudent(cast.ukulele,0,0,59+nod,59);c.restore();
    c.drawImage(tiles.band,-14,nod);
    // El brazo derecho termina en la caja, el izquierdo sigue el mástil.
    c.fillStyle='#1a1c30';c.fillRect(11,36,8,4);c.fillRect(14,33,5,4);
    c.fillStyle='#46435e';c.fillRect(13,37,4,1);c.fillRect(16,34,1,3);
    c.save();c.translate(-15,36);c.rotate(-.29);
    c.drawImage(tiles.uke,0,0);
    const shift=guide.index<0?0:Math.min(4,(guide.pitch??60)%5);
    c.drawImage(tiles.hand,26+shift,7);
    const strumY=Math.round(1+stroke*6);
    c.fillStyle='#151829';c.fillRect(-1,-1,5,5+strumY);c.fillRect(1,strumY,9,6);
    c.fillStyle='#303049';c.fillRect(0,0,3,4+strumY);c.fillRect(1,strumY+1,7,4);
    c.fillStyle='#f5f6ec';c.fillRect(6,strumY+1,2,4);
    c.fillStyle='#196750';c.fillRect(5,strumY+1,1,4);
    c.drawImage(tiles.hand,8,strumY);
    c.restore();c.restore();
  }
  function playerTag(label,x,y,highlight=false){
    const c=stageCtx;c.save();
    c.font='25px NvPixel, sans-serif';c.textAlign='center';c.textBaseline='middle';
    const w=Math.ceil(c.measureText(label).width*.5)+10;
    c.fillStyle='#1e1b32';c.fillRect(x-w,y-13,2*w,28);
    c.fillStyle=highlight?'#ffdf74':'#115054';c.fillRect(x-w+2,y-11,2*w-4,24);
    c.fillStyle=highlight?'#2a222d':'#fff1b8';c.fillText(label,x,y+1);
    c.restore();
  }
  function conductor(guide,performing){
    const age=state.lastJudgment?state.judgeTime-state.lastJudgment.at:2;
    const hit=age>=0&&age<.23&&['perfect','good','ok'].includes(state.lastJudgment?.kind);
    const stroke=performing&&guide.age<.115;
    return hit?3:!performing||reducedMotion?0:stroke?1:[0,2,0,3][Math.floor(guide.beat)%4];
  }
  function guitar(x,y,h,frame){
    const atlas=callbacks.images?.guitarAngel;
    if(!atlas)return;
    const [sx,sy,sw,sh,ax,ay]=song.guitarFrames[frame],s=h/sh;
    stageCtx.drawImage(atlas,sx,sy,sw,sh,Math.round(x-ax*s),Math.round(y-ay*s),Math.round(sw*s),h);
  }
  const bulbs=[[6,3],[89,6],[162,16],[227,20],[297,19],[370,14],[567,6],[633,18],[690,22],[778,20],[849,13],[939,6],
    [163,132],[218,142],[263,142],[318,139],[400,117],[480,101],[528,117],[587,130],[655,143],[718,144],[794,137],
    [315,181],[392,174],[563,174],[643,182],[780,227],[771,273],[789,295],[764,332],[793,343]];
  function drawHall(guide,performing){
    const c=stageCtx,t=state.judgeTime,move=performing&&!reducedMotion;
    if(!room){
      c.fillStyle='#12343d';c.fillRect(0,0,960,640);
      c.textAlign='center';c.fillStyle='#fff1b1';c.font='42px NvPixel, sans-serif';
      c.fillText(dialog.dataset.room==='error'?'Usos Múltiples':'Preparando la posada…',480,187);
      if(dialog.dataset.room==='error'){c.font='23px sans-serif';c.fillText('Sin fondo · Vuelve a entrar para cargarlo',480,232);}
    }else c.drawImage(room,0,0);
    const beat=guide.beat;
    const jump=move?Math.pow(Math.max(0,1-(beat%1)*2.7),2):0;
    const age=state.lastJudgment?t-state.lastJudgment.at:2;
    const hit=age>=0&&age<.6&&['perfect','good','ok'].includes(state.lastJudgment?.kind);
    if(room){
      for(let i=0;i<bulbs.length;i++){
        if((i+Math.floor(beat))%5!==0)continue;
        const [x,y]=bulbs[i];star(x,y,2+jump*3,'#ffd469');
      }
      star(780,227,6+jump*4,'#fff096');
    }
    // Dos hileras con el espacio de cada cara libre, como en el salón.
    const children=cast.choir;
    for(let i=0;i<children.length;i++){
      const front=i>=7,col=front?i-7:i,h=front?105:96;
      const x=front?310+col*65:278+col*65,feet=front?470:377;
      const y=feet-(move?Math.round(jump*(i%2?3:5)+Math.sin(t*4+i)*1.5):0);
      shadow(x,feet,h*.25);drawStudent(children[i],0,x,y,h);
      if(children[i]!==callbacks.player&&children[i].kind!=='staff'){
        const look=[-1,3,0,1,2,-1,0,1,-1,2,3,0,-1][i];
        if(look>=0){
          const garment=holidayProps().clothes[children[i].style==='girl'||look<2?look:1];
          c.drawImage(garment,Math.round(x-h*.236),Math.round(y-h*.528),Math.round(h*.472),Math.round(h*.018*garment.height));
        }
      }
      if(i!==4&&i!==8)festoon(x,y,h,[0,2,0,1,0,0,2,2,0,0,2,1,0][i]);
      if(performing&&guide.sounding&&!reducedMotion&&children[i].kind!=='staff'&&(i+guide.index)%3!==0){
        c.fillStyle='#642532';c.fillRect(x-3,Math.round(y-h*.575),6,4);
        c.fillStyle='#fa8077';c.fillRect(x-2,Math.round(y-h*.575)+3,4,2);
      }
    }
    shadow(182,488,54);
    guitar(161,487-Math.round(jump*4),187,conductor(guide,performing));
    if(callbacks.player?.id==='angel')playerTag('Tú',170,510,true);
    const singer=children.findIndex(actor=>actor.id===callbacks.player?.id);
    if(singer>=7)playerTag('Tú',310+(singer-7)*65,488,true);
    if(cast.ukulele){
      const self=cast.ukulele===callbacks.player;
      vannia(748,495,176,guide,performing);
      playerTag(self?'Vannia · tú':'Vannia · ukelele',748,517,self);
    }
    if(performing){
      for(let j=0;j<5;j++){
        const a=reducedMotion?.4:(t*.7+j*.191)%1;
        const x=[203,320,460,603,732][j],y=[291,283,266,280,313][j];
        c.globalAlpha=.88*(1-a);
        note(x+(reducedMotion?0:Math.sin(a*4+j)*9),y-a*30,R.COLORS[(j+Math.max(0,guide.index>>2))%4],1.2);
      }
      c.globalAlpha=1;
    }
    if(hit&&!reducedMotion){
      c.globalAlpha=1-age/.6;
      for(let i=0;i<7;i++)star(214+i*85,Math.round(496-55*age-8*Math.sin(i)),4,R.COLORS[i%4]);
      c.globalAlpha=1;
    }
    const guests=cast.audience;
    for(let i=0;i<Math.min(guests.length,15);i++){
      const near=i>=8,col=near?i-8:i,sz=near?112:93;
      const x=near?126+col*118:66+col*117,y=near?682:629;
      const lift=move?Math.round(2*Math.sin(beat*Math.PI+i)+jump*(hit?7:2)):0;
      shadow(x,y,29);drawStudent(guests[i],3,x,y-lift,sz);
      if(i===2||i===4||i===9)festoon(x,y-lift,sz*.88,2);
      if(hit&&!reducedMotion&&i%2===0){
        const hands=holidayProps().hand;
        for(const sign of [-1,1])c.drawImage(hands,x+sign*29-6,y-lift-44-Math.round(8*jump),12,13);
      }
    }
  }
  function drawScene(){
    if(!cast||!state)return;
    const images=callbacks.images||{},time=Math.max(0,state.judgeTime),performing=['playing','paused','complete'].includes(state.phase);
    const guide=R.musicAt(song,time);
    stageCtx.imageSmoothingEnabled=false;
    if(inHall){drawHall(guide,performing);return;}
    stageCtx.imageSmoothingEnabled=false;stageCtx.fillStyle='#baceaf';stageCtx.fillRect(0,0,960,640);
    if(images.theaterBackdrop)stageCtx.drawImage(images.theaterBackdrop,0,0,960,640);
    const beat=guide.beat,bounce=performing&&!reducedMotion?Math.sin(beat*Math.PI*2)*1.2:0;
    const choirX=cast.ukulele?[189,266,343,651,719,787]:[200,280,360,610,690,770];
    cast.choir.forEach((student,i)=>{
      const x=choirX[i],y=326+bounce;drawStudent(student,0,x,y,67);
      if(song.id==='feliz')festoon(x,y,67,[0,2,1,0,2,0][i]);
      if(performing&&(guide.sounding||guide.age<.22)){const age=reducedMotion?.3:(time*.65+i*.21)%1.5;stageCtx.globalAlpha=reducedMotion?.85:1-age/1.5;note(x+14,253-age*25,R.COLORS[i%4],1.05);stageCtx.globalAlpha=1;}
      if(student.id===callbacks.player?.id)caption(student.name+' · tú',x,346,'#ffe487');
    });
    guitar(480,324,125,conductor(guide,performing));
    caption(callbacks.player?.id==='angel'?'Ángel · tú':'Maestro Ángel · guitarra',cast.ukulele?458:480,348);
    if(cast.ukulele){
      vannia(580,323,85,guide,performing);
      caption(cast.ukulele===callbacks.player?'Vannia · tú':'Vannia · ukelele',618,348,'#ffe487');
    }
    if(performing)for(let i=0;i<3;i++){const age=reducedMotion?.5:(time*.7+i*.65)%1.9;stageCtx.globalAlpha=reducedMotion?.85:1-age/1.9;note(459+i*23,196-age*24,['#ffc747','#87d9fb','#f997b1'][i],1.2);stageCtx.globalAlpha=1;}
    cast.audience.forEach((student,i)=>{const x=245+(i%7)*75,y=428+Math.floor(i/7)*49;drawStudent(student,3,x,y+(performing&&!reducedMotion?Math.sin(beat*Math.PI+i)*.55:0),43);});
    const {director,admin}=cast;
    if(director){drawStaff(director,1,836,434,62);caption('Director José Guadalupe',829,450);}
    if(admin)drawStaff(admin,2,121,435,52);
    const columns=Math.max(7,Math.ceil(cast.seated.length/2));
    cast.seated.forEach((teacher,i)=>drawStaff(teacher,3,222+(i%columns)*498/(columns-1),584+Math.floor(i/columns)*48,53));
    const hit=state.lastJudgment&&['perfect','good','ok'].includes(state.lastJudgment.kind),age=hit?state.judgeTime-state.lastJudgment.at:2;
    if(hit&&age>=0&&age<.6&&!reducedMotion){
      stageCtx.globalAlpha=1-age/.6;for(let i=0;i<8;i++){stageCtx.fillStyle=R.COLORS[i%4];const x=176+i*87,y=367-Math.sin(i+age*5)*6-age*17;stageCtx.fillRect(x,y,4,4);}stageCtx.globalAlpha=1;
    }
    if((hit&&age>=0&&age<.6)||state.phase==='complete'){
      // The front row joins the music with small clapping hands.
      stageCtx.fillStyle='#e5a26c';for(let i=0;i<7;i++){const x=245+i*75;stageCtx.fillRect(x-12,411,4,5);stageCtx.fillRect(x+8,411,4,5);}
    }
  }
  let notesHit=0;
  function events(){
    if(!state.events.length)return;
    for(const event of state.events.splice(0)){
      if(event.type==='start')notesHit=0;
      if(event.type==='hit'){
        notesHit++;
        if(notesHit%10===0&&window.SchoolSala?.repeatScores?.())window.SchoolGamePoints?.record('play:theater-notes');
      }
      if(event.type!=='complete')continue;
      const accuracy=R.snapshot(state).accuracy;
      if(window.SchoolSala?.repeatScores?.()){
        // One bonus for the highest threshold reached in this performance.
        const threshold=[90,75,50].find(level=>accuracy>=level);
        if(threshold)window.SchoolGamePoints?.record('play:theater-'+threshold);
      }else{
        const guest=window.SchoolSala?.isGuest?.();
        for(const threshold of guest?[90,75,50]:[50,75,90]){
          if(accuracy<threshold)continue;
          window.SchoolGamePoints?.record('theater:'+threshold);
          if(guest)break;
        }
      }
      saveRecord();callbacks.sound?.('victory');
    }
  }
  function render(){
    if(!state||!opened)return;
    const stage=state.phase,changed=uiPhase!==stage,second=Math.floor(state.elapsed);
    const report=changed||hud.judgment!==state.lastJudgment?R.snapshot(state):null;
    if(report){
      hud.judgment=state.lastJudgment;
      text('theater-score',state.score.toLocaleString('es-MX'));text('theater-record',Math.max(record[state.mode],state.highScore).toLocaleString('es-MX'));
      text('theater-combo',state.combo);text('theater-accuracy',report.hits+state.misses?report.accuracy+'%':'—');
    }
    if(hud.second!==second||hud.duration!==state.duration){
      text('theater-time',timeLabel(state.elapsed)+' / '+timeLabel(Math.round(state.duration)));
      if(hud.duration!==state.duration)progress.max=state.duration;
      hud.second=second;hud.duration=state.duration;
    }
    if(hud.elapsed!==state.elapsed){hud.elapsed=state.elapsed;progress.value=state.elapsed;}
    if(changed||hud.buffering!==buffering){
      hud.buffering=buffering;
      text('theater-now',stage==='playing'?(buffering?'Cargando la canción…':'Al coincidir las flechas, toca el botón o la columna'):stage==='complete'?'¡Canción completa!':stage==='paused'?'Música y flechas detenidas':'Flechas para elegir · Enter para confirmar');
    }
    // La banda se dibuja a 30 Hz. Las flechas y el juicio conservan el reloj del audio.
    const pose=Math.floor(state.judgeTime*30);
    if(stageVisible&&(changed||stage!=='playing'||hud.pose!==pose||report)){hud.pose=pose;drawScene();}
    if(stage==='playing'||changed)drawLanes();
    if(!changed)return;
    const menu=['intro','paused','complete','audioerror'].includes(stage);
    dialog.dataset.phase=stage;dialog.dataset.venue=inHall?'posada':'teatro';dialog.dataset.track=song.id;
    $('theater-songs').hidden=inHall||!['intro','complete','audioerror'].includes(stage);
    dialog.classList.toggle('has-song-list',!$('theater-songs').hidden);
    dialog.classList.toggle('theater-compact',!['intro','audioerror'].includes(stage));
    $('theater-overlay').hidden=!menu;$('theater-mode-row').hidden=!['intro','complete','audioerror'].includes(stage);$('theater-offset-row').hidden=!menu;
    $('theater-play').hidden=!menu;$('theater-pause').disabled=!['playing','paused'].includes(stage);text('theater-pause',stage==='paused'?'▶ Continuar':'Ⅱ Pausa');
    text('theater-mode-info',R.MODES[state.mode].label+' · '+state.notes.length+' flechas · récord por nivel');
    text('theater-title',inHall?'Usos Múltiples':stage==='playing'?song.title:'El teatro de Los Insurgentes');
    text('theater-location',inHall?'Usos Múltiples':'Teatro');
    text('theater-kicker',inHall?'LA POSADA DE LOS INSURGENTES':'TEATRO DE LOS INSURGENTES');
    text('theater-stage-title',inHall?'Feliz Navidad · Posada escolar':song.title);
    text('theater-stage-copy',cast.ukulele?'Vannia en el ukelele · Ángel en la guitarra · Coro escolar':'Ángel en la guitarra · Tus compañeros en el coro');
    scene.setAttribute('aria-label',(inHall?'Posada en Usos Múltiples. ':'Teatro. ')+(cast.ukulele?'Vannia toca el ukelele. ':'')+'Ángel toca la guitarra y el coro canta.');
    for(const id of ['ensayo','feliz'])$('theater-'+id).setAttribute('aria-pressed',String(id===song.id));
    if(stage==='intro'){
      text('theater-overlay-title',inHall?'¿Quieres tocar en la posada?':'Elige tu canción');
      const directions='Pulsa cuando las flechas se junten arriba.';
      const rewards=window.SchoolSala?.repeatScores?.()
        ?'Cada 10 aciertos ganas 5 puntos. ¡Hasta 30 más por tu precisión!'
        :'Gana 10 puntos por cada meta nueva de precisión del grupo (50 %, 75 % y 90 %).';
      text('theater-overlay-copy',(inHall?(cast.ukulele===callbacks.player?'¡Vannia, toca «Feliz Navidad» con tu ukelele! ':'Toca «Feliz Navidad» con Vannia al ukelele. '):'')+directions+' '+rewards);
      text('theater-play',inHall?'Enter / A · ¡Sí, quiero tocar!':'Enter / A · Tocar ahora');
    }
    else if(stage==='paused'){text('theater-overlay-title','Música en pausa');text('theater-overlay-copy',song.title+' · '+timeLabel(state.elapsed)+' de '+timeLabel(Math.round(state.duration))+'. Ajusta el ritmo si escuchas la música antes o después de las flechas.');text('theater-play','Enter / A · Continuar');}
    else if(stage==='complete'){text('theater-overlay-title','¡Bravo, '+(callbacks.player?.name||'artista')+'!');text('theater-overlay-copy',song.title+' · '+report.hits+' de '+report.notes+' aciertos · '+report.accuracy+' % de precisión · racha de '+report.bestCombo+'. '+(inHall?'¡El coro te aplaude!':'¡La escuela te aplaude!'));text('theater-play','Enter / A · Tocar otra vez');}
    else if(stage==='audioerror'){text('theater-overlay-title','La canción no se pudo cargar');text('theater-overlay-copy','Vuelve a intentarlo o actualiza el juego con el paquete completo. También puedes regresar a la explanada.');text('theater-play','Enter / A · Volver a intentar');}
    if(menu&&touchLayout())text('theater-play',$('theater-play').textContent.replace('Enter / A · ',''));
    uiPhase=stage;
    if(menu)K.focus($('theater-play'));else{dialog.scrollTop=0;K.clear();laneCanvas.focus({preventScroll:true});}
  }
  function setEnabled(value){enabled=!!value;audio.muted=!enabled;const button=$('theater-sound');button.setAttribute('aria-pressed',String(enabled));button.setAttribute('aria-label',enabled?'Silenciar ensayo':'Activar sonido del ensayo');button.textContent=enabled?'♫':'♪';}
  function clearPads(){
    heldKeys.clear();padHeld.fill(false);
    pads.forEach((p,i)=>{clearTimeout(releaseTimers[i]);p.classList.remove('note-active');});
  }
  function prepare(id){
    playEpoch++;audio.pause();buffering=false;clearPads();
    song=songs[id];cast=buildCast();resetState();
    audio.src=window.SchoolAssets?.url(song.audioPath)||song.audioPath;audio.playbackRate=1;
    menuDirection=0;menuAt=0;
  }
  function changeSong(id){
    if(!opened||inHall||!songs[id]||!['intro','complete','audioerror'].includes(state.phase))return;
    if(song.id===id&&state.phase==='intro'){K.focus($('theater-play'));return;}
    saveRecord();prepare(id);render();
  }
  function open(options={}){
    if(opened)return;
    callbacks=options;inHall=options.venue==='posada';readRecord();
    if(inHall){dialog.dataset.room=room?'ready':'loading';loadRoom();}
    prepare(inHall?'feliz':'ensayo');setEnabled(options.enabled!==false);
    text('theater-player',(options.player?.name||'Alumno')+' · '+(options.group||'3.º A'));
    $('theater-mode').value=record.mode;$('theater-offset').value=String(record.offsetMs);
    opened=true;dialog.showModal();render();
  }
  function close(){
    if(!opened)return;const report={...R.snapshot(state),title:song.title};saveRecord();opened=false;playEpoch++;audio.pause();clearPads();
    if(dialog.open)dialog.close();callbacks.onClose?.(report);
  }
  function playAudio(){
    const epoch=++playEpoch;buffering=false;
    try{Promise.resolve(audio.play()).catch(()=>{if(epoch===playEpoch&&opened&&state.phase==='playing')failAudio();});}catch(_){failAudio();}
  }
  function begin(){
    if(!opened)return;
    if(state.phase==='paused'){R.pause(state);clearPads();playAudio();render();return;}
    if(!['intro','complete','audioerror'].includes(state.phase))return;
    if(state.phase==='audioerror')prepare(song.id);
    saveRecord();resetState(record.mode);audio.pause();audio.currentTime=0;
    R.start(state);clearPads();playAudio();events();render();
  }
  function togglePause(){
    if(!opened)return;if(['intro','complete','audioerror'].includes(state.phase)){begin();return;}
    if(state.phase==='paused'){begin();return;}
    if(state.phase==='playing'){R.advance(state,audio.currentTime);audio.pause();playEpoch++;R.pause(state);heldKeys.clear();padHeld.fill(false);saveRecord();render();}
  }
  function failAudio(){if(!opened||state.phase==='complete')return;playEpoch++;audio.pause();state.phase='audioerror';buffering=false;render();}
  const releaseTimers=[];
  function hit(lane,event){
    if(!opened||state.phase!=='playing'||audio.paused||buffering)return;
    const latency=event?.timeStamp>0?(performance.now()-event.timeStamp)/1000:0;
    R.hit(state,lane,audio.currentTime,latency>0&&latency<.5?latency:0);
    const button=pads[lane];
    if(button){
      button.classList.add('note-active');
      clearTimeout(releaseTimers[lane]);
      releaseTimers[lane]=setTimeout(()=>button.classList.remove('note-active'),125);
    }
    events();render();
  }
  function key(event){
    if(!opened||event.altKey||event.ctrlKey||event.metaKey)return false;const key=event.key.toLowerCase();
    if(state.phase==='playing'&&(key==='enter'||key===' ')&&pads.includes(document.activeElement)){
      if(!event.repeat)hit(pads.indexOf(document.activeElement),event);
      return true;
    }
    if(K.isBack(event)){if(!event.repeat)close();return true;}
    if(key==='e'||key==='p'){if(!event.repeat)togglePause();return true;}
    if(state.phase!=='playing')return K.key(event,dialog,{filter:node=>!node.hasAttribute('data-theater-direction'),defaultTarget:$('theater-play')});
    if(Object.hasOwn(directions,key)){if(!event.repeat&&!heldKeys.has(key)){heldKeys.add(key);hit(directions[key],event);}return true;}
    if(key==='enter'){if(!event.repeat){const active=document.activeElement;if([$('theater-close'),$('theater-pause'),$('theater-sound')].includes(active))active.click();else togglePause();}return true;}
    return false;
  }
  function pad({x=0,y=0,confirm=false,pause=false,back=false,timestamp=performance.now()}={}){
    if(!opened)return;if(back){close();return;}
    const down=[x<-.45,y>.45,y<-.45,x>.45];
    if(state.phase==='playing'){
      if(confirm||pause)togglePause();else down.forEach((pressed,lane)=>{if(pressed&&!padHeld[lane])hit(lane);});
    }else{
      const direction=y<-.55||x<-.55?-1:y>.55||x>.55?1:0;
      if(direction&&(direction!==menuDirection||timestamp>=menuAt)){K.move(dialog,direction,{filter:node=>!node.hasAttribute('data-theater-direction')});menuAt=timestamp+(direction===menuDirection?180:350);}
      menuDirection=direction;
      if(confirm)K.key({key:'Enter',repeat:false},dialog,{filter:node=>!node.hasAttribute('data-theater-direction'),defaultTarget:$('theater-play')});else if(pause)togglePause();
    }
    padHeld=down;
  }
  function tick(){
    if(!opened||state.phase!=='playing'||audio.paused||buffering)return;
    const time=audio.currentTime;
    if(time===state.elapsed&&hud.buffering===buffering)return;
    R.advance(state,time);events();render();
  }
  function suspend(){if(opened&&state.phase==='playing')togglePause();heldKeys.clear();padHeld.fill(false);}
  function snapshot(){return opened?{...R.snapshot(state),song:song.id,title:song.title,venue:inHall?'posada':'teatro',roster:{choir:cast.choir.map(actor=>actor.id),audience:cast.audience.map(actor=>actor.id),staff:cast.staff.map(actor=>actor.id),guitarist:'angel',ukulele:cast.ukulele?.id||null}}:null;}
  for(const id of ['ensayo','feliz'])$('theater-'+id).addEventListener('click',()=>changeSong(id));
  $('theater-play').addEventListener('click',begin);$('theater-close').addEventListener('click',close);$('theater-pause').addEventListener('click',togglePause);
  $('theater-sound').addEventListener('click',()=>{setEnabled(!enabled);callbacks.onSoundChange?.(enabled);});
  $('theater-mode').addEventListener('change',()=>{if(!['intro','complete','audioerror'].includes(state.phase))return;saveRecord();record.mode=R.MODES[$('theater-mode').value]?$('theater-mode').value:'easy';resetState();saveRecord();render();});
  $('theater-offset').addEventListener('change',()=>{state.offsetMs=Number($('theater-offset').value)||0;record.offsetMs=state.offsetMs;saveRecord();render();});
  laneCanvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||!opened||state.phase!=='playing')return;
    const bounds=laneCanvas.getBoundingClientRect();
    const lane=Math.floor((event.clientX-bounds.left)*4/bounds.width);
    if(!Number.isInteger(lane)||lane<0||lane>3)return;
    event.preventDefault();hit(lane,event);
  });
  for(const button of pads){
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      event.preventDefault();hit(Number(button.dataset.theaterDirection),event);
    });
    button.addEventListener('click',event=>{if(event.detail===0)hit(Number(button.dataset.theaterDirection));});
  }
  window.addEventListener('keyup',event=>heldKeys.delete(event.key.toLowerCase()));
  audio.addEventListener('durationchange',()=>{
    if(opened&&Number.isFinite(audio.duration)&&Math.abs(audio.duration-song.duration)<.25){state.duration=audio.duration;render();}
  });
  scene.addEventListener('contextrestored',render);laneCanvas.addEventListener('contextrestored',render);
  document.addEventListener?.('school-weather-change',()=>{if(opened&&stageVisible&&state.phase!=='playing')drawScene();});
  audio.addEventListener('waiting',()=>{if(opened&&state.phase==='playing'){buffering=true;render();}});audio.addEventListener('playing',()=>{buffering=false;});
  audio.addEventListener('error',()=>{if(audio.error)failAudio();});
  audio.addEventListener('ended',()=>{if(opened&&state.phase==='playing'){R.advance(state,audio.currentTime);R.finish(state);events();render();}});
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});dialog.addEventListener('close',()=>{if(opened)close();});
  window.TheaterRehearsal={open,close,begin,togglePause,key,pad,tick,suspend,setEnabled,snapshot,isOpen:()=>opened,destroy(){if(opened)close();playEpoch++;audio.pause();audio.removeAttribute?.('src');audio.load?.();}};
})();
