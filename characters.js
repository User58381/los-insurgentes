(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolCharacters=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  // Source-pixel joints and shoe bounds: down, left, right, up. Each outfit
  // keeps hands, long hair, dresses and coats outside the moving legs.
  const STAFF_LEGS={
    alex:[[530,43,165,288],[530,35,139,220],[530,69,154,260],[530,43,165,288]],
    angel:[[429,37,133,229],[429,39,114,190],[425,71,146,221],[425,38,138,239]],
    raul:[[238,46,108,171],[227,31,81,131],[216,27,78,130],[211,37,103,169]],
    claudia:[[230,31,78,125],[222,44,84,125],[214,56,94,133],[210,31,76,122]],
    ema:[[231,37,80,123],[226,24,60,96],[215,60,93,126],[212,35,82,128]],
    luis_miguel:[[239,24,76,129],[227,19,61,103],[216,38,76,114],[212,24,75,126]],
    norma:[[258,40,89,138],[254,19,66,114],[242,55,102,148],[240,34,84,135]],
    emilia:[[258,40,90,141],[241,23,66,110],[233,53,94,135],[176,34,76,118]],
    angelica:[[289,30,86,143],[268,31,80,130],[257,55,96,138],[196,30,74,119]],
    criss:[[261,37,86,135],[248,33,72,112],[236,42,86,131],[181,36,74,111]],
    emilio:[[265,31,90,149],[242,19,70,122],[233,29,78,127],[176,28,74,121]],
    cesia:[[257,60,114,167],[241,36,82,128],[230,62,107,152],[176,41,84,126]],
    blanca:[[251,42,90,137],[241,22,64,107],[228,47,86,126],[191,31,75,119]],
    diana:[[263,45,88,131],[265,21,62,104],[248,56,94,132],[205,39,80,122]],
    laura:[[275,39,88,137],[271,18,62,105],[254,60,96,132],[214,37,78,120]],
    lolo:[[251,28,87,146],[243,14,64,113],[228,27,70,112],[191,26,78,129]],
    mauricio:[[258,28,82,136],[241,18,63,108],[230,36,77,118],[191,25,72,120]],
    guadalupe:[[457,42,146,250],[452,34,112,191],[449,69,146,222],[449,44,143,242]]
  };
  const STUDENT_LEGS=[
    [[21,93],[27,87],[21,94],[25,88],[21,95],[21,87],[20,93],[21,87]],
    [[17,84],[26,78],[17,84],[23,81],[14,85],[14,83],[17,87],[21,82]],
    [[26,97],[56,109],[25,96],[56,111],[26,97],[45,118],[23,95],[57,116]],
    [[19,85],[41,97],[20,87],[47,104],[18,88],[41,102],[18,86],[42,102]]
  ];
  function list(game){return [...game.STUDENTS.map(actor=>({...actor,kind:'student',group:game.classroomLabel()})),...game.TEACHERS.map(actor=>({...actor,kind:'staff',style:actor.style||'girl'}))];}
  // Keep directory entries recognizable when loading older saves.
  function selectable(game){return list(game).filter(actor=>actor.selectable!==false);}
  // A student without a matching NPC still has a save-compatible model.
  // Its label and uniform are supplied by the session, never by a backup.
  const roomStudent={id:'room-student',name:'Alumno',kind:'student',style:'boy',selectable:false};
  function find(game,id){return id===roomStudent.id?{...roomStudent}:list(game).find(actor=>actor.id===id)||null;}
  function select(game,state,id){
    const actor=find(game,id);if(!actor)return false;
    const {x,y,facing,time}=state.player;
    state.player={...actor,x,y,facing,time,walking:false};return true;
  }
  function selectStudent(game,state,student){
    // The NPC directory belongs to 3A. Names can repeat within and between
    // groups, so only a server-confirmed character key may link to an NPC.
    const teacherId={'3A':'angel','6B':'emilio'}[student.group];
    const teacher=student.role==='teacher' && teacherId && student.characterId===teacherId;
    const support=student.role==='staff' && student.group==='P' && student.characterId==='alex';
    const match=teacher||support?game.TEACHERS.find(actor=>actor.id===student.characterId):
      student.group==='3A'&&game.STUDENTS.find(actor=>actor.id===student.characterId);
    select(game,state,match?match.id:roomStudent.id);
    if(!match&&student.avatar==='girl')state.player.style='girl';
    state.player.name=student.displayName;
    state.player.group=student.groupLabel;
    state.player.groupCode=student.group;
  }
  // Distancia en el atlas desde el cabello hasta la suela, sin márgenes
  // transparentes. Mantener la escala de la vista frontal cuando Emilio gira.
  const EMILIO_HEIGHT=[311,290,279,203];
  function frame(game,actor,day,facing='down',options={}){
    const row={down:0,left:1,right:2,up:3}[facing]??0;
    if(actor.kind==='staff'&&actor.frames&&actor.assetKey){
      const rect=actor.frames[row];
      const baseHeight=actor.id==='emilio'?actor.frames[0][3]*EMILIO_HEIGHT[row]/EMILIO_HEIGHT[0]:rect[3];
      return {key:actor.assetKey,rect,baseHeight};
    }
    const weather=typeof globalThis!=='undefined'?globalThis.SchoolWeather:null;
    const winter=!options.ignoreWeather&&weather?.isWinter?.();
    const normal=game.studentUniformColumn(actor,day);
    const alternate=game.uniformDays?.(actor.groupCode)?.[day]?.alternate;
    const column=winter?4+(actor.style==='girl'?1:0):(!options.ignoreWeather&&weather?.uniformColumn?weather.uniformColumn(actor,day,normal,alternate):normal);
    return {key:'students',rect:game.STUDENT_FRAMES[row][column],baseHeight:game.STUDENT_FRAMES[0][column][3],column,winter};
  }
  // Drawing an atlas sub-rectangle can make mobile Chrome process the whole
  // sheet on every draw. Crop at native size once per pose, never per actor,
  // zoom level or animation step. All atlas coordinates are immutable.
  const POSES=new WeakMap(),pending=[];
  const MAX_POSES=32; // Largest sheet: 8 uniforms × 4 directions.
  function scheduleCrop(){
    if(typeof requestIdleCallback==='function')requestIdleCallback(cropNext,{timeout:120});
    else setTimeout(cropNext,16);
  }
  async function cropNext(){
    // Keep the current request at the head until it settles, so other draws
    // can enqueue work but never start a second batch in parallel.
    const {cache,image,rect}=pending[0], [sx,sy,w,h]=rect;
    let crop=null;
    if(typeof createImageBitmap==='function'){
      try{crop=await createImageBitmap(image,sx,sy,w,h);}catch(_){}
    }
    if(!crop&&typeof document!=='undefined'){
      try{
        const c=document.createElement('canvas');c.width=w;c.height=h;
        c.getContext('2d').drawImage(image,sx,sy,w,h,0,0,w,h);
        crop=c;
      }catch(_){}
    }
    cache.set(rect,crop); // A failed crop keeps the original atlas path.
    pending.shift();
    if(pending.length)scheduleCrop();
  }
  function pose(image,rect){
    let cache=POSES.get(image);
    if(!cache){
      if(!image.naturalWidth||image.complete===false)return null;
      cache=new Map();POSES.set(image,cache);
    }
    if(cache.has(rect))return cache.get(rect);
    if(cache.size>=MAX_POSES)return null;
    cache.set(rect,null);
    pending.push({cache,image,rect});
    if(pending.length===1)scheduleCrop();
    return null;
  }
  function prepare(game,images){
    for(const teacher of game.TEACHERS){
      const image=images[teacher.assetKey],outside=teacher.positions.outside;
      if(image&&outside&&teacher.frames)pose(image,frame(game,{...teacher,kind:'staff'},1,outside.facing).rect);
    }
  }
  // Reuse the original faces, hair, outline and four-direction animation rig.
  // Only clothing pixels are recolored; sleeves, seams and white piping are
  // rendered on the same native canvas grid. No extra downloaded sprite is needed.
  const WINTER_CACHE=new WeakMap();
  function winterSprite(image,spec,actor,facing){
    if(typeof document==='undefined')return null;
    let cache=WINTER_CACHE.get(image);if(!cache){cache=new Map();WINTER_CACHE.set(image,cache);}
    const key=actor.style+':'+facing;if(cache.has(key))return cache.get(key);
    const [sx,sy,w,h,ax]=spec.rect,c=document.createElement('canvas');c.width=w;c.height=h;const context=c.getContext('2d',{willReadFrequently:true});
    context.drawImage(image,sx,sy,w,h,0,0,w,h);
    try{
      const pixels=context.getImageData(0,0,w,h),a=pixels.data,girl=actor.style==='girl',back=facing==='up',side=facing==='left'||facing==='right';
      // The back frame's hair reaches farther down the torso than front frames.
      const neck=back?.46:.47,waist=back?.69:.70;
      for(let y=Math.floor(h*neck);y<h;y++)for(let x=0;x<w;x++){
        const k=(y*w+x)*4;if(a[k+3]<100)continue;const r=a[k],g=a[k+1],b=a[k+2],t=y/h;
        const red=r>65&&r>g*1.7&&r>b*1.5&&b>=g*.9;
        const navy=b>r*1.12&&b>g*.91&&b<175&&g<135;
        const skin=r>150&&g>85&&b>40&&r>g*1.12&&g>b*1.14;
        const middle=Math.abs(x-ax)<w*(back?0:side?.055:.11);
        const polo=!back&&t<.60&&middle;
        const sleeve=skin&&t>.585&&t<.725&&Math.abs(x-ax)>w*(side?.11:.265);
        if((red&&t<waist&&!polo)||sleeve||(girl&&navy&&t>=waist&&t<.92)){
          const light=Math.max(.24,Math.min(1,(r+g+b)/300));
          const color=girl?[Math.round(142+75*light),Math.round(12+22*light),Math.round(31+27*light)]:[Math.round(16+21*light),Math.round(30+25*light),Math.round(55+31*light)];
          a[k]=color[0];a[k+1]=color[1];a[k+2]=color[2];
        }
      }
      // Narrow white sports piping follows opaque garment pixels, preserving the silhouette.
      const b=pixels.data;
      for(let y=Math.round(h*.55);y<Math.round(h*.91);y++){
        const leg=y>h*.73,sideBand=side?(facing==='left'?ax+w*.13:ax-w*.13):null;
        const candidates=side?[Math.round(sideBand)]:[Math.round(ax-w*(leg?.235:.345)),Math.round(ax+w*(leg?.235:.345))];
        for(const xx of candidates)for(let offset=0;offset<2;offset++){
          const x=xx+offset;if(x<0||x>=w)continue;const k=(y*w+x)*4,r=b[k],g=b[k+1],bl=b[k+2];
          const garment=b[k+3]>220&&((bl>r*1.12&&bl>g*.9)||(r>80&&r>g*2.0&&r>bl*1.5&&bl>=g*.9));
          if(garment){b[k]=226;b[k+1]=235;b[k+2]=239;}
        }
      }
      context.putImageData(pixels,0,0);
      if(facing==='down'){
        // The jacket is open over a red polo, with a light zipper and a school badge.
        context.strokeStyle='#aebdc9';context.lineWidth=1.4;
        context.beginPath();context.moveTo(ax-w*.12,h*.52);context.lineTo(ax-w*.055,h*.62);context.lineTo(ax-w*.055,h*.70);context.moveTo(ax+w*.12,h*.52);context.lineTo(ax+w*.055,h*.62);context.lineTo(ax+w*.055,h*.70);context.stroke();
        context.strokeStyle='#e5e9ef';context.lineWidth=2;context.strokeRect(Math.round(ax+w*.17),Math.round(h*.55),5,6);
      }
      cache.set(key,c);return c;
    }catch(_){cache.set(key,null);return null;}
  }
  // Un recorte dorado por atlas y pose. El equipo conserva la misma
  // silueta, altura y articulaciones que en sus sprites originales.
  const GOLD_STAFF=new Set(['alex','angel','emilio']);
  const GOLD_CACHE=new WeakMap();
  const ingot=[[0,26,10,24],[14,64,26,10],[31,140,64,6],[56,214,127,9],
    [80,241,170,22],[110,255,202,44],[160,255,224,80],[210,255,241,149],[255,255,255,234]];
  const goldPalette=Array.from({length:256},(_,v)=>{
    let i=1;while(ingot[i][0]<v)i++;
    const a=ingot[i-1],b=ingot[i],t=(v-a[0])/(b[0]-a[0]);
    return [1,2,3].map(c=>Math.round(a[c]+t*(b[c]-a[c])));
  });
  function goldPose(atlas,spec,crop){
    if(typeof document==='undefined')return crop;
    let cache=GOLD_CACHE.get(atlas);
    if(!cache){cache=new Map();GOLD_CACHE.set(atlas,cache);}
    const [sx,sy,w,h]=spec.rect,key=(spec.winter?'w':'d')+sx+','+sy;
    if(cache.has(key))return cache.get(key)||crop;
    try{
      const surface=document.createElement('canvas');
      surface.width=w;surface.height=h;
      const k=surface.getContext('2d',{willReadFrequently:true});
      if(crop)k.drawImage(crop,0,0);
      else k.drawImage(atlas,sx,sy,w,h,0,0,w,h);
      const image=k.getImageData(0,0,w,h),data=image.data;
      for(let j=0;j<data.length;j+=4){
        if(!data[j+3])continue;
        const n=j/4,beam=(Math.floor(n/w)/h+.38*(n%w)/w)% .39;
        const lum=(data[j]*3+data[j+1]*6+data[j+2])/10;
        const gloss=lum>24?Math.max(0,1-Math.abs(beam-.118)/.061)*Math.min(66,lum*.77):0;
        const color=goldPalette[Math.min(255,Math.round(lum+gloss))];
        data[j]=color[0];data[j+1]=color[1];data[j+2]=color[2];
      }
      k.putImageData(image,0,0);
      if(cache.size>=16)cache.delete(cache.keys().next().value);
      cache.set(key,surface);return surface;
    }catch{cache.set(key,null);return crop;}
  }
  function draw(ctx,game,images,actor,day,x,y,height,facing='down',motion=null){
    const spec=frame(game,actor,day,facing,motion||{}),atlas=images[spec.key];if(!atlas)return;
    let crop=spec.winter?winterSprite(atlas,spec,actor,facing):pose(atlas,spec.rect);
    if(motion?.gold&&(spec.key==='students'||(actor.kind==='staff'&&GOLD_STAFF.has(actor.id))))crop=goldPose(atlas,spec,crop);
    const image=crop||atlas,sx=crop?0:spec.rect[0],sy=crop?0:spec.rect[1];
    const [,,sw,sh,ax,ay]=spec.rect,scale=height/spec.baseHeight,dx=x-ax*scale,dy=y-ay*scale;
    ctx.imageSmoothingEnabled=false;
    if(!motion?.walking||motion.reducedMotion){ctx.drawImage(image,sx,sy,sw,sh,dx,dy,sw*scale,sh*scale);return;}
    const row={down:0,left:1,right:2,up:3}[facing]??0;
    let cut,left,split,right;
    if(spec.key!=='students'){
      const rig=STAFF_LEGS[actor.id]?.[row];
      if(!rig){ctx.drawImage(image,sx,sy,sw,sh,dx,dy,sw*scale,sh*scale);return;}
      [cut,left,split,right]=rig;
    }else{
      const column=spec.column,skirt=actor.style==='girl'&&(column===1||column===3);
      cut=Math.round(sh*(skirt?.84:.72));split=Math.round(ax);
      const bounds=STUDENT_LEGS[row][column];left=Math.max(0,bounds[0]-3);right=Math.min(sw,bounds[1]+4);
    }
    const overlap=Math.max(1,Math.round(sh*.012)),lowerY=cut-overlap,lowerH=sh-lowerY,legHeight=lowerH*scale;
    const phase=(Number(motion.time)||0)*13,wave=Math.sin(phase),sideView=facing==='left'||facing==='right';
    const unit=height/(spec.key==='students'?45:53),stride=(sideView?2.8:.55)*unit,lift=(sideView?1.6:1.8)*unit;
    // Alex's profile shows one whole sneaker. Swing two overlapping copies
    // from the hip instead of splitting that shoe through the middle.
    const profile=sideView && spec.key==='staffAlex';
    const legs=profile?[[left,right-left,-1],[left,right-left,1]]:[[left,split-left,-1],[split,right-split,1]];
    for(const [start,width,side] of legs){
      const step=side*wave,footLift=Math.min(legHeight*.45,Math.max(0,step)*lift);
      ctx.save();ctx.translate(dx+start*scale,dy+lowerY*scale);
      if(profile){
        const narrow=.19*Math.abs(wave);
        ctx.translate(width*scale*narrow/2,0);
        ctx.scale(1-narrow,1);
      }
      // A fixed joint and a small overlap prevent detached feet or holes.
      ctx.transform(1,0,step*stride/legHeight,1-footLift/legHeight,0,0);
      ctx.drawImage(image,sx+start,sy+lowerY,width,lowerH,0,0,width*scale,legHeight);ctx.restore();
    }
    // Keep the original sampling grid for the stationary body and hair. Cropping
    // before scaling can otherwise shift pixel details between idle and walking.
    ctx.save();ctx.beginPath();ctx.rect(dx-1,dy-1,sw*scale+2,cut*scale+1);
    if(left>0)ctx.rect(dx-1,dy+lowerY*scale,left*scale+1,legHeight+1);
    if(right<sw)ctx.rect(dx+right*scale,dy+lowerY*scale,(sw-right)*scale+1,legHeight+1);
    ctx.clip();ctx.drawImage(image,sx,sy,sw,sh,dx,dy,sw*scale,sh*scale);ctx.restore();
  }
  return {list,selectable,find,select,selectStudent,frame,prepare,draw};
});
