// El uniforme y color de pelo salen del sprite de la escuela ya vestido.
// No hay copias del directorio ni fotos, y el atlas se muestrea sólo al entrar.
const ink='252540',ivory='fff4dc';
function tone(hex,f){
  return hex.match(/../g).map(v=>Math.min(255,Math.round(parseInt(v,16)*f)).toString(16).padStart(2,'0')).join('');
}
function costumes(source,actor,gold){
  const {characters:C,game:G,images,day}=source;
  let hair='41293a',skin='f6b184',shirt='e6eff7',pants='25396d',trim='c43a40';
  try{
    const can=document.createElement('canvas');can.width=104;can.height=112;
    const c=can.getContext('2d',{willReadFrequently:true});
    C.draw(c,G,images,actor,day,52,102,96,'down',{gold});
    const {data}=c.getImageData(0,0,104,112);
    const sample=(min,max,width,test,def)=>{
      const buckets=new Map();
      for(let y=6+min;y<6+max;y++)for(let x=52-width;x<=52+width;x++){
        const i=(y*104+x)*4,r=data[i],g=data[i+1],b=data[i+2];
        if(data[i+3]<185||!test(r,g,b))continue;
        const key=(r>>5)*64+(g>>5)*8+(b>>5);
        const bin=buckets.get(key)||[0,0,0,0];
        bin[0]+=r;bin[1]+=g;bin[2]+=b;bin[3]++;buckets.set(key,bin);
      }
      const win=[...buckets.values()].sort((a,b)=>b[3]-a[3])[0];
      if(!win)return def;
      return win.slice(0,3).map(n=>Math.round(n/win[3]).toString(16).padStart(2,'0')).join('');
    };
    hair=sample(1,24,24,(r,g,b)=>r+g+b<328&&r+g+b>52&&b<r+45,hair);
    skin=sample(18,46,16,(r,g,b)=>r>173&&r>g+16&&g>b+10&&g>95,skin);
    const fabric=(r,g,b)=>r+g+b>88&&!(r>g+32&&g>b+21&&r>172);
    shirt=sample(47,66,14,fabric,shirt);
    pants=sample(70,83,12,(r,g,b)=>fabric(r,g,b)&&r+g+b<525,pants);
    trim=sample(43,68,18,(r,g,b)=>Math.max(r,g,b)-Math.min(r,g,b)>86&&!(r>g&&g>b+18),trim);
  }catch{/* Un atlas sin acceso a píxeles conserva los colores de gala. */}
  return {hair,skin,shirt:gold?'ffcf31':shirt,pants:gold?'ad6325':pants,trim:gold?'fff197':trim,
    gold,girl:actor.style==='girl',staff:actor.kind==='staff',id:actor.id};
}
export function costume(source,info,girl,gold){
  let actor=source.actor;
  if(info){
    const tmp={player:{}};
    source.characters.selectStudent(source.game,tmp,{...info,displayName:'',avatar:girl?'girl':'boy'});
    actor=tmp.player;
  }
  const look=costumes(source,actor,!!(info?gold:source.gold));
  look.dark=tone(look.hair,.74);look.shine=tone(look.hair,1.43);
  look.shadow=tone(look.skin,.85);look.fabric=tone(look.shirt,.73);
  return look;
}
export function drawActor(box,a,t,d){
  const {hair,skin,shirt,pants,trim,girl,gold,dark,shine,shadow,fabric,id,staff}=a.look;
  const walk=a.walk||0,phase=Math.sin(a.pace||0)*walk,fly=a.fly,move=fly?0:phase;
  const bounce=fly?.06*Math.sin(t*3)+.073:Math.abs(move)*.07;
  const rot={x:a.x,y:a.y+bounce,z:a.z,c:Math.cos(a.dir),s:Math.sin(a.dir),a:0,b:0,cp:1,sp:0};
  const pose=(x,y,z,w,h,l,c,lit=1)=>box(x-w/2,y,z-l/2,w,h,l,c,lit,0,rot);
  const joint=(y,z,angle)=>{rot.a=y;rot.b=z;rot.cp=Math.cos(angle);rot.sp=Math.sin(angle);};
  const skinLight=1.13;
  if(d>28){
    pose(0,1.05,0,.68,.66,.62,skin,skinLight);
    pose(0,1.55,0,.73,.25,.72,hair);
    pose(0,girl?1:1.18,.29,.68,.46,.13,hair);
    pose(0,.49,0,.86,.53,.39,shirt,1.13);
    pose(0,.59,.24,.42,.386,.18,gold?'ffcf31':'226e88');
    for(const side of [-1,1]){joint(.5,0,move*.64*side);pose(side*.135,0,0,.245,.50,.28,pants);}
    return;
  }
  // Cabeza amplia, flequillo con relieve, ojos de dos tonos y distintivo del colegio.
  pose(0,1.045,0,.68,.65,.62,skin,skinLight);
  pose(0,1.556,.008,.726,.242,.698,hair,1.12);
  pose(0,girl?1.00:1.18,.268,.708,girl?.71:.53,.165,hair);
  pose(0,1.63,-.034,.754,.114,.69,shine);
  pose(-.17,1.512,-.331,.338,.12,.061,hair,1.22);
  if(d<19){
    // Mechones que conservan el contraste cuando el jugador mira al horizonte.
    pose(-.146,1.552,.352,.282,.071,.024,shine,1.14);
    pose(.056,1.594,.351,.123,.055,.023,shine,1.13);
    pose(.278,1.27,.348,.121,.242,.029,dark,1.12);
    pose(-.251,1.227,.351,.166,.211,.026,hair,1.23);
    pose(.127,1.7,.351,.266,.05,.018,hair,1.2);
    pose(-.124,1.79,.028,.282,.017,.199,shine,.87);
    pose(-.162,1.79,-.122,.164,.016,.098,shine,.87);
  }
  pose(.249,1.477,-.322,.158,.18,.071,hair,1.16);
  for(const s of [-1,1]){
    pose(s*.326,1.322,.058,.081,.297,.475,hair,1.14);
    pose(s*.352,1.213,-.024,.075,.124,.12,shadow);
    pose(s*.139,1.263,-.32,.089,.123,.035,ink);
    if(d<20){
      pose(s*.139-.014,1.334,-.341,.037,.043,.02,ivory,1.44);
      pose(s*.22,1.207,-.32,.097,.046,.021,'ed8a79',1.16);
      pose(s*.14,1.415,-.32,.109,.036,.022,hair);
    }
    if(girl)pose(s*.315,.984,.153,.135,.474,.265,hair);
  }
  pose(0,1.145,-.322,.106,.031,.028,'994a4a');
  if(girl){
    pose(0,1.207,.405,.33,.312,.219,shine);
    pose(0,.87,.405,.264,.456,.21,hair);
    pose(-.084,.97,.512,.068,.247,.028,shine);
    pose(.069,.852,.515,.128,.185,.026,dark,1.19);
    for(const s of [-1,1])pose(s*.125,1.414,.436,.17,.151,.183,gold?'ffe358':trim,1.23);
    pose(0,1.436,.521,.13,.122,.113,ivory,1.14);
  }else{
    pose(.111,1.741,.004,.28,.081,.322,hair,1.04);
    pose(-.244,1.13,.276,.14,.178,.14,dark);
  }
  if(staff&&(id==='angel'||id==='alex')){
    for(const s of [-1,1]){
      pose(s*.144,1.234,-.353,.226,.04,.024,ink);pose(s*.144,1.386,-.353,.226,.036,.024,ink);
      for(const k of [-1,1])pose(s*.144+k*.104,1.247,-.353,.03,.15,.023,ink);
    }
    pose(0,1.325,-.351,.086,.032,.026,ink);
  }
  if(gold){
    pose(0,1.603,.006,.774,.088,.733,'ffc52e',1.24);
    pose(0,1.586,-.367,.133,.149,.044,'fff995',1.28);
    pose(0,1.606,.372,.126,.107,.039,'fff995',1.2);
  }
  pose(0,.476,0,.527,.587,.36,shirt,1.1);
  pose(0,.528,0,.54,.057,.382,trim,1.03);
  pose(0,.448,0,.538,.092,.368,pants);
  pose(0,.96,-.181,.241,.098,.041,ivory,1.17);
  pose(0,.821,-.191,.079,.168,.046,trim,1.19);
  pose(.162,.8,-.189,.095,.108,.037,gold?ivory:'ffca48',1.21);
  // Mochila con hebilla y franja del uniforme. El bloque elegido se carga en la mano.
  pose(0,.61,.216,.444,.388,.157,gold?'c17825':'214561');
  pose(0,.638,.28,.355,.284,.079,gold?'ffd448':'226e88',1.14);
  pose(0,.806,.319,.395,.108,.051,fabric,1.15);
  pose(0,.757,.345,.082,.104,.042,'ffd05b',1.23);
  for(const side of [-1,1]){
    joint(.495,0,move*.64*side+(fly?.24*side:0));
    pose(.135*side,.125,0,.234,.363,.267,pants,1.14);
    pose(.135*side,.044,-.041,.246,.127,.346,ink,1.1);
    pose(.135*side,0,-.043,.252,.056,.352,ivory,1.1);
    const wave=side>0?.45+.95*Math.sin((a.use||0)*Math.PI/.31)+(fly?.14:0):fly?.84:0;
    joint(.968,0,-side*move*.49+wave);
    pose(.37*side,.703,0,.181,.316,.318,shirt,1.14);
    pose(.37*side,.655,0,.188,.082,.327,trim,1.1);
    pose(.37*side,.486,0,.164,.183,.195,skin,skinLight);
    if(side===1)pose(.445,.437,-.144,.338,.338,.338,a.held||5,1.09);
  }
}
