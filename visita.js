/* Integración de la sala y del patio con la API del juego. */
(function (root, install) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = install;
  else install(root.SchoolGame, root.SchoolDireccion);
})(globalThis, function install(game, rooms) {
  'use strict';
  if (game.WORLD.juntas) return game;
  const base = {...game};
  // La portada solo usa etiquetas de actividad. Al entrar, se muestran los
  // nombres que ya define el juego, sin mantener otra lista en el HTML.
  if (typeof document!=='undefined') document.defaultView.addEventListener('sala-joined',()=>{
    const set=(selector, value)=>{
      const node=document.querySelector(selector);
      if(node && value)node.textContent=value;
    };
    const director=game.TEACHERS.find(a=>a.group==='Director');
    if(director)set('#director-name','Director '+director.name.replace(/^Maestro /,''));
    for(const label of document.querySelectorAll('.speech-bubble[id$="-invitation"]')){
      const id=label.id.slice(0,-'-invitation'.length);
      const actor=[...game.TEACHERS,...game.STUDENTS].find(a=>a.id===id);
      if(actor){
        set('#'+label.id+' strong',actor.name);
        set('#'+id+'-name',actor.name);
      }
    }
  },{once:true});
  Object.assign(game.WORLD, {juntas:game.WORLD.classroom, direccion:game.WORLD.classroom});
  game.OUTSIDE_RECTS.push([110,156,78,35], [1017,154,85,36], [169,857,45,13]);
  game.ROOM_RECTS.push([386,206,40,24]);

  // Rótulo en la cubierta, dejando libre la fachada de la explanada.
  Object.assign(game.MAP_LABELS[16],{x:1042,y:729});
  // Evitar que el paseo de una alumna cruce la nueva entrada de Dirección.
  game.createState = (...args) => {
    const state=base.createState(...args);
    const walker=state.classmates.find(a=>a.homeX===820 && a.y===875);
    if(walker)walker.x=walker.homeX=717;
    return state;
  };

  // Se reutilizan los personajes del patio, incluso si después cambia su grupo.
  for (const actor of game.TEACHERS) {
    if (actor.group === 'Director') actor.positions.direccion = rooms.staff.director;
    if (actor.group === 'Administrativo · Dirección') actor.positions.juntas = rooms.staff.recepcion;
  }
  // Personal en la explanada, justo a la derecha de las gradas del teatro.
  const claudia=game.TEACHERS.find(actor=>actor.id==='claudia');
  claudia.name='Doña Claudia';
  claudia.positions.outside={x:426,y:818,facing:'down'};
  claudia.greeting='¡Qué gusto verte! Entre todos podemos mantener limpia la explanada.';
  const alex={id:'alex',name:'Alex',group:'Personal de apoyo',style:'boy',
    assetKey:'staffAlex',assetPath:'assets/personal-apoyo.webp',
    frames:[[164,26,330,674,165,664],[686,26,294,674,143,664],[1192,26,294,674,150,664],[1676,26,330,674,165,664]],
    positions:{outside:{x:490,y:818,facing:'down'}},
    greeting:'¿Ya viste los foquitos de 3.º A? ¡Prenden al ritmo del pino de la explanada!'};
  game.TEACHERS.push(alex);
  const greeters=[claudia,alex];
  const available=(state,actor)=>state.player?.id!==actor.id && !state.activeCharacters?.has(actor.id);
  // Las actividades de recreo solo cambian la explanada, no las aulas.
  const memos=game.PATIO_MEMOS={
    angel:{id:'memoangel',label:'Memorama con Ángel',x:811,y:793},
    emilio:{id:'memoemilio',label:'Emilio · Sumas y memorama',x:611,y:799}
  };
  game.startTrompo = state => {
    if(state.phase!=='play'||state.quiz)return false;
    state.phase='trompo';
    state.player.walking=false;
    state.trompo={round:1,stage:'aim',clock:0,power:0,wins:0,oliverWins:0,elapsed:0,tops:[],message:'Pulsa Enter o A cuando la aguja esté en la zona dorada.'};
    state.events.push({type:'trompo-open'});
    return true;
  };
  game.teachersInScene=state=>{
    const people=base.teachersInScene(state);
    if(state.scene!=='outside')return people;
    return people.filter(actor=>!actor.greeting||available(state,actor)).map(actor=>{
      const spot=memos[actor.id];
      return spot?{...actor,x:spot.x,y:spot.y,memo:spot.id}:actor;
    });
  };
  game.roomEntrance = scene => rooms.has(scene) ? rooms.door : base.roomEntrance(scene);
  game.classmatesInScene = (state, sixth, time) =>
    rooms.has(state.scene) ? [] : base.classmatesInScene(state, sixth, time);
  game.canStand = (scene, x, y, radius) => rooms.has(scene)
    ? Number.isFinite(x) && Number.isFinite(y) && rooms.canStand(scene,x,y,radius)
    : base.canStand(scene,x,y,radius);

  // El motor base mueve al jugador y al balón en el patio. Aquí solo se simula
  // al visitante de los interiores, con los mismos pasos de hasta cuatro píxeles.
  game.move = function (state, x, y, dt, run) {
    if (!rooms.has(state.scene)) return base.move(state,x,y,dt,run);
    if (state.phase !== 'play' || state.quiz) return;
    const p = state.player;
    const dx = Math.max(-1,Math.min(1,x)), dy = Math.max(-1,Math.min(1,y));
    const length = Math.hypot(dx,dy);
    if (length <= .08) { p.walking=false; return; }
    p.facing = Math.abs(dx)>Math.abs(dy) ? (dx<0?'left':'right') : (dy<0?'up':'down');
    const distance = (run?255:165)*Math.max(0,Math.min(.05,dt));
    const steps = Math.max(1,Math.ceil(distance/4));
    const step = distance/steps/Math.max(1,length);
    const ox=p.x, oy=p.y;
    for (let i=0;i<steps;i++) {
      if (rooms.canStand(state.scene,p.x+dx*step,p.y)) p.x+=dx*step;
      if (rooms.canStand(state.scene,p.x,p.y+dy*step)) p.y+=dy*step;
    }
    const travelled = Math.hypot(p.x-ox,p.y-oy);
    p.walking = travelled>.0001;
    p.time += travelled/165;
  };
  game.tick = function (state, dt, input={}) {
    if (!rooms.has(state.scene) || state.phase === 'trompo') return base.tick(state,dt,input);
    game.move(state,input.x||0,input.y||0,dt,input.run);
  };

  const doorPriority = new Set(['gate','leave','emilio-door','scoreboard']);
  game.nearby = function (state) {
    if (rooms.has(state.scene)) return rooms.nearby(state);
    const target = base.nearby(state);
    if (state.scene !== 'outside' || doorPriority.has(target?.id)) return target;
    if (rooms.byDoor(state.player,game.CLASSROOM_DOOR,game.EMILIO_DOOR)) return rooms.door;
    if(!['door','fountain','field','ball'].includes(target?.id)){
      for(const [hostId,spot] of Object.entries(memos)){
        if(Math.hypot(state.player.x-spot.x,state.player.y-spot.y)<38)
          return {...spot,id:'teacher-'+hostId,hostId,memo:spot.id};
      }
    }
    const honor = globalThis.SchoolHonor;
    if ((!target || target.id.startsWith('teacher-') || target.id==='director' || target.id==='bicentenario'
        || (target.id==='challenge-criss' && state.player.x>=940))
        && honor?.near(state.player)) return honor.target;
    // Conservar los retos y elegir la persona más cercana al saludar.
    if(!target || target.id.startsWith('teacher-')){
      const distance=spot=>Math.hypot(state.player.x-spot.x,state.player.y-spot.y);
      let closest=target,reach=target?Math.min(44,distance(target)):44;
      for(const actor of greeters){
        const spot=actor.positions.outside,d=distance(spot);
        if(d>=reach || !available(state,actor))continue;
        reach=d;
        closest={...spot,id:'greet-'+actor.id,label:'Saludar a '+actor.name,message:actor.name+' · '+actor.greeting};
      }
      return closest;
    }
    return target;
  };
  game.interact = function (state, kick) {
    if (state.phase !== 'play' || state.quiz) return base.interact(state,kick);
    const target = game.nearby(state);
    if(target?.memo){
      state.player.walking=false;
      state.phase='mission';
      state.events.push({type:'teacher-mission',id:target.memo,hostId:target.hostId});
      return target.id;
    }
    if(target?.id.startsWith('greet-')){
      state.events.push({type:'toast',text:target.message});
      return target.id;
    }
    if (target?.id.startsWith('dir-')) {
      rooms.interact(state,target);
      return target.id;
    }
    if (rooms.has(state.scene) || target?.id === 'honor') return null;
    return base.interact(state,kick);
  };
  game.objective = state => state.phase==='play' && rooms.has(state.scene)
    ? rooms.objective(state) : base.objective(state);
  game.snapshot = state => ({
    ...base.snapshot(state), objective:game.objective(state), nearby:game.nearby(state)?.label || null
  });
  return game;
});
